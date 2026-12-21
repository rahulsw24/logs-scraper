// Generate UTC timestamps to match backend
export function toApiDatetime(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

// Force custom inputs to be parsed strictly as UTC by appending 'Z'
export function getAbsoluteRange(customStart, customEnd) {
  if (!customStart || !customEnd) return null;
  return { start: new Date(customStart + 'Z'), end: new Date(customEnd + 'Z') };
}

export function formatStamp(val) {
  if (!val) return '';
  try {
    const tzVal = val.includes('T') && !val.endsWith('Z') ? val + 'Z' : val;
    const d = new Date(tzVal);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleString(undefined, {
      timeZone: 'UTC',
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
    });
  } catch {
    return val;
  }
}

export function formatLogTimestamp(val, timezone = 'UTC', includeTimezone = true) {
  if (!val) return '';

  const rawValue = String(val);
  const numericTimestamp = typeof val === 'number' ? val : null;
  let d;

  if (numericTimestamp !== null) {
    d = new Date(numericTimestamp);
  } else {
    const hasExplicitOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(rawValue);
    const normalizedValue = rawValue.includes('T') ? rawValue : rawValue.replace(/\s/, 'T');
    const tzVal = normalizedValue.includes('T') && !hasExplicitOffset ? `${normalizedValue}Z` : normalizedValue;
    d = new Date(tzVal);
  }

  if (Number.isNaN(d.getTime())) return rawValue;

  const sourceFraction = rawValue.match(/[T\s]\d{2}:?\d{2}:?\d{2}[.,](\d+)/)?.[1];
  const shouldShowMilliseconds =
    sourceFraction !== undefined || (numericTimestamp !== null && d.getUTCMilliseconds() !== 0);
  const milliseconds = sourceFraction
    ? sourceFraction.padEnd(3, '0').slice(0, 3)
    : d.getUTCMilliseconds().toString().padStart(3, '0');

  const displayedDate = timezone === 'IST'
    ? new Date(d.getTime() + (5 * 60 + 30) * 60 * 1000)
    : d;
  const pad = (value) => String(value).padStart(2, '0');
  const year = displayedDate.getUTCFullYear();
  const month = displayedDate.getUTCMonth() + 1;
  const day = displayedDate.getUTCDate();
  const hour = displayedDate.getUTCHours();
  const minute = displayedDate.getUTCMinutes();
  const second = displayedDate.getUTCSeconds();

  return `${year}-${pad(month)}-${pad(day)} ${pad(hour)}:${pad(minute)}:${pad(second)}${shouldShowMilliseconds ? `.${milliseconds}` : ''}${includeTimezone ? ` ${timezone}` : ''}`;
}
