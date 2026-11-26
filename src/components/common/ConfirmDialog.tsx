import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'danger',
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => Promise<void> | void;
}) {
  const [working, setWorking] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => (!working ? onOpenChange(next) : undefined)}>
      <DialogContent className="max-w-[440px]">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span
              className={
                tone === 'danger'
                  ? 'flex h-8 w-8 items-center justify-center rounded-full bg-[#2A1416] text-[#f87171]'
                  : 'flex h-8 w-8 items-center justify-center rounded-full bg-[#132a4a] text-[#60A5FA]'
              }
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <DialogTitle>{title}</DialogTitle>
            </div>
          </div>
        </DialogHeader>
        {description ? (
          <div className="px-6 py-4 text-[12.5px] leading-relaxed text-[#A1A1AA]">
            {description}
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={working}>
            Cancel
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={working}
            onClick={async () => {
              setWorking(true);
              try {
                await onConfirm();
                onOpenChange(false);
              } finally {
                setWorking(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
