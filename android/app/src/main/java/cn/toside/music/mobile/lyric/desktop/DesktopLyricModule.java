package cn.toside.music.mobile.lyric.desktop;

import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.UiThreadUtil;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.modules.core.DeviceEventManagerModule;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

import cn.toside.music.mobile.MainActivity;

public class DesktopLyricModule extends ReactContextBaseJavaModule {

    private interface UiAction {
        void run();
    }

    private final ReactApplicationContext reactContext;
    private DesktopLyricController controller;
    private int listenerCount = 0;

    DesktopLyricModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
    }

    @Override
    public String getName() {
        return "DesktopLyricModule";
    }

    private DesktopLyricController controller() {
        if (controller == null) {
            controller = new DesktopLyricController(
                    reactContext,
                    new LrcWindow.Listener() {
                        @Override
                        public void onPositionChanged(double xPercent, double yPercent) {
                            WritableMap event = Arguments.createMap();
                            event.putDouble("x", xPercent);
                            event.putDouble("y", yPercent);
                            emit("desktop-lyric-position", event);
                        }

                        @Override
                        public void onLongPress() {
                            emit("desktop-lyric-open-settings", null);
                            Intent intent = new Intent(reactContext, MainActivity.class);
                            intent.setFlags(
                                    Intent.FLAG_ACTIVITY_NEW_TASK
                                            | Intent.FLAG_ACTIVITY_SINGLE_TOP
                                            | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
                            try {
                                reactContext.startActivity(intent);
                            } catch (Throwable ignored) {
                            }
                        }
                    });
        }
        return controller;
    }

    @ReactMethod
    public void addListener(String eventName) {
        listenerCount += 1;
    }

    @ReactMethod
    public void removeListeners(Integer count) {
        listenerCount = Math.max(0, listenerCount - count);
    }

    @ReactMethod
    public void showDesktopLyric(ReadableMap options, Promise promise) {
        final int width = options.getInt("width");
        final int height = options.getInt("height");
        final double positionX = options.getDouble("positionX");
        final double positionY = options.getDouble("positionY");
        final int fontScale = options.getInt("fontScale");
        final int color = parseColor(options.getString("color"));
        final int align = parseAlign(options.getString("align"));
        final boolean bare = options.getBoolean("bare");
        final int backgroundAlpha =
                Math.round(options.getInt("backgroundOpacity") * 255f / 100f);
        final boolean locked = options.getBoolean("isLock");
        UiThreadUtil.runOnUiThread(() -> {
            try {
                boolean shown = controller().show(
                        width,
                        height,
                        positionX,
                        positionY,
                        fontScale,
                        color,
                        align,
                        bare,
                        backgroundAlpha,
                        locked);
                if (shown) promise.resolve(null);
                else promise.reject("overlay_failed", "无法创建桌面歌词悬浮窗");
            } catch (Throwable error) {
                promise.reject("show_failed", error);
            }
        });
    }

    @ReactMethod
    public void hideDesktopLyric(Promise promise) {
        runOnUi(promise, () -> {
            if (controller != null) controller.hide();
        });
    }

    @ReactMethod
    public void setLyric(String lyric, String translation, String roma, Promise promise) {
        runOnUi(promise, () -> controller().setLyric(lyric, translation, roma));
    }

    @ReactMethod
    public void play(double positionMs, Promise promise) {
        runOnUi(promise, () -> controller().play(positionMs));
    }

    @ReactMethod
    public void seek(double positionMs, Promise promise) {
        runOnUi(promise, () -> controller().seek(positionMs));
    }

    @ReactMethod
    public void pause(Promise promise) {
        runOnUi(promise, () -> controller().pause());
    }

    @ReactMethod
    public void setPlaybackRate(float rate, Promise promise) {
        runOnUi(promise, () -> controller().setPlaybackRate(rate));
    }

    @ReactMethod
    public void toggleTranslation(boolean visible, Promise promise) {
        runOnUi(promise, () -> controller().setTranslationVisible(visible));
    }

    @ReactMethod
    public void toggleRoma(boolean visible, Promise promise) {
        runOnUi(promise, () -> controller().setRomaVisible(visible));
    }

    @ReactMethod
    public void toggleLock(boolean locked, Promise promise) {
        runOnUi(promise, () -> controller().setLocked(locked));
    }

    @ReactMethod
    public void setFontScale(int percent, Promise promise) {
        runOnUi(promise, () -> controller().setFontScale(percent));
    }

    @ReactMethod
    public void setColor(String color, Promise promise) {
        runOnUi(promise, () -> controller().setColor(parseColor(color)));
    }

    @ReactMethod
    public void setAlign(String align, Promise promise) {
        runOnUi(promise, () -> controller().setAlign(parseAlign(align)));
    }

    @ReactMethod
    public void setBare(boolean bare, Promise promise) {
        runOnUi(promise, () -> controller().setBare(bare));
    }

    @ReactMethod
    public void setBackgroundOpacity(int percent, Promise promise) {
        runOnUi(promise, () -> controller().setBackgroundAlpha(
                Math.round(percent * 255f / 100f)));
    }

    @ReactMethod
    public void setWindowSize(int widthPercent, int heightDp, Promise promise) {
        runOnUi(promise, () -> controller().setWindowSize(widthPercent, heightDp));
    }

    @ReactMethod
    public void setPosition(double xPercent, double yPercent, Promise promise) {
        runOnUi(promise, () -> controller().setPosition(xPercent, yPercent));
    }

    @ReactMethod
    public void checkOverlayPermission(Promise promise) {
        if (!hasOverlayPermission()) {
            promise.reject("permission_denied", "没有悬浮窗权限");
            return;
        }
        promise.resolve(null);
    }

    @ReactMethod
    public void openOverlayPermissionActivity(Promise promise) {
        if (!hasOverlayPermission()) {
            Intent intent = new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + reactContext.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                reactContext.startActivity(intent);
            } catch (Throwable ignored) {
            }
        }
        promise.resolve(null);
    }

    private boolean hasOverlayPermission() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                || Settings.canDrawOverlays(reactContext);
    }

    private void emit(String name, WritableMap data) {
        reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                .emit(name, data);
    }

    private void runOnUi(Promise promise, UiAction action) {
        UiThreadUtil.runOnUiThread(() -> {
            try {
                action.run();
                promise.resolve(null);
            } catch (Throwable error) {
                promise.reject("desktop_lyric_error", error);
            }
        });
    }

    private static int parseAlign(String align) {
        if ("left".equalsIgnoreCase(align)) return LrcView.ALIGN_LEFT;
        if ("right".equalsIgnoreCase(align)) return LrcView.ALIGN_RIGHT;
        return LrcView.ALIGN_CENTER;
    }

    private static final Pattern RGBA = Pattern.compile(
            "rgba?\\s*\\(\\s*(\\d+)\\s*,\\s*(\\d+)\\s*,\\s*(\\d+)(?:\\s*,\\s*([\\d.]+))?\\s*\\)");

    private static int parseColor(String value) {
        if (value == null || value.trim().isEmpty()) return Color.WHITE;
        String input = value.trim();
        if (input.startsWith("#")) {
            try {
                return Color.parseColor(input) | 0xFF000000;
            } catch (IllegalArgumentException ignored) {
                return Color.WHITE;
            }
        }
        Matcher matcher = RGBA.matcher(input);
        if (matcher.matches()) {
            int red = clampColor(Integer.parseInt(matcher.group(1)));
            int green = clampColor(Integer.parseInt(matcher.group(2)));
            int blue = clampColor(Integer.parseInt(matcher.group(3)));
            return Color.rgb(red, green, blue);
        }
        return Color.WHITE;
    }

    private static int clampColor(int value) {
        return Math.max(0, Math.min(255, value));
    }
}
