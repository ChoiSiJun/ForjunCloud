import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from 'react-query';
import { useNavigate } from 'react-router-dom';
import axios from '@config/axios/axios';
import { GetRequestType, GetResponseType } from '@common/utill/type-utils';
import { BLOG_API } from './blogApi';

const { list, create, read, update, remove, publicList, publicRead } = BLOG_API;
const ownKey = ['blog-posts'];
const visitorKey = ['public-blog-posts'];
const visitorUrl = (userId: string) => `${publicList.url}/${encodeURIComponent(userId)}/posts`;

export const blogErrorStatus = (error: unknown) => isAxiosError(error) ? error.response?.status : undefined;
export const blogErrorCode = (error: unknown) => isAxiosError<{ code?: string }>(error) ? error.response?.data?.code : undefined;

function useBlogQueryError() {
  const navigate = useNavigate();
  return (error: unknown) => {
    if (blogErrorStatus(error) === 401) navigate('/login', { replace: true });
  };
}

export function useOwnerBlogPage(userId: string, params: GetRequestType<typeof list>, enabled = true) {
  const onError = useBlogQueryError();
  return useQuery([...ownKey, userId, 'list', params], async () => {
    const { data } = await axios<GetResponseType<typeof list>>({ url: list.url, method: list.method, params });
    return data;
  }, { enabled: enabled && Boolean(userId), onError, retry: false });
}

export function useOwnerBlogPost(userId: string, postId: string, enabled: boolean) {
  const onError = useBlogQueryError();
  return useQuery([...ownKey, userId, 'post', postId], async () => {
    const { data } = await axios<GetResponseType<typeof read>>({ url: `${read.url}/${postId}`, method: read.method });
    return data;
  }, { enabled, onError, retry: false });
}

export function usePublicBlogPage(userId: string, params: GetRequestType<typeof publicList>, enabled = true) {
  return useQuery([...visitorKey, userId, 'list', params], async () => {
    const { data } = await axios<GetResponseType<typeof publicList>>({ url: visitorUrl(userId), method: publicList.method, params });
    return data;
  }, { enabled: enabled && Boolean(userId), retry: false, refetchOnMount: 'always', cacheTime: 0 });
}

export function usePublicBlogPost(userId: string, postId: string, enabled: boolean) {
  return useQuery([...visitorKey, userId, 'post', postId], async () => {
    const { data } = await axios<GetResponseType<typeof publicRead>>({ url: `${visitorUrl(userId)}/${postId}`, method: publicRead.method });
    return data;
  }, { enabled, retry: false, refetchOnMount: 'always', cacheTime: 0 });
}

export function useOwnerBlogCategories(userId: string, enabled = true) {
  const onError = useBlogQueryError();
  const { categories } = BLOG_API;
  return useQuery([...ownKey, userId, 'categories'], async () => {
    const { data } = await axios<GetResponseType<typeof categories>>({ url: categories.url, method: categories.method });
    return data;
  }, { enabled: enabled && Boolean(userId), onError, retry: false });
}

export function usePublicBlogCategories(userId: string, enabled = true) {
  const { publicCategories } = BLOG_API;
  return useQuery([...visitorKey, userId, 'categories'], async () => {
    const url = `${publicCategories.url}/${encodeURIComponent(userId)}/categories`;
    const { data } = await axios<GetResponseType<typeof publicCategories>>({ url, method: publicCategories.method });
    return data;
  }, { enabled: enabled && Boolean(userId), retry: false, refetchOnMount: 'always', cacheTime: 0 });
}

export function useCreateBlogCategory(userId: string) {
  const client = useQueryClient();
  const onError = useBlogQueryError();
  const { createCategory } = BLOG_API;
  const categoryKey = [...ownKey, userId, 'categories'];
  return useMutation(async (data: GetRequestType<typeof createCategory>) => {
    const response = await axios<GetResponseType<typeof createCategory>>({ url: createCategory.url, method: createCategory.method, data });
    return response.data;
  }, {
    retry: false,
    onSuccess: async category => {
      client.setQueryData<GetResponseType<typeof BLOG_API.categories>>(categoryKey, current =>
        current?.some(item => item.id === category.id) ? current : [...(current ?? []), category]);
      await client.invalidateQueries(categoryKey);
    },
    onError: async error => {
      onError(error);
      await client.invalidateQueries(categoryKey);
    },
  });
}

export function useSaveBlogPost(userId: string, postId?: string) {
  const client = useQueryClient();
  const onError = useBlogQueryError();
  return useMutation(async (values: GetRequestType<typeof create>) => {
    const url = postId ? `${update.url}/${postId}` : create.url;
    const method = postId ? update.method : create.method;
    const { data } = await axios<GetResponseType<typeof create>>({ url, method, data: values });
    return data;
  }, {
    retry: false,
    onError,
    onSuccess: post => {
      client.setQueryData([...ownKey, userId, 'post', String(post.id)], post);
      client.invalidateQueries([...ownKey, userId, 'list']);
      client.invalidateQueries([...visitorKey, userId]);
    },
  });
}

export function useDeleteBlogPost(userId: string) {
  const client = useQueryClient();
  const handleAuth = useBlogQueryError();
  const invalidateLists = () => {
    client.invalidateQueries([...ownKey, userId, 'list']);
    client.invalidateQueries([...visitorKey, userId]);
  };
  return useMutation(async (postId: string) => {
    await axios({ url: `${remove.url}/${postId}`, method: remove.method });
  }, {
    retry: false,
    onError: error => {
      handleAuth(error);
      invalidateLists();
    },
    onSuccess: (_, postId) => {
      client.removeQueries([...ownKey, userId, 'post', postId], { inactive: true });
      invalidateLists();
    },
  });
}
