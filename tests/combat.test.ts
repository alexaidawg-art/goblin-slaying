import { describe, expect, it } from "vitest";
import { strike } from "../src/game/combat";
import type { CombatUnit } from "../src/game/types";

function unit(over: Partial<CombatUnit> = {}): CombatUnit {
  return {
    id: "a",
    side: "player",
    name: "Fighter",
    level: 1,
    classId: "warrior",
    spriteKey: "warrior",
    hp: 40,
    maxHp: 40,
    mp: 10,
    maxMp: 10,
    atk: 10,
    def: 4,
    spd: 5,
    acc: 80,
    crit: 5,
    int: 3,
    traits: [],
    hasAttacked: false,
    stunned: 0,
    poison: 0,
    poisonDmg: 0,
    poisonFrom: null,
    guard: 0,
    evasion: 0,
    barrier: 0,
    atkBuff: 0,
    defBuff: 0,
    spdBuff: 0,
    buffTurns: 0,
    pose: "idle",
    ...over,
  };
}

describe("strike resolution", () => {
  it("deals floored formula damage on a hit that is not a crit", () => {
    const attacker = unit({ id: "p", atk: 10, acc: 90, crit: 5 });
    const target = unit({ id: "g", side: "goblin", def: 4, spd: 5, hp: 30, maxHp: 30 });
    const rolls = [0, 0.99];
    let i = 0;
    const result = strike(attacker, target, [attacker, target], () => rolls[i++] ?? 0);
    expect(result.miss).toBe(false);
    expect(result.crit).toBe(false);
    expect(result.damage).toBe(8);
    expect(target.hp).toBe(22);
  });

  it("applies a 1.5x critical hit", () => {
    const attacker = unit({ atk: 10, acc: 90, crit: 50 });
    const target = unit({ id: "g", side: "goblin", def: 4, hp: 30, maxHp: 30 });
    const result = strike(attacker, target, [attacker, target], () => 0);
    expect(result.crit).toBe(true);
    expect(result.damage).toBe(12);
  });

  it("misses when the roll is above hit chance and does not spend a crit roll", () => {
    const attacker = unit({ acc: 0, spd: 1 });
    const target = unit({ id: "g", side: "goblin", spd: 80, hp: 20 });
    let calls = 0;
    const result = strike(attacker, target, [attacker, target], () => {
      calls += 1;
      return 0.6;
    });
    expect(result.miss).toBe(true);
    expect(target.hp).toBe(20);
    expect(calls).toBe(1);
  });
});
