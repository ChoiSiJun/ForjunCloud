import { ChangeEvent, PointerEvent as ReactPointerEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { DndContext, DragEndEvent, DragOverlay, KeyboardSensor, PointerSensor, pointerWithin, closestCenter, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined';
import AddRounded from '@mui/icons-material/AddRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import CompareArrowsRounded from '@mui/icons-material/CompareArrowsRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import RedoRounded from '@mui/icons-material/RedoRounded';
import UndoRounded from '@mui/icons-material/UndoRounded';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Link } from 'react-router-dom';
import { useAppSelector } from 'store/ReduxHooks';
import BlogDisplay, { BlogVisitorHeader } from '@domain/blog/components/BlogDisplay';
import {
  BlogBlock,
  BlogBlockAlign,
  BlogBlockType,
  BlogCategoryOrientation,
  BlogDisplayConfig,
  BlogDisplayFont,
  BlogDisplayMood,
  BlogDisplayPage,
  BlogDropSide,
  BlogLinkItem,
  BlogPostsLayout,
  BlogSpacerSize,
  blogBlockLabels,
  blogPageBlocks,
  blogStarterTemplates,
  defaultBlogDisplayConfig,
  isValidBlogExternalUrl,
  placeBlogBlock,
  removeBlogBlock,
  requiredBlogBlocks,
  sanitizeBlogDisplayConfig,
} from '@domain/blog/blogDisplayConfig';
import { isAllowedBlogImageUrl, normalizeBlogImageUrl, resolveBlogImageSrc } from '@domain/blog/blogPresentation';
import { usePublicBlogCategories, usePublicBlogPage, usePublicBlogPost } from '@domain/blog/api/useBlogQueries';
import { useBlogSiteEditor } from '@domain/blog/api/useBlogSiteSettings';
import { blogPageRequest } from '@domain/blog/hooks/useBlog';
import useFileUploadMutation from '@domain/upload/api/useFileUploadMutation';

const MAX_HISTORY = 30;
const HISTORY_COALESCE_MS = 600;
const quickSpans = [4, 6, 8, 12] as const;

const blockGroups = [
  { name: '글과 목록', types: ['FEATURED_POST', 'LATEST_POSTS', 'ARTICLE_HEADER', 'ARTICLE_BODY'] },
  { name: '탐색과 프로필', types: ['INTRO', 'PROFILE', 'CATEGORIES', 'LINKS', 'BACK_LINK'] },
  { name: '꾸미기 요소', types: ['IMAGE', 'QUOTE', 'CALLOUT', 'TEXT', 'DIVIDER', 'SPACER'] },
] satisfies { name: string; types: BlogBlockType[] }[];

const fonts: { value: BlogDisplayFont; label: string }[] = [
  { value: 'SANS', label: '고딕' },
  { value: 'SERIF', label: '명조' },
  { value: 'ROUND', label: '둥근 글꼴' },
];

const moodOptions: { value: BlogDisplayMood; label: string; description: string }[] = [
  { value: 'CLEAN', label: '단정하게', description: '깔끔한 모서리와 정돈된 간격' },
  { value: 'COZY', label: '넉넉하게', description: '부드러운 곡선과 여유로운 여백' },
  { value: 'PLAYFUL', label: '아기자기하게', description: '둥근 칩과 경쾌한 강조 테두리' },
];

const postLayouts: { value: BlogPostsLayout; label: string }[] = [
  { value: 'LIST', label: '에세이 리스트' },
  { value: 'GRID', label: '포토 카드 그리드' },
  { value: 'COMPACT', label: '심플 컴팩트' },
];

const themePresets: { name: string; background: string; accent: string; font: BlogDisplayFont; mood: BlogDisplayMood }[] = [
  { name: '따뜻한 에세이', background: '#FAF8F5', accent: '#3D5A4C', font: 'SERIF', mood: 'COZY' },
  { name: '맑은 종이', background: '#FFFFFF', accent: '#2D4A63', font: 'SANS', mood: 'CLEAN' },
  { name: '포근한 라떼', background: '#F7F2EB', accent: '#8C5A3C', font: 'ROUND', mood: 'PLAYFUL' },
  { name: '차분한 밤', background: '#1E2022', accent: '#A8CBB7', font: 'SANS', mood: 'CLEAN' },
];

const dropRegions = {
  above: { top: 0, left: '20%', right: '20%', height: '22%', borderTop: 3 },
  below: { bottom: 0, left: '20%', right: '20%', height: '22%', borderBottom: 3 },
  left: { left: 0, top: '15%', bottom: '15%', width: '25%', borderLeft: 3 },
  right: { right: 0, top: '15%', bottom: '15%', width: '25%', borderRight: 3 },
} as const;

type DragSource = { type: BlogBlockType; blockId?: string };
type DropTarget = { blockId?: string; side: BlogDropSide };
type InspectorTab = 'templates' | 'add' | 'selected' | 'style';
type ViewMode = 'edit' | 'preview';

function cloneConfig(source: BlogDisplayConfig): BlogDisplayConfig {
  return {
    version: 1,
    theme: { ...source.theme },
    home: source.home.map(block => ({ ...block, ...(block.links ? { links: block.links.map(item => ({ ...item })) } : {}) })),
    article: source.article.map(block => ({ ...block, ...(block.links ? { links: block.links.map(item => ({ ...item })) } : {}) })),
  };
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function DropRegion({ blockId, side, active }: { blockId: string; side: BlogDropSide; active: boolean }) {
  const { isOver, setNodeRef } = useDroppable({ id: `${blockId}:${side}`, data: { blockId, side } satisfies DropTarget });
  return (
    <Box ref={setNodeRef} aria-hidden sx={{
      position: 'absolute', zIndex: isOver ? 4 : 2, pointerEvents: 'none', ...dropRegions[side],
      borderColor: active && isOver ? '#3D5A4C' : 'transparent',
      bgcolor: active && isOver ? 'rgba(61, 90, 76, 0.14)' : 'transparent',
    }} />
  );
}

function PaletteBlock({ type, disabled, add }: { type: BlogBlockType; disabled: boolean; add: () => void }) {
  const drag = useDraggable({ id: `new:${type}`, data: { type } satisfies DragSource, disabled });
  return (
    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{
      py: 0.5, px: 0.75, borderRadius: 2, '&:hover': { bgcolor: '#FAF8F5' },
    }}>
      <Button ref={drag.setNodeRef} type="button" color="inherit" disabled={disabled} startIcon={<DragIndicatorRounded sx={{ color: '#9E958A' }} />}
        sx={{ justifyContent: 'flex-start', minWidth: 0, touchAction: 'none', textAlign: 'left', color: '#23201C', fontWeight: 500 }}
        {...drag.attributes} {...drag.listeners} aria-label={`${blogBlockLabels[type]} 끌어서 배치`}>
        {blogBlockLabels[type]}
      </Button>
      <Button type="button" size="small" disabled={disabled} onClick={add} aria-label={`${blogBlockLabels[type]} 추가`}
        sx={{
          borderRadius: 999,
          minWidth: 52,
          color: '#3D5A4C',
          bgcolor: '#EEF3F0',
          fontWeight: 600,
          '&:hover': { bgcolor: '#DFEBE4' },
        }}>
        추가
      </Button>
    </Stack>
  );
}

function EditorBlock({
  block,
  children,
  selected,
  active,
  mobile,
  disabled,
  canMoveBack,
  canMoveForward,
  canDuplicate,
  canRemove,
  select,
  resize,
  onSetSpan,
  onMove,
  onDuplicate,
  onRemove,
}: {
  block: BlogBlock;
  children: ReactNode;
  selected: boolean;
  active: boolean;
  mobile: boolean;
  disabled: boolean;
  canMoveBack: boolean;
  canMoveForward: boolean;
  canDuplicate: boolean;
  canRemove: boolean;
  select: () => void;
  resize: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onSetSpan: (span: number) => void;
  onMove: (direction: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const drag = useDraggable({ id: `move:${block.id}`, data: { type: block.type, blockId: block.id } satisfies DragSource, disabled });
  return (
    <Box
      ref={drag.setNodeRef}
      onClick={select}
      sx={{
        minWidth: 0,
        minHeight: 40,
        position: 'relative',
        bgcolor: 'transparent',
        outline: selected ? '2px solid #3D5A4C' : '1px dashed transparent',
        outlineOffset: 3,
        borderRadius: 1.5,
        opacity: drag.isDragging ? 0.5 : 1,
        transition: 'outline-color 0.15s ease',
        '&:hover': {
          outlineColor: selected ? '#3D5A4C' : 'rgba(61, 90, 76, 0.45)',
        },
        '&:hover .blog-block-badge, &:focus-within .blog-block-badge': {
          opacity: 1,
        },
      }}
    >
      {!selected && (
        <Stack
          className="blog-block-badge"
          direction="row"
          alignItems="center"
          spacing={0.25}
          onClick={event => event.stopPropagation()}
          sx={{
            position: 'absolute',
            top: -28,
            left: 0,
            zIndex: 6,
            px: 0.75,
            py: 0.15,
            borderRadius: 999,
            bgcolor: 'rgba(35, 32, 28, 0.82)',
            color: '#FFFFFF',
            opacity: 0,
            transition: 'opacity 0.15s ease',
            boxShadow: '0 2px 8px rgba(0,0,0,0.14)',
          }}
        >
          <IconButton
            type="button"
            size="small"
            disabled={disabled}
            sx={{ p: 0.25, touchAction: 'none', cursor: 'grab', color: '#FFFFFF' }}
            {...drag.attributes}
            {...drag.listeners}
            aria-label={`${blogBlockLabels[block.type]} 이동`}
          >
            <DragIndicatorRounded sx={{ fontSize: 15 }} />
          </IconButton>
          <Button
            type="button"
            size="small"
            onClick={select}
            aria-pressed={selected}
            sx={{
              minWidth: 0,
              px: 0.5,
              py: 0,
              minHeight: 22,
              color: '#FFFFFF',
              fontSize: '0.72rem',
              fontWeight: 700,
              textTransform: 'none',
            }}
          >
            {blogBlockLabels[block.type]}
          </Button>
        </Stack>
      )}

      {selected && (
        <Stack
          direction="row"
          alignItems="center"
          spacing={0.25}
          flexWrap="nowrap"
          onClick={event => event.stopPropagation()}
          role="toolbar"
          aria-label={`${blogBlockLabels[block.type]} 빠른 도구`}
          sx={{
            position: 'absolute',
            top: -36,
            left: block.span <= 4 ? 0 : 'auto',
            right: block.span <= 4 ? 'auto' : 0,
            zIndex: 12,
            px: 0.75,
            py: 0.25,
            borderRadius: 999,
            bgcolor: '#23201C',
            color: '#FFFFFF',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 14px rgba(0,0,0,0.2)',
          }}
        >
          <IconButton
            type="button"
            size="small"
            disabled={disabled}
            sx={{ p: 0.25, touchAction: 'none', cursor: 'grab', color: '#FFFFFF' }}
            {...drag.attributes}
            {...drag.listeners}
            aria-label={`${blogBlockLabels[block.type]} 이동`}
          >
            <DragIndicatorRounded sx={{ fontSize: 15 }} />
          </IconButton>
          <Typography variant="caption" sx={{ px: 0.5, fontWeight: 700, color: '#EAE4DC', fontSize: '0.72rem' }}>
            {blogBlockLabels[block.type]}
          </Typography>
          {!mobile && quickSpans.map(span => (
            <Button
              key={span}
              type="button"
              size="small"
              disabled={disabled}
              onClick={() => onSetSpan(span)}
              aria-pressed={block.span === span}
              sx={{
                minWidth: 32,
                px: 0.75,
                py: 0.15,
                minHeight: 24,
                borderRadius: 999,
                fontSize: '0.72rem',
                fontWeight: 700,
                color: block.span === span ? '#23201C' : '#EAE4DC',
                bgcolor: block.span === span ? '#FFFFFF' : 'transparent',
                '&:hover': { bgcolor: block.span === span ? '#FFFFFF' : 'rgba(255,255,255,0.14)' },
              }}
            >
              {span}칸
            </Button>
          ))}
          <Tooltip title="앞으로">
            <span>
              <IconButton
                type="button"
                size="small"
                disabled={disabled || !canMoveBack}
                onClick={() => onMove(-1)}
                aria-label="앞으로 이동"
                sx={{ p: 0.35, color: '#FFFFFF', '&.Mui-disabled': { color: 'rgba(255,255,255,0.32)' } }}
              >
                <ArrowUpwardRounded sx={{ fontSize: 15 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="뒤로">
            <span>
              <IconButton
                type="button"
                size="small"
                disabled={disabled || !canMoveForward}
                onClick={() => onMove(1)}
                aria-label="뒤로 이동"
                sx={{ p: 0.35, color: '#FFFFFF', '&.Mui-disabled': { color: 'rgba(255,255,255,0.32)' } }}
              >
                <ArrowDownwardRounded sx={{ fontSize: 15 }} />
              </IconButton>
            </span>
          </Tooltip>
          {canDuplicate && (
            <Tooltip title="복제">
              <span>
                <IconButton
                  type="button"
                  size="small"
                  disabled={disabled}
                  onClick={onDuplicate}
                  aria-label="요소 복제"
                  sx={{ p: 0.35, color: '#FFFFFF', '&.Mui-disabled': { color: 'rgba(255,255,255,0.32)' } }}
                >
                  <ContentCopyRounded sx={{ fontSize: 14 }} />
                </IconButton>
              </span>
            </Tooltip>
          )}
          {canRemove && (
            <Tooltip title="제거">
              <span>
                <IconButton
                  type="button"
                  size="small"
                  disabled={disabled}
                  onClick={onRemove}
                  aria-label="요소 제거"
                  sx={{ p: 0.35, color: '#FCA5A5', '&.Mui-disabled': { color: 'rgba(255,255,255,0.32)' } }}
                >
                  <DeleteOutlineRounded sx={{ fontSize: 15 }} />
                </IconButton>
              </span>
            </Tooltip>
          )}
        </Stack>
      )}

      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Box>

      {!mobile && (
        <Box
          onPointerDown={disabled ? undefined : resize}
          aria-hidden
          data-blog-resize-handle
          sx={{
            position: 'absolute',
            right: -3,
            top: '20%',
            bottom: '20%',
            width: 9,
            zIndex: 3,
            cursor: disabled ? 'default' : 'ew-resize',
            touchAction: 'none',
            borderRight: '3px solid',
            borderColor: selected ? '#3D5A4C' : 'transparent',
            '&:hover': { borderColor: '#3D5A4C' },
          }}
        />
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
      mt: 2, p: 1.25, textAlign: 'center', border: '1.5px dashed', borderRadius: 2.5,
      borderColor: isOver ? '#3D5A4C' : 'rgba(125, 116, 105, 0.45)',
      bgcolor: active && isOver ? 'rgba(61, 90, 76, 0.1)' : 'transparent',
    }}>
      <Typography variant="caption" sx={{ color: 'inherit', opacity: 0.72 }}>여기에 놓아 새 줄 추가</Typography>
    </Box>
  );
}

export default function BlogCustomize() {
  const userId = useAppSelector(state => state.Auth.userId);
  const { settings, saveDraft, publish } = useBlogSiteEditor(userId);
  const fileUpload = useFileUploadMutation();
  const [draft, setDraft] = useState<BlogDisplayConfig>();
  const [history, setHistory] = useState<BlogDisplayConfig[]>([]);
  const [future, setFuture] = useState<BlogDisplayConfig[]>([]);
  const [page, setPage] = useState<BlogDisplayPage>('home');
  const [mobile, setMobile] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('edit');
  const [comparePublished, setComparePublished] = useState(false);
  const [selection, setSelection] = useState<string>();
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('templates');
  const [active, setActive] = useState<DragSource>();
  const [notice, setNotice] = useState<{ error: boolean; text: string }>();
  const grid = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const endResize = useRef<() => void>();
  const mutationLock = useRef(false);
  const lastHistoryAt = useRef(0);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor));
  useEffect(() => () => endResize.current?.(), []);

  const blogUrl = `/web/${encodeURIComponent(userId)}/blog`;
  const categoriesQuery = usePublicBlogCategories(userId);
  const postsQuery = usePublicBlogPage(userId, blogPageRequest(0));
  const categoryRows = categoriesQuery.isFetchedAfterMount && categoriesQuery.isSuccess ? categoriesQuery.data : [];
  const categoryName = (id: number | null) => (id === null ? '미분류' : categoryRows.find(row => row.id === id)?.name);

  const posts = (postsQuery.isFetchedAfterMount && postsQuery.isSuccess ? postsQuery.data.items : [])
    .map(post => ({
      id: post.id,
      title: post.title,
      href: `${blogUrl}/${post.id}`,
      publishedAt: post.publishedAt,
      category: categoryName(post.categoryId),
      excerpt: post.excerpt,
      thumbnailUrl: post.thumbnailUrl,
    }));
  const firstPostId = posts[0]?.id;
  const articleQuery = usePublicBlogPost(userId, String(firstPostId ?? ''), page === 'article' && Boolean(firstPostId));
  const article = articleQuery.isFetchedAfterMount && articleQuery.isSuccess ? {
    ...articleQuery.data,
    backHref: blogUrl,
    category: categoryName(articleQuery.data.categoryId),
  } : {
    id: 0, title: '글 제목 미리보기', bodyMarkdown: '공개 글이 있으면 실제 글을 미리 볼 수 있습니다.', publishedAt: null, backHref: blogUrl,
  };
  const categories = [
    { id: 'all', name: '전체 글', href: blogUrl, selected: true },
    ...categoryRows.map(category => ({ id: category.id, name: category.name, href: `${blogUrl}?categoryId=${category.id}` })),
    { id: 0, name: '미분류', href: `${blogUrl}?categoryId=0` },
  ];

  const publishedConfig = settings.data?.publishedConfig ?? null;
  const config = draft ?? settings.data?.draftConfig ?? publishedConfig ?? defaultBlogDisplayConfig;
  const activeConfig = comparePublished && publishedConfig ? publishedConfig : config;
  const blocks = config[page];
  const selected = blocks.find(block => block.id === selection);
  const busy = saveDraft.isLoading || publish.isLoading || fileUpload.isLoading;
  const ready = settings.isSuccess && settings.isFetchedAfterMount;
  const isEditingCanvas = viewMode === 'edit' && !comparePublished;

  const commitConfig = useCallback((next: BlogDisplayConfig, recordHistory = true) => {
    if (recordHistory) {
      const now = Date.now();
      if (now - lastHistoryAt.current > HISTORY_COALESCE_MS || history.length === 0) {
        setHistory(prev => [...prev.slice(-(MAX_HISTORY - 1)), cloneConfig(config)]);
      }
      lastHistoryAt.current = now;
      setFuture([]);
    }
    setComparePublished(false);
    setDraft(next);
    setNotice(undefined);
  }, [config, history.length]);

  const undo = useCallback(() => {
    if (!history.length || busy) return;
    const previous = history[history.length - 1];
    lastHistoryAt.current = 0;
    setHistory(prev => prev.slice(0, -1));
    setFuture(prev => [cloneConfig(config), ...prev.slice(0, MAX_HISTORY - 1)]);
    setComparePublished(false);
    setDraft(previous);
    setNotice(undefined);
  }, [busy, config, history]);

  const redo = useCallback(() => {
    if (!future.length || busy) return;
    const next = future[0];
    lastHistoryAt.current = 0;
    setFuture(prev => prev.slice(1));
    setHistory(prev => [...prev.slice(-(MAX_HISTORY - 1)), cloneConfig(config)]);
    setComparePublished(false);
    setDraft(next);
    setNotice(undefined);
  }, [busy, config, future]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableElement(event.target)) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  const selectBlock = (id?: string) => {
    setSelection(id);
    if (id) setInspectorTab('selected');
  };

  const setBlocks = (next: BlogBlock[], recordHistory = true) => {
    commitConfig({ ...config, [page]: next }, recordHistory);
  };

  const updateBlock = (id: string, update: Partial<BlogBlock>, recordHistory = true) => {
    const nextBlocks = config[page].map(block => (block.id === id ? { ...block, ...update } : block));
    commitConfig({ ...config, [page]: nextBlocks }, recordHistory);
  };

  const updateBlockDirect = (id: string, update: Partial<BlogBlock>) => {
    setDraft(current => {
      const value = current ?? config;
      return { ...value, [page]: value[page].map(block => (block.id === id ? { ...block, ...update } : block)) };
    });
    setNotice(undefined);
  };

  const canAdd = (type: BlogBlockType) => !busy && blocks.length < 24
    && (!requiredBlogBlocks[page].includes(type) || !blocks.some(block => block.type === type))
    && (type !== 'FEATURED_POST' || Boolean(firstPostId));

  const addBlock = (type: BlogBlockType, target?: DropTarget) => {
    if (!canAdd(type)) return;
    const block: BlogBlock = {
      id: crypto.randomUUID(),
      type,
      span: target?.blockId && (target.side === 'left' || target.side === 'right') ? 4 : 12,
      breakBefore: false,
      ...(type === 'FEATURED_POST' && { postId: firstPostId }),
      ...(type === 'LATEST_POSTS' && { layout: 'LIST' as BlogPostsLayout }),
      ...(type === 'CATEGORIES' && { orientation: 'HORIZONTAL' as BlogCategoryOrientation }),
      ...(type === 'PROFILE' && { text: `${userId}의 블로그`, subtitle: '블로그 소개를 입력해 보세요.', align: 'LEFT' as BlogBlockAlign }),
      ...(type === 'LINKS' && { text: '바로가기', links: [] }),
      ...(type === 'IMAGE' && { align: 'CENTER' as BlogBlockAlign }),
      ...(type === 'QUOTE' && { text: '기억에 남는 문장을 적어 보세요.', align: 'LEFT' as BlogBlockAlign }),
      ...(type === 'CALLOUT' && { text: '안내', subtitle: '방문자에게 전하고 싶은 공지나 안내 문구를 적어 보세요.' }),
      ...(type === 'SPACER' && { spacerSize: 'MD' as BlogSpacerSize }),
    };
    setBlocks(placeBlogBlock(blocks, block, target?.blockId, target?.side));
    selectBlock(block.id);
  };

  const duplicateBlock = (block: BlogBlock) => {
    if (busy || blocks.length >= 24 || requiredBlogBlocks[page].includes(block.type)) return;
    const copy: BlogBlock = {
      ...block,
      id: crypto.randomUUID(),
      ...(block.links ? { links: block.links.map(item => ({ ...item })) } : {}),
    };
    setBlocks(placeBlogBlock(blocks, copy, block.id, 'below'));
    selectBlock(copy.id);
  };

  const removeBlockById = (id: string) => {
    const target = blocks.find(item => item.id === id);
    if (!target || requiredBlogBlocks[page].includes(target.type)) return;
    setBlocks(removeBlogBlock(blocks, id));
    if (selection === id) setSelection(undefined);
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
      selectBlock(block.id);
    }
  };

  const startResize = (event: ReactPointerEvent<HTMLDivElement>, block: BlogBlock) => {
    if (event.button !== 0 || !grid.current || mobile || busy) return;
    event.preventDefault();
    endResize.current?.();
    selectBlock(block.id);
    const start = event.clientX;
    const pointer = event.pointerId;
    const gridWidth = grid.current.clientWidth;
    if (!gridWidth) return;
    let previous = block.span;
    let recorded = false;
    const snapshot = cloneConfig(config);
    const move = (pointerEvent: PointerEvent) => {
      if (pointerEvent.pointerId !== pointer) return;
      const span = Math.max(1, Math.min(12, block.span + Math.round((pointerEvent.clientX - start) / (gridWidth / 12))));
      if (span !== previous) {
        if (!recorded) {
          recorded = true;
          setHistory(prev => [...prev.slice(-(MAX_HISTORY - 1)), snapshot]);
          setFuture([]);
        }
        previous = span;
        updateBlockDirect(block.id, { span });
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
    const hasInvalidLink = [...config.home, ...config.article].some(block => (
      block.type === 'LINKS' && (block.links ?? []).some(item => {
        const hasInput = Boolean(item.label.trim() || item.url.trim());
        return hasInput && (!item.label.trim() || !isValidBlogExternalUrl(item.url));
      })
    ));
    if (hasInvalidLink) {
      setNotice({ error: true, text: '링크 버튼의 이름과 주소(https://...)를 확인해 주세요.' });
      return;
    }
    mutationLock.current = true;
    setNotice(undefined);
    try {
      const sanitized = sanitizeBlogDisplayConfig(config);
      await (makePublic ? publish : saveDraft).mutateAsync(sanitized);
      lastHistoryAt.current = 0;
      setDraft(undefined);
      setHistory([]);
      setFuture([]);
      setNotice({ error: false, text: makePublic ? '방문자 화면에 적용했습니다.' : '임시 저장했습니다.' });
    } catch {
      setNotice({ error: true, text: '저장하지 못했습니다. 편집 내용은 화면에 남아 있습니다.' });
    } finally {
      mutationLock.current = false;
    }
  };

  const reorderBlock = (block: BlogBlock, direction: -1 | 1) => {
    const index = blocks.findIndex(item => item.id === block.id);
    const target = blocks[index + direction];
    if (target) setBlocks(placeBlogBlock(blocks, block, target.id, direction === -1 ? 'left' : 'right'));
  };

  const applyThemePreset = (preset: typeof themePresets[number]) => {
    commitConfig({
      ...config,
      theme: { background: preset.background, accent: preset.accent, font: preset.font, mood: preset.mood },
    });
  };

  const applyStarterTemplate = (template: typeof blogStarterTemplates[number]) => {
    commitConfig(cloneConfig(template.config));
    setSelection(undefined);
    setComparePublished(false);
    setNotice({ error: false, text: `'${template.name}' 템플릿을 적용했습니다. 되돌리기로 언제든 복구할 수 있습니다.` });
  };

  const handleBlockImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !selected) return;
    try {
      const uploaded = await fileUpload.mutateAsync({ uploadFile: file, directory: 'blog' });
      const normalized = normalizeBlogImageUrl(uploaded.url);
      if (!isAllowedBlogImageUrl(normalized)) {
        setNotice({ error: true, text: '허용되지 않은 이미지 주소입니다.' });
        return;
      }
      updateBlock(selected.id, { imageUrl: normalized });
    } catch {
      setNotice({ error: true, text: '이미지를 올리지 못했습니다. 다시 시도해 주세요.' });
    }
  };

  const updateLinkItem = (block: BlogBlock, index: number, patch: Partial<BlogLinkItem>) => {
    const nextLinks = (block.links ?? []).map((item, idx) => (idx === index ? { ...item, ...patch } : item));
    updateBlock(block.id, { links: nextLinks });
  };

  const addLinkItem = (block: BlogBlock) => {
    const current = block.links ?? [];
    if (current.length >= 8) return;
    updateBlock(block.id, { links: [...current, { label: '', url: '' }] });
  };

  const removeLinkItem = (block: BlogBlock, index: number) => {
    const nextLinks = (block.links ?? []).filter((_, idx) => idx !== index);
    updateBlock(block.id, { links: nextLinks });
  };

  const canvasBg = /^#[0-9a-f]{6}$/i.test(activeConfig.theme.background) ? activeConfig.theme.background : '#FFFFFF';

  return (
    <Box sx={{ bgcolor: '#FAF8F5', minHeight: 'calc(100vh - 64px)', pb: 4 }}>
      <Paper
        elevation={0}
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          bgcolor: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid #EAE4DC',
          borderRadius: 0,
          px: { xs: 2, sm: 3, md: 4 },
          py: 1.5,
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          gap={1.5}
          sx={{ mx: 'auto', maxWidth: 1440 }}
        >
          <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1.25}>
            <Button
              component={Link}
              to="/forjun/blog"
              size="small"
              startIcon={<ArrowBackRounded sx={{ fontSize: 18 }} />}
              sx={{
                borderRadius: 999,
                px: 1.5,
                color: '#5C554C',
                fontWeight: 600,
                textTransform: 'none',
                '&:hover': { bgcolor: '#EFEAE2', color: '#23201C' },
              }}
            >
              내 블로그
            </Button>
            <Typography component="h1" variant="h6" sx={{ fontWeight: 800, color: '#23201C', letterSpacing: '-0.02em' }}>
              블로그 꾸미기
            </Typography>
            {draft && (
              <Chip
                size="small"
                label="저장 안 됨"
                sx={{ bgcolor: '#FDF3E3', color: '#8C5A1B', fontWeight: 700, fontSize: '0.75rem' }}
              />
            )}
            <Stack direction="row" spacing={0.5} sx={{ ml: { sm: 0.5 } }}>
              <Tooltip title="되돌리기 (Ctrl+Z)">
                <span>
                  <IconButton
                    type="button"
                    size="small"
                    disabled={!history.length || busy}
                    onClick={undo}
                    aria-label="되돌리기"
                    sx={{ border: '1px solid #E5DFD6', bgcolor: '#FFFFFF', color: '#3A352F' }}
                  >
                    <UndoRounded fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="다시 실행 (Ctrl+Y)">
                <span>
                  <IconButton
                    type="button"
                    size="small"
                    disabled={!future.length || busy}
                    onClick={redo}
                    aria-label="다시 실행"
                    sx={{ border: '1px solid #E5DFD6', bgcolor: '#FFFFFF', color: '#3A352F' }}
                  >
                    <RedoRounded fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </Stack>
          </Stack>

          <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
            <Button
              component={Link}
              to={blogUrl}
              target="_blank"
              rel="noopener noreferrer"
              endIcon={<OpenInNewRounded sx={{ fontSize: 15 }} />}
              sx={{
                borderRadius: 999,
                px: 1.75,
                minHeight: 38,
                color: '#5C554C',
                textTransform: 'none',
                '&:hover': { bgcolor: '#EFEAE2', color: '#23201C' },
              }}
            >
              방문자 화면 보기
            </Button>
            <Button
              variant="outlined"
              disabled={!ready || busy}
              onClick={() => persist(false)}
              sx={{
                borderRadius: 999,
                px: 2.25,
                minHeight: 38,
                textTransform: 'none',
                borderColor: '#DCD4C9',
                color: '#3A352F',
                bgcolor: '#FFFFFF',
                '&:hover': { borderColor: '#B8ADA0', bgcolor: '#F5F1EB' },
              }}
            >
              임시 저장
            </Button>
            <Button
              variant="contained"
              disableElevation
              disabled={!ready || busy}
              onClick={() => persist(true)}
              sx={{
                borderRadius: 999,
                px: 2.5,
                minHeight: 38,
                fontWeight: 700,
                textTransform: 'none',
                bgcolor: '#3D5A4C',
                '&:hover': { bgcolor: '#2F473B' },
              }}
            >
              방문자 화면에 적용
            </Button>
          </Stack>
        </Stack>
      </Paper>

      <Stack spacing={2.5} sx={{ mx: 'auto', maxWidth: 1440, px: { xs: 2, sm: 3, md: 4 }, pt: 3 }}>
        {notice && <Alert severity={notice.error ? 'error' : 'success'} sx={{ borderRadius: 3 }}>{notice.text}</Alert>}
        {settings.isError && (
          <Alert severity="error" sx={{ borderRadius: 3 }} action={<Button onClick={() => settings.refetch()}>다시 시도</Button>}>
            꾸미기 설정을 불러오지 못했습니다.
          </Alert>
        )}
        {!settings.isError && !ready && (
          <Skeleton variant="rounded" height={400} sx={{ borderRadius: 4 }} role="status" aria-label="꾸미기 설정 불러오는 중" />
        )}

        {ready && (
          <>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5}>
              <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1.25}>
                <ToggleButtonGroup
                  value={page}
                  exclusive
                  size="small"
                  aria-label="편집할 화면"
                  disabled={busy}
                  onChange={(_, value: BlogDisplayPage | null) => {
                    if (value) {
                      setPage(value);
                      setSelection(undefined);
                      if (inspectorTab === 'selected') setInspectorTab('add');
                    }
                  }}
                  sx={{
                    bgcolor: '#EFECE6',
                    p: 0.5,
                    borderRadius: 999,
                    '& .MuiToggleButton-root': {
                      border: 0,
                      borderRadius: 999,
                      px: 2,
                      py: 0.6,
                      color: '#5C554C',
                      fontWeight: 600,
                      textTransform: 'none',
                      '&.Mui-selected': { bgcolor: '#FFFFFF', color: '#23201C', boxShadow: '0 1px 4px rgba(35,32,28,0.08)' },
                    },
                  }}
                >
                  <ToggleButton value="home">블로그 홈</ToggleButton>
                  <ToggleButton value="article">글 상세</ToggleButton>
                </ToggleButtonGroup>

                <ToggleButtonGroup
                  value={viewMode}
                  exclusive
                  size="small"
                  aria-label="캔버스 모드"
                  disabled={busy}
                  onChange={(_, value: ViewMode | null) => {
                    if (value) {
                      setViewMode(value);
                      setComparePublished(false);
                    }
                  }}
                  sx={{
                    bgcolor: '#EFECE6',
                    p: 0.5,
                    borderRadius: 999,
                    '& .MuiToggleButton-root': {
                      border: 0,
                      borderRadius: 999,
                      px: 1.75,
                      py: 0.6,
                      color: '#5C554C',
                      fontWeight: 600,
                      textTransform: 'none',
                      gap: 0.5,
                      '&.Mui-selected': { bgcolor: '#FFFFFF', color: '#23201C', boxShadow: '0 1px 4px rgba(35,32,28,0.08)' },
                    },
                  }}
                >
                  <ToggleButton value="edit">
                    <EditOutlined sx={{ fontSize: 16 }} />
                    편집
                  </ToggleButton>
                  <ToggleButton value="preview">
                    <VisibilityOutlined sx={{ fontSize: 16 }} />
                    실제 미리보기
                  </ToggleButton>
                </ToggleButtonGroup>

                {publishedConfig && (
                  <Button
                    type="button"
                    size="small"
                    variant={comparePublished ? 'contained' : 'outlined'}
                    disableElevation
                    startIcon={<CompareArrowsRounded sx={{ fontSize: 17 }} />}
                    onClick={() => setComparePublished(prev => !prev)}
                    aria-pressed={comparePublished}
                    sx={{
                      borderRadius: 999,
                      px: 1.75,
                      minHeight: 36,
                      fontWeight: 600,
                      textTransform: 'none',
                      ...(comparePublished
                        ? { bgcolor: '#3D5A4C', color: '#FFFFFF', '&:hover': { bgcolor: '#2F473B' } }
                        : { borderColor: '#DCD4C9', color: '#3A352F', bgcolor: '#FFFFFF', '&:hover': { bgcolor: '#F5F1EB' } }),
                    }}
                  >
                    현재 공개 중 보기
                  </Button>
                )}
              </Stack>

              <ToggleButtonGroup
                value={mobile ? 'mobile' : 'desktop'}
                exclusive
                size="small"
                aria-label="미리보기 크기"
                disabled={busy}
                onChange={(_, value: string | null) => { if (value) setMobile(value === 'mobile'); }}
                sx={{
                  bgcolor: '#EFECE6',
                  p: 0.5,
                  borderRadius: 999,
                  '& .MuiToggleButton-root': {
                    border: 0,
                    borderRadius: 999,
                    px: 2,
                    py: 0.6,
                    color: '#5C554C',
                    fontWeight: 600,
                    textTransform: 'none',
                    '&.Mui-selected': { bgcolor: '#FFFFFF', color: '#23201C', boxShadow: '0 1px 4px rgba(35,32,28,0.08)' },
                  },
                }}
              >
                <ToggleButton value="desktop">데스크톱</ToggleButton>
                <ToggleButton value="mobile">모바일</ToggleButton>
              </ToggleButtonGroup>
            </Stack>

            {comparePublished && (
              <Alert
                severity="info"
                sx={{ borderRadius: 3 }}
                action={<Button size="small" color="inherit" onClick={() => setComparePublished(false)}>편집 화면으로 돌아가기</Button>}
              >
                현재 방문자에게 공개 중인 화면을 비교하고 있습니다.
              </Alert>
            )}

            <DndContext
              sensors={sensors}
              collisionDetection={args => (args.pointerCoordinates ? pointerWithin(args) : closestCenter(args))}
              onDragStart={({ active: item }) => setActive(item.data.current as DragSource)}
              onDragCancel={() => setActive(undefined)}
              onDragEnd={finishDrag}
            >
              <Box sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1fr) clamp(300px, 28vw, 360px)' },
                gap: 2.5,
                alignItems: 'start',
              }}>
                <Paper
                  elevation={0}
                  sx={{
                    p: { xs: 1.5, sm: 2.5 },
                    bgcolor: '#ECE7DF',
                    border: '1px solid #DFD8CE',
                    borderRadius: 4,
                    minWidth: 0,
                  }}
                >
                  <Box
                    ref={grid}
                    sx={{
                      mx: 'auto',
                      maxWidth: mobile ? 390 : '100%',
                      minWidth: 0,
                      borderRadius: 3,
                      overflow: isEditingCanvas ? 'visible' : 'hidden',
                      border: '1px solid rgba(35, 32, 28, 0.1)',
                      boxShadow: '0 8px 28px rgba(35, 32, 28, 0.08)',
                      bgcolor: canvasBg,
                    }}
                  >
                    <Box sx={{ borderRadius: '12px 12px 0 0', overflow: 'hidden' }}>
                      <BlogVisitorHeader
                        userId={userId}
                        title={`${userId}의 블로그`}
                        backToBlog={page === 'article'}
                        preview
                        mobile={mobile}
                        theme={activeConfig.theme}
                      />
                    </Box>

                    <Box sx={{ pt: isEditingCanvas ? 3 : 0, pb: 1, px: { xs: 0.5, sm: 1.5 } }}>
                      <BlogDisplay
                        config={activeConfig}
                        page={page}
                        mobile={mobile}
                        preview
                        userId={userId}
                        blogTitle={`${userId}의 블로그`}
                        categories={categories}
                        posts={posts}
                        article={article}
                        onInlineChange={isEditingCanvas ? (blockId, patch) => updateBlock(blockId, patch) : undefined}
                        renderBlock={isEditingCanvas ? (block, content) => {
                          const blockIndex = blocks.findIndex(item => item.id === block.id);
                          const isRequired = requiredBlogBlocks[page].includes(block.type);
                          return (
                            <EditorBlock
                              key={block.id}
                              block={block}
                              selected={selection === block.id}
                              active={Boolean(active)}
                              mobile={mobile}
                              disabled={busy}
                              canMoveBack={blockIndex > 0}
                              canMoveForward={blockIndex >= 0 && blockIndex < blocks.length - 1}
                              canDuplicate={!isRequired && blocks.length < 24}
                              canRemove={!isRequired}
                              select={() => selectBlock(block.id)}
                              resize={event => startResize(event, block)}
                              onSetSpan={span => updateBlock(block.id, { span })}
                              onMove={direction => reorderBlock(block, direction)}
                              onDuplicate={() => duplicateBlock(block)}
                              onRemove={() => removeBlockById(block.id)}
                            >
                              {content}
                            </EditorBlock>
                          );
                        } : undefined}
                      />
                      {isEditingCanvas && (
                        <Box sx={{ px: { xs: 1.5, sm: 2.5 }, pb: 1.5 }}>
                          <EndDrop active={Boolean(active)} />
                        </Box>
                      )}
                    </Box>
                  </Box>
                </Paper>

                <Paper
                  component="aside"
                  aria-label="블로그 편집 도구"
                  elevation={0}
                  sx={{
                    bgcolor: '#FFFFFF',
                    border: '1px solid #EAE4DC',
                    borderRadius: 4,
                    overflow: 'hidden',
                    minWidth: 0,
                    position: { md: 'sticky' },
                    top: { md: 84 },
                  }}
                >
                  <Tabs
                    value={inspectorTab}
                    onChange={(_, next: InspectorTab) => setInspectorTab(next)}
                    variant="fullWidth"
                    aria-label="편집 도구 탭"
                    sx={{
                      borderBottom: '1px solid #EFEAE2',
                      '& .MuiTab-root': {
                        minWidth: 0,
                        px: 0.75,
                        py: 1.5,
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        color: '#7D7469',
                        textTransform: 'none',
                        '&.Mui-selected': { color: '#23201C', fontWeight: 700 },
                      },
                      '& .MuiTabs-indicator': { bgcolor: '#3D5A4C', height: 2.5 },
                    }}
                  >
                    <Tab value="templates" label="템플릿" />
                    <Tab value="add" label="요소 추가" />
                    <Tab value="selected" label={selected ? '선택 요소 ●' : '선택 요소'} />
                    <Tab value="style" label="스타일" />
                  </Tabs>

                  <Box sx={{ p: 2.25, maxHeight: { md: 'calc(100vh - 170px)' }, overflowY: 'auto' }}>
                    {inspectorTab === 'templates' && (
                      <Stack component="section" spacing={1.5} aria-label="원클릭 템플릿">
                        <Typography variant="body2" sx={{ color: '#6F675E', lineHeight: 1.55 }}>
                          마음에 드는 완성형 템플릿을 한 번에 적용해 보세요. 적용 후 되돌리기로 언제든 복구할 수 있습니다.
                        </Typography>
                        {blogStarterTemplates.map(template => (
                          <Box
                            key={template.id}
                            component="button"
                            type="button"
                            disabled={busy}
                            onClick={() => applyStarterTemplate(template)}
                            sx={{
                              width: '100%',
                              p: 1.5,
                              borderRadius: 2.5,
                              border: '1px solid #E5DFD6',
                              bgcolor: '#FAF8F5',
                              cursor: 'pointer',
                              textAlign: 'left',
                              transition: 'border-color 0.15s ease, transform 0.15s ease',
                              '&:hover': { borderColor: '#3D5A4C', transform: 'translateY(-1px)' },
                            }}
                          >
                            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                              <Stack direction="row" spacing={0.75} alignItems="center">
                                <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: template.config.theme.background, border: '1px solid rgba(0,0,0,0.18)' }} />
                                <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: template.config.theme.accent }} />
                              </Stack>
                              <Chip
                                size="small"
                                label={moodOptions.find(option => option.value === (template.config.theme.mood ?? 'CLEAN'))?.label ?? '단정하게'}
                                sx={{ height: 20, fontSize: '0.7rem', bgcolor: '#EFECE6', color: '#4E473F', fontWeight: 600 }}
                              />
                            </Stack>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#23201C', mb: 0.25 }}>
                              {template.name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#6F675E', display: 'block', lineHeight: 1.45 }}>
                              {template.description}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                    )}

                    {inspectorTab === 'add' && (
                      <Box component="section" aria-label="요소 목록">
                        <Typography variant="body2" sx={{ color: '#6F675E', mb: 1.5, lineHeight: 1.5 }}>
                          원하는 요소를 캔버스로 끌어다 놓거나 추가 버튼을 눌러 배치해 보세요.
                        </Typography>
                        {blockGroups.map(group => {
                          const choices = group.types.filter(type => blogPageBlocks[page].includes(type));
                          return choices.length > 0 && (
                            <Box key={group.name} sx={{ mt: 1.75, '&:first-of-type': { mt: 0 } }}>
                              <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700, display: 'block', mb: 0.5 }}>
                                {group.name}
                              </Typography>
                              {choices.map(type => (
                                <PaletteBlock key={type} type={type} disabled={!canAdd(type)} add={() => addBlock(type)} />
                              ))}
                            </Box>
                          );
                        })}
                      </Box>
                    )}

                    {inspectorTab === 'selected' && (
                      <Stack component="section" spacing={1.5} aria-label="선택한 요소 설정">
                        {!selected ? (
                          <Box sx={{ py: 4, textAlign: 'center' }}>
                            <Typography variant="body2" sx={{ color: '#6F675E', lineHeight: 1.65 }}>
                              왼쪽 캔버스에서 꾸밀 요소를 클릭해 선택해 주세요.
                            </Typography>
                          </Box>
                        ) : (
                          <>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#23201C' }}>
                              {blogBlockLabels[selected.type]} 설정
                            </Typography>
                            <TextField
                              select
                              label="너비"
                              size="small"
                              value={selected.span}
                              disabled={busy}
                              onChange={event => updateBlock(selected.id, { span: Number(event.target.value) })}
                            >
                              {Array.from({ length: 12 }, (_, index) => index + 1)
                                .map(span => <MenuItem key={span} value={span}>{span} / 12칸</MenuItem>)}
                            </TextField>

                            {(selected.type === 'INTRO' || selected.type === 'PROFILE') && (
                              <>
                                <TextField
                                  label={selected.type === 'PROFILE' ? '이름 / 닉네임' : '블로그 제목'}
                                  size="small"
                                  value={selected.text ?? ''}
                                  inputProps={{ maxLength: selected.type === 'PROFILE' ? 100 : 1000 }}
                                  disabled={busy}
                                  onChange={event => updateBlock(selected.id, { text: event.target.value })}
                                />
                                <TextField
                                  label="한 줄 소개"
                                  multiline
                                  minRows={2}
                                  size="small"
                                  value={selected.subtitle ?? ''}
                                  inputProps={{ maxLength: 300 }}
                                  disabled={busy}
                                  onChange={event => updateBlock(selected.id, { subtitle: event.target.value })}
                                />
                                <Box>
                                  <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700, display: 'block', mb: 0.75 }}>
                                    정렬
                                  </Typography>
                                  <ToggleButtonGroup
                                    value={selected.align ?? 'LEFT'}
                                    exclusive
                                    size="small"
                                    fullWidth
                                    disabled={busy}
                                    onChange={(_, value: BlogBlockAlign | null) => {
                                      if (value) updateBlock(selected.id, { align: value });
                                    }}
                                  >
                                    <ToggleButton value="LEFT">좌측 정렬</ToggleButton>
                                    <ToggleButton value="CENTER">중앙 정렬</ToggleButton>
                                  </ToggleButtonGroup>
                                </Box>
                                <Stack spacing={1}>
                                  <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700 }}>
                                    {selected.type === 'PROFILE' ? '프로필 사진' : '커버 배너 이미지'}
                                  </Typography>
                                  <input
                                    ref={imageInputRef}
                                    type="file"
                                    accept="image/*"
                                    hidden
                                    onChange={handleBlockImageUpload}
                                  />
                                  {isAllowedBlogImageUrl(selected.imageUrl) && (
                                    <Box
                                      component="img"
                                      src={resolveBlogImageSrc(selected.imageUrl)}
                                      alt=""
                                      sx={{
                                        width: selected.type === 'PROFILE' ? 72 : '100%',
                                        height: selected.type === 'PROFILE' ? 72 : 110,
                                        borderRadius: selected.type === 'PROFILE' ? '50%' : 2,
                                        objectFit: 'cover',
                                        border: '1px solid #E5DFD6',
                                      }}
                                    />
                                  )}
                                  <Stack direction="row" spacing={1}>
                                    <Button
                                      type="button"
                                      size="small"
                                      variant="outlined"
                                      disabled={busy}
                                      startIcon={<AddPhotoAlternateOutlined />}
                                      onClick={() => imageInputRef.current?.click()}
                                      sx={{ borderRadius: 999, borderColor: '#DCD4C9', color: '#3A352F', textTransform: 'none' }}
                                    >
                                      {selected.type === 'PROFILE' ? '프로필 사진 올리기' : '커버 사진 올리기'}
                                    </Button>
                                    {selected.imageUrl && (
                                      <Button
                                        type="button"
                                        size="small"
                                        color="error"
                                        disabled={busy}
                                        onClick={() => updateBlock(selected.id, { imageUrl: undefined })}
                                        sx={{ borderRadius: 999, textTransform: 'none' }}
                                      >
                                        사진 제거
                                      </Button>
                                    )}
                                  </Stack>
                                </Stack>
                              </>
                            )}

                            {selected.type === 'CATEGORIES' && (
                              <Box>
                                <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700, display: 'block', mb: 0.75 }}>
                                  표시 방향
                                </Typography>
                                <ToggleButtonGroup
                                  value={selected.orientation ?? 'HORIZONTAL'}
                                  exclusive
                                  size="small"
                                  fullWidth
                                  disabled={busy}
                                  onChange={(_, value: BlogCategoryOrientation | null) => {
                                    if (value) updateBlock(selected.id, { orientation: value });
                                  }}
                                >
                                  <ToggleButton value="HORIZONTAL">가로형</ToggleButton>
                                  <ToggleButton value="VERTICAL">세로형</ToggleButton>
                                </ToggleButtonGroup>
                              </Box>
                            )}

                            {selected.type === 'IMAGE' && (
                              <>
                                <Stack spacing={1}>
                                  <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700 }}>
                                    사진 배너
                                  </Typography>
                                  <input
                                    ref={imageInputRef}
                                    type="file"
                                    accept="image/*"
                                    hidden
                                    onChange={handleBlockImageUpload}
                                  />
                                  {isAllowedBlogImageUrl(selected.imageUrl) && (
                                    <Box
                                      component="img"
                                      src={resolveBlogImageSrc(selected.imageUrl)}
                                      alt=""
                                      sx={{
                                        width: '100%',
                                        height: 120,
                                        borderRadius: 2,
                                        objectFit: 'cover',
                                        border: '1px solid #E5DFD6',
                                      }}
                                    />
                                  )}
                                  <Stack direction="row" spacing={1}>
                                    <Button
                                      type="button"
                                      size="small"
                                      variant="outlined"
                                      disabled={busy}
                                      startIcon={<AddPhotoAlternateOutlined />}
                                      onClick={() => imageInputRef.current?.click()}
                                      sx={{ borderRadius: 999, borderColor: '#DCD4C9', color: '#3A352F', textTransform: 'none' }}
                                    >
                                      사진 올리기
                                    </Button>
                                    {selected.imageUrl && (
                                      <Button
                                        type="button"
                                        size="small"
                                        color="error"
                                        disabled={busy}
                                        onClick={() => updateBlock(selected.id, { imageUrl: undefined })}
                                        sx={{ borderRadius: 999, textTransform: 'none' }}
                                      >
                                        사진 제거
                                      </Button>
                                    )}
                                  </Stack>
                                </Stack>
                                <TextField
                                  label="캡션 (선택)"
                                  size="small"
                                  value={selected.text ?? ''}
                                  inputProps={{ maxLength: 200 }}
                                  disabled={busy}
                                  onChange={event => updateBlock(selected.id, { text: event.target.value })}
                                />
                                <Box>
                                  <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700, display: 'block', mb: 0.75 }}>
                                    캡션 정렬
                                  </Typography>
                                  <ToggleButtonGroup
                                    value={selected.align ?? 'LEFT'}
                                    exclusive
                                    size="small"
                                    fullWidth
                                    disabled={busy}
                                    onChange={(_, value: BlogBlockAlign | null) => {
                                      if (value) updateBlock(selected.id, { align: value });
                                    }}
                                  >
                                    <ToggleButton value="LEFT">좌측 정렬</ToggleButton>
                                    <ToggleButton value="CENTER">중앙 정렬</ToggleButton>
                                  </ToggleButtonGroup>
                                </Box>
                              </>
                            )}

                            {selected.type === 'QUOTE' && (
                              <>
                                <TextField
                                  label="인용 문구"
                                  multiline
                                  minRows={3}
                                  size="small"
                                  value={selected.text ?? ''}
                                  inputProps={{ maxLength: 500 }}
                                  disabled={busy}
                                  onChange={event => updateBlock(selected.id, { text: event.target.value })}
                                />
                                <TextField
                                  label="출처 (선택)"
                                  size="small"
                                  value={selected.subtitle ?? ''}
                                  inputProps={{ maxLength: 100 }}
                                  disabled={busy}
                                  onChange={event => updateBlock(selected.id, { subtitle: event.target.value })}
                                />
                                <Box>
                                  <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700, display: 'block', mb: 0.75 }}>
                                    정렬
                                  </Typography>
                                  <ToggleButtonGroup
                                    value={selected.align ?? 'LEFT'}
                                    exclusive
                                    size="small"
                                    fullWidth
                                    disabled={busy}
                                    onChange={(_, value: BlogBlockAlign | null) => {
                                      if (value) updateBlock(selected.id, { align: value });
                                    }}
                                  >
                                    <ToggleButton value="LEFT">좌측 정렬</ToggleButton>
                                    <ToggleButton value="CENTER">중앙 정렬</ToggleButton>
                                  </ToggleButtonGroup>
                                </Box>
                              </>
                            )}

                            {selected.type === 'CALLOUT' && (
                              <>
                                <TextField
                                  label="안내 제목"
                                  size="small"
                                  value={selected.text ?? ''}
                                  inputProps={{ maxLength: 100 }}
                                  disabled={busy}
                                  onChange={event => updateBlock(selected.id, { text: event.target.value })}
                                />
                                <TextField
                                  label="안내 내용"
                                  multiline
                                  minRows={3}
                                  size="small"
                                  value={selected.subtitle ?? ''}
                                  inputProps={{ maxLength: 500 }}
                                  disabled={busy}
                                  onChange={event => updateBlock(selected.id, { subtitle: event.target.value })}
                                />
                              </>
                            )}

                            {selected.type === 'SPACER' && (
                              <Box>
                                <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700, display: 'block', mb: 0.75 }}>
                                  여백 크기
                                </Typography>
                                <ToggleButtonGroup
                                  value={selected.spacerSize ?? 'MD'}
                                  exclusive
                                  size="small"
                                  fullWidth
                                  disabled={busy}
                                  onChange={(_, value: BlogSpacerSize | null) => {
                                    if (value) updateBlock(selected.id, { spacerSize: value });
                                  }}
                                >
                                  <ToggleButton value="SM">작게</ToggleButton>
                                  <ToggleButton value="MD">보통</ToggleButton>
                                  <ToggleButton value="LG">크게</ToggleButton>
                                </ToggleButtonGroup>
                              </Box>
                            )}

                            {selected.type === 'TEXT' && (
                              <TextField
                                label="텍스트"
                                multiline
                                minRows={3}
                                value={selected.text ?? ''}
                                inputProps={{ maxLength: 1000 }}
                                disabled={busy}
                                onChange={event => updateBlock(selected.id, { text: event.target.value })}
                              />
                            )}

                            {selected.type === 'LATEST_POSTS' && (
                              <TextField
                                select
                                label="글 목록 레이아웃"
                                size="small"
                                value={selected.layout ?? 'LIST'}
                                disabled={busy}
                                onChange={event => updateBlock(selected.id, { layout: event.target.value as BlogPostsLayout })}
                              >
                                {postLayouts.map(layout => (
                                  <MenuItem key={layout.value} value={layout.value}>{layout.label}</MenuItem>
                                ))}
                              </TextField>
                            )}

                            {selected.type === 'LINKS' && (
                              <Stack spacing={1.25}>
                                <TextField
                                  label="섹션 제목"
                                  size="small"
                                  value={selected.text ?? ''}
                                  inputProps={{ maxLength: 100 }}
                                  disabled={busy}
                                  onChange={event => updateBlock(selected.id, { text: event.target.value })}
                                />
                                <Stack direction="row" justifyContent="space-between" alignItems="center">
                                  <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700 }}>
                                    링크 목록 ({(selected.links ?? []).length} / 8)
                                  </Typography>
                                  <Button
                                    type="button"
                                    size="small"
                                    startIcon={<AddRounded />}
                                    disabled={busy || (selected.links ?? []).length >= 8}
                                    onClick={() => addLinkItem(selected)}
                                    sx={{ borderRadius: 999, textTransform: 'none', color: '#3D5A4C', fontWeight: 700 }}
                                  >
                                    링크 추가
                                  </Button>
                                </Stack>
                                {(selected.links ?? []).map((item, idx) => {
                                  const invalidUrl = Boolean(item.url.trim()) && !isValidBlogExternalUrl(item.url);
                                  return (
                                    <Stack key={idx} spacing={0.75} sx={{ p: 1.25, borderRadius: 2, bgcolor: '#FAF8F5', border: '1px solid #EAE4DC' }}>
                                      <Stack direction="row" spacing={0.75} alignItems="center">
                                        <TextField
                                          label="버튼 이름"
                                          size="small"
                                          fullWidth
                                          value={item.label}
                                          inputProps={{ maxLength: 40 }}
                                          disabled={busy}
                                          onChange={event => updateLinkItem(selected, idx, { label: event.target.value })}
                                        />
                                        <IconButton
                                          type="button"
                                          size="small"
                                          color="error"
                                          disabled={busy}
                                          aria-label={`링크 ${idx + 1} 삭제`}
                                          onClick={() => removeLinkItem(selected, idx)}
                                        >
                                          <DeleteOutlineRounded fontSize="small" />
                                        </IconButton>
                                      </Stack>
                                      <TextField
                                        label="URL"
                                        size="small"
                                        fullWidth
                                        placeholder="https://example.com"
                                        value={item.url}
                                        error={invalidUrl}
                                        helperText={invalidUrl ? 'https:// 또는 http://로 시작하는 올바른 주소를 입력해 주세요.' : undefined}
                                        inputProps={{ maxLength: 500 }}
                                        disabled={busy}
                                        onChange={event => updateLinkItem(selected, idx, { url: event.target.value })}
                                      />
                                    </Stack>
                                  );
                                })}
                              </Stack>
                            )}

                            {selected.type === 'FEATURED_POST' && (
                              <TextField
                                select
                                label="대표 글"
                                size="small"
                                value={selected.postId}
                                disabled={busy}
                                onChange={event => updateBlock(selected.id, { postId: Number(event.target.value) })}
                              >
                                {!posts.some(post => post.id === selected.postId) && (
                                  <MenuItem value={selected.postId}>기존 선택 글</MenuItem>
                                )}
                                {posts.map(post => <MenuItem key={post.id} value={post.id}>{post.title}</MenuItem>)}
                              </TextField>
                            )}

                            <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ pt: 0.5 }}>
                              <Button size="small" variant="outlined" disabled={busy || blocks[0]?.id === selected.id}
                                onClick={() => reorderBlock(selected, -1)} sx={{ borderRadius: 999, borderColor: '#DCD4C9', color: '#3A352F' }}>
                                앞으로
                              </Button>
                              <Button size="small" variant="outlined" disabled={busy || blocks.at(-1)?.id === selected.id}
                                onClick={() => reorderBlock(selected, 1)} sx={{ borderRadius: 999, borderColor: '#DCD4C9', color: '#3A352F' }}>
                                뒤로
                              </Button>
                              <Button size="small" variant="outlined" disabled={busy || blocks[0]?.id === selected.id}
                                onClick={() => updateBlock(selected.id, { breakBefore: !selected.breakBefore })}
                                sx={{ borderRadius: 999, borderColor: '#DCD4C9', color: '#3A352F' }}>
                                {selected.breakBefore ? '줄바꿈 해제' : '새 줄에서 시작'}
                              </Button>
                              {!requiredBlogBlocks[page].includes(selected.type) && (
                                <>
                                  <Button size="small" variant="outlined" disabled={busy || blocks.length >= 24}
                                    onClick={() => duplicateBlock(selected)}
                                    sx={{ borderRadius: 999, borderColor: '#DCD4C9', color: '#3A352F' }}>
                                    복제
                                  </Button>
                                  <Button size="small" color="error" disabled={busy} onClick={() => removeBlockById(selected.id)} sx={{ borderRadius: 999 }}>
                                    제거
                                  </Button>
                                </>
                              )}
                            </Stack>
                          </>
                        )}
                      </Stack>
                    )}

                    {inspectorTab === 'style' && (
                      <Stack component="section" spacing={2} aria-label="블로그 스타일">
                        <Box>
                          <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700, display: 'block', mb: 1 }}>
                            추천 분위기
                          </Typography>
                          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                            {themePresets.map(preset => {
                              const isActive = config.theme.background.toLowerCase() === preset.background.toLowerCase()
                                && config.theme.accent.toLowerCase() === preset.accent.toLowerCase()
                                && config.theme.font === preset.font;
                              return (
                                <Box
                                  key={preset.name}
                                  component="button"
                                  type="button"
                                  disabled={busy}
                                  aria-pressed={isActive}
                                  onClick={() => applyThemePreset(preset)}
                                  sx={{
                                    p: 1.25,
                                    borderRadius: 2.5,
                                    border: isActive ? '2px solid #3D5A4C' : '1px solid #E5DFD6',
                                    bgcolor: '#FAF8F5',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    transition: 'border-color 0.15s ease',
                                    '&:hover': { borderColor: '#3D5A4C' },
                                  }}
                                >
                                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}>
                                    <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: preset.background, border: '1px solid rgba(0,0,0,0.15)' }} />
                                    <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: preset.accent }} />
                                  </Stack>
                                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#23201C', display: 'block' }}>
                                    {preset.name}
                                  </Typography>
                                </Box>
                              );
                            })}
                          </Box>
                        </Box>

                        <Box sx={{ pt: 1.5, borderTop: '1px solid #EFEAE2' }}>
                          <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700, display: 'block', mb: 1 }}>
                            무드 프리셋
                          </Typography>
                          <Stack spacing={0.75}>
                            {moodOptions.map(option => {
                              const currentMood = config.theme.mood ?? 'CLEAN';
                              const isActive = currentMood === option.value;
                              return (
                                <Box
                                  key={option.value}
                                  component="button"
                                  type="button"
                                  disabled={busy}
                                  aria-pressed={isActive}
                                  onClick={() => commitConfig({ ...config, theme: { ...config.theme, mood: option.value } })}
                                  sx={{
                                    width: '100%',
                                    p: 1.25,
                                    borderRadius: 2,
                                    border: isActive ? '2px solid #3D5A4C' : '1px solid #E5DFD6',
                                    bgcolor: isActive ? '#EEF3F0' : '#FAF8F5',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                  }}
                                >
                                  <Typography variant="body2" sx={{ fontWeight: 700, color: '#23201C' }}>
                                    {option.label}
                                  </Typography>
                                  <Typography variant="caption" sx={{ color: '#6F675E' }}>
                                    {option.description}
                                  </Typography>
                                </Box>
                              );
                            })}
                          </Stack>
                        </Box>

                        <Stack spacing={1.5} sx={{ pt: 1.5, borderTop: '1px solid #EFEAE2' }}>
                          <Typography variant="caption" sx={{ color: '#8A7F73', fontWeight: 700 }}>
                            직접 고르기
                          </Typography>
                          <TextField
                            type="color"
                            size="small"
                            label="배경"
                            value={config.theme.background}
                            disabled={busy}
                            onChange={event => {
                              commitConfig({ ...config, theme: { ...config.theme, background: event.target.value } });
                            }}
                          />
                          <TextField
                            type="color"
                            size="small"
                            label="강조색"
                            value={config.theme.accent}
                            disabled={busy}
                            onChange={event => {
                              commitConfig({ ...config, theme: { ...config.theme, accent: event.target.value } });
                            }}
                          />
                          <TextField
                            select
                            size="small"
                            label="글꼴"
                            value={config.theme.font}
                            disabled={busy}
                            onChange={event => {
                              commitConfig({ ...config, theme: { ...config.theme, font: event.target.value as BlogDisplayFont } });
                            }}
                          >
                            {fonts.map(font => <MenuItem key={font.value} value={font.value}>{font.label}</MenuItem>)}
                          </TextField>
                        </Stack>
                      </Stack>
                    )}
                  </Box>
                </Paper>
              </Box>
              <DragOverlay>{active && <Chip label={blogBlockLabels[active.type]} sx={{ bgcolor: '#3D5A4C', color: '#FFFFFF', fontWeight: 700 }} />}</DragOverlay>
            </DndContext>
          </>
        )}
      </Stack>
    </Box>
  );
}
