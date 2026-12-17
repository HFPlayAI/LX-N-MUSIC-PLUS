package cn.toside.music.mobile.lyric.desktop;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;

public final class LrcWindow {

    private static final String POSITION_PREFS = "desktop_lyric_position";
    private static final String KEY_CENTER_X = "center_x_percent";
    private static final String KEY_TOP_Y = "top_y_percent";

    public interface Listener {
        void onPositionChanged(double xPercent, double yPercent);

        void onLongPress();
    }

    private final Context context;
    private final WindowManager windowManager;
    private final LrcView lyrics;
    private final SharedPreferences positionPrefs;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Listener listener;

    private WindowManager.LayoutParams params;
    private boolean attached = false;
    private boolean bare = false;
    private boolean locked = false;
    private int backgroundAlpha = 69;
    private int widthPercent = 66;
    private int heightDp = 220;
    private double centerXPercent = 50d;
    private double topYPercent = 62d;
    private int screenWidth = 0;
    private int screenHeight = 0;
    private float downX;
    private float downY;
    private int startX;
    private int startY;
    private boolean dragging = false;
    private boolean longPressFired = false;
    private boolean hasSavedPosition = false;

    private final Runnable longPressRunnable = new Runnable() {
        @Override
        public void run() {
            if (dragging || longPressFired) return;
            longPressFired = true;
            if (listener != null) listener.onLongPress();
        }
    };

    public LrcWindow(Context context, Listener listener) {
        this.context = context.getApplicationContext();
        this.listener = listener;
        this.windowManager =
                (WindowManager) this.context.getSystemService(Context.WINDOW_SERVICE);
        this.positionPrefs = this.context.getSharedPreferences(
                POSITION_PREFS, Context.MODE_PRIVATE);
        float savedX = positionPrefs.getFloat(KEY_CENTER_X, Float.NaN);
        float savedY = positionPrefs.getFloat(KEY_TOP_Y, Float.NaN);
        if (!Float.isNaN(savedX) && !Float.isInfinite(savedX)
                && !Float.isNaN(savedY) && !Float.isInfinite(savedY)) {
            centerXPercent = savedX;
            topYPercent = savedY;
            hasSavedPosition = true;
        }
        this.lyrics = new LrcView(this.context);
        this.lyrics.setOnTouchListener(touchListener);
    }

    public LrcView view() {
        return lyrics;
    }

    public void setStyle(int fontScale, int color, int align, boolean bare, int bgAlpha) {
        this.bare = bare;
        this.backgroundAlpha = Math.max(0, Math.min(255, bgAlpha));
        lyrics.setTextScale(fontScale);
        lyrics.setTextColorValue(color);
        lyrics.setAlign(align);
        applyBackground();
    }

    public void setBare(boolean value) {
        if (bare == value) return;
        bare = value;
        applyBackground();
    }

    public void setBackgroundAlpha(int alpha) {
        int safeAlpha = Math.max(0, Math.min(255, alpha));
        if (backgroundAlpha == safeAlpha) return;
        backgroundAlpha = safeAlpha;
        applyBackground();
    }

    public void setGeometry(
            int widthPercent,
            int heightDp,
            double centerXPercent,
            double topYPercent) {
        this.widthPercent = Math.max(20, Math.min(100, widthPercent));
        this.heightDp = Math.max(80, Math.min(800, heightDp));
        if (!hasSavedPosition) {
            this.centerXPercent = centerXPercent > 0d ? centerXPercent : 50d;
            this.topYPercent = topYPercent > 0d ? topYPercent : 62d;
            hasSavedPosition = true;
            persistPosition();
        }
        if (!attached) return;
        updateScreenSize();
        applyGeometry();
    }

    public void setSize(int widthPercent, int heightDp) {
        this.widthPercent = Math.max(20, Math.min(100, widthPercent));
        this.heightDp = Math.max(80, Math.min(800, heightDp));
        if (!attached) return;
        updateScreenSize();
        applyGeometry();
    }

    public void setPosition(double centerXPercent, double topYPercent) {
        this.centerXPercent = centerXPercent > 0d ? centerXPercent : 50d;
        this.topYPercent = topYPercent > 0d ? topYPercent : 62d;
        hasSavedPosition = true;
        persistPosition();
        if (!attached) return;
        updateScreenSize();
        applyGeometry();
    }

    public void setLocked(boolean value) {
        locked = value;
        if (!attached || params == null) return;
        if (locked) params.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        else params.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        updateLayout();
    }

    public boolean attach() {
        if (attached) return true;
        if (windowManager == null) return false;
        updateScreenSize();

        params = new WindowManager.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                        ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        : WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.START;
        computeGeometry();

        try {
            windowManager.addView(lyrics, params);
            attached = true;
        } catch (Throwable ignored) {
            attached = false;
            params = null;
            return false;
        }
        applyBackground();
        setLocked(locked);
        return true;
    }

    public void detach() {
        handler.removeCallbacks(longPressRunnable);
        if (!attached || windowManager == null) return;
        try {
            windowManager.removeView(lyrics);
        } catch (Throwable ignored) {
        }
        attached = false;
        params = null;
    }

    private void applyBackground() {
        if (!attached) return;
        lyrics.setBackground(bare ? null : buildBackground());
        lyrics.invalidate();
    }

    private GradientDrawable buildBackground() {
        if (backgroundAlpha <= 0) return null;
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(Color.argb(backgroundAlpha, 0, 0, 0));
        drawable.setCornerRadius(dp(14f));
        return drawable;
    }

    private void updateScreenSize() {
        Display display = windowManager == null ? null : windowManager.getDefaultDisplay();
        if (display == null) {
            DisplayMetrics metrics = context.getResources().getDisplayMetrics();
            screenWidth = metrics.widthPixels;
            screenHeight = metrics.heightPixels;
            return;
        }
        DisplayMetrics metrics = new DisplayMetrics();
        display.getRealMetrics(metrics);
        screenWidth = metrics.widthPixels;
        screenHeight = metrics.heightPixels;
    }

    private void computeGeometry() {
        if (params == null || screenWidth <= 0 || screenHeight <= 0) return;
        int width = Math.max(1, Math.round(screenWidth * widthPercent / 100f));
        int height = Math.max(1, Math.min(dp(heightDp), screenHeight));
        int desiredX = Math.round(screenWidth * (float) centerXPercent / 100f - width / 2f);
        int desiredY = Math.round(screenHeight * (float) topYPercent / 100f);
        params.width = width;
        params.height = height;
        params.x = clamp(desiredX, 0, Math.max(0, screenWidth - width));
        params.y = clamp(desiredY, 0, Math.max(0, screenHeight - height));
    }

    private void applyGeometry() {
        if (params == null || screenWidth <= 0 || screenHeight <= 0) return;
        computeGeometry();
        syncPositionConfig();
        persistPosition();
        updateLayout();
    }

    private void syncPositionConfig() {
        centerXPercent = screenWidth <= 0
                ? 50d
                : (params.x + params.width / 2f) * 100d / screenWidth;
        topYPercent = screenHeight <= 0
                ? 62d
                : params.y * 100d / screenHeight;
    }

    private void persistPosition() {
        positionPrefs.edit()
                .putFloat(KEY_CENTER_X, (float) centerXPercent)
                .putFloat(KEY_TOP_Y, (float) topYPercent)
                .commit();
    }

    private void updateLayout() {
        if (!attached || params == null) return;
        try {
            windowManager.updateViewLayout(lyrics, params);
        } catch (Throwable ignored) {
        }
    }

    private final View.OnTouchListener touchListener = new View.OnTouchListener() {
        @Override
        public boolean onTouch(View view, MotionEvent event) {
            if (locked || params == null) return false;
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    downX = event.getRawX();
                    downY = event.getRawY();
                    startX = params.x;
                    startY = params.y;
                    dragging = false;
                    longPressFired = false;
                    handler.removeCallbacks(longPressRunnable);
                    handler.postDelayed(longPressRunnable, 650L);
                    return true;
                case MotionEvent.ACTION_MOVE:
                    float dx = event.getRawX() - downX;
                    float dy = event.getRawY() - downY;
                    if (!dragging
                            && (Math.abs(dx) > dp(6f) || Math.abs(dy) > dp(6f))) {
                        dragging = true;
                        handler.removeCallbacks(longPressRunnable);
                    }
                    if (dragging) {
                        params.x = clamp(
                                startX + (int) dx,
                                0,
                                Math.max(0, screenWidth - params.width));
                        params.y = clamp(
                                startY + (int) dy,
                                0,
                                Math.max(0, screenHeight - params.height));
                        updateLayout();
                    }
                    return true;
                case MotionEvent.ACTION_UP:
                    handler.removeCallbacks(longPressRunnable);
                    if (dragging) {
                        syncPositionConfig();
                        persistPosition();
                        if (listener != null) {
                            listener.onPositionChanged(centerXPercent, topYPercent);
                        }
                    } else if (!longPressFired) {
                        view.performClick();
                    }
                    dragging = false;
                    return true;
                case MotionEvent.ACTION_CANCEL:
                    handler.removeCallbacks(longPressRunnable);
                    dragging = false;
                    return true;
                default:
                    return false;
            }
        }
    };

    private int dp(float value) {
        return (int) TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                context.getResources().getDisplayMetrics());
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }
}
