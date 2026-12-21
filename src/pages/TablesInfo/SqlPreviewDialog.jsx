import { Download, FileCode2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import CopyActionButton from '@/components/CopyActionButton';
import { downloadTextFile } from '@/utils/schemaExport';
import { toast } from 'sonner';

export default function SqlPreviewDialog({
  open,
  onOpenChange,
  table,
  sqlContent,
  copiedKey,
  onCopy,
}) {
  if (!table) return null;

  const handleDownload = () => {
    const filename = `${String(table.table_name || 'table').toLowerCase().replace(/[^a-z0-9_]+/g, '_')}.sql`;
    downloadTextFile(filename, sqlContent, 'application/sql');
    toast.success(`Downloaded ${filename}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--brand-accent-soft)] text-[var(--brand-accent-text)]">
              <FileCode2 size={13} />
            </span>
            <DialogTitle className="font-mono text-sm">{table.table_name} — DDL</DialogTitle>
          </div>
          <DialogDescription>
            Generated PostgreSQL-compatible CREATE TABLE statement from live schema metadata.
          </DialogDescription>
        </DialogHeader>

        <div className="p-5">
          <pre className="max-h-[55vh] overflow-auto rounded-xl border border-border bg-background p-4 font-mono text-xs leading-relaxed text-foreground log-scroll">
            {sqlContent}
          </pre>
        </div>

        <DialogFooter>
          <CopyActionButton
            label="Copy SQL"
            text={sqlContent}
            copyKey={`modal-sql-${table.pk}`}
            activeKey={copiedKey}
            onCopy={onCopy}
            size="sm"
          />
          <Button variant="brand" size="sm" onClick={handleDownload}>
            <Download size={13} />
            Download .sql
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
