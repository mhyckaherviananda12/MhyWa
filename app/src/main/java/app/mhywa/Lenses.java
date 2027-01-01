package app.mhywa;

import android.content.Context;
import android.graphics.ImageFormat;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.params.StreamConfigurationMap;
import android.util.Size;

import org.json.JSONObject;

/** Lensa utama HP. Aturan Android menaruhnya paling depan di tiap sisi, sesudahnya baru lensa lebar, tele, dan makro. */
final class Lenses {
    private Lenses() { }

    /** Untuk back dan front berisi urutannya, namanya, dan ukuran siaran 4 banding 3 yang benar-benar dimiliki lensa itu. */
    static String main(Context c) {
        JSONObject out = new JSONObject();
        try {
            CameraManager m = c.getSystemService(CameraManager.class);
            String[] ids = m.getCameraIdList();
            for (int i = 0; i < ids.length; i++) {
                CameraCharacteristics k = m.getCameraCharacteristics(ids[i]);
                Integer facing = k.get(CameraCharacteristics.LENS_FACING);
                if (facing == null || facing == CameraCharacteristics.LENS_FACING_EXTERNAL) continue;
                String side = facing == CameraCharacteristics.LENS_FACING_FRONT ? "front" : "back";
                if (out.has(side)) continue;
                JSONObject one = new JSONObject().put("n", i).put("id", ids[i]);
                StreamConfigurationMap map = k.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP);
                Size[] sizes = map == null ? null : map.getOutputSizes(ImageFormat.YUV_420_888);
                Size best = null;
                if (sizes != null) for (Size s : sizes) {
                    if (s.getWidth() * 3 != s.getHeight() * 4 || s.getWidth() < 1200 || s.getWidth() > 2600) continue;
                    if (best == null || Math.abs(s.getWidth() - 1920) < Math.abs(best.getWidth() - 1920)) best = s;
                }
                if (best != null) one.put("w", best.getWidth()).put("h", best.getHeight());
                out.put(side, one);
            }
        } catch (Exception e) {
            // Tanpa daftar ini kameranya tetap bisa dibuka, lensanya dipilihkan Android.
        }
        return out.toString();
    }
}
