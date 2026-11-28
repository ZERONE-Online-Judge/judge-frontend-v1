import type { Nodes as HtmlNode } from 'hast';
import { fromHtml } from 'hast-util-from-html';
import type { Nodes as MarkdownNode } from 'mdast';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import type { ContestOverviewFormat } from './types';

const markdown = unified().use(remarkParse).use(remarkGfm);
const hiddenElements = new Set(['script', 'style', 'template', 'noscript']);
const blockElements = new Set([
  'article',
  'blockquote',
  'div',
  'dl',
  'dt',
  'dd',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'p',
  'pre',
  'section',
  'tr',
]);

function linkText(label: string, url: unknown) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url) || label === url) {
    return label;
  }
  return label ? `${label} ${url}` : url;
}

function htmlText(node: HtmlNode): string {
  if (node.type === 'text') return node.value;
  if (node.type === 'root') return node.children.map(htmlText).join('');
  if (node.type !== 'element' || hiddenElements.has(node.tagName)) return '';
  if (node.tagName === 'br' || node.tagName === 'hr') return '\n';
  if (node.tagName === 'img') {
    return typeof node.properties.alt === 'string' ? node.properties.alt : '';
  }
  const text = node.children.map(htmlText).join('');
  if (node.tagName === 'a') return linkText(text, node.properties.href);
  if (node.tagName === 'td' || node.tagName === 'th') return text + '\t';
  return blockElements.has(node.tagName) ? `\n${text}\n` : text;
}

function markdownText(node: MarkdownNode): string {
  switch (node.type) {
    case 'text':
    case 'code':
    case 'inlineCode':
      return node.value;
    case 'html':
      return htmlText(fromHtml(node.value, { fragment: true }));
    case 'image':
    case 'imageReference':
      return node.alt ?? '';
    case 'break':
      return '\n';
    case 'link':
      return linkText(node.children.map(markdownText).join(''), node.url);
    case 'root':
      return node.children.map(markdownText).join('\n\n');
    case 'list':
    case 'listItem':
    case 'blockquote':
    case 'table':
      return node.children.map(markdownText).join('\n');
    case 'tableRow':
      return node.children.map(markdownText).join('\t');
    default:
      return 'children' in node ? node.children.map(markdownText).join('') : '';
  }
}

export function contestOverviewText(
  value: string,
  format: ContestOverviewFormat = 'markdown',
) {
  if (!value.trim() || format === 'text') return value;
  const text =
    format === 'html'
      ? htmlText(fromHtml(value, { fragment: true }))
      : markdownText(markdown.parse(value));
  return text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
