package forjun.web.module.blog.infrastructure;

import forjun.web.module.blog.application.BlogPostList.Item;
import forjun.web.module.blog.application.port.out.BlogPostStore;
import forjun.web.module.blog.domain.BlogPost;
import forjun.web.module.blog.domain.BlogPostPreview;
import forjun.web.module.blog.domain.BlogStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.ZoneOffset;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Repository
@RequiredArgsConstructor
public class BlogPostJdbcAdapter implements BlogPostStore {

    private static final String POST_COLUMNS = "SELECT id, title, body_markdown, status, created_at, updated_at, published_at, category_id, thumbnail_url";
    private static final String OWNED = " FROM blog_post WHERE author_id = ?";
    private static final String DETAIL = POST_COLUMNS + OWNED + " AND id = ?";
    private static final String UPDATED_ORDER = " ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?";
    private static final String PUBLISHED = " AND status = 'PUBLISHED'";
    private static final RowMapper<Item> ITEM_MAPPER = (row, index) -> {
        String bodyMarkdown = row.getString("body_markdown");
        String storedThumbnail = row.getString("thumbnail_url");
        return new Item(row.getLong("id"), row.getString("title"), status(row),
                instant(row, "created_at"), instant(row, "updated_at"), instant(row, "published_at"),
                row.getObject("category_id", Long.class),
                BlogPostPreview.extractExcerpt(bodyMarkdown),
                BlogPostPreview.resolveThumbnailUrl(storedThumbnail, bodyMarkdown));
    };
    private static final RowMapper<BlogPost> POST_MAPPER = (row, index) -> new BlogPost(row.getLong("id"),
            row.getString("title"), row.getString("body_markdown"), status(row), instant(row, "created_at"),
            instant(row, "updated_at"), instant(row, "published_at"), row.getObject("category_id", Long.class),
            row.getString("thumbnail_url"));

    private final JdbcTemplate jdbc;

    @Override
    public List<Item> listOwned(long authorId, BlogStatus status, Long categoryId, long offset, int limit) {
        var args = new ArrayList<Object>();
        args.add(authorId);
        String statusFilter = "";
        if (status != null) {
            statusFilter = " AND status = ?";
            args.add(status.name());
        }
        return list(statusFilter, categoryId, offset, limit, UPDATED_ORDER, args);
    }

    @Override
    public List<Item> listPublished(long authorId, Long categoryId, long offset, int limit) {
        var args = new ArrayList<Object>();
        args.add(authorId);
        return list(PUBLISHED, categoryId, offset, limit,
                " ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?", args);
    }

    private List<Item> list(String statusFilter, Long categoryId, long offset, int limit,
                            String order, List<Object> args) {
        String categoryFilter = "";
        if (categoryId != null) {
            if (categoryId == 0) {
                categoryFilter = " AND category_id IS NULL";
            } else {
                categoryFilter = " AND category_id = ?";
                args.add(categoryId);
            }
        }
        args.add(limit);
        args.add(offset);
        return jdbc.query(POST_COLUMNS + OWNED + statusFilter + categoryFilter + order, ITEM_MAPPER, args.toArray());
    }

    @Override
    public Optional<BlogPost> findOwned(long authorId, long postId) {
        return find(DETAIL, authorId, postId);
    }

    @Override
    public Optional<BlogPost> lockOwned(long authorId, long postId) {
        return find(DETAIL + " FOR UPDATE", authorId, postId);
    }

    @Override
    public Optional<BlogPost> findPublished(long authorId, long postId) {
        return find(DETAIL + PUBLISHED, authorId, postId);
    }

    @Override
    public BlogPost insert(long authorId, BlogPost post) {
        return jdbc.queryForObject("""
                INSERT INTO blog_post (author_id, title, body_markdown, status, created_at, updated_at, published_at, category_id, thumbnail_url)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id, title, body_markdown, status, created_at, updated_at, published_at, category_id, thumbnail_url
                """, POST_MAPPER, authorId, post.title(), post.bodyMarkdown(), post.status().name(),
                databaseTime(post.createdAt()), databaseTime(post.updatedAt()), databaseTime(post.publishedAt()),
                post.categoryId(), post.thumbnailUrl());
    }

    @Override
    public void update(long authorId, BlogPost post) {
        jdbc.update("""
                UPDATE blog_post SET title = ?, body_markdown = ?, status = ?, updated_at = ?, published_at = ?, category_id = ?, thumbnail_url = ?
                WHERE author_id = ? AND id = ?
                """, post.title(), post.bodyMarkdown(), post.status().name(), databaseTime(post.updatedAt()),
                databaseTime(post.publishedAt()), post.categoryId(), post.thumbnailUrl(), authorId, post.id());
    }

    @Override
    public void delete(long authorId, long postId) {
        jdbc.update("DELETE FROM blog_post WHERE author_id = ? AND id = ?", authorId, postId);
    }

    private Optional<BlogPost> find(String query, long authorId, long postId) {
        return jdbc.query(query, POST_MAPPER, authorId, postId).stream().findFirst();
    }

    private static BlogStatus status(ResultSet row) throws SQLException {
        return BlogStatus.valueOf(row.getString("status"));
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        OffsetDateTime value = row.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    private static OffsetDateTime databaseTime(Instant value) {
        return value == null ? null : value.atOffset(ZoneOffset.UTC);
    }
}
