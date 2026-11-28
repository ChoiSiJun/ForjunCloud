package forjun.web.module.blog.api;

import forjun.web.config.security.CustomUserDetail;
import forjun.web.config.security.PublicUrlConfig;
import forjun.web.config.security.SecurityConfig;
import forjun.web.module.blog.application.BlogSiteSettingsService;
import forjun.web.module.blog.application.port.out.BlogAuthorLookup;
import forjun.web.module.blog.application.port.out.BlogSiteSettingsStore;
import forjun.web.module.blog.application.port.out.BlogSiteSettingsStore.Settings;
import forjun.web.module.blog.domain.BlogSiteConfig;
import forjun.web.module.user.application.UserService;
import forjun.web.util.JwtUtil;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.stream.Stream;

import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = BlogSiteSettingsApi.class, properties = "file.upload.resource-url=/uploads/")
@Import({SecurityConfig.class, PublicUrlConfig.class, BlogSiteSettingsService.class, BlogSiteConfigReader.class})
class BlogSiteSettingsApiTest {

    private static final String MANAGE = "/api/v1/blog/site-settings";
    private static final String PUBLIC = "/api/v1/public-blog/owner/site-settings";
    private static final String CONFIG = """
            {"version":1,"theme":{"background":"#FFFFFF","accent":"#335C50","font":"SANS"},
             "home":[{"id":"h-intro","type":"INTRO","span":12,"breakBefore":false,"text":"Draft"},
                     {"id":"h-latest","type":"LATEST_POSTS","span":9,"breakBefore":true},
                     {"id":"h-featured","type":"FEATURED_POST","span":3,"breakBefore":false,"postId":9007199254740991}],
             "article":[{"id":"a-head","type":"ARTICLE_HEADER","span":12,"breakBefore":false},
                        {"id":"a-body","type":"ARTICLE_BODY","span":12,"breakBefore":false}]}
            """;

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private BlogSiteSettingsStore settings;

    @MockitoBean
    private BlogAuthorLookup authors;

    @MockitoBean
    private UserService users;

    @MockitoBean
    private JwtUtil jwt;

    @Test
    void requiresJwtAndReturnsNullDefaultsWithoutLeakingDraftFields() throws Exception {
        mvc.perform(get(MANAGE)).andExpect(status().isUnauthorized());
        mvc.perform(put(MANAGE + "/draft")).andExpect(status().isUnauthorized());
        mvc.perform(put(MANAGE + "/publish")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/profile-summary")).andExpect(status().isForbidden());

        mvc.perform(get(MANAGE).with(owner(42, "owner")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.draftConfig").value(nullValue()))
                .andExpect(jsonPath("$.publishedConfig").value(nullValue()));
        mvc.perform(get(PUBLIC))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-store"))
                .andExpect(jsonPath("$.publishedConfig").value(nullValue()))
                .andExpect(jsonPath("$.draftConfig").doesNotHaveJsonPath());
    }

    @Test
    void savesPublishesAndReeditsSettingsForTheAuthenticatedAuthor() throws Exception {
        stubOwnerStorage();
        var author = owner(42, "owner");
        when(authors.findAuthorId("owner")).thenReturn(OptionalLong.of(42));

        mvc.perform(put(MANAGE + "/draft").with(author).contentType(MediaType.APPLICATION_JSON).content(CONFIG))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.draftConfig.home[0].text").value("Draft"))
                .andExpect(jsonPath("$.draftConfig.home[1].text").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.draftConfig.home[2].postId").value(9_007_199_254_740_991L))
                .andExpect(jsonPath("$.publishedConfig").value(nullValue()));
        mvc.perform(get(PUBLIC)).andExpect(jsonPath("$.publishedConfig").value(nullValue()));
        mvc.perform(get(MANAGE).with(owner(43, "other"))).andExpect(jsonPath("$.draftConfig").value(nullValue()));

        String publish = CONFIG.replace("Draft", "Published");
        mvc.perform(put(MANAGE + "/publish").with(author).contentType(MediaType.APPLICATION_JSON).content(publish))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.draftConfig.home[0].text").value("Published"))
                .andExpect(jsonPath("$.publishedConfig.home[0].text").value("Published"));

        mvc.perform(put(MANAGE + "/draft").with(author).contentType(MediaType.APPLICATION_JSON).content(CONFIG))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.draftConfig.home[0].text").value("Draft"))
                .andExpect(jsonPath("$.publishedConfig.home[0].text").value("Published"));
        mvc.perform(get(PUBLIC)).andExpect(status().isOk())
                .andExpect(jsonPath("$.publishedConfig.home[0].text").value("Published"))
                .andExpect(jsonPath("$.draftConfig").doesNotHaveJsonPath());
    }

    @ParameterizedTest
    @MethodSource("invalidConfigs")
    void rejectsMalformedOrOutOfContractSettings(String config) throws Exception {
        mvc.perform(put(MANAGE + "/publish").with(owner(42, "owner"))
                        .contentType(MediaType.APPLICATION_JSON).content(config))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        verifyNoInteractions(settings);
    }

    private static Stream<String> invalidConfigs() {
        return Stream.of(
                "",
                CONFIG + " {}",
                CONFIG.replace("\"version\":1", "\"version\":1,\"version\":1"),
                CONFIG.replace("\"version\":1", "\"version\":2"),
                CONFIG.replace("#FFFFFF", "url(https://example.com)"),
                CONFIG.replace("\"font\":\"SANS\"", "\"font\":\"sans\""),
                CONFIG.replace("\"span\":9", "\"span\":9.0"),
                CONFIG.replace("\"span\":9", "\"span\":13"),
                CONFIG.replace("\"breakBefore\":true", "\"breakBefore\":\"true\""),
                CONFIG.replace("\"h-intro\"", "\"h-latest\""),
                CONFIG.replace("\"ARTICLE_BODY\"", "\"INTRO\""),
                CONFIG.replace("\"LATEST_POSTS\"", "\"DIVIDER\""),
                CONFIG.replace("\"FEATURED_POST\"", "\"LATEST_POSTS\"").replace(",\"postId\":9007199254740991", ""),
                CONFIG.replace("\"home\":[", "\"home\":[" + manyTextBlocks()),
                CONFIG.replace("\"text\":\"Draft\"", "\"text\":null"),
                CONFIG.replace("Draft", "x".repeat(1001)),
                CONFIG.replace("Draft", "\\u0000"),
                CONFIG.replace("Draft", "\\uD800"),
                CONFIG.replace("\"text\":\"Draft\"", "\"html\":\"<b>x</b>\""),
                CONFIG.replace("\"postId\":9007199254740991", "\"postId\":9007199254740992"),
                CONFIG.replace(",\"postId\":9007199254740991", "")
        );
    }

    private static String manyTextBlocks() {
        var blocks = new StringBuilder();
        for (int i = 0; i < 22; i++) {
            blocks.append("{\"id\":\"extra-").append(i)
                    .append("\",\"type\":\"TEXT\",\"span\":1,\"breakBefore\":false},");
        }
        return blocks.toString();
    }

    private void stubOwnerStorage() {
        Map<Long, Settings> entries = new HashMap<>();
        when(settings.findOwned(anyLong())).thenAnswer(call -> Optional.ofNullable(entries.get(call.getArgument(0))));
        when(settings.findPublished(anyLong())).thenAnswer(call -> Optional.ofNullable(entries.get(call.getArgument(0)))
                .map(Settings::publishedConfig));
        when(settings.saveDraft(anyLong(), any())).thenAnswer(call -> {
            Long author = call.getArgument(0);
            BlogSiteConfig draft = call.getArgument(1);
            return entries.compute(author, (id, current) ->
                    new Settings(draft, current == null ? null : current.publishedConfig()));
        });
        when(settings.publish(anyLong(), any())).thenAnswer(call -> {
            BlogSiteConfig config = call.getArgument(1);
            Settings result = new Settings(config, config);
            entries.put(call.getArgument(0), result);
            return result;
        });
    }

    private static RequestPostProcessor owner(long id, String login) {
        return user(CustomUserDetail.builder().id(id).userId(login).authorities(List.of()).build());
    }
}
