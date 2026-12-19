package dev.agent.prototype;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.WindowManager;

import org.json.JSONObject;

import java.util.Locale;

/** Detects the phone type and maps it to an OEM control profile. */
public final class DeviceProfile {
  private DeviceProfile() {
  }

  public static String skinFor(String manufacturer, String brand) {
    String m = ((manufacturer == null ? "" : manufacturer) + " "
        + (brand == null ? "" : brand)).toLowerCase(Locale.US);
    if (m.contains("xiaomi") || m.contains("redmi") || m.contains("poco")) return "HyperOS / MIUI";
    if (m.contains("samsung")) return "One UI";
    if (m.contains("huawei") || m.contains("honor")) return "EMUI / HarmonyOS";
    if (m.contains("oneplus")) return "OxygenOS";
    if (m.contains("oppo")) return "ColorOS";
    if (m.contains("realme")) return "Realme UI";
    if (m.contains("vivo") || m.contains("iqoo")) return "FuntouchOS / OriginOS";
    if (m.contains("tecno") || m.contains("infinix") || m.contains("itel")) return "HiOS / XOS";
    if (m.contains("google")) return "Pixel";
    if (m.contains("motorola") || m.contains("nokia") || m.contains("sony")
        || m.contains("asus") || m.contains("nothing")) return "Near-stock Android";
    return "Android";
  }

  public static String autostartComponent(String manufacturer, String brand) {
    String m = ((manufacturer == null ? "" : manufacturer) + " "
        + (brand == null ? "" : brand)).toLowerCase(Locale.US);
    if (m.contains("xiaomi") || m.contains("redmi") || m.contains("poco")) {
      return "com.miui.securitycenter/com.miui.permcenter.autostart.AutoStartManagementActivity";
    }
    if (m.contains("samsung")) {
      return "com.samsung.android.lool/com.samsung.android.sm.ui.battery.BatteryActivity";
    }
    if (m.contains("huawei") || m.contains("honor")) {
      return "com.huawei.systemmanager/com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity";
    }
    if (m.contains("oneplus")) {
      return "com.oneplus.security/com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity";
    }
    if (m.contains("oppo") || m.contains("realme")) {
      return "com.coloros.safecenter/com.coloros.safecenter.permission.startup.StartupAppListActivity";
    }
    if (m.contains("vivo") || m.contains("iqoo")) {
      return "com.vivo.permissionmanager/com.vivo.permissionmanager.activity.BgStartUpManagerActivity";
    }
    if (m.contains("tecno") || m.contains("infinix") || m.contains("itel")) {
      return "com.transsion.phonemaster/com.ite.phonemaster.activity.AutoStartActivity";
    }
    return "";
  }

  public static JSONObject snapshot(Context context) {
    JSONObject out = new JSONObject();
    try {
      out.put("manufacturer", Build.MANUFACTURER);
      out.put("brand", Build.BRAND);
      out.put("model", Build.MODEL);
      out.put("device", Build.DEVICE);
      out.put("product", Build.PRODUCT);
      out.put("hardware", Build.HARDWARE);
      out.put("release", Build.VERSION.RELEASE);
      out.put("sdk", Build.VERSION.SDK_INT);
      out.put("skin", skinFor(Build.MANUFACTURER, Build.BRAND));
      out.put("autostart", autostartComponent(Build.MANUFACTURER, Build.BRAND));
      DisplayMetrics dm = new DisplayMetrics();
      WindowManager wm = (WindowManager) context.getSystemService(Context.WINDOW_SERVICE);
      if (wm != null) {
        wm.getDefaultDisplay().getRealMetrics(dm);
      }
      out.put("width", dm.widthPixels);
      out.put("height", dm.heightPixels);
      out.put("density", dm.densityDpi);
      out.put("locale", Locale.getDefault().toString());
      out.put("ok", true);
    } catch (Exception e) {
      try {
        out.put("ok", false);
        out.put("error", e.getMessage());
      } catch (Exception ignored) {
      }
    }
    return out;
  }

  public static boolean open(Context context, String kind) {
    try {
      String k = kind == null ? "" : kind;
      if ("autostart".equals(k)) {
        String component = autostartComponent(Build.MANUFACTURER, Build.BRAND);
        if (!component.isEmpty()) {
          String[] parts = component.split("/");
          Intent intent = new Intent();
          intent.setComponent(new ComponentName(parts[0], parts[1]));
          intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
          if (context.getPackageManager().resolveActivity(intent, 0) != null) {
            context.startActivity(intent);
            return true;
          }
        }
        k = "app";
      }
      Intent intent;
      if ("overlay".equals(k)) {
        intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:" + context.getPackageName()));
      } else if ("battery".equals(k)) {
        intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
      } else if ("app".equals(k)) {
        intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:" + context.getPackageName()));
      } else {
        intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      context.startActivity(intent);
      return true;
    } catch (Exception e) {
      return false;
    }
  }
}
