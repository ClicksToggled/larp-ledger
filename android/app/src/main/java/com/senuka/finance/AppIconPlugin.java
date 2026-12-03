package com.senuka.finance;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Switches the launcher icon by enabling one activity-alias from AndroidManifest.xml.
 * The switch is applied when the app goes to the background: changing the enabled launcher
 * component while the app is on screen can make Android close it.
 */
@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {

    private static final String DEFAULT = "ivory";
    private static final String PREFS = "larp_app_icon";
    private static final String KEY_PENDING = "pending";
    private static final Map<String, String> ALIASES = new LinkedHashMap<>();

    static {
        ALIASES.put("ivory", ".MainActivity");
        ALIASES.put("original", ".IconOriginal");
        ALIASES.put("coral", ".IconCoral");
        ALIASES.put("mint", ".IconMint");
        ALIASES.put("forest", ".IconForest");
        ALIASES.put("aurora", ".IconAurora");
        ALIASES.put("sunset", ".IconSunset");
        ALIASES.put("velvet", ".IconVelvet");
        ALIASES.put("shades", ".IconShades");
    }

    private ComponentName component(String key) {
        Context ctx = getContext();
        return new ComponentName(ctx.getPackageName(), "com.senuka.finance" + ALIASES.get(key));
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** The icon the launcher shows right now. */
    private String current() {
        PackageManager pm = getContext().getPackageManager();
        for (String key : ALIASES.keySet()) {
            int state = pm.getComponentEnabledSetting(component(key));
            boolean on = state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                || (state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && DEFAULT.equals(key));
            if (on) return key;
        }
        return DEFAULT;
    }

    @PluginMethod
    public void getIcon(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("icon", current());
        ret.put("pending", prefs().getString(KEY_PENDING, null));
        call.resolve(ret);
    }

    @PluginMethod
    public void setIcon(PluginCall call) {
        String key = call.getString("icon");
        if (key == null || !ALIASES.containsKey(key)) {
            call.reject("Unknown icon: " + key);
            return;
        }
        if (key.equals(current())) prefs().edit().remove(KEY_PENDING).apply();
        else prefs().edit().putString(KEY_PENDING, key).apply();
        JSObject ret = new JSObject();
        ret.put("icon", key);
        call.resolve(ret);
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        applyPending();
    }

    private void applyPending() {
        String key = prefs().getString(KEY_PENDING, null);
        if (key == null || !ALIASES.containsKey(key)) return;
        PackageManager pm = getContext().getPackageManager();
        // Enable the new alias first so there is never a moment with no launcher entry.
        pm.setComponentEnabledSetting(component(key),
            PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        for (String other : ALIASES.keySet()) {
            if (other.equals(key)) continue;
            pm.setComponentEnabledSetting(component(other),
                PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        }
        prefs().edit().remove(KEY_PENDING).apply();
    }
}
