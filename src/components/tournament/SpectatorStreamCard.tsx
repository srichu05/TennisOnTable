import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Eye, Radio, Tv } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useUpdateTournament } from '@/hooks/useTournaments';
import { DbTournament } from '@/types/database';
import { isSafeHttpUrl } from '@/lib/spectator';

interface SpectatorStreamCardProps {
  tournament: DbTournament;
}

export function SpectatorStreamCard({ tournament }: SpectatorStreamCardProps) {
  const { toast } = useToast();
  const updateTournament = useUpdateTournament();

  const [streamUrl, setStreamUrl] = useState(tournament.stream_url ?? '');
  const [streamTitle, setStreamTitle] = useState(tournament.stream_title ?? '');
  const [isPublic, setIsPublic] = useState(tournament.is_public_spectator_enabled ?? true);
  const [copiedTarget, setCopiedTarget] = useState<'watch' | 'tv' | null>(null);

  useEffect(() => {
    setStreamUrl(tournament.stream_url ?? '');
    setStreamTitle(tournament.stream_title ?? '');
    setIsPublic(tournament.is_public_spectator_enabled ?? true);
  }, [
    tournament.stream_url,
    tournament.stream_title,
    tournament.is_public_spectator_enabled,
  ]);

  const trimmedUrl = streamUrl.trim();
  const hasInvalidUrl = trimmedUrl.length > 0 && !isSafeHttpUrl(trimmedUrl);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const watchPath = `/watch/${tournament.id}`;
  const tvPath = `/tv/${tournament.id}`;
  const watchUrl = `${origin}${watchPath}`;
  const tvUrl = `${origin}${tvPath}`;

  const handleSave = () => {
    if (hasInvalidUrl) {
      toast({
        title: 'Invalid stream URL',
        description: 'Enter a valid http:// or https:// URL without embedded credentials.',
        variant: 'destructive',
      });
      return;
    }

    updateTournament.mutate({
      id: tournament.id,
      updates: {
        stream_url: trimmedUrl ? trimmedUrl : null,
        stream_title: streamTitle.trim() ? streamTitle.trim() : null,
        is_public_spectator_enabled: isPublic,
      },
    });
  };

  const copyLink = async (target: 'watch' | 'tv', url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedTarget(target);
      toast({
        title: 'Link copied',
        description:
          target === 'watch'
            ? 'Public spectator link copied to clipboard.'
            : 'TV mode link copied to clipboard.',
      });
      setTimeout(() => setCopiedTarget(null), 2_000);
    } catch {
      toast({
        title: 'Copy failed',
        description: 'Select and copy the URL manually.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Radio className="h-5 w-5 text-primary" />
              Public Spectator &amp; Live Video Stream
            </CardTitle>
            <CardDescription className="mt-1">
              Share read-only live scores and optional TT room video with residents — no login needed.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Switch
              id="public-spectator-toggle"
              checked={isPublic}
              onCheckedChange={setIsPublic}
              aria-label="Enable public spectator access"
            />
            <Label htmlFor="public-spectator-toggle" className="text-sm font-medium cursor-pointer">
              {isPublic ? 'Public' : 'Hidden'}
            </Label>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="tournament-stream-url">Live Stream URL (Optional)</Label>
            <Input
              id="tournament-stream-url"
              type="url"
              placeholder="https://... (.m3u8 HLS, MJPEG /stream, YouTube Live, or embed URL)"
              value={streamUrl}
              onChange={(event) => setStreamUrl(event.target.value)}
            />
            {hasInvalidUrl && (
              <p className="text-xs text-destructive">
                Use a valid http:// or https:// URL without embedded credentials.
              </p>
            )}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="tournament-stream-title">Stream Label (Optional)</Label>
            <Input
              id="tournament-stream-title"
              placeholder="e.g., Clubhouse TT Room — Table 1"
              maxLength={120}
              value={streamTitle}
              onChange={(event) => setStreamTitle(event.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={handleSave}
            disabled={hasInvalidUrl || updateTournament.isPending}
          >
            {updateTournament.isPending ? 'Saving...' : 'Save Stream Settings'}
          </Button>
          {isPublic && (
            <>
              <Button variant="outline" asChild>
                <Link to={watchPath}>
                  <Eye className="mr-2 h-4 w-4" />
                  Open Watch View
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to={tvPath}>
                  <Tv className="mr-2 h-4 w-4" />
                  Open TV Mode
                </Link>
              </Button>
            </>
          )}
        </div>

        <div className="grid gap-3 border-t pt-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="org-watch-link" className="text-xs text-muted-foreground">
              Public Spectator URL
            </Label>
            <div className="flex gap-2">
              <Input id="org-watch-link" value={watchUrl} readOnly className="text-xs font-mono" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => copyLink('watch', watchUrl)}
                aria-label="Copy spectator URL"
              >
                {copiedTarget === 'watch' ? (
                  <Check className="h-4 w-4 text-accent" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org-tv-link" className="text-xs text-muted-foreground">
              Clubhouse TV Mode URL
            </Label>
            <div className="flex gap-2">
              <Input id="org-tv-link" value={tvUrl} readOnly className="text-xs font-mono" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => copyLink('tv', tvUrl)}
                aria-label="Copy TV mode URL"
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
      </CardContent>
    </Card>
  );
}
