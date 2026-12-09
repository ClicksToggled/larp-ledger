package com.senuka.finance;

import android.Manifest;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Settings;
import android.provider.Telephony;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;

/**
 * Bank SMS for the page: the queue SmsReceiver fills, a one-off read of recent inbox alerts,
 * and the SMS permission (checkPermissions / requestPermissions come from Plugin, alias "sms").
 */
@CapacitorPlugin(
    name = "SmsBank",
    permissions = @Permission(alias = "sms", strings = {Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS})
)
public class SmsBankPlugin extends Plugin {
    private static volatile SmsBankPlugin live;

    @Override
    public void load() { live = this; }

    @Override
    protected void handleOnDestroy() {
        if (live == this) live = null;
        super.handleOnDestroy();
    }

    /** Called by SmsReceiver: tell an open page that new bank messages are queued. */
    static void notifyNew() {
        SmsBankPlugin p = live;
        if (p != null) p.notifyListeners("sms", new JSObject(), true);
    }

    @PluginMethod
    public void pending(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("messages", toJs(SmsStore.all(getContext())));
        call.resolve(ret);
    }

    @PluginMethod
    public void ack(PluginCall call) {
        JSArray ids = call.getArray("ids");
        Set<String> set = new HashSet<>();
        try { if (ids != null) for (Object o : ids.toList()) set.add(String.valueOf(o)); } catch (Exception ignored) {}
        SmsStore.remove(getContext(), set);
        call.resolve();
    }

    /** Bank messages already in the inbox from the last `days` days (needs READ_SMS). */
    @PluginMethod
    public void inbox(PluginCall call) {
        int days = Math.max(1, Math.min(365, call.getInt("days", 30)));
        long since = System.currentTimeMillis() - days * 86400000L;
        JSONArray out = new JSONArray();
        try (Cursor c = getContext().getContentResolver().query(
                Telephony.Sms.Inbox.CONTENT_URI,
                new String[] {Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE},
                Telephony.Sms.DATE + " >= ?", new String[] {String.valueOf(since)},
                Telephony.Sms.DATE + " ASC")) {
            if (c != null) while (c.moveToNext()) {
                if (!SmsStore.fromBank(c.getString(0))) continue;
                String body = c.getString(1);
                if (body != null) out.put(SmsStore.entry(body, c.getLong(2)));
            }
        } catch (SecurityException e) {
            call.reject("SMS permission is off", "PERMISSION");
            return;
        } catch (Exception e) {
            call.reject("Could not read messages");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("messages", toJs(out));
        call.resolve(ret);
    }

    /** App info screen: where "Allow restricted settings" and the SMS permission live. */
    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    private static JSArray toJs(JSONArray a) {
        JSArray r = new JSArray();
        for (int i = 0; i < a.length(); i++) r.put(a.opt(i));
        return r;
    }
}
