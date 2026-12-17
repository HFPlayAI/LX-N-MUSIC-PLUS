package cn.toside.music.mobile.lyric.desktop;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.os.Build;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.util.TypedValue;
import android.view.View;

import java.util.ArrayList;
import java.util.List;

public class LrcView extends View {

    public static final int ALIGN_CENTER = 0;
    public static final int ALIGN_LEFT = 1;
    public static final int ALIGN_RIGHT = 2;

    private final TextPaint fillPaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final TextPaint strokePaint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    private final List<Lrc.Line> lines = new ArrayList<>();
    private final List<StaticLayout> layouts = new ArrayList<>();
    private final List<String> layoutTexts = new ArrayList<>();
    private final List<Integer> tops = new ArrayList<>();
    private final List<Integer> heights = new ArrayList<>();

    private int activeIndex = -1;
    private int statusMode = 0;
    private String statusText = "";
    private float textSizePx;
    private float lineSpacingPx;
    private int textColor = Color.WHITE;
    private int strokeColor = 0xE6000000;
    private int alignMode = ALIGN_CENTER;
    private int contentWidth = 0;
    private float scrollY = 0f;
    private float targetScrollY = 0f;
    private boolean animating = false;

    public LrcView(Context context) {
        super(context);
        textSizePx = sp(26f);
        lineSpacingPx = dp(7f);

        fillPaint.setSubpixelText(true);
        strokePaint.setStyle(Paint.Style.STROKE);
        strokePaint.setStrokeJoin(Paint.Join.ROUND);
        strokePaint.setStrokeCap(Paint.Cap.ROUND);
        strokePaint.setSubpixelText(true);
        updateStrokeColor();
        setBackgroundColor(Color.TRANSPARENT);
    }

    public void setTextScale(int percent) {
        int safePercent = Math.max(40, Math.min(200, percent));
        float next = sp(26f * safePercent / 100f);
        if (Math.abs(next - textSizePx) < 0.5f) return;
        textSizePx = next;
        rebuild();
    }

    public void setTextColorValue(int color) {
        if (textColor == color) return;
        textColor = color | 0xFF000000;
        updateStrokeColor();
        invalidate();
    }

    public void setAlign(int align) {
        int safeAlign = align == ALIGN_LEFT || align == ALIGN_RIGHT
                ? align : ALIGN_CENTER;
        if (alignMode == safeAlign) return;
        alignMode = safeAlign;
        rebuild();
    }

    public void submit(List<Lrc.Line> next) {
        submit(next, -1);
    }

    public void submit(List<Lrc.Line> next, int initialIndex) {
        lines.clear();
        if (next != null) lines.addAll(next);
        statusMode = 0;
        statusText = "";
        activeIndex = Math.max(-1, Math.min(initialIndex, lines.size() - 1));
        rebuild();
        scrollY = targetScrollY;
        animating = false;
        invalidate();
    }

    public void showStatus(String text, boolean failed) {
        lines.clear();
        layouts.clear();
        layoutTexts.clear();
        tops.clear();
        heights.clear();
        activeIndex = -1;
        statusMode = failed ? 2 : 1;
        statusText = text == null ? "" : text;
        scrollY = 0f;
        targetScrollY = 0f;
        animating = false;
        invalidate();
    }

    public void seek(long positionMs) {
        if (lines.isEmpty()) return;
        int index = Lrc.indexAt(lines, positionMs);
        if (index == activeIndex) return;
        activeIndex = index;
        updateTargetScroll();
        invalidate();
    }

    public void seekImmediate(long positionMs) {
        if (lines.isEmpty()) return;
        int index = Lrc.indexAt(lines, positionMs);
        if (index == activeIndex && Math.abs(targetScrollY - scrollY) < 1f) return;
        activeIndex = index;
        updateTargetScroll();
        scrollY = targetScrollY;
        animating = false;
        invalidate();
    }

    private void rebuild() {
        layouts.clear();
        layoutTexts.clear();
        tops.clear();
        heights.clear();
        if (lines.isEmpty()) {
            invalidate();
            return;
        }
        int width = contentWidth > 0
                ? contentWidth : getWidth() - (int) dp(24f);
        if (width <= 0) {
            invalidate();
            return;
        }
        int y = 0;
        for (Lrc.Line line : lines) {
            StaticLayout layout = buildLayout(line, width);
            layouts.add(layout);
            layoutTexts.add(layout.getText().toString());
            tops.add(y);
            int height = layout.getHeight() + (int) (lineSpacingPx * 2);
            heights.add(height);
            y += height;
        }
        updateTargetScroll();
        invalidate();
    }

    private StaticLayout buildLayout(Lrc.Line line, int width) {
        String text = line.text;
        if (line.extra != null && !line.extra.isEmpty()) {
            text = text + "\n" + line.extra;
        }
        fillPaint.setTextSize(textSizePx);
        strokePaint.setTextSize(textSizePx);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return StaticLayout.Builder
                    .obtain(text, 0, text.length(), fillPaint, Math.max(1, width))
                    .setAlignment(systemAlign())
                    .setIncludePad(false)
                    .setLineSpacing(0f, 1.16f)
                    .build();
        }
        //noinspection deprecation
        return new StaticLayout(
                text,
                fillPaint,
                Math.max(1, width),
                systemAlign(),
                1f,
                0f,
                false);
    }

    private Layout.Alignment systemAlign() {
        if (alignMode == ALIGN_LEFT) return Layout.Alignment.ALIGN_NORMAL;
        if (alignMode == ALIGN_RIGHT) return Layout.Alignment.ALIGN_OPPOSITE;
        return Layout.Alignment.ALIGN_CENTER;
    }

    private void updateTargetScroll() {
        if (activeIndex < 0 || activeIndex >= tops.size()) {
            targetScrollY = 0f;
            return;
        }
        int rowTop = tops.get(activeIndex);
        int rowHeight = heights.get(activeIndex);
        targetScrollY = rowTop + rowHeight / 2f - getHeight() / 2f;
        if (targetScrollY < 0f) targetScrollY = 0f;
    }

    @Override
    protected void onSizeChanged(int width, int height, int oldWidth, int oldHeight) {
        super.onSizeChanged(width, height, oldWidth, oldHeight);
        int next = Math.max(1, width - (int) dp(24f));
        if (next != contentWidth) {
            contentWidth = next;
            rebuild();
        } else {
            updateTargetScroll();
        }
    }

    @Override
    protected void onDraw(Canvas canvas) {
        if (lines.isEmpty()) {
            drawStatus(canvas);
            return;
        }
        if (layouts.isEmpty()) return;

        if (animating) {
            float diff = targetScrollY - scrollY;
            if (Math.abs(diff) < 1f) {
                scrollY = targetScrollY;
                animating = false;
            } else {
                scrollY += diff * 0.22f;
                postInvalidateOnAnimation();
            }
        } else if (Math.abs(targetScrollY - scrollY) > 0.5f) {
            animating = true;
            postInvalidateOnAnimation();
        }

        int padding = (int) dp(12f);
        canvas.save();
        canvas.translate(padding, 0f);

        float viewHeight = getHeight();
        for (int index = 0; index < layouts.size(); index++) {
            int rowTop = tops.get(index);
            int rowHeight = heights.get(index);
            float y = rowTop - scrollY;
            if (y + rowHeight < 0 || y > viewHeight) continue;
            drawRow(canvas, index, layouts.get(index), layoutTexts.get(index),
                    y + lineSpacingPx);
        }
        canvas.restore();
    }

    private void drawRow(
            Canvas canvas,
            int index,
            StaticLayout layout,
            String whole,
            float top) {
        int distance = activeIndex < 0 ? -99 : index - activeIndex;
        float level;
        if (distance == 0) level = 1f;
        else if (distance == -1 || distance == 1) level = 0.82f;
        else if (distance == -2 || distance == 2) level = 0.68f;
        else level = 0.55f;

        boolean bold = distance == 0;
        int alpha = (int) (255 * level);
        fillPaint.setFakeBoldText(bold);
        strokePaint.setFakeBoldText(bold);
        fillPaint.setColor(textColor);
        fillPaint.setAlpha(alpha);
        strokePaint.setColor(strokeColor);
        strokePaint.setAlpha(bold ? alpha : (int) (alpha * 0.9f));
        strokePaint.setStrokeWidth(strokeWidth(bold));

        canvas.save();
        canvas.translate(0f, top);
        for (int lineIndex = 0; lineIndex < layout.getLineCount(); lineIndex++) {
            int start = layout.getLineStart(lineIndex);
            int end = layout.getLineEnd(lineIndex);
            if (end <= start) continue;
            float baseline = layout.getLineBaseline(lineIndex);
            float x = layout.getLineLeft(lineIndex);
            canvas.drawText(whole, start, end, x, baseline, strokePaint);
            canvas.drawText(whole, start, end, x, baseline, fillPaint);
        }
        canvas.restore();
    }

    private void drawStatus(Canvas canvas) {
        if (statusText == null || statusText.isEmpty()) return;

        TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        paint.setTextSize(textSizePx * 0.72f);
        paint.setTextAlign(Paint.Align.CENTER);
        paint.setColor(textColor);
        paint.setAlpha(statusMode == 2 ? 200 : 150);

        float centerX = getWidth() / 2f;
        float centerY = getHeight() / 2f - (paint.descent() + paint.ascent()) / 2f;

        TextPaint stroke = new TextPaint(paint);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeJoin(Paint.Join.ROUND);
        stroke.setStrokeWidth(Math.max(dp(1.2f), textSizePx * 0.04f));
        stroke.setColor(strokeColor);
        stroke.setAlpha(220);
        canvas.drawText(statusText, centerX, centerY, stroke);
        canvas.drawText(statusText, centerX, centerY, paint);
    }

    private float strokeWidth(boolean bold) {
        float base = textSizePx * 0.055f;
        if (bold) base *= 1.35f;
        return Math.max(dp(0.8f), Math.min(dp(3f), base));
    }

    private void updateStrokeColor() {
        int red = Color.red(textColor);
        int green = Color.green(textColor);
        int blue = Color.blue(textColor);
        double luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255.0;
        strokeColor = luminance > 0.62 ? 0xD9000000 : 0xE6FFFFFF;
    }

    private float dp(float value) {
        return TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getResources().getDisplayMetrics());
    }

    private float sp(float value) {
        return TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_SP,
                value,
                getResources().getDisplayMetrics());
    }
}
