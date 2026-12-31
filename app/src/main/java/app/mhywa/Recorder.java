package app.mhywa;

import android.annotation.SuppressLint;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Perekam pesan suara. Hasilnya PCM 16 bit mono 16 kHz, disandikan mesin saat dikirim. */
final class Recorder {
    static final int RATE = 16000;
    private static final long MOST = RATE * 2L * 300; // lima menit

    private final File out;
    private final AudioRecord mic;
    private final Runnable full;
    private Thread thread;
    private volatile boolean running = true;
    private volatile long size;

    /** full dipanggil bila rekamannya sudah sepanjang batas. */
    @SuppressLint("MissingPermission")
    Recorder(File out, Runnable full) throws IOException {
        this.out = out;
        this.full = full;
        int least = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        mic = new AudioRecord(MediaRecorder.AudioSource.MIC, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(least, RATE));
        if (mic.getState() != AudioRecord.STATE_INITIALIZED) {
            mic.release();
            throw new IOException("Mikrofonnya sedang dipakai aplikasi lain");
        }
    }

    void start() {
        mic.startRecording();
        thread = new Thread(this::run, "rekam");
        thread.start();
    }

    private void run() {
        byte[] buf = new byte[3200];
        try (OutputStream o = new FileOutputStream(out)) {
            while (running && size < MOST) {
                int n = mic.read(buf, 0, buf.length);
                if (n < 0) break;
                o.write(buf, 0, n);
                size += n;
            }
        } catch (IOException ignored) { }
        if (running) full.run();
    }

    /** Berhenti dan kembalikan lamanya dalam detik. */
    double stop() {
        running = false;
        try { thread.join(2000); } catch (InterruptedException ignored) { }
        try { mic.stop(); } catch (IllegalStateException ignored) { }
        mic.release();
        return size / (RATE * 2.0);
    }
}
