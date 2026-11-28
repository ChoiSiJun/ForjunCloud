package forjun.web.module.blog.api;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.ObjectReader;
import forjun.web.exception.AppException;
import forjun.web.exception.ErrorCode;
import forjun.web.module.blog.domain.BlogSiteConfig;
import forjun.web.module.blog.domain.BlogSiteConfig.Block;
import forjun.web.module.blog.domain.BlogSiteConfig.BlockType;
import forjun.web.module.blog.domain.BlogSiteConfig.Font;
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
    private static final Pattern COLOR = Pattern.compile("#[0-9a-fA-F]{6}");
    private static final Pattern ID = Pattern.compile("[a-zA-Z0-9_-]{1,64}");
    private static final Set<String> CONFIG_FIELDS = Set.of("version", "theme", "home", "article");
    private static final Set<String> THEME_FIELDS = Set.of("background", "accent", "font");
    private static final Set<String> BLOCK_FIELDS = Set.of("id", "type", "span", "breakBefore");
    private static final Set<String> TEXT_BLOCK_FIELDS = Set.of("id", "type", "span", "breakBefore", "text");
    private static final Set<String> FEATURED_BLOCK_FIELDS = Set.of("id", "type", "span", "breakBefore", "postId");
    private static final Set<BlockType> HOME_TYPES = Set.of(BlockType.INTRO, BlockType.TEXT, BlockType.DIVIDER,
            BlockType.CATEGORIES, BlockType.LATEST_POSTS, BlockType.FEATURED_POST);
    private static final Set<BlockType> ARTICLE_TYPES = Set.of(BlockType.BACK_LINK, BlockType.ARTICLE_HEADER,
            BlockType.ARTICLE_BODY, BlockType.CATEGORIES, BlockType.LATEST_POSTS, BlockType.TEXT, BlockType.DIVIDER);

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
        Theme parsedTheme = new Theme(matching(theme.path("background"), COLOR), matching(theme.path("accent"), COLOR),
                enumValue(theme.path("font"), Font.class));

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
            Long postId = null;
            switch (type) {
                case INTRO, TEXT -> {
                    requireFields(node, TEXT_BLOCK_FIELDS);
                    if (node.has("text")) {
                        text = plainText(node.path("text"));
                    }
                }
                case FEATURED_POST -> {
                    requireFields(node, FEATURED_BLOCK_FIELDS);
                    postId = requireInteger(node.path("postId"), 1, MAX_SAFE_POST_ID);
                }
                default -> requireFields(node, BLOCK_FIELDS);
            }
            blocks.add(new Block(id, type, span, breakBefore.booleanValue(), text, postId));
        }
        return blocks;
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

    private static String plainText(JsonNode node) {
        String value = node.textValue();
        if (value == null || value.length() > 1000 || value.indexOf(0) >= 0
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
