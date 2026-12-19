import { GOBLIN_NAMES, RANK_BANDS, RANK_NAMES, RANK_TITLES, TRAITS, goblinBaseStats } from "./data";
import { randInt } from "./formulas";
import type { AscensionLine, GoblinRecord, HeroId, TraitId } from "./types";

export function rankName(rank: number): string {
  return RANK_NAMES[Math.max(1, Math.min(8, rank))] ?? "Goblin";
}

export function goblinLabel(g: GoblinRecord): string {
  if (!g.name) return rankName(g.goblin_rank);
  if (g.times_killed_player > 0) return `${g.name} the Player-Slayer`;
  return `${g.name} ${g.title}`.replace(/\s+/g, " ").trim();
}

export function spriteKeyFor(g: Pick<GoblinRecord, "boss" | "goblin_class" | "goblin_rank">): string {
  if (g.boss) return `boss_${g.boss}`;
  if (g.goblin_class !== "warrior") return g.goblin_class;
  return `rank${g.goblin_rank}`;
}

/** Recompute combat stats from class tables at the goblin's level. */
export function recalculateGoblin(g: GoblinRecord, fullHeal: boolean): void {
  const base = goblinBaseStats(g.goblin_class, g.goblin_level);
  let def = base.def;
  if (g.goblin_traits.includes("hardened")) def = Math.round(def * 1.15);
  g.maxHp = base.hp;
  g.atk = base.atk;
  g.def = def;
  g.spd = base.spd;
  g.acc = base.acc;
  g.crit = base.crit;
  g.int = base.int;
  if (fullHeal || g.hp > g.maxHp || g.hp <= 0) g.hp = g.maxHp;
}

export interface DeathContext {
  playerClass: HeroId;
  playerDef: number;
  killingCrit: boolean;
  alliesAlive: number;
}

function traitFor(g: GoblinRecord, ctx: DeathContext): TraitId | null {
  const has = (t: TraitId) => g.goblin_traits.includes(t);
  if (g.times_killed_player >= 2 && !has("hardened")) return "hardened";
  if (ctx.killingCrit && !has("executioner")) return "executioner";
  if (ctx.playerClass === "mage" && !has("spell_hunter")) return "spell_hunter";
  if (ctx.playerDef >= 6 && !has("armor_breaker")) return "armor_breaker";
  if (g.maxHp > 0 && g.hp / g.maxHp <= 0.25 && !has("survivor")) return "survivor";
  if (ctx.alliesAlive >= 2 && (g.goblin_class === "warrior" || g.goblin_class === "shaman") && !has("pack_leader")) return "pack_leader";
  if (!has("survivor")) return "survivor";
  return null;
}

/**
 * On player death: every living goblin that attacked gains 3–5 levels (once),
 * clamped to the rank band. The killing blow promotes one rank, up to Goblin King.
 */
export function ascendGoblins(goblins: GoblinRecord[], rng: () => number, ctx: DeathContext): AscensionLine[] {
  const lines: AscensionLine[] = [];
  for (const g of goblins) {
    if (g.dead || !g.has_attacked_player) continue;
    const fromRank = g.goblin_rank;
    const fromLevel = g.goblin_level;
    const killingBlow = g.is_killing_blow;
    const gain = randInt(rng, 3, 5);
    g.goblin_level += gain;
    let promoted = false;
    let gainedTrait: TraitId | null = null;
    if (killingBlow) {
      g.times_killed_player += 1;
      if (g.goblin_rank < 8) {
        g.goblin_rank += 1;
        g.promotion_count += 1;
        promoted = true;
      }
      if (!g.name) {
        g.name = GOBLIN_NAMES[Math.abs(g.goblin_id) % GOBLIN_NAMES.length];
      }
      g.title = RANK_TITLES[g.goblin_rank] ?? "";
      const trait = traitFor(g, ctx);
      if (trait && g.goblin_traits.length < 2 && !g.goblin_traits.includes(trait)) {
        g.goblin_traits.push(trait);
        gainedTrait = trait;
      }
    }
    const band = RANK_BANDS[g.goblin_rank];
    if (g.goblin_level < band.min) g.goblin_level = band.min;
    const overCap = g.goblin_level > band.max;
    if (overCap) g.goblin_level = band.max;
    recalculateGoblin(g, true);
    lines.push({
      goblin_id: g.goblin_id,
      name: goblinLabel(g),
      spriteKey: spriteKeyFor(g),
      fromRank,
      toRank: g.goblin_rank,
      fromLevel,
      toLevel: g.goblin_level,
      promoted,
      trait: gainedTrait ? TRAITS[gainedTrait].name : null,
      killingBlow,
      capped: overCap || (!promoted && fromLevel + gain > g.goblin_level),
    });
    g.has_attacked_player = false;
    g.is_killing_blow = false;
  }
  return lines;
}

export function makeGoblinId(rng: () => number, used: Set<number>): number {
  let id = 100000 + Math.floor(rng() * 899999999);
  while (used.has(id)) id = 100000 + Math.floor(rng() * 899999999);
  used.add(id);
  return id;
}
