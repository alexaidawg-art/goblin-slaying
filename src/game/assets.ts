import manifest from "./spriteManifest.json";

export function asset(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}

type FrameSheet = {
  portrait?: string;
  idle?: string[];
  walk?: string[];
  run?: string[];
  attack?: string[];
  cast?: string[];
  heal?: string[];
  hurt?: string[];
  dead?: string[];
  name?: string;
};

const heroes = manifest.heroes as Record<string, FrameSheet>;
const goblins = manifest.goblins as Record<string, FrameSheet>;

function list(sheet: FrameSheet | undefined, pose: string, fallback: string[]): string[] {
  const frames = sheet?.[pose as keyof FrameSheet];
  if (Array.isArray(frames) && frames.length) return frames;
  return fallback;
}

export function heroPortrait(classId: string): string {
  return heroes[classId]?.portrait ?? heroes.warrior.portrait ?? "";
}

export function heroFrames(classId: string, pose: string): string[] {
  const h = heroes[classId] ?? heroes.warrior;
  const idle = h.idle ?? [];
  if (pose === "cast") return list(h, "cast", list(h, "attack", idle));
  if (pose === "heal") return list(h, "heal", list(h, "cast", idle));
  if (pose === "attack") return list(h, "attack", list(h, "cast", idle));
  if (pose === "hurt") return list(h, "hurt", idle);
  if (pose === "dead") return list(h, "dead", list(h, "hurt", idle));
  return idle;
}

export function hasGoblinPose(key: string, pose: string): boolean {
  const frames = goblins[key]?.[pose as keyof FrameSheet];
  return Array.isArray(frames) && frames.length > 0;
}

export function goblinFrames(key: string, pose: string): string[] {
  const g = goblins[key] ?? goblins.rank1;
  const idle = g?.idle ?? goblins.rank1.idle ?? [];
  if (pose === "attack" || pose === "cast") return list(g, "attack", idle);
  if (pose === "hurt") return list(g, "hurt", idle);
  if (pose === "dead") return list(g, "dead", list(g, "hurt", idle));
  return idle;
}

export const backgrounds = manifest.backgrounds as Record<string, string>;
export const oreArt = manifest.ores as Record<string, string>;
export const npcArt = manifest.npcs as Record<string, string[]>;
export const propArt = manifest.props as Record<string, string>;
export const buildingArt = manifest.buildings as Record<string, string>;
