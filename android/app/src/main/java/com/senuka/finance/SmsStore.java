package com.senuka.finance;

import android.content.Context;
import android.content.SharedPreferences;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

/** A small on-device queue of bank SMS bodies waiting for the page to turn them into transactions. */
final class SmsStore {
    static final String SENDER = "HNB";
    private static final String PREFS = "larp_sms", KEY = "queue";
    private static final int MAX = 200;

    private SmsStore() {}

    static boolean fromBank(String address) {
        return address != null && address.trim().equalsIgnoreCase(SENDER);
    }

    /** Stable id for a message: the same SMS read from the broadcast or the inbox gets the same id. */
    static String id(String body) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(body.trim().getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 10; i++) sb.append(String.format("%02x", h[i]));
            return sb.toString();
        } catch (Exception e) {
            return Integer.toHexString(body.trim().hashCode());
        }
    }

    static JSONObject entry(String body, long ts) throws Exception {
        JSONObject o = new JSONObject();
        o.put("id", id(body));
        o.put("body", body);
        o.put("ts", ts);
        return o;
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized JSONArray all(Context ctx) {
        try { return new JSONArray(prefs(ctx).getString(KEY, "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    static synchronized void add(Context ctx, String body, long ts) {
        try {
            JSONArray q = all(ctx);
            String id = id(body);
            for (int i = 0; i < q.length(); i++) if (id.equals(q.getJSONObject(i).optString("id"))) return;
            q.put(entry(body, ts));
            while (q.length() > MAX) q.remove(0);
            prefs(ctx).edit().putString(KEY, q.toString()).commit();
        } catch (Exception ignored) {}
    }

    static synchronized void remove(Context ctx, java.util.Set<String> ids) {
        try {
            JSONArray q = all(ctx), keep = new JSONArray();
            for (int i = 0; i < q.length(); i++) {
                JSONObject o = q.getJSONObject(i);
                if (!ids.contains(o.optString("id"))) keep.put(o);
            }
            prefs(ctx).edit().putString(KEY, keep.toString()).commit();
        } catch (Exception ignored) {}
    }
}
