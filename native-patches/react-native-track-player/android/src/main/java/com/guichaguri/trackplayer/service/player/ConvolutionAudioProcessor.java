package com.guichaguri.trackplayer.service.player;

import android.content.res.AssetManager;
import android.util.Log;

import androidx.media3.common.C;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.audio.BaseAudioProcessor;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Ambient reverb implemented as uniformly partitioned FFT convolution using the
 * same impulse response recordings as the desktop LX Music application.
 */
public final class ConvolutionAudioProcessor extends BaseAudioProcessor {
    private static final String TAG = "LxConvolution";
    private static final int BLOCK = 2048;
    private static final int FFT_SIZE = BLOCK * 2;
    private static final int BINS = BLOCK + 1;

    public static final ConvolutionAudioProcessor INSTANCE = new ConvolutionAudioProcessor();

    private static final class Impulse {
        final String name;
        final int sampleRate;
        final float[][] channels;

        Impulse(String name, int sampleRate, float[][] channels) {
            this.name = name;
            this.sampleRate = sampleRate;
            this.channels = channels;
        }
    }

    private static final class Kernel {
        final Impulse impulse;
        final int sampleRate;
        final int partitions;
        final float[][][] hRe;
        final float[][][] hIm;
        final float[][][] xRe;
        final float[][][] xIm;

        Kernel(Impulse impulse, int sampleRate, int partitions, float[][][] hRe, float[][][] hIm) {
            this.impulse = impulse;
            this.sampleRate = sampleRate;
            this.partitions = partitions;
            this.hRe = hRe;
            this.hIm = hIm;
            this.xRe = new float[2][partitions][BINS];
            this.xIm = new float[2][partitions][BINS];
        }
    }

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile Impulse impulse;
    private volatile Kernel readyKernel;
    private volatile float mainGain = 1f;
    private volatile float sendGain = 0f;
    private volatile int streamSampleRate = 0;

    private Kernel kernel;
    private final float[][] inBlock = new float[2][BLOCK];
    private int fill = 0;
    private int position = 0;
    private final float[][] overlap = new float[2][BLOCK];
    private final float[][] wet = new float[2][BLOCK];
    private final float[] re = new float[FFT_SIZE];
    private final float[] im = new float[FFT_SIZE];
    private final float[] accRe = new float[BINS];
    private final float[] accIm = new float[BINS];
    private float compressorGainDb = 0f;

    private ConvolutionAudioProcessor() {
    }

    public void setConvolution(AssetManager assets, String fileName, float mainGain, float sendGain) {
        this.mainGain = mainGain;
        this.sendGain = sendGain;
        if (fileName == null || fileName.isEmpty()) {
            impulse = null;
            readyKernel = null;
            return;
        }
        Impulse current = impulse;
        if (current != null && current.name.equals(fileName)) return;
        executor.execute(() -> {
            try {
                Impulse loaded = loadImpulse(assets, fileName);
                impulse = loaded;
                buildKernel(loaded, streamSampleRate);
            } catch (Exception error) {
                Log.e(TAG, "load impulse failed: " + fileName, error);
            }
        });
    }

    public void setGains(float mainGain, float sendGain) {
        this.mainGain = mainGain;
        this.sendGain = sendGain;
    }

    public boolean isEnabled() {
        return impulse != null;
    }

    private void requestKernel(int sampleRate) {
        Impulse current = impulse;
        Kernel ready = readyKernel;
        if (current == null
                || (ready != null && ready.impulse == current && ready.sampleRate == sampleRate)) {
            return;
        }
        executor.execute(() -> buildKernel(current, sampleRate));
    }

    private void buildKernel(Impulse source, int sampleRate) {
        if (source == null || sampleRate <= 0) return;
        Kernel ready = readyKernel;
        if (ready != null && ready.impulse == source && ready.sampleRate == sampleRate) return;
        float[][] channels = resample(source.channels, source.sampleRate, sampleRate);
        int length = channels[0].length;
        int partitions = Math.max(1, (length + BLOCK - 1) / BLOCK);
        float[][][] hRe = new float[channels.length][partitions][BINS];
        float[][][] hIm = new float[channels.length][partitions][BINS];
        float[] real = new float[FFT_SIZE];
        float[] imag = new float[FFT_SIZE];
        for (int channel = 0; channel < channels.length; channel++) {
            for (int part = 0; part < partitions; part++) {
                Arrays.fill(real, 0f);
                Arrays.fill(imag, 0f);
                int start = part * BLOCK;
                int end = Math.min(start + BLOCK, length);
                if (end > start) {
                    System.arraycopy(channels[channel], start, real, 0, end - start);
                }
                fft(real, imag, false);
                System.arraycopy(real, 0, hRe[channel][part], 0, BINS);
                System.arraycopy(imag, 0, hIm[channel][part], 0, BINS);
            }
        }
        if (impulse != source) return;
        readyKernel = new Kernel(source, sampleRate, partitions, hRe, hIm);
    }

    @Override
    protected AudioFormat onConfigure(AudioFormat inputAudioFormat)
            throws UnhandledAudioFormatException {
        if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT
                || inputAudioFormat.channelCount < 1
                || inputAudioFormat.channelCount > 2) {
            return AudioFormat.NOT_SET;
        }
        streamSampleRate = inputAudioFormat.sampleRate;
        requestKernel(inputAudioFormat.sampleRate);
        return inputAudioFormat;
    }

    @Override
    public void queueInput(ByteBuffer inputBuffer) {
        int channels = inputAudioFormat.channelCount;
        int frames = inputBuffer.remaining() / inputAudioFormat.bytesPerFrame;
        if (frames == 0) return;
        inputBuffer.order(ByteOrder.nativeOrder());

        Kernel next = readyKernel;
        if (next != null
                && (next.sampleRate != inputAudioFormat.sampleRate || next.impulse != impulse)) {
            requestKernel(inputAudioFormat.sampleRate);
            next = null;
        }
        if (next != kernel) {
            int pending = kernel == null ? 0 : fill;
            ByteBuffer out = replaceOutputBuffer(
                    (pending + (next == null ? frames : 0)) * inputAudioFormat.bytesPerFrame)
                    .order(ByteOrder.nativeOrder());
            for (int frame = 0; frame < pending; frame++) {
                for (int channel = 0; channel < channels; channel++) {
                    out.putShort(toShort(inBlock[channel][frame]));
                }
            }
            kernel = next;
            resetState();
            if (next == null) {
                while (inputBuffer.hasRemaining()) out.putShort(inputBuffer.getShort());
                out.flip();
                return;
            }
            if (pending > 0) {
                out.flip();
                return;
            }
        }
        if (kernel == null) {
            ByteBuffer out = replaceOutputBuffer(inputBuffer.remaining())
                    .order(ByteOrder.nativeOrder());
            out.put(inputBuffer);
            out.flip();
            return;
        }

        int blocks = (fill + frames) / BLOCK;
        ByteBuffer out = replaceOutputBuffer(
                blocks * BLOCK * inputAudioFormat.bytesPerFrame)
                .order(ByteOrder.nativeOrder());
        while (inputBuffer.hasRemaining()) {
            for (int channel = 0; channel < channels; channel++) {
                inBlock[channel][fill] = inputBuffer.getShort() / 32768f;
            }
            fill++;
            if (fill == BLOCK) {
                processBlock(channels);
                writeBlock(out, channels, BLOCK);
                fill = 0;
            }
        }
        out.flip();
    }

    @Override
    protected void onQueueEndOfStream() {
        if (kernel == null || fill == 0) return;
        int channels = inputAudioFormat.channelCount;
        int frames = fill;
        for (int channel = 0; channel < channels; channel++) {
            Arrays.fill(inBlock[channel], frames, BLOCK, 0f);
        }
        processBlock(channels);
        ByteBuffer out = replaceOutputBuffer(frames * inputAudioFormat.bytesPerFrame)
                .order(ByteOrder.nativeOrder());
        writeBlock(out, channels, frames);
        out.flip();
        fill = 0;
    }

    @Override
    protected void onFlush() {
        resetState();
    }

    @Override
    protected void onReset() {
        kernel = null;
        resetState();
    }

    private void resetState() {
        fill = 0;
        position = 0;
        compressorGainDb = 0f;
        for (int channel = 0; channel < 2; channel++) {
            Arrays.fill(overlap[channel], 0f);
            Arrays.fill(inBlock[channel], 0f);
        }
        Kernel current = kernel;
        if (current != null) {
            for (int channel = 0; channel < 2; channel++) {
                for (int part = 0; part < current.partitions; part++) {
                    Arrays.fill(current.xRe[channel][part], 0f);
                    Arrays.fill(current.xIm[channel][part], 0f);
                }
            }
        }
    }

    private void processBlock(int channels) {
        Kernel current = kernel;
        for (int channel = 0; channel < channels; channel++) {
            System.arraycopy(inBlock[channel], 0, re, 0, BLOCK);
            Arrays.fill(re, BLOCK, FFT_SIZE, 0f);
            Arrays.fill(im, 0f);
            fft(re, im, false);
            System.arraycopy(re, 0, current.xRe[channel][position], 0, BINS);
            System.arraycopy(im, 0, current.xIm[channel][position], 0, BINS);
        }
        int irChannels = current.hRe.length;
        for (int outputChannel = 0; outputChannel < channels; outputChannel++) {
            Arrays.fill(accRe, 0f);
            Arrays.fill(accIm, 0f);
            if (channels == 1) {
                accumulate(current, 0, 0);
            } else if (irChannels == 4) {
                if (outputChannel == 0) {
                    accumulate(current, 0, 0);
                    accumulate(current, 1, 2);
                } else {
                    accumulate(current, 0, 1);
                    accumulate(current, 1, 3);
                }
            } else {
                accumulate(current, outputChannel, Math.min(outputChannel, irChannels - 1));
            }
            for (int bin = 0; bin < BINS; bin++) {
                re[bin] = accRe[bin];
                im[bin] = accIm[bin];
            }
            for (int bin = BINS; bin < FFT_SIZE; bin++) {
                re[bin] = accRe[FFT_SIZE - bin];
                im[bin] = -accIm[FFT_SIZE - bin];
            }
            fft(re, im, true);
            float[] wetChannel = wet[outputChannel];
            float[] overlapChannel = overlap[outputChannel];
            for (int frame = 0; frame < BLOCK; frame++) {
                wetChannel[frame] = re[frame] + overlapChannel[frame];
                overlapChannel[frame] = re[frame + BLOCK];
            }
        }
        position = (position + 1) % current.partitions;
    }

    private void accumulate(Kernel current, int inputChannel, int irChannel) {
        float[][] xr = current.xRe[inputChannel];
        float[][] xi = current.xIm[inputChannel];
        float[][] hr = current.hRe[irChannel];
        float[][] hi = current.hIm[irChannel];
        for (int part = 0; part < current.partitions; part++) {
            int index = position - part;
            if (index < 0) index += current.partitions;
            float[] ar = xr[index];
            float[] ai = xi[index];
            float[] br = hr[part];
            float[] bi = hi[part];
            for (int bin = 0; bin < BINS; bin++) {
                float a = ar[bin];
                float c = ai[bin];
                float d = br[bin];
                float e = bi[bin];
                accRe[bin] += a * d - c * e;
                accIm[bin] += a * e + c * d;
            }
        }
    }

    private static final float THRESHOLD = -24f;
    private static final float KNEE = 30f;
    private static final float RATIO = 12f;
    private static final float MAKEUP_DB = 13.2f;

    private void writeBlock(ByteBuffer out, int channels, int frames) {
        float main = mainGain;
        float send = sendGain;
        int rate = Math.max(1, inputAudioFormat.sampleRate);
        float attack = (float) Math.exp(-1.0 / (0.003 * rate));
        float release = (float) Math.exp(-1.0 / (0.25 * rate));
        float[] sample = new float[2];
        for (int frame = 0; frame < frames; frame++) {
            float level = 0f;
            for (int channel = 0; channel < channels; channel++) {
                float value = inBlock[channel][frame] * main + wet[channel][frame] * send;
                sample[channel] = value;
                level = Math.max(level, Math.abs(value));
            }
            float xDb = level > 1e-6f ? (float) (20 * Math.log10(level)) : -120f;
            float yDb;
            float over = xDb - THRESHOLD;
            if (2 * over < -KNEE) yDb = xDb;
            else if (2 * Math.abs(over) <= KNEE) {
                yDb = xDb + (1f / RATIO - 1f)
                        * (over + KNEE / 2) * (over + KNEE / 2) / (2 * KNEE);
            } else {
                yDb = THRESHOLD + over / RATIO;
            }
            float targetDb = yDb - xDb;
            compressorGainDb = targetDb < compressorGainDb
                    ? attack * compressorGainDb + (1 - attack) * targetDb
                    : release * compressorGainDb + (1 - release) * targetDb;
            float gain = (float) Math.pow(10, (compressorGainDb + MAKEUP_DB) / 20);
            for (int channel = 0; channel < channels; channel++) {
                out.putShort(toShort(sample[channel] * gain));
            }
        }
    }

    private static short toShort(float value) {
        float scaled = value * 32768f;
        if (scaled > 32767f) scaled = 32767f;
        else if (scaled < -32768f) scaled = -32768f;
        return (short) scaled;
    }

    private static final float[] COS = new float[FFT_SIZE / 2];
    private static final float[] SIN = new float[FFT_SIZE / 2];
    private static final int[] REVERSE = new int[FFT_SIZE];

    static {
        for (int i = 0; i < FFT_SIZE / 2; i++) {
            COS[i] = (float) Math.cos(2 * Math.PI * i / FFT_SIZE);
            SIN[i] = (float) Math.sin(2 * Math.PI * i / FFT_SIZE);
        }
        int bits = Integer.numberOfTrailingZeros(FFT_SIZE);
        for (int i = 0; i < FFT_SIZE; i++) {
            REVERSE[i] = Integer.reverse(i) >>> (32 - bits);
        }
    }

    private static void fft(float[] real, float[] imag, boolean inverse) {
        int n = FFT_SIZE;
        for (int i = 0; i < n; i++) {
            int j = REVERSE[i];
            if (j > i) {
                float temp = real[i];
                real[i] = real[j];
                real[j] = temp;
                temp = imag[i];
                imag[i] = imag[j];
                imag[j] = temp;
            }
        }
        for (int size = 2; size <= n; size <<= 1) {
            int half = size >> 1;
            int step = n / size;
            for (int start = 0; start < n; start += size) {
                for (int k = 0; k < half; k++) {
                    float cos = COS[k * step];
                    float sin = inverse ? SIN[k * step] : -SIN[k * step];
                    int a = start + k;
                    int b = a + half;
                    float tr = real[b] * cos - imag[b] * sin;
                    float ti = real[b] * sin + imag[b] * cos;
                    real[b] = real[a] - tr;
                    imag[b] = imag[a] - ti;
                    real[a] += tr;
                    imag[a] += ti;
                }
            }
        }
        if (inverse) {
            float scale = 1f / n;
            for (int i = 0; i < n; i++) {
                real[i] *= scale;
                imag[i] *= scale;
            }
        }
    }

    private static Impulse loadImpulse(AssetManager assets, String fileName) throws IOException {
        byte[] data;
        try (InputStream stream = assets.open("filters/" + fileName)) {
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[16384];
            int read;
            while ((read = stream.read(chunk)) != -1) buffer.write(chunk, 0, read);
            data = buffer.toByteArray();
        }
        ByteBuffer wav = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN);
        if (data.length < 12
                || wav.getInt(0) != 0x46464952
                || wav.getInt(8) != 0x45564157) {
            throw new IOException("not a wav file");
        }
        int format = 0;
        int channels = 0;
        int sampleRate = 0;
        int bits = 0;
        int dataStart = -1;
        int dataLength = 0;
        int offset = 12;
        while (offset + 8 <= data.length) {
            int id = wav.getInt(offset);
            int size = wav.getInt(offset + 4);
            int body = offset + 8;
            if (id == 0x20746d66) {
                format = wav.getShort(body) & 0xffff;
                channels = wav.getShort(body + 2);
                sampleRate = wav.getInt(body + 4);
                bits = wav.getShort(body + 14);
                if (format == 0xfffe && size >= 26) {
                    format = wav.getShort(body + 24) & 0xffff;
                }
            } else if (id == 0x61746164) {
                dataStart = body;
                dataLength = Math.min(size, data.length - body);
                break;
            }
            offset = body + size + (size & 1);
        }
        if (dataStart < 0 || channels <= 0 || sampleRate <= 0) {
            throw new IOException("bad wav file");
        }
        int bytesPerSample = bits / 8;
        int frames = dataLength / (bytesPerSample * channels);
        float[][] samples = new float[channels][frames];
        for (int frame = 0; frame < frames; frame++) {
            for (int channel = 0; channel < channels; channel++) {
                int pos = dataStart + (frame * channels + channel) * bytesPerSample;
                float value;
                if (format == 3 && bits == 32) value = wav.getFloat(pos);
                else if (bits == 16) value = wav.getShort(pos) / 32768f;
                else if (bits == 24) {
                    value = ((data[pos] & 0xff)
                            | ((data[pos + 1] & 0xff) << 8)
                            | (data[pos + 2] << 16)) / 8388608f;
                } else if (bits == 32) value = wav.getInt(pos) / 2147483648f;
                else value = ((data[pos] & 0xff) - 128) / 128f;
                samples[channel][frame] = value;
            }
        }

        double power = 0;
        for (float[] channel : samples) {
            for (float value : channel) power += value * value;
        }
        power = Math.sqrt(power / ((double) channels * frames));
        if (Double.isNaN(power) || Double.isInfinite(power) || power < 0.000125) {
            power = 0.000125;
        }
        double scale = 1 / power * 0.00125 * (44100.0 / sampleRate);
        if (channels == 4) scale *= 0.5;
        for (float[] channel : samples) {
            for (int i = 0; i < channel.length; i++) channel[i] *= (float) scale;
        }
        return new Impulse(fileName, sampleRate, samples);
    }

    private static float[][] resample(float[][] channels, int from, int to) {
        if (from == to) return channels;
        int length = (int) ((long) channels[0].length * to / from);
        float[][] result = new float[channels.length][length];
        double ratio = (double) from / to;
        for (int channel = 0; channel < channels.length; channel++) {
            float[] src = channels[channel];
            float[] dst = result[channel];
            for (int i = 0; i < length; i++) {
                double pos = i * ratio;
                int index = (int) pos;
                float frac = (float) (pos - index);
                float a = src[Math.min(index, src.length - 1)];
                float b = src[Math.min(index + 1, src.length - 1)];
                dst[i] = a + (b - a) * frac;
            }
        }
        return result;
    }
}
