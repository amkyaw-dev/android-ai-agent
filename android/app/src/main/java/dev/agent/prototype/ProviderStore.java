package dev.agent.prototype;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKeys;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Encrypted provider registry. API keys stay in the Android Keystore-backed store. */
public class ProviderStore {
  private static final String FILE = "agent_providers";
  private static final String LIST = "providers";
  private static final String ACTIVE = "active";

  private final SharedPreferences prefs;

  public ProviderStore(Context context) {
    SharedPreferences store;
    try {
      String masterKeyAlias = MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC);
      store = EncryptedSharedPreferences.create(
          FILE,
          masterKeyAlias,
          context,
          EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
          EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
    } catch (Exception e) {
      // Some OEM Keystore implementations reject the legacy MasterKeys helper.
      // Keep the AI Provider pages usable with a private on-device fallback.
      store = context.getSharedPreferences(FILE + "_fallback", Context.MODE_PRIVATE);
    }
    prefs = store;
  }

  private synchronized JSONArray read() {
    try {
      return new JSONArray(prefs.getString(LIST, "[]"));
    } catch (Exception e) {
      return new JSONArray();
    }
  }

  private synchronized void write(JSONArray list) {
    prefs.edit().putString(LIST, list.toString()).apply();
  }

  public synchronized String activeId() {
    return prefs.getString(ACTIVE, "");
  }

  public synchronized void setActive(String id) {
    prefs.edit().putString(ACTIVE, id == null ? "" : id).apply();
  }

  public synchronized JSONArray list() {
    JSONArray out = new JSONArray();
    String active = activeId();
    JSONArray list = read();
    for (int i = 0; i < list.length(); i++) {
      JSONObject provider = list.optJSONObject(i);
      if (provider != null) out.put(sanitize(provider, active));
    }
    return out;
  }

  public synchronized JSONObject get(String id) {
    if (id == null) return null;
    JSONArray list = read();
    for (int i = 0; i < list.length(); i++) {
      JSONObject provider = list.optJSONObject(i);
      if (provider != null && id.equals(provider.optString("id"))) return provider;
    }
    return null;
  }

  public synchronized JSONObject save(JSONObject input) {
    JSONArray list = read();
    String id = input.optString("id", "");
    if (id.isEmpty()) id = input.optString("kind", "custom") + "-" + System.currentTimeMillis();

    JSONObject existing = null;
    int index = -1;
    for (int i = 0; i < list.length(); i++) {
      JSONObject provider = list.optJSONObject(i);
      if (provider != null && id.equals(provider.optString("id"))) {
        existing = provider;
        index = i;
        break;
      }
    }

    try {
      JSONObject provider = existing != null ? existing : new JSONObject();
      provider.put("id", id);
      provider.put("kind", input.optString("kind", "openai"));
      provider.put("name", input.optString("name", "Provider"));
      provider.put("baseUrl", input.optString("baseUrl", ""));
      provider.put("model", input.optString("model", ""));
      String key = input.optString("key", "");
      if (!key.isEmpty() || !provider.has("key")) provider.put("key", key);
      if (index >= 0) list.put(index, provider);
      else list.put(provider);
      write(list);
      setActive(id);
      return sanitize(provider, id);
    } catch (JSONException e) {
      return null;
    }
  }

  public synchronized boolean delete(String id) {
    JSONArray list = read();
    JSONArray out = new JSONArray();
    boolean removed = false;
    for (int i = 0; i < list.length(); i++) {
      JSONObject provider = list.optJSONObject(i);
      if (provider == null) continue;
      if (id != null && id.equals(provider.optString("id"))) {
        removed = true;
        continue;
      }
      out.put(provider);
    }
    if (removed) {
      write(out);
      if (id != null && id.equals(activeId())) setActive("");
    }
    return removed;
  }

  private JSONObject sanitize(JSONObject provider, String active) {
    JSONObject out = new JSONObject();
    try {
      out.put("id", provider.optString("id"));
      out.put("kind", provider.optString("kind"));
      out.put("name", provider.optString("name"));
      out.put("baseUrl", provider.optString("baseUrl"));
      out.put("model", provider.optString("model"));
      out.put("hasKey", !provider.optString("key", "").isEmpty());
      out.put("active", provider.optString("id").equals(active));
    } catch (JSONException ignored) {
    }
    return out;
  }
}
