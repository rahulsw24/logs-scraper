import { Copy, Check } from 'lucide-react';

export default function IconCopyButton({ text, copyKey, copiedKey, onCopy, darkMode, className = '', size = 'md' }) {
  const copied = copiedKey === copyKey;
  const dims = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onCopy(String(text ?? ''), copyKey);
      }}
      className={`inline-flex ${dims} shrink-0 items-center justify-center rounded-md border transition-colors ${copied
        ? 'border-emerald-500/50 text-emerald-500'
        : darkMode
          ? 'border-neutral-800 bg-neutral-950 text-neutral-400 hover:border-neutral-600 hover:text-neutral-100'
          : 'border-neutral-200 bg-white text-neutral-500 hover:border-neutral-400 hover:text-neutral-900'
        } ${className}`}
      title={copied ? 'Copied' : 'Copy'}
      aria-label={`Copy ${text}`}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}
