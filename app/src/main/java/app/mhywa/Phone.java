package app.mhywa;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.media.MediaCodec;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.os.Build;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.file.Files;

import app.mhywa.core.engine.Host;

/** Pekerjaan sisi Android yang diminta mesin. */
final class Phone implements Host {
    private final Context context;
    private final Runnable changed;

    Phone(Context context, Runnable changed) {
        this.context = context;
        this.changed = changed;
    }

    @Override
    public void event(String kind, String text) {
        if ("state".equals(kind)) changed.run();
    }

    /** Cuplikan kecil yang ikut dikirim bersama foto. */
    @Override
    public byte[] thumbnail(byte[] image) throws Exception { return shrink(image, 96, 60); }

    /** Gambar yang sudah ditegakkan dengan sisi terpanjang sebesar side, sebagai JPEG. */
    static byte[] shrink(byte[] image, int side, int quality) throws IOException {
        Bitmap b = decode(image, side * 2);
        float s = Math.min(1f, (float) side / Math.max(b.getWidth(), b.getHeight()));
        Bitmap t = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * s)), Math.max(1, Math.round(b.getHeight() * s)), true);
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        t.compress(Bitmap.CompressFormat.JPEG, quality, o);
        return o.toByteArray();
    }

    /** Menyandikan rekaman untuk pesan suara. Android di bawah 10 belum punya penyandinya. */
    @Override
    public byte[] pcmToOgg(byte[] pcm, long sampleRate) throws Exception {
        if (Build.VERSION.SDK_INT < 29) throw new IOException("Android di bawah 10");
        int rate = (int) sampleRate;
        File out = File.createTempFile("suara", ".ogg", context.getCacheDir());
        MediaCodec codec = null;
        MediaMuxer muxer = null;
        boolean started = false;
        try {
            MediaFormat f = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_OPUS, rate, 1);
            f.setInteger(MediaFormat.KEY_BIT_RATE, 32000);
            f.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384);
            codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_OPUS);
            codec.configure(f, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
            codec.start();
            muxer = new MediaMuxer(out.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_OGG);
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            int pos = 0, track = -1;
            boolean inputDone = false;
            long deadline = System.currentTimeMillis() + 60000;
            while (true) {
                if (System.currentTimeMillis() > deadline) throw new IOException("penyandi Opus macet");
                if (!inputDone) {
                    int in = codec.dequeueInputBuffer(10000);
                    if (in >= 0) {
                        ByteBuffer b = codec.getInputBuffer(in);
                        b.clear();
                        int n = Math.min(Math.min(b.remaining(), rate / 25 * 2), pcm.length - pos);
                        b.put(pcm, pos, n);
                        long at = (pos / 2) * 1000000L / rate;
                        pos += n;
                        inputDone = pos >= pcm.length;
                        codec.queueInputBuffer(in, 0, n, at, inputDone ? MediaCodec.BUFFER_FLAG_END_OF_STREAM : 0);
                    }
                }
                int o = codec.dequeueOutputBuffer(info, 10000);
                if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    track = muxer.addTrack(codec.getOutputFormat());
                    muxer.start();
                    started = true;
                } else if (o >= 0) {
                    ByteBuffer b = codec.getOutputBuffer(o);
                    if (started && info.size > 0 && (info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0) {
                        muxer.writeSampleData(track, b, info);
                    }
                    codec.releaseOutputBuffer(o, false);
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break;
                }
            }
            muxer.stop();
            started = false;
            return Files.readAllBytes(out.toPath());
        } finally {
            if (muxer != null) {
                try { if (started) muxer.stop(); } catch (Exception ignored) { }
                muxer.release();
            }
            if (codec != null) codec.release();
            out.delete();
        }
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
