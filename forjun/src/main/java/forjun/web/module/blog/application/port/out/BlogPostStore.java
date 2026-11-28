package forjun.web.module.blog.application.port.out;

import forjun.web.module.blog.application.BlogPostList.Item;
import forjun.web.module.blog.domain.BlogPost;
import forjun.web.module.blog.domain.BlogStatus;

import java.util.List;
import java.util.Optional;

public interface BlogPostStore {

    List<Item> listOwned(long authorId, BlogStatus status, Long categoryId, long offset, int limit);

    List<Item> listPublished(long authorId, Long categoryId, long offset, int limit);

    Optional<BlogPost> findOwned(long authorId, long postId);

    Optional<BlogPost> lockOwned(long authorId, long postId);

    Optional<BlogPost> findPublished(long authorId, long postId);

    BlogPost insert(long authorId, BlogPost post);

    void update(long authorId, BlogPost post);

    void delete(long authorId, long postId);
}
