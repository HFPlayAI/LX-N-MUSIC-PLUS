package com.guichaguri.trackplayer.service.player;

import androidx.media3.common.C;
import androidx.media3.common.audio.BaseAudioProcessor;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/**
 * Stereo orbit panner matching the desktop LX Music three-dimensional surround effect.
 */
public final class PannerAudioProcessor extends BaseAudioProcessor {
    private static final int CHUNK = 64;

    public static final PannerAudioProcessor INSTANCE = new PannerAudioProcessor();

    private volatile boolean enabled = false;
    private volatile float soundR = 0.5f;
    private volatile float msPerDegree = 50f;

    private double degree = 0;
    private float prevL1 = 1;
    private float prevL2 = 0;
    private float prevR1 = 0;
    private float prevR2 = 1;

    private PannerAudioProcessor() {
    }

    public void setPanner(boolean enabled, float soundR, float speed) {
        this.soundR = soundR;
        this.msPerDegree = Math.max(1f, 2f * speed);
        if (this.enabled != enabled) degree = 0;
        this.enabled = enabled;
    }

    public boolean isEnabled() {
        return enabled;
    }

    @Override
    protected AudioFormat onConfigure(AudioFormat inputAudioFormat)
            throws UnhandledAudioFormatException {
        if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT
                || inputAudioFormat.channelCount != 2) {
            return AudioFormat.NOT_SET;
        }
        return inputAudioFormat;
    }

    private float[] gainsAt(double deg) {
        double rad = deg * Math.PI / 180;
        double r = soundR;
        double x = Math.sin(rad) * r;
        double y = Math.cos(rad) * r;
        double z = Math.cos(rad) * r;
        double distance = Math.sqrt(x * x + y * y + z * z);
        double distanceGain = distance <= 1 ? 1 : 1 / distance;
        double px = x;
        double pz = z;
        double length = Math.sqrt(px * px + pz * pz);
        double azimuth = 0;
        if (length > 1e-9 && distance > 1e-9) {
            px /= length;
            pz /= length;
            azimuth = Math.toDegrees(Math.acos(Math.max(-1, Math.min(1, px))));
            double frontBack = -pz;
            if (frontBack < 0) azimuth = 360 - azimuth;
            if (azimuth >= 0 && azimuth <= 270) azimuth = 90 - azimuth;
            else azimuth = 450 - azimuth;
        }
        if (azimuth < -90) azimuth = -180 - azimuth;
        else if (azimuth > 90) azimuth = 180 - azimuth;
        double xPan = azimuth <= 0 ? (azimuth + 90) / 90 : azimuth / 90;
        float gainL = (float) (Math.cos(xPan * Math.PI / 2) * distanceGain);
        float gainR = (float) (Math.sin(xPan * Math.PI / 2) * distanceGain);
        float gain = (float) distanceGain;
        if (azimuth <= 0) return new float[]{gain, gainL, 0, gainR};
        return new float[]{gainL, 0, gainR, gain};
    }

    @Override
    public void queueInput(ByteBuffer inputBuffer) {
        int size = inputBuffer.remaining();
        if (size == 0) return;
        inputBuffer.order(ByteOrder.nativeOrder());
        ByteBuffer out = replaceOutputBuffer(size).order(ByteOrder.nativeOrder());
        if (!enabled) {
            out.put(inputBuffer);
            out.flip();
            return;
        }

        int rate = inputAudioFormat.sampleRate;
        double degreesPerFrame = 1000.0 / msPerDegree / rate;
        int frames = size / 4;
        int done = 0;
        while (done < frames) {
            int count = Math.min(CHUNK, frames - done);
            degree = (degree + degreesPerFrame * count) % 360;
            float[] gains = gainsAt(degree);
            for (int i = 0; i < count; i++) {
                float progress = (i + 1f) / count;
                float l1 = prevL1 + (gains[0] - prevL1) * progress;
                float l2 = prevL2 + (gains[1] - prevL2) * progress;
                float r1 = prevR1 + (gains[2] - prevR1) * progress;
                float r2 = prevR2 + (gains[3] - prevR2) * progress;
                float inputL = inputBuffer.getShort();
                float inputR = inputBuffer.getShort();
                out.putShort(clamp(inputL * l1 + inputR * l2));
                out.putShort(clamp(inputL * r1 + inputR * r2));
            }
            prevL1 = gains[0];
            prevL2 = gains[1];
            prevR1 = gains[2];
            prevR2 = gains[3];
            done += count;
        }
        out.flip();
    }

    private static short clamp(float value) {
        if (value > 32767f) return 32767;
        if (value < -32768f) return -32768;
        return (short) value;
    }
}
