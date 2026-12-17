package cn.toside.music.mobile.lyric.desktop;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 桌面歌词使用的精简 LRC 解析器。
 *
 * 主歌词、译文和罗马音分别按时间戳解析，再按毫秒值合并。
 */
public final class Lrc {

    public static final class Line {
        public final long timeMs;
        public final String text;
        public final String extra;

        public Line(long timeMs, String text) {
            this(timeMs, text, "");
        }

        public Line(long timeMs, String text, String extra) {
            this.timeMs = timeMs;
            this.text = text == null ? "" : text;
            this.extra = extra == null ? "" : extra;
        }
    }

    private static final class ParsedRow {
        final long timeMs;
        final String text;

        ParsedRow(long timeMs, String text) {
            this.timeMs = timeMs;
            this.text = text;
        }
    }

    private static final class MutableLine {
        String text;
        StringBuilder extra;
    }

    private static final Pattern TAG = Pattern.compile(
            "\\[(\\d{1,3}):(\\d{1,2})(?:[.:](\\d{1,3}))?]");
    private static final Pattern META = Pattern.compile(
            "^\\[(ti|ar|al|by|offset|re|ve|length|hash|sign):.*]$",
            Pattern.CASE_INSENSITIVE);

    private Lrc() {
    }

    public static List<Line> parse(String raw) {
        return parseDocument(raw, null, null, true, true);
    }

    public static List<Line> parseDocument(
            String rawLyric,
            String rawTranslation,
            String rawRoma,
            boolean showTranslation,
            boolean showRoma) {
        Map<Long, MutableLine> main = toLineMap(rawLyric, true);
        Map<Long, String> translations = toTextMap(rawTranslation);
        Map<Long, String> romas = toTextMap(rawRoma);
        List<Line> result = new ArrayList<>(main.size());

        for (Map.Entry<Long, MutableLine> entry : main.entrySet()) {
            MutableLine line = entry.getValue();
            if (line.text == null || line.text.trim().isEmpty()) continue;

            StringBuilder extra = new StringBuilder();
            if (line.extra != null && line.extra.length() > 0) extra.append(line.extra);
            if (showTranslation) appendPart(extra, translations.get(entry.getKey()));
            if (showRoma) appendPart(extra, romas.get(entry.getKey()));
            result.add(new Line(entry.getKey(), line.text.trim(), extra.toString()));
        }
        return result;
    }

    private static Map<Long, MutableLine> toLineMap(String raw, boolean duplicateAsExtra) {
        Map<Long, MutableLine> map = new TreeMap<>();
        for (ParsedRow row : parseRows(raw)) {
            MutableLine line = map.get(row.timeMs);
            if (line == null) {
                line = new MutableLine();
                line.text = row.text;
                map.put(row.timeMs, line);
            } else if (duplicateAsExtra) {
                if (line.extra == null) line.extra = new StringBuilder();
                appendPart(line.extra, row.text);
            }
        }
        return map;
    }

    private static Map<Long, String> toTextMap(String raw) {
        Map<Long, String> map = new TreeMap<>();
        for (ParsedRow row : parseRows(raw)) {
            String old = map.get(row.timeMs);
            if (old == null || old.isEmpty()) {
                map.put(row.timeMs, row.text);
            } else if (!old.contains(row.text)) {
                map.put(row.timeMs, old + "\n" + row.text);
            }
        }
        return map;
    }

    private static List<ParsedRow> parseRows(String raw) {
        List<ParsedRow> rows = new ArrayList<>();
        if (raw == null || raw.trim().isEmpty()) return rows;

        String[] sourceRows = raw.split("\r?\n");
        for (String sourceRow : sourceRows) {
            String row = sourceRow == null ? "" : sourceRow.trim();
            if (row.isEmpty() || META.matcher(row).matches()) continue;

            Matcher matcher = TAG.matcher(row);
            List<Long> times = new ArrayList<>(2);
            int tail = 0;
            while (matcher.find()) {
                times.add(toMillis(matcher));
                tail = matcher.end();
            }
            if (times.isEmpty()) continue;

            String text = row.substring(Math.min(tail, row.length())).trim();
            if (text.isEmpty()) continue;
            for (Long time : times) rows.add(new ParsedRow(time, text));
        }
        return rows;
    }

    private static void appendPart(StringBuilder target, String part) {
        if (part == null) return;
        String value = part.trim();
        if (value.isEmpty()) return;
        if (target.length() > 0) target.append('\n');
        target.append(value);
    }

    public static int indexAt(List<Line> lines, long positionMs) {
        if (lines == null || lines.isEmpty()) return -1;
        int low = 0;
        int high = lines.size() - 1;
        int result = -1;
        while (low <= high) {
            int mid = (low + high) >>> 1;
            if (lines.get(mid).timeMs <= positionMs) {
                result = mid;
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return result;
    }

    private static long toMillis(Matcher matcher) {
        long minutes = parseLong(matcher.group(1));
        long seconds = parseLong(matcher.group(2));
        String fraction = matcher.group(3);
        long millis = 0L;
        if (fraction != null && !fraction.isEmpty()) {
            if (fraction.length() == 1) millis = parseLong(fraction) * 100L;
            else if (fraction.length() == 2) millis = parseLong(fraction) * 10L;
            else millis = parseLong(fraction.substring(0, 3));
        }
        return minutes * 60000L + seconds * 1000L + millis;
    }

    private static long parseLong(String value) {
        if (value == null || value.isEmpty()) return 0L;
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException ignored) {
            return 0L;
        }
    }
}
