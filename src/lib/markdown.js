import { marked } from 'marked';
import DOMPurify from 'dompurify';

// Hanya tag yang dibutuhkan konten portofolio. Tidak ada img, iframe, form,
// atau atribut style/event handler yang diizinkan.
const ALLOWED_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'hr',
  'blockquote',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'del',
  'code',
  'pre',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
];

const ALLOWED_ATTR = ['href', 'title', 'colspan', 'rowspan', 'start', 'align'];

/**
 * Render Markdown menjadi HTML yang sudah disanitasi DOMPurify.
 * Dipakai untuk file .md di terminal dan di halaman klasik.
 *
 * @param {string} source
 * @returns {string} HTML aman untuk v-html
 */
export function renderMarkdown(source) {
  const rawHtml = marked.parse(String(source ?? ''), {
    async: false,
    gfm: true,
    breaks: true,
  });

  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });
}
