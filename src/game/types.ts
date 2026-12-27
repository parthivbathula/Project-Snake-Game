export type GameMode =
  | 'classic'
  | 'borderless'
  | 'speed'
  | 'time-attack'
  | 'maze'
  | 'campaign';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type MenuScreen =
  | 'menu'
  | 'modes'
  | 'difficulty'
  | 'levels'
  | 'howto'
  | 'scores'
  | 'settings'
  | 'game';

export type PlayStatus = 'countdown' | 'playing' | 'paused' | 'gameover' | 'victory';

export type FoodType = 'standard' | 'golden' | 'frost' | 'shrink';

export interface Point {
  x: number;
  y: number;
}

export interface MovingObstacle {
  id: string;
  start: Point;
  end: Point;
  length: number;
  orientation: 'h' | 'v';
  speedMs: number;
  /** Current computed cells occupied */
  cells?: Point[];
  /** Step index along path */
  phase?: number;
  dir?: 1 | -1;
}

export interface FoodItem {
  x: number;
  y: number;
  type: FoodType;
  points: number;
  spawnedAt: number;
  /** Optional ms lifetime (used by bonus foods) */
  ttl?: number;
}

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  description: string;
  baseStepMs: number;
  minStepMs: number;
  speedRampPerFood: number;
  timeMultiplier: number;
  obstacleSpeedMultiplier: number;
  bonusChance: number;
  starBonus: number;
}

export interface ModeMeta {
  id: GameMode;
  label: string;
  shortLabel: string;
  category: string;
  description: string;
  rules: string[];
  accent: 'emerald' | 'cyan' | 'amber' | 'pink' | 'purple' | 'lime';
}

export interface MazeLevel {
  id: number;
  name: string;
  subtitle: string;
  walls: Point[];
  movingObstacles: Omit<MovingObstacle, 'cells' | 'phase' | 'dir'>[];
  checkpointTarget: number;
  wrapAround?: boolean;
}

export type StageObjectiveType = 'food' | 'score' | 'portal';

export interface CampaignStage {
  id: number;
  name: string;
  subtitle: string;
  objectiveType: StageObjectiveType;
  target: number;
  timeLimitSec?: number;
  walls: Point[];
  movingObstacles: Omit<MovingObstacle, 'cells' | 'phase' | 'dir'>[];
  portal?: Point;
  wrapAround?: boolean;
  allowBonusFood?: boolean;
  badgeId?: string;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
}

export interface ScoreEntry {
  id: string;
  mode: GameMode;
  difficulty: Difficulty;
  score: number;
  foodEaten: number;
  date: string;
  label?: string;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  timeAttackDuration: 60 | 120;
  showGrid: boolean;
  touchControls: 'auto' | 'on' | 'off';
}

export interface ProgressData {
  highScores: Record<GameMode, number>;
  recentScores: ScoreEntry[];
  unlockedMazeLevel: number;
  completedMazes: number[];
  unlockedStage: number;
  stageStars: Record<number, number>;
  badges: string[];
  settings: GameSettings;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  born: number;
  ttl: number;
}

export interface Ripple {
  x: number;
  y: number;
  color: string;
  born: number;
}

export const GRID_SIZE = 20;
export const CELL_SIZE = 22;
export const BOARD_PX = GRID_SIZE * CELL_SIZE;

export const INITIAL_SNAKE: Point[] = [
  { x: 10, y: 12 },
  { x: 10, y: 13 },
  { x: 10, y: 14 },
];
export const INITIAL_DIRECTION: Point = { x: 0, y: -1 };
