package forjun.web.module.blog.application;

import forjun.web.exception.AppException;
import forjun.web.module.blog.application.port.out.BlogAuthorLookup;
import forjun.web.module.blog.application.port.out.BlogCategoryStore;
import forjun.web.module.blog.domain.BlogCategory;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import java.util.OptionalLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class BlogCategoryServiceTest {

    private final BlogCategoryStore categories = mock(BlogCategoryStore.class);
    private final BlogAuthorLookup authors = mock(BlogAuthorLookup.class);
    private final BlogCategoryService blog = new BlogCategoryService(categories, authors);

    @Test
    void trimsNamesAndChecksDuplicatesForTheAuthor() {
        var category = new BlogCategory(12, "일상", 0);
        when(categories.insert(42, "일상")).thenReturn(category);
        when(categories.nameExists(42, "기록", 0)).thenReturn(true);

        assertThat(blog.create(42, "  일상\t")).isEqualTo(category);
        assertError("BLOG_CATEGORY_DUPLICATE", () -> blog.create(42, " 기록 "));
        assertError("VALIDATION_FAILED", () -> blog.create(42, " ".repeat(7)));
        verify(categories, never()).insert(42, "기록");
        var calls = inOrder(categories);
        calls.verify(categories).lockAuthor(42);
        calls.verify(categories).nameExists(42, "일상", 0);
        calls.verify(categories).insert(42, "일상");
    }

    @Test
    void renamesAndDeletesOnlyOwnedCategories() {
        assertError("BLOG_CATEGORY_NOT_FOUND", () -> blog.rename(43, 12, "기록"));
        assertError("BLOG_CATEGORY_NOT_FOUND", () -> blog.delete(43, 12));
        verify(categories, never()).rename(43, 12, "기록");

        var renamed = new BlogCategory(12, "기록", 0);
        when(categories.existsOwned(42, 12)).thenReturn(true);
        when(categories.rename(42, 12, "기록")).thenReturn(Optional.of(renamed));
        when(categories.delete(42, 12)).thenReturn(true);
        assertThat(blog.rename(42, 12, "기록")).isEqualTo(renamed);
        blog.delete(42, 12);
        verify(categories).delete(42, 12);
    }

    @Test
    void acceptsExactlyOneOfEachOwnedIdAndReturnsThePersistedOrder() {
        var first = new BlogCategory(11, "일상", 0);
        var second = new BlogCategory(12, "기록", 1);
        when(categories.listOwned(42)).thenReturn(List.of(first, second));

        assertError("VALIDATION_FAILED", () -> blog.reorder(42, List.of(11L)));
        assertError("VALIDATION_FAILED", () -> blog.reorder(42, List.of(12L, 12L)));
        assertError("VALIDATION_FAILED", () -> blog.reorder(42, List.of(12L, 99L)));
        verify(categories, never()).reorder(anyLong(), anyList());

        var reordered = List.of(new BlogCategory(12, "기록", 0), new BlogCategory(11, "일상", 1));
        when(categories.listOwned(42)).thenReturn(List.of(first, second), reordered);
        assertThat(blog.reorder(42, List.of(12L, 11L))).isEqualTo(reordered);
        verify(categories).reorder(42, List.of(12L, 11L));
    }

    @Test
    void usesPublicCategoryQueryAndReturnsEmptyForUnknownAuthors() {
        var published = new BlogCategory(12, "기록", 1);
        when(authors.findAuthorId("owner")).thenReturn(OptionalLong.of(42));
        when(categories.listPublished(42)).thenReturn(List.of(published));

        assertThat(blog.listPublished("owner")).containsExactly(published);
        assertThat(blog.listPublished("unknown")).isEmpty();
        verify(categories).listPublished(42);
        verifyNoMoreInteractions(categories);
    }

    private static void assertError(String code, Runnable call) {
        assertThatThrownBy(call::run).isInstanceOfSatisfying(AppException.class,
                ex -> assertThat(ex.getErrorCode()).isEqualTo(code));
    }
}
