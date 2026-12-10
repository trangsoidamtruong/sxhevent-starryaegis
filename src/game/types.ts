export type TileType =
  | 'empty'
  | 'start'
  | 'goal'
  | 'obstacle'
  | 'wisp'
  | 'lotus'
  | 'portalA'
  | 'portalB'
  | 'switch'
  | 'gate';

export interface Coord {
  r: number;
  c: number;
}

export interface LevelDef {
  id: string;
  number: number;
  name: string;
  subtitle: string;
  rows: number;
  cols: number;
  grid: TileType[][];
  parSteps: number;
  isEndless?: boolean;
}

export interface StageRecord {
  completed: boolean;
  stars: number; // 1 to 3
  bestSteps: number | null;
}

export interface PlayerProgress {
  shards: number;
  stages: Record<string, StageRecord>;
  endlessCleared: number;
  unlockedWares: string[];
  claimedTasks: string[];
  muted: boolean;
}

export type AppView = 'TITLE_MENU' | 'PLAYING';
export type HubModal = 'NONE' | 'STAGES' | 'KEEPSAKES' | 'GUIDE';
