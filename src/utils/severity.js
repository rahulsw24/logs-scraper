export function severityFor(message, logGroup, darkMode) {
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
    return {
      label: 'ERROR',
      rail: 'bg-rose-500',
      chip: darkMode
        ? 'bg-rose-500/10 text-rose-300 border-rose-500/30'
        : 'bg-rose-50 text-rose-700 border-rose-200',
      row: darkMode ? 'text-rose-200' : 'text-rose-800',
    };
  }
  // These four message shapes show up across every lambda/log group
  // (source, webapi_handler, konect, and anything added to LOG_GROUPS
  // later), so the detection here is intentionally keyed off the message
  // text rather than the log group name.
  if (/Data at source/i.test(text)) {
    return {
      label: 'SOURCE DATA',
      rail: 'bg-cyan-400',
      chip: darkMode
        ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
        : 'bg-cyan-50 text-cyan-700 border-cyan-200',
      row: darkMode ? 'text-cyan-100' : 'text-cyan-900',
    };
  }
  if (/updated_data/i.test(text)) {
    return {
      label: 'UPDATED DATA',
      rail: 'bg-fuchsia-400',
      chip: darkMode
        ? 'bg-fuchsia-500/10 text-fuchsia-300 border-fuchsia-500/30'
        : 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
      row: darkMode ? 'text-fuchsia-100' : 'text-fuchsia-900',
    };
  }
  if (/make request Kwargs/i.test(text)) {
    return {
      label: 'REQUEST KWARGS',
      rail: 'bg-blue-400',
      chip: darkMode
        ? 'bg-blue-500/10 text-blue-300 border-blue-500/30'
        : 'bg-blue-50 text-blue-700 border-blue-200',
      row: darkMode ? 'text-blue-100' : 'text-blue-900',
    };
  }
  if (/request args/i.test(text)) {
    return {
      label: 'REQUEST ARGS',
      rail: 'bg-lime-400',
      chip: darkMode
        ? 'bg-lime-500/10 text-lime-300 border-lime-500/30'
        : 'bg-lime-50 text-lime-700 border-lime-200',
      row: darkMode ? 'text-lime-100' : 'text-lime-900',
    };
  }
  if (text.startsWith('START') || text.startsWith('INIT_START')) {
    return {
      label: 'START',
      rail: 'bg-amber-400',
      chip: darkMode
        ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
        : 'bg-amber-50 text-amber-700 border-amber-200',
      row: darkMode ? 'text-amber-100' : 'text-amber-900',
    };
  }
  if (text.startsWith('REPORT') || text.startsWith('END')) {
    return {
      label: 'METRIC',
      rail: 'bg-indigo-400',
      chip: darkMode
        ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30'
        : 'bg-indigo-50 text-indigo-700 border-indigo-200',
      row: darkMode ? 'text-indigo-100' : 'text-indigo-900',
    };
  }
  return {
    label: logGroup.toUpperCase(),
    rail: darkMode ? 'bg-neutral-600' : 'bg-neutral-400',
    chip: darkMode
      ? 'bg-neutral-500/10 text-neutral-300 border-neutral-500/30'
      : 'bg-neutral-100 text-neutral-700 border-neutral-300',
    row: darkMode ? 'text-neutral-200' : 'text-neutral-800',
  };
}

export function methodBadgeClasses(method, darkMode) {
  if (method === 'GET') {
    return darkMode
      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  return darkMode
    ? 'bg-sky-500/10 text-sky-300 border-sky-500/30'
    : 'bg-sky-50 text-sky-700 border-sky-200';
}
