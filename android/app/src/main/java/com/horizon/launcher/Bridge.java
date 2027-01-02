package com.horizon.launcher;

import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/** What the Horizon page can ask Android to do (window.Horizon in JavaScript). */
final class Bridge {
    private final MainActivity act;

    Bridge(MainActivity act) { this.act = act; }

    @JavascriptInterface public String apps() { return Apps.list(act); }

    @JavascriptInterface public boolean launch(String pkg) {
        try { return Apps.launch(act, pkg); } catch (Exception e) { return false; }
    }

    @JavascriptInterface public void openTvSettings() {
        try { act.startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
    }

    @JavascriptInterface public boolean canOverlay() {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(act);
    }

    @JavascriptInterface public void requestOverlay() {
        if (Build.VERSION.SDK_INT < 23) return;
        try {
            act.startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + act.getPackageName())));
        } catch (Exception e) {
            // some TVs hide this screen; the debloat tool can grant it instead
            try { act.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + act.getPackageName()))); } catch (Exception ignored) { }
        }
    }

    /** list: JSON [{k, n, ar, t (epoch ms), city}] of upcoming athans that are switched on */
    @JavascriptInterface public void schedule(String list, float volume) {
        AthanScheduler.save(act, list, volume);
        AthanScheduler.reschedule(act);
    }

    @JavascriptInterface public void testAthan(String key, String name, String ar, String time, String city) {
        AthanService.start(act, key, name, ar, time, city);
    }

    /* ---------- screen mirroring: the TV's own receivers (Google Cast, AirPlay, Miracast) ---------- */
    private static final String CAST = "com.google.android.apps.mediashell", AIRPLAY = "com.realtek.airplay2", MIRACAST = "com.tcl.miracast";

    private boolean has(String pkg) {
        try { return act.getPackageManager().getApplicationInfo(pkg, 0).enabled; } catch (Exception e) { return false; }
    }

    /** JSON {name, net: ethernet|wifi|none, wifi (radio on), cast, airplay, miracast} */
    @JavascriptInterface public String mirroring() {
        try {
            String name = Settings.Global.getString(act.getContentResolver(), "device_name");
            if (name == null || name.isEmpty()) name = Build.MODEL;
            String net = "none";
            ConnectivityManager cm = act.getSystemService(ConnectivityManager.class);
            NetworkCapabilities nc = cm == null ? null : cm.getNetworkCapabilities(cm.getActiveNetwork());
            if (nc != null) net = nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) ? "ethernet" : nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ? "wifi" : "other";
            boolean wifi = Settings.Global.getInt(act.getContentResolver(), Settings.Global.WIFI_ON, 0) != 0;
            return new JSONObject().put("name", name).put("net", net).put("wifi", wifi)
                .put("cast", has(CAST)).put("airplay", has(AIRPLAY)).put("miracast", has(MIRACAST)).toString();
        } catch (Exception e) { return "{}"; }
    }

    /** kind: cast | airplay | wifi — opens that receiver's own settings screen */
    @JavascriptInterface public boolean openMirroring(String kind) {
        Intent i;
        if ("cast".equals(kind)) i = new Intent("com.google.android.settings.CAST_RECEIVER_SETTINGS").setPackage(CAST);
        else if ("airplay".equals(kind)) i = new Intent("com.realtek.media.airplay2.LAUNCH_SETTINGS").setPackage(AIRPLAY);
        else if ("wifi".equals(kind)) i = new Intent(Settings.ACTION_WIFI_SETTINGS);
        else return false;
        try { act.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (Exception e) { return false; }
    }

    /** false: stop holding the screen on, so Android puts the TV in standby (its own screen-off timeout has long passed by then) */
    @JavascriptInterface public void keepAwake(boolean on) {
        act.runOnUiThread(() -> {
            if (on) act.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else act.getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    /** downloads url (a Horizon.apk) and opens Android's update confirmation; progress comes back as TV.updates.status() */
    @JavascriptInterface public void update(String url) { Updater.start(act, url); }

    /** the picture to show at the next start, and: the page is on screen now */
    @JavascriptInterface public void splash(String look) { Splash.save(act, look); }
    @JavascriptInterface public void ready() { act.runOnUiThread(act::splashDone); Apps.warm(act); }

    @JavascriptInterface public String version() {
        try { return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }
}
