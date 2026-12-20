import { Box } from '@mui/material';
import { Viewer } from '@toast-ui/react-editor';
import DOMPurify from 'dompurify';
import '@toast-ui/editor/dist/toastui-editor-viewer.css';
import { isAllowedBlogImageUrl, resolveBlogImageSrc } from '../blogPresentation';

interface MarkdownNodeLike {
  destination?: string | null;
  literal?: string | null;
  firstChild?: MarkdownNodeLike | null;
  next?: MarkdownNodeLike | null;
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const apiBase = (import.meta.env.VITE_REST_API ?? '').trim().replace(/\/+$/, '');
const prefixedDownloadPattern = apiBase.startsWith('/')
  ? `${escapeRegExp(apiBase)}\\/api\\/files\\/download\\/`
  : '';
const allowedUriRegexp = new RegExp(
  `^(?:https?:\\/\\/|${prefixedDownloadPattern ? `${prefixedDownloadPattern}|` : ''}\\/api\\/files\\/download\\/)`,
  'i',
);

const collectAltText = (node?: MarkdownNodeLike | null): string => {
  let result = '';
  let child = node?.firstChild ?? null;
  while (child) {
    if (child.literal) result += child.literal;
    if (child.firstChild) result += collectAltText(child);
    child = child.next ?? null;
  }
  return result;
};

const sanitize = (html: string) => DOMPurify.sanitize(html, {
  ALLOWED_TAGS: [
    'a', 'blockquote', 'br', 'code', 'del', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'hr', 'img', 'li', 'ol', 'p', 'pre', 'span', 'strong', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul',
  ],
  ALLOWED_ATTR: ['href', 'title', 'start', 'align', 'colspan', 'rowspan', 'src', 'alt'],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
  ALLOWED_URI_REGEXP: allowedUriRegexp,
});

const textRenderers = {
  htmlBlock: () => null,
  htmlInline: () => null,
  image: (
    node: MarkdownNodeLike,
    { entering, skipChildren }: { entering: boolean; skipChildren: () => void },
  ) => {
    if (!entering) return null;
    skipChildren();
    const rawSrc = node.destination ?? '';
    if (!isAllowedBlogImageUrl(rawSrc)) return null;
    const resolvedSrc = resolveBlogImageSrc(rawSrc);
    if (!resolvedSrc) return null;
    return {
      type: 'openTag' as const,
      tagName: 'img',
      selfClose: true,
      attributes: {
        src: resolvedSrc,
        alt: collectAltText(node),
      },
    };
  },
};

export default function BlogMarkdown({ value }: { value: string }) {
  return (
    <Box sx={{
      minWidth: 0, overflowWrap: 'anywhere',
      '& pre, & table': { display: 'block', overflowX: 'auto', maxWidth: '100%' },
      '& img': { maxWidth: '100%', height: 'auto', borderRadius: 2, my: 2, display: 'block' },
    }}>
      <Viewer key={value} initialValue={value} customHTMLSanitizer={sanitize}
        customHTMLRenderer={textRenderers} usageStatistics={false} />
    </Box>
  );
}
