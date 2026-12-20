package forjun.web.module.blog.domain;

import java.time.Instant;

public record BlogPost(long id, String title, String bodyMarkdown, BlogStatus status,
                       Instant createdAt, Instant updatedAt, Instant publishedAt, Long categoryId,
                       String thumbnailUrl) {

    public static BlogPost create(String title, String body, BlogStatus status, Instant now,
                                  Long categoryId, String thumbnailUrl) {
        return new BlogPost(0, title, body, status, now, now, firstPublication(null, status, now),
                categoryId, thumbnailUrl);
    }

    public BlogPost edit(String title, String body, BlogStatus status, Instant now,
                         Long categoryId, String thumbnailUrl) {
        return new BlogPost(id, title, body, status, createdAt, now, firstPublication(publishedAt, status, now),
                categoryId, thumbnailUrl);
    }

    private static Instant firstPublication(Instant publishedAt, BlogStatus status, Instant now) {
        return publishedAt == null && status == BlogStatus.PUBLISHED ? now : publishedAt;
    }
}
