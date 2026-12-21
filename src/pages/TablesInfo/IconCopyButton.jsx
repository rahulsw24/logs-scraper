import { Copy, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function IconCopyButton({ text, copyKey, copiedKey, onCopy, className = '', size = 'md' }) {
  const copied = copiedKey === copyKey;
  const dims = size === 'sm' ? 'h-6 w-6' : 'h-7 w-7';
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onCopy(String(text ?? ''), copyKey);
      }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md border transition-colors',
        dims,
        copied
          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
          : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
        className
      )}
      title={copied ? 'Copied' : 'Copy'}
      aria-label={`Copy ${text}`}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}
