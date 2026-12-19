import { GEAR, ORE_BY_ID, ORES, PICKS, PICK_COSTS } from "./data";
import { miningExpNeeded, randInt } from "./formulas";
import type { Deposit, OreId, SaveState } from "./types";

export interface StrikeResult {
  ok: boolean;
  message: string;
  broke: boolean;
  bonus: boolean;
  amount: number;
  exp: number;
  leveled: boolean;
  sfx: "mine" | "break" | "deny";
}

export function miningAddExp(save: SaveState, amount: number): string[] {
  const notes: string[] = [];
  save.miningExp += amount;
  while (save.miningLevel < 50 && save.miningExp >= miningExpNeeded(save.miningLevel)) {
    save.miningExp -= miningExpNeeded(save.miningLevel);
    save.miningLevel += 1;
    notes.push(`Mining level ${save.miningLevel}!`);
    for (const ore of ORES) {
      if (ore.skillReq === save.miningLevel) notes.push(`Unlocked: ${ore.name}`);
    }
  }
  return notes;
}

export function strikeDeposit(save: SaveState, deposit: Deposit, rng: () => number): StrikeResult {
  const ore = ORE_BY_ID[deposit.ore];
  const pick = PICKS[save.pickaxe];
  if (deposit.exhausted || deposit.hp <= 0) {
    return { ok: false, message: "This vein is spent.", broke: false, bonus: false, amount: 0, exp: 0, leveled: false, sfx: "deny" };
  }
  if (save.pickDur <= 0) {
    return { ok: false, message: "Your pickaxe is broken. Repair it at the smith.", broke: false, bonus: false, amount: 0, exp: 0, leveled: false, sfx: "deny" };
  }
  if (pick.power < ore.powerReq) {
    return { ok: false, message: `${pick.name} is too weak for ${ore.name}.`, broke: false, bonus: false, amount: 0, exp: 0, leveled: false, sfx: "deny" };
  }
  if (save.miningLevel < ore.skillReq) {
    return { ok: false, message: `Requires Mining level ${ore.skillReq}.`, broke: false, bonus: false, amount: 0, exp: 0, leveled: false, sfx: "deny" };
  }
  const dmg = 1 + Math.floor((pick.power - ore.powerReq) / 2);
  deposit.hp -= dmg;
  save.pickDur -= 1;
  if (deposit.hp > 0) {
    return { ok: true, message: `${ore.name} shudders (${Math.max(0, deposit.hp)}/${deposit.hpMax}).`, broke: false, bonus: false, amount: 0, exp: 0, leveled: false, sfx: "mine" };
  }
  deposit.hp = 0;
  deposit.exhausted = true;
  let amount = randInt(rng, ore.yieldMin, ore.yieldMax);
  const bonusChance = Math.min(0.25, (pick.power - ore.powerReq) * 0.03);
  let bonus = false;
  if (rng() < bonusChance) {
    amount += 1;
    bonus = true;
  }
  if (save.player.torchLit && rng() < 0.05) {
    amount += 1;
    bonus = true;
  }
  save.inv[ore.id] = (save.inv[ore.id] ?? 0) + amount;
  const before = save.miningLevel;
  const notes = miningAddExp(save, ore.exp);
  const leveled = save.miningLevel > before;
  const extra = notes.length ? ` ${notes.join(" ")}` : "";
  const bonusText = bonus ? " Bonus ore!" : "";
  return {
    ok: true,
    message: `+${amount} ${ore.name}.${bonusText}${extra}`,
    broke: true,
    bonus,
    amount,
    exp: ore.exp,
    leveled,
    sfx: "break",
  };
}

export function canAfford(save: SaveState, cost: { k: OreId; n: number }[]): boolean {
  return cost.every((c) => (save.inv[c.k] ?? 0) >= c.n);
}

export function payCost(save: SaveState, cost: { k: OreId; n: number }[]): void {
  for (const c of cost) save.inv[c.k] = (save.inv[c.k] ?? 0) - c.n;
}

export function repairCost(save: SaveState): number {
  const max = PICKS[save.pickaxe].durability;
  const missing = Math.max(0, max - save.pickDur);
  return Math.ceil(missing * 0.5);
}

export function repairPickaxe(save: SaveState): string {
  const price = repairCost(save);
  if (price <= 0) return "The pickaxe is already in perfect shape.";
  if (save.player.gold < price) return `Repair costs ${price} gold.`;
  save.player.gold -= price;
  save.pickDur = PICKS[save.pickaxe].durability;
  return `Pickaxe repaired for ${price} gold.`;
}

export function upgradePickaxe(save: SaveState): string {
  const next = save.pickaxe + 1;
  if (next >= PICKS.length) return "Already the best pickaxe.";
  const cost = PICK_COSTS[next];
  if (!canAfford(save, cost)) return `Not enough ore for a ${PICKS[next].name}.`;
  payCost(save, cost);
  save.pickaxe = next;
  save.pickDur = PICKS[next].durability;
  return `Upgraded to ${PICKS[next].name}.`;
}

export function craftGear(save: SaveState, id: string): string {
  const gear = GEAR.find((g) => g.id === id);
  if (!gear) return "Unknown recipe.";
  if ((save.player.weaponId === id && gear.slot === "weapon") || (save.player.armorId === id && gear.slot === "armor")) {
    return `You already wield ${gear.name}.`;
  }
  if (!canAfford(save, gear.cost)) return `Not enough materials for ${gear.name}.`;
  payCost(save, gear.cost);
  if (gear.slot === "weapon") save.player.weaponId = gear.id;
  else save.player.armorId = gear.id;
  return `Crafted ${gear.name}. ${gear.blurb}.`;
}

export function sellOre(save: SaveState, ore: OreId, count: number): string {
  const have = save.inv[ore] ?? 0;
  const n = Math.max(0, Math.min(count, have));
  if (n <= 0) return `No ${ORE_BY_ID[ore].name} to sell.`;
  save.inv[ore] = have - n;
  const gold = n * ORE_BY_ID[ore].value;
  save.player.gold += gold;
  return `Sold ${n} ${ORE_BY_ID[ore].name} for ${gold} gold.`;
}

export function costLabel(cost: { k: OreId; n: number }[]): string {
  return cost.map((c) => `${c.n} ${ORE_BY_ID[c.k].name}`).join(", ");
}
