import { useCallback, useEffect, useRef, useState } from "react";
import { playSfx, setMuted, unlockAudio } from "../audio";
import { scriptedKillingBlow, enemyStep, leaveCombat, playerCommand, respawnInTown, startCombat } from "../game/combat";
import type { HeroId, OreId, SaveState } from "../game/types";
import { strikeDeposit, craftGear, repairPickaxe, sellOre, upgradePickaxe } from "../game/mining";
import { completeTrainingSession } from "../game/training";
import { loadSave, persistSave } from "../save";
import {
  buyPotion,
  buyRation,
  buyTorch,
  chooseSpec,
  claimBounty,
  createNewGame,
  descend,
  eatRation,
  enterMine,
  go,
  openChest,
  restAtInn,
  retreat,
} from "../game/world";
import {
  CaveScreen,
  CavesScreen,
  CombatScreen,
  GuildScreen,
  Hud,
  SmithScreen,
  SpecModal,
  TavernScreen,
  TitleScreen,
  TownScreen,
  TrainingScreen,
} from "./screens";

export function App() {
  const [session, setSession] = useState<SaveState | null>(null);
  const [storedReady, setStoredReady] = useState(false);
  const [hasSave, setHasSave] = useState(false);
  const [hero, setHero] = useState<HeroId>("warrior");
  const stored = useRef<SaveState | null>(null);
  const sessionRef = useRef<SaveState | null>(null);
  sessionRef.current = session;

  useEffect(() => {
    void loadSave().then((saved) => {
      stored.current = saved;
      setHasSave(!!saved);
      setStoredReady(true);
      if (saved) setMuted(saved.muted);
    });
  }, []);

  const update = useCallback((fn: (s: SaveState) => void) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = structuredClone(prev);
      fn(next);
      stored.current = next;
      setMuted(next.muted);
      void persistSave(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onPointer = () => unlockAudio();
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, []);

  useEffect(() => {
    if (!session || session.screen !== "combat" || session.combat?.phase !== "enemy") return;
    const token = session.combat.turnToken;
    const t = window.setTimeout(() => {
      update((s) => {
        if (!s.combat || s.combat.phase !== "enemy" || s.combat.turnToken !== token) return;
        enemyStep(s, Math.random);
      });
    }, 700);
    return () => window.clearTimeout(t);
  }, [session, update]);

  useEffect(() => {
    const cue = session?.combat?.sfx;
    if (!cue) return;
    playSfx(cue.id);
  }, [session?.combat?.sfx?.n, session?.combat?.sfx?.id]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("e2e")) return;
    const w = window as unknown as { __gs?: Record<string, unknown> };
    w.__gs = {
      get: () => sessionRef.current,
      kill: () => update((s) => scriptedKillingBlow(s, () => 0)),
    };
  }, [update, session]);

  if (!storedReady) {
    return <div className="app"><p style={{ padding: 24 }}>Lighting torches…</p></div>;
  }

  if (!session) {
    return (
      <TitleScreen
        hasSave={hasSave}
        selected={hero}
        onSelect={setHero}
        onStart={() => {
          const next = createNewGame(hero);
          stored.current = next;
          setHasSave(true);
          setMuted(false);
          void persistSave(next);
          setSession(next);
        }}
        onContinue={() => {
          if (!stored.current) return;
          const next = structuredClone(stored.current);
          setMuted(next.muted);
          setSession(next);
        }}
      />
    );
  }

  return (
    <div className="app">
      <Hud
        save={session}
        onMute={() => update((s) => { s.muted = !s.muted; })}
        onTitle={() => setSession(null)}
      />
      <main className="stage">
        {session.screen === "town" && <TownScreen save={session} go={(screen) => update((s) => go(s, screen))} />}
        {session.screen === "guild" && (
          <GuildScreen
            save={session}
            onBack={() => update((s) => go(s, "town"))}
            onClaim={(id) => update((s) => { const msg = claimBounty(s, id); s.log.unshift(msg); })}
          />
        )}
        {session.screen === "tavern" && (
          <TavernScreen
            save={session}
            onBack={() => update((s) => go(s, "town"))}
            onRest={() => update((s) => { const msg = restAtInn(s); s.log.unshift(msg); playSfx("heal"); })}
            onPotion={() => update((s) => { s.log.unshift(buyPotion(s)); playSfx("ui"); })}
            onRation={() => update((s) => { s.log.unshift(buyRation(s)); playSfx("ui"); })}
            onTorch={() => update((s) => { s.log.unshift(buyTorch(s)); playSfx("ui"); })}
          />
        )}
        {session.screen === "smith" && (
          <SmithScreen
            save={session}
            onBack={() => update((s) => go(s, "town"))}
            onCraft={(id) => update((s) => { s.log.unshift(craftGear(s, id)); playSfx("break"); })}
            onUpgrade={() => update((s) => { s.log.unshift(upgradePickaxe(s)); playSfx("break"); })}
            onRepair={() => update((s) => { s.log.unshift(repairPickaxe(s)); playSfx("ui"); })}
            onSell={(id) => update((s) => { s.log.unshift(sellOre(s, id as OreId, 999)); playSfx("ui"); })}
          />
        )}
        {session.screen === "training" && (
          <TrainingScreen
            save={session}
            onBack={() => update((s) => go(s, "town"))}
            onStrikeComplete={() => {
              const prev = sessionRef.current;
              if (!prev) return { xp: 0, notes: [] };
              const next = structuredClone(prev);
              const result = completeTrainingSession(next, Math.random);
              stored.current = next;
              setMuted(next.muted);
              void persistSave(next);
              setSession(next);
              playSfx(result.notes.length ? "level" : "ui");
              return result;
            }}
          />
        )}
        {session.screen === "caves" && (
          <CavesScreen
            save={session}
            onBack={() => update((s) => go(s, "town"))}
            onEnter={(depth) => update((s) => enterMine(s, depth, Math.random))}
          />
        )}
        {session.screen === "cave" && (
          <CaveScreen
            save={session}
            onMine={(id) => update((s) => {
              const mine = s.mines[`depth-${s.caveDepth}`];
              const dep = mine?.deposits.find((d) => d.id === id);
              if (!dep) return;
              const result = strikeDeposit(s, dep, Math.random);
              s.log.unshift(result.message);
              playSfx(result.sfx);
            })}
            onEngage={() => update((s) => startCombat(s))}
            onDescend={() => update((s) => descend(s, Math.random))}
            onRetreat={() => update((s) => retreat(s))}
            onChest={() => update((s) => { s.log.unshift(openChest(s)); playSfx("ui"); })}
            onRation={() => update((s) => { s.log.unshift(eatRation(s)); playSfx("heal"); })}
          />
        )}
        {session.screen === "combat" && session.combat && (
          <CombatScreen
            save={session}
            onAttack={() => update((s) => playerCommand(s, { type: "attack" }, Math.random))}
            onSkill={(id) => update((s) => playerCommand(s, { type: "skill", id }, Math.random))}
            onPotion={() => update((s) => playerCommand(s, { type: "potion" }, Math.random))}
            onRation={() => update((s) => playerCommand(s, { type: "ration" }, Math.random))}
            onFlee={() => update((s) => playerCommand(s, { type: "flee" }, Math.random))}
            onLeave={() => update((s) => leaveCombat(s))}
            onRespawn={() => update((s) => respawnInTown(s))}
          />
        )}
        <SpecModal
          save={session}
          onPick={(id) => update((s) => chooseSpec(s, id))}
          onLater={() => update((s) => { s.specDismissed = true; })}
        />
      </main>
    </div>
  );
}
