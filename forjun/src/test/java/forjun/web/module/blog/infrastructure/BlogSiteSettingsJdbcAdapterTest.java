package forjun.web.module.blog.infrastructure;

import com.fasterxml.jackson.databind.ObjectMapper;
import forjun.web.module.blog.application.port.out.BlogSiteSettingsStore.Settings;
import forjun.web.module.blog.domain.BlogSiteConfig;
import forjun.web.module.blog.domain.BlogSiteConfig.Align;
import forjun.web.module.blog.domain.BlogSiteConfig.Block;
import forjun.web.module.blog.domain.BlogSiteConfig.BlockType;
import forjun.web.module.blog.domain.BlogSiteConfig.Font;
import forjun.web.module.blog.domain.BlogSiteConfig.LinkItem;
import forjun.web.module.blog.domain.BlogSiteConfig.Mood;
import forjun.web.module.blog.domain.BlogSiteConfig.Orientation;
import forjun.web.module.blog.domain.BlogSiteConfig.PostsLayout;
import forjun.web.module.blog.domain.BlogSiteConfig.SpacerSize;
import forjun.web.module.blog.domain.BlogSiteConfig.Theme;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class BlogSiteSettingsJdbcAdapterTest {

    private static final String LEGACY_V1_JSON = """
            {"version":1,"theme":{"background":"#FFFFFF","accent":"#335C50","font":"SANS"},
             "home":[{"id":"h-intro","type":"INTRO","span":12,"breakBefore":false,"text":"Hello"},
                     {"id":"h-latest","type":"LATEST_POSTS","span":12,"breakBefore":true}],
             "article":[{"id":"a-head","type":"ARTICLE_HEADER","span":12,"breakBefore":false},
                        {"id":"a-body","type":"ARTICLE_BODY","span":12,"breakBefore":false}]}
            """;

    @Test
    @SuppressWarnings("unchecked")
    void readsLegacyV1JsonbWithoutOptionalV11Fields() throws Exception {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        BlogSiteSettingsJdbcAdapter adapter = new BlogSiteSettingsJdbcAdapter(jdbc, new ObjectMapper());
        when(jdbc.query(anyString(), any(RowMapper.class), eq(7L))).thenAnswer(invocation -> {
            RowMapper<Settings> mapper = invocation.getArgument(1);
            ResultSet rs = mock(ResultSet.class);
            when(rs.getString("draft_config")).thenReturn(LEGACY_V1_JSON);
            when(rs.getString("published_config")).thenReturn(LEGACY_V1_JSON);
            return List.of(mapper.mapRow(rs, 0));
        });

        Optional<Settings> loaded = adapter.findOwned(7L);

        assertThat(loaded).isPresent();
        BlogSiteConfig draft = loaded.get().draftConfig();
        assertThat(draft.theme()).isEqualTo(new Theme("#FFFFFF", "#335C50", Font.SANS, null));
        assertThat(draft.home()).hasSize(2);
        assertThat(draft.home().get(0).text()).isEqualTo("Hello");
        assertThat(draft.home().get(0).subtitle()).isNull();
        assertThat(draft.home().get(0).imageUrl()).isNull();
        assertThat(draft.home().get(0).align()).isNull();
        assertThat(draft.home().get(1).layout()).isNull();
        assertThat(draft.home().get(1).orientation()).isNull();
        assertThat(draft.home().get(1).spacerSize()).isNull();
        assertThat(draft.home().get(1).links()).isNull();
    }

    @Test
    @SuppressWarnings("unchecked")
    void writesAndReadsV12ConfigOmittingNullFields() throws Exception {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        BlogSiteSettingsJdbcAdapter adapter = new BlogSiteSettingsJdbcAdapter(jdbc, new ObjectMapper());
        BlogSiteConfig v12 = new BlogSiteConfig(
                1,
                new Theme("#FAF6F1", "#C26D4A", Font.SERIF, Mood.COZY),
                List.of(
                        new Block("h-intro", BlockType.INTRO, 12, false, "Welcome", "Notes",
                                "/api/files/download/banner.png", Align.CENTER, null, null, null, null, null),
                        new Block("h-cat", BlockType.CATEGORIES, 3, true, null, null, null, null,
                                null, Orientation.VERTICAL, null, null, null),
                        new Block("h-latest", BlockType.LATEST_POSTS, 9, false, null, null, null, null,
                                PostsLayout.GRID, null, null, null, null),
                        new Block("h-profile", BlockType.PROFILE, 4, false, "Forjun", "Builder",
                                "https://example.com/me.png", Align.LEFT, null, null, null, null, null),
                        new Block("h-links", BlockType.LINKS, 4, false, "Links", null, null, null, null, null, null, null,
                                List.of(new LinkItem("GitHub", "https://github.com/forjun"))),
                        new Block("h-img", BlockType.IMAGE, 4, false, "Desk", null,
                                "/api/files/download/desk.png", Align.CENTER, null, null, null, null, null),
                        new Block("h-quote", BlockType.QUOTE, 6, true, "Stay simple", "Author",
                                null, Align.LEFT, null, null, null, null, null),
                        new Block("h-callout", BlockType.CALLOUT, 6, false, "Tip", "Read daily",
                                null, null, null, null, null, null, null),
                        new Block("h-spacer", BlockType.SPACER, 12, false, null, null,
                                null, null, null, null, SpacerSize.LG, null, null)
                ),
                List.of(
                        new Block("a-head", BlockType.ARTICLE_HEADER, 12, false, null, null, null, null, null, null, null, null, null),
                        new Block("a-body", BlockType.ARTICLE_BODY, 12, false, null, null, null, null, null, null, null, null, null)
                )
        );

        ArgumentCaptor<String> jsonCaptor = ArgumentCaptor.forClass(String.class);
        when(jdbc.queryForObject(anyString(), any(RowMapper.class), eq(9L), jsonCaptor.capture()))
                .thenAnswer(invocation -> {
                    RowMapper<Settings> mapper = invocation.getArgument(1);
                    String written = invocation.getArgument(3);
                    ResultSet rs = mock(ResultSet.class);
                    when(rs.getString("draft_config")).thenReturn(written);
                    when(rs.getString("published_config")).thenReturn(null);
                    return mapper.mapRow(rs, 0);
                });

        Settings saved = adapter.saveDraft(9L, v12);

        String writtenJson = jsonCaptor.getValue();
        assertThat(writtenJson).contains("\"mood\":\"COZY\"");
        assertThat(writtenJson).contains("\"layout\":\"GRID\"");
        assertThat(writtenJson).contains("\"orientation\":\"VERTICAL\"");
        assertThat(writtenJson).contains("\"spacerSize\":\"LG\"");
        assertThat(writtenJson).contains("\"type\":\"PROFILE\"");
        assertThat(writtenJson).contains("\"type\":\"LINKS\"");
        assertThat(writtenJson).contains("\"type\":\"IMAGE\"");
        assertThat(writtenJson).contains("\"type\":\"QUOTE\"");
        assertThat(writtenJson).contains("\"type\":\"CALLOUT\"");
        assertThat(writtenJson).contains("\"type\":\"SPACER\"");
        assertThat(writtenJson).doesNotContain("\"postId\":null");
        assertThat(writtenJson).doesNotContain("\"links\":null");
        assertThat(writtenJson).doesNotContain("\"orientation\":null");
        assertThat(writtenJson).doesNotContain("\"spacerSize\":null");
        assertThat(saved.draftConfig()).isEqualTo(v12);
        assertThat(saved.publishedConfig()).isNull();
    }
}
