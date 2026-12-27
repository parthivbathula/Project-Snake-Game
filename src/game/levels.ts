import { BadgeDef, CampaignStage, Difficulty, DifficultyConfig, MazeLevel, ModeMeta, Point } from './types';

function rect(x1: number, y1: number, x2: number, y2: number): Point[] {
  const pts: Point[] = [];
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      pts.push({ x, y });
    }
  }
  return pts;
}

function dedupe(pts: Point[]): Point[] {
  const seen = new Set<string>();
  const out: Point[] = [];
  for (const p of pts) {
    // Keep spawn corridor (10, 9..15) safe for every level
    if (p.x === 10 && p.y >= 9 && p.y <= 15) continue;
    const key = `${p.x},${p.y}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(p);
    }
  }
  return out;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    description: 'Relaxed pace, generous timers, and slower patrol obstacles.',
    baseStepMs: 185,
    minStepMs: 95,
    speedRampPerFood: 3,
    timeMultiplier: 1.25,
    obstacleSpeedMultiplier: 1.35,
    bonusChance: 0.25,
    starBonus: 1,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    description: 'Balanced arcade speed, steady acceleration, and standard timers.',
    baseStepMs: 140,
    minStepMs: 65,
    speedRampPerFood: 4.5,
    timeMultiplier: 1.0,
    obstacleSpeedMultiplier: 1.0,
    bonusChance: 0.3,
    starBonus: 2,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    description: 'Fast movement, tighter countdowns, and brisk moving sentinels.',
    baseStepMs: 105,
    minStepMs: 46,
    speedRampPerFood: 5.5,
    timeMultiplier: 0.8,
    obstacleSpeedMultiplier: 0.72,
    bonusChance: 0.35,
    starBonus: 3,
  },
};

export const GAME_MODES: ModeMeta[] = [
  {
    id: 'classic',
    label: 'Classic',
    shortLabel: 'Classic',
    category: 'Walled Arena',
    description: 'Bounded arena with progressive speed. Hit a wall or your tail and it is game over.',
    rules: ['Solid arena walls', 'Speed rises as score grows', 'Bonus foods boost score'],
    accent: 'emerald',
  },
  {
    id: 'borderless',
    label: 'Borderless',
    shortLabel: 'Wrap',
    category: 'Wrap-Around',
    description: 'Slip through any edge and emerge on the opposite side. Only your own body stops you.',
    rules: ['Edges wrap seamlessly', 'Self-collision ends run', 'High-flow endless chase'],
    accent: 'cyan',
  },
  {
    id: 'speed',
    label: 'Speed Challenge',
    shortLabel: 'Speed',
    category: 'Speed & Endurance',
    description: 'Accelerates sharply with every item collected. Built to test pure reaction timing.',
    rules: ['Aggressive speed ramp', 'Extra golden bonus drops', 'High-risk walled arena'],
    accent: 'amber',
  },
  {
    id: 'time-attack',
    label: 'Time Attack',
    shortLabel: 'Timed',
    category: 'Countdown Blitz',
    description: 'Race a 60s or 120s countdown timer to rack up the highest possible score before zero.',
    rules: ['Configurable 60s / 120s timer', 'Wrap edges keep momentum', 'Golden bonuses worth +30'],
    accent: 'pink',
  },
  {
    id: 'maze',
    label: 'Maze & Obstacles',
    shortLabel: 'Maze',
    category: 'Static & Moving Walls',
    description: 'Five escalating arenas featuring static barriers, patrol drones, and checkpoints.',
    rules: ['5 handcrafted maze levels', 'Static + moving obstacles', 'Hit checkpoint target to clear'],
    accent: 'purple',
  },
  {
    id: 'campaign',
    label: 'Campaign',
    shortLabel: 'Stages',
    category: 'Puzzle Progression',
    description: 'Eight stage-based challenges mixing food targets, timers, mazes, sentinels, and portals.',
    rules: ['8 unlockable stages', 'Stars, badges & portal exits', 'Full campaign completion'],
    accent: 'lime',
  },
];

export const MAZE_LEVELS: MazeLevel[] = [
  {
    id: 1,
    name: 'Corner Pillars',
    subtitle: 'Four symmetric pillars guard the quadrants.',
    checkpointTarget: 8,
    walls: dedupe([
      ...rect(3, 3, 5, 5),
      ...rect(14, 3, 16, 5),
      ...rect(3, 14, 5, 16),
      ...rect(14, 14, 16, 16),
    ]),
    movingObstacles: [],
  },
  {
    id: 2,
    name: 'Twin Gates',
    subtitle: 'Split barrier walls with a patrolling center bar.',
    checkpointTarget: 10,
    walls: dedupe([
      ...rect(2, 6, 7, 6),
      ...rect(12, 6, 17, 6),
      ...rect(2, 13, 6, 13),
      ...rect(13, 13, 17, 13),
    ]),
    movingObstacles: [
      {
        id: 'm2-patrol',
        start: { x: 4, y: 9 },
        end: { x: 13, y: 9 },
        length: 3,
        orientation: 'h',
        speedMs: 360,
      },
    ],
  },
  {
    id: 3,
    name: 'Diamond Court',
    subtitle: 'Stepped inner court with dual side guards.',
    checkpointTarget: 12,
    walls: dedupe([
      ...rect(8, 3, 11, 3),
      ...rect(6, 4, 7, 4),
      ...rect(12, 4, 13, 4),
      ...rect(8, 16, 11, 16),
      ...rect(6, 15, 7, 15),
      ...rect(12, 15, 13, 15),
      ...rect(3, 8, 3, 11),
      ...rect(16, 8, 16, 11),
    ]),
    movingObstacles: [
      {
        id: 'm3-left',
        start: { x: 5, y: 6 },
        end: { x: 5, y: 11 },
        length: 2,
        orientation: 'v',
        speedMs: 320,
      },
      {
        id: 'm3-right',
        start: { x: 14, y: 11 },
        end: { x: 14, y: 6 },
        length: 2,
        orientation: 'v',
        speedMs: 320,
      },
    ],
  },
  {
    id: 4,
    name: 'Corridor Run',
    subtitle: 'Staggered vertical baffles with sweeping blockers.',
    checkpointTarget: 14,
    walls: dedupe([
      ...rect(4, 2, 4, 8),
      ...rect(4, 12, 4, 17),
      ...rect(15, 2, 15, 7),
      ...rect(15, 11, 15, 17),
      ...rect(9, 5, 11, 5),
      ...rect(9, 14, 9, 14),
    ]),
    movingObstacles: [
      {
        id: 'm4-top',
        start: { x: 6, y: 3 },
        end: { x: 12, y: 3 },
        length: 2,
        orientation: 'h',
        speedMs: 280,
      },
      {
        id: 'm4-mid',
        start: { x: 12, y: 10 },
        end: { x: 6, y: 10 },
        length: 2,
        orientation: 'h',
        speedMs: 310,
      },
    ],
  },
  {
    id: 5,
    name: 'Vault Core',
    subtitle: 'Heavy armored frame and three active sentinels.',
    checkpointTarget: 16,
    walls: dedupe([
      ...rect(2, 2, 4, 2),
      ...rect(2, 3, 2, 4),
      ...rect(15, 2, 17, 2),
      ...rect(17, 3, 17, 4),
      ...rect(2, 17, 4, 17),
      ...rect(2, 15, 2, 16),
      ...rect(15, 17, 17, 17),
      ...rect(17, 15, 17, 16),
      ...rect(7, 7, 8, 7),
      ...rect(11, 7, 12, 7),
      ...rect(7, 11, 8, 11),
      ...rect(11, 11, 12, 11),
    ]),
    movingObstacles: [
      {
        id: 'm5-top',
        start: { x: 5, y: 4 },
        end: { x: 13, y: 4 },
        length: 2,
        orientation: 'h',
        speedMs: 250,
      },
      {
        id: 'm5-bot',
        start: { x: 13, y: 15 },
        end: { x: 5, y: 15 },
        length: 2,
        orientation: 'h',
        speedMs: 250,
      },
      {
        id: 'm5-side',
        start: { x: 14, y: 6 },
        end: { x: 14, y: 12 },
        length: 2,
        orientation: 'v',
        speedMs: 300,
      },
    ],
  },
];

export const CAMPAIGN_STAGES: CampaignStage[] = [
  {
    id: 1,
    name: 'First Harvest',
    subtitle: 'Collect 8 energy nodes to open the campaign.',
    objectiveType: 'food',
    target: 8,
    walls: [],
    movingObstacles: [],
    allowBonusFood: true,
    badgeId: 'first_bite',
  },
  {
    id: 2,
    name: 'Score Surge',
    subtitle: 'Reach 150 points using bonus golden pickups.',
    objectiveType: 'score',
    target: 150,
    walls: dedupe([...rect(4, 4, 5, 4), ...rect(14, 4, 15, 4), ...rect(4, 15, 5, 15), ...rect(14, 15, 15, 15)]),
    movingObstacles: [],
    allowBonusFood: true,
    badgeId: 'golden_hunter',
  },
  {
    id: 3,
    name: 'Twin Channels',
    subtitle: 'Weave through barrier walls and collect 10 nodes.',
    objectiveType: 'food',
    target: 10,
    walls: dedupe([
      ...rect(3, 6, 8, 6),
      ...rect(11, 6, 16, 6),
      ...rect(3, 13, 6, 13),
      ...rect(13, 13, 16, 13),
    ]),
    movingObstacles: [],
    allowBonusFood: true,
    badgeId: 'maze_runner',
  },
  {
    id: 4,
    name: 'Clockwork Sprint',
    subtitle: 'Collect 10 nodes before the timer runs out.',
    objectiveType: 'food',
    target: 10,
    timeLimitSec: 55,
    wrapAround: true,
    walls: dedupe([...rect(7, 7, 8, 8), ...rect(12, 7, 13, 8)]),
    movingObstacles: [],
    allowBonusFood: true,
    badgeId: 'time_master',
  },
  {
    id: 5,
    name: 'Sentinel Patrol',
    subtitle: 'Dodge two moving barriers and grab 12 nodes.',
    objectiveType: 'food',
    target: 12,
    walls: dedupe([...rect(2, 2, 3, 3), ...rect(16, 2, 17, 3), ...rect(2, 16, 3, 17), ...rect(16, 16, 17, 17)]),
    movingObstacles: [
      {
        id: 'c5-a',
        start: { x: 4, y: 5 },
        end: { x: 13, y: 5 },
        length: 3,
        orientation: 'h',
        speedMs: 320,
      },
      {
        id: 'c5-b',
        start: { x: 13, y: 15 },
        end: { x: 4, y: 15 },
        length: 3,
        orientation: 'h',
        speedMs: 320,
      },
    ],
    allowBonusFood: true,
    badgeId: 'sentinel_dodger',
  },
  {
    id: 6,
    name: 'Exit Beacon',
    subtitle: 'Collect 6 nodes to power up the top portal, then enter it.',
    objectiveType: 'portal',
    target: 6,
    portal: { x: 10, y: 2 },
    walls: dedupe([
      ...rect(5, 4, 8, 4),
      ...rect(12, 4, 15, 4),
      ...rect(5, 10, 5, 14),
      ...rect(14, 10, 14, 14),
    ]),
    movingObstacles: [
      {
        id: 'c6-guard',
        start: { x: 7, y: 8 },
        end: { x: 11, y: 8 },
        length: 2,
        orientation: 'h',
        speedMs: 340,
      },
    ],
    allowBonusFood: true,
    badgeId: 'portal_walker',
  },
  {
    id: 7,
    name: 'Frost & Fire',
    subtitle: 'Score 260 points in a tight labyrinth with moving guards.',
    objectiveType: 'score',
    target: 260,
    walls: dedupe([
      ...rect(3, 4, 3, 10),
      ...rect(16, 4, 16, 10),
      ...rect(6, 5, 8, 5),
      ...rect(12, 5, 14, 5),
      ...rect(6, 15, 8, 15),
      ...rect(12, 15, 14, 15),
    ]),
    movingObstacles: [
      {
        id: 'c7-top',
        start: { x: 6, y: 3 },
        end: { x: 12, y: 3 },
        length: 2,
        orientation: 'h',
        speedMs: 280,
      },
      {
        id: 'c7-bot',
        start: { x: 12, y: 11 },
        end: { x: 6, y: 11 },
        length: 2,
        orientation: 'h',
        speedMs: 300,
      },
    ],
    allowBonusFood: true,
    badgeId: 'frost_master',
  },
  {
    id: 8,
    name: 'Grand Gauntlet',
    subtitle: 'Collect 10 nodes and escape through the summit portal in 90s.',
    objectiveType: 'portal',
    target: 10,
    timeLimitSec: 90,
    portal: { x: 10, y: 1 },
    walls: dedupe([
      ...rect(3, 3, 6, 3),
      ...rect(14, 3, 17, 3),
      ...rect(3, 16, 6, 16),
      ...rect(14, 16, 17, 16),
      ...rect(7, 8, 7, 11),
      ...rect(13, 8, 13, 11),
    ]),
    movingObstacles: [
      {
        id: 'c8-a',
        start: { x: 5, y: 5 },
        end: { x: 13, y: 5 },
        length: 2,
        orientation: 'h',
        speedMs: 250,
      },
      {
        id: 'c8-b',
        start: { x: 13, y: 15 },
        end: { x: 5, y: 15 },
        length: 2,
        orientation: 'h',
        speedMs: 250,
      },
      {
        id: 'c8-c',
        start: { x: 16, y: 7 },
        end: { x: 16, y: 12 },
        length: 2,
        orientation: 'v',
        speedMs: 290,
      },
    ],
    allowBonusFood: true,
    badgeId: 'campaign_champion',
  },
];

export const BADGES: BadgeDef[] = [
  { id: 'first_bite', name: 'First Harvest', description: 'Cleared Stage 1' },
  { id: 'golden_hunter', name: 'Golden Hunter', description: 'Cleared Stage 2' },
  { id: 'maze_runner', name: 'Maze Runner', description: 'Cleared Stage 3' },
  { id: 'time_master', name: 'Time Master', description: 'Beat a timed stage' },
  { id: 'sentinel_dodger', name: 'Sentinel Dodger', description: 'Outmaneuvered moving walls' },
  { id: 'portal_walker', name: 'Portal Walker', description: 'Escaped via Exit Beacon' },
  { id: 'frost_master', name: 'Cool Reflexes', description: 'Cleared Stage 7' },
  { id: 'campaign_champion', name: 'Campaign Champion', description: 'Completed all 8 stages' },
  { id: 'high_scorer', name: 'Score 500+', description: 'Scored 500 in one run' },
  { id: 'wrap_ace', name: 'Edge Runner', description: 'Scored 200+ in Borderless' },
  { id: 'speed_demon', name: 'Speed Demon', description: 'Scored 150+ in Speed Challenge' },
];
