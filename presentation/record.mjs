// Records a narrated walkthrough of the running VoltConnect stack.
// Usage: node presentation/record.mjs <voiceDir> <outDir> <envFile>
// Captures Chrome screencast frames to <outDir>/frames and writes <outDir>/frames.txt (ffmpeg concat list)
// plus <outDir>/timeline.json (scene start times in seconds from the first frame).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '..', 'frontend', 'package.json'));
const { chromium } = require('playwright-core');

const [voiceDir, outDir, envFile] = process.argv.slice(2);
const BASE = process.env.BASE_URL || 'http://localhost:28080';
const env = Object.fromEntries(readFileSync(envFile, 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const PASSWORD = env.DEMO_USER_PASSWORD;
if (!PASSWORD) throw new Error('DEMO_USER_PASSWORD missing in env file');
const narration = JSON.parse(readFileSync(join(here, 'narration.json'), 'utf8'));
const wavSeconds = (id) => (statSync(join(voiceDir, `${id}.wav`)).size - 44) / 88200;
const W = 1440, H = 810;

const stations = await (await fetch(`${BASE}/api/v1/stations/map?onlyAvailable=true`)).json();
const target = stations.find((s) => s.commStatus === 'ONLINE' && s.operationalStatus === 'ACTIVE');
if (!target) throw new Error('no online station with a free connector (is the simulator running?)');

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({
  viewport: { width: W, height: H }, locale: 'en-US',
  storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [{ name: 'vc-lang', value: 'en' }, { name: 'vc-theme', value: 'light' }] }] },
});
// Visible cursor (headless video has none).
await context.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.id = 'vc-cursor';
    c.style.cssText = 'position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(10,132,255,.28);border:2px solid rgba(10,132,255,.9);z-index:2147483647;pointer-events:none;transition:transform .12s;transform:translate(-100px,-100px)';
    document.body.appendChild(c);
    addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
    addEventListener('mousedown', () => { c.style.background = 'rgba(10,132,255,.6)'; }, true);
    addEventListener('mouseup', () => { c.style.background = 'rgba(10,132,255,.28)'; }, true);
  });
});
const page = await context.newPage();
mkdirSync(join(outDir, 'frames'), { recursive: true });
const frames = [];
const cdp = await context.newCDPSession(page);
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  const file = `frames/${String(frames.length).padStart(6, '0')}.jpg`;
  writeFileSync(join(outDir, file), Buffer.from(data, 'base64'));
  frames.push({ file, ts: metadata.timestamp });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
});
const startCast = () => cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 }).catch(() => undefined);
await page.goto(BASE + '/', { waitUntil: 'load' }); await page.waitForTimeout(1500);
await startCast();
const t0 = Date.now();
const now = () => (Date.now() - t0) / 1000;
const sleep = (ms) => page.waitForTimeout(ms);
let caption = '';
let mouse = { x: W / 2, y: H / 2 };

async function showCaption() {
  await page.evaluate((text) => {
    let el = document.getElementById('vc-caption');
    if (!el) {
      el = document.createElement('div');
      el.id = 'vc-caption';
      el.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);max-width:1040px;padding:12px 22px;border-radius:18px;background:rgba(20,20,22,.78);backdrop-filter:blur(16px);color:#fff;font:500 19px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;letter-spacing:-.01em;text-align:center;z-index:2147483646;pointer-events:none;box-shadow:0 10px 30px rgba(0,0,0,.25)';
      document.body.appendChild(el);
    }
    el.textContent = text;
  }, caption).catch(() => undefined);
}
async function go(path) { await page.goto(BASE + path, { waitUntil: 'load' }).catch(() => undefined); await sleep(700); await startCast(); await showCaption(); }
async function moveTo(locator) {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  if (!b) return;
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y, { steps: 18 });
  mouse = { x, y };
  await sleep(250);
}
async function click(locator) { await moveTo(locator); await locator.click(); await sleep(300); }
async function type(locator, text) { await click(locator); await locator.pressSequentially(text, { delay: 35 }); }
async function scroll(px, steps = 12) { for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, px / steps); await sleep(60); } }
async function titleCard(title, sub) {
  await page.evaluate((html) => { const d = document.createElement('div'); d.id = 'vc-title'; d.innerHTML = html; document.body.appendChild(d); }, `<div style="position:fixed;inset:0;z-index:2147483645;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#000;color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif">
    <div style="width:96px;height:96px;border-radius:26px;background:#F5F5F7;display:flex;align-items:center;justify-content:center;box-shadow:0 0 80px rgba(48,209,88,.35)">
      <svg width="52" height="52" viewBox="0 0 24 24" fill="#30D158" stroke="#30D158" stroke-width="2" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg></div>
    <h1 style="margin:36px 0 0;font-size:76px;font-weight:600;letter-spacing:-.04em">${title}</h1>
    <p style="margin:14px 0 0;font-size:26px;color:#A1A1A6;letter-spacing:-.01em">${sub}</p></div>`);
  await showCaption();
}

const timeline = [];
const byId = Object.fromEntries(narration.map((n) => [n.id, n]));
async function scene(id, actions) {
  const start = now();
  caption = byId[id].text;
  timeline.push({ id, start });
  await showCaption();
  await actions();
  const end = start + wavSeconds(id) + 0.8;
  const left = end - now();
  if (left > 0) await sleep(left * 1000);
  console.log(`${id.padEnd(12)} ${start.toFixed(1)}s → ${now().toFixed(1)}s`);
}

const email = `video.${Date.now()}@voltconnect.demo`;
const userPass = `Vc-${Math.random().toString(36).slice(2, 10)}9!`;

await scene('intro', async () => { await titleCard('VoltConnect', 'EV charging network management'); });
await scene('landing', async () => { await page.evaluate(() => document.getElementById('vc-title')?.remove()); await sleep(2500); await scroll(620, 20); });
await scene('map', async () => {
  await go('/map'); await sleep(1500);
  const rows = page.locator('ul li button, ol li button').filter({ hasText: 'VoltConnect' });
  if (await rows.count()) { await click(rows.nth(1)); await sleep(1500); await moveTo(rows.nth(3)); }
});
await scene('filter', async () => {
  const toggle = page.getByRole('button', { name: /Filters/ }).first();
  if (await toggle.isVisible().catch(() => false)) await click(toggle);
  const power = page.locator('#f-power');
  await moveTo(power); await power.selectOption('150'); await sleep(1500);
});
await scene('station', async () => { await go(`/stations/${target.id}`); await sleep(2500); await scroll(450, 15); });
await scene('register', async () => {
  await go('/register');
  await type(page.locator('#firstName'), 'Maria');
  await type(page.locator('#lastName'), 'Ivanova');
  await type(page.locator('#email'), email);
  await type(page.locator('#password'), userPass);
  await type(page.locator('#confirm'), userPass);
  await click(page.getByLabel('I accept the privacy policy'));
  await click(page.getByRole('button', { name: 'Sign up', exact: true }).last());
  await page.waitForURL(/\/map/, { timeout: 15000 });
});
await scene('start', async () => {
  await go(`/stations/${target.id}`); await sleep(800);
  await click(page.getByRole('button', { name: 'Start charging' }).first());
  await click(page.getByRole('dialog').getByRole('button', { name: 'Start charging' }));
  await page.waitForURL(/\/charging/, { timeout: 45000 }); await showCaption();
});
await scene('live', async () => { await page.getByText(/kWh/).first().waitFor({ timeout: 30000 }).catch(() => undefined); await sleep(3000); await scroll(300, 10); });
await scene('stop', async () => {
  await scroll(-300, 6);
  await click(page.getByRole('button', { name: 'Stop charging' }));
  await click(page.getByRole('button', { name: 'Confirm' }));
  await page.getByText('Completed').first().waitFor({ timeout: 45000 }).catch(() => undefined);
});
await scene('admin', async () => {
  await click(page.getByRole('button', { name: /^Profile:/ }));
  await click(page.getByRole('menuitem', { name: 'Sign out' }));
  await go('/login');
  await type(page.locator('#email'), 'admin@voltconnect.demo');
  await page.locator('#password').fill(PASSWORD);
  await click(page.getByRole('button', { name: 'Sign in', exact: true }));
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
  const en = page.getByRole('button', { name: /: EN$/ });
  if (await en.waitFor({ timeout: 8000 }).then(() => true, () => false)) { await click(en); await sleep(800); }
  await go('/admin'); await sleep(2500); await scroll(500, 15);
});
await scene('dark', async () => {
  await scroll(-500, 8);
  await click(page.getByRole('button', { name: /^(Theme|Тема):/ })); await sleep(1500);
  await click(page.getByRole('button', { name: /: BG$/ })); await sleep(1500);
  await click(page.getByRole('button', { name: /: EN$/ }));
});
await scene('analytics', async () => { await go('/admin/analytics'); await sleep(2500); await scroll(600, 18); });
await scene('maintenance', async () => { await go('/maintenance'); await sleep(1000); });
await scene('outro', async () => { await titleCard('VoltConnect', 'React · Spring Boot · PostgreSQL · OCPP 1.6J'); });
const videoEnd = now();

// Restore the demo admin's saved language (Bulgarian) after the recorded part.
await go('/admin');
const bg = page.getByRole('button', { name: /: BG$/ });
if (await bg.isVisible().catch(() => false)) await bg.click();
await sleep(1000);

await cdp.send('Page.stopScreencast').catch(() => undefined);
await context.close();
await browser.close();
// Frame times relative to t0; the concat list holds each frame until the next one.
const rel = frames.map((f) => ({ ...f, t: f.ts - t0 / 1000 })).filter((f, i, a) => i === a.length - 1 || a[i + 1].t > 0);
const lines = [];
for (let i = 0; i < rel.length; i++) {
  const from = Math.max(0, rel[i].t), to = i + 1 < rel.length ? rel[i + 1].t : videoEnd;
  if (from >= videoEnd) break;
  lines.push(`file '${rel[i].file}'`, `duration ${(Math.min(to, videoEnd) - from).toFixed(4)}`);
}
lines.push(lines[lines.length - 2]);
writeFileSync(join(outDir, 'frames.txt'), lines.join('\n') + '\n');
writeFileSync(join(outDir, 'timeline.json'), JSON.stringify({ videoEnd, frames: frames.length, scenes: timeline }, null, 2));
console.log(`done: ${videoEnd.toFixed(1)}s, user ${email}`);
