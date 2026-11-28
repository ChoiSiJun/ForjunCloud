import { Button, Stack, Typography } from '@mui/material';

export function BlogPagination({ page, hasNext, setPage }: {
  page: number;
  hasNext: boolean;
  setPage: (page: number) => void;
}) {
  if (page === 0 && !hasNext) return null;
  return (
    <Stack component="nav" aria-label="블로그 글 페이지" direction="row" justifyContent="center" alignItems="center" spacing={1}>
      <Button disabled={page === 0} onClick={() => setPage(page - 1)}>이전</Button>
      <Typography variant="body2" color="text.secondary">{page + 1}페이지</Typography>
      <Button disabled={!hasNext} onClick={() => setPage(page + 1)}>다음</Button>
    </Stack>
  );
}

