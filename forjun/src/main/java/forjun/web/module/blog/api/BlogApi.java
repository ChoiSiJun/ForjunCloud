package forjun.web.module.blog.api;

import com.fasterxml.jackson.databind.JsonNode;
import forjun.web.config.security.CustomUserDetail;
import forjun.web.exception.AppException;
import forjun.web.exception.ErrorCode;
import forjun.web.exception.GlobalExceptionHandler;
import forjun.web.module.blog.application.BlogCategoryService;
import forjun.web.module.blog.application.BlogPostList;
import forjun.web.module.blog.application.BlogService;
import forjun.web.module.blog.application.BlogService.WritePost;
import forjun.web.module.blog.domain.BlogCategory;
import forjun.web.module.blog.domain.BlogPost;
import forjun.web.module.blog.domain.BlogPostPreview;
import forjun.web.module.blog.domain.BlogStatus;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class BlogApi {

    private static final String MANAGE = "/api/v1/blog/posts";
    private static final String PUBLIC = "/api/v1/public-blog/{userId}/posts";
    private static final String MANAGE_CATEGORIES = "/api/v1/blog/categories";
    private static final String PUBLIC_CATEGORIES = "/api/v1/public-blog/{userId}/categories";
    private final BlogService blog;
    private final BlogCategoryService categories;

    @GetMapping(MANAGE_CATEGORIES)
    public List<CategoryItem> listCategories(@AuthenticationPrincipal CustomUserDetail author) {
        return categoryItems(categories.listOwned(author.getId()));
    }

    @PostMapping(MANAGE_CATEGORIES)
    public ResponseEntity<CategoryItem> createCategory(@AuthenticationPrincipal CustomUserDetail author,
                                                        @RequestBody JsonNode request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(CategoryItem.from(categories.create(author.getId(), categoryName(request))));
    }

    @PutMapping(MANAGE_CATEGORIES + "/{categoryId}")
    public CategoryItem renameCategory(@AuthenticationPrincipal CustomUserDetail author,
                                       @PathVariable String categoryId, @RequestBody JsonNode request) {
        return CategoryItem.from(categories.rename(author.getId(), postId(categoryId), categoryName(request)));
    }

    @PutMapping(MANAGE_CATEGORIES + "/order")
    public List<CategoryItem> reorderCategories(@AuthenticationPrincipal CustomUserDetail author,
                                                @RequestBody JsonNode request) {
        JsonNode ids = request.path("categoryIds");
        if (!ids.isArray()) {
            throw invalid();
        }
        List<Long> categoryIds = new ArrayList<>();
        ids.forEach(id -> categoryIds.add(categoryId(id)));
        return categoryItems(categories.reorder(author.getId(), categoryIds));
    }

    @DeleteMapping(MANAGE_CATEGORIES + "/{categoryId}")
    public ResponseEntity<Void> deleteCategory(@AuthenticationPrincipal CustomUserDetail author,
                                                @PathVariable String categoryId) {
        categories.delete(author.getId(), postId(categoryId));
        return ResponseEntity.noContent().build();
    }

    @GetMapping(PUBLIC_CATEGORIES)
    public List<CategoryItem> listPublishedCategories(@PathVariable String userId, HttpServletResponse response) {
        noStore(response);
        return categoryItems(categories.listPublished(userId));
    }

    @GetMapping(MANAGE)
    public PostPage listOwned(@AuthenticationPrincipal CustomUserDetail author,
                                  @RequestParam(required = false) String status,
                                  @RequestParam(required = false) String categoryId,
                                  @RequestParam(required = false) String page,
                                  @RequestParam(required = false) String size) {
        return PostPage.from(blog.listOwned(author.getId(), status == null ? null : status(status),
                filterCategoryId(categoryId), page(page), size(size)));
    }

    @PostMapping(MANAGE)
    public ResponseEntity<PostDetail> create(@AuthenticationPrincipal CustomUserDetail author,
                                             @RequestBody JsonNode request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(PostDetail.from(blog.create(author.getId(), write(request))));
    }

    @GetMapping(MANAGE + "/{postId}")
    public PostDetail getOwned(@AuthenticationPrincipal CustomUserDetail author, @PathVariable String postId) {
        return PostDetail.from(blog.getOwned(author.getId(), postId(postId)));
    }

    @PutMapping(MANAGE + "/{postId}")
    public PostDetail update(@AuthenticationPrincipal CustomUserDetail author, @PathVariable String postId,
                             @RequestBody JsonNode request) {
        return PostDetail.from(blog.update(author.getId(), postId(postId), write(request)));
    }

    @DeleteMapping(MANAGE + "/{postId}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal CustomUserDetail author, @PathVariable String postId) {
        blog.delete(author.getId(), postId(postId));
        return ResponseEntity.noContent().build();
    }

    @GetMapping(PUBLIC)
    public PostPage listPublished(@PathVariable String userId,
                                     @RequestParam(required = false) String categoryId,
                                     @RequestParam(required = false) String page,
                                     @RequestParam(required = false) String size,
                                     HttpServletResponse response) {
        noStore(response);
        return PostPage.from(blog.listPublished(userId, filterCategoryId(categoryId), page(page), size(size)));
    }

    @GetMapping(PUBLIC + "/{postId}")
    public PostDetail getPublished(@PathVariable String userId, @PathVariable String postId,
                                   HttpServletResponse response) {
        noStore(response);
        return PostDetail.from(blog.getPublished(userId, postId(postId)));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<GlobalExceptionHandler.ErrorResponse> malformedBody() {
        ErrorCode code = ErrorCode.VALIDATION_FAILED;
        return ResponseEntity.badRequest().body(new GlobalExceptionHandler.ErrorResponse(
                code.getCode(), code.getDisplayMessage()));
    }

    private static WritePost write(JsonNode request) {
        JsonNode category = request.get("categoryId");
        Long categoryId = category == null || category.isNull() ? null : categoryId(category);
        JsonNode thumbnail = request.get("thumbnailUrl");
        boolean thumbnailSpecified = thumbnail != null;
        String thumbnailUrl = thumbnailSpecified ? thumbnailUrl(thumbnail) : null;
        return new WritePost(text(request, "title", 200), text(request, "bodyMarkdown", 100_000),
                status(text(request, "status", 9)), category != null, categoryId,
                thumbnailSpecified, thumbnailUrl);
    }

    private static String thumbnailUrl(JsonNode value) {
        if (value.isNull()) {
            return null;
        }
        if (!value.isTextual()) {
            throw invalid();
        }
        String raw = value.textValue();
        for (int i = 0; i < raw.length(); i++) {
            char ch = raw.charAt(i);
            if (ch == 0 || Character.isISOControl(ch)) {
                throw invalid();
            }
        }
        if (raw.trim().isEmpty()) {
            return null;
        }
        if (!BlogPostPreview.isValidThumbnailUrl(raw)) {
            throw invalid();
        }
        return raw;
    }

    private static String categoryName(JsonNode request) {
        JsonNode name = request.path("name");
        if (!name.isTextual()) {
            throw invalid();
        }
        return name.textValue();
    }

    private static long categoryId(JsonNode value) {
        if (!value.isIntegralNumber() || !value.canConvertToLong() || value.longValue() <= 0) {
            throw invalid();
        }
        return value.longValue();
    }

    private static Long filterCategoryId(String value) {
        return value == null ? null : number(value, 0, Long.MAX_VALUE);
    }

    private static String text(JsonNode request, String field, int limit) {
        JsonNode value = request.path(field);
        if (!value.isTextual() || value.textValue().length() > limit || value.textValue().indexOf(0) >= 0) {
            throw invalid();
        }
        return value.textValue();
    }

    private static BlogStatus status(String value) {
        try {
            return BlogStatus.valueOf(value);
        } catch (IllegalArgumentException ex) {
            throw invalid();
        }
    }

    private static int page(String value) {
        return value == null ? 0 : (int) number(value, 0, Integer.MAX_VALUE);
    }

    private static int size(String value) {
        return value == null ? 20 : (int) number(value, 1, 50);
    }

    private static long postId(String value) {
        return number(value, 1, Long.MAX_VALUE);
    }

    private static long number(String value, long min, long max) {
        try {
            long number = Long.parseLong(value);
            if (number < min || number > max) {
                throw invalid();
            }
            return number;
        } catch (NumberFormatException ex) {
            throw invalid();
        }
    }

    private static AppException invalid() {
        return AppException.of(ErrorCode.VALIDATION_FAILED, "blog request");
    }

    private static void noStore(HttpServletResponse response) {
        response.setHeader(HttpHeaders.CACHE_CONTROL, CacheControl.noStore().getHeaderValue());
    }

    private static List<CategoryItem> categoryItems(List<BlogCategory> categories) {
        return categories.stream().map(CategoryItem::from).toList();
    }

    public record CategoryItem(long id, String name, int sortOrder) {

        private static CategoryItem from(BlogCategory category) {
            return new CategoryItem(category.id(), category.name(), category.sortOrder());
        }
    }

    public record PostPage(List<PostItem> items, int page, int size, boolean hasNext) {

        private static PostPage from(BlogPostList page) {
            return new PostPage(page.items().stream().map(PostItem::from).toList(),
                    page.page(), page.size(), page.hasNext());
        }
    }

    public record PostItem(long id, String title, BlogStatus status,
                           Instant createdAt, Instant updatedAt, Instant publishedAt, Long categoryId,
                           String excerpt, String thumbnailUrl) {

        private static PostItem from(BlogPostList.Item item) {
            return new PostItem(item.id(), item.title(), item.status(),
                    item.createdAt(), item.updatedAt(), item.publishedAt(), item.categoryId(),
                    item.excerpt(), item.thumbnailUrl());
        }
    }


    public record PostDetail(long id, String title, String bodyMarkdown, BlogStatus status,
                             Instant createdAt, Instant updatedAt, Instant publishedAt, Long categoryId,
                             String thumbnailUrl) {

        private static PostDetail from(BlogPost post) {
            return new PostDetail(post.id(), post.title(), post.bodyMarkdown(), post.status(),
                    post.createdAt(), post.updatedAt(), post.publishedAt(), post.categoryId(),
                    post.thumbnailUrl());
        }
    }
}
