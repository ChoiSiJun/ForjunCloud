package forjun.web.module.blog.api;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.ObjectReader;
import forjun.web.exception.AppException;
import forjun.web.exception.ErrorCode;
import forjun.web.module.blog.domain.BlogPostPreview;
import forjun.web.module.blog.domain.BlogSiteConfig;
import forjun.web.module.blog.domain.BlogSiteConfig.Align;
import forjun.web.module.blog.domain.BlogSiteConfig.Block;
import forjun.web.module.blog.domain.BlogSiteConfig.BlockType;
import forjun.web.module.blog.domain.BlogSiteConfig.Font;
import forjun.web.module.blog.domain.BlogSiteConfig.LinkItem;
import forjun.web.module.blog.domain.BlogSiteConfig.Mood;
import forjun.web.module.blog.domain.BlogSiteConfig.Orientation;
import forjun.web.module.blog.domain.BlogSiteConfig.PostsLayout;
import forjun.web.module.blog.domain.BlogSiteConfig.SpacerSize;
import forjun.web.module.blog.domain.BlogSiteConfig.Theme;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

@Component
class BlogSiteConfigReader {

    private static final int MAX_REQUEST_BYTES = 512 * 1024;
    private static final long MAX_SAFE_POST_ID = 9_007_199_254_740_991L;
    private static final int MAX_TEXT_LENGTH = 1000;
    private static final int MAX_MEDIUM_TEXT_LENGTH = 500;
    private static final int MAX_IMAGE_CAPTION_LENGTH = 200;
    private static final int MAX_SHORT_TEXT_LENGTH = 100;
    private static final int MAX_SUBTITLE_LENGTH = 300;
    private static final int MAX_LINKS_COUNT = 8;
    private static final int MAX_LINK_LABEL_LENGTH = 40;
    private static final int MAX_LINK_URL_LENGTH = 500;
    private static final String HTTPS_PREFIX = "https://";
    private static final String HTTP_PREFIX = "http://";

    private static final Pattern COLOR = Pattern.compile("#[0-9a-fA-F]{6}");
    private static final Pattern ID = Pattern.compile("[a-zA-Z0-9_-]{1,64}");
    private static final Set<String> CONFIG_FIELDS = Set.of("version", "theme", "home", "article");
    private static final Set<String> THEME_FIELDS = Set.of("background", "accent", "font", "mood");
    private static final Set<String> BLOCK_FIELDS = Set.of("id", "type", "span", "breakBefore");
    private static final Set<String> INTRO_BLOCK_FIELDS = Set.of(
            "id", "type", "span", "breakBefore", "text", "subtitle", "imageUrl", "align");
    private static final Set<String> TEXT_BLOCK_FIELDS = Set.of("id", "type", "span", "breakBefore", "text");
    private static final Set<String> CATEGORIES_BLOCK_FIELDS = Set.of(
            "id", "type", "span", "breakBefore", "orientation");
    private static final Set<String> LATEST_POSTS_BLOCK_FIELDS = Set.of("id", "type", "span", "breakBefore", "layout");
    private static final Set<String> FEATURED_BLOCK_FIELDS = Set.of("id", "type", "span", "breakBefore", "postId");
    private static final Set<String> PROFILE_BLOCK_FIELDS = INTRO_BLOCK_FIELDS;
    private static final Set<String> LINKS_BLOCK_FIELDS = Set.of("id", "type", "span", "breakBefore", "text", "links");
    private static final Set<String> IMAGE_BLOCK_FIELDS = Set.of(
            "id", "type", "span", "breakBefore", "imageUrl", "text", "align");
    private static final Set<String> QUOTE_BLOCK_FIELDS = Set.of(
            "id", "type", "span", "breakBefore", "text", "subtitle", "align");
    private static final Set<String> CALLOUT_BLOCK_FIELDS = Set.of(
            "id", "type", "span", "breakBefore", "text", "subtitle");
    private static final Set<String> SPACER_BLOCK_FIELDS = Set.of("id", "type", "span", "breakBefore", "spacerSize");
    private static final Set<String> LINK_ITEM_FIELDS = Set.of("label", "url");
    private static final Set<BlockType> HOME_TYPES = Set.of(BlockType.INTRO, BlockType.TEXT, BlockType.DIVIDER,
            BlockType.CATEGORIES, BlockType.LATEST_POSTS, BlockType.FEATURED_POST, BlockType.PROFILE, BlockType.LINKS,
            BlockType.IMAGE, BlockType.QUOTE, BlockType.CALLOUT, BlockType.SPACER);
    private static final Set<BlockType> ARTICLE_TYPES = Set.of(BlockType.BACK_LINK, BlockType.ARTICLE_HEADER,
            BlockType.ARTICLE_BODY, BlockType.CATEGORIES, BlockType.LATEST_POSTS, BlockType.TEXT, BlockType.DIVIDER,
            BlockType.PROFILE, BlockType.LINKS, BlockType.IMAGE, BlockType.QUOTE, BlockType.CALLOUT, BlockType.SPACER);

    private final ObjectReader reader;

    BlogSiteConfigReader(ObjectMapper mapper) {
        this.reader = mapper.reader().with(DeserializationFeature.FAIL_ON_READING_DUP_TREE_KEY,
                DeserializationFeature.FAIL_ON_TRAILING_TOKENS);
    }

    BlogSiteConfig read(InputStream input) {
        JsonNode config = readJson(input);
        requireFields(config, CONFIG_FIELDS);
        requireInteger(config.path("version"), 1, 1);
        JsonNode theme = config.path("theme");
        requireFields(theme, THEME_FIELDS);
        Mood mood = theme.has("mood") ? enumValue(theme.path("mood"), Mood.class) : null;
        Theme parsedTheme = new Theme(matching(theme.path("background"), COLOR), matching(theme.path("accent"), COLOR),
                enumValue(theme.path("font"), Font.class), mood);

        List<Block> home = blocks(config.path("home"), HOME_TYPES);
        List<Block> article = blocks(config.path("article"), ARTICLE_TYPES);
        requireSingle(home, BlockType.LATEST_POSTS);
        requireSingle(article, BlockType.ARTICLE_HEADER);
        requireSingle(article, BlockType.ARTICLE_BODY);
        return new BlogSiteConfig(1, parsedTheme, home, article);
    }

    private JsonNode readJson(InputStream input) {
        try {
            byte[] payload = input.readNBytes(MAX_REQUEST_BYTES + 1);
            if (payload.length > MAX_REQUEST_BYTES) {
                throw invalid();
            }
            return reader.readTree(payload);
        } catch (IOException ex) {
            throw invalid();
        }
    }

    private static List<Block> blocks(JsonNode value, Set<BlockType> allowed) {
        if (!value.isArray() || value.size() > 24) {
            throw invalid();
        }
        Set<String> ids = new HashSet<>();
        List<Block> blocks = new ArrayList<>(value.size());
        for (JsonNode node : value) {
            BlockType type = enumValue(node.path("type"), BlockType.class);
            if (!allowed.contains(type)) {
                throw invalid();
            }
            String id = matching(node.path("id"), ID);
            if (!ids.add(id)) {
                throw invalid();
            }
            int span = (int) requireInteger(node.path("span"), 1, 12);
            JsonNode breakBefore = node.path("breakBefore");
            if (!breakBefore.isBoolean()) {
                throw invalid();
            }
            String text = null;
            String subtitle = null;
            String imageUrl = null;
            Align align = null;
            PostsLayout layout = null;
            Orientation orientation = null;
            SpacerSize spacerSize = null;
            Long postId = null;
            List<LinkItem> links = null;
            switch (type) {
                case INTRO -> {
                    requireFields(node, INTRO_BLOCK_FIELDS);
                    if (node.has("text")) {
                        text = plainText(node.path("text"), MAX_TEXT_LENGTH);
                    }
                    if (node.has("subtitle")) {
                        subtitle = plainText(node.path("subtitle"), MAX_SUBTITLE_LENGTH);
                    }
                    if (node.has("imageUrl")) {
                        imageUrl = imageUrl(node.path("imageUrl"));
                    }
                    if (node.has("align")) {
                        align = enumValue(node.path("align"), Align.class);
                    }
                }
                case TEXT -> {
                    requireFields(node, TEXT_BLOCK_FIELDS);
                    if (node.has("text")) {
                        text = plainText(node.path("text"), MAX_TEXT_LENGTH);
                    }
                }
                case CATEGORIES -> {
                    requireFields(node, CATEGORIES_BLOCK_FIELDS);
                    if (node.has("orientation")) {
                        orientation = enumValue(node.path("orientation"), Orientation.class);
                    }
                }
                case LATEST_POSTS -> {
                    requireFields(node, LATEST_POSTS_BLOCK_FIELDS);
                    if (node.has("layout")) {
                        layout = enumValue(node.path("layout"), PostsLayout.class);
                    }
                }
                case FEATURED_POST -> {
                    requireFields(node, FEATURED_BLOCK_FIELDS);
                    postId = requireInteger(node.path("postId"), 1, MAX_SAFE_POST_ID);
                }
                case PROFILE -> {
                    requireFields(node, PROFILE_BLOCK_FIELDS);
                    if (node.has("text")) {
                        text = plainText(node.path("text"), MAX_SHORT_TEXT_LENGTH);
                    }
                    if (node.has("subtitle")) {
                        subtitle = plainText(node.path("subtitle"), MAX_SUBTITLE_LENGTH);
                    }
                    if (node.has("imageUrl")) {
                        imageUrl = imageUrl(node.path("imageUrl"));
                    }
                    if (node.has("align")) {
                        align = enumValue(node.path("align"), Align.class);
                    }
                }
                case LINKS -> {
                    requireFields(node, LINKS_BLOCK_FIELDS);
                    if (node.has("text")) {
                        text = plainText(node.path("text"), MAX_SHORT_TEXT_LENGTH);
                    }
                    if (node.has("links")) {
                        links = linkItems(node.path("links"));
                    }
                }
                case IMAGE -> {
                    requireFields(node, IMAGE_BLOCK_FIELDS);
                    if (node.has("imageUrl")) {
                        imageUrl = imageUrl(node.path("imageUrl"));
                    }
                    if (node.has("text")) {
                        text = plainText(node.path("text"), MAX_IMAGE_CAPTION_LENGTH);
                    }
                    if (node.has("align")) {
                        align = enumValue(node.path("align"), Align.class);
                    }
                }
                case QUOTE -> {
                    requireFields(node, QUOTE_BLOCK_FIELDS);
                    if (node.has("text")) {
                        text = plainText(node.path("text"), MAX_MEDIUM_TEXT_LENGTH);
                    }
                    if (node.has("subtitle")) {
                        subtitle = plainText(node.path("subtitle"), MAX_SHORT_TEXT_LENGTH);
                    }
                    if (node.has("align")) {
                        align = enumValue(node.path("align"), Align.class);
                    }
                }
                case CALLOUT -> {
                    requireFields(node, CALLOUT_BLOCK_FIELDS);
                    if (node.has("text")) {
                        text = plainText(node.path("text"), MAX_SHORT_TEXT_LENGTH);
                    }
                    if (node.has("subtitle")) {
                        subtitle = plainText(node.path("subtitle"), MAX_MEDIUM_TEXT_LENGTH);
                    }
                }
                case SPACER -> {
                    requireFields(node, SPACER_BLOCK_FIELDS);
                    if (node.has("spacerSize")) {
                        spacerSize = enumValue(node.path("spacerSize"), SpacerSize.class);
                    }
                }
                default -> requireFields(node, BLOCK_FIELDS);
            }
            blocks.add(new Block(id, type, span, breakBefore.booleanValue(), text, subtitle, imageUrl, align, layout,
                    orientation, spacerSize, postId, links));
        }
        return blocks;
    }

    private static List<LinkItem> linkItems(JsonNode node) {
        if (!node.isArray() || node.size() > MAX_LINKS_COUNT) {
            throw invalid();
        }
        List<LinkItem> items = new ArrayList<>(node.size());
        for (JsonNode item : node) {
            requireFields(item, LINK_ITEM_FIELDS);
            String label = plainText(item.path("label"), MAX_LINK_LABEL_LENGTH);
            if (label.isBlank()) {
                throw invalid();
            }
            String url = linkUrl(item.path("url"));
            items.add(new LinkItem(label, url));
        }
        return items;
    }

    private static String imageUrl(JsonNode node) {
        String value = node.textValue();
        if (!BlogPostPreview.isValidThumbnailUrl(value) || !StandardCharsets.UTF_8.newEncoder().canEncode(value)) {
            throw invalid();
        }
        return value;
    }

    private static String linkUrl(JsonNode node) {
        String value = node.textValue();
        if (value == null || value.isEmpty() || value.length() > MAX_LINK_URL_LENGTH
                || !StandardCharsets.UTF_8.newEncoder().canEncode(value)) {
            throw invalid();
        }
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            if (ch == 0 || ch == '\\' || Character.isISOControl(ch) || Character.isWhitespace(ch)) {
                throw invalid();
            }
        }
        String remainder;
        if (value.startsWith(HTTPS_PREFIX)) {
            remainder = value.substring(HTTPS_PREFIX.length());
        } else if (value.startsWith(HTTP_PREFIX)) {
            remainder = value.substring(HTTP_PREFIX.length());
        } else {
            throw invalid();
        }
        if (!hasNonEmptyHost(remainder)) {
            throw invalid();
        }
        return value;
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

    private static void requireSingle(List<Block> blocks, BlockType required) {
        if (blocks.stream().filter(block -> block.type() == required).count() != 1) {
            throw invalid();
        }
    }

    private static void requireFields(JsonNode node, Set<String> allowed) {
        if (node == null || !node.isObject()) {
            throw invalid();
        }
        node.fieldNames().forEachRemaining(field -> {
            if (!allowed.contains(field)) {
                throw invalid();
            }
        });
    }

    private static String plainText(JsonNode node, int maxLength) {
        String value = node.textValue();
        if (value == null || value.length() > maxLength || value.indexOf(0) >= 0
                || !StandardCharsets.UTF_8.newEncoder().canEncode(value)) {
            throw invalid();
        }
        return value;
    }

    private static String matching(JsonNode node, Pattern pattern) {
        String value = node.textValue();
        if (value == null || !pattern.matcher(value).matches()) {
            throw invalid();
        }
        return value;
    }

    private static <T extends Enum<T>> T enumValue(JsonNode node, Class<T> type) {
        String value = node.textValue();
        if (value == null) {
            throw invalid();
        }
        try {
            return Enum.valueOf(type, value);
        } catch (IllegalArgumentException ex) {
            throw invalid();
        }
    }

    private static long requireInteger(JsonNode node, long min, long max) {
        if (!node.isIntegralNumber() || !node.canConvertToLong() || node.longValue() < min || node.longValue() > max) {
            throw invalid();
        }
        return node.longValue();
    }

    private static AppException invalid() {
        return AppException.of(ErrorCode.VALIDATION_FAILED, "blog site settings");
    }
}
