import { Capacitor } from "@capacitor/core";
import type { SaveState } from "./game/types";

const KEY = "goblin-slaying-save-v1";
const FILE = "goblin-slaying-save.json";

function native(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function loadSave(): Promise<SaveState | null> {
  if (native()) {
    try {
      const { Preferences } = await import("@capacitor/preferences");
      const stored = await Preferences.get({ key: KEY });
      if (stored.value) return parse(stored.value);
    } catch {
      /* fall through */
    }
    try {
      const { Directory, Encoding, Filesystem } = await import("@capacitor/filesystem");
      const file = await Filesystem.readFile({ path: FILE, directory: Directory.Data, encoding: Encoding.UTF8 });
      if (typeof file.data === "string") return parse(file.data);
    } catch {
      /* no file yet */
    }
  }
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parse(raw) : null;
  } catch {
    return null;
  }
}

export async function persistSave(state: SaveState): Promise<void> {
  const json = JSON.stringify(state);
  try {
    localStorage.setItem(KEY, json);
  } catch {
    /* private mode */
  }
  if (!native()) return;
  try {
    const { Preferences } = await import("@capacitor/preferences");
    await Preferences.set({ key: KEY, value: json });
  } catch {
    /* preferences unavailable */
  }
  try {
    const { Directory, Encoding, Filesystem } = await import("@capacitor/filesystem");
    await Filesystem.writeFile({ path: FILE, data: json, directory: Directory.Data, encoding: Encoding.UTF8 });
  } catch {
    /* filesystem unavailable */
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  if (!native()) return;
  void import("@capacitor/preferences").then(({ Preferences }) => Preferences.remove({ key: KEY })).catch(() => undefined);
  void import("@capacitor/filesystem")
    .then(({ Directory, Filesystem }) => Filesystem.deleteFile({ path: FILE, directory: Directory.Data }))
    .catch(() => undefined);
}

function parse(raw: string): SaveState | null {
  try {
    const data = JSON.parse(raw) as SaveState;
    if (!data || data.version !== 1 || !data.player) return null;
    return data;
  } catch {
    return null;
  }
}
