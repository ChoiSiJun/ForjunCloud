export type HistoryCategory = 'SI' | 'SM' | 'RND' | 'TOY';
export type HistoryCategoryFilter = 'ALL' | HistoryCategory;

export interface History {
  id: number;
  userId?: string;
  category: HistoryCategory | string;
  project: string;
  subject: string;
  description: string;
  historyStartDate: string;
  historyEndDate?: string | null;
  historySkill: string[];
  isPublic?: boolean;
  pinned?: boolean;
}
