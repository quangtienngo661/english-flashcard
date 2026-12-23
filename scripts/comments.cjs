// Finds comments in source text and the kinds a machine can judge. Used by the harness hook
// hooks/guard-comments.js and, copied into a project, by ratchet.mjs.
'use strict';

const C_LIKE = { line: '//', block: ['/*', '*/'], quotes: `'"` };
const HASH = { line: '#', quotes: `'"` };
const MARKUP = { block: ['<!--', '-->'], quotes: '' };
const SYNTAX = {
  ...Object.fromEntries('java kt go rs swift dart c h cc cpp cs scss less php'.split(' ').map((e) => [e, C_LIKE])),
  ...Object.fromEntries('ts tsx js jsx mjs cjs mts cts'.split(' ').map((e) => [e, { ...C_LIKE, js: true }])),
  ...Object.fromEntries('sh bash yml yaml rb toml'.split(' ').map((e) => [e, HASH])),
  ...Object.fromEntries('html xml svg'.split(' ').map((e) => [e, MARKUP])),
  py: { ...HASH, triple: true },
  css: { block: ['/*', '*/'], quotes: `'"` },
  sql: { line: '--', block: ['/*', '*/'], quotes: `'` },
};

const syntaxOf = (file) => SYNTAX[(file.match(/\.([a-z]+)$/i) || [])[1]?.toLowerCase()] || null;

// End of the quoted text that opens at i. A quote left open ends at the line break, so an apostrophe in
// JSX text or a heredoc cannot hide the rest of the file.
function endOfQuote(text, i) {
  const q = text[i];
  for (let j = i + 1; j < text.length; j++) {
    if (text[j] === '\\') j++;
    else if (text[j] === q) return j + 1;
    else if (text[j] === '\n') return j;
  }
  return text.length;
}

function endOfRegex(text, i) {
  let inClass = false;
  for (let j = i + 1; j < text.length && text[j] !== '\n'; j++) {
    if (text[j] === '\\') j++;
    else if (text[j] === '[') inClass = true;
    else if (text[j] === ']') inClass = false;
    else if (text[j] === '/' && !inClass) return j + 1;
  }
  return i + 1;
}

const startsRegex = (before) => /(^|[(,=:[!&|?{};+*%<>~^-]|\b(return|typeof|case|in|of))\s*$/.test(before.slice(-40));

// Every non-empty comment line as {line, text}, text without its markers.
function findComments(file, text) {
  const syntax = syntaxOf(file);
  if (!syntax) return [];
  const spans = [];
  // One entry per open template literal: the brace depth inside its current ${...}, or -1 in its text.
  const templates = [];
  let i = text.startsWith('#!') ? Math.max(text.indexOf('\n'), 0) : 0;
  while (i < text.length) {
    const top = templates.length - 1;
    if (syntax.js && top >= 0 && templates[top] === -1) {
      if (text[i] === '\\') i += 2;
      else if (text[i] === '`') { templates.pop(); i++; }
      else if (text.startsWith('${', i)) { templates[top] = 0; i += 2; }
      else i++;
      continue;
    }
    const [open, close] = syntax.block || [];
    if (open && text.startsWith(open, i)) {
      const end = text.indexOf(close, i + open.length);
      spans.push([i + open.length, end < 0 ? text.length : end]);
      i = end < 0 ? text.length : end + close.length;
    } else if (syntax.line && text.startsWith(syntax.line, i) && (syntax.line === '#' ? /^$|\s/ : /^$|[^:]/).test(text[i - 1] || '')) {
      const end = text.indexOf('\n', i);
      spans.push([i + syntax.line.length, end < 0 ? text.length : end]);
      i = end < 0 ? text.length : end;
    } else if (syntax.triple && /^("""|''')/.test(text.slice(i, i + 3))) {
      const end = text.indexOf(text.slice(i, i + 3), i + 3);
      i = end < 0 ? text.length : end + 3;
    } else if (syntax.quotes.includes(text[i])) {
      i = endOfQuote(text, i);
    } else if (syntax.js && text[i] === '`') {
      templates.push(-1);
      i++;
    } else if (syntax.js && text[i] === '/' && startsRegex(text.slice(Math.max(0, i - 40), i))) {
      i = endOfRegex(text, i);
    } else {
      if (top >= 0 && text[i] === '{') templates[top]++;
      if (top >= 0 && text[i] === '}') templates[top]--;
      i++;
    }
  }
  const out = [];
  let line = 1;
  let at = 0;
  for (const [start, end] of spans) {
    for (; at < start; at++) if (text[at] === '\n') line++;
    text.slice(start, end).split('\n').forEach((raw, n) => {
      const t = raw.replace(/^[\s/*!#-]+/, '').trim();
      if (t) out.push({ line: line + n, text: t.normalize('NFC') });
    });
  }
  return out;
}

const SUPPRESSIONS = [
  /^(?:eslint|oxlint|stylelint)-disable\S*(?:(?!\s--\s).)*(?:\s--\s(.*))?$/,
  /^biome-ignore[^:]*:?(.*)$/,
  /^@ts-(?:ignore|expect-error|nocheck)\b:?(.*)$/,
  /^(?:ruff:\s*)?noqa(?::\s*[A-Z]+\d+(?:\s*,\s*[A-Z]+\d+)*)?(.*)$/,
  /^type:\s*ignore(?:\[[^\]]*\])?(.*)$/,
  /^pylint:\s*disable=[\w,-]+(.*)$/,
  /^shellcheck\s+disable=[\w,]+(.*)$/,
  /^nolint(?::[\w,]+)?(.*)$/,
];
const DEBT = [/(?<!\p{L})(TODO|FIXME|HACK|XXX)(?!\p{L})/u, /tạm thời|\bfor now\b|\btemporary (fix|hack|solution|workaround)\b/i];
const HISTORY = [
  /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{4}\b/,
  /\b(PRs?|MRs?|pull request|issue|bug|ticket)\s*#?\d+/i,
  /(?<!\p{L})(see|xem|sau|fix(es|ed)?|closes?|refs?)\s+#\d+/iu,
  /(?<!\p{L})(phase|sprint|milestone|giai đoạn|đợt|bước)\s+\d+/iu,
];

const explained = (s) => ((s || '').match(/\p{L}/gu) || []).length >= 8;

// undefined when the comment is not a suppression, else whether it carries a reason.
function suppressionReason(text) {
  for (const re of SUPPRESSIONS) {
    const m = text.match(re);
    if (m) return explained(m[1]);
  }
  return undefined;
}

// Comments of a kind the owner does not accept, as {line, text, kind}.
function badComments(file, text) {
  const comments = findComments(file, text);
  const out = [];
  comments.forEach((c, n) => {
    const reason = suppressionReason(c.text);
    const above = comments[n - 1];
    const explainedAbove = above && above.line === c.line - 1 && suppressionReason(above.text) === undefined && explained(above.text);
    const plain = c.text.replace(/"[^"]*"|`[^`]*`/g, '');
    let kind = null;
    if (reason === false && !explainedAbove) kind = 'suppression';
    else if (DEBT.some((re) => re.test(plain))) kind = 'debt';
    else if (HISTORY.some((re) => re.test(plain))) kind = 'history';
    if (kind) out.push({ ...c, kind });
  });
  return out;
}

module.exports = { findComments, badComments, syntaxOf };
