package com.senuka.finance;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

/** Subscription renewal reminders: the page sends the full list, this schedules one alarm per item. */
final class ReminderStore {
    static final String ACTION = "com.senuka.finance.REMIND";
    private static final String PREFS = "larp_rem", ITEMS = "items", COUNT = "count", CHANNEL = "renewals";
    private static final int BASE = 7000, MAX = 120;

    private ReminderStore() {}

    /** Replaces every scheduled reminder with these items: [{at, title, body}]. */
    static synchronized void replace(Context ctx, JSONArray items) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        cancel(ctx, p.getInt(COUNT, 0));
        p.edit().putString(ITEMS, items.toString()).commit();
        schedule(ctx);
    }

    /** Schedules the stored items still in the future (after boot or an app update too). */
    static synchronized void schedule(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONArray items;
        try { items = new JSONArray(p.getString(ITEMS, "[]")); } catch (Exception e) { items = new JSONArray(); }
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        long now = System.currentTimeMillis();
        int n = Math.min(items.length(), MAX);
        for (int i = 0; i < n; i++) {
            JSONObject o = items.optJSONObject(i);
            if (o == null || am == null) continue;
            long at = o.optLong("at", 0);
            if (at <= now) continue;
            Intent it = new Intent(ctx, ReminderReceiver.class).setAction(ACTION)
                .putExtra("title", o.optString("title", "Subscription renews soon"))
                .putExtra("body", o.optString("body", ""))
                .putExtra("nid", BASE + i);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, BASE + i, it, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        }
        p.edit().putInt(COUNT, n).commit();
    }

    private static void cancel(Context ctx, int count) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        for (int i = 0; i < count; i++) {
            Intent it = new Intent(ctx, ReminderReceiver.class).setAction(ACTION);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, BASE + i, it, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pi != null) { am.cancel(pi); pi.cancel(); }
        }
    }

    static boolean enabled(Context ctx) {
        return NotificationManagerCompat.from(ctx).areNotificationsEnabled();
    }

    static void show(Context ctx, int id, String title, String body) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Subscription renewals", NotificationManager.IMPORTANCE_DEFAULT));
        }
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        PendingIntent tap = open == null ? null : PendingIntent.getActivity(ctx, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_renew)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        if (tap != null) b.setContentIntent(tap);
        try { nm.notify(id, b.build()); } catch (SecurityException ignored) {}
    }
}
