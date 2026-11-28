import { Box } from '@mui/material';
import { Viewer } from '@toast-ui/react-editor';
import DOMPurify from 'dompurify';
import '@toast-ui/editor/dist/toastui-editor-viewer.css';

const sanitize = (html: string) => DOMPurify.sanitize(html, {
  ALLOWED_TAGS: [
    'a', 'blockquote', 'br', 'code', 'del', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'hr', 'li', 'ol', 'p', 'pre', 'span', 'strong', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul',
  ],
  ALLOWED_ATTR: ['href', 'title', 'start', 'align', 'colspan', 'rowspan'],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
  ALLOWED_URI_REGEXP: /^https?:\/\//i,
});

const textRenderers = {
  htmlBlock: () => null,
  htmlInline: () => null,
  image: (_node: unknown, { skipChildren }: { skipChildren: () => void }) => {
    skipChildren();
    return null;
  },
};

export default function BlogMarkdown({ value }: { value: string }) {
  return (
    <Box sx={{
      minWidth: 0, overflowWrap: 'anywhere',
      '& pre, & table': { display: 'block', overflowX: 'auto', maxWidth: '100%' },
    }}>
      <Viewer key={value} initialValue={value} customHTMLSanitizer={sanitize}
        customHTMLRenderer={textRenderers} usageStatistics={false} />
    </Box>
  );
}
