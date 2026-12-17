import { useState } from 'react';

// Copies text and remembers which key was copied for ~1.5s so buttons can
// flip to a "Copied" state.
export function useCopyToClipboard(resetMs = 1500) {
  const [copiedKey, setCopiedKey] = useState(null);

  const handleCopy = (text, key) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), resetMs);
    });
  };

  return [copiedKey, handleCopy];
}
