import { BlogStatus } from './api/blogApi';

export const blogStatusLabels: Record<BlogStatus, string> = {
  PUBLISHED: '전체 공개',
  DRAFT: '작성 중',
  PRIVATE: '나만 보기',
};

const blogDateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeZone: 'Asia/Seoul' });
export const formatBlogDate = (date: string) => blogDateFormat.format(new Date(date));

const downloadPathPrefix = '/api/files/download/';
const allowedBlogImagePrefix = /^(?:https?:\/\/|\/api\/files\/download\/)/i;

const hasControlChar = (value: string): boolean => {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) return true;
  }
  return false;
};

export const isAllowedBlogImageUrl = (url?: string | null): url is string => {
  if (!url) return false;
  if (url.length > 1000 || hasControlChar(url) || /\s/.test(url) || url.includes('\\')) {
    return false;
  }
  if (url.startsWith(downloadPathPrefix)) {
    const suffix = url.slice(downloadPathPrefix.length);
    if (!suffix || suffix.includes('..') || /%2e%2e/i.test(suffix)) {
      return false;
    }
    return true;
  }
  if (/^https?:\/\//.test(url)) {
    try {
      const parsed = new URL(url);
      return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }
  return false;
};

export const normalizeBlogImageUrl = (raw: string): string => {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (allowedBlogImagePrefix.test(trimmed)) return trimmed;
  return `${downloadPathPrefix}${trimmed.replace(/^\/+/, '')}`;
};

export const resolveBlogImageSrc = (url?: string | null): string => {
  if (!isAllowedBlogImageUrl(url)) return '';
  if (url.startsWith(downloadPathPrefix)) {
    const apiBase = (import.meta.env.VITE_REST_API ?? '').trim().replace(/\/+$/, '');
    return apiBase ? `${apiBase}${url}` : url;
  }
  return url;
};

const markdownImagePattern = /!\[[^\]]*\]\(\s*(?:<([^>\s]+)>|([^\s)]+))(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;

export const extractBlogImageUrls = (markdown: string): string[] => {
  if (!markdown) return [];
  const urls: string[] = [];
  const seen = new Set<string>();
  markdownImagePattern.lastIndex = 0;
  let match = markdownImagePattern.exec(markdown);
  while (match !== null) {
    const candidate = (match[1] ?? match[2] ?? '').trim();
    if (isAllowedBlogImageUrl(candidate) && !seen.has(candidate)) {
      seen.add(candidate);
      urls.push(candidate);
    }
    match = markdownImagePattern.exec(markdown);
  }
  return urls;
};
