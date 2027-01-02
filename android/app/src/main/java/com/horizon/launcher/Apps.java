package com.horizon.launcher;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.util.LruCache;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Installed apps: list, real banners/icons as PNG, brand color, launch.
 * Everything is cached on disk per app version, so a cold start (e.g. after standby) reads a few files
 * instead of loading every app's resources and re-encoding every banner.
 */
final class Apps {
    private static final LruCache<String, byte[]> images = new LruCache<String, byte[]>(2 * 1024 * 1024) /* the disk cache does the rest */ {
        @Override protected int sizeOf(String k, byte[] v) { return v.length; }
    };

    private static String listCache;
    private static Map<String, ActivityInfo> launchCache;

    static synchronized void clearCache() { images.evictAll(); listCache = null; launchCache = null; }

    private static synchronized Map<String, ActivityInfo> launchable(Context c) {
        if (launchCache != null) return launchCache;
        PackageManager pm = c.getPackageManager();
        Map<String, ActivityInfo> out = new LinkedHashMap<>();
        for (String cat : new String[]{Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER}) {
            Intent q = new Intent(Intent.ACTION_MAIN).addCategory(cat);
            for (ResolveInfo ri : pm.queryIntentActivities(q, 0)) {
                String pkg = ri.activityInfo.packageName;
                if (pkg.equals(c.getPackageName()) || out.containsKey(pkg)) continue;
                out.put(pkg, ri.activityInfo);
            }
        }
        launchCache = out;
        return out;
    }

    /** changes whenever the app is installed or updated */
    private static long version(ActivityInfo ai) {
        return new File(ai.applicationInfo.sourceDir).lastModified();
    }

    static synchronized String list(Context c) {
        if (listCache != null) return listCache;
        PackageManager pm = c.getPackageManager();
        File file = new File(c.getFilesDir(), "apps.json");
        String locale = Locale.getDefault().toString();
        JSONObject saved = null;
        try { saved = new JSONObject(new String(read(file), "UTF-8")); } catch (Exception ignored) { }
        if (saved != null && !locale.equals(saved.optString("locale"))) saved = null;
        JSONObject savedRows = saved == null ? new JSONObject() : saved.optJSONObject("rows");
        if (savedRows == null) savedRows = new JSONObject();

        JSONObject keep = new JSONObject();
        List<JSONObject> rows = new ArrayList<>();
        boolean changed = saved == null;
        for (Map.Entry<String, ActivityInfo> e : launchable(c).entrySet()) {
            try {
                ActivityInfo ai = e.getValue();
                long v = version(ai);
                JSONObject cached = savedRows.optJSONObject(e.getKey());
                JSONObject o;
                if (cached != null && cached.optLong("v") == v) {
                    o = cached;
                } else {
                    o = new JSONObject();
                    o.put("pkg", e.getKey());
                    o.put("label", String.valueOf(ai.loadLabel(pm)));
                    o.put("banner", banner(pm, ai) != null);
                    o.put("color", hex(brandColor(ai.loadIcon(pm))));
                    o.put("v", v);
                    changed = true;
                }
                keep.put(e.getKey(), o);
                rows.add(o);
            } catch (Exception ignored) { }
        }
        if (keep.length() != savedRows.length()) changed = true;
        if (changed) {
            try { write(file, new JSONObject().put("locale", locale).put("rows", keep).toString().getBytes("UTF-8")); } catch (Exception ignored) { }
        }
        // apps with TV banners first, then alphabetical
        Collections.sort(rows, (a, b) -> {
            int ba = a.optBoolean("banner") ? 0 : 1, bb = b.optBoolean("banner") ? 0 : 1;
            return ba != bb ? ba - bb : a.optString("label").compareToIgnoreCase(b.optString("label"));
        });
        listCache = new JSONArray(rows).toString();
        return listCache;
    }

    /** the app's TV banner, or null when it has none or ships an empty / transparent one */
    private static Drawable banner(PackageManager pm, ActivityInfo ai) {
        Drawable d = ai.loadBanner(pm);
        if (d == null) d = ai.applicationInfo.loadBanner(pm);
        if (d == null) return null;
        Bitmap probe = render(d, 64, 36);
        int solid = 0, lo = 255, hi = 0;
        for (int y = 0; y < 36; y += 2) for (int x = 0; x < 64; x += 2) {
            int p = probe.getPixel(x, y);
            if (Color.alpha(p) <= 40) continue;
            solid++;
            int lum = (Color.red(p) * 3 + Color.green(p) * 6 + Color.blue(p)) / 10;
            lo = Math.min(lo, lum); hi = Math.max(hi, lum);
        }
        // mostly transparent, or one flat color (placeholder banner): use the icon instead
        return solid > 64 * 36 / 4 * 0.4 && hi - lo > 14 ? d : null;
    }

    static byte[] image(Context c, String pkg, boolean wantBanner) {
        String key = pkg + (wantBanner ? "#b" : "#i");
        byte[] hit = images.get(key);
        if (hit != null) return hit;
        if (pkg.equals("~card")) { byte[] png = png(bitmap(Banner.empty(Banner.SLATE))); images.put(key, png); return png; } // Horizon's own cards
        ActivityInfo ai = launchable(c).get(pkg);
        if (ai == null) return null;
        File dir = new File(c.getCacheDir(), "img");
        String stem = pkg + (wantBanner ? CARD : ".i2.");
        File file = new File(dir, stem + version(ai) + ".png");
        if (file.isFile()) {
            try { byte[] png = read(file); images.put(key, png); return png; } catch (IOException ignored) { }
        }
        PackageManager pm = c.getPackageManager();
        Drawable d = wantBanner ? banner(pm, ai) : null;
        byte[] png;
        if (!wantBanner) png = png(render(ai.loadIcon(pm), 144, 144)); // a little above on-screen size: sharp, but 2x less memory
        else synchronized (DRAW) {   // one at a time: each needs a few MB while it is drawn
            int brand = brandColor(ai.loadIcon(pm));
            if (d == null) png = png(bitmap(Banner.empty(brand)));  // no banner: an empty card, the page puts icon and name on it
            else {
                Bitmap full = Bitmap.createBitmap(Banner.SW, Banner.SH, Bitmap.Config.ARGB_8888);
                full.eraseColor(Color.BLACK);
                d.setBounds(0, 0, Banner.SW, Banner.SH);
                d.draw(new Canvas(full));
                int[] px = new int[Banner.SW * Banner.SH];
                full.getPixels(px, 0, Banner.SW, 0, 0, Banner.SW, Banner.SH);
                full.recycle();
                png = png(bitmap(Banner.card(pkg, px, brand)));
            }
        }
        images.put(key, png);
        try {
            dir.mkdirs();
            java.util.regex.Pattern mine = java.util.regex.Pattern.compile(java.util.regex.Pattern.quote(pkg) + (wantBanner ? "\\.b" : "\\.i") + "[0-9X]?\\..*");
            File[] old = dir.listFiles((f, n) -> mine.matcher(n).matches()); // older versions of this app's image
            if (old != null) for (File f : old) f.delete();
            write(file, png);
        } catch (Exception ignored) { }
        return png;
    }

    /** version of the look (Banner.java): raise it whenever that changes, and every card is drawn again */
    private static final String CARD = ".b4.";
    private static final Object DRAW = new Object();

    private static Bitmap bitmap(int[] px) { return Bitmap.createBitmap(px, Banner.W, Banner.H, Bitmap.Config.ARGB_8888); }

    private static byte[] png(Bitmap b) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.PNG, 100, out);
        b.recycle();
        return out.toByteArray();
    }

    private static volatile boolean warming;

    /** draws the cards nobody asked for yet (the TV tools), quietly, so they are there when needed */
    static void warm(Context c) {
        if (warming) return;
        warming = true;
        final Context app = c.getApplicationContext();
        Thread t = new Thread(() -> {
            android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND);
            try {
                Thread.sleep(8000);
                File dir = new File(app.getCacheDir(), "img");
                for (Map.Entry<String, ActivityInfo> e : new ArrayList<>(launchable(app).entrySet()))
                    if (!new File(dir, e.getKey() + CARD + version(e.getValue()) + ".png").isFile()) image(app, e.getKey(), true);
            } catch (Exception ignored) { }
            warming = false;
        }, "cards");
        t.start();
    }

    private static byte[] read(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream((int) Math.max(1024, f.length()));
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    /** write to a temp file, then rename: a power cut never leaves a half-written cache */
    private static void write(File f, byte[] data) throws IOException {
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(data); }
        if (!tmp.renameTo(f)) { f.delete(); tmp.renameTo(f); }
    }

    private static Bitmap render(Drawable d, int w, int h) {
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        d.setBounds(0, 0, w, h);
        d.draw(cv);
        return b;
    }

    /** most saturated average of the icon: used for the card color and its glowing edge */
    private static int brandColor(Drawable icon) {
        Bitmap b = render(icon, 32, 32);
        double r = 0, g = 0, bl = 0, wsum = 0;
        float[] hsv = new float[3];
        for (int y = 0; y < 32; y++) for (int x = 0; x < 32; x++) {
            int p = b.getPixel(x, y);
            if (Color.alpha(p) < 128) continue;
            Color.colorToHSV(p, hsv);
            double w = 0.05 + hsv[1] * hsv[2];
            r += Color.red(p) * w; g += Color.green(p) * w; bl += Color.blue(p) * w; wsum += w;
        }
        if (wsum == 0) return Color.rgb(140, 150, 170);
        return Color.rgb((int) (r / wsum), (int) (g / wsum), (int) (bl / wsum));
    }

    private static String hex(int c) { return String.format("#%06x", c & 0xffffff); }

    static boolean launch(Context c, String pkg) {
        PackageManager pm = c.getPackageManager();
        Intent i = pm.getLeanbackLaunchIntentForPackage(pkg);
        if (i == null) i = pm.getLaunchIntentForPackage(pkg);
        if (i == null) return false;
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        c.startActivity(i);
        return true;
    }
}
