package app.mhywa;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import app.mhywa.core.engine.Engine;

/**
 * MhyWa. Tampilannya halaman web di folder assets yang dilayani lewat alamat https palsu, jadi tidak ada yang dimuat
 * dari internet. Jembatan "Android" menghubungkan halaman dengan mesin WhatsApp dan berkas di HP.
 */
public class MainActivity extends Activity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/assets/index.html";

    private static final int REQ_ATTACH = 3001;
    private static final int REQ_SAVE_MEDIA = 3002;
    private static final long MAX_ATTACH = 64L * 1024 * 1024;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final ExecutorService link = Executors.newSingleThreadExecutor();  // menautkan dan memutus
    private final ExecutorService chats = Executors.newCachedThreadPool();     // supaya unduhan tidak saling menunggu
    private volatile String mediaToSave = "";

    private WebView web;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Bisa diperiksa lewat DevTools hanya pada build debug (dipakai uji emulator)
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(getResources().getColor(R.color.latar, getTheme()));
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setUseWideViewPort(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);

        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                WebResourceResponse media = ChatFiles.serve(LinkService.folder(MainActivity.this), u.getPath(), request.getRequestHeaders());
                return media != null ? media : serveAsset(u);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (HOST.equals(u.getHost())) return false;
                openExternal(u.toString());
                return true;
            }
        });

        web.loadUrl(START_URL);
        if (Prefs.enabled(this)) LinkService.start(this);
    }

    /* ---------------- Penyajian assets ---------------- */

    private WebResourceResponse serveAsset(Uri uri) {
        String path = uri.getPath();
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        if (path != null && path.startsWith("/assets/") && !path.contains("..")) {
            String rel = path.substring("/assets/".length());
            try {
                return new WebResourceResponse(mimeFor(rel), "UTF-8", 200, "OK", headers, getAssets().open(rel));
            } catch (IOException ignored) { }
        }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeFor(String name) {
        switch (name.substring(name.lastIndexOf('.') + 1).toLowerCase()) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
        }
        return "application/octet-stream";
    }

    /* ---------------- Berkas ---------------- */

    private String nameOf(Uri u) {
        try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception ignored) { }
        return "berkas";
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (res != RESULT_OK || data == null || data.getData() == null) return;
        final Uri u = data.getData();
        if (req == REQ_ATTACH) {
            callJs("window.onAttach && window.onAttach('', null)");
            io.execute(() -> {
                String err = "", json = "null";
                try {
                    json = ChatFiles.take(this, LinkService.folder(this), u, nameOf(u), MAX_ATTACH);
                } catch (Exception e) {
                    err = e instanceof IOException && e.getMessage() != null ? e.getMessage() : "Berkas itu tidak bisa dibaca";
                }
                final String js = "window.onAttach && window.onAttach(" + JSONObject.quote(err) + "," + json + ")";
                ui.post(() -> callJs(js));
            });
        } else if (req == REQ_SAVE_MEDIA) {
            final File from = ChatFiles.file(LinkService.folder(this), mediaToSave);
            io.execute(() -> {
                boolean ok = false;
                if (from != null) try (InputStream in = new FileInputStream(from); OutputStream os = getContentResolver().openOutputStream(u, "wt")) {
                    if (os != null) { ChatFiles.copy(in, os, Long.MAX_VALUE); ok = true; }
                } catch (Exception ignored) { }
                final boolean fin = ok;
                ui.post(() -> toast(fin ? "Tersimpan" : "Gagal menyimpan"));
            });
        }
    }

    /* ---------------- Lain-lain ---------------- */

    private void callJs(String code) {
        if (web != null) web.evaluateJavascript(code, null);
    }

    private void toast(String msg) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show();
    }

    private boolean tryStart(Intent i) {
        try { startActivity(i); return true; } catch (Exception e) { return false; }
    }

    private void pick(Intent i, int request) {
        try { startActivityForResult(i, request); } catch (ActivityNotFoundException e) { toast("Pengelola berkas tidak ada"); }
    }

    private void openExternal(String url) {
        if (!tryStart(new Intent(Intent.ACTION_VIEW, Uri.parse(url)))) toast("Tidak ada aplikasi untuk membuka tautan");
    }

    private void openAppSettings() {
        tryStart(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
    }

    // Tombol kembali ditanyakan dulu ke halaman. Kalau halaman menjawab true, aplikasi tidak ditutup.
    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("(function(){try{return !!(window.onAndroidBack && window.onAndroidBack())}catch(e){return false}})()", v -> {
            if (!"true".equals(v)) finish();
        });
    }

    @Override
    protected void onDestroy() {
        io.shutdown();
        link.shutdown();
        chats.shutdown();
        if (web != null) web.destroy();
        web = null;
        super.onDestroy();
    }

    private void turnOn() {
        ui.post(() -> {
            Prefs.setEnabled(this, true);
            LinkService.start(this);
        });
    }

    private void waitRunning() throws Exception {
        for (int i = 0; i < 100 && !new JSONObject(Engine.status()).getBoolean("running"); i++) Thread.sleep(100);
    }

    /** Fungsi yang bisa dipanggil halaman lewat window.Android */
    private class Bridge {
        @JavascriptInterface public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
        }

        @JavascriptInterface public void toast(String msg) { ui.post(() -> MainActivity.this.toast(msg)); }

        @JavascriptInterface public void copyText(String text) {
            ui.post(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("teks", text));
            });
        }

        @JavascriptInterface public void openUrl(String url) { ui.post(() -> openExternal(url)); }

        @JavascriptInterface public void vibrate(int ms) {
            ui.post(() -> {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null) v.vibrate(VibrationEffect.createOneShot(Math.max(1, ms), VibrationEffect.DEFAULT_AMPLITUDE));
            });
        }

        /* ---------- Sambungan ---------- */

        @JavascriptInterface public String status() { return Engine.status(); }

        /** Keadaan sisi Android, dipakai halaman untuk menandai yang belum beres. */
        @JavascriptInterface public String info() {
            try {
                JSONObject o = new JSONObject();
                o.put("enabled", Prefs.enabled(MainActivity.this));
                o.put("paired", Prefs.paired(MainActivity.this));
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                o.put("battery", pm != null && pm.isIgnoringBatteryOptimizations(getPackageName()));
                o.put("samsung", "samsung".equalsIgnoreCase(Build.MANUFACTURER));
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface public String getConfig() { return Prefs.config(MainActivity.this); }

        @JavascriptInterface public boolean saveConfig(String json) {
            try {
                new JSONObject(json);
                Engine.configure(json);
                Prefs.setConfig(MainActivity.this, json);
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface public void start() { turnOn(); }

        @JavascriptInterface public void stop() { ui.post(() -> LinkService.stop(MainActivity.this)); }

        /** Tampilkan QR tautan. Gambarnya muncul di status(). Galat lewat window.onQr(teks). */
        @JavascriptInterface public void showQr() {
            LinkService.linking();
            turnOn();
            link.execute(() -> {
                String err = "";
                try {
                    waitRunning();
                    Engine.showQR();
                } catch (Exception e) {
                    err = String.valueOf(e.getMessage());
                }
                final String js = "window.onQr && window.onQr(" + JSONObject.quote(err) + ")";
                ui.post(() -> callJs(js));
            });
        }

        @JavascriptInterface public void hideQr() { link.execute(Engine::hideQR); }

        /** Minta kode tautan untuk WhatsApp di HP yang sama. Hasil lewat window.onPair(ok, teks). */
        @JavascriptInterface public void pair(String phone) {
            LinkService.linking();
            turnOn();
            link.execute(() -> {
                String text;
                boolean ok = false;
                try {
                    waitRunning();
                    text = Engine.pair(phone);
                    ok = true;
                } catch (Exception e) {
                    text = String.valueOf(e.getMessage());
                }
                final String js = "window.onPair && window.onPair(" + ok + "," + JSONObject.quote(text) + ")";
                ui.post(() -> callJs(js));
            });
        }

        @JavascriptInterface public void logout() {
            link.execute(() -> {
                String err = "";
                try { Engine.logout(); } catch (Exception e) { err = String.valueOf(e.getMessage()); }
                final String js = "window.onLogout && window.onLogout(" + JSONObject.quote(err) + ")";
                ui.post(() -> callJs(js));
            });
        }

        @SuppressLint("BatteryLife")
        @JavascriptInterface public void askBattery() {
            ui.post(() -> {
                if (!tryStart(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())))) openAppSettings();
            });
        }

        /** Daftar aplikasi yang tidak pernah tidur milik Samsung, atau info aplikasi bila tidak ada. */
        @JavascriptInterface public void openSamsungBattery() {
            ui.post(() -> {
                Intent a = new Intent("com.samsung.android.sm.ACTION_OPEN_CHECKABLE_LISTACTIVITY");
                a.setPackage("com.samsung.android.lool");
                a.putExtra("activity_type", 2);
                if (tryStart(a)) return;
                if (tryStart(new Intent().setClassName("com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"))) return;
                openAppSettings();
            });
        }

        /* ---------- Chat ---------- */

        /** Angka yang berubah setiap ada pesan baru. */
        @JavascriptInterface public double chatVersion() { return Engine.chatVersion(engineDir()); }

        /** Alamat media yang sudah diunduh, berkas yang siap dikirim, dan foto profil. */
        @JavascriptInterface public String mediaBase() { return "/media/"; }
        @JavascriptInterface public String attachBase() { return "/kirim/"; }
        @JavascriptInterface public String faceBase() { return "/foto/"; }

        /** Jalankan satu permintaan. Hasil lewat window.onChatCall(id, galat, isi). */
        @JavascriptInterface public void chatCall(int id, String method, String args) {
            chats.execute(() -> {
                String err = "", out = "null";
                try {
                    out = Engine.chat(engineDir(), method, args);
                } catch (Exception e) {
                    err = String.valueOf(e.getMessage());
                }
                final String js = "window.onChatCall && window.onChatCall(" + id + "," + JSONObject.quote(err) + "," + JSONObject.quote(out) + ")";
                ui.post(() -> callJs(js));
            });
        }

        /** Pilih foto, video, atau berkas untuk dikirim. Hasil lewat window.onAttach(galat, {file, name, mime, size}). */
        @JavascriptInterface public void pickAttach() {
            ui.post(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                pick(i, REQ_ATTACH);
            });
        }

        /** Buka media yang sudah diunduh dengan aplikasi lain. */
        @JavascriptInterface public void openMedia(String file, String name, String mime) {
            ui.post(() -> {
                Intent i = ChatFiles.view(LinkService.folder(MainActivity.this), file, name, mime);
                if (i == null || !tryStart(i)) MainActivity.this.toast("Tidak ada aplikasi untuk membukanya. Coba simpan ke HP.");
            });
        }

        /** Simpan media yang sudah diunduh ke folder pilihan. */
        @JavascriptInterface public void saveMedia(String file, String name, String mime) {
            mediaToSave = file;
            ui.post(() -> {
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                i.putExtra(Intent.EXTRA_TITLE, name);
                pick(i, REQ_SAVE_MEDIA);
            });
        }
    }

    private String engineDir() { return LinkService.folder(this).getAbsolutePath(); }
}
