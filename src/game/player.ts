import { GEAR_BY_ID, HEROES } from "./data";
import { expToNext } from "./formulas";
import type { PlayerState } from "./types";

export interface EffectiveStats {
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
  acc: number;
  crit: number;
  int: number;
}

export function effectiveStats(p: PlayerState): EffectiveStats {
  let { atk, def, spd, crit, int } = p;
  let maxHp = p.maxHp;
  const weapon = p.weaponId ? GEAR_BY_ID[p.weaponId] : undefined;
  if (weapon) {
    atk += weapon.atk ?? 0;
    crit += weapon.crit ?? 0;
    spd += weapon.spd ?? 0;
    int += weapon.int ?? 0;
  }
  const armor = p.armorId ? GEAR_BY_ID[p.armorId] : undefined;
  if (armor) {
    def += armor.def ?? 0;
    maxHp += armor.hp ?? 0;
  }
  return { maxHp, maxMp: p.maxMp, atk, def, spd, acc: p.acc, crit, int };
}

export function grantExp(player: PlayerState, amount: number): string[] {
  if (amount <= 0) return [];
  const notes: string[] = [];
  player.exp += amount;
  const hero = HEROES[player.classId];
  while (player.level < 50 && player.exp >= expToNext(player.level)) {
    player.exp -= expToNext(player.level);
    player.level += 1;
    const g = hero.growth;
    player.maxHp += g.hp;
    player.hp += g.hp;
    player.maxMp += g.mp;
    player.mp += g.mp;
    player.atk += g.atk;
    player.def += g.def;
    player.spd += g.spd;
    player.acc = Math.min(99, player.acc + g.acc);
    player.crit = Math.min(50, player.crit + g.crit);
    player.int += g.int;
    if (player.level % 5 === 0) {
      if (player.classId === "mage" || player.classId === "cleric") player.int += 1;
      else player.atk += 1;
      notes.push(`Level ${player.level}. Bonus power awakens.`);
    } else {
      notes.push(`Level ${player.level}.`);
    }
  }
  player.hp = Math.min(player.hp, effectiveStats(player).maxHp);
  player.mp = Math.min(player.mp, player.maxMp);
  return notes;
}

export function healTo(player: PlayerState, hp: number): void {
  const max = effectiveStats(player).maxHp;
  player.hp = Math.max(0, Math.min(max, hp));
}
