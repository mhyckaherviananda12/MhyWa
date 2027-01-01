package app.mhywa;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.util.Size;
import android.webkit.WebResourceResponse;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Foto dan video di HP untuk galeri di dalam aplikasi, dan perapian video hasil rekaman halaman. */
final class Gallery {
    private static final int SHOWN = 40;   // deretan di kamera
    private static final int PAGE = 80;    // sekali muat di galeri
    private static final int LARGE = 1600; // pratinjau sebelum dikirim

    private Gallery() { }

    /** Izin yang perlu diminta. Di Android 14 orangnya boleh memilih beberapa foto saja. */
    static String[] wanted() {
        if (Build.VERSION.SDK_INT >= 34) return new String[]{"android.permission.READ_MEDIA_IMAGES", "android.permission.READ_MEDIA_VIDEO", "android.permission.READ_MEDIA_VISUAL_USER_SELECTED"};
        if (Build.VERSION.SDK_INT >= 33) return new String[]{"android.permission.READ_MEDIA_IMAGES", "android.permission.READ_MEDIA_VIDEO"};
        return new String[]{android.Manifest.permission.READ_EXTERNAL_STORAGE};
    }

    static boolean allowed(Context c) {
        for (String p : wanted()) if (c.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED) return true;
        return false;
    }

    /** semua, sebagian (hanya foto yang dipilih orangnya), atau belum. */
    static String access(Context c) {
        boolean all = true, any = false;
        for (String p : wanted()) {
            boolean ok = c.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED;
            any |= ok;
            if (!p.endsWith("USER_SELECTED")) all &= ok;
        }
        return all ? "semua" : any ? "sebagian" : "belum";
    }

    private static Uri files() { return MediaStore.Files.getContentUri("external"); }

    private static final String TYPE = MediaStore.Files.FileColumns.MEDIA_TYPE;
    private static final String MEDIA = "(" + TYPE + "=" + MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE + " OR " + TYPE + "=" + MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO + ")";
    private static final String ALBUM = "bucket_id", ALBUM_NAME = "bucket_display_name", LONG = "duration";

    private static Cursor ask(Context c, String[] columns, String album, int from, int most) {
        Bundle ask = new Bundle();
        ask.putString(ContentResolver.QUERY_ARG_SQL_SELECTION, album.isEmpty() ? MEDIA : MEDIA + " AND " + ALBUM + "=?");
        if (!album.isEmpty()) ask.putStringArray(ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS, new String[]{album});
        ask.putStringArray(ContentResolver.QUERY_ARG_SORT_COLUMNS, new String[]{MediaStore.MediaColumns.DATE_ADDED, MediaStore.MediaColumns._ID});
        ask.putInt(ContentResolver.QUERY_ARG_SORT_DIRECTION, ContentResolver.QUERY_SORT_DIRECTION_DESCENDING);
        if (most > 0) {
            ask.putInt(ContentResolver.QUERY_ARG_LIMIT, most);
            ask.putInt(ContentResolver.QUERY_ARG_OFFSET, from);
        }
        return c.getContentResolver().query(files(), columns, ask, null);
    }

    /** Satu halaman isi album, terbaru lebih dulu. Album kosong berarti semuanya. */
    static String page(Context c, String album, int from) throws Exception {
        JSONArray items = new JSONArray();
        JSONObject out = new JSONObject().put("access", access(c)).put("asked", Prefs.askedGallery(c)).put("album", album).put("from", from).put("items", items).put("more", false);
        if (!allowed(c)) return out.toString();
        boolean timed = true;
        Cursor q;
        try {
            q = ask(c, new String[]{MediaStore.MediaColumns._ID, TYPE, LONG}, album, from, PAGE);
        } catch (RuntimeException e) { // Android lama tidak punya kolom lamanya di daftar gabungan
            timed = false;
            q = ask(c, new String[]{MediaStore.MediaColumns._ID, TYPE}, album, from, PAGE);
        }
        if (q == null) return out.toString();
        try {
            // Sebelum Android 11 batasnya diabaikan, jadi awalnya dilewati sendiri.
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) q.moveToPosition(from - 1);
            int n = 0;
            while (n < PAGE && q.moveToNext()) {
                n++;
                JSONObject o = new JSONObject().put("id", String.valueOf(q.getLong(0)));
                if (q.getInt(1) == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO) o.put("video", true).put("secs", timed ? Math.round(q.getLong(2) / 1000.0) : 0);
                items.put(o);
            }
            out.put("more", n == PAGE);
        } finally {
            q.close();
        }
        return out.toString();
    }

    /** Semua album beserta jumlah dan foto terbarunya. */
    static String albums(Context c) throws Exception {
        JSONArray out = new JSONArray();
        if (!allowed(c)) return out.toString();
        Map<String, JSONObject> seen = new LinkedHashMap<>();
        try (Cursor q = ask(c, new String[]{MediaStore.MediaColumns._ID, TYPE, ALBUM, ALBUM_NAME}, "", 0, 0)) {
            while (q != null && q.moveToNext()) {
                String id = q.getString(2), name = q.getString(3);
                if (id == null) continue;
                JSONObject a = seen.get(id);
                if (a == null) {
                    boolean video = q.getInt(1) == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO;
                    a = new JSONObject().put("id", id).put("name", name == null || name.isEmpty() ? "Lainnya" : name).put("cover", (video ? "v" : "f") + q.getLong(0)).put("n", 0);
                    seen.put(id, a);
                }
                a.put("n", a.getInt("n") + 1);
            }
        }
        for (JSONObject a : seen.values()) out.put(a);
        return out.toString();
    }

    /** Daftar berbentuk JSON, terbaru lebih dulu. */
    static String recent(Context c) {
        JSONArray out = new JSONArray();
        if (!allowed(c)) return out.toString();
        String type = MediaStore.Files.FileColumns.MEDIA_TYPE;
        String where = type + "=" + MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE + " OR " + type + "=" + MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO;
        Bundle ask = new Bundle();
        ask.putString(ContentResolver.QUERY_ARG_SQL_SELECTION, where);
        ask.putStringArray(ContentResolver.QUERY_ARG_SORT_COLUMNS, new String[]{MediaStore.MediaColumns.DATE_ADDED});
        ask.putInt(ContentResolver.QUERY_ARG_SORT_DIRECTION, ContentResolver.QUERY_SORT_DIRECTION_DESCENDING);
        ask.putInt(ContentResolver.QUERY_ARG_LIMIT, SHOWN);
        try (Cursor q = c.getContentResolver().query(files(), new String[]{MediaStore.MediaColumns._ID, type}, ask, null)) {
            while (q != null && q.moveToNext() && out.length() < SHOWN) {
                out.put(new JSONObject().put("id", q.getLong(0)).put("video", q.getInt(1) == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO));
            }
        } catch (Exception ignored) { }
        return out.toString();
    }

    static Uri item(long id, boolean video) {
        return ContentUris.withAppendedId(video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id);
    }

    /**
     * Gambar untuk halaman. /galeri/f123 dan /galeri/v123 cuplikan kecil foto dan video, /galeri/b123 foto besar,
     * /galeri/p123 videonya sendiri.
     */
    static WebResourceResponse serve(Context c, String path, Map<String, String> asked) {
        if (path == null || !path.matches("/galeri/[fvbp][0-9]{1,18}")) return null;
        char kind = path.charAt(8);
        boolean video = kind == 'v';
        long id = Long.parseLong(path.substring(9));
        if (kind == 'p') return movie(c, item(id, true), asked);
        int side = kind == 'b' ? LARGE : 320;
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "max-age=86400");
        headers.put("X-Content-Type-Options", "nosniff");
        try {
            Bitmap b;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) b = c.getContentResolver().loadThumbnail(item(id, video), new Size(side, side), null);
            else if (video) b = MediaStore.Video.Thumbnails.getThumbnail(c.getContentResolver(), id, MediaStore.Video.Thumbnails.MINI_KIND, null);
            else if (kind == 'b') {
                byte[] raw = whole(c, item(id, false));
                return new WebResourceResponse("image/jpeg", null, 200, "OK", headers, new ByteArrayInputStream(Phone.shrink(raw, LARGE, 86)));
            } else b = MediaStore.Images.Thumbnails.getThumbnail(c.getContentResolver(), id, MediaStore.Images.Thumbnails.MINI_KIND, null);
            if (b != null) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.JPEG, 82, o);
                return new WebResourceResponse("image/jpeg", null, 200, "OK", headers, new ByteArrayInputStream(o.toByteArray()));
            }
        } catch (Exception ignored) { }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
    }

    private static byte[] whole(Context c, Uri u) throws IOException {
        try (InputStream in = c.getContentResolver().openInputStream(u)) {
            if (in == null) throw new IOException("tidak ada");
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            ChatFiles.copy(in, o, 64L << 20);
            return o.toByteArray();
        }
    }

    private static WebResourceResponse movie(Context c, Uri u, Map<String, String> asked) {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        headers.put("X-Content-Type-Options", "nosniff");
        try {
            ParcelFileDescriptor f = c.getContentResolver().openFileDescriptor(u, "r");
            if (f == null) throw new IOException("tidak ada");
            String mime = c.getContentResolver().getType(u);
            return ChatFiles.part(new ParcelFileDescriptor.AutoCloseInputStream(f), f.getStatSize(), mime == null || !mime.startsWith("video/") ? "video/mp4" : mime, asked, headers);
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
        }
    }

    /**
     * Foto pilihan disiapkan seukuran yang biasa dikirim WhatsApp, atau lebih besar untuk HD. Format yang belum tentu
     * bisa dibuka penerimanya, misalnya HEIC, ikut menjadi JPEG. Video dan GIF dikirim apa adanya.
     */
    static String take(Context c, File engine, String id, boolean video, boolean hd, String name, long most) throws Exception {
        Uri u = item(Long.parseLong(id), video);
        String mime = c.getContentResolver().getType(u);
        if (video || mime == null || !mime.startsWith("image/") || mime.equals("image/gif")) return ChatFiles.take(c, engine, u, name, most);
        int dot = name.lastIndexOf('.');
        return ChatFiles.photo(engine, whole(c, u), (dot > 0 ? name.substring(0, dot) : name) + ".jpg", hd ? 3200 : 1600, hd ? 90 : 86);
    }

    /**
     * Rekaman dari halaman dipotong potong supaya bisa ditulis sambil jalan. Di sini isinya dipindahkan apa adanya ke MP4
     * biasa, supaya bisa diputar di semua HP. Kalau gagal, berkas aslinya yang dipakai.
     */
    static void settle(File f) {
        File to = new File(f.getPath() + ".rapi");
        MediaExtractor from = new MediaExtractor();
        MediaMuxer mux = null;
        boolean ok = false;
        try {
            from.setDataSource(f.getPath());
            mux = new MediaMuxer(to.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            List<Integer> tracks = new ArrayList<>();
            int most = 1 << 20;
            for (int i = 0; i < from.getTrackCount(); i++) {
                MediaFormat m = from.getTrackFormat(i);
                String mime = m.getString(MediaFormat.KEY_MIME);
                if (mime == null || !mime.startsWith("video/") && !mime.startsWith("audio/")) { tracks.add(-1); continue; }
                if (m.containsKey(MediaFormat.KEY_ROTATION)) mux.setOrientationHint(m.getInteger(MediaFormat.KEY_ROTATION));
                if (m.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) most = Math.max(most, m.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE));
                from.selectTrack(i);
                tracks.add(mux.addTrack(m));
            }
            mux.start();
            ByteBuffer box = ByteBuffer.allocate(most);
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            for (int n; (n = from.readSampleData(box, 0)) >= 0; from.advance()) {
                boolean key = (from.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0;
                info.set(0, n, from.getSampleTime(), key ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
                int track = tracks.get(from.getSampleTrackIndex());
                if (track >= 0) mux.writeSampleData(track, box, info);
                ok = true;
            }
            mux.stop();
        } catch (Exception e) {
            ok = false;
        } finally {
            from.release();
            try { if (mux != null) mux.release(); } catch (Exception ignored) { }
        }
        if (!ok || to.length() == 0 || !to.renameTo(f)) to.delete();
    }
}
