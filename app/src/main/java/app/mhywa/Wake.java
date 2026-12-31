package app.mhywa;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Menyambung lagi setelah HP menyala, setelah aplikasi diperbarui, dan dari alarm penjaga. */
public class Wake extends BroadcastReceiver {
    static final String CHECK = "app.mhywa.CHECK";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!Prefs.enabled(context)) return;
        if (LinkService.idle()) {
            LinkService.stop(context);
            return;
        }
        LinkService.scheduleCheck(context, LinkService.CHECK_EVERY);
        LinkService.start(context);
    }
}
