import { describe, expect, it } from "vitest";
import { expToNext } from "../src/game/formulas";
import { completeTrainingSession, rollTrainingXp, TRAINING_XP_MAX, TRAINING_XP_MIN } from "../src/game/training";
import { createNewGame } from "../src/game/world";

describe("training dummy sessions", () => {
  it("awards only 1 or 2 XP", () => {
    expect(rollTrainingXp(() => 0)).toBe(TRAINING_XP_MIN);
    expect(rollTrainingXp(() => 0.49)).toBe(1);
    expect(rollTrainingXp(() => 0.5)).toBe(TRAINING_XP_MAX);
    expect(rollTrainingXp(() => 0.99)).toBe(2);
  });

  it("is free: gold and HP stay put when the session does not level", () => {
    const save = createNewGame("warrior");
    save.player.hp = 30;
    const gold = save.player.gold;
    const hp = save.player.hp;
    const result = completeTrainingSession(save, () => 0);
    expect(result.xp).toBe(1);
    expect(save.player.exp).toBe(1);
    expect(save.player.gold).toBe(gold);
    expect(save.player.hp).toBe(hp);
    expect(save.player.level).toBe(1);
  });

  it("can award 2 XP on a completed session", () => {
    const save = createNewGame("rogue");
    const result = completeTrainingSession(save, () => 0.9);
    expect(result.xp).toBe(2);
    expect(save.player.exp).toBe(2);
  });

  it("persists training XP through a save round-trip", () => {
    const save = createNewGame("mage");
    completeTrainingSession(save, () => 0);
    completeTrainingSession(save, () => 0.8);
    save.screen = "training";
    const restored = JSON.parse(JSON.stringify(save)) as typeof save;
    expect(restored.player.exp).toBe(3);
    expect(restored.player.level).toBe(1);
    expect(restored.player.gold).toBe(save.player.gold);
    expect(restored.screen).toBe("training");
  });

  it("levels up from training and applies class growth", () => {
    const save = createNewGame("warrior");
    const need = expToNext(1);
    save.player.exp = need - 1;
    const hp = save.player.maxHp;
    const atk = save.player.atk;
    const result = completeTrainingSession(save, () => 0);
    expect(result.xp).toBe(1);
    expect(save.player.level).toBe(2);
    expect(save.player.exp).toBe(0);
    expect(save.player.maxHp).toBe(hp + 8);
    expect(save.player.atk).toBe(atk + 2);
    expect(result.notes.some((n) => n.includes("Level 2"))).toBe(true);
  });

  it("carries leftover XP after a training level-up", () => {
    const save = createNewGame("cleric");
    save.player.exp = expToNext(1) - 1;
    const result = completeTrainingSession(save, () => 0.75);
    expect(result.xp).toBe(2);
    expect(save.player.level).toBe(2);
    expect(save.player.exp).toBe(1);
  });
});
