package forjun.web.module.blog.application;

import forjun.web.exception.AppException;
import forjun.web.exception.ErrorCode;
import forjun.web.module.blog.application.BlogPostList.Item;
import forjun.web.module.blog.application.port.out.BlogAuthorLookup;
import forjun.web.module.blog.application.port.out.BlogCategoryStore;
import forjun.web.module.blog.application.port.out.BlogPostStore;
import forjun.web.module.blog.domain.BlogPost;
import forjun.web.module.blog.domain.BlogPostPreview;
import forjun.web.module.blog.domain.BlogStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BlogService {

    private final BlogPostStore posts;
    private final BlogAuthorLookup authors;
    private final BlogCategoryStore categories;

    public BlogPostList listOwned(long authorId, BlogStatus status, Long categoryId, int page, int size) {
        return page(posts.listOwned(authorId, status, categoryId, (long) page * size, size + 1), page, size);
    }

    public BlogPostList listPublished(String userId, Long categoryId, int page, int size) {
        var authorId = authors.findAuthorId(userId);
        return authorId.isPresent()
                ? page(posts.listPublished(authorId.getAsLong(), categoryId, (long) page * size, size + 1), page, size)
                : new BlogPostList(List.of(), page, size, false);
    }

    public BlogPost getOwned(long authorId, long postId) {
        return posts.findOwned(authorId, postId).orElseThrow(() -> notFound(postId));
    }

    public BlogPost getPublished(String userId, long postId) {
        long authorId = authors.findAuthorId(userId).orElseThrow(() -> notFound(postId));
        return posts.findPublished(authorId, postId).orElseThrow(() -> notFound(postId));
    }

    @Transactional
    public BlogPost create(long authorId, WritePost command) {
        validate(command);
        categories.lockAuthor(authorId);
        BlogCategoryService.requireOwned(categories, authorId, command.categoryId());
        String thumbnailUrl = command.thumbnailSpecified() ? command.thumbnailUrl() : null;
        return posts.insert(authorId, BlogPost.create(command.title(), command.bodyMarkdown(),
                command.status(), now(), command.categoryId(), thumbnailUrl));
    }

    @Transactional
    public BlogPost update(long authorId, long postId, WritePost command) {
        categories.lockAuthor(authorId);
        BlogPost post = posts.lockOwned(authorId, postId).orElseThrow(() -> notFound(postId));
        validate(command);
        Long categoryId = command.categorySpecified() ? command.categoryId() : post.categoryId();
        String thumbnailUrl = command.thumbnailSpecified() ? command.thumbnailUrl() : post.thumbnailUrl();
        BlogCategoryService.requireOwned(categories, authorId, categoryId);
        BlogPost updated = post.edit(command.title(), command.bodyMarkdown(), command.status(), now(),
                categoryId, thumbnailUrl);
        posts.update(authorId, updated);
        return updated;
    }

    @Transactional
    public void delete(long authorId, long postId) {
        posts.lockOwned(authorId, postId).orElseThrow(() -> notFound(postId));
        posts.delete(authorId, postId);
    }

    private static void validate(WritePost command) {
        if (command.status() != BlogStatus.DRAFT
                && (command.title().isBlank() || command.bodyMarkdown().isBlank())) {
            throw AppException.of(ErrorCode.VALIDATION_FAILED, "blog post content");
        }
        if (command.thumbnailUrl() != null && !BlogPostPreview.isValidThumbnailUrl(command.thumbnailUrl())) {
            throw AppException.of(ErrorCode.VALIDATION_FAILED, "blog thumbnailUrl");
        }
    }

    private static BlogPostList page(List<Item> items, int page, int size) {
        boolean hasNext = items.size() > size;
        return new BlogPostList(List.copyOf(hasNext ? items.subList(0, size) : items), page, size, hasNext);
    }

    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }

    private static AppException notFound(long postId) {
        return AppException.of(ErrorCode.BLOG_POST_NOT_FOUND, postId);
    }

    public record WritePost(String title, String bodyMarkdown, BlogStatus status,
                            boolean categorySpecified, Long categoryId,
                            boolean thumbnailSpecified, String thumbnailUrl) {
    }
}
