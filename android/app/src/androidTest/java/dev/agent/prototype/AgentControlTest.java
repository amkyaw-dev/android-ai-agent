package dev.agent.prototype;

import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ResolveInfo;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.List;

@RunWith(AndroidJUnit4.class)
public class AgentControlTest {
  @Test
  public void accessibilityServiceConfigIsDeclared() {
    Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
    Intent intent = new Intent("android.accessibilityservice.AccessibilityService");
    List<ResolveInfo> services = context.getPackageManager().queryIntentServices(intent, 0);
    boolean found = false;
    for (ResolveInfo info : services) {
      if (info.serviceInfo != null && info.serviceInfo.packageName.equals(context.getPackageName())) {
        found = true;
      }
    }
    assertTrue("Agent accessibility service should be declared", found);
  }

  @Test
  public void launchableAppsIncludeSelf() {
    Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
    Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
    List<ResolveInfo> apps = context.getPackageManager().queryIntentActivities(main, 0);
    boolean found = false;
    for (ResolveInfo info : apps) {
      if (info.activityInfo != null && info.activityInfo.packageName.equals(context.getPackageName())) {
        found = true;
      }
    }
    assertTrue("Device app registry should include the Agent app", found);
  }
}
