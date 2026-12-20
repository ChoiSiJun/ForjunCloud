package forjun.web.module.blog.api;

import forjun.web.config.security.CustomUserDetail;
import forjun.web.config.security.PublicUrlConfig;
import forjun.web.config.security.SecurityConfig;
import forjun.web.exception.AppException;
import forjun.web.exception.ErrorCode;
import forjun.web.module.blog.application.BlogCategoryService;
import forjun.web.module.blog.application.BlogPostList;
import forjun.web.module.blog.application.BlogPostList.Item;
import forjun.web.module.blog.application.BlogService;
import forjun.web.module.blog.application.BlogService.WritePost;
import forjun.web.module.blog.domain.BlogCategory;
import forjun.web.module.blog.domain.BlogPost;
import forjun.web.module.blog.domain.BlogStatus;
import forjun.web.module.user.application.UserService;
import forjun.web.util.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.time.Instant;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = BlogApi.class, properties = "file.upload.resource-url=/uploads/")
@Import({SecurityConfig.class, PublicUrlConfig.class})
class BlogApiTest {

    private static final String MANAGE = "/api/v1/blog/posts";
    private static final String PUBLIC = "/api/v1/public-blog/owner/posts";
    private static final Instant DATE = Instant.parse("2026-11-28T01:00:00Z");

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private BlogService blog;

    @MockitoBean
    private BlogCategoryService categories;

    @MockitoBean
    private UserService users;

    @MockitoBean
    private JwtUtil jwt;

    @Test
    void requiresAuthenticationForManagementAndAllowsAnonymousPublicList() throws Exception {
        mvc.perform(get(MANAGE)).andExpect(status().isUnauthorized());
        mvc.perform(post(MANAGE)).andExpect(status().isUnauthorized());
        mvc.perform(put(MANAGE + "/1")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/profile-summary")).andExpect(status().isForbidden());

        var item = new Item(1, "공개 글", BlogStatus.PUBLISHED, DATE, DATE, DATE, 12L,
                "오늘의 기록", "/api/files/download/blog/a.jpg");
        when(blog.listPublished("owner", null, 0, 20)).thenReturn(new BlogPostList(List.of(item), 0, 20, false));
        mvc.perform(get(PUBLIC))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")))
                .andExpect(jsonPath("$.items[0].publishedAt").value(DATE.toString()))
                .andExpect(jsonPath("$.items[0].excerpt").value("오늘의 기록"))
                .andExpect(jsonPath("$.items[0].thumbnailUrl").value("/api/files/download/blog/a.jpg"))
                .andExpect(jsonPath("$.items[0].bodyMarkdown").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.hasNext").value(false));
    }

    @Test
    void createsDraftUsingAuthenticatedOwnerAndReturnsNullPublicationDate() throws Exception {
        var write = new WritePost("", "", BlogStatus.DRAFT, false, null, false, null);
        when(blog.create(42, write)).thenReturn(new BlogPost(1, "", "", BlogStatus.DRAFT, DATE, DATE, null, null, null));

        mvc.perform(post(MANAGE).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"","bodyMarkdown":"","status":"DRAFT","authorId":99}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.bodyMarkdown").value(""))
                .andExpect(jsonPath("$.createdAt").value(DATE.toString()))
                .andExpect(jsonPath("$.publishedAt").value(nullValue()))
                .andExpect(jsonPath("$.thumbnailUrl").value(nullValue()));
        verify(blog).create(42, write);
    }

    @Test
    void passesManagementFilterAndUpdatesAndDeletesOnlyAsTheOwner() throws Exception {
        when(blog.listOwned(42, BlogStatus.PRIVATE, null, 2, 5)).thenReturn(new BlogPostList(List.of(), 2, 5, false));
        mvc.perform(get(MANAGE).with(owner()).param("status", "PRIVATE").param("page", "2").param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty());

        var write = new WritePost("제목", "본문", BlogStatus.PUBLISHED, false, null, false, null);
        when(blog.update(42, 1, write)).thenReturn(new BlogPost(1, "제목", "본문", BlogStatus.PUBLISHED, DATE, DATE, DATE, 12L, null));
        mvc.perform(put(MANAGE + "/1").with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"제목","bodyMarkdown":"본문","status":"PUBLISHED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publishedAt").value(DATE.toString()));

        mvc.perform(delete(MANAGE + "/1").with(owner())).andExpect(status().isNoContent());
        verify(blog).delete(42, 1);
    }

    @Test
    void returnsTheSameNotFoundErrorForUnavailablePublicOrOwnedPosts() throws Exception {
        when(blog.getOwned(42, 1)).thenThrow(AppException.of(ErrorCode.BLOG_POST_NOT_FOUND, 1));
        when(blog.getPublished("owner", 1)).thenThrow(AppException.of(ErrorCode.BLOG_POST_NOT_FOUND, 1));
        mvc.perform(get(MANAGE + "/1").with(owner()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("BLOG_POST_NOT_FOUND"));
        mvc.perform(get(PUBLIC + "/1"))
                .andExpect(status().isNotFound())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")))
                .andExpect(jsonPath("$.code").value("BLOG_POST_NOT_FOUND"));

        when(blog.getPublished("owner", 2))
                .thenReturn(new BlogPost(2, "공개 글", "본문", BlogStatus.PUBLISHED, DATE, DATE, DATE, 12L,
                        "/api/files/download/blog/a.jpg"));
        mvc.perform(get(PUBLIC + "/2"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")))
                .andExpect(jsonPath("$.bodyMarkdown").value("본문"))
                .andExpect(jsonPath("$.thumbnailUrl").value("/api/files/download/blog/a.jpg"));
    }

    @Test
    void rejectsInvalidPathQueryAndBodyWithValidationCode() throws Exception {
        mvc.perform(get(PUBLIC + "/0")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(get(MANAGE).with(owner()).param("size", "51")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(get(MANAGE).with(owner()).param("status", "UNKNOWN")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(post(MANAGE).with(owner()).contentType(MediaType.APPLICATION_JSON).content("{"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(post(MANAGE).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":1,"bodyMarkdown":"","status":"DRAFT"}
                                """))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        verifyNoInteractions(blog);
    }

    @Test
    void mapsManagementAndPublicCategoriesWithScopedAuthentication() throws Exception {
        String manage = "/api/v1/blog/categories";
        String publish = "/api/v1/public-blog/owner/categories";
        mvc.perform(get(manage)).andExpect(status().isUnauthorized());
        mvc.perform(put(manage + "/order")).andExpect(status().isUnauthorized());

        var daily = new BlogCategory(12, "일상", 0);
        when(categories.listOwned(42)).thenReturn(List.of(daily));
        when(categories.listPublished("owner")).thenReturn(List.of());
        when(categories.create(42, "일상")).thenReturn(daily);
        when(categories.rename(42, 12, "기록")).thenReturn(new BlogCategory(12, "기록", 0));
        when(categories.reorder(42, List.of(12L))).thenReturn(List.of(daily));
        when(categories.create(42, "중복")).thenThrow(AppException.of(ErrorCode.BLOG_CATEGORY_DUPLICATE));
        doThrow(AppException.of(ErrorCode.BLOG_CATEGORY_NOT_FOUND, 99)).when(categories).delete(42, 99);

        mvc.perform(get(manage).with(owner())).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("일상"));
        mvc.perform(get(publish)).andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")))
                .andExpect(jsonPath("$").isEmpty());
        mvc.perform(post(manage).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"일상\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.sortOrder").value(0));
        mvc.perform(post(manage).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"중복\"}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("BLOG_CATEGORY_DUPLICATE"));
        mvc.perform(put(manage + "/12").with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"기록\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("기록"));
        mvc.perform(put(manage + "/order").with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryIds\":[12]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(12));
        mvc.perform(put(manage + "/order").with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryIds\":[null]}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(delete(manage + "/12").with(owner())).andExpect(status().isNoContent());
        mvc.perform(delete(manage + "/99").with(owner()))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("BLOG_CATEGORY_NOT_FOUND"));
    }

    @Test
    void mapsAllUncategorizedAndAssignedPostRequests() throws Exception {
        var empty = new BlogPostList(List.of(), 0, 20, false);
        when(blog.listOwned(42, null, 0L, 0, 20)).thenReturn(empty);
        when(blog.listPublished("owner", 12L, 0, 20)).thenReturn(empty);
        mvc.perform(get(MANAGE).with(owner()).param("categoryId", "0")).andExpect(status().isOk());
        mvc.perform(get(PUBLIC).param("categoryId", "12")).andExpect(status().isOk());
        mvc.perform(get(PUBLIC).param("categoryId", "-1")).andExpect(status().isBadRequest());
        verify(blog).listOwned(42, null, 0L, 0, 20);
        verify(blog).listPublished("owner", 12L, 0, 20);

        var removed = new WritePost("", "", BlogStatus.DRAFT, true, null, false, null);
        when(blog.update(42, 1, removed)).thenReturn(new BlogPost(1, "", "", BlogStatus.DRAFT, DATE, DATE, null, null, null));
        mvc.perform(put(MANAGE + "/1").with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"\",\"bodyMarkdown\":\"\",\"status\":\"DRAFT\",\"categoryId\":null}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.categoryId").value(nullValue()));
        verify(blog).update(42, 1, removed);
    }

    @Test
    void handlesThumbnailUrlAssignmentClearOmissionAndRejectsDangerousSchemes() throws Exception {
        String cover = "/api/files/download/blog/cover.jpg";
        var assigned = new WritePost("산책", "본문", BlogStatus.PUBLISHED, false, null, true, cover);
        when(blog.create(42, assigned)).thenReturn(
                new BlogPost(1, "산책", "본문", BlogStatus.PUBLISHED, DATE, DATE, DATE, null, cover));
        mvc.perform(post(MANAGE).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"산책","bodyMarkdown":"본문","status":"PUBLISHED","thumbnailUrl":"/api/files/download/blog/cover.jpg"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.thumbnailUrl").value(cover));
        verify(blog).create(42, assigned);

        var cleared = new WritePost("", "", BlogStatus.DRAFT, false, null, true, null);
        when(blog.update(42, 1, cleared)).thenReturn(
                new BlogPost(1, "", "", BlogStatus.DRAFT, DATE, DATE, null, null, null));
        mvc.perform(put(MANAGE + "/1").with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"","bodyMarkdown":"","status":"DRAFT","thumbnailUrl":""}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.thumbnailUrl").value(nullValue()));
        mvc.perform(put(MANAGE + "/1").with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"","bodyMarkdown":"","status":"DRAFT","thumbnailUrl":null}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.thumbnailUrl").value(nullValue()));
        verify(blog, times(2)).update(42, 1, cleared);

        mvc.perform(post(MANAGE).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"제목","bodyMarkdown":"본문","status":"DRAFT","thumbnailUrl":"javascript:alert(1)"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(post(MANAGE).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"제목","bodyMarkdown":"본문","status":"DRAFT","thumbnailUrl":"data:image/png;base64,AAAA"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(post(MANAGE).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"제목","bodyMarkdown":"본문","status":"DRAFT","thumbnailUrl":123}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(post(MANAGE).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"제목\",\"bodyMarkdown\":\"본문\",\"status\":\"DRAFT\",\"thumbnailUrl\":\"\\n\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(post(MANAGE).with(owner()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"제목\",\"bodyMarkdown\":\"본문\",\"status\":\"DRAFT\",\"thumbnailUrl\":\"\\t\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    }

    private static RequestPostProcessor owner() {
        return user(CustomUserDetail.builder().id(42L).userId("owner").authorities(List.of()).build());
    }
}
