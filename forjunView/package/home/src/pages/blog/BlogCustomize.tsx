import { PointerEvent as ReactPointerEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { DndContext, DragEndEvent, DragOverlay, KeyboardSensor, PointerSensor, pointerWithin, closestCenter, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { Alert, Box, Button, Chip, IconButton, MenuItem, Paper, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import { Link } from 'react-router-dom';
import { useAppSelector } from 'store/ReduxHooks';
import BlogDisplay from '@domain/blog/components/BlogDisplay';
import { BlogBlock, BlogBlockType, BlogDisplayConfig, BlogDisplayFont, BlogDisplayPage, BlogDropSide, blogBlockLabels, blogPageBlocks, defaultBlogDisplayConfig, placeBlogBlock, removeBlogBlock, requiredBlogBlocks } from '@domain/blog/blogDisplayConfig';
import { usePublicBlogCategories, usePublicBlogPage, usePublicBlogPost } from '@domain/blog/api/useBlogQueries';
import { useBlogSiteEditor } from '@domain/blog/api/useBlogSiteSettings';
import { blogPageRequest } from '@domain/blog/hooks/useBlog';

const blockGroups = [
  { name: '글', types: ['FEATURED_POST', 'LATEST_POSTS', 'ARTICLE_HEADER', 'ARTICLE_BODY'] },
  { name: '탐색', types: ['CATEGORIES', 'BACK_LINK'] },
  { name: '소개와 장식', types: ['INTRO', 'TEXT', 'DIVIDER'] },
] satisfies { name: string; types: BlogBlockType[] }[];

const fonts: { value: BlogDisplayFont; label: string }[] = [
  { value: 'SANS', label: '고딕' }, { value: 'SERIF', label: '명조' }, { value: 'ROUND', label: '둥근 글꼴' },
];

const dropRegions = {
  above: { top: 0, left: '20%', right: '20%', height: '22%', borderTop: 3 },
  below: { bottom: 0, left: '20%', right: '20%', height: '22%', borderBottom: 3 },
  left: { left: 0, top: '15%', bottom: '15%', width: '25%', borderLeft: 3 },
  right: { right: 0, top: '15%', bottom: '15%', width: '25%', borderRight: 3 },
} as const;

type DragSource = { type: BlogBlockType; blockId?: string };
type DropTarget = { blockId?: string; side: BlogDropSide };

function DropRegion({ blockId, side, active }: { blockId: string; side: BlogDropSide; active: boolean }) {
  const { isOver, setNodeRef } = useDroppable({ id: `${blockId  }:${  side}`, data: { blockId, side } satisfies DropTarget });
  return (
    <Box ref={setNodeRef} aria-hidden sx={{
      position: 'absolute', zIndex: isOver ? 4 : 2, pointerEvents: 'none', ...dropRegions[side],
      borderColor: active && isOver ? 'primary.main' : 'transparent',
      bgcolor: active && isOver ? 'action.selected' : 'transparent',
    }} />
  );
}

function PaletteBlock({ type, disabled, add }: { type: BlogBlockType; disabled: boolean; add: () => void }) {
  const drag = useDraggable({ id: `new:${  type}`, data: { type } satisfies DragSource, disabled });
  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ py: 0.5 }}>
      <Button ref={drag.setNodeRef} type="button" color="inherit" disabled={disabled} startIcon={<DragIndicatorRounded />}
        sx={{ justifyContent: 'flex-start', minWidth: 0, touchAction: 'none', textAlign: 'left' }}
        {...drag.attributes} {...drag.listeners} aria-label={`${blogBlockLabels[type]  } 끌어서 배치`}>
        {blogBlockLabels[type]}
      </Button>
      <Button type="button" size="small" disabled={disabled} onClick={add} aria-label={`${blogBlockLabels[type]  } 추가`}>추가</Button>
    </Stack>
  );
}

function EditorBlock({ block, children, selected, active, mobile, disabled, select, resize }: {
  block: BlogBlock; children: ReactNode; selected: boolean; active: boolean; mobile: boolean; disabled: boolean;
  select: () => void; resize: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const drag = useDraggable({ id: `move:${  block.id}`, data: { type: block.type, blockId: block.id } satisfies DragSource, disabled });
  return (
    <Box ref={drag.setNodeRef} sx={{
      minWidth: 0, minHeight: 62, position: 'relative', bgcolor: 'background.paper',
      outline: '1px solid', outlineColor: selected ? 'primary.main' : 'divider', borderRadius: 1.5,
      opacity: drag.isDragging ? 0.55 : 1,
    }}>
      <Stack direction="row" alignItems="center" spacing={0.25} sx={{ px: 0.5, bgcolor: 'action.hover', color: 'text.primary', borderRadius: '6px 6px 0 0' }}>
        <IconButton type="button" size="small" disabled={disabled} sx={{ touchAction: 'none', cursor: 'grab' }}
          {...drag.attributes} {...drag.listeners} aria-label={`${blogBlockLabels[block.type]  } 이동`}>
          <DragIndicatorRounded fontSize="small" />
        </IconButton>
        <Button type="button" size="small" color="inherit" onClick={select} aria-pressed={selected}
          sx={{ minWidth: 0, flex: 1, justifyContent: 'flex-start', overflowWrap: 'anywhere' }}>{blogBlockLabels[block.type]}</Button>
      </Stack>
      <Box sx={{ minWidth: 0, px: { xs: 0.75, sm: 1 }, py: 1, overflowWrap: 'anywhere' }}>{children}</Box>
      {!mobile && (
        <Box onPointerDown={disabled ? undefined : resize} aria-hidden data-blog-resize-handle
          sx={{ position: 'absolute', right: 0, top: '32%', bottom: '14%', width: 9, zIndex: 3, cursor: disabled ? 'default' : 'ew-resize',
            touchAction: 'none', borderRight: '3px solid', borderColor: selected ? 'primary.main' : 'transparent',
            '&:hover': { borderColor: 'primary.main' } }} />
      )}
      <DropRegion blockId={block.id} side="above" active={active} />
      <DropRegion blockId={block.id} side="below" active={active} />
      <DropRegion blockId={block.id} side="left" active={active} />
      <DropRegion blockId={block.id} side="right" active={active} />
    </Box>
  );
}

function EndDrop({ active }: { active: boolean }) {
  const { isOver, setNodeRef } = useDroppable({ id: 'add-row', data: { side: 'below' } satisfies DropTarget });
  return (
    <Box ref={setNodeRef} sx={{
      mt: 1.5, p: 1.25, textAlign: 'center', border: '1px dashed', borderRadius: 1.5,
      borderColor: isOver ? 'primary.main' : 'divider', bgcolor: active && isOver ? 'action.selected' : 'transparent',
    }}>
      <Typography variant="caption" color="text.secondary">여기에 놓아 새 줄 추가</Typography>
    </Box>
  );
}

export default function BlogCustomize() {
  const userId = useAppSelector(state => state.Auth.userId);
  const { settings, saveDraft, publish } = useBlogSiteEditor(userId);
  const [draft, setDraft] = useState<BlogDisplayConfig>();
  const [page, setPage] = useState<BlogDisplayPage>('home');
  const [mobile, setMobile] = useState(false);
  const [selection, setSelection] = useState<string>();
  const [active, setActive] = useState<DragSource>();
  const [notice, setNotice] = useState<{ error: boolean; text: string }>();
  const grid = useRef<HTMLDivElement>(null);
  const endResize = useRef<() => void>();
  const mutationLock = useRef(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor));
  useEffect(() => () => endResize.current?.(), []);

  const blogUrl = `/web/${  encodeURIComponent(userId)  }/blog`;
  const categoriesQuery = usePublicBlogCategories(userId);
  const postsQuery = usePublicBlogPage(userId, blogPageRequest(0));
  const posts = (postsQuery.isFetchedAfterMount && postsQuery.isSuccess ? postsQuery.data.items : [])
    .map(post => ({ id: post.id, title: post.title, href: `${blogUrl  }/${  post.id}`, publishedAt: post.publishedAt }));
  const firstPostId = posts[0]?.id;
  const articleQuery = usePublicBlogPost(userId, String(firstPostId ?? ''), page === 'article' && Boolean(firstPostId));
  const categoryRows = categoriesQuery.isFetchedAfterMount && categoriesQuery.isSuccess ? categoriesQuery.data : [];
  const article = articleQuery.isFetchedAfterMount && articleQuery.isSuccess ? {
    ...articleQuery.data, backHref: blogUrl,
    category: articleQuery.data.categoryId === null ? '미분류' : categoryRows.find(row => row.id === articleQuery.data.categoryId)?.name,
  } : {
    id: 0, title: '글 제목 미리보기', bodyMarkdown: '공개 글이 있으면 실제 글을 미리 볼 수 있습니다.', publishedAt: null, backHref: blogUrl,
  };
  const categories = [
    { id: 'all', name: '전체 글', href: blogUrl, selected: true },
    ...categoryRows.map(category => ({ id: category.id, name: category.name, href: `${blogUrl  }?categoryId=${  category.id}` })),
    { id: 0, name: '미분류', href: `${blogUrl  }?categoryId=0` },
  ];
  const config = draft ?? settings.data?.draftConfig ?? settings.data?.publishedConfig ?? defaultBlogDisplayConfig;
  const blocks = config[page];
  const selected = blocks.find(block => block.id === selection);
  const busy = saveDraft.isLoading || publish.isLoading;
  const ready = settings.isSuccess && settings.isFetchedAfterMount;

  const setBlocks = (next: BlogBlock[]) => { setDraft({ ...config, [page]: next }); setNotice(undefined); };
  const updateBlock = (id: string, update: Partial<BlogBlock>) => {
    setDraft(current => {
      const value = current ?? config;
      return { ...value, [page]: value[page].map(block => block.id === id ? { ...block, ...update } : block) };
    });
    setNotice(undefined);
  };
  const canAdd = (type: BlogBlockType) => !busy && blocks.length < 24 &&
    (!requiredBlogBlocks[page].includes(type) || !blocks.some(block => block.type === type)) &&
    (type !== 'FEATURED_POST' || Boolean(firstPostId));
  const addBlock = (type: BlogBlockType, target?: DropTarget) => {
    if (!canAdd(type)) return;
    const block: BlogBlock = {
      id: crypto.randomUUID(), type, span: target?.blockId && (target.side === 'left' || target.side === 'right') ? 4 : 12, breakBefore: false,
      ...(type === 'FEATURED_POST' && { postId: firstPostId }),
    };
    setBlocks(placeBlogBlock(blocks, block, target?.blockId, target?.side));
    setSelection(block.id);
  };
  const finishDrag = ({ active: draggable, over }: DragEndEvent) => {
    setActive(undefined);
    if (!over || busy) return;
    const source = draggable.data.current as DragSource;
    const target = over.data.current as DropTarget;
    const block = blocks.find(item => item.id === source.blockId);
    if (!source.blockId) addBlock(source.type, target);
    else if (block) {
      setBlocks(placeBlogBlock(blocks, block, target.blockId, target.side));
      setSelection(block.id);
    }
  };

  const startResize = (event: ReactPointerEvent<HTMLDivElement>, block: BlogBlock) => {
    if (event.button !== 0 || !grid.current || mobile || busy) return;
    event.preventDefault();
    endResize.current?.();
    setSelection(block.id);
    const start = event.clientX;
    const pointer = event.pointerId;
    const gridWidth = grid.current.clientWidth;
    if (!gridWidth) return;
    let previous = block.span;
    const move = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== pointer) return;
      const span = Math.max(1, Math.min(12, block.span + Math.round((pointerEvent.clientX - start) / (gridWidth / 12))));
      if (span !== previous) {
        previous = span;
        updateBlock(block.id, { span });
      }
    };
    const stop = (pointerEvent?: PointerEvent) => {
      if (pointerEvent && pointerEvent.pointerId !== pointer) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      endResize.current = undefined;
    };
    endResize.current = stop;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };

  const persist = async (makePublic: boolean) => {
    if (mutationLock.current || !ready) return;
    mutationLock.current = true;
    setNotice(undefined);
    try {
      await (makePublic ? publish : saveDraft).mutateAsync(config);
      setDraft(undefined);
      setNotice({ error: false, text: makePublic ? '방문자 화면에 적용했습니다.' : '초안을 저장했습니다.' });
    } catch {
      setNotice({ error: true, text: '저장하지 못했습니다. 편집 내용은 화면에 남아 있습니다.' });
    } finally {
      mutationLock.current = false;
    }
  };

  const reorder = (direction: -1 | 1) => {
    if (!selected) return;
    const index = blocks.findIndex(block => block.id === selected.id);
    const target = blocks[index + direction];
    if (target) setBlocks(placeBlogBlock(blocks, selected, target.id, direction === -1 ? 'left' : 'right'));
  };

  return (
    <Stack spacing={2.5} sx={{ mx: 'auto', maxWidth: 1440, py: { xs: 2, md: 3 } }}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} gap={1.5}>
        <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
          <Button component={Link} to="/forjun/blog" size="small">블로그</Button>
          <Typography component="h1" variant="h5" fontWeight={700}>블로그 꾸미기</Typography>
          {draft && <Chip size="small" label="저장 안 됨" />}
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button component={Link} to={blogUrl} target="_blank" rel="noopener noreferrer">공개 화면</Button>
          <Button variant="outlined" disabled={!ready || busy} onClick={() => persist(false)}>초안 저장</Button>
          <Button variant="contained" disabled={!ready || busy} onClick={() => persist(true)}>공개 적용</Button>
        </Stack>
      </Stack>
      {notice && <Alert severity={notice.error ? 'error' : 'success'}>{notice.text}</Alert>}
      {settings.isError && <Alert severity="error" action={<Button onClick={() => settings.refetch()}>다시 시도</Button>}>꾸미기 설정을 불러오지 못했습니다.</Alert>}
      {!settings.isError && !ready && <Skeleton variant="rounded" height={360} role="status" aria-label="꾸미기 설정 불러오는 중" />}
      {ready && (
        <>
          <Stack direction="row" justifyContent="space-between" flexWrap="wrap" gap={1}>
            <ToggleButtonGroup value={page} exclusive size="small" aria-label="편집할 화면"
              onChange={(_, value: BlogDisplayPage | null) => { if (value) { setPage(value); setSelection(undefined); } }} disabled={busy}>
              <ToggleButton value="home">블로그 홈</ToggleButton>
              <ToggleButton value="article">글 상세</ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup value={mobile ? 'mobile' : 'desktop'} exclusive size="small" aria-label="미리보기 크기"
              onChange={(_, value: string | null) => { if (value) setMobile(value === 'mobile'); }} disabled={busy}>
              <ToggleButton value="desktop">데스크톱</ToggleButton>
              <ToggleButton value="mobile">모바일</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          <DndContext sensors={sensors} collisionDetection={args => args.pointerCoordinates ? pointerWithin(args) : closestCenter(args)}
            onDragStart={({ active: item }) => setActive(item.data.current as DragSource)}
            onDragCancel={() => setActive(undefined)} onDragEnd={finishDrag}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) clamp(220px, 24vw, 286px)' }, gap: 2, alignItems: 'start' }}>
              <Paper variant="outlined" sx={{ p: { xs: 1, sm: 2 }, bgcolor: 'action.hover', borderRadius: 2, minWidth: 0 }}>
                <Box ref={grid} sx={{ mx: 'auto', maxWidth: mobile ? 390 : '100%', minWidth: 0 }}>
                  <BlogDisplay config={config} page={page} mobile={mobile} preview userId={userId}
                    blogTitle={`${userId  }의 블로그`} categories={categories} posts={posts} article={article}
                    renderBlock={(block, content) => (
                      <EditorBlock key={block.id} block={block} selected={selection === block.id} active={Boolean(active)} mobile={mobile}
                        disabled={busy} select={() => setSelection(block.id)} resize={event => startResize(event, block)}>
                        {content}
                      </EditorBlock>
                    )} />
                  <EndDrop active={Boolean(active)} />
                </Box>
              </Paper>
              <Paper component="aside" aria-label="블로그 편집 도구" variant="outlined" sx={{ p: 2, borderRadius: 2, minWidth: 0 }}>
                <Stack spacing={2}>
                  <Box component="section" aria-label="요소 목록">
                    <Typography variant="subtitle1" fontWeight={700}>요소</Typography>
                    <Typography variant="body2" color="text.secondary">요소를 캔버스로 끌거나 추가 버튼을 누르세요.</Typography>
                    {blockGroups.map(group => {
                      const choices = group.types.filter(type => blogPageBlocks[page].includes(type));
                      return choices.length > 0 && (
                        <Box key={group.name} sx={{ mt: 1.5 }}>
                          <Typography variant="caption" color="text.secondary">{group.name}</Typography>
                          {choices.map(type => <PaletteBlock key={type} type={type} disabled={!canAdd(type)} add={() => addBlock(type)} />)}
                        </Box>
                      );
                    })}
                  </Box>
                  {selected && (
                    <Stack component="section" spacing={1} aria-label="선택한 요소 설정" sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
                      <Typography variant="subtitle1" fontWeight={700}>{blogBlockLabels[selected.type]} 설정</Typography>
                      <TextField select label="너비" size="small" value={selected.span} disabled={busy}
                        onChange={event => updateBlock(selected.id, { span: Number(event.target.value) })}>
                        {Array.from({ length: 12 }, (_, index) => index + 1)
                          .map(span => <MenuItem key={span} value={span}>{span} / 12칸</MenuItem>)}
                      </TextField>
                      {(selected.type === 'INTRO' || selected.type === 'TEXT') && (
                        <TextField label="텍스트" multiline minRows={2} value={selected.text ?? ''} inputProps={{ maxLength: 1000 }} disabled={busy}
                          onChange={event => updateBlock(selected.id, { text: event.target.value })} />
                      )}
                      {selected.type === 'FEATURED_POST' && (
                        <TextField select label="대표 글" size="small" value={selected.postId} disabled={busy}
                          onChange={event => updateBlock(selected.id, { postId: Number(event.target.value) })}>
                          {!posts.some(post => post.id === selected.postId) && <MenuItem value={selected.postId}>기존 선택 글</MenuItem>}
                          {posts.map(post => <MenuItem key={post.id} value={post.id}>{post.title}</MenuItem>)}
                        </TextField>
                      )}
                      <Stack direction="row" gap={0.5} flexWrap="wrap">
                        <Button size="small" disabled={busy || blocks[0]?.id === selected.id} onClick={() => reorder(-1)}>앞으로</Button>
                        <Button size="small" disabled={busy || blocks.at(-1)?.id === selected.id} onClick={() => reorder(1)}>뒤로</Button>
                        <Button size="small" disabled={busy || blocks[0]?.id === selected.id}
                          onClick={() => updateBlock(selected.id, { breakBefore: !selected.breakBefore })}>
                          {selected.breakBefore ? '줄바꿈 해제' : '새 줄에서 시작'}
                        </Button>
                        {!requiredBlogBlocks[page].includes(selected.type) && (
                          <Button size="small" color="error" disabled={busy} onClick={() => {
                            setBlocks(removeBlogBlock(blocks, selected.id));
                            setSelection(undefined);
                          }}>제거</Button>
                        )}
                      </Stack>
                    </Stack>
                  )}
                  <Stack component="section" spacing={1.25} aria-label="블로그 스타일" sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
                    <Typography variant="subtitle1" fontWeight={700}>스타일</Typography>
                    <TextField type="color" size="small" label="배경" value={config.theme.background} disabled={busy}
                      onChange={event => { setDraft({ ...config, theme: { ...config.theme, background: event.target.value } }); setNotice(undefined); }} />
                    <TextField type="color" size="small" label="강조색" value={config.theme.accent} disabled={busy}
                      onChange={event => { setDraft({ ...config, theme: { ...config.theme, accent: event.target.value } }); setNotice(undefined); }} />
                    <TextField select size="small" label="글꼴" value={config.theme.font} disabled={busy}
                      onChange={event => { setDraft({ ...config, theme: { ...config.theme, font: event.target.value as BlogDisplayFont } }); setNotice(undefined); }}>
                      {fonts.map(font => <MenuItem key={font.value} value={font.value}>{font.label}</MenuItem>)}
                    </TextField>
                  </Stack>
                </Stack>
              </Paper>
            </Box>
            <DragOverlay>{active && <Chip label={blogBlockLabels[active.type]} color="primary" />}</DragOverlay>
          </DndContext>
        </>
      )}
    </Stack>
  );
}

