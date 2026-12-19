export type HeroId = "warrior" | "rogue" | "mage" | "cleric";
export type GoblinClass =
  | "warrior"
  | "archer"
  | "rogue"
  | "shaman"
  | "berserker"
  | "spearman"
  | "mage";
export type OreId =
  | "copper"
  | "iron"
  | "silver"
  | "gold"
  | "mithril"
  | "shadow_crystal"
  | "dragonstone"
  | "celestial";
export type TraitId =
  | "armor_breaker"
  | "survivor"
  | "spell_hunter"
  | "pack_leader"
  | "executioner"
  | "hardened";
export type Screen = "town" | "guild" | "tavern" | "smith" | "training" | "caves" | "cave" | "combat";
export type BossId = "armored" | "brute" | "warlord" | "king";
export type Pose = "idle" | "attack" | "hurt" | "dead" | "cast" | "heal";

export interface PlayerState {
  classId: HeroId;
  level: number;
  exp: number;
  gold: number;
  potions: number;
  rations: number;
  torches: number;
  torchLit: boolean;
  hp: number;
  mp: number;
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
  acc: number;
  crit: number;
  int: number;
  weaponId: string | null;
  armorId: string | null;
  spec: string | null;
}

export interface Deposit {
  id: string;
  ore: OreId;
  hp: number;
  hpMax: number;
  exhausted: boolean;
  rich: boolean;
  x: number;
  y: number;
}

export interface GoblinRecord {
  goblin_id: number;
  goblin_level: number;
  goblin_rank: number;
  goblin_class: GoblinClass;
  promotion_count: number;
  times_killed_player: number;
  goblin_traits: TraitId[];
  name: string;
  title: string;
  has_attacked_player: boolean;
  is_killing_blow: boolean;
  dead: boolean;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  acc: number;
  crit: number;
  int: number;
  boss: BossId | null;
  caveDepth: number;
}

export interface Mine {
  id: string;
  depth: number;
  generated: boolean;
  deposits: Deposit[];
  threat: number;
  daysIgnored: number;
  lastVisitDay: number;
  guards: GoblinRecord[];
  stockpile: Partial<Record<OreId, number>>;
  cleared: boolean;
  chestOpened: boolean;
  chestGold: number;
  chestPotion: boolean;
}

export interface Bounty {
  id: string;
  kind: "nemesis" | "depth";
  depth: number;
  goblinId?: number;
  gold: number;
  exp: number;
  claimed: boolean;
  description: string;
}

export interface CombatFloat {
  id: string;
  text: string;
  kind: "dmg" | "heal" | "miss" | "crit";
  n: number;
}

export interface CombatUnit {
  id: string;
  side: "player" | "goblin";
  name: string;
  goblinId?: number;
  level: number;
  rank?: number;
  classId: string;
  spriteKey: string;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
  acc: number;
  crit: number;
  int: number;
  traits: TraitId[];
  hasAttacked: boolean;
  stunned: number;
  poison: number;
  poisonDmg: number;
  poisonFrom: string | null;
  guard: number;
  evasion: number;
  barrier: number;
  atkBuff: number;
  defBuff: number;
  spdBuff: number;
  buffTurns: number;
  pose: Pose;
}

export interface AscensionLine {
  goblin_id: number;
  name: string;
  spriteKey: string;
  fromRank: number;
  toRank: number;
  fromLevel: number;
  toLevel: number;
  promoted: boolean;
  trait: string | null;
  killingBlow: boolean;
  capped: boolean;
}

export interface CombatState {
  depth: number;
  units: CombatUnit[];
  order: string[];
  round: number;
  turnToken: number;
  log: string[];
  phase: "player" | "enemy" | "victory" | "defeat" | "fled";
  floats: CombatFloat[];
  pose: { id: string; pose: Pose } | null;
  sfx: { id: string; n: number } | null;
  rewardGold: number;
  rewardExp: number;
  rewardNotes: string[];
  ascension: AscensionLine[] | null;
  killerId: string | null;
}

export interface SaveState {
  version: 1;
  day: number;
  player: PlayerState;
  miningLevel: number;
  miningExp: number;
  pickaxe: number;
  pickDur: number;
  inv: Partial<Record<OreId, number>>;
  mines: Record<string, Mine>;
  bounties: Bounty[];
  screen: Screen;
  caveDepth: number | null;
  combat: CombatState | null;
  log: string[];
  muted: boolean;
  specDismissed: boolean;
}
