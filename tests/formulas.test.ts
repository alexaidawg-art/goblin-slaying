import { describe, expect, it } from "vitest";
import { critMultiplier, expToNext, hitChance, magicDamage, miningExpNeeded, physicalDamage } from "../src/game/formulas";

describe("combat math", () => {
  it("uses MAX(1, ATK - DEF * 0.5)", () => {
    expect(physicalDamage(10, 4)).toBe(8);
    expect(physicalDamage(5, 10)).toBe(1);
    expect(physicalDamage(8, 5)).toBe(5.5);
  });

  it("critical hits are 1.5x, executioner is 2x", () => {
    expect(critMultiplier(false)).toBe(1.5);
    expect(critMultiplier(true)).toBe(2);
    expect(Math.floor(physicalDamage(10, 4) * critMultiplier(false))).toBe(12);
  });

  it("clamps hit chance between 10 and 98", () => {
    expect(hitChance(80, 10)).toBe(98);
    expect(hitChance(80, 80)).toBe(90);
    expect(hitChance(10, 100)).toBe(45);
    expect(hitChance(0, 200)).toBe(10);
  });

  it("magic ignores part of DEF", () => {
    expect(magicDamage(20, 8)).toBe(18);
    expect(magicDamage(1, 40)).toBe(1);
  });
});

describe("progression curves", () => {
  it("interpolates player EXP milestones", () => {
    expect(expToNext(1)).toBe(100);
    expect(expToNext(2)).toBe(150);
    expect(expToNext(3)).toBe(225);
    expect(expToNext(4)).toBe(288);
    expect(expToNext(10)).toBe(800);
    expect(expToNext(50)).toBe(Number.POSITIVE_INFINITY);
  });

  it("mining EXP starts at 100 and grows by 1.12", () => {
    expect(miningExpNeeded(1)).toBe(100);
    expect(miningExpNeeded(2)).toBe(112);
  });
});
