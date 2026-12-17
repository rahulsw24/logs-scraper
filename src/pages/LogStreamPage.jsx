import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search, ChevronDown, ChevronUp, AlertTriangle, Calendar, RefreshCw, X, Circle, Database,
} from 'lucide-react';
import { PAGE_SIZE, PROJECT_ENV_CONFIG, RANGE_GROUPS, getLogGroups } from '../config/projects';
import { buildAccentPalette, gridColsClass } from '../utils/color';
import { toApiDatetime, getAbsoluteRange, formatStamp, formatLogTimestamp } from '../utils/time';
import { severityFor } from '../utils/severity';
import {
  extractDictJson, detectMessageType, buildCurlFromKwargs, buildCurlFromRequestArgs,
} from '../utils/logParsing';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import CopyActionButton from '../components/CopyActionButton';

// ===========================================================================
// Page 1 — LogStream Debugger
// ===========================================================================

export default function LogStreamPage({ darkMode, environment, setEnvironment, project, panel, panelSoft, inputCls, labelCls, mutedCls }) {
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
  const [logGroup, setLogGroup] = useState(logGroups[0].value);
  const previousLogGroupsRef = useRef(logGroups);

  const [rangeUnit, setRangeUnit] = useState('12h');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [customHoursInput, setCustomHoursInput] = useState('2');
  const [draftStart, setDraftStart] = useState('');
  const [draftEnd, setDraftEnd] = useState('');
  const [showRangePicker, setShowRangePicker] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [expandedIndex, setExpandedIndex] = useState(null);
  const [copiedKey, handleCopy] = useCopyToClipboard();
  const [timestampTimezone, setTimestampTimezone] = useState('UTC');

  const pickerRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const sentinelRef = useRef(null);
  const queryRef = useRef({ config: null, timeParams: null, logGroup: '' });
  const pagesFetchedRef = useRef(0);
  const projectEnvConfig = PROJECT_ENV_CONFIG[project] || PROJECT_ENV_CONFIG.Vendis;
  const environmentGridClass = gridColsClass(Object.keys(projectEnvConfig).length);
  const accent = buildAccentPalette(project, environment, darkMode);

  useEffect(() => {
    const previousLogGroups = previousLogGroupsRef.current;
    if (
      previousLogGroups.some((group) => group.value === logGroup) &&
      !logGroups.some((group) => group.value === logGroup)
    ) {
      setLogGroup(logGroups[0].value);
    }
    previousLogGroupsRef.current = logGroups;
  }, [logGroups, logGroup]);

  const sortLogs = (logList) => {
    return [...logList].sort((a, b) => {
      const timeA = new Date(a.Timestamp.includes('T') && !a.Timestamp.endsWith('Z') ? a.Timestamp + 'Z' : a.Timestamp).getTime();
      const timeB = new Date(b.Timestamp.includes('T') && !b.Timestamp.endsWith('Z') ? b.Timestamp + 'Z' : b.Timestamp).getTime();
      return timeA - timeB;
    });
  };

  const mergeLogs = (existingLogs, incomingLogs) => {
    const uniqueLogsMap = new Map(
      [...existingLogs, ...incomingLogs].map((log) => [`${log.Timestamp}-${log.Message}`, log])
    );
    return sortLogs(Array.from(uniqueLogsMap.values()));
  };

  useEffect(() => {
    function handleClickOutside(e) {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setShowRangePicker(false);
      }
    }
    if (showRangePicker) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showRangePicker]);

  const openRangePicker = () => {
    setDraftStart(customStart);
    setDraftEnd(customEnd);
    setShowRangePicker(true);
  };

  const applyCustomRange = () => {
    if (!draftStart || !draftEnd) return;
    setCustomStart(draftStart);
    setCustomEnd(draftEnd);
    setRangeUnit('custom');
    setShowRangePicker(false);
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
  };

  const fetchPage = async (config, timeParams, targetLogGroup, nextToken) => {
    const projectPk = config.projectPk || config.project_pk || 1720;
    let queryParams =
      `pool_id=${config.poolId}&project_pk=${projectPk}&metric=LogStream&log_group=${encodeURIComponent(targetLogGroup)}` +
      `&page_size=${PAGE_SIZE}`;

    // Apply either timePeriod OR explicit start/end datetime
    if (timeParams.timePeriod) {
      queryParams += `&timePeriod=${timeParams.timePeriod}`;
    } else if (timeParams.startDt && timeParams.endDt) {
      queryParams += `&start_datetime=${toApiDatetime(timeParams.startDt)}&end_datetime=${toApiDatetime(timeParams.endDt)}`;
    }

    if (nextToken) {
      queryParams += `&next_token=${encodeURIComponent(nextToken)}`;
    }

    const targetUrl = `${config.domain}/metrics/?${queryParams}`;

    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'authorization': 'Bearer suqMCjzdaYQLYg6HYFZxnRPgAR5NS0',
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

    let timeParams = {};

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
    setExpandedIndex(null);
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
      const firstPageLogs = sortLogs(events);
      const currentToken = streamMeta.next_token || null;

      pagesFetchedRef.current = 1;
      setPagesFetched(1);
      setLogs(firstPageLogs);
      setNextToken(currentToken);
      setHasMore(Boolean(currentToken));
      setLastFetchMeta({ pageCount: 1, total: firstPageLogs.length });
      setFetchProgress({
        pages: 1,
        events: firstPageLogs.length,
        expectedTotal: targetCount
      });
    } catch (err) {
      setError(err.message || 'An error occurred while fetching log pages.');
      setLogs([]);
    } finally {
      setLoading(false);
      setFetchProgress(null);
    }
  };

  const loadMoreLogs = async () => {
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
      const mergedLogs = mergeLogs(logs, events);

      pagesFetchedRef.current += 1;
      setPagesFetched(pagesFetchedRef.current);
      setLogs(mergedLogs);
      setNextToken(nextPageToken);
      setHasMore(Boolean(nextPageToken));
      setLastFetchMeta({ pageCount: pagesFetchedRef.current, total: mergedLogs.length });
      setFetchProgress({
        pages: pagesFetchedRef.current,
        events: mergedLogs.length,
        expectedTotal: targetCount
      });
    } catch (err) {
      setError(err.message || 'An error occurred while fetching more log pages.');
    } finally {
      setIsLoadingMore(false);
      setFetchProgress(null);
    }
  };

  const makeHumanReadable = (rawMessage) => extractDictJson(rawMessage) || rawMessage || '';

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
      {
        root: container,
        rootMargin: '120px',
        threshold: 0.1,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loading, isLoadingMore, nextToken, logs.length]);

  const filteredLogs = useMemo(
    () =>
      logs.filter((log) => {
        const hayStack = `${log.Message} ${log.Timestamp}`.toLowerCase();
        return hayStack.includes(searchTerm.toLowerCase());
      }),
    [logs, searchTerm]
  );

  const customRangeLabel =
    customStart && customEnd
      ? `${formatStamp(customStart)} → ${formatStamp(customEnd)}`
      : 'Custom range';

  return (
    <>
      <div className={`border-x border-b rounded-b-xl px-4 py-3 mb-4 flex flex-col gap-3 ${panel}`}>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Circle size={8} className={`${loading ? 'animate-pulse' : ''} fill-emerald-500 text-emerald-500`} />
              <h1 className="text-[14px] font-sans font-bold tracking-tight">LogStream Debugger</h1>
            </div>
          </div>

          {logs.length > 0 && (
            <div className="flex items-center gap-2 min-w-[220px] flex-1 max-w-sm justify-end">
              <div className="relative w-full">
                <Search size={14} className={`absolute left-2.5 top-2.5 ${mutedCls}`} />
                <input
                  className={`w-full pl-8 pr-24 py-1.5 rounded-lg outline-none text-xs border transition-colors ${inputCls}`}
                  type="text"
                  placeholder="Filter logs…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <span className={`absolute right-2 top-1.5 text-[10px] font-sans font-bold px-2 py-0.5 rounded border ${darkMode ? 'bg-neutral-900 text-neutral-300 border-neutral-800' : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                  }`}>
                  {filteredLogs.length} / {logs.length.toLocaleString()}
                </span>
              </div>
            </div>
          )}

          <div className={`flex items-center rounded-lg border p-0.5 ${darkMode ? 'border-neutral-800 bg-neutral-950' : 'border-neutral-200 bg-neutral-100'}`}>
            {['UTC', 'IST'].map((timezone) => (
              <button
                key={timezone}
                type="button"
                onClick={() => setTimestampTimezone(timezone)}
                className="px-2 py-1 rounded-md text-[10px] font-sans font-bold transition-colors"
                style={timestampTimezone === timezone
                  ? { backgroundColor: accent.btn, color: '#ffffff' }
                  : { color: darkMode ? '#a3a3a3' : '#6b7280' }}
                aria-pressed={timestampTimezone === timezone}
              >
                {timezone}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_1fr_1.6fr_auto] gap-3 items-end">
          {/* Environment */}
          <div className="flex flex-col gap-1.5">
            <label className={`text-[12px] font-sans font-bold tracking-wider uppercase ${labelCls}`}>
              Target environment
            </label>
            <div className={`grid ${environmentGridClass} p-1 rounded-lg border text-center text-[13px] font-sans font-bold ${darkMode ? 'bg-neutral-950 border-neutral-800' : 'bg-neutral-100 border-neutral-200'
              }`}>
              {Object.keys(projectEnvConfig).map((key) => (
                <button
                  key={key}
                  onClick={() => setEnvironment(key)}
                  className="py-1 rounded-md transition-all"
                  style={environment === key
                    ? {
                        backgroundColor: accent.btn,
                        color: '#ffffff',
                      }
                    : {
                        color: darkMode ? '#8b5cf6' : '#6b7280',
                      }}
                >
                  {projectEnvConfig[key].label.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Lambda target */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label className={`text-[12px] font-sans font-bold tracking-wider uppercase ${labelCls}`}>
                Lambda target
              </label>
              <span className={`text-[10px] font-sans uppercase tracking-wider ${mutedCls}`}>
                Presets or custom
              </span>
            </div>
            <div className={`flex flex-wrap gap-1 p-1 rounded-lg border ${darkMode ? 'bg-neutral-950 border-neutral-800' : 'bg-neutral-100 border-neutral-200'
              }`}>
              {logGroups.map((group) => (
                <button
                  key={group.value}
                  onClick={() => setLogGroup(group.value)}
                  type="button"
                  aria-pressed={logGroup === group.value}
                  className="px-2.5 py-1 rounded-md text-[12px] font-sans font-bold transition-all"
                  style={logGroup === group.value
                    ? {
                        backgroundColor: accent.btn,
                        color: '#ffffff',
                      }
                    : {
                        color: darkMode ? '#8b5cf6' : '#6b7280',
                      }}
                >
                  {group.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Database size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
              <input
                type="text"
                aria-label="Custom Lambda target"
                value={logGroup}
                onChange={(event) => setLogGroup(event.target.value)}
                placeholder="Enter a Lambda or CloudWatch log group"
                className={`w-full rounded-lg border py-2 pl-9 pr-3 text-sm outline-none transition-colors focus:ring-2 ${inputCls}`}
                style={{ '--tw-ring-color': `${accent.btn}66` }}
              />
            </div>
          </div>

          {/* Time range */}
          <div className="flex flex-col gap-1.5 relative" ref={pickerRef}>
            <label className={`text-[12px] font-sans font-bold tracking-wider uppercase flex items-center gap-1.5 ${labelCls}`}>
              Time range <span className="opacity-70 normal-case font-normal">(UTC)</span>
            </label>
            <div className={`flex items-center gap-1 flex-wrap p-1 rounded-lg border ${darkMode ? 'bg-neutral-950 border-neutral-800' : 'bg-neutral-100 border-neutral-200'
              }`}>
              {RANGE_GROUPS.map((group, gi) => (
                <React.Fragment key={group.label}>
                  {gi > 0 && <div className={`w-px h-6 mx-1.5 ${darkMode ? 'bg-neutral-800' : 'bg-neutral-300'}`} />}
                  <span className={`text-[10px] font-sans font-bold uppercase tracking-wider pr-1 ${mutedCls}`}>
                    {group.label}
                  </span>
                  {group.options.map((preset) => (
                    <button
                      key={preset.value}
                      onClick={() => setRangeUnit(preset.value)}
                      className="px-2 h-6 rounded-md text-[13px] font-sans font-bold transition-colors"
                      style={rangeUnit === preset.value
                        ? {
                            backgroundColor: accent.btn,
                            color: '#ffffff',
                          }
                        : {
                            color: darkMode ? '#a3a3a3' : '#6b7280',
                          }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </React.Fragment>
              ))}

              <div className={`w-px h-6 mx-1.5 ${darkMode ? 'bg-neutral-800' : 'bg-neutral-300'}`} />

              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={customHoursInput}
                  onChange={(e) => setCustomHoursInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      applyCustomHours();
                    }
                  }}
                  className={`w-16 px-2 py-1 rounded-md outline-none text-[12px] border ${inputCls}`}
                  placeholder="hrs"
                  aria-label="Custom hours"
                />
                <button
                  onClick={applyCustomHours}
                  className="px-2 h-6 rounded-md text-[11px] font-sans font-bold transition-colors"
                  style={{
                    backgroundColor: accent.btn,
                    color: '#ffffff',
                  }}
                >
                  Apply
                </button>
              </div>

              <button
                onClick={openRangePicker}
                className="flex items-center gap-1 px-2 h-6 rounded-md text-[13px] font-sans font-bold transition-colors"
                style={rangeUnit === 'custom'
                  ? {
                      backgroundColor: accent.btn,
                      color: '#ffffff',
                    }
                  : {
                      color: darkMode ? '#a3a3a3' : '#6b7280',
                    }}
              >
                <Calendar size={12} />
                {customRangeLabel}
              </button>
            </div>

            {showRangePicker && (
              <div className={`absolute z-20 top-full mt-2 right-0 w-72 rounded-xl border shadow-xl p-4 flex flex-col gap-3 ${panel}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-sans font-bold uppercase tracking-wide">Custom range (UTC)</span>
                  <button onClick={() => setShowRangePicker(false)} className={mutedCls}>
                    <X size={14} />
                  </button>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className={`text-[11px] font-sans ${labelCls}`}>Start</label>
                  <input
                    type="datetime-local"
                    step="1"
                    value={draftStart}
                    onChange={(e) => setDraftStart(e.target.value)}
                    className={`p-2 rounded-lg outline-none text-sm border ${inputCls} ${darkMode ? '[color-scheme:dark]' : '[color-scheme:light]'}`}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className={`text-[11px] font-sans ${labelCls}`}>End</label>
                  <input
                    type="datetime-local"
                    step="1"
                    value={draftEnd}
                    onChange={(e) => setDraftEnd(e.target.value)}
                    className={`p-2 rounded-lg outline-none text-sm border ${inputCls} ${darkMode ? '[color-scheme:dark]' : '[color-scheme:light]'}`}
                  />
                </div>
                <div className="flex justify-between gap-2 pt-1">
                  <button
                    onClick={clearCustomRange}
                    className={`text-xs font-sans font-bold px-3 py-1.5 rounded-lg border ${darkMode ? 'border-neutral-800 text-neutral-400 hover:bg-neutral-800' : 'border-neutral-200 text-neutral-500 hover:bg-neutral-100'
                      }`}
                  >
                    Clear
                  </button>
                  <button
                    onClick={applyCustomRange}
                    disabled={!draftStart || !draftEnd}
                    className="text-xs font-sans font-bold px-3 py-1.5 rounded-lg text-white transition-colors disabled:opacity-40"
                    style={{
                      backgroundColor: accent.btn,
                    }}
                  >
                    Apply range
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-end justify-end">
            <button
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-sans font-bold text-[12px] text-white transition-all active:scale-95 w-full sm:w-auto min-w-[150px] disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: accent.btn,
              }}
              onClick={fetchLogsDirectly}
              disabled={loading}
            >
              {loading ? <RefreshCw size={14} className="animate-spin" /> : null}
              {loading
                ? (fetchProgress && fetchProgress.expectedTotal > 0
                  ? `Fetched ${fetchProgress.events} / ${fetchProgress.expectedTotal} events…`
                  : (fetchProgress ? `Fetched ${fetchProgress.events} events (${fetchProgress.pages} pages)…` : 'Fetching…'))
                : `Fetch logs`}
            </button>
          </div>
        </div>

        {loading && (
          <div className={`h-1 w-full rounded-full overflow-hidden ${darkMode ? 'bg-neutral-800' : 'bg-neutral-200'}`}>
            <div
              className={`h-full transition-all duration-200 ${(!fetchProgress || !fetchProgress.expectedTotal) ? 'animate-pulse' : ''}`}
              style={{
                backgroundColor: accent.bar,
                width: (fetchProgress && fetchProgress.expectedTotal > 0)
                  ? `${Math.min(100, (fetchProgress.events / fetchProgress.expectedTotal) * 100)}%`
                  : '100%'
              }}
            />
          </div>
        )}

        {!loading && lastFetchMeta && (
          <div className={`text-[10px] font-sans text-right ${mutedCls}`}>
            Loaded {lastFetchMeta.total.toLocaleString()} event{lastFetchMeta.total !== 1 ? 's' : ''} across{' '}
            {pagesFetched} page{pagesFetched !== 1 ? 's' : ''}
          </div>
        )}
      </div>

      {error && (
        <div className={`p-4 rounded-xl mb-6 text-sm flex gap-3 border ${darkMode ? 'bg-rose-500/10 text-rose-300 border-rose-500/20' : 'bg-rose-50 text-rose-700 border-rose-200'
          }`}>
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div>
            <strong className="font-sans">Request failed.</strong> {error}
          </div>
        </div>
      )}

      {/* Log stream panel */}
      <div ref={scrollContainerRef} className={`border rounded-xl overflow-y-auto max-h-[640px] shadow-xl ${panel}`}>
        {filteredLogs.length === 0 ? (
          <div className={`p-16 text-center text-sm font-sans ${mutedCls}`}>
            {loading ? 'Connecting to remote cluster…' : 'Terminal ready. Run a query to see log entries here.'}
          </div>
        ) : (
          <div className={`divide-y ${darkMode ? 'divide-neutral-800' : 'divide-neutral-200'}`}>
            {filteredLogs.map((log, index) => {
              const isExpanded = expandedIndex === index;
              const sev = severityFor(log.Message, logGroup, darkMode);
              const readable = makeHumanReadable(log.Message);
              const msgType = detectMessageType(log.Message);
              const jsonPayload =
                (msgType === 'data_at_source' || msgType === 'updated_data')
                  ? extractDictJson(log.Message)
                  : null;
              const curlPayload =
                msgType === 'request_kwargs' ? buildCurlFromKwargs(log.Message)
                  : msgType === 'request_args' ? buildCurlFromRequestArgs(log.Message)
                    : null;

              return (
                <div key={`${log.Timestamp}-${log.Message}-${index}`} className="flex">
                  <div className={`w-1 shrink-0 ${sev.rail}`} />
                  <div className={`flex-1 min-w-0 transition-colors ${isExpanded ? panelSoft : ''}`}>
                    <div
                      onClick={() => setExpandedIndex(isExpanded ? null : index)}
                      className="flex flex-col md:flex-row md:items-center gap-3 p-3 text-xs cursor-pointer min-w-0 select-none"
                    >
                      <span className={`whitespace-nowrap md:w-52 shrink-0 ${mutedCls}`}>
                        {formatLogTimestamp(log.Timestamp, timestampTimezone)}
                      </span>
                      <span className={`w-20 text-center text-[10px] px-1.5 py-0.5 font-sans font-bold rounded border shrink-0 ${sev.chip}`}>
                        {sev.label}
                      </span>
                      <div className={`flex-1 min-w-0 ${isExpanded ? 'overflow-x-auto log-scroll' : 'overflow-hidden'}`}>
                        <span className={`block pr-2 ${sev.row} ${isExpanded ? 'whitespace-nowrap' : 'truncate'}`}>{log.Message}</span>
                      </div>
                      <div className="shrink-0">
                        {isExpanded ? (
                          <ChevronUp size={14} style={{ color: accent.text }} />
                        ) : (
                          <ChevronDown size={14} className={mutedCls} />
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className={`px-4 pb-4 pt-1 border-t flex flex-col gap-3 min-w-0 ${darkMode ? 'border-neutral-800' : 'border-neutral-200'}`}>
                        <div className={`flex justify-between items-center gap-3 text-[11px] min-w-0 ${mutedCls}`}>
                          <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto log-scroll">
                            <span className="font-sans shrink-0">Log stream:</span>
                            <code
                              className={`px-1 py-0.5 rounded whitespace-nowrap ${darkMode ? 'bg-neutral-800' : 'bg-neutral-100'}`}
                              style={{ color: accent.text }}
                            >
                              {log.LogStreamName || '—'}
                            </code>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
                            <CopyActionButton
                              label="Copy raw"
                              text={log.Message}
                              copyKey={`${index}-raw`}
                              activeKey={copiedKey}
                              onCopy={handleCopy}
                              darkMode={darkMode}
                            />
                            {jsonPayload && (
                              <CopyActionButton
                                label="Copy JSON"
                                text={jsonPayload}
                                copyKey={`${index}-json`}
                                activeKey={copiedKey}
                                onCopy={handleCopy}
                                darkMode={darkMode}
                              />
                            )}
                            {msgType === 'request_args' && curlPayload && (
                              <CopyActionButton
                                label="Copy cURL"
                                text={curlPayload}
                                copyKey={`${index}-curl`}
                                activeKey={copiedKey}
                                onCopy={handleCopy}
                                darkMode={darkMode}
                              />
                            )}
                          </div>
                        </div>
                        <pre className={`p-4 rounded-lg text-xs overflow-x-auto whitespace-pre-wrap break-all leading-relaxed max-h-[420px] overflow-y-auto border log-scroll ${darkMode ? 'bg-neutral-950 border-neutral-800 text-neutral-200' : 'bg-neutral-50 border-neutral-200 text-neutral-800'
                          }`}>
                          {readable}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {hasMore && (
              <div ref={sentinelRef} className="py-3 text-center text-[11px] font-sans font-bold uppercase tracking-[0.24em]">
                {isLoadingMore ? 'Loading more logs…' : 'Scroll to load more logs'}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
