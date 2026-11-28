package forjun.web.module.blog.application;

import forjun.web.module.blog.application.port.out.BlogAuthorLookup;
import forjun.web.module.blog.application.port.out.BlogSiteSettingsStore;
import forjun.web.module.blog.application.port.out.BlogSiteSettingsStore.Settings;
import forjun.web.module.blog.domain.BlogSiteConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class BlogSiteSettingsService {

    private final BlogSiteSettingsStore settings;
    private final BlogAuthorLookup authors;

    public Settings getOwned(long authorId) {
        return settings.findOwned(authorId).orElseGet(() -> new Settings(null, null));
    }

    public BlogSiteConfig getPublished(String userId) {
        var authorId = authors.findAuthorId(userId);
        return authorId.isPresent() ? settings.findPublished(authorId.getAsLong()).orElse(null) : null;
    }

    public Settings saveDraft(long authorId, BlogSiteConfig config) {
        return settings.saveDraft(authorId, config);
    }

    public Settings publish(long authorId, BlogSiteConfig config) {
        return settings.publish(authorId, config);
    }
}
