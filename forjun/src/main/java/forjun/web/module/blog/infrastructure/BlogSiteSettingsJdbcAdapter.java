package forjun.web.module.blog.infrastructure;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.ObjectReader;
import com.fasterxml.jackson.databind.ObjectWriter;
import forjun.web.module.blog.application.port.out.BlogSiteSettingsStore;
import forjun.web.module.blog.domain.BlogSiteConfig;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public class BlogSiteSettingsJdbcAdapter implements BlogSiteSettingsStore {

    private final JdbcTemplate jdbc;
    private final ObjectReader reader;
    private final ObjectWriter writer;

    public BlogSiteSettingsJdbcAdapter(JdbcTemplate jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        ObjectMapper json = mapper.copy().setSerializationInclusion(JsonInclude.Include.NON_NULL);
        this.reader = json.readerFor(BlogSiteConfig.class);
        this.writer = json.writerFor(BlogSiteConfig.class);
    }

    @Override
    public Optional<Settings> findOwned(long authorId) {
        return jdbc.query("""
                SELECT draft_config, published_config FROM blog_site_settings WHERE author_id = ?
                """, settingsMapper(), authorId).stream().findFirst();
    }

    @Override
    public Optional<BlogSiteConfig> findPublished(long authorId) {
        return jdbc.query("""
                SELECT published_config FROM blog_site_settings WHERE author_id = ? AND published_config IS NOT NULL
                """, (row, index) -> read(row.getString("published_config")), authorId).stream().findFirst();
    }

    @Override
    public Settings saveDraft(long authorId, BlogSiteConfig config) {
        return jdbc.queryForObject("""
                INSERT INTO blog_site_settings (author_id, draft_config)
                VALUES (?, CAST(? AS jsonb))
                ON CONFLICT (author_id) DO UPDATE SET draft_config = EXCLUDED.draft_config
                RETURNING draft_config, published_config
                """, settingsMapper(), authorId, write(config));
    }

    @Override
    public Settings publish(long authorId, BlogSiteConfig config) {
        String json = write(config);
        return jdbc.queryForObject("""
                INSERT INTO blog_site_settings (author_id, draft_config, published_config)
                VALUES (?, CAST(? AS jsonb), CAST(? AS jsonb))
                ON CONFLICT (author_id) DO UPDATE
                    SET draft_config = EXCLUDED.draft_config, published_config = EXCLUDED.published_config
                RETURNING draft_config, published_config
                """, settingsMapper(), authorId, json, json);
    }

    private RowMapper<Settings> settingsMapper() {
        return (row, index) -> new Settings(read(row.getString("draft_config")), read(row.getString("published_config")));
    }

    private BlogSiteConfig read(String json) {
        if (json == null) {
            return null;
        }
        try {
            return reader.readValue(json);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Stored blog site settings could not be decoded", ex);
        }
    }

    private String write(BlogSiteConfig config) {
        try {
            return writer.writeValueAsString(config);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Blog site settings could not be encoded", ex);
        }
    }
}
