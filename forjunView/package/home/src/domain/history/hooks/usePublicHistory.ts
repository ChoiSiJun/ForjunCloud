import { useSilentPublicHistoryListQuery, useWebHistoryListQuery } from '../api/useWebHistoyQuery';

const usePublicHistory = ({ category, userId }: Parameters<typeof useWebHistoryListQuery>[0]) =>
  useWebHistoryListQuery({ category, userId });

export const usePublicHistorySummary = (userId?: string) =>
  useSilentPublicHistoryListQuery({ category: 'ALL', userId });

export default usePublicHistory;