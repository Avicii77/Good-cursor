// -- token detection helpers (content script global) --

const TEXT_PROXIMITY_X = 14;
const TEXT_PROXIMITY_Y = 8;
const CONTEXT_CHARS    = 300;

function isCJK(ch) {
  const cp = ch.codePointAt(0);
  return (cp >= 0x4E00 && cp <= 0x9FFF)
      || (cp >= 0x3400 && cp <= 0x4DBF)
      || (cp >= 0xF900 && cp <= 0xFAFF)
      || (cp >= 0x3000 && cp <= 0x303F)
      || (cp >= 0x3040 && cp <= 0x30FF)
      || (cp >= 0xFF00 && cp <= 0xFFEF);
}

function isTokenChar(ch) {
  if (!ch) return false;
  const cp = ch.codePointAt(0);
  return isCJK(ch)
      || (cp >= 0x41 && cp <= 0x5A)
      || (cp >= 0x61 && cp <= 0x7A)
      || (cp >= 0x30 && cp <= 0x39)
      || (cp >= 0xAC00 && cp <= 0xD7A3);
}

function classifyToken(token, prevChar) {
  if (isCJK(token[0])) return 'cjk';
  if (/^[A-Z]{2,6}$/.test(token)) return 'abbrev';
  if (/^[A-Z][a-z]{1,}/.test(token)) {
    const sentenceStart = !prevChar || /[.!?\n"'(]/.test(prevChar);
    if (!sentenceStart) return 'named_entity';
  }
  if (/^-?[\d,]+(\.\d+)?/.test(token)) return 'number';
  return 'word';
}

function classifySelection(text) {
  const trimmed = text.trim();
  if ([...trimmed].every(ch => isCJK(ch) || /\s/.test(ch))) return 'cjk';
  if (!/\s/.test(trimmed) && trimmed.length <= 40) return classifyToken(trimmed, '');
  return 'sentence';
}

function isCursorOnText(range, x, y) {
  try {
    const container = range.startContainer;
    const offset = range.startOffset;
    if (container.nodeType !== Node.TEXT_NODE) return false;
    const r = range.cloneRange();
    if (offset < container.length) {
      r.setStart(container, offset);
      r.setEnd(container, offset + 1);
    } else if (offset > 0) {
      r.setStart(container, offset - 1);
      r.setEnd(container, offset);
    } else {
      return false;
    }
    const rect = r.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    return x >= rect.left - TEXT_PROXIMITY_X
        && x <= rect.right + TEXT_PROXIMITY_X
        && y >= rect.top - TEXT_PROXIMITY_Y
        && y <= rect.bottom + TEXT_PROXIMITY_Y;
  } catch {
    return false;
  }
}

function getHoveredToken(x, y) {
  const range = document.caretRangeFromPoint?.(x, y);
  if (!range) return null;
  if (!isCursorOnText(range, x, y)) return null;
  const node = range.startContainer;
  if (node.nodeType !== Node.TEXT_NODE) return null;
  const text = node.textContent;
  const offset = range.startOffset;
  const ch = text[offset] ?? text[offset - 1] ?? '';
  if (!isTokenChar(ch) && !/[\d]/.test(ch)) return null;
  let s = offset, e = offset;
  while (s > 0 && (isTokenChar(text[s - 1]) || /[\d,.]/.test(text[s - 1]))) s--;
  while (e < text.length && (isTokenChar(text[e]) || /[\d,.]/.test(text[e]))) e++;
  const token = text.slice(s, e).replace(/[.,]+$/, '');
  if (!token || token.length > 40) return null;
  const prevChar = s > 0 ? text[s - 1] : '';
  return { token, tokenType: classifyToken(token, prevChar) };
}

const CONTENT_TAGS = new Set([
  'p', 'li', 'td', 'th', 'blockquote', 'pre', 'code',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'dd', 'dt', 'figcaption', 'caption', 'summary',
]);

function getTextElement(x, y) {
  const skip = new Set(['script','style','head','html','body','button','input','textarea','select','img','svg','video','canvas']);
  for (const el of document.elementsFromPoint(x, y)) {
    const tag = el.tagName?.toLowerCase();
    if (!tag || skip.has(tag)) continue;
    if (el.closest('nav,header,footer,button,input,textarea,[role="button"],[role="menu"],[role="navigation"],[role="toolbar"]')) continue;
    const isContentTag = CONTENT_TAGS.has(tag);
    const isInsideContent = el.closest('article, main, [role="main"], [role="article"]');
    if (!isContentTag && !isInsideContent) continue;
    const text = (el.innerText || el.textContent || '').trim();
    if (text.length < 50) continue;
    return { el, text };
  }
  return null;
}

function getContext(el) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const parts = [];
  let node;
  while ((node = walker.nextNode())) {
    const t = node.textContent.trim();
    if (t) parts.push(t);
  }
  const full = parts.join(' ');
  const snippet = (el.innerText || el.textContent || '').trim().slice(0, 50);
  const idx = full.indexOf(snippet);
  if (idx === -1) return full.slice(0, CONTEXT_CHARS * 2);
  return full.slice(Math.max(0, idx - CONTEXT_CHARS), Math.min(full.length, idx + snippet.length + CONTEXT_CHARS));
}

function getSelectionContext(range) {
  try {
    const ancestor = range.commonAncestorContainer;
    const el = ancestor.nodeType === Node.TEXT_NODE ? ancestor.parentElement : ancestor;
    return getContext(el.closest('p,li,td,article,section,main') ?? el);
  } catch {
    return '';
  }
}
