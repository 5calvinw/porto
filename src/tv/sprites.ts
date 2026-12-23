// Small animated illustrations for the project pages, drawn at 96x72 and
// scaled up with hard pixels. Swap for real captures when they exist.

import type { Project } from "../content";

export const SPRITE_W = 96;
export const SPRITE_H = 72;

type Ctx = CanvasRenderingContext2D;

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

function rects(c: Ctx, color: string, list: number[][]) {
  c.fillStyle = color;
  for (const [x, y, w, h] of list) c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

const ARROW = ["1", "11", "111", "1111", "11111", "111111", "1111", "1 11", "  11"];

function cursor(c: Ctx, x: number, y: number) {
  for (const [ox, oy, color] of [
    [-1, 0, "#111"],
    [1, 0, "#111"],
    [0, -1, "#111"],
    [0, 1, "#111"],
    [0, 0, "#fff"],
  ] as [number, number, string][]) {
    c.fillStyle = color;
    ARROW.forEach((row, j) => {
      for (let i = 0; i < row.length; i++)
        if (row[i] === "1") c.fillRect(Math.round(x) + i + ox, Math.round(y) + j + oy, 1, 1);
    });
  }
}

/** A cursor travelling to the next thing to click. */
function lighthouse(c: Ctx, t: number) {
  rects(c, "#1f5c5a", [[0, 0, 96, 72]]);
  rects(c, "#184a49", [[0, 0, 96, 20], [0, 40, 96, 8]]);
  rects(c, "#c9c5ba", [[8, 8, 62, 46], [0, 64, 96, 8]]);
  rects(c, "#3a3f58", [[9, 9, 60, 6]]);
  rects(c, "#efece2", [[11, 18, 38, 33]]);
  rects(c, "#a5a196", [[13, 21, 26, 2], [13, 26, 32, 2], [13, 31, 20, 2], [13, 36, 29, 2]]);

  const stops = [[53, 20], [53, 31], [53, 42]];
  const p = (t / 1.6) % 3;
  const i = Math.floor(p);
  const f = ease(clamp((p - i) * 1.8));
  const from = stops[(i + 2) % 3];
  const to = stops[i];
  stops.forEach(([x, y], j) => {
    const on = j === i && f > 0.95;
    rects(c, on ? "#f2b84b" : "#8d8a80", [[x, y, 14, 7]]);
    rects(c, on ? "#7a4f0a" : "#dedbd0", [[x + 3, y + 3, 8, 1]]);
  });
  const x = from[0] + (to[0] - from[0]) * f + 8 + Math.sin(f * Math.PI) * 12;
  const y = from[1] + (to[1] - from[1]) * f + 4;
  cursor(c, x, y);
}

/** A harvest plan that reshuffles when the rain arrives. */
function tunas(c: Ctx, t: number) {
  const p = (t / 5) % 1;
  const rain = p > 0.4;
  rects(c, "#e9e0c8", [[0, 0, 96, 72]]);
  rects(c, "#f7f2e2", [[4, 6, 38, 14]]);
  rects(c, "#9d957c", [[7, 10, 28, 2], [7, 14, 20, 2]]);
  if (p > 0.45) {
    rects(c, "#5c8f4e", [[10, 25, 34, 14]]);
    rects(c, "#dcebc9", [[13, 29, 26, 2], [13, 33, 16, 2]]);
  }
  if (p > 0.6) {
    rects(c, "#f7f2e2", [[4, 44, 38, 20]]);
    rects(c, "#9d957c", [[7, 48, 24, 2]]);
    rects(c, p > 0.82 ? "#5c8f4e" : "#c9c0a4", [[7, 54, 16, 7]]);
  }
  rects(c, rain ? "#76838c" : "#a9cbd0", [[50, 0, 46, 28]]);
  if (rain) {
    rects(c, "#4c565e", [[58, 6, 26, 7], [63, 3, 14, 4]]);
    c.fillStyle = "#c4d4da";
    for (let i = 0; i < 9; i++) c.fillRect(57 + i * 3, 14 + ((i * 5 + Math.floor(t * 22)) % 13), 1, 3);
  } else {
    rects(c, "#f0b440", [[68, 7, 9, 9], [70, 5, 5, 13], [66, 9, 13, 5]]);
  }
  rects(c, "#7b5437", [[50, 28, 46, 44]]);
  rects(c, "#68452c", [[50, 38, 46, 2], [50, 50, 46, 2], [50, 62, 46, 2]]);
  const shift = ease(clamp((p - 0.6) * 6));
  [0, 1, 2].forEach((row) => {
    const cols = row === 0 ? 5 - Math.round(shift * 3) : row === 2 ? 2 + Math.round(shift * 3) : 4;
    for (let i = 0; i < cols; i++) {
      const x = 54 + i * 8;
      const y = 31 + row * 12;
      rects(c, "#6fae52", [[x, y - 1, 1, 4], [x + 2, y - 2, 1, 5], [x + 4, y - 1, 1, 4]]);
      rects(c, "#b4486c", [[x, y + 3, 5, 3], [x + 1, y + 6, 3, 1]]);
    }
  });
}

/** An open photobook with a page turning. */
function omori(c: Ctx, t: number) {
  rects(c, "#f3f1ee", [[0, 0, 96, 72]]);
  rects(c, "#dcd7e2", [[8, 58, 80, 5]]);
  rects(c, "#4b3d63", [[9, 13, 78, 45]]);
  rects(c, "#fffdf6", [[12, 11, 35, 44], [49, 11, 35, 44]]);
  rects(c, "#d8d2c4", [[46, 11, 4, 44]]);
  const photo = (x: number, y: number, w: number, sky: string, hill: string) => {
    if (w < 2) return;
    rects(c, sky, [[x, y, w, 14]]);
    rects(c, hill, [[x, y + 9, w, 5], [x + w * 0.4, y + 6, w * 0.4, 3]]);
  };
  photo(16, 15, 27, "#f2a7b5", "#7a5fa0");
  photo(16, 34, 27, "#9fd3e0", "#4f9a74");
  photo(53, 15, 27, "#f6d47c", "#d3705b");
  photo(53, 34, 27, "#b7a6e0", "#4b3d63");

  const p = (t / 2.6) % 1;
  const a = ease(clamp(p * 1.5));
  if (a > 0 && a < 1) {
    const s = Math.cos(a * Math.PI);
    const w = Math.abs(s) * 35;
    const lift = Math.sin(a * Math.PI) * 7;
    for (let i = 0; i < w; i++) {
      const x = s > 0 ? 48 + i : 47 - i;
      const y = 11 - (i / 35) * lift;
      rects(c, s > 0 ? "#fffdf6" : "#ece6da", [[x, y, 1, 44]]);
      const u = i / Math.max(w, 1);
      if (u > 0.12 && u < 0.88) {
        rects(c, s > 0 ? "#f6d47c" : "#9fd3e0", [[x, y + 4, 1, 14]]);
        rects(c, s > 0 ? "#b7a6e0" : "#f2a7b5", [[x, y + 23, 1, 14]]);
      }
    }
  }
}

const draw: Record<Project["slug"], (c: Ctx, t: number) => void> = {
  lighthouse,
  tunas,
  "omori-web": omori,
};

export function drawSprite(c: Ctx, slug: Project["slug"], t: number) {
  draw[slug](c, t);
}

/** An empty photo frame, until there is a real picture. */
export function drawPhoto(c: Ctx, x: number, y: number, w: number, h: number) {
  c.fillStyle = "#343436";
  c.fillRect(x, y, w, h);
  const s = w / 48;
  const px = (list: number[][]) => {
    for (const [a, b, d, e] of list) c.fillRect(x + a * s, y + b * s, d * s, e * s);
  };
  c.fillStyle = "#77757a";
  px([[15, 5, 18, 1], [15, 18, 18, 1], [15, 5, 1, 14], [32, 5, 1, 14]]);
  px([[27, 8, 3, 3], [20, 10, 2, 1], [19, 11, 4, 1], [18, 12, 6, 1], [17, 13, 14, 1], [17, 14, 14, 3], [26, 12, 3, 1]]);
}
