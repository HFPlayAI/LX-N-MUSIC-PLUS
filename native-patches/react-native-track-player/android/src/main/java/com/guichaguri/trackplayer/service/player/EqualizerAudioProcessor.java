package com.guichaguri.trackplayer.service.player;

import androidx.media3.common.C;
import androidx.media3.common.audio.BaseAudioProcessor;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/**
 * Ten-peak equalizer matching the desktop LX Music Web Audio graph.
 */
public final class EqualizerAudioProcessor extends BaseAudioProcessor {
    public static final int[] FREQS = {31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000};
    private static final double Q = 1.4;

    public static final EqualizerAudioProcessor INSTANCE = new EqualizerAudioProcessor();

    private volatile float[] gains = new float[FREQS.length];
    private volatile boolean changed = true;

    private float[] appliedGains = new float[FREQS.length];
    private int appliedRate = 0;
    private final double[][] coef = new double[FREQS.length][5];
    private final boolean[] bandOn = new boolean[FREQS.length];
    private final double[][][] state = new double[FREQS.length][2][4];

    private EqualizerAudioProcessor() {
    }

    public void setGains(float[] values) {
        float[] next = new float[FREQS.length];
        for (int i = 0; i < FREQS.length && i < values.length; i++) {
            next[i] = Math.max(-15f, Math.min(15f, values[i]));
        }
        gains = next;
        changed = true;
    }

    public boolean isEnabled() {
        for (float gain : gains) {
            if (gain != 0f) return true;
        }
        return false;
    }

    @Override
    protected AudioFormat onConfigure(AudioFormat inputAudioFormat)
            throws UnhandledAudioFormatException {
        if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT
                || inputAudioFormat.channelCount < 1
                || inputAudioFormat.channelCount > 2) {
            return AudioFormat.NOT_SET;
        }
        changed = true;
        return inputAudioFormat;
    }

    private void updateCoefficients(int rate) {
        appliedGains = gains;
        appliedRate = rate;
        for (int band = 0; band < FREQS.length; band++) {
            float gain = appliedGains[band];
            bandOn[band] = gain != 0f && FREQS[band] < rate / 2;
            if (!bandOn[band]) continue;
            double a = Math.pow(10, gain / 40.0);
            double w0 = 2 * Math.PI * FREQS[band] / rate;
            double alpha = Math.sin(w0) / (2 * Q);
            double cos = Math.cos(w0);
            double a0 = 1 + alpha / a;
            coef[band][0] = (1 + alpha * a) / a0;
            coef[band][1] = -2 * cos / a0;
            coef[band][2] = (1 - alpha * a) / a0;
            coef[band][3] = -2 * cos / a0;
            coef[band][4] = (1 - alpha / a) / a0;
        }
    }

    @Override
    public void queueInput(ByteBuffer inputBuffer) {
        int size = inputBuffer.remaining();
        if (size == 0) return;
        inputBuffer.order(ByteOrder.nativeOrder());
        ByteBuffer out = replaceOutputBuffer(size).order(ByteOrder.nativeOrder());
        int rate = inputAudioFormat.sampleRate;
        if (changed || rate != appliedRate) {
            changed = false;
            updateCoefficients(rate);
        }
        boolean any = false;
        for (boolean on : bandOn) any |= on;
        if (!any) {
            out.put(inputBuffer);
            out.flip();
            return;
        }

        int channels = inputAudioFormat.channelCount;
        while (inputBuffer.hasRemaining()) {
            for (int channel = 0; channel < channels; channel++) {
                double sample = inputBuffer.getShort() / 32768.0;
                for (int band = 0; band < FREQS.length; band++) {
                    if (!bandOn[band]) continue;
                    double[] coefficients = coef[band];
                    double[] state = this.state[band][channel];
                    double filtered = coefficients[0] * sample
                            + coefficients[1] * state[0]
                            + coefficients[2] * state[1]
                            - coefficients[3] * state[2]
                            - coefficients[4] * state[3];
                    state[1] = state[0];
                    state[0] = sample;
                    state[3] = state[2];
                    state[2] = filtered;
                    sample = filtered;
                }
                double value = sample * 32768.0;
                if (value > 32767) value = 32767;
                else if (value < -32768) value = -32768;
                out.putShort((short) value);
            }
        }
        out.flip();
    }

    @Override
    protected void onFlush() {
        for (double[][] band : state) {
            for (double[] channelState : band) java.util.Arrays.fill(channelState, 0);
        }
    }
}
