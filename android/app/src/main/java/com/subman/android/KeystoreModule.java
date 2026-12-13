package com.subman.android;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.security.KeyStore;
import java.security.SecureRandom;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

@CapacitorPlugin(name = "KeystoreModule")
public class KeystoreModule extends Plugin {

    private static final String TAG = "KeystoreModule";
    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final String KEY_ALIAS = "subman_aes_key";
    private static final String PREF_KEY = "subman_keystore_prefs";
    private static final String WRAPPED_KEY_KEY = "wrapped_key";
    private static final String AES_KEY_ALGORITHM = "AES";
    private static final String AES_GCM_NOPADDING = "AES/GCM/NoPadding";
    private static final int GCM_IV_LENGTH = 12;
    private static final int GCM_TAG_LENGTH = 16;

    private KeyStore keyStore;

    @Override
    public void load() {
        super.load();
        try {
            keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
            keyStore.load(null);
            ensureKeyExists();
        } catch (Exception e) {
            Log.e(TAG, "Failed to initialize Keystore", e);
        }
    }

    private void ensureKeyExists() throws Exception {
        if (!keyStore.containsAlias(KEY_ALIAS)) {
            KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
                    KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .setUserAuthenticationRequired(false)
                    .build();
            KeyGenerator keyGenerator = KeyGenerator.getInstance(AES_KEY_ALGORITHM, ANDROID_KEYSTORE);
            keyGenerator.init(spec);
            keyGenerator.generateKey();
        }
    }

    private SecretKey getSecretKey() throws Exception {
        Key key = keyStore.getKey(KEY_ALIAS, null);
        if (key instanceof SecretKey) {
            return (SecretKey) key;
        }
        throw new IllegalStateException("Key is not a SecretKey");
    }

    @PluginMethod
    public void encrypt(PluginCall call) {
        String plaintext = call.getString("plaintext");
        if (plaintext == null || plaintext.isEmpty()) {
            call.reject("Plaintext is required");
            return;
        }

        try {
            SecretKey secretKey = getSecretKey();
            Cipher cipher = Cipher.getInstance(AES_GCM_NOPADDING);

            byte[] iv = new byte[GCM_IV_LENGTH];
            new SecureRandom().nextBytes(iv);
            GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_LENGTH * 8, iv);

            cipher.init(Cipher.ENCRYPT_MODE, secretKey, spec);
            byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));

            // Export the key wrapped by the Keystore (for backup/restore if needed)
            // In this implementation, we store the raw key bytes encrypted with Keystore
            // Actually, we don't need to export the key - the Keystore protects it
            // We just need to store the IV and ciphertext. The key stays in Keystore.

            JSObject result = new JSObject();
            result.put("ciphertext", Base64.encodeToString(ciphertext, Base64.NO_WRAP));
            result.put("iv", Base64.encodeToString(iv, Base64.NO_WRAP));
            // wrappedKey is not needed since key stays in Android Keystore
            result.put("wrappedKey", "");
            call.resolve(result);
        } catch (Exception e) {
            Log.e(TAG, "Encryption failed", e);
            call.reject("Encryption failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void decrypt(PluginCall call) {
        String ciphertextB64 = call.getString("ciphertext");
        String ivB64 = call.getString("iv");
        String wrappedKey = call.getString("wrappedKey"); // Not used, key is in Keystore

        if (ciphertextB64 == null || ivB64 == null) {
            call.reject("Ciphertext and IV are required");
            return;
        }

        try {
            SecretKey secretKey = getSecretKey();
            Cipher cipher = Cipher.getInstance(AES_GCM_NOPADDING);

            byte[] iv = Base64.decode(ivB64, Base64.NO_WRAP);
            byte[] ciphertext = Base64.decode(ciphertextB64, Base64.NO_WRAP);

            GCMParameterSpec spec = new GCMParameterSpec(GCM_TAG_LENGTH * 8, iv);
            cipher.init(Cipher.DECRYPT_MODE, secretKey, spec);
            byte[] plaintextBytes = cipher.doFinal(ciphertext);
            String plaintext = new String(plaintextBytes, StandardCharsets.UTF_8);

            JSObject result = new JSObject();
            result.put("plaintext", plaintext);
            call.resolve(result);
        } catch (Exception e) {
            Log.e(TAG, "Decryption failed", e);
            call.reject("Decryption failed: " + e.getMessage());
        }
    }
}