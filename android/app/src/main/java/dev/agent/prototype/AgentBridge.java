package dev.agent.prototype;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

public class AgentBridge {
  private final Context context;
  private final WebView web;
  private final Handler main = new Handler(Looper.getMainLooper());
  private volatile ProviderStore providerStore;
  private final ProviderClient providerClient = new ProviderClient();

  public AgentBridge(Context context, WebView web) {
    this.context = context;
    this.web = web;
  }

  private synchronized ProviderStore providerStore() {
    if (providerStore == null) {
      try {
        providerStore = new ProviderStore(context);
      } catch (Exception ignored) {
        providerStore = null;
      }
    }
    return providerStore;
  }

  @JavascriptInterface
  public boolean isReady() {
    return isOperational();
  }

  @JavascriptInterface
  public boolean isOperational() {
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    return service != null && service.isOperational();
  }

  @JavascriptInterface
  public boolean isConnected() {
    return AgentAccessibilityService.getInstance() != null;
  }

  @JavascriptInterface
  public boolean isAccessibilityEnabled() {
    return accessibilityEnabled();
  }

  private boolean accessibilityEnabled() {
    try {
      String enabled = Settings.Secure.getString(
          context.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
      if (enabled == null) return false;
      ComponentName expected = new ComponentName(context, AgentAccessibilityService.class);
      TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
      splitter.setString(enabled);
      while (splitter.hasNext()) {
        ComponentName component = ComponentName.unflattenFromString(splitter.next());
        if (expected.equals(component)) return true;
      }
    } catch (Exception ignored) {
    }
    return false;
  }

  @JavascriptInterface
  public boolean isScreenShareSupported() {
    return Build.VERSION.SDK_INT >= 30;
  }

  @JavascriptInterface
  public void setBackgroundMode(boolean enabled) {
    Intent intent = new Intent(context, AgentRunService.class);
    if (enabled) {
      if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent);
      else context.startService(intent);
    } else {
      context.stopService(intent);
    }
  }

  @JavascriptInterface
  public boolean isBackgroundMode() {
    return AgentRunService.running;
  }

  @JavascriptInterface
  public void openAccessibilitySettings() {
    Intent intent;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      intent = new Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS",
          Uri.parse("package:" + context.getPackageName()));
    } else {
      intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
    }
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    context.startActivity(intent);
  }

  @JavascriptInterface
  public String execute(String tool, String args) {
    if ("open_app".equals(tool)) return openAppDirect(args);
    if ("open_url".equals(tool)) return openUrlDirect(args);
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    if (service == null && accessibilityEnabled()) {
      for (int i = 0; i < 25 && service == null; i++) {
        try {
          Thread.sleep(100);
        } catch (InterruptedException e) {
          Thread.currentThread().interrupt();
          break;
        }
        service = AgentAccessibilityService.getInstance();
      }
    }
    if (service == null) {
      boolean enabled = accessibilityEnabled();
      String message = enabled
          ? "Accessibility is enabled but still connecting. Wait a moment and try again."
          : "Accessibility is off. Enable Agent in Settings, then try again. I will continue with the rest.";
      return "{\"ok\":false,\"needsUser\":true,\"message\":\"" + message + "\"}";
    }
    try {
      return service.execute(tool, args == null || args.trim().isEmpty() ? "{}" : args);
    } catch (Exception e) {
      return needsUser("The on-device action failed: "
          + (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()));
    }
  }

  @JavascriptInterface
  public String observe() {
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    if (service == null) return "{\"ok\":false,\"error\":\"Accessibility is not connected\"}";
    return service.observe();
  }

  @JavascriptInterface
  public String executeAction(String json) {
    try {
      JSONObject action = new JSONObject(json);
      String type = action.optString("type", action.optString("tool", ""));
      if ("open_app".equals(type)) return openAppDirect(action.toString());
      if ("open_url".equals(type)) return openUrlDirect(action.toString());
      if ("wait".equals(type)) return "{\"ok\":true,\"message\":\"Waited\"}";
    } catch (Exception ignored) {
    }
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    if (service == null) return "{\"ok\":false,\"message\":\"Accessibility is not connected\"}";
    try {
      final JSONObject action = new JSONObject(json);
      return service.executeAction(action);
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  @JavascriptInterface
  public String nextAction(String goal, String observation, String memory) {
    ProviderStore store = providerStore();
    if (store == null) return providerError("Secure provider storage is unavailable");
    try {
      String id = store.activeId();
      JSONObject provider = store.get(id);
      if (provider == null) return providerError("No active AI provider");
      String key = provider.optString("key", "");
      JSONObject result = new ProviderClient().nextAction(provider, key, goal, observation, memory);
      return result.toString();
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  @JavascriptInterface
  public String getScreenFrame() {
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    return service != null ? service.getLastFrame() : "";
  }

  @JavascriptInterface
  public boolean startScreenShare() {
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    return service != null && service.startScreenShare();
  }

  @JavascriptInterface
  public void stopScreenShare() {
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    if (service != null) {
      service.stopScreenShare();
    }
  }

  @JavascriptInterface
  public void showFloatingIcon() {
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    if (service == null) {
      toast("Enable accessibility first");
      return;
    }
    main.post(service::showFloatingIcon);
  }

  @JavascriptInterface
  public void hideFloatingIcon() {
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    if (service != null) {
      main.post(service::hideFloatingIcon);
    }
  }

  @JavascriptInterface
  public void openApp(String pkg) {
    if (pkg == null || pkg.isEmpty()) {
      return;
    }
    PackageManager pm = context.getPackageManager();
    Intent launch = pm.getLaunchIntentForPackage(pkg);
    if (launch == null) {
      toast("App not found: " + pkg);
      return;
    }
    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    context.startActivity(launch);
  }

  private String openAppDirect(String json) {
    try {
      JSONObject a = new JSONObject(json == null || json.trim().isEmpty() ? "{}" : json);
      String pkg = a.optString("package", "");
      String name = a.optString("app", "");
      if (pkg.isEmpty() && !name.isEmpty()) pkg = resolvePackage(name);
      if (pkg.isEmpty()) return needsUser("Which app should I open?");
      Intent launch = context.getPackageManager().getLaunchIntentForPackage(pkg);
      if (launch == null) {
        return needsUser("I could not find " + (name.isEmpty() ? pkg : name) + " on this device.");
      }
      launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      context.startActivity(launch);
      boolean verified = false;
      for (int i = 0; i < 20; i++) {
        try {
          Thread.sleep(100);
        } catch (InterruptedException e) {
          Thread.currentThread().interrupt();
          break;
        }
        if (pkg.equals(foregroundPackage())) {
          verified = true;
          break;
        }
      }
      JSONObject out = new JSONObject();
      out.put("ok", true);
      out.put("verified", verified);
      out.put("package", pkg);
      out.put("message", "Opened " + (name.isEmpty() ? pkg : name)
          + (verified ? " · verified" : " · launched"));
      return out.toString();
    } catch (Exception e) {
      return needsUser("I could not open that app. " + (e.getMessage() == null ? "" : e.getMessage()));
    }
  }

  private String openUrlDirect(String json) {
    try {
      JSONObject a = new JSONObject(json == null || json.trim().isEmpty() ? "{}" : json);
      String url = a.optString("url", "");
      if (url.isEmpty()) return needsUser("Which URL should I open?");
      Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      context.startActivity(intent);
      JSONObject out = new JSONObject();
      out.put("ok", true);
      out.put("message", "Opened " + url);
      return out.toString();
    } catch (Exception e) {
      return needsUser("I could not open that URL.");
    }
  }

  private String resolvePackage(String name) {
    try {
      PackageManager pm = context.getPackageManager();
      Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
      List<ResolveInfo> apps = pm.queryIntentActivities(main, 0);
      for (ResolveInfo info : apps) {
        String label = info.loadLabel(pm).toString();
        String pkg = info.activityInfo.packageName;
        if (label.equalsIgnoreCase(name) || pkg.equalsIgnoreCase(name)
            || label.toLowerCase().contains(name.toLowerCase())) {
          return pkg;
        }
      }
    } catch (Exception ignored) {
    }
    return "";
  }

  private String needsUser(String message) {
    try {
      JSONObject out = new JSONObject();
      out.put("ok", false);
      out.put("needsUser", true);
      out.put("message", message);
      return out.toString();
    } catch (Exception e) {
      return "{\"ok\":false,\"needsUser\":true,\"message\":\"Could not open the app.\"}";
    }
  }

  private String foregroundPackage() {
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    return service == null ? "" : service.getForegroundPackage();
  }

  @JavascriptInterface
  public String listLaunchableApps() {
    try {
      PackageManager pm = context.getPackageManager();
      Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
      java.util.List<ResolveInfo> apps = pm.queryIntentActivities(main, 0);
      JSONArray out = new JSONArray();
      for (ResolveInfo info : apps) {
        JSONObject app = new JSONObject();
        app.put("name", info.loadLabel(pm).toString());
        app.put("package", info.activityInfo.packageName);
        out.put(app);
      }
      JSONObject result = new JSONObject();
      result.put("ok", true);
      result.put("apps", out);
      return result.toString();
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  @JavascriptInterface
  public String getDeviceProfile() {
    try {
      JSONObject out = DeviceProfile.snapshot(context);
      out.put("accessibilityEnabled", accessibilityEnabled());
      out.put("connected", AgentAccessibilityService.getInstance() != null);
      out.put("overlay", Settings.canDrawOverlays(context));
      android.app.NotificationManager nm =
          (android.app.NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
      out.put("notifications", nm != null && nm.areNotificationsEnabled());
      return out.toString();
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  @JavascriptInterface
  public boolean openDeviceSettings(String kind) {
    return DeviceProfile.open(context, kind);
  }

  @JavascriptInterface
  public String diagnostics() {
    JSONObject out = new JSONObject();
    try {
      out.put("accessibilityEnabled", accessibilityEnabled());
      out.put("connected", AgentAccessibilityService.getInstance() != null);
      out.put("screenShareSupported", isScreenShareSupported());
      out.put("sdk", Build.VERSION.SDK_INT);
      ProviderStore store = providerStore();
      out.put("providerStorage", store != null);
      out.put("providers", store != null ? store.list().length() : 0);
      out.put("activeProvider", store != null ? store.activeId() : "");
      out.put("overlay", Settings.canDrawOverlays(context));
      android.app.NotificationManager nm =
          (android.app.NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
      out.put("notifications", nm != null && nm.areNotificationsEnabled());
      out.put("ok", true);
    } catch (Exception e) {
      try {
        out.put("ok", false);
        out.put("error", e.getMessage());
      } catch (Exception ignored) {
      }
    }
    return out.toString();
  }

  @JavascriptInterface
  public String getDeviceInfo() {
    try {
      JSONObject out = new JSONObject();
      out.put("manufacturer", Build.MANUFACTURER);
      out.put("model", Build.MODEL);
      out.put("release", Build.VERSION.RELEASE);
      out.put("sdk", Build.VERSION.SDK_INT);
      return out.toString();
    } catch (Exception e) {
      return "{}";
    }
  }

  @JavascriptInterface
  public String listProviders() {
    ProviderStore store = providerStore();
    if (store == null) return providerError("Secure provider storage is unavailable");
    try {
      JSONObject out = new JSONObject();
      out.put("ok", true);
      out.put("providers", store.list());
      out.put("active", store.activeId());
      return out.toString();
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  @JavascriptInterface
  public String saveProvider(String json) {
    ProviderStore store = providerStore();
    if (store == null) return providerError("Secure provider storage is unavailable");
    try {
      JSONObject provider = store.save(new JSONObject(json));
      if (provider == null) return providerError("Could not save provider");
      JSONObject out = new JSONObject();
      out.put("ok", true);
      out.put("provider", provider);
      return out.toString();
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  @JavascriptInterface
  public String deleteProvider(String id) {
    ProviderStore store = providerStore();
    if (store == null) return providerError("Secure provider storage is unavailable");
    try {
      JSONObject out = new JSONObject();
      out.put("ok", true);
      out.put("removed", store.delete(id));
      return out.toString();
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  @JavascriptInterface
  public String setActiveProvider(String id) {
    ProviderStore store = providerStore();
    if (store == null) return providerError("Secure provider storage is unavailable");
    try {
      store.setActive(id);
      JSONObject out = new JSONObject();
      out.put("ok", true);
      return out.toString();
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  @JavascriptInterface
  public String testProvider(String json) {
    ProviderStore store = providerStore();
    if (store == null) return providerError("Secure provider storage is unavailable");
    try {
      JSONObject provider = new JSONObject(json);
      String key = provider.optString("key", "");
      if (key.isEmpty()) {
        JSONObject stored = store.get(provider.optString("id", ""));
        if (stored != null) key = stored.optString("key", "");
      }
      return providerClient.test(provider, key).toString();
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  @JavascriptInterface
  public String plan(String prompt, String toolsJson, String providerId) {
    return plan(prompt, toolsJson, providerId, "");
  }

  @JavascriptInterface
  public String plan(String prompt, String toolsJson, String providerId, String history) {
    ProviderStore store = providerStore();
    if (store == null) return providerError("Secure provider storage is unavailable");
    try {
      String id = providerId == null || providerId.isEmpty() ? store.activeId() : providerId;
      JSONObject provider = store.get(id);
      if (provider == null) return providerError("Select an AI provider first");
      String key = provider.optString("key", "");
      String kind = provider.optString("kind", "openai");
      if (key.isEmpty() && !"pollinations".equals(kind)) return providerError("Add an API key for this provider");
      return providerClient.plan(provider, key, prompt, toolsJson).toString();
    } catch (Exception e) {
      return providerError(e.getMessage());
    }
  }

  private String providerError(String message) {
    try {
      JSONObject out = new JSONObject();
      out.put("ok", false);
      out.put("error", message == null ? "Provider request failed" : message);
      return out.toString();
    } catch (Exception e) {
      return "{\"ok\":false,\"error\":\"Provider request failed\"}";
    }
  }

  @JavascriptInterface
  public void toast(String message) {
    main.post(() -> Toast.makeText(context, message, Toast.LENGTH_SHORT).show());
  }
}
