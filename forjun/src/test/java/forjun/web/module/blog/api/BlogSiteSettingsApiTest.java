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
                .andExpect(jsonPath("$.draftConfig.theme.mood").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.draftConfig.home[0].text").value("Draft"))
                .andExpect(jsonPath("$.draftConfig.home[0].subtitle").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.draftConfig.home[1].text").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.draftConfig.home[1].layout").doesNotHaveJsonPath())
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

    @Test
    void savesAndPublishesExtendedV11Settings() throws Exception {
        stubOwnerStorage();
        var author = owner(42, "owner");
        when(authors.findAuthorId("owner")).thenReturn(OptionalLong.of(42));

        String extended = """
                {"version":1,
                 "theme":{"background":"#FAF6F1","accent":"#C26D4A","font":"SERIF","mood":"COZY"},
                 "home":[
                   {"id":"h-intro","type":"INTRO","span":12,"breakBefore":false,
                    "text":"Welcome","subtitle":"Small notes","imageUrl":"/api/files/download/cover.png","align":"CENTER"},
                   {"id":"h-latest","type":"LATEST_POSTS","span":8,"breakBefore":true,"layout":"GRID"},
                   {"id":"h-profile","type":"PROFILE","span":4,"breakBefore":false,
                    "text":"Forjun","subtitle":"Developer","imageUrl":"https://example.com/avatar.png","align":"LEFT"},
                   {"id":"h-links","type":"LINKS","span":4,"breakBefore":false,
                    "text":"Links","links":[
                      {"label":"GitHub","url":"https://github.com/forjun"},
                      {"label":"Home","url":"http://example.com/blog"}]}
                 ],
                 "article":[
                   {"id":"a-head","type":"ARTICLE_HEADER","span":12,"breakBefore":false},
                   {"id":"a-body","type":"ARTICLE_BODY","span":8,"breakBefore":false},
                   {"id":"a-profile","type":"PROFILE","span":4,"breakBefore":false,"text":"Forjun"},
                   {"id":"a-links","type":"LINKS","span":4,"breakBefore":false,"links":[]}
                 ]}
                """;

        mvc.perform(put(MANAGE + "/publish").with(author).contentType(MediaType.APPLICATION_JSON).content(extended))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.draftConfig.theme.mood").value("COZY"))
                .andExpect(jsonPath("$.publishedConfig.theme.mood").value("COZY"))
                .andExpect(jsonPath("$.publishedConfig.home[0].subtitle").value("Small notes"))
                .andExpect(jsonPath("$.publishedConfig.home[0].imageUrl").value("/api/files/download/cover.png"))
                .andExpect(jsonPath("$.publishedConfig.home[0].align").value("CENTER"))
                .andExpect(jsonPath("$.publishedConfig.home[0].layout").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.publishedConfig.home[1].layout").value("GRID"))
                .andExpect(jsonPath("$.publishedConfig.home[2].type").value("PROFILE"))
                .andExpect(jsonPath("$.publishedConfig.home[2].imageUrl").value("https://example.com/avatar.png"))
                .andExpect(jsonPath("$.publishedConfig.home[2].align").value("LEFT"))
                .andExpect(jsonPath("$.publishedConfig.home[3].type").value("LINKS"))
                .andExpect(jsonPath("$.publishedConfig.home[3].links[0].label").value("GitHub"))
                .andExpect(jsonPath("$.publishedConfig.home[3].links[0].url").value("https://github.com/forjun"))
                .andExpect(jsonPath("$.publishedConfig.home[3].links[1].url").value("http://example.com/blog"))
                .andExpect(jsonPath("$.publishedConfig.article[2].type").value("PROFILE"))
                .andExpect(jsonPath("$.publishedConfig.article[3].type").value("LINKS"))
                .andExpect(jsonPath("$.publishedConfig.article[3].links").isArray());

        mvc.perform(get(PUBLIC))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publishedConfig.theme.mood").value("COZY"))
                .andExpect(jsonPath("$.publishedConfig.home[1].layout").value("GRID"))
                .andExpect(jsonPath("$.publishedConfig.home[3].links[0].label").value("GitHub"));
    }

    @Test
    void savesAndPublishesExtendedV12Settings() throws Exception {
        stubOwnerStorage();
        var author = owner(42, "owner");
        when(authors.findAuthorId("owner")).thenReturn(OptionalLong.of(42));

        String extendedV12 = """
                {"version":1,
                 "theme":{"background":"#FFFFFF","accent":"#335C50","font":"SANS","mood":"CLEAN"},
                 "home":[
                   {"id":"h-cat","type":"CATEGORIES","span":3,"breakBefore":false,"orientation":"VERTICAL"},
                   {"id":"h-latest","type":"LATEST_POSTS","span":9,"breakBefore":false,"layout":"LIST"},
                   {"id":"h-img","type":"IMAGE","span":12,"breakBefore":true,
                    "imageUrl":"/api/files/download/photo.png","text":"Morning desk","align":"CENTER"},
                   {"id":"h-quote","type":"QUOTE","span":6,"breakBefore":false,
                    "text":"Simplicity is prerequisite for reliability.","subtitle":"Dijkstra","align":"LEFT"},
                   {"id":"h-callout","type":"CALLOUT","span":6,"breakBefore":false,
                    "text":"Notice","subtitle":"Updated every weekend."},
                   {"id":"h-spacer","type":"SPACER","span":12,"breakBefore":false,"spacerSize":"LG"}
                 ],
                 "article":[
                   {"id":"a-head","type":"ARTICLE_HEADER","span":12,"breakBefore":false},
                   {"id":"a-body","type":"ARTICLE_BODY","span":8,"breakBefore":false},
                   {"id":"a-cat","type":"CATEGORIES","span":4,"breakBefore":false,"orientation":"VERTICAL"},
                   {"id":"a-img","type":"IMAGE","span":4,"breakBefore":false,"imageUrl":"https://example.com/a.png"},
                   {"id":"a-quote","type":"QUOTE","span":4,"breakBefore":false,"text":"Keep writing"},
                   {"id":"a-callout","type":"CALLOUT","span":4,"breakBefore":false,"text":"Tip"},
                   {"id":"a-spacer","type":"SPACER","span":12,"breakBefore":false,"spacerSize":"SM"}
                 ]}
                """;

        mvc.perform(put(MANAGE + "/publish").with(author).contentType(MediaType.APPLICATION_JSON).content(extendedV12))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publishedConfig.home[0].orientation").value("VERTICAL"))
                .andExpect(jsonPath("$.publishedConfig.home[0].spacerSize").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.publishedConfig.home[2].type").value("IMAGE"))
                .andExpect(jsonPath("$.publishedConfig.home[2].imageUrl").value("/api/files/download/photo.png"))
                .andExpect(jsonPath("$.publishedConfig.home[2].text").value("Morning desk"))
                .andExpect(jsonPath("$.publishedConfig.home[2].align").value("CENTER"))
                .andExpect(jsonPath("$.publishedConfig.home[3].type").value("QUOTE"))
                .andExpect(jsonPath("$.publishedConfig.home[3].subtitle").value("Dijkstra"))
                .andExpect(jsonPath("$.publishedConfig.home[4].type").value("CALLOUT"))
                .andExpect(jsonPath("$.publishedConfig.home[4].subtitle").value("Updated every weekend."))
                .andExpect(jsonPath("$.publishedConfig.home[5].type").value("SPACER"))
                .andExpect(jsonPath("$.publishedConfig.home[5].spacerSize").value("LG"))
                .andExpect(jsonPath("$.publishedConfig.article[2].orientation").value("VERTICAL"))
                .andExpect(jsonPath("$.publishedConfig.article[6].spacerSize").value("SM"));

        mvc.perform(get(PUBLIC))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publishedConfig.home[0].orientation").value("VERTICAL"))
                .andExpect(jsonPath("$.publishedConfig.home[2].type").value("IMAGE"))
                .andExpect(jsonPath("$.publishedConfig.home[5].spacerSize").value("LG"));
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
                CONFIG.replace("\"font\":\"SANS\"", "\"font\":\"SANS\",\"mood\":\"cozy\""),
                CONFIG.replace("\"font\":\"SANS\"", "\"font\":\"SANS\",\"mood\":null"),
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
                CONFIG.replace(",\"postId\":9007199254740991", ""),
                // INTRO v1.1 invalid cases
                CONFIG.replace("\"text\":\"Draft\"", "\"subtitle\":\"" + "s".repeat(301) + "\""),
                CONFIG.replace("\"text\":\"Draft\"", "\"subtitle\":null"),
                CONFIG.replace("\"text\":\"Draft\"", "\"align\":\"RIGHT\""),
                CONFIG.replace("\"text\":\"Draft\"", "\"align\":null"),
                CONFIG.replace("\"text\":\"Draft\"", "\"imageUrl\":\"javascript:alert(1)\""),
                CONFIG.replace("\"text\":\"Draft\"", "\"imageUrl\":\"data:image/png;base64,abc\""),
                CONFIG.replace("\"text\":\"Draft\"", "\"imageUrl\":\"/api/files/download/../secret\""),
                CONFIG.replace("\"text\":\"Draft\"", "\"imageUrl\":\"\""),
                CONFIG.replace("\"text\":\"Draft\"", "\"imageUrl\":null"),
                CONFIG.replace("\"text\":\"Draft\"", "\"layout\":\"GRID\""),
                // LATEST_POSTS v1.1 invalid cases
                CONFIG.replace("\"type\":\"LATEST_POSTS\",\"span\":9,\"breakBefore\":true",
                        "\"type\":\"LATEST_POSTS\",\"span\":9,\"breakBefore\":true,\"layout\":\"MASONRY\""),
                CONFIG.replace("\"type\":\"LATEST_POSTS\",\"span\":9,\"breakBefore\":true",
                        "\"type\":\"LATEST_POSTS\",\"span\":9,\"breakBefore\":true,\"layout\":null"),
                CONFIG.replace("\"type\":\"LATEST_POSTS\",\"span\":9,\"breakBefore\":true",
                        "\"type\":\"LATEST_POSTS\",\"span\":9,\"breakBefore\":true,\"imageUrl\":\"https://example.com/a.png\""),
                // Disallowed field injection on other block types
                withExtraHomeBlock("{\"id\":\"h-text\",\"type\":\"TEXT\",\"span\":12,\"breakBefore\":false,\"subtitle\":\"no\"}"),
                withExtraHomeBlock("{\"id\":\"h-div\",\"type\":\"DIVIDER\",\"span\":12,\"breakBefore\":false,\"links\":[]}"),
                // PROFILE invalid cases
                withExtraHomeBlock("{\"id\":\"h-prof\",\"type\":\"PROFILE\",\"span\":4,\"breakBefore\":false,\"text\":\"" + "a".repeat(101) + "\"}"),
                withExtraHomeBlock("{\"id\":\"h-prof\",\"type\":\"PROFILE\",\"span\":4,\"breakBefore\":false,\"subtitle\":\"" + "b".repeat(301) + "\"}"),
                withExtraHomeBlock("{\"id\":\"h-prof\",\"type\":\"PROFILE\",\"span\":4,\"breakBefore\":false,\"imageUrl\":\"javascript:alert(1)\"}"),
                withExtraHomeBlock("{\"id\":\"h-prof\",\"type\":\"PROFILE\",\"span\":4,\"breakBefore\":false,\"align\":\"RIGHT\"}"),
                withExtraHomeBlock("{\"id\":\"h-prof\",\"type\":\"PROFILE\",\"span\":4,\"breakBefore\":false,\"links\":[]}"),
                // LINKS invalid cases
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"text\":\"" + "t".repeat(101) + "\"}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":null}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":\"not-array\"}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[" + nineLinks() + "]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"   \",\"url\":\"https://example.com\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"" + "l".repeat(41) + "\",\"url\":\"https://example.com\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"A\",\"url\":\"https://example.com\",\"icon\":\"x\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"A\",\"url\":\"javascript:alert(1)\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"A\",\"url\":\"data:text/html,hi\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"A\",\"url\":\"/api/files/download/a.png\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"A\",\"url\":\"https://\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"A\",\"url\":\"https:///path\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"A\",\"url\":\"https://example.com/a b\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"A\",\"url\":\"https://example.com/a\\\\b\"}]}"),
                withExtraHomeBlock("{\"id\":\"h-links\",\"type\":\"LINKS\",\"span\":4,\"breakBefore\":false,\"links\":[{\"label\":\"A\",\"url\":\"https://example.com/" + "p".repeat(481) + "\"}]}"),
                // CATEGORIES v1.2 invalid cases
                withExtraHomeBlock("{\"id\":\"h-cat\",\"type\":\"CATEGORIES\",\"span\":4,\"breakBefore\":false,\"orientation\":\"GRID\"}"),
                withExtraHomeBlock("{\"id\":\"h-cat\",\"type\":\"CATEGORIES\",\"span\":4,\"breakBefore\":false,\"orientation\":null}"),
                withExtraHomeBlock("{\"id\":\"h-cat\",\"type\":\"CATEGORIES\",\"span\":4,\"breakBefore\":false,\"text\":\"no\"}"),
                // IMAGE v1.2 invalid cases
                withExtraHomeBlock("{\"id\":\"h-img\",\"type\":\"IMAGE\",\"span\":12,\"breakBefore\":false,\"imageUrl\":\"javascript:alert(1)\"}"),
                withExtraHomeBlock("{\"id\":\"h-img\",\"type\":\"IMAGE\",\"span\":12,\"breakBefore\":false,\"imageUrl\":null}"),
                withExtraHomeBlock("{\"id\":\"h-img\",\"type\":\"IMAGE\",\"span\":12,\"breakBefore\":false,\"text\":\"" + "c".repeat(201) + "\"}"),
                withExtraHomeBlock("{\"id\":\"h-img\",\"type\":\"IMAGE\",\"span\":12,\"breakBefore\":false,\"align\":\"RIGHT\"}"),
                withExtraHomeBlock("{\"id\":\"h-img\",\"type\":\"IMAGE\",\"span\":12,\"breakBefore\":false,\"subtitle\":\"no\"}"),
                // QUOTE v1.2 invalid cases
                withExtraHomeBlock("{\"id\":\"h-quote\",\"type\":\"QUOTE\",\"span\":12,\"breakBefore\":false,\"text\":\"" + "q".repeat(501) + "\"}"),
                withExtraHomeBlock("{\"id\":\"h-quote\",\"type\":\"QUOTE\",\"span\":12,\"breakBefore\":false,\"subtitle\":\"" + "a".repeat(101) + "\"}"),
                withExtraHomeBlock("{\"id\":\"h-quote\",\"type\":\"QUOTE\",\"span\":12,\"breakBefore\":false,\"align\":\"RIGHT\"}"),
                withExtraHomeBlock("{\"id\":\"h-quote\",\"type\":\"QUOTE\",\"span\":12,\"breakBefore\":false,\"imageUrl\":\"https://example.com/a.png\"}"),
                // CALLOUT v1.2 invalid cases
                withExtraHomeBlock("{\"id\":\"h-callout\",\"type\":\"CALLOUT\",\"span\":12,\"breakBefore\":false,\"text\":\"" + "t".repeat(101) + "\"}"),
                withExtraHomeBlock("{\"id\":\"h-callout\",\"type\":\"CALLOUT\",\"span\":12,\"breakBefore\":false,\"subtitle\":\"" + "b".repeat(501) + "\"}"),
                withExtraHomeBlock("{\"id\":\"h-callout\",\"type\":\"CALLOUT\",\"span\":12,\"breakBefore\":false,\"align\":\"LEFT\"}"),
                // SPACER v1.2 invalid cases
                withExtraHomeBlock("{\"id\":\"h-spacer\",\"type\":\"SPACER\",\"span\":12,\"breakBefore\":false,\"spacerSize\":\"XL\"}"),
                withExtraHomeBlock("{\"id\":\"h-spacer\",\"type\":\"SPACER\",\"span\":12,\"breakBefore\":false,\"spacerSize\":null}"),
                withExtraHomeBlock("{\"id\":\"h-spacer\",\"type\":\"SPACER\",\"span\":12,\"breakBefore\":false,\"text\":\"no\"}"),
                // Disallowed v1.2 field injection on other block types
                withExtraHomeBlock("{\"id\":\"h-div\",\"type\":\"DIVIDER\",\"span\":12,\"breakBefore\":false,\"orientation\":\"VERTICAL\"}"),
                withExtraHomeBlock("{\"id\":\"h-div\",\"type\":\"DIVIDER\",\"span\":12,\"breakBefore\":false,\"spacerSize\":\"MD\"}")
        );
    }

    private static String withExtraHomeBlock(String blockJson) {
        return CONFIG.replace("\"home\":[", "\"home\":[" + blockJson + ",");
    }

    private static String nineLinks() {
        var links = new StringBuilder();
        for (int i = 0; i < 9; i++) {
            if (i > 0) {
                links.append(',');
            }
            links.append("{\"label\":\"Link ").append(i).append("\",\"url\":\"https://example.com/").append(i).append("\"}");
        }
        return links.toString();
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
