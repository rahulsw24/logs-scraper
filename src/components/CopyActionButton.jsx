import { Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default function CopyActionButton({ label, text, copyKey, activeKey, onCopy, size = 'xs', className }) {
  const copied = activeKey === copyKey;
  return (
    <Button
      variant="outline"
      size={size}
      onClick={(event) => {
        event.stopPropagation();
        onCopy(text, copyKey);
      }}
      className={cn(
        'shrink-0 font-medium',
        copied && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300',
        className
      )}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      <span>{copied ? 'Copied' : label}</span>
    </Button>
  );
}
