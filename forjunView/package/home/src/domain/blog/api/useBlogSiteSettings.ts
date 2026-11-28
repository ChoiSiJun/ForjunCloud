import { useMutation, useQuery, useQueryClient } from 'react-query';
import { useNavigate } from 'react-router-dom';
import axios from '@config/axios/axios';
import { defineEndpoint } from '@common/type/ApiEndPoint';
import { GetRequestType, GetResponseType } from '@common/utill/type-utils';
import { BlogDisplayConfig } from '../blogDisplayConfig';
import { blogErrorStatus } from './useBlogQueries';

interface PublicBlogSiteSettings {
  publishedConfig: BlogDisplayConfig | null;
}

interface OwnerBlogSiteSettings extends PublicBlogSiteSettings {
  draftConfig: BlogDisplayConfig | null;
}

const ownerUrl = '/api/v1/blog/site-settings';
const read = defineEndpoint<void, OwnerBlogSiteSettings>({ method: 'GET', url: ownerUrl });
const draft = defineEndpoint<BlogDisplayConfig, OwnerBlogSiteSettings>({ method: 'PUT', url: `${ownerUrl}/draft` });
const publication = defineEndpoint<BlogDisplayConfig, OwnerBlogSiteSettings>({ method: 'PUT', url: `${ownerUrl}/publish` });
const publicRead = defineEndpoint<void, PublicBlogSiteSettings>({ method: 'GET', url: '/api/v1/public-blog' });

const ownerKey = (userId: string) => ['blog-site-settings', userId];
const publicKey = (userId: string) => ['public-blog-site-settings', userId];

export function useBlogSiteEditor(userId: string) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const onError = (error: unknown) => {
    if (blogErrorStatus(error) === 401) navigate('/login', { replace: true });
  };
  const settings = useQuery(ownerKey(userId), async () => {
    const { data } = await axios<GetResponseType<typeof read>>({ url: read.url, method: read.method });
    return data;
  }, { enabled: Boolean(userId), retry: false, onError });
  const save = async (endpoint: typeof draft | typeof publication, config: GetRequestType<typeof draft>) => {
    const { data } = await axios<GetResponseType<typeof draft>>({ url: endpoint.url, method: endpoint.method, data: config });
    return data;
  };
  const saveDraft = useMutation((config: BlogDisplayConfig) => save(draft, config), {
    retry: false,
    onError,
    onSuccess: data => { client.setQueryData(ownerKey(userId), data); },
  });
  const publish = useMutation((config: BlogDisplayConfig) => save(publication, config), {
    retry: false,
    onError,
    onSuccess: data => {
      client.setQueryData(ownerKey(userId), data);
      client.invalidateQueries(publicKey(userId));
    },
  });
  return { settings, saveDraft, publish };
}

export function usePublicBlogSiteSettings(userId: string) {
  return useQuery(publicKey(userId), async () => {
    const { data } = await axios<GetResponseType<typeof publicRead>>({
      url: `${publicRead.url}/${encodeURIComponent(userId)}/site-settings`,
      method: publicRead.method,
    });
    return data;
  }, { enabled: Boolean(userId), retry: false, refetchOnMount: 'always', cacheTime: 0 });
}
