import { BlogStatus } from './api/blogApi';

export const blogStatusLabels: Record<BlogStatus, string> = {
  DRAFT: '임시저장',
  PRIVATE: '비공개',
  PUBLISHED: '공개',
};

const blogDateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeZone: 'Asia/Seoul' });
export const formatBlogDate = (date: string) => blogDateFormat.format(new Date(date));
