import sharp from "sharp";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const ffmpegPath = require("ffmpeg-static");

const WIDTH = 1280;
const HEIGHT = 720;
const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "public", "demo");
const WORK_DIR = join(ROOT, ".tmp", "demo-video");
const VIDEO_PATH = join(OUT_DIR, "posture-rehab-ai-coach-demo.mp4");
const POSTER_PATH = join(OUT_DIR, "posture-rehab-ai-coach-demo-poster.png");

const accent = "#73f1c6";
const accent2 = "#5c7cfa";
const slate2 = "#05080d";

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrap(text, limit) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > limit && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function textBlock({ x, y, text, size = 24, weight = 400, fill = "#fff", lineHeight = 1.25, limit = 32 }) {
  const lines = wrap(text, limit);
  return `
    <text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" font-family="Inter, Arial, sans-serif">
      ${lines
        .map((line, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : size * lineHeight}">${esc(line)}</tspan>`)
        .join("")}
    </text>
  `;
}

function pill({ x, y, width, text, fill = "rgba(255,255,255,0.06)", stroke = "rgba(255,255,255,0.14)", color = "#fff" }) {
  return `
    <g>
      <rect x="${x}" y="${y}" width="${width}" height="34" rx="17" fill="${fill}" stroke="${stroke}" />
      <text x="${x + width / 2}" y="${y + 22}" fill="${color}" font-size="13" font-weight="700" text-anchor="middle" font-family="Inter, Arial, sans-serif">${esc(text)}</text>
    </g>
  `;
}

function card({ x, y, w, h, radius = 28, fill = "rgba(255,255,255,0.05)", stroke = "rgba(255,255,255,0.12)" }) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}" />`;
}

function metric({ x, y, w, h, label, value, accentFill }) {
  return `
    ${card({ x, y, w, h, radius: 22, fill: "rgba(5,8,13,0.55)" })}
    <circle cx="${x + 24}" cy="${y + 24}" r="6" fill="${accentFill}" />
    <text x="${x + 42}" y="${y + 20}" fill="rgba(226,232,240,0.66)" font-size="12" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">${esc(label.toUpperCase())}</text>
    <text x="${x + 18}" y="${y + 57}" fill="#fff" font-size="26" font-weight="800" font-family="Inter, Arial, sans-serif">${esc(value)}</text>
  `;
}

function linePath(points) {
  return points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point[0]} ${point[1]}`)
    .join(" ");
}

function makeChart({ x, y, w, h, values, stroke = accent }) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pad = 18;
  const span = Math.max(1, max - min);
  const points = values.map((value, index) => {
    const px = x + pad + (index / (values.length - 1 || 1)) * (w - pad * 2);
    const py = y + h - pad - ((value - min) / span) * (h - pad * 2);
    return [Math.round(px), Math.round(py)];
  });
  const area = `${linePath([[points[0][0], y + h - pad], ...points, [points[points.length - 1][0], y + h - pad]])} Z`;
  return `
    <path d="${area}" fill="rgba(115,241,198,0.08)" />
    <path d="${linePath(points)}" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
    ${points
      .map(
        ([px, py], index) =>
          `<circle cx="${px}" cy="${py}" r="5" fill="#fff" stroke="${stroke}" stroke-width="3" />` +
          `<text x="${px}" y="${py - 12}" fill="rgba(255,255,255,0.72)" font-size="12" text-anchor="middle" font-family="Inter, Arial, sans-serif">${values[index]}</text>`,
      )
      .join("")}
  `;
}

function humanFigure({ x, y, scale = 1 }) {
  const head = 22 * scale;
  return `
    <circle cx="${x}" cy="${y - 96 * scale}" r="${head}" fill="#f8fafc" opacity="0.95" />
    <line x1="${x}" y1="${y - 70 * scale}" x2="${x}" y2="${y - 20 * scale}" stroke="#73f1c6" stroke-width="${10 * scale}" stroke-linecap="round" />
    <line x1="${x}" y1="${y - 56 * scale}" x2="${x - 34 * scale}" y2="${y - 40 * scale}" stroke="#5c7cfa" stroke-width="${8 * scale}" stroke-linecap="round" />
    <line x1="${x}" y1="${y - 56 * scale}" x2="${x + 34 * scale}" y2="${y - 40 * scale}" stroke="#5c7cfa" stroke-width="${8 * scale}" stroke-linecap="round" />
    <line x1="${x}" y1="${y - 20 * scale}" x2="${x - 24 * scale}" y2="${y + 20 * scale}" stroke="#73f1c6" stroke-width="${9 * scale}" stroke-linecap="round" />
    <line x1="${x}" y1="${y - 20 * scale}" x2="${x + 24 * scale}" y2="${y + 20 * scale}" stroke="#73f1c6" stroke-width="${9 * scale}" stroke-linecap="round" />
    <line x1="${x}" y1="${y + 20 * scale}" x2="${x - 18 * scale}" y2="${y + 72 * scale}" stroke="#5c7cfa" stroke-width="${9 * scale}" stroke-linecap="round" />
    <line x1="${x}" y1="${y + 20 * scale}" x2="${x + 18 * scale}" y2="${y + 72 * scale}" stroke="#5c7cfa" stroke-width="${9 * scale}" stroke-linecap="round" />
    <circle cx="${x - 34 * scale}" cy="${y - 40 * scale}" r="${6 * scale}" fill="#fff" />
    <circle cx="${x + 34 * scale}" cy="${y - 40 * scale}" r="${6 * scale}" fill="#fff" />
    <circle cx="${x - 24 * scale}" cy="${y + 20 * scale}" r="${6 * scale}" fill="#fff" />
    <circle cx="${x + 24 * scale}" cy="${y + 20 * scale}" r="${6 * scale}" fill="#fff" />
  `;
}

function sceneFrame({
  title,
  eyebrow,
  subtitle,
  left,
  right,
  footer,
  captionTitle,
  captionBody,
  background = `${slate2}`,
}) {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#06111c" />
          <stop offset="55%" stop-color="${background}" />
          <stop offset="100%" stop-color="#040608" />
        </linearGradient>
        <radialGradient id="glowA" cx="0" cy="0" r="1">
          <stop offset="0%" stop-color="rgba(115,241,198,0.36)" />
          <stop offset="100%" stop-color="rgba(115,241,198,0)" />
        </radialGradient>
        <radialGradient id="glowB" cx="0" cy="0" r="1">
          <stop offset="0%" stop-color="rgba(92,124,250,0.32)" />
          <stop offset="100%" stop-color="rgba(92,124,250,0)" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)" />
      <circle cx="120" cy="88" r="180" fill="url(#glowA)" />
      <circle cx="1120" cy="100" r="220" fill="url(#glowB)" />
      <circle cx="980" cy="640" r="200" fill="url(#glowA)" opacity="0.55" />
      <g opacity="0.18">
        ${Array.from({ length: 13 })
          .map((_, index) => `<line x1="${index * 106}" y1="0" x2="${index * 106}" y2="${HEIGHT}" stroke="white" stroke-width="1" />`)
          .join("")}
      </g>
      <g transform="translate(58,44)">
        <rect x="0" y="0" width="1164" height="632" rx="34" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.08)" />
        <rect x="18" y="18" width="1128" height="596" rx="28" fill="rgba(3,6,10,0.55)" stroke="rgba(255,255,255,0.05)" />
        <circle cx="44" cy="40" r="6" fill="#ff5f57" />
        <circle cx="66" cy="40" r="6" fill="#febc2e" />
        <circle cx="88" cy="40" r="6" fill="#28c840" />
      </g>
      <g transform="translate(92,118)">
        <text x="0" y="0" fill="rgba(115,241,198,0.92)" font-size="14" font-weight="800" letter-spacing="4" font-family="Inter, Arial, sans-serif">${esc(eyebrow)}</text>
        ${textBlock({ x: 0, y: 64, text: title, size: 54, weight: 800, limit: 20 })}
        ${textBlock({ x: 0, y: 188, text: subtitle, size: 21, weight: 400, fill: "rgba(226,232,240,0.82)", lineHeight: 1.3, limit: 40 })}
        ${left}
      </g>
      <g transform="translate(706,110)">
        ${right}
      </g>
      <g transform="translate(92,548)">
        <rect x="0" y="0" width="1096" height="72" rx="20" fill="rgba(8,17,27,0.82)" stroke="rgba(255,255,255,0.1)" />
        <rect x="18" y="16" width="4" height="40" rx="2" fill="url(#bg)" />
        <text x="34" y="30" fill="#fff" font-size="18" font-weight="800" font-family="Inter, Arial, sans-serif">${esc(captionTitle)}</text>
        <text x="34" y="52" fill="rgba(226,232,240,0.78)" font-size="13" font-family="Inter, Arial, sans-serif">${esc(captionBody)}</text>
      </g>
      <g transform="translate(92,630)">
        <text x="0" y="0" fill="rgba(226,232,240,0.68)" font-size="14" font-weight="700" letter-spacing="2.5" font-family="Inter, Arial, sans-serif">${esc(footer)}</text>
      </g>
    </svg>
  `;
}

function slideHero() {
  const left = `
    ${pill({ x: 0, y: 220, width: 126, text: "Webcam-first", fill: "rgba(115,241,198,0.12)", stroke: "rgba(115,241,198,0.25)", color: "#caffef" })}
    ${pill({ x: 144, y: 220, width: 126, text: "Rehab coach", fill: "rgba(92,124,250,0.12)", stroke: "rgba(92,124,250,0.25)", color: "#dbe2ff" })}
    ${pill({ x: 290, y: 220, width: 162, text: "Explainable scoring" })}
    <g transform="translate(0,286)">
      ${metric({ x: 0, y: 0, w: 180, h: 92, label: "Pose landmarks", value: "33", accentFill: accent })}
      ${metric({ x: 196, y: 0, w: 180, h: 92, label: "Feedback", value: "< 1 frame", accentFill: accent2 })}
      ${metric({ x: 392, y: 0, w: 180, h: 92, label: "Modes", value: "5 drills", accentFill: "#f59e0b" })}
    </g>
  `;

  const right = `
    ${card({ x: 0, y: 0, w: 494, h: 530, radius: 32, fill: "rgba(255,255,255,0.04)" })}
    <rect x="26" y="22" width="442" height="294" rx="24" fill="rgba(10,16,26,0.94)" stroke="rgba(255,255,255,0.08)" />
    <rect x="26" y="22" width="442" height="48" rx="24" fill="rgba(255,255,255,0.03)" />
    <text x="48" y="53" fill="rgba(226,232,240,0.74)" font-size="13" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">LIVE CAMERA</text>
    <rect x="38" y="82" width="418" height="214" rx="22" fill="url(#bg)" stroke="rgba(255,255,255,0.05)" />
    ${humanFigure({ x: 247, y: 190, scale: 1.05 })}
    <rect x="48" y="94" width="160" height="34" rx="17" fill="rgba(9,17,28,0.72)" stroke="rgba(255,255,255,0.1)" />
    <text x="128" y="116" fill="#caffef" font-size="12" font-weight="800" text-anchor="middle" font-family="Inter, Arial, sans-serif">Tracking live</text>
    <rect x="310" y="82" width="124" height="124" rx="24" fill="rgba(9,17,28,0.82)" stroke="rgba(115,241,198,0.2)" />
    <circle cx="372" cy="144" r="42" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="12" />
    <circle cx="372" cy="144" r="42" fill="none" stroke="${accent}" stroke-width="12" stroke-dasharray="264" stroke-dashoffset="42" stroke-linecap="round" transform="rotate(-90 372 144)" />
    <text x="372" y="150" fill="#fff" font-size="30" font-weight="800" text-anchor="middle" font-family="Inter, Arial, sans-serif">88</text>
    <text x="372" y="174" fill="rgba(226,232,240,0.7)" font-size="12" font-weight="700" text-anchor="middle" letter-spacing="2" font-family="Inter, Arial, sans-serif">SCORE</text>

    ${metric({ x: 26, y: 338, w: 140, h: 86, label: "Torso lean", value: "6 deg", accentFill: accent })}
    ${metric({ x: 180, y: 338, w: 140, h: 86, label: "Shoulder", value: "Level", accentFill: accent2 })}
    ${metric({ x: 334, y: 338, w: 140, h: 86, label: "Neck drift", value: "2%", accentFill: "#f59e0b" })}
    <rect x="26" y="438" width="448" height="72" rx="20" fill="rgba(115,241,198,0.08)" stroke="rgba(115,241,198,0.18)" />
    <text x="46" y="466" fill="#fff" font-size="18" font-weight="800" font-family="Inter, Arial, sans-serif">Real-time feedback</text>
    <text x="46" y="492" fill="rgba(226,232,240,0.78)" font-size="14" font-family="Inter, Arial, sans-serif">Stack ribcage over pelvis. Keep the chin tucked. Match both arms.</text>
  `;

  return sceneFrame({
    eyebrow: "POSTURE & REHAB AI COACH",
    title: "Computer vision that turns a webcam into a physiotherapy coach.",
    subtitle:
      "Track body posture, guide exercise form, and correct movement in real time with MediaPipe Pose and explainable rules.",
    left,
    right,
    captionTitle: "Narration: A webcam becomes an intelligent coach.",
    captionBody: "The product tracks posture landmarks in real time, then explains the correction in plain language.",
    footer: "Scene 1 of 5  |  Product overview",
  });
}

function slideLive() {
  const left = `
    <g transform="translate(0,226)">
      ${pill({ x: 0, y: 0, width: 146, text: "Desk posture" })}
      ${pill({ x: 158, y: 0, width: 128, text: "Neck reset", fill: "rgba(115,241,198,0.12)", stroke: "rgba(115,241,198,0.25)", color: "#caffef" })}
    </g>
    <g transform="translate(0,286)">
      ${metric({ x: 0, y: 0, w: 160, h: 92, label: "Shoulder tilt", value: "1.8%", accentFill: accent })}
      ${metric({ x: 176, y: 0, w: 160, h: 92, label: "Torso lean", value: "4 deg", accentFill: accent2 })}
      ${metric({ x: 352, y: 0, w: 160, h: 92, label: "Neck drift", value: "0.9%", accentFill: "#f59e0b" })}
    </g>
  `;

  const right = `
    ${card({ x: 0, y: 0, w: 494, h: 530, radius: 32, fill: "rgba(255,255,255,0.04)" })}
    <rect x="24" y="22" width="446" height="438" rx="28" fill="rgba(8,14,22,0.94)" stroke="rgba(255,255,255,0.08)" />
    <rect x="24" y="22" width="446" height="48" rx="28" fill="rgba(255,255,255,0.03)" />
    <text x="46" y="53" fill="rgba(226,232,240,0.74)" font-size="13" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">LIVE FEEDBACK</text>
    <rect x="42" y="86" width="410" height="320" rx="24" fill="rgba(5,8,13,0.74)" stroke="rgba(255,255,255,0.06)" />
    ${humanFigure({ x: 238, y: 258, scale: 1.18 })}
    <path d="M 78 156 C 150 126, 242 126, 342 158" fill="none" stroke="rgba(115,241,198,0.85)" stroke-width="4" stroke-dasharray="10 8" />
    <circle cx="92" cy="150" r="7" fill="#fff" />
    <circle cx="330" cy="156" r="7" fill="#fff" />
    <text x="238" y="116" fill="rgba(115,241,198,0.92)" font-size="12" font-weight="800" text-anchor="middle" letter-spacing="3" font-family="Inter, Arial, sans-serif">POSE LANDMARKS</text>
    <rect x="42" y="426" width="410" height="66" rx="18" fill="rgba(115,241,198,0.08)" stroke="rgba(115,241,198,0.16)" />
    <text x="60" y="452" fill="#fff" font-size="17" font-weight="800" font-family="Inter, Arial, sans-serif">Coach cue</text>
    <text x="60" y="478" fill="rgba(226,232,240,0.78)" font-size="14" font-family="Inter, Arial, sans-serif">Level both shoulders. Keep the chest tall. Slow the movement.</text>
    ${metric({ x: 344, y: 88, w: 124, h: 120, label: "Score", value: "91", accentFill: accent })}
  `;

  return sceneFrame({
    eyebrow: "LIVE DEMO",
    title: "The demo feels immediate, readable, and coach-like.",
    subtitle:
      "A webcam feed, a skeleton overlay, and a coaching sidebar show the user exactly what changed in the current rep or posture.",
    left,
    right,
    captionTitle: "Narration: Live feedback is the core loop.",
    captionBody: "A single rep or posture drift immediately changes the score, cue text, and visual overlay.",
    footer: "Scene 2 of 5  |  Live coaching flow",
  });
}

function slideResults() {
  const left = `
    <g transform="translate(0,226)">
      ${pill({ x: 0, y: 0, width: 118, text: "Results" })}
      ${pill({ x: 132, y: 0, width: 132, text: "Rep detected", fill: "rgba(115,241,198,0.12)", stroke: "rgba(115,241,198,0.25)", color: "#caffef" })}
    </g>
    <g transform="translate(0,282)">
      ${metric({ x: 0, y: 0, w: 146, h: 92, label: "Score", value: "88", accentFill: accent })}
      ${metric({ x: 162, y: 0, w: 146, h: 92, label: "Reps", value: "12", accentFill: accent2 })}
      ${metric({ x: 324, y: 0, w: 146, h: 92, label: "Duration", value: "02:26", accentFill: "#f59e0b" })}
    </g>
  `;

  const bars = [88, 72, 91, 86, 94];
  const barSvg = bars
    .map((value, index) => {
      const x = 38 + index * 72;
      const h = value * 1.7;
      const y = 402 - h;
      return `
        <rect x="${x}" y="${y}" width="38" height="${h}" rx="14" fill="${index === 4 ? accent : index === 2 ? accent2 : "rgba(255,255,255,0.42)"}" />
        <text x="${x + 19}" y="424" fill="rgba(226,232,240,0.74)" font-size="12" text-anchor="middle" font-family="Inter, Arial, sans-serif">S${index + 1}</text>
      `;
    })
    .join("");

  const right = `
    ${card({ x: 0, y: 0, w: 494, h: 530, radius: 32, fill: "rgba(255,255,255,0.04)" })}
    <rect x="24" y="20" width="446" height="490" rx="30" fill="rgba(8,17,27,0.95)" stroke="rgba(255,255,255,0.08)" />
    <text x="46" y="52" fill="rgba(226,232,240,0.74)" font-size="13" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">SESSION REPORT</text>
    <circle cx="366" cy="126" r="58" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="16" />
    <circle cx="366" cy="126" r="58" fill="none" stroke="${accent}" stroke-width="16" stroke-dasharray="365" stroke-dashoffset="44" stroke-linecap="round" transform="rotate(-90 366 126)" />
    <text x="366" y="134" fill="#fff" font-size="34" font-weight="800" text-anchor="middle" font-family="Inter, Arial, sans-serif">88</text>
    <text x="366" y="162" fill="rgba(226,232,240,0.7)" font-size="11" font-weight="800" text-anchor="middle" letter-spacing="2" font-family="Inter, Arial, sans-serif">SCORE</text>
    <text x="46" y="104" fill="#fff" font-size="26" font-weight="800" font-family="Inter, Arial, sans-serif">Squat rehab</text>
    <text x="46" y="134" fill="rgba(226,232,240,0.76)" font-size="14" font-family="Inter, Arial, sans-serif">Depth stayed controlled and symmetry held.</text>
    <rect x="46" y="174" width="190" height="106" rx="20" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" />
    <rect x="254" y="174" width="190" height="106" rx="20" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" />
    <text x="62" y="210" fill="rgba(226,232,240,0.68)" font-size="12" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">COACH HIGHLIGHTS</text>
    <text x="62" y="243" fill="#fff" font-size="18" font-weight="700" font-family="Inter, Arial, sans-serif">Depth stayed controlled</text>
    <text x="270" y="210" fill="rgba(226,232,240,0.68)" font-size="12" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">ACTION</text>
    <text x="270" y="243" fill="#fff" font-size="18" font-weight="700" font-family="Inter, Arial, sans-serif">Export report or share</text>
    <text x="46" y="318" fill="rgba(226,232,240,0.68)" font-size="13" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">SESSION TREND</text>
    <g transform="translate(0,0)">
      <rect x="42" y="332" width="410" height="118" rx="20" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)" />
      ${barSvg}
    </g>
  `;

  return sceneFrame({
    eyebrow: "RESULTS",
    title: "A clear results view makes the demo feel like a product.",
    subtitle:
      "After each session, the coach surfaces a score, reps, duration, and a concise summary of what the user should change next.",
    left,
    right,
    captionTitle: "Narration: Every session ends with a coach-style summary.",
    captionBody: "The results modal condenses the movement into one score, a trend line, and the next fix.",
    footer: "Scene 3 of 5  |  Modal summary",
  });
}

function slideReport() {
  const left = `
    <g transform="translate(0,226)">
      ${pill({ x: 0, y: 0, width: 120, text: "Reports" })}
      ${pill({ x: 134, y: 0, width: 134, text: "CSV export", fill: "rgba(92,124,250,0.12)", stroke: "rgba(92,124,250,0.25)", color: "#dbe2ff" })}
    </g>
    <g transform="translate(0,282)">
      ${metric({ x: 0, y: 0, w: 146, h: 92, label: "Avg score", value: "86", accentFill: accent })}
      ${metric({ x: 162, y: 0, w: 146, h: 92, label: "Delta", value: "+8", accentFill: accent2 })}
      ${metric({ x: 324, y: 0, w: 146, h: 92, label: "Sessions", value: "12", accentFill: "#f59e0b" })}
    </g>
  `;

  const right = `
    ${card({ x: 0, y: 0, w: 494, h: 530, radius: 32, fill: "rgba(255,255,255,0.04)" })}
    <rect x="24" y="20" width="446" height="490" rx="30" fill="rgba(8,17,27,0.95)" stroke="rgba(255,255,255,0.08)" />
    <text x="46" y="52" fill="rgba(226,232,240,0.74)" font-size="13" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">TREND DASHBOARD</text>
    <g transform="translate(42,82)">
      <rect x="0" y="0" width="410" height="170" rx="20" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.06)" />
      ${makeChart({ x: 0, y: 0, w: 410, h: 170, values: [74, 78, 81, 85, 86, 88], stroke: accent })}
    </g>
    <g transform="translate(42,272)">
      <rect x="0" y="0" width="410" height="120" rx="20" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.06)" />
      ${makeChart({ x: 0, y: 0, w: 410, h: 120, values: [120, 112, 98, 92, 88, 86], stroke: accent2 })}
    </g>
    <rect x="42" y="410" width="124" height="38" rx="19" fill="rgba(115,241,198,0.12)" stroke="rgba(115,241,198,0.22)" />
    <text x="104" y="434" fill="#caffef" font-size="13" font-weight="800" text-anchor="middle" font-family="Inter, Arial, sans-serif">Export JSON</text>
    <rect x="180" y="410" width="116" height="38" rx="19" fill="rgba(92,124,250,0.12)" stroke="rgba(92,124,250,0.22)" />
    <text x="238" y="434" fill="#dbe2ff" font-size="13" font-weight="800" text-anchor="middle" font-family="Inter, Arial, sans-serif">Export CSV</text>
    <rect x="310" y="410" width="142" height="38" rx="19" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" />
    <text x="381" y="434" fill="#fff" font-size="13" font-weight="800" text-anchor="middle" font-family="Inter, Arial, sans-serif">Copy share link</text>
    <text x="46" y="472" fill="rgba(226,232,240,0.68)" font-size="13" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">PERSISTED ACROSS SESSIONS</text>
  `;

  return sceneFrame({
    eyebrow: "REPORTING",
    title: "Trend charts and export buttons make the app feel production-ready.",
    subtitle:
      "A recruiter can see progress over time, session history, and simple data exports without needing to inspect the source code.",
    left,
    right,
    captionTitle: "Narration: Progress is tracked, not just displayed.",
    captionBody: "Reports persist between sessions, then export cleanly as JSON or CSV for follow-up.",
    footer: "Scene 4 of 5  |  Trend analytics",
  });
}

function slideFinal() {
  const left = `
    <g transform="translate(0,226)">
      ${pill({ x: 0, y: 0, width: 146, text: "Download MP4", fill: "rgba(115,241,198,0.12)", stroke: "rgba(115,241,198,0.25)", color: "#caffef" })}
    </g>
    <g transform="translate(0,286)">
      ${metric({ x: 0, y: 0, w: 160, h: 92, label: "Next.js", value: "App Router", accentFill: accent })}
      ${metric({ x: 176, y: 0, w: 160, h: 92, label: "Vision", value: "MediaPipe", accentFill: accent2 })}
      ${metric({ x: 352, y: 0, w: 160, h: 92, label: "Deploy", value: "Vercel", accentFill: "#f59e0b" })}
    </g>
  `;

  const right = `
    ${card({ x: 0, y: 0, w: 494, h: 530, radius: 32, fill: "rgba(255,255,255,0.04)" })}
    <rect x="26" y="26" width="442" height="478" rx="28" fill="rgba(8,17,27,0.94)" stroke="rgba(255,255,255,0.08)" />
    <text x="50" y="60" fill="rgba(226,232,240,0.74)" font-size="13" font-weight="700" letter-spacing="2" font-family="Inter, Arial, sans-serif">RECRUITER WALKTHROUGH</text>
    <text x="50" y="110" fill="#fff" font-size="30" font-weight="800" font-family="Inter, Arial, sans-serif">Open the app, move once,</text>
    <text x="50" y="146" fill="#fff" font-size="30" font-weight="800" font-family="Inter, Arial, sans-serif">and show the report.</text>
    <rect x="50" y="186" width="162" height="44" rx="22" fill="rgba(115,241,198,0.12)" stroke="rgba(115,241,198,0.22)" />
    <text x="131" y="214" fill="#caffef" font-size="14" font-weight="800" text-anchor="middle" font-family="Inter, Arial, sans-serif">Download demo</text>
    <rect x="222" y="186" width="170" height="44" rx="22" fill="rgba(92,124,250,0.12)" stroke="rgba(92,124,250,0.22)" />
    <text x="307" y="214" fill="#dbe2ff" font-size="14" font-weight="800" text-anchor="middle" font-family="Inter, Arial, sans-serif">Shareable report</text>
    <g transform="translate(50,268)">
      ${metric({ x: 0, y: 0, w: 366, h: 92, label: "File", value: "posture-rehab-ai-coach-demo.mp4", accentFill: accent })}
    </g>
    <rect x="50" y="382" width="366" height="92" rx="22" fill="rgba(115,241,198,0.08)" stroke="rgba(115,241,198,0.16)" />
    <text x="72" y="416" fill="#fff" font-size="18" font-weight="800" font-family="Inter, Arial, sans-serif">Story to tell in interviews</text>
    <text x="72" y="442" fill="rgba(226,232,240,0.78)" font-size="14" font-family="Inter, Arial, sans-serif">Computer vision, real-time feedback, reporting, and deployability.</text>
  `;

  return sceneFrame({
    eyebrow: "FINAL CTA",
    title: "A downloadable demo video you can send with the project.",
    subtitle:
      "Use the video as a portfolio asset, attach it to messages, or include it in your README so recruiters can preview the experience immediately.",
    left,
    right,
    captionTitle: "Narration: Share the project in one click.",
    captionBody: "The downloadable MP4 makes the demo easy to forward before anyone even opens the app.",
    footer: "Scene 5 of 5  |  Final call to action",
  });
}

async function renderSvgToPng(svg, outputPath) {
  await sharp(Buffer.from(svg)).png().toFile(outputPath);
}

async function runFfmpeg(args) {
  await new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`ffmpeg exited with code ${code}\n${stderr}`));
      }
    });
  });
}

async function main() {
  if (!ffmpegPath) {
    throw new Error("ffmpeg-static did not provide a binary path");
  }

  await rm(WORK_DIR, { recursive: true, force: true });
  await mkdir(WORK_DIR, { recursive: true });
  await mkdir(OUT_DIR, { recursive: true });

  const slides = [
    { name: "01-hero", duration: 3.4, svg: slideHero() },
    { name: "02-live", duration: 3.4, svg: slideLive() },
    { name: "03-results", duration: 3.4, svg: slideResults() },
    { name: "04-trends", duration: 3.4, svg: slideReport() },
    { name: "05-final", duration: 3.8, svg: slideFinal() },
  ];

  for (const [index, slide] of slides.entries()) {
    const filename = `${String(index + 1).padStart(2, "0")}-${slide.name}.png`;
    const filePath = join(WORK_DIR, filename);
    await renderSvgToPng(slide.svg, filePath);
  }
  await renderSvgToPng(slides[0].svg, POSTER_PATH);

  const transition = 0.8;
  const ffmpegArgs = ["-y"];
  for (const [index, slide] of slides.entries()) {
    const filePath = join(WORK_DIR, `${String(index + 1).padStart(2, "0")}-${slide.name}.png`);
    ffmpegArgs.push("-loop", "1", "-t", String(slide.duration), "-i", filePath);
  }

  const filterParts = [];
  for (let index = 0; index < slides.length - 1; index += 1) {
    const leftLabel = index === 0 ? "0:v" : `v${index}`;
    const rightLabel = `${index + 1}:v`;
    const outLabel = `v${index + 1}`;
    const offset = (index + 1) * (slides[index].duration - transition);
    filterParts.push(
      `[${leftLabel}][${rightLabel}]xfade=transition=fade:duration=${transition}:offset=${offset.toFixed(2)}[${outLabel}]`,
    );
  }

  ffmpegArgs.push(
    "-filter_complex",
    filterParts.join(";"),
    "-map",
    `[v${slides.length - 1}]`,
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    VIDEO_PATH,
  );

  await runFfmpeg(ffmpegArgs);

  await writeFile(
    join(WORK_DIR, "readme.txt"),
    "Generated with crossfade transitions and narration captions.\n",
    "utf8",
  );

  console.log(`Wrote ${VIDEO_PATH}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
