import { HEROES, ORE_BY_ID, ORES, PICKS, PICK_COSTS, RANK_NAMES, SKILLS, THREAT_TEXT, TRAITS, GEAR } from "../game/data";
import { expToNext, miningExpNeeded } from "../game/formulas";
import { goblinLabel, rankName, spriteKeyFor } from "../game/goblins";
import { costLabel, repairCost } from "../game/mining";
import { effectiveStats } from "../game/player";
import type { CombatState, Deposit, HeroId, Pose, SaveState } from "../game/types";
import { TRAINING_STRIKES } from "../game/training";
import { bountyReady, caveBrief, nemeses, rumors, startingThreat } from "../game/world";
import { backgrounds, buildingArt, goblinFrames, hasGoblinPose, heroFrames, heroPortrait, npcArt, oreArt, propArt, asset } from "../game/assets";
import { playSfx } from "../audio";
import { Sprite } from "./Sprite";
import { useEffect, useState } from "react";

function r(n: number): number {
  return Math.round(n);
}

export function Hud({ save, onMute, onTitle }: { save: SaveState; onMute: () => void; onTitle: () => void }) {
  const e = effectiveStats(save.player);
  const pick = PICKS[save.pickaxe];
  const hpPct = Math.max(0, Math.min(100, (save.player.hp / e.maxHp) * 100));
  const mpPct = Math.max(0, Math.min(100, (save.player.mp / save.player.maxMp) * 100));
  return (
    <header className="hud">
      <div>
        <div className="brand-mini">GOBLIN SLAYING</div>
        <div>Lv {save.player.level} · Mine {save.miningLevel}</div>
      </div>
      <div className="hud-mid">
        <div className="bars">
          <div className="bar" aria-label="health">
            <span style={{ width: `${hpPct}%` }} />
            <em>HP {r(save.player.hp)}/{r(e.maxHp)}</em>
          </div>
          <div className="bar mp" aria-label="mana">
            <span style={{ width: `${mpPct}%` }} />
            <em>MP {r(save.player.mp)}/{r(save.player.maxMp)}</em>
          </div>
        </div>
        <div className="statline">
          <b>{save.player.gold}g</b>
          {" · "}
          {pick.name} {save.pickDur}/{pick.durability}
          {" · "}
          ATK <b>{r(e.atk)}</b> DEF <b>{r(e.def)}</b> SPD <b>{r(e.spd)}</b> ACC <b>{r(e.acc)}</b> CRIT <b>{r(e.crit)}</b> INT <b>{r(e.int)}</b>
        </div>
      </div>
      <div className="row">
        <button className="icon-btn" data-testid="mute-btn" onClick={onMute}>{save.muted ? "Sound off" : "Sound on"}</button>
        <button className="icon-btn" onClick={onTitle}>Title</button>
      </div>
    </header>
  );
}

export function TitleScreen({
  hasSave,
  selected,
  onSelect,
  onStart,
  onContinue,
}: {
  hasSave: boolean;
  selected: HeroId;
  onSelect: (id: HeroId) => void;
  onStart: () => void;
  onContinue: () => void;
}) {
  const hero = HEROES[selected];
  return (
    <div className="title" data-testid="title-screen" style={{ backgroundImage: `url(${asset(backgrounds.title)})` }}>
      <div className="title-inner">
        <div className="title-brand">
          <h1>GOBLIN SLAYING</h1>
          <p>Die, and the goblin that killed you comes back stronger.</p>
        </div>
        <div className="class-row">
          {(Object.keys(HEROES) as HeroId[]).map((id) => {
            const h = HEROES[id];
            return (
              <button
                key={id}
                className={id === selected ? "class-card selected" : "class-card"}
                data-testid={`class-${id}`}
                onClick={() => onSelect(id)}
              >
                <img className="portrait" src={asset(heroPortrait(id))} alt="" />
                <div>
                  <h2>{h.name}</h2>
                  <div className="motto">{h.motto}</div>
                  <div className="skills">
                    HP {h.hp} ATK {h.atk} DEF {h.def} SPD {h.spd}
                    <br />
                    ACC {h.acc} CRIT {h.crit} INT {h.int} MP {h.mp}
                    <br />
                    {h.skills.map((s) => SKILLS[s].name).join(" · ")}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="title-actions">
          <button className="btn primary" data-testid="start-game" onClick={onStart}>
            Begin as {hero.name}
          </button>
          {hasSave && (
            <button className="btn" data-testid="continue-game" onClick={onContinue}>
              Continue
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TownScreen({ save, go }: { save: SaveState; go: (s: SaveState["screen"]) => void }) {
  return (
    <div className="town" data-testid="town-screen">
      <img className="bg" src={asset(backgrounds.town)} alt="" />
      <button className="hotspot" style={{ left: "42%", top: "30%", width: "16%" }} data-testid="hotspot-guild" onClick={() => go("guild")}>Guild Hall</button>
      <button className="hotspot" style={{ left: "24%", top: "44%", width: "13%" }} data-testid="hotspot-tavern" onClick={() => go("tavern")}>Tavern</button>
      <button className="hotspot" style={{ left: "58%", top: "38%", width: "12%" }} data-testid="hotspot-smith" onClick={() => go("smith")}>Blacksmith</button>
      <button className="hotspot" style={{ left: "78%", top: "18%", width: "12%" }} data-testid="hotspot-caves" onClick={() => go("caves")}>Mines</button>
      <button className="hotspot" style={{ left: "20%", top: "26%", width: "11%" }} onClick={() => go("caves")}>West Adit</button>
      <button className="hotspot" style={{ left: "42%", top: "58%", minWidth: 120 }} data-testid="hotspot-training" onClick={() => go("training")}>Training</button>
      <div className="dock" data-testid="town-dock">
        <button data-testid="dock-guild" onClick={() => go("guild")}>Guild Hall</button>
        <button data-testid="dock-tavern" onClick={() => go("tavern")}>Tavern</button>
        <button data-testid="dock-smith" onClick={() => go("smith")}>Blacksmith</button>
        <button data-testid="dock-training" onClick={() => go("training")}>Training</button>
        <button data-testid="dock-caves" onClick={() => go("caves")}>Caves</button>
      </div>
      {save.log[0] && <p className="logline" data-testid="log-line" style={{ position: "absolute", left: 12, top: 12, zIndex: 2, maxWidth: "46%" }}>{save.log[0]}</p>}
    </div>
  );
}

export function GuildScreen({ save, onClaim, onBack }: { save: SaveState; onClaim: (id: string) => void; onBack: () => void }) {
  const risen = nemeses(save);
  const next = expToNext(save.player.level);
  return (
    <div className="place" data-testid="guild-screen">
      <div className="art" style={{ backgroundImage: `url(${asset(backgrounds.town)})` }}>
        <img className="bg" src={asset(backgrounds.town)} alt="" style={{ objectPosition: "50% 30%" }} />
        <img className="sprite" src={asset(buildingArt.guild)} alt="" style={{ position: "absolute", left: "18%", bottom: "8%", height: "70%" }} />
      </div>
      <aside className="panel">
        <h2>Guild Hall</h2>
        <p>Level {save.player.level} · {save.player.level >= 50 ? "MAX" : `${r(save.player.exp)}/${r(next)} EXP`}</p>
        <h2>Bounties</h2>
        <div className="stack">
          {save.bounties.length === 0 && <p>No notices yet. The caves are still nameless.</p>}
          {save.bounties.map((b) => (
            <div className="bounty" key={b.id}>
              <strong>{b.description}</strong>
              <small>{b.gold} gold · {b.exp} EXP {b.claimed ? "· paid" : bountyReady(save, b.id) ? "· ready" : "· open"}</small>
              <button className="btn" disabled={!bountyReady(save, b.id)} onClick={() => onClaim(b.id)}>Claim</button>
            </div>
          ))}
        </div>
        <h2>Nemesis Board</h2>
        <div className="stack" data-testid="nemesis-board">
          {risen.length === 0 && <p>No goblin has earned a name. Yet.</p>}
          {risen.map((g) => (
            <div className="nemesis" key={g.goblin_id} data-testid={`nemesis-${g.goblin_id}`}>
              <Sprite frames={goblinFrames(spriteKeyFor(g), "idle")} size={72} />
              <div>
                <strong>{goblinLabel(g)}</strong>
                <small>
                  {rankName(g.goblin_rank)} · Lv {g.goblin_level} · Depth {g.caveDepth}
                  <br />
                  Killed you {g.times_killed_player} · Promoted {g.promotion_count}
                  {g.dead ? " · slain" : " · still waiting"}
                  <br />
                  {g.goblin_traits.map((t) => TRAITS[t].name).join(", ") || "No trait yet"}
                </small>
              </div>
            </div>
          ))}
        </div>
        <button className="btn" onClick={onBack}>Back to town</button>
      </aside>
    </div>
  );
}

export function TavernScreen({
  save,
  onRest,
  onPotion,
  onRation,
  onTorch,
  onBack,
}: {
  save: SaveState;
  onRest: () => void;
  onPotion: () => void;
  onRation: () => void;
  onTorch: () => void;
  onBack: () => void;
}) {
  return (
    <div className="place" data-testid="tavern-screen">
      <div className="art" style={{ backgroundImage: `url(${asset(backgrounds.tavern)})` }}>
        <img className="bg" src={asset(backgrounds.tavern)} alt="" />
        <div className="npcs">
          <span style={{ position: "absolute", left: "14%", bottom: "34%" }}><Sprite frames={npcArt.innkeeper_m ?? []} size={110} /></span>
          <span style={{ position: "absolute", left: "40%", bottom: "30%" }}><Sprite frames={npcArt.bard ?? []} size={100} /></span>
          <span style={{ position: "absolute", left: "56%", bottom: "28%" }}><Sprite frames={npcArt.patron_f ?? []} size={96} /></span>
          <span style={{ position: "absolute", left: "68%", bottom: "28%" }}><Sprite frames={npcArt.patron_m ?? []} size={96} /></span>
          <span style={{ position: "absolute", right: "8%", bottom: "30%" }}><Sprite frames={npcArt.guard ?? []} size={118} /></span>
        </div>
      </div>
      <aside className="panel">
        <h2>Tavern</h2>
        <p className="logline" data-testid="log-line">{save.log[0]}</p>
        <div className="stack">
          <button className="btn primary" data-testid="rest-btn" onClick={onRest}>Rest (8g) — full HP and MP, a day passes</button>
          <button className="btn" data-testid="buy-potion" onClick={onPotion}>Healing potion 15g · you have {save.player.potions}</button>
          <button className="btn" data-testid="buy-ration" onClick={onRation}>Cave ration 8g · you have {save.player.rations}</button>
          <button className="btn" data-testid="buy-torch" onClick={onTorch}>Torch 6g · you have {save.player.torches}</button>
        </div>
        <h2>Rumors</h2>
        {rumors(save).map((line) => <p className="rumor" key={line}>{line}</p>)}
        <button className="btn" onClick={onBack}>Back to town</button>
      </aside>
    </div>
  );
}

export function SmithScreen({
  save,
  onCraft,
  onUpgrade,
  onRepair,
  onSell,
  onBack,
}: {
  save: SaveState;
  onCraft: (id: string) => void;
  onUpgrade: () => void;
  onRepair: () => void;
  onSell: (id: string) => void;
  onBack: () => void;
}) {
  const next = PICKS[save.pickaxe + 1];
  const price = repairCost(save);
  return (
    <div className="place" data-testid="smith-screen">
      <div className="art" style={{ backgroundImage: `url(${asset(backgrounds.blacksmith)})` }}>
        <img className="bg" src={asset(backgrounds.blacksmith)} alt="" />
      </div>
      <aside className="panel">
        <h2>Blacksmith</h2>
        <p className="logline" data-testid="log-line">{save.log[0]}</p>
        <p>{PICKS[save.pickaxe].name} · {save.pickDur}/{PICKS[save.pickaxe].durability} durability · power {PICKS[save.pickaxe].power}</p>
        <div className="row">
          <button className="btn primary" data-testid="upgrade-pick" onClick={onUpgrade} disabled={!next}>
            {next ? `Upgrade to ${next.name}` : "Best pickaxe"}
          </button>
          <button className="btn" data-testid="repair-pick" onClick={onRepair}>Repair ({price}g)</button>
        </div>
        {next && <small>{costLabel(PICK_COSTS[next.id])}</small>}
        <h2>Craft</h2>
        <div className="stack">
          {GEAR.map((g) => (
            <div className="recipe" key={g.id}>
              <div>
                <strong>{g.name}</strong>
                <small>{g.blurb} · {costLabel(g.cost)}</small>
              </div>
              <button className="btn" data-testid={`craft-${g.id}`} onClick={() => onCraft(g.id)}>Craft</button>
            </div>
          ))}
        </div>
        <h2>Sell ore</h2>
        <div className="stack">
          {ORES.map((o) => (
            <div className="recipe" key={o.id}>
              <div>
                <strong>{o.name}</strong>
                <small>{save.inv[o.id] ?? 0} held · {o.value}g each</small>
              </div>
              <button className="btn" data-testid={`sell-${o.id}`} onClick={() => onSell(o.id)}>Sell all</button>
            </div>
          ))}
        </div>
        <button className="btn" onClick={onBack}>Back to town</button>
      </aside>
    </div>
  );
}

export function TrainingScreen({
  save,
  onStrikeComplete,
  onBack,
}: {
  save: SaveState;
  onStrikeComplete: () => { xp: number; notes: string[] };
  onBack: () => void;
}) {
  const [strikes, setStrikes] = useState(0);
  const [hit, setHit] = useState(0);
  const [float, setFloat] = useState<{ text: string; n: number } | null>(null);
  const next = expToNext(save.player.level);
  const xpPct = save.player.level >= 50 ? 100 : Math.max(0, Math.min(100, (save.player.exp / next) * 100));
  const dummySrc = asset(propArt.training_dummy ?? "assets/props/training-dummy.png");

  useEffect(() => {
    if (!float) return;
    const t = window.setTimeout(() => setFloat(null), 900);
    return () => window.clearTimeout(t);
  }, [float]);

  function strikeDummy() {
    const n = strikes + 1;
    setHit((v) => v + 1);
    playSfx("hit");
    if (n < TRAINING_STRIKES) {
      setStrikes(n);
      return;
    }
    const result = onStrikeComplete();
    setStrikes(0);
    setFloat({ text: `+${result.xp} XP`, n: Date.now() });
  }

  return (
    <div className="place training" data-testid="training-screen">
      <div className="art training-yard" style={{ backgroundImage: `url(${asset(backgrounds.town)})` }}>
        <img className="bg" src={asset(backgrounds.town)} alt="" style={{ objectPosition: "42% 72%" }} />
        <button
          type="button"
          className={hit ? "dummy-btn hit" : "dummy-btn"}
          data-testid="training-dummy"
          onClick={strikeDummy}
          aria-label="Strike the training dummy"
        >
          {float && <span className="floater xp" data-testid="training-xp-float" key={float.n}>{float.text}</span>}
          <img key={hit} className="dummy-sprite" src={dummySrc} alt="" />
          <span className="dummy-hint">Tap the dummy</span>
        </button>
      </div>
      <aside className="panel">
        <h2>Training Area</h2>
        <p>A straw dummy, a wooden post, and no goblins. Free practice. No gold, no wounds.</p>
        <p className="logline" data-testid="log-line">{save.log[0]}</p>
        <div className="xp-block">
          <div className="xp-label" data-testid="training-xp">
            Level {save.player.level}
            {save.player.level >= 50 ? " · MAX" : ` · ${r(save.player.exp)}/${r(next)} EXP`}
          </div>
          <div className="bar xp" data-testid="training-xp-bar" aria-label="experience">
            <span style={{ width: `${xpPct}%` }} />
            <em>{save.player.level >= 50 ? "MAX" : `${r(save.player.exp)}/${r(next)} XP`}</em>
          </div>
        </div>
        <p data-testid="training-progress">Strikes {strikes}/{TRAINING_STRIKES} · 1–2 XP per session</p>
        <div className="stack">
          <button className="btn primary" data-testid="training-strike" onClick={strikeDummy}>
            Strike dummy ({strikes}/{TRAINING_STRIKES})
          </button>
          <button className="btn" data-testid="training-back" onClick={onBack}>Back to Town</button>
        </div>
      </aside>
    </div>
  );
}

export function CavesScreen({ save, onEnter, onBack }: { save: SaveState; onEnter: (depth: number) => void; onBack: () => void }) {
  const depths = Array.from({ length: 15 }, (_, i) => i + 1);
  return (
    <div className="caves" data-testid="caves-screen">
      <h2>Cave mouths</h2>
      <p>Deeper stone, meaner goblins, richer ore. What you leave behind keeps working.</p>
      <div className="depth-list">
        {depths.map((depth) => {
          const mine = save.mines[`depth-${depth}`];
          const threat = mine?.threat ?? startingThreat(depth);
          const nem = mine?.guards.find((g) => g.times_killed_player > 0 && !g.dead);
          return (
            <div className="depth-row" key={depth}>
              <strong>Depth {depth}</strong>
              <small>
                {caveBrief(depth, mine)}
                {nem ? ` · NEMESIS ${goblinLabel(nem)}` : ""}
                {mine?.cleared ? " · cleared" : ` · threat ${threat}`}
              </small>
              <button className="btn primary" data-testid={`enter-depth-${depth}`} onClick={() => onEnter(depth)}>Enter</button>
            </div>
          );
        })}
      </div>
      <button className="btn" onClick={onBack}>Back to town</button>
    </div>
  );
}

export function CaveScreen({
  save,
  onMine,
  onEngage,
  onDescend,
  onRetreat,
  onChest,
  onRation,
}: {
  save: SaveState;
  onMine: (id: string) => void;
  onEngage: () => void;
  onDescend: () => void;
  onRetreat: () => void;
  onChest: () => void;
  onRation: () => void;
}) {
  const depth = save.caveDepth ?? 1;
  const mine = save.mines[`depth-${depth}`];
  const tint = depth >= 11 ? "hue-rotate(18deg) brightness(0.72)" : depth >= 7 ? "saturate(1.3) brightness(0.5)" : "brightness(0.58)";
  const living = mine?.guards.filter((g) => !g.dead && g.hp > 0) ?? [];
  const nem = living.find((g) => g.times_killed_player > 0);
  const openVein = mine?.deposits.find((d) => !d.exhausted && d.hp > 0);
  return (
    <div className="cave" data-testid="cave-screen">
      <div className="cave-map">
        <img className="bg" src={asset(backgrounds.title)} alt="" style={{ objectFit: "cover", objectPosition: "18% 100%", filter: tint }} />
        <img className="sprite" src={asset(propArt.cave)} alt="" style={{ position: "absolute", left: "1%", bottom: "4%", height: "22%", pointerEvents: "none", zIndex: 1 }} />
        {mine?.deposits.map((d) => (
          <Vein key={d.id} deposit={d} onMine={onMine} />
        ))}
      </div>
      <aside className="cave-panel">
        <h2>Depth {depth}</h2>
        <p>{THREAT_TEXT[mine?.threat ?? 0]}</p>
        <p className="logline" data-testid="log-line">{save.log[0]}</p>
        {nem && <p data-testid="nemesis-here"><strong>{goblinLabel(nem)}</strong> is waiting in this mine. Rank {nem.goblin_rank}, level {nem.goblin_level}.</p>}
        <p>{living.length ? `${living.length} ${RANK_NAMES[living[0]?.goblin_rank ?? 1] ?? "goblin"}${living.length === 1 ? "" : "s"} in the tunnels.` : "The tunnels are empty."}</p>
        <div className="stack cave-actions">
          <button className="btn primary" data-testid="engage-btn" disabled={!living.length} onClick={onEngage}>
            {living.length ? "Engage warband" : "No warband"}
          </button>
          <button className="btn" data-testid="mine-btn" disabled={!openVein} onClick={() => openVein && onMine(openVein.id)}>
            {openVein ? `Mine ${ORE_BY_ID[openVein.ore].name}` : "No open veins"}
          </button>
          <button className="btn" data-testid="chest-btn" onClick={onChest}>Open chest</button>
          <button className="btn" data-testid="ration-btn" onClick={onRation}>Eat ration ({save.player.rations})</button>
          <button className="btn" data-testid="descend-btn" onClick={onDescend}>Descend</button>
          <button className="btn" data-testid="retreat-btn" onClick={onRetreat}>Retreat to town</button>
        </div>
        <div className="stack" data-testid="mine-list">
          {mine?.deposits.map((d) => {
            const ore = ORE_BY_ID[d.ore];
            return (
              <button
                key={d.id}
                className="btn"
                data-testid={`mine-${d.id}`}
                disabled={d.exhausted}
                onClick={() => onMine(d.id)}
              >
                {d.exhausted ? `${ore.name} spent` : `Mine ${d.rich ? "rich " : ""}${ore.name} (${Math.max(0, d.hp)}/${d.hpMax})`}
              </button>
            );
          })}
        </div>
        <p>Mining {save.miningLevel} · {save.miningExp}/{miningExpNeeded(save.miningLevel)} EXP</p>
      </aside>
      <div className="cave-touch" data-testid="cave-touch">
        <button className="btn primary" data-testid="touch-mine" disabled={!openVein} onClick={() => openVein && onMine(openVein.id)}>Mine</button>
        <button className="btn" data-testid="touch-engage" disabled={!living.length} onClick={onEngage}>Fight</button>
        <button className="btn" data-testid="touch-town" onClick={onRetreat}>Town</button>
      </div>
    </div>
  );
}

function Vein({ deposit, onMine }: { deposit: Deposit; onMine: (id: string) => void }) {
  const ore = ORE_BY_ID[deposit.ore];
  const src = oreArt[deposit.ore] ?? oreArt.copper;
  const pct = deposit.hpMax ? Math.max(0, deposit.hp / deposit.hpMax) * 100 : 0;
  return (
    <button
      className={deposit.exhausted ? "vein spent" : "vein"}
      style={{ left: `${deposit.x}%`, top: `${deposit.y}%` }}
      data-testid={`vein-${deposit.id}`}
      onClick={() => onMine(deposit.id)}
    >
      <img src={asset(src)} alt="" />
      <span className={deposit.rich ? "rich" : undefined}>{deposit.rich ? "Rich " : ""}{ore.name}</span>
      <div className="hp"><span style={{ width: `${pct}%` }} /></div>
    </button>
  );
}

export function CombatScreen({
  save,
  onAttack,
  onSkill,
  onPotion,
  onRation,
  onFlee,
  onLeave,
  onRespawn,
}: {
  save: SaveState;
  onAttack: () => void;
  onSkill: (id: string) => void;
  onPotion: () => void;
  onRation: () => void;
  onFlee: () => void;
  onLeave: () => void;
  onRespawn: () => void;
}) {
  const c = save.combat;
  if (!c) return null;
  const player = c.units.find((u) => u.side === "player")!;
  const skills = HEROES[save.player.classId].skills;
  const ready = c.phase === "player";
  return (
    <div
      className="combat"
      data-testid="combat-screen"
      style={{ backgroundImage: `linear-gradient(rgba(12,8,18,0.45), rgba(12,8,18,0.72)), url(${asset(backgrounds.title)})`, backgroundSize: "cover", backgroundPosition: "center" }}
    >
      <div className="turnbar" data-testid="turn-order">
        {c.order.map((id, i) => {
          const u = c.units.find((x) => x.id === id);
          if (!u || u.hp <= 0) return null;
          return <span key={id} className={i === 0 ? "turn now" : "turn"}>{u.name}</span>;
        })}
        <span className="turn">Round {c.round}</span>
      </div>
      <div className="arena">
        <Fighter unitId={player.id} combat={c} hero={save.player.classId} label={`${player.name}  HP ${r(player.hp)}/${r(player.maxHp)}`} />
        <div className="foes">
          {c.units.filter((u) => u.side === "goblin").map((u) => (
            <Foe key={u.id} unitId={u.id} combat={c} />
          ))}
        </div>
      </div>
      <div className="logbox" data-testid="combat-log">
        {c.log.map((line, i) => <p key={`${i}-${line}`}>{line}</p>)}
      </div>
      <div className="actions">
        <button className="btn primary" data-testid="action-attack" disabled={!ready} onClick={onAttack}>Attack</button>
        {skills.map((id) => (
          <button key={id} className="btn" data-testid={`action-${id}`} disabled={!ready || player.mp < SKILLS[id].mp} onClick={() => onSkill(id)}>
            {SKILLS[id].name} {SKILLS[id].mp}mp
          </button>
        ))}
        <button className="btn" data-testid="action-potion" disabled={!ready || save.player.potions <= 0} onClick={onPotion}>Potion ({save.player.potions})</button>
        <button className="btn" data-testid="action-ration" disabled={!ready || save.player.rations <= 0} onClick={onRation}>Ration ({save.player.rations})</button>
        <button className="btn" data-testid="action-flee" disabled={!ready} onClick={onFlee}>Flee</button>
      </div>
      {c.phase === "victory" && (
        <div className="banner" data-testid="victory-banner">
          <h2>Victory</h2>
          <p>+{c.rewardGold} gold · +{c.rewardExp} EXP</p>
          {c.rewardNotes.map((n) => <p key={n}>{n}</p>)}
          <button className="btn primary" data-testid="victory-continue" onClick={onLeave}>Return to the cave</button>
        </div>
      )}
      {c.phase === "fled" && (
        <div className="banner">
          <h2>Escaped</h2>
          <button className="btn" onClick={onLeave}>Back to the cave</button>
        </div>
      )}
      {c.phase === "defeat" && c.ascension && (
        <div className="modal" data-testid="ascension-modal">
          <div className="sheet">
            <h2>GOBLIN ASCENSION</h2>
            <p style={{ textAlign: "center" }}>Death is a teacher. They were listening.</p>
            {c.ascension.map((line) => (
              <div className={line.promoted ? "asc-line promoted" : "asc-line"} key={line.goblin_id} data-testid={`asc-${line.goblin_id}`}>
                <Sprite frames={goblinFrames(line.spriteKey, "idle")} size={96} />
                <div>
                  <strong>{line.name}</strong>
                  <div>
                    {line.promoted
                      ? `PROMOTED ${rankName(line.fromRank)} → ${rankName(line.toRank)}`
                      : `${rankName(line.toRank)} grows`}
                  </div>
                  <div>Level {line.fromLevel} → {line.toLevel}{line.capped ? " (rank cap)" : ""}</div>
                  {line.trait && <div>Trait: {line.trait}</div>}
                  {line.killingBlow && <div>Killing blow</div>}
                </div>
              </div>
            ))}
            <button className="btn primary" data-testid="respawn-btn" onClick={onRespawn}>Wake in town</button>
          </div>
        </div>
      )}
    </div>
  );
}

function poseOf(c: CombatState, id: string, hp: number): Pose {
  if (hp <= 0) return "dead";
  if (c.pose?.id === id) return c.pose.pose;
  return "idle";
}

function Fighter({ combat, unitId, hero, label }: { combat: CombatState; unitId: string; hero: HeroId; label: string }) {
  const u = combat.units.find((x) => x.id === unitId)!;
  const pose = poseOf(combat, unitId, u.hp);
  return (
    <div className={u.hp <= 0 ? "fighter dead" : "fighter"}>
      {combat.floats.filter((f) => f.id === unitId).slice(-1).map((f) => (
        <span key={f.n} className={`floater ${f.kind}`}>{f.text}</span>
      ))}
      <Sprite frames={heroFrames(hero, pose)} size={300} />
      <div className="name">{label}</div>
      <Tags u={u} />
    </div>
  );
}

function Foe({ combat, unitId }: { combat: CombatState; unitId: string }) {
  const u = combat.units.find((x) => x.id === unitId)!;
  const pose = poseOf(combat, unitId, u.hp);
  const topple = pose === "dead" && !hasGoblinPose(u.spriteKey, "dead");
  return (
    <div className={u.hp <= 0 ? "foe dead" : "foe"} data-testid={`foe-${u.goblinId}`}>
      {combat.floats.filter((f) => f.id === unitId).slice(-1).map((f) => (
        <span key={f.n} className={`floater ${f.kind}`}>{f.text}</span>
      ))}
      <Sprite frames={goblinFrames(u.spriteKey, pose)} size={u.spriteKey.startsWith("boss") ? 280 : 250} topple={topple} />
      <div className="name">{u.name}</div>
      <div>HP {r(u.hp)}/{r(u.maxHp)}</div>
      <Tags u={u} />
    </div>
  );
}

function Tags({ u }: { u: CombatState["units"][number] }) {
  const tags = [
    u.stunned ? "Stun" : "",
    u.poison ? "Poison" : "",
    u.guard ? "Guard" : "",
    u.evasion ? "Evade" : "",
    u.barrier ? `Barrier ${r(u.barrier)}` : "",
    u.buffTurns ? "Buff" : "",
    ...u.traits.map((t) => TRAITS[t].name),
  ].filter(Boolean);
  return <div className="tags">{tags.map((t) => <span className="tag" key={t}>{t}</span>)}</div>;
}

export function SpecModal({ save, onPick, onLater }: { save: SaveState; onPick: (id: string) => void; onLater: () => void }) {
  const hero = HEROES[save.player.classId];
  if (save.player.spec || save.specDismissed || save.player.level < 10 || save.screen === "combat") return null;
  return (
    <div className="modal" data-testid="spec-modal">
      <div className="sheet">
        <h2>Specialization</h2>
        <p>Level 10. Choose a path. It stays.</p>
        <div className="row">
          {hero.specs.map((s) => (
            <button key={s.id} className="btn primary" data-testid={`spec-${s.id}`} onClick={() => onPick(s.id)}>
              {s.name} — {s.blurb}
            </button>
          ))}
        </div>
        <button className="btn" onClick={onLater}>Not yet</button>
      </div>
    </div>
  );
}
