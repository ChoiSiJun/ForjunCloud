package forjun.web.module.blog.domain;

import java.util.List;

public record BlogSiteConfig(int version, Theme theme, List<Block> home, List<Block> article) {

    public BlogSiteConfig {
        home = List.copyOf(home);
        article = List.copyOf(article);
    }

    public record Theme(String background, String accent, Font font) {
    }

    public enum Font {
        SANS, SERIF, ROUND
    }

    public record Block(String id, BlockType type, int span, boolean breakBefore, String text, Long postId) {
    }

    public enum BlockType {
        INTRO, TEXT, DIVIDER, CATEGORIES, LATEST_POSTS, FEATURED_POST, BACK_LINK, ARTICLE_HEADER, ARTICLE_BODY
    }
}
