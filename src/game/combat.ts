import { HEROES, SKILLS } from "./data";
import { critMultiplier, hitChance, magicDamage, physicalDamage } from "./formulas";
import { ascendGoblins, goblinLabel, spriteKeyFor } from "./goblins";
import { effectiveStats, grantExp } from "./player";
import type { CombatState, CombatUnit, Pose, SaveState } from "./types";

export interface StrikeOpts {
  power?: number;
  magic?: boolean;
  critBonus?: number;
  defIgnore?: number;
  accBonus?: number;
  stun?: number;
  poison?: number;
}

export interface StrikeResult {
  miss: boolean;
  crit: boolean;
  damage: number;
  killed: boolean;
}

function say(c: CombatState, text: string): void {
  c.log.unshift(text);
  c.log = c.log.slice(0, 8);
}

function cue(c: CombatState, id: string): void {
  c.sfx = { id, n: c.turnToken };
}

function float(c: CombatState, id: string, text: string, kind: "dmg" | "heal" | "miss" | "crit"): void {
  c.floats.push({ id, text, kind, n: c.turnToken + c.floats.length });
  c.floats = c.floats.slice(-8);
}

function combatOver(c: CombatState): boolean {
  return c.phase === "defeat" || c.phase === "victory" || c.phase === "fled";
}

function unit(c: CombatState, id: string): CombatUnit | undefined {
  return c.units.find((u) => u.id === id);
}

function living(units: CombatUnit[], side?: CombatUnit["side"]): CombatUnit[] {
  return units.filter((u) => u.hp > 0 && (side == null || u.side === side));
}

function packBonus(attacker: CombatUnit, all: CombatUnit[]): number {
  if (attacker.side !== "goblin") return 0;
  const leader = all.some((u) => u.hp > 0 && u.side === "goblin" && u.id !== attacker.id && u.traits.includes("pack_leader"));
  return leader ? Math.round(attacker.atk * 0.15) : 0;
}

export function strike(
  attacker: CombatUnit,
  target: CombatUnit,
  all: CombatUnit[],
  rng: () => number,
  opts: StrikeOpts = {},
): StrikeResult {
  if (target.evasion > 0) {
    target.evasion -= 1;
    return { miss: true, crit: false, damage: 0, killed: false };
  }
  const chance = Math.min(98, hitChance(attacker.acc + (opts.accBonus ?? 0), target.spd + target.spdBuff));
  if (rng() * 100 > chance) return { miss: true, crit: false, damage: 0, killed: false };
  const atk = (opts.power ?? attacker.atk + attacker.atkBuff + packBonus(attacker, all));
  let def = Math.max(0, target.def + target.defBuff - (opts.defIgnore ?? 0));
  if (target.traits.includes("hardened")) def = Math.round(def * 1.15);
  const executioner = attacker.traits.includes("executioner");
  let raw = opts.magic ? magicDamage(atk, def) : physicalDamage(atk, def);
  if (opts.magic && target.traits.includes("spell_hunter")) raw *= 0.7;
  if (attacker.traits.includes("armor_breaker") && target.def + target.defBuff >= 6) raw *= 1.25;
  const crit = rng() * 100 < attacker.crit + (opts.critBonus ?? 0);
  let dmg = Math.max(1, Math.floor(raw * (crit ? critMultiplier(executioner) : 1)));
  if (target.guard > 0) dmg = Math.max(1, Math.floor(dmg * 0.5));
  if (target.barrier > 0 && dmg > 0) {
    const absorbed = Math.min(target.barrier, dmg);
    target.barrier -= absorbed;
    dmg -= absorbed;
  }
  target.hp = Math.max(0, target.hp - dmg);
  if (opts.stun && target.hp > 0 && rng() < opts.stun) target.stunned = Math.max(target.stunned, 1);
  if (opts.poison && target.hp > 0) {
    target.poison = Math.max(target.poison, opts.poison);
    target.poisonDmg = Math.max(target.poisonDmg, Math.max(1, Math.floor(attacker.atk * 0.3)));
    target.poisonFrom = attacker.id;
  }
  return { miss: false, crit, damage: dmg, killed: target.hp <= 0 };
}

function mineOf(save: SaveState) {
  const depth = save.combat?.depth ?? save.caveDepth ?? 1;
  return save.mines[`depth-${depth}`];
}

function syncGoblins(save: SaveState): void {
  const c = save.combat;
  const mine = mineOf(save);
  if (!c || !mine) return;
  for (const u of c.units) {
    if (u.side !== "goblin" || u.goblinId == null) continue;
    const g = mine.guards.find((x) => x.goblin_id === u.goblinId);
    if (!g) continue;
    g.hp = Math.max(0, u.hp);
    g.dead = u.hp <= 0;
    g.has_attacked_player = u.hasAttacked || g.has_attacked_player;
  }
}

function buildOrder(units: CombatUnit[]): string[] {
  return living(units)
    .slice()
    .sort((a, b) => b.spd + b.spdBuff - (a.spd + a.spdBuff) || b.acc - a.acc || a.id.localeCompare(b.id))
    .map((u) => u.id);
}

function playerUnit(c: CombatState): CombatUnit {
  return c.units.find((u) => u.side === "player")!;
}

export function startCombat(save: SaveState): void {
  const mine = save.mines[`depth-${save.caveDepth}`];
  if (!mine) return;
  const foes = mine.guards.filter((g) => !g.dead && g.hp > 0).slice(0, 4);
  if (!foes.length) {
    save.log.unshift("The tunnels are quiet.");
    return;
  }
  const eff = effectiveStats(save.player);
  const hero = HEROES[save.player.classId];
  const player: CombatUnit = {
    id: "player",
    side: "player",
    name: hero.name,
    level: save.player.level,
    classId: save.player.classId,
    spriteKey: save.player.classId,
    hp: Math.min(save.player.hp, eff.maxHp),
    maxHp: eff.maxHp,
    mp: save.player.mp,
    maxMp: eff.maxMp,
    atk: eff.atk,
    def: eff.def,
    spd: eff.spd,
    acc: eff.acc,
    crit: eff.crit,
    int: eff.int,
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
  };
  const units: CombatUnit[] = [
    player,
    ...foes.map((g) => ({
      id: `g-${g.goblin_id}`,
      side: "goblin" as const,
      name: goblinLabel(g),
      goblinId: g.goblin_id,
      level: g.goblin_level,
      rank: g.goblin_rank,
      classId: g.goblin_class,
      spriteKey: spriteKeyFor(g),
      hp: g.hp,
      maxHp: g.maxHp,
      mp: 0,
      maxMp: 0,
      atk: g.atk,
      def: g.def,
      spd: g.spd,
      acc: g.acc,
      crit: g.crit,
      int: g.int,
      traits: [...g.goblin_traits],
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
      pose: "idle" as Pose,
    })),
  ];
  for (const g of foes) {
    g.has_attacked_player = false;
    g.is_killing_blow = false;
  }
  const combat: CombatState = {
    depth: mine.depth,
    units,
    order: buildOrder(units),
    round: 1,
    turnToken: 1,
    log: [`Depth ${mine.depth}: ${foes.length} goblin${foes.length > 1 ? "s" : ""} bar the way.`],
    phase: "player",
    floats: [],
    pose: null,
    sfx: { id: "ui", n: 1 },
    rewardGold: 0,
    rewardExp: 0,
    rewardNotes: [],
    ascension: null,
    killerId: null,
  };
  save.combat = combat;
  save.screen = "combat";
  advanceToReady(save);
}

function writePlayerVitals(save: SaveState): void {
  const c = save.combat;
  if (!c) return;
  const p = playerUnit(c);
  save.player.hp = p.hp;
  save.player.mp = p.mp;
}

function finishVictory(save: SaveState): void {
  const c = save.combat;
  const mine = mineOf(save);
  if (!c || !mine || c.phase === "victory") return;
  syncGoblins(save);
  let gold = 0;
  let exp = 0;
  for (const u of c.units) {
    if (u.side !== "goblin" || u.hp > 0) continue;
    gold += u.level * 2 + (u.rank ?? 1) * 4;
    exp += u.level * 6 + (u.rank ?? 1) * 5;
  }
  writePlayerVitals(save);
  save.player.gold += gold;
  const notes = grantExp(save.player, exp);
  c.rewardGold = gold;
  c.rewardExp = exp;
  c.rewardNotes = notes;
  c.phase = "victory";
  say(c, `Victory. +${gold} gold, +${exp} EXP.`);
  for (const n of notes) say(c, n);
  cue(c, notes.length ? "level" : "ui");
  const alive = mine.guards.some((g) => !g.dead && g.hp > 0);
  if (!alive) {
    const looted = lootMine(save, mine);
    for (const line of looted) say(c, line);
    ensureDepthBounty(save, mine.depth);
  }
}

function lootMine(save: SaveState, mine: SaveState["mines"][string]): string[] {
  if (mine.cleared) return [];
  const notes: string[] = [];
  for (const [key, n] of Object.entries(mine.stockpile)) {
    if (!n) continue;
    const ore = key as keyof typeof save.inv;
    save.inv[ore] = (save.inv[ore] ?? 0) + n;
    notes.push(`Stockpile: +${n} ${key.replace("_", " ")}.`);
  }
  mine.stockpile = {};
  mine.cleared = true;
  mine.threat = 0;
  mine.daysIgnored = 0;
  notes.push("The mine is yours. For now.");
  return notes;
}

function ensureDepthBounty(save: SaveState, depth: number): void {
  const id = `depth-${depth}`;
  if (save.bounties.some((b) => b.id === id)) return;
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

function finishDefeat(save: SaveState, killerUnitId: string, rng: () => number, killingCrit: boolean): void {
  const c = save.combat;
  const mine = mineOf(save);
  if (!c || !mine || c.phase === "defeat") return;
  syncGoblins(save);
  const killer = unit(c, killerUnitId);
  if (killer?.goblinId != null) {
    const g = mine.guards.find((x) => x.goblin_id === killer.goblinId);
    if (g) g.is_killing_blow = true;
  }
  const alliesAlive = mine.guards.filter((g) => !g.dead).length;
  const lines = ascendGoblins(mine.guards, rng, {
    playerClass: save.player.classId,
    playerDef: effectiveStats(save.player).def,
    killingCrit,
    alliesAlive,
  });
  for (const g of mine.guards) {
    if (g.times_killed_player > 0 && !g.dead) {
      const id = `nemesis-${g.goblin_id}`;
      const existing = save.bounties.find((b) => b.id === id);
      const gold = 20 * g.goblin_rank * g.times_killed_player;
      const exp = 30 * g.goblin_level;
      const description = `${goblinLabel(g)} of Depth ${mine.depth}`;
      if (existing && !existing.claimed) {
        existing.gold = gold;
        existing.exp = exp;
        existing.description = description;
      } else if (!existing) {
        save.bounties.push({
          id,
          kind: "nemesis",
          depth: mine.depth,
          goblinId: g.goblin_id,
          gold,
          exp,
          claimed: false,
          description,
        });
      }
    }
  }
  c.ascension = lines;
  c.phase = "defeat";
  c.killerId = killerUnitId;
  save.player.hp = 0;
  say(c, "You fall. The caves keep the lesson.");
  cue(c, "death");
}

function checkEnd(save: SaveState, rng: () => number, killerId: string | null, killingCrit: boolean): boolean {
  const c = save.combat;
  if (!c) return true;
  const player = playerUnit(c);
  if (player.hp <= 0) {
    finishDefeat(save, killerId ?? c.units.find((u) => u.side === "goblin")?.id ?? "player", rng, killingCrit);
    return true;
  }
  if (!living(c.units, "goblin").length) {
    finishVictory(save);
    return true;
  }
  return false;
}

function startOfTurn(save: SaveState, u: CombatUnit, rng: () => number): "ready" | "skip" | "dead" {
  const c = save.combat!;
  if (u.buffTurns > 0) {
    u.buffTurns -= 1;
    if (u.buffTurns <= 0) {
      u.atkBuff = 0;
      u.defBuff = 0;
      u.spdBuff = 0;
    }
  }
  u.guard = 0;
  if (u.traits.includes("survivor") && u.hp < u.maxHp && rng() < 0.15) {
    const heal = Math.max(1, Math.floor(u.maxHp * 0.1));
    u.hp = Math.min(u.maxHp, u.hp + heal);
    float(c, u.id, `+${heal}`, "heal");
    say(c, `${u.name} refuses to stay down.`);
  }
  if (u.poison > 0) {
    const from = u.poisonFrom;
    u.hp = Math.max(0, u.hp - u.poisonDmg);
    u.poison -= 1;
    float(c, u.id, `-${u.poisonDmg}`, "dmg");
    say(c, `${u.name} suffers poison.`);
    u.pose = u.hp <= 0 ? "dead" : "hurt";
    if (u.hp <= 0) {
      if (u.side === "player") checkEnd(save, rng, from, false);
      return "dead";
    }
  }
  if (u.stunned > 0) {
    u.stunned -= 1;
    say(c, `${u.name} is stunned.`);
    float(c, u.id, "STUN", "miss");
    return "skip";
  }
  return "ready";
}

function advanceToReady(save: SaveState, rng: () => number = Math.random): void {
  const c = save.combat;
  if (!c || c.phase === "victory" || c.phase === "defeat" || c.phase === "fled") return;
  for (let guard = 0; guard < 16; guard++) {
    const live = new Set(living(c.units).map((u) => u.id));
    while (c.order.length && !live.has(c.order[0])) c.order.shift();
    if (!c.order.length) {
      if (checkEnd(save, rng, null, false)) return;
      c.round += 1;
      c.order = buildOrder(c.units);
      if (!c.order.length) return;
    }
    const current = unit(c, c.order[0]);
    if (!current || current.hp <= 0) {
      c.order.shift();
      continue;
    }
    const state = startOfTurn(save, current, rng);
    if (combatOver(c)) return;
    if (state === "dead" || state === "skip") {
      c.order.shift();
      c.turnToken += 1;
      continue;
    }
    c.phase = current.side === "player" ? "player" : "enemy";
    return;
  }
}

function afterAction(save: SaveState, rng: () => number, killerId: string | null, killingCrit: boolean): void {
  const c = save.combat;
  if (!c) return;
  if (checkEnd(save, rng, killerId, killingCrit)) return;
  c.order.shift();
  c.turnToken += 1;
  advanceToReady(save, rng);
}

function showStrike(c: CombatState, attacker: CombatUnit, target: CombatUnit, result: StrikeResult, label: string): void {
  attacker.pose = "attack";
  c.pose = { id: attacker.id, pose: attacker.classId === "mage" || attacker.classId === "cleric" || attacker.classId === "shaman" ? "cast" : "attack" };
  if (result.miss) {
    float(c, target.id, "MISS", "miss");
    say(c, `${attacker.name}'s ${label} misses.`);
    cue(c, "miss");
    return;
  }
  target.pose = result.killed ? "dead" : "hurt";
  float(c, target.id, `${result.crit ? "CRIT " : ""}${result.damage}`, result.crit ? "crit" : "dmg");
  say(c, `${attacker.name} ${label} for ${result.damage}${result.crit ? " (crit)" : ""}.`);
  cue(c, result.crit ? "crit" : "hit");
}

export type PlayerAction =
  | { type: "attack" }
  | { type: "skill"; id: string }
  | { type: "potion" }
  | { type: "ration" }
  | { type: "flee" };

export function playerCommand(save: SaveState, action: PlayerAction, rng: () => number): void {
  const c = save.combat;
  if (!c || c.phase !== "player") return;
  const current = unit(c, c.order[0] ?? "");
  const player = playerUnit(c);
  if (!current || current.id !== "player") return;
  const foe = living(c.units, "goblin")[0];
  if (action.type === "flee") {
    const avg = living(c.units, "goblin").reduce((s, u) => s + u.spd, 0) / Math.max(1, living(c.units, "goblin").length);
    const chance = Math.max(20, Math.min(90, 50 + player.spd - avg));
    if (rng() * 100 < chance) {
      syncGoblins(save);
      for (const g of mineOf(save)?.guards ?? []) {
        g.has_attacked_player = false;
        g.is_killing_blow = false;
      }
      writePlayerVitals(save);
      c.phase = "fled";
      say(c, "You slip back into the dark.");
      cue(c, "ui");
      return;
    }
    say(c, "They cut off the retreat!");
    cue(c, "miss");
    afterAction(save, rng, null, false);
    return;
  }
  if (action.type === "potion" || action.type === "ration") {
    const potion = action.type === "potion";
    if (potion && save.player.potions <= 0) return;
    if (!potion && save.player.rations <= 0) return;
    const max = player.maxHp;
    const heal = potion ? Math.max(24, Math.floor(max * 0.4)) : 18;
    player.hp = Math.min(max, player.hp + heal);
    if (potion) save.player.potions -= 1;
    else save.player.rations -= 1;
    float(c, player.id, `+${heal}`, "heal");
    say(c, `${potion ? "Potion" : "Ration"} restores ${heal} HP.`);
    cue(c, "heal");
    player.pose = "heal";
    writePlayerVitals(save);
    afterAction(save, rng, null, false);
    return;
  }
  if (!foe) return;
  if (action.type === "attack") {
    const result = strike(player, foe, c.units, rng);
    showStrike(c, player, foe, result, "attacks");
    writePlayerVitals(save);
    afterAction(save, rng, null, false);
    return;
  }
  const skill = SKILLS[action.id];
  const known = HEROES[save.player.classId].skills;
  if (!skill || !known.includes(skill.id)) return;
  if (player.mp < skill.mp) {
    say(c, "Not enough MP.");
    return;
  }
  player.mp -= skill.mp;
  const resolved = castSkill(player, foe, c, rng, skill.id);
  writePlayerVitals(save);
  if (combatOver(c)) return;
  afterAction(save, rng, resolved.killerId, resolved.crit);
}

function castSkill(
  actor: CombatUnit,
  foe: CombatUnit,
  c: CombatState,
  rng: () => number,
  id: string,
): { killerId: string | null; crit: boolean } {
  const all = c.units;
  const selfBuff = (atk: number, def: number, turns: number, text: string) => {
    actor.atkBuff += atk;
    actor.defBuff += def;
    actor.buffTurns = Math.max(actor.buffTurns, turns);
    say(c, text);
    float(c, actor.id, "UP", "heal");
    cue(c, "heal");
    actor.pose = "heal";
    c.pose = { id: actor.id, pose: "heal" };
  };
  if (id === "guard") {
    actor.guard = 1;
    say(c, `${actor.name} braces.`);
    cue(c, "ui");
    return { killerId: null, crit: false };
  }
  if (id === "evasion") {
    actor.evasion = 1;
    say(c, `${actor.name} fades aside.`);
    cue(c, "ui");
    return { killerId: null, crit: false };
  }
  if (id === "arcane_barrier") {
    const shield = Math.max(6, Math.floor(actor.int * 2));
    actor.barrier += shield;
    say(c, `Arcane Barrier absorbs ${shield}.`);
    float(c, actor.id, `+${shield}`, "heal");
    cue(c, "heal");
    actor.pose = "cast";
    return { killerId: null, crit: false };
  }
  if (id === "holy_blessing" || id === "bloodlust") {
    selfBuff(Math.max(2, Math.round(actor.atk * 0.2)), id === "holy_blessing" ? 2 : 0, 3, `${actor.name} surges with power.`);
    return { killerId: null, crit: false };
  }
  if (id === "battle_cry") {
    for (const ally of living(all, "goblin")) {
      ally.atkBuff += 2;
      ally.buffTurns = Math.max(ally.buffTurns, 3);
    }
    say(c, `${actor.name} howls. The pack leans in.`);
    cue(c, "hit");
    return { killerId: null, crit: false };
  }
  if (id === "heal" || id === "dark_heal") {
    const target = id === "heal"
      ? actor
      : living(all, "goblin").slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? actor;
    const amount = id === "heal" ? Math.floor(actor.int * 2.5 + 8) : Math.max(8, Math.floor(actor.int * 1.2));
    target.hp = Math.min(target.maxHp, target.hp + amount);
    float(c, target.id, `+${amount}`, "heal");
    say(c, `${actor.name} restores ${amount} HP.`);
    cue(c, "heal");
    actor.pose = "heal";
    c.pose = { id: actor.id, pose: "heal" };
    return { killerId: null, crit: false };
  }
  if (id === "curse") {
    foe.atkBuff -= 2;
    foe.spdBuff -= 2;
    foe.buffTurns = Math.max(foe.buffTurns, 3);
    say(c, `${foe.name} is cursed. ATK and SPD fall.`);
    float(c, foe.id, "CURSE", "miss");
    cue(c, "hit");
    actor.hasAttacked = true;
    return { killerId: null, crit: false };
  }
  let power = actor.atk + actor.atkBuff + packBonus(actor, all);
  let magic = false;
  let critBonus = 0;
  let defIgnore = 0;
  let accBonus = 0;
  let stun = 0;
  let poison = 0;
  let label = SKILLS[id]?.name ?? id.replace("_", " ");
  if (id === "power_strike") power *= 1.5;
  else if (id === "shield_bash") {
    power *= 1;
    stun = 0.35;
  } else if (id === "backstab") {
    const wounded = foe.hp < foe.maxHp * 0.5;
    power *= wounded ? 1.8 : 1.3;
    critBonus = wounded ? 15 : 8;
  } else if (id === "poison_blade") {
    power *= 1;
    poison = 3;
  } else if (id === "fireball" || id === "dark_bolt") {
    magic = true;
    power = actor.int * (id === "fireball" ? 1.6 : 1.35);
  } else if (id === "ice_shard") {
    magic = true;
    power = actor.int * 1.15;
  } else if (id === "smite") {
    magic = true;
    power = (actor.atk + actor.int) * 0.75;
  } else if (id === "quick_shot") {
    power *= 0.8;
    accBonus = 15;
  } else if (id === "piercing_arrow") {
    power *= 1.1;
    defIgnore = Math.floor((foe.def + foe.defBuff) * 0.5);
  } else if (id === "cleave") power *= 1.35;
  else if (id === "reckless") {
    power *= 1.8;
    actor.defBuff -= 3;
    actor.buffTurns = Math.max(actor.buffTurns, 2);
  } else if (id === "execution") {
    power *= foe.hp < foe.maxHp * 0.3 ? 2.2 : 1.15;
  }
  const result = strike(actor, foe, all, rng, { power, magic, critBonus, defIgnore, accBonus, stun, poison });
  if (id === "ice_shard" && !result.miss && foe.hp > 0) {
    foe.spdBuff -= 2;
    foe.buffTurns = Math.max(foe.buffTurns, 2);
  }
  if (actor.side === "goblin") actor.hasAttacked = true;
  showStrike(c, actor, foe, result, label);
  if (result.killed && foe.side === "player") return { killerId: actor.id, crit: result.crit };
  return { killerId: null, crit: result.crit };
}

function chooseEnemySkill(u: CombatUnit, player: CombatUnit, rng: () => number): string | null {
  const rank = u.rank ?? 1;
  const cls = u.classId;
  const roll = rng();
  if (u.spriteKey === "boss_king" || rank >= 8) {
    if (player.hp / player.maxHp < 0.3) return "execution";
    if (u.hp / u.maxHp < 0.5 && u.buffTurns <= 0) return "bloodlust";
    if (roll < 0.5) return "power_strike";
  }
  if (cls === "shaman") {
    if (rank >= 2 && roll < 0.45) return "dark_heal";
    if (rank >= 3 && roll < 0.7) return "curse";
    return "dark_bolt";
  }
  if (cls === "mage") return roll < 0.55 ? "dark_bolt" : "curse";
  if (cls === "berserker") {
    if (u.hp / u.maxHp < 0.45) return "reckless";
    if (rank >= 2 && roll < 0.55) return "cleave";
  }
  if (cls === "archer" && rank >= 2) return roll < 0.5 ? "piercing_arrow" : "quick_shot";
  if (cls === "rogue" && rank >= 2) return player.hp < player.maxHp * 0.55 ? "backstab" : "poison_blade";
  if (cls === "spearman" && rank >= 2) return "piercing_arrow";
  if (cls === "warrior" && rank >= 4 && roll < 0.25) return "battle_cry";
  if (cls === "warrior" && rank >= 2 && roll < 0.55) return roll < 0.3 ? "shield_bash" : "power_strike";
  if (rank >= 3 && roll < 0.2) return "shield_bash";
  return null;
}

export function enemyStep(save: SaveState, rng: () => number): void {
  const c = save.combat;
  if (!c || c.phase !== "enemy") return;
  const current = unit(c, c.order[0] ?? "");
  const player = playerUnit(c);
  if (!current || current.side !== "goblin" || current.hp <= 0) {
    advanceToReady(save, rng);
    return;
  }
  const skill = chooseEnemySkill(current, player, rng);
  let killer: string | null = null;
  let crit = false;
  if (skill) {
    const resolved = castSkill(current, player, c, rng, skill);
    killer = resolved.killerId;
    crit = resolved.crit;
  } else {
    const result = strike(current, player, c.units, rng);
    current.hasAttacked = true;
    showStrike(c, current, player, result, "attacks");
    if (result.killed) {
      killer = current.id;
      crit = result.crit;
    }
  }
  if (combatOver(c)) return;
  writePlayerVitals(save);
  afterAction(save, rng, killer, crit);
}

/** A real killing blow through the combat pipeline, for tests and the playthrough. */
export function scriptedKillingBlow(save: SaveState, rng: () => number): void {
  const c = save.combat;
  if (!c || c.phase === "defeat") return;
  const foes = living(c.units, "goblin");
  const player = playerUnit(c);
  if (!foes.length) return;
  for (const f of foes) f.hasAttacked = true;
  const killer = foes[0];
  const result = strike(killer, player, c.units, rng, { power: player.hp + player.def + 40, critBonus: 100 });
  killer.hasAttacked = true;
  showStrike(c, killer, player, result, "lands the killing blow");
  if (player.hp > 0) player.hp = 0;
  finishDefeat(save, killer.id, rng, result.crit);
}

export function leaveCombat(save: SaveState): void {
  if (save.combat?.phase === "fled" || save.combat?.phase === "victory") writePlayerVitals(save);
  save.combat = null;
  save.screen = "cave";
}

export function respawnInTown(save: SaveState): void {
  const max = effectiveStats(save.player).maxHp;
  save.player.hp = Math.max(1, Math.floor(max * 0.35));
  save.player.mp = save.player.maxMp;
  save.combat = null;
  save.screen = "town";
  save.caveDepth = null;
  save.log.unshift("You wake outside the guild. The mine did not forget.");
}

export function livingFoes(save: SaveState): number {
  const depth = save.caveDepth;
  if (depth == null) return 0;
  const mine = save.mines[`depth-${depth}`];
  if (!mine) return 0;
  return mine.guards.filter((g) => !g.dead && g.hp > 0).length;
}
