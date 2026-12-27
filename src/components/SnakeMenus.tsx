import { motion } from 'motion/react';
import {
  Play,
  Compass,
  Gauge,
  Layers,
  BookOpen,
  Trophy,
  Settings,
  Power,
  ArrowLeft,
  Lock,
  Check,
  Star,
  Volume2,
  VolumeX,
  Music,
  Grid3x3,
  Smartphone,
  RotateCcw,
  Award,
  Timer,
  Shield,
  Zap,
  Infinity as InfinityIcon,
  Flag,
} from 'lucide-react';
import { useState } from 'react';
import {
  BADGES,
  CAMPAIGN_STAGES,
  DIFFICULTIES,
  GAME_MODES,
  MAZE_LEVELS,
} from '../game/levels';
import {
  Difficulty,
  GameMode,
  GameSettings,
  MenuScreen,
  ProgressData,
} from '../game/types';
import { MenuBackdropCanvas } from './SnakeCanvas';

const MODE_ICONS: Record<GameMode, React.ComponentType<{ className?: string }>> = {
  classic: Shield,
  borderless: InfinityIcon,
  speed: Zap,
  'time-attack': Timer,
  maze: Layers,
  campaign: Flag,
};

const MODE_ACCENT_TEXT: Record<GameMode, string> = {
  classic: 'text-emerald-400',
  borderless: 'text-cyan-400',
  speed: 'text-amber-400',
  'time-attack': 'text-pink-400',
  maze: 'text-purple-400',
  campaign: 'text-lime-400',
};

const MODE_ACCENT_RING: Record<GameMode, string> = {
  classic: 'border-emerald-400/50 bg-emerald-500/10',
  borderless: 'border-cyan-400/50 bg-cyan-500/10',
  speed: 'border-amber-400/50 bg-amber-500/10',
  'time-attack': 'border-pink-400/50 bg-pink-500/10',
  maze: 'border-purple-400/50 bg-purple-500/10',
  campaign: 'border-lime-400/50 bg-lime-500/10',
};

function ScreenHeader({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to main menu"
          className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white/75 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-white/50 truncate">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
}

const TRANSITION = { duration: 0.18, ease: [0.16, 1, 0.3, 1] as const };

/* -------------------------------------------------------------------------- */
/*                                 MAIN MENU                                  */
/* -------------------------------------------------------------------------- */

interface MainMenuProps {
  mode: GameMode;
  difficulty: Difficulty;
  progress: ProgressData;
  onPlay: () => void;
  onNavigate: (screen: MenuScreen) => void;
  onExit: () => void;
  onClickSound: () => void;
}

export function MainMenu({
  mode,
  difficulty,
  progress,
  onPlay,
  onNavigate,
  onExit,
  onClickSound,
}: MainMenuProps) {
  const activeMode = GAME_MODES.find((m) => m.id === mode) ?? GAME_MODES[0];
  const activeDiff = DIFFICULTIES[difficulty];
  const bestForMode = progress.highScores[mode] ?? 0;

  const go = (screen: MenuScreen) => {
    onClickSound();
    onNavigate(screen);
  };

  const secondaryButtons: Array<{
    label: string;
    screen: MenuScreen;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { label: 'Game Mode', screen: 'modes', icon: Compass },
    { label: 'Difficulty', screen: 'difficulty', icon: Gauge },
    { label: 'Levels & Stages', screen: 'levels', icon: Layers },
    { label: 'How to Play', screen: 'howto', icon: BookOpen },
    { label: 'High Scores', screen: 'scores', icon: Trophy },
    { label: 'Settings', screen: 'settings', icon: Settings },
  ];

  return (
    <motion.div
      key="menu"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={TRANSITION}
      className="relative w-full h-full min-h-[450px] flex flex-col items-center justify-between p-5 sm:p-7 overflow-hidden rounded-2xl bg-zinc-950/75"
    >
      <MenuBackdropCanvas />

      {/* Title Block */}
      <div className="relative z-10 text-center flex flex-col items-center gap-2 pt-2">
        <p className="text-xs font-mono text-emerald-400 tracking-widest uppercase">
          Synth Arcade
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
          Synth Snake
        </h1>
        <p className="text-xs text-white/55 font-mono tabular-nums flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
          <span>{activeMode.label}</span>
          <span aria-hidden="true">·</span>
          <span>{activeDiff.label}</span>
          <span aria-hidden="true">·</span>
          <span>Best {bestForMode}</span>
        </p>
      </div>

      {/* Primary Play Action + Menu Grid */}
      <div className="relative z-10 w-full max-w-md flex flex-col gap-3">
        <button
          type="button"
          onClick={() => {
            onClickSound();
            onPlay();
          }}
          className="w-full py-3.5 px-6 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-bold text-sm tracking-wide flex items-center justify-center gap-2.5 shadow-[0_8px_30px_rgba(52,211,153,0.3)] hover:scale-[1.015] active:scale-[0.985] transition-all cursor-pointer whitespace-nowrap"
        >
          <Play className="w-4 h-4 fill-current" />
          Play Game
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          {secondaryButtons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.screen}
                type="button"
                onClick={() => go(btn.screen)}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 hover:border-white/20 text-white/85 hover:text-white text-xs sm:text-sm font-medium transition-all cursor-pointer whitespace-nowrap"
              >
                <Icon className="w-4 h-4 text-emerald-400/90 shrink-0" />
                <span className="truncate">{btn.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Row: Exit / Restart hint */}
      <div className="relative z-10 w-full flex items-center justify-between text-xs text-white/45 pt-2">
        <span className="font-mono text-[11px] hidden sm:inline">
          Enter to play · Arrows / WASD to steer
        </span>
        <button
          type="button"
          onClick={() => {
            onClickSound();
            onExit();
          }}
          className="flex items-center gap-1.5 text-white/55 hover:text-pink-400 transition-colors cursor-pointer ml-auto whitespace-nowrap"
        >
          <Power className="w-3.5 h-3.5" />
          Exit
        </button>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 MODE SELECT                                */
/* -------------------------------------------------------------------------- */

export function ModeSelectScreen({
  selectedMode,
  highScores,
  onSelect,
  onBack,
  onStartMode,
}: {
  selectedMode: GameMode;
  highScores: Record<GameMode, number>;
  onSelect: (mode: GameMode) => void;
  onBack: () => void;
  onStartMode: (mode: GameMode) => void;
}) {
  return (
    <motion.div
      key="modes"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={TRANSITION}
      className="w-full h-full min-h-[450px] flex flex-col gap-4 p-4 sm:p-5 bg-zinc-950/75 rounded-2xl overflow-hidden"
    >
      <ScreenHeader
        title="Select Game Mode"
        subtitle="Choose how you want to play"
        onBack={onBack}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-1 flex-1">
        {GAME_MODES.map((m) => {
          const Icon = MODE_ICONS[m.id];
          const active = selectedMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelect(m.id)}
              onDoubleClick={() => onStartMode(m.id)}
              className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2 ${
                active
                  ? MODE_ACCENT_RING[m.id]
                  : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${MODE_ACCENT_TEXT[m.id]}`} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{m.label}</p>
                    <p className="text-[11px] text-white/50 truncate">{m.category}</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-white/55 tabular-nums shrink-0">
                  Best {highScores[m.id] ?? 0}
                </span>
              </div>
              <p className="text-xs text-white/65 leading-relaxed">{m.description}</p>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl text-xs font-medium text-white/65 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
        >
          Back
        </button>
        <button
          type="button"
          onClick={() => onStartMode(selectedMode)}
          className="px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          Play {GAME_MODES.find((m) => m.id === selectedMode)?.shortLabel}
        </button>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             DIFFICULTY SELECT                              */
/* -------------------------------------------------------------------------- */

export function DifficultySelectScreen({
  selected,
  onSelect,
  onBack,
  onPlay,
}: {
  selected: Difficulty;
  onSelect: (diff: Difficulty) => void;
  onBack: () => void;
  onPlay: () => void;
}) {
  const order: Difficulty[] = ['easy', 'medium', 'hard'];
  const colors: Record<Difficulty, string> = {
    easy: 'text-emerald-400',
    medium: 'text-amber-400',
    hard: 'text-pink-400',
  };
  const rings: Record<Difficulty, string> = {
    easy: 'border-emerald-400/50 bg-emerald-500/10',
    medium: 'border-amber-400/50 bg-amber-500/10',
    hard: 'border-pink-400/50 bg-pink-500/10',
  };

  return (
    <motion.div
      key="difficulty"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={TRANSITION}
      className="w-full h-full min-h-[450px] flex flex-col gap-4 p-4 sm:p-5 bg-zinc-950/75 rounded-2xl overflow-hidden"
    >
      <ScreenHeader
        title="Select Difficulty"
        subtitle="Adjusts speed, obstacle pace, and timers"
        onBack={onBack}
      />

      <div className="flex flex-col gap-3 flex-1 justify-center">
        {order.map((id) => {
          const cfg = DIFFICULTIES[id];
          const active = selected === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                active
                  ? rings[id]
                  : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className={`text-base font-bold ${colors[id]}`}>
                    {cfg.label}
                  </span>
                  {active && <Check className="w-4 h-4 text-white/80" />}
                </div>
                <p className="text-xs text-white/65 mt-1">{cfg.description}</p>
                <p className="text-[11px] font-mono text-white/45 mt-2 tabular-nums">
                  {Math.round(1000 / cfg.baseStepMs)} steps/sec · Timer ×{cfg.timeMultiplier.toFixed(2)} · Bonus {Math.round(cfg.bonusChance * 100)}%
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl text-xs font-medium text-white/65 hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
        >
          Back
        </button>
        <button
          type="button"
          onClick={onPlay}
          className="px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          Start Game
        </button>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                        LEVELS & CAMPAIGN SELECT                            */
/* -------------------------------------------------------------------------- */

export function LevelsScreen({
  progress,
  onStartMaze,
  onStartStage,
  onBack,
  initialTab = 'campaign',
}: {
  progress: ProgressData;
  onStartMaze: (mazeId: number) => void;
  onStartStage: (stageId: number) => void;
  onBack: () => void;
  initialTab?: 'campaign' | 'maze';
}) {
  const [tab, setTab] = useState<'campaign' | 'maze'>(initialTab);
  const completedStagesCount = Object.keys(progress.stageStars).length;
  const totalStars = Object.values(progress.stageStars).reduce((a, b) => a + b, 0);

  return (
    <motion.div
      key="levels"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={TRANSITION}
      className="w-full h-full min-h-[450px] flex flex-col gap-3.5 p-4 sm:p-5 bg-zinc-950/75 rounded-2xl overflow-hidden"
    >
      <ScreenHeader
        title="Levels & Stages"
        subtitle={
          tab === 'campaign'
            ? `${completedStagesCount}/${CAMPAIGN_STAGES.length} stages cleared · ${totalStars}/${CAMPAIGN_STAGES.length * 3} stars`
            : `${progress.completedMazes.length}/${MAZE_LEVELS.length} mazes cleared`
        }
        onBack={onBack}
      />

      {/* Interactive segmented tabs */}
      <div className="flex items-center gap-1 p-1 bg-white/5 rounded-xl self-start shrink-0">
        <button
          type="button"
          onClick={() => setTab('campaign')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'campaign'
              ? 'bg-emerald-400 text-zinc-950 font-semibold'
              : 'text-white/65 hover:text-white'
          }`}
        >
          Campaign Stages (8)
        </button>
        <button
          type="button"
          onClick={() => setTab('maze')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'maze'
              ? 'bg-purple-400 text-zinc-950 font-semibold'
              : 'text-white/65 hover:text-white'
          }`}
        >
          Maze Arenas (5)
        </button>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden shrink-0">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${
            tab === 'campaign' ? 'bg-lime-400' : 'bg-purple-400'
          }`}
          style={{
            width: `${
              tab === 'campaign'
                ? (completedStagesCount / CAMPAIGN_STAGES.length) * 100
                : (progress.completedMazes.length / MAZE_LEVELS.length) * 100
            }%`,
          }}
        />
      </div>

      {tab === 'campaign' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-1 flex-1">
          {CAMPAIGN_STAGES.map((stage) => {
            const unlocked = stage.id <= progress.unlockedStage;
            const stars = progress.stageStars[stage.id] ?? 0;
            const goalLabel =
              stage.objectiveType === 'food'
                ? `${stage.target} nodes`
                : stage.objectiveType === 'score'
                  ? `${stage.target} pts`
                  : `${stage.target} nodes + portal`;

            return (
              <button
                key={stage.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onStartStage(stage.id)}
                className={`text-left p-3 rounded-2xl border transition-all flex flex-col gap-1.5 ${
                  unlocked
                    ? 'bg-white/[0.03] border-white/10 hover:bg-white/[0.08] hover:border-lime-400/40 cursor-pointer'
                    : 'bg-white/[0.015] border-white/5 opacity-45 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-white/50 tabular-nums">
                    Stage {stage.id}
                  </span>
                  {unlocked ? (
                    <div className="flex items-center gap-0.5" aria-label={`${stars} of 3 stars`}>
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= stars ? 'text-amber-400 fill-amber-400' : 'text-white/20'
                          }`}
                        />
                      ))}
                    </div>
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-white/40" />
                  )}
                </div>
                <p className="text-sm font-semibold text-white truncate">{stage.name}</p>
                <p className="text-[11px] text-white/55 font-mono tabular-nums">
                  Goal: {goalLabel}
                  {stage.timeLimitSec ? ` · ${stage.timeLimitSec}s` : ''}
                  {stage.movingObstacles.length > 0 ? ` · ${stage.movingObstacles.length} patrol` : ''}
                </p>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-1 flex-1">
          {MAZE_LEVELS.map((maze) => {
            const unlocked = maze.id <= progress.unlockedMazeLevel;
            const cleared = progress.completedMazes.includes(maze.id);
            return (
              <button
                key={maze.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onStartMaze(maze.id)}
                className={`text-left p-3.5 rounded-2xl border transition-all flex flex-col gap-1.5 ${
                  unlocked
                    ? 'bg-white/[0.03] border-white/10 hover:bg-white/[0.08] hover:border-purple-400/40 cursor-pointer'
                    : 'bg-white/[0.015] border-white/5 opacity-45 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-purple-300/80 tabular-nums">
                    Maze {maze.id}
                  </span>
                  {!unlocked ? (
                    <Lock className="w-3.5 h-3.5 text-white/40" />
                  ) : cleared ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : null}
                </div>
                <p className="text-sm font-semibold text-white truncate">{maze.name}</p>
                <p className="text-xs text-white/55 leading-snug">{maze.subtitle}</p>
                <p className="text-[11px] font-mono text-white/45 mt-1 tabular-nums">
                  Target {maze.checkpointTarget} nodes · {maze.movingObstacles.length} moving
                </p>
              </button>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                 HOW TO PLAY                                */
/* -------------------------------------------------------------------------- */

export function HowToPlayScreen({ onBack }: { onBack: () => void }) {
  return (
    <motion.div
      key="howto"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={TRANSITION}
      className="w-full h-full min-h-[450px] flex flex-col gap-4 p-4 sm:p-5 bg-zinc-950/75 rounded-2xl overflow-hidden"
    >
      <ScreenHeader
        title="How to Play"
        subtitle="Controls, pickups, and game mode rules"
        onBack={onBack}
      />

      <div className="flex flex-col gap-4 overflow-y-auto pr-1 flex-1 text-xs text-white/75 leading-relaxed">
        <section className="space-y-1.5">
          <h3 className="text-sm font-semibold text-white">Controls</h3>
          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
            <div className="flex items-center justify-between py-1.5 border-b border-white/10">
              <span className="text-white/50">Move</span>
              <span className="text-white">Arrows / WASD</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-white/10">
              <span className="text-white/50">Pause</span>
              <span className="text-white">Space / Esc</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-white/10">
              <span className="text-white/50">Confirm</span>
              <span className="text-white">Enter</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-white/10">
              <span className="text-white/50">Touch</span>
              <span className="text-white">Swipe / D-Pad</span>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Pickups</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
              <span className="w-3.5 h-3.5 rounded-full bg-pink-500 shadow-[0_0_8px_#f472b6] shrink-0" />
              <div>
                <p className="font-semibold text-white">Energy Node · +10 pts</p>
                <p className="text-white/50 text-[11px]">Grows snake by 1 segment</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
              <span className="w-3.5 h-3.5 rotate-45 bg-amber-400 shadow-[0_0_8px_#fbbf24] shrink-0" />
              <div>
                <p className="font-semibold text-white">Golden Diamond · +30 pts</p>
                <p className="text-white/50 text-[11px]">Bonus points before it fades</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
              <span className="w-3.5 h-3.5 rounded-sm bg-cyan-400 shadow-[0_0_8px_#22d3ee] shrink-0" />
              <div>
                <p className="font-semibold text-white">Frost Crystal · +15 pts</p>
                <p className="text-white/50 text-[11px]">Slows movement briefly</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-purple-400 shrink-0" />
              <div>
                <p className="font-semibold text-white">Shrink Ring · +20 pts</p>
                <p className="text-white/50 text-[11px]">Trims tail length by 2</p>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-1.5">
          <h3 className="text-sm font-semibold text-white">Tips</h3>
          <ul className="list-disc pl-4 space-y-1 text-white/65">
            <li>Rapid two-key turns are buffered so you can corner tightly without reversing into yourself.</li>
            <li>In Campaign portal stages, collect the target nodes first to activate the glowing lime exit beacon.</li>
            <li>Moving patrol walls are shown in red with diagonal stripes—time your crossings carefully.</li>
          </ul>
        </section>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           HIGH SCORES & BADGES                             */
/* -------------------------------------------------------------------------- */

export function HighScoresScreen({
  progress,
  onResetScores,
  onBack,
}: {
  progress: ProgressData;
  onResetScores: () => void;
  onBack: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <motion.div
      key="scores"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={TRANSITION}
      className="w-full h-full min-h-[450px] flex flex-col gap-4 p-4 sm:p-5 bg-zinc-950/75 rounded-2xl overflow-hidden"
    >
      <ScreenHeader
        title="High Scores & Badges"
        subtitle={`${progress.badges.length}/${BADGES.length} achievement badges unlocked`}
        onBack={onBack}
      />

      <div className="flex flex-col gap-4 overflow-y-auto pr-1 flex-1">
        {/* Per-mode bests */}
        <section className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {GAME_MODES.map((m) => (
            <div
              key={m.id}
              className="p-3 rounded-xl bg-white/[0.03] border border-white/10"
            >
              <p className="text-[11px] text-white/50 truncate">{m.label}</p>
              <p className={`text-xl font-mono font-bold tabular-nums mt-0.5 ${MODE_ACCENT_TEXT[m.id]}`}>
                {(progress.highScores[m.id] ?? 0).toString().padStart(4, '0')}
              </p>
            </div>
          ))}
        </section>

        {/* Badges */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-white/75 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-amber-400" />
            Achievement Badges
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {BADGES.map((b) => {
              const earned = progress.badges.includes(b.id);
              return (
                <div
                  key={b.id}
                  className={`p-2.5 rounded-xl border text-left ${
                    earned
                      ? 'bg-amber-500/10 border-amber-400/35 text-amber-100'
                      : 'bg-white/[0.02] border-white/5 text-white/35'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{b.name}</p>
                  <p className="text-[10px] opacity-75 truncate">{b.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Top Runs */}
        {progress.recentScores.length > 0 && (
          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold text-white/75">Top Runs</h3>
            <div className="divide-y divide-white/5 text-xs font-mono">
              {progress.recentScores.slice(0, 6).map((entry) => (
                <div
                  key={entry.id}
                  className="py-1.5 flex items-center justify-between gap-2 text-white/70"
                >
                  <span className="truncate font-sans">
                    {entry.label ?? GAME_MODES.find((m) => m.id === entry.mode)?.shortLabel ?? entry.mode}
                    <span className="text-white/40"> · {entry.difficulty} · {entry.date}</span>
                  </span>
                  <span className="text-emerald-400 font-bold tabular-nums shrink-0">
                    {entry.score}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-white/10 shrink-0">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="text-xs text-white/45 hover:text-pink-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            Reset progress
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-pink-300">Clear all scores & unlocks?</span>
            <button
              type="button"
              onClick={() => {
                onResetScores();
                setConfirmReset(false);
              }}
              className="px-2.5 py-1 rounded-lg bg-pink-500/20 text-pink-300 hover:bg-pink-500/30 text-xs font-semibold cursor-pointer"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-2 py-1 text-xs text-white/60 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-white/80 cursor-pointer whitespace-nowrap"
        >
          Done
        </button>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  SETTINGS                                  */
/* -------------------------------------------------------------------------- */

export function SettingsScreen({
  settings,
  onUpdate,
  onResetProgress,
  onBack,
}: {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onBack: () => void;
}) {
  return (
    <motion.div
      key="settings"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={TRANSITION}
      className="w-full h-full min-h-[450px] flex flex-col gap-4 p-4 sm:p-5 bg-zinc-950/75 rounded-2xl overflow-hidden"
    >
      <ScreenHeader
        title="Settings"
        subtitle="Audio, timer duration, and visual options"
        onBack={onBack}
      />

      <div className="flex flex-col gap-2.5 flex-1 overflow-y-auto pr-1">
        {/* SFX */}
        <button
          type="button"
          onClick={() => onUpdate({ sfxEnabled: !settings.sfxEnabled })}
          className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10 hover:bg-white/[0.06] cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            {settings.sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/40" />
            )}
            <div>
              <p className="text-sm font-medium text-white">Sound Effects</p>
              <p className="text-[11px] text-white/50">Beeps for food, countdowns, and alerts</p>
            </div>
          </div>
          <span className={`text-xs font-mono font-bold ${settings.sfxEnabled ? 'text-emerald-400' : 'text-white/40'}`}>
            {settings.sfxEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Background Music */}
        <button
          type="button"
          onClick={() => onUpdate({ musicEnabled: !settings.musicEnabled })}
          className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10 hover:bg-white/[0.06] cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <Music className={`w-4 h-4 ${settings.musicEnabled ? 'text-emerald-400' : 'text-white/40'}`} />
            <div>
              <p className="text-sm font-medium text-white">Synth Background Music</p>
              <p className="text-[11px] text-white/50">Built-in ambient arcade loop</p>
            </div>
          </div>
          <span className={`text-xs font-mono font-bold ${settings.musicEnabled ? 'text-emerald-400' : 'text-white/40'}`}>
            {settings.musicEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Time Attack Duration */}
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
          <div className="flex items-center gap-3">
            <Timer className="w-4 h-4 text-pink-400" />
            <div>
              <p className="text-sm font-medium text-white">Time Attack Timer</p>
              <p className="text-[11px] text-white/50">Duration for timed blitz runs</p>
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 bg-black/30 rounded-lg">
            {([60, 120] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onUpdate({ timeAttackDuration: sec })}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold cursor-pointer ${
                  settings.timeAttackDuration === sec
                    ? 'bg-pink-500 text-white'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        {/* Grid Dots */}
        <button
          type="button"
          onClick={() => onUpdate({ showGrid: !settings.showGrid })}
          className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10 hover:bg-white/[0.06] cursor-pointer text-left"
        >
          <div className="flex items-center gap-3">
            <Grid3x3 className={`w-4 h-4 ${settings.showGrid ? 'text-emerald-400' : 'text-white/40'}`} />
            <div>
              <p className="text-sm font-medium text-white">Arena Grid Dots</p>
              <p className="text-[11px] text-white/50">Subtle guides for precise turning</p>
            </div>
          </div>
          <span className={`text-xs font-mono font-bold ${settings.showGrid ? 'text-emerald-400' : 'text-white/40'}`}>
            {settings.showGrid ? 'ON' : 'OFF'}
          </span>
        </button>

        {/* Touch Controls */}
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
          <div className="flex items-center gap-3">
            <Smartphone className="w-4 h-4 text-cyan-400" />
            <div>
              <p className="text-sm font-medium text-white">On-Screen D-Pad</p>
              <p className="text-[11px] text-white/50">Touch directional buttons</p>
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 bg-black/30 rounded-lg">
            {(['auto', 'on', 'off'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onUpdate({ touchControls: opt })}
                className={`px-2 py-1 rounded-md text-[11px] font-mono uppercase font-semibold cursor-pointer ${
                  settings.touchControls === opt
                    ? 'bg-cyan-400 text-zinc-950'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-white/10 shrink-0">
        <button
          type="button"
          onClick={onResetProgress}
          className="flex items-center gap-1.5 text-xs text-white/50 hover:text-pink-400 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset All Progress
        </button>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-white/85 cursor-pointer"
        >
          Done
        </button>
      </div>
    </motion.div>
  );
}
