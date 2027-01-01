package app.mhywa;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.view.Display;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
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
    private static final int REQ_CAMERA = 3003;
    private static final int REQ_MIC = 3004;
    private static final int REQ_LIVE = 3005;     // kamera dan mikrofon untuk halaman
    private static final int REQ_GALLERY = 3006;
    private static final int REQ_MOVIE = 3007;
    private static final int REQ_PLACE = 3008;
    private static final long MAX_ATTACH = 64L * 1024 * 1024;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final ExecutorService link = Executors.newSingleThreadExecutor();  // menautkan dan memutus
    private final ExecutorService chats = Executors.newCachedThreadPool();     // supaya unduhan tidak saling menunggu
    private volatile String mediaToSave = "";
    private File shot;           // tempat foto yang sedang diambil kamera
    private File voice;          // rekaman yang sedang berjalan
    private Recorder recorder;

    private WebView web;
    private FrameLayout frame;
    private PermissionRequest live;  // permintaan kamera dari halaman yang menunggu izinnya
    private volatile String edges = "0,0,0,0";

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Bisa diperiksa lewat DevTools hanya pada build debug (dipakai uji emulator)
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        web.setBackgroundColor(getResources().getColor(R.color.latar, getTheme()));
        frame = new FrameLayout(this);
        frame.setBackgroundColor(getResources().getColor(R.color.latar, getTheme()));
        frame.addView(web);
        setContentView(frame);
        fullScreen();
        smooth();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setUseWideViewPort(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // Foto profil boleh diingat halaman, jadi tidak dibaca ulang tiap barisnya digambar. Berkas lain tetap memakai aturannya sendiri.
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                WebResourceResponse media = ChatFiles.serve(LinkService.folder(MainActivity.this), u.getPath(), request.getRequestHeaders());
                if (media == null) media = Gallery.serve(MainActivity.this, u.getPath(), request.getRequestHeaders());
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

        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) { ui.post(() -> allowLive(r)); }
            // Bawaannya gambar tombol putar abu-abu yang muncul sebelum video dan kamera siap. Diganti titik bening.
            @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
        });

        web.loadUrl(START_URL);
        if (Prefs.enabled(this)) LinkService.start(this);
    }

    /**
     * Isi halaman tembus sampai belakang jam dan tombol navigasi, tapi keduanya tetap tampil. Lebarnya dikirim ke halaman
     * supaya tombol dan tulisannya tidak tertutup. Saat papan ketik muncul, halamannya yang memendek.
     */
    @SuppressWarnings("deprecation")
    private void fullScreen() {
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams p = w.getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(p);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            w.setStatusBarContrastEnforced(false);
            w.setNavigationBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) w.setDecorFitsSystemWindows(false);
        else w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        frame.setOnApplyWindowInsetsListener((v, in) -> {
            int top, bottom, left, right, keys;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets bars = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                top = bars.top; bottom = bars.bottom; left = bars.left; right = bars.right;
                keys = in.getInsets(WindowInsets.Type.ime()).bottom;
            } else {
                top = in.getSystemWindowInsetTop(); bottom = in.getSystemWindowInsetBottom(); left = in.getSystemWindowInsetLeft(); right = in.getSystemWindowInsetRight();
                keys = bottom > 160 * getResources().getDisplayMetrics().density ? bottom : 0;
            }
            if (keys > 0) bottom = 0;
            frame.setPadding(0, 0, 0, keys);
            float d = getResources().getDisplayMetrics().density;
            String now = Math.round(top / d) + "," + Math.round(right / d) + "," + Math.round(bottom / d) + "," + Math.round(left / d);
            if (!now.equals(edges)) {
                edges = now;
                callJs("window.onEdges && window.onEdges('" + now + "')");
            }
            return in;
        });
    }

    /* ---------------- Kamera halaman ---------------- */

    /** Kamera dan mikrofon hanya untuk halaman aplikasi ini sendiri, dan hanya kalau izinnya sudah diberikan. */
    private void allowLive(PermissionRequest r) {
        if (r.getOrigin() == null || !HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
        List<String> missing = new ArrayList<>();
        for (String want : r.getResources()) {
            String p = PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(want) ? android.Manifest.permission.CAMERA
                    : PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(want) ? android.Manifest.permission.RECORD_AUDIO : null;
            if (p == null) { r.deny(); return; }
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) missing.add(p);
        }
        if (missing.isEmpty()) { r.grant(r.getResources()); return; }
        if (live != null) live.deny();
        live = r;
        requestPermissions(missing.toArray(new String[0]), REQ_LIVE);
    }

    /** Minta layar memakai kecepatan tertingginya, misalnya 120 Hz, supaya gerakannya halus. Sistem tetap boleh menolak saat hemat daya. */
    private void smooth() {
        try {
            Display screen = getWindowManager().getDefaultDisplay();
            Display.Mode now = screen.getMode(), best = now;
            for (Display.Mode m : screen.getSupportedModes()) {
                if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight() && m.getRefreshRate() > best.getRefreshRate()) best = m;
            }
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.preferredDisplayModeId = best.getModeId();
            getWindow().setAttributes(p);
        } catch (RuntimeException ignored) { /* memakai kecepatan bawaan */ }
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
        if (req == REQ_CAMERA) {
            final File f = shot;
            shot = null;
            if (f == null) return;
            if (res != RESULT_OK) { f.delete(); return; }
            attach(() -> ChatFiles.photo(f));
            return;
        }
        if (req == REQ_MOVIE) {
            final File f = shot;
            shot = null;
            if (f == null) return;
            if (res != RESULT_OK) { f.delete(); return; }
            attach(() -> ChatFiles.shot(f, "video/mp4"));
            return;
        }
        if (res != RESULT_OK || data == null || data.getData() == null) return;
        final Uri u = data.getData();
        if (req == REQ_ATTACH) {
            attach(() -> ChatFiles.take(this, LinkService.folder(this), u, nameOf(u), MAX_ATTACH));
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

    /** Siapkan berkas yang akan dikirim. Hasil lewat window.onAttach(galat, {file, name, mime, size}). */
    private void attach(Callable<String> make) {
        callJs("window.onAttach && window.onAttach('', null)");
        io.execute(() -> {
            String err = "", json = "null";
            try {
                json = make.call();
            } catch (Exception e) {
                err = e instanceof IOException && e.getMessage() != null ? e.getMessage() : "Berkas itu tidak bisa dibaca";
            }
            final String js = "window.onAttach && window.onAttach(" + JSONObject.quote(err) + "," + json + ")";
            ui.post(() -> callJs(js));
        });
    }

    private void findMe() {
        Places.here(this, (problem, where) -> {
            if (where == null) { callJs("window.onPlace && window.onPlace(" + JSONObject.quote(problem) + ", null)"); return; }
            chats.execute(() -> {
                String json = "null";
                try { json = Places.describe(this, where); } catch (Exception ignored) { }
                final String js = "window.onPlace && window.onPlace(" + JSONObject.quote("null".equals(json) ? "tidak ketemu" : "") + "," + json + ")";
                ui.post(() -> callJs(js));
            });
        });
    }

    /** Jalankan di belakang, lalu jawab halaman lewat fungsi bernama name(galat, isi). */
    private void answer(ExecutorService on, String name, Callable<String> make) {
        on.execute(() -> {
            String err = "", json = "null";
            try { json = make.call(); } catch (Exception e) { err = e.getMessage() == null ? "Gagal, coba lagi" : e.getMessage(); }
            final String js = "window." + name + " && window." + name + "(" + JSONObject.quote(err) + "," + json + ")";
            ui.post(() -> callJs(js));
        });
    }

    private void sendRecent() {
        io.execute(() -> {
            final String js = "window.onRecent && window.onRecent(" + Gallery.recent(this) + ")";
            ui.post(() -> callJs(js));
        });
    }

    /* ---------------- Rekaman ---------------- */

    private void record() {
        if (recorder != null) return;
        if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, REQ_MIC);
            return;
        }
        try {
            voice = ChatFiles.blank(LinkService.folder(this));
            recorder = new Recorder(voice, () -> ui.post(() -> endRecord(true)));
            recorder.start();
            callJs("window.onRecord && window.onRecord('mulai')");
        } catch (Exception e) {
            recorder = null;
            recordFailed(e instanceof IOException && e.getMessage() != null ? e.getMessage() : "Mikrofonnya tidak bisa dipakai");
        }
    }

    private void recordFailed(String why) { callJs("window.onRecord && window.onRecord('gagal', " + JSONObject.quote(why) + ")"); }

    private void endRecord(boolean keep) {
        if (recorder == null) return;
        double seconds = recorder.stop();
        recorder = null;
        if (!keep) {
            voice.delete();
            callJs("window.onRecord && window.onRecord('batal')");
            return;
        }
        callJs("window.onRecord && window.onRecord('selesai', " + JSONObject.quote(voice.getName()) + ", " + seconds + ")");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == REQ_LIVE) {
            PermissionRequest r = live;
            live = null;
            if (r == null) return;
            for (int g : results) if (g != PackageManager.PERMISSION_GRANTED) { r.deny(); return; }
            if (results.length == 0) r.deny(); else r.grant(r.getResources());
            return;
        }
        if (code == REQ_GALLERY) {
            sendRecent();
            callJs("window.onGalleryAccess && window.onGalleryAccess()");
            return;
        }
        if (code == REQ_PLACE) {
            boolean any = false;
            for (int g : results) any |= g == PackageManager.PERMISSION_GRANTED;
            if (any) findMe(); else callJs("window.onPlace && window.onPlace('izin', null)");
            return;
        }
        if (code != REQ_MIC) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) record();
        else recordFailed("Izin mikrofon belum diberikan. Nyalakan di Info aplikasi MhyWa.");
    }

    // Keluar dari aplikasi menghentikan rekaman. Hasilnya tetap siap dikirim.
    @Override
    protected void onPause() {
        super.onPause();
        endRecord(true);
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
        if (recorder != null) recorder.stop();
        recorder = null;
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
        @JavascriptInterface public String stickerBase() { return "/stiker/"; }
        @JavascriptInterface public String galleryBase() { return "/galeri/"; }

        /** Lensa utama belakang dan depan, supaya halaman tidak memakai lensa lebar. */
        @JavascriptInterface public String lenses() { return Lenses.main(MainActivity.this); }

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

        /** Jarak dari tepi layar yang tertutup jam, kamera depan, dan tombol navigasi. Atas, kanan, bawah, kiri. */
        @JavascriptInterface public String edges() { return edges; }

        /** Pilih foto atau video dari galeri HP. */
        @JavascriptInterface public void pickGallery() {
            ui.post(() -> {
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "video/*"});
                pick(i, REQ_ATTACH);
            });
        }

        /** Foto terbaru untuk deretan di kamera. Izinnya ditanyakan sekali saja. Hasil lewat window.onRecent(daftar). */
        @JavascriptInterface public void recent() {
            ui.post(() -> {
                if (Gallery.allowed(MainActivity.this) || Prefs.askedGallery(MainActivity.this)) { sendRecent(); return; }
                Prefs.setAskedGallery(MainActivity.this);
                requestPermissions(Gallery.wanted(), REQ_GALLERY);
            });
        }

        /** Siapkan satu foto atau video dari galeri untuk dikirim. Hasil lewat window.onItem(galat, {file, name, mime, size}), urut sesuai permintaannya. */
        @JavascriptInterface public void takeItem(String id, boolean video, boolean hd) {
            if (!id.matches("[0-9]{1,18}")) return;
            final Uri u = Gallery.item(Long.parseLong(id), video);
            answer(io, "onItem", () -> {
                try { return Gallery.take(MainActivity.this, LinkService.folder(MainActivity.this), id, video, hd, nameOf(u), MAX_ATTACH); }
                catch (IOException e) { throw e; }
                catch (Exception e) { throw new IOException("Foto atau video itu tidak bisa dibaca"); }
            });
        }

        /** Isi galeri untuk halaman. Hasil lewat window.onGallery(galat, {access, asked, album, from, items, more}). */
        @JavascriptInterface public void gallery(String album, int from) {
            if (!album.matches("-?[0-9]{0,18}") || from < 0) return;
            answer(chats, "onGallery", () -> Gallery.page(MainActivity.this, album, from));
        }

        /** Daftar album. Hasil lewat window.onAlbums(galat, daftar). */
        @JavascriptInterface public void albums() { answer(chats, "onAlbums", () -> Gallery.albums(MainActivity.this)); }

        /** Minta izin galeri, atau buka info aplikasi kalau Android sudah tidak mau menanyakannya lagi. */
        @JavascriptInterface public void askGallery() {
            ui.post(() -> {
                boolean again = !Prefs.askedGallery(MainActivity.this) || !"belum".equals(Gallery.access(MainActivity.this));
                for (String p : Gallery.wanted()) again |= shouldShowRequestPermissionRationale(p);
                Prefs.setAskedGallery(MainActivity.this);
                if (again) requestPermissions(Gallery.wanted(), REQ_GALLERY); else openAppSettings();
            });
        }

        /* ---------- Lokasi ---------- */

        /** Cari lokasi HP sekarang. Hasil lewat window.onPlace(galat, {lat, lon, acc, address}). Galatnya izin, mati, atau tidak ketemu. */
        @JavascriptInterface public void where() {
            ui.post(() -> {
                String fine = android.Manifest.permission.ACCESS_FINE_LOCATION, near = android.Manifest.permission.ACCESS_COARSE_LOCATION;
                if (checkSelfPermission(fine) == PackageManager.PERMISSION_GRANTED || checkSelfPermission(near) == PackageManager.PERMISSION_GRANTED) findMe();
                else requestPermissions(new String[]{fine, near}, REQ_PLACE);
            });
        }

        /** Cari tempat atau alamat. Hasil lewat window.onPlaces(galat, daftar). */
        @JavascriptInterface public void findPlace(String what) { answer(chats, "onPlaces", () -> Places.find(MainActivity.this, what)); }

        /** Buka pengaturan lokasi HP, atau info aplikasi untuk memberi izinnya. */
        @JavascriptInterface public void fixPlace(boolean permission) {
            ui.post(() -> { if (permission || !tryStart(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS))) openAppSettings(); });
        }

        /**
         * Terima hasil kamera halaman. Potongan pertama memakai id kosong dan mendapat id berkasnya. Potongan terakhir
         * dijawab lewat window.onShot(galat, {file, name, mime, size}).
         */
        @JavascriptInterface public String shot(String id, String part, boolean last, String mime) {
            try {
                final File f = id.isEmpty() ? ChatFiles.blank(LinkService.folder(MainActivity.this)) : ChatFiles.waiting(LinkService.folder(MainActivity.this), id);
                if (f == null || f.length() > MAX_ATTACH) return "";
                try (FileOutputStream o = new FileOutputStream(f, true)) { o.write(Base64.decode(part, Base64.DEFAULT)); }
                if (last) io.execute(() -> {
                    String err = "", json = "null";
                    try { json = ChatFiles.shot(f, mime); } catch (Exception e) { err = e instanceof IOException && e.getMessage() != null ? e.getMessage() : "Hasilnya tidak bisa disimpan"; }
                    final String js = "window.onShot && window.onShot(" + JSONObject.quote(err) + "," + json + ")";
                    ui.post(() -> callJs(js));
                });
                return f.getName();
            } catch (Exception e) { return ""; }
        }

        /** Rekam video dengan aplikasi kamera HP, untuk HP yang halamannya belum bisa merekam MP4. */
        @JavascriptInterface public void takeVideo() { ui.post(() -> borrow(MediaStore.ACTION_VIDEO_CAPTURE, REQ_MOVIE)); }

        /** Ambil foto dengan aplikasi kamera HP. Hasilnya sama dengan pickAttach. */
        @JavascriptInterface public void takePhoto() { ui.post(() -> borrow(MediaStore.ACTION_IMAGE_CAPTURE, REQ_CAMERA)); }

        private void borrow(String action, int request) {
            // Aplikasi yang menyebut izin kamera wajib memilikinya dulu sebelum meminjam aplikasi kamera lain.
            if (checkSelfPermission(android.Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{android.Manifest.permission.CAMERA}, REQ_LIVE);
                MainActivity.this.toast("Izinkan kameranya, lalu ketuk sekali lagi");
                return;
            }
            try {
                shot = ChatFiles.blank(LinkService.folder(MainActivity.this));
                Intent i = new Intent(action);
                Uri to = ChatFiles.fillable(shot);
                i.putExtra(MediaStore.EXTRA_OUTPUT, to);
                i.setClipData(ClipData.newRawUri("", to));
                i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivityForResult(i, request);
            } catch (Exception e) {
                MainActivity.this.toast("Kameranya tidak bisa dibuka");
            }
        }

        /** Rekam pesan suara. Kabarnya lewat window.onRecord(keadaan, ...). */
        @JavascriptInterface public void startRecord() { ui.post(MainActivity.this::record); }

        /** Hentikan rekaman, disimpan untuk dikirim atau dibuang. */
        @JavascriptInterface public void stopRecord(boolean keep) { ui.post(() -> endRecord(keep)); }

        /** Buka media yang sudah diunduh dengan aplikasi lain. */
        @JavascriptInterface public void openMedia(String file, String name, String mime) {
            ui.post(() -> {
                Intent i = ChatFiles.view(LinkService.folder(MainActivity.this), file, name, mime);
                if (i == null || !tryStart(i)) MainActivity.this.toast("Tidak ada aplikasi untuk membukanya. Coba simpan ke HP.");
            });
        }

        /** Simpan foto atau video langsung ke Galeri, album MhyWa. Android 9 ke bawah masih memilih foldernya sendiri. */
        @JavascriptInterface public void keepMedia(String file, String name, String mime) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) { saveMedia(file, name, mime); return; }
            io.execute(() -> {
                final boolean ok = ChatFiles.toGallery(MainActivity.this, LinkService.folder(MainActivity.this), file, name, mime);
                ui.post(() -> MainActivity.this.toast(ok ? "Tersimpan di Galeri, album MhyWa" : "Gagal menyimpan"));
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
