import { Alert, Box, Button, Skeleton, Stack, Typography } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAppSelector } from 'store/ReduxHooks';
import BlogMarkdown from '@domain/blog/components/BlogMarkdown';
import BlogDisplay, { BlogDisplayCategory } from '@domain/blog/components/BlogDisplay';
import { blogErrorStatus, useOwnerBlogCategories, useOwnerBlogPage, usePublicBlogCategories, usePublicBlogPage, usePublicBlogPost } from '@domain/blog/api/useBlogQueries';
import { usePublicBlogSiteSettings } from '@domain/blog/api/useBlogSiteSettings';
import { blogPageRequest, isBlogPostId, useBlogCategoryFilter, useBlogPageNumber } from '@domain/blog/hooks/useBlog';
import { blogStatusLabels, formatBlogDate } from '@domain/blog/blogPresentation';
import { BlogPagination } from '@pages/blog/BlogPagination';
import BlogReadingLayout from '@pages/blog/BlogReadingLayout';

function PostMetadata({ publishedAt, category, themed = false }: { publishedAt: string | null; category?: string; themed?: boolean }) {
  return (
    <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1} alignItems="baseline"
      sx={{ color: themed ? 'inherit' : 'text.secondary', opacity: themed ? 0.78 : 1 }}>
      {category && <Typography variant="body2" fontWeight={600}>{category}</Typography>}
      {category && publishedAt && <Box aria-hidden="true">·</Box>}
      {publishedAt && <Typography component="time" dateTime={publishedAt} variant="body2">{formatBlogDate(publishedAt)}</Typography>}
    </Stack>
  );
}

const ownerStatuses = ['PUBLISHED', 'DRAFT', 'PRIVATE'] as const;

function usePublishedBlogConfig(userId: string) {
  const settings = usePublicBlogSiteSettings(userId);
  const candidate = settings.isFetchedAfterMount && settings.isSuccess ? settings.data.publishedConfig : null;
  return {
    config: candidate?.version === 1 ? candidate : null,
    loading: settings.isLoading || (!settings.isFetchedAfterMount && settings.isFetching),
  };
}

function useDisplayCategories(userId: string, owner: boolean, categoryId: number | undefined, baseUrl: string, enabled: boolean) {
  const ownerQuery = useOwnerBlogCategories(userId, enabled && owner);
  const publicQuery = usePublicBlogCategories(userId, enabled && !owner);
  const query = owner ? ownerQuery : publicQuery;
  const active = query.isFetchedAfterMount && query.isSuccess ? query.data : [];
  const entries = [{ id: 'all', name: '전체 글' }, ...active, { id: 0, name: '미분류' }];
  const categories: BlogDisplayCategory[] = entries.map(({ id, name }) => {
    const [path, search] = baseUrl.split('?');
    const params = new URLSearchParams(search);
    params.delete('page');
    if (id === 'all') params.delete('categoryId');
    else params.set('categoryId', String(id));
    return {
      id, name, href: params.size ? `${path}?${params}` : path,
      selected: id === 'all' ? categoryId === undefined : id === categoryId,
    };
  });
  const categoryName = (id: number | null) => id === null ? '미분류' : active.find(category => category.id === id)?.name;
  return { categories, categoryName, query };
}

function CategoryRetry({ query }: { query: ReturnType<typeof usePublicBlogCategories> }) {
  if (!query.isFetchedAfterMount || !query.isError) return null;
  return (
    <Alert severity="warning" action={<Button color="inherit" disabled={query.isFetching} onClick={() => query.refetch()}>다시 시도</Button>}>
      카테고리를 불러오지 못했습니다.
    </Alert>
  );
}

export default function PublicBlog({ owner = false }: { owner?: boolean }) {
  const { userId: visitorUserId = '' } = useParams();
  const ownerUserId = useAppSelector(state => state.Auth.userId);
  const userId = owner ? ownerUserId : visitorUserId;
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const { page, setPage } = useBlogPageNumber();
  const { categoryId } = useBlogCategoryFilter();
  const status = ownerStatuses.find(item => item === params.get('status'));
  const restricted = owner && (status === 'DRAFT' || status === 'PRIVATE');
  const publicPosts = usePublicBlogPage(userId, blogPageRequest(page, undefined, categoryId), !restricted);
  const ownerPosts = useOwnerBlogPage(ownerUserId, blogPageRequest(page, status, categoryId), restricted);
  const posts = restricted ? ownerPosts : publicPosts;
  const entries = posts.isFetchedAfterMount && posts.isSuccess ? posts.data : undefined;
  const listUrl = `/web/${encodeURIComponent(userId)}/blog`;
  const { config, loading: settingsLoading } = usePublishedBlogConfig(userId);
  const loading = posts.isLoading || (!posts.isFetchedAfterMount && posts.isFetching);
  const ownerStatusUrl = (next: typeof ownerStatuses[number]) => {
    const nextParams = new URLSearchParams();
    if (next !== 'PUBLISHED') nextParams.set('status', next);
    if (categoryId !== undefined) nextParams.set('categoryId', String(categoryId));
    return nextParams.size ? `/forjun/blog?${nextParams}` : '/forjun/blog';
  };
  const categoryBaseUrl = owner ? ownerStatusUrl(status ?? 'PUBLISHED') : listUrl;
  const customCategories = useDisplayCategories(userId, owner, categoryId, categoryBaseUrl, Boolean(config));
  const blogTitle = `${userId}의 블로그`;
  const toolbar = (
    <>
          <Stack component="header" direction="row" justifyContent="space-between" alignItems="center" gap={1.5} useFlexGap flexWrap="wrap"
            sx={{ pb: { xs: 2, md: 3 }, borderBottom: 1, borderColor: 'divider' }}>
            <Typography component="h1" fontWeight={700}
              sx={{ fontSize: { xs: '1.85rem', md: '2.5rem' }, lineHeight: 1.15, letterSpacing: '-0.04em', minWidth: 0, overflowWrap: 'anywhere' }}>
              {owner ? '블로그' : blogTitle}
            </Typography>
            {owner && (
              <Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
                <Button component={Link} to="/forjun/blog/customize" variant="outlined" sx={{ minHeight: 40 }}>꾸미기</Button>
                <Button component={Link} to={`/forjun/blog/new${search}`} variant="contained" disableElevation sx={{ minHeight: 40 }}>글 쓰기</Button>
              </Stack>
            )}
          </Stack>
          {owner && (
            <Stack component="nav" aria-label="글 공개 상태" direction="row" gap={0.5} useFlexGap flexWrap="wrap">
              {ownerStatuses.map(item => (
                <Button key={item} component={Link} to={ownerStatusUrl(item)} size="small"
                  aria-current={(status ?? 'PUBLISHED') === item ? 'page' : undefined}
                  variant={(status ?? 'PUBLISHED') === item ? 'outlined' : 'text'} sx={{ minHeight: 40 }}>
                  {blogStatusLabels[item]}
                </Button>
              ))}
            </Stack>
          )}
    </>
  );
  const feed = (categoryName: (id: number | null) => string | undefined, themed = false) => (
    <Stack spacing={3}>
          {loading && <Skeleton height={160} variant="rounded" role="status" aria-label={restricted ? '글 목록 불러오는 중' : '공개 글 목록 불러오는 중'} />}
          {posts.isFetchedAfterMount && posts.isError && (
            <Alert severity="error" action={<Button color="inherit" disabled={posts.isFetching} onClick={() => posts.refetch()}>다시 시도</Button>}>
              {restricted ? '글 목록을 불러오지 못했습니다.' : '공개 글 목록을 불러오지 못했습니다.'}
            </Alert>
          )}
          {entries && (
            <>
              {!entries.items.length && (
                <Typography color={themed ? 'inherit' : 'text.secondary'} sx={{ py: 4 }}>
                  {page === 0 && !restricted ? '아직 공개된 글이 없습니다.' : '이 페이지에 표시할 글이 없습니다.'}
                </Typography>
              )}
              {!!entries.items.length && (
                <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
                  {entries.items.map(post => {
                    const editUrl = `/forjun/blog/${post.id}/edit${search}`;
                    const title = post.title.trim() || '제목 없는 글';
                    return (
                      <Box component="li" key={post.id} sx={{ py: { xs: 2, md: 2.5 }, borderBottom: 1, borderColor: 'divider', '&:first-of-type': { pt: 0 } }}>
                        <Stack component="article" direction="row" gap={1} justifyContent="space-between" alignItems="flex-start">
                          <Stack spacing={0.75} sx={{ minWidth: 0 }}>
                            <Typography component="h2" sx={{ fontSize: { xs: '1.125rem', md: '1.375rem' }, fontWeight: 700, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
                              <Box component={Link} to={restricted ? editUrl : `${listUrl}/${post.id}${search}`}
                                className={themed ? 'blog-display-link' : undefined}
                                sx={{ color: themed ? 'inherit' : 'text.primary', textDecoration: 'none', textUnderlineOffset: 4,
                                  '&:hover, &:focus-visible': { color: themed ? undefined : 'primary.main', textDecoration: 'underline' } }}>
                                {title}
                              </Box>
                            </Typography>
                            <PostMetadata category={categoryName(post.categoryId)} publishedAt={restricted ? post.updatedAt : post.publishedAt} themed={themed} />
                          </Stack>
                          {owner && <Button component={Link} to={editUrl} size="small" aria-label={`${title} 수정`} sx={{ flexShrink: 0, minHeight: 40 }}>수정</Button>}
                        </Stack>
                      </Box>
                    );
                  })}
                </Box>
              )}
              <BlogPagination page={page} hasNext={entries.hasNext} setPage={setPage} />
            </>
          )}
    </Stack>
  );
  if (settingsLoading) {
    return (
      <Stack spacing={3} sx={{ maxWidth: 1100, mx: 'auto', p: { xs: 2, sm: 4 } }}>
        {owner && toolbar}
        <Skeleton height={160} variant="rounded" role="status" aria-label="블로그 레이아웃 불러오는 중" />
      </Stack>
    );
  }
  if (config) {
    const ownerNeedsCategories = owner && !config.home.some(block => block.type === 'CATEGORIES');
    const usesSharedFeed = !owner && Boolean(entries && (entries.items.length || page === 0));
    return (
      <Stack component={owner ? 'section' : 'main'} spacing={2.5} sx={{ maxWidth: 1100, mx: 'auto', p: { xs: 2, sm: 4 } }}>
        {owner ? toolbar : <Typography component="h1" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}>{blogTitle}</Typography>}
        {ownerNeedsCategories && (
          <Stack component="nav" aria-label="블로그 카테고리" direction="row" useFlexGap flexWrap="wrap" gap={0.5}>
            {customCategories.categories.map(category => (
              <Button key={category.id} component={Link} to={category.href} size="small" aria-current={category.selected ? 'page' : undefined}>
                {category.name}
              </Button>
            ))}
          </Stack>
        )}
        <CategoryRetry query={customCategories.query} />
        <BlogDisplay config={config} page="home" userId={userId} blogTitle={blogTitle}
          categories={customCategories.categories}
          posts={entries?.items.map(entry => ({
            id: entry.id, title: entry.title, publishedAt: entry.publishedAt,
            category: customCategories.categoryName(entry.categoryId),
            href: `${listUrl}/${entry.id}${search}`,
          }))}
          postsContent={usesSharedFeed ? undefined : feed(customCategories.categoryName, true)}
          postsFooter={usesSharedFeed && entries ? <BlogPagination page={page} hasNext={entries.hasNext} setPage={setPage} /> : undefined} />
      </Stack>
    );
  }
  return (
    <BlogReadingLayout userId={userId} owner={owner} categoryId={categoryId}>
      {categoryName => (
        <Stack component={owner ? 'section' : 'main'} spacing={3}>
          {toolbar}
          {feed(categoryName)}
        </Stack>
      )}
    </BlogReadingLayout>
  );
}

export function PublicBlogPost() {
  const { userId = '', postId = '' } = useParams();
  const { search } = useLocation();
  const { categoryId } = useBlogCategoryFilter();
  const valid = Boolean(userId && isBlogPostId(postId));
  const post = usePublicBlogPost(userId, postId, valid);
  const listUrl = `/web/${encodeURIComponent(userId)}/blog${search}`;
  const { config, loading: settingsLoading } = usePublishedBlogConfig(userId);
  const loading = post.isLoading || (!post.isFetchedAfterMount && post.isFetching);
  const missing = !valid || (post.isFetchedAfterMount && blogErrorStatus(post.error) === 404);
  const activePost = post.isFetchedAfterMount && post.isSuccess ? post.data : undefined;
  const customCategories = useDisplayCategories(userId, false, categoryId, listUrl, Boolean(config && activePost));
  const showLatest = Boolean(activePost && config?.article.some(block => block.type === 'LATEST_POSTS'));
  const latest = usePublicBlogPage(userId, blogPageRequest(0), showLatest);
  const latestEntries = latest.isFetchedAfterMount && latest.isSuccess ? latest.data.items : [];
  let latestFeedback;
  if (latest.isLoading || (!latest.isFetchedAfterMount && latest.isFetching)) {
    latestFeedback = <Skeleton height={100} role="status" aria-label="최근 글 불러오는 중" />;
  } else if (latest.isFetchedAfterMount && latest.isError) {
    latestFeedback = (
      <Alert severity="error" action={<Button color="inherit" disabled={latest.isFetching} onClick={() => latest.refetch()}>다시 시도</Button>}>
        최근 글을 불러오지 못했습니다.
      </Alert>
    );
  }
  if (activePost && settingsLoading) {
    return <Skeleton height={240} variant="rounded" role="status" aria-label="블로그 레이아웃 불러오는 중" sx={{ maxWidth: 1000, mx: 'auto', mt: 4 }} />;
  }
  if (activePost && config) {
    return (
      <Stack component="main" spacing={1.5} sx={{ maxWidth: 1100, mx: 'auto', p: { xs: 2, sm: 4 } }}>
        {config.article.some(block => block.type === 'CATEGORIES') && <CategoryRetry query={customCategories.query} />}
        <BlogDisplay config={config} page="article" userId={userId} blogTitle={`${userId}의 블로그`}
          categories={customCategories.categories}
          posts={latestEntries.map(entry => ({
            id: entry.id, title: entry.title, publishedAt: entry.publishedAt,
            href: `/web/${encodeURIComponent(userId)}/blog/${entry.id}${search}`,
          }))}
          postsContent={latestFeedback}
          article={{
            ...activePost, backHref: listUrl, category: customCategories.categoryName(activePost.categoryId),
          }} />
      </Stack>
    );
  }
  return (
    <BlogReadingLayout userId={userId} categoryId={categoryId}>
      {categoryName => (
        <Stack component="main" spacing={2}>
          <Button component={Link} to={listUrl} startIcon={<ArrowBackRounded />} sx={{ alignSelf: 'flex-start' }}>글 목록</Button>
          {loading && <Skeleton height={240} variant="rounded" role="status" aria-label="공개 글 불러오는 중" />}
          {missing && <Alert severity="info">공개 글을 찾을 수 없습니다.</Alert>}
          {post.isFetchedAfterMount && post.isError && !missing && (
            <Alert severity="error" action={<Button disabled={post.isFetching} color="inherit" onClick={() => post.refetch()}>다시 시도</Button>}>
              공개 글을 불러오지 못했습니다.
            </Alert>
          )}
          {activePost && (
            <Stack component="article" spacing={{ xs: 3, md: 4 }} sx={{ maxWidth: '76ch' }}>
              <Stack component="header" spacing={1.5} sx={{ overflowWrap: 'anywhere', pb: { xs: 2.5, md: 3 }, borderBottom: 1, borderColor: 'divider' }}>
                <Typography component="h1" fontWeight={700}
                  sx={{ fontSize: { xs: '1.85rem', md: '2.75rem' }, lineHeight: 1.18, letterSpacing: '-0.035em' }}>
                  {activePost.title}
                </Typography>
                <PostMetadata category={categoryName(activePost.categoryId)} publishedAt={activePost.publishedAt} />
              </Stack>
              <Box sx={{ '& .toastui-editor-contents': { fontSize: '1rem', lineHeight: 1.8, color: 'text.primary' } }}>
                <BlogMarkdown value={activePost.bodyMarkdown} />
              </Box>
            </Stack>
          )}
        </Stack>
      )}
    </BlogReadingLayout>
  );
}
