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
import android.provider.MediaStore;
import android.util.Size;
import android.webkit.WebResourceResponse;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Foto dan video terbaru untuk deretan di kamera, dan perapian video hasil rekaman halaman. */
final class Gallery {
    private static final int SHOWN = 40;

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

    private static Uri files() { return MediaStore.Files.getContentUri("external"); }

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

    /** Cuplikan kecil untuk halaman, lewat /galeri/f123 atau /galeri/v123. */
    static WebResourceResponse serve(Context c, String path) {
        if (path == null || !path.matches("/galeri/[fv][0-9]{1,18}")) return null;
        boolean video = path.charAt(8) == 'v';
        long id = Long.parseLong(path.substring(9));
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "max-age=86400");
        headers.put("X-Content-Type-Options", "nosniff");
        try {
            Bitmap b;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) b = c.getContentResolver().loadThumbnail(item(id, video), new Size(320, 320), null);
            else if (video) b = MediaStore.Video.Thumbnails.getThumbnail(c.getContentResolver(), id, MediaStore.Video.Thumbnails.MINI_KIND, null);
            else b = MediaStore.Images.Thumbnails.getThumbnail(c.getContentResolver(), id, MediaStore.Images.Thumbnails.MINI_KIND, null);
            if (b != null) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.JPEG, 82, o);
                return new WebResourceResponse("image/jpeg", null, 200, "OK", headers, new ByteArrayInputStream(o.toByteArray()));
            }
        } catch (Exception ignored) { }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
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
