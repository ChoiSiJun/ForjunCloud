import { useAppSelector } from 'store/ReduxHooks';
import { useSearchParams } from 'react-router-dom';
import { BlogStatus } from '../api/blogApi';
import { useCreateBlogCategory, useDeleteBlogPost, useOwnerBlogCategories, useOwnerBlogPost, useSaveBlogPost } from '../api/useBlogQueries';

const pageSize = 20;

export const blogPageRequest = (page: number, status?: BlogStatus, categoryId?: number) => ({ page, size: pageSize, status, categoryId });
export const isBlogPostId = (value: string) => /^[1-9]\d{0,18}$/.test(value);

export function useBlogPageNumber() {
  const [params, setParams] = useSearchParams();
  const rawPage = Number(params.get('page') ?? '0');
  const page = Number.isInteger(rawPage) && rawPage >= 0 && rawPage <= 2147483647 ? rawPage : 0;
  const setPage = (next: number) => {
    const nextParams = new URLSearchParams(params);
    if (next === 0) nextParams.delete('page');
    else nextParams.set('page', String(next));
    setParams(nextParams);
  };
  return { page, setPage };
}

export function useBlogCategoryFilter() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('categoryId');
  const categoryId = raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : undefined;
  const setCategory = (next?: number) => {
    const nextParams = new URLSearchParams(params);
    nextParams.delete('page');
    if (next === undefined) nextParams.delete('categoryId');
    else nextParams.set('categoryId', String(next));
    setParams(nextParams);
  };
  return { categoryId, setCategory };
}

export function useBlogEditor(postId?: string) {
  const userId = useAppSelector(state => state.Auth.userId);
  return {
    userId,
    post: useOwnerBlogPost(userId, postId ?? '', Boolean(postId && isBlogPostId(postId))),
    categories: useOwnerBlogCategories(userId),
    createCategory: useCreateBlogCategory(userId),
    save: useSaveBlogPost(userId, postId),
    remove: useDeleteBlogPost(userId),
  };
}
