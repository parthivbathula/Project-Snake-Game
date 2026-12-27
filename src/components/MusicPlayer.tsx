import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Volume1,
  VolumeX,
  Music,
  Loader2,
  ListMusic,
  Shuffle,
  Repeat,
  Repeat1,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { memo, useState, useRef, useEffect, useCallback } from 'react';
import ReactPlayer from 'react-player';

interface Track {
  id: string;
  title: string;
  artist: string;
  url: string;
  sourceType: 'youtube' | 'audio';
  gradient: string;
}

type RepeatMode = 'off' | 'all' | 'one';

const TRACKS: Track[] = [
  {
    id: 'good-morning-world',
    title: 'Good Morning World! (Dr. Stone)',
    artist: 'Burnout Syndromes',
    url: 'https://www.youtube.com/watch?v=NxIx8g2L-0c',
    sourceType: 'youtube',
    gradient: 'from-emerald-400 via-teal-500 to-cyan-600',
  },
  {
    id: 'gurenge',
    title: 'Gurenge (Demon Slayer)',
    artist: 'LiSA',
    url: 'https://www.youtube.com/watch?v=pmanD_s7G3U',
    sourceType: 'youtube',
    gradient: 'from-rose-500 via-pink-600 to-purple-700',
  },
  {
    id: 'neon-dreams',
    title: 'Neon Dreams',
    artist: 'SoundHelix Demo',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
    sourceType: 'audio',
    gradient: 'from-indigo-500 via-purple-500 to-pink-500',
  },
  {
    id: 'cybernetic-heartbeat',
    title: 'Cybernetic Heartbeat',
    artist: 'SoundHelix Demo',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-16.mp3',
    sourceType: 'audio',
    gradient: 'from-cyan-400 via-blue-500 to-indigo-600',
  },
  {
    id: 'synthetic-soul',
    title: 'Synthetic Soul',
    artist: 'SoundHelix Demo',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-14.mp3',
    sourceType: 'audio',
    gradient: 'from-amber-400 via-orange-500 to-rose-500',
  },
];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function MusicPlayer() {
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [showQueue, setShowQueue] = useState(true);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [playerKey, setPlayerKey] = useState(0);

  const [volume, setVolume] = useState(() => {
    try {
      const saved = localStorage.getItem('synth_os_volume');
      const parsed = saved ? parseFloat(saved) : 0.8;
      return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : 0.8;
    } catch {
      return 0.8;
    }
  });
  const [isMuted, setIsMuted] = useState(false);

  const playerRef = useRef<HTMLVideoElement | null>(null);
  const playPromiseRef = useRef<Promise<void> | null>(null);
  const wantPlayRef = useRef(false);
  const readyRef = useRef(false);
  const isSeekingRef = useRef(false);
  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);

  wantPlayRef.current = isPlaying;
  readyRef.current = isReady;
  isSeekingRef.current = isSeeking;
  currentTimeRef.current = currentTime;
  durationRef.current = duration;

  const track = TRACKS[currentTrackIndex];

  // Persist volume preference
  useEffect(() => {
    try {
      localStorage.setItem('synth_os_volume', String(volume));
    } catch {
      // Ignore storage errors
    }
  }, [volume]);

  // Safely reconcile play/pause without throwing AbortError during rapid toggles or track swaps
  const syncPlayback = useCallback((shouldPlay: boolean) => {
    const el = playerRef.current;
    if (!el) return;

    if (shouldPlay) {
      if (!readyRef.current) {
        setIsBuffering(true);
        return;
      }
      setIsBuffering(true);
      setHasError(false);
      try {
        const result = el.play();
        if (result && typeof result.then === 'function') {
          playPromiseRef.current = result;
          result
            .then(() => {
              if (playPromiseRef.current === result) {
                playPromiseRef.current = null;
              }
              setIsBuffering(false);
              if (!wantPlayRef.current && playerRef.current && !playerRef.current.paused) {
                playerRef.current.pause();
              }
            })
            .catch((err: unknown) => {
              if (playPromiseRef.current === result) {
                playPromiseRef.current = null;
              }
              setIsBuffering(false);
              if (err instanceof DOMException && err.name === 'AbortError') {
                return;
              }
              setIsPlaying(false);
              setHasError(true);
            });
        } else {
          setIsBuffering(false);
        }
      } catch {
        setIsBuffering(false);
        setIsPlaying(false);
        setHasError(true);
      }
    } else {
      setIsBuffering(false);
      const pauseSafely = () => {
        if (playerRef.current && !playerRef.current.paused) {
          try {
            playerRef.current.pause();
          } catch {
            // ignore
          }
        }
      };

      if (playPromiseRef.current) {
        const pending = playPromiseRef.current;
        pending
          .then(() => {
            if (!wantPlayRef.current) pauseSafely();
          })
          .catch(() => {
            // already settled
          });
      } else {
        pauseSafely();
      }
    }
  }, []);

  // Reconcile playback when ready or play state changes
  useEffect(() => {
    syncPlayback(isPlaying);
  }, [isPlaying, isReady, syncPlayback]);

  // Keep element volume/mute in sync
  useEffect(() => {
    const el = playerRef.current;
    if (!el) return;
    try {
      el.volume = volume;
      el.muted = isMuted;
    } catch {
      // ignore if YouTube iframe is still mounting
    }
  }, [volume, isMuted, isReady, currentTrackIndex, playerKey]);

  // Lightweight polling for YouTube embeds whose timeupdate event can be sparse
  useEffect(() => {
    if (!isPlaying || !isReady) return;
    const id = window.setInterval(() => {
      const el = playerRef.current;
      if (!el || isSeekingRef.current) return;
      if (Number.isFinite(el.currentTime)) {
        setCurrentTime(el.currentTime);
      }
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    }, 450);
    return () => window.clearInterval(id);
  }, [isPlaying, isReady]);

  // Teardown on unmount
  useEffect(() => {
    return () => {
      playPromiseRef.current = null;
      if (playerRef.current && !playerRef.current.paused) {
        try {
          playerRef.current.pause();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const switchToTrack = useCallback((index: number, autoPlay = true) => {
    playPromiseRef.current = null;
    readyRef.current = false;
    setIsReady(false);
    setHasError(false);
    setCurrentTime(0);
    setDuration(0);
    setCurrentTrackIndex(index);
    setIsBuffering(autoPlay);
    setIsPlaying(autoPlay);
  }, []);

  const pickNextIndex = useCallback(
    (fromIndex: number): number => {
      if (shuffle && TRACKS.length > 1) {
        let pick = fromIndex;
        while (pick === fromIndex) {
          pick = Math.floor(Math.random() * TRACKS.length);
        }
        return pick;
      }
      return (fromIndex + 1) % TRACKS.length;
    },
    [shuffle],
  );

  const togglePlay = useCallback(() => {
    setHasError(false);
    setIsPlaying((prev) => !prev);
  }, []);

  const nextTrack = useCallback(() => {
    switchToTrack(pickNextIndex(currentTrackIndex), true);
  }, [currentTrackIndex, pickNextIndex, switchToTrack]);

  const prevTrack = useCallback(() => {
    // Classic media player UX: restart current track if more than 3s in
    if (currentTimeRef.current > 3 && playerRef.current) {
      try {
        playerRef.current.currentTime = 0;
        setCurrentTime(0);
        if (!wantPlayRef.current) setIsPlaying(true);
        return;
      } catch {
        // fall through to previous track
      }
    }
    const prevIdx = (currentTrackIndex - 1 + TRACKS.length) % TRACKS.length;
    switchToTrack(prevIdx, true);
  }, [currentTrackIndex, switchToTrack]);

  const handleEnded = useCallback(() => {
    if (repeatMode === 'one') {
      if (playerRef.current) {
        try {
          playerRef.current.currentTime = 0;
          setCurrentTime(0);
          syncPlayback(true);
          return;
        } catch {
          // fallback remount
        }
      }
      setPlayerKey((k) => k + 1);
      switchToTrack(currentTrackIndex, true);
      return;
    }

    if (repeatMode === 'off' && !shuffle && currentTrackIndex === TRACKS.length - 1) {
      setIsPlaying(false);
      setCurrentTime(0);
      return;
    }

    nextTrack();
  }, [currentTrackIndex, nextTrack, repeatMode, shuffle, switchToTrack, syncPlayback]);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const retryTrack = useCallback(() => {
    setHasError(false);
    setIsReady(false);
    readyRef.current = false;
    setPlayerKey((k) => k + 1);
    setIsPlaying(true);
    setIsBuffering(true);
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const max = durationRef.current;
    const clamped = max > 0 ? Math.max(0, Math.min(max, seconds)) : Math.max(0, seconds);
    setCurrentTime(clamped);
    if (playerRef.current && Number.isFinite(clamped)) {
      try {
        playerRef.current.currentTime = clamped;
      } catch {
        // Ignore seek errors on unbuffered streams
      }
    }
  }, []);

  const handleSeekInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setIsSeeking(true);
    setCurrentTime(parseFloat(e.target.value));
  }, []);

  const commitSeek = useCallback(
    (e: React.SyntheticEvent<HTMLInputElement>) => {
      const target = parseFloat(e.currentTarget.value);
      setIsSeeking(false);
      seekTo(target);
    },
    [seekTo],
  );

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newVolume = parseFloat(e.target.value);
      setVolume(newVolume);
      if (isMuted && newVolume > 0) setIsMuted(false);
      if (newVolume === 0) setIsMuted(true);
    },
    [isMuted],
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      if (prev && volume === 0) setVolume(0.5);
      return !prev;
    });
  }, [volume]);

  const handleReady = useCallback(() => {
    const el = playerRef.current;
    readyRef.current = true;
    setIsReady(true);
    setHasError(false);
    if (el) {
      try {
        el.volume = volume;
        el.muted = isMuted;
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setDuration(el.duration);
        }
      } catch {
        // ignore
      }
    }
    if (!wantPlayRef.current) {
      setIsBuffering(false);
    }
  }, [volume, isMuted]);

  const handleTimeUpdate = useCallback(() => {
    if (isSeekingRef.current) return;
    const el = playerRef.current;
    if (!el) return;
    if (Number.isFinite(el.currentTime)) setCurrentTime(el.currentTime);
    if (Number.isFinite(el.duration) && el.duration > 0) setDuration(el.duration);
  }, []);

  const handleDurationChange = useCallback(() => {
    const el = playerRef.current;
    if (el && Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
  }, []);

  const handleError = useCallback(() => {
    setIsBuffering(false);
    setHasError(true);
    setIsPlaying(false);
  }, []);

  // Scoped keyboard shortcuts (only when player container itself has focus — won't conflict with Snake)
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'INPUT') return;
      if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekTo(currentTimeRef.current + 5);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekTo(currentTimeRef.current - 5);
      }
    },
    [seekTo, toggleMute, togglePlay],
  );

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const volumePct = isMuted ? 0 : Math.round(volume * 100);

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="flex flex-col items-center gap-3.5 w-[272px] mx-auto p-2 font-sans text-white select-none outline-none focus-visible:ring-1 focus-visible:ring-white/20 rounded-xl"
    >
      {/* Album Art / Header */}
      <div className="w-full flex flex-col items-center gap-2.5 text-center">
        <div
          className={`w-32 h-32 bg-gradient-to-tr ${track.gradient} rounded-3xl flex items-center justify-center shadow-lg relative overflow-hidden transition-all duration-300`}
        >
          <Music
            className={`text-white/80 w-10 h-10 transition-transform duration-300 ${
              isPlaying && !isBuffering ? 'scale-110' : 'scale-100'
            }`}
          />
          {isPlaying && !isBuffering && !hasError && (
            <div className="absolute bottom-2.5 flex items-end gap-1 h-4" aria-hidden="true">
              <span className="w-1 bg-white/95 rounded-full eq-bar-1" />
              <span className="w-1 bg-white/95 rounded-full eq-bar-2" />
              <span className="w-1 bg-white/95 rounded-full eq-bar-3" />
              <span className="w-1 bg-white/95 rounded-full eq-bar-4" />
            </div>
          )}
          <div className="absolute inset-0 bg-white/5 shadow-[inset_0_0_24px_rgba(255,255,255,0.16)] rounded-3xl pointer-events-none" />
        </div>

        <div className="w-full px-1">
          <h3 className="text-sm font-bold text-white/95 truncate" title={track.title}>
            {track.title}
          </h3>
          <p
            className={`text-[11px] font-mono mt-0.5 truncate tabular-nums ${
              hasError ? 'text-pink-400' : 'text-emerald-400'
            }`}
            title={track.artist}
          >
            {hasError
              ? 'Playback blocked by source'
              : `${track.artist} · ${currentTrackIndex + 1}/${TRACKS.length}`}
          </p>
        </div>

        {hasError && (
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={retryTrack}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Retry
            </button>
            <a
              href={track.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-500/20 hover:bg-pink-500/30 text-[11px] text-pink-200"
            >
              <ExternalLink className="w-3 h-3" />
              Open
            </a>
          </div>
        )}
      </div>

      {/* Interactive Progress / Seek Bar */}
      <div className="w-full px-1 flex flex-col gap-1">
        <div className="relative w-full h-4 flex items-center group">
          <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-400 rounded-full shadow-[0_0_8px_#4ade80]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {duration > 0 && (
            <span
              aria-hidden="true"
              className="absolute w-3 h-3 -ml-1.5 rounded-full bg-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
              style={{ left: `${progressPct}%` }}
            />
          )}
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.5}
            value={Math.min(currentTime, duration || 1)}
            onChange={handleSeekInput}
            onMouseUp={commitSeek}
            onTouchEnd={commitSeek}
            onKeyUp={commitSeek}
            disabled={!duration}
            aria-label="Seek track position"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
          />
        </div>
        <div className="flex justify-between text-[10px] font-mono text-white/45 tabular-nums">
          <span>{formatTime(currentTime)}</span>
          <span>{duration > 0 ? formatTime(duration) : '--:--'}</span>
        </div>
      </div>

      {/* Transport Controls */}
      <div className="flex items-center justify-between w-full px-1">
        <button
          type="button"
          onClick={() => setShuffle((s) => !s)}
          aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
          title={shuffle ? 'Shuffle on' : 'Shuffle off'}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            shuffle ? 'text-emerald-400 bg-emerald-500/10' : 'text-white/45 hover:text-white'
          }`}
        >
          <Shuffle className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={prevTrack}
          aria-label="Previous track or restart"
          title="Previous / Restart"
          className="text-white/60 hover:text-white transition-colors cursor-pointer p-1.5"
        >
          <SkipBack className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-zinc-950 hover:scale-105 active:scale-95 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.22)] shrink-0 cursor-pointer"
        >
          {isBuffering ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={nextTrack}
          aria-label="Next track"
          title="Next"
          className="text-white/60 hover:text-white transition-colors cursor-pointer p-1.5"
        >
          <SkipForward className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={cycleRepeat}
          aria-label={`Repeat mode: ${repeatMode}`}
          title={`Repeat: ${repeatMode}`}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
            repeatMode !== 'off'
              ? 'text-emerald-400 bg-emerald-500/10'
              : 'text-white/45 hover:text-white'
          }`}
        >
          {repeatMode === 'one' ? (
            <Repeat1 className="w-4 h-4" />
          ) : (
            <Repeat className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Volume + Queue Toggle */}
      <div className="flex items-center gap-2 w-full px-0.5">
        <button
          type="button"
          onClick={toggleMute}
          className={`flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer shrink-0 ${
            isMuted
              ? 'bg-pink-500/20 text-pink-400 shadow-[0_0_10px_rgba(236,72,153,0.3)]'
              : 'bg-white/5 text-white/65 hover:text-white hover:bg-white/10'
          }`}
          aria-label={isMuted ? 'Unmute' : 'Mute'}
          title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
        >
          {isMuted || volume === 0 ? (
            <VolumeX className="w-4 h-4" />
          ) : volume < 0.5 ? (
            <Volume1 className="w-4 h-4" />
          ) : (
            <Volume2 className="w-4 h-4" />
          )}
        </button>

        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={isMuted ? 0 : volume}
          onChange={handleVolumeChange}
          aria-label="Volume"
          className={`flex-1 h-1 rounded-full appearance-none cursor-pointer outline-none transition-all ${
            isMuted
              ? 'bg-pink-500/20 accent-pink-500'
              : 'bg-white/10 accent-emerald-400'
          }`}
        />

        <span className="text-[10px] font-mono text-white/45 w-7 text-right tabular-nums shrink-0">
          {volumePct}%
        </span>

        <button
          type="button"
          onClick={() => setShowQueue((prev) => !prev)}
          className={`flex items-center justify-center w-7 h-7 rounded-lg transition-colors cursor-pointer shrink-0 ${
            showQueue
              ? 'bg-emerald-500/20 text-emerald-400'
              : 'bg-white/5 text-white/55 hover:text-white hover:bg-white/10'
          }`}
          aria-label="Toggle playlist"
          title="Playlist"
        >
          <ListMusic className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Track Queue */}
      {showQueue && (
        <div className="w-full flex flex-col gap-1 pt-2 border-t border-white/10 max-h-40 overflow-y-auto pr-0.5">
          {TRACKS.map((item, idx) => {
            const active = idx === currentTrackIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (active) togglePlay();
                  else switchToTrack(idx, true);
                }}
                className={`w-full flex items-center gap-2.5 p-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/10 border border-emerald-400/35'
                    : 'hover:bg-white/5 border border-transparent'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg text-[10px] font-mono font-bold flex items-center justify-center shrink-0 tabular-nums ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/5 text-white/40'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs truncate ${active ? 'text-white font-semibold' : 'text-white/75'}`}>
                    {item.title}
                  </p>
                  <p className="text-[10px] text-white/40 truncate">{item.artist}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Off-flow media engine: key forces clean teardown when swapping YouTube <-> MP3 */}
      <div
        aria-hidden="true"
        className="fixed -left-[9999px] -top-[9999px] w-[200px] h-[200px] opacity-0 pointer-events-none overflow-hidden"
      >
        <ReactPlayer
          key={`${track.id}-${playerKey}`}
          ref={playerRef}
          src={track.url}
          volume={volume}
          muted={isMuted}
          onReady={handleReady}
          onPlay={() => setIsBuffering(false)}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          onTimeUpdate={handleTimeUpdate}
          onDurationChange={handleDurationChange}
          onEnded={handleEnded}
          onError={handleError}
          width="200px"
          height="200px"
          playsInline
        />
      </div>
    </div>
  );
}

export default memo(MusicPlayer);
