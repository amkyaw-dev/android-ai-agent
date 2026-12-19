package dev.agent.prototype;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class DeviceProfileTest {
  @Test
  public void mapsKnownOemSkins() {
    assertEquals("HyperOS / MIUI", DeviceProfile.skinFor("Xiaomi", "Redmi"));
    assertEquals("HyperOS / MIUI", DeviceProfile.skinFor("Xiaomi", "POCO"));
    assertEquals("One UI", DeviceProfile.skinFor("samsung", "samsung"));
    assertEquals("EMUI / HarmonyOS", DeviceProfile.skinFor("HUAWEI", "HONOR"));
    assertEquals("ColorOS", DeviceProfile.skinFor("OPPO", "OPPO"));
    assertEquals("Realme UI", DeviceProfile.skinFor("realme", "realme"));
    assertEquals("OxygenOS", DeviceProfile.skinFor("OnePlus", "OnePlus"));
    assertEquals("FuntouchOS / OriginOS", DeviceProfile.skinFor("vivo", "iQOO"));
    assertEquals("HiOS / XOS", DeviceProfile.skinFor("TECNO", "TECNO"));
    assertEquals("Pixel", DeviceProfile.skinFor("Google", "google"));
    assertEquals("Near-stock Android", DeviceProfile.skinFor("motorola", "motorola"));
    assertEquals("Android", DeviceProfile.skinFor("unknown", "unknown"));
  }

  @Test
  public void mapsAutostartComponents() {
    assertTrue(DeviceProfile.autostartComponent("Xiaomi", "Redmi").contains("com.miui.securitycenter"));
    assertTrue(DeviceProfile.autostartComponent("samsung", "samsung").contains("com.samsung.android.lool"));
    assertTrue(DeviceProfile.autostartComponent("HUAWEI", "HONOR").contains("com.huawei.systemmanager"));
    assertTrue(DeviceProfile.autostartComponent("OPPO", "OPPO").contains("com.coloros.safecenter"));
    assertTrue(DeviceProfile.autostartComponent("vivo", "iQOO").contains("com.vivo.permissionmanager"));
    assertEquals("", DeviceProfile.autostartComponent("Google", "google"));
  }
}
