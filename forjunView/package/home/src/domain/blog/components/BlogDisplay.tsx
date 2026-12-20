import { ChangeEvent, KeyboardEvent, ReactNode, SyntheticEvent, useEffect, useState } from 'react';
import { Box, Stack, SxProps, Theme, Typography } from '@mui/material';
import { getContrastRatio } from '@mui/material/styles';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import NorthEastRounded from '@mui/icons-material/NorthEastRounded';
import { Link } from 'react-router-dom';
import {
  BlogBlock,
  BlogDisplayConfig,
  BlogDisplayMood,
  BlogDisplayPage,
  BlogSpacerSize,
  isValidBlogExternalUrl,
  packBlogBlocks,
} from '../blogDisplayConfig';
import { usePublicBlogPost } from '../api/useBlogQueries';
import { formatBlogDate, isAllowedBlogImageUrl, resolveBlogImageSrc } from '../blogPresentation';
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
  excerpt?: string;
  thumbnailUrl?: string | null;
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
  onInlineChange?: (blockId: string, patch: Partial<BlogBlock>) => void;
}

interface BlogVisitorHeaderProps {
  userId: string;
  title: string;
  backToBlog?: boolean;
  preview?: boolean;
  mobile?: boolean;
  theme?: BlogDisplayConfig['theme'];
}

const fonts: Record<BlogDisplayConfig['theme']['font'], string> = {
  SANS: 'system-ui, "Pretendard", "Malgun Gothic", sans-serif',
  SERIF: 'Georgia, "Noto Serif KR", "Batang", serif',
  ROUND: '"Arial Rounded MT Bold", "Nunito", "Malgun Gothic", system-ui, sans-serif',
};

const isColor = (value?: string) => Boolean(value && /^#[0-9a-f]{6}$/i.test(value));

const spacerHeights: Record<BlogSpacerSize, number> = {
  SM: 20,
  MD: 44,
  LG: 72,
};

const spacerLabels: Record<BlogSpacerSize, string> = {
  SM: '작게 (20px)',
  MD: '보통 (44px)',
  LG: '크게 (72px)',
};

interface MoodStyle {
  radius: number;
  cardRadius: number;
  chipRadius: number;
  rowGap: number;
}

const moodStyles: Record<BlogDisplayMood, MoodStyle> = {
  CLEAN: {
    radius: 1.5,
    cardRadius: 2,
    chipRadius: 999,
    rowGap: 2.5,
  },
  COZY: {
    radius: 2,
    cardRadius: 3,
    chipRadius: 999,
    rowGap: 3.25,
  },
  PLAYFUL: {
    radius: 2.5,
    cardRadius: 3.5,
    chipRadius: 999,
    rowGap: 2.75,
  },
};

function computePalette(theme?: BlogDisplayConfig['theme']) {
  const bg = isColor(theme?.background) ? theme!.background : '#FFFFFF';
  const accent = isColor(theme?.accent) ? theme!.accent : '#335C50';
  const isDark = getContrastRatio(bg, '#FFFFFF') > getContrastRatio(bg, '#000000');
  const fg = isDark ? '#F3F5F8' : '#1E232A';
  const accentFg = getContrastRatio(accent, '#FFFFFF') >= getContrastRatio(accent, '#1E232A') ? '#FFFFFF' : '#1E232A';
  const linkColor = getContrastRatio(bg, accent) >= 4.5 ? accent : fg;
  const font = theme?.font ? (fonts[theme.font] ?? fonts.SANS) : fonts.SANS;

  const surface = isDark
    ? 'color-mix(in srgb, #FFFFFF 6%, var(--blog-bg))'
    : 'color-mix(in srgb, var(--blog-fg) 3.5%, var(--blog-bg))';
  const surfaceHover = isDark
    ? 'color-mix(in srgb, #FFFFFF 10%, var(--blog-bg))'
    : 'color-mix(in srgb, var(--blog-fg) 6.5%, var(--blog-bg))';
  const border = isDark
    ? 'color-mix(in srgb, #FFFFFF 13%, transparent)'
    : 'color-mix(in srgb, var(--blog-fg) 11%, transparent)';

  return {
    bg,
    accent,
    isDark,
    fg,
    fgMuted: 'color-mix(in srgb, var(--blog-fg) 62%, transparent)',
    surface,
    surfaceHover,
    border,
    accentSoft: 'color-mix(in srgb, var(--blog-accent) 12%, transparent)',
    accentFg,
    linkColor,
    font,
  };
}

function stripSimpleMarkdown(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function BlogVisitorHeader({
  userId,
  title,
  backToBlog = false,
  preview = false,
  mobile,
  theme,
}: BlogVisitorHeaderProps) {
  const palette = computePalette(theme);
  const blogHref = `/web/${encodeURIComponent(userId)}/blog`;
  const profileHref = `/web/${encodeURIComponent(userId)}/profile`;

  return (
    <Box
      component="header"
      aria-label="블로그 상단 탐색"
      sx={{
        '--blog-bg': palette.bg,
        '--blog-fg': palette.fg,
        '--blog-accent': palette.accent,
        '--blog-surface': palette.surface,
        '--blog-surface-hover': palette.surfaceHover,
        '--blog-border': palette.border,
        color: palette.fg,
        fontFamily: palette.font,
        borderBottom: '1px solid var(--blog-border)',
        bgcolor: 'transparent',
      }}
    >
      <Box
        sx={{
          maxWidth: 1100,
          mx: 'auto',
          px: mobile ? 2 : { xs: 2, sm: 4 },
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        {backToBlog ? (
          <Box
            component={preview ? 'span' : Link}
            to={preview ? undefined : blogHref}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
              color: palette.fg,
              textDecoration: 'none',
              fontSize: '0.9rem',
              fontWeight: 600,
              opacity: 0.86,
              transition: 'opacity 0.15s ease',
              '&:hover': { opacity: 1 },
            }}
          >
            <ArrowBackRounded sx={{ fontSize: 17 }} />
            <span>블로그 홈</span>
          </Box>
        ) : (
          <Typography
            component={preview ? 'span' : Link}
            to={preview ? undefined : blogHref}
            sx={{
              color: palette.fg,
              textDecoration: 'none',
              fontSize: '0.95rem',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              opacity: 0.9,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {title}
          </Typography>
        )}

        <Box
          component={preview ? 'span' : Link}
          to={preview ? undefined : profileHref}
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            px: 2,
            py: 0.65,
            borderRadius: 999,
            bgcolor: 'var(--blog-surface)',
            border: '1px solid var(--blog-border)',
            color: palette.fg,
            fontSize: '0.84rem',
            fontWeight: 600,
            textDecoration: 'none',
            flexShrink: 0,
            transition: 'background-color 0.15s ease, border-color 0.15s ease',
            '&:hover': {
              bgcolor: 'var(--blog-surface-hover)',
              borderColor: 'color-mix(in srgb, var(--blog-accent) 45%, var(--blog-border))',
            },
          }}
        >
          프로필
        </Box>
      </Box>
    </Box>
  );
}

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
    <Typography component="time" dateTime={date} variant="body2" sx={{ color: 'var(--blog-fg-muted)' }}>
      {formatBlogDate(date)}
    </Typography>
  ) : null;
}

function InlineEditableText({
  value,
  placeholder,
  maxLength,
  multiline = false,
  align = 'left',
  editable,
  onCommit,
  sx,
  renderDisplay,
}: {
  value: string;
  placeholder: string;
  maxLength: number;
  multiline?: boolean;
  align?: 'left' | 'center';
  editable: boolean;
  onCommit: (next: string) => void;
  sx?: SxProps<Theme>;
  renderDisplay: (text: string, isPlaceholder: boolean) => ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    if (!editing) setLocalValue(value);
  }, [value, editing]);

  if (!editable) {
    return <>{renderDisplay(value, false)}</>;
  }

  if (editing) {
    const commit = () => {
      setEditing(false);
      if (localValue !== value) onCommit(localValue);
    };
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (event.key === 'Escape') {
        setLocalValue(value);
        setEditing(false);
      } else if (!multiline && event.key === 'Enter') {
        event.preventDefault();
        commit();
      }
    };
    return (
      <Box
        component={multiline ? 'textarea' : 'input'}
        autoFocus
        value={localValue}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={multiline ? Math.max(2, localValue.split('\n').length) : undefined}
        onClick={(event: SyntheticEvent) => event.stopPropagation()}
        onPointerDown={(event: SyntheticEvent) => event.stopPropagation()}
        onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setLocalValue(event.target.value)}
        onBlur={commit}
        onKeyDown={handleKeyDown}
        aria-label={placeholder}
        sx={{
          width: '100%',
          font: 'inherit',
          fontSize: 'inherit',
          fontWeight: 'inherit',
          lineHeight: 'inherit',
          letterSpacing: 'inherit',
          color: 'inherit',
          textAlign: align,
          bgcolor: 'var(--blog-surface)',
          border: '1.5px dashed var(--blog-accent)',
          borderRadius: 1,
          px: 1,
          py: 0.5,
          outline: 'none',
          resize: multiline ? 'vertical' : 'none',
          display: 'block',
          ...sx,
        }}
      />
    );
  }

  const isPlaceholder = !value;
  return (
    <Box
      onClick={() => {
        setLocalValue(value);
        setEditing(true);
      }}
      title="클릭해서 바로 수정"
      sx={{
        cursor: 'text',
        borderRadius: 1,
        transition: 'background-color 0.15s ease',
        '&:hover': {
          bgcolor: 'var(--blog-surface)',
        },
      }}
    >
      {renderDisplay(value || placeholder, isPlaceholder)}
    </Box>
  );
}

function FeaturedPost({
  userId,
  id,
  preview,
  cardRadius,
  linkColor,
}: {
  userId: string;
  id?: number;
  preview: boolean;
  cardRadius: number;
  linkColor: string;
}) {
  const enabled = Boolean(userId && id && Number.isSafeInteger(id) && id > 0);
  const post = usePublicBlogPost(userId, String(id ?? ''), enabled);
  const active = post.isFetchedAfterMount && !post.isFetching && post.isSuccess && post.data.status === 'PUBLISHED' ? post.data : undefined;
  if (!active) {
    return preview ? (
      <Box sx={{ p: 2.5, borderRadius: cardRadius, bgcolor: 'var(--blog-surface)', border: '1px dashed var(--blog-border)' }}>
        <Typography variant="body2" sx={{ color: 'var(--blog-fg-muted)' }}>공개 글이 연결되면 대표 글 카드가 표시됩니다.</Typography>
      </Box>
    ) : null;
  }
  const hasThumb = isAllowedBlogImageUrl(active.thumbnailUrl);
  const summary = active.excerpt || stripSimpleMarkdown(active.bodyMarkdown).slice(0, 140);

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2.5}
      alignItems={{ xs: 'stretch', sm: 'center' }}
      justifyContent="space-between"
      sx={{
        p: { xs: 2.25, sm: 3 },
        borderRadius: cardRadius,
        bgcolor: 'var(--blog-surface)',
        border: '1px solid var(--blog-border)',
        borderInlineStart: '4px solid var(--blog-accent)',
      }}
    >
      <Stack spacing={1} sx={{ minWidth: 0, flex: 1 }}>
        <Box
          component="span"
          sx={{
            alignSelf: 'flex-start',
            px: 1.25,
            py: 0.3,
            borderRadius: 999,
            bgcolor: 'var(--blog-accent-soft)',
            color: linkColor,
            fontSize: '0.74rem',
            fontWeight: 700,
            letterSpacing: '0.02em',
          }}
        >
          대표 글
        </Box>
        <Typography component="h2" variant="h5" fontWeight={800} sx={{ letterSpacing: '-0.02em', lineHeight: 1.32, overflowWrap: 'anywhere' }}>
          <DisplayLink href={`/web/${encodeURIComponent(userId)}/blog/${active.id}`} preview={preview}>{active.title}</DisplayLink>
        </Typography>
        {summary && (
          <Typography
            variant="body2"
            sx={{
              color: 'var(--blog-fg-muted)',
              lineHeight: 1.65,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {summary}
          </Typography>
        )}
        <DisplayDate date={active.publishedAt} />
      </Stack>
      {hasThumb && (
        <Box
          component="img"
          src={resolveBlogImageSrc(active.thumbnailUrl)}
          alt=""
          loading="lazy"
          sx={{
            width: { xs: '100%', sm: 152 },
            height: { xs: 160, sm: 112 },
            borderRadius: 2,
            objectFit: 'cover',
            flexShrink: 0,
            display: 'block',
            border: '1px solid var(--blog-border)',
          }}
        />
      )}
    </Stack>
  );
}

export default function BlogDisplay({
  config, page, mobile, preview = false, userId = '', categories = [], categoriesContent, posts = [], postsContent, postsFooter,
  article, blogTitle = '블로그', renderBlock, onInlineChange,
}: BlogDisplayProps) {
  const rows = packBlogBlocks(config[page]);
  const palette = computePalette(config.theme);
  const mood: BlogDisplayMood = config.theme.mood && moodStyles[config.theme.mood] ? config.theme.mood : 'CLEAN';
  const moodToken = moodStyles[mood];
  const backHref = article?.backHref || (userId ? `/web/${encodeURIComponent(userId)}/blog` : '');
  const desktopColumns = 'repeat(12, minmax(0, 1fr))';
  const mobileColumns = 'minmax(0, 1fr)';
  const fixedColumns = mobile ? mobileColumns : desktopColumns;
  const canInline = Boolean(onInlineChange);

  const renderLatestPosts = (block: BlogBlock) => {
    const layout = block.layout ?? 'LIST';
    if (layout === 'GRID') {
      return (
        <Box
          component="ul"
          sx={{
            listStyle: 'none',
            p: 0,
            m: 0,
            display: 'grid',
            gap: mood === 'COZY' ? 2.75 : 2.25,
            gridTemplateColumns: mobile ? 'minmax(0, 1fr)' : { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          }}
        >
          {posts.map(post => {
            const hasThumb = isAllowedBlogImageUrl(post.thumbnailUrl);
            return (
              <Box
                component="li"
                key={post.id}
                sx={{
                  border: mood === 'PLAYFUL'
                    ? '2px solid color-mix(in srgb, var(--blog-accent) 32%, var(--blog-border))'
                    : '1px solid var(--blog-border)',
                  bgcolor: 'var(--blog-surface)',
                  borderRadius: moodToken.cardRadius,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  minWidth: 0,
                  transition: 'transform 0.2s ease, border-color 0.2s ease',
                  '&:hover': {
                    transform: 'translateY(-3px)',
                    borderColor: 'color-mix(in srgb, var(--blog-accent) 50%, var(--blog-border))',
                  },
                }}
              >
                {hasThumb && (
                  <Box sx={{ overflow: 'hidden', borderBottom: '1px solid var(--blog-border)' }}>
                    <Box
                      component="img"
                      src={resolveBlogImageSrc(post.thumbnailUrl)}
                      alt=""
                      loading="lazy"
                      sx={{
                        width: '100%',
                        aspectRatio: '16 / 10',
                        objectFit: 'cover',
                        display: 'block',
                        transition: 'transform 0.3s ease',
                        'li:hover &': { transform: 'scale(1.03)' },
                      }}
                    />
                  </Box>
                )}
                <Stack spacing={1} sx={{ p: mood === 'COZY' ? 2.5 : 2.25, flex: 1, minWidth: 0 }}>
                  {post.category && (
                    <Box
                      component="span"
                      sx={{
                        alignSelf: 'flex-start',
                        px: 1.15,
                        py: 0.25,
                        borderRadius: 999,
                        bgcolor: 'var(--blog-accent-soft)',
                        color: palette.linkColor,
                        fontSize: '0.74rem',
                        fontWeight: 700,
                      }}
                    >
                      {post.category}
                    </Box>
                  )}
                  <Typography component="h3" fontWeight={700} sx={{ fontSize: '1.12rem', lineHeight: 1.38, letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>
                    <DisplayLink href={post.href} preview={preview}>{post.title}</DisplayLink>
                  </Typography>
                  {post.excerpt && (
                    <Typography
                      variant="body2"
                      sx={{
                        color: 'var(--blog-fg-muted)',
                        lineHeight: 1.65,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {post.excerpt}
                    </Typography>
                  )}
                  <Box sx={{ mt: 'auto', pt: 0.75 }}>
                    <DisplayDate date={post.publishedAt} />
                  </Box>
                </Stack>
              </Box>
            );
          })}
        </Box>
      );
    }

    if (layout === 'COMPACT') {
      return (
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {posts.map(post => (
            <Stack
              component="li"
              key={post.id}
              direction={mobile ? 'column' : { xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={mobile ? 'flex-start' : { xs: 'flex-start', sm: 'center' }}
              spacing={1}
              sx={{
                py: 1.4,
                px: 1.25,
                mx: -1.25,
                borderRadius: moodToken.radius,
                borderBottom: '1px solid var(--blog-border)',
                transition: 'background-color 0.15s ease',
                '&:hover': { bgcolor: 'var(--blog-surface)' },
              }}
            >
              <Typography component="h3" fontWeight={600} sx={{ fontSize: '1rem', lineHeight: 1.45, minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>
                <DisplayLink href={post.href} preview={preview}>{post.title}</DisplayLink>
              </Typography>
              <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1.25} alignItems="center" sx={{ flexShrink: 0 }}>
                {post.category && (
                  <Box
                    component="span"
                    sx={{
                      px: 1,
                      py: 0.2,
                      borderRadius: 999,
                      bgcolor: 'var(--blog-accent-soft)',
                      color: palette.linkColor,
                      fontSize: '0.73rem',
                      fontWeight: 700,
                    }}
                  >
                    {post.category}
                  </Box>
                )}
                <DisplayDate date={post.publishedAt} />
              </Stack>
            </Stack>
          ))}
        </Box>
      );
    }

    return (
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {posts.map(post => {
          const hasThumb = isAllowedBlogImageUrl(post.thumbnailUrl);
          return (
            <Stack
              component="li"
              direction="row"
              spacing={{ xs: 2, sm: 3 }}
              justifyContent="space-between"
              alignItems="flex-start"
              key={post.id}
              sx={{
                py: { xs: 2.25, md: 2.75 },
                px: 1.5,
                mx: -1.5,
                borderRadius: moodToken.radius,
                borderBottom: '1px solid var(--blog-border)',
                transition: 'background-color 0.15s ease',
                '&:hover': { bgcolor: 'var(--blog-surface)' },
              }}
            >
              <Stack spacing={0.85} sx={{ minWidth: 0, flex: 1 }}>
                <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1} alignItems="center">
                  {post.category && (
                    <Box
                      component="span"
                      sx={{
                        px: 1.15,
                        py: 0.25,
                        borderRadius: 999,
                        bgcolor: 'var(--blog-accent-soft)',
                        color: palette.linkColor,
                        fontSize: '0.74rem',
                        fontWeight: 700,
                      }}
                    >
                      {post.category}
                    </Box>
                  )}
                  <DisplayDate date={post.publishedAt} />
                </Stack>
                <Typography component="h3" fontWeight={700} sx={{ fontSize: { xs: '1.125rem', md: '1.35rem' }, lineHeight: 1.35, letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>
                  <DisplayLink href={post.href} preview={preview}>{post.title}</DisplayLink>
                </Typography>
                {post.excerpt && (
                  <Typography
                    variant="body2"
                    sx={{
                      color: 'var(--blog-fg-muted)',
                      lineHeight: 1.68,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {post.excerpt}
                  </Typography>
                )}
              </Stack>
              {hasThumb && (
                <Box sx={{ overflow: 'hidden', borderRadius: moodToken.radius, border: '1px solid var(--blog-border)', flexShrink: 0 }}>
                  <Box
                    component="img"
                    src={resolveBlogImageSrc(post.thumbnailUrl)}
                    alt=""
                    loading="lazy"
                    sx={{
                      width: { xs: 84, sm: 120 },
                      height: { xs: 84, sm: 92 },
                      objectFit: 'cover',
                      display: 'block',
                      transition: 'transform 0.25s ease',
                      'li:hover &': { transform: 'scale(1.04)' },
                    }}
                  />
                </Box>
              )}
            </Stack>
          );
        })}
      </Box>
    );
  };

  const blockContent = (block: BlogBlock) => {
    switch (block.type) {
      case 'INTRO': {
        const align = block.align === 'CENTER' ? 'center' : 'left';
        const hasBanner = isAllowedBlogImageUrl(block.imageUrl);

        if (hasBanner) {
          return (
            <Box
              sx={{
                borderRadius: moodToken.cardRadius,
                overflow: 'hidden',
                bgcolor: 'var(--blog-surface)',
                border: '1px solid var(--blog-border)',
              }}
            >
              <Box
                component="img"
                src={resolveBlogImageSrc(block.imageUrl)}
                alt=""
                sx={{
                  width: '100%',
                  height: mobile ? 190 : { xs: 190, sm: 260 },
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
              <Stack
                spacing={1.25}
                alignItems={align === 'center' ? 'center' : 'stretch'}
                sx={{ p: mood === 'COZY' ? { xs: 2.5, sm: 3.5 } : { xs: 2, sm: 3 }, textAlign: align }}
              >
                <Box sx={{ width: '100%' }}>
                  <InlineEditableText
                    value={block.text ?? ''}
                    placeholder={blogTitle}
                    maxLength={1000}
                    align={align}
                    editable={canInline}
                    onCommit={next => onInlineChange?.(block.id, { text: next })}
                    renderDisplay={(text, isPlaceholder) => (
                      <Typography
                        component="h2"
                        fontWeight={800}
                        sx={{
                          fontSize: mobile ? '1.65rem' : { xs: '1.65rem', sm: '2.15rem' },
                          lineHeight: 1.22,
                          letterSpacing: '-0.03em',
                          whiteSpace: 'pre-wrap',
                          overflowWrap: 'anywhere',
                          opacity: isPlaceholder ? 0.85 : 1,
                        }}
                      >
                        {text || blogTitle}
                      </Typography>
                    )}
                  />
                </Box>
                {(block.subtitle || canInline) && (
                  <Box sx={{ width: '100%', maxWidth: align === 'center' ? 620 : '100%' }}>
                    <InlineEditableText
                      value={block.subtitle ?? ''}
                      placeholder="한 줄 소개를 입력해 보세요..."
                      maxLength={300}
                      align={align}
                      editable={canInline}
                      onCommit={next => onInlineChange?.(block.id, { subtitle: next })}
                      renderDisplay={(text, isPlaceholder) => (
                        <Typography
                          variant="body1"
                          sx={{
                            color: 'var(--blog-fg-muted)',
                            whiteSpace: 'pre-wrap',
                            overflowWrap: 'anywhere',
                            lineHeight: 1.7,
                            opacity: isPlaceholder ? 0.55 : 1,
                          }}
                        >
                          {text}
                        </Typography>
                      )}
                    />
                  </Box>
                )}
              </Stack>
            </Box>
          );
        }

        return (
          <Stack
            spacing={1.5}
            alignItems={align === 'center' ? 'center' : 'flex-start'}
            sx={{
              py: mood === 'COZY' ? { xs: 2, sm: 3.5 } : { xs: 1.5, sm: 2.5 },
              textAlign: align,
            }}
          >
            <Box sx={{ width: 38, height: 3.5, borderRadius: 999, bgcolor: 'var(--blog-accent)' }} />
            <Box sx={{ width: '100%' }}>
              <InlineEditableText
                value={block.text ?? ''}
                placeholder={blogTitle}
                maxLength={1000}
                align={align}
                editable={canInline}
                onCommit={next => onInlineChange?.(block.id, { text: next })}
                renderDisplay={(text, isPlaceholder) => (
                  <Typography
                    component="h2"
                    fontWeight={800}
                    sx={{
                      fontSize: mobile ? '1.8rem' : { xs: '1.8rem', sm: '2.35rem' },
                      lineHeight: 1.2,
                      letterSpacing: '-0.035em',
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                      opacity: isPlaceholder ? 0.85 : 1,
                    }}
                  >
                    {text || blogTitle}
                  </Typography>
                )}
              />
            </Box>
            {(block.subtitle || canInline) && (
              <Box sx={{ width: '100%', maxWidth: align === 'center' ? 620 : 720 }}>
                <InlineEditableText
                  value={block.subtitle ?? ''}
                  placeholder="한 줄 소개를 입력해 보세요..."
                  maxLength={300}
                  align={align}
                  editable={canInline}
                  onCommit={next => onInlineChange?.(block.id, { subtitle: next })}
                  renderDisplay={(text, isPlaceholder) => (
                    <Typography
                      variant="body1"
                      sx={{
                        color: 'var(--blog-fg-muted)',
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere',
                        lineHeight: 1.7,
                        fontSize: '1.02rem',
                        opacity: isPlaceholder ? 0.55 : 1,
                      }}
                    >
                      {text}
                    </Typography>
                  )}
                />
              </Box>
            )}
          </Stack>
        );
      }
      case 'PROFILE': {
        const align = block.align === 'CENTER' ? 'center' : 'left';
        const hasAvatar = isAllowedBlogImageUrl(block.imageUrl);
        const displayName = (block.text || blogTitle).trim();
        const initial = displayName.charAt(0).toUpperCase() || 'B';
        return (
          <Stack
            direction={align === 'center' ? 'column' : 'row'}
            spacing={2}
            alignItems="center"
            sx={{
              p: mood === 'CLEAN' ? 2.25 : 2.75,
              borderRadius: moodToken.cardRadius,
              border: '1px solid var(--blog-border)',
              bgcolor: 'var(--blog-surface)',
              textAlign: align,
            }}
          >
            {hasAvatar ? (
              <Box
                component="img"
                src={resolveBlogImageSrc(block.imageUrl)}
                alt=""
                sx={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  flexShrink: 0,
                  display: 'block',
                  border: '2px solid var(--blog-accent)',
                  boxShadow: '0 0 0 4px var(--blog-accent-soft)',
                }}
              />
            ) : (
              <Box
                aria-hidden="true"
                sx={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  bgcolor: 'var(--blog-accent)',
                  color: palette.accentFg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  flexShrink: 0,
                  boxShadow: '0 0 0 4px var(--blog-accent-soft)',
                }}
              >
                {initial}
              </Box>
            )}
            <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1, width: align === 'center' ? '100%' : 'auto' }}>
              <InlineEditableText
                value={block.text ?? ''}
                placeholder={blogTitle}
                maxLength={100}
                align={align}
                editable={canInline}
                onCommit={next => onInlineChange?.(block.id, { text: next })}
                renderDisplay={(text, isPlaceholder) => (
                  <Typography variant="h6" fontWeight={700} sx={{ letterSpacing: '-0.02em', overflowWrap: 'anywhere', opacity: isPlaceholder ? 0.85 : 1 }}>
                    {text || blogTitle}
                  </Typography>
                )}
              />
              {(block.subtitle || canInline) && (
                <InlineEditableText
                  value={block.subtitle ?? ''}
                  placeholder="짧은 자기소개를 적어 보세요..."
                  maxLength={300}
                  align={align}
                  editable={canInline}
                  onCommit={next => onInlineChange?.(block.id, { subtitle: next })}
                  renderDisplay={(text, isPlaceholder) => (
                    <Typography
                      variant="body2"
                      sx={{
                        color: 'var(--blog-fg-muted)',
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere',
                        lineHeight: 1.62,
                        opacity: isPlaceholder ? 0.55 : 1,
                      }}
                    >
                      {text}
                    </Typography>
                  )}
                />
              )}
            </Stack>
          </Stack>
        );
      }
      case 'LINKS': {
        const validLinks = (block.links ?? []).filter(item => item.label.trim() && isValidBlogExternalUrl(item.url));
        return (
          <Stack spacing={1.25}>
            {block.text && (
              <Typography variant="caption" fontWeight={700} sx={{ color: 'var(--blog-fg-muted)', letterSpacing: '0.04em' }}>
                {block.text}
              </Typography>
            )}
            {!validLinks.length && preview && (
              <Box sx={{ p: 2, borderRadius: moodToken.radius, border: '1px dashed var(--blog-border)', bgcolor: 'var(--blog-surface)' }}>
                <Typography variant="body2" sx={{ color: 'var(--blog-fg-muted)' }}>
                  오른쪽 설정에서 링크 버튼을 추가해 보세요.
                </Typography>
              </Box>
            )}
            {validLinks.length > 0 && (
              <Box
                sx={{
                  display: 'grid',
                  gap: 1,
                  gridTemplateColumns: block.span <= 4
                    ? 'minmax(0, 1fr)'
                    : 'repeat(auto-fill, minmax(170px, 1fr))',
                }}
              >
                {validLinks.map((item, index) => (
                  <Box
                    key={`${item.url}-${index}`}
                    component={preview ? 'span' : 'a'}
                    href={preview ? undefined : item.url.trim()}
                    target={preview ? undefined : '_blank'}
                    rel={preview ? undefined : 'noopener noreferrer'}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      px: 2,
                      py: 1.15,
                      borderRadius: mood === 'PLAYFUL' ? 999 : moodToken.radius,
                      border: mood === 'PLAYFUL'
                        ? '1.5px solid color-mix(in srgb, var(--blog-accent) 42%, var(--blog-border))'
                        : '1px solid var(--blog-border)',
                      bgcolor: 'var(--blog-surface)',
                      color: 'var(--blog-fg)',
                      fontWeight: 600,
                      fontSize: '0.9rem',
                      textDecoration: 'none',
                      transition: 'transform 0.15s ease, border-color 0.15s ease, background-color 0.15s ease',
                      '&:hover': {
                        borderColor: 'var(--blog-accent)',
                        bgcolor: 'var(--blog-accent-soft)',
                        transform: 'translateY(-1px)',
                      },
                    }}
                  >
                    <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.label.trim()}
                    </Box>
                    <NorthEastRounded sx={{ fontSize: 15, color: palette.linkColor, flexShrink: 0 }} />
                  </Box>
                ))}
              </Box>
            )}
          </Stack>
        );
      }
      case 'IMAGE': {
        const align = block.align === 'CENTER' ? 'center' : 'left';
        const hasImage = isAllowedBlogImageUrl(block.imageUrl);
        if (!hasImage) {
          return preview ? (
            <Stack
              alignItems="center"
              justifyContent="center"
              spacing={0.75}
              sx={{
                py: 5,
                px: 2,
                borderRadius: moodToken.cardRadius,
                border: '1.5px dashed var(--blog-border)',
                bgcolor: 'var(--blog-surface)',
                color: 'var(--blog-fg-muted)',
              }}
            >
              <ImageOutlined sx={{ fontSize: 28, opacity: 0.7 }} />
              <Typography variant="body2">오른쪽 설정에서 사진 배너를 올려 보세요.</Typography>
            </Stack>
          ) : null;
        }
        return (
          <Stack component="figure" spacing={1} sx={{ m: 0, textAlign: align }}>
            <Box
              component="img"
              src={resolveBlogImageSrc(block.imageUrl)}
              alt={block.text ?? ''}
              loading="lazy"
              sx={{
                width: '100%',
                maxHeight: 480,
                objectFit: 'cover',
                borderRadius: moodToken.cardRadius,
                border: '1px solid var(--blog-border)',
                boxShadow: '0 6px 22px rgba(0, 0, 0, 0.06)',
                display: 'block',
              }}
            />
            {block.text && (
              <Typography component="figcaption" variant="caption" sx={{ color: 'var(--blog-fg-muted)', px: 0.5 }}>
                {block.text}
              </Typography>
            )}
          </Stack>
        );
      }
      case 'QUOTE': {
        const align = block.align === 'CENTER' ? 'center' : 'left';
        return (
          <Stack
            component="blockquote"
            spacing={1}
            alignItems={align === 'center' ? 'center' : 'flex-start'}
            sx={{
              m: 0,
              px: { xs: 2.25, sm: 3 },
              py: 2.25,
              borderRadius: moodToken.radius,
              bgcolor: 'var(--blog-surface)',
              borderInlineStart: align === 'left' ? '4px solid var(--blog-accent)' : 'none',
              borderTop: align === 'center' ? '3px solid var(--blog-accent)' : 'none',
              textAlign: align,
            }}
          >
            <Typography aria-hidden="true" sx={{ color: 'var(--blog-accent)', fontSize: '2.15rem', lineHeight: 0.75, fontFamily: 'Georgia, serif' }}>
              “
            </Typography>
            <Box sx={{ width: '100%' }}>
              <InlineEditableText
                value={block.text ?? ''}
                placeholder="기억에 남는 문장을 적어 보세요..."
                maxLength={500}
                multiline
                align={align}
                editable={canInline}
                onCommit={next => onInlineChange?.(block.id, { text: next })}
                renderDisplay={(text, isPlaceholder) => (
                  <Typography
                    sx={{
                      fontFamily: 'Georgia, "Noto Serif KR", serif',
                      fontStyle: 'italic',
                      fontSize: { xs: '1.05rem', sm: '1.18rem' },
                      lineHeight: 1.7,
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                      opacity: isPlaceholder ? 0.5 : 1,
                    }}
                  >
                    {text}
                  </Typography>
                )}
              />
            </Box>
            {(block.subtitle || canInline) && (
              <Box sx={{ width: '100%' }}>
                <InlineEditableText
                  value={block.subtitle ?? ''}
                  placeholder="출처 또는 작성자"
                  maxLength={100}
                  align={align}
                  editable={canInline}
                  onCommit={next => onInlineChange?.(block.id, { subtitle: next })}
                  renderDisplay={(text, isPlaceholder) => (
                    <Typography variant="body2" sx={{ color: 'var(--blog-fg-muted)', fontWeight: 600, opacity: isPlaceholder ? 0.5 : 1 }}>
                      {isPlaceholder ? text : `— ${text}`}
                    </Typography>
                  )}
                />
              </Box>
            )}
          </Stack>
        );
      }
      case 'CALLOUT':
        return (
          <Stack
            spacing={0.75}
            sx={{
              p: mood === 'COZY' ? 2.75 : 2.25,
              borderRadius: moodToken.cardRadius,
              bgcolor: 'var(--blog-accent-soft)',
              border: '1px solid color-mix(in srgb, var(--blog-accent) 28%, transparent)',
              borderInlineStart: '4px solid var(--blog-accent)',
            }}
          >
            <InlineEditableText
              value={block.text ?? ''}
              placeholder="안내 제목을 입력해 보세요"
              maxLength={100}
              editable={canInline}
              onCommit={next => onInlineChange?.(block.id, { text: next })}
              renderDisplay={(text, isPlaceholder) => (
                <Typography variant="subtitle1" fontWeight={700} sx={{ color: palette.linkColor, opacity: isPlaceholder ? 0.65 : 1 }}>
                  {text}
                </Typography>
              )}
            />
            {(block.subtitle || canInline) && (
              <InlineEditableText
                value={block.subtitle ?? ''}
                placeholder="방문자에게 전하고 싶은 공지나 안내 문구를 적어 보세요."
                maxLength={500}
                multiline
                editable={canInline}
                onCommit={next => onInlineChange?.(block.id, { subtitle: next })}
                renderDisplay={(text, isPlaceholder) => (
                  <Typography variant="body2" sx={{ lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', opacity: isPlaceholder ? 0.55 : 0.92 }}>
                    {text}
                  </Typography>
                )}
              />
            )}
          </Stack>
        );
      case 'SPACER': {
        const size: BlogSpacerSize = block.spacerSize && spacerHeights[block.spacerSize] ? block.spacerSize : 'MD';
        const height = spacerHeights[size];
        if (canInline) {
          return (
            <Box
              sx={{
                height,
                borderRadius: 1.5,
                border: '1px dashed var(--blog-border)',
                bgcolor: 'var(--blog-surface)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Typography variant="caption" sx={{ color: 'var(--blog-fg-muted)', fontWeight: 600 }}>
                여백 · {spacerLabels[size]}
              </Typography>
            </Box>
          );
        }
        return <Box aria-hidden="true" sx={{ height }} />;
      }
      case 'TEXT':
        return (
          <InlineEditableText
            value={block.text ?? ''}
            placeholder="내용을 클릭해서 입력해 보세요..."
            maxLength={1000}
            multiline
            editable={canInline}
            onCommit={next => onInlineChange?.(block.id, { text: next })}
            renderDisplay={(text, isPlaceholder) => (
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.8, opacity: isPlaceholder ? 0.5 : 1 }}>
                {text}
              </Typography>
            )}
          />
        );
      case 'DIVIDER':
        return (
          <Box aria-hidden="true" sx={{ py: 1.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ flex: 1, height: '1px', bgcolor: 'var(--blog-border)' }} />
            <Box sx={{ width: 24, height: 3, borderRadius: 999, bgcolor: 'var(--blog-accent)', opacity: 0.7 }} />
            <Box sx={{ flex: 1, height: '1px', bgcolor: 'var(--blog-border)' }} />
          </Box>
        );
      case 'CATEGORIES': {
        if (categoriesContent) return categoriesContent;
        const isVertical = block.orientation === 'VERTICAL';
        if (isVertical) {
          return (
            <Stack
              component="nav"
              aria-label="블로그 카테고리"
              spacing={1}
              sx={{
                p: 1.75,
                borderRadius: moodToken.cardRadius,
                bgcolor: 'var(--blog-surface)',
                border: '1px solid var(--blog-border)',
              }}
            >
              <Typography variant="caption" fontWeight={700} sx={{ color: 'var(--blog-fg-muted)', px: 1, letterSpacing: '0.04em' }}>
                카테고리
              </Typography>
              <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {categories.map(category => (
                  <Box component="li" key={category.id}>
                    <Box
                      component={preview ? 'span' : Link}
                      to={preview ? undefined : category.href}
                      aria-current={category.selected ? 'page' : undefined}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        width: '100%',
                        px: 1.5,
                        py: 0.9,
                        borderRadius: 1.5,
                        textDecoration: 'none',
                        fontSize: '0.9rem',
                        fontWeight: category.selected ? 700 : 500,
                        color: category.selected ? palette.linkColor : 'var(--blog-fg)',
                        bgcolor: category.selected ? 'var(--blog-accent-soft)' : 'transparent',
                        borderInlineStart: category.selected ? '3px solid var(--blog-accent)' : '3px solid transparent',
                        transition: 'background-color 0.15s ease',
                        '&:hover': {
                          bgcolor: category.selected ? 'var(--blog-accent-soft)' : 'var(--blog-surface-hover)',
                        },
                      }}
                    >
                      {category.name}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Stack>
          );
        }

        return (
          <Stack component="nav" aria-label="블로그 카테고리" spacing={1}>
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {categories.map(category => (
                <Box component="li" key={category.id}>
                  <Box
                    component={preview ? 'span' : Link}
                    to={preview ? undefined : category.href}
                    aria-current={category.selected ? 'page' : undefined}
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      px: 2,
                      py: 0.65,
                      borderRadius: moodToken.chipRadius,
                      textDecoration: 'none',
                      fontSize: '0.86rem',
                      fontWeight: category.selected ? 700 : 500,
                      bgcolor: category.selected ? 'var(--blog-accent)' : 'var(--blog-surface)',
                      color: category.selected ? palette.accentFg : 'var(--blog-fg)',
                      border: category.selected ? '1px solid var(--blog-accent)' : '1px solid var(--blog-border)',
                      transition: 'background-color 0.15s ease, border-color 0.15s ease',
                      '&:hover': {
                        bgcolor: category.selected ? 'var(--blog-accent)' : 'var(--blog-surface-hover)',
                        borderColor: category.selected ? 'var(--blog-accent)' : 'color-mix(in srgb, var(--blog-accent) 45%, var(--blog-border))',
                      },
                    }}
                  >
                    {category.name}
                  </Box>
                </Box>
              ))}
            </Box>
          </Stack>
        );
      }
      case 'LATEST_POSTS':
        return postsContent ?? (
          <Stack spacing={2}>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography component="h2" variant="h6" fontWeight={800} sx={{ letterSpacing: '-0.02em' }}>
                최근 글
              </Typography>
              {posts.length > 0 && (
                <Typography variant="caption" sx={{ color: 'var(--blog-fg-muted)', fontWeight: 600 }}>
                  {posts.length}개의 이야기
                </Typography>
              )}
            </Stack>
            {!posts.length ? (
              <Box sx={{ py: 5, textAlign: 'center', borderRadius: moodToken.cardRadius, bgcolor: 'var(--blog-surface)', border: '1px solid var(--blog-border)' }}>
                <Typography variant="body2" sx={{ color: 'var(--blog-fg-muted)' }}>아직 공개된 글이 없습니다.</Typography>
              </Box>
            ) : renderLatestPosts(block)}
            {postsFooter}
          </Stack>
        );
      case 'FEATURED_POST':
        return <FeaturedPost userId={userId} id={block.postId} preview={preview} cardRadius={moodToken.cardRadius} linkColor={palette.linkColor} />;
      case 'BACK_LINK':
        return (
          <Box sx={{ display: 'inline-flex', alignItems: 'center' }}>
            <DisplayLink href={backHref} preview={preview}>← 글 목록으로</DisplayLink>
          </Box>
        );
      case 'ARTICLE_HEADER':
        return (
          <Stack component="header" spacing={1.25} sx={{ overflowWrap: 'anywhere', pb: 2.5, borderBottom: '1px solid var(--blog-border)' }}>
            {article?.category && (
              <Box
                component="span"
                sx={{
                  alignSelf: 'flex-start',
                  px: 1.25,
                  py: 0.3,
                  borderRadius: 999,
                  bgcolor: 'var(--blog-accent-soft)',
                  color: palette.linkColor,
                  fontSize: '0.78rem',
                  fontWeight: 700,
                }}
              >
                {article.category}
              </Box>
            )}
            <Typography component="h1" fontWeight={800} sx={{ fontSize: mobile ? '1.75rem' : { xs: '1.75rem', sm: '2.4rem' }, lineHeight: 1.22, letterSpacing: '-0.03em' }}>
              {article?.title ?? '글 제목'}
            </Typography>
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
    <Stack
      spacing={moodToken.rowGap}
      data-blog-display={page}
      data-blog-mood={mood}
      onClickCapture={preview ? event => {
        if (event.target instanceof Element && event.target.closest('a')) event.preventDefault();
      } : undefined}
      sx={{
        '--blog-bg': palette.bg,
        '--blog-fg': palette.fg,
        '--blog-fg-muted': palette.fgMuted,
        '--blog-surface': palette.surface,
        '--blog-surface-hover': palette.surfaceHover,
        '--blog-border': palette.border,
        '--blog-accent': palette.accent,
        '--blog-accent-soft': palette.accentSoft,
        '--blog-accent-fg': palette.accentFg,
        backgroundColor: palette.bg,
        color: palette.fg,
        fontFamily: palette.font,
        minWidth: 0,
        overflowWrap: 'anywhere',
        p: mobile ? 2 : { xs: 2, sm: mood === 'COZY' ? 4 : 3 },
        borderRadius: moodToken.radius,
        '& .MuiTypography-root, & .toastui-editor-contents': { fontFamily: 'inherit' },
        '& .blog-display-link': {
          color: 'inherit',
          textDecoration: 'none',
          overflowWrap: 'anywhere',
          transition: 'color 0.15s ease',
          '&:hover': { color: palette.linkColor, textDecoration: 'underline', textUnderlineOffset: 4 },
        },
        '& .toastui-editor-contents a': { color: palette.linkColor, overflowWrap: 'anywhere', textUnderlineOffset: 4 },
        '& .blog-display-link[aria-current="page"]': { fontWeight: 700, color: palette.linkColor },
        '& .toastui-editor-contents :is(p, h1, h2, h3, h4, h5, h6, li)': { color: palette.fg },
        '& .toastui-editor-contents': { color: palette.fg, fontSize: '1.02rem', lineHeight: 1.85 },
        '& .toastui-editor-contents :is(pre, code)': { color: palette.fg, backgroundColor: 'var(--blog-surface)' },
      }}
    >
      {rows.map(row => (
        <Box
          key={row[0].id}
          sx={{
            display: 'grid',
            gap: moodToken.rowGap,
            minWidth: 0,
            gridTemplateColumns: mobile === undefined ? { xs: mobileColumns, sm: desktopColumns } : fixedColumns,
          }}
        >
          {row.map(block => {
            const content = blockContent(block);
            const column = `span ${block.span}`;
            const fixedColumn = mobile ? '1 / -1' : column;
            return (
              <Box
                key={block.id}
                data-blog-block={block.type}
                sx={{
                  minWidth: 0,
                  gridColumn: mobile === undefined ? { xs: '1 / -1', sm: column } : fixedColumn,
                  '&:empty': { display: 'none' },
                }}
              >
                {renderBlock ? renderBlock(block, content) : content}
              </Box>
            );
          })}
        </Box>
      ))}
    </Stack>
  );
}
