package com.horizon.launcher;

import android.Manifest;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;

/** The home screen: the Horizon UI in a WebView, served from the APK's assets under a secure origin. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String START = "https://" + HOST + "/web/horizon/index.html";

    static volatile MainActivity current; // for the updater's progress messages
    private WebView web;
    private Splash splash;
    private boolean resumed;
    private BroadcastReceiver packageReceiver;
    private String pendingJs;
    private String userAgent;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        current = this;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // warm the app list and banners off the main thread while the page boots
        new Thread(() -> { try { Apps.list(this); } catch (Exception ignored) { } }, "apps-warmup").start();

        // the wallpaper first; loading the web engine holds up the screen for half a second, so it starts once the picture is up
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        splash = new Splash(this, () -> { if (!isFinishing() && !isDestroyed()) boot(root); });
        root.addView(splash);
        setContentView(root);
        hideSystemUi();
    }

    private void boot(android.widget.FrameLayout root) {
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        userAgent = s.getUserAgentString();
        web.addJavascriptInterface(new Bridge(this), "Horizon");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String host = u.getHost();
                if ("fonts.googleapis.com".equals(host) || "fonts.gstatic.com".equals(host)) return font(u);
                if ("a.espncdn.com".equals(host) && u.getPath() != null && u.getPath().startsWith("/combiner/")) return font(u); // club crests, kept on disk
                if ("r2.thesportsdb.com".equals(host) && u.getPath() != null && u.getPath().endsWith("/tiny")) return font(u);
                if (!HOST.equals(host)) return null;
                return serve(u);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (pendingJs != null) { view.evaluateJavascript(pendingJs, null); pendingJs = null; }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !HOST.equals(req.getUrl().getHost());
            }

            // the page's process was killed for memory: rebuild the home screen instead of crashing
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail d) {
                android.util.Log.w("Horizon", "renderer gone, restarting");
                web = null;
                if (view.getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup) view.getParent()).removeView(view);
                view.destroy();
                recreate();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                cb.invoke(origin, hasLocation(), false);
            }

            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage m) {
                android.util.Log.d("Horizon", m.message() + " @" + m.lineNumber());
                return true;
            }
        });

        root.addView(web, 0); // under the picture
        pendingJs = orderJs(getIntent());
        web.loadUrl(START);
        web.requestFocus();
        // onResume() has already passed. Timers are shared by every page in the app, so an earlier pause would leave this one frozen
        if (resumed) { web.onResume(); web.resumeTimers(); } else web.onPause();

        if (Build.VERSION.SDK_INT >= 23 && !hasLocation()) {
            requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
        }

        // keep the app row in sync when apps are installed or removed
        packageReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                Apps.clearCache();
                js("window.TV && TV.native && TV.native.appsChanged()");
            }
        };
        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_PACKAGE_ADDED);
        f.addAction(Intent.ACTION_PACKAGE_REMOVED);
        f.addAction(Intent.ACTION_PACKAGE_CHANGED);
        f.addDataScheme("package");
        registerReceiver(packageReceiver, f);

        AthanScheduler.reschedule(this);
        KeepAlive.start(this);
    }

    private boolean hasLocation() {
        return Build.VERSION.SDK_INT < 23 || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "application/javascript"); MIME.put("css", "text/css");
        MIME.put("mp3", "audio/mpeg"); MIME.put("jpg", "image/jpeg"); MIME.put("png", "image/png");
        MIME.put("webp", "image/webp"); MIME.put("svg", "image/svg+xml"); MIME.put("json", "application/json"); MIME.put("md", "text/plain");
    }

    private WebResourceResponse serve(Uri u) {
        String path = u.getPath() == null ? "" : u.getPath();
        try {
            if (path.startsWith("/mawaqit/") && path.endsWith(".json")) return mawaqit(path.substring(9, path.length() - 5));
            if (path.startsWith("/icon/")) {
                byte[] png = Apps.image(this, path.substring(6), "1".equals(u.getQueryParameter("banner")));
                if (png == null) return notFound();
                return new WebResourceResponse("image/png", null, new ByteArrayInputStream(png));
            }
            String asset = path.substring(1);
            String ext = asset.substring(asset.lastIndexOf('.') + 1).toLowerCase();
            InputStream in = getAssets().open(asset);
            String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            return new WebResourceResponse(mime, mime.startsWith("text") || mime.endsWith("javascript") ? "utf-8" : null, in);
        } catch (IOException e) {
            return notFound();
        }
    }

    /**
     * Google Fonts and club crests, kept on the TV forever after the first download. After standby the Wi-Fi
     * often isn't back yet, and the fonts would otherwise be fetched again (the CSS expires daily).
     */
    private WebResourceResponse font(Uri u) {
        String url = u.toString();
        boolean css = "fonts.googleapis.com".equals(u.getHost());
        String path = u.getPath() == null ? "" : u.getPath();
        String mime = "a.espncdn.com".equals(u.getHost()) || "r2.thesportsdb.com".equals(u.getHost()) ? "image/png" : css ? "text/css" : path.endsWith(".woff2") ? "font/woff2" : path.endsWith(".woff") ? "font/woff" : "font/ttf";
        File dir = new File(getFilesDir(), "fonts");
        File file = new File(dir, sha1(url));
        byte[] body = null;
        if (file.isFile()) {
            try { body = readAll(new FileInputStream(file)); } catch (IOException ignored) { }
        }
        if (body == null) {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(6000); c.setReadTimeout(10000);
                if (userAgent != null) c.setRequestProperty("User-Agent", userAgent); // so Google serves small woff2 subsets
                if (c.getResponseCode() != 200) { c.disconnect(); return null; }
                body = readAll(c.getInputStream());
                c.disconnect();
                dir.mkdirs();
                File tmp = new File(dir, file.getName() + ".tmp");
                try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(body); }
                tmp.renameTo(file);
            } catch (Exception e) {
                return null; // offline: let the WebView try its own cache
            }
        }
        WebResourceResponse r = new WebResourceResponse(mime, css ? "utf-8" : null, new ByteArrayInputStream(body));
        Map<String, String> h = new HashMap<>();
        h.put("Access-Control-Allow-Origin", "*");
        h.put("Cache-Control", "max-age=31536000");
        r.setResponseHeaders(h);
        return r;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            for (int n; (n = i.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    private static String sha1(String s) {
        try {
            StringBuilder b = new StringBuilder();
            for (byte x : MessageDigest.getInstance("SHA-1").digest(s.getBytes("UTF-8"))) b.append(String.format("%02x", x));
            return b.toString();
        } catch (Exception e) {
            return Integer.toHexString(s.hashCode());
        }
    }

    private WebResourceResponse notFound() {
        WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
        r.setStatusCodeAndReasonPhrase(404, "Not found");
        return r;
    }

    /** the page has painted: fade the start picture out once that frame has really reached the screen */
    void splashDone() {
        final Splash s = splash;
        splash = null;
        if (s == null) return;
        if (web == null || Build.VERSION.SDK_INT < 23) { s.leave(); return; }
        web.postVisualStateCallback(1, new WebView.VisualStateCallback() {
            @Override public void onComplete(long id) {
                android.util.Log.d("Horizon", "HZBOOT on screen");
                s.postDelayed(s::leave, 60);
                // keep tiles rasterized: no blank flashes when sliding the app row (after the start, it would hold up the first frame)
                s.postDelayed(() -> { if (web != null) web.getSettings().setOffscreenPreRaster(true); }, 1500);
            }
        });
    }

    void js(String code) {
        if (web != null) web.post(() -> web.evaluateJavascript(code, null));
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    // Back never leaves the home screen: it closes panels inside Horizon
    @Override
    public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) {
            js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
            return true;
        }
        return super.onKeyDown(code, e);
    }

    @SuppressWarnings("MissingSuperCall")
    @Override
    public void onBackPressed() { /* handled in onKeyDown */ }

    // pressing Home while already home: reset to the first app
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        js("window.TV && TV.native && TV.native.home()");
        String order = orderJs(intent);
        if (order != null) js(order);
    }

    /**
     * am start -n com.horizon.tvlauncher/com.horizon.launcher.MainActivity --es order "pkg1,pkg2,…" puts those apps first;
     * --es mosque <slug> uses that mosque's Mawaqit timetable (mawaqit.net/fr/m/<slug>), --es mosque off goes back to calculated
     */
    private static String orderJs(Intent i) {
        if (i == null) return null;
        StringBuilder js = new StringBuilder();
        String order = i.getStringExtra("order");
        if (order != null) {
            org.json.JSONArray ids = new org.json.JSONArray();
            for (String p : order.split(",")) if (!p.trim().isEmpty()) ids.put(p.trim());
            js.append("window.TV && TV.setAppOrder(").append(ids).append(");");
        }
        String mosque = i.getStringExtra("mosque");
        if (mosque != null) {
            String slug = mosque.trim().toLowerCase().replaceAll("[^a-z0-9-]", "");
            js.append("window.TV && TV.setMosque(").append("off".equals(slug) || slug.isEmpty() ? "null" : org.json.JSONObject.quote(slug)).append(");");
        }
        return js.length() == 0 ? null : js.toString();
    }

    /**
     * /mawaqit/<slug>.json: the mosque's yearly timetable, taken from its public Mawaqit page and kept on disk.
     * Refreshed at most every 12 hours; if the TV is offline the saved copy is served.
     */
    private WebResourceResponse mawaqit(String slug) {
        slug = slug.toLowerCase().replaceAll("[^a-z0-9-]", "");
        if (slug.isEmpty()) return notFound();
        File file = new File(getFilesDir(), "mawaqit-" + slug + ".json");
        byte[] body = null;
        if (!file.isFile() || System.currentTimeMillis() - file.lastModified() > 12 * 3600_000L) {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL("https://mawaqit.net/fr/m/" + slug).openConnection();
                c.setConnectTimeout(8000); c.setReadTimeout(15000);
                if (userAgent != null) c.setRequestProperty("User-Agent", userAgent);
                if (c.getResponseCode() == 200) {
                    String html = new String(readAll(c.getInputStream()), "UTF-8");
                    int at = html.indexOf("confData = ");
                    if (at >= 0) {
                        org.json.JSONObject d = (org.json.JSONObject) new org.json.JSONTokener(html.substring(at + 11)).nextValue();
                        org.json.JSONObject out = new org.json.JSONObject()
                                .put("slug", slug).put("name", d.optString("name"))
                                .put("timezone", d.optString("timezone")).put("lat", d.optDouble("latitude")).put("lng", d.optDouble("longitude"))
                                .put("jumua", d.opt("jumua")).put("calendar", d.getJSONArray("calendar"))
                                .put("iqama", d.optJSONArray("iqamaCalendar"));
                        body = out.toString().getBytes("UTF-8");
                        File tmp = new File(file.getPath() + ".tmp");
                        try (java.io.FileOutputStream o = new java.io.FileOutputStream(tmp)) { o.write(body); }
                        tmp.renameTo(file);
                    }
                }
                c.disconnect();
            } catch (Exception e) {
                android.util.Log.w("Horizon", "mawaqit " + slug + ": " + e);
            }
        }
        if (body == null && file.isFile()) {
            try { body = readAll(new FileInputStream(file)); } catch (IOException ignored) { }
        }
        if (body == null) return notFound();
        return new WebResourceResponse("application/json", "utf-8", new ByteArrayInputStream(body));
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        hideSystemUi();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); // back on (after "TV off after ambient mode" let it go)
        if (web == null) return;
        web.onResume();
        web.resumeTimers();
        js("window.TV && TV.native && TV.native.resume(); window.TV && TV.remote && TV.remote.awake && TV.remote.awake(); window.TV && TV.sky && TV.sky.wake && TV.sky.wake()");
    }

    // while another app is open the home screen sleeps: no animation, no CPU
    @Override
    protected void onPause() {
        super.onPause();
        resumed = false;
        if (web == null) return;
        // another app is on screen: the wallpaper hands back its working memory (rebuilt in ~65 ms on return)
        web.evaluateJavascript("window.TV && TV.sky && TV.sky.sleep && TV.sky.sleep()", null);
        web.onPause();
        web.pauseTimers();
    }

    @Override
    protected void onDestroy() {
        if (packageReceiver != null) unregisterReceiver(packageReceiver);
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
