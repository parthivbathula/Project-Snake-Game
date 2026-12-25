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
} from 'lucide-react';
import { memo, useState, useRef, useEffect, useCallback } from 'react';
import ReactPlayer from 'react-player';

interface Track {
  title: string;
  url: string;
  artist: string;
}

const TRACKS: Track[] = [
  {
    title: 'Good Morning World! (Dr. Stone)',
    url: 'https://www.youtube.com/watch?v=pmanD_s7G3U',
    artist: 'Burnout Syndromes',
  },
  {
    title: 'Neon Dreams',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
    artist: 'AI Generator',
  },
  {
    title: 'Cybernetic Heartbeat',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-16.mp3',
    artist: 'AI Generator',
  },
  {
    title: 'Synthetic Soul',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-14.mp3',
    artist: 'AI Generator',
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
  const [hasError, setHasError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showQueue, setShowQueue] = useState(false);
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
  wantPlayRef.current = isPlaying;

  // Persist volume preference
  useEffect(() => {
    try {
      localStorage.setItem('synth_os_volume', String(volume));
    } catch {
      // Ignore storage errors
    }
  }, [volume]);

  // Safely reconcile play/pause without triggering AbortError when switching tracks or toggling rapidly
  const syncPlayback = useCallback((shouldPlay: boolean) => {
    const el = playerRef.current;
    if (!el) return;

    if (shouldPlay) {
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
              // If user paused while play() was resolving, pause cleanly now
              if (!wantPlayRef.current && playerRef.current && !playerRef.current.paused) {
                playerRef.current.pause();
              }
            })
            .catch((err: unknown) => {
              if (playPromiseRef.current === result) {
                playPromiseRef.current = null;
              }
              setIsBuffering(false);
              // Ignore benign AbortError from rapid pause/track changes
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
          playerRef.current.pause();
        }
      };

      if (playPromiseRef.current) {
        // Wait for pending play() promise to settle before calling pause()
        const pending = playPromiseRef.current;
        pending
          .then(() => {
            if (!wantPlayRef.current) pauseSafely();
          })
          .catch(() => {
            // Already rejected/aborted
          });
      } else {
        pauseSafely();
      }
    }
  }, []);

  // Reconcile playback when play state or track changes
  useEffect(() => {
    syncPlayback(isPlaying);
  }, [isPlaying, currentTrackIndex, syncPlayback]);

  // Keep element volume/mute in sync
  useEffect(() => {
    const el = playerRef.current;
    if (!el) return;
    el.volume = volume;
    el.muted = isMuted;
  }, [volume, isMuted, currentTrackIndex]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      playPromiseRef.current = null;
      if (playerRef.current && !playerRef.current.paused) {
        try {
          playerRef.current.pause();
        } catch {
          // Ignore teardown errors
        }
      }
    };
  }, []);

  const resetTrackProgress = useCallback(() => {
    setCurrentTime(0);
    setDuration(0);
    setHasError(false);
  }, []);

  const togglePlay = useCallback(() => {
    setHasError(false);
    setIsPlaying((prev) => !prev);
  }, []);

  const selectTrack = useCallback(
    (index: number) => {
      if (index === currentTrackIndex) {
        setIsPlaying((prev) => !prev);
        return;
      }
      resetTrackProgress();
      setCurrentTrackIndex(index);
      setIsPlaying(true);
    },
    [currentTrackIndex, resetTrackProgress],
  );

  const nextTrack = useCallback(() => {
    resetTrackProgress();
    setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
    setIsPlaying(true);
  }, [resetTrackProgress]);

  const prevTrack = useCallback(() => {
    resetTrackProgress();
    setCurrentTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
    setIsPlaying(true);
  }, [resetTrackProgress]);

  const handleSeek = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const targetTime = parseFloat(e.target.value);
      setCurrentTime(targetTime);
      if (playerRef.current && Number.isFinite(targetTime)) {
        try {
          playerRef.current.currentTime = targetTime;
        } catch {
          // Ignore seek errors on unbuffered streams
        }
      }
    },
    [],
  );

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newVolume = parseFloat(e.target.value);
      setVolume(newVolume);
      if (isMuted && newVolume > 0) {
        setIsMuted(false);
      }
      if (newVolume === 0) {
        setIsMuted(true);
      }
    },
    [isMuted],
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      if (prev && volume === 0) {
        setVolume(0.5);
      }
      return !prev;
    });
  }, [volume]);

  const handleReady = useCallback(() => {
    const el = playerRef.current;
    if (el) {
      el.volume = volume;
      el.muted = isMuted;
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    }
    if (wantPlayRef.current) {
      syncPlayback(true);
    }
  }, [volume, isMuted, syncPlayback]);

  const handleTimeUpdate = useCallback(() => {
    const el = playerRef.current;
    if (!el) return;
    if (Number.isFinite(el.currentTime)) {
      setCurrentTime(el.currentTime);
    }
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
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

  const track = TRACKS[currentTrackIndex];
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex flex-col items-center gap-4 w-64 mx-auto p-2 font-sans text-white select-none">
      {/* Album Art / Header */}
      <div className="w-full flex flex-col items-center gap-3 text-center">
        <div className="w-36 h-36 bg-gradient-to-tr from-emerald-400 via-cyan-500 to-purple-500 rounded-3xl flex items-center justify-center shadow-lg relative overflow-hidden glass">
          <Music
            className={`text-white/70 w-11 h-11 transition-transform duration-500 ${
              isPlaying && !isBuffering ? 'scale-110' : 'scale-100'
            }`}
          />
          {isPlaying && !isBuffering && (
            <div className="absolute bottom-3 flex items-end gap-1 h-4" aria-hidden="true">
              <span className="w-1 bg-white/90 rounded-full eq-bar-1" />
              <span className="w-1 bg-white/90 rounded-full eq-bar-2" />
              <span className="w-1 bg-white/90 rounded-full eq-bar-3" />
              <span className="w-1 bg-white/90 rounded-full eq-bar-4" />
            </div>
          )}
          <div className="absolute inset-0 bg-white/5 backdrop-blur-[2px] shadow-[inset_0_0_20px_rgba(255,255,255,0.12)] rounded-3xl pointer-events-none" />
        </div>

        <div className="w-full px-1">
          <h3 className="text-sm font-bold text-white/90 truncate drop-shadow-md" title={track.title}>
            {track.title}
          </h3>
          <p
            className={`text-[10px] font-mono tracking-widest mt-1 uppercase truncate ${
              hasError ? 'text-pink-400' : 'text-emerald-400'
            }`}
            title={track.artist}
          >
            {hasError
              ? 'Stream blocked — tap skip'
              : `${track.artist} • ${currentTrackIndex + 1}/${TRACKS.length}`}
          </p>
        </div>
      </div>

      {/* Interactive Progress / Seek Bar */}
      <div className="w-full px-1 flex flex-col gap-1">
        <div className="relative w-full h-3 flex items-center group">
          <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-400 rounded-full shadow-[0_0_10px_#4ade80] transition-[width] duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            onChange={handleSeek}
            disabled={!duration}
            aria-label="Seek track position"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
          />
        </div>
        <div className="flex justify-between text-[10px] font-mono text-white/40 tabular-nums">
          <span>{formatTime(currentTime)}</span>
          <span>{duration > 0 ? formatTime(duration) : '--:--'}</span>
        </div>
      </div>

      {/* Playback Controls */}
      <div className="flex items-center justify-between w-full px-3">
        <button
          type="button"
          onClick={prevTrack}
          aria-label="Previous track"
          className="text-white/50 hover:text-white transition-colors cursor-pointer p-1"
        >
          <SkipBack className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="w-13 h-13 bg-white rounded-full flex items-center justify-center text-black hover:scale-105 active:scale-95 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.2)] shrink-0 cursor-pointer"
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
          className="text-white/50 hover:text-white transition-colors cursor-pointer p-1"
        >
          <SkipForward className="w-5 h-5" />
        </button>
      </div>

      {/* Volume + Queue Toggle */}
      <div className="flex items-center gap-2.5 w-full px-1">
        <button
          type="button"
          onClick={toggleMute}
          className={`flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer shrink-0 ${
            isMuted
              ? 'bg-pink-500/20 text-pink-400 shadow-[0_0_10px_rgba(236,72,153,0.3)]'
              : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
          }`}
          aria-label={isMuted ? 'Unmute' : 'Mute'}
          title={isMuted ? 'Unmute' : 'Mute'}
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
              ? 'bg-pink-500/20 accent-pink-500 hover:accent-pink-400'
              : 'bg-white/10 accent-emerald-400 hover:accent-emerald-300'
          }`}
        />

        <button
          type="button"
          onClick={() => setShowQueue((prev) => !prev)}
          className={`flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer shrink-0 ${
            showQueue
              ? 'bg-emerald-500/20 text-emerald-400'
              : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
          }`}
          aria-label="Toggle playlist"
          title="Playlist"
        >
          <ListMusic className="w-4 h-4" />
        </button>
      </div>

      {/* Collapsible Queue */}
      {showQueue && (
        <div className="w-full flex flex-col gap-1 pt-2 border-t border-white/10 max-h-36 overflow-y-auto pr-0.5">
          {TRACKS.map((item, idx) => {
            const active = idx === currentTrackIndex;
            return (
              <button
                key={item.url}
                type="button"
                onClick={() => selectTrack(idx)}
                className={`w-full flex items-center gap-2.5 p-1.5 rounded-xl text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/10 border border-emerald-400/30'
                    : 'hover:bg-white/5 border border-transparent'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : 'bg-white/5 text-white/40'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs truncate ${active ? 'text-white font-semibold' : 'text-white/75'}`}>
                    {item.title}
                  </p>
                  <p className="text-[9px] text-white/40 truncate">{item.artist}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Hidden media engine: kept mounted off-flow (avoid display:none for YouTube iframe reliability) */}
      <div
        aria-hidden="true"
        className="fixed -left-[9999px] -top-[9999px] w-[200px] h-[200px] opacity-0 pointer-events-none overflow-hidden"
      >
        <ReactPlayer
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
          onEnded={nextTrack}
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
