package forjun.web.module.blog.infrastructure;

import forjun.web.module.blog.application.port.out.BlogCategoryStore;
import forjun.web.module.blog.domain.BlogCategory;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Repository
@RequiredArgsConstructor
public class BlogCategoryJdbcAdapter implements BlogCategoryStore {

    private static final RowMapper<BlogCategory> CATEGORY = (row, index) ->
            new BlogCategory(row.getLong("id"), row.getString("name"), row.getInt("sort_order"));
    private final JdbcTemplate jdbc;

    @Override
    public void lockAuthor(long authorId) {
        jdbc.query("SELECT pg_advisory_xact_lock(hashtextextended('blog-category:' || CAST(? AS text), 0))",
                row -> {}, authorId);
    }

    @Override
    public List<BlogCategory> listOwned(long authorId) {
        return jdbc.query("""
                SELECT id, name, sort_order FROM blog_category
                WHERE author_id = ? ORDER BY sort_order, id
                """, CATEGORY, authorId);
    }

    @Override
    public List<BlogCategory> listPublished(long authorId) {
        return jdbc.query("""
                SELECT c.id, c.name, c.sort_order FROM blog_category c
                WHERE c.author_id = ? AND EXISTS (
                    SELECT 1 FROM blog_post p
                    WHERE p.author_id = c.author_id AND p.category_id = c.id AND p.status = 'PUBLISHED'
                )
                ORDER BY c.sort_order, c.id
                """, CATEGORY, authorId);
    }

    @Override
    public boolean existsOwned(long authorId, long categoryId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM blog_category WHERE author_id = ? AND id = ?)
                """, Boolean.class, authorId, categoryId));
    }

    @Override
    public boolean nameExists(long authorId, String name, long exceptId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM blog_category WHERE author_id = ? AND name = ? AND id <> ?)
                """, Boolean.class, authorId, name, exceptId));
    }

    @Override
    public BlogCategory insert(long authorId, String name) {
        return jdbc.queryForObject("""
                INSERT INTO blog_category (author_id, name, sort_order)
                VALUES (?, ?, (SELECT COALESCE(MAX(sort_order) + 1, 0) FROM blog_category WHERE author_id = ?))
                RETURNING id, name, sort_order
                """, CATEGORY, authorId, name, authorId);
    }

    @Override
    public Optional<BlogCategory> rename(long authorId, long categoryId, String name) {
        return jdbc.query("""
                UPDATE blog_category SET name = ? WHERE author_id = ? AND id = ?
                RETURNING id, name, sort_order
                """, CATEGORY, name, authorId, categoryId).stream().findFirst();
    }

    @Override
    public void reorder(long authorId, List<Long> categoryIds) {
        List<Object[]> updates = new ArrayList<>(categoryIds.size());
        for (int index = 0; index < categoryIds.size(); index++) {
            updates.add(new Object[]{index, authorId, categoryIds.get(index)});
        }
        jdbc.batchUpdate("UPDATE blog_category SET sort_order = ? WHERE author_id = ? AND id = ?", updates);
    }

    @Override
    public boolean delete(long authorId, long categoryId) {
        return jdbc.update("DELETE FROM blog_category WHERE author_id = ? AND id = ?", authorId, categoryId) > 0;
    }
}
