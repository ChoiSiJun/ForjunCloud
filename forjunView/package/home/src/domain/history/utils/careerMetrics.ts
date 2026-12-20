import dayjs from 'dayjs';
import { History } from '@domain/history/History';
import { PersonalCompany } from '@domain/personal/Personal';

export const CATEGORY_LABELS: Record<string, string> = {
  ALL: '전체 경력',
  SI: 'SI 이력',
  SM: 'SM 이력',
  RND: 'R&D 이력',
  TOY: 'Toy 이력',
};

export const CATEGORY_SHORT_LABELS: Record<string, string> = {
  ALL: '전체',
  SI: 'SI',
  SM: 'SM',
  RND: 'R&D',
  TOY: 'Toy',
};

const VALID_CATEGORY_SLUGS = new Set(['si', 'sm', 'rnd', 'toy']);

export const toHistoryCategorySlug = (category?: string | null): string => {
  const slug = (category || '').trim().toLowerCase();
  return VALID_CATEGORY_SLUGS.has(slug) ? slug : 'all';
};

export const formatProjectDuration = (startDate?: string | null, endDate?: string | null): string => {
  if (!startDate) return '';
  const start = dayjs(startDate);
  if (!start.isValid()) return '';
  const isOngoing = !endDate;
  const end = isOngoing ? dayjs() : dayjs(endDate);
  if (!end.isValid() || end.isBefore(start)) return '';

  const totalMonths = Math.max(1, end.diff(start, 'month') + 1);
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  let duration = '';
  if (years > 0 && months > 0) duration = `${years}년 ${months}개월`;
  else if (years > 0) duration = `${years}년`;
  else duration = `${months}개월`;

  return isOngoing ? `${duration} (진행 중)` : duration;
};

const parseYearMonth = (raw?: string | null): { year: number; month: number } | null => {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{4})[.\-/](\d{1,2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
};

export const calculateTotalCareerDuration = (companies?: PersonalCompany[]): string => {
  if (!companies || companies.length === 0) return '0개월';

  const now = dayjs();
  const intervals: Array<[number, number]> = [];

  companies.forEach(company => {
    const start = parseYearMonth(company.startDate);
    if (!start) return;
    const end = company.endDate ? parseYearMonth(company.endDate) : { year: now.year(), month: now.month() + 1 };
    if (!end) return;

    const startMonth = start.year * 12 + (start.month - 1);
    const endMonth = end.year * 12 + (end.month - 1);
    if (endMonth >= startMonth) {
      intervals.push([startMonth, endMonth]);
    }
  });

  if (intervals.length === 0) return '-';

  // 겹치는 기간 병합
  intervals.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [intervals[0]];
  for (let i = 1; i < intervals.length; i += 1) {
    const [curStart, curEnd] = intervals[i];
    const last = merged[merged.length - 1];
    if (curStart <= last[1] + 1) {
      last[1] = Math.max(last[1], curEnd);
    } else {
      merged.push([curStart, curEnd]);
    }
  }

  const totalMonths = merged.reduce((sum, [s, e]) => sum + (e - s + 1), 0);
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  if (years > 0 && months > 0) return `${years}년 ${months}개월`;
  if (years > 0) return `${years}년`;
  return `${months}개월`;
};

export const getTopSkillsFromHistories = (histories: Pick<History, 'historySkill'>[], limit = 5): Array<{ skill: string; count: number }> => {
  const counts = new Map<string, number>();
  histories.forEach(h => {
    (h.historySkill || []).forEach(skill => {
      const normalized = skill.trim();
      if (!normalized) return;
      counts.set(normalized, (counts.get(normalized) || 0) + 1);
    });
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([skill, count]) => ({ skill, count }));
};

export const toSafeExternalUrl = (url?: string | null): string | null => {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
};

export const toSafeMailtoUrl = (email?: string | null): string | null => {
  if (!email) return null;
  const trimmed = email.trim();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return `mailto:${trimmed}`;
};
