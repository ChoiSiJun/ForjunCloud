package forjun.web.module.blog.application;

import forjun.web.exception.AppException;
import forjun.web.module.blog.application.BlogPostList.Item;
import forjun.web.module.blog.application.BlogService.WritePost;
import forjun.web.module.blog.application.port.out.BlogAuthorLookup;
import forjun.web.module.blog.application.port.out.BlogCategoryStore;
import forjun.web.module.blog.application.port.out.BlogPostStore;
import forjun.web.module.blog.domain.BlogPost;
import forjun.web.module.blog.domain.BlogStatus;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.OptionalLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class BlogServiceTest {

    private final BlogPostStore posts = mock(BlogPostStore.class);
    private final BlogAuthorLookup authors = mock(BlogAuthorLookup.class);
    private final BlogCategoryStore categories = mock(BlogCategoryStore.class);
    private final BlogService blog = new BlogService(posts, authors, categories);

    @Test
    void permitsEmptyDraftButRequiresNonblankTitleAndBodyForOtherStatuses() {
        when(posts.insert(eq(42L), any())).thenAnswer(invocation -> invocation.getArgument(1));

        assertThat(blog.create(42, new WritePost("", "", BlogStatus.DRAFT, false, null)).publishedAt()).isNull();
        assertThatThrownBy(() -> blog.create(42, new WritePost(" ", "본문", BlogStatus.PRIVATE, false, null)))
                .isInstanceOfSatisfying(AppException.class, ex -> assertThat(ex.getErrorCode()).isEqualTo("VALIDATION_FAILED"));
        assertThatThrownBy(() -> blog.create(42, new WritePost("제목", "\n", BlogStatus.PUBLISHED, false, null)))
                .isInstanceOfSatisfying(AppException.class, ex -> assertThat(ex.getErrorCode()).isEqualTo("VALIDATION_FAILED"));
        assertThat(blog.create(42, new WritePost("제목", "본문", BlogStatus.PUBLISHED, false, null)).publishedAt()).isNotNull();
        verify(posts, times(2)).insert(eq(42L), any());
    }

    @Test
    void preservesInitialPublicationDateAcrossEditsAndUnpublishing() {
        var created = Instant.parse("2026-01-01T01:00:00Z");
        BlogPost draft = new BlogPost(1, "", "", BlogStatus.DRAFT, created, created, null, null);
        when(posts.lockOwned(42, 1)).thenReturn(Optional.of(draft));
        BlogPost published = blog.update(42, 1, new WritePost("제목", "본문", BlogStatus.PUBLISHED, false, null));

        when(posts.lockOwned(42, 1)).thenReturn(Optional.of(published));
        BlogPost privatePost = blog.update(42, 1, new WritePost("수정", "본문", BlogStatus.PRIVATE, false, null));

        when(posts.lockOwned(42, 1)).thenReturn(Optional.of(privatePost));
        BlogPost republished = blog.update(42, 1, new WritePost("재공개", "본문", BlogStatus.PUBLISHED, false, null));

        assertThat(published.publishedAt()).isEqualTo(published.updatedAt());
        assertThat(privatePost.publishedAt()).isEqualTo(published.publishedAt());
        assertThat(republished.publishedAt()).isEqualTo(published.publishedAt());
        assertThat(republished.createdAt()).isEqualTo(created);
        verify(posts).update(42, republished);
    }

    @Test
    void keepsOwnerAndPublicReadsSeparateAndNeverMutatesSomeoneElsesPost() {
        when(authors.findAuthorId("owner")).thenReturn(OptionalLong.of(42));
        var draft = new BlogPost(1, "", "", BlogStatus.DRAFT, Instant.EPOCH, Instant.EPOCH, null, null);
        when(posts.findOwned(42, 1)).thenReturn(Optional.of(draft));

        assertThat(blog.getOwned(42, 1)).isEqualTo(draft);
        assertPostNotFound(() -> blog.getOwned(43, 1));
        assertPostNotFound(() -> blog.getPublished("owner", 1));
        assertPostNotFound(() -> blog.getPublished("unknown", 1));
        assertPostNotFound(() -> blog.update(43, 1, new WritePost("", "", BlogStatus.DRAFT, false, null)));
        assertPostNotFound(() -> blog.delete(43, 1));
        verify(posts).findPublished(42, 1);
        verify(posts, never()).update(anyLong(), any());
        verify(posts, never()).delete(anyLong(), anyLong());

        when(posts.lockOwned(42, 1)).thenReturn(Optional.of(draft));
        blog.delete(42, 1);
        verify(posts).delete(42, 1);
    }

    @Test
    void pagesWithOneExtraItemAndReturnsEmptyPageForUnknownAuthor() {
        var first = new Item(2, "first", BlogStatus.PRIVATE, Instant.EPOCH, Instant.EPOCH, null, null);
        var next = new Item(1, "next", BlogStatus.PRIVATE, Instant.EPOCH, Instant.EPOCH, null, null);
        when(posts.listOwned(42, BlogStatus.PRIVATE, null, 3, 2)).thenReturn(List.of(first, next));

        assertThat(blog.listOwned(42, BlogStatus.PRIVATE, null, 3, 1))
                .isEqualTo(new BlogPostList(List.of(first), 3, 1, true));
        assertThat(blog.listPublished("unknown", null, 2, 20)).isEqualTo(new BlogPostList(List.of(), 2, 20, false));
        verify(posts, never()).listPublished(anyLong(), any(), anyLong(), anyInt());
    }

    @Test
    void retainsOmittedCategoryAndSupportsExplicitRemovalAndOwnedAssignment() {
        var draft = new BlogPost(1, "", "", BlogStatus.DRAFT, Instant.EPOCH, Instant.EPOCH, null, 12L);
        when(posts.lockOwned(42, 1)).thenReturn(Optional.of(draft));
        when(categories.existsOwned(42, 12)).thenReturn(true);
        when(categories.existsOwned(42, 13)).thenReturn(true);
        when(posts.insert(eq(42L), any())).thenAnswer(invocation -> invocation.getArgument(1));

        assertThat(blog.update(42, 1, new WritePost("", "", BlogStatus.DRAFT, false, null)).categoryId())
                .isEqualTo(12L);
        assertThat(blog.update(42, 1, new WritePost("", "", BlogStatus.DRAFT, true, null)).categoryId())
                .isNull();
        assertThat(blog.update(42, 1, new WritePost("", "", BlogStatus.DRAFT, true, 13L)).categoryId())
                .isEqualTo(13L);
        assertThat(blog.create(42, new WritePost("", "", BlogStatus.DRAFT, true, 12L)).categoryId())
                .isEqualTo(12L);
        assertThatThrownBy(() -> blog.update(42, 1, new WritePost("", "", BlogStatus.DRAFT, true, 99L)))
                .isInstanceOfSatisfying(AppException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo("BLOG_CATEGORY_NOT_FOUND"));
        var calls = inOrder(categories, posts);
        calls.verify(categories).lockAuthor(42);
        calls.verify(posts).lockOwned(42, 1);
        calls.verify(categories).existsOwned(42, 12);
    }

    private static void assertPostNotFound(Runnable call) {
        assertThatThrownBy(call::run).isInstanceOfSatisfying(AppException.class,
                ex -> assertThat(ex.getErrorCode()).isEqualTo("BLOG_POST_NOT_FOUND"));
    }
}
