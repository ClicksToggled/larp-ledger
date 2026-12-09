package com.senuka.finance;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Fires at a reminder's time (alarms from ReminderStore only; not exported). */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (!ReminderStore.ACTION.equals(intent.getAction())) return;
        ReminderStore.show(ctx, intent.getIntExtra("nid", 7000), intent.getStringExtra("title"), intent.getStringExtra("body"));
    }
}
