package app.mhywa;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.os.Build;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;

import app.mhywa.core.engine.Host;

/** Pekerjaan sisi Android yang diminta mesin. */
final class Phone implements Host {
    private final Runnable changed;

    Phone(Runnable changed) { this.changed = changed; }

    @Override
    public void event(String kind, String text) {
        if ("state".equals(kind)) changed.run();
    }

    /** Cuplikan kecil yang ikut dikirim bersama foto. */
    @Override
    public byte[] thumbnail(byte[] image) throws Exception {
        Bitmap b = decode(image, 200);
        float s = Math.min(1f, 96f / Math.max(b.getWidth(), b.getHeight()));
        Bitmap t = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * s)), Math.max(1, Math.round(b.getHeight() * s)), true);
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        t.compress(Bitmap.CompressFormat.JPEG, 60, o);
        return o.toByteArray();
    }

    private static Bitmap decode(byte[] data, int maxSide) throws IOException {
        Bitmap b;
        if (Build.VERSION.SDK_INT >= 28) {
            b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(data)), (decoder, info, source) -> {
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                int big = Math.max(info.getSize().getWidth(), info.getSize().getHeight());
                if (big > maxSide) decoder.setTargetSampleSize(Math.max(1, big / maxSide));
            });
        } else {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(data, 0, data.length, o);
            int sample = Math.max(1, Math.max(o.outWidth, o.outHeight) / maxSide);
            o = new BitmapFactory.Options();
            o.inSampleSize = sample;
            b = BitmapFactory.decodeByteArray(data, 0, data.length, o);
        }
        if (b == null) throw new IOException("gambar tidak terbaca");
        return b;
    }
}
