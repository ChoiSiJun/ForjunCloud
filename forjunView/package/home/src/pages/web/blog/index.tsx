import { Alert, Box, Button, Chip, Paper, Skeleton, Stack, Typography } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import CreateRounded from '@mui/icons-material/CreateRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAppSelector } from 'store/ReduxHooks';
import { BlogStatus } from '@domain/blog/api/blogApi';
import BlogMarkdown from '@domain/blog/components/BlogMarkdown';
import BlogDisplay, { BlogDisplayCategory, BlogVisitorHeader } from '@domain/blog/components/BlogDisplay';
import { blogErrorStatus, useOwnerBlogCategories, useOwnerBlogPage, usePublicBlogCategories, usePublicBlogPage, usePublicBlogPost } from '@domain/blog/api/useBlogQueries';
import { usePublicBlogSiteSettings } from '@domain/blog/api/useBlogSiteSettings';
import { blogPageRequest, isBlogPostId, useBlogCategoryFilter, useBlogPageNumber } from '@domain/blog/hooks/useBlog';
import { blogStatusLabels, formatBlogDate, isAllowedBlogImageUrl, resolveBlogImageSrc } from '@domain/blog/blogPresentation';
import { BlogPagination } from '@pages/blog/BlogPagination';
import BlogReadingLayout from '@pages/blog/BlogReadingLayout';

const ownerStatuses: readonly BlogStatus[] = ['PUBLISHED', 'DRAFT', 'PRIVATE'];

const statusChipStyles: Record<BlogStatus, { bgcolor: string; color: string }> = {
  PUBLISHED: { bgcolor: '#EAF3EE', color: '#2C5945' },
  DRAFT: { bgcolor: '#FDF3E3', color: '#8C5A1B' },
  PRIVATE: { bgcolor: '#F1EFEA', color: '#5C554C' },
};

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

function usePublishedBlogConfig(userId: string) {
  const settings = usePublicBlogSiteSettings(userId);
  const candidate = settings.isFetchedAfterMount && settings.isSuccess ? settings.data.publishedConfig : null;
  return {
    config: candidate?.version === 1 ? candidate : null,
    loading: settings.isLoading || (!settings.isFetchedAfterMount && settings.isFetching),
  };
}

function useVisitorDisplayCategories(userId: string, categoryId: number | undefined, baseUrl: string, enabled: boolean) {
  const query = usePublicBlogCategories(userId, enabled);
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
  const categoryName = (id: number | null) => (id === null ? '미분류' : active.find(category => category.id === id)?.name);
  return { categories, categoryName, query };
}

function CategoryRetry({ query }: { query: ReturnType<typeof usePublicBlogCategories> }) {
  if (!query.isFetchedAfterMount || !query.isError) return null;
  return (
    <Alert severity="warning" action={<Button color="inherit" disabled={query.isFetching} onClick={() => query.refetch()}>다시 시도</Button>}>
      주제 목록을 불러오지 못했습니다.
    </Alert>
  );
}

function OwnerBlogHome() {
  const ownerUserId = useAppSelector(state => state.Auth.userId);
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const { page, setPage } = useBlogPageNumber();
  const { categoryId } = useBlogCategoryFilter();
  const activeStatus = ownerStatuses.find(item => item === params.get('status')) ?? 'PUBLISHED';

  const posts = useOwnerBlogPage(ownerUserId, blogPageRequest(page, activeStatus, categoryId), true);
  const categoriesQuery = useOwnerBlogCategories(ownerUserId, true);
  const entries = posts.isFetchedAfterMount && posts.isSuccess ? posts.data : undefined;
  const loading = posts.isLoading || (!posts.isFetchedAfterMount && posts.isFetching);

  const activeCategories = categoriesQuery.isFetchedAfterMount && categoriesQuery.isSuccess ? categoriesQuery.data : [];
  const categoryPills = [
    { id: undefined as number | undefined, name: '전체' },
    ...activeCategories.map(category => ({ id: category.id as number | undefined, name: category.name })),
    { id: 0 as number | undefined, name: '주제 없음' },
  ];

  const categoryName = (id: number | null) => (
    id === null ? '주제 없음' : (activeCategories.find(category => category.id === id)?.name ?? '주제 없음')
  );

  const buildOwnerUrl = (nextStatus: BlogStatus, nextCategoryId: number | undefined) => {
    const nextParams = new URLSearchParams();
    if (nextStatus !== 'PUBLISHED') nextParams.set('status', nextStatus);
    if (nextCategoryId !== undefined) nextParams.set('categoryId', String(nextCategoryId));
    return nextParams.size ? `/forjun/blog?${nextParams}` : '/forjun/blog';
  };

  const visitorBlogUrl = `/web/${encodeURIComponent(ownerUserId)}/blog`;
  const newPostUrl = `/forjun/blog/new${search}`;

  return (
    <Box component="section" sx={{
      bgcolor: '#FAF8F5',
      minHeight: 'calc(100vh - 64px)',
      py: { xs: 3, md: 5 },
      px: { xs: 2, sm: 3, md: 4 },
    }}>
      <Stack spacing={3.5} sx={{ maxWidth: 880, mx: 'auto' }}>
        <Stack component="header" direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'flex-end' }} gap={2}>
          <Box>
            <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 600, letterSpacing: '0.06em', display: 'block', mb: 0.5 }}>
              나의 작은 기록장
            </Typography>
            <Typography component="h1" sx={{ fontSize: { xs: '1.75rem', sm: '2.15rem' }, fontWeight: 800, color: '#23201C', letterSpacing: '-0.03em', lineHeight: 1.2 }}>
              내 블로그
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <Button
              component={Link}
              to={visitorBlogUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="outlined"
              endIcon={<OpenInNewRounded sx={{ fontSize: 16 }} />}
              sx={{
                borderRadius: 999,
                px: 2,
                minHeight: 40,
                textTransform: 'none',
                borderColor: '#DCD4C9',
                color: '#3A352F',
                bgcolor: '#FFFFFF',
                '&:hover': { borderColor: '#B8ADA0', bgcolor: '#F5F1EB' },
              }}
            >
              방문자 화면 보기
            </Button>
            <Button
              component={Link}
              to="/forjun/blog/customize"
              variant="outlined"
              startIcon={<PaletteOutlined sx={{ fontSize: 18 }} />}
              sx={{
                borderRadius: 999,
                px: 2,
                minHeight: 40,
                textTransform: 'none',
                borderColor: '#DCD4C9',
                color: '#3A352F',
                bgcolor: '#FFFFFF',
                '&:hover': { borderColor: '#B8ADA0', bgcolor: '#F5F1EB' },
              }}
            >
              블로그 꾸미기
            </Button>
          </Stack>
        </Stack>

        <Paper
          component={Link}
          to={newPostUrl}
          elevation={0}
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'flex-start', sm: 'center' },
            justifyContent: 'space-between',
            gap: 2,
            p: { xs: 2.5, sm: 3 },
            borderRadius: 4,
            bgcolor: '#FFFFFF',
            border: '1px solid #EAE4DC',
            textDecoration: 'none',
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease',
            '&:hover': {
              borderColor: '#C8BFAF',
              boxShadow: '0 8px 24px rgba(35, 32, 28, 0.06)',
              transform: 'translateY(-1px)',
            },
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#23201C', fontSize: { xs: '1.08rem', sm: '1.2rem' }, mb: 0.5 }}>
              오늘 어떤 이야기를 남겨볼까요?
            </Typography>
            <Typography variant="body2" sx={{ color: '#6F675E', lineHeight: 1.6 }}>
              소소한 일상, 사진 한 장, 떠오른 생각 무엇이든 편하게 기록해 보세요.
            </Typography>
          </Box>
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.75}
            sx={{
              flexShrink: 0,
              px: 2.5,
              py: 1.25,
              borderRadius: 999,
              bgcolor: '#3D5A4C',
              color: '#FFFFFF',
              fontWeight: 600,
              fontSize: '0.925rem',
            }}
          >
            <CreateRounded sx={{ fontSize: 18 }} />
            <span>글 쓰기</span>
          </Stack>
        </Paper>

        <Stack spacing={2}>
          <Stack
            component="nav"
            aria-label="글 공개 상태"
            direction="row"
            spacing={1}
            sx={{ borderBottom: '1px solid #E5DFD6' }}
          >
            {ownerStatuses.map(item => {
              const selected = activeStatus === item;
              return (
                <Box
                  key={item}
                  component={Link}
                  to={buildOwnerUrl(item, categoryId)}
                  aria-current={selected ? 'page' : undefined}
                  sx={{
                    position: 'relative',
                    px: 1.5,
                    py: 1.25,
                    textDecoration: 'none',
                    fontSize: '0.95rem',
                    fontWeight: selected ? 700 : 500,
                    color: selected ? '#23201C' : '#7D7469',
                    transition: 'color 0.15s ease',
                    '&:hover': { color: '#23201C' },
                    '&::after': selected ? {
                      content: '""',
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: -1,
                      height: 2.5,
                      borderRadius: 2,
                      bgcolor: '#23201C',
                    } : undefined,
                  }}
                >
                  {blogStatusLabels[item]}
                </Box>
              );
            })}
          </Stack>

          <Stack
            component="nav"
            aria-label="블로그 주제"
            direction="row"
            spacing={1}
            sx={{
              overflowX: 'auto',
              pb: 0.5,
              scrollbarWidth: 'none',
              '&::-webkit-scrollbar': { display: 'none' },
            }}
          >
            {categoryPills.map(({ id, name }) => {
              const selected = categoryId === id;
              return (
                <Button
                  key={id ?? 'all'}
                  component={Link}
                  to={buildOwnerUrl(activeStatus, id)}
                  aria-current={selected ? 'page' : undefined}
                  size="small"
                  sx={{
                    flexShrink: 0,
                    borderRadius: 999,
                    px: 2,
                    minHeight: 34,
                    fontSize: '0.85rem',
                    fontWeight: selected ? 700 : 500,
                    textTransform: 'none',
                    bgcolor: selected ? '#23201C' : '#EFECE6',
                    color: selected ? '#FFFFFF' : '#4E473F',
                    '&:hover': {
                      bgcolor: selected ? '#38332D' : '#E5DFD5',
                    },
                  }}
                >
                  {name}
                </Button>
              );
            })}
          </Stack>

          {(categoriesQuery.isLoading || (!categoriesQuery.isFetchedAfterMount && categoriesQuery.isFetching)) && (
            <Skeleton height={32} width={220} variant="rounded" role="status" aria-label="주제 목록 불러오는 중" />
          )}
          <CategoryRetry query={categoriesQuery} />
        </Stack>

        <Paper elevation={0} sx={{ bgcolor: '#FFFFFF', border: '1px solid #EAE4DC', borderRadius: 4, overflow: 'hidden' }}>
          {loading && (
            <Stack spacing={2.5} sx={{ p: { xs: 2.5, sm: 3.5 } }} role="status" aria-label="글 목록 불러오는 중">
              {[0, 1, 2].map(index => (
                <Stack key={index} direction="row" spacing={2} alignItems="center">
                  <Stack spacing={1} sx={{ flex: 1 }}>
                    <Skeleton width="35%" height={20} />
                    <Skeleton width="72%" height={28} />
                    <Skeleton width="90%" height={20} />
                  </Stack>
                  <Skeleton variant="rounded" width={96} height={84} sx={{ borderRadius: 2.5, flexShrink: 0 }} />
                </Stack>
              ))}
            </Stack>
          )}

          {posts.isFetchedAfterMount && posts.isError && (
            <Box sx={{ p: 3 }}>
              <Alert severity="error" action={<Button color="inherit" disabled={posts.isFetching} onClick={() => posts.refetch()}>다시 시도</Button>}>
                글 목록을 불러오지 못했습니다.
              </Alert>
            </Box>
          )}

          {entries && !entries.items.length && (
            <Stack spacing={1.5} alignItems="center" textAlign="center" sx={{ py: { xs: 6, sm: 8 }, px: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#23201C' }}>
                {page === 0 ? '아직 이곳에 담긴 글이 없어요' : '이 페이지에 표시할 글이 없어요'}
              </Typography>
              <Typography variant="body2" sx={{ color: '#6F675E', maxWidth: 360, lineHeight: 1.65 }}>
                {page === 0
                  ? '가벼운 한 줄이나 오늘 찍은 사진으로 첫 이야기를 시작해 보세요.'
                  : '이전 페이지로 돌아가 작성한 글을 확인해 보세요.'}
              </Typography>
              {page === 0 && (
                <Button
                  component={Link}
                  to={newPostUrl}
                  variant="contained"
                  disableElevation
                  startIcon={<CreateRounded sx={{ fontSize: 18 }} />}
                  sx={{
                    mt: 1,
                    borderRadius: 999,
                    px: 3,
                    minHeight: 42,
                    bgcolor: '#3D5A4C',
                    textTransform: 'none',
                    '&:hover': { bgcolor: '#2F473B' },
                  }}
                >
                  첫 글 쓰기
                </Button>
              )}
            </Stack>
          )}

          {entries && !!entries.items.length && (
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {entries.items.map(post => {
                const editUrl = `/forjun/blog/${post.id}/edit${search}`;
                const publicUrl = `${visitorBlogUrl}/${post.id}${search}`;
                const title = post.title.trim() || '제목 없는 글';
                const displayDate = post.status === 'PUBLISHED' ? (post.publishedAt ?? post.updatedAt) : post.updatedAt;
                const hasThumb = isAllowedBlogImageUrl(post.thumbnailUrl);
                const chipTone = statusChipStyles[post.status];

                return (
                  <Box
                    component="li"
                    key={post.id}
                    sx={{
                      px: { xs: 2.5, sm: 3.5 },
                      py: { xs: 2.5, sm: 3 },
                      borderBottom: '1px solid #EFEAE2',
                      transition: 'background-color 0.15s ease',
                      '&:last-of-type': { borderBottom: 'none' },
                      '&:hover': { bgcolor: '#FCFBF9' },
                    }}
                  >
                    <Stack component="article" direction="row" spacing={{ xs: 2, sm: 3 }} justifyContent="space-between" alignItems="flex-start">
                      <Stack spacing={1} sx={{ minWidth: 0, flex: 1 }}>
                        <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                          <Typography variant="caption" sx={{ fontWeight: 700, color: '#3D5A4C', fontSize: '0.8rem' }}>
                            {categoryName(post.categoryId)}
                          </Typography>
                          {displayDate && (
                            <>
                              <Box aria-hidden="true" sx={{ color: '#C5BCB0', fontSize: '0.75rem' }}>·</Box>
                              <Typography component="time" dateTime={displayDate} variant="caption" sx={{ color: '#8A7F73', fontSize: '0.8rem' }}>
                                {formatBlogDate(displayDate)}
                              </Typography>
                            </>
                          )}
                          <Chip
                            size="small"
                            label={blogStatusLabels[post.status]}
                            sx={{
                              height: 22,
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              bgcolor: chipTone.bgcolor,
                              color: chipTone.color,
                              '& .MuiChip-label': { px: 1 },
                            }}
                          />
                        </Stack>

                        <Typography
                          component="h2"
                          sx={{
                            fontSize: { xs: '1.1rem', sm: '1.28rem' },
                            fontWeight: 700,
                            lineHeight: 1.38,
                            letterSpacing: '-0.02em',
                            overflowWrap: 'anywhere',
                          }}
                        >
                          <Box
                            component={Link}
                            to={post.status === 'PUBLISHED' ? publicUrl : editUrl}
                            sx={{
                              color: '#23201C',
                              textDecoration: 'none',
                              '&:hover, &:focus-visible': { color: '#3D5A4C', textDecoration: 'underline', textUnderlineOffset: 4 },
                            }}
                          >
                            {title}
                          </Box>
                        </Typography>

                        {post.excerpt && (
                          <Typography
                            variant="body2"
                            sx={{
                              color: '#6F675E',
                              lineHeight: 1.65,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {post.excerpt}
                          </Typography>
                        )}

                        <Stack direction="row" spacing={1.5} sx={{ pt: 0.5 }}>
                          {post.status === 'PUBLISHED' && (
                            <Button
                              component={Link}
                              to={publicUrl}
                              size="small"
                              sx={{
                                minWidth: 0,
                                px: 1,
                                py: 0.25,
                                fontSize: '0.82rem',
                                fontWeight: 600,
                                color: '#6F675E',
                                '&:hover': { color: '#23201C', bgcolor: '#F3EFEA' },
                              }}
                            >
                              읽어보기
                            </Button>
                          )}
                          <Button
                            component={Link}
                            to={editUrl}
                            size="small"
                            aria-label={`${title} 수정하기`}
                            sx={{
                              minWidth: 0,
                              px: 1,
                              py: 0.25,
                              fontSize: '0.82rem',
                              fontWeight: 600,
                              color: '#3D5A4C',
                              '&:hover': { bgcolor: '#EEF3F0' },
                            }}
                          >
                            수정하기
                          </Button>
                        </Stack>
                      </Stack>

                      {hasThumb && (
                        <Box
                          component="img"
                          src={resolveBlogImageSrc(post.thumbnailUrl)}
                          alt=""
                          loading="lazy"
                          sx={{
                            width: { xs: 88, sm: 112 },
                            height: { xs: 88, sm: 86 },
                            borderRadius: 2.5,
                            objectFit: 'cover',
                            flexShrink: 0,
                            display: 'block',
                            border: '1px solid #EFEAE2',
                          }}
                        />
                      )}
                    </Stack>
                  </Box>
                );
              })}
            </Box>
          )}
        </Paper>

        {entries && <BlogPagination page={page} hasNext={entries.hasNext} setPage={setPage} />}
      </Stack>
    </Box>
  );
}

function VisitorBlog() {
  const { userId = '' } = useParams();
  const { search } = useLocation();
  const { page, setPage } = useBlogPageNumber();
  const { categoryId } = useBlogCategoryFilter();
  const posts = usePublicBlogPage(userId, blogPageRequest(page, undefined, categoryId), true);
  const entries = posts.isFetchedAfterMount && posts.isSuccess ? posts.data : undefined;
  const listUrl = `/web/${encodeURIComponent(userId)}/blog`;
  const { config, loading: settingsLoading } = usePublishedBlogConfig(userId);
  const loading = posts.isLoading || (!posts.isFetchedAfterMount && posts.isFetching);
  const customCategories = useVisitorDisplayCategories(userId, categoryId, listUrl, Boolean(config));
  const blogTitle = `${userId}의 블로그`;

  const feed = (categoryName: (id: number | null) => string | undefined, themed = false) => (
    <Stack spacing={3}>
      {loading && <Skeleton height={160} variant="rounded" role="status" aria-label="공개 글 목록 불러오는 중" />}
      {posts.isFetchedAfterMount && posts.isError && (
        <Alert severity="error" action={<Button color="inherit" disabled={posts.isFetching} onClick={() => posts.refetch()}>다시 시도</Button>}>
          공개 글 목록을 불러오지 못했습니다.
        </Alert>
      )}
      {entries && (
        <>
          {!entries.items.length && (
            <Typography color={themed ? 'inherit' : 'text.secondary'} sx={{ py: 4 }}>
              {page === 0 ? '아직 공개된 글이 없습니다.' : '이 페이지에 표시할 글이 없습니다.'}
            </Typography>
          )}
          {!!entries.items.length && (
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {entries.items.map(post => {
                const title = post.title.trim() || '제목 없는 글';
                const hasThumb = isAllowedBlogImageUrl(post.thumbnailUrl);
                return (
                  <Box component="li" key={post.id} sx={{ py: { xs: 2, md: 2.5 }, borderBottom: 1, borderColor: 'divider', '&:first-of-type': { pt: 0 } }}>
                    <Stack component="article" direction="row" gap={2} justifyContent="space-between" alignItems="flex-start">
                      <Stack spacing={0.75} sx={{ minWidth: 0, flex: 1 }}>
                        <Typography component="h2" sx={{ fontSize: { xs: '1.125rem', md: '1.375rem' }, fontWeight: 700, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
                          <Box component={Link} to={`${listUrl}/${post.id}${search}`}
                            className={themed ? 'blog-display-link' : undefined}
                            sx={{
                              color: themed ? 'inherit' : 'text.primary', textDecoration: 'none', textUnderlineOffset: 4,
                              '&:hover, &:focus-visible': { color: themed ? undefined : 'primary.main', textDecoration: 'underline' },
                            }}>
                            {title}
                          </Box>
                        </Typography>
                        {post.excerpt && (
                          <Typography variant="body2" sx={{
                            color: themed ? 'inherit' : 'text.secondary',
                            opacity: themed ? 0.78 : 1,
                            lineHeight: 1.6,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}>
                            {post.excerpt}
                          </Typography>
                        )}
                        <PostMetadata category={categoryName(post.categoryId)} publishedAt={post.publishedAt} themed={themed} />
                      </Stack>
                      {hasThumb && (
                        <Box component="img" src={resolveBlogImageSrc(post.thumbnailUrl)} alt="" loading="lazy" sx={{
                          width: { xs: 80, sm: 108 }, height: { xs: 80, sm: 84 },
                          borderRadius: 2, objectFit: 'cover', flexShrink: 0, display: 'block',
                        }} />
                      )}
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
        <Skeleton height={160} variant="rounded" role="status" aria-label="블로그 레이아웃 불러오는 중" />
      </Stack>
    );
  }
  if (config) {
    const usesSharedFeed = Boolean(entries && (entries.items.length || page === 0));
    const pageBackground = /^#[0-9a-f]{6}$/i.test(config.theme.background) ? config.theme.background : '#FFFFFF';
    return (
      <Box sx={{ minHeight: '100%', backgroundColor: pageBackground }}>
        <BlogVisitorHeader userId={userId} title={blogTitle} theme={config.theme} />
        <Stack component="main" spacing={2.5} sx={{ maxWidth: 1100, mx: 'auto', px: { xs: 2, sm: 4 }, py: { xs: 2.5, sm: 4 } }}>
          <Typography component="h1" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}>{blogTitle}</Typography>
          <CategoryRetry query={customCategories.query} />
          <BlogDisplay config={config} page="home" userId={userId} blogTitle={blogTitle}
            categories={customCategories.categories}
            posts={entries?.items.map(entry => ({
              id: entry.id,
              title: entry.title,
              publishedAt: entry.publishedAt,
              category: customCategories.categoryName(entry.categoryId),
              excerpt: entry.excerpt,
              thumbnailUrl: entry.thumbnailUrl,
              href: `${listUrl}/${entry.id}${search}`,
            }))}
            postsContent={usesSharedFeed ? undefined : feed(customCategories.categoryName, true)}
            postsFooter={usesSharedFeed && entries ? <BlogPagination page={page} hasNext={entries.hasNext} setPage={setPage} /> : undefined} />
        </Stack>
      </Box>
    );
  }
  return (
    <Box sx={{ minHeight: '100%', bgcolor: 'background.paper' }}>
      <BlogVisitorHeader userId={userId} title={blogTitle} />
      <BlogReadingLayout userId={userId} owner={false} categoryId={categoryId}>
        {categoryName => (
          <Stack component="main" spacing={3}>
            <Stack component="header" direction="row" justifyContent="space-between" alignItems="center" gap={1.5} useFlexGap flexWrap="wrap"
              sx={{ pb: { xs: 2, md: 3 }, borderBottom: 1, borderColor: 'divider' }}>
              <Typography component="h1" fontWeight={700}
                sx={{ fontSize: { xs: '1.85rem', md: '2.5rem' }, lineHeight: 1.15, letterSpacing: '-0.04em', minWidth: 0, overflowWrap: 'anywhere' }}>
                {blogTitle}
              </Typography>
            </Stack>
            {feed(categoryName)}
          </Stack>
        )}
      </BlogReadingLayout>
    </Box>
  );
}

export default function PublicBlog({ owner = false }: { owner?: boolean }) {
  return owner ? <OwnerBlogHome /> : <VisitorBlog />;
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
  const customCategories = useVisitorDisplayCategories(userId, categoryId, listUrl, Boolean(config && activePost));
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
    const pageBackground = /^#[0-9a-f]{6}$/i.test(config.theme.background) ? config.theme.background : '#FFFFFF';
    return (
      <Box sx={{ minHeight: '100%', backgroundColor: pageBackground }}>
        <BlogVisitorHeader userId={userId} title={`${userId}의 블로그`} backToBlog theme={config.theme} />
        <Stack component="main" spacing={1.5} sx={{ maxWidth: 1100, mx: 'auto', px: { xs: 2, sm: 4 }, py: { xs: 2.5, sm: 4 } }}>
          {config.article.some(block => block.type === 'CATEGORIES') && <CategoryRetry query={customCategories.query} />}
          <BlogDisplay config={config} page="article" userId={userId} blogTitle={`${userId}의 블로그`}
            categories={customCategories.categories}
            posts={latestEntries.map(entry => ({
              id: entry.id,
              title: entry.title,
              publishedAt: entry.publishedAt,
              category: customCategories.categoryName(entry.categoryId),
              excerpt: entry.excerpt,
              thumbnailUrl: entry.thumbnailUrl,
              href: `/web/${encodeURIComponent(userId)}/blog/${entry.id}${search}`,
            }))}
            postsContent={latestFeedback}
            article={{
              ...activePost, backHref: listUrl, category: customCategories.categoryName(activePost.categoryId),
            }} />
        </Stack>
      </Box>
    );
  }
  return (
    <Box sx={{ minHeight: '100%', bgcolor: 'background.paper' }}>
      <BlogVisitorHeader userId={userId} title={`${userId}의 블로그`} backToBlog />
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
    </Box>
  );
}
