package app.mhywa;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;

import org.json.JSONObject;

import java.io.File;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import app.mhywa.core.engine.Engine;

/**
 * Layanan latar depan yang menjaga sambungan WhatsApp tetap hidup, supaya pesan yang masuk tercatat walau
 * aplikasinya sedang ditutup. Bila prosesnya mati, layanan dinyalakan lagi oleh Android, alarm penjaga, atau
 * setelah HP menyala.
 */
public class LinkService extends Service {
    private static final String CHANNEL = "sambungan";
    private static final String ACTION_STOP = "app.mhywa.STOP";
    private static final int NOTE_ID = 1;
    static final long CHECK_EVERY = 10 * 60 * 1000L;
    private static final long LINKING = 5 * 60 * 1000L;

    // Satu antrean untuk nyala dan mati, supaya urutannya tidak tertukar.
    private static final ExecutorService control = Executors.newSingleThreadExecutor();
    private static volatile long linkingAt = -LINKING; // terakhir kali QR atau kode tautan diminta

    private PowerManager.WakeLock wake;

    static void start(Context c) {
        try {
            c.startForegroundService(new Intent(c, LinkService.class));
        } catch (Exception e) {
            // Android menolak menyalakan dari latar bila penghematan baterai masih aktif.
            Log.w("MhyWa", "Layanan belum bisa dinyalakan", e);
        }
    }

    static void stop(Context c) {
        Prefs.setEnabled(c, false);
        cancelCheck(c);
        try {
            c.startService(new Intent(c, LinkService.class).setAction(ACTION_STOP));
        } catch (Exception e) {
            control.execute(Engine::stop);
        }
    }

    static void linking() { linkingAt = SystemClock.elapsedRealtime(); }

    /** Menyala tapi belum tertaut dan tidak sedang ditautkan, jadi cuma menghabiskan baterai. */
    static boolean idle() {
        try {
            JSONObject s = new JSONObject(Engine.status());
            return s.getBoolean("running") && !s.getBoolean("paired") && SystemClock.elapsedRealtime() - linkingAt > LINKING;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Sambungan WhatsApp", NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            control.execute(Engine::stop);
            release();
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }
        Notification n = note("Menyambung");
        if (Build.VERSION.SDK_INT >= 34) startForeground(NOTE_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        else startForeground(NOTE_ID, n);
        if (!Prefs.enabled(this)) {
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (wake == null) {
            PowerManager pm = getSystemService(PowerManager.class);
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "MhyWa:sambungan");
            wake.setReferenceCounted(false);
            wake.acquire();
        }
        control.execute(() -> {
            if (!Prefs.enabled(this)) return;
            try {
                Engine.configure(Prefs.config(this));
                long offset = TimeZone.getDefault().getOffset(System.currentTimeMillis()) / 1000;
                Engine.start(folder(this).getAbsolutePath(), offset, new Phone(getApplicationContext(), this::refresh));
                refresh();
            } catch (Exception e) {
                Log.e("MhyWa", "Mesin gagal menyala", e);
                show("Gagal menyambung, " + e.getMessage());
            }
        });
        scheduleCheck(this, CHECK_EVERY);
        return START_STICKY;
    }

    static File folder(Context c) { return new File(c.getFilesDir(), "engine"); }

    /** Catat keadaan tautan dan perbarui teks notifikasi. */
    private void refresh() {
        try {
            JSONObject s = new JSONObject(Engine.status());
            if (!s.optBoolean("running")) return;
            Prefs.setPaired(this, s.optBoolean("paired"));
            String problem = s.optString("problem");
            show(!problem.isEmpty() ? problem
                    : !s.optBoolean("paired") ? "Belum tertaut ke WhatsApp"
                    : s.optBoolean("connected") ? "Tersambung" : "Menunggu sambungan internet");
        } catch (Exception ignored) { }
    }

    private void show(String text) {
        if (wake != null) getSystemService(NotificationManager.class).notify(NOTE_ID, note(text));
    }

    private Notification note(String text) {
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(this, CHANNEL);
        // Tanpa ini Android 12 ke atas menunda notifikasi layanan sekitar sepuluh detik.
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.setSmallIcon(R.drawable.ic_note)
                .setContentTitle("MhyWa")
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(open)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .build();
    }

    private static PendingIntent checkIntent(Context c) {
        Intent i = new Intent(c, Wake.class).setAction(Wake.CHECK);
        return PendingIntent.getBroadcast(c, 1, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void scheduleCheck(Context c, long delay) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + delay, checkIntent(c));
    }

    private static void cancelCheck(Context c) {
        c.getSystemService(AlarmManager.class).cancel(checkIntent(c));
    }

    private void release() {
        if (wake != null) {
            wake.release();
            wake = null;
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (Prefs.enabled(this)) scheduleCheck(this, 3000);
    }

    @Override
    public void onDestroy() {
        release();
        if (Prefs.enabled(this)) scheduleCheck(this, 5000);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
