// THE WORLD TODAY — Thursday 3 December 2026.
// A program that draws one newspaper front page (1024x1024 PNG) summing up
// the world's news of 3 December 2026: 32 verified stories plus 4 illustrated
// hero scenes, all drawn programmatically. Node 22, standard library only,
// no network, deterministic output (byte-identical on every run).

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------- canvas ----

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3); // RGB, row-major

type RGB = [number, number, number];
const PAPER: RGB = [247, 242, 231];
const INK: RGB = [22, 22, 22];
const RED: RGB = [176, 42, 30];
const BLUE: RGB = [31, 78, 121];
const GREY: RGB = [110, 108, 100];
const LIGHT: RGB = [232, 226, 210];
const WHITE: RGB = [255, 255, 255];
const GOLD: RGB = [212, 160, 32];
const GREEN: RGB = [46, 125, 60];
const SKY: RGB = [135, 180, 210];
const DUSK: RGB = [38, 52, 84];
const ORANGE: RGB = [224, 110, 40];

function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPixel(xx, yy, c);
  }
}

function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  rect(x, y, w, t, c);
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) setPixel(cx + x, cy + y, c);
    }
  }
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (dx * i) / steps);
    const y = Math.round(y0 + (dy * i) / steps);
    rect(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, c);
  }
}

// Filled polygon (scanline fill over integer vertices).
function poly(points: Array<[number, number]>, c: RGB): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of points) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  for (let y = Math.max(0, Math.ceil(minY)); y <= Math.min(H - 1, Math.floor(maxY)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i]!;
      const [bx, by] = points[(i + 1) % points.length]!;
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil(xs[k]!));
      const x1 = Math.min(W - 1, Math.floor(xs[k + 1]!));
      for (let x = x0; x <= x1; x++) setPixel(x, y, c);
    }
  }
}

// ------------------------------------------------------------------ font ----
// Compact 5x7 bitmap font. Each glyph is 7 rows of 5 bits (bit 4 = left pixel).

const GLYPHS: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  a: [0x00, 0x00, 0x0e, 0x01, 0x0f, 0x11, 0x0f],
  b: [0x10, 0x10, 0x1e, 0x11, 0x11, 0x11, 0x1e],
  c: [0x00, 0x00, 0x0e, 0x10, 0x10, 0x11, 0x0e],
  d: [0x01, 0x01, 0x0f, 0x11, 0x11, 0x11, 0x0f],
  e: [0x00, 0x00, 0x0e, 0x11, 0x1f, 0x10, 0x0e],
  f: [0x06, 0x08, 0x08, 0x1e, 0x08, 0x08, 0x08],
  g: [0x00, 0x0f, 0x11, 0x11, 0x0f, 0x01, 0x0e],
  h: [0x10, 0x10, 0x1e, 0x11, 0x11, 0x11, 0x11],
  i: [0x04, 0x00, 0x0c, 0x04, 0x04, 0x04, 0x0e],
  j: [0x02, 0x00, 0x06, 0x02, 0x02, 0x12, 0x0c],
  k: [0x10, 0x10, 0x12, 0x14, 0x18, 0x14, 0x12],
  l: [0x0c, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  m: [0x00, 0x00, 0x1a, 0x15, 0x15, 0x15, 0x15],
  n: [0x00, 0x00, 0x1e, 0x11, 0x11, 0x11, 0x11],
  o: [0x00, 0x00, 0x0e, 0x11, 0x11, 0x11, 0x0e],
  p: [0x00, 0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10],
  q: [0x00, 0x00, 0x0f, 0x11, 0x11, 0x0f, 0x01],
  r: [0x00, 0x00, 0x16, 0x19, 0x10, 0x10, 0x10],
  s: [0x00, 0x00, 0x0f, 0x10, 0x0e, 0x01, 0x1e],
  t: [0x08, 0x08, 0x1e, 0x08, 0x08, 0x08, 0x06],
  u: [0x00, 0x00, 0x11, 0x11, 0x11, 0x13, 0x0d],
  v: [0x00, 0x00, 0x11, 0x11, 0x11, 0x0a, 0x04],
  w: [0x00, 0x00, 0x11, 0x15, 0x15, 0x15, 0x0a],
  x: [0x00, 0x00, 0x11, 0x0a, 0x04, 0x0a, 0x11],
  y: [0x00, 0x00, 0x11, 0x11, 0x0f, 0x01, 0x0e],
  z: [0x00, 0x00, 0x1f, 0x02, 0x04, 0x08, 0x1f],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ',': [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ':': [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ';': [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04],
  '?': [0x0e, 0x11, 0x01, 0x02, 0x04, 0x00, 0x04],
  '-': [0, 0, 0, 0x0e, 0, 0, 0],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  '"': [0x0a, 0x0a, 0x0a, 0, 0, 0, 0],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  '&': [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  '%': [0x19, 0x1a, 0x02, 0x04, 0x08, 0x0b, 0x13],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  '+': [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  '=': [0, 0, 0x1f, 0, 0x1f, 0, 0],
  '*': [0, 0x04, 0x15, 0x0e, 0x15, 0x04, 0],
  '#': [0x0a, 0x0a, 0x1f, 0x0a, 0x1f, 0x0a, 0x0a],
  '@': [0x0e, 0x11, 0x17, 0x15, 0x16, 0x10, 0x0e],
  _: [0, 0, 0, 0, 0, 0, 0x1f],
  '[': [0x0e, 0x08, 0x08, 0x08, 0x08, 0x08, 0x0e],
  ']': [0x0e, 0x02, 0x02, 0x02, 0x02, 0x02, 0x0e],
  '·': [0, 0, 0, 0x0c, 0x0c, 0, 0],
};

function drawChar(ch: string, x: number, y: number, scale: number, c: RGB): void {
  const g = GLYPHS[ch] ?? GLYPHS['?']!;
  for (let r = 0; r < 7; r++) {
    const row = g[r]!;
    for (let col = 0; col < 5; col++) {
      if (row & (1 << (4 - col))) rect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}

function textWidth(s: string, scale: number): number {
  return s.length === 0 ? 0 : s.length * 6 * scale - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s) {
    drawChar(ch, cx, y, scale, c);
    cx += 6 * scale;
  }
}

function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

// Word-wrap `s` to lines no wider than maxW px at the given scale.
function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur === '' ? w : cur + ' ' + w;
    if (textWidth(next, scale) <= maxW) {
      cur = next;
    } else {
      if (cur !== '') lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// Truncate a single line to maxW px, adding ".." when cut.
function fitLine(s: string, scale: number, maxW: number): string {
  if (textWidth(s, scale) <= maxW) return s;
  while (s.length > 0 && textWidth(s + '..', scale) > maxW) s = s.slice(0, -1);
  return s + '..';
}

// ---------------------------------------------------------------- stories ----
// Every story below was checked against wire reporting of 3 December 2026
// (Reuters, BBC, AP-linked roundups). Headline + one-line summary each.

interface Story {
  tag: string;
  head: string;
  body: string;
}

const STORIES: Story[] = [
  { tag: 'MARKETS', head: 'BITCOIN CRASHES TO TWO-YEAR LOW', body: 'Falls nearly 14% as NSA and tech firms warn AI may break encryption.' },
  { tag: 'TECH', head: 'HUANG GRILLED OVER CHINA CHIPS', body: 'Nvidia chief tells Senate chips were smuggled to China.' },
  { tag: 'USA', head: 'SENATE PASSES EPSTEIN FILES BILL', body: 'Unanimous vote forces release of more Epstein files.' },
  { tag: 'UKRAINE', head: 'KYIV MALL HIT, FIVE KILLED', body: 'Russian strike on shopping centre in third day of raids.' },
  { tag: 'USA', head: 'RUBIO: UKRAINE WAR MAY SPREAD', body: 'Secretary warns of wider war after NATO incursions.' },
  { tag: 'INDIA', head: 'INDIA PASSES SEAT-EXPANSION BILLS', body: 'Parliament approves delimitation in major electoral reform.' },
  { tag: 'TECH', head: 'EU ORDERS META TO CURB AI SCAMS', body: 'Brussels says Instagram and Facebook ads are not policed.' },
  { tag: 'USA', head: 'GUN CASE TESTS AR-15 BANS', body: 'Supreme Court signals doubt over rifle bans in key hearing.' },
  { tag: 'TECH', head: 'COGNITION RAISES $3BN AT $78BN', body: 'AI startup valuation jumps 60% in latest funding round.' },
  { tag: 'BUSINESS', head: 'DOORDASH DEAL FACES ANTITRUST CALL', body: 'Senators urge DOJ probe of $17bn Instacart takeover.' },
  { tag: 'TECH', head: 'WHITE HOUSE MEETS AI ACCORD FIRMS', body: 'Officials set control milestones with SpaceX, Google, Meta.' },
  { tag: 'CANADA', head: 'CANADA PASSES MAJOR PROJECTS BILL', body: 'Carney admits Canada will miss its 2030 climate target.' },
  { tag: 'AFRICA', head: 'ETHIOPIA MOVES ABIY TO PRESIDENCY', body: 'Parliament backs shift from prime minister to president.' },
  { tag: 'ASIA', head: 'CHINA PATROLS AS JAPAN ROW GROWS', body: 'Air patrols fly amid rising tensions with Tokyo.' },
  { tag: 'AFRICA', head: 'UAE QUITS SUDAN PEACE GROUP', body: 'Emirates withdraws from group seeking end to Sudan war.' },
  { tag: 'MIDEAST', head: 'IRAN VOWS TO BREAK US BLOCKADE', body: 'Tehran defiant as economic crisis deepens at home.' },
  { tag: 'AFRICA', head: 'UN WARNS OF FAMINE IN AFRICA', body: 'Three African nations face famine risk, UN warns.' },
  { tag: 'PACIFIC', head: 'BOUGAINVILLE BID REJECTED', body: 'Papua New Guinea turns down independence request.' },
  { tag: 'SPACE', head: 'PENTAGON: CHINA TESTED SPACE ARMS', body: 'US confirms Chinese space weapons test, officials say.' },
  { tag: 'USA', head: 'US DEFINES ULTRA-PROCESSED FOOD', body: 'First official definition proposed for ultra-processed foods.' },
  { tag: 'MIDEAST', head: 'SYRIA NAVY CHIEF KILLED IN SAUDI', body: 'Four officers die in exercise; Houthis claim a strike.' },
  { tag: 'ASIA', head: 'NEPAL: 3,915 FLOOD DEAD CONFIRMED', body: 'Missing people declared dead after Himalayan floods.' },
  { tag: 'ASIA', head: 'MYANMAR STRIKE KILLS 23 AT WEDDING', body: 'Airstrike hits civilians preparing a wedding, reports say.' },
  { tag: 'ASIA', head: 'PAPUA UNREST LEAVES 38 DEAD', body: 'Indonesia counts dead after dormitory attack in Papua.' },
  { tag: 'MIDEAST', head: 'GAZA FLOODS SWAMP 20,000 TENTS', body: 'Child drowns as winter storms flood displacement camps.' },
  { tag: 'EUROPE', head: 'NOBEL CHAIR LOSES SECOND TERM', body: "Norway's ruling party blocks Frydnes from another term." },
  { tag: 'EUROPE', head: 'RUSSIA SUMMONS UK, FRANCE ENVOYS', body: 'Moscow protests over fake Burnham-Macron call transcript.' },
  { tag: 'USA', head: 'CALIFORNIA OPENS WILDLIFE BRIDGE', body: '$114m crossing opens over the 101 Freeway in Agoura Hills.' },
  { tag: 'CLIMATE', head: 'AUSTRALIA BACKS COALMINE TO 2045', body: 'NSW Hunter Valley mine extension approved by government.' },
  { tag: 'SPORT', head: 'CHIEFS BEAT RAMS 17-10', body: 'Kansas City win Thursday Night Football at SoFi Stadium.' },
  { tag: 'SPORT', head: 'DONCIC MAKES NBA HISTORY', body: 'First 45-point triple-double as Lakers beat Pelicans 129-123.' },
  { tag: 'SPORT', head: 'GUKESH HELD IN CHESS GAME SEVEN', body: 'World champion draws with Sindarov in Geneva title match.' },
];

// ----------------------------------------------------------------- scenes ----

interface Scene {
  tag: string;
  cap1: string;
  cap2: string;
  draw: (x: number, y: number, w: number, h: number) => void;
}

// 1. Kyiv skyline at dusk: buildings, smoke, an explosion flash.
function sceneKyiv(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, DUSK);
  circle(x + w - 42, y + 26, 14, [240, 200, 120]); // low sun
  rect(x, y + h - 46, w, 46, [24, 30, 52]); // ground
  const bld: Array<[number, number, number]> = [
    [0, 52, 78], [34, 40, 96], [66, 58, 62], [102, 34, 104], [140, 48, 74], [180, 38, 98],
  ];
  for (const [bx, bw, bh] of bld) {
    rect(x + bx, y + h - 46 - bh, bw, bh, [14, 18, 34]);
    for (let wy = y + h - 46 - bh + 8; wy < y + h - 52; wy += 14) {
      for (let wx = x + bx + 6; wx < x + bx + bw - 6; wx += 12) {
        if ((wx * 7 + wy * 3) % 11 < 4) rect(wx, wy, 4, 5, [240, 200, 110]);
      }
    }
  }
  // explosion flash + smoke over the mall
  poly([[x + 100, y + 62], [x + 104, y + 44], [x + 112, y + 56], [x + 120, y + 36], [x + 126, y + 54], [x + 136, y + 42], [x + 138, y + 60], [x + 122, y + 68], [x + 110, y + 68]], ORANGE);
  poly([[x + 108, y + 58], [x + 112, y + 48], [x + 118, y + 56], [x + 124, y + 46], [x + 128, y + 58], [x + 118, y + 62]], [250, 220, 90]);
  circle(x + 112, y + 30, 12, [120, 118, 112]);
  circle(x + 126, y + 18, 15, [140, 138, 130]);
  circle(x + 142, y + 8, 11, [160, 158, 150]);
  line(x + 10, y + h - 46, x + w - 10, y + h - 46, [200, 200, 200], 1);
}

// 2. US Capitol dome: dome, columns, steps, flag.
function sceneCapitol(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  circle(x + 30, y + 24, 11, [250, 240, 190]);
  rect(x, y + h - 22, w, 22, [90, 130, 80]); // lawn
  const cx = x + Math.floor(w / 2);
  rect(cx - 62, y + h - 62, 124, 40, WHITE); // base
  for (let i = 0; i < 7; i++) rect(cx - 56 + i * 17, y + h - 58, 7, 32, [200, 205, 210]);
  rect(cx - 66, y + h - 66, 132, 5, [220, 222, 225]);
  rect(cx - 30, y + h - 96, 60, 30, [235, 236, 238]); // drum under the dome
  poly([[cx - 36, y + h - 96], [cx + 36, y + h - 96], [cx, y + h - 108]], WHITE); // roof
  circle(cx, y + h - 104, 22, WHITE); // dome
  rect(cx - 2, y + h - 132, 4, 8, [180, 180, 180]);
  circle(cx, y + h - 134, 4, GOLD);
  rect(cx - 66, y + h - 22, 132, 4, [190, 192, 195]);
  rect(cx - 58, y + h - 18, 116, 4, [205, 207, 210]);
  // flag pole
  line(x + 18, y + 12, x + 18, y + 96, INK, 2);
  poly([[x + 18, y + 12], [x + 48, y + 18], [x + 18, y + 24]], RED);
  line(x + 18, y + 18, x + 48, y + 18, WHITE, 1);
}

// 3. Bitcoin crash: chart grid, falling red line, gold coin.
function sceneBitcoin(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [16, 24, 48]);
  for (let gy = y + 18; gy < y + h - 10; gy += 18) line(x + 8, gy, x + w - 8, gy, [40, 52, 84], 1);
  for (let gx = x + 18; gx < x + w - 8; gx += 24) line(gx, y + 8, gx, y + h - 8, [40, 52, 84], 1);
  const pts: Array<[number, number]> = [
    [x + 12, y + 30], [x + 44, y + 42], [x + 76, y + 36], [x + 108, y + 58],
    [x + 140, y + 74], [x + 168, y + 96], [x + 196, y + 108], [x + 224, y + 128],
  ];
  for (let i = 0; i + 1 < pts.length; i++) line(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], [235, 70, 60], 3);
  for (const [pxx, pyy] of pts) circle(pxx, pyy, 3, [255, 120, 100]);
  // gold coin with B
  circle(x + 52, y + 88, 34, GOLD);
  circle(x + 52, y + 88, 28, [232, 180, 50]);
  drawText('B', x + 44, y + 70, 3, [120, 80, 10]);
  // down arrow
  line(x + w - 30, y + 22, x + w - 30, y + 52, [235, 70, 60], 3);
  poly([[x + w - 40, y + 44], [x + w - 20, y + 44], [x + w - 30, y + 60]], [235, 70, 60]);
  drawText('-14%', x + w - 58, y + 66, 1, [255, 150, 130]);
}

// 4. Stadium at night: stands, floodlights, pitch, ball.
function sceneStadium(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [18, 28, 54]);
  // floodlights
  for (const fx of [x + 16, x + w - 16]) {
    line(fx, y + 8, fx, y + 52, [180, 185, 190], 2);
    circle(fx, y + 10, 7, [255, 250, 220]);
    for (let i = 0; i < 6; i++) line(fx, y + 10, fx + (i - 2) * 7, y + 34, [255, 250, 220], 1);
  }
  // stands
  rect(x, y + 56, w, 44, [150, 40, 40]);
  rect(x, y + 56, w, 12, [40, 60, 130]);
  for (let sy = y + 70; sy < y + 96; sy += 7) {
    for (let sx = x + 4; sx < x + w - 4; sx += 9) {
      const cols: RGB[] = [WHITE, [240, 220, 120], [140, 200, 240], [240, 150, 150]];
      setPixel(sx, sy, cols[(sx * 5 + sy * 3) % 4]!);
      setPixel(sx + 1, sy, cols[(sx * 5 + sy * 3) % 4]!);
    }
  }
  // pitch
  rect(x, y + 100, w, h - 100, [34, 120, 52]);
  for (let i = 0; i < 4; i++) rect(x + (i % 2 === 0 ? 0 : Math.floor(w / 2)), y + 100 + i * 12, Math.floor(w / 2), 12, i % 2 === 0 ? [40, 132, 58] : [34, 120, 52]);
  line(x, y + 124, x + w, y + 124, WHITE, 2);
  circle(x + Math.floor(w / 2), y + 124, 12, WHITE);
  line(x + Math.floor(w / 2), y + 124, x + Math.floor(w / 2), y + 124, GREEN, 1);
  // goal + ball
  rect(x + 14, y + 108, 34, 16, WHITE);
  rect(x + 16, y + 110, 30, 12, [34, 120, 52]);
  circle(x + w - 52, y + 132, 9, WHITE);
  circle(x + w - 55, y + 129, 2, INK);
  circle(x + w - 49, y + 135, 2, INK);
}

const SCENES: Scene[] = [
  { tag: 'KYIV', cap1: 'KYIV - A shopping centre burns', cap2: 'after Russian strikes kill five.', draw: sceneKyiv },
  { tag: 'WASHINGTON', cap1: 'WASHINGTON - Nvidia chief Huang', cap2: 'faces senators over China chips.', draw: sceneCapitol },
  { tag: 'MARKETS', cap1: 'MARKETS - Bitcoin plunges 14% as', cap2: 'AI encryption fears hit crypto.', draw: sceneBitcoin },
  { tag: 'SPORT', cap1: 'SPORT - Chiefs edge Rams 17-10', cap2: 'in Thursday Night Football.', draw: sceneStadium },
];

// ---------------------------------------------------------------- layout ----

function drawPage(): void {
  fill(PAPER);

  // Masthead
  hline(20, 8, W - 40, RED, 4);
  drawTextCentered('THE WORLD TODAY', W / 2, 20, 5, INK);
  drawTextCentered('THURSDAY 3 DECEMBER 2026', W / 2, 62, 2, RED);
  drawTextCentered("ONE DAY - ONE PAGE - THE WORLD'S NEWS", W / 2, 86, 1, GREY);
  hline(20, 102, W - 40, INK, 3);
  hline(20, 107, W - 40, INK, 1);

  // Hero scenes row
  const panelW = 237;
  const gap = 12;
  const heroY = 118;
  const sceneH = 150;
  for (let i = 0; i < SCENES.length; i++) {
    const sc = SCENES[i]!;
    const px0 = 20 + i * (panelW + gap);
    rect(px0 - 2, heroY - 2, panelW + 4, sceneH + 4, INK);
    sc.draw(px0, heroY, panelW, sceneH);
    // tag strip
    rect(px0, heroY, textWidth(sc.tag, 1) + 10, 11, RED);
    drawText(sc.tag, px0 + 5, heroY + 2, 1, WHITE);
    drawText(sc.cap1, px0, heroY + sceneH + 8, 1, INK);
    drawText(sc.cap2, px0, heroY + sceneH + 18, 1, INK);
  }
  hline(20, 312, W - 40, INK, 2);

  // Section header
  drawText('THE DAY IN BRIEF', 20, 326, 2, INK);
  drawText('32 STORIES FROM EVERY REGION', 20 + textWidth('THE DAY IN BRIEF', 2) + 24, 330, 1, RED);
  hline(20, 348, W - 40, INK, 1);

  // Story grid: 2 columns x 16 rows
  const colW = 484;
  const rowH = 40;
  const gridY = 358;
  for (let i = 0; i < STORIES.length; i++) {
    const s = STORIES[i]!;
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x0 = 20 + col * (colW + 16);
    const y0 = gridY + row * rowH;
    if (row % 2 === 0) rect(x0 - 4, y0 - 3, colW + 8, rowH - 2, LIGHT);
    drawText(s.tag, x0, y0, 1, RED);
    const headX = x0 + textWidth(s.tag, 1) + 8;
    drawText(fitLine(s.head, 2, colW - (headX - x0)), headX, y0 - 1, 2, INK);
    drawText(fitLine(s.body, 1, colW), x0, y0 + 17, 1, [60, 58, 52]);
  }
  hline(20, gridY + 16 * rowH + 4, W - 40, INK, 2);

  // Footer
  drawTextCentered('THE WORLD TODAY  -  THURSDAY 3 DECEMBER 2026  -  ALL STORIES REPORTED ON 3 DECEMBER 2026', W / 2, 1006, 1, GREY);
}

// -------------------------------------------------------------------- png ----
// Minimal PNG encoder: 8-bit RGB, one IDAT with zlib deflate, filter 0 rows.

const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, 'ascii'), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ------------------------------------------------------------------- main ----

drawPage();
const png = encodePng();
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, png);
console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H}, ${STORIES.length} stories)`);
