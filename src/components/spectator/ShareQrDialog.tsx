import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Tv } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface ShareQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tournamentId: string;
  tournamentName: string;
}

export function ShareQrDialog({
  open,
  onOpenChange,
  tournamentId,
  tournamentName,
}: ShareQrDialogProps) {
  const [copiedTarget, setCopiedTarget] = useState<'watch' | 'tv' | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const watchUrl = `${origin}/watch/${tournamentId}`;
  const tvUrl = `${origin}/tv/${tournamentId}`;

  const copyUrl = async (target: 'watch' | 'tv', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 2_000);
    } catch {
      // clipboard permission unavailable
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Live Scoreboard</DialogTitle>
          <DialogDescription>
            Residents can scan this QR code or open the link for {tournamentName} — no login required.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          <div className="rounded-xl border bg-white p-4 shadow-sm">
            <QRCodeSVG
              value={watchUrl}
              size={188}
              level="M"
              includeMargin={false}
            />
          </div>

          <div className="w-full space-y-2">
            <Label htmlFor="share-watch-url">Spectator Link (Mobile / WhatsApp)</Label>
            <div className="flex gap-2">
              <Input id="share-watch-url" value={watchUrl} readOnly className="text-xs font-mono" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => copyUrl('watch', watchUrl)}
                aria-label="Copy spectator link"
              >
                {copiedTarget === 'watch' ? (
                  <Check className="h-4 w-4 text-accent" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          <div className="w-full space-y-2">
            <Label htmlFor="share-tv-url" className="flex items-center gap-1.5">
              <Tv className="h-3.5 w-3.5" />
              Clubhouse TV Mode Link
            </Label>
            <div className="flex gap-2">
              <Input id="share-tv-url" value={tvUrl} readOnly className="text-xs font-mono" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => copyUrl('tv', tvUrl)}
                aria-label="Copy TV mode link"
              >
                {copiedTarget === 'tv' ? (
                  <Check className="h-4 w-4 text-accent" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
