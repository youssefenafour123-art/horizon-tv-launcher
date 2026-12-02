package com.horizon.launcher;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;

/** Fires at prayer time: plays the athan only if the TV is on (a TV in standby stays off and silent), then arms the next one. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        long late = System.currentTimeMillis() - i.getLongExtra("t", 0);
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        boolean on = pm == null || pm.isInteractive();
        if (on && late < 10 * 60 * 1000) {
            AthanService.start(c, i.getStringExtra("k"), i.getStringExtra("n"), i.getStringExtra("ar"),
                    i.getStringExtra("time"), i.getStringExtra("city"));
        }
        AthanScheduler.reschedule(c);
    }
}
