package com.senuka.finance;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Receives incoming SMS (even while the app is closed) and queues the ones from the bank.
 * Nothing is parsed or sent anywhere here: the page reads the queue and adds the transactions.
 */
public class SmsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
        SmsMessage[] parts = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (parts == null) return;
        // a long SMS arrives in several parts: join them per sender
        Map<String, StringBuilder> bodies = new LinkedHashMap<>();
        Map<String, Long> times = new LinkedHashMap<>();
        for (SmsMessage p : parts) {
            if (p == null) continue;
            String from = p.getDisplayOriginatingAddress();
            if (!SmsStore.fromBank(from)) continue;
            bodies.computeIfAbsent(from, k -> new StringBuilder()).append(p.getDisplayMessageBody());
            times.putIfAbsent(from, p.getTimestampMillis());
        }
        if (bodies.isEmpty()) return;
        for (Map.Entry<String, StringBuilder> e : bodies.entrySet()) {
            Long ts = times.get(e.getKey());
            SmsStore.add(ctx, e.getValue().toString(), ts != null ? ts : System.currentTimeMillis());
        }
        SmsBankPlugin.notifyNew();
    }
}
