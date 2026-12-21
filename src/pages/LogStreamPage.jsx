import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Calendar,
  RefreshCw,
  X,
  Database,
  Terminal,
  ArrowUpDown,
  Download,
  Maximize2,
  Play,
  Clock,
  Copy,
  Check,
  Code2,
} from 'lucide-react';
import { toast } from 'sonner';
import { PAGE_SIZE, PROJECT_ENV_CONFIG, RANGE_GROUPS, getLogGroups } from '@/config/projects';
import { toApiDatetime, getAbsoluteRange, formatStamp, formatLogTimestamp } from '@/utils/time';
import { severityFor, severityMeta } from '@/utils/severity';
import {
  extractDictJson,
  parseRequestFromLog,
  buildCurlCommand,
  inspectLogPayload,
} from '@/utils/logParsing';
import { downloadTextFile } from '@/utils/schemaExport';
import { loadLogsPreferences, saveLogsPreferences } from '@/utils/storage';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import CopyActionButton from '@/components/CopyActionButton';
import CodeHighlight from '@/components/CodeHighlight';
import CurlBuilder from '@/components/CurlBuilder';
import LogInspectorSheet from '@/components/LogInspectorSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const SEVERITY_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'error', label: 'Errors', dot: '#f43f5e' },
  { key: 'source_data', label: 'Source', dot: '#06b6d4' },
  { key: 'updated_data', label: 'Updated', dot: '#a855f7' },
  { key: 'request_kwargs', label: 'Kwargs', dot: '#3b82f6' },
  { key: 'request_args', label: 'Req Args', dot: '#10b981' },
  { key: 'start', label: 'Start', dot: '#f59e0b' },
  { key: 'metric', label: 'Metric', dot: '#6366f1' },
  { key: 'info', label: 'Info', dot: '#71717a' },
];

function sortLogsList(logList) {
  return [...logList].sort((a, b) => {
    const timeA = new Date(a.Timestamp.includes('T') && !a.Timestamp.endsWith('Z') ? `${a.Timestamp}Z` : a.Timestamp).getTime();
    const timeB = new Date(b.Timestamp.includes('T') && !b.Timestamp.endsWith('Z') ? `${b.Timestamp}Z` : b.Timestamp).getTime();
    return timeA - timeB;
  });
}

function mergeLogsList(existingLogs, incomingLogs) {
  const uniqueLogsMap = new Map(
    [...existingLogs, ...incomingLogs].map((log) => [`${log.Timestamp}-${log.Message}`, log])
  );
  return sortLogsList(Array.from(uniqueLogsMap.values()));
}

function HighlightMatch({ text, query }) {
  const value = String(text ?? '');
  const q = query.trim();
  if (!q) return value;
  const idx = value.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return value;
  return (
    <>
      {value.slice(0, idx)}
      <mark className="rounded-sm bg-[var(--brand-accent-soft)] px-0.5 text-foreground underline decoration-[var(--brand-accent)] underline-offset-2">
        {value.slice(idx, idx + q.length)}
      </mark>
      {value.slice(idx + q.length)}
    </>
  );
}

function LogSkeletonRows() {
  return (
    <div className="divide-y divide-border/70">
      {Array.from({ length: 14 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-2">
          <Skeleton className="h-3 w-40 shrink-0" />
          <Skeleton className="h-4.5 w-16 shrink-0 rounded" />
          <Skeleton className="h-3 flex-1" style={{ maxWidth: `${50 + (i % 5) * 10}%` }} />
          <Skeleton className="h-4 w-12 shrink-0" />
        </div>
      ))}
    </div>
  );
}

function shortStreamName(name) {
  if (!name) return '—';
  const parts = String(name).split('/');
  const last = parts[parts.length - 1];
  return last.length > 18 ? `…${last.slice(-16)}` : last;
}

export default function LogStreamPage({ darkMode, environment, setEnvironment, project }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [fetchProgress, setFetchProgress] = useState(null);
  const [lastFetchMeta, setLastFetchMeta] = useState(null);
  const [nextToken, setNextToken] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [pagesFetched, setPagesFetched] = useState(0);

  const logGroups = useMemo(() => getLogGroups(project, environment), [project, environment]);
  const [savedPrefs] = useState(() => loadLogsPreferences(project, logGroups));
  const [logGroup, setLogGroup] = useState(savedPrefs.logGroup);
  const previousLogGroupsRef = useRef(logGroups);

  const [rangeUnit, setRangeUnit] = useState(savedPrefs.rangeUnit);
  const [customStart, setCustomStart] = useState(savedPrefs.customStart);
  const [customEnd, setCustomEnd] = useState(savedPrefs.customEnd);
  const [customHoursInput, setCustomHoursInput] = useState(savedPrefs.customHoursInput);
  const [draftStart, setDraftStart] = useState('');
  const [draftEnd, setDraftEnd] = useState('');
  const [showRangePicker, setShowRangePicker] = useState(false);

  const [searchTerm, setSearchTerm] = useState(savedPrefs.searchTerm);
  const [severityFilter, setSeverityFilter] = useState(savedPrefs.severityFilter);
  const [sortOrder, setSortOrder] = useState(savedPrefs.sortOrder);
  const [expandedKey, setExpandedKey] = useState(null);
  const [inspectedLog, setInspectedLog] = useState(null);
  const [copiedKey, rawHandleCopy] = useCopyToClipboard();
  const [timestampTimezone, setTimestampTimezone] = useState(savedPrefs.timestampTimezone);

  // Persist Logs screen preferences independently for each project
  useEffect(() => {
    saveLogsPreferences(project, {
      logGroup,
      rangeUnit,
      customStart,
      customEnd,
      customHoursInput,
      searchTerm,
      severityFilter,
      sortOrder,
      timestampTimezone,
    });
  }, [
    project,
    logGroup,
    rangeUnit,
    customStart,
    customEnd,
    customHoursInput,
    searchTerm,
    severityFilter,
    sortOrder,
    timestampTimezone,
  ]);

  const scrollContainerRef = useRef(null);
  const sentinelRef = useRef(null);
  const queryRef = useRef({ config: null, timeParams: null, logGroup: '' });
  const pagesFetchedRef = useRef(0);
  const projectEnvConfig = PROJECT_ENV_CONFIG[project] || PROJECT_ENV_CONFIG.Vendis;

  const handleCopy = useCallback((text, key) => {
    rawHandleCopy(text, key, (ok) => {
      if (ok) toast.success('Copied to clipboard');
      else toast.error('Unable to copy to clipboard');
    });
  }, [rawHandleCopy]);

  useEffect(() => {
    const previousLogGroups = previousLogGroupsRef.current;
    if (
      previousLogGroups.some((group) => group.value === logGroup) &&
      !logGroups.some((group) => group.value === logGroup)
    ) {
      const nextEcs = /^\/ecs\/.+-backend$/i.test(logGroup)
        ? logGroups.find((group) => /^\/ecs\/.+-backend$/i.test(group.value))
        : null;
      setLogGroup(nextEcs ? nextEcs.value : logGroups[0].value);
    }
    previousLogGroupsRef.current = logGroups;
  }, [logGroups, logGroup]);

  const openRangePicker = (open) => {
    if (open) {
      setDraftStart(customStart);
      setDraftEnd(customEnd);
    }
    setShowRangePicker(open);
  };

  const applyCustomRange = () => {
    if (!draftStart || !draftEnd) return;
    setCustomStart(draftStart);
    setCustomEnd(draftEnd);
    setRangeUnit('custom');
    setShowRangePicker(false);
    toast.success('Custom UTC range applied');
  };

  const clearCustomRange = () => {
    setCustomStart('');
    setCustomEnd('');
    setRangeUnit('12h');
    setShowRangePicker(false);
  };

  const applyCustomHours = () => {
    const numericValue = Number(customHoursInput);
    if (!Number.isFinite(numericValue) || numericValue <= 0 || !Number.isInteger(numericValue)) {
      setError('Enter a valid whole number of hours (for example: 2, 3, or 4).');
      return;
    }
    setRangeUnit(`${numericValue}h`);
    setError(null);
    toast.success(`Time range set to ${numericValue}h`);
  };

  const fetchPage = async (config, timeParams, targetLogGroup, token) => {
    const projectPk = config.projectPk || config.project_pk || 1720;
    let queryParams =
      `pool_id=${config.poolId}&project_pk=${projectPk}&metric=LogStream&log_group=${encodeURIComponent(targetLogGroup)}` +
      `&page_size=${PAGE_SIZE}`;

    if (timeParams.timePeriod) {
      queryParams += `&timePeriod=${timeParams.timePeriod}`;
    } else if (timeParams.startDt && timeParams.endDt) {
      queryParams += `&start_datetime=${toApiDatetime(timeParams.startDt)}&end_datetime=${toApiDatetime(timeParams.endDt)}`;
    }

    if (token) {
      queryParams += `&next_token=${encodeURIComponent(token)}`;
    }

    const baseDomain = (config.domain || '').replace(/\/$/, '');
    const targetUrl = `${baseDomain}/metrics/?${queryParams}`;

    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        authorization: 'Bearer suqMCjzdaYQLYg6HYFZxnRPgAR5NS0',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  };

  const fetchLogsDirectly = async () => {
    setError(null);

    const targetLogGroup = logGroup.trim();
    if (!targetLogGroup) {
      setError('Enter or select a Lambda target before fetching.');
      return;
    }

    let timeParams;
    if (rangeUnit === 'custom') {
      const range = getAbsoluteRange(customStart, customEnd);
      if (!range) {
        setError('Select both a start and end timestamp before fetching.');
        return;
      }
      if (range.end.getTime() - range.start.getTime() <= 0) {
        setError('End must be after start.');
        return;
      }
      timeParams = { startDt: range.start, endDt: range.end };
    } else {
      timeParams = { timePeriod: rangeUnit };
    }

    const activeEnvConfig = projectEnvConfig[environment] || projectEnvConfig[Object.keys(projectEnvConfig)[0]];
    queryRef.current = { config: activeEnvConfig, timeParams, logGroup: targetLogGroup };

    setLoading(true);
    setLogs([]);
    setExpandedKey(null);
    setInspectedLog(null);
    setLastFetchMeta(null);
    setNextToken(null);
    setHasMore(false);
    setPagesFetched(0);
    pagesFetchedRef.current = 0;
    setFetchProgress({ pages: 0, events: 0, expectedTotal: 0 });

    try {
      const data = await fetchPage(queryRef.current.config, timeParams, targetLogGroup, null);
      const streamMeta = data.LogStream || {};
      const events = streamMeta.events || (Array.isArray(data) ? data : []);
      const targetCount = streamMeta.event_count || 0;
      const firstPageLogs = sortLogsList(events);
      const currentToken = streamMeta.next_token || null;

      pagesFetchedRef.current = 1;
      setPagesFetched(1);
      setLogs(firstPageLogs);
      setNextToken(currentToken);
      setHasMore(Boolean(currentToken));
      setLastFetchMeta({ pageCount: 1, total: firstPageLogs.length, expectedTotal: targetCount });
      setFetchProgress({
        pages: 1,
        events: firstPageLogs.length,
        expectedTotal: targetCount,
      });
      toast.success(`Loaded ${firstPageLogs.length.toLocaleString()} log event${firstPageLogs.length !== 1 ? 's' : ''}`);
    } catch (err) {
      const msg = err.message || 'An error occurred while fetching log pages.';
      setError(msg);
      setLogs([]);
      toast.error('Failed to fetch logs', { description: msg });
    } finally {
      setLoading(false);
      setFetchProgress(null);
    }
  };

  const loadMoreLogs = useCallback(async () => {
    if (!nextToken || isLoadingMore || loading || !queryRef.current.config) return;

    setIsLoadingMore(true);

    try {
      const data = await fetchPage(
        queryRef.current.config,
        queryRef.current.timeParams,
        queryRef.current.logGroup,
        nextToken
      );
      const streamMeta = data.LogStream || {};
      const events = streamMeta.events || (Array.isArray(data) ? data : []);
      const targetCount = streamMeta.event_count || 0;
      const nextPageToken = streamMeta.next_token || null;

      const nextPageCount = pagesFetchedRef.current + 1;
      pagesFetchedRef.current = nextPageCount;
      const merged = mergeLogsList(logs, events);
      setLogs(merged);
      setPagesFetched(nextPageCount);
      setLastFetchMeta({
        pageCount: nextPageCount,
        total: merged.length,
        expectedTotal: targetCount,
      });
      setNextToken(nextPageToken);
      setHasMore(Boolean(nextPageToken));
    } catch (err) {
      setError(err.message || 'An error occurred while fetching more log pages.');
      toast.error('Failed to load next page');
    } finally {
      setIsLoadingMore(false);
      setFetchProgress(null);
    }
  }, [nextToken, isLoadingMore, loading, logs]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    const sentinel = sentinelRef.current;

    if (!container || !sentinel || !hasMore) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !loading && !isLoadingMore) {
          loadMoreLogs();
        }
      },
      { root: container, rootMargin: '120px', threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loading, isLoadingMore, loadMoreLogs]);

  const severityCounts = useMemo(() => {
    const counts = {
      all: logs.length,
      error: 0,
      source_data: 0,
      updated_data: 0,
      request_kwargs: 0,
      request_args: 0,
      start: 0,
      metric: 0,
      info: 0,
    };
    for (const log of logs) {
      const meta = severityMeta(log.Message, logGroup);
      counts[meta.key] = (counts[meta.key] || 0) + 1;
    }
    return counts;
  }, [logs, logGroup]);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = logs.filter((log) => {
      if (severityFilter !== 'all') {
        const meta = severityMeta(log.Message, logGroup);
        if (meta.key !== severityFilter) return false;
      }
      if (!q) return true;
      const haystack = `${log.Message || ''} ${log.Timestamp || ''} ${log.LogStreamName || ''}`.toLowerCase();
      return haystack.includes(q);
    });
    return sortOrder === 'desc' ? [...list].reverse() : list;
  }, [logs, searchTerm, severityFilter, sortOrder, logGroup]);

  const exportLogs = (format) => {
    if (!filteredLogs.length) return;
    const safeProject = project.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const safeGroup = logGroup.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'logs';
    if (format === 'json') {
      downloadTextFile(
        `${safeProject}-${environment}-${safeGroup}.json`,
        JSON.stringify(filteredLogs, null, 2),
        'application/json'
      );
    } else {
      const cell = (v) => {
        const s = v == null ? '' : String(v);
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const rows = [
        ['timestamp', 'severity', 'log_stream', 'message'],
        ...filteredLogs.map((l) => [
          formatLogTimestamp(l.Timestamp, timestampTimezone),
          severityMeta(l.Message, logGroup).label,
          l.LogStreamName || '',
          l.Message || '',
        ]),
      ];
      downloadTextFile(
        `${safeProject}-${environment}-${safeGroup}.csv`,
        rows.map((r) => r.map(cell).join(',')).join('\r\n'),
        'text/csv'
      );
    }
    toast.success(`Exported ${filteredLogs.length.toLocaleString()} log rows as ${format.toUpperCase()}`);
  };

  const customRangeLabel =
    customStart && customEnd
      ? `${formatStamp(customStart)} → ${formatStamp(customEnd)}`
      : 'Custom UTC';

  const activeEnvConfig = projectEnvConfig[environment] || Object.values(projectEnvConfig)[0];
  const payloadAndRequestCount =
    severityCounts.source_data +
    severityCounts.updated_data +
    severityCounts.request_args +
    severityCounts.request_kwargs;

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Header + Inline Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h1 className="text-[17px] font-semibold tracking-tight text-foreground">
            LogStream Debugger
          </h1>
          <Badge variant={loading ? 'warning' : logs.length > 0 ? 'success' : 'secondary'}>
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                loading
                  ? 'bg-amber-500 animate-pulse'
                  : logs.length > 0
                    ? 'bg-emerald-500'
                    : 'bg-zinc-400'
              )}
            />
            {loading ? 'Streaming' : logs.length > 0 ? 'Live data' : 'Idle'}
          </Badge>

          {logs.length > 0 && (
            <div className="hidden md:flex items-center gap-1.5 pl-1">
              <span className="h-3.5 w-px bg-border" />
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-mono tabular-nums text-foreground">
                {logs.length.toLocaleString()}
                <span className="font-sans text-[10px] text-subtle">
                  {lastFetchMeta?.expectedTotal > 0 ? `/ ${lastFetchMeta.expectedTotal.toLocaleString()}` : 'events'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setSeverityFilter((cur) => (cur === 'error' ? 'all' : 'error'))}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-mono tabular-nums transition-colors',
                  severityFilter === 'error'
                    ? 'border-rose-500/45 bg-rose-500/15 text-rose-600 dark:text-rose-300 font-semibold'
                    : severityCounts.error > 0
                      ? 'border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:border-rose-500/40'
                      : 'border-border bg-card text-muted-foreground hover:border-border-strong'
                )}
              >
                {severityCounts.error}
                <span className="font-sans text-[10px]">err</span>
              </button>
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-mono tabular-nums text-muted-foreground">
                {payloadAndRequestCount}
                <span className="font-sans text-[10px] text-subtle">payloads</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-mono tabular-nums text-muted-foreground">
                {pagesFetched}
                <span className="font-sans text-[10px] text-subtle">
                  pg{hasMore ? '+' : ''}
                </span>
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/70 p-0.5">
            {['UTC', 'IST'].map((tz) => {
              const active = timestampTimezone === tz;
              return (
                <button
                  key={tz}
                  type="button"
                  onClick={() => setTimestampTimezone(tz)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-all',
                    active
                      ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] shadow-xs'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Clock size={10} />
                  {tz}
                </button>
              );
            })}
          </div>

          {logs.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="xs" className="bg-card">
                  <Download size={12} />
                  <span className="hidden sm:inline">Export</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => exportLogs('json')}>
                  Export visible as JSON ({filteredLogs.length})
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => exportLogs('csv')}>
                  Export visible as CSV ({filteredLogs.length})
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Compact Query Builder */}
      <div className="rounded-xl border border-border bg-card surface-shadow overflow-hidden">
        <div className="flex flex-col gap-2.5 p-3">
          {/* Row 1: Environment + Lambda Target */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/60 p-0.5 shrink-0">
              {Object.keys(projectEnvConfig).map((key) => {
                const cfg = projectEnvConfig[key];
                const active = environment === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEnvironment(key)}
                    className={cn(
                      'relative rounded-md border px-2.5 py-1 text-xs font-medium transition-all',
                      active
                        ? 'border-[var(--brand-accent-border)] text-[var(--brand-accent-text)] font-semibold'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="logs-env-pill"
                        transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                        className="absolute inset-0 rounded-md bg-[var(--brand-accent-soft)] shadow-xs"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: cfg.ascentColor }}
                      />
                      {cfg.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/60 p-0.5 shrink-0">
              {logGroups.map((group) => {
                const active = logGroup === group.value;
                return (
                  <button
                    key={group.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLogGroup(group.value)}
                    className={cn(
                      'rounded-md border px-2 py-1 text-[11.5px] font-medium transition-all',
                      active
                        ? 'border-transparent bg-[var(--brand-accent)] text-[var(--brand-accent-fg)] shadow-xs font-semibold'
                        : 'border-transparent text-muted-foreground hover:bg-card/60 hover:text-foreground'
                    )}
                  >
                    {group.label}
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 min-w-[200px]">
              <Database size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
              <Input
                aria-label="Custom Lambda target"
                value={logGroup}
                onChange={(event) => setLogGroup(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') fetchLogsDirectly();
                }}
                placeholder="Lambda or CloudWatch log group…"
                className="h-8 pl-7 pr-7 font-mono text-[11.5px]"
              />
              {logGroup && (
                <button
                  type="button"
                  onClick={() => setLogGroup('')}
                  aria-label="Clear log group"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-subtle hover:text-foreground"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Time Range + Fetch CTA */}
          <div className="flex flex-col gap-2 border-t border-border/60 pt-2.5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/60 p-0.5">
              {RANGE_GROUPS.map((group, gi) => (
                <React.Fragment key={group.label}>
                  {gi > 0 && <div className="hidden sm:block h-4 w-px bg-border mx-1" />}
                  <span className="hidden sm:inline px-1 text-[9.5px] font-semibold uppercase tracking-wider text-subtle">
                    {group.label}
                  </span>
                  {group.options.map((preset) => {
                    const active = rangeUnit === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRangeUnit(preset.value)}
                        className={cn(
                          'h-6.5 rounded-md border px-2 text-[11.5px] font-medium tabular-nums transition-all',
                          active
                            ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] font-semibold shadow-xs'
                            : 'border-transparent text-muted-foreground hover:bg-card/60 hover:text-foreground'
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </React.Fragment>
              ))}

              <div className="hidden sm:block h-4 w-px bg-border mx-1" />

              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={customHoursInput}
                  onChange={(e) => setCustomHoursInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCustomHours();
                  }}
                  aria-label="Custom hours"
                  className="h-6.5 w-12 rounded-md border border-input bg-background px-1.5 text-[11.5px] tabular-nums text-foreground outline-none focus:ring-2 focus:ring-[var(--brand-accent-ring)]"
                  placeholder="hrs"
                />
                <Button variant="secondary" size="xs" onClick={applyCustomHours}>
                  Set hrs
                </Button>
              </div>

              <Popover open={showRangePicker} onOpenChange={openRangePicker}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    aria-pressed={rangeUnit === 'custom'}
                    className={cn(
                      'inline-flex h-6.5 items-center gap-1.5 rounded-md border px-2 text-[11.5px] font-medium transition-all',
                      rangeUnit === 'custom'
                        ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] font-semibold shadow-xs'
                        : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground'
                    )}
                  >
                    <Calendar size={11} />
                    <span className="max-w-[190px] truncate">{customRangeLabel}</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Custom UTC Range</span>
                    <span className="text-[10px] font-mono text-subtle">UTC</span>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-muted-foreground">Start datetime</label>
                    <input
                      type="datetime-local"
                      step="1"
                      value={draftStart}
                      onChange={(e) => setDraftStart(e.target.value)}
                      className={cn(
                        'w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-[var(--brand-accent-ring)]',
                        darkMode ? '[color-scheme:dark]' : '[color-scheme:light]'
                      )}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-muted-foreground">End datetime</label>
                    <input
                      type="datetime-local"
                      step="1"
                      value={draftEnd}
                      onChange={(e) => setDraftEnd(e.target.value)}
                      className={cn(
                        'w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-[var(--brand-accent-ring)]',
                        darkMode ? '[color-scheme:dark]' : '[color-scheme:light]'
                      )}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <Button variant="ghost" size="xs" onClick={clearCustomRange}>
                      Clear
                    </Button>
                    <Button
                      variant="brand"
                      size="xs"
                      disabled={!draftStart || !draftEnd}
                      onClick={applyCustomRange}
                    >
                      Apply range
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <Button
              variant="brand"
              size="sm"
              onClick={fetchLogsDirectly}
              disabled={loading}
              className="w-full sm:w-auto min-w-[138px] shrink-0"
            >
              {loading ? (
                <RefreshCw size={13} className="animate-spin" />
              ) : (
                <Play size={12} className="fill-current" />
              )}
              <span>
                {loading
                  ? fetchProgress?.expectedTotal > 0
                    ? `${fetchProgress.events} / ${fetchProgress.expectedTotal}`
                    : `Fetching… (${fetchProgress?.events || 0})`
                  : 'Fetch logs'}
              </span>
            </Button>
          </div>
        </div>

        {loading && (
          <div className="h-0.5 w-full overflow-hidden bg-muted">
            <div
              className={cn(
                'h-full transition-all duration-200',
                (!fetchProgress || !fetchProgress.expectedTotal) && 'animate-pulse'
              )}
              style={{
                backgroundColor: 'var(--brand-accent)',
                width:
                  fetchProgress && fetchProgress.expectedTotal > 0
                    ? `${Math.min(100, (fetchProgress.events / fetchProgress.expectedTotal) * 100)}%`
                    : '100%',
              }}
            />
          </div>
        )}
      </div>

      {/* Error Banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
          >
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="font-semibold">Request failed.</span> {error}
            </div>
            <Button variant="outline" size="xs" onClick={fetchLogsDirectly}>
              Retry
            </Button>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded p-0.5 opacity-70 hover:opacity-100"
            >
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main High-Density Log Stream Panel */}
      <div
        className="flex flex-col overflow-hidden rounded-xl border border-border bg-card surface-shadow"
        style={{ height: 'calc(100vh - 232px)', minHeight: 420 }}
      >
        {/* Combined Compact Search + Severity Filter Toolbar */}
        {logs.length > 0 && (
          <div className="flex shrink-0 flex-col gap-2 border-b border-border px-3 py-2 bg-card">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter message, timestamp, or stream name…"
                  className="h-7 pl-7 pr-24 text-xs"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    aria-label="Clear filter"
                    className="absolute right-[4.4rem] top-1/2 -translate-y-1/2 text-subtle hover:text-foreground"
                  >
                    <X size={12} />
                  </button>
                )}
                <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                  {filteredLogs.length}/{logs.length}
                </span>
              </div>

              {/* Inline Severity Pills */}
              <div className="flex flex-wrap items-center gap-1">
                {SEVERITY_FILTERS.map((f) => {
                  const count = severityCounts[f.key] || 0;
                  if (f.key !== 'all' && count === 0) return null;
                  const active = severityFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSeverityFilter(f.key)}
                      className={cn(
                        'inline-flex h-6.5 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-all',
                        active
                          ? 'border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)] font-semibold shadow-xs'
                          : 'border-border bg-background text-muted-foreground hover:border-border-strong hover:text-foreground'
                      )}
                    >
                      {f.dot && (
                        <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: f.dot }} />
                      )}
                      <span>{f.label}</span>
                      <span className="font-mono text-[10px] opacity-75 tabular-nums">{count}</span>
                    </button>
                  );
                })}
                {(severityFilter !== 'all' || searchTerm) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSeverityFilter('all');
                      setSearchTerm('');
                    }}
                    className="ml-1 text-[11px] font-medium text-[var(--brand-accent-text)] hover:underline underline-offset-2"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="ml-auto flex items-center gap-1.5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                    >
                      <ArrowUpDown size={11} />
                      <span>{sortOrder === 'asc' ? 'Oldest' : 'Newest'}</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Toggle chronological sort direction</TooltipContent>
                </Tooltip>
              </div>
            </div>
          </div>
        )}

        {/* Table Column Header */}
        {filteredLogs.length > 0 && (
          <div className="hidden md:flex shrink-0 items-center gap-2.5 border-b border-border bg-muted/50 px-3 pl-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-subtle">
            <span className="w-[196px] shrink-0">Timestamp ({timestampTimezone})</span>
            <span className="w-[74px] shrink-0 text-center">Level</span>
            <span className="hidden xl:block w-[128px] shrink-0">Stream</span>
            <span className="flex-1 min-w-0">Message</span>
            <span className="w-[138px] shrink-0 text-right">Payload / Actions</span>
          </div>
        )}

        {/* Scrollable Log Rows */}
        <div ref={scrollContainerRef} className="log-scroll flex-1 min-h-0 overflow-y-auto">
          {loading && logs.length === 0 ? (
            <LogSkeletonRows />
          ) : logs.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-muted/70 text-muted-foreground">
                <Terminal size={18} />
              </div>
              <h3 className="text-sm font-semibold text-foreground">Ready to query logs</h3>
              <p className="mt-1 max-w-md text-xs text-muted-foreground leading-relaxed">
                Fetch real-time events from{' '}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                  {logGroup || 'target'}
                </code>{' '}
                in <span className="font-medium text-foreground">{project}</span> ({activeEnvConfig?.label}) over{' '}
                <span className="font-medium text-foreground">{rangeUnit === 'custom' ? customRangeLabel : rangeUnit}</span>.
              </p>
              <Button variant="brand" size="sm" onClick={fetchLogsDirectly} className="mt-4">
                <Play size={12} className="fill-current" />
                Fetch logs now
              </Button>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
              <Search size={18} className="mb-2 text-subtle" />
              <p className="text-sm font-medium text-foreground">No matching log events</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try adjusting your search query or severity filter.
              </p>
              <Button
                variant="outline"
                size="xs"
                className="mt-3"
                onClick={() => {
                  setSearchTerm('');
                  setSeverityFilter('all');
                }}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border/75">
              {filteredLogs.map((log, index) => {
                const rowKey = `${log.Timestamp}-${index}`;
                const isExpanded = expandedKey === rowKey;
                const isInspected =
                  inspectedLog &&
                  inspectedLog.Timestamp === log.Timestamp &&
                  inspectedLog.Message === log.Message;
                const isSelected = isExpanded || isInspected;

                const sev = severityFor(log.Message, logGroup, darkMode);
                const payloadInfo = inspectLogPayload(log.Message);
                const jsonPayload =
                  payloadInfo.type === 'data_at_source' || payloadInfo.type === 'updated_data'
                    ? extractDictJson(log.Message)
                    : null;
                const parsedRequest = isExpanded ? parseRequestFromLog(log.Message) : null;
                const quickCurl =
                  payloadInfo.type === 'request_args' || payloadInfo.type === 'request_kwargs'
                    ? () => {
                        const req = parseRequestFromLog(log.Message);
                        const cmd = buildCurlCommand(req);
                        if (cmd) handleCopy(cmd, `${rowKey}-qcurl`);
                      }
                    : null;

                return (
                  <div
                    key={`${log.Timestamp}-${log.Message}-${index}`}
                    className={cn(
                      'flex group transition-colors',
                      isSelected && 'bg-[var(--brand-accent-soft)]/55'
                    )}
                  >
                    <div
                      className={cn(
                        'w-[3px] shrink-0 transition-all',
                        isSelected ? 'bg-[var(--brand-accent)]' : cn(sev.rail, 'opacity-65 group-hover:opacity-100')
                      )}
                    />
                    <div
                      className={cn(
                        'min-w-0 flex-1 transition-colors',
                        !isSelected && 'hover:bg-muted/35'
                      )}
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedKey(isExpanded ? null : rowKey)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setExpandedKey(isExpanded ? null : rowKey);
                          }
                        }}
                        className="flex flex-col md:flex-row md:items-center gap-1.5 md:gap-2.5 px-3 py-1.5 text-xs select-none outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[var(--brand-accent-ring)]"
                      >
                        <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums md:w-[196px]">
                          {formatLogTimestamp(log.Timestamp, timestampTimezone)}
                        </span>

                        <span
                          className={cn(
                            'w-fit md:w-[74px] text-center text-[9.5px] px-1.5 py-0.5 font-semibold tracking-wide rounded border shrink-0',
                            sev.chip
                          )}
                        >
                          {sev.label}
                        </span>

                        <span
                          title={log.LogStreamName || ''}
                          className="hidden xl:block w-[128px] shrink-0 truncate font-mono text-[10.5px] text-subtle"
                        >
                          {shortStreamName(log.LogStreamName)}
                        </span>

                        <div className={cn('min-w-0 flex-1 font-mono text-[11.5px]', isExpanded ? 'overflow-x-auto log-scroll' : 'overflow-hidden')}>
                          <span className={cn('block pr-1', sev.row, isExpanded ? 'whitespace-nowrap' : 'truncate')}>
                            <HighlightMatch text={log.Message} query={searchTerm} />
                          </span>
                        </div>

                        <div className="flex items-center justify-end gap-1 shrink-0 md:w-[138px]">
                          {payloadInfo.badge && (
                            <span
                              className={cn(
                                'rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold whitespace-nowrap',
                                payloadInfo.badge.startsWith('cURL')
                                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  : 'border-cyan-500/25 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
                              )}
                            >
                              {payloadInfo.badge}
                            </span>
                          )}

                          {quickCurl && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  aria-label="Quick copy cURL"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    quickCurl();
                                  }}
                                  className={cn(
                                    'inline-flex h-6 w-6 items-center justify-center rounded border border-transparent text-subtle transition-all hover:border-border hover:bg-card hover:text-foreground',
                                    copiedKey === `${rowKey}-qcurl`
                                      ? 'opacity-100 text-emerald-500'
                                      : 'opacity-100 md:opacity-0 md:group-hover:opacity-100'
                                  )}
                                >
                                  {copiedKey === `${rowKey}-qcurl` ? <Check size={11} /> : <Code2 size={11} />}
                                </button>
                              </TooltipTrigger>
                              <TooltipContent>Quick copy cURL</TooltipContent>
                            </Tooltip>
                          )}

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                aria-label="Copy message"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopy(log.Message, `${rowKey}-quick`);
                                }}
                                className={cn(
                                  'inline-flex h-6 w-6 items-center justify-center rounded border border-transparent text-subtle transition-all hover:border-border hover:bg-card hover:text-foreground',
                                  copiedKey === `${rowKey}-quick`
                                    ? 'opacity-100 text-emerald-500'
                                    : 'opacity-100 md:opacity-0 md:group-hover:opacity-100'
                                )}
                              >
                                {copiedKey === `${rowKey}-quick` ? <Check size={11} /> : <Copy size={11} />}
                              </button>
                            </TooltipTrigger>
                            <TooltipContent>Copy raw</TooltipContent>
                          </Tooltip>

                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                aria-label="Open in inspector"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectedLog(log);
                                }}
                                className={cn(
                                  'inline-flex h-6 w-6 items-center justify-center rounded border border-transparent text-subtle transition-all hover:border-border hover:bg-card hover:text-foreground',
                                  isInspected
                                    ? 'opacity-100 text-[var(--brand-accent-text)] border-[var(--brand-accent-border)] bg-[var(--brand-accent-soft)]'
                                    : 'opacity-100 md:opacity-0 md:group-hover:opacity-100'
                                )}
                              >
                                <Maximize2 size={10.5} />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent>Inspect in drawer</TooltipContent>
                          </Tooltip>

                          <span className="inline-flex h-5 w-4 items-center justify-center text-subtle">
                            {isExpanded ? (
                              <ChevronUp size={13} className="text-[var(--brand-accent-text)]" />
                            ) : (
                              <ChevronDown size={13} />
                            )}
                          </span>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-border/80 bg-card/90 px-3.5 pb-3.5 pt-2.5 flex flex-col gap-2.5 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto log-scroll">
                              <span className="shrink-0 font-medium">Stream:</span>
                              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--brand-accent-text)] whitespace-nowrap">
                                {log.LogStreamName || '—'}
                              </code>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <CopyActionButton
                                label="Copy raw"
                                text={log.Message}
                                copyKey={`${rowKey}-raw`}
                                activeKey={copiedKey}
                                onCopy={handleCopy}
                              />
                              {jsonPayload && (
                                <CopyActionButton
                                  label="Copy JSON"
                                  text={jsonPayload}
                                  copyKey={`${rowKey}-json`}
                                  activeKey={copiedKey}
                                  onCopy={handleCopy}
                                />
                              )}
                              <Button
                                variant="selected"
                                size="xs"
                                onClick={() => setInspectedLog(log)}
                              >
                                <Maximize2 size={10.5} />
                                {parsedRequest ? 'Open cURL Studio' : 'Open drawer'}
                              </Button>
                            </div>
                          </div>

                          {parsedRequest ? (
                            <CurlBuilder
                              key={`${rowKey}-curl`}
                              parsed={parsedRequest}
                              copiedKey={copiedKey}
                              onCopy={handleCopy}
                              compact
                            />
                          ) : jsonPayload ? (
                            <CodeHighlight
                              code={jsonPayload}
                              language="json"
                              className="max-h-[360px]"
                            />
                          ) : (
                            <pre className="max-h-[340px] overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-[11.5px] leading-relaxed text-foreground log-scroll whitespace-pre-wrap break-all">
                              {log.Message}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {hasMore && (
                <div ref={sentinelRef} className="flex flex-col items-center justify-center gap-2 border-t border-border py-3">
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={isLoadingMore}
                    onClick={loadMoreLogs}
                  >
                    {isLoadingMore && <RefreshCw size={12} className="animate-spin" />}
                    {isLoadingMore ? 'Loading more logs…' : 'Load more logs'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Slide-over inspector drawer with full cURL Builder */}
      <LogInspectorSheet
        log={inspectedLog}
        open={Boolean(inspectedLog)}
        onOpenChange={(open) => {
          if (!open) setInspectedLog(null);
        }}
        logGroup={logGroup}
        darkMode={darkMode}
        copiedKey={copiedKey}
        onCopy={handleCopy}
      />
    </div>
  );
}
