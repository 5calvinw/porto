// Draws what is on the TV: a 2D canvas that becomes the screen texture.
// Coordinates are logical pixels; `u` scales type down on small layouts.

import { achievements, channelOf, channels, experience, log, me, parentOf, pathOf, projects } from "../content";
import type { Achievement, Photo } from "../content";
import { drawPhoto, drawSprite, SPRITE_H, SPRITE_W } from "./sprites";

export type Layout = {
  name: "wide" | "short" | "tall";
  /** Glass size in world units. */
  sw: number;
  sh: number;
  /** Logical canvas size. */
  w: number;
  h: number;
  u: number;
  /** Texture pixels per logical pixel. */
  scale: number;
};

export const layouts: Record<Layout["name"], Layout> = {
  wide: { name: "wide", sw: 2, sh: 1.5, w: 1024, h: 768, u: 1, scale: 1.375 },
  short: { name: "short", sw: 2, sh: 1.5, w: 720, h: 540, u: 0.72, scale: 1.75 },
  tall: { name: "tall", sw: 1.66, sh: 2.02, w: 480, h: 584, u: 0.66, scale: 2.2 },
};

export function pickLayout(width: number, height: number): Layout {
  if (width / height < 0.85) return layouts.tall;
  return height < 520 ? layouts.short : layouts.wide;
}

/** CSS font families: pixel lettering for titles and labels, a clean face for reading. */
export type Fonts = { title: string; text: string };

export type LoadImage = (src: string) => Promise<CanvasImageSource>;

export type Region = { x: number; y: number; w: number; h: number; href: string; fixed?: boolean };

const C = {
  bg: "#1f1f20",
  text: "#f4f3ef",
  soft: "#b9b7b2",
  line: "#4a4a4b",
  osd: "#7dffa8",
  gold: "#ffc65c",
  goldInk: "#6b4300",
  bronze: "#e08d4f",
  bronzeInk: "#7a3a10",
  ink: "#19191a",
};

function rankColor(rank: Achievement["rank"], on = false) {
  if (rank === "2nd") return on ? C.ink : C.text;
  if (rank === "3rd") return on ? C.bronzeInk : C.bronze;
  return on ? C.goldInk : C.gold;
}

type TextOptions = {
  x?: number;
  w?: number;
  size?: number;
  weight?: number;
  color?: string;
  lead?: number;
};

export class Screen {
  readonly canvas: HTMLCanvasElement;
  regions: Region[] = [];
  path = "/";
  selected: string | null = null;
  scroll = 0;
  maxScroll = 0;

  private c: CanvasRenderingContext2D;
  private sprite: HTMLCanvasElement;
  private spriteCtx: CanvasRenderingContext2D;
  private images = new Map<string, CanvasImageSource | null>();
  private y = 0;
  private t = 0;
  private m: number;
  /** Where body text starts; moves in for the second column. */
  private left: number;
  private top: number;
  private bottom: number;

  constructor(
    readonly layout: Layout,
    private fonts: Fonts,
    createCanvas: (w: number, h: number) => HTMLCanvasElement,
    private loadImage: LoadImage,
    private changed: () => void,
  ) {
    const { w, h, u, scale } = layout;
    this.canvas = createCanvas(Math.round(w * scale), Math.round(h * scale));
    this.c = this.canvas.getContext("2d")!;
    this.sprite = createCanvas(SPRITE_W, SPRITE_H);
    this.spriteCtx = this.sprite.getContext("2d")!;
    this.m = Math.round(w * 0.085);
    this.left = this.m;
    this.top = Math.round(134 * u);
    this.bottom = h - Math.round(46 * u);
  }

  /** Menus move a highlight with the arrow keys; everything else scrolls. */
  get isList() {
    return this.path === "/" || this.path === "/projects" || this.path === "/achievements";
  }

  get isAnimated() {
    return this.path.startsWith("/projects/");
  }

  setPath(path: string, from?: string) {
    this.path = path;
    this.scroll = 0;
    this.selected = null;
    this.draw(this.t);
    if (this.isList) {
      const cameFrom = this.regions.find((r) => !r.fixed && r.href === from);
      this.selected = (cameFrom ?? this.regions.find((r) => !r.fixed))?.href ?? null;
      this.reveal();
    }
  }

  select(step: number) {
    const list = this.regions.filter((r) => !r.fixed);
    if (!list.length) return;
    const i = list.findIndex((r) => r.href === this.selected);
    this.selected = list[i < 0 ? 0 : (i + step + list.length) % list.length].href;
    this.reveal();
  }

  /** Scrolls so the selected region is visible. */
  reveal() {
    const list = this.regions.filter((x) => !x.fixed);
    const r = list.find((x) => x.href === this.selected);
    if (!r) return;
    // The first row brings the page title back with it.
    if (this.isList && r === list[0]) return void this.scrollBy(-this.scroll);
    const pad = 12;
    if (r.y < this.top + pad) this.scrollBy(r.y - this.top - pad);
    else if (r.y + r.h > this.bottom - pad) this.scrollBy(r.y + r.h - this.bottom + pad);
  }

  scrollBy(d: number) {
    const before = this.scroll;
    this.scroll = Math.min(this.maxScroll, Math.max(0, this.scroll + d));
    return this.scroll !== before;
  }

  hit(x: number, y: number) {
    // Later regions sit on top, and scrolled content is clipped to the body.
    return this.regions.findLast(
      (r) =>
        x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h && (r.fixed || (y > this.top - 8 && y < this.bottom)),
    );
  }

  draw(t: number) {
    this.t = t;
    const { c, layout, m } = this;
    const { w, h, u, scale } = layout;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.fillStyle = C.bg;
    c.fillRect(0, 0, w, h);
    c.textBaseline = "alphabetic";
    this.regions = [];

    const channel = channelOf(this.path);
    const home = channel === 0;
    const project = projects.find((p) => this.path === `/projects/${p.slug}`);
    const achievement = achievements.find((a) => this.path === `/achievements/${a.slug}`);

    c.save();
    c.beginPath();
    c.rect(0, home ? 0 : this.top - 6 * u, w, home ? h : this.bottom - this.top + 6 * u);
    c.clip();
    this.y = this.top - this.scroll;
    if (home) this.home();
    else if (project) this.project(project);
    else if (achievement) this.achievement(achievement);
    else [this.me, this.experience, this.projects, this.achievements, this.log][channel - 1].call(this);
    c.restore();
    this.maxScroll = home ? 0 : Math.max(0, this.y + this.scroll - this.bottom + 14 * u);

    this.segments(`CH ${String(channel).padStart(3, "0")}`, m, 62 * u, 36 * u);
    if (!home) {
      const { label, href } = parentOf(this.path);
      const size = 28 * u;
      this.setFont(size, 700);
      const tw = c.measureText(label).width;
      const box = { x: w - m - tw - 36 * u, y: 48 * u, w: tw + 36 * u, h: 58 * u };
      const on = this.selected === href;
      c.fillStyle = on ? C.text : C.line;
      c.fillRect(box.x, box.y, box.w, box.h);
      c.fillStyle = on ? C.ink : C.text;
      c.fillText(label, box.x + 18 * u, box.y + 39 * u);
      // Generous hit area: this is the main way back on a phone.
      this.regions.push({ x: box.x - 30 * u, y: 0, w: box.w + m + 30 * u, h: this.top, href, fixed: true });
    }

    if (this.scroll < this.maxScroll - 1) {
      // Fade the cut-off line so it reads as "there is more".
      const fade = c.createLinearGradient(0, this.bottom - 56 * u, 0, this.bottom);
      fade.addColorStop(0, "rgba(31,31,32,0)");
      fade.addColorStop(1, C.bg);
      c.fillStyle = fade;
      c.fillRect(0, this.bottom - 56 * u, w, 57 * u);
    }
    if (this.maxScroll > 0) {
      const track = this.bottom - this.top;
      const size = Math.max(40 * u, (track * track) / (track + this.maxScroll));
      c.fillStyle = C.line;
      c.fillRect(w - m * 0.52, this.top, 5 * u, track);
      c.fillStyle = C.soft;
      c.fillRect(w - m * 0.52, this.top + (track - size) * (this.scroll / this.maxScroll), 5 * u, size);
    }
  }

  // Pages

  private home() {
    const { layout, m, c } = this;
    const { w, u } = layout;
    const tall = layout.name === "tall";
    const width = w - m * 2;
    const name = me.name;
    this.setFont(100, 800);
    const size = Math.min((width / c.measureText(name).width) * 100, 204 * u);
    this.setFont(size, 800);
    this.y = this.top + size * (tall ? 0.8 : 0.74);
    c.fillStyle = C.text;
    c.fillText(name, m - size * 0.05, this.y);
    this.y += tall ? 30 : 40 * u;
    const row = tall ? 60 : 74 * u;
    const type = tall ? 42 : 58 * u;
    channels.forEach((ch, i) => {
      const href = `/${ch.slug}`;
      const on = this.region(m - 14 * u, this.y, width + 28 * u, row, href);
      this.setFont(type, 700);
      c.fillStyle = on ? C.ink : C.text;
      const base = this.y + row / 2 + type * 0.35;
      c.fillText(ch.label, m, base);
      const seg = type * 0.6;
      this.segments(String(i + 1).padStart(3, "0"), w - m - seg * 2.24, base - seg * 1.08, seg, on ? C.ink : C.soft);
      this.y += row;
    });
  }

  private me() {
    const { u } = this.layout;
    const { layout, m } = this;
    const width = layout.w - m * 2;
    const tall = layout.name === "tall";
    const bannerH = (width * me.banner.h) / me.banner.w;
    this.photo(me.banner, m, this.y, width, bannerH);
    this.y += bannerH + 26 * u;
    const pw = tall ? 142 : 262 * u;
    const ph = (pw * me.portrait.h) / me.portrait.w;
    const top = this.y;
    this.photo(me.portrait, layout.w - m - pw, top, pw, ph);
    this.y -= 6 * u;
    this.text(me.bio, { size: tall ? 27 : 31, weight: 600, lead: 1.3, w: width - pw - 28 * u });
    this.y = Math.max(this.y, top + ph);
    this.y += 34 * u;
    this.facts(me.facts);
    this.y += 14 * u;
    for (const l of me.links) this.row(l.label, l.value, l.href);
    this.nextRow(pathOf(2), channels[1].label);
  }

  private experience() {
    const { u } = this.layout;
    this.title("Experience");
    experience.forEach((e) => {
      this.columns(e.when, () => {
        this.text(e.role, { size: 40, weight: 750, lead: 1.15 });
        this.y += 4 * u;
        this.text(e.org, { size: 28, weight: 600, color: C.soft });
        this.y += 8 * u;
        this.text(e.what, { size: 28 });
      });
      this.y += 38 * u;
    });
    this.nextRow(pathOf(3), channels[2].label);
  }

  private projects() {
    const { layout, m, c } = this;
    const { w, u } = layout;
    const tall = layout.name === "tall";
    this.title("Projects");
    const row = tall ? 104 : 138 * u;
    for (const p of projects) {
      const on = this.region(m - 14 * u, this.y, w - m * 2 + 28 * u, row, `/projects/${p.slug}`);
      const size = tall ? 48 : 78 * u;
      this.setFont(size, 800);
      c.fillStyle = on ? C.ink : C.text;
      c.fillText(p.name, m - size * 0.04, this.y + row * 0.53);
      this.setFont(tall ? 16.5 : 28 * u, 600);
      c.fillStyle = on ? C.goldInk : C.gold;
      c.fillText(p.award, m, this.y + row * 0.82);
      this.y += row + 6 * u;
    }
  }

  private project(p: (typeof projects)[number]) {
    const { layout, m, c } = this;
    const { w, u } = layout;
    const tall = layout.name === "tall";
    this.title(p.name, 4);
    this.text(p.award, { size: 28, weight: 650, color: C.gold });
    this.y += 26 * u;

    drawSprite(this.spriteCtx, p.slug, this.t);
    const width = w - m * 2;
    const sw = tall ? width : width * 0.41;
    const sh = (sw * SPRITE_H) / SPRITE_W;
    const start = this.y;
    c.imageSmoothingEnabled = false;
    c.drawImage(this.sprite, tall ? m : w - m - sw, start, sw, sh);
    if (tall) {
      this.y += sh + 26 * u;
      this.text(p.what, { size: 34, weight: 600, lead: 1.28 });
    } else {
      this.text(p.what, { size: 37, weight: 600, lead: 1.28, w: width - sw - 34 * u });
      this.y = Math.max(this.y, start + sh + 8 * u);
    }
    this.y += 30 * u;
    this.facts(p.facts);
    if (p.credit) {
      this.text(p.credit, { size: 24, color: C.soft });
      this.y += 18 * u;
    }
    this.y += 10 * u;
    this.row("Code", "GitHub", p.href);
    const next = projects[(projects.indexOf(p) + 1) % projects.length];
    this.row("Next", next.name, `/projects/${next.slug}`);
  }

  private achievements() {
    const { layout, m, c } = this;
    const { w, u } = layout;
    const tall = layout.name === "tall";
    this.title("Achievements");
    const col = tall ? 62 : 128 * u;
    const pad = tall ? 9 : 11 * u;
    const width = w - m * 2 - col - (tall ? 0 : 150 * u);
    const title = { x: m + col, w: width, size: 29, weight: 600, lead: 1.28 };
    for (const a of achievements) {
      this.setFont(title.size * u, title.weight);
      const lines = this.wrap(a.title, width).length;
      const body = lines * title.size * title.lead * u + (tall ? 25 * 1.4 * u : 0);
      const h = Math.max(body, 38 * u) + pad * 2;
      const start = this.y;
      const on = this.region(m - 14 * u, start, w - m * 2 + 28 * u, h, `/achievements/${a.slug}`);
      const soft = on ? "#55534f" : C.soft;
      this.rank(a.rank, m, start + pad + 34 * u, tall ? 25 : 42 * u, rankColor(a.rank, on));
      this.y = start + pad;
      this.text(a.title, { ...title, color: on ? C.ink : C.text });
      if (tall) this.text(a.when, { x: m + col, size: 25, color: soft });
      else {
        this.setFont(26 * u, 500);
        c.fillStyle = soft;
        c.textAlign = "right";
        c.fillText(a.when, w - m, start + pad + 30 * u);
        c.textAlign = "left";
      }
      this.y = start + h;
    }
    this.nextRow(pathOf(5), channels[4].label);
  }

  private achievement(a: Achievement) {
    const { m } = this;
    const { u } = this.layout;
    this.text(a.title, { size: a.title.length > 40 ? 52 : 76, weight: 800, lead: 1.08 });
    this.y += 14 * u;
    const base = this.y + 28 * u;
    const end = this.rank(a.rank, m, base, 30 * u, rankColor(a.rank), true);
    this.text(a.when, { x: end + 18 * u, size: 28, weight: 550, color: C.soft });
    this.y += 26 * u;

    this.photos(a.photos);
    this.y += 12 * u;
    for (const p of a.story) {
      this.text(p, { size: 32, lead: 1.36 });
      this.y += 16 * u;
    }
    const next = achievements[(achievements.indexOf(a) + 1) % achievements.length];
    this.nextRow(`/achievements/${next.slug}`, next.title.split(",")[0]);
  }

  /** Photos share a row at one height, or stack when that would make them small. */
  private photos(list: Photo[]) {
    const { layout, m, c } = this;
    const { w, u } = layout;
    const width = w - m * 2;
    const gap = 20 * u;
    if (!list.length) {
      const tall = layout.name === "tall";
      const pw = tall ? width : (width - gap) / 2;
      const ph = pw * 0.625;
      for (let i = 0; i < 2; i++) {
        const x = tall ? m : m + i * (pw + gap);
        drawPhoto(c, x, this.y, pw, ph);
        this.setFont(24 * u, 550);
        c.fillStyle = C.soft;
        c.textAlign = "center";
        c.fillText("Photo coming soon", x + pw / 2, this.y + ph * 0.82);
        c.textAlign = "left";
        if (tall || i) this.y += ph + gap;
      }
      return;
    }
    const total = list.reduce((sum, p) => sum + p.w / p.h, 0);
    const shared = (width - gap * (list.length - 1)) / total;
    const row = shared > 280 * u;
    let x = m;
    for (const p of list) {
      const ratio = p.w / p.h;
      // A stacked portrait is capped so it fits on the screen in one piece.
      const h = row ? shared : Math.min(width / ratio, (this.bottom - this.top) * 0.96);
      this.photo(p, x, this.y, h * ratio, h);
      if (row) x += h * ratio + gap;
      else this.y += h + gap;
    }
    if (row) this.y += shared + gap;
  }

  private photo(p: Photo, x: number, y: number, w: number, h: number) {
    const { c } = this;
    const image = this.images.get(p.src);
    if (image) {
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      c.drawImage(image, x, y, w, h);
      return;
    }
    drawPhoto(c, x, y, w, h);
    if (image === null) return;
    // null marks a load in progress, or one that failed: keep the empty frame.
    this.images.set(p.src, null);
    this.loadImage(p.src).then(
      (loaded) => {
        this.images.set(p.src, loaded);
        this.changed();
      },
      () => {},
    );
  }

  /** A place ("1st") or a star, sitting on the baseline. Returns where it ends. */
  private rank(rank: Achievement["rank"], x: number, base: number, size: number, color: string, long = false) {
    const { c } = this;
    c.fillStyle = color;
    if (rank !== "star") {
      const label = long ? `${rank} place` : rank;
      this.setFont(size, 800);
      c.fillText(label, x, base);
      return x + c.measureText(label).width;
    }
    const r = size * 0.5;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const d = i % 2 ? r * 0.45 : r;
      c.lineTo(x + r + Math.cos(a) * d, base - size * 0.36 + Math.sin(a) * d);
    }
    c.fill();
    return x + r * 2;
  }

  private log() {
    const { u } = this.layout;
    this.title("Log");
    for (const l of log) {
      this.columns(l.when, () => this.text(l.what, { size: 32, weight: 600, lead: 1.28 }));
      this.y += 26 * u;
    }
  }

  // Building blocks

  /** Weights from 700 up are titles and labels, set in the pixel face. */
  private setFont(size: number, weight: number) {
    const { c, fonts } = this;
    if (weight >= 700) {
      // It draws small for its size, so scale it to match the text face.
      c.font = `400 ${size * 1.17}px ${fonts.title}`;
      c.letterSpacing = "0px";
      return;
    }
    c.font = `${weight} ${size}px ${fonts.text}`;
    c.letterSpacing = `${(size > 30 * this.layout.u ? -0.035 : -0.005) * size}px`;
  }

  private text(str: string, o: TextOptions = {}) {
    const { c, m, layout } = this;
    const x = o.x ?? this.left;
    const size = (o.size ?? 28) * layout.u;
    const lead = size * (o.lead ?? 1.4);
    this.setFont(size, o.weight ?? 500);
    c.fillStyle = o.color ?? C.text;
    for (const line of this.wrap(str, o.w ?? layout.w - m - x)) {
      if (this.y > -lead && this.y < layout.h + lead) c.fillText(line, x, this.y + size * 0.98);
      this.y += lead;
    }
  }

  /** Breaks text to a width, using the current font. */
  private wrap(str: string, width: number) {
    const lines: string[] = [];
    let line = "";
    for (const word of str.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && this.c.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    return [...lines, line];
  }

  private title(str: string, gap = 26) {
    const { layout, m, c } = this;
    this.setFont(100, 800);
    const size = Math.min(112 * layout.u, ((layout.w - m * 2) / c.measureText(str).width) * 100);
    this.setFont(size, 800);
    c.fillStyle = C.text;
    c.fillText(str, m - size * 0.05, this.y + size * 0.8);
    this.y += size + gap * layout.u;
  }

  /** A label on the left with content beside it, stacked on narrow screens. */
  private columns(label: string, body: () => void) {
    const { layout, m } = this;
    if (layout.name === "tall") {
      this.text(label, { size: 25, color: C.soft, weight: 550 });
      body();
      return;
    }
    const start = this.y;
    const col = 236 * layout.u;
    this.text(label, { size: 26, w: col - 24 * layout.u, color: C.soft, weight: 550 });
    const labelEnd = this.y;
    this.y = start - 4 * layout.u;
    this.left = m + col;
    body();
    this.left = m;
    this.y = Math.max(this.y, labelEnd);
  }

  private facts(rows: [string, string][]) {
    for (const [k, v] of rows) {
      this.columns(k, () => this.text(v, { size: 28 }));
      this.y += 14 * this.layout.u;
    }
  }

  private region(x: number, y: number, w: number, h: number, href: string) {
    this.regions.push({ x, y, w, h, href });
    const on = this.selected === href;
    if (on) {
      this.c.fillStyle = C.text;
      this.c.fillRect(x, y, w, h);
    }
    return on;
  }

  /** A full-width link. */
  private row(label: string, value: string, href: string) {
    const { layout, m, c } = this;
    const { w, u } = layout;
    const h = layout.name === "tall" ? 50 : 66 * u;
    c.fillStyle = C.line;
    c.fillRect(m, this.y, w - m * 2, 2 * u);
    const on = this.region(m - 14 * u, this.y, w - m * 2 + 28 * u, h, href);
    const size = 32 * u;
    const base = this.y + h / 2 + size * 0.36;
    this.setFont(size, 700);
    c.fillStyle = on ? C.ink : C.text;
    c.fillText(label, m, base);
    this.setFont(size, 500);
    c.textAlign = "right";
    c.fillStyle = on ? C.ink : C.soft;
    const room = w - m * 2 - 120 * u;
    let shown = value;
    while (c.measureText(shown).width > room) shown = `${shown.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
    c.fillText(shown, w - m, base);
    c.textAlign = "left";
    this.y += h;
  }

  private nextRow(href: string, label: string) {
    this.y += 20 * this.layout.u;
    this.row("Next", label, href);
  }

  /** Seven-segment text, like the channel readout on an old set. */
  private segments(str: string, x: number, y: number, h: number, color = C.osd) {
    const { c } = this;
    const w = h * 0.54;
    const s = h * 0.13;
    const on: Record<string, string> = {
      "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc", "5": "afgcd",
      "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg", C: "afed", H: "fegbc",
    };
    c.save();
    c.transform(1, 0, -0.1, 1, 0.1 * (y + h), 0);
    c.fillStyle = color;
    const bar = (ax: number, ay: number, horizontal: boolean) => {
      const len = (horizontal ? w : h / 2) - s * 0.35;
      const k = s / 2;
      c.beginPath();
      const p = [[0, 0], [k, -k], [len - k, -k], [len, 0], [len - k, k], [k, k]];
      p.forEach(([a, b], i) => {
        const px = ax + (horizontal ? a + s * 0.17 : b);
        const py = ay + (horizontal ? b : a + s * 0.17);
        if (i) c.lineTo(px, py);
        else c.moveTo(px, py);
      });
      c.fill();
    };
    for (const ch of str) {
      const seg = on[ch] ?? "";
      if (seg.includes("a")) bar(x, y, true);
      if (seg.includes("g")) bar(x, y + h / 2, true);
      if (seg.includes("d")) bar(x, y + h, true);
      if (seg.includes("f")) bar(x, y, false);
      if (seg.includes("b")) bar(x + w, y, false);
      if (seg.includes("e")) bar(x, y + h / 2, false);
      if (seg.includes("c")) bar(x + w, y + h / 2, false);
      x += ch === " " ? w * 0.7 : w + s * 1.9;
    }
    c.restore();
  }
}
