export function severityMeta(message, logGroup = 'log') {
  const text = message || '';
  const lowerText = text.toLowerCase();
  const hasExplicitFailureSignal =
    /\bstatus 4\d\b/.test(lowerText) ||
    /\bstatus 5\d\b/.test(lowerText) ||
    /\btraceback\b/.test(lowerText) ||
    /\bexception\b/.test(lowerText) ||
    /\bfailed\b/.test(lowerText) ||
    /\bfatal\b/.test(lowerText);

  const hasErrorPrefix = /^error\b/i.test(text) && !/\[info\]/i.test(text);

  if (hasExplicitFailureSignal || hasErrorPrefix) {
    return { key: 'error', label: 'ERROR', color: '#f43f5e' };
  }
  if (/Data at source/i.test(text)) {
    return { key: 'source_data', label: 'SOURCE', color: '#06b6d4' };
  }
  if (/updated_data/i.test(text)) {
    return { key: 'updated_data', label: 'UPDATED', color: '#a855f7' };
  }
  if (/make request Kwargs/i.test(text)) {
    return { key: 'request_kwargs', label: 'KWARGS', color: '#3b82f6' };
  }
  if (/request args/i.test(text)) {
    return { key: 'request_args', label: 'REQ ARGS', color: '#10b981' };
  }
  if (text.startsWith('START') || text.startsWith('INIT_START')) {
    return { key: 'start', label: 'START', color: '#f59e0b' };
  }
  if (text.startsWith('REPORT') || text.startsWith('END')) {
    return { key: 'metric', label: 'METRIC', color: '#6366f1' };
  }
  return {
    key: 'info',
    label: (logGroup || 'INFO').split('/').pop().slice(0, 12).toUpperCase(),
    color: '#71717a',
  };
}

export function severityFor(message, logGroup, darkMode) {
  const meta = severityMeta(message, logGroup);
  const styles = {
    error: {
      rail: 'bg-rose-500',
      dot: 'bg-rose-500',
      chip: darkMode
        ? 'bg-rose-500/12 text-rose-300 border-rose-500/25'
        : 'bg-rose-50 text-rose-700 border-rose-200/80',
      row: darkMode ? 'text-rose-100/95' : 'text-rose-900',
    },
    source_data: {
      rail: 'bg-cyan-500',
      dot: 'bg-cyan-500',
      chip: darkMode
        ? 'bg-cyan-500/12 text-cyan-300 border-cyan-500/25'
        : 'bg-cyan-50 text-cyan-700 border-cyan-200/80',
      row: darkMode ? 'text-zinc-200' : 'text-zinc-800',
    },
    updated_data: {
      rail: 'bg-purple-500',
      dot: 'bg-purple-500',
      chip: darkMode
        ? 'bg-purple-500/12 text-purple-300 border-purple-500/25'
        : 'bg-purple-50 text-purple-700 border-purple-200/80',
      row: darkMode ? 'text-zinc-200' : 'text-zinc-800',
    },
    request_kwargs: {
      rail: 'bg-blue-500',
      dot: 'bg-blue-500',
      chip: darkMode
        ? 'bg-blue-500/12 text-blue-300 border-blue-500/25'
        : 'bg-blue-50 text-blue-700 border-blue-200/80',
      row: darkMode ? 'text-zinc-200' : 'text-zinc-800',
    },
    request_args: {
      rail: 'bg-emerald-500',
      dot: 'bg-emerald-500',
      chip: darkMode
        ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      row: darkMode ? 'text-zinc-200' : 'text-zinc-800',
    },
    start: {
      rail: 'bg-amber-500',
      dot: 'bg-amber-500',
      chip: darkMode
        ? 'bg-amber-500/12 text-amber-300 border-amber-500/25'
        : 'bg-amber-50 text-amber-700 border-amber-200/80',
      row: darkMode ? 'text-zinc-200' : 'text-zinc-800',
    },
    metric: {
      rail: 'bg-indigo-500',
      dot: 'bg-indigo-500',
      chip: darkMode
        ? 'bg-indigo-500/12 text-indigo-300 border-indigo-500/25'
        : 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
      row: darkMode ? 'text-zinc-300' : 'text-zinc-700',
    },
    info: {
      rail: darkMode ? 'bg-zinc-700' : 'bg-zinc-300',
      dot: darkMode ? 'bg-zinc-500' : 'bg-zinc-400',
      chip: darkMode
        ? 'bg-zinc-800/80 text-zinc-300 border-zinc-700/80'
        : 'bg-zinc-100 text-zinc-600 border-zinc-200',
      row: darkMode ? 'text-zinc-300' : 'text-zinc-700',
    },
  };

  return {
    ...meta,
    ...styles[meta.key],
  };
}

export function methodBadgeClasses(method, darkMode) {
  const m = String(method || '').toUpperCase();
  if (m === 'GET') {
    return darkMode
      ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
  }
  if (m === 'PUT' || m === 'PATCH') {
    return darkMode
      ? 'bg-amber-500/12 text-amber-300 border-amber-500/25'
      : 'bg-amber-50 text-amber-700 border-amber-200/80';
  }
  if (m === 'DELETE') {
    return darkMode
      ? 'bg-rose-500/12 text-rose-300 border-rose-500/25'
      : 'bg-rose-50 text-rose-700 border-rose-200/80';
  }
  return darkMode
    ? 'bg-sky-500/12 text-sky-300 border-sky-500/25'
    : 'bg-sky-50 text-sky-700 border-sky-200/80';
}
