import { ReactNode } from 'react';
import { Box, Divider, Stack, Typography } from '@mui/material';
import { getContrastRatio } from '@mui/material/styles';
import { Link } from 'react-router-dom';
import { BlogBlock, BlogDisplayConfig, BlogDisplayPage, packBlogBlocks } from '../blogDisplayConfig';
import { usePublicBlogPost } from '../api/useBlogQueries';
import { formatBlogDate } from '../blogPresentation';
import BlogMarkdown from './BlogMarkdown';

export interface BlogDisplayCategory {
  id: number | string;
  name: string;
  href: string;
  selected?: boolean;
}

export interface BlogDisplayPost {
  id: number;
  title: string;
  href: string;
  publishedAt: string | null;
  category?: string;
}

export interface BlogDisplayArticle {
  id: number;
  title: string;
  bodyMarkdown: string;
  publishedAt: string | null;
  backHref: string;
  category?: string;
}

interface BlogDisplayProps {
  config: BlogDisplayConfig;
  page: BlogDisplayPage;
  mobile?: boolean;
  preview?: boolean;
  userId?: string;
  categories?: BlogDisplayCategory[];
  categoriesContent?: ReactNode;
  posts?: BlogDisplayPost[];
  postsContent?: ReactNode;
  postsFooter?: ReactNode;
  article?: BlogDisplayArticle;
  blogTitle?: string;
  renderBlock?: (block: BlogBlock, content: ReactNode) => ReactNode;
}

const fonts: Record<BlogDisplayConfig['theme']['font'], string> = {
  SANS: 'system-ui, "Malgun Gothic", sans-serif',
  SERIF: 'Georgia, "Noto Serif KR", "Batang", serif',
  ROUND: '"Arial Rounded MT Bold", "Nunito", "Malgun Gothic", system-ui, sans-serif',
};
const isColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

function DisplayLink({ href, preview, selected, children }: {
  href: string;
  preview: boolean;
  selected?: boolean;
  children: ReactNode;
}) {
  const className = 'blog-display-link';
  if (preview) return <Box component="span" className={className}>{children}</Box>;
  return <Box component={Link} to={href} aria-current={selected ? 'page' : undefined} className={className}>{children}</Box>;
}

function DisplayDate({ date }: { date: string | null }) {
  return date ? (
    <Typography component="time" dateTime={date} variant="body2" sx={{ opacity: 0.78 }}>
      {formatBlogDate(date)}
    </Typography>
  ) : null;
}

function FeaturedPost({ userId, id, preview }: { userId: string; id?: number; preview: boolean }) {
  const enabled = Boolean(userId && id && Number.isSafeInteger(id) && id > 0);
  const post = usePublicBlogPost(userId, String(id ?? ''), enabled);
  const active = post.isFetchedAfterMount && !post.isFetching && post.isSuccess && post.data.status === 'PUBLISHED' ? post.data : undefined;
  if (!active) {
    return preview ? <Typography variant="body2" sx={{ opacity: 0.78 }}>공개 글이 연결되면 표시됩니다.</Typography> : null;
  }
  return (
    <Stack spacing={0.75} sx={{ borderInlineStart: '3px solid var(--blog-accent)', pl: 2 }}>
      <Typography component="h2" variant="subtitle2" fontWeight={700}>대표 글</Typography>
      <Typography variant="h6" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
        <DisplayLink href={`/web/${encodeURIComponent(userId)}/blog/${active.id}`} preview={preview}>{active.title}</DisplayLink>
      </Typography>
      <DisplayDate date={active.publishedAt} />
    </Stack>
  );
}

export default function BlogDisplay({
  config, page, mobile, preview = false, userId = '', categories = [], categoriesContent, posts = [], postsContent, postsFooter,
  article, blogTitle = '블로그', renderBlock,
}: BlogDisplayProps) {
  const rows = packBlogBlocks(config[page]);
  const background = isColor(config.theme.background) ? config.theme.background : '#FFFFFF';
  const accent = isColor(config.theme.accent) ? config.theme.accent : '#335C50';
  const foreground = getContrastRatio(background, '#000000') >= getContrastRatio(background, '#FFFFFF') ? '#000000' : '#FFFFFF';
  const linkColor = getContrastRatio(background, accent) >= 4.5 ? accent : foreground;
  const backHref = article?.backHref || (userId ? `/web/${encodeURIComponent(userId)}/blog` : '');
  const font = fonts[config.theme.font] ?? fonts.SANS;
  const desktopColumns = 'repeat(12, minmax(0, 1fr))';
  const mobileColumns = 'minmax(0, 1fr)';
  const fixedColumns = mobile ? mobileColumns : desktopColumns;

  const blockContent = (block: BlogBlock) => {
    switch (block.type) {
      case 'INTRO':
        return <Typography component="h2" variant="h4" fontWeight={700} sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{block.text || blogTitle}</Typography>;
      case 'TEXT':
        return <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.75 }}>{block.text}</Typography>;
      case 'DIVIDER':
        return <Divider sx={{ my: 1, borderColor: 'var(--blog-accent)' }} />;
      case 'CATEGORIES':
        return categoriesContent ?? (
          <Stack component="nav" aria-label="블로그 카테고리" spacing={1}>
            <Typography variant="subtitle2" fontWeight={700}>카테고리</Typography>
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
              {categories.map(category => (
                <Box component="li" key={category.id}>
                  <DisplayLink href={category.href} preview={preview} selected={category.selected}>{category.name}</DisplayLink>
                </Box>
              ))}
            </Box>
          </Stack>
        );
      case 'LATEST_POSTS':
        return postsContent ?? (
          <Stack spacing={2}>
            <Typography component="h2" variant="h6" fontWeight={700}>최근 글</Typography>
            {!posts.length && <Typography variant="body2" sx={{ opacity: 0.78 }}>아직 공개된 글이 없습니다.</Typography>}
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {posts.map(post => (
                <Stack component="li" spacing={0.75} key={post.id} sx={{
                  py: { xs: 2, md: 2.5 }, borderBottom: '1px solid color-mix(in srgb, currentColor 22%, transparent)', '&:first-of-type': { pt: 0 },
                }}>
                  <Typography component="h3" fontWeight={700} sx={{ fontSize: { xs: '1.125rem', md: '1.375rem' }, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
                    <DisplayLink href={post.href} preview={preview}>{post.title}</DisplayLink>
                  </Typography>
                  <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1} alignItems="baseline">
                    {post.category && <Typography variant="body2" sx={{ opacity: 0.78 }} fontWeight={600}>{post.category}</Typography>}
                    {post.category && post.publishedAt && <Box aria-hidden="true" sx={{ opacity: 0.78 }}>·</Box>}
                    <DisplayDate date={post.publishedAt} />
                  </Stack>
                </Stack>
              ))}
            </Box>
            {postsFooter}
          </Stack>
        );
      case 'FEATURED_POST':
        return <FeaturedPost userId={userId} id={block.postId} preview={preview} />;
      case 'BACK_LINK':
        return <DisplayLink href={backHref} preview={preview}>← 글 목록</DisplayLink>;
      case 'ARTICLE_HEADER':
        return (
          <Stack component="header" spacing={1} sx={{ overflowWrap: 'anywhere' }}>
            <Typography component="h1" variant="h4" fontWeight={700}>{article?.title ?? '글 제목'}</Typography>
            {article?.category && <Typography variant="body2">{article.category}</Typography>}
            <DisplayDate date={article?.publishedAt ?? null} />
          </Stack>
        );
      case 'ARTICLE_BODY':
        return <BlogMarkdown value={article?.bodyMarkdown ?? ''} />;
      default:
        return null;
    }
  };

  return (
    <Stack spacing={2} data-blog-display={page} onClickCapture={preview ? event => {
      if (event.target instanceof Element && event.target.closest('a')) event.preventDefault();
    } : undefined} sx={{
      '--blog-accent': accent, backgroundColor: background, color: foreground, fontFamily: font, minWidth: 0, overflowWrap: 'anywhere',
      p: mobile ? 2 : { xs: 2, sm: 3 }, borderRadius: 1,
      '& .MuiTypography-root, & .toastui-editor-contents': { fontFamily: 'inherit' },
      '& .blog-display-link, & .toastui-editor-contents a': { color: linkColor, overflowWrap: 'anywhere', textUnderlineOffset: 4 },
      '& .blog-display-link[aria-current="page"]': { fontWeight: 700 },
      '& .toastui-editor-contents :is(p, h1, h2, h3, h4, h5, h6, li)': { color: foreground },
      '& .toastui-editor-contents': { color: foreground, fontSize: '1rem', lineHeight: 1.8 },
      '& .toastui-editor-contents :is(pre, code)': { color: foreground, backgroundColor: 'color-mix(in srgb, currentColor 9%, transparent)' },
    }}>
      {rows.map(row => (
        <Box key={row[0].id} sx={{
          display: 'grid', gap: 2, minWidth: 0,
          gridTemplateColumns: mobile === undefined ? { xs: mobileColumns, sm: desktopColumns } : fixedColumns,
        }}>
          {row.map(block => {
            const content = blockContent(block);
            const column = `span ${block.span}`;
            const fixedColumn = mobile ? '1 / -1' : column;
            return (
              <Box key={block.id} data-blog-block={block.type} sx={{
                minWidth: 0, gridColumn: mobile === undefined ? { xs: '1 / -1', sm: column } : fixedColumn,
                '&:empty': { display: 'none' },
              }}>
                {renderBlock ? renderBlock(block, content) : content}
              </Box>
            );
          })}
        </Box>
      ))}
    </Stack>
  );
}
