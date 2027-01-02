package com.horizon.launcher;

import java.util.Arrays;

/**
 * Makes one matching set out of every app's own banner: the logo is lifted off its plain background, brought to the same
 * visual size as the others and set on a deep card in the app's own colour, lit from above. Banners that are real artwork stay.
 * Plain arithmetic on ARGB pixels (no Android classes), so polish/BannerTest.java can run it on a computer.
 */
final class Banner {
    static final int SW = 640, SH = 360, W = 320, H = 180; // source and card
    static final int SLATE = 0xFF6F80B8;

    /** artwork that already looks good */
    private static final String KEEP = " app.telezap.tv com.soulima.app app.radioreplay com.radio.radiomaroclive ";
    /** white parts inside these logos belong to them */
    private static final String SOLID = " com.flextv.livestore com.google.android.youtube.tv com.netflix.mediaclient ";
    /** a white logo on the brand's colour */
    private static final String WHITE = " lequipe.fr com.esaba.downloader ";

    private static boolean in(String list, String pkg) { return list.contains(" " + pkg + " "); }

    /** @return the finished card, W x H, with its soft corners and lit rim already in the picture: the TV only has to move it */
    static int[] card(String pkg, int[] src, int brand) { return finish(draw(pkg, src, brand)); }

    /** an empty card: for apps that only have an icon, and for Horizon's own cards */
    static int[] empty(int tone) { return finish(ground(tone, false)); }

    private static int[] finish(int[] px) {
        for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
            int in = 0, core = 0;
            for (int s = 0; s < 16; s++) {
                float sx = x + (s % 4 + .5f) / 4, sy = y + (s / 4 + .5f) / 4;
                if (inside(sx, sy, 0)) { in++; if (inside(sx, sy, 1.5f)) core++; }
            }
            int p = px[y * W + x];
            if (in == 0) { px[y * W + x] = 0; continue; }
            float top = Math.max(0, 1 - y / (H * .42f)), k = (in - core) / (float) in * (.11f + .36f * top * top);
            int r = p >> 16 & 255, g = p >> 8 & 255, b = p & 255;
            px[y * W + x] = rgb((int) (r + (255 - r) * k), (int) (g + (255 - g) * k), (int) (b + (255 - b) * k)) & 0xFFFFFF | in * 255 / 16 << 24;
        }
        return px;
    }

    /** continuous corners (a superellipse): the curve starts gently, unlike a quarter circle */
    private static boolean inside(float x, float y, float inset) {
        float r = 56 - inset, dx = Math.abs(x - W / 2f) - (W / 2f - 56), dy = Math.abs(y - H / 2f) - (H / 2f - 56);
        if (dx > r || dy > r) return false;
        if (dx <= 0 || dy <= 0) return true;
        return Math.pow(dx / r, 2.9) + Math.pow(dy / r, 2.9) <= 1;
    }

    private static int[] draw(String pkg, int[] src, int brand) {
        if (in(KEEP, pkg)) return art(src);
        float[][] plane = new float[3][];
        float rough = background(src, plane);
        if (rough > 15) return art(src);

        int n = SW * SH;
        float[] a = new float[n];
        int mid = at(plane, SW / 2, SH / 2);
        boolean light = lum(mid) > 165;
        float floor = rough > 3 ? .12f : .06f;
        for (int y = 0; y < SH; y++) for (int x = 0; x < SW; x++) {
            int i = y * SW + x;
            float m = 0;
            for (int c = 0; c < 3; c++) {
                float b = val(plane[c], x, y), v = (src[i] >> (16 - 8 * c) & 255) - b;
                m = Math.max(m, v > 0 ? v / Math.max(60, 255 - b) : -v / Math.max(60, b));
            }
            boolean edge = x < 8 || y < 8 || x >= SW - 8 || y >= SH - 8 || Math.min(x, SW - 1 - x) + Math.min(y, SH - 1 - y) < 64;   // corners: some banners come already rounded
            a[i] = edge || m < floor ? 0 : Math.min(1, (m - floor) / (.80f - floor));
        }
        if (light && in(SOLID, pkg)) fillHoles(a, src);

        // what colour is the logo, and how much of it is there?
        double wr = 0, wg = 0, wb = 0, ws = 0, sum = 0;
        int[] cols = new int[SW], rows = new int[SH];
        double[] hue = new double[36];
        for (int y = 0; y < SH; y++) for (int x = 0; x < SW; x++) {
            int i = y * SW + x;
            if (a[i] < .3f) continue;
            cols[x]++; rows[y]++;
            sum++;
            double k = Math.pow(sat(src[i]), 2) * (max(src[i]) / 255.0);
            hue[(int) (hsv(src[i])[0] / 10) % 36] += k;
            wr += k * (src[i] >> 16 & 255); wg += k * (src[i] >> 8 & 255); wb += k * (src[i] & 255); ws += k;
        }
        int x0 = 0, x1 = SW - 1, y0 = 0, y1 = SH - 1;   // a stray speck does not count as part of the logo
        while (x0 < SW - 1 && cols[x0] < 7) x0++;
        while (x1 > 0 && cols[x1] < 7) x1--;
        while (y0 < SH - 1 && rows[y0] < 7) y0++;
        while (y1 > 0 && rows[y1] < 7) y1--;
        int lw = x1 - x0 + 1, lh = y1 - y0 + 1;
        if (sum < n * .004 || lw < 40 || lh < 20 || sum > n * .6) return art(src);

        // logos of many colours, and yellow (muddy when dark), sit on slate
        double best = 0;
        for (int i = 0; i < 36; i++) best = Math.max(best, hue[(i + 35) % 36] + hue[i] + hue[(i + 1) % 36] + hue[(i + 34) % 36] + hue[(i + 2) % 36]);
        float[] avg = ws > 0 ? hsv(rgb((int) (wr / ws), (int) (wg / ws), (int) (wb / ws))) : new float[3];
        boolean pure = best > ws * .84 && !(avg[0] > 36 && avg[0] < 78);
        boolean coloured = !light && lum(mid) > 24 && sat(mid) > .35f;
        boolean white = in(WHITE, pkg), keepDark = pkg.equals("com.flextv.livestore"); // black outlines are part of IbPro's logo
        int tone = coloured || light && sat(mid) > .25f ? mid : ws > sum * .03 && !pure ? SLATE : ws > sum * .03 ? rgb((int) (wr / ws), (int) (wg / ws), (int) (wb / ws)) : sat(brand) > .45f && !light ? brand : SLATE;
        int[] out = ground(light && sat(mid) > .25f ? rgb(hsv(tone)[0], .85f, .8f) : tone, coloured || white);

        // same visual size for every logo: equal area, within a frame
        double k = Math.sqrt(17200.0 / ((double) lw * lh));
        k = Math.min(k, Math.min(W * .74 / lw, H * .60 / lh));
        int dw = (int) Math.round(lw * k), dh = (int) Math.round(lh * k), ox = (W - dw) / 2, oy = (H - dh) / 2;
        float[] la = new float[dw * dh], lr = new float[dw * dh], lg = new float[dw * dh], lb = new float[dw * dh];
        int ss = 4;
        for (int y = 0; y < dh; y++) for (int x = 0; x < dw; x++) {
            float A = 0, R = 0, G = 0, B = 0;
            for (int sy = 0; sy < ss; sy++) for (int sx = 0; sx < ss; sx++) {
                int px = Math.min(SW - 1, x0 + (int) ((x + (sx + .5) / ss) / k)), py = Math.min(SH - 1, y0 + (int) ((y + (sy + .5) / ss) / k)), i = py * SW + px;
                float q = a[i];
                if (q <= 0) continue;
                float[] c = new float[3];
                for (int j = 0; j < 3; j++) c[j] = clamp(((src[i] >> (16 - 8 * j) & 255) - (1 - q) * val(plane[j], px, py)) / q);
                if (white) c[0] = c[1] = c[2] = 255;
                else if (light && !keepDark) {   // dark lettering was made for a white card: turn it white
                    float l = .3f * c[0] + .59f * c[1] + .11f * c[2], mx = Math.max(c[0], Math.max(c[1], c[2])), mn = Math.min(c[0], Math.min(c[1], c[2]));
                    if (mx < 150 && (mx - mn < 60 || l < 70 && c[0] > c[1] && c[2] > c[1])) { c[0] = c[1] = c[2] = 248; if (q < .45f) q = q * q / .45f; /* faint ones are shadows */ }
                }
                A += q; R += q * c[0]; G += q * c[1]; B += q * c[2];
            }
            int o = y * dw + x;
            float t = ss * ss;
            la[o] = A / t; lr[o] = R / t; lg[o] = G / t; lb[o] = B / t;
        }
        shadow(out, la, dw, dh, ox, oy);
        for (int y = 0; y < dh; y++) for (int x = 0; x < dw; x++) {
            int o = y * dw + x, p = (oy + y) * W + ox + x;
            float q = 1 - la[o];
            out[p] = rgb((int) (lr[o] + q * (out[p] >> 16 & 255)), (int) (lg[o] + q * (out[p] >> 8 & 255)), (int) (lb[o] + q * (out[p] & 255)));
        }
        return out;
    }

    private static int[] ground(int tone, boolean strong) {
        float[] hsv = hsv(tone);
        float s = hsv[1] < .12f ? hsv[1] : Math.min(.92f, Math.max(.55f, hsv[1]));
        float top = strong ? Math.min(.80f, Math.max(.52f, hsv[2] * .84f)) : .34f, low = strong ? top * .44f : .10f;
        int A = rgb(hsv[0], s, top), B = rgb(hsv[0] + (strong ? -6 : 8), Math.min(1, s * 1.08f), low), L = rgb(hsv[0], s * .78f, strong ? Math.min(1, top * 1.35f) : .74f);
        int[] out = new int[W * H];
        for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
            float u = (x + .5f) / W, v = (y + .5f) / H;
            float t = smooth(Math.min(1, v * 1.04f));
            // one soft lamp above the card, its light falling behind the logo; corners fall away
            float dx = (u - .5f) * 1.5f, dy = v + .12f, lamp = (float) Math.exp(-(dx * dx * 2.6f + dy * dy * 2.3f)) * (strong ? .42f : .50f);
            float ex = (u - .5f) * 2, ey = (v - .46f) * 2, dark = 1 - .26f * smooth(Math.max(0, Math.min(1, (float) Math.sqrt(ex * ex + ey * ey) - .55f)));
            // a fine zellige lattice that only shows where the light leaves the card
            float z = lattice(x, y) * smooth(Math.max(0, Math.min(1, (u - .52f) / .48f))) * (.35f + .65f * v) * (strong ? .13f : .15f);
            float noise = ((x * 7 + y * 13 + (x ^ y) * 5) % 16) / 16f - .5f;   // keeps the dark gradient free of steps
            int[] c = new int[3];
            for (int j = 0; j < 3; j++) {
                int sh = 16 - 8 * j;
                float a = A >> sh & 255, b = B >> sh & 255, l = L >> sh & 255;
                float q = a + (b - a) * t;
                q += (l - q) * lamp;
                q *= dark;
                q += (l - q) * z;
                c[j] = (int) clamp(q + noise + .5f);
            }
            out[y * W + x] = rgb(c[0], c[1], c[2]);
        }
        return out;
    }

    /** lines of the star-and-cross pattern, 0 to 1 */
    private static float lattice(int px, int py) {
        float T = 46, r = T * .3536f, x = Math.abs(((px + 9) % T + T) % T - T / 2), y = Math.abs(((py + 2) % T + T) % T - T / 2);
        float d = Math.abs(Math.min(Math.max(x, y) - r, (x + y) * .7071f - r));
        return Math.max(0, Math.min(1, 1.25f - d));
    }

    /** the app's own artwork, only resized and settled at the edges */
    private static int[] art(int[] src) {
        int[] out = new int[W * H];
        for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
            int r = 0, g = 0, b = 0;
            for (int j = 0; j < 4; j++) { int p = src[(y * 2 + (j >> 1)) * SW + x * 2 + (j & 1)]; r += p >> 16 & 255; g += p >> 8 & 255; b += p & 255; }
            float ex = (x + .5f) / W * 2 - 1, ey = (y + .5f) / H * 2 - .92f, dark = (1 - .16f * smooth(Math.max(0, Math.min(1, (float) Math.sqrt(ex * ex + ey * ey) - .6f)))) / 4;
            out[y * W + x] = rgb((int) (r * dark), (int) (g * dark), (int) (b * dark));
        }
        return out;
    }

    private static void shadow(int[] out, float[] la, int dw, int dh, int ox, int oy) {
        float[] s = new float[W * H];
        for (int y = 0; y < dh; y++) for (int x = 0; x < dw; x++) { int p = (oy + y + 3) * W + ox + x; if (p < s.length) s[p] = la[y * dw + x]; }
        for (int pass = 0; pass < 2; pass++) { blur(s, 1, W, H, W); blur(s, W, H, W, 1); }
        for (int i = 0; i < out.length; i++) {
            float k = 1 - .42f * s[i];
            out[i] = rgb((int) ((out[i] >> 16 & 255) * k), (int) ((out[i] >> 8 & 255) * k), (int) ((out[i] & 255) * k));
        }
    }

    private static void blur(float[] s, int step, int len, int lines, int stride) {
        int R = 4;
        float[] t = new float[len];
        for (int l = 0; l < lines; l++) {
            int o = l * stride;
            float sum = 0;
            for (int i = 0; i < Math.min(len, R); i++) sum += s[o + i * step];
            for (int i = 0; i < len; i++) {
                if (i + R < len) sum += s[o + (i + R) * step];
                if (i - R - 1 >= 0) sum -= s[o + (i - R - 1) * step];
                t[i] = sum / (2 * R + 1);
            }
            for (int i = 0; i < len; i++) s[o + i * step] = t[i];
        }
    }

    /** white areas closed in by the logo become part of it (YouTube's play sign); holes of plain lettering stay open */
    private static void fillHoles(float[] a, int[] src) {
        int n = a.length;
        int[] mark = new int[n], stack = new int[n];
        for (int s = 0; s < n; s++) {
            if (mark[s] != 0 || a[s] > .25f) continue;
            int top = 0, from = 0, rim = 0, tint = 0;
            boolean open = false;
            int[] seen = stack;
            seen[top++] = s; mark[s] = 1;
            while (from < top) {
                int i = seen[from++], x = i % SW;
                if (x == 0 || x == SW - 1 || i < SW || i >= n - SW) open = true;
                for (int d = 0; d < 4; d++) {
                    int j = d == 0 ? (x > 0 ? i - 1 : -1) : d == 1 ? (x < SW - 1 ? i + 1 : -1) : d == 2 ? i - SW : i + SW;
                    if (j < 0 || j >= n || mark[j] == 1) continue;
                    if (a[j] > .25f) { rim++; if (sat(src[j]) > .22f || a[j] < .9f && lum(src[j]) > 40 && sat(src[j]) > .12f) tint++; continue; }
                    mark[j] = 1; seen[top++] = j;
                }
            }
            if (open || rim == 0) continue;
            boolean letters = tint < rim * .5 && top < 700 && !hasOutline(src);
            if (!letters) for (int i = 0; i < top; i++) a[seen[i]] = 1;
        }
        // the soft inner edge next to a filled area
        float[] b = a.clone();
        for (int i = SW + 1; i < n - SW - 1; i++) if (a[i] > .2f && a[i] < 1 && b[i - 1] > .2f && b[i + 1] > .2f && b[i - SW] > .2f && b[i + SW] > .2f) a[i] = 1;
    }

    /** IbPro's white letters are drawn with a black outline over red: many black and many red pixels */
    private static boolean hasOutline(int[] src) {
        int black = 0, red = 0;
        for (int i = 0; i < src.length; i += 7) { if (lum(src[i]) < 30) black++; else if (sat(src[i]) > .7f) red++; }
        return black > 0 && red > black * 1.5;
    }

    /** a plane (with twist) through the pixels along the border, per channel. @return how far the border is from it */
    private static float background(int[] src, float[][] plane) {
        int[] xs = new int[400], ys = new int[400];
        int n = 0;
        for (int i = 0; i < 70; i++) { int x = 50 + i * (SW - 100) / 69; xs[n] = x; ys[n++] = 10; xs[n] = x; ys[n++] = SH - 11; }
        for (int i = 0; i < 40; i++) { int y = 50 + i * (SH - 100) / 39; xs[n] = 10; ys[n++] = y; xs[n] = SW - 11; ys[n++] = y; }
        float worst = 0;
        for (int c = 0; c < 3; c++) {
            boolean[] skip = new boolean[n];
            float[] p = null;
            float[] err = new float[n];
            for (int round = 0; round < 3; round++) {   // twice more without the odd ones out (a logo that touches the border)
                double[][] m = new double[5][6];
                for (int i = 0; i < n; i++) {
                    if (skip[i]) continue;
                    double u = xs[i] / (double) SW, v = ys[i] / (double) SH, z = src[ys[i] * SW + xs[i]] >> (16 - 8 * c) & 255;
                    double[] f = {1, u, v, u * v, v * v * v * v};
                    for (int a = 0; a < 5; a++) { for (int b = 0; b < 5; b++) m[a][b] += f[a] * f[b]; m[a][5] += f[a] * z; }
                }
                p = solve(m);
                for (int i = 0; i < n; i++) err[i] = Math.abs((src[ys[i] * SW + xs[i]] >> (16 - 8 * c) & 255) - val(p, xs[i], ys[i]));
                float[] s = err.clone();
                Arrays.sort(s);
                float lim = Math.max(4, s[n * 3 / 4] * 2);
                for (int i = 0; i < n; i++) skip[i] = err[i] > lim;
                if (round == 2) worst = Math.max(worst, s[n * 85 / 100]);
            }
            plane[c] = p;
        }
        return worst;
    }

    private static float[] solve(double[][] m) {
        for (int i = 0; i < 5; i++) {
            int b = i;
            for (int r = i + 1; r < 5; r++) if (Math.abs(m[r][i]) > Math.abs(m[b][i])) b = r;
            double[] t = m[i]; m[i] = m[b]; m[b] = t;
            if (Math.abs(m[i][i]) < 1e-9) continue;
            for (int r = 0; r < 5; r++) if (r != i) { double k = m[r][i] / m[i][i]; for (int c = i; c < 6; c++) m[r][c] -= k * m[i][c]; }
        }
        float[] o = new float[5];
        for (int i = 0; i < 5; i++) o[i] = Math.abs(m[i][i]) < 1e-9 ? 0 : (float) (m[i][5] / m[i][i]);
        return o;
    }

    private static float val(float[] p, int x, int y) { float u = x / (float) SW, v = y / (float) SH; return clamp(p[0] + p[1] * u + p[2] * v + p[3] * u * v + p[4] * v * v * v * v); }
    private static int at(float[][] p, int x, int y) { return rgb((int) val(p[0], x, y), (int) val(p[1], x, y), (int) val(p[2], x, y)); }
    private static float clamp(float v) { return v < 0 ? 0 : v > 255 ? 255 : v; }
    private static float smooth(float t) { return t * t * (3 - 2 * t); }
    private static int rgb(int r, int g, int b) { return 0xFF000000 | Math.max(0, Math.min(255, r)) << 16 | Math.max(0, Math.min(255, g)) << 8 | Math.max(0, Math.min(255, b)); }
    private static int max(int p) { return Math.max(p >> 16 & 255, Math.max(p >> 8 & 255, p & 255)); }
    private static float sat(int p) { int mx = max(p), mn = Math.min(p >> 16 & 255, Math.min(p >> 8 & 255, p & 255)); return mx == 0 ? 0 : (mx - mn) / (float) mx; }
    private static float lum(int p) { return .3f * (p >> 16 & 255) + .59f * (p >> 8 & 255) + .11f * (p & 255); }

    private static float[] hsv(int p) {
        float r = p >> 16 & 255, g = p >> 8 & 255, b = p & 255, mx = max(p), d = sat(p) * mx, h = 0;
        if (d > 0) h = mx == r ? 60 * ((g - b) / d) : mx == g ? 60 * (2 + (b - r) / d) : 60 * (4 + (r - g) / d);
        return new float[]{(h + 360) % 360, sat(p), mx / 255};
    }

    private static int rgb(float h, float s, float v) {
        h = ((h % 360) + 360) % 360 / 60;
        float c = v * s, x = c * (1 - Math.abs(h % 2 - 1)), m = v - c, r = h < 1 || h >= 5 ? c : h < 2 || h >= 4 ? x : 0, g = h < 1 ? x : h < 3 ? c : h < 4 ? x : 0, b = h < 2 ? 0 : h < 3 ? x : h < 5 ? c : x;
        return rgb(Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255));
    }
}
