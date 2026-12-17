package cn.toside.music.mobile.lyric.desktop;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import java.util.ArrayList;
import java.util.List;

public final class DesktopLyricController {

    private static final long LYRIC_OFFSET_MS = 100L;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final LrcWindow window;
    private final List<Lrc.Line> lines = new ArrayList<>();

    private String lyricText = "";
    private String translationText = "";
    private String romaText = "";
    private boolean showTranslation = false;
    private boolean showRoma = false;
    private boolean playing = false;
    private float playbackRate = 1f;
    private long basePositionMs = 0L;
    private long baseElapsedMs = 0L;
    private boolean shown = false;

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!playing || lines.isEmpty()) return;
            long position = currentPositionMs();
            window.view().seek(position + LYRIC_OFFSET_MS);
            scheduleNext(position + LYRIC_OFFSET_MS);
        }
    };

    public DesktopLyricController(Context context, LrcWindow.Listener listener) {
        this.window = new LrcWindow(context.getApplicationContext(), listener);
    }

    public boolean show(
            int widthPercent,
            int heightDp,
            double positionX,
            double positionY,
            int fontScale,
            int color,
            int align,
            boolean bare,
            int backgroundAlpha,
            boolean locked) {
        window.setGeometry(widthPercent, heightDp, positionX, positionY);
        window.setStyle(fontScale, color, align, bare, backgroundAlpha);
        if (!window.attach()) return false;
        window.setLocked(locked);
        shown = true;
        if (lyricText.trim().isEmpty()) {
            window.view().showStatus(playing ? "暂无歌词" : "正在等待播放…", false);
        } else {
            rebuildDocument();
        }
        return true;
    }

    public void hide() {
        stopTicker();
        window.detach();
        shown = false;
    }

    public void setLyric(String lyric, String translation, String roma) {
        lyricText = lyric == null ? "" : lyric;
        translationText = translation == null ? "" : translation;
        romaText = roma == null ? "" : roma;
        if (!shown) return;
        if (lyricText.trim().isEmpty()) {
            lines.clear();
            window.view().showStatus(playing ? "暂无歌词" : "正在等待播放…", false);
            stopTicker();
            return;
        }
        rebuildDocument();
    }

    public void setTranslationVisible(boolean visible) {
        if (showTranslation == visible) return;
        showTranslation = visible;
        if (shown) rebuildDocument();
    }

    public void setRomaVisible(boolean visible) {
        if (showRoma == visible) return;
        showRoma = visible;
        if (shown) rebuildDocument();
    }

    public void play(double positionMs) {
        basePositionMs = Math.max(0L, Math.round(positionMs));
        baseElapsedMs = SystemClock.elapsedRealtime();
        playing = true;
        if (shown) {
            long position = basePositionMs + LYRIC_OFFSET_MS;
            window.view().seek(position);
            scheduleNext(position);
        }
    }

    public void seek(double positionMs) {
        basePositionMs = Math.max(0L, Math.round(positionMs));
        baseElapsedMs = SystemClock.elapsedRealtime();
        if (shown) {
            long position = basePositionMs + LYRIC_OFFSET_MS;
            if (playing) window.view().seek(position);
            else window.view().seekImmediate(position);
            scheduleNext(position);
        }
    }

    public void pause() {
        long position = currentPositionMs();
        playing = false;
        basePositionMs = position;
        baseElapsedMs = SystemClock.elapsedRealtime();
        stopTicker();
    }

    public void setPlaybackRate(float rate) {
        long position = currentPositionMs();
        playbackRate = rate <= 0f ? 1f : Math.max(0.25f, Math.min(4f, rate));
        basePositionMs = position;
        baseElapsedMs = SystemClock.elapsedRealtime();
        if (playing && shown) scheduleNext(position + LYRIC_OFFSET_MS);
    }

    public void setFontScale(int percent) {
        window.view().setTextScale(percent);
    }

    public void setColor(int color) {
        window.view().setTextColorValue(color);
    }

    public void setAlign(int align) {
        window.view().setAlign(align);
    }

    public void setBare(boolean bare) {
        window.setBare(bare);
    }

    public void setBackgroundAlpha(int alpha) {
        window.setBackgroundAlpha(alpha);
    }

    public void setLocked(boolean locked) {
        window.setLocked(locked);
    }

    public void setWindowSize(int widthPercent, int heightDp) {
        window.setSize(widthPercent, heightDp);
    }

    public void setPosition(double xPercent, double yPercent) {
        window.setPosition(xPercent, yPercent);
    }

    private void rebuildDocument() {
        lines.clear();
        lines.addAll(Lrc.parseDocument(
                lyricText,
                translationText,
                romaText,
                showTranslation,
                showRoma));
        if (lines.isEmpty()) {
            window.view().showStatus("歌词格式无法解析", true);
            stopTicker();
            return;
        }
        long position = currentPositionMs() + LYRIC_OFFSET_MS;
        int activeIndex = Lrc.indexAt(lines, position);
        window.view().submit(lines, activeIndex);
        if (playing) scheduleNext(position);
        else stopTicker();
    }

    private long currentPositionMs() {
        if (!playing) return basePositionMs;
        long elapsed = Math.max(0L, SystemClock.elapsedRealtime() - baseElapsedMs);
        return basePositionMs + Math.round(elapsed * playbackRate);
    }

    private void scheduleNext(long positionMs) {
        stopTicker();
        if (!playing || lines.isEmpty()) return;
        int activeIndex = Lrc.indexAt(lines, positionMs);
        int nextIndex = activeIndex + 1;
        if (nextIndex < 0 || nextIndex >= lines.size()) return;
        long delay = Math.round((lines.get(nextIndex).timeMs - positionMs) / playbackRate);
        handler.postDelayed(tickRunnable, Math.max(16L, delay));
    }

    private void stopTicker() {
        handler.removeCallbacks(tickRunnable);
    }
}
