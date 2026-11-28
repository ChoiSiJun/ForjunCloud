export type BlogDisplayPage = 'home' | 'article';
export type BlogDisplayFont = 'SANS' | 'SERIF' | 'ROUND';
export type BlogBlockType =
  | 'INTRO' | 'TEXT' | 'DIVIDER' | 'CATEGORIES' | 'LATEST_POSTS' | 'FEATURED_POST'
  | 'BACK_LINK' | 'ARTICLE_HEADER' | 'ARTICLE_BODY';

export interface BlogBlock {
  id: string;
  type: BlogBlockType;
  span: number;
  breakBefore: boolean;
  text?: string;
  postId?: number;
}

export interface BlogDisplayConfig {
  version: 1;
  theme: { background: string; accent: string; font: BlogDisplayFont };
  home: BlogBlock[];
  article: BlogBlock[];
}

export const blogBlockLabels: Record<BlogBlockType, string> = {
  INTRO: '블로그 소개',
  TEXT: '텍스트',
  DIVIDER: '구분선',
  CATEGORIES: '카테고리',
  LATEST_POSTS: '최신 글',
  FEATURED_POST: '대표 글',
  BACK_LINK: '글 목록 링크',
  ARTICLE_HEADER: '글 제목',
  ARTICLE_BODY: '글 본문',
};

export const blogPageBlocks: Record<BlogDisplayPage, BlogBlockType[]> = {
  home: ['INTRO', 'CATEGORIES', 'FEATURED_POST', 'LATEST_POSTS', 'TEXT', 'DIVIDER'],
  article: ['ARTICLE_HEADER', 'ARTICLE_BODY', 'BACK_LINK', 'CATEGORIES', 'LATEST_POSTS', 'TEXT', 'DIVIDER'],
};

export const requiredBlogBlocks: Record<BlogDisplayPage, BlogBlockType[]> = {
  home: ['LATEST_POSTS'],
  article: ['ARTICLE_HEADER', 'ARTICLE_BODY'],
};

export const defaultBlogDisplayConfig: BlogDisplayConfig = {
  version: 1,
  theme: { background: '#FFFFFF', accent: '#335C50', font: 'SANS' },
  home: [
    { id: 'home-intro', type: 'INTRO', span: 12, breakBefore: false },
    { id: 'home-categories', type: 'CATEGORIES', span: 3, breakBefore: true },
    { id: 'home-latest', type: 'LATEST_POSTS', span: 9, breakBefore: false },
  ],
  article: [
    { id: 'article-back', type: 'BACK_LINK', span: 12, breakBefore: false },
    { id: 'article-title', type: 'ARTICLE_HEADER', span: 12, breakBefore: false },
    { id: 'article-body', type: 'ARTICLE_BODY', span: 12, breakBefore: false },
  ],
};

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

