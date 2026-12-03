// Browser tests for the kit's demo page, in Chromium and Firefox: keyboard use,
// persistence with no flash, every setting's effect, axe, and the 375 px sheet.
//   npm run build && npm run test:browser      (SHOTS=<dir> also saves screenshots)
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium, firefox } from "playwright";

const PORT = 4391;
const BASE = `http://127.0.0.1:${PORT}/`;
const SHOTS = process.env.SHOTS;

if (!existsSync("dist/index.html")) spawnSync("npm", ["run", "build"], { stdio: "inherit" });
const server = spawn(
  "npx",
  ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
  {
    stdio: "ignore",
    detached: true,
  },
);
const stopServer = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on("exit", stopServer);

for (let i = 0; ; i++) {
  try {
    if ((await fetch(BASE)).ok) break;
  } catch {}
  if (i > 100) throw new Error("vite preview did not start");
  await new Promise((r) => setTimeout(r, 200));
}

let failures = 0;
function expect(ok, message) {
  if (ok) return;
  failures++;
  console.error(`  FAIL ${message}`);
}

async function axe(page, label) {
  const result = await new AxeBuilder({ page }).include(".kit-settings").analyze();
  const bad = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.length === 0, `${label}: axe ${bad.map((v) => `${v.id} (${v.nodes.length})`).join(", ")}`);
}

/** Waits until the panel's opening animation (if any) has finished. */
const settle = (page) =>
  page.evaluate(() => {
    const sheet = document.querySelector(".kit-settings-sheet");
    const done = Promise.all((sheet?.getAnimations() ?? []).map((a) => a.finished.catch(() => {})));
    return Promise.race([done, new Promise((r) => setTimeout(r, 2000))]).then(() => {});
  });
const attr = (page, name) => page.evaluate((n) => document.documentElement.getAttribute(n), name);
const dialogOpen = (page) =>
  page.evaluate(() => document.querySelector("dialog.kit-settings")?.open === true);
const activeIs = (page, selector) =>
  page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector);

async function run(browserType) {
  const name = browserType.name();
  console.log(`${name}`);
  const browser = await browserType.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  // Record <html>'s attributes at the moment <body> is inserted: what the first paint sees.
  await context.addInitScript(() => {
    new MutationObserver((_records, observer) => {
      if (!document.body) return;
      const el = document.documentElement;
      window.__firstPaint = {
        theme: el.getAttribute("data-theme"),
        text: el.getAttribute("data-kit-text"),
        hide: el.getAttribute("data-kit-hide"),
      };
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(BASE);

  expect((await attr(page, "data-theme")) === "light", "System follows a light device");
  expect(
    (await page.evaluate(() => getComputedStyle(document.querySelector(".kit-more")).display)) === "block",
    "a page's nav rule does not lay out the More workshops strip",
  );
  expect(
    (await page.evaluate(
      () => getComputedStyle(document.querySelector(".kit-more-all a")).textDecorationLine,
    )) === "underline",
    "a page's nav link rule does not hide the underline of the link to Officina",
  );
  expect(
    await page.evaluate(() => !document.querySelector(".kit-settings :is(header, footer, section, nav)")),
    "the panel uses no element a page styles globally",
  );
  expect((await attr(page, "data-motion")) === "full", "motion defaults to the device");
  expect((await page.evaluate(() => window.__firstPaint?.theme)) === "light", "theme is set before the body");
  expect(
    (await page.getAttribute(".kit-settings-button", "aria-haspopup")) === "dialog",
    "the button announces a dialog",
  );
  expect(
    (await page.textContent(".kit-settings-button"))?.trim() === "Settings",
    "the button is labelled Settings",
  );

  // Keyboard alone: Tab to the button, open, choose Dark with arrows, close with Escape.
  for (let i = 0; i < 12 && !(await activeIs(page, ".kit-settings-button")); i++)
    await page.keyboard.press("Tab");
  expect(await activeIs(page, ".kit-settings-button"), "Tab reaches the Settings button");
  await page.keyboard.press("Enter");
  expect(await dialogOpen(page), "Enter opens the panel");
  expect(await activeIs(page, ".kit-settings input[value=system]"), "focus moves to the chosen theme");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  expect((await attr(page, "data-theme")) === "dark", "arrow keys choose Dark");
  expect(await activeIs(page, ".kit-settings input[value=dark]"), "focus stays on the chosen theme");
  await page.keyboard.press("Tab");
  expect(await activeIs(page, ".kit-settings input"), "Tab moves on inside the panel");
  await page.keyboard.press("Escape");
  expect(!(await dialogOpen(page)), "Escape closes the panel");
  expect(await activeIs(page, ".kit-settings-button"), "focus returns to the button");
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-1440-dark-page.png`) });

  // Persistence, applied before the first paint.
  await page.reload();
  expect((await page.evaluate(() => window.__firstPaint?.theme)) === "dark", "a reload paints Dark first");

  await page.click(".kit-settings-button");
  await settle(page);
  await axe(page, "dark panel");
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-1440-dark-panel.png`) });
  const before = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  await page.click(".kit-settings label[title=Largest] >> nth=0");
  const after = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(
    Math.abs(after / before - 1.25) < 0.01,
    `Largest text scales the root by 1.25 (${before} -> ${after})`,
  );
  await page.click(".kit-settings label[title=Largest] >> nth=1");
  expect((await attr(page, "data-kit-labels")) === "3", "diagram labels take the largest step");

  await page.click(".kit-settings label:has(input[value=translation])");
  expect(!(await page.isVisible("[data-kit-layer=translation]")), "hiding English hides the translation");
  await page.click(".kit-settings label:has(input[value=original])");
  expect(
    await page.isDisabled(".kit-settings input[value=transliteration]"),
    "the last shown layer can't be hidden",
  );
  expect((await attr(page, "data-kit-hide")) === "original translation", "both hidden layers are recorded");

  await page.click(".kit-settings label:has(input[value=reduced])");
  expect((await attr(page, "data-motion")) === "reduced", "Reduced motion applies");
  const swing = await page.evaluate(
    () => getComputedStyle(document.querySelector(".demo-pendulum span")).animationDuration,
  );
  expect(parseFloat(swing) === 0, `animations stop under reduced motion (${swing})`);
  const sized = await page.evaluate(() => {
    // A size change must apply at once: no transition may be introduced under reduced motion.
    const probe = document.createElement("div");
    probe.style.width = "10px";
    document.body.append(probe);
    probe.getBoundingClientRect();
    probe.style.width = "300px";
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    return width;
  });
  expect(sized === 300, `a size change applies at once under reduced motion (${sized})`);

  await page.click(".kit-settings label:has(input[value=alternative])");
  expect((await attr(page, "data-kit-typeface")) === "alternative", "the alternative typeface applies");
  await page.click(".kit-settings .kit-check:has-text('Construction lines')");
  expect((await attr(page, "data-opt-construction")) === "false", "a workshop toggle applies");
  await page.click(".kit-settings label:has(input[value=greek])");
  expect((await page.textContent("#side-a")) === "δʹ", "a workshop choice reaches the page");
  await page.click(".kit-settings .kit-check:has-text('Sound on')");
  expect(await page.isDisabled(".kit-settings input[type=range]"), "volume is disabled with sound off");

  await page.reload();
  const first = await page.evaluate(() => window.__firstPaint);
  expect(
    first?.text === "3" && first?.hide === "original translation",
    "text size and layers paint first after a reload",
  );

  // Another tab of the same workshop follows a change.
  const other = await context.newPage();
  await other.goto(BASE);
  await other.click(".kit-settings-button");
  await other.click(".kit-settings label:has(input[value=lamplight])");
  await page
    .waitForFunction(() => document.documentElement.getAttribute("data-theme") === "lamplight", null, {
      timeout: 3000,
    })
    .catch(() => {});
  expect((await attr(page, "data-theme")) === "lamplight", "another tab's change arrives");
  await other.close();

  await page.click(".kit-settings-button");
  await page.click(".kit-reset");
  expect((await attr(page, "data-theme")) === "light", "Reset returns to System");
  expect((await page.textContent(".kit-status"))?.includes("reset"), "Reset is announced");
  expect(await activeIs(page, ".kit-reset"), "focus stays on Reset");
  expect(
    (await page.evaluate(() => localStorage.getItem("officina:workshop-kit-demo:settings:v1"))) === null,
    "defaults leave nothing in storage",
  );
  await axe(page, "light panel");
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}-1440-light-panel.png`) });

  await page.keyboard.press("Escape");
  await page.click(".kit-settings-button");
  expect((await page.textContent(".kit-status")) === "", "the reset notice is gone when the panel reopens");
  expect(
    (await page.evaluate(() => document.querySelector(".kit-settings-body").scrollTop)) === 0,
    "the panel reopens at the top",
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await page.waitForTimeout(100);
  expect((await attr(page, "data-theme")) === "dark", "System follows the device when it switches to dark");
  expect(
    (await page.evaluate(() => document.querySelector("meta[name=theme-color]").content)) === "#151a1b",
    "theme-color follows the theme",
  );
  await page.mouse.click(10, 880);
  expect(!(await dialogOpen(page)), "a click on the backdrop closes the panel");

  // Narrow screens: a bottom sheet inside the viewport.
  for (const scheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 375, height: 760 });
    await page.click(".kit-settings-button");
    await settle(page);
    const box = await page.locator(".kit-settings-sheet").boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= 375.5 && box.y >= 0, `375 px ${scheme}: the sheet fits`);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= 375),
      `375 px ${scheme}: no horizontal scroll`,
    );
    if (SHOTS) {
      await page.setViewportSize({ width: 390, height: 844 });
      await settle(page);
      await page.screenshot({ path: join(SHOTS, `${name}-390-${scheme}-panel.png`) });
    }
    await page.keyboard.press("Escape");
  }
  expect(errors.length === 0, `no page errors: ${errors.join(" | ")}`);
  await browser.close();
}

try {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  for (const type of [chromium, firefox]) await run(type);
} finally {
  stopServer();
}
if (failures) {
  console.error(`${failures} browser check(s) failed`);
  process.exit(1);
}
console.log("browser checks passed");
