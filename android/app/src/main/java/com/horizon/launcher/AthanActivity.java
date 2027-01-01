package com.horizon.launcher;

import android.animation.ObjectAnimator;
import android.animation.PropertyValuesHolder;
import android.app.Activity;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewPropertyAnimator;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.LinearInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Full-screen athan: the mosque in the light of the prayer, the prayer's name, and the words of the athan in calligraphy
 * as they are called. The lantern of the minaret glows with the voice and a star travels along the line while it plays.
 * Any remote button stops it. Measures are on a 1920 x 1080 stage, the same as the browser preview (shared/athan.js).
 * Pictures come from polish/athan.html; assets/athan/voice.json says when each call starts and how loud the voice is.
 */
public class AthanActivity extends Activity {
    private static final long STEP = 200; // ms between looks at the player
    private static AthanActivity open;
    private final Handler tick = new Handler(Looper.getMainLooper());
    private final Map<String, Bitmap> words = new HashMap<>();
    private final ImageView[] calls = new ImageView[2];
    private float unit, glow = 1f, length, step;
    private View bar, star, halo;
    private ImageView scene, name;
    private String voice = "";
    private float[] startsAt = {};
    private String[] said = {};
    private int call = -1;

    static void closeIfOpen() {
        AthanActivity a = open;
        if (a != null) a.runOnUiThread(a::finish);
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        open = this;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        // never switches the TV on: the athan only plays when the TV is already on (see AlarmReceiver)
        unit = getResources().getDisplayMetrics().widthPixels / 1920f;
        String k = getIntent().getStringExtra("k");
        final String key = k == null ? "isha" : k;
        if (key.equals("dhuhr")) glow = .45f; // a lamp hardly shows at noon

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFF070B1E);
        scene = picture(root, 0, 0, 1920, 1080);
        scene.setPivotX(px(1418)); scene.setPivotY(px(236));
        scene.setScaleX(1.06f); scene.setScaleY(1.06f);
        halo = new View(this);
        GradientDrawable h = new GradientDrawable();
        h.setGradientType(GradientDrawable.RADIAL_GRADIENT);
        h.setGradientRadius(px(320));
        h.setColors(new int[]{0xD9FFCE82, 0x57FFB460, 0x2EFFA85A, 0x12FFA050, 0x00FFA050});
        halo.setBackground(h);
        halo.setAlpha(0f);
        root.addView(halo, at(1098, -84, 640, 640));
        name = picture(root, 96, 66, 1100, 380);
        name.setContentDescription("It's time for " + getIntent().getStringExtra("n"));
        TextView meta = text(getIntent().getStringExtra("time") + "  ·  " + getIntent().getStringExtra("city"), 35, 0xE6FFFFFF, Gravity.START);
        root.addView(meta, at(96, 436, 1000, 52));
        for (int i = 0; i < 2; i++) calls[i] = picture(root, 96, 524, 1220, 270);

        View track = new View(this); track.setBackgroundColor(0x4DFFFFFF);
        root.addView(track, at(96, 986, 1728, 3));
        bar = new View(this); bar.setBackgroundColor(0xFFFFD67E);
        bar.setPivotX(0); bar.setScaleX(0);
        root.addView(bar, at(96, 986, 1728, 3));
        star = new Star(this);
        root.addView(star, at(79, 970, 35, 35));
        TextView hint = text("Press any button to stop", 24, 0xD6FFFFFF, Gravity.END);
        root.addView(hint, at(1224, 1012, 600, 38));

        setContentView(root);
        root.setAlpha(0f);
        root.animate().alpha(1f).setDuration(600).start();
        rise(meta, 250); rise(hint, 400);

        // the pictures are unpacked off the main thread, so nothing stutters while the page opens or a new call begins
        new Thread(() -> {
            Bitmap bg = load("bg-" + key), n = load("name-" + key);
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                scene.setImageBitmap(bg);
                scene.animate().alpha(1f).setDuration(500).start();
                ObjectAnimator z = ObjectAnimator.ofPropertyValuesHolder(scene, PropertyValuesHolder.ofFloat(View.SCALE_X, 1f), PropertyValuesHolder.ofFloat(View.SCALE_Y, 1f));
                z.setDuration(7000); z.setInterpolator(new DecelerateInterpolator(1.8f)); z.start();
                name.setImageBitmap(n);
                rise(name, 100);
            });
            try (InputStream in = getAssets().open("web/assets/athan/voice.json")) {
                byte[] b = new byte[in.available()];
                new DataInputStream(in).readFully(b);
                JSONObject j = new JSONObject(new String(b, "UTF-8"));
                JSONArray c = j.getJSONArray("calls");
                float[] t = new float[c.length()]; String[] w = new String[c.length()];
                Map<String, Bitmap> m = new HashMap<>();
                for (int i = 0; i < t.length; i++) {
                    t[i] = (float) c.getJSONArray(i).getDouble(0); w[i] = c.getJSONArray(i).getString(1);
                    if (!m.containsKey(w[i])) m.put(w[i], load("call-" + w[i]));
                }
                String v = j.getString("voice"); float len = (float) j.getDouble("length"), st = (float) j.getDouble("step");
                runOnUiThread(() -> { words.putAll(m); startsAt = t; said = w; voice = v; length = len; step = st; });
            } catch (Exception ignored) { /* no words: the page still shows the prayer and the line */ }
        }, "athan-pictures").start();

        tick.post(new Runnable() {
            @Override public void run() {
                AthanService s = AthanService.instance;
                if (s != null) follow(s.position(), s.duration());
                tick.postDelayed(this, STEP);
            }
        });
    }

    /** where the recording is, in seconds */
    private void follow(float sec, float dur) {
        if (dur <= 0) return;
        float p = Math.min(1f, sec / dur);
        glide(bar).scaleX(p).start();
        glide(star).translationX(px(1728) * p).start();
        if (voice.isEmpty() || Math.abs(dur - length) > 1.5f) return; // another recording: no words
        float v = (voice.charAt(Math.max(0, Math.min(voice.length() - 1, (int) (sec / step)))) - 'a') / 25f;
        glide(halo).alpha((.12f + .8f * v) * glow).scaleX(.85f + .3f * v).scaleY(.85f + .3f * v).start();
        int n = -1;
        while (n + 1 < startsAt.length && startsAt[n + 1] <= sec) n++;
        if (n == call || n < 0) return;
        ImageView in = calls[n & 1], out = calls[1 - (n & 1)];
        call = n;
        out.animate().alpha(0f).setStartDelay(0).setDuration(450).start();
        in.setImageBitmap(words.get(said[n]));
        in.setAlpha(0f); in.setTranslationY(px(14));
        in.animate().alpha(1f).translationY(0).setStartDelay(250).setDuration(800).setInterpolator(new DecelerateInterpolator(2f)).start();
    }

    private static ViewPropertyAnimator glide(View v) { return v.animate().setDuration(STEP + 60).setInterpolator(LINEAR); }
    private static final LinearInterpolator LINEAR = new LinearInterpolator();

    private ImageView picture(FrameLayout root, int x, int y, int w, int h) {
        ImageView v = new ImageView(this);
        v.setScaleType(ImageView.ScaleType.FIT_XY);
        v.setAlpha(0f);
        root.addView(v, at(x, y, w, h));
        return v;
    }

    private Bitmap load(String file) {
        BitmapFactory.Options o = new BitmapFactory.Options();
        if (Build.VERSION.SDK_INT >= 26) o.inPreferredConfig = Bitmap.Config.HARDWARE;
        try (InputStream in = getAssets().open("web/assets/athan/" + file + ".webp")) { return BitmapFactory.decodeStream(in, null, o); }
        catch (IOException e) { return null; }
    }

    private void rise(View v, long delay) {
        v.setAlpha(0f);
        v.setTranslationY(px(20));
        v.animate().alpha(1f).translationY(0).setStartDelay(delay).setDuration(900).setInterpolator(new DecelerateInterpolator(2f)).start();
    }

    private TextView text(String s, float size, int color, int gravity) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setSingleLine(true);
        t.setIncludeFontPadding(false);
        t.setTextSize(TypedValue.COMPLEX_UNIT_PX, px(size));
        t.setTextColor(color);
        t.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
        t.setGravity(gravity | Gravity.CENTER_VERTICAL);
        t.setTextDirection(View.TEXT_DIRECTION_LTR);
        return t;
    }

    private float px(float v) { return v * unit; }

    private FrameLayout.LayoutParams at(int x, int y, int w, int h) {
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(Math.round(px(w)), Math.max(1, Math.round(px(h))), Gravity.TOP | Gravity.LEFT);
        p.leftMargin = Math.round(px(x)); p.topMargin = Math.round(px(y));
        return p;
    }

    /** the eight-pointed star of the prayer timeline */
    private static class Star extends View {
        private static final float[] P = {50, 0, 62, 21, 85, 15, 79, 38, 100, 50, 79, 62, 85, 85, 62, 79, 50, 100, 38, 79, 15, 85, 21, 62, 0, 50, 21, 38, 15, 15, 38, 21};
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();

        Star(Context c) { super(c); paint.setColor(0xFFFFD67E); }

        @Override protected void onDraw(Canvas c) {
            float s = getWidth() / 100f;
            path.rewind();
            for (int i = 0; i < P.length; i += 2) { if (i == 0) path.moveTo(P[i] * s, P[i + 1] * s); else path.lineTo(P[i] * s, P[i + 1] * s); }
            path.close();
            c.drawPath(path, paint);
        }
    }

    @Override
    public boolean onKeyDown(int code, KeyEvent e) {
        // volume keys keep working; every other button stops the athan
        if (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN || code == KeyEvent.KEYCODE_VOLUME_MUTE) return super.onKeyDown(code, e);
        AthanService.stop(this);
        finish();
        return true;
    }

    @Override
    protected void onDestroy() {
        tick.removeCallbacksAndMessages(null);
        if (open == this) open = null;
        super.onDestroy();
    }
}
