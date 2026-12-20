package forjun.web.module.blog.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import forjun.web.config.security.CustomUserDetail;
import forjun.web.module.blog.application.BlogSiteSettingsService;
import forjun.web.module.blog.application.port.out.BlogSiteSettingsStore.Settings;
import forjun.web.module.blog.domain.BlogSiteConfig;
import forjun.web.module.blog.domain.BlogSiteConfig.Align;
import forjun.web.module.blog.domain.BlogSiteConfig.BlockType;
import forjun.web.module.blog.domain.BlogSiteConfig.Font;
import forjun.web.module.blog.domain.BlogSiteConfig.Mood;
import forjun.web.module.blog.domain.BlogSiteConfig.Orientation;
import forjun.web.module.blog.domain.BlogSiteConfig.PostsLayout;
import forjun.web.module.blog.domain.BlogSiteConfig.SpacerSize;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class BlogSiteSettingsApi {

    private static final String MANAGE = "/api/v1/blog/site-settings";
    private final BlogSiteSettingsService settings;
    private final BlogSiteConfigReader configReader;

    @GetMapping(MANAGE)
    public ManagedSettings getOwned(@AuthenticationPrincipal CustomUserDetail author) {
        return ManagedSettings.from(settings.getOwned(author.getId()));
    }

    @PutMapping(MANAGE + "/draft")
    public ManagedSettings saveDraft(@AuthenticationPrincipal CustomUserDetail author, HttpServletRequest request)
            throws IOException {
        return ManagedSettings.from(settings.saveDraft(author.getId(), configReader.read(request.getInputStream())));
    }

    @PutMapping(MANAGE + "/publish")
    public ManagedSettings publish(@AuthenticationPrincipal CustomUserDetail author, HttpServletRequest request)
            throws IOException {
        return ManagedSettings.from(settings.publish(author.getId(), configReader.read(request.getInputStream())));
    }

    @GetMapping("/api/v1/public-blog/{userId}/site-settings")
    public ResponseEntity<PublishedSettings> getPublished(@PathVariable String userId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new PublishedSettings(Config.from(settings.getPublished(userId))));
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record ManagedSettings(Config draftConfig, Config publishedConfig) {

        private static ManagedSettings from(Settings settings) {
            return new ManagedSettings(Config.from(settings.draftConfig()), Config.from(settings.publishedConfig()));
        }
    }

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record PublishedSettings(Config publishedConfig) {
    }

    public record Config(int version, Theme theme, List<Block> home, List<Block> article) {

        private static Config from(BlogSiteConfig config) {
            return config == null ? null : new Config(config.version(),
                    Theme.from(config.theme()),
                    config.home().stream().map(Block::from).toList(),
                    config.article().stream().map(Block::from).toList());
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Theme(String background, String accent, Font font, Mood mood) {

        private static Theme from(BlogSiteConfig.Theme theme) {
            return new Theme(theme.background(), theme.accent(), theme.font(), theme.mood());
        }
    }

    public record LinkItem(String label, String url) {

        private static LinkItem from(BlogSiteConfig.LinkItem item) {
            return new LinkItem(item.label(), item.url());
        }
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

        private static Block from(BlogSiteConfig.Block block) {
            return new Block(
                    block.id(),
                    block.type(),
                    block.span(),
                    block.breakBefore(),
                    block.text(),
                    block.subtitle(),
                    block.imageUrl(),
                    block.align(),
                    block.layout(),
                    block.orientation(),
                    block.spacerSize(),
                    block.postId(),
                    block.links() == null ? null : block.links().stream().map(LinkItem::from).toList());
        }
    }
}
