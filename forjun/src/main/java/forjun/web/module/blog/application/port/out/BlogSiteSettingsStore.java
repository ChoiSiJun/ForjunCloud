package forjun.web.module.blog.application.port.out;

import forjun.web.module.blog.domain.BlogSiteConfig;

import java.util.Optional;

public interface BlogSiteSettingsStore {

    Optional<Settings> findOwned(long authorId);

    Optional<BlogSiteConfig> findPublished(long authorId);

    Settings saveDraft(long authorId, BlogSiteConfig config);

    Settings publish(long authorId, BlogSiteConfig config);

    record Settings(BlogSiteConfig draftConfig, BlogSiteConfig publishedConfig) {
    }
}
