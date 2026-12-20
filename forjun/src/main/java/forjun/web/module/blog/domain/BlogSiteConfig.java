package forjun.web.module.blog.domain;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

public record BlogSiteConfig(int version, Theme theme, List<Block> home, List<Block> article) {

    public BlogSiteConfig {
        home = List.copyOf(home);
        article = List.copyOf(article);
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Theme(String background, String accent, Font font, Mood mood) {
    }

    public enum Font {
        SANS, SERIF, ROUND
    }

    public enum Mood {
        CLEAN, COZY, PLAYFUL
    }

    public enum Align {
        LEFT, CENTER
    }

    public enum PostsLayout {
        LIST, GRID, COMPACT
    }

    public enum Orientation {
        HORIZONTAL, VERTICAL
    }

    public enum SpacerSize {
        SM, MD, LG
    }

    public record LinkItem(String label, String url) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Block(
            String id,
            BlockType type,
            int span,
            boolean breakBefore,
            String text,
            String subtitle,
            String imageUrl,
            Align align,
            PostsLayout layout,
            Orientation orientation,
            SpacerSize spacerSize,
            Long postId,
            List<LinkItem> links) {

        public Block {
            links = links == null ? null : List.copyOf(links);
        }
    }

    public enum BlockType {
        INTRO, TEXT, DIVIDER, CATEGORIES, LATEST_POSTS, FEATURED_POST, BACK_LINK, ARTICLE_HEADER, ARTICLE_BODY,
        PROFILE, LINKS, IMAGE, QUOTE, CALLOUT, SPACER
    }
}
