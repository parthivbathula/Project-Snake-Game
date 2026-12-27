import { memo, useState, useEffect, useCallback, useRef } from 'react';
import SnakeGame from './components/SnakeGame';
import MusicPlayer from './components/MusicPlayer';
import Window from './components/Window';
import { Gamepad2, Music, RotateCcw } from 'lucide-react';

type AppId = 'snake' | 'music';

// Isolated clock component so ticking every second never re-renders the desktop or apps
const TaskbarClock = memo(function TaskbarClock() {
  const [time, setTime] = useState(() => new Date());

  useEffect(() => {
    const update = () => setTime(new Date());
    const now = Date.now();
    const delayToNextMinute = 60_000 - (now % 60_000) + 50;
    let intervalId: number | undefined;
    const timeoutId = window.setTimeout(() => {
      update();
      intervalId = window.setInterval(update, 60_000);
    }, delayToNextMinute);

    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, []);

  return (
    <div className="flex flex-col items-end font-mono text-white/50 select-none">
      <span className="text-sm text-white/85 font-bold tabular-nums">
        {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
      <span className="text-[10px] uppercase tracking-wider">Synth OS 1.1</span>
    </div>
  );
});

function getInitialPositions() {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 768;
  const snakeW = Math.min(736, w - 24);
  const musicW = 290;
  const gap = 24;
  const totalW = snakeW + gap + musicW;

  if (w >= totalW + 40) {
    const startX = Math.max(20, Math.round((w - totalW) / 2));
    return {
      snake: { x: startX, y: Math.max(16, Math.round((h - 56 - 530) / 2)) },
      music: { x: startX + snakeW + gap, y: Math.max(24, Math.round((h - 56 - 410) / 2)) },
    };
  }

  return {
    snake: { x: Math.max(12, Math.round((w - snakeW) / 2)), y: 12 },
    music: { x: Math.max(12, w - musicW - 16), y: Math.max(36, h - 56 - 420) },
  };
}

export default function App() {
  const [openApps, setOpenApps] = useState<Record<AppId, boolean>>({ snake: true, music: true });
  const [minimizedApps, setMinimizedApps] = useState<Record<AppId, boolean>>({
    snake: false,
    music: false,
  });
  const [activeApp, setActiveApp] = useState<AppId>('snake');
  const [layoutKey, setLayoutKey] = useState(0);
  const [positions, setPositions] = useState(getInitialPositions);
  const desktopRef = useRef<HTMLElement | null>(null);

  const handleDockClick = useCallback(
    (app: AppId) => {
      if (!openApps[app]) {
        setOpenApps((prev) => ({ ...prev, [app]: true }));
        setMinimizedApps((prev) => ({ ...prev, [app]: false }));
        setActiveApp(app);
        return;
      }
      if (minimizedApps[app]) {
        setMinimizedApps((prev) => ({ ...prev, [app]: false }));
        setActiveApp(app);
        return;
      }
      if (activeApp === app) {
        setMinimizedApps((prev) => ({ ...prev, [app]: true }));
      } else {
        setActiveApp(app);
      }
    },
    [openApps, minimizedApps, activeApp],
  );

  const closeApp = useCallback((app: AppId) => {
    setOpenApps((prev) => ({ ...prev, [app]: false }));
    setMinimizedApps((prev) => ({ ...prev, [app]: false }));
  }, []);

  const minimizeApp = useCallback((app: AppId) => {
    setMinimizedApps((prev) => ({ ...prev, [app]: true }));
  }, []);

  const focusSnake = useCallback(() => setActiveApp('snake'), []);
  const focusMusic = useCallback(() => setActiveApp('music'), []);
  const closeSnake = useCallback(() => closeApp('snake'), [closeApp]);
  const closeMusic = useCallback(() => closeApp('music'), [closeApp]);
  const minimizeSnake = useCallback(() => minimizeApp('snake'), [minimizeApp]);
  const minimizeMusic = useCallback(() => minimizeApp('music'), [minimizeApp]);

  const resetDesktop = useCallback(() => {
    setPositions(getInitialPositions());
    setOpenApps({ snake: true, music: true });
    setMinimizedApps({ snake: false, music: false });
    setActiveApp('snake');
    setLayoutKey((k) => k + 1);
  }, []);

  return (
    <div className="h-screen w-screen bg-zinc-950 text-white overflow-hidden flex flex-col font-sans relative selection:bg-emerald-500/30">
      {/* Background Wallpaper */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-900/20 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-900/15 rounded-full blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)',
            backgroundSize: '30px 30px',
          }}
        />
      </div>

      {/* Desktop Area */}
      <main ref={desktopRef} className="flex-1 relative z-10 w-full h-full overflow-hidden">
        {openApps.snake && (
          <Window
            key={`snake-${layoutKey}`}
            title="SYNTH-SNAKE"
            defaultPosition={positions.snake}
            zIndex={activeApp === 'snake' ? 20 : 10}
            isActive={activeApp === 'snake'}
            isMinimized={minimizedApps.snake}
            onFocus={focusSnake}
            onMinimize={minimizeSnake}
            onClose={closeSnake}
            constraintsRef={desktopRef}
          >
            <SnakeGame onExit={closeSnake} />
          </Window>
        )}

        {openApps.music && (
          <Window
            key={`music-${layoutKey}`}
            title="MEDIA PLAYER"
            defaultPosition={positions.music}
            zIndex={activeApp === 'music' ? 20 : 10}
            isActive={activeApp === 'music'}
            isMinimized={minimizedApps.music}
            onFocus={focusMusic}
            onMinimize={minimizeMusic}
            onClose={closeMusic}
            constraintsRef={desktopRef}
          >
            <MusicPlayer />
          </Window>
        )}
      </main>

      {/* Dock / Taskbar */}
      <footer className="h-14 z-50 flex items-center justify-between px-6 border-t border-white/10 shrink-0 bg-black/40 backdrop-blur-3xl shadow-[0_-10px_30px_rgba(0,0,0,0.5)]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={resetDesktop}
            title="Reset window layout"
            aria-label="Reset window layout"
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-purple-500 flex items-center justify-center shadow-[0_0_15px_rgba(52,211,153,0.3)] hover:scale-105 hover:shadow-[0_0_25px_rgba(168,85,247,0.45)] transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-white" />
          </button>
          <div className="h-6 w-[1px] bg-white/20 mx-1" />

          {/* App Icons */}
          <button
            type="button"
            onClick={() => handleDockClick('snake')}
            className={`relative p-2 rounded-xl transition-all cursor-pointer ${
              openApps.snake && !minimizedApps.snake
                ? 'bg-white/10 shadow-[0_0_10px_rgba(255,255,255,0.1)] ring-1 ring-white/20'
                : openApps.snake
                  ? 'bg-white/5 opacity-80 hover:opacity-100'
                  : 'hover:bg-white/5 opacity-50 hover:opacity-100'
            }`}
            title="Synth-Snake"
            aria-label="Toggle Synth-Snake"
          >
            <Gamepad2 className="w-6 h-6 text-emerald-400" />
            {openApps.snake && (
              <span
                className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-0.5 rounded-full ${
                  activeApp === 'snake' && !minimizedApps.snake ? 'bg-emerald-400' : 'bg-white/40'
                }`}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleDockClick('music')}
            className={`relative p-2 rounded-xl transition-all cursor-pointer ${
              openApps.music && !minimizedApps.music
                ? 'bg-white/10 shadow-[0_0_10px_rgba(255,255,255,0.1)] ring-1 ring-white/20'
                : openApps.music
                  ? 'bg-white/5 opacity-80 hover:opacity-100'
                  : 'hover:bg-white/5 opacity-50 hover:opacity-100'
            }`}
            title="Media Player"
            aria-label="Toggle Media Player"
          >
            <Music className="w-6 h-6 text-pink-400" />
            {openApps.music && (
              <span
                className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-0.5 rounded-full ${
                  activeApp === 'music' && !minimizedApps.music ? 'bg-pink-400' : 'bg-white/40'
                }`}
              />
            )}
          </button>
        </div>

        <TaskbarClock />
      </footer>
    </div>
  );
}
