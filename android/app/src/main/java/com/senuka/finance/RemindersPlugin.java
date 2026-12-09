package com.senuka.finance;

import android.Manifest;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;

/** Subscription reminders for the page: set({items:[{at,title,body}]}), status(), ask(). */
@CapacitorPlugin(name = "Reminders", permissions = @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS}))
public class RemindersPlugin extends Plugin {
    @PluginMethod
    public void set(PluginCall call) {
        JSArray items = call.getArray("items", new JSArray());
        try { ReminderStore.replace(getContext(), new JSONArray(items.toString())); }
        catch (Exception e) { call.reject("BAD_ITEMS"); return; }
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) { call.resolve(state()); }

    @PluginMethod
    public void ask(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "asked");
        } else call.resolve(state());
    }

    @PermissionCallback
    private void asked(PluginCall call) { call.resolve(state()); }

    private JSObject state() {
        JSObject r = new JSObject();
        r.put("granted", ReminderStore.enabled(getContext()));
        return r;
    }
}
