// news-image-20261203 — "The World in One Page: Thursday 3 December 2026".
// A Node 22 program (standard library only) that draws a one-page newspaper
// front page summing up the verified world news of 3 December 2026 and writes
// it as a 1024x1024 PNG to /output/entry.png (or $MAKEFUN_OUTPUT_DIR).
// Every pixel is drawn in code: a hand-rolled PNG encoder, a 5x7 bitmap font
// and simple geometric icons. No network, no external images, no randomness,
// so two runs produce byte-identical output.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// ---------------------------------------------------------------------------
// The day's news — events that happened, or were first reported, on
// Thursday 3 December 2026 (verified against Reuters, AP, BBC, Al Jazeera,
// Just Security and OneTurn reporting of that day).
// ---------------------------------------------------------------------------

type Story = {
  kicker: string;
  headline: string;
  body: string;
  source: string;
  icon: 'kyiv' | 'nepal' | 'hormuz' | 'senate' | 'chip' | 'ballot';
};

const STORIES: Story[] = [
  {
    kicker: 'WAR IN UKRAINE',
    headline: 'KYIV HIT AS 25 DIE IN RUSSIAN STRIKES',
    body: "RUSSIAN MISSILES AND DRONES KILLED AT LEAST 25 PEOPLE ACROSS UKRAINE. A STRIKE DAMAGED GERMANY'S EMBASSY IN KYIV, AND BERLIN SUMMONED MOSCOW'S AMBASSADOR.",
    source: 'REUTERS / AP / BBC',
    icon: 'kyiv',
  },
  {
    kicker: 'DISASTER - NEPAL',
    headline: 'NEPAL DECLARES 4,000 FLOOD MISSING DEAD',
    body: "NEPAL DECLARED NEARLY 4,000 PEOPLE MISSING SINCE AUGUST'S FLOODS LEGALLY DEAD. THE CONFIRMED TOLL NEARLY DOUBLED TO 5,366.",
    source: 'AP',
    icon: 'nepal',
  },
  {
    kicker: 'MIDDLE EAST - ENERGY',
    headline: 'TANKER HITS MINE, BURNS IN HORMUZ STRAIT',
    body: "AN OIL TANKER HIT A SEA MINE AND CAUGHT FIRE WHILE LEAVING THE STRAIT OF HORMUZ. IRAN'S GUARD SAID IT TOOK AN UNAUTHORISED SOUTHERN ROUTE.",
    source: 'REUTERS',
    icon: 'hormuz',
  },
  {
    kicker: 'UNITED STATES',
    headline: 'SENATE PASSES EPSTEIN FILES ACT',
    body: 'THE US SENATE UNANIMOUSLY PASSED THE EPSTEIN FILES TRANSPARENCY ACT II, A DAY AFTER THE HOUSE VOTED 419-4. THE BILL NOW GOES TO PRESIDENT TRUMP.',
    source: 'ONETURN',
    icon: 'senate',
  },
  {
    kicker: 'TECH - CHIPS',
    headline: "NVIDIA'S HUANG FACES SENATE OVER CHINA",
    body: 'NVIDIA CHIEF JENSEN HUANG FACED A PUBLIC SENATE HEARING ON CHIPS REACHING CHINA, AFTER HOURS OF CLOSED-DOOR TESTIMONY BY HIS TOP LAWYER.',
    source: 'REUTERS / AL JAZEERA',
    icon: 'chip',
  },
  {
    kicker: 'ISRAEL - POLITICS',
    headline: 'EISENKOT BACK ON TRACK TO UNSEAT NETANYAHU',
    body: "ISRAEL'S PM-ELECT GADI EISENKOT IS BACK ON TRACK TO UNSEAT NETANYAHU AFTER ALLIED LAWMAKERS BROKE RANKS OVER A COALITION RELYING ON ARAB FACTIONS.",
    source: 'JUST SECURITY',
    icon: 'ballot',
  },
];

const ALSO_LINE =
  'ALSO: HOUTHI MISSILE DEBRIS INJURES 4 IN RIYADH - 100+ FEARED DEAD AS MIGRANT BOAT SINKS OFF MAURITANIA - DENMARK AND FRANCE SIGN NUCLEAR DETERRENCE PACT';
const SOURCE_LINE = 'SOURCES: REUTERS - AP - BBC - AL JAZEERA - JUST SECURITY - ONETURN';

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------

const PAPER = [246, 241, 229] as const;
const PANEL = [255, 253, 246] as const;
const INK = [25, 25, 25] as const;
const RED = [163, 18, 18] as const;
const BLUE = [28, 61, 110] as const;
const GREEN = [26, 107, 60] as const;
const GREY = [110, 105, 95] as const;
const ORANGE = [200, 90, 20] as const;

type RGB = readonly [number, number, number];

// ---------------------------------------------------------------------------
// 5x7 bitmap font (uppercase + digits + punctuation). Each glyph is 7 rows of
// 5 cells; '#' is ink, '.' is blank. Lowercase input is uppercased by the
// renderer. An em dash is stored under '-'; a bullet under '*'; the middle
// dot separator under '.' is a full stop.
// ---------------------------------------------------------------------------

const GLYPHS: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '...#.', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '(': ['...##', '..#..', '.#...', '.#...', '.#...', '..#..', '...##'],
  ')': ['##...', '..#..', '...#.', '...#.', '...#.', '..#..', '##...'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '%': ['#...#', '#..#.', '...#.', '..#..', '.#...', '.#..#', '#...#'],
  '&': ['.##..', '#..#.', '#..#.', '.#...', '#.#.#', '#..#.', '.##.#'],
  '+': ['.....', '..#..', '..#..', '.###.', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '.###.', '.....', '.###.', '.....', '.....'],
  "'": ['..#..', '..#..', '..#..', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.#.#.', '.....', '.....', '.....', '.....'],
  '*': ['.....', '.....', '.###.', '.###.', '.###.', '.....', '.....'],
};

// ---------------------------------------------------------------------------
// Canvas: an RGB pixel buffer with drawing primitives.
// ---------------------------------------------------------------------------

const W = 1024;
const H = 1024;

class Canvas {
  readonly buf = new Uint8Array(W * H * 3);

  constructor() {
    this.fillRect(0, 0, W, H, PAPER);
  }

  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.buf[i] = c[0];
    this.buf[i + 1] = c[1];
    this.buf[i + 2] = c[2];
  }

  fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) {
      for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) this.set(xx, yy, c);
    }
  }

  hline(x: number, y: number, w: number, c: RGB): void {
    this.fillRect(x, y, w, 1, c);
  }

  vline(x: number, y: number, h: number, c: RGB): void {
    this.fillRect(x, y, 1, h, c);
  }

  // Bresenham line.
  line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  filledCircle(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      for (let x = -half; x <= half; x++) this.set(cx + x, cy + y, c);
    }
  }

  ring(cx: number, cy: number, r: number, c: RGB): void {
    for (let a = 0; a < 360; a += 2) {
      const rad = (a * Math.PI) / 180;
      this.set(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
    }
  }

  // Filled triangle by scanline interpolation.
  triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
    const minY = Math.min(y0, y1, y2);
    const maxY = Math.max(y0, y1, y2);
    for (let y = minY; y <= maxY; y++) {
      const xs: number[] = [];
      const edges: Array<[number, number, number, number]> = [
        [x0, y0, x1, y1],
        [x1, y1, x2, y2],
        [x2, y2, x0, y0],
      ];
      for (const [ax, ay, bx, by] of edges) {
        if ((ay <= y && by > y) || (by <= y && ay > y)) {
          xs.push(Math.round(ax + ((y - ay) / (by - ay)) * (bx - ax)));
        }
      }
      if (xs.length >= 2) {
        const lo = Math.min(...xs);
        const hi = Math.max(...xs);
        for (let x = lo; x <= hi; x++) this.set(x, y, c);
      }
    }
  }

  textWidth(text: string, scale: number): number {
    const s = text.toUpperCase();
    if (s.length === 0) return 0;
    return s.length * 6 * scale - scale;
  }

  // Draws text; bold draws a second pass shifted 1px right.
  text(x: number, y: number, raw: string, scale: number, c: RGB, bold = false): void {
    const s = raw.toUpperCase();
    let cx = x;
    for (const ch of s) {
      const g = GLYPHS[ch] ?? GLYPHS[' ']!;
      for (let row = 0; row < 7; row++) {
        const bits = g[row]!;
        for (let col = 0; col < 5; col++) {
          if (bits[col] === '#') {
            this.fillRect(cx + col * scale, y + row * scale, scale, scale, c);
            if (bold) this.fillRect(cx + col * scale + 1, y + row * scale, scale, scale, c);
          }
        }
      }
      cx += 6 * scale;
    }
  }

  textCentered(cx: number, y: number, raw: string, scale: number, c: RGB, bold = false): void {
    this.text(cx - Math.floor(this.textWidth(raw, scale) / 2), y, raw, scale, c, bold);
  }

  // Greedy word wrap; returns the lines used (at most maxLines).
  wrap(raw: string, scale: number, maxWidth: number, maxLines: number): string[] {
    const words = raw.toUpperCase().split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const trial = cur === '' ? w : `${cur} ${w}`;
      if (this.textWidth(trial, scale) <= maxWidth || cur === '') {
        cur = trial;
      } else {
        lines.push(cur);
        cur = w;
        if (lines.length === maxLines) return lines;
      }
    }
    if (cur !== '' && lines.length < maxLines) lines.push(cur);
    return lines;
  }
}

// ---------------------------------------------------------------------------
// Story icons — small geometric drawings in a 64x64 box.
// ---------------------------------------------------------------------------

function drawIcon(cv: Canvas, kind: Story['icon'], x: number, y: number): void {
  // Framed box.
  cv.fillRect(x, y, 64, 64, PANEL);
  for (let i = 0; i < 64; i++) {
    cv.set(x + i, y, INK);
    cv.set(x + i, y + 63, INK);
    cv.set(x, y + i, INK);
    cv.set(x + 63, y + i, INK);
  }
  if (kind === 'kyiv') {
    // Buildings + red explosion burst above them.
    cv.fillRect(x + 10, y + 34, 12, 24, INK);
    cv.fillRect(x + 26, y + 26, 12, 32, INK);
    cv.fillRect(x + 42, y + 38, 12, 20, INK);
    const cx = x + 32;
    const cy = y + 14;
    for (let a = 0; a < 360; a += 30) {
      const rad = (a * Math.PI) / 180;
      cv.line(cx, cy, Math.round(cx + 12 * Math.cos(rad)), Math.round(cy + 12 * Math.sin(rad)), RED);
    }
    cv.filledCircle(cx, cy, 5, RED);
  } else if (kind === 'nepal') {
    // Mountains + flood waves.
    cv.triangle(x + 6, y + 44, x + 22, y + 16, x + 38, y + 44, INK);
    cv.triangle(x + 26, y + 44, x + 42, y + 20, x + 58, y + 44, BLUE);
    cv.fillRect(x + 6, y + 48, 52, 3, BLUE);
    cv.fillRect(x + 6, y + 54, 52, 3, BLUE);
  } else if (kind === 'hormuz') {
    // Tanker hull + spiked mine + flame.
    cv.triangle(x + 10, y + 40, x + 54, y + 40, x + 48, y + 52, INK);
    cv.fillRect(x + 10, y + 40, 44, 4, INK);
    cv.fillRect(x + 22, y + 32, 14, 8, INK);
    const cx = x + 48;
    const cy = y + 16;
    for (let a = 0; a < 360; a += 45) {
      const rad = (a * Math.PI) / 180;
      cv.line(cx, cy, Math.round(cx + 9 * Math.cos(rad)), Math.round(cy + 9 * Math.sin(rad)), RED);
    }
    cv.filledCircle(cx, cy, 5, INK);
    cv.triangle(x + 16, y + 28, x + 22, y + 14, x + 28, y + 28, ORANGE);
  } else if (kind === 'senate') {
    // Capitol dome + columns.
    cv.filledCircle(x + 32, y + 22, 10, INK);
    cv.fillRect(x + 22, y + 22, 20, 4, INK);
    cv.fillRect(x + 12, y + 30, 4, 18, INK);
    cv.fillRect(x + 22, y + 30, 4, 18, INK);
    cv.fillRect(x + 32, y + 30, 4, 18, INK);
    cv.fillRect(x + 42, y + 30, 4, 18, INK);
    cv.fillRect(x + 8, y + 48, 48, 4, INK);
    cv.fillRect(x + 46, y + 8, 12, 16, BLUE);
    cv.hline(x + 48, y + 12, 8, PANEL);
    cv.hline(x + 48, y + 16, 8, PANEL);
  } else if (kind === 'chip') {
    // Microchip with pins.
    cv.fillRect(x + 18, y + 18, 28, 28, GREEN);
    cv.fillRect(x + 26, y + 26, 12, 12, PAPER);
    for (let i = 0; i < 4; i++) {
      const p = 20 + i * 8;
      cv.fillRect(x + p, y + 10, 3, 8, INK);
      cv.fillRect(x + p, y + 46, 3, 8, INK);
      cv.fillRect(x + 10, y + p, 8, 3, INK);
      cv.fillRect(x + 46, y + p, 8, 3, INK);
    }
  } else {
    // Ballot box + paper + tick.
    cv.fillRect(x + 12, y + 30, 40, 24, INK);
    cv.fillRect(x + 26, y + 26, 12, 4, PANEL);
    cv.fillRect(x + 20, y + 8, 18, 18, PANEL);
    cv.line(x + 23, y + 17, x + 27, y + 22, RED);
    cv.line(x + 27, y + 22, x + 36, y + 11, RED);
    cv.line(x + 23, y + 18, x + 27, y + 23, RED);
    cv.line(x + 27, y + 23, x + 36, y + 12, RED);
  }
}

// ---------------------------------------------------------------------------
// Page layout
// ---------------------------------------------------------------------------

function drawPage(cv: Canvas): void {
  // Masthead.
  cv.textCentered(512, 26, 'THE WORLD IN ONE PAGE', 5, INK, true);
  cv.hline(16, 86, 992, INK);
  cv.hline(16, 89, 992, INK);
  cv.textCentered(512, 100, 'THURSDAY 3 DECEMBER 2026', 3, RED, true);
  cv.textCentered(512, 132, 'SIX STORIES THAT DEFINED THE DAY', 2, INK);
  cv.hline(16, 160, 992, INK);

  // Story panels: 2 columns x 3 rows.
  const px0 = 16;
  const py0 = 172;
  const pw = 488;
  const ph = 250;
  const gx = 16;
  const gy = 12;
  for (let i = 0; i < STORIES.length; i++) {
    const s = STORIES[i]!;
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = px0 + col * (pw + gx);
    const py = py0 + row * (ph + gy);
    drawPanel(cv, s, px, py, pw, ph, i + 1);
  }

  // Footer: also-ran stories + sources.
  const fy = 950;
  cv.hline(16, fy, 992, INK);
  const also = cv.wrap(ALSO_LINE, 2, 992, 2);
  let yy = fy + 10;
  for (const line of also) {
    cv.text(16, yy, line, 2, INK);
    yy += 16;
  }
  cv.text(16, yy + 2, SOURCE_LINE, 2, GREY);
}

function drawPanel(cv: Canvas, s: Story, px: number, py: number, pw: number, ph: number, n: number): void {
  cv.fillRect(px, py, pw, ph, PANEL);
  // Border + number tab.
  for (let i = 0; i < pw; i++) {
    cv.set(px + i, py, INK);
    cv.set(px + i, py + ph - 1, INK);
  }
  for (let i = 0; i < ph; i++) {
    cv.set(px, py + i, INK);
    cv.set(px + pw - 1, py + i, INK);
  }
  cv.fillRect(px, py, 30, 22, RED);
  cv.text(px + 9, py + 7, String(n), 2, PANEL, true);

  const iconX = px + pw - 14 - 64;
  const iconY = py + 12;
  drawIcon(cv, s.icon, iconX, iconY);

  const textW = pw - 28 - 76; // leave room for the icon on headline lines
  let y = py + 14;
  cv.text(px + 40, y, s.kicker, 2, RED, true);
  y += 22;
  const headLines = cv.wrap(s.headline, 3, textW, 3);
  for (const line of headLines) {
    cv.text(px + 14, y, line, 3, INK, true);
    y += 24;
  }
  y += 4;
  cv.hline(px + 14, y, pw - 28, GREY);
  y += 10;
  const bodyLines = cv.wrap(s.body, 2, pw - 28, 4);
  for (const line of bodyLines) {
    cv.text(px + 14, y, line, 2, INK);
    y += 16;
  }
  cv.text(px + 14, py + ph - 26, `SOURCE: ${s.source}`, 2, GREY);
}

// ---------------------------------------------------------------------------
// PNG encoder (truecolour, 8-bit, filter 0) with CRC32.
// ---------------------------------------------------------------------------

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
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}

function encodePng(cv: Canvas): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(cv.buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });

  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  const cv = new Canvas();
  drawPage(cv);
  const png = encodePng(cv);
  const out = join(outDir, 'entry.png');
  writeFileSync(out, png);
  // Gate self-check (own wording, own code): size and pixel limits.
  if (png.length > 1048576) console.error(`main.ts: entry.png is ${png.length} bytes, over the 1 MiB cap`);
  else console.error(`main.ts: wrote ${out} (${png.length} bytes, ${W}x${H})`);
}

main();
