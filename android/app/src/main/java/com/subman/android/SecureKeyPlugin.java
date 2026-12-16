package com.subman.android;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Small native plugin that stores the API key securely:
 * AES/GCM/NoPadding with a 256-bit key inside AndroidKeyStore (non-exportable).
 * Random IV is packed with the ciphertext (base64) in the app's private preferences.
 * The key is never written to logs or backup files.
 */
@CapacitorPlugin(name = "SecureKey")
public class SecureKeyPlugin extends Plugin {

    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final String KEY_ALIAS = "subman_api_key";
    private static final String PREFS_NAME = "subman_secure";
    private static final String PREF_CIPHERTEXT = "api_key_ct";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int GCM_IV_BYTES = 12;
    private static final int GCM_TAG_BITS = 128;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private SecretKey getOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) {
            return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE);
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build();
        generator.init(spec);
        return generator.generateKey();
    }

    private void clearValue() {
        prefs().edit().remove(PREF_CIPHERTEXT).apply();
    }

    @PluginMethod
    public void set(PluginCall call) {
        String value = call.getString("value", "");
        if (value == null) value = "";
        if (value.isEmpty()) {
            clearValue();
            call.resolve();
            return;
        }
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
            byte[] iv = cipher.getIV();
            byte[] cipherText = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
            byte[] packed = new byte[iv.length + cipherText.length];
            System.arraycopy(iv, 0, packed, 0, iv.length);
            System.arraycopy(cipherText, 0, packed, iv.length, cipherText.length);
            prefs().edit().putString(PREF_CIPHERTEXT, Base64.encodeToString(packed, Base64.NO_WRAP)).apply();
            call.resolve();
        } catch (Exception e) {
            call.reject("secure key set failed", e);
        }
    }

    @PluginMethod
    public void get(PluginCall call) {
        JSObject ret = new JSObject();
        String stored = prefs().getString(PREF_CIPHERTEXT, null);
        if (stored == null || stored.isEmpty()) {
            ret.put("value", "");
            call.resolve(ret);
            return;
        }
        try {
            byte[] packed = Base64.decode(stored, Base64.NO_WRAP);
            if (packed.length <= GCM_IV_BYTES) {
                clearValue();
                ret.put("value", "");
                call.resolve(ret);
                return;
            }
            byte[] iv = new byte[GCM_IV_BYTES];
            byte[] cipherText = new byte[packed.length - GCM_IV_BYTES];
            System.arraycopy(packed, 0, iv, 0, GCM_IV_BYTES);
            System.arraycopy(packed, GCM_IV_BYTES, cipherText, 0, cipherText.length);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), new GCMParameterSpec(GCM_TAG_BITS, iv));
            ret.put("value", new String(cipher.doFinal(cipherText), StandardCharsets.UTF_8));
            call.resolve(ret);
        } catch (Exception e) {
            // Keystore key is gone (reinstall / restored data on another device) => clear stored value
            clearValue();
            ret.put("value", "");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        clearValue();
        call.resolve();
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            getOrCreateKey();
            ret.put("available", true);
        } catch (Exception e) {
            ret.put("available", false);
        }
        call.resolve(ret);
    }
}
