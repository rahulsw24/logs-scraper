import { Fragment, useMemo } from 'react';
import { cn } from '@/lib/utils';

// Lightweight pure-JS syntax highlighter supporting cURL, JSON, HTML,
// HTML templates, Jinja2 HTML, XML, form-urlencoded, and multipart.
// Uses React elements directly (zero dangerouslySetInnerHTML / XSS risk!).

const TOKEN_CLASSES = {
  keyword: 'text-sky-600 dark:text-sky-400 font-semibold',
  flag: 'text-violet-600 dark:text-violet-400',
  method: 'text-emerald-600 dark:text-emerald-400 font-semibold',
  url: 'text-cyan-700 dark:text-cyan-300 underline decoration-cyan-500/30 underline-offset-2',
  key: 'text-sky-700 dark:text-sky-300',
  string: 'text-emerald-700 dark:text-emerald-300',
  number: 'text-amber-700 dark:text-amber-300',
  bool: 'text-fuchsia-700 dark:text-fuchsia-300 font-medium',
  comment: 'text-zinc-500 dark:text-zinc-500 italic',
  tag: 'text-rose-600 dark:text-rose-400',
  attr: 'text-amber-700 dark:text-amber-300',
  jinjaBlock: 'text-fuchsia-700 dark:text-fuchsia-300 bg-fuchsia-500/10 rounded-[3px] px-0.5 font-medium',
  jinjaExpr: 'text-sky-700 dark:text-sky-300 bg-sky-500/10 rounded-[3px] px-0.5',
  jinjaComment: 'text-zinc-500 dark:text-zinc-500 italic',
  punct: 'text-zinc-500 dark:text-zinc-500',
  file: 'text-amber-600 dark:text-amber-300 font-medium',
};

function renderJsonLine(line) {
  const re = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:])/g;
  const parts = [];
  let last = 0;
  let match;
  let i = 0;
  while ((match = re.exec(line)) !== null) {
    if (match.index > last) parts.push(line.slice(last, match.index));
    if (match[1]) {
      if (match[2]) {
        parts.push(<span key={i++} className={TOKEN_CLASSES.key}>{match[1]}</span>);
        parts.push(<span key={i++} className={TOKEN_CLASSES.punct}>{match[2]}</span>);
      } else {
        parts.push(<span key={i++} className={TOKEN_CLASSES.string}>{match[1]}</span>);
      }
    } else if (match[3]) {
      parts.push(<span key={i++} className={TOKEN_CLASSES.number}>{match[3]}</span>);
    } else if (match[4]) {
      parts.push(<span key={i++} className={TOKEN_CLASSES.bool}>{match[4]}</span>);
    } else if (match[5]) {
      parts.push(<span key={i++} className={TOKEN_CLASSES.punct}>{match[5]}</span>);
    }
    last = re.lastIndex;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
}

function renderTagAttributes(tagText) {
  const match = tagText.match(/^(<\/?|<!|\?)(?:[a-zA-Z_][\w:.-]*|doctype)?([\s\S]*?)(\/?>|\?>)?$/i);
  if (!match) return <span className={TOKEN_CLASSES.tag}>{tagText}</span>;

  const head = tagText.match(/^(<\/?[a-zA-Z_][\w:.-]*|<!doctype|<\?xml)/i)?.[0] || '';
  const tail = tagText.match(/(\/?>|\?>)$/)?.[0] || '';
  const middle = tagText.slice(head.length, tail ? tagText.length - tail.length : undefined);

  const attrParts = [];
  const attrRe = /(\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\})|([a-zA-Z_:][\w:.-]*)(\s*=\s*)("[^"]*"|'[^']*'|[^\s"'=<>`]+)/g;
  let last = 0;
  let m;
  let k = 0;
  while ((m = attrRe.exec(middle)) !== null) {
    if (m.index > last) attrParts.push(middle.slice(last, m.index));
    if (m[1]) {
      attrParts.push(
        <span key={k++} className={m[1].startsWith('{%') ? TOKEN_CLASSES.jinjaBlock : TOKEN_CLASSES.jinjaExpr}>
          {m[1]}
        </span>
      );
    } else {
      attrParts.push(<span key={k++} className={TOKEN_CLASSES.attr}>{m[2]}</span>);
      attrParts.push(<span key={k++} className={TOKEN_CLASSES.punct}>{m[3]}</span>);
      attrParts.push(<span key={k++} className={TOKEN_CLASSES.string}>{m[4]}</span>);
    }
    last = attrRe.lastIndex;
  }
  if (last < middle.length) attrParts.push(middle.slice(last));

  return (
    <>
      <span className={TOKEN_CLASSES.tag}>{head}</span>
      {attrParts}
      <span className={TOKEN_CLASSES.tag}>{tail}</span>
    </>
  );
}

function renderMarkupLine(line) {
  const re = /(\{#[\s\S]*?#\}|\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}|\$\{[\s\S]*?\}|<%[\s\S]*?%>|<!--[\s\S]*?-->|<\/?[a-zA-Z_][\w:.-]*(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?\s*\/?>|<!doctype[^>]*>|<\?xml[^>]*\?>)/gi;
  const parts = [];
  let last = 0;
  let match;
  let i = 0;
  while ((match = re.exec(line)) !== null) {
    if (match.index > last) parts.push(line.slice(last, match.index));
    const tok = match[0];
    if (tok.startsWith('{#')) {
      parts.push(<span key={i++} className={TOKEN_CLASSES.jinjaComment}>{tok}</span>);
    } else if (tok.startsWith('{%') || tok.startsWith('<%')) {
      parts.push(<span key={i++} className={TOKEN_CLASSES.jinjaBlock}>{tok}</span>);
    } else if (tok.startsWith('{{') || tok.startsWith('${')) {
      parts.push(<span key={i++} className={TOKEN_CLASSES.jinjaExpr}>{tok}</span>);
    } else if (tok.startsWith('<!--')) {
      parts.push(<span key={i++} className={TOKEN_CLASSES.comment}>{tok}</span>);
    } else if (tok.startsWith('<')) {
      parts.push(<Fragment key={i++}>{renderTagAttributes(tok)}</Fragment>);
    } else {
      parts.push(tok);
    }
    last = re.lastIndex;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
}

function renderKvLine(line) {
  const eqIdx = line.indexOf('=');
  if (eqIdx < 0) return line;
  const key = line.slice(0, eqIdx);
  const val = line.slice(eqIdx + 1);
  const isFile = val.startsWith('@');
  return (
    <>
      <span className={TOKEN_CLASSES.key}>{key}</span>
      <span className={TOKEN_CLASSES.punct}>=</span>
      <span className={isFile ? TOKEN_CLASSES.file : TOKEN_CLASSES.string}>{val}</span>
    </>
  );
}

function renderCurlLine(line) {
  const trimmed = line.trim();
  const indent = line.slice(0, line.indexOf(trimmed));
  const hasCont = trimmed.endsWith(' \\');
  const core = hasCont ? trimmed.slice(0, -2) : trimmed;

  // Line 1: curl --location --request METHOD 'URL'
  const firstMatch = core.match(/^(curl)(\s+--location)?(\s+--request\s+)([A-Z]+)(\s+)([\s\S]+)$/);
  if (firstMatch) {
    return (
      <>
        {indent}
        <span className={TOKEN_CLASSES.keyword}>{firstMatch[1]}</span>
        {firstMatch[2] && <span className={TOKEN_CLASSES.flag}>{firstMatch[2]}</span>}
        <span className={TOKEN_CLASSES.flag}>{firstMatch[3].trimEnd()}</span>{' '}
        <span className={TOKEN_CLASSES.method}>{firstMatch[4]}</span>
        {firstMatch[5]}
        <span className={TOKEN_CLASSES.url}>{firstMatch[6]}</span>
        {hasCont && <span className={TOKEN_CLASSES.punct}> \</span>}
      </>
    );
  }

  // Header line: --header 'Key: Value'
  const headerMatch = core.match(/^(--header|-H)\s+('\s*|\$'|")([^:]+:\s*)([\s\S]*)$/);
  if (headerMatch) {
    return (
      <>
        {indent}
        <span className={TOKEN_CLASSES.flag}>{headerMatch[1]}</span>{' '}
        <span className={TOKEN_CLASSES.punct}>{headerMatch[2]}</span>
        <span className={TOKEN_CLASSES.key}>{headerMatch[3]}</span>
        <span className={TOKEN_CLASSES.string}>{headerMatch[4]}</span>
        {hasCont && <span className={TOKEN_CLASSES.punct}> \</span>}
      </>
    );
  }

  // Data / Form flag lines
  const flagMatch = core.match(/^(--data-raw|--data-urlencode|--data|--form|-F|-d)\s+([\s\S]+)$/);
  if (flagMatch) {
    const val = flagMatch[2];
    return (
      <>
        {indent}
        <span className={TOKEN_CLASSES.flag}>{flagMatch[1]}</span>{' '}
        <span className={TOKEN_CLASSES.string}>{val}</span>
        {hasCont && <span className={TOKEN_CLASSES.punct}> \</span>}
      </>
    );
  }

  // Inside multiline quoted body inside cURL: apply markup/jinja/json highlight heuristically
  if (trimmed.includes('{%') || trimmed.includes('{{') || /<\/?[a-z]/i.test(trimmed)) {
    return (
      <>
        {renderMarkupLine(line)}
      </>
    );
  }
  if (/^\s*"[^"]+"\s*:/.test(line)) {
    return renderJsonLine(line);
  }

  return (
    <>
      <span className={TOKEN_CLASSES.string}>{hasCont ? line.slice(0, -2) : line}</span>
      {hasCont && <span className={TOKEN_CLASSES.punct}> \</span>}
    </>
  );
}

export default function CodeHighlight({ code, language = 'text', showLineNumbers = true, className }) {
  const lines = useMemo(() => String(code ?? '').split('\n'), [code]);

  const renderLine = (line) => {
    switch (language) {
      case 'curl':
        return renderCurlLine(line);
      case 'json':
        return renderJsonLine(line);
      case 'html':
      case 'html-template':
      case 'jinja':
      case 'xml':
        return renderMarkupLine(line);
      case 'form-urlencoded':
      case 'multipart':
        return renderKvLine(line);
      default:
        return line;
    }
  };

  return (
    <div
      className={cn(
        'overflow-auto rounded-lg border border-border bg-background font-mono text-[11.5px] leading-[1.6] text-foreground log-scroll',
        className
      )}
    >
      <pre className="min-w-max py-2.5 px-3">
        {lines.map((line, idx) => (
          <div key={idx} className="flex hover:bg-muted/35 -mx-3 px-3">
            {showLineNumbers && (
              <span
                aria-hidden="true"
                className="mr-3 w-7 shrink-0 select-none text-right text-[10px] text-subtle/60 tabular-nums"
              >
                {idx + 1}
              </span>
            )}
            <span className="whitespace-pre">{line ? renderLine(line) : ' '}</span>
          </div>
        ))}
      </pre>
    </div>
  );
}
