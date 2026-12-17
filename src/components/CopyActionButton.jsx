import { Copy, Check } from 'lucide-react';

export default function CopyActionButton({ label, text, copyKey, activeKey, onCopy, darkMode }) {
  const copied = activeKey === copyKey;
  return (
    <button
      onClick={() => onCopy(text, copyKey)}
      className={`flex items-center gap-1 font-sans font-bold px-2 py-1 rounded border transition-colors shrink-0 ${darkMode ? 'border-neutral-800 hover:bg-neutral-800' : 'border-neutral-200 hover:bg-neutral-100'
        }`}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {copied ? 'Copied' : label}
    </button>
  );
}
