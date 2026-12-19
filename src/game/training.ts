import { grantExp } from "./player";
import type { SaveState } from "./types";

/** Strikes needed to finish one dummy session. */
export const TRAINING_STRIKES = 4;

export const TRAINING_XP_MIN = 1;
export const TRAINING_XP_MAX = 2;

export interface TrainingResult {
  xp: number;
  notes: string[];
  message: string;
}

/** Training is honest grind: 1 XP half the time, 2 XP otherwise. */
export function rollTrainingXp(rng: () => number): number {
  return rng() < 0.5 ? TRAINING_XP_MIN : TRAINING_XP_MAX;
}

/**
 * Finish a dummy session. Free: gold and current HP are never spent.
 * Level-ups still apply class growth, including the usual HP/MP bump.
 */
export function completeTrainingSession(save: SaveState, rng: () => number): TrainingResult {
  const goldBefore = save.player.gold;
  const hpBefore = save.player.hp;
  const xp = rollTrainingXp(rng);
  const notes = grantExp(save.player, xp);
  save.player.gold = goldBefore;
  if (notes.length === 0) save.player.hp = hpBefore;
  const levelBit = notes.length ? ` ${notes.join(" ")}` : "";
  const message = `The dummy takes the beating. +${xp} EXP.${levelBit}`;
  save.log.unshift(message);
  save.log = save.log.slice(0, 8);
  return { xp, notes, message };
}
