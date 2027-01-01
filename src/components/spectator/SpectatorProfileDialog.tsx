import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  SPECTATOR_FIELD_MAX_LENGTH,
  SpectatorProfile,
  clearSpectatorProfile,
  saveSpectatorProfile,
} from '@/lib/spectator';

interface SpectatorProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: SpectatorProfile;
  onChange: (profile: SpectatorProfile) => void;
}

export function SpectatorProfileDialog({
  open,
  onOpenChange,
  profile,
  onChange,
}: SpectatorProfileDialogProps) {
  const [unit, setUnit] = useState(profile.unit ?? '');
  const [name, setName] = useState(profile.name ?? '');

  useEffect(() => {
    if (open) {
      setUnit(profile.unit ?? '');
      setName(profile.name ?? '');
    }
  }, [open, profile.name, profile.unit]);

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    const saved = saveSpectatorProfile({ unit, name });
    onChange(saved);
    onOpenChange(false);
  };

  const handleClear = () => {
    clearSpectatorProfile();
    setUnit('');
    setName('');
    onChange({});
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Resident Viewer Info (Optional)</DialogTitle>
          <DialogDescription>
            Saved only in your browser so you don&apos;t have to re-enter it. Leave blank to watch anonymously.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="spectator-dialog-unit">Flat / House / Building No.</Label>
            <Input
              id="spectator-dialog-unit"
              placeholder="e.g., B-402"
              maxLength={SPECTATOR_FIELD_MAX_LENGTH}
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="spectator-dialog-name">Name</Label>
            <Input
              id="spectator-dialog-name"
              placeholder="e.g., Rahul"
              maxLength={SPECTATOR_FIELD_MAX_LENGTH}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={handleClear}
              disabled={!profile.name && !profile.unit && !name && !unit}
            >
              Clear
            </Button>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
