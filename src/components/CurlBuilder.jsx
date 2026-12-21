import { useMemo, useState } from 'react';
import { Copy, Check, AlertCircle, Sparkles, WrapText } from 'lucide-react';
import {
  BODY_FORMATS,
  CONTENT_TYPE_PRESETS,
  buildCurlCommand,
  formatBody,
  formatMeta,
  parseKeyValueEntries,
} from '@/utils/logParsing';
import CodeHighlight from '@/components/CodeHighlight';
import CopyActionButton from '@/components/CopyActionButton';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

const METHOD_OPTIONS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

export default function CurlBuilder({ parsed, copiedKey, onCopy, compact = false }) {
  const [format, setFormat] = useState(parsed?.detectedFormat || 'text');
  const [contentType, setContentType] = useState(parsed?.detectedContentType || '');
  const [method, setMethod] = useState(parsed?.method || 'POST');
  const [pretty, setPretty] = useState(true);
  const [quoteStyle, setQuoteStyle] = useState('single'); // 'single' | 'ansi'
  const [includeContentLength, setIncludeContentLength] = useState(false);
  const [disabledHeaders, setDisabledHeaders] = useState([]);

  const headerEntries = useMemo(() => {
    if (!parsed?.headers || typeof parsed.headers !== 'object') return [];
    return Object.entries(parsed.headers);
  }, [parsed]);

  const hasBody = Boolean(
    (parsed?.rawBody !== null && parsed?.rawBody !== undefined && parsed?.rawBody !== '') ||
      (parsed?.files && Object.keys(parsed.files).length > 0)
  );

  const formattedBody = useMemo(
    () => (hasBody ? formatBody(parsed.rawBody, format, pretty, parsed.files) : ''),
    [hasBody, parsed, format, pretty]
  );

  const bodyEntries = useMemo(() => {
    if (!hasBody || (format !== 'form-urlencoded' && format !== 'multipart')) return [];
    return parseKeyValueEntries(parsed.rawBody, parsed.files);
  }, [hasBody, parsed, format]);

  const curlText = useMemo(
    () =>
      buildCurlCommand(parsed, {
        format,
        contentType,
        pretty,
        disabledHeaders,
        includeContentLength,
        quoteStyle,
        method,
      }) || '',
    [parsed, format, contentType, pretty, disabledHeaders, includeContentLength, quoteStyle, method]
  );

  if (!parsed) return null;

  const handleFormatChange = (nextFormat) => {
    setFormat(nextFormat);
    const meta = formatMeta(nextFormat);
    if (nextFormat === 'multipart') {
      setContentType('multipart/form-data');
    } else if (meta?.contentType) {
      setContentType(meta.contentType);
    }
  };

  const toggleHeader = (name) => {
    const lower = name.toLowerCase();
    setDisabledHeaders((prev) =>
      prev.includes(lower) ? prev.filter((item) => item !== lower) : [...prev, lower]
    );
  };

  const bodyBytes = new TextEncoder().encode(formattedBody).length;
  const bodyLines = formattedBody ? formattedBody.split('\n').length : 0;
  const activeFormatMeta = formatMeta(format);
  const headersRawText = headerEntries.map(([k, v]) => `${k}: ${v}`).join('\n');

  return (
    <div className={cn('flex flex-col gap-3', compact && 'gap-2.5')}>
      {/* Request summary bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
        <Select value={method} onValueChange={setMethod}>
          <SelectTrigger className="h-7 w-[92px] font-mono text-[11px] font-semibold bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {METHOD_OPTIONS.map((m) => (
              <SelectItem key={m} value={m} className="font-mono text-xs">
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <code
          className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-cyan-700 dark:text-cyan-300"
          title={parsed.url}
        >
          {parsed.url}
        </code>

        <Badge variant="brand" className="shrink-0 font-mono text-[10px]">
          <Sparkles size={10} />
          {activeFormatMeta.label}
        </Badge>

        <CopyActionButton
          label="URL"
          text={parsed.url}
          copyKey="curl-url"
          activeKey={copiedKey}
          onCopy={onCopy}
        />
      </div>

      {/* Format / Content-Type / Escaping Controls */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[170px_minmax(0,1fr)_auto] items-end rounded-lg border border-border bg-muted/40 p-2.5">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-semibold uppercase tracking-wider text-subtle">
            Body format
          </label>
          <Select value={format} onValueChange={handleFormatChange}>
            <SelectTrigger className="h-7 text-xs bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BODY_FORMATS.map((f) => (
                <SelectItem key={f.value} value={f.value} className="text-xs">
                  <span className="flex items-center gap-2">
                    <span>{f.label}</span>
                    <span className="font-mono text-[10px] text-subtle">{f.badge}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Content-Type header
            </label>
            {format === 'multipart' && (
              <span className="text-[10px] text-amber-600 dark:text-amber-400">
                Auto-boundary via --form
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={contentType}
              disabled={format === 'multipart'}
              onChange={(e) => setContentType(e.target.value)}
              placeholder="e.g. application/json"
              className="h-7 min-w-0 flex-1 rounded-md border border-input bg-card px-2 font-mono text-[11px] text-foreground outline-none focus:ring-2 focus:ring-[var(--brand-accent-ring)] disabled:opacity-50"
            />
            <Select
              value={CONTENT_TYPE_PRESETS.includes(contentType) ? contentType : undefined}
              disabled={format === 'multipart'}
              onValueChange={setContentType}
            >
              <SelectTrigger className="h-7 w-[92px] text-[10px] bg-card shrink-0">
                <SelectValue placeholder="Presets" />
              </SelectTrigger>
              <SelectContent>
                {CONTENT_TYPE_PRESETS.map((preset) => (
                  <SelectItem key={preset} value={preset} className="font-mono text-[11px]">
                    {preset}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pb-0.5">
          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground cursor-pointer select-none">
            <Switch checked={pretty} onCheckedChange={setPretty} />
            <WrapText size={11} />
            <span>Pretty</span>
          </label>

          <div className="inline-flex items-center rounded-md border border-border bg-card p-0.5">
            {[
              { id: 'single', label: "'POSIX'" },
              { id: 'ansi', label: "$'ANSI'" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setQuoteStyle(opt.id)}
                className={cn(
                  'rounded px-1.5 py-0.5 font-mono text-[10px] font-medium transition-all',
                  quoteStyle === opt.id
                    ? 'bg-[var(--brand-accent)] text-[var(--brand-accent-fg)] shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sections: cURL / Headers / Body */}
      <Tabs defaultValue="curl" className="flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="curl">cURL Command</TabsTrigger>
            <TabsTrigger value="headers">
              Headers
              <span className="ml-0.5 font-mono text-[10px] opacity-75 tabular-nums">
                {headerEntries.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="body" disabled={!hasBody}>
              Body
              {hasBody && (
                <span className="ml-0.5 font-mono text-[10px] opacity-75 tabular-nums">
                  {activeFormatMeta.badge}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-1.5">
            {hasBody && (
              <CopyActionButton
                label="Copy body"
                text={formattedBody}
                copyKey="curl-body-copy"
                activeKey={copiedKey}
                onCopy={onCopy}
              />
            )}
            <CopyActionButton
              label="Copy cURL"
              text={curlText}
              copyKey="curl-cmd-copy"
              activeKey={copiedKey}
              onCopy={onCopy}
              className="border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] hover:brightness-110"
            />
          </div>
        </div>

        <TabsContent value="curl" className="mt-2 space-y-2">
          <CodeHighlight
            code={curlText}
            language="curl"
            className={compact ? 'max-h-[300px]' : 'max-h-[48vh]'}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-subtle">
            <span className="inline-flex items-center gap-1">
              {quoteStyle === 'single'
                ? 'POSIX single-quoted: safe for $, `, ", backslashes, newlines, and Jinja {{ }} / {% %}.'
                : "ANSI-C $'...' quoted: compact escaped newlines for single-line shells."}
            </span>
            {format === 'multipart' && (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <AlertCircle size={11} />
                Manual Content-Type omitted so cURL sets boundary automatically
              </span>
            )}
          </div>
        </TabsContent>

        <TabsContent value="headers" className="mt-2 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer">
              <Switch
                checked={includeContentLength}
                onCheckedChange={setIncludeContentLength}
              />
              <span>Include original Content-Length header</span>
            </label>
            {headersRawText && (
              <CopyActionButton
                label="Copy headers"
                text={headersRawText}
                copyKey="curl-headers-copy"
                activeKey={copiedKey}
                onCopy={onCopy}
              />
            )}
          </div>

          {headerEntries.length === 0 ? (
            <div className="rounded-lg border border-border bg-background px-4 py-6 text-center text-xs text-muted-foreground">
              No headers present in this log entry.
              {contentType && format !== 'multipart' && (
                <div className="mt-1 font-mono text-[11px] text-subtle">
                  Content-Type: {contentType} will be added automatically for the body.
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-border bg-background">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-border bg-muted/50">
                  <tr className="text-[10px] font-semibold uppercase tracking-wider text-subtle">
                    <th className="w-9 px-3 py-1.5 text-center">Use</th>
                    <th className="px-3 py-1.5">Header</th>
                    <th className="px-3 py-1.5">Value</th>
                    <th className="w-9 px-2 py-1.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {headerEntries.map(([name, value]) => {
                    const lower = name.toLowerCase();
                    const isCl = lower === 'content-length';
                    const isCt = lower === 'content-type';
                    const isEnabled =
                      !disabledHeaders.includes(lower) &&
                      (!isCl || includeContentLength) &&
                      !(isCt && format === 'multipart');
                    const effectiveValue = isCt && format !== 'multipart' && contentType ? contentType : String(value);
                    const rowCopyKey = `hdr-${lower}`;

                    return (
                      <tr
                        key={name}
                        className={cn(
                          'transition-colors hover:bg-muted/30',
                          !isEnabled && 'opacity-50'
                        )}
                      >
                        <td className="px-3 py-1.5 text-center">
                          <input
                            type="checkbox"
                            checked={isEnabled}
                            disabled={isCl || (isCt && format === 'multipart')}
                            onChange={() => toggleHeader(name)}
                            className="h-3.5 w-3.5 accent-[var(--brand-accent)] rounded cursor-pointer disabled:cursor-not-allowed"
                            aria-label={`Include ${name}`}
                          />
                        </td>
                        <td className="px-3 py-1.5 font-mono text-[11px] font-medium text-sky-700 dark:text-sky-300 whitespace-nowrap">
                          {name}
                        </td>
                        <td className="px-3 py-1.5 font-mono text-[11px] text-foreground break-all">
                          {effectiveValue}
                          {isCl && !includeContentLength && (
                            <span className="ml-2 text-[10px] font-sans text-subtle">(omitted to prevent mismatch)</span>
                          )}
                          {isCt && format === 'multipart' && (
                            <span className="ml-2 text-[10px] font-sans text-amber-600 dark:text-amber-400">(auto boundary)</span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => onCopy(`${name}: ${effectiveValue}`, rowCopyKey)}
                            className={cn(
                              'inline-flex h-6 w-6 items-center justify-center rounded text-subtle hover:bg-muted hover:text-foreground',
                              copiedKey === rowCopyKey && 'text-emerald-500'
                            )}
                            aria-label={`Copy ${name}`}
                          >
                            {copiedKey === rowCopyKey ? <Check size={11} /> : <Copy size={11} />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="body" className="mt-2 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-subtle">
            <span className="font-mono tabular-nums">
              {activeFormatMeta.label} · {bodyLines} line{bodyLines !== 1 ? 's' : ''} · {bodyBytes.toLocaleString()} bytes
            </span>
          </div>

          {bodyEntries.length > 0 ? (
            <div className="overflow-hidden rounded-lg border border-border bg-background">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-border bg-muted/50">
                  <tr className="text-[10px] font-semibold uppercase tracking-wider text-subtle">
                    <th className="px-3 py-1.5">Field</th>
                    <th className="px-3 py-1.5">Value</th>
                    <th className="w-20 px-3 py-1.5">Kind</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {bodyEntries.map((entry, idx) => (
                    <tr key={`${entry.key}-${idx}`} className="hover:bg-muted/30">
                      <td className="px-3 py-1.5 font-mono text-[11px] font-medium text-sky-700 dark:text-sky-300 align-top">
                        {entry.key}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-[11px] text-foreground break-all">
                        {entry.value}
                      </td>
                      <td className="px-3 py-1.5">
                        <Badge variant={entry.isFile ? 'warning' : 'secondary'} className="text-[10px]">
                          {entry.isFile ? 'file' : 'text'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <CodeHighlight
              code={formattedBody}
              language={format}
              className={compact ? 'max-h-[300px]' : 'max-h-[48vh]'}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
