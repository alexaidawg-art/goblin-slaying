import { describe, expect, it } from "vitest";
import { ORE_BY_ID, ORES, PICKS, PICK_COSTS } from "../src/game/data";
import { miningExpNeeded } from "../src/game/formulas";
import { miningAddExp, repairCost, strikeDeposit } from "../src/game/mining";
import type { Deposit, OreId } from "../src/game/types";
import { createNewGame, pickOreForDepth } from "../src/game/world";

function vein(ore: OreId, hp?: number): Deposit {
  const def = ORE_BY_ID[ore];
  return {
    id: "v",
    ore,
    hp: hp ?? def.hp,
    hpMax: def.hp,
    exhausted: false,
    rich: false,
    x: 10,
    y: 10,
  };
}

describe("mining and pickaxes", () => {
  it("mines copper with a wooden pick and spends one durability", () => {
    const save = createNewGame("warrior");
    const dep = vein("copper", 10);
    const before = save.pickDur;
    const result = strikeDeposit(save, dep, () => 0);
    expect(result.ok).toBe(true);
    expect(result.broke).toBe(false);
    expect(dep.hp).toBe(9);
    expect(save.pickDur).toBe(before - 1);
    expect(save.inv.copper ?? 0).toBe(0);
  });

  it("refuses a weak pick, a low skill, and a broken pick without spending durability", () => {
    const save = createNewGame("warrior");
    const dur = save.pickDur;
    expect(strikeDeposit(save, vein("iron"), () => 0).ok).toBe(false);
    expect(save.pickDur).toBe(dur);
    save.pickaxe = 2;
    save.pickDur = 90;
    expect(strikeDeposit(save, vein("silver"), () => 0).message).toMatch(/Mining level 10/);
    expect(save.pickDur).toBe(90);
    save.pickaxe = 0;
    save.pickDur = 0;
    expect(strikeDeposit(save, vein("copper"), () => 0).message).toMatch(/broken/i);
    expect(save.pickDur).toBe(0);
  });

  it("pays a broken vein once, including bonus ore", () => {
    const save = createNewGame("warrior");
    save.pickaxe = 1;
    save.pickDur = 60;
    const dep = vein("copper", 1);
    const rolls = [0, 0];
    let i = 0;
    const result = strikeDeposit(save, dep, () => rolls[i++] ?? 0);
    expect(result.broke).toBe(true);
    expect(result.bonus).toBe(true);
    expect(result.amount).toBe(ORE_BY_ID.copper.yieldMin + 1);
    expect(save.inv.copper).toBe(result.amount);
    const again = strikeDeposit(save, dep, () => 0);
    expect(again.ok).toBe(false);
    expect(save.inv.copper).toBe(result.amount);
  });

  it("levels mining and announces the iron unlock", () => {
    const save = createNewGame("warrior");
    const notes: string[] = [];
    while (save.miningLevel < 5) notes.push(...miningAddExp(save, miningExpNeeded(save.miningLevel)));
    expect(save.miningLevel).toBe(5);
    expect(notes.some((n) => n.includes("Iron Ore"))).toBe(true);
  });

  it("prices repairs at half a gold per missing point", () => {
    const save = createNewGame("warrior");
    save.pickDur = PICKS[0].durability - 10;
    expect(repairCost(save)).toBe(5);
    save.pickDur = PICKS[0].durability - 1;
    expect(repairCost(save)).toBe(1);
  });

  it("never asks a pickaxe upgrade to use an ore the previous pick cannot mine", () => {
    for (let i = 1; i < PICKS.length; i++) {
      const prev = PICKS[i - 1];
      for (const cost of PICK_COSTS[i]) {
        expect(prev.power).toBeGreaterThanOrEqual(ORE_BY_ID[cost.k].powerReq);
      }
    }
  });

  it("can roll a rich vein one tier higher", () => {
    const rich = pickOreForDepth(1, () => 0);
    expect(rich.ore).toBe("iron");
    expect(rich.rich).toBe(true);
    const plain = pickOreForDepth(1, () => 0.5);
    expect(plain.ore).toBe("copper");
    expect(plain.rich).toBe(false);
    expect(ORES.map((o) => o.id)).toContain("celestial");
  });
});
