import { defineEndpoint } from '@common/type/ApiEndPoint';

export const blogStatuses = ['DRAFT', 'PRIVATE', 'PUBLISHED'] as const;
export type BlogStatus = typeof blogStatuses[number];

export interface BlogPostInput {
  title: string;
  bodyMarkdown: string;
  status: BlogStatus;
  categoryId?: number | null;
  thumbnailUrl?: string | null;
}

export interface BlogPostSummary extends Omit<BlogPostInput, 'bodyMarkdown'> {
  id: number;
  categoryId: number | null;
  excerpt?: string;
  thumbnailUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface BlogPost extends BlogPostSummary {
  bodyMarkdown: string;
}

export interface BlogPageRequest {
  page: number;
  size: number;
  status?: BlogStatus;
  categoryId?: number;
}

export interface BlogCategory {
  id: number;
  name: string;
  sortOrder: number;
}

export interface BlogPage {
  items: BlogPostSummary[];
  page: number;
  size: number;
  hasNext: boolean;
}

const own = '/api/v1/blog/posts';
const publicPosts = '/api/v1/public-blog';
const categories = '/api/v1/blog/categories';

export const BLOG_API = {
  list: defineEndpoint<BlogPageRequest, BlogPage>({ method: 'GET', url: own }),
  create: defineEndpoint<BlogPostInput, BlogPost>({ method: 'POST', url: own }),
  read: defineEndpoint<void, BlogPost>({ method: 'GET', url: own }),
  update: defineEndpoint<BlogPostInput, BlogPost>({ method: 'PUT', url: own }),
  remove: defineEndpoint<void, void>({ method: 'DELETE', url: own }),
  publicList: defineEndpoint<Omit<BlogPageRequest, 'status'>, BlogPage>({ method: 'GET', url: publicPosts }),
  publicRead: defineEndpoint<void, BlogPost>({ method: 'GET', url: publicPosts }),
  categories: defineEndpoint<void, BlogCategory[]>({ method: 'GET', url: categories }),
  createCategory: defineEndpoint<{ name: string }, BlogCategory>({ method: 'POST', url: categories }),
  publicCategories: defineEndpoint<void, BlogCategory[]>({ method: 'GET', url: publicPosts }),
};
