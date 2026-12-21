import { Terminal, Clock, Layers } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CopyActionButton from '@/components/CopyActionButton';
import CodeHighlight from '@/components/CodeHighlight';
import CurlBuilder from '@/components/CurlBuilder';
import { severityFor } from '@/utils/severity';
import { formatLogTimestamp } from '@/utils/time';
import {
  extractDictJson,
  detectMessageType,
  parseRequestFromLog,
} from '@/utils/logParsing';
import { cn } from '@/lib/utils';

export default function LogInspectorSheet({
  log,
  open,
  onOpenChange,
  logGroup,
  darkMode,
  copiedKey,
  onCopy,
}) {
  if (!log) return null;

  const sev = severityFor(log.Message, logGroup, darkMode);
  const msgType = detectMessageType(log.Message);
  const jsonPayload = extractDictJson(log.Message);
  const parsedRequest = parseRequestFromLog(log.Message);

  const defaultTab = parsedRequest ? 'curl' : jsonPayload ? 'formatted' : 'raw';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="max-w-3xl">
        <SheetHeader className="py-3 px-4 pr-12">
          <div className="flex items-center gap-2">
            <span className={cn('inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide', sev.chip)}>
              {sev.label}
            </span>
            <SheetTitle className="truncate">Log Event Inspector</SheetTitle>
          </div>
          <SheetDescription className="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1">
              <Clock size={11} />
              {formatLogTimestamp(log.Timestamp, 'UTC')}
            </span>
            <span className="text-border-strong">•</span>
            <span>{formatLogTimestamp(log.Timestamp, 'IST')}</span>
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto p-4 log-scroll">
          {/* Compact metadata bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-lg border border-border bg-card px-3 py-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-subtle">
                <Layers size={10} /> Log stream
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code className="truncate font-mono text-[11px] text-[var(--brand-accent-text)]" title={log.LogStreamName || ''}>
                  {log.LogStreamName || '—'}
                </code>
                {log.LogStreamName && (
                  <CopyActionButton
                    label="Copy"
                    text={log.LogStreamName}
                    copyKey="sheet-stream"
                    activeKey={copiedKey}
                    onCopy={onCopy}
                  />
                )}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-card px-3 py-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-subtle">
                <Terminal size={10} /> Target / Message type
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-mono text-[11px] text-foreground">{logGroup}</span>
                <span className="shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                  {msgType}
                </span>
              </div>
            </div>
          </div>

          {/* Payload tabs */}
          <Tabs key={`${log.Timestamp}-${defaultTab}`} defaultValue={defaultTab} className="flex min-h-0 flex-1 flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TabsList>
                {parsedRequest && <TabsTrigger value="curl">cURL Builder</TabsTrigger>}
                {jsonPayload && <TabsTrigger value="formatted">Pretty JSON</TabsTrigger>}
                <TabsTrigger value="raw">Raw Message</TabsTrigger>
              </TabsList>

              <div className="flex items-center gap-1.5">
                <CopyActionButton
                  label="Copy raw"
                  text={log.Message}
                  copyKey="sheet-raw"
                  activeKey={copiedKey}
                  onCopy={onCopy}
                />
                {jsonPayload && (
                  <CopyActionButton
                    label="Copy JSON"
                    text={jsonPayload}
                    copyKey="sheet-json"
                    activeKey={copiedKey}
                    onCopy={onCopy}
                  />
                )}
              </div>
            </div>

            {parsedRequest && (
              <TabsContent value="curl" className="mt-3">
                <CurlBuilder
                  key={`${log.Timestamp}-${log.Message.slice(0, 64)}`}
                  parsed={parsedRequest}
                  copiedKey={copiedKey}
                  onCopy={onCopy}
                />
              </TabsContent>
            )}

            {jsonPayload && (
              <TabsContent value="formatted" className="mt-3">
                <CodeHighlight
                  code={jsonPayload}
                  language="json"
                  className="max-h-[66vh]"
                />
              </TabsContent>
            )}

            <TabsContent value="raw" className="mt-3">
              <pre className="max-h-[66vh] overflow-auto rounded-lg border border-border bg-background p-3.5 font-mono text-[11.5px] leading-relaxed text-foreground log-scroll whitespace-pre-wrap break-all">
                {log.Message}
              </pre>
            </TabsContent>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  );
}
