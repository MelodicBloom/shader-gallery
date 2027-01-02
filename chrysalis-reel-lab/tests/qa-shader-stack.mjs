import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");
const artifacts = "/opt/cursor/artifacts";
fs.mkdirSync(artifacts, { recursive: true });
fs.mkdirSync(path.join(root, "chrysalis-reel-lab/docs/specs/qa-shots"), { recursive: true });

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn("python3", ["-m", "http.server", "4173"], { cwd: root, stdio: "pipe" });
    const timer = setTimeout(() => reject(new Error("server start timeout")), 8000);
    child.stdout.on("data", () => {});
    child.stderr.on("data", () => {});
    const wait = async () => {
      for (let i = 0; i < 30; i++) {
        try {
          const res = await fetch("http://127.0.0.1:4173/chrysalis-reel-lab/shader-stack.html");
          if (res.ok) {
            clearTimeout(timer);
            resolve(child);
            return;
          }
        } catch {
          /* retry */
        }
        await new Promise((r) => setTimeout(r, 150));
      }
      reject(new Error("server did not become ready"));
    };
    wait();
  });
}

function wavLongerThan8s(seconds = 10, sampleRate = 22050) {
  const n = seconds * sampleRate;
  const dataSize = n * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < n; i++) {
    const s = Math.sin((2 * Math.PI * 220 * i) / sampleRate) * 0.3;
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

async function measureCanvas(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById("gl");
    const off = document.createElement("canvas");
    const scale = Math.min(1, 390 / canvas.width);
    off.width = Math.max(1, Math.round(canvas.width * scale));
    off.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = off.getContext("2d");
    ctx.drawImage(canvas, 0, 0, off.width, off.height);
    const { data } = ctx.getImageData(0, 0, off.width, off.height);
    let lum = 0;
    let sat = 0;
    let clip = 0;
    let n = 0;
    let hx = 0;
    let hy = 0;
    let wsum = 0;
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      lum += l;
      const s = max === 0 ? 0 : (max - min) / max;
      sat += s;
      if (data[i] >= 250 && data[i + 1] >= 250 && data[i + 2] >= 250) clip += 1;
      if (s > 0.08) {
        let h = 0;
        const d = max - min;
        if (d > 1e-6) {
          if (max === r) h = ((g - b) / d) % 6;
          else if (max === g) h = (b - r) / d + 2;
          else h = (r - g) / d + 4;
          h *= 60;
          if (h < 0) h += 360;
        }
        const rad = (h * Math.PI) / 180;
        hx += Math.cos(rad) * s;
        hy += Math.sin(rad) * s;
        wsum += s;
      }
      n += 1;
    }
    let hue = (Math.atan2(hy, hx) * 180) / Math.PI;
    if (hue < 0) hue += 360;
    return {
      meanLuminance: lum / n,
      meanSaturation: sat / n,
      clippedShare: clip / n,
      meanHue: hue,
      samples: n,
    };
  });
}

async function auditTouch(page) {
  return page.evaluate(() => {
    const nodes = [...document.querySelectorAll("button, input, select, label, a")].filter((el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0 && !el.hidden && !el.closest("[hidden]");
    });
    const small = nodes
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { tag: el.tagName, label: el.getAttribute("aria-label") || el.textContent.trim().slice(0, 40), w: r.width, h: r.height };
      })
      .filter((x) => x.w < 44 || x.h < 44);
    return { visible: nodes.length, small };
  });
}

async function saveCanvas(page, filePath) {
  const dataUrl = await page.evaluate(() => {
    const src = document.getElementById("gl");
    const scale = Math.min(1, 390 / src.width);
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(src.width * scale));
    out.height = Math.max(1, Math.round(src.height * scale));
    out.getContext("2d").drawImage(src, 0, 0, out.width, out.height);
    return out.toDataURL("image/jpeg", 0.72);
  });
  const b64 = dataUrl.split(",")[1];
  fs.writeFileSync(filePath.replace(/\.png$/, ".jpg"), Buffer.from(b64, "base64"));
}

async function dragCanvas(page) {
  const box = await page.locator("#gl").boundingBox();
  const x0 = box.x + box.width * 0.32;
  const y0 = box.y + box.height * 0.42;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= 24; i++) {
    await page.mouse.move(x0 + i * 7, y0 + Math.sin(i / 3) * 18);
  }
  await page.mouse.up();
}

async function runViewport(browser, viewport, tag) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: viewport.width < 800,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const failed = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));
  page.on("requestfailed", (req) => failed.push(req.url()));
  page.on("response", (res) => {
    if (res.status() >= 400) failed.push(`${res.status()} ${res.url()}`);
  });

  await page.goto("http://127.0.0.1:4173/chrysalis-reel-lab/shader-stack.html?dpr=2", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__stack && window.__stack.stats().frameIndex > 2, null, { timeout: 120000 });
  await page.waitForTimeout(400);

  const idlePath = path.join(artifacts, `shader-stack-${tag}-idle.png`);
  await saveCanvas(page, idlePath);
  const idle = await measureCanvas(page);
  const touchCollapsed = await auditTouch(page);
  const uiCollapsed = await page.evaluate(() => window.__stack.uiShare());

  await dragCanvas(page);
  const box = await page.locator("#gl").boundingBox();
  await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.45);
  await page.waitForTimeout(250);
  const stirPath = path.join(artifacts, `shader-stack-${tag}-stir.png`);
  await saveCanvas(page, stirPath);

  await page.evaluate(() => window.__stack.setSnap("quick"));
  await page.waitForTimeout(280);
  await page.evaluate(() => window.__stack.applyPreset("turing-coral"));
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Turing coral" && b.offsetParent);
    btn?.click();
  });
  await page.waitForTimeout(200);
  const uiOpen = await page.evaluate(() => window.__stack.uiShare());
  const touchOpen = await auditTouch(page);
  const openPath = path.join(artifacts, `shader-stack-${tag}-inspector.png`);
  await saveCanvas(page, openPath);

  await page.evaluate(() => window.__stack.setSnap("full"));
  await page.waitForTimeout(280);
  const feed = page.locator(".ins-panel .lab, .ins-sheet .lab").filter({ hasText: "Feed F" }).first();
  if (await feed.count()) {
    await feed.scrollIntoViewIfNeeded();
    const box = await feed.boundingBox();
    if (box) {
      await page.mouse.move(box.x + 8, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + 36, box.y + box.height / 2);
      await page.mouse.up();
    }
  }
  const scrubPath = path.join(artifacts, `shader-stack-${tag}-scrub.png`);
  await saveCanvas(page, scrubPath);

  const presets = {};
  const presetIds = await page.evaluate(() => window.__stack.presets.map((p) => p.id));
  for (const id of presetIds) {
    const before = await page.evaluate((presetId) => {
      window.__stack.applyPreset(presetId);
      return window.__stack.stats().frameIndex;
    }, id);
    await page.waitForFunction((start) => window.__stack.stats().frameIndex >= start + 2, before, { timeout: 30000 });
    presets[id] = await measureCanvas(page);
    if (["turing-coral", "amber-lens", "noir", "liquid-film", "glass-lens", "clean-mandala"].includes(id)) {
      await saveCanvas(page, path.join(artifacts, `shader-stack-${tag}-${id}.png`));
    }
  }

  await page.evaluate(() => window.__stack.applyPreset("turing-coral"));
  await page.waitForTimeout(200);
  const rdLive = await page.evaluate(() => window.__stack.rdState());
  await page.evaluate(() => window.__stack.applyPreset("clean-mandala"));
  const bypassStart = await page.evaluate(() => window.__stack.stats().frameIndex);
  await page.waitForFunction((start) => window.__stack.stats().frameIndex >= start + 2 && window.__stack.rdSteps() === 0, bypassStart, { timeout: 30000 }).catch(() => {});
  const rdBypass = await page.evaluate(() => window.__stack.rdSteps());

  const framesBeforeHide = await page.evaluate(() => window.__stack.stats().frameIndex);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(400);
  const framesAfterHide = await page.evaluate(() => window.__stack.stats().frameIndex);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(250);

  const lostOk = await page.evaluate(() => window.__stack.simulateContextLoss());
  await page.waitForTimeout(500);
  const afterLoss = await page.evaluate(() => window.__stack.stats());

  const audio = await page.evaluate(() => ({
    hasAudio: Boolean(window.__stack.audio),
    decode: window.__stack.audio.usedDecodeAudioData,
  }));

  await context.close();
  return {
    tag,
    viewport,
    consoleErrors,
    failed,
    idle,
    presets,
    touchCollapsed,
    touchOpen,
    uiCollapsed,
    uiOpen,
    rdLive,
    rdBypass,
    tabHide: { framesBeforeHide, framesAfterHide, paused: framesAfterHide === framesBeforeHide },
    contextLoss: { lostOk, afterLoss },
    audio,
    shots: {
      idle: `shader-stack-${tag}-idle.jpg`,
      stir: `shader-stack-${tag}-stir.jpg`,
      inspector: `shader-stack-${tag}-inspector.jpg`,
      scrub: `shader-stack-${tag}-scrub.jpg`,
    },
  };
}

const server = await startServer();
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});

try {
  const page = await browser.newPage();
  const bootErrors = [];
  page.on("pageerror", (e) => bootErrors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") bootErrors.push(m.text());
  });
  await page.goto("http://127.0.0.1:4173/chrysalis-reel-lab/shader-stack.html?dpr=2", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__stack, null, { timeout: 120000 });
  const rmse = await page.evaluate(() => window.__stack.measureRmse());
  await page.close();

  const mobile = await runViewport(browser, { width: 390, height: 844 }, "390x844");
  const retina = await runViewport(browser, { width: 780, height: 1688 }, "780x1688");

  const wav = wavLongerThan8s(10);
  const audioPage = await browser.newPage();
  await audioPage.goto("http://127.0.0.1:4173/chrysalis-reel-lab/shader-stack.html?dpr=2", { waitUntil: "domcontentloaded" });
  await audioPage.waitForFunction(() => window.__stack, null, { timeout: 120000 });
  const audioResult = await audioPage.evaluate(async (bytes) => {
    const file = new File([new Uint8Array(bytes)], "tone-10s.wav", { type: "audio/wav" });
    const info = await window.__stack.loadAudioFile(file);
    await window.__stack.playAudio();
    const started = performance.now();
    while (performance.now() - started < 12000) {
      window.__stack.audio.update(performance.now());
      if (window.__stack.audio.currentTime >= 8.2) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const currentTime = window.__stack.audio.currentTime;
    const duration = window.__stack.audio.duration;
    window.__stack.pauseAudio();
    return { info, currentTime, duration, usedDecodeAudioData: window.__stack.audio.usedDecodeAudioData };
  }, [...wav]);
  await audioPage.close();

  const report = { bootErrors, rmse, mobile, retina, audioResult };
  fs.writeFileSync(path.join(artifacts, "shader-stack-step1-qa.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.kill("SIGTERM");
}
