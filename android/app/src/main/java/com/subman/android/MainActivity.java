package com.subman.android;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;

import java.util.ArrayList;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Register custom plugins
        registerPlugin(KeystoreModule.class);
    }

    @Override
    protected ArrayList<Class<? extends Plugin>> createPlugins() {
        ArrayList<Class<? extends Plugin>> plugins = super.createPlugins();
        plugins.add(KeystoreModule.class);
        return plugins;
    }
}
