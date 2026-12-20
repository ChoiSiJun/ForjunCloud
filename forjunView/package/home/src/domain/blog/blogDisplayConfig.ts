import { isAllowedBlogImageUrl } from './blogPresentation';

export type BlogDisplayPage = 'home' | 'article';
export type BlogDisplayFont = 'SANS' | 'SERIF' | 'ROUND';
export type BlogDisplayMood = 'CLEAN' | 'COZY' | 'PLAYFUL';
export type BlogBlockAlign = 'LEFT' | 'CENTER';
export type BlogPostsLayout = 'LIST' | 'GRID' | 'COMPACT';
export type BlogCategoryOrientation = 'HORIZONTAL' | 'VERTICAL';
export type BlogSpacerSize = 'SM' | 'MD' | 'LG';

export interface BlogLinkItem {
  label: string;
  url: string;
}

export type BlogBlockType =
  | 'INTRO' | 'TEXT' | 'DIVIDER' | 'CATEGORIES' | 'LATEST_POSTS' | 'FEATURED_POST'
  | 'PROFILE' | 'LINKS'
  | 'IMAGE' | 'QUOTE' | 'CALLOUT' | 'SPACER'
  | 'BACK_LINK' | 'ARTICLE_HEADER' | 'ARTICLE_BODY';

export interface BlogBlock {
  id: string;
  type: BlogBlockType;
  span: number;
  breakBefore: boolean;
  text?: string;
  subtitle?: string;
  imageUrl?: string;
  align?: BlogBlockAlign;
  layout?: BlogPostsLayout;
  orientation?: BlogCategoryOrientation;
  spacerSize?: BlogSpacerSize;
  links?: BlogLinkItem[];
  postId?: number;
}

export interface BlogDisplayConfig {
  version: 1;
  theme: {
    background: string;
    accent: string;
    font: BlogDisplayFont;
    mood?: BlogDisplayMood;
  };
  home: BlogBlock[];
  article: BlogBlock[];
}

export interface BlogStarterTemplate {
  id: string;
  name: string;
  description: string;
  config: BlogDisplayConfig;
}

export const blogBlockLabels: Record<BlogBlockType, string> = {
  INTRO: '블로그 소개',
  TEXT: '텍스트',
  DIVIDER: '구분선',
  CATEGORIES: '카테고리',
  LATEST_POSTS: '최신 글',
  FEATURED_POST: '대표 글',
  PROFILE: '프로필 카드',
  LINKS: '링크 버튼',
  IMAGE: '사진 배너',
  QUOTE: '인용구',
  CALLOUT: '안내 박스',
  SPACER: '여백',
  BACK_LINK: '글 목록 링크',
  ARTICLE_HEADER: '글 제목',
  ARTICLE_BODY: '글 본문',
};

export const blogPageBlocks: Record<BlogDisplayPage, BlogBlockType[]> = {
  home: [
    'INTRO', 'PROFILE', 'LINKS', 'CATEGORIES', 'FEATURED_POST', 'LATEST_POSTS',
    'IMAGE', 'QUOTE', 'CALLOUT', 'TEXT', 'DIVIDER', 'SPACER',
  ],
  article: [
    'ARTICLE_HEADER', 'ARTICLE_BODY', 'BACK_LINK', 'PROFILE', 'LINKS', 'CATEGORIES', 'LATEST_POSTS',
    'IMAGE', 'QUOTE', 'CALLOUT', 'TEXT', 'DIVIDER', 'SPACER',
  ],
};

export const requiredBlogBlocks: Record<BlogDisplayPage, BlogBlockType[]> = {
  home: ['LATEST_POSTS'],
  article: ['ARTICLE_HEADER', 'ARTICLE_BODY'],
};

export const defaultBlogDisplayConfig: BlogDisplayConfig = {
  version: 1,
  theme: { background: '#FFFFFF', accent: '#335C50', font: 'SANS', mood: 'CLEAN' },
  home: [
    { id: 'home-intro', type: 'INTRO', span: 12, breakBefore: false },
    { id: 'home-categories', type: 'CATEGORIES', span: 3, breakBefore: true, orientation: 'VERTICAL' },
    { id: 'home-latest', type: 'LATEST_POSTS', span: 9, breakBefore: false, layout: 'LIST' },
  ],
  article: [
    { id: 'article-back', type: 'BACK_LINK', span: 12, breakBefore: false },
    { id: 'article-title', type: 'ARTICLE_HEADER', span: 12, breakBefore: false },
    { id: 'article-body', type: 'ARTICLE_BODY', span: 12, breakBefore: false },
  ],
};

const defaultArticleBlocks: BlogBlock[] = [
  { id: 'article-back', type: 'BACK_LINK', span: 12, breakBefore: false },
  { id: 'article-title', type: 'ARTICLE_HEADER', span: 12, breakBefore: false },
  { id: 'article-body', type: 'ARTICLE_BODY', span: 12, breakBefore: false },
];

export const blogStarterTemplates: BlogStarterTemplate[] = [
  {
    id: 'minimal-essay',
    name: '미니멀 에세이',
    description: '여백과 문장에 집중하는 담백한 화이트·딥그린 레이아웃',
    config: {
      version: 1,
      theme: { background: '#FFFFFF', accent: '#2E5346', font: 'SERIF', mood: 'CLEAN' },
      home: [
        {
          id: 'tpl-essay-intro',
          type: 'INTRO',
          span: 12,
          breakBefore: false,
          text: '조용한 기록의 공간',
          subtitle: '일상 속 작은 생각을 담백하게 기록합니다.',
          align: 'LEFT',
        },
        { id: 'tpl-essay-categories', type: 'CATEGORIES', span: 12, breakBefore: true, orientation: 'HORIZONTAL' },
        { id: 'tpl-essay-latest', type: 'LATEST_POSTS', span: 12, breakBefore: true, layout: 'LIST' },
      ],
      article: defaultArticleBlocks.map(block => ({ ...block })),
    },
  },
  {
    id: 'photo-magazine',
    name: '포토 매거진',
    description: '중앙 헤더와 2열 포토 카드가 돋보이는 따뜻한 매거진 레이아웃',
    config: {
      version: 1,
      theme: { background: '#FAF7F2', accent: '#7A5438', font: 'SANS', mood: 'COZY' },
      home: [
        {
          id: 'tpl-mag-intro',
          type: 'INTRO',
          span: 12,
          breakBefore: false,
          text: '장면과 이야기의 기록',
          subtitle: '사진과 함께 오래 남기고 싶은 순간들을 모읍니다.',
          align: 'CENTER',
        },
        { id: 'tpl-mag-categories', type: 'CATEGORIES', span: 12, breakBefore: true, orientation: 'HORIZONTAL' },
        { id: 'tpl-mag-latest', type: 'LATEST_POSTS', span: 12, breakBefore: true, layout: 'GRID' },
      ],
      article: [
        ...defaultArticleBlocks.map(block => ({ ...block })),
        { id: 'tpl-mag-article-latest', type: 'LATEST_POSTS', span: 12, breakBefore: true, layout: 'GRID' },
      ],
    },
  },
  {
    id: 'warm-diary',
    name: '따뜻한 다이어리',
    description: '프로필 카드와 인용구가 어우러진 포근한 크림·테라코타 스타일',
    config: {
      version: 1,
      theme: { background: '#FDF8F2', accent: '#B85D43', font: 'ROUND', mood: 'COZY' },
      home: [
        {
          id: 'tpl-diary-profile',
          type: 'PROFILE',
          span: 12,
          breakBefore: false,
          text: '나의 작은 일기장',
          subtitle: '오늘의 기분과 소소한 발견을 기록해요.',
          align: 'CENTER',
        },
        {
          id: 'tpl-diary-quote',
          type: 'QUOTE',
          span: 12,
          breakBefore: true,
          text: '작은 기록이 차곡차곡 모여 나만의 계절이 됩니다.',
          subtitle: '오늘의 문장',
          align: 'CENTER',
        },
        { id: 'tpl-diary-categories', type: 'CATEGORIES', span: 12, breakBefore: true, orientation: 'HORIZONTAL' },
        { id: 'tpl-diary-latest', type: 'LATEST_POSTS', span: 12, breakBefore: true, layout: 'LIST' },
        { id: 'tpl-diary-links', type: 'LINKS', span: 12, breakBefore: true, text: '함께 둘러보기' },
      ],
      article: [
        ...defaultArticleBlocks.map(block => ({ ...block })),
        {
          id: 'tpl-diary-article-profile',
          type: 'PROFILE',
          span: 12,
          breakBefore: true,
          text: '나의 작은 일기장',
          subtitle: '읽어주셔서 감사합니다.',
          align: 'LEFT',
        },
      ],
    },
  },
  {
    id: 'modern-dark',
    name: '모던 다크',
    description: '깊은 네이비 배경에 스카이 블루 강조가 빛나는 카드 그리드',
    config: {
      version: 1,
      theme: { background: '#141A24', accent: '#7DD3FC', font: 'SANS', mood: 'CLEAN' },
      home: [
        {
          id: 'tpl-dark-intro',
          type: 'INTRO',
          span: 12,
          breakBefore: false,
          text: '개발과 생각의 아카이브',
          subtitle: '만들고 배우며 정리한 기록들입니다.',
          align: 'LEFT',
        },
        { id: 'tpl-dark-categories', type: 'CATEGORIES', span: 12, breakBefore: true, orientation: 'HORIZONTAL' },
        { id: 'tpl-dark-latest', type: 'LATEST_POSTS', span: 12, breakBefore: true, layout: 'GRID' },
      ],
      article: defaultArticleBlocks.map(block => ({ ...block })),
    },
  },
  {
    id: 'classic-sidebar',
    name: '클래식 사이드바',
    description: '좌측 프로필·세로 카테고리·링크와 우측 글 목록의 정석 2단 구성',
    config: {
      version: 1,
      theme: { background: '#F4F5F7', accent: '#2B3E5A', font: 'SANS', mood: 'CLEAN' },
      home: [
        {
          id: 'tpl-side-profile',
          type: 'PROFILE',
          span: 3,
          breakBefore: false,
          text: '블로그 주인장',
          subtitle: '차곡차곡 쌓아가는 개인 기록 공간',
          align: 'LEFT',
        },
        {
          id: 'tpl-side-intro',
          type: 'INTRO',
          span: 9,
          breakBefore: false,
          text: '환영합니다',
          subtitle: '관심 있는 주제를 골라 천천히 읽어보세요.',
          align: 'LEFT',
        },
        { id: 'tpl-side-categories', type: 'CATEGORIES', span: 3, breakBefore: true, orientation: 'VERTICAL' },
        { id: 'tpl-side-latest', type: 'LATEST_POSTS', span: 9, breakBefore: false, layout: 'LIST' },
        { id: 'tpl-side-links', type: 'LINKS', span: 3, breakBefore: true, text: '바로가기' },
      ],
      article: [
        ...defaultArticleBlocks.map(block => ({ ...block })),
        { id: 'tpl-side-article-categories', type: 'CATEGORIES', span: 12, breakBefore: true, orientation: 'HORIZONTAL' },
      ],
    },
  },
  {
    id: 'right-sidebar',
    name: '우측 사이드바',
    description: '좌측 글 목록·본문과 우측 프로필·세로 카테고리·링크의 깔끔한 2단 구성',
    config: {
      version: 1,
      theme: { background: '#FBFBF9', accent: '#335C50', font: 'SANS', mood: 'COZY' },
      home: [
        {
          id: 'tpl-rside-intro',
          type: 'INTRO',
          span: 8,
          breakBefore: false,
          text: '오늘의 이야기',
          subtitle: '천천히 읽고 기록하는 공간입니다.',
          align: 'LEFT',
        },
        {
          id: 'tpl-rside-profile',
          type: 'PROFILE',
          span: 4,
          breakBefore: false,
          text: '블로그 주인장',
          subtitle: '일상과 좋아하는 것들을 기록해요.',
          align: 'LEFT',
        },
        { id: 'tpl-rside-latest', type: 'LATEST_POSTS', span: 8, breakBefore: true, layout: 'LIST' },
        { id: 'tpl-rside-categories', type: 'CATEGORIES', span: 4, breakBefore: false, orientation: 'VERTICAL' },
        {
          id: 'tpl-rside-callout',
          type: 'CALLOUT',
          span: 8,
          breakBefore: true,
          text: '방문해 주셔서 감사합니다',
          subtitle: '오른쪽 주제 목록에서 관심 있는 글을 골라보세요.',
        },
        { id: 'tpl-rside-links', type: 'LINKS', span: 4, breakBefore: false, text: '바로가기' },
      ],
      article: [
        { id: 'tpl-rside-article-back', type: 'BACK_LINK', span: 12, breakBefore: false },
        { id: 'tpl-rside-article-header', type: 'ARTICLE_HEADER', span: 8, breakBefore: true },
        {
          id: 'tpl-rside-article-profile',
          type: 'PROFILE',
          span: 4,
          breakBefore: false,
          text: '블로그 주인장',
          subtitle: '일상과 좋아하는 것들을 기록해요.',
          align: 'LEFT',
        },
        { id: 'tpl-rside-article-body', type: 'ARTICLE_BODY', span: 8, breakBefore: true },
        { id: 'tpl-rside-article-categories', type: 'CATEGORIES', span: 4, breakBefore: false, orientation: 'VERTICAL' },
      ],
    },
  },
];

function normalizeExternalUrlScheme(url: string): string {
  return url.trim().replace(/^https?:\/\//i, match => match.toLowerCase());
}

export function isValidBlogExternalUrl(url?: string | null): url is string {
  if (!url) return false;
  const normalized = normalizeExternalUrlScheme(url);
  if (!normalized || normalized.length > 500 || /\s/.test(normalized) || normalized.includes('\\')) {
    return false;
  }
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return false;
  }
  if (!/^https?:\/\//.test(normalized)) return false;
  try {
    const parsed = new URL(normalized);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

const hexColorPattern = /^#[0-9a-f]{6}$/i;
const validMoods: readonly BlogDisplayMood[] = ['CLEAN', 'COZY', 'PLAYFUL'];
const validAligns: readonly BlogBlockAlign[] = ['LEFT', 'CENTER'];
const validLayouts: readonly BlogPostsLayout[] = ['LIST', 'GRID', 'COMPACT'];
const validOrientations: readonly BlogCategoryOrientation[] = ['HORIZONTAL', 'VERTICAL'];
const validSpacerSizes: readonly BlogSpacerSize[] = ['SM', 'MD', 'LG'];

function sanitizeBlock(block: BlogBlock): BlogBlock {
  const base: BlogBlock = {
    id: block.id,
    type: block.type,
    span: Math.max(1, Math.min(12, Math.round(block.span))),
    breakBefore: Boolean(block.breakBefore),
  };

  switch (block.type) {
    case 'INTRO': {
      const next: BlogBlock = { ...base };
      if (typeof block.text === 'string' && block.text.length > 0) {
        next.text = block.text.slice(0, 1000);
      }
      if (typeof block.subtitle === 'string' && block.subtitle.length > 0) {
        next.subtitle = block.subtitle.slice(0, 300);
      }
      const trimmedImage = block.imageUrl?.trim();
      if (isAllowedBlogImageUrl(trimmedImage)) {
        next.imageUrl = trimmedImage;
      }
      if (block.align && validAligns.includes(block.align)) {
        next.align = block.align;
      }
      return next;
    }
    case 'TEXT': {
      const next: BlogBlock = { ...base };
      if (typeof block.text === 'string' && block.text.length > 0) {
        next.text = block.text.slice(0, 1000);
      }
      return next;
    }
    case 'CATEGORIES': {
      const next: BlogBlock = { ...base };
      if (block.orientation && validOrientations.includes(block.orientation)) {
        next.orientation = block.orientation;
      }
      return next;
    }
    case 'LATEST_POSTS': {
      const next: BlogBlock = { ...base };
      if (block.layout && validLayouts.includes(block.layout)) {
        next.layout = block.layout;
      }
      return next;
    }
    case 'FEATURED_POST':
      return { ...base, postId: block.postId };
    case 'PROFILE': {
      const next: BlogBlock = { ...base };
      if (typeof block.text === 'string' && block.text.length > 0) {
        next.text = block.text.slice(0, 100);
      }
      if (typeof block.subtitle === 'string' && block.subtitle.length > 0) {
        next.subtitle = block.subtitle.slice(0, 300);
      }
      const trimmedImage = block.imageUrl?.trim();
      if (isAllowedBlogImageUrl(trimmedImage)) {
        next.imageUrl = trimmedImage;
      }
      if (block.align && validAligns.includes(block.align)) {
        next.align = block.align;
      }
      return next;
    }
    case 'LINKS': {
      const next: BlogBlock = { ...base };
      if (typeof block.text === 'string' && block.text.length > 0) {
        next.text = block.text.slice(0, 100);
      }
      const cleanedLinks = (block.links ?? [])
        .map(item => ({
          label: item.label.trim().slice(0, 40),
          url: normalizeExternalUrlScheme(item.url),
        }))
        .filter(item => item.label.length > 0 && isValidBlogExternalUrl(item.url))
        .slice(0, 8);
      if (cleanedLinks.length > 0) {
        next.links = cleanedLinks;
      }
      return next;
    }
    case 'IMAGE': {
      const next: BlogBlock = { ...base };
      const trimmedImage = block.imageUrl?.trim();
      if (isAllowedBlogImageUrl(trimmedImage)) {
        next.imageUrl = trimmedImage;
      }
      if (typeof block.text === 'string' && block.text.length > 0) {
        next.text = block.text.slice(0, 200);
      }
      if (block.align && validAligns.includes(block.align)) {
        next.align = block.align;
      }
      return next;
    }
    case 'QUOTE': {
      const next: BlogBlock = { ...base };
      if (typeof block.text === 'string' && block.text.length > 0) {
        next.text = block.text.slice(0, 500);
      }
      if (typeof block.subtitle === 'string' && block.subtitle.length > 0) {
        next.subtitle = block.subtitle.slice(0, 100);
      }
      if (block.align && validAligns.includes(block.align)) {
        next.align = block.align;
      }
      return next;
    }
    case 'CALLOUT': {
      const next: BlogBlock = { ...base };
      if (typeof block.text === 'string' && block.text.length > 0) {
        next.text = block.text.slice(0, 100);
      }
      if (typeof block.subtitle === 'string' && block.subtitle.length > 0) {
        next.subtitle = block.subtitle.slice(0, 500);
      }
      return next;
    }
    case 'SPACER': {
      const next: BlogBlock = { ...base };
      if (block.spacerSize && validSpacerSizes.includes(block.spacerSize)) {
        next.spacerSize = block.spacerSize;
      }
      return next;
    }
    default:
      return base;
  }
}

export function sanitizeBlogDisplayConfig(config: BlogDisplayConfig): BlogDisplayConfig {
  const theme: BlogDisplayConfig['theme'] = {
    background: hexColorPattern.test(config.theme.background) ? config.theme.background : '#FFFFFF',
    accent: hexColorPattern.test(config.theme.accent) ? config.theme.accent : '#335C50',
    font: config.theme.font,
  };
  if (config.theme.mood && validMoods.includes(config.theme.mood)) {
    theme.mood = config.theme.mood;
  }
  return {
    version: 1,
    theme,
    home: config.home.slice(0, 24).map(sanitizeBlock),
    article: config.article.slice(0, 24).map(sanitizeBlock),
  };
}

export function packBlogBlocks(blocks: BlogBlock[]): BlogBlock[][] {
  const rows: BlogBlock[][] = [];
  let row: BlogBlock[] = [];
  let width = 0;
  blocks.forEach(block => {
    if (row.length && (block.breakBefore || width + block.span > 12)) {
      rows.push(row);
      row = [];
      width = 0;
    }
    row.push(block);
    width += block.span;
  });
  if (row.length) rows.push(row);
  return rows;
}

export type BlogDropSide = 'left' | 'right' | 'above' | 'below';

export function removeBlogBlock(blocks: BlogBlock[], id: string): BlogBlock[] {
  const index = blocks.findIndex(block => block.id === id);
  if (index < 0) return blocks;
  const remaining = blocks.filter(block => block.id !== id);
  if (blocks[index].breakBefore && index > 0 && remaining[index]) {
    remaining[index] = { ...remaining[index], breakBefore: true };
  }
  return remaining;
}

export function placeBlogBlock(blocks: BlogBlock[], incoming: BlogBlock, targetId?: string, side: BlogDropSide = 'below'): BlogBlock[] {
  if (targetId === incoming.id) return blocks;
  const remaining = removeBlogBlock(blocks, incoming.id).slice();
  const targetIndex = remaining.findIndex(block => block.id === targetId);
  if (targetIndex < 0) return [...remaining, { ...incoming, breakBefore: remaining.length > 0 }];

  if (side === 'left' || side === 'right') {
    const target = remaining[targetIndex];
    const row = packBlogBlocks(remaining).find(items => items.includes(target));
    if (!row) return blocks;
    const before = row.slice(0, row.indexOf(target)).reduce((sum, block) => sum + block.span, 0);
    const openNewRow = 12 - before < 2;
    const available = openNewRow ? 12 : 12 - before;
    const fits = incoming.span + target.span <= available;
    const incomingSpan = fits ? incoming.span : Math.min(incoming.span, Math.max(1, available - Math.min(target.span, Math.ceil(available / 2))));
    const targetSpan = Math.min(target.span, available - incomingSpan);
    const first = targetIndex > 0 && (target.breakBefore || openNewRow || before === 0);
    const newBlock = { ...incoming, span: incomingSpan, breakBefore: side === 'left' && first };
    const resizedTarget = { ...target, span: targetSpan, breakBefore: side === 'right' && first };
    remaining.splice(targetIndex, 1, ...(side === 'left' ? [newBlock, resizedTarget] : [resizedTarget, newBlock]));
    return remaining;
  }

  const row = packBlogBlocks(remaining).find(items => items.some(block => block.id === targetId));
  if (!row) return blocks;
  const boundary = side === 'above' ? row[0] : row[row.length - 1];
  const index = remaining.findIndex(block => block.id === boundary.id) + (side === 'below' ? 1 : 0);
  if (remaining[index]) remaining[index] = { ...remaining[index], breakBefore: true };
  remaining.splice(index, 0, { ...incoming, breakBefore: index > 0 });
  return remaining;
}
