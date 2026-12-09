package com.senuka.finance;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class LedgerActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppIconPlugin.class);
        registerPlugin(SmsBankPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
