import { ReactNode } from 'react';
import { Alert, Box, Button, Skeleton, Stack } from '@mui/material';
import { Link, useSearchParams } from 'react-router-dom';
import { useOwnerBlogCategories, usePublicBlogCategories } from '@domain/blog/api/useBlogQueries';

export default function BlogReadingLayout({
  userId,
  owner = false,
  categoryId,
  children,
}: {
  userId: string;
  owner?: boolean;
  categoryId?: number;
  children: (categoryName: (id: number | null) => string | undefined) => ReactNode;
}) {
  const [params] = useSearchParams();
  const ownerCategories = useOwnerBlogCategories(userId, owner);
  const publicCategories = usePublicBlogCategories(userId, !owner);
  const categories = owner ? ownerCategories : publicCategories;
  const ready = categories.isFetchedAfterMount;
  const listUrl = owner ? '/forjun/blog' : `/web/${encodeURIComponent(userId)}/blog`;
  const visibleCategories = ready && categories.isSuccess ? categories.data : [];
  const links = [{ id: undefined, name: '전체 글' }, ...visibleCategories, { id: 0, name: '미분류' }];
  const categoryName = (id: number | null) => (id === null ? '미분류' : visibleCategories.find(category => category.id === id)?.name);
  const categoryUrl = (id?: number) => {
    const next = new URLSearchParams();
    const status = params.get('status');
    if (owner && (status === 'PRIVATE' || status === 'DRAFT')) next.set('status', status);
    if (id !== undefined) next.set('categoryId', String(id));
    return next.size ? `${listUrl}?${next}` : listUrl;
  };

  return (
    <Box
      sx={{
        maxWidth: 1100,
        mx: 'auto',
        px: { xs: 2, sm: 4 },
        py: { xs: 2.5, md: 7 },
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '160px minmax(0, 1fr)' },
        gap: { xs: 3, md: 6 },
        alignItems: 'start',
      }}
    >
      <Box component="nav" aria-label="블로그 카테고리" sx={{ minWidth: 0, pb: { xs: 1.5, md: 0 }, pr: { md: 2 }, borderBottom: { xs: 1, md: 0 }, borderRight: { md: 1 }, borderColor: 'divider' }}>
        <Stack direction={{ xs: 'row', md: 'column' }} gap={0.5} sx={{ overflowX: { xs: 'auto', md: 'visible' } }}>
          {links.map(({ id, name }) => (
            <Button
              key={id ?? 'all'}
              component={Link}
              to={categoryUrl(id)}
              aria-current={categoryId === id ? 'page' : undefined}
              size="small"
              sx={{
                justifyContent: 'flex-start',
                textAlign: 'left',
                minHeight: 40,
                minWidth: 0,
                flexShrink: 0,
                overflowWrap: 'anywhere',
                color: categoryId === id ? 'primary.main' : 'text.secondary',
                fontWeight: categoryId === id ? 700 : 500,
                bgcolor: categoryId === id ? 'action.selected' : 'transparent',
                maxWidth: { xs: 220, md: '100%' },
              }}
            >
              {name}
            </Button>
          ))}
        </Stack>
        {(categories.isLoading || (!ready && categories.isFetching)) && <Skeleton role="status" aria-label="카테고리 불러오는 중" />}
        {ready && categories.isError && (
          <Alert
            severity="warning"
            sx={{ mt: 1 }}
            action={
              <Button size="small" color="inherit" disabled={categories.isFetching} onClick={() => categories.refetch()}>
                다시 시도
              </Button>
            }
          >
            카테고리를 불러오지 못했습니다.
          </Alert>
        )}
      </Box>
      <Box sx={{ minWidth: 0 }}>{children(categoryName)}</Box>
    </Box>
  );
}
