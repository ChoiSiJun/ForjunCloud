package forjun.web.module.blog.domain;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class BlogPostPreview {

    public static final int MAX_THUMBNAIL_URL_LENGTH = 1000;
    public static final int MAX_EXCERPT_LENGTH = 160;

    private static final Pattern IMAGE_PATTERN = Pattern.compile(
            "!\\[[^\\]\\r\\n]*\\]\\(\\s*<?([^\\s)>]+)>?(?:\\s+(?:\"[^\"]*\"|'[^']*'))?\\s*\\)");
    private static final Pattern LINK_PATTERN = Pattern.compile(
            "\\[([^\\]\\r\\n]*)\\]\\([^)\\r\\n]*\\)");
    private static final Pattern CODE_FENCE_LINE = Pattern.compile("(?m)^\\s*(?:```+|~~~+)[^\\n]*$");
    private static final Pattern BLOCKQUOTE_PREFIX = Pattern.compile("(?m)^\\s*(?:>\\s*)+");
    private static final Pattern HEADING_PREFIX = Pattern.compile("(?m)^\\s*#{1,6}(?:\\s+|$)");
    private static final Pattern HORIZONTAL_RULE = Pattern.compile("(?m)^\\s*(?:[-*_]\\s*){3,}$");
    private static final Pattern LIST_PREFIX = Pattern.compile(
            "(?m)^\\s*(?:[-*+]|\\d+\\.)\\s+(?:\\[[ xX]\\]\\s+)?");
    private static final Pattern INLINE_CODE = Pattern.compile("`([^`\\n]+)`");
    private static final Pattern EMPHASIS_UNDERSCORE = Pattern.compile("(?<!\\w)_+|_+(?!\\w)");
    private static final Pattern WHITESPACE = Pattern.compile("\\s+");

    private static final String DOWNLOAD_PREFIX = "/api/files/download/";
    private static final String HTTPS_PREFIX = "https://";
    private static final String HTTP_PREFIX = "http://";

    private BlogPostPreview() {
    }

    public static boolean isValidThumbnailUrl(String url) {
        if (url == null || url.isEmpty() || url.length() > MAX_THUMBNAIL_URL_LENGTH) {
            return false;
        }
        for (int i = 0; i < url.length(); i++) {
            char ch = url.charAt(i);
            if (ch == 0 || ch == '\\' || Character.isISOControl(ch) || Character.isWhitespace(ch)) {
                return false;
            }
        }
        if (url.startsWith(DOWNLOAD_PREFIX)) {
            return isValidDownloadPath(url.substring(DOWNLOAD_PREFIX.length()));
        }
        if (url.startsWith(HTTPS_PREFIX)) {
            return hasNonEmptyHost(url.substring(HTTPS_PREFIX.length()));
        }
        if (url.startsWith(HTTP_PREFIX)) {
            return hasNonEmptyHost(url.substring(HTTP_PREFIX.length()));
        }
        return false;
    }

    private static boolean isValidDownloadPath(String path) {
        if (path.isEmpty()) {
            return false;
        }
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.contains("%2e%2e")) {
            return false;
        }
        for (String segment : lower.split("/", -1)) {
            if ("..".equals(segment) || "..".equals(segment.replace("%2e", "."))) {
                return false;
            }
        }
        return true;
    }

    private static boolean hasNonEmptyHost(String remainder) {
        if (remainder.isEmpty()) {
            return false;
        }
        int hostEnd = remainder.length();
        for (int i = 0; i < remainder.length(); i++) {
            char ch = remainder.charAt(i);
            if (ch == '/' || ch == '?' || ch == '#') {
                hostEnd = i;
                break;
            }
        }
        return hostEnd > 0;
    }

    public static String resolveThumbnailUrl(String storedThumbnailUrl, String bodyMarkdown) {
        if (isValidThumbnailUrl(storedThumbnailUrl)) {
            return storedThumbnailUrl;
        }
        return extractFirstImageUrl(bodyMarkdown);
    }

    public static String extractFirstImageUrl(String bodyMarkdown) {
        if (bodyMarkdown == null || bodyMarkdown.isEmpty()) {
            return null;
        }
        Matcher matcher = IMAGE_PATTERN.matcher(bodyMarkdown);
        while (matcher.find()) {
            String candidate = matcher.group(1);
            if (isValidThumbnailUrl(candidate)) {
                return candidate;
            }
        }
        return null;
    }

    public static String extractExcerpt(String bodyMarkdown) {
        if (bodyMarkdown == null || bodyMarkdown.isBlank()) {
            return "";
        }
        String text = bodyMarkdown.replace("\r\n", "\n").replace('\r', '\n');
        text = CODE_FENCE_LINE.matcher(text).replaceAll("");
        text = IMAGE_PATTERN.matcher(text).replaceAll(" ");
        text = LINK_PATTERN.matcher(text).replaceAll("$1");
        text = BLOCKQUOTE_PREFIX.matcher(text).replaceAll("");
        text = HEADING_PREFIX.matcher(text).replaceAll("");
        text = HORIZONTAL_RULE.matcher(text).replaceAll("");
        text = LIST_PREFIX.matcher(text).replaceAll("");
        text = INLINE_CODE.matcher(text).replaceAll("$1");
        text = text.replace("**", "").replace("~~", "").replace("`", "").replace("*", "");
        text = EMPHASIS_UNDERSCORE.matcher(text).replaceAll("");
        text = WHITESPACE.matcher(text).replaceAll(" ").trim();
        if (text.isEmpty()) {
            return "";
        }
        if (text.length() <= MAX_EXCERPT_LENGTH) {
            return text;
        }
        int end = MAX_EXCERPT_LENGTH - 1;
        if (Character.isHighSurrogate(text.charAt(end - 1))) {
            end--;
        }
        return text.substring(0, end).stripTrailing() + "…";
    }
}
