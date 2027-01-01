import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Tv, VideoOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { parseStreamSource } from '@/lib/spectator';

interface LiveStreamPlayerProps {
  streamUrl?: string | null;
  streamTitle?: string | null;
  tvMode?: boolean;
  className?: string;
}

type StreamState = 'idle' | 'loading' | 'playing' | 'offline';

function appendRetryParam(src: string, retryCount: number): string {
  if (retryCount === 0) return src;
  try {
    const url = new URL(src);
    url.searchParams.set('_r', String(retryCount));
    return url.toString();
  } catch {
    return src;
  }
}

export function LiveStreamPlayer({
  streamUrl,
  streamTitle,
  tvMode = false,
  className,
}: LiveStreamPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [state, setState] = useState<StreamState>('idle');

  const source = useMemo(() => parseStreamSource(streamUrl), [streamUrl]);
  const effectiveSrc = useMemo(
    () => (source.src ? appendRetryParam(source.src, retryCount) : null),
    [source.src, retryCount]
  );

  // Reset state when URL changes
  useEffect(() => {
    setRetryCount(0);
  }, [streamUrl]);

  // HLS playback (native on Safari, hls.js on Chrome/Edge/Firefox)
  useEffect(() => {
    if (source.kind !== 'hls' || !effectiveSrc) return;
    const videoEl = videoRef.current;
    if (!videoEl) return;

    let cancelled = false;
    let hlsInstance: { destroy: () => void } | null = null;
    setState('loading');

    const handleNativePlay = () => {
      if (!cancelled) setState('playing');
    };
    const handleNativeError = () => {
      if (!cancelled) setState('offline');
    };

    videoEl.addEventListener('canplay', handleNativePlay);
    videoEl.addEventListener('playing', handleNativePlay);
    videoEl.addEventListener('error', handleNativeError);

    const canPlayNative =
      videoEl.canPlayType('application/vnd.apple.mpegurl') !== '' ||
      videoEl.canPlayType('application/x-mpegURL') !== '';

    if (canPlayNative) {
      videoEl.src = effectiveSrc;
      videoEl.load();
      videoEl.play().catch(() => {
        // Autoplay might be blocked until user interaction; keep controls visible
      });
    } else {
      import('hls.js')
        .then(({ default: Hls }) => {
          if (cancelled || !videoRef.current) return;
          if (!Hls.isSupported()) {
            setState('offline');
            return;
          }
          const hls = new Hls({
            enableWorker: true,
            lowLatencyMode: true,
          });
          hlsInstance = hls;
          hls.loadSource(effectiveSrc);
          hls.attachMedia(videoRef.current);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (cancelled) return;
            setState('playing');
            videoRef.current?.play().catch(() => {
              // Autoplay blocked by browser policy
            });
          });
          hls.on(Hls.Events.ERROR, (_event, errorData) => {
            if (cancelled) return;
            if (errorData.fatal) {
              hls.destroy();
              hlsInstance = null;
              setState('offline');
            }
          });
        })
        .catch(() => {
          if (!cancelled) setState('offline');
        });
    }

    return () => {
      cancelled = true;
      videoEl.removeEventListener('canplay', handleNativePlay);
      videoEl.removeEventListener('playing', handleNativePlay);
      videoEl.removeEventListener('error', handleNativeError);
      if (hlsInstance) {
        hlsInstance.destroy();
      }
      videoEl.removeAttribute('src');
      videoEl.load();
    };
  }, [source.kind, effectiveSrc]);

  // MJPEG / Embed initial loading state
  useEffect(() => {
    if (!effectiveSrc || source.kind === 'invalid') {
      setState('idle');
      return;
    }
    if (source.kind === 'mjpeg') {
      setState('loading');
      return;
    }
    if (source.kind === 'youtube' || source.kind === 'embed') {
      setState('playing');
    }
  }, [source.kind, effectiveSrc]);

  const handleRetry = () => {
    setState('loading');
    setRetryCount((prev) => prev + 1);
  };

  const titleLabel = streamTitle?.trim() || 'Table Tennis Room Live Stream';

  if (!effectiveSrc || source.kind === 'invalid') {
    return (
      <div
        className={cn(
          'relative aspect-video w-full overflow-hidden rounded-xl border flex flex-col items-center justify-center text-center p-6',
          tvMode
            ? 'bg-slate-900/90 border-slate-700 text-slate-200'
            : 'bg-muted/60 border-border text-muted-foreground',
          className
        )}
      >
        <div
          className={cn(
            'mb-3 flex h-12 w-12 items-center justify-center rounded-full',
            tvMode ? 'bg-slate-800 text-slate-300' : 'bg-background text-muted-foreground shadow-sm'
          )}
        >
          <Tv className="h-6 w-6" />
        </div>
        <p className={cn('text-sm font-medium', tvMode ? 'text-slate-100 text-lg' : 'text-foreground')}>
          No live video stream configured
        </p>
        <p className={cn('mt-1 max-w-sm text-xs', tvMode && 'text-sm text-slate-400')}>
          Live scores, sets, and fixtures are updating in real time below.
        </p>
      </div>
    );
  }

  const showOfflineOverlay = state === 'offline';

  return (
    <div
      className={cn(
        'relative aspect-video w-full overflow-hidden rounded-xl bg-slate-950 border',
        tvMode ? 'border-slate-700/80 shadow-2xl' : 'border-border shadow-sm',
        className
      )}
    >
      {/* Stream title overlay badge */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-2 rounded-full bg-slate-950/75 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
        <span
          className={cn(
            'h-2 w-2 rounded-full',
            showOfflineOverlay ? 'bg-amber-400' : 'bg-red-500 animate-pulse'
          )}
        />
        <span className="truncate max-w-[220px] sm:max-w-xs">{titleLabel}</span>
      </div>

      {/* Actual media element */}
      {source.kind === 'hls' && (
        <video
          ref={videoRef}
          className={cn('h-full w-full object-contain', showOfflineOverlay && 'hidden')}
          playsInline
          muted
          autoPlay
          controls
          aria-label={titleLabel}
        />
      )}

      {source.kind === 'mjpeg' && !showOfflineOverlay && (
        <img
          key={`${effectiveSrc}-${retryCount}`}
          src={effectiveSrc}
          alt={titleLabel}
          className="h-full w-full object-contain"
          onLoad={() => setState('playing')}
          onError={() => setState('offline')}
        />
      )}

      {(source.kind === 'youtube' || source.kind === 'embed') && !showOfflineOverlay && (
        <iframe
          key={`${effectiveSrc}-${retryCount}`}
          src={effectiveSrc}
          title={titleLabel}
          className="h-full w-full border-0"
          sandbox="allow-scripts allow-same-origin allow-presentation"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="no-referrer"
          allowFullScreen
          onError={() => setState('offline')}
        />
      )}

      {/* Loading indicator */}
      {state === 'loading' && !showOfflineOverlay && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/60 text-slate-200">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <p className="mt-2 text-xs font-medium">Connecting to live stream...</p>
        </div>
      )}

      {/* Graceful offline fallback */}
      {showOfflineOverlay && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center text-slate-100">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-800">
            <VideoOff className="h-6 w-6 text-amber-400" />
          </div>
          <p className={cn('font-semibold', tvMode ? 'text-xl' : 'text-sm sm:text-base')}>
            Live video stream offline — live scores are still updating
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            The TT room camera may be temporarily disconnected or restarting.
          </p>
          <Button
            size="sm"
            variant="secondary"
            className="mt-4 gap-2"
            onClick={handleRetry}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Stream
          </Button>
        </div>
      )}
    </div>
  );
}
