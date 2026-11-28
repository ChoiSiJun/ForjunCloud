import { FormEvent, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, MenuItem, Paper, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BlogCategory, BlogPostInput, BlogStatus, blogStatuses } from '@domain/blog/api/blogApi';
import { blogErrorCode, blogErrorStatus } from '@domain/blog/api/useBlogQueries';
import BlogMarkdown from '@domain/blog/components/BlogMarkdown';
import { isBlogPostId, useBlogCategoryFilter, useBlogEditor } from '@domain/blog/hooks/useBlog';
import { blogStatusLabels } from '@domain/blog/blogPresentation';

const initialDraft: BlogPostInput = { title: '', bodyMarkdown: '', status: 'DRAFT' };
const saveLabels: Record<BlogStatus, string> = { DRAFT: '임시 저장', PRIVATE: '비공개 저장', PUBLISHED: '공개하기' };
function listForStatus(status: BlogStatus, categoryId?: number) {
  const params = new URLSearchParams();
  if (status !== 'PUBLISHED') params.set('status', status);
  if (categoryId !== undefined) params.set('categoryId', String(categoryId));
  return params.size ? `/forjun/blog?${params}` : '/forjun/blog';
}

function BlogForm({ initial, editor, postId, listUrl, returnCategoryId }: {
  initial: BlogPostInput;
  editor: ReturnType<typeof useBlogEditor>;
  postId?: string;
  listUrl: string;
  returnCategoryId?: number;
}) {
  const navigate = useNavigate();
  const { userId, save, remove } = editor;
  const [values, setValues] = useState<BlogPostInput>({
    title: initial.title, bodyMarkdown: initial.bodyMarkdown, status: initial.status, categoryId: initial.categoryId,
  });
  const [showPreview, setShowPreview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [checkListBeforeRetry, setCheckListBeforeRetry] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [categoryInput, setCategoryInput] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [recentCategory, setRecentCategory] = useState<BlogCategory>();
  const mutationLock = useRef(false);
  const busy = save.isLoading || remove.isLoading || editor.createCategory.isLoading;
  const categories = editor.categories.data ?? [];
  const options = recentCategory && !categories.some(category => category.id === recentCategory.id) ?
    [...categories, recentCategory] : categories;

  const selectCategory = (category: BlogCategory) => {
    setRecentCategory(category);
    setValues(previous => ({ ...previous, categoryId: category.id }));
    setCategoryInput('');
    setCategoryError('');
    setAddingCategory(false);
  };

  const createCategory = async () => {
    if (mutationLock.current) return;
    const name = categoryInput.trim();
    if (!name || name.length > 50) {
      setCategoryError('카테고리 이름은 1~50자로 입력해 주세요.');
      return;
    }
    const existing = options.find(category => category.name === name);
    if (existing) {
      selectCategory(existing);
      return;
    }
    mutationLock.current = true;
    setCategoryError('');
    try {
      const created = await editor.createCategory.mutateAsync({ name });
      selectCategory(created);
    } catch (cause) {
      const status = blogErrorStatus(cause);
      if (status === 409) {
        const refreshed = await editor.categories.refetch();
        const duplicate = refreshed.data?.find(category => category.name === name);
        if (duplicate) selectCategory(duplicate);
        else setCategoryError('같은 이름의 카테고리가 있습니다. 목록을 확인해 주세요.');
      } else if (!status || status >= 500) {
        setAddingCategory(false);
        setCategoryError('추가 결과를 확인할 수 없습니다. 카테고리 목록을 먼저 확인해 주세요.');
      } else {
        setCategoryError('카테고리를 추가하지 못했습니다. 다시 시도해 주세요.');
      }
    } finally {
      mutationLock.current = false;
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mutationLock.current || checkListBeforeRetry) return;
    if (values.title.length > 200 || values.bodyMarkdown.length > 100000
      || (values.status !== 'DRAFT' && (!values.title.trim() || !values.bodyMarkdown.trim()))) {
      setError('제목은 200자, 본문은 100,000자까지 입력할 수 있습니다. 비공개·공개 상태에서는 제목과 본문을 모두 입력해 주세요.');
      return;
    }
    mutationLock.current = true;
    setError('');
    try {
      const saved = await save.mutateAsync({
        ...values,
        categoryId: !postId || values.categoryId !== initial.categoryId ? values.categoryId : undefined,
      });
      const keepsCategory = returnCategoryId === undefined || returnCategoryId === (saved.categoryId ?? 0);
      const resultUrl = listForStatus(saved.status, keepsCategory ? returnCategoryId : undefined);
      navigate(postId && saved.status === initial.status && keepsCategory ? listUrl : resultUrl, { replace: true });
    } catch (cause) {
      const status = blogErrorStatus(cause);
      if (!postId && (!status || status >= 500)) {
        setCheckListBeforeRetry(true);
        setError('저장 결과를 확인할 수 없습니다. 글 목록에서 먼저 저장 여부를 확인해 주세요.');
      } else if (status === 400) {
        setError('제목과 본문의 길이와 내용을 확인해 주세요.');
      } else if (status === 404 && blogErrorCode(cause) === 'BLOG_CATEGORY_NOT_FOUND') {
        editor.categories.refetch();
        setError('선택한 카테고리를 찾을 수 없습니다. 다른 카테고리 또는 미분류를 선택해 주세요.');
      } else if (status === 404) {
        setCheckListBeforeRetry(true);
        setError('글을 찾을 수 없습니다. 목록으로 돌아가 주세요.');
      } else {
        setError('글을 저장하지 못했습니다. 다시 시도해 주세요.');
      }
    } finally {
      mutationLock.current = false;
    }
  };

  const deletePost = async () => {
    if (!postId || mutationLock.current || checkListBeforeRetry) return;
    mutationLock.current = true;
    setError('');
    try {
      await remove.mutateAsync(postId);
      navigate(listUrl, { replace: true });
    } catch (cause) {
      const status = blogErrorStatus(cause);
      if (!status || status >= 500 || status === 404) {
        setCheckListBeforeRetry(true);
        setError('삭제 상태를 확인하려면 글 목록을 다시 열어 주세요.');
      } else {
        setError('글을 삭제하지 못했습니다. 다시 시도해 주세요.');
      }
    } finally {
      setConfirmDelete(false);
      mutationLock.current = false;
    }
  };

  return (
    <Paper component="form" onSubmit={onSubmit} variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
      <Stack spacing={2}>
        <TextField label="제목" value={values.title} inputProps={{ maxLength: 200 }} disabled={busy}
          onChange={event => setValues({ ...values, title: event.target.value })} />
        <TextField select label="공개 상태" value={values.status} disabled={busy} sx={{ maxWidth: 260 }}
          onChange={event => setValues({ ...values, status: event.target.value as BlogStatus })}>
          {blogStatuses.map(status => <MenuItem key={status} value={status}>{blogStatusLabels[status]}</MenuItem>)}
        </TextField>
        <TextField select label="카테고리" value={values.categoryId ?? ''} disabled={busy || !editor.categories.isSuccess} sx={{ maxWidth: 320 }}
          onChange={event => setValues({ ...values, categoryId: event.target.value === '' ? null : Number(event.target.value) })}>
          <MenuItem value="">미분류</MenuItem>
          {values.categoryId && !options.some(category => category.id === values.categoryId) ?
            <MenuItem value={values.categoryId}>현재 카테고리</MenuItem> : null}
          {options.map(category => <MenuItem key={category.id} value={category.id}>{category.name}</MenuItem>)}
        </TextField>
        {!addingCategory && (
          <Button type="button" disabled={busy || !editor.categories.isSuccess} onClick={() => { setCategoryError(''); setAddingCategory(true); }}
            sx={{ alignSelf: 'flex-start' }}>+ 카테고리 추가</Button>
        )}
        {addingCategory && (
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} gap={1} sx={{ maxWidth: 520 }}>
            <TextField label="새 카테고리 이름" value={categoryInput} inputProps={{ maxLength: 50 }} autoFocus size="small" disabled={busy}
              onChange={event => { setCategoryInput(event.target.value); setCategoryError(''); }}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  createCategory();
                }
              }} />
            <Stack direction="row" gap={1}>
              <Button type="button" onClick={createCategory} disabled={busy || !categoryInput.trim()}>추가</Button>
              <Button type="button" disabled={busy} onClick={() => { setAddingCategory(false); setCategoryInput(''); setCategoryError(''); }}>취소</Button>
            </Stack>
          </Stack>
        )}
        {categoryError && <Alert severity="warning">{categoryError}</Alert>}
        {editor.categories.isError && (
          <Alert severity="warning" action={<Button disabled={editor.categories.isFetching} onClick={() => editor.categories.refetch()}>다시 시도</Button>}>
            카테고리를 불러오지 못했습니다.
          </Alert>
        )}
        <TextField label="본문" value={values.bodyMarkdown} multiline minRows={12} inputProps={{ maxLength: 100000 }}
          helperText="Markdown을 사용할 수 있습니다." disabled={busy}
          onChange={event => setValues({ ...values, bodyMarkdown: event.target.value })} />
        <Button sx={{ alignSelf: 'flex-start' }} aria-expanded={showPreview} onClick={() => setShowPreview(!showPreview)}>
          {showPreview ? '미리보기 닫기' : '미리보기'}
        </Button>
        {showPreview && <Paper variant="outlined" sx={{ p: 2 }}><BlogMarkdown value={values.bodyMarkdown} /></Paper>}
        {error && (
          <Alert severity="error" action={checkListBeforeRetry && (
            <Button component={Link} to={postId ? listUrl : listForStatus(values.status)} color="inherit">목록 확인</Button>
          )}>
            {error}
          </Alert>
        )}
        <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
          <Button type="submit" variant="contained" disabled={busy || checkListBeforeRetry}>
            {initial.status === 'PUBLISHED' && values.status === 'PUBLISHED' ? '변경 사항 저장' : saveLabels[values.status]}
          </Button>
          {postId && <Button color="error" disabled={busy || checkListBeforeRetry} onClick={() => setConfirmDelete(true)}>삭제</Button>}
          {postId && initial.status === 'PUBLISHED' && (
            <Button component={Link} to={`/web/${encodeURIComponent(userId)}/blog/${postId}`} target="_blank" rel="noopener noreferrer">
              공개 글 보기
            </Button>
          )}
        </Stack>
      </Stack>
      <Dialog open={confirmDelete} onClose={() => { if (!busy) setConfirmDelete(false); }} aria-labelledby="delete-blog-title">
        <DialogTitle id="delete-blog-title">글을 삭제할까요?</DialogTitle>
        <DialogContent><DialogContentText>삭제한 글은 복구할 수 없습니다.</DialogContentText></DialogContent>
        <DialogActions>
          <Button autoFocus disabled={busy} onClick={() => setConfirmDelete(false)}>취소</Button>
          <Button color="error" disabled={busy} onClick={deletePost}>영구 삭제</Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}

export default function BlogEditor() {
  const { postId } = useParams();
  const { search } = useLocation();
  const { categoryId } = useBlogCategoryFilter();
  const editor = useBlogEditor(postId);
  const listUrl = `/forjun/blog${search}`;
  const { post } = editor;
  const missing = Boolean(postId && (!isBlogPostId(postId) || blogErrorStatus(post.error) === 404));
  const initial = postId ? post.data : { ...initialDraft, categoryId: categoryId || null };
  const ready = !postId || post.isFetchedAfterMount;
  const loading = post.isLoading || (!ready && post.isFetching);
  return (
    <Stack spacing={2} sx={{ maxWidth: 960, mx: 'auto', py: { xs: 2, md: 4 } }}>
      <Button component={Link} to={listUrl} sx={{ alignSelf: 'flex-start' }}>글 목록</Button>
      <Typography component="h1" variant="h4" fontWeight={700}>{postId ? '글 수정' : '글 쓰기'}</Typography>
      {loading && <Skeleton variant="rounded" height={280} role="status" aria-label="글 불러오는 중" />}
      {missing && <Alert severity="info">글을 찾을 수 없습니다.</Alert>}
      {post.isError && !missing && (
        <Alert severity="error" action={<Button color="inherit" disabled={post.isFetching} onClick={() => post.refetch()}>다시 시도</Button>}>
          글을 불러오지 못했습니다.
        </Alert>
      )}
      {ready && initial && !missing && (
        <BlogForm key={postId ?? 'new'} initial={initial} editor={editor} postId={postId} listUrl={listUrl} returnCategoryId={categoryId} />
      )}
    </Stack>
  );
}
