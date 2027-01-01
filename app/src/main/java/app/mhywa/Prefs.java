package app.mhywa;

import android.content.Context;
import android.content.SharedPreferences;

/** Pengaturan yang disimpan di penyimpanan pribadi aplikasi. */
final class Prefs {
    private static SharedPreferences of(Context c) { return c.getSharedPreferences("mhywa", Context.MODE_PRIVATE); }

    /** Sambungan diminta menyala. */
    static boolean enabled(Context c) { return of(c).getBoolean("enabled", false); }

    static void setEnabled(Context c, boolean v) { of(c).edit().putBoolean("enabled", v).commit(); }

    /** Keadaan tautan terakhir yang diketahui, supaya chat tetap bisa dibuka saat sambungannya mati. */
    static boolean paired(Context c) { return of(c).getBoolean("paired", false); }

    static void setPaired(Context c, boolean v) { if (paired(c) != v) of(c).edit().putBoolean("paired", v).apply(); }

    static String config(Context c) { return of(c).getString("config", "{}"); }

    static void setConfig(Context c, String json) { of(c).edit().putString("config", json).apply(); }

    /** Izin foto terbaru sudah pernah ditanyakan, jadi tidak ditanyakan terus. */
    static boolean askedGallery(Context c) { return of(c).getBoolean("askedGallery", false); }

    static void setAskedGallery(Context c) { of(c).edit().putBoolean("askedGallery", true).apply(); }

    private Prefs() { }
}
