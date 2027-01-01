package com.horizon.launcher;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Self-update: downloads the newer Horizon.apk from the GitHub release, then hands it to Android's installer.
 *  Android always shows its own "update this app?" confirmation; Horizon can't install silently. */
final class Updater {
    private static volatile boolean busy;

    private Updater() { }

    static boolean canInstall(Context c) {
        return Build.VERSION.SDK_INT < 26 || c.getPackageManager().canRequestPackageInstalls();
    }

    static void start(MainActivity act, String url) {
        if (busy) return;
        if (!canInstall(act)) {
            // one-time: "Install unknown apps" for Horizon. Back from that screen and select Update again.
            try {
                act.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.getPackageName()))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                status(act, "permission", 0);
            } catch (Exception e) { status(act, "failed", 0); }
            return;
        }
        busy = true;
        new Thread(() -> {
            File apk = new File(act.getCacheDir(), "update.apk");
            try {
                download(act, url, apk);
                install(act, apk);
                status(act, "confirm", 100);
            } catch (Exception e) {
                apk.delete();
                status(act, "failed", 0);
            } finally { busy = false; }
        }, "horizon-update").start();
    }

    private static void download(MainActivity act, String url, File out) throws Exception {
        HttpURLConnection con = null;
        // GitHub answers with redirects to its file host; follow them by hand so https → https hops always work
        for (int hop = 0; hop < 6; hop++) {
            con = (HttpURLConnection) new URL(url).openConnection();
            con.setInstanceFollowRedirects(false);
            con.setConnectTimeout(15000);
            con.setReadTimeout(30000);
            int code = con.getResponseCode();
            if (code / 100 == 3) { url = new URL(new URL(url), con.getHeaderField("Location")).toString(); con.disconnect(); continue; }
            if (code != 200) throw new Exception("HTTP " + code);
            break;
        }
        long total = con.getContentLengthLong(), done = 0;
        int last = -1;
        try (InputStream in = con.getInputStream(); OutputStream os = new FileOutputStream(out)) {
            byte[] buf = new byte[64 * 1024];
            for (int n; (n = in.read(buf)) > 0; ) {
                os.write(buf, 0, n);
                done += n;
                int pct = total > 0 ? (int) (done * 100 / total) : 0;
                if (pct / 5 != last / 5) { last = pct; status(act, "downloading", pct); }
            }
        } finally { con.disconnect(); }
        if (total > 0 && done != total) throw new Exception("short download");
    }

    /** Android's standard installer: "update this app?", then a done screen whose "Open" brings Horizon back
     *  (Android won't let an app return to the front by itself after replacing itself). */
    private static void install(MainActivity act, File apk) {
        Intent i = new Intent(Intent.ACTION_INSTALL_PACKAGE).setData(ApkProvider.uri(act))
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        act.startActivity(i);
    }

    static void status(Context c, String what, int pct) {
        MainActivity a = MainActivity.current;
        if (a != null) a.js("window.TV && TV.updates && TV.updates.status('" + what + "'," + pct + ")");
    }
}
