/** Combat and progression formulas from the Goblin RPG design reference. */

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/** Physical damage: MAX(1, ATK - DEF * 0.5). */
export function physicalDamage(atk: number, def: number): number {
  return Math.max(1, atk - def * 0.5);
}

/**
 * Magic and armor-piercing hits ignore part of physical DEF.
 * Still floored at 1 before critical multipliers.
 */
export function magicDamage(power: number, def: number): number {
  return Math.max(1, power - def * 0.25);
}

/** Critical hits deal 1.5x. Executioner trait uses 2x and is applied by the caller. */
export function critMultiplier(executioner = false): number {
  return executioner ? 2 : 1.5;
}

/** Hit chance: clamp(90 + (ACC - target SPD) * 0.5, 10, 98). */
export function hitChance(acc: number, targetSpd: number): number {
  return clamp(90 + (acc - targetSpd) * 0.5, 10, 98);
}

export function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** EXP required to leave this level. Milestones are interpolated. */
const EXP_MILESTONES: [number, number][] = [
  [1, 100],
  [2, 150],
  [3, 225],
  [5, 350],
  [10, 800],
  [15, 1400],
  [20, 2200],
  [25, 3200],
  [30, 4500],
  [35, 6000],
  [40, 8000],
  [45, 10500],
  [50, 14000],
];

export function expToNext(level: number): number {
  if (level >= 50) return Number.POSITIVE_INFINITY;
  let i = 0;
  while (i < EXP_MILESTONES.length - 1 && EXP_MILESTONES[i + 1][0] <= level) i++;
  const a = EXP_MILESTONES[i];
  const b = EXP_MILESTONES[Math.min(i + 1, EXP_MILESTONES.length - 1)];
  if (level === a[0] || a[0] === b[0]) return a[1];
  const t = (level - a[0]) / (b[0] - a[0]);
  return Math.round(a[1] + (b[1] - a[1]) * t);
}

/** Mining level 1 needs 100 EXP. Each level multiplies by 1.12. */
export function miningExpNeeded(level: number): number {
  return Math.floor(100 * Math.pow(1.12, level - 1));
}
