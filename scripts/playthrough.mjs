import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const url = process.env.GAME_URL || "http://127.0.0.1:4173/?e2e=1";
const out = process.env.SHOT_DIR || "/opt/cursor/artifacts";
mkdirSync(out, { recursive: true });

async function paint(page) {
  await page.evaluate(async () => {
    const pending = [...document.images].filter((img) => !img.complete);
    await Promise.all(pending.map((img) => img.decode().catch(() => undefined)));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.waitForTimeout(350);
}

const errors = [];
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on("pageerror", (err) => errors.push(`PAGE ${err.message}`));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`CONSOLE ${msg.text()}`);
});

await page.goto(url, { waitUntil: "networkidle" });
await page.waitForSelector("[data-testid=title-screen]");
await paint(page);
await page.screenshot({ path: `${out}/screenshot-1-title.png` });

await page.click("[data-testid=class-warrior]");
await page.click("[data-testid=start-game]");
await page.waitForSelector("[data-testid=town-screen]");
await paint(page);
await page.screenshot({ path: `${out}/screenshot-2-town.png` });

await page.click("[data-testid=hotspot-caves]");
await page.waitForSelector("[data-testid=caves-screen]");
await page.click("[data-testid=enter-depth-1]");
await page.waitForSelector("[data-testid=cave-screen]");

const ids = await page.locator("[data-testid^=vein-]").evaluateAll((nodes) =>
  nodes.map((n) => n.getAttribute("data-testid")),
);
for (const id of ids) {
  for (let k = 0; k < 6; k++) {
    const btn = page.locator(`[data-testid="${id}"]`);
    const cls = (await btn.getAttribute("class")) ?? "";
    if (cls.includes("spent")) break;
    await btn.click();
  }
}
await paint(page);
await page.screenshot({ path: `${out}/screenshot-3-cave-mining.png` });

await page.click("[data-testid=engage-btn]");
await page.waitForSelector("[data-testid=combat-screen]");
await paint(page);
await page.screenshot({ path: `${out}/screenshot-4-combat.png` });

await page.evaluate(() => {
  const w = window;
  w.__gs.kill();
});
await page.waitForSelector("[data-testid=ascension-modal]");
const ascText = await page.locator("[data-testid=ascension-modal]").innerText();
if (!/PROMOTED/i.test(ascText)) throw new Error(`ascension missing promotion:\n${ascText}`);
await paint(page);
await page.screenshot({ path: `${out}/screenshot-5-ascension.png` });

await page.click("[data-testid=respawn-btn]");
await page.waitForSelector("[data-testid=town-screen]");
await page.click("[data-testid=hotspot-caves]");
await page.click("[data-testid=enter-depth-1]");
await page.waitForSelector("[data-testid=nemesis-here]");
const nemesis = await page.locator("[data-testid=nemesis-here]").innerText();
const persisted = await page.evaluate(() => {
  const save = window.__gs.get();
  const mine = save.mines["depth-1"];
  return mine.guards
    .filter((g) => g.promotion_count > 0)
    .map((g) => ({ id: g.goblin_id, rank: g.goblin_rank, level: g.goblin_level, times: g.times_killed_player }));
});
if (!persisted.length || persisted.some((g) => g.times < 1)) {
  throw new Error(`nemesis did not persist: ${JSON.stringify(persisted)}`);
}

await page.click("[data-testid=retreat-btn]");
await page.waitForSelector("[data-testid=town-screen]");
await page.click("[data-testid=hotspot-smith]");
await page.waitForSelector("[data-testid=smith-screen]");
await paint(page);
await page.screenshot({ path: `${out}/screenshot-6-blacksmith.png` });
await page.getByRole("button", { name: "Back to town" }).click();
await page.click("[data-testid=hotspot-tavern]");
await page.waitForSelector("[data-testid=tavern-screen]");
await paint(page);
await page.screenshot({ path: "/tmp/gs-tavern.png" });
await page.getByRole("button", { name: "Back to town" }).click();
await page.click("[data-testid=hotspot-guild]");
await page.waitForSelector("[data-testid=guild-screen]");
await page.screenshot({ path: "/tmp/gs-guild.png" });

await browser.close();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("PLAYTHROUGH_OK");
console.log(nemesis);
console.log(JSON.stringify(persisted));
