package forjun.web.module.blog.application;

import forjun.web.module.blog.domain.BlogStatus;

import java.time.Instant;
import java.util.List;

public record BlogPostList(List<Item> items, int page, int size, boolean hasNext) {

    public record Item(long id, String title, BlogStatus status, Instant createdAt, Instant updatedAt,
                       Instant publishedAt, Long categoryId, String excerpt, String thumbnailUrl) {
    }
}
