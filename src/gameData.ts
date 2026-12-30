export interface SkinDef {
  id: string;
  name: string;
  cost: number;
  head: string;
  a: string;
  b: string;
  glow: string;
  desc: string;
}

export interface AchievementDef {
  id: string;
  icon: string;
  name: string;
  desc: string;
}

export interface MissionItem {
  id: string;
  kind: string;
  label: string;
  target: number;
  progress: number;
  coins: number;
  xp: number;
  claimed: boolean;
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  stage: number;
}

export interface PlayerProfile {
  coins: number;
  xp: number;
  level: number;
  skin: string;
  ownedSkins: string[];
  achievements: string[];
  missions: MissionItem[];
  leaderboard: LeaderboardEntry[];
}

export interface StageTemplate {
  name: string;
  goal: number;
  walls: [number, number][];
  portals: { x: number; y: number }[];
}

export const GRID = 18;
export const STORAGE_KEY = 'snek_arcade_dx_profile_v1';

export const SKINS: SkinDef[] = [
  { id: 'emerald', name: 'Emerald Viper', cost: 0, head: '#34d399', a: '#10b981', b: '#059669', glow: 'rgba(52,211,153,0.55)', desc: 'Classic phosphor arcade green.' },
  { id: 'cyber', name: 'Cyber Synth', cost: 25, head: '#f472b6', a: '#e879f9', b: '#06b6d4', glow: 'rgba(232,121,249,0.6)', desc: '1984 neon pink & cyan.' },
  { id: 'solar', name: 'Solar Gold', cost: 50, head: '#fde047', a: '#f59e0b', b: '#ea580c', glow: 'rgba(250,204,21,0.6)', desc: 'Molten gold coin-hunter trail.' },
  { id: 'plasma', name: 'Ice Plasma', cost: 75, head: '#e0f2fe', a: '#38bdf8', b: '#6366f1', glow: 'rgba(56,189,248,0.65)', desc: 'Sub-zero electric blue core.' },
  { id: 'prism', name: 'Prism Arcade', cost: 120, head: '#ffffff', a: 'rainbow', b: 'rainbow', glow: 'rgba(255,255,255,0.6)', desc: 'Full-spectrum RGB legend.' },
  { id: 'crimson', name: 'Boss Crimson', cost: 150, head: '#fda4af', a: '#f43f5e', b: '#9f1239', glow: 'rgba(244,63,94,0.65)', desc: 'High-voltage arcade boss aura.' },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_bite', icon: '★', name: 'First Quarter', desc: 'Play your first arcade run' },
  { id: 'combo_4', icon: '⚡', name: 'Combo Crusher', desc: 'Hit a 4x eat combo' },
  { id: 'fever_run', icon: '🔥', name: 'Hyper Fever', desc: 'Trigger Fever Mode' },
  { id: 'stage_2', icon: '🏁', name: 'Stage Clearer', desc: 'Advance to Stage 2+' },
  { id: 'portal_hop', icon: '◎', name: 'Portal Hopper', desc: 'Warp through a portal' },
  { id: 'score_1k', icon: '👑', name: 'Cabinet King', desc: 'Score 1,000+ in one run' },
];

const MISSION_POOL = [
  { kind: 'eat', label: 'Eat {n} Fruits', target: 10, coins: 15, xp: 60 },
  { kind: 'eat', label: 'Eat {n} Fruits', target: 20, coins: 25, xp: 100 },
  { kind: 'coins', label: 'Collect {n} Gold Coins', target: 4, coins: 20, xp: 70 },
  { kind: 'combo', label: 'Reach a {n}x Combo', target: 4, coins: 20, xp: 80 },
  { kind: 'fever', label: 'Trigger Fever Mode {n}x', target: 1, coins: 25, xp: 90 },
  { kind: 'stage', label: 'Clear {n} Stage', target: 1, coins: 30, xp: 110 },
  { kind: 'dash', label: 'Eat {n} Fruits while Dashing', target: 4, coins: 25, xp: 85 },
  { kind: 'smash', label: 'Smash {n} Walls in Fever', target: 2, coins: 30, xp: 100 },
];

export const RANKS = [
  'Rookie',
  'Quarter Kid',
  'Grid Runner',
  'Pixel Viper',
  'Neon Ace',
  'Turbo Striker',
  'Fever Master',
  'CRT Legend',
];

export const STAGES: StageTemplate[] = [
  { name: 'OPEN GRID', goal: 7, walls: [], portals: [] },
  {
    name: 'CORNER BUMPERS',
    goal: 8,
    walls: [
      [3, 3], [4, 3], [3, 4], [14, 3], [13, 3], [14, 4],
      [3, 14], [4, 14], [3, 13], [14, 14], [13, 14], [14, 13],
    ],
    portals: [],
  },
  {
    name: 'WARP TUNNELS',
    goal: 9,
    walls: [[8, 4], [9, 4], [8, 13], [9, 13], [4, 8], [4, 9], [13, 8], [13, 9]],
    portals: [{ x: 2, y: 2 }, { x: 15, y: 15 }],
  },
  {
    name: 'NEON FORTRESS',
    goal: 10,
    walls: [
      [7, 6], [8, 6], [9, 6], [10, 6],
      [7, 11], [8, 11], [9, 11], [10, 11],
      [5, 8], [5, 9], [12, 8], [12, 9],
    ],
    portals: [{ x: 2, y: 15 }, { x: 15, y: 2 }],
  },
  {
    name: 'HYPER LABYRINTH',
    goal: 11,
    walls: [
      [4, 4], [5, 4], [6, 4], [11, 4], [12, 4], [13, 4],
      [4, 13], [5, 13], [6, 13], [11, 13], [12, 13], [13, 13],
      [8, 7], [9, 7], [8, 10], [9, 10],
    ],
    portals: [{ x: 2, y: 8 }, { x: 15, y: 9 }],
  },
];

export function makeMission(excludeKinds: string[] = []): MissionItem {
  const choices = MISSION_POOL.filter((m) => !excludeKinds.includes(m.kind));
  const pool = choices.length ? choices : MISSION_POOL;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return {
    id: Math.random().toString(36).slice(2, 9),
    kind: pick.kind,
    label: pick.label.replace('{n}', String(pick.target)),
    target: pick.target,
    progress: 0,
    coins: pick.coins,
    xp: pick.xp,
    claimed: false,
  };
}

export function defaultProfile(): PlayerProfile {
  const m1 = makeMission([]);
  const m2 = makeMission([m1.kind]);
  const m3 = makeMission([m1.kind, m2.kind]);
  return {
    coins: 15,
    xp: 0,
    level: 1,
    skin: 'emerald',
    ownedSkins: ['emerald'],
    achievements: [],
    missions: [m1, m2, m3],
    leaderboard: [
      { name: 'NEO', score: 1250, stage: 3 },
      { name: 'VIP', score: 850, stage: 2 },
      { name: 'PAC', score: 540, stage: 2 },
      { name: 'REX', score: 320, stage: 1 },
      { name: 'BIT', score: 180, stage: 1 },
    ],
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const def = defaultProfile();
    return {
      ...def,
      ...parsed,
      ownedSkins: Array.isArray(parsed.ownedSkins) ? parsed.ownedSkins : def.ownedSkins,
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      missions: Array.isArray(parsed.missions) && parsed.missions.length === 3 ? parsed.missions : def.missions,
      leaderboard: Array.isArray(parsed.leaderboard) && parsed.leaderboard.length ? parsed.leaderboard : def.leaderboard,
    };
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}
