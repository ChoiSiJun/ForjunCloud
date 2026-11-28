package forjun.web.module.blog.application.port.out;

import forjun.web.module.blog.domain.BlogCategory;

import java.util.List;
import java.util.Optional;

public interface BlogCategoryStore {

    void lockAuthor(long authorId);

    List<BlogCategory> listOwned(long authorId);

    List<BlogCategory> listPublished(long authorId);

    boolean existsOwned(long authorId, long categoryId);

    boolean nameExists(long authorId, String name, long exceptId);

    BlogCategory insert(long authorId, String name);

    Optional<BlogCategory> rename(long authorId, long categoryId, String name);

    void reorder(long authorId, List<Long> categoryIds);

    boolean delete(long authorId, long categoryId);
}
