package app.mhywa;

import android.annotation.SuppressLint;
import android.content.Context;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;
import java.util.Locale;

/** Mencari lokasi HP saat tombol Lokasi ditekan. Tidak pernah berjalan sendiri di belakang. */
final class Places {
    private static final long FRESH = 90_000, WAIT = 14_000;  // milidetik
    private static final float GOOD = 35;                     // meter

    interface Found { void at(String problem, Location where); }

    private Places() { }

    static boolean on(Context c) {
        LocationManager m = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
        if (m == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) return m.isLocationEnabled();
        return m.isProviderEnabled(LocationManager.GPS_PROVIDER) || m.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
    }

    /** Hasil terbaik dari semua sumber yang menyala, paling lama belasan detik. Dipanggil dan dijawab di thread utama. */
    @SuppressLint("MissingPermission")
    static void here(Context c, Found done) {
        LocationManager m = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
        if (m == null || !on(c)) { done.at("mati", null); return; }
        final Location[] best = new Location[1];
        for (String p : m.getProviders(true)) {
            try {
                Location l = m.getLastKnownLocation(p);
                if (l != null && SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos() < FRESH * 1_000_000 && better(l, best[0])) best[0] = l;
            } catch (SecurityException | IllegalArgumentException ignored) { }
        }
        if (best[0] != null && best[0].hasAccuracy() && best[0].getAccuracy() <= GOOD) { done.at("", best[0]); return; }
        final Handler ui = new Handler(Looper.getMainLooper());
        final boolean[] over = new boolean[1];
        final LocationListener[] ear = new LocationListener[1];
        final Runnable end = () -> {
            if (over[0]) return;
            over[0] = true;
            try { m.removeUpdates(ear[0]); } catch (RuntimeException ignored) { }
            done.at(best[0] == null ? "tidak ketemu" : "", best[0]);
        };
        // Semua fungsinya ditulis, karena Android lama belum punya isi bawaannya.
        ear[0] = new LocationListener() {
            @Override public void onLocationChanged(Location l) {
                if (l != null && better(l, best[0])) best[0] = l;
                if (best[0] != null && best[0].hasAccuracy() && best[0].getAccuracy() <= GOOD) end.run();
            }
            @Override public void onStatusChanged(String p, int s, Bundle b) { }
            @Override public void onProviderEnabled(String p) { }
            @Override public void onProviderDisabled(String p) { }
        };
        int asked = 0;
        for (String p : m.getProviders(true)) {
            if (LocationManager.PASSIVE_PROVIDER.equals(p)) continue;
            try { m.requestLocationUpdates(p, 500, 0, ear[0], Looper.getMainLooper()); asked++; } catch (SecurityException | IllegalArgumentException ignored) { }
        }
        ui.postDelayed(end, asked == 0 ? 0 : WAIT);
    }

    private static boolean better(Location a, Location b) {
        return b == null || !b.hasAccuracy() || a.hasAccuracy() && a.getAccuracy() < b.getAccuracy();
    }

    /* Nama jalan dan pencarian tempat memakai layanan alamat bawaan Android, jadi butuh internet. Dipanggil di thread lain. */

    @SuppressWarnings("deprecation")
    static String describe(Context c, Location l) throws Exception {
        JSONObject o = new JSONObject().put("lat", l.getLatitude()).put("lon", l.getLongitude()).put("acc", l.hasAccuracy() ? Math.round(l.getAccuracy()) : 0);
        try {
            List<Address> a = Geocoder.isPresent() ? new Geocoder(c, new Locale("id", "ID")).getFromLocation(l.getLatitude(), l.getLongitude(), 1) : null;
            if (a != null && !a.isEmpty() && a.get(0).getMaxAddressLineIndex() >= 0) o.put("address", a.get(0).getAddressLine(0));
        } catch (Exception ignored) { /* alamatnya saja yang tidak tampil */ }
        return o.toString();
    }

    @SuppressWarnings("deprecation")
    static String find(Context c, String what) throws Exception {
        JSONArray out = new JSONArray();
        if (!Geocoder.isPresent()) throw new Exception("HP ini tidak punya layanan pencari alamat");
        List<Address> list;
        try {
            list = new Geocoder(c, new Locale("id", "ID")).getFromLocationName(what, 10);
        } catch (Exception e) {
            throw new Exception("Pencarian tempatnya gagal. Cek internetnya, lalu coba lagi");
        }
        if (list != null) for (Address a : list) {
            if (!a.hasLatitude() || !a.hasLongitude()) continue;
            String full = a.getMaxAddressLineIndex() >= 0 ? a.getAddressLine(0) : "", name = a.getFeatureName();
            // Nama yang cuma nomor rumah tidak berarti apa apa, jadi memakai yang dicari orangnya.
            if (name == null || name.length() < 4 || name.matches("[0-9A-Z+./ -]+")) name = what;
            out.put(new JSONObject().put("lat", a.getLatitude()).put("lon", a.getLongitude()).put("name", name).put("address", full == null ? "" : full));
        }
        return out.toString();
    }
}
