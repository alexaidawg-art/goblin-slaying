import {
  CLASS_MIX,
  HEROES,
  ORES,
  ORE_BY_ID,
  PICKS,
  RANK_FOR_THREAT,
  RANK_NAMES,
  THREAT_TEXT,
  oresAtDepth,
} from "./data";
import { randInt } from "./formulas";
import { makeGoblinId, recalculateGoblin, goblinLabel, rankName } from "./goblins";
import { effectiveStats, grantExp, healTo } from "./player";
import type { BossId, Deposit, GoblinClass, GoblinRecord, HeroId, Mine, OreId, SaveState, Screen } from "./types";

const SLOTS: [number, number][] = [
  [10, 78],
  [22, 86],
  [34, 76],
  [46, 88],
  [16, 68],
  [40, 68],
  [28, 92],
  [8, 90],
  [50, 78],
];

function note(save: SaveState, text: string): void {
  save.log.unshift(text);
  save.log = save.log.slice(0, 8);
}

export function createNewGame(classId: HeroId): SaveState {
  const h = HEROES[classId];
  return {
    version: 1,
    day: 1,
    player: {
      classId,
      level: 1,
      exp: 0,
      gold: 40,
      potions: 2,
      rations: 1,
      torches: 1,
      torchLit: false,
      hp: h.hp,
      mp: h.mp,
      maxHp: h.hp,
      maxMp: h.mp,
      atk: h.atk,
      def: h.def,
      spd: h.spd,
      acc: h.acc,
      crit: h.crit,
      int: h.int,
      weaponId: null,
      armorId: null,
      spec: null,
    },
    miningLevel: 1,
    miningExp: 0,
    pickaxe: 0,
    pickDur: PICKS[0].durability,
    inv: {},
    mines: {},
    bounties: [],
    screen: "town",
    caveDepth: null,
    combat: null,
    log: ["The guild posts a bounty on the upper caves. Bring a pickaxe."],
    muted: false,
    specDismissed: false,
  };
}

export function startingThreat(depth: number): number {
  return Math.min(6, Math.max(1, 1 + Math.floor((depth - 1) / 2)));
}

export function threatCap(depth: number): number {
  return Math.min(6, 1 + Math.floor(depth / 2));
}

export function pickOreForDepth(depth: number, rng: () => number): { ore: OreId; rich: boolean } {
  const pool = ORES.filter((o) => depth >= o.depthMin && depth <= o.depthMax);
  const usable = pool.length ? pool : [ORES[0]];
  const total = usable.reduce((s, o) => s + o.weight, 0);
  let r = rng() * total;
  let chosen: OreId = usable[0].id;
  for (const o of usable) {
    r -= o.weight;
    if (r <= 0) {
      chosen = o.id;
      break;
    }
  }
  let rich = false;
  if (rng() < 0.06) {
    const i = ORES.findIndex((o) => o.id === chosen);
    if (i >= 0 && i < ORES.length - 1) {
      chosen = ORES[i + 1].id;
      rich = true;
    }
  }
  return { ore: chosen, rich };
}

function spawnGuards(depth: number, threat: number, rng: () => number, used: Set<number>): GoblinRecord[] {
  const count = 2 + threat;
  const mix = CLASS_MIX[threat] ?? CLASS_MIX[1];
  const guards: GoblinRecord[] = [];
  for (let i = 0; i < count; i++) {
    const leader = i === 0;
    let rank = RANK_FOR_THREAT[threat] ?? 1;
    if (!leader) rank = Math.max(1, rank - 1);
    if (leader && depth >= 14 && threat >= 6) rank = 8;
    const cls: GoblinClass = mix[i % mix.length];
    let boss: BossId | null = null;
    if (leader && rank >= 8) boss = "king";
    else if (leader && rank >= 7) boss = "warlord";
    else if (leader && cls === "berserker" && rank >= 4) boss = "brute";
    else if (leader && rank >= 5) boss = "armored";
    const bandMin = [0, 1, 4, 8, 13, 19, 26, 36, 46][rank];
    const bandMax = [0, 3, 7, 12, 18, 25, 35, 45, 60][rank];
    const bump = Math.min(bandMax - bandMin, Math.floor((depth - 1) / 4));
    const level = Math.min(bandMax, bandMin + bump + (rng() < 0.5 ? 0 : 1));
    const g: GoblinRecord = {
      goblin_id: makeGoblinId(rng, used),
      goblin_level: level,
      goblin_rank: rank,
      goblin_class: cls,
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
      boss,
      caveDepth: depth,
    };
    recalculateGoblin(g, true);
    guards.push(g);
  }
  return guards;
}

export function createMine(depth: number, rng: () => number): Mine {
  const threat = startingThreat(depth);
  const count = 6 + Math.floor(rng() * 3);
  const deposits: Deposit[] = [];
  for (let i = 0; i < count; i++) {
    const picked = pickOreForDepth(depth, rng);
    const ore = ORE_BY_ID[picked.ore];
    const [x, y] = SLOTS[i % SLOTS.length];
    deposits.push({
      id: `d${depth}-${i}`,
      ore: picked.ore,
      hp: ore.hp,
      hpMax: ore.hp,
      exhausted: false,
      rich: picked.rich,
      x: x + (i > 7 ? 8 : 0),
      y,
    });
  }
  const used = new Set<number>();
  const guards = spawnGuards(depth, threat, rng, used);
  const stockKey = deposits[0]?.ore ?? "copper";
  return {
    id: `depth-${depth}`,
    depth,
    generated: true,
    deposits,
    threat,
    daysIgnored: 0,
    lastVisitDay: 0,
    guards,
    stockpile: { [stockKey]: threat * 2 },
    cleared: false,
    chestOpened: false,
    chestGold: 8 * depth + randInt(rng, 0, 6),
    chestPotion: depth >= 3 && rng() < 0.5,
  };
}

/** Neglect raises threat. A cleared mine can be retaken after four days, without resurrecting a slain nemesis. */
export function mineTick(mine: Mine, days: number, rng: () => number): void {
  if (days <= 0) return;
  if (mine.cleared) {
    if (days >= 4) {
      mine.cleared = false;
      mine.threat = 1;
      mine.daysIgnored = 0;
      const keep = mine.guards.filter((g) => g.times_killed_player > 0 && !g.dead);
      const fresh = spawnGuards(mine.depth, 1, rng, new Set(mine.guards.map((g) => g.goblin_id)));
      mine.guards = [...keep, ...fresh.filter((g) => !keep.some((k) => k.goblin_id === g.goblin_id))];
    }
    return;
  }
  mine.daysIgnored += days;
  const cap = threatCap(mine.depth);
  const next = Math.min(cap, Math.floor(mine.daysIgnored / 3));
  const grew = next > mine.threat;
  mine.threat = Math.max(mine.threat, next);
  if (mine.threat > 0 && mine.deposits.length) {
    const d = mine.deposits[Math.floor(rng() * mine.deposits.length)];
    const cur = mine.stockpile[d.ore] ?? 0;
    mine.stockpile[d.ore] = Math.min(60, cur + mine.threat * days);
  }
  if (grew) {
    const want = 2 + mine.threat;
    const used = new Set(mine.guards.map((g) => g.goblin_id));
    while (mine.guards.filter((g) => !g.dead).length < want) {
      const extra = spawnGuards(mine.depth, mine.threat, rng, used);
      mine.guards.push(extra[0]);
    }
  }
  for (const g of mine.guards) {
    if (g.dead) continue;
    g.hp = Math.min(g.maxHp, g.hp + Math.floor(g.maxHp * 0.25 * days));
  }
}

export function enterMine(save: SaveState, depth: number, rng: () => number): void {
  const id = `depth-${depth}`;
  if (!save.mines[id]) {
    save.mines[id] = createMine(depth, rng);
    save.mines[id].lastVisitDay = save.day;
    if (!save.bounties.some((b) => b.id === id)) {
      save.bounties.push({
        id,
        kind: "depth",
        depth,
        gold: 15 * depth,
        exp: 25 * depth,
        claimed: false,
        description: `Clear the Depth ${depth} warband`,
      });
    }
  } else {
    const mine = save.mines[id];
    mineTick(mine, save.day - mine.lastVisitDay, rng);
    mine.lastVisitDay = save.day;
  }
  save.caveDepth = depth;
  save.screen = "cave";
  save.player.torchLit = false;
  if (save.player.torches > 0) {
    save.player.torches -= 1;
    save.player.torchLit = true;
    note(save, "A torch throws a small, honest light.");
  }
}

export function go(save: SaveState, screen: Screen): void {
  save.screen = screen;
}

export function retreat(save: SaveState): void {
  save.player.torchLit = false;
  save.screen = "town";
  note(save, "You climb back to daylight.");
}

export function descend(save: SaveState, rng: () => number): void {
  const depth = save.caveDepth ?? 1;
  if (depth >= 15) {
    note(save, "The stone ends. Or you do.");
    return;
  }
  enterMine(save, depth + 1, rng);
}

export function restAtInn(save: SaveState): string {
  const cost = 8;
  if (save.player.gold < cost) return `A bed is ${cost} gold.`;
  save.player.gold -= cost;
  const max = effectiveStats(save.player).maxHp;
  healTo(save.player, max);
  save.player.mp = save.player.maxMp;
  save.day += 1;
  save.player.torchLit = false;
  return "You sleep. The mines do not.";
}

export function buyPotion(save: SaveState): string {
  if (save.player.gold < 15) return "Potions are 15 gold.";
  save.player.gold -= 15;
  save.player.potions += 1;
  return "Healing potion stowed.";
}

export function buyRation(save: SaveState): string {
  if (save.player.gold < 8) return "Rations are 8 gold.";
  save.player.gold -= 8;
  save.player.rations += 1;
  return "Cave ration packed.";
}

export function buyTorch(save: SaveState): string {
  if (save.player.gold < 6) return "Torches are 6 gold.";
  save.player.gold -= 6;
  save.player.torches += 1;
  return "Torch added. It improves a vein's yield, once.";
}

export function eatRation(save: SaveState): string {
  if (save.player.rations <= 0) return "No rations left.";
  save.player.rations -= 1;
  const before = save.player.hp;
  healTo(save.player, save.player.hp + 18);
  return `The ration steadies you (+${save.player.hp - before} HP).`;
}

export function openChest(save: SaveState): string {
  const depth = save.caveDepth;
  if (depth == null) return "";
  const mine = save.mines[`depth-${depth}`];
  if (!mine) return "";
  if (mine.chestOpened) return "The chest is empty.";
  const living = mine.guards.some((g) => !g.dead && g.hp > 0);
  if (living) return "Goblins still watch the chest.";
  mine.chestOpened = true;
  save.player.gold += mine.chestGold;
  if (mine.chestPotion) save.player.potions += 1;
  return `The chest holds ${mine.chestGold} gold${mine.chestPotion ? " and a potion" : ""}.`;
}

export function rumors(save: SaveState): string[] {
  const lines: string[] = [];
  const mines = Object.values(save.mines);
  if (!mines.length) {
    lines.push("The innkeeper jerks a thumb at the east tunnel. Copper, and something that giggles.");
  }
  for (const m of mines) {
    if (m.cleared) continue;
    lines.push(`Depth ${m.depth}: ${THREAT_TEXT[m.threat] ?? "trouble"}.`);
  }
  for (const m of mines) {
    for (const g of m.guards) {
      if (g.times_killed_player > 0 && !g.dead) {
        lines.push(`A survivor swears ${goblinLabel(g)} still waits in Depth ${m.depth}.`);
      }
    }
  }
  const deepest = Math.max(0, ...mines.map((m) => m.depth));
  if (deepest < 14) lines.push("Past the mithril, the crystals start to hum. Nobody likes that.");
  return lines.slice(0, 4);
}

export function nemeses(save: SaveState): GoblinRecord[] {
  const all: GoblinRecord[] = [];
  for (const m of Object.values(save.mines)) {
    for (const g of m.guards) {
      if (g.promotion_count > 0 || g.times_killed_player > 0) all.push(g);
    }
  }
  return all.sort((a, b) => b.goblin_rank - a.goblin_rank || b.goblin_level - a.goblin_level);
}

export function bountyReady(save: SaveState, id: string): boolean {
  const b = save.bounties.find((x) => x.id === id);
  if (!b || b.claimed) return false;
  const mine = save.mines[`depth-${b.depth}`];
  if (!mine) return false;
  if (b.kind === "depth") return mine.cleared;
  const g = mine.guards.find((x) => x.goblin_id === b.goblinId);
  return !!g?.dead;
}

export function claimBounty(save: SaveState, id: string): string {
  const b = save.bounties.find((x) => x.id === id);
  if (!b) return "That notice has blown off the board.";
  if (b.claimed) return "Already paid.";
  if (!bountyReady(save, id)) return "The guild wants proof, not a promise.";
  b.claimed = true;
  save.player.gold += b.gold;
  const notes = grantExp(save.player, b.exp);
  return `Bounty paid: ${b.gold} gold, ${b.exp} EXP.${notes.length ? " " + notes.join(" ") : ""}`;
}

export function chooseSpec(save: SaveState, specId: string): void {
  const hero = HEROES[save.player.classId];
  const spec = hero.specs.find((s) => s.id === specId);
  if (!spec || save.player.spec) return;
  save.player.spec = spec.id;
  save.player.atk += spec.atk ?? 0;
  save.player.def += spec.def ?? 0;
  save.player.maxHp += spec.hp ?? 0;
  save.player.hp += spec.hp ?? 0;
  save.player.spd += spec.spd ?? 0;
  save.player.acc += spec.acc ?? 0;
  save.player.int += spec.int ?? 0;
  save.player.crit += spec.crit ?? 0;
  save.player.maxMp += spec.mp ?? 0;
  save.player.mp += spec.mp ?? 0;
  note(save, `You walk the path of the ${spec.name}.`);
}

export function caveBrief(depth: number, mine: Mine | undefined): string {
  const ores = oresAtDepth(depth).map((o) => o.name.replace(" Ore", ""));
  const threat = mine ? mine.threat : startingThreat(depth);
  const nemesis = mine?.guards.find((g) => g.times_killed_player > 0 && !g.dead);
  const parts = [
    `Ores: ${ores.join(", ") || "stone"}`,
    `Ranks: ${expectedSafe(depth)}`,
    THREAT_TEXT[threat] ?? "Unknown",
  ];
  if (mine?.cleared) parts.push("Cleared");
  if (nemesis) parts.push(`Nemesis: ${goblinLabel(nemesis)}`);
  return parts.join(" · ");
}

function expectedSafe(depth: number): string {
  const threat = startingThreat(depth);
  const rank = depth >= 14 && threat >= 6 ? 8 : RANK_FOR_THREAT[threat] ?? 1;
  const follower = Math.max(1, rank - 1);
  if (follower === rank) return RANK_NAMES[rank];
  return `${rankName(follower)} to ${rankName(rank)}`;
}

export { rankName };
