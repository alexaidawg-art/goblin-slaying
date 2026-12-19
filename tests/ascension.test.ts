import { describe, expect, it } from "vitest";
import { goblinBaseStats } from "../src/game/data";
import { mulberry32 } from "../src/game/formulas";
import { ascendGoblins, goblinLabel, recalculateGoblin } from "../src/game/goblins";
import { scriptedKillingBlow, startCombat } from "../src/game/combat";
import type { DeathContext } from "../src/game/goblins";
import type { GoblinRecord } from "../src/game/types";
import { createNewGame, enterMine } from "../src/game/world";

const ctx: DeathContext = { playerClass: "warrior", playerDef: 6, killingCrit: true, alliesAlive: 3 };

function goblin(over: Partial<GoblinRecord> = {}): GoblinRecord {
  const g: GoblinRecord = {
    goblin_id: 100000,
    goblin_level: 2,
    goblin_rank: 1,
    goblin_class: "warrior",
    promotion_count: 0,
    times_killed_player: 0,
    goblin_traits: [],
    name: "",
    title: "",
    has_attacked_player: false,
    is_killing_blow: false,
    dead: false,
    hp: 1,
    maxHp: 1,
    atk: 1,
    def: 1,
    spd: 1,
    acc: 1,
    crit: 1,
    int: 1,
    boss: null,
    caveDepth: 1,
    ...over,
  };
  recalculateGoblin(g, true);
  return g;
}

describe("goblin stat tables", () => {
  it("hits the warrior breakpoints from the design table", () => {
    expect(goblinBaseStats("warrior", 1).hp).toBe(25);
    expect(goblinBaseStats("warrior", 10).hp).toBe(75);
    expect(goblinBaseStats("warrior", 10).atk).toBe(19);
    expect(goblinBaseStats("archer", 1).acc).toBe(90);
  });
});

describe("goblin ascension", () => {
  it("levels every attacker, promotes only the killing blow, and clamps to the rank band", () => {
    const killer = goblin({ goblin_id: 100000, is_killing_blow: true, has_attacked_player: true });
    const ally = goblin({ goblin_id: 100020, has_attacked_player: true });
    const bystander = goblin({ goblin_id: 100040 });
    const lines = ascendGoblins([killer, ally, bystander], () => 0, ctx);

    expect(killer.goblin_rank).toBe(2);
    expect(killer.goblin_level).toBe(5);
    expect(killer.promotion_count).toBe(1);
    expect(killer.times_killed_player).toBe(1);
    expect(killer.goblin_traits).toContain("executioner");
    expect(goblinLabel(killer)).toBe("Grik the Player-Slayer");
    expect(killer.has_attacked_player).toBe(false);
    expect(killer.is_killing_blow).toBe(false);

    expect(ally.goblin_rank).toBe(1);
    expect(ally.goblin_level).toBe(3);
    expect(ally.promotion_count).toBe(0);
    expect(lines.find((l) => l.goblin_id === ally.goblin_id)?.capped).toBe(true);

    expect(bystander.goblin_level).toBe(2);
    expect(bystander.goblin_rank).toBe(1);
    expect(lines.some((l) => l.goblin_id === bystander.goblin_id)).toBe(false);
  });

  it("does not promote a Goblin King past rank 8 and clamps level at 60", () => {
    const king = goblin({
      goblin_id: 100008,
      goblin_rank: 8,
      goblin_level: 58,
      is_killing_blow: true,
      has_attacked_player: true,
      name: "Grik",
      title: "the King",
      promotion_count: 7,
    });
    ascendGoblins([king], () => 0.99, ctx);
    expect(king.goblin_rank).toBe(8);
    expect(king.promotion_count).toBe(7);
    expect(king.goblin_level).toBe(60);
    expect(king.times_killed_player).toBe(1);
  });

  it("persists the same goblins when the cave is re-entered", () => {
    const save = createNewGame("warrior");
    enterMine(save, 1, mulberry32(9));
    const mine = save.mines["depth-1"];
    const ids = mine.guards.map((g) => g.goblin_id);
    const deposits = mine.deposits.length;
    mine.deposits[0].exhausted = true;
    mine.deposits[0].hp = 0;
    startCombat(save);
    scriptedKillingBlow(save, () => 0);
    expect(save.combat?.phase).toBe("defeat");
    expect(save.combat?.ascension?.some((l) => l.promoted)).toBe(true);
    const promoted = mine.guards.find((g) => g.promotion_count === 1);
    expect(promoted?.times_killed_player).toBe(1);
    const rank = promoted!.goblin_rank;
    const level = promoted!.goblin_level;

    enterMine(save, 1, () => {
      throw new Error("cave regenerated");
    });
    const again = save.mines["depth-1"];
    expect(again.guards.map((g) => g.goblin_id)).toEqual(ids);
    expect(again.deposits.length).toBe(deposits);
    expect(again.deposits[0].exhausted).toBe(true);
    const still = again.guards.find((g) => g.goblin_id === promoted!.goblin_id)!;
    expect(still.goblin_rank).toBe(rank);
    expect(still.goblin_level).toBe(level);
    expect(still.times_killed_player).toBe(1);
  });
});
