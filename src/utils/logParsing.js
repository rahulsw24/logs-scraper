// ---------------------------------------------------------------------
// Log payload parsing, format detection, pretty formatting, and
// POSIX-safe executable cURL generation for JSON, HTML, HTML templates,
// Jinja2 HTML templates, form URL-encoded, multipart form-data, XML,
// and plain text.
// ---------------------------------------------------------------------

export const BODY_FORMATS = [
  { value: 'json', label: 'JSON', badge: 'JSON', contentType: 'application/json' },
  { value: 'html', label: 'HTML', badge: 'HTML', contentType: 'text/html; charset=utf-8' },
  { value: 'html-template', label: 'HTML Template', badge: 'TMPL', contentType: 'text/html; charset=utf-8' },
  { value: 'jinja', label: 'Jinja HTML', badge: 'JINJA', contentType: 'text/html; charset=utf-8' },
  { value: 'form-urlencoded', label: 'Form URL-Encoded', badge: 'FORM', contentType: 'application/x-www-form-urlencoded' },
  { value: 'multipart', label: 'Multipart Form-Data', badge: 'MULTI', contentType: 'multipart/form-data' },
  { value: 'xml', label: 'XML', badge: 'XML', contentType: 'application/xml' },
  { value: 'text', label: 'Plain Text', badge: 'TEXT', contentType: 'text/plain; charset=utf-8' },
];

export const CONTENT_TYPE_PRESETS = [
  'application/json',
  'text/html; charset=utf-8',
  'text/html',
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'application/xml',
  'text/xml',
  'text/plain; charset=utf-8',
  'text/plain',
];

export function formatMeta(value) {
  return BODY_FORMATS.find((f) => f.value === value) || BODY_FORMATS[BODY_FORMATS.length - 1];
}

// ---------------------------------------------------------------------
// Balanced bracket & Python dict / literal parsing helpers
// ---------------------------------------------------------------------

function extractBalanced(text, startIndex, openChar = '{', closeChar = '}') {
  if (!text || startIndex < 0 || text[startIndex] !== openChar) return null;

  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = startIndex; i < text.length; i += 1) {
    const ch = text[i];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (ch === '\\' && (inSingle || inDouble)) {
      escaped = true;
      continue;
    }

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }

    if (ch === "'" && !inDouble) {
      // Ignore contractions/possessives inside words when already inside single quotes (e.g. "it's", "don't")
      const prevIsWord = i > 0 && /[A-Za-z0-9]/.test(text[i - 1]);
      const nextIsWord = i + 1 < text.length && /[A-Za-z0-9]/.test(text[i + 1]);
      if (inSingle && prevIsWord && nextIsWord) {
        continue;
      }
      inSingle = !inSingle;
      continue;
    }

    if (inSingle || inDouble) continue;

    if (ch === openChar) depth += 1;
    else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) return { raw: text.slice(startIndex, i + 1), end: i + 1 };
    }
  }

  return null;
}

function extractBalancedObject(text, labelPattern) {
  if (!text || typeof text !== 'string') return null;
  const re = labelPattern instanceof RegExp ? labelPattern : new RegExp(`${labelPattern}\\s*\\{`, 'i');
  const match = text.match(re);
  if (!match) return null;
  const braceIdx = text.indexOf('{', match.index);
  if (braceIdx < 0) return null;
  const res = extractBalanced(text, braceIdx, '{', '}');
  return res ? res.raw : null;
}

// Parses a Python string literal body (preserving inner quotes & decoding
// Python repr escape sequences like \n, \t, \r, \", \', \\).
function unescapePythonLiteral(inner, quoteChar) {
  let out = '';
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch !== '\\' || i + 1 >= inner.length) {
      out += ch;
      continue;
    }
    const next = inner[i + 1];
    if (next === 'n') { out += '\n'; i += 1; }
    else if (next === 'r') { out += '\r'; i += 1; }
    else if (next === 't') { out += '\t'; i += 1; }
    else if (next === '\\') { out += '\\'; i += 1; }
    else if (next === "'") { out += "'"; i += 1; }
    else if (next === '"') { out += '"'; i += 1; }
    else if (next === 'x' && /^[0-9a-fA-F]{2}$/.test(inner.slice(i + 2, i + 4))) {
      out += String.fromCharCode(parseInt(inner.slice(i + 2, i + 4), 16));
      i += 3;
    } else if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(inner.slice(i + 2, i + 6))) {
      out += String.fromCharCode(parseInt(inner.slice(i + 2, i + 6), 16));
      i += 5;
    } else if (next === quoteChar) {
      out += quoteChar;
      i += 1;
    } else {
      out += ch + next;
      i += 1;
    }
  }
  return out;
}

function readPythonStringAt(text, start) {
  const quote = text[start];
  if (quote !== "'" && quote !== '"') return null;

  // Triple-quoted string ("""...""" or '''...''')
  if (text.slice(start, start + 3) === quote.repeat(3)) {
    const delim = quote.repeat(3);
    let end = start + 3;
    while (end < text.length) {
      if (text[end] === '\\') { end += 2; continue; }
      if (text.slice(end, end + 3) === delim) {
        return { raw: text.slice(start, end + 3), value: unescapePythonLiteral(text.slice(start + 3, end), quote), end: end + 3 };
      }
      end += 1;
    }
    return null;
  }

  // Standard single/double quoted string with boundary heuristic for unescaped
  // quotes inside HTML/JSON blobs.
  let i = start + 1;
  let escaped = false;
  let inOtherQuote = false;
  const other = quote === "'" ? '"' : "'";

  while (i < text.length) {
    const ch = text[i];
    if (escaped) { escaped = false; i += 1; continue; }
    if (ch === '\\') { escaped = true; i += 1; continue; }
    if (ch === other) { inOtherQuote = !inOtherQuote; i += 1; continue; }
    if (ch === quote) {
      const prevIsWord = i > 0 && /[A-Za-z0-9]/.test(text[i - 1]);
      const nextIsWord = i + 1 < text.length && /[A-Za-z0-9]/.test(text[i + 1]);
      if (quote === "'" && prevIsWord && nextIsWord) {
        i += 1;
        continue;
      }
      const tail = text.slice(i + 1).trimStart();
      const afterComma = tail.replace(/^,\s*/, '');
      const isCleanBoundary =
        tail === '' ||
        afterComma === '' ||
        afterComma.startsWith('}') ||
        afterComma.startsWith(']') ||
        afterComma.startsWith(')') ||
        /^['"]?[A-Za-z_][A-Za-z0-9_ -]*['"]?\s*:/i.test(afterComma) ||
        /^headers\b/i.test(tail) ||
        /^bearer\b/i.test(tail) ||
        /^query_params\b/i.test(tail);

      if (!inOtherQuote || isCleanBoundary) {
        const inner = text.slice(start + 1, i);
        return {
          raw: text.slice(start, i + 1),
          value: unescapePythonLiteral(inner, quote),
          end: i + 1,
        };
      }
    }
    i += 1;
  }

  return null;
}

// Robustly parses Python dict literal text into a JS object (handles nested
// dicts, lists, strings with embedded quotes, None, True, False).
function safePythonDictParse(text) {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Fast path: already valid JSON
  try {
    return JSON.parse(trimmed);
  } catch {
    // continue to tokenizer
  }

  // Fallback token-based converter from Python repr -> JSON
  try {
    let out = '';
    let i = 0;
    while (i < trimmed.length) {
      const ch = trimmed[i];
      if (ch === "'" || ch === '"') {
        const str = readPythonStringAt(trimmed, i);
        if (str) {
          out += JSON.stringify(str.value);
          i = str.end;
          continue;
        }
      }
      if (trimmed.slice(i, i + 4) === 'None' && !/[A-Za-z0-9_]/.test(trimmed[i + 4] || '') && !/[A-Za-z0-9_]/.test(trimmed[i - 1] || '')) {
        out += 'null';
        i += 4;
        continue;
      }
      if (trimmed.slice(i, i + 4) === 'True' && !/[A-Za-z0-9_]/.test(trimmed[i + 4] || '') && !/[A-Za-z0-9_]/.test(trimmed[i - 1] || '')) {
        out += 'true';
        i += 4;
        continue;
      }
      if (trimmed.slice(i, i + 5) === 'False' && !/[A-Za-z0-9_]/.test(trimmed[i + 5] || '') && !/[A-Za-z0-9_]/.test(trimmed[i - 1] || '')) {
        out += 'false';
        i += 5;
        continue;
      }
      if (ch === '(') { out += '['; i += 1; continue; }
      if (ch === ')') { out += ']'; i += 1; continue; }
      out += ch;
      i += 1;
    }
    // Strip trailing commas before ] or }
    const cleaned = out.replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

function extractValueFromPythonDict(text, key) {
  if (!text || typeof text !== 'string') return null;
  const fieldRegex = new RegExp(`['"]${key}['"]\\s*:\\s*`, 'i');
  const match = text.match(fieldRegex);
  if (!match) return null;

  let start = match.index + match[0].length;
  while (start < text.length && /\s/.test(text[start])) start += 1;
  if (start >= text.length) return null;

  const ch = text[start];
  if (ch === "'" || ch === '"') {
    const str = readPythonStringAt(text, start);
    return str ? { value: str.value, raw: str.raw, isString: true } : null;
  }
  if (ch === '{') {
    const res = extractBalanced(text, start, '{', '}');
    return res ? { value: safePythonDictParse(res.raw) ?? res.raw, raw: res.raw, isString: false } : null;
  }
  if (ch === '[') {
    const res = extractBalanced(text, start, '[', ']');
    return res ? { value: safePythonDictParse(res.raw) ?? res.raw, raw: res.raw, isString: false } : null;
  }

  let end = start;
  while (end < text.length && !/[,}]/.test(text[end])) end += 1;
  const scalar = text.slice(start, end).trim();
  if (scalar === 'None') return { value: null, raw: scalar, isString: false };
  if (scalar === 'True') return { value: true, raw: scalar, isString: false };
  if (scalar === 'False') return { value: false, raw: scalar, isString: false };
  return { value: scalar, raw: scalar, isString: false };
}

function normalizeEscapedString(value) {
  if (typeof value !== 'string') return value;
  // Decode literal \n, \r, \t only when the string looks escaped (no actual newlines yet)
  let out = value;
  if (!out.includes('\n') && out.includes('\\n')) {
    out = out.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  }
  return out;
}

// ---------------------------------------------------------------------
// Content-Type & body format detection
// ---------------------------------------------------------------------

function getHeaderValue(headers, targetName) {
  if (!headers || typeof headers !== 'object') return '';
  const target = targetName.toLowerCase();
  const entry = Object.entries(headers).find(([k]) => k.toLowerCase() === target);
  return entry ? String(entry[1] ?? '').trim() : '';
}

function isJinjaTemplate(text) {
  return (
    /\{%[-+]?\s*(?:if|elif|else|endif|for|endfor|block|endblock|extends|include|import|from|macro|endmacro|set|with|endwith|filter|endfilter|raw|endraw|call|endcall|do|break|continue|namespace)\b[\s\S]*?[-+]?%\}/i.test(text) ||
    /\{#[\s\S]*?#\}/.test(text) ||
    (/\{\{[\s\S]*?\|[\s\S]*?\}\}/.test(text) && /<[a-z!/]/i.test(text))
  );
}

function isHtmlTemplate(text) {
  return (
    /<[a-z!/][\s\S]*?>/i.test(text) &&
    (/\{\{[\s\S]+?\}\}/.test(text) || /\$\{[\s\S]+?\}/.test(text) || /<%[\s\S]+?%>/.test(text))
  );
}

function isHtmlDocument(text) {
  if (/<!doctype\s+html/i.test(text)) return true;
  const htmlTags = /<(?:html|head|body|meta|title|style|script|div|span|table|thead|tbody|tr|td|th|p|a|img|ul|ol|li|h[1-6]|section|article|header|footer|nav|main|form|input|button|select|label|br|hr|strong|em|b|i|blockquote|pre|code)\b[^>]*>/i;
  return htmlTags.test(text);
}

function isXmlDocument(text) {
  const trimmed = text.trim();
  if (/^<\?xml\b/i.test(trimmed)) return true;
  if (!/^<[a-zA-Z_][\w:.-]*[\s/>]/.test(trimmed)) return false;
  if (isHtmlDocument(trimmed)) return false;
  return /<\/[a-zA-Z_][\w:.-]*>\s*$/.test(trimmed) || /\/>\s*$/.test(trimmed);
}

function isUrlEncodedBody(text) {
  const trimmed = text.trim();
  if (!trimmed || trimmed.includes('\n') || trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('<')) {
    return false;
  }
  const parts = trimmed.split('&');
  if (!parts.length) return false;
  return parts.every((part) => /^[A-Za-z0-9_.~%\-[\]]+=[^=\s]*$/.test(part));
}

export function detectBodyFormat(rawBody, headers = {}, hasFiles = false) {
  if (hasFiles) return 'multipart';

  const ct = getHeaderValue(headers, 'content-type').toLowerCase();

  if (ct.includes('multipart/form-data')) return 'multipart';
  if (ct.includes('application/x-www-form-urlencoded')) return 'form-urlencoded';

  if (rawBody !== null && rawBody !== undefined && typeof rawBody === 'object') {
    if (ct.includes('multipart')) return 'multipart';
    if (ct.includes('x-www-form-urlencoded')) return 'form-urlencoded';
    return 'json';
  }

  const text = String(rawBody ?? '').trim();
  if (!text) {
    if (ct.includes('xml')) return 'xml';
    if (ct.includes('html')) return 'html';
    if (ct.includes('json')) return 'json';
    return 'text';
  }

  if (isJinjaTemplate(text)) return 'jinja';
  if (isHtmlTemplate(text)) return 'html-template';
  if (ct.includes('text/html') || isHtmlDocument(text)) return 'html';
  if (ct.includes('xml') || isXmlDocument(text)) return 'xml';

  if (/^--[A-Za-z0-9'()+_,-./:=?]{4,}[\r\n]+Content-Disposition:/im.test(text)) {
    return 'multipart';
  }

  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      JSON.parse(text);
      return 'json';
    } catch {
      if (safePythonDictParse(text) !== null) return 'json';
    }
  }

  if (ct.includes('json')) return 'json';
  if (isUrlEncodedBody(text)) return 'form-urlencoded';

  return 'text';
}

// ---------------------------------------------------------------------
// Formatters for JSON, HTML/Jinja, XML, Form URL-Encoded, Multipart
// ---------------------------------------------------------------------

const VOID_HTML_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
  'meta', 'param', 'source', 'track', 'wbr',
]);

const JINJA_OPEN_RE = /^\{%[-+]?\s*(?:if|for|block|macro|with|filter|raw|call)\b/i;
const JINJA_MID_RE = /^\{%[-+]?\s*(?:elif|else)\b/i;
const JINJA_CLOSE_RE = /^\{%[-+]?\s*(?:endif|endfor|endblock|endmacro|endwith|endfilter|endraw|endcall)\b/i;

function formatMarkup(source, isXml = false) {
  const input = String(source ?? '').replace(/\r\n/g, '\n').trim();
  if (!input) return '';

  // Tokenize preserving Jinja blocks, HTML comments, scripts/styles, tags, and text
  const tokenRe = /(<(script|style|pre|textarea)\b[^>]*>[\s\S]*?<\/\2>|<!--[\s\S]*?-->|\{#[\s\S]*?#\}|\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}|<!doctype[^>]*>|<\?xml[^>]*\?>|<\/?[a-zA-Z_][\w:.-]*(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?\s*\/?>)/gi;

  const rawTokens = [];
  let lastIndex = 0;
  let match;
  while ((match = tokenRe.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const text = input.slice(lastIndex, match.index).replace(/\s+/g, ' ').trim();
      if (text) rawTokens.push({ type: 'text', value: text });
    }
    rawTokens.push({ type: 'tag', value: match[0] });
    lastIndex = tokenRe.lastIndex;
  }
  if (lastIndex < input.length) {
    const tail = input.slice(lastIndex).replace(/\s+/g, ' ').trim();
    if (tail) rawTokens.push({ type: 'text', value: tail });
  }

  let indent = 0;
  const lines = [];
  const pad = () => '  '.repeat(Math.max(0, indent));

  for (let i = 0; i < rawTokens.length; i += 1) {
    const tok = rawTokens[i];
    const v = tok.value;

    if (tok.type === 'text') {
      lines.push(`${pad()}${v}`);
      continue;
    }

    // Jinja control tags
    if (v.startsWith('{%')) {
      if (JINJA_CLOSE_RE.test(v)) {
        indent = Math.max(0, indent - 1);
        lines.push(`${pad()}${v}`);
      } else if (JINJA_MID_RE.test(v)) {
        indent = Math.max(0, indent - 1);
        lines.push(`${pad()}${v}`);
        indent += 1;
      } else if (JINJA_OPEN_RE.test(v)) {
        lines.push(`${pad()}${v}`);
        indent += 1;
      } else {
        lines.push(`${pad()}${v}`);
      }
      continue;
    }

    // Jinja expression / comment
    if (v.startsWith('{{') || v.startsWith('{#')) {
      lines.push(`${pad()}${v}`);
      continue;
    }

    // Raw blocks (<script>, <style>, <pre>, <textarea>)
    if (/^<(script|style|pre|textarea)\b/i.test(v)) {
      lines.push(`${pad()}${v}`);
      continue;
    }

    // Declaration / doctype / comment
    if (v.startsWith('<!--') || /^<!doctype/i.test(v) || /^<\?xml/i.test(v)) {
      lines.push(`${pad()}${v}`);
      continue;
    }

    // Closing tag
    if (v.startsWith('</')) {
      indent = Math.max(0, indent - 1);
      lines.push(`${pad()}${v}`);
      continue;
    }

    // Self-closing or void HTML tag
    const tagNameMatch = v.match(/^<([a-zA-Z_][\w:.-]*)/);
    const tagName = tagNameMatch ? tagNameMatch[1].toLowerCase() : '';
    const isSelfClosing = v.endsWith('/>') || (!isXml && VOID_HTML_TAGS.has(tagName));

    // Inline short simple elements like <td>Value</td> or <title>Hello</title>
    const next = rawTokens[i + 1];
    const next2 = rawTokens[i + 2];
    if (
      !isSelfClosing &&
      next &&
      (next.type === 'text' || next.value.startsWith('{{')) &&
      next.value.length <= 64 &&
      next2 &&
      next2.type === 'tag' &&
      next2.value.toLowerCase() === `</${tagName}>`
    ) {
      lines.push(`${pad()}${v}${next.value}${next2.value}`);
      i += 2;
      continue;
    }

    lines.push(`${pad()}${v}`);
    if (!isSelfClosing) indent += 1;
  }

  return lines.join('\n');
}

export function parseKeyValueEntries(rawBody, files = null) {
  const entries = [];

  if (rawBody !== null && rawBody !== undefined) {
    if (typeof rawBody === 'object' && !Array.isArray(rawBody)) {
      Object.entries(rawBody).forEach(([key, value]) => {
        if (Array.isArray(value)) {
          value.forEach((v) => entries.push({ key, value: typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''), isFile: false }));
        } else {
          entries.push({ key, value: typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? ''), isFile: false });
        }
      });
    } else if (typeof rawBody === 'string') {
      const text = rawBody.trim();
      if (text.startsWith('{')) {
        const parsed = safePythonDictParse(text);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          Object.entries(parsed).forEach(([key, value]) => {
            entries.push({ key, value: typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? ''), isFile: false });
          });
        }
      } else if (text.includes('Content-Disposition:')) {
        // Basic raw multipart boundary body parser
        const blocks = text.split(/^--[^\r\n]+/m);
        for (const block of blocks) {
          const disp = block.match(/Content-Disposition:\s*form-data;\s*name="([^"]+)"(?:;\s*filename="([^"]+)")?/i);
          if (!disp) continue;
          const parts = block.split(/\r?\n\r?\n/);
          const val = parts.slice(1).join('\n\n').trim();
          if (disp[2]) {
            entries.push({ key: disp[1], value: `@${disp[2]}`, isFile: true });
          } else {
            entries.push({ key: disp[1], value: val, isFile: false });
          }
        }
      } else if (text) {
        const params = new URLSearchParams(text);
        let hadAny = false;
        for (const [key, value] of params.entries()) {
          hadAny = true;
          entries.push({ key, value, isFile: false });
        }
        if (!hadAny) entries.push({ key: 'body', value: text, isFile: false });
      }
    }
  }

  if (files && typeof files === 'object' && !Array.isArray(files)) {
    Object.entries(files).forEach(([key, value]) => {
      if (Array.isArray(value) && value.length > 0) {
        const filename = String(value[0]).replace(/^@/, '');
        entries.push({ key, value: `@${filename}`, isFile: true });
      } else {
        const cleaned = String(value ?? 'file').replace(/^@/, '');
        entries.push({ key, value: `@${cleaned}`, isFile: true });
      }
    });
  }

  return entries;
}

export function formatBody(rawBody, format, pretty = true, files = null) {
  if (rawBody === null || rawBody === undefined || rawBody === '') {
    if (format === 'multipart' && files) {
      return parseKeyValueEntries('', files)
        .map((e) => `${e.key}=${e.value}`)
        .join('\n');
    }
    return '';
  }

  if (format === 'json') {
    let parsed = typeof rawBody === 'object' ? rawBody : null;
    if (!parsed && typeof rawBody === 'string') {
      try {
        parsed = JSON.parse(rawBody);
      } catch {
        parsed = safePythonDictParse(rawBody);
      }
    }
    if (parsed !== null) {
      return pretty ? JSON.stringify(parsed, null, 2) : JSON.stringify(parsed);
    }
    return normalizeEscapedString(String(rawBody));
  }

  const text = typeof rawBody === 'object' ? JSON.stringify(rawBody, null, 2) : normalizeEscapedString(String(rawBody));

  if (format === 'html' || format === 'html-template' || format === 'jinja') {
    return pretty ? formatMarkup(text, false) : text.trim();
  }

  if (format === 'xml') {
    return pretty ? formatMarkup(text, true) : text.trim();
  }

  if (format === 'form-urlencoded') {
    const entries = parseKeyValueEntries(rawBody);
    if (!entries.length) return text;
    if (pretty) return entries.map((e) => `${e.key}=${e.value}`).join('\n');
    return entries.map((e) => `${encodeURIComponent(e.key)}=${encodeURIComponent(e.value)}`).join('&');
  }

  if (format === 'multipart') {
    const entries = parseKeyValueEntries(rawBody, files);
    if (!entries.length) return text;
    return entries.map((e) => `${e.key}=${e.value}${e.isFile ? ' (file)' : ''}`).join('\n');
  }

  return text;
}

// ---------------------------------------------------------------------
// POSIX-safe shell quoting
// ---------------------------------------------------------------------

// Wraps in single quotes escaping embedded single quotes as '\''.
// Zero interpolation of $, `, \, ", newlines, or Jinja {{ }} / {% %}.
export function shellSingleQuote(value) {
  const s = String(value ?? '');
  return `'${s.replace(/'/g, "'\\''")}'`;
}

// Optional ANSI-C quoting ($'...') for single-line compact copy with \n escapes.
export function shellAnsiQuote(value) {
  const s = String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t');
  return `$'${s}'`;
}

// ---------------------------------------------------------------------
// Existing public helpers preserved & strengthened
// ---------------------------------------------------------------------

export function extractDictJson(rawMessage) {
  if (!rawMessage) return null;
  try {
    let cleanStr = rawMessage;
    const wrappedMatch = cleanStr.match(/content b'(.*?)'(\s*:\s*status\s*\d+)?$/is);
    if (wrappedMatch) {
      cleanStr = wrappedMatch[1];
    } else {
      const jsonMatch = cleanStr.match(/(?:Data at source|updated_data),\s*(\{[\s\S]*\})/i);
      if (jsonMatch) {
        cleanStr = jsonMatch[1];
      }
    }
    const parsed = safePythonDictParse(cleanStr);
    if (parsed !== null && typeof parsed === 'object') {
      return JSON.stringify(parsed, null, 2);
    }
    return null;
  } catch {
    return null;
  }
}

export function detectMessageType(message) {
  const text = message || '';
  if (/Data at source/i.test(text)) return 'data_at_source';
  if (/updated_data/i.test(text)) return 'updated_data';
  if (/make request Kwargs/i.test(text)) return 'request_kwargs';
  if (/request args/i.test(text)) return 'request_args';
  return 'other';
}

// ---------------------------------------------------------------------
// Structured request parser + executable cURL builder
// ---------------------------------------------------------------------

function appendQueryParams(url, queryParams) {
  if (!url || !queryParams || typeof queryParams !== 'object') return url;
  const keys = Object.keys(queryParams);
  if (!keys.length) return url;
  const qs = new URLSearchParams();
  Object.entries(queryParams).forEach(([k, v]) => {
    if (v !== null && v !== undefined) qs.append(k, String(v));
  });
  const encoded = qs.toString();
  if (!encoded) return url;
  return url + (url.includes('?') ? '&' : '?') + encoded;
}

export function parseRequestFromLog(rawMessage) {
  if (!rawMessage || typeof rawMessage !== 'string') return null;

  const type = detectMessageType(rawMessage);

  // Format 1: "make request Kwargs : -> <url>, Payload : -> {...} headers -> {...}, bearer -> ..., query_params -> {...}"
  if (type === 'request_kwargs') {
    const urlMatch = rawMessage.match(/Kwargs\s*:\s*->\s*([^,\n\r]+)/i);
    if (!urlMatch) return null;
    const baseUrl = urlMatch[1].trim();

    let rawBody = null;
    const payloadLabel = rawMessage.match(/Payload\s*:\s*->\s*/i);
    if (payloadLabel) {
      let pStart = payloadLabel.index + payloadLabel[0].length;
      while (pStart < rawMessage.length && /\s/.test(rawMessage[pStart])) pStart += 1;
      const ch = rawMessage[pStart];
      if (ch === '{') {
        const res = extractBalanced(rawMessage, pStart, '{', '}');
        if (res) rawBody = safePythonDictParse(res.raw) ?? res.raw;
      } else if (ch === '[') {
        const res = extractBalanced(rawMessage, pStart, '[', ']');
        if (res) rawBody = safePythonDictParse(res.raw) ?? res.raw;
      } else if (ch === "'" || ch === '"') {
        const str = readPythonStringAt(rawMessage, pStart);
        if (str) rawBody = str.value;
      } else {
        const untilHeaders = rawMessage.slice(pStart).split(/\s*,?\s*headers\s*->/i)[0].trim();
        if (untilHeaders && untilHeaders !== 'None') rawBody = untilHeaders;
      }
    }

    const headersRaw = extractBalancedObject(rawMessage, /headers\s*->\s*\{/i);
    const headers = headersRaw ? (safePythonDictParse(headersRaw) || {}) : {};

    const bearerMatch = rawMessage.match(/bearer\s*->\s*([^,\n\r]+)/i);
    if (bearerMatch) {
      const token = bearerMatch[1].trim().replace(/^['"]|['"]$/g, '');
      if (token && token !== 'None' && !getHeaderValue(headers, 'authorization')) {
        headers.Authorization = token.toLowerCase().startsWith('bearer ') ? token : `Bearer ${token}`;
      }
    }

    const queryRaw = extractBalancedObject(rawMessage, /query_params\s*->\s*\{/i);
    const queryParams = queryRaw ? (safePythonDictParse(queryRaw) || null) : null;
    const url = appendQueryParams(baseUrl, queryParams);

    const method = rawBody !== null && rawBody !== undefined && rawBody !== '' ? 'POST' : 'GET';
    const detectedFormat = detectBodyFormat(rawBody, headers, false);
    const existingCt = getHeaderValue(headers, 'content-type');
    const detectedContentType = existingCt || (rawBody ? formatMeta(detectedFormat).contentType : '');

    return {
      sourceType: 'request_kwargs',
      method,
      url,
      headers,
      queryParams,
      rawBody,
      files: null,
      detectedFormat,
      detectedContentType,
    };
  }

  // Format 2: "request args {'method': 'POST', 'url': '...', 'data': '...', 'json': {...}, 'files': {...}} : headers {...}"
  if (type === 'request_args') {
    const requestArgsString = extractBalancedObject(rawMessage, /request args\s*\{/i);
    if (!requestArgsString) return null;

    const methodEntry = extractValueFromPythonDict(requestArgsString, 'method');
    const urlEntry = extractValueFromPythonDict(requestArgsString, 'url');
    if (!urlEntry?.value) return null;

    const paramsEntry = extractValueFromPythonDict(requestArgsString, 'params');
    const dataEntry = extractValueFromPythonDict(requestArgsString, 'data');
    const jsonEntry = extractValueFromPythonDict(requestArgsString, 'json');
    const filesEntry = extractValueFromPythonDict(requestArgsString, 'files');

    const headersRaw = extractBalancedObject(rawMessage, /headers\s*\{/i);
    const headers = headersRaw ? (safePythonDictParse(headersRaw) || {}) : {};
    const queryParams = paramsEntry?.value && typeof paramsEntry.value === 'object' ? paramsEntry.value : null;
    const url = appendQueryParams(String(urlEntry.value), queryParams);
    const files = filesEntry?.value && typeof filesEntry.value === 'object' ? filesEntry.value : null;

    let rawBody = null;
    if (jsonEntry && jsonEntry.value !== null && jsonEntry.value !== undefined) {
      rawBody = jsonEntry.value;
    } else if (dataEntry && dataEntry.value !== null && dataEntry.value !== undefined && dataEntry.value !== '') {
      rawBody = dataEntry.value;
    }

    const detectedFormat = detectBodyFormat(rawBody, headers, Boolean(files && Object.keys(files).length));
    const existingCt = getHeaderValue(headers, 'content-type');
    const detectedContentType = existingCt || ((rawBody || files) ? formatMeta(detectedFormat).contentType : '');

    return {
      sourceType: 'request_args',
      method: String(methodEntry?.value || (rawBody || files ? 'POST' : 'GET')).toUpperCase(),
      url,
      headers,
      queryParams,
      rawBody,
      files,
      detectedFormat,
      detectedContentType,
    };
  }

  return null;
}

export function buildCurlCommand(parsed, options = {}) {
  if (!parsed || !parsed.url) return null;

  const {
    format = parsed.detectedFormat || 'text',
    contentType = parsed.detectedContentType || '',
    pretty = true,
    disabledHeaders = [],
    includeContentLength = false,
    quoteStyle = 'single', // 'single' | 'ansi'
    method = parsed.method || 'GET',
  } = options;

  const quote = quoteStyle === 'ansi' ? shellAnsiQuote : shellSingleQuote;
  const disabledSet = new Set(disabledHeaders.map((h) => h.toLowerCase()));
  const hasBody =
    (parsed.rawBody !== null && parsed.rawBody !== undefined && parsed.rawBody !== '') ||
    Boolean(parsed.files && Object.keys(parsed.files).length > 0);

  const lines = [`curl --location --request ${String(method).toUpperCase()} ${quote(parsed.url)}`];

  // Emit headers, skipping stale Content-Length and syncing Content-Type
  let emittedContentType = false;
  const entries = parsed.headers && typeof parsed.headers === 'object' ? Object.entries(parsed.headers) : [];

  entries.forEach(([key, value]) => {
    const lower = key.toLowerCase();
    if (disabledSet.has(lower)) return;
    if (lower === 'content-length' && !includeContentLength) return;
    if (lower === 'content-type') {
      // Omit manual Content-Type for multipart so curl generates a valid boundary
      if (format === 'multipart') return;
      if (contentType) {
        if (!emittedContentType) {
          lines.push(`  --header ${quote(`${key}: ${contentType}`)}`);
          emittedContentType = true;
        }
        return;
      }
      emittedContentType = true;
    }
    lines.push(`  --header ${quote(`${key}: ${value}`)}`);
  });

  if (hasBody && format !== 'multipart' && !emittedContentType && contentType && !disabledSet.has('content-type')) {
    lines.push(`  --header ${quote(`Content-Type: ${contentType}`)}`);
  }

  // Emit body according to format
  if (hasBody) {
    if (format === 'form-urlencoded') {
      const kv = parseKeyValueEntries(parsed.rawBody);
      if (kv.length) {
        kv.forEach(({ key, value }) => {
          lines.push(`  --data-urlencode ${quote(`${key}=${value}`)}`);
        });
      } else {
        lines.push(`  --data-raw ${quote(formatBody(parsed.rawBody, 'text', pretty))}`);
      }
    } else if (format === 'multipart') {
      const kv = parseKeyValueEntries(parsed.rawBody, parsed.files);
      kv.forEach(({ key, value, isFile }) => {
        if (isFile) {
          lines.push(`  --form ${quote(`${key}=${value.startsWith('@') ? value : `@${value}`}`)}`);
        } else {
          lines.push(`  --form ${quote(`${key}=${value}`)}`);
        }
      });
    } else {
      const formatted = formatBody(parsed.rawBody, format, pretty);
      lines.push(`  --data-raw ${quote(formatted)}`);
    }
  }

  return lines.join(' \\\n');
}

export function buildCurlFromKwargs(rawMessage, options) {
  const parsed = parseRequestFromLog(rawMessage);
  if (!parsed || parsed.sourceType !== 'request_kwargs') return null;
  return buildCurlCommand(parsed, options);
}

export function buildCurlFromRequestArgs(rawMessage, options) {
  const parsed = parseRequestFromLog(rawMessage);
  if (!parsed || parsed.sourceType !== 'request_args') return null;
  return buildCurlCommand(parsed, options);
}

// Quick lightweight descriptor for collapsed log rows so users can spot
// extractable JSON / HTML / Jinja / XML / cURL payloads at a glance.
export function inspectLogPayload(rawMessage) {
  if (!rawMessage) return { type: 'other', badge: null };
  const type = detectMessageType(rawMessage);
  if (type === 'request_args' || type === 'request_kwargs') {
    const parsed = parseRequestFromLog(rawMessage);
    if (!parsed) return { type, badge: 'cURL', bodyFormat: null };
    const meta = formatMeta(parsed.detectedFormat);
    return {
      type,
      badge: parsed.rawBody || parsed.files ? `cURL · ${meta.badge}` : 'cURL',
      bodyFormat: parsed.detectedFormat,
      method: parsed.method,
    };
  }
  if (type === 'data_at_source' || type === 'updated_data') {
    const hasJson = extractDictJson(rawMessage) !== null;
    return { type, badge: hasJson ? 'JSON' : null, bodyFormat: hasJson ? 'json' : null };
  }
  return { type, badge: null, bodyFormat: null };
}
