package com.horizon.launcher;

import android.app.Activity;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.os.Build;
import android.view.View;

import java.io.InputStream;

/**
 * The last wallpaper, drawn by Android itself while the page is still loading, so the TV never shows a black screen.
 * The page hands over what it painted last ("place-light|top|middle|horizon colours|horizon") and says when it is ready;
 * the same sky, land and shade are used, so the change is a soft fade.
 */
final class Splash extends View {
    private static final String PREFS = "splash";
    private final Paint sky = new Paint(), shade = new Paint(), pic = new Paint(Paint.FILTER_BITMAP_FLAG);
    private volatile Bitmap land;
    private int z = 0xFF060A1E, u = 0xFF0C1434, h = 0xFF1A2448, line = 700;
    private boolean leaving;
    private Runnable shown;

    static void save(Context c, String look) { c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("look", look).apply(); }

    /** @param shown runs once, after the picture is on screen (or after half a second without one) */
    Splash(Activity act, Runnable shown) {
        super(act);
        this.shown = shown;
        String[] p = act.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("look", "sahara-night").split("\\|");
        try { if (p.length == 5) { z = rgb(p[1]); u = rgb(p[2]); h = rgb(p[3]); line = (int) Float.parseFloat(p[4]); } } catch (Exception ignored) { }
        final String file = p[0].replaceAll("[^a-z_-]", "");
        postDelayed(this::up, file.isEmpty() ? 0 : 500);
        Thread t = new Thread(() -> {
            BitmapFactory.Options o = new BitmapFactory.Options();
            if (Build.VERSION.SDK_INT >= 26) o.inPreferredConfig = Bitmap.Config.HARDWARE;
            try (InputStream in = act.getAssets().open("web/wallpapers/live/" + file + ".webp")) { land = BitmapFactory.decodeStream(in, null, o); } catch (Exception ignored) { }
            postInvalidate();
        }, "splash");
        t.setPriority(Thread.MAX_PRIORITY);
        t.start();
        postDelayed(this::leave, 9000); // never stays, whatever happens to the page
    }

    private static int rgb(String s) { String[] v = s.split(","); return 0xFF000000 | Integer.parseInt(v[0]) << 16 | Integer.parseInt(v[1]) << 8 | Integer.parseInt(v[2]); }
    private static int ink(float a) { return Math.round(a * 255) << 24 | 0x04060E; }

    @Override protected void onDraw(Canvas c) {
        c.save();
        c.scale(getWidth() / 1920f, getHeight() / 1080f);
        sky.setShader(new LinearGradient(0, 0, 0, line + 40, new int[]{z, u, h}, new float[]{0, .55f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(0, 0, 1920, 1080, sky);
        Bitmap b = land;
        if (b != null) { c.drawBitmap(b, null, new android.graphics.Rect(0, 0, 1920, 1080), pic); postDelayed(this::up, 20); }
        // the same shade as drawScrim() in shared/sky.js
        shade.setShader(new LinearGradient(0, 0, 0, 259, ink(.46f), ink(0), Shader.TileMode.CLAMP));
        c.drawRect(0, 0, 1920, 259, shade);
        shade.setShader(new LinearGradient(0, 1080, 0, 0, new int[]{ink(.70f), ink(.42f), ink(.30f), ink(0)}, new float[]{0, .30f, .40f, .52f}, Shader.TileMode.CLAMP));
        c.drawRect(0, 518, 1920, 1080, shade);
        c.translate(307, 346); c.scale(1, 518f / 1056);
        shade.setShader(new RadialGradient(0, 0, 1056, new int[]{ink(.40f), ink(0)}, new float[]{0, .85f}, Shader.TileMode.CLAMP));
        c.drawRect(-1056, -1056, 1056, 1056, shade);
        c.restore();
    }

    private void up() { Runnable r = shown; shown = null; if (r != null) r.run(); }

    void leave() {
        if (leaving) return;
        leaving = true;
        animate().alpha(0f).setDuration(350).withEndAction(() -> {
            if (getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup) getParent()).removeView(this);
            land = null;
        }).start();
    }
}
