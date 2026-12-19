import type { GoblinClass, HeroId, OreId, TraitId } from "./types";

export interface OreDef {
  id: OreId;
  name: string;
  powerReq: number;
  skillReq: number;
  hp: number;
  yieldMin: number;
  yieldMax: number;
  exp: number;
  value: number;
  depthMin: number;
  depthMax: number;
  weight: number;
}

export const ORES: OreDef[] = [
  { id: "copper", name: "Copper Ore", powerReq: 1, skillReq: 1, hp: 3, yieldMin: 2, yieldMax: 4, exp: 10, value: 2, depthMin: 1, depthMax: 2, weight: 10 },
  { id: "iron", name: "Iron Ore", powerReq: 2, skillReq: 5, hp: 5, yieldMin: 2, yieldMax: 4, exp: 18, value: 4, depthMin: 2, depthMax: 4, weight: 10 },
  { id: "silver", name: "Silver Ore", powerReq: 3, skillReq: 10, hp: 7, yieldMin: 1, yieldMax: 3, exp: 30, value: 10, depthMin: 4, depthMax: 6, weight: 6 },
  { id: "gold", name: "Gold Ore", powerReq: 4, skillReq: 15, hp: 8, yieldMin: 1, yieldMax: 3, exp: 45, value: 25, depthMin: 5, depthMax: 7, weight: 6 },
  { id: "mithril", name: "Mithril", powerReq: 5, skillReq: 20, hp: 12, yieldMin: 1, yieldMax: 2, exp: 80, value: 60, depthMin: 7, depthMax: 9, weight: 3 },
  { id: "shadow_crystal", name: "Shadow Crystal", powerReq: 7, skillReq: 25, hp: 15, yieldMin: 1, yieldMax: 2, exp: 120, value: 120, depthMin: 9, depthMax: 11, weight: 3 },
  { id: "dragonstone", name: "Dragonstone", powerReq: 9, skillReq: 35, hp: 20, yieldMin: 1, yieldMax: 1, exp: 200, value: 250, depthMin: 11, depthMax: 13, weight: 2 },
  { id: "celestial", name: "Celestial Ore", powerReq: 12, skillReq: 45, hp: 30, yieldMin: 1, yieldMax: 1, exp: 400, value: 600, depthMin: 14, depthMax: 99, weight: 1 },
];

export const ORE_BY_ID: Record<OreId, OreDef> = Object.fromEntries(ORES.map((o) => [o.id, o])) as Record<OreId, OreDef>;

export interface PickDef {
  id: number;
  name: string;
  power: number;
  durability: number;
}

export const PICKS: PickDef[] = [
  { id: 0, name: "Wooden Pickaxe", power: 1, durability: 40 },
  { id: 1, name: "Stone Pickaxe", power: 2, durability: 60 },
  { id: 2, name: "Copper Pickaxe", power: 3, durability: 90 },
  { id: 3, name: "Iron Pickaxe", power: 4, durability: 130 },
  { id: 4, name: "Steel Pickaxe", power: 5, durability: 180 },
  { id: 5, name: "Mithril Pickaxe", power: 7, durability: 250 },
  { id: 6, name: "Dragon Pickaxe", power: 9, durability: 350 },
  { id: 7, name: "Celestial Pickaxe", power: 12, durability: 500 },
];

export interface Cost {
  k: OreId;
  n: number;
}

/** Each upgrade uses only ores the previous pickaxe can already mine. */
export const PICK_COSTS: Cost[][] = [
  [],
  [{ k: "copper", n: 6 }],
  [{ k: "copper", n: 10 }, { k: "iron", n: 4 }],
  [{ k: "iron", n: 12 }, { k: "silver", n: 4 }],
  [{ k: "iron", n: 15 }, { k: "gold", n: 5 }],
  [{ k: "mithril", n: 12 }, { k: "gold", n: 5 }],
  [{ k: "mithril", n: 10 }, { k: "shadow_crystal", n: 10 }],
  [{ k: "dragonstone", n: 8 }, { k: "shadow_crystal", n: 10 }],
];

export interface GearDef {
  id: string;
  name: string;
  slot: "weapon" | "armor";
  cost: Cost[];
  atk?: number;
  def?: number;
  hp?: number;
  spd?: number;
  crit?: number;
  int?: number;
  blurb: string;
}

export const GEAR: GearDef[] = [
  { id: "iron_sword", name: "Iron Sword", slot: "weapon", cost: [{ k: "iron", n: 5 }, { k: "copper", n: 2 }], atk: 6, blurb: "+6 ATK" },
  { id: "iron_armor", name: "Iron Armor", slot: "armor", cost: [{ k: "iron", n: 12 }], def: 6, hp: 12, blurb: "+6 DEF, +12 HP" },
  { id: "silver_dagger", name: "Silver Dagger", slot: "weapon", cost: [{ k: "silver", n: 5 }, { k: "iron", n: 3 }], atk: 5, crit: 6, blurb: "+5 ATK, +6 CRIT" },
  { id: "mithril_sword", name: "Mithril Sword", slot: "weapon", cost: [{ k: "mithril", n: 10 }, { k: "gold", n: 5 }], atk: 12, spd: 2, blurb: "+12 ATK, +2 SPD" },
  { id: "dragon_axe", name: "Dragon Axe", slot: "weapon", cost: [{ k: "dragonstone", n: 8 }, { k: "mithril", n: 10 }], atk: 18, blurb: "+18 ATK" },
  { id: "celestial_blade", name: "Celestial Blade", slot: "weapon", cost: [{ k: "celestial", n: 5 }, { k: "mithril", n: 15 }], atk: 26, int: 4, blurb: "+26 ATK, +4 INT" },
];

export const GEAR_BY_ID: Record<string, GearDef> = Object.fromEntries(GEAR.map((g) => [g.id, g]));

export interface HeroDef {
  id: HeroId;
  name: string;
  motto: string;
  blurb: string;
  hp: number;
  mp: number;
  atk: number;
  def: number;
  spd: number;
  acc: number;
  crit: number;
  int: number;
  growth: { hp: number; mp: number; atk: number; def: number; spd: number; acc: number; crit: number; int: number };
  skills: string[];
  specs: { id: string; name: string; blurb: string; atk?: number; def?: number; hp?: number; spd?: number; acc?: number; int?: number; crit?: number; mp?: number }[];
}

export const HEROES: Record<HeroId, HeroDef> = {
  warrior: {
    id: "warrior",
    name: "Warrior",
    motto: "Strength. Endurance. Victory.",
    blurb: "High HP, ATK, and DEF. Holds the line and breaks it.",
    hp: 48, mp: 18, atk: 8, def: 6, spd: 5, acc: 85, crit: 5, int: 3,
    growth: { hp: 8, mp: 1, atk: 2, def: 1, spd: 0.15, acc: 0.3, crit: 0.25, int: 0.15 },
    skills: ["power_strike", "shield_bash", "guard"],
    specs: [
      { id: "knight", name: "Knight", blurb: "A wall with a sword.", def: 3, hp: 16 },
      { id: "berserker", name: "Berserker", blurb: "Trade steel for fury.", atk: 4, def: -1 },
    ],
  },
  rogue: {
    id: "rogue",
    name: "Rogue",
    motto: "Speed. Stealth. Precision.",
    blurb: "Fragile, fast, and cruel on a critical hit.",
    hp: 32, mp: 24, atk: 7, def: 3, spd: 9, acc: 92, crit: 14, int: 5,
    growth: { hp: 5, mp: 1, atk: 1, def: 0.3, spd: 1, acc: 0.25, crit: 0.5, int: 0.25 },
    skills: ["backstab", "poison_blade", "evasion"],
    specs: [
      { id: "assassin", name: "Assassin", blurb: "Every opening is fatal.", crit: 8, atk: 2 },
      { id: "ranger", name: "Ranger", blurb: "Keep moving, keep shooting.", spd: 2, acc: 4 },
    ],
  },
  mage: {
    id: "mage",
    name: "Mage",
    motto: "Knowledge. Power. Control.",
    blurb: "Low HP, high INT. Spells ignore part of armor.",
    hp: 26, mp: 40, atk: 4, def: 2, spd: 6, acc: 88, crit: 6, int: 14,
    growth: { hp: 4, mp: 3, atk: 0.4, def: 0.2, spd: 0.25, acc: 0.3, crit: 0.2, int: 2 },
    skills: ["fireball", "ice_shard", "arcane_barrier"],
    specs: [
      { id: "elementalist", name: "Elementalist", blurb: "Hotter fire, colder ice.", int: 4, mp: 10 },
      { id: "necromancer", name: "Necromancer", blurb: "A colder kind of mercy.", int: 2, atk: 2, crit: 3 },
    ],
  },
  cleric: {
    id: "cleric",
    name: "Cleric",
    motto: "Faith. Support. Survival.",
    blurb: "Heals, blessings, and a mace that argues with monsters.",
    hp: 36, mp: 34, atk: 5, def: 4, spd: 5, acc: 86, crit: 4, int: 11,
    growth: { hp: 6, mp: 2, atk: 0.6, def: 0.6, spd: 0.2, acc: 0.3, crit: 0.2, int: 1.5 },
    skills: ["smite", "heal", "holy_blessing"],
    specs: [
      { id: "paladin", name: "Paladin", blurb: "Faith worn as plate.", def: 3, hp: 12, atk: 1 },
      { id: "priest", name: "Priest", blurb: "The light comes back.", int: 4, mp: 8 },
    ],
  },
};

export interface SkillDef {
  id: string;
  name: string;
  mp: number;
  blurb: string;
  pose: "attack" | "cast" | "heal";
}

export const SKILLS: Record<string, SkillDef> = {
  power_strike: { id: "power_strike", name: "Power Strike", mp: 5, blurb: "150% physical damage.", pose: "attack" },
  shield_bash: { id: "shield_bash", name: "Shield Bash", mp: 6, blurb: "Damage and a chance to stun.", pose: "attack" },
  guard: { id: "guard", name: "Guard", mp: 3, blurb: "Halve incoming damage until your next turn.", pose: "attack" },
  backstab: { id: "backstab", name: "Backstab", mp: 5, blurb: "Bonus damage, especially on a wounded foe.", pose: "attack" },
  poison_blade: { id: "poison_blade", name: "Poison Blade", mp: 4, blurb: "A cut that keeps working.", pose: "attack" },
  evasion: { id: "evasion", name: "Evasion", mp: 3, blurb: "Dodge the next attack.", pose: "attack" },
  fireball: { id: "fireball", name: "Fireball", mp: 8, blurb: "INT-based fire that shrugs off armor.", pose: "cast" },
  ice_shard: { id: "ice_shard", name: "Ice Shard", mp: 6, blurb: "Cold damage and slowed SPD.", pose: "cast" },
  arcane_barrier: { id: "arcane_barrier", name: "Arcane Barrier", mp: 6, blurb: "A shield of raw INT.", pose: "cast" },
  smite: { id: "smite", name: "Smite", mp: 6, blurb: "Holy damage from ATK and INT.", pose: "cast" },
  heal: { id: "heal", name: "Heal", mp: 7, blurb: "Restore HP based on INT.", pose: "heal" },
  holy_blessing: { id: "holy_blessing", name: "Holy Blessing", mp: 5, blurb: "Raise ATK and DEF for a few turns.", pose: "heal" },
};

export const RANK_NAMES = [
  "",
  "Lesser Goblin",
  "Trained Goblin",
  "Hobgoblin",
  "Veteran Goblin",
  "Elite Goblin",
  "Goblin Champion",
  "Goblin Lord",
  "Goblin King",
];

/** Inclusive level band for each rank. A goblin at the cap needs a promotion to grow. */
export const RANK_BANDS = [
  { min: 0, max: 0 },
  { min: 1, max: 3 },
  { min: 4, max: 7 },
  { min: 8, max: 12 },
  { min: 13, max: 18 },
  { min: 19, max: 25 },
  { min: 26, max: 35 },
  { min: 36, max: 45 },
  { min: 46, max: 60 },
];

export const RANK_TITLES = ["", "", "the Initiate", "the Warrior", "the Veteran", "the Elite", "the Champion", "the Lord", "the King"];

export const GOBLIN_NAMES = [
  "Grik", "Snag", "Brug", "Mok", "Zor", "Kriv", "Dreg", "Yaz", "Hob", "Ruk",
  "Vex", "Gnash", "Skarn", "Thok", "Murg", "Paz", "Karg", "Bol", "Nix", "Grish",
];

export const TRAITS: Record<TraitId, { name: string; blurb: string }> = {
  armor_breaker: { name: "Armor Breaker", blurb: "Bonus damage against armored foes." },
  survivor: { name: "Survivor", blurb: "A chance to recover HP between blows." },
  spell_hunter: { name: "Spell Hunter", blurb: "Magic bites less deeply." },
  pack_leader: { name: "Pack Leader", blurb: "Nearby goblins hit harder." },
  executioner: { name: "Executioner", blurb: "Critical hits cut twice as deep." },
  hardened: { name: "Hardened Veteran", blurb: "A thicker hide after surviving you." },
};

/** Class tables: level, HP, ATK, DEF, SPD, ACC, CRIT, INT. Breakpoints from the design tables. */
const WARRIOR = [[1, 25, 7, 4, 5, 80, 5, 3], [5, 45, 12, 7, 6, 83, 6, 4], [10, 75, 19, 11, 7, 86, 8, 6], [15, 115, 27, 16, 8, 88, 10, 8], [20, 165, 36, 21, 9, 90, 12, 10], [30, 300, 52, 30, 11, 93, 15, 14], [40, 500, 72, 42, 13, 95, 18, 20], [50, 800, 95, 55, 15, 97, 20, 28]];
const ARCHER = [[1, 18, 8, 2, 7, 90, 8, 4], [5, 32, 13, 4, 9, 92, 10, 5], [10, 52, 20, 6, 11, 94, 12, 7], [15, 80, 28, 9, 12, 95, 14, 9], [20, 115, 37, 12, 13, 96, 16, 12], [30, 200, 55, 18, 15, 97, 20, 16], [40, 330, 75, 25, 17, 98, 23, 22], [50, 500, 100, 32, 19, 98, 25, 30]];
const ROGUE = [[1, 20, 6, 2, 9, 85, 12, 5], [5, 35, 10, 3, 11, 88, 15, 6], [10, 55, 16, 5, 13, 91, 18, 8], [15, 80, 23, 7, 15, 93, 21, 10], [20, 115, 30, 10, 16, 94, 24, 13], [30, 190, 43, 15, 18, 96, 28, 18], [40, 300, 60, 21, 20, 97, 32, 24], [50, 450, 80, 28, 22, 98, 35, 32]];
const SHAMAN = [[1, 22, 5, 3, 5, 80, 4, 10], [5, 38, 8, 5, 6, 82, 5, 15], [10, 60, 12, 7, 7, 84, 6, 22], [15, 90, 17, 10, 8, 86, 7, 30], [20, 125, 23, 13, 9, 88, 8, 38], [30, 210, 33, 19, 10, 90, 10, 52], [40, 340, 46, 27, 12, 92, 12, 68], [50, 520, 62, 36, 14, 94, 15, 85]];
const BERSERKER = [[1, 32, 10, 2, 4, 75, 8, 2], [5, 55, 16, 4, 5, 78, 10, 3], [10, 90, 25, 7, 6, 80, 12, 4], [15, 135, 35, 10, 7, 82, 14, 5], [20, 195, 46, 14, 8, 84, 16, 6], [30, 340, 67, 20, 9, 86, 20, 8], [40, 550, 92, 29, 11, 88, 23, 11], [50, 850, 120, 40, 13, 90, 27, 15]];

export interface GoblinBase {
  hp: number;
  atk: number;
  def: number;
  spd: number;
  acc: number;
  crit: number;
  int: number;
}

function interp(table: number[][], level: number): GoblinBase {
  const lvl = Math.max(1, level);
  let i = 0;
  while (i < table.length - 1 && table[i + 1][0] < lvl) i++;
  const a = table[i];
  const b = table[Math.min(i + 1, table.length - 1)];
  const span = b[0] - a[0] || 1;
  const t = a[0] === b[0] ? 0 : Math.max(0, Math.min(1, (lvl - a[0]) / span));
  const mix = (k: number) => Math.round(a[k] + (b[k] - a[k]) * t);
  return { hp: mix(1), atk: mix(2), def: mix(3), spd: mix(4), acc: mix(5), crit: mix(6), int: mix(7) };
}

const TABLES: Record<string, number[][]> = {
  warrior: WARRIOR,
  archer: ARCHER,
  rogue: ROGUE,
  shaman: SHAMAN,
  berserker: BERSERKER,
};

/** Spearman and mage are on the sprite sheet. Their curves are derived from warrior and shaman. */
export function goblinBaseStats(cls: GoblinClass, level: number): GoblinBase {
  if (cls === "spearman") {
    const w = interp(WARRIOR, level);
    return {
      hp: Math.round(w.hp * 0.92),
      atk: Math.round(w.atk * 1.05),
      def: Math.round(w.def * 0.85),
      spd: w.spd + 1,
      acc: Math.min(99, w.acc + 4),
      crit: w.crit,
      int: w.int,
    };
  }
  if (cls === "mage") {
    const s = interp(SHAMAN, level);
    return {
      hp: Math.round(s.hp * 0.9),
      atk: Math.max(1, s.atk - 1),
      def: s.def,
      spd: s.spd,
      acc: Math.min(99, s.acc + 2),
      crit: s.crit,
      int: s.int + 6,
    };
  }
  return interp(TABLES[cls], level);
}

export const THREAT_TEXT = [
  "Quiet cave",
  "Lesser goblins occupy the tunnels",
  "Trained goblins patrol the shafts",
  "Hobgoblins guard the deposits",
  "Elite goblins ambush the rich veins",
  "A fortified camp holds the mine",
  "An underground operation runs the cave",
];

export const CLASS_MIX: Record<number, GoblinClass[]> = {
  1: ["warrior", "warrior", "archer"],
  2: ["warrior", "archer", "rogue"],
  3: ["warrior", "shaman", "archer", "warrior"],
  4: ["berserker", "rogue", "shaman", "spearman"],
  5: ["warrior", "berserker", "shaman", "archer", "rogue"],
  6: ["warrior", "shaman", "berserker", "mage", "spearman", "archer"],
};

export const RANK_FOR_THREAT = [1, 1, 2, 3, 5, 6, 7];

export function oresAtDepth(depth: number): OreDef[] {
  return ORES.filter((o) => depth >= o.depthMin && depth <= o.depthMax);
}

export function expectedRanks(depth: number): string {
  const threat = Math.min(6, Math.max(1, 1 + Math.floor((depth - 1) / 2)));
  const rank = depth >= 14 && threat >= 6 ? 8 : RANK_FOR_THREAT[threat];
  const follower = Math.max(1, rank - 1);
  if (follower === rank) return RANK_NAMES[rank];
  return `${RANK_NAMES[follower]} – ${RANK_NAMES[rank]}`;
}
