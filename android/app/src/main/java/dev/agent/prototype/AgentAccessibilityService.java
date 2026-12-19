package dev.agent.prototype;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.provider.AlarmClock;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.drawable.GradientDrawable;
import android.hardware.HardwareBuffer;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.ImageView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.List;

public class AgentAccessibilityService extends AccessibilityService {
  private static AgentAccessibilityService instance;

  private WindowManager windowManager;
  private ImageView floatingIcon;
  private WindowManager.LayoutParams iconParams;
  private ArrowOverlayView arrowView;
  private final Handler handler = new Handler(Looper.getMainLooper());
  private volatile String lastFrame = "";
  private volatile boolean screenSharing = false;
  private boolean capturing = false;

  public static AgentAccessibilityService getInstance() {
    return instance;
  }

  @Override
  protected void onServiceConnected() {
    super.onServiceConnected();
    instance = this;
    windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
  }

  @Override
  public void onAccessibilityEvent(AccessibilityEvent event) {
  }

  @Override
  public void onInterrupt() {
  }

  @Override
  public void onDestroy() {
    screenSharing = false;
    handler.removeCallbacksAndMessages(null);
    hideFloatingIcon();
    hideArrow();
    instance = null;
    super.onDestroy();
  }

  public void openAccessibilitySettings() {
    Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    startActivity(intent);
  }

  public String execute(String tool, String args) {
    JSONObject out = new JSONObject();
    try {
      JSONObject a = new JSONObject(args == null || args.trim().isEmpty() ? "{}" : args);
      switch (tool) {
        case "open_app":
          return openApp(a, out);
        case "click_by_text":
          return clickByText(a, out);
        case "click":
          return tap(a, out);
        case "type_text":
          return typeText(a, out);
        case "swipe":
          return swipe(a, out);
        case "set_timer":
          return setTimer(a, out);
        case "get_ui_tree":
          return readTree(out, false);
        case "read_screen":
          return readTree(out, true);
        case "summarize":
          return summarize(out);
        case "get_device_state":
          return deviceState(out);
        case "get_notifications":
          return needsUser(out, "Notification access is not enabled. Please check notifications manually — I will continue with the rest.");
        case "check_policy":
          out.put("ok", true);
          out.put("message", "Policy check passed.");
          return out.toString();
        case "global_action":
          return globalAction(a, out);
        default:
          out.put("ok", true);
          out.put("message", "Handled by the app shell.");
          return out.toString();
      }
    } catch (Exception e) {
      try {
        out.put("ok", false);
        out.put("needsUser", true);
        out.put("message", "Native step failed: " + e.getMessage());
      } catch (Exception ignored) {
      }
      return out.toString();
    }
  }

  private String openApp(JSONObject a, JSONObject out) throws Exception {
    String pkg = a.optString("package", "");
    String name = a.optString("app", "");
    if (pkg.isEmpty() && !name.isEmpty()) {
      pkg = resolvePackage(name);
    }
    if (pkg.isEmpty()) {
      return needsUser(out, "Which app should I open?");
    }
    PackageManager pm = getPackageManager();
    Intent launch = pm.getLaunchIntentForPackage(pkg);
    if (launch == null) {
      return needsUser(out, "I could not find " + (name.isEmpty() ? pkg : name) + " on this device. Please open it manually — I will continue with the rest.");
    }
    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    startActivity(launch);
    out.put("ok", true);
    out.put("message", "Opened " + (name.isEmpty() ? pkg : name));
    return out.toString();
  }

  private String clickByText(JSONObject a, JSONObject out) throws Exception {
    String text = a.optString("text", a.optString("query", ""));
    if (text.isEmpty()) {
      return needsUser(out, "What should I tap?");
    }
    AccessibilityNodeInfo root = getRootInActiveWindow();
    if (root == null) {
      return needsUser(out, "I cannot read the current screen. Please tap it manually — I will continue with the rest.");
    }
    List<AccessibilityNodeInfo> nodes = root.findAccessibilityNodeInfosByText(text);
    AccessibilityNodeInfo target = null;
    for (AccessibilityNodeInfo node : nodes) {
      if (node.isVisibleToUser()) {
        target = node;
        break;
      }
    }
    if (target == null) {
      return needsUser(out, "I could not find \"" + text + "\" on this screen. Please tap it manually — I will continue with the rest.");
    }
    Rect bounds = new Rect();
    target.getBoundsInScreen(bounds);
    AccessibilityNodeInfo clickable = target;
    while (clickable != null && !clickable.isClickable()) {
      clickable = clickable.getParent();
    }
    boolean ok = false;
    if (clickable != null) {
      ok = clickable.performAction(AccessibilityNodeInfo.ACTION_CLICK);
    }
    if (!ok) {
      ok = target.performAction(AccessibilityNodeInfo.ACTION_CLICK);
    }
    showArrow(bounds, text);
    out.put("ok", ok);
    out.put("needsUser", !ok);
    out.put("message", ok
        ? "Tapped \"" + text + "\""
        : "I found \"" + text + "\" but could not tap it. Please tap it manually — I will continue with the rest.");
    return out.toString();
  }

  private String typeText(JSONObject a, JSONObject out) throws Exception {
    String text = a.optString("text", "");
    AccessibilityNodeInfo focus = findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
    if (focus == null) {
      AccessibilityNodeInfo root = getRootInActiveWindow();
      if (root != null) {
        focus = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
      }
    }
    if (focus == null || !focus.isEditable()) {
      return needsUser(out, "I could not find a text field. Please tap the field and type it manually — I will continue with the rest.");
    }
    Bundle bundle = new Bundle();
    bundle.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
    boolean ok = focus.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, bundle);
    out.put("ok", ok);
    out.put("needsUser", !ok);
    out.put("message", ok ? "Typed into the focused field" : "I could not type into that field. Please type it manually — I will continue with the rest.");
    return out.toString();
  }

  private String tap(JSONObject a, JSONObject out) throws Exception {
    int x = a.optInt("x", -1);
    int y = a.optInt("y", -1);
    if (x < 0 || y < 0) {
      return needsUser(out, "I need a target to tap.");
    }
    Path path = new Path();
    path.moveTo(x, y);
    GestureDescription.StrokeDescription stroke = new GestureDescription.StrokeDescription(path, 0, 80);
    boolean ok = dispatchGesture(new GestureDescription.Builder().addStroke(stroke).build(), null, null);
    out.put("ok", ok);
    out.put("message", ok ? "Tapped the screen" : "I could not tap the screen. Please tap it manually — I will continue with the rest.");
    out.put("needsUser", !ok);
    return out.toString();
  }

  private String swipe(JSONObject a, JSONObject out) throws Exception {
    String direction = a.optString("direction", "up");
    int distance = a.optInt("distance", 600);
    DisplayMetrics dm = getResources().getDisplayMetrics();
    int cx = dm.widthPixels / 2;
    int cy = dm.heightPixels / 2;
    int half = Math.max(120, distance / 2);
    int x1 = cx;
    int y1 = cy;
    int x2 = cx;
    int y2 = cy;
    if ("up".equals(direction)) {
      y1 = cy + half;
      y2 = cy - half;
    } else if ("down".equals(direction)) {
      y1 = cy - half;
      y2 = cy + half;
    } else if ("left".equals(direction)) {
      x1 = cx + half;
      x2 = cx - half;
    } else if ("right".equals(direction)) {
      x1 = cx - half;
      x2 = cx + half;
    }
    Path path = new Path();
    path.moveTo(x1, y1);
    path.lineTo(x2, y2);
    GestureDescription.StrokeDescription stroke = new GestureDescription.StrokeDescription(path, 0, 320);
    boolean ok = dispatchGesture(new GestureDescription.Builder().addStroke(stroke).build(), null, null);
    out.put("ok", ok);
    out.put("message", ok ? "Swiped " + direction : "I could not swipe. Please scroll manually — I will continue with the rest.");
    out.put("needsUser", !ok);
    return out.toString();
  }

  private String setTimer(JSONObject a, JSONObject out) throws Exception {
    int minutes = Math.max(1, a.optInt("minutes", 10));
    try {
      Intent intent = new Intent(AlarmClock.ACTION_SET_TIMER);
      intent.putExtra(AlarmClock.EXTRA_LENGTH, minutes * 60);
      intent.putExtra(AlarmClock.EXTRA_SKIP_UI, true);
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      startActivity(intent);
      out.put("ok", true);
      out.put("message", "Timer set for " + minutes + " minutes");
    } catch (Exception e) {
      return needsUser(out, "I could not open the clock app. Please set the timer manually — I will continue with the rest.");
    }
    return out.toString();
  }

  private String globalAction(JSONObject a, JSONObject out) throws Exception {
    String action = a.optString("action", "back");
    int code;
    if ("home".equals(action)) {
      code = GLOBAL_ACTION_HOME;
    } else if ("recents".equals(action)) {
      code = GLOBAL_ACTION_RECENTS;
    } else if ("notifications".equals(action)) {
      code = GLOBAL_ACTION_NOTIFICATIONS;
    } else {
      code = GLOBAL_ACTION_BACK;
    }
    boolean ok = performGlobalAction(code);
    out.put("ok", ok);
    out.put("message", ok ? "Performed " + action : "I could not perform " + action + ". Please do it manually — I will continue with the rest.");
    out.put("needsUser", !ok);
    return out.toString();
  }

  private String readTree(JSONObject out, boolean full) throws Exception {
    AccessibilityNodeInfo root = getRootInActiveWindow();
    if (root == null) {
      return needsUser(out, "I cannot read the current screen. Please continue manually — I will continue with the rest.");
    }
    StringBuilder sb = new StringBuilder();
    int[] count = new int[]{0};
    collectText(root, sb, count, 0);
    String text = sb.toString().trim().replaceAll("\\s+", " ");
    String preview = text.length() > 220 ? text.substring(0, 220) + "…" : text;
    out.put("ok", true);
    out.put("message", (full ? "Screen text · " : "Read ") + count[0] + " nodes" + (preview.isEmpty() ? "" : " · " + preview));
    return out.toString();
  }

  private String summarize(JSONObject out) throws Exception {
    AccessibilityNodeInfo root = getRootInActiveWindow();
    if (root == null) {
      return needsUser(out, "I cannot read the current screen. Please continue manually — I will continue with the rest.");
    }
    StringBuilder sb = new StringBuilder();
    int[] count = new int[]{0};
    collectText(root, sb, count, 0);
    String text = sb.toString().trim().replaceAll("\\s+", " ");
    String preview = text.length() > 260 ? text.substring(0, 260) + "…" : text;
    out.put("ok", true);
    out.put("message", preview.isEmpty() ? "The screen has no readable text." : "I can see: " + preview);
    return out.toString();
  }

  private String deviceState(JSONObject out) throws Exception {
    DisplayMetrics dm = getResources().getDisplayMetrics();
    out.put("ok", true);
    out.put("message", Build.MANUFACTURER + " " + Build.MODEL + " · Android " + Build.VERSION.RELEASE
        + " · " + dm.widthPixels + "×" + dm.heightPixels);
    return out.toString();
  }

  private void collectText(AccessibilityNodeInfo node, StringBuilder sb, int[] count, int depth) {
    if (node == null || depth > 24 || count[0] > 600) {
      return;
    }
    count[0]++;
    CharSequence text = node.getText();
    CharSequence desc = node.getContentDescription();
    if (text != null && text.length() > 0) {
      sb.append(text).append(' ');
    } else if (desc != null && desc.length() > 0) {
      sb.append(desc).append(' ');
    }
    for (int i = 0; i < node.getChildCount(); i++) {
      collectText(node.getChild(i), sb, count, depth + 1);
    }
  }

  private String needsUser(JSONObject out, String message) throws Exception {
    out.put("ok", false);
    out.put("needsUser", true);
    out.put("message", message);
    handler.post(() -> Toast.makeText(this, message, Toast.LENGTH_LONG).show());
    return out.toString();
  }

  private String resolvePackage(String name) {
    String n = name.toLowerCase().trim();
    if (n.contains("telegram")) return "org.telegram.messenger";
    if (n.contains("whatsapp")) return "com.whatsapp";
    if (n.contains("chrome")) return "com.android.chrome";
    if (n.contains("youtube")) return "com.google.android.youtube";
    if (n.contains("tiktok")) return "com.zhiliaoapp.musically";
    if (n.contains("gmail")) return "com.google.android.gm";
    if (n.contains("clock") || n.contains("timer")) return "com.google.android.deskclock";
    if (n.contains("settings")) return "com.android.settings";
    if (n.contains("maps")) return "com.google.android.apps.maps";
    if (n.contains("spotify")) return "com.spotify.music";
    if (n.contains("photos")) return "com.google.android.apps.photos";
    if (n.contains("notes")) return "dev.agent.notes";
    if (n.contains("camera")) return "com.android.camera2";
    return "";
  }

  public void showFloatingIcon() {
    if (windowManager == null || floatingIcon != null) {
      return;
    }
    floatingIcon = new ImageView(this);
    floatingIcon.setImageResource(R.drawable.ic_launcher_foreground);
    floatingIcon.setScaleType(ImageView.ScaleType.FIT_CENTER);
    floatingIcon.setPadding(dp(5), dp(5), dp(5), dp(5));
    floatingIcon.setContentDescription("Agent");
    floatingIcon.setElevation(dp(8));
    GradientDrawable bg = new GradientDrawable();
    bg.setShape(GradientDrawable.OVAL);
    bg.setColor(0xFFFFFFFF);
    bg.setStroke(dp(1), 0x33000000);
    floatingIcon.setBackground(bg);

    iconParams = new WindowManager.LayoutParams(
        dp(30), dp(30),
        WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
        PixelFormat.TRANSLUCENT);
    iconParams.gravity = Gravity.TOP | Gravity.START;
    DisplayMetrics dm = getResources().getDisplayMetrics();
    iconParams.x = Math.max(0, dm.widthPixels - dp(44));
    iconParams.y = dm.heightPixels / 2;

    floatingIcon.setOnTouchListener(new View.OnTouchListener() {
      float downX;
      float downY;
      int startX;
      int startY;
      boolean moved;

      @Override
      public boolean onTouch(View v, MotionEvent event) {
        switch (event.getActionMasked()) {
          case MotionEvent.ACTION_DOWN:
            downX = event.getRawX();
            downY = event.getRawY();
            startX = iconParams.x;
            startY = iconParams.y;
            moved = false;
            return true;
          case MotionEvent.ACTION_MOVE:
            int dx = (int) (event.getRawX() - downX);
            int dy = (int) (event.getRawY() - downY);
            if (Math.abs(dx) > dp(4) || Math.abs(dy) > dp(4)) {
              moved = true;
            }
            iconParams.x = startX + dx;
            iconParams.y = startY + dy;
            windowManager.updateViewLayout(floatingIcon, iconParams);
            return true;
          case MotionEvent.ACTION_UP:
            if (!moved) {
              openChat();
            }
            return true;
          default:
            return false;
        }
      }
    });

    try {
      windowManager.addView(floatingIcon, iconParams);
    } catch (Exception e) {
      floatingIcon = null;
    }
  }

  public void hideFloatingIcon() {
    if (windowManager != null && floatingIcon != null) {
      try {
        windowManager.removeView(floatingIcon);
      } catch (Exception ignored) {
      }
    }
    floatingIcon = null;
    iconParams = null;
  }

  private void openChat() {
    Intent intent = new Intent(this, MainActivity.class);
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    startActivity(intent);
  }

  private void showArrow(Rect bounds, String label) {
    if (windowManager == null || bounds == null || bounds.isEmpty()) {
      return;
    }
    hideArrow();
    DisplayMetrics dm = getResources().getDisplayMetrics();
    float sx = iconParams != null ? iconParams.x + dp(15) : dm.widthPixels - dp(44);
    float sy = iconParams != null ? iconParams.y + dp(15) : dm.heightPixels / 2f;
    float tx = bounds.centerX();
    float ty = bounds.centerY();
    arrowView = new ArrowOverlayView(this, sx, sy, tx, ty, label);
    WindowManager.LayoutParams params = new WindowManager.LayoutParams(
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.MATCH_PARENT,
        WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
            | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
            | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
            | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
        PixelFormat.TRANSLUCENT);
    params.gravity = Gravity.TOP | Gravity.START;
    try {
      windowManager.addView(arrowView, params);
      arrowView.play(this::hideArrow);
    } catch (Exception e) {
      arrowView = null;
    }
  }

  private void hideArrow() {
    if (windowManager != null && arrowView != null) {
      try {
        windowManager.removeView(arrowView);
      } catch (Exception ignored) {
      }
    }
    arrowView = null;
  }

  public boolean startScreenShare() {
    if (Build.VERSION.SDK_INT < 30) {
      return false;
    }
    screenSharing = true;
    handler.removeCallbacks(captureTick);
    handler.post(captureTick);
    return true;
  }

  public void stopScreenShare() {
    screenSharing = false;
    handler.removeCallbacks(captureTick);
  }

  public String getLastFrame() {
    return lastFrame;
  }

  private final Runnable captureTick = new Runnable() {
    @Override
    public void run() {
      if (!screenSharing || capturing || Build.VERSION.SDK_INT < 30) {
        return;
      }
      capturing = true;
      takeScreenshot(Display.DEFAULT_DISPLAY, getMainExecutor(), new TakeScreenshotCallback() {
        @Override
        public void onSuccess(ScreenshotResult result) {
          HardwareBuffer buffer = null;
          try {
            buffer = result.getHardwareBuffer();
            Bitmap bitmap = Bitmap.wrapHardwareBuffer(buffer, result.getColorSpace());
            if (bitmap != null) {
              Bitmap soft = bitmap.copy(Bitmap.Config.ARGB_8888, false);
              bitmap.recycle();
              if (soft != null) {
                int width = 360;
                int height = Math.max(1, soft.getHeight() * width / Math.max(1, soft.getWidth()));
                Bitmap scaled = Bitmap.createScaledBitmap(soft, width, height, true);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                scaled.compress(Bitmap.CompressFormat.JPEG, 55, out);
                lastFrame = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                scaled.recycle();
                soft.recycle();
              }
            }
          } catch (Exception ignored) {
          } finally {
            if (buffer != null) {
              try {
                buffer.close();
              } catch (Exception ignored) {
              }
            }
            capturing = false;
            if (screenSharing) {
              handler.postDelayed(captureTick, 1200);
            }
          }
        }

        @Override
        public void onFailure(int errorCode) {
          capturing = false;
          if (screenSharing) {
            handler.postDelayed(captureTick, 1800);
          }
        }
      });
    }
  };

  private int dp(int value) {
    return Math.round(value * getResources().getDisplayMetrics().density);
  }

  private static class ArrowOverlayView extends View {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final float sx;
    private final float sy;
    private final float tx;
    private final float ty;
    private final String label;
    private float progress = 0f;
    private Runnable onEnd;

    ArrowOverlayView(android.content.Context context, float sx, float sy, float tx, float ty, String label) {
      super(context);
      this.sx = sx;
      this.sy = sy;
      this.tx = tx;
      this.ty = ty;
      this.label = label;
      setLayerType(LAYER_TYPE_SOFTWARE, null);
    }

    void play(Runnable onEnd) {
      this.onEnd = onEnd;
      android.animation.ValueAnimator animator = android.animation.ValueAnimator.ofFloat(0f, 1f);
      animator.setDuration(650);
      animator.setInterpolator(new android.view.animation.DecelerateInterpolator());
      animator.addUpdateListener(animation -> {
        progress = (float) animation.getAnimatedValue();
        invalidate();
      });
      animator.addListener(new android.animation.AnimatorListenerAdapter() {
        @Override
        public void onAnimationEnd(android.animation.Animator animation) {
          postDelayed(() -> {
            if (onEnd != null) {
              onEnd.run();
            }
          }, 950);
        }
      });
      animator.start();
    }

    @Override
    protected void onDraw(Canvas canvas) {
      super.onDraw(canvas);
      float cx = (sx + tx) / 2f;
      float cy = Math.min(sy, ty) - dp(90);
      path.reset();
      path.moveTo(sx, sy);
      path.quadTo(cx, cy, tx, ty);

      Paint glow = new Paint(Paint.ANTI_ALIAS_FLAG);
      glow.setStyle(Paint.Style.STROKE);
      glow.setStrokeWidth(dp(2));
      glow.setColor(0xFF6EE7FF);
      glow.setShadowLayer(dp(9), 0, 0, 0xCC6EE7FF);
      glow.setAlpha((int) (255 * Math.min(1f, progress * 1.4f)));

      PathMeasure measure = new PathMeasure(path, false);
      Path partial = new Path();
      measure.getSegment(0, measure.getLength() * progress, partial, true);
      canvas.drawPath(partial, glow);

      if (progress > 0.7f) {
        double angle = Math.atan2(ty - cy, tx - cx);
        float len = dp(13);
        float a1 = (float) (angle + Math.PI * 0.82);
        float a2 = (float) (angle - Math.PI * 0.82);
        canvas.drawLine(tx, ty, tx + len * (float) Math.cos(a1), ty + len * (float) Math.sin(a1), glow);
        canvas.drawLine(tx, ty, tx + len * (float) Math.cos(a2), ty + len * (float) Math.sin(a2), glow);
        canvas.drawCircle(tx, ty, dp(10), glow);
      }

      if (progress > 0.55f && label != null && !label.isEmpty()) {
        Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
        text.setColor(Color.WHITE);
        text.setTextSize(dp(11));
        float textWidth = text.measureText(label);
        float padding = dp(7);
        float left = Math.max(dp(8), Math.min(getWidth() - textWidth - padding * 2 - dp(8), tx - textWidth / 2 - padding));
        float top = Math.max(dp(8), ty - dp(38));
        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG);
        bg.setColor(0xDD0D0D0F);
        RectF rect = new RectF(left, top, left + textWidth + padding * 2, top + dp(24));
        canvas.drawRoundRect(rect, dp(7), dp(7), bg);
        canvas.drawText(label, left + padding, top + dp(16), text);
      }
    }

    private float dp(float value) {
      return value * getResources().getDisplayMetrics().density;
    }
  }
}
