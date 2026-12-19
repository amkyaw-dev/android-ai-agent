package dev.agent.prototype;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;

/** Keeps the automation process alive when Agent is sent to the background. */
public class AgentRunService extends Service {
  private static final String CHANNEL = "agent_run";
  private static final int NOTIFICATION_ID = 42;

  public static volatile boolean running = false;

  @Override
  public void onCreate() {
    super.onCreate();
    running = true;
    if (Build.VERSION.SDK_INT >= 26) {
      NotificationManager manager = getSystemService(NotificationManager.class);
      NotificationChannel channel = new NotificationChannel(
          CHANNEL, "Agent run", NotificationManager.IMPORTANCE_LOW);
      channel.setDescription("On-device automation status");
      manager.createNotificationChannel(channel);
    }
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    startForeground(NOTIFICATION_ID, buildNotification());
    return START_STICKY;
  }

  private Notification buildNotification() {
    Intent open = new Intent(this, MainActivity.class);
    open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    PendingIntent pending = PendingIntent.getActivity(
        this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

    Notification.Builder builder = Build.VERSION.SDK_INT >= 26
        ? new Notification.Builder(this, CHANNEL)
        : new Notification.Builder(this);
    return builder
        .setSmallIcon(R.mipmap.ic_launcher)
        .setContentTitle("Agent is running")
        .setContentText("On-device automation is active")
        .setOngoing(true)
        .setContentIntent(pending)
        .build();
  }

  @Override
  public void onDestroy() {
    running = false;
    super.onDestroy();
  }

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }
}
