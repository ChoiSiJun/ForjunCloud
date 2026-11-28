package forjun.web.module.blog.application;

import forjun.web.exception.AppException;
import forjun.web.exception.ErrorCode;
import forjun.web.module.blog.application.port.out.BlogAuthorLookup;
import forjun.web.module.blog.application.port.out.BlogCategoryStore;
import forjun.web.module.blog.domain.BlogCategory;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BlogCategoryService {

    private final BlogCategoryStore categories;
    private final BlogAuthorLookup authors;

    public List<BlogCategory> listOwned(long authorId) {
        return categories.listOwned(authorId);
    }

    public List<BlogCategory> listPublished(String userId) {
        var authorId = authors.findAuthorId(userId);
        return authorId.isPresent() ? categories.listPublished(authorId.getAsLong()) : List.of();
    }

    @Transactional
    public BlogCategory create(long authorId, String name) {
        String normalized = normalize(name);
        categories.lockAuthor(authorId);
        checkDuplicate(authorId, normalized, 0);
        return categories.insert(authorId, normalized);
    }

    @Transactional
    public BlogCategory rename(long authorId, long categoryId, String name) {
        String normalized = normalize(name);
        categories.lockAuthor(authorId);
        requireOwned(categories, authorId, categoryId);
        checkDuplicate(authorId, normalized, categoryId);
        return categories.rename(authorId, categoryId, normalized).orElseThrow(() -> notFound(categoryId));
    }

    @Transactional
    public List<BlogCategory> reorder(long authorId, List<Long> categoryIds) {
        categories.lockAuthor(authorId);
        var currentIds = categories.listOwned(authorId).stream().map(BlogCategory::id).collect(Collectors.toSet());
        if (categoryIds.size() != currentIds.size() || !currentIds.equals(new HashSet<>(categoryIds))) {
            throw AppException.of(ErrorCode.VALIDATION_FAILED, "blog category order");
        }
        categories.reorder(authorId, categoryIds);
        return categories.listOwned(authorId);
    }

    @Transactional
    public void delete(long authorId, long categoryId) {
        categories.lockAuthor(authorId);
        if (!categories.delete(authorId, categoryId)) {
            throw notFound(categoryId);
        }
    }

    static void requireOwned(BlogCategoryStore categories, long authorId, Long categoryId) {
        if (categoryId != null && !categories.existsOwned(authorId, categoryId)) {
            throw notFound(categoryId);
        }
    }

    private static String normalize(String name) {
        String normalized = name.strip();
        if (normalized.isEmpty() || normalized.length() > 50 || normalized.indexOf(0) >= 0) {
            throw AppException.of(ErrorCode.VALIDATION_FAILED, "blog category name");
        }
        return normalized;
    }

    private void checkDuplicate(long authorId, String name, long exceptId) {
        if (categories.nameExists(authorId, name, exceptId)) {
            throw AppException.of(ErrorCode.BLOG_CATEGORY_DUPLICATE);
        }
    }

    private static AppException notFound(long categoryId) {
        return AppException.of(ErrorCode.BLOG_CATEGORY_NOT_FOUND, categoryId);
    }
}
