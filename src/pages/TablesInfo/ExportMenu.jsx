import { Download, ChevronDown, X, FileCode2, FileJson, FileSpreadsheet, Workflow } from 'lucide-react';
import { EXPORT_FORMATS } from '@/utils/schemaExport';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const FORMAT_ICONS = {
  sql: FileCode2,
  dbml: Workflow,
  json: FileJson,
  csv: FileSpreadsheet,
};

export default function ExportMenu({ tableCount, exportState, onExport, onCancel }) {
  if (exportState) {
    const pct = exportState.total ? Math.round((exportState.done / exportState.total) * 100) : 0;
    return (
      <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs surface-shadow">
        <div className="flex min-w-[155px] flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              Exporting {exportState.format.toUpperCase()}
            </span>
            <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
              {exportState.done}/{exportState.total}
            </span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full transition-all duration-200 rounded-full"
              style={{ width: `${pct}%`, backgroundColor: 'var(--brand-accent)' }}
            />
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onCancel}
          aria-label="Cancel export"
          title="Cancel export"
        >
          <X size={13} />
        </Button>
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={tableCount === 0} className="bg-card">
          <Download size={13} />
          <span>Export schema</span>
          <ChevronDown size={12} className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="normal-case tracking-normal font-normal text-[11px] text-muted-foreground py-2">
          Exports all <strong className="font-semibold text-foreground">{tableCount}</strong> tables with every field. Missing metadata is fetched automatically.
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {EXPORT_FORMATS.map((fmt) => {
          const Icon = FORMAT_ICONS[fmt.value] || FileCode2;
          return (
            <DropdownMenuItem key={fmt.value} onSelect={() => onExport(fmt.value)}>
              <Icon size={14} className="text-[var(--brand-accent-text)] shrink-0" />
              <span className="flex-1 text-xs font-medium">{fmt.label}</span>
              <span className="font-mono text-[10px] text-subtle">.{fmt.ext}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
