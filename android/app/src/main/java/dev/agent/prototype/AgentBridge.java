package dev.agent.prototype;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

public class AgentBridge {
  private final Context context;
  private final WebView web;
  private final Handler main = new Handler(Looper.getMainLooper());

  public AgentBridge(Context context, WebView web) {
    this.context = context;
    this.web = web;
  }

  @JavascriptInterface
  public boolean isReady() {
    return AgentAccessibilityService.getInstance() != null;
  }

  @JavascriptInterface
  public boolean isScreenShareSupported() {
    return Build.VERSION.SDK_INT >= 30;
  }

  @JavascriptInterface
  public void openAccessibilitySettings() {
    Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    context.startActivity(intent);
  }

  @JavascriptInterface
  public String execute(String tool, String args) {
    AgentAccessibilityService service = AgentAccessibilityService.getInstance();
    if (service == null) {
      return "{\"ok\":false,\"needsUser\":true,\"message\":\"Accessibility is off. Enable Agent in Settings, then try again. I will continue with the rest.\"}";
    }
    final String[] result = new String[1];
    final CountDownLatch latch = new CountDownLatch(1);
    main.post(() -> {
      result[0] = service.execute(tool, args);
      latch.countDown();
    });
    try {
      latch.await(3, TimeUnit.SECONDS);
    } catch (InterruptedException ignored) {
    }
    return result[0] != null
        ? result[0]
        : "{\"ok\":false,\"needsUser\":true,\"message\":\"The on-device action timed out. Please do it manually; I will continue with the rest.\"}";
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
  public void toast(String message) {
    main.post(() -> Toast.makeText(context, message, Toast.LENGTH_SHORT).show());
  }
}
