import { GameMode, GameSettings, ProgressData, ScoreEntry } from './types';

const STORAGE_KEY = 'synth_snake_progress_v2';
const LEGACY_HIGH_SCORE_KEY = 'synth_snake_high_score';

const DEFAULT_SETTINGS: GameSettings = {
  sfxEnabled: true,
  musicEnabled: false,
  timeAttackDuration: 60,
  showGrid: true,
  touchControls: 'auto',
};

function createDefaultProgress(): ProgressData {
  let legacyBest = 0;
  try {
    const raw = localStorage.getItem(LEGACY_HIGH_SCORE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    if (Number.isFinite(parsed) && parsed > 0) legacyBest = parsed;
  } catch {
    // ignore storage errors
  }

  return {
    highScores: {
      classic: legacyBest,
      borderless: 0,
      speed: 0,
      'time-attack': 0,
      maze: 0,
      campaign: 0,
    },
    recentScores: [],
    unlockedMazeLevel: 1,
    completedMazes: [],
    unlockedStage: 1,
    stageStars: {},
    badges: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadProgress(): ProgressData {
  const defaults = createDefaultProgress();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ProgressData>;
    return {
      ...defaults,
      ...parsed,
      highScores: { ...defaults.highScores, ...(parsed.highScores ?? {}) },
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      completedMazes: Array.isArray(parsed.completedMazes) ? parsed.completedMazes : [],
      recentScores: Array.isArray(parsed.recentScores) ? parsed.recentScores : [],
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      stageStars: parsed.stageStars ?? {},
    };
  } catch {
    return defaults;
  }
}

export function saveProgress(data: ProgressData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function recordRunScore(
  data: ProgressData,
  mode: GameMode,
  score: number,
  foodEaten: number,
  difficulty: ScoreEntry['difficulty'],
  label?: string,
): { next: ProgressData; isNewBest: boolean; newBadges: string[] } {
  const prevBest = data.highScores[mode] ?? 0;
  const isNewBest = score > prevBest;
  const newBadges: string[] = [];
  const badgeSet = new Set(data.badges);

  if (score >= 500 && !badgeSet.has('high_scorer')) {
    badgeSet.add('high_scorer');
    newBadges.push('high_scorer');
  }
  if (mode === 'borderless' && score >= 200 && !badgeSet.has('wrap_ace')) {
    badgeSet.add('wrap_ace');
    newBadges.push('wrap_ace');
  }
  if (mode === 'speed' && score >= 150 && !badgeSet.has('speed_demon')) {
    badgeSet.add('speed_demon');
    newBadges.push('speed_demon');
  }

  const entry: ScoreEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    mode,
    difficulty,
    score,
    foodEaten,
    date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    label,
  };

  const recentScores = score > 0
    ? [entry, ...data.recentScores].sort((a, b) => b.score - a.score).slice(0, 12)
    : data.recentScores;

  const next: ProgressData = {
    ...data,
    highScores: {
      ...data.highScores,
      [mode]: Math.max(prevBest, score),
    },
    recentScores,
    badges: Array.from(badgeSet),
  };

  saveProgress(next);
  return { next, isNewBest, newBadges };
}

export function unlockMazeCompletion(
  data: ProgressData,
  mazeId: number,
  totalMazes: number,
): ProgressData {
  const completedSet = new Set(data.completedMazes);
  completedSet.add(mazeId);
  const next: ProgressData = {
    ...data,
    completedMazes: Array.from(completedSet),
    unlockedMazeLevel: Math.min(totalMazes, Math.max(data.unlockedMazeLevel, mazeId + 1)),
  };
  saveProgress(next);
  return next;
}

export function unlockStageCompletion(
  data: ProgressData,
  stageId: number,
  totalStages: number,
  stars: number,
  badgeId?: string,
): { next: ProgressData; newBadge?: string } {
  const badgeSet = new Set(data.badges);
  let newBadge: string | undefined;
  if (badgeId && !badgeSet.has(badgeId)) {
    badgeSet.add(badgeId);
    newBadge = badgeId;
  }

  const prevStars = data.stageStars[stageId] ?? 0;
  const next: ProgressData = {
    ...data,
    unlockedStage: Math.min(totalStages, Math.max(data.unlockedStage, stageId + 1)),
    stageStars: {
      ...data.stageStars,
      [stageId]: Math.max(prevStars, stars),
    },
    badges: Array.from(badgeSet),
  };
  saveProgress(next);
  return { next, newBadge };
}

export function resetAllProgress(keepSettings = true): ProgressData {
  const current = loadProgress();
  const fresh = createDefaultProgress();
  fresh.highScores.classic = 0;
  if (keepSettings) {
    fresh.settings = { ...current.settings };
  }
  saveProgress(fresh);
  return fresh;
}
