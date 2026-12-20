import { ChangeEvent, ClipboardEvent, DragEvent, FormEvent, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  InputBase,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import FormatBoldRounded from '@mui/icons-material/FormatBoldRounded';
import FormatItalicRounded from '@mui/icons-material/FormatItalicRounded';
import FormatListBulletedRounded from '@mui/icons-material/FormatListBulletedRounded';
import FormatQuoteRounded from '@mui/icons-material/FormatQuoteRounded';
import HorizontalRuleRounded from '@mui/icons-material/HorizontalRuleRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import TitleRounded from '@mui/icons-material/TitleRounded';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BlogCategory, BlogPostInput, BlogStatus } from '@domain/blog/api/blogApi';
import { blogErrorCode, blogErrorStatus } from '@domain/blog/api/useBlogQueries';
import BlogMarkdown from '@domain/blog/components/BlogMarkdown';
import { isBlogPostId, useBlogCategoryFilter, useBlogEditor } from '@domain/blog/hooks/useBlog';
import {
  blogStatusLabels,
  extractBlogImageUrls,
  isAllowedBlogImageUrl,
  normalizeBlogImageUrl,
  resolveBlogImageSrc,
} from '@domain/blog/blogPresentation';
import useFileUploadMutation from '@domain/upload/api/useFileUploadMutation';

const initialDraft: BlogPostInput = { title: '', bodyMarkdown: '', status: 'PUBLISHED', thumbnailUrl: null };
const publishVisibilityOptions: readonly ('PUBLISHED' | 'PRIVATE')[] = ['PUBLISHED', 'PRIVATE'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function listForStatus(status: BlogStatus, categoryId?: number) {
  const params = new URLSearchParams();
  if (status !== 'PUBLISHED') params.set('status', status);
  if (categoryId !== undefined) params.set('categoryId', String(categoryId));
  return params.size ? `/forjun/blog?${params}` : '/forjun/blog';
}

function sanitizeAltText(filename: string) {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt.replace(/[[\]\r\n]/g, '').trim();
  return cleaned || '사진';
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
  const uploadMutation = useFileUploadMutation();
  const [values, setValues] = useState<BlogPostInput>({
    title: initial.title,
    bodyMarkdown: initial.bodyMarkdown,
    status: initial.status === 'PRIVATE' ? 'PRIVATE' : 'PUBLISHED',
    categoryId: initial.categoryId ?? null,
    thumbnailUrl: initial.thumbnailUrl ?? null,
  });
  const [lastSubmittedStatus, setLastSubmittedStatus] = useState<BlogStatus>(initial.status);
  const [showPreview, setShowPreview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [draggingOver, setDraggingOver] = useState(false);
  const [checkListBeforeRetry, setCheckListBeforeRetry] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [categoryInput, setCategoryInput] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [recentCategory, setRecentCategory] = useState<BlogCategory>();

  const mutationLock = useRef(false);
  const bodyInputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const busy = save.isLoading || remove.isLoading || editor.createCategory.isLoading || uploadingImage;
  const categories = editor.categories.data ?? [];
  const options = recentCategory && !categories.some(category => category.id === recentCategory.id)
    ? [...categories, recentCategory]
    : categories;

  const bodyImages = useMemo(() => extractBlogImageUrls(values.bodyMarkdown), [values.bodyMarkdown]);
  const thumbnailCandidates = useMemo(() => {
    if (isAllowedBlogImageUrl(values.thumbnailUrl) && !bodyImages.includes(values.thumbnailUrl)) {
      return [values.thumbnailUrl, ...bodyImages];
    }
    return bodyImages;
  }, [bodyImages, values.thumbnailUrl]);

  const effectiveThumbnail = isAllowedBlogImageUrl(values.thumbnailUrl)
    ? values.thumbnailUrl
    : (thumbnailCandidates[0] ?? null);

  const insertAtCursor = (snippet: string, selectStartOffset?: number, selectEndOffset?: number) => {
    const textarea = bodyInputRef.current;
    setValues(previous => {
      const current = previous.bodyMarkdown;
      const start = textarea ? textarea.selectionStart : current.length;
      const end = textarea ? textarea.selectionEnd : current.length;
      const nextBody = `${current.slice(0, start)}${snippet}${current.slice(end)}`;
      const nextStart = selectStartOffset !== undefined ? start + selectStartOffset : start + snippet.length;
      const nextEnd = selectEndOffset !== undefined ? start + selectEndOffset : nextStart;
      window.requestAnimationFrame(() => {
        if (!bodyInputRef.current) return;
        bodyInputRef.current.focus();
        bodyInputRef.current.setSelectionRange(nextStart, nextEnd);
      });
      return { ...previous, bodyMarkdown: nextBody };
    });
  };

  const applyWrapFormat = (prefix: string, suffix: string, placeholder: string) => {
    const textarea = bodyInputRef.current;
    setValues(previous => {
      const current = previous.bodyMarkdown;
      const start = textarea ? textarea.selectionStart : current.length;
      const end = textarea ? textarea.selectionEnd : current.length;
      const selected = current.slice(start, end) || placeholder;
      const nextBody = `${current.slice(0, start)}${prefix}${selected}${suffix}${current.slice(end)}`;
      const selStart = start + prefix.length;
      const selEnd = selStart + selected.length;
      window.requestAnimationFrame(() => {
        if (!bodyInputRef.current) return;
        bodyInputRef.current.focus();
        bodyInputRef.current.setSelectionRange(selStart, selEnd);
      });
      return { ...previous, bodyMarkdown: nextBody };
    });
  };

  const applyLinePrefix = (prefix: string, placeholder: string) => {
    const textarea = bodyInputRef.current;
    setValues(previous => {
      const current = previous.bodyMarkdown;
      const start = textarea ? textarea.selectionStart : current.length;
      const end = textarea ? textarea.selectionEnd : current.length;
      const selected = current.slice(start, end) || placeholder;
      const needsLeadingNewline = start > 0 && current[start - 1] !== '\n';
      const lead = needsLeadingNewline ? '\n' : '';
      const insertion = `${lead}${prefix}${selected}`;
      const nextBody = `${current.slice(0, start)}${insertion}${current.slice(end)}`;
      const selStart = start + lead.length + prefix.length;
      const selEnd = selStart + selected.length;
      window.requestAnimationFrame(() => {
        if (!bodyInputRef.current) return;
        bodyInputRef.current.focus();
        bodyInputRef.current.setSelectionRange(selStart, selEnd);
      });
      return { ...previous, bodyMarkdown: nextBody };
    });
  };

  const uploadImageFiles = async (files: File[]) => {
    if (!files.length || busy) return;
    setUploadError('');
    const validFiles: File[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (!file.type.startsWith('image/')) {
        setUploadError('이미지 파일(JPG, PNG, GIF, WebP 등)만 올릴 수 있어요.');
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setUploadError('사진은 한 장당 10MB 이하만 올릴 수 있어요.');
        return;
      }
      validFiles.push(file);
    }

    setUploadingImage(true);
    const uploadedSnippets: string[] = [];
    let failedCount = 0;
    try {
      for (let i = 0; i < validFiles.length; i += 1) {
        const file = validFiles[i];
        try {
          // eslint-disable-next-line no-await-in-loop
          const uploaded = await uploadMutation.mutateAsync({ uploadFile: file, directory: 'blog' });
          const normalizedUrl = normalizeBlogImageUrl(uploaded.url);
          if (!isAllowedBlogImageUrl(normalizedUrl)) {
            throw new Error('올바른 이미지 주소가 아닙니다.');
          }
          const alt = sanitizeAltText(uploaded.originalName || file.name);
          uploadedSnippets.push(`![${alt}](${normalizedUrl})`);
        } catch {
          failedCount += 1;
        }
      }
    } finally {
      if (uploadedSnippets.length) {
        insertAtCursor(`\n${uploadedSnippets.join('\n\n')}\n`);
      }
      if (failedCount > 0) {
        setUploadError(
          uploadedSnippets.length > 0
            ? `사진 ${uploadedSnippets.length}장은 올렸지만, ${failedCount}장은 올리지 못했어요. 다시 시도해 주세요.`
            : '사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요.',
        );
      }
      setUploadingImage(false);
    }
  };

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = '';
    if (selectedFiles.length) {
      uploadImageFiles(selectedFiles);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDraggingOver(false);
    const dropped = Array.from(event.dataTransfer.files).filter(file => file.type.startsWith('image/'));
    if (dropped.length) {
      uploadImageFiles(dropped);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(event.clipboardData.items);
    const imageFiles = items
      .filter(item => item.kind === 'file' && item.type.startsWith('image/'))
      .map(item => item.getAsFile())
      .filter((file): file is File => file !== null);
    if (imageFiles.length) {
      event.preventDefault();
      uploadImageFiles(imageFiles);
    }
  };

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
      setCategoryError('주제 이름은 1~50자로 입력해 주세요.');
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
        else setCategoryError('같은 이름의 주제가 있어요. 목록을 확인해 주세요.');
      } else if (!status || status >= 500) {
        setAddingCategory(false);
        setCategoryError('추가 결과를 확인할 수 없어요. 주제 목록을 먼저 확인해 주세요.');
      } else {
        setCategoryError('주제를 추가하지 못했어요. 다시 시도해 주세요.');
      }
    } finally {
      mutationLock.current = false;
    }
  };

  const submitWithStatus = async (targetStatus: BlogStatus) => {
    if (mutationLock.current || checkListBeforeRetry || uploadingImage) return;
    if (values.title.length > 200 || values.bodyMarkdown.length > 100000
      || (targetStatus !== 'DRAFT' && (!values.title.trim() || !values.bodyMarkdown.trim()))) {
      setError('제목은 200자, 본문은 100,000자까지 입력할 수 있어요. 전체 공개·나만 보기 상태에서는 제목과 본문을 모두 입력해 주세요.');
      return;
    }
    mutationLock.current = true;
    setLastSubmittedStatus(targetStatus);
    setError('');
    try {
      const payload: BlogPostInput = {
        title: values.title,
        bodyMarkdown: values.bodyMarkdown,
        status: targetStatus,
        categoryId: !postId || values.categoryId !== (initial.categoryId ?? null) ? (values.categoryId ?? null) : undefined,
        thumbnailUrl: !postId || (values.thumbnailUrl ?? null) !== (initial.thumbnailUrl ?? null)
          ? (values.thumbnailUrl ?? null)
          : undefined,
      };
      const saved = await save.mutateAsync(payload);
      const keepsCategory = returnCategoryId === undefined || returnCategoryId === (saved.categoryId ?? 0);
      const resultUrl = listForStatus(saved.status, keepsCategory ? returnCategoryId : undefined);
      navigate(postId && saved.status === initial.status && keepsCategory ? listUrl : resultUrl, { replace: true });
    } catch (cause) {
      const status = blogErrorStatus(cause);
      if (!postId && (!status || status >= 500)) {
        setCheckListBeforeRetry(true);
        setError('저장 결과를 확인할 수 없어요. 글 목록에서 먼저 저장 여부를 확인해 주세요.');
      } else if (status === 400) {
        setError('제목, 본문 또는 대표 사진 주소를 확인해 주세요.');
      } else if (status === 404 && blogErrorCode(cause) === 'BLOG_CATEGORY_NOT_FOUND') {
        editor.categories.refetch();
        setError('선택한 주제를 찾을 수 없어요. 다른 주제 또는 주제 없음을 선택해 주세요.');
      } else if (status === 404) {
        setCheckListBeforeRetry(true);
        setError('글을 찾을 수 없어요. 목록으로 돌아가 주세요.');
      } else {
        setError('글을 저장하지 못했어요. 다시 시도해 주세요.');
      }
    } finally {
      mutationLock.current = false;
    }
  };

  const primaryTargetStatus: 'PUBLISHED' | 'PRIVATE' = values.status === 'PRIVATE' ? 'PRIVATE' : 'PUBLISHED';
  let primaryButtonLabel = '올리기';
  if (postId && initial.status === 'PUBLISHED' && primaryTargetStatus === 'PUBLISHED') {
    primaryButtonLabel = '변경 사항 저장';
  } else if (primaryTargetStatus === 'PRIVATE') {
    primaryButtonLabel = '나만 보기 저장';
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitWithStatus(primaryTargetStatus);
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
        setError('글을 삭제하지 못했어요. 다시 시도해 주세요.');
      }
    } finally {
      setConfirmDelete(false);
      mutationLock.current = false;
    }
  };

  return (
    <Box component="form" onSubmit={onSubmit}>
      <Stack spacing={2.5}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          gap={1.5}
        >
          <Button
            component={Link}
            to={listUrl}
            startIcon={<ArrowBackRounded sx={{ fontSize: 18 }} />}
            sx={{
              color: '#5C554C',
              fontWeight: 600,
              textTransform: 'none',
              borderRadius: 999,
              px: 1.5,
              '&:hover': { bgcolor: '#EFEAE2', color: '#23201C' },
            }}
          >
            내 블로그로 돌아가기
          </Button>

          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
            {postId && initial.status === 'PUBLISHED' && (
              <Button
                component={Link}
                to={`/web/${encodeURIComponent(userId)}/blog/${postId}`}
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                endIcon={<OpenInNewRounded sx={{ fontSize: 15 }} />}
                sx={{
                  color: '#5C554C',
                  borderRadius: 999,
                  px: 1.75,
                  minHeight: 38,
                  textTransform: 'none',
                  '&:hover': { bgcolor: '#EFEAE2', color: '#23201C' },
                }}
              >
                공개 글 보기
              </Button>
            )}
            <Button
              type="button"
              variant="outlined"
              disabled={busy || checkListBeforeRetry}
              onClick={() => submitWithStatus('DRAFT')}
              sx={{
                borderRadius: 999,
                px: 2.25,
                minHeight: 40,
                textTransform: 'none',
                borderColor: '#DCD4C9',
                color: '#3A352F',
                bgcolor: '#FFFFFF',
                '&:hover': { borderColor: '#B8ADA0', bgcolor: '#F5F1EB' },
              }}
            >
              임시저장
            </Button>
            <Button
              type="submit"
              variant="contained"
              disableElevation
              disabled={busy || checkListBeforeRetry}
              sx={{
                borderRadius: 999,
                px: 2.75,
                minHeight: 40,
                fontWeight: 700,
                textTransform: 'none',
                bgcolor: '#3D5A4C',
                '&:hover': { bgcolor: '#2F473B' },
              }}
            >
              {primaryButtonLabel}
            </Button>
          </Stack>
        </Stack>

        {error && (
          <Alert severity="error" sx={{ borderRadius: 3 }} action={checkListBeforeRetry && (
            <Button component={Link} to={postId ? listUrl : listForStatus(lastSubmittedStatus)} color="inherit">목록 확인</Button>
          )}>
            {error}
          </Alert>
        )}

        <Paper
          elevation={0}
          sx={{
            bgcolor: '#FFFFFF',
            border: '1px solid #EAE4DC',
            borderRadius: 4,
            p: { xs: 2.5, sm: 4 },
            boxShadow: '0 4px 20px rgba(35, 32, 28, 0.03)',
          }}
        >
          <Stack spacing={2.5}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'stretch', sm: 'center' }}
              gap={1.5}
              sx={{ pb: 2, borderBottom: '1px solid #F0EBE3' }}
            >
              <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                <TextField
                  select
                  size="small"
                  label="주제"
                  value={values.categoryId ?? ''}
                  disabled={busy || !editor.categories.isSuccess}
                  sx={{ minWidth: 170 }}
                  onChange={event => setValues({
                    ...values,
                    categoryId: event.target.value === '' ? null : Number(event.target.value),
                  })}
                >
                  <MenuItem value="">주제 없음</MenuItem>
                  {values.categoryId && !options.some(category => category.id === values.categoryId) ? (
                    <MenuItem value={values.categoryId}>현재 주제</MenuItem>
                  ) : null}
                  {options.map(category => (
                    <MenuItem key={category.id} value={category.id}>{category.name}</MenuItem>
                  ))}
                </TextField>

                {!addingCategory && (
                  <Button
                    type="button"
                    size="small"
                    disabled={busy || !editor.categories.isSuccess}
                    onClick={() => { setCategoryError(''); setAddingCategory(true); }}
                    sx={{
                      borderRadius: 999,
                      px: 1.5,
                      color: '#3D5A4C',
                      fontWeight: 600,
                      textTransform: 'none',
                      '&:hover': { bgcolor: '#EEF3F0' },
                    }}
                  >
                    + 새 주제 만들기
                  </Button>
                )}
              </Stack>

              <Stack direction="row" spacing={1} alignItems="center">
                {postId && initial.status === 'DRAFT' && (
                  <Chip
                    size="small"
                    label={blogStatusLabels.DRAFT}
                    sx={{ bgcolor: '#FDF3E3', color: '#8C5A1B', fontWeight: 700, fontSize: '0.75rem' }}
                  />
                )}
                <TextField
                  select
                  size="small"
                  label="공개 범위"
                  value={primaryTargetStatus}
                  disabled={busy}
                  sx={{ minWidth: 150 }}
                  onChange={event => setValues({ ...values, status: event.target.value as 'PUBLISHED' | 'PRIVATE' })}
                >
                  {publishVisibilityOptions.map(status => (
                    <MenuItem key={status} value={status}>{blogStatusLabels[status]}</MenuItem>
                  ))}
                </TextField>
              </Stack>
            </Stack>

            {addingCategory && (
              <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} gap={1} sx={{
                p: 1.5, borderRadius: 2.5, bgcolor: '#FAF8F5', border: '1px solid #EAE4DC',
              }}>
                <TextField
                  label="새 주제 이름"
                  value={categoryInput}
                  inputProps={{ maxLength: 50 }}
                  autoFocus
                  size="small"
                  disabled={busy}
                  sx={{ flex: 1, bgcolor: '#FFFFFF' }}
                  onChange={event => { setCategoryInput(event.target.value); setCategoryError(''); }}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      createCategory();
                    }
                  }}
                />
                <Stack direction="row" gap={1}>
                  <Button type="button" variant="contained" disableElevation size="small" onClick={createCategory}
                    disabled={busy || !categoryInput.trim()}
                    sx={{ borderRadius: 999, bgcolor: '#3D5A4C', '&:hover': { bgcolor: '#2F473B' } }}>
                    추가
                  </Button>
                  <Button type="button" size="small" disabled={busy}
                    onClick={() => { setAddingCategory(false); setCategoryInput(''); setCategoryError(''); }}
                    sx={{ borderRadius: 999, color: '#6F675E' }}>
                    취소
                  </Button>
                </Stack>
              </Stack>
            )}

            {categoryError && <Alert severity="warning" sx={{ borderRadius: 2.5 }}>{categoryError}</Alert>}
            {editor.categories.isError && (
              <Alert severity="warning" sx={{ borderRadius: 2.5 }} action={
                <Button disabled={editor.categories.isFetching} onClick={() => editor.categories.refetch()}>다시 시도</Button>
              }>
                주제 목록을 불러오지 못했어요.
              </Alert>
            )}

            <InputBase
              fullWidth
              value={values.title}
              disabled={busy}
              placeholder="제목을 입력해 주세요"
              inputProps={{ 'aria-label': '제목', maxLength: 200 }}
              onChange={event => setValues({ ...values, title: event.target.value })}
              sx={{
                fontSize: { xs: '1.5rem', sm: '2rem' },
                fontWeight: 800,
                color: '#23201C',
                letterSpacing: '-0.03em',
                lineHeight: 1.3,
                py: 0.5,
                '& input::placeholder': { color: '#B5ACA0', opacity: 1 },
              }}
            />

            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              gap={1}
              useFlexGap
              flexWrap="wrap"
              sx={{
                px: 1.5,
                py: 1,
                borderRadius: 3,
                bgcolor: '#FAF8F5',
                border: '1px solid #EFEAE2',
              }}
            >
              <Stack direction="row" spacing={0.5} alignItems="center" useFlexGap flexWrap="wrap">
                <Button type="button" size="small" disabled={busy || showPreview}
                  startIcon={<TitleRounded sx={{ fontSize: 17 }} />}
                  onClick={() => applyLinePrefix('## ', '소제목')}
                  sx={{ color: '#4A443D', textTransform: 'none', borderRadius: 2, minWidth: 0, px: 1 }}>
                  큰 제목
                </Button>
                <Button type="button" size="small" disabled={busy || showPreview}
                  startIcon={<FormatBoldRounded sx={{ fontSize: 17 }} />}
                  onClick={() => applyWrapFormat('**', '**', '굵은 글씨')}
                  sx={{ color: '#4A443D', textTransform: 'none', borderRadius: 2, minWidth: 0, px: 1 }}>
                  굵게
                </Button>
                <Button type="button" size="small" disabled={busy || showPreview}
                  startIcon={<FormatItalicRounded sx={{ fontSize: 17 }} />}
                  onClick={() => applyWrapFormat('*', '*', '기울임')}
                  sx={{ color: '#4A443D', textTransform: 'none', borderRadius: 2, minWidth: 0, px: 1 }}>
                  기울임
                </Button>
                <Button type="button" size="small" disabled={busy || showPreview}
                  startIcon={<FormatQuoteRounded sx={{ fontSize: 17 }} />}
                  onClick={() => applyLinePrefix('> ', '인용할 문장')}
                  sx={{ color: '#4A443D', textTransform: 'none', borderRadius: 2, minWidth: 0, px: 1 }}>
                  인용구
                </Button>
                <Button type="button" size="small" disabled={busy || showPreview}
                  startIcon={<FormatListBulletedRounded sx={{ fontSize: 17 }} />}
                  onClick={() => applyLinePrefix('- ', '목록 항목')}
                  sx={{ color: '#4A443D', textTransform: 'none', borderRadius: 2, minWidth: 0, px: 1 }}>
                  목록
                </Button>
                <Button type="button" size="small" disabled={busy || showPreview}
                  startIcon={<HorizontalRuleRounded sx={{ fontSize: 17 }} />}
                  onClick={() => insertAtCursor('\n---\n')}
                  sx={{ color: '#4A443D', textTransform: 'none', borderRadius: 2, minWidth: 0, px: 1 }}>
                  구분선
                </Button>

                <Divider orientation="vertical" flexItem sx={{ mx: 0.5, borderColor: '#E2DBD1' }} />

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={handleFileInputChange}
                />
                <Button
                  type="button"
                  size="small"
                  disabled={busy || showPreview}
                  startIcon={uploadingImage
                    ? <CircularProgress size={14} color="inherit" />
                    : <AddPhotoAlternateOutlined sx={{ fontSize: 18 }} />}
                  onClick={() => fileInputRef.current?.click()}
                  sx={{
                    color: '#3D5A4C',
                    fontWeight: 700,
                    textTransform: 'none',
                    borderRadius: 999,
                    px: 1.5,
                    bgcolor: '#EEF3F0',
                    '&:hover': { bgcolor: '#E0EBE5' },
                  }}
                >
                  {uploadingImage ? '사진 올리는 중...' : '사진 올리기'}
                </Button>
              </Stack>

              <Button
                type="button"
                size="small"
                aria-expanded={showPreview}
                startIcon={showPreview ? <EditOutlined sx={{ fontSize: 17 }} /> : <VisibilityOutlined sx={{ fontSize: 17 }} />}
                onClick={() => setShowPreview(!showPreview)}
                sx={{
                  borderRadius: 999,
                  px: 1.5,
                  textTransform: 'none',
                  fontWeight: 600,
                  color: showPreview ? '#FFFFFF' : '#4A443D',
                  bgcolor: showPreview ? '#23201C' : 'transparent',
                  '&:hover': { bgcolor: showPreview ? '#38332D' : '#EFEAE2' },
                }}
              >
                {showPreview ? '글쓰기로 돌아가기' : '완성 화면 미리보기'}
              </Button>
            </Stack>

            {uploadError && (
              <Alert severity="warning" onClose={() => setUploadError('')} sx={{ borderRadius: 2.5 }}>
                {uploadError}
              </Alert>
            )}

            {thumbnailCandidates.length > 0 && (
              <Box sx={{ p: 2, borderRadius: 3, bgcolor: '#FAF8F5', border: '1px solid #EFEAE2' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.25 }}>
                  <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#23201C' }}>
                      대표 사진 선택
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#7D7469' }}>
                      {bodyImages.length === 0
                        ? '본문에 없는 사진입니다. 유지하거나 해제할 수 있어요.'
                        : '글 목록에 보여질 사진을 눌러 선택해 주세요'}
                    </Typography>
                  </Stack>
                  {values.thumbnailUrl && (
                    <Button
                      type="button"
                      size="small"
                      disabled={busy}
                      onClick={() => setValues({ ...values, thumbnailUrl: null })}
                      sx={{ fontSize: '0.78rem', color: '#6F675E', borderRadius: 999, textTransform: 'none', flexShrink: 0 }}
                    >
                      {bodyImages.length === 0 ? '대표 사진 해제' : '자동(첫 사진)'}
                    </Button>
                  )}
                </Stack>
                <Stack direction="row" spacing={1.25} sx={{ overflowX: 'auto', pb: 0.5 }}>
                  {thumbnailCandidates.map((url, index) => {
                    const isSelected = effectiveThumbnail === url;
                    const isOrphan = !bodyImages.includes(url);
                    return (
                      <Box
                        key={url}
                        component="button"
                        type="button"
                        disabled={busy}
                        onClick={() => setValues({ ...values, thumbnailUrl: url })}
                        aria-pressed={isSelected}
                        aria-label={`대표 사진 후보 ${index + 1}${isOrphan ? ' (본문에 없음)' : ''}${isSelected ? ' (선택됨)' : ''}`}
                        sx={{
                          position: 'relative',
                          p: 0,
                          width: 76,
                          height: 76,
                          borderRadius: 2.5,
                          overflow: 'hidden',
                          flexShrink: 0,
                          cursor: 'pointer',
                          border: isSelected ? '2.5px solid #3D5A4C' : '1.5px solid #E2DBD1',
                          bgcolor: '#FFFFFF',
                          transition: 'transform 0.15s ease, border-color 0.15s ease',
                          '&:hover': { transform: 'translateY(-1px)', borderColor: '#3D5A4C' },
                        }}
                      >
                        <Box component="img" src={resolveBlogImageSrc(url)} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        {isSelected && (
                          <Chip
                            label="대표"
                            size="small"
                            sx={{
                              position: 'absolute',
                              top: 4,
                              left: 4,
                              height: 20,
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              bgcolor: '#3D5A4C',
                              color: '#FFFFFF',
                              '& .MuiChip-label': { px: 0.75 },
                            }}
                          />
                        )}
                        {isOrphan && (
                          <Chip
                            label="본문 없음"
                            size="small"
                            sx={{
                              position: 'absolute',
                              bottom: 4,
                              left: 4,
                              height: 18,
                              fontSize: '0.62rem',
                              fontWeight: 700,
                              bgcolor: 'rgba(35, 32, 28, 0.78)',
                              color: '#FFFFFF',
                              '& .MuiChip-label': { px: 0.6 },
                            }}
                          />
                        )}
                      </Box>
                    );
                  })}
                </Stack>
              </Box>
            )}

            {showPreview ? (
              <Box sx={{
                minHeight: 360,
                py: 1,
                '& .toastui-editor-contents': { fontSize: '1.05rem', lineHeight: 1.85, color: '#23201C' },
              }}>
                {values.bodyMarkdown.trim()
                  ? <BlogMarkdown value={values.bodyMarkdown} />
                  : <Typography sx={{ color: '#9E958A', py: 4 }}>아직 작성된 본문이 없어요.</Typography>}
              </Box>
            ) : (
              <Box
                onDragOver={event => { event.preventDefault(); setDraggingOver(true); }}
                onDragLeave={() => setDraggingOver(false)}
                onDrop={handleDrop}
                onPaste={handlePaste}
                sx={{
                  borderRadius: 2.5,
                  p: draggingOver ? 1.5 : 0,
                  border: draggingOver ? '2px dashed #3D5A4C' : '2px solid transparent',
                  bgcolor: draggingOver ? '#F2F7F4' : 'transparent',
                  transition: 'all 0.15s ease',
                }}
              >
                <InputBase
                  fullWidth
                  multiline
                  minRows={15}
                  value={values.bodyMarkdown}
                  disabled={busy}
                  inputRef={bodyInputRef}
                  placeholder="오늘의 이야기를 편하게 적어 보세요. 사진을 끌어다 놓거나 붙여넣을 수도 있어요."
                  inputProps={{ 'aria-label': '본문', maxLength: 100000 }}
                  onChange={event => setValues({ ...values, bodyMarkdown: event.target.value })}
                  sx={{
                    fontSize: '1.05rem',
                    lineHeight: 1.85,
                    color: '#23201C',
                    alignItems: 'flex-start',
                    '& textarea::placeholder': { color: '#B5ACA0', opacity: 1 },
                  }}
                />
              </Box>
            )}

            {postId && (
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ pt: 2, borderTop: '1px solid #F0EBE3' }}>
                <Typography variant="caption" sx={{ color: '#9E958A' }}>
                  {values.bodyMarkdown.length.toLocaleString()} / 100,000자
                </Typography>
                <Button
                  type="button"
                  color="error"
                  size="small"
                  startIcon={<DeleteOutlineRounded sx={{ fontSize: 18 }} />}
                  disabled={busy || checkListBeforeRetry}
                  onClick={() => setConfirmDelete(true)}
                  sx={{ borderRadius: 999, textTransform: 'none' }}
                >
                  글 삭제하기
                </Button>
              </Stack>
            )}
          </Stack>
        </Paper>
      </Stack>

      <Dialog open={confirmDelete} onClose={() => { if (!busy) setConfirmDelete(false); }} aria-labelledby="delete-blog-title">
        <DialogTitle id="delete-blog-title">글을 삭제할까요?</DialogTitle>
        <DialogContent><DialogContentText>삭제한 글은 복구할 수 없어요.</DialogContentText></DialogContent>
        <DialogActions>
          <Button autoFocus disabled={busy} onClick={() => setConfirmDelete(false)}>취소</Button>
          <Button color="error" disabled={busy} onClick={deletePost}>영구 삭제</Button>
        </DialogActions>
      </Dialog>
    </Box>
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
    <Box sx={{
      bgcolor: '#FAF8F5',
      minHeight: 'calc(100vh - 64px)',
      py: { xs: 2.5, md: 4 },
      px: { xs: 2, sm: 3 },
    }}>
      <Stack spacing={2} sx={{ maxWidth: 880, mx: 'auto' }}>
        {loading && (
          <Stack spacing={2}>
            <Skeleton variant="rounded" height={44} width={220} />
            <Skeleton variant="rounded" height={420} sx={{ borderRadius: 4 }} role="status" aria-label="글 불러오는 중" />
          </Stack>
        )}
        {missing && (
          <Stack spacing={2}>
            <Button component={Link} to={listUrl} startIcon={<ArrowBackRounded />} sx={{ alignSelf: 'flex-start' }}>
              내 블로그로 돌아가기
            </Button>
            <Alert severity="info" sx={{ borderRadius: 3 }}>글을 찾을 수 없어요.</Alert>
          </Stack>
        )}
        {post.isError && !missing && (
          <Stack spacing={2}>
            <Button component={Link} to={listUrl} startIcon={<ArrowBackRounded />} sx={{ alignSelf: 'flex-start' }}>
              내 블로그로 돌아가기
            </Button>
            <Alert severity="error" sx={{ borderRadius: 3 }} action={
              <Button color="inherit" disabled={post.isFetching} onClick={() => post.refetch()}>다시 시도</Button>
            }>
              글을 불러오지 못했어요.
            </Alert>
          </Stack>
        )}
        {ready && initial && !missing && (
          <BlogForm
            key={postId ?? 'new'}
            initial={initial}
            editor={editor}
            postId={postId}
            listUrl={listUrl}
            returnCategoryId={categoryId}
          />
        )}
      </Stack>
    </Box>
  );
}
