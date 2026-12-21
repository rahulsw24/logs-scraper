import { useCallback, useEffect, useRef, useState } from 'react';

// Copies text and remembers which key was copied for ~1.6s so buttons can
// smoothly flip to a "Copied" state. Cleans up pending timers on rapid clicks
// and unmount.
export function useCopyToClipboard(resetMs = 1600) {
  const [copiedKey, setCopiedKey] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const handleCopy = useCallback((text, key, onDone) => {
    const value = String(text ?? '');
    const finish = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setCopiedKey(key);
      timerRef.current = setTimeout(() => setCopiedKey(null), resetMs);
      if (typeof onDone === 'function') onDone(true);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).then(finish).catch(() => {
        if (typeof onDone === 'function') onDone(false);
      });
      return;
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      finish();
    } catch {
      if (typeof onDone === 'function') onDone(false);
    }
  }, [resetMs]);

  return [copiedKey, handleCopy];
}
