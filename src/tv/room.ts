// The room and everything in it, built from code: no model files to load.

import * as THREE from "three";
import { buildCat, type Cat } from "./cat";
import type { Layout } from "./screen";

export type ButtonId = "menu" | "sound" | "prev" | "next" | "power";
type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

export type Room = {
  scene: THREE.Scene;
  tv: THREE.Group;
  glass: THREE.Mesh;
  buttons: THREE.Mesh[];
  led: THREE.MeshBasicMaterial;
  /** Everything lit by the picture; intensity follows the tube. */
  lights: { light: THREE.Light; base: number }[];
  tvSize: { w: number; h: number; cy: number };
  cat: Cat;
  /** Moves the steam over the coffee. */
  drift(time: number, lit: number): void;
  dispose(): void;
};

/** Helpers for making things out of code, shared with the cat. */
export type Kit = {
  mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, cast?: boolean): THREE.Mesh;
  mat(color: number, map?: THREE.Texture | null): THREE.MeshLambertMaterial;
  texture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void, repeat?: number): THREE.Texture;
  speckle(c: CanvasRenderingContext2D, w: number, h: number, base: number[], spread: number, big?: number): void;
  keep<T extends { dispose(): void }>(x: T): T;
  rnd(): number;
};

/** Snap vertices to a coarse grid, the way early 3D consoles did. */
function retro(material: THREE.MeshLambertMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      gl_Position.xy = floor(gl_Position.xy / gl_Position.w * 200.0 + 0.5) / 200.0 * gl_Position.w;`,
    );
  };
  return material;
}

export function buildRoom(layout: Layout, makeCanvas: MakeCanvas): Room {
  const scene = new THREE.Scene();
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (trash.push(x), x);

  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const texture = (w: number, h: number, paint: (c: CanvasRenderingContext2D) => void, repeat = 1) => {
    const canvas = makeCanvas(w, h);
    paint(canvas.getContext("2d")!);
    const t = keep(new THREE.CanvasTexture(canvas));
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    return t;
  };
  const speckle = (c: CanvasRenderingContext2D, w: number, h: number, base: number[], spread: number, big = 0) => {
    c.fillStyle = `rgb(${base})`;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < big; i++) {
      const d = (rnd() - 0.5) * spread * 1.6;
      c.fillStyle = `rgba(${base.map((v) => Math.round(v + d))},0.5)`;
      c.fillRect(rnd() * w - 8, rnd() * h - 4, 6 + rnd() * 26, 3 + rnd() * 12);
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const d = (rnd() - 0.5) * spread;
        c.fillStyle = `rgba(${base.map((v) => Math.round(v + d))},0.55)`;
        c.fillRect(x, y, 1, 1);
      }
  };

  const mat = (color: number, map: THREE.Texture | null = null) =>
    keep(retro(new THREE.MeshLambertMaterial({ color, map, flatShading: true })));
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, cast = true) => {
    const o = new THREE.Mesh(keep(g), m);
    o.castShadow = cast;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  };

  // Shell
  const wallTex = texture(128, 128, (c) => speckle(c, 128, 128, [150, 138, 140], 26, 46), 3);
  const floorTex = texture(
    128,
    128,
    (c) => {
      speckle(c, 128, 128, [112, 96, 88], 24, 24);
      for (let i = 0; i < 8; i++) {
        c.fillStyle = "rgba(30,22,22,0.75)";
        c.fillRect(i * 16, 0, 1, 128);
        c.fillRect(i * 16, Math.floor(rnd() * 128), 16, 1);
        c.fillStyle = `rgba(${rnd() > 0.5 ? "255,230,200" : "20,10,20"},0.07)`;
        c.fillRect(i * 16, 0, 16, 128);
      }
    },
    4,
  );
  const wall = mat(0xffffff, wallTex);
  const floor = mesh(new THREE.PlaneGeometry(16, 16), mat(0xffffff, floorTex), scene, false);
  floor.rotation.x = -Math.PI / 2;
  const back = mesh(new THREE.PlaneGeometry(16, 9), wall, scene, false);
  back.position.set(0, 4.5, -2.3);
  const side = mesh(new THREE.PlaneGeometry(16, 9), wall, scene, false);
  side.position.set(-4.6, 4.5, 4);
  side.rotation.y = Math.PI / 2;
  const trim = mat(0x8a7f80);
  mesh(new THREE.BoxGeometry(16, 0.24, 0.08), trim, scene, false).position.set(0, 0.12, -2.27);
  mesh(new THREE.BoxGeometry(0.08, 0.24, 16), trim, scene, false).position.set(-4.57, 0.12, 4);

  // Low table
  const wood = mat(
    0xffffff,
    texture(64, 32, (c) => {
      speckle(c, 64, 32, [92, 66, 52], 18, 0);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = "rgba(35,20,16,0.4)";
        c.fillRect(rnd() * 40, Math.floor(rnd() * 32), 14 + rnd() * 40, 1);
      }
    }),
  );
  const tableTop = 0.72;
  const tableW = layout.sw + 2.6;
  mesh(new THREE.BoxGeometry(tableW, 0.12, 2), wood, scene).position.set(0, tableTop - 0.06, -0.55);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      mesh(new THREE.BoxGeometry(0.13, tableTop - 0.12, 0.13), wood, scene).position.set(
        x * (tableW / 2 - 0.14),
        (tableTop - 0.12) / 2,
        -0.55 + z * 0.82,
      );

  // Television
  const { sw, sh } = layout;
  const sideM = 0.27;
  const topM = 0.25;
  const chin = 0.6;
  const w = sw + sideM * 2;
  const h = sh + topM + chin;
  const cy = (topM - chin) / 2;
  const tv = new THREE.Group();
  tv.position.set(0, tableTop + 0.07 + chin + sh / 2, -0.2);
  tv.rotation.y = layout.name === "tall" ? -0.1 : -0.2;
  scene.add(tv);

  const plastic = mat(
    0xffffff,
    texture(
      64,
      64,
      (c) => {
        speckle(c, 64, 64, [78, 76, 80], 12, 5);
        c.fillStyle = "rgba(190,188,190,0.28)";
        for (let i = 0; i < 5; i++) c.fillRect(rnd() * 60, rnd() * 60, 1 + rnd() * 8, 1);
      },
      0.8,
    ),
  );
  const darkPlastic = mat(0x2c2b2f);

  const outline = new THREE.Shape();
  const r = 0.09;
  const x0 = -w / 2;
  const x1 = w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  outline.moveTo(x0 + r, y0);
  outline.lineTo(x1 - r, y0);
  outline.lineTo(x1, y0 + r);
  outline.lineTo(x1, y1 - r);
  // The top edge crowns slightly, like the real thing.
  outline.lineTo(x1 - r, y1);
  outline.lineTo(0, y1 + 0.045);
  outline.lineTo(x0 + r, y1);
  outline.lineTo(x0, y1 - r);
  outline.lineTo(x0, y0 + r);
  const lip = 0.1;
  const hx = sw / 2 + lip;
  const hy = sh / 2 + lip;
  const hole = new THREE.Path();
  hole.moveTo(-hx, -hy);
  hole.lineTo(-hx, hy);
  hole.lineTo(hx, hy);
  hole.lineTo(hx, -hy);
  outline.holes.push(hole);
  const front = 0.16;
  const frame = new THREE.ExtrudeGeometry(outline, {
    depth: 0.5,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelOffset: -0.03,
    bevelSegments: 1,
  });
  frame.translate(0, 0, front - 0.535);
  mesh(frame, plastic, tv);

  // Sloped inner bezel down to the glass
  const ix = sw / 2 - 0.02;
  const iy = sh / 2 - 0.02;
  const zo = front;
  const zi = -0.05;
  const O = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
  const I = [[-ix, -iy], [ix, -iy], [ix, iy], [-ix, iy]];
  const pos: number[] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const [a, b, c2, d] = [[...O[i], zo], [...O[j], zo], [...I[j], zi], [...I[i], zi]];
    pos.push(...a, ...b, ...c2, ...a, ...c2, ...d);
  }
  const funnel = new THREE.BufferGeometry();
  funnel.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  funnel.computeVertexNormals();
  mesh(funnel, darkPlastic, tv, false);

  // Tube housing tapering to the back
  const housing = new THREE.BoxGeometry(w * 0.95, h * 0.94, 1.15);
  const hp = housing.attributes.position;
  for (let i = 0; i < hp.count; i++)
    if (hp.getZ(i) < 0) hp.setXYZ(i, hp.getX(i) * 0.64, hp.getY(i) * 0.66 - h * 0.08, hp.getZ(i));
  housing.computeVertexNormals();
  mesh(housing, plastic, tv).position.set(0, cy, front - 0.535 - 0.56);
  mesh(new THREE.BoxGeometry(w * 0.92, 0.09, 1), darkPlastic, tv).position.set(0, y0 - 0.03, -0.42);

  const glassGeo = new THREE.PlaneGeometry(sw + 0.03, sh + 0.03, 14, 12);
  const gp = glassGeo.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const u = (gp.getX(i) / sw) * 2;
    const v = (gp.getY(i) / sh) * 2;
    gp.setZ(i, -0.12 + 0.09 * (1 - (u * u + v * v) / 2));
  }
  // Writes alpha 0 so the compositor knows where to show the picture.
  const maskMat = keep(
    new THREE.ShaderMaterial({
      vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `void main() { gl_FragColor = vec4(0.0); }`,
      blending: THREE.NoBlending,
    }),
  );
  const glass = new THREE.Mesh(keep(glassGeo), maskMat);
  tv.add(glass);

  // Controls
  const s = Math.min(1, sw / 2);
  const panelY = -sh / 2 - lip - (chin - lip) / 2 + 0.02;
  const panelW = 1.62 * s;
  const panelH = 0.3;
  const panelX = 0.2 * s;
  const buttonX = { menu: -0.18, sound: 0.04, prev: 0.26, next: 0.45, power: 0.69 };
  const panelTex = texture(256, 48, (c) => {
    c.fillStyle = "#2f2e32";
    c.fillRect(0, 0, 256, 48);
    c.fillStyle = "#161518";
    c.fillRect(0, 0, 256, 2);
    c.fillRect(0, 0, 2, 48);
    c.fillStyle = "#e8e6e2";
    c.font = "italic 800 18px sans-serif";
    if (layout.name !== "tall") c.fillText("CALVIN", 9, 31, 72);
  });
  panelTex.minFilter = THREE.LinearFilter;
  const panel = mesh(new THREE.PlaneGeometry(panelW, panelH), mat(0xffffff, panelTex), tv, false);
  panel.position.set(panelX, panelY, front + 0.004);

  const keycap = mat(0x55545a);
  // 7x7 icons survive the low resolution; words would not.
  const icons: Record<ButtonId, string[]> = {
    menu: ["1111111", "", "", "1111111", "", "", "1111111"],
    sound: ["   1", "  11  1", "1111 1 1", "1111   1", "1111 1 1", "  11  1", "   1"],
    prev: ["     11", "   1111", " 111111", "1111111", " 111111", "   1111", "     11"],
    next: ["11", "1111", "111111", "1111111", "111111", "1111", "11"],
    power: ["   1", " 1 1 1", "1  1  1", "1     1", "1     1", " 1   1", "  111"],
  };
  const buttons = (Object.entries(buttonX) as [ButtonId, number][]).map(([id, x]) => {
    const face = texture(24, 24, (c) => {
      c.fillStyle = "#4c4b51";
      c.fillRect(0, 0, 24, 24);
      c.fillStyle = "#f1efe9";
      icons[id].forEach((row, j) => {
        for (let i = 0; i < row.length; i++) if (row[i] === "1") c.fillRect(5 + i * 2, 5 + j * 2, 2, 2);
      });
    });
    const b = mesh(new THREE.BoxGeometry(0.17 * s, 0.17 * s, 0.06), mat(0xffffff, face), tv, false);
    b.position.set(panelX + x * s, panelY, front + 0.025);
    b.userData.id = id;
    b.userData.z = b.position.z;
    return b;
  });
  const led = keep(new THREE.MeshBasicMaterial({ color: 0x300505 }));
  const lamp = new THREE.Mesh(keep(new THREE.BoxGeometry(0.045, 0.045, 0.03)), led);
  lamp.position.set(panelX + 0.572 * s, panelY, front + 0.02);
  tv.add(lamp);
  const knob = mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.09, 9), darkPlastic, tv, false);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(-sw / 2 + 0.02, panelY, front + 0.045);
  mesh(new THREE.BoxGeometry(0.02, 0.09, 0.02), keycap, tv, false).position.set(-sw / 2 + 0.04, panelY + 0.04, front + 0.095);

  // Power cable to a wall outlet
  const outletX = -w / 2 - 1;
  mesh(new THREE.BoxGeometry(0.28, 0.34, 0.04), mat(0xb5aca6), scene).position.set(outletX, 0.75, -2.27);
  const cable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(outletX, 0.72, -2.2),
    new THREE.Vector3(outletX + 0.05, 0.35, -2.02),
    new THREE.Vector3(outletX + 0.3, 0.05, -1.85),
    new THREE.Vector3(outletX + 0.75, 0.04, -1.9),
    new THREE.Vector3(outletX + 1.05, 0.4, -1.85),
    new THREE.Vector3(outletX + 1.35, 1.1, -1.5),
  ]);
  mesh(new THREE.TubeGeometry(cable, 18, 0.025, 4), darkPlastic, scene);

  // Hot coffee
  const mug = new THREE.Group();
  const glaze = mat(0xd9d0c1);
  mesh(new THREE.CylinderGeometry(0.125, 0.11, 0.25, 9), glaze, mug).position.y = 0.125;
  mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.03, 9), mat(0xa8462f), mug, false).position.y = 0.2;
  mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.012, 9), mat(0x3a1d10), mug, false).position.y = 0.25;
  const handle = mesh(new THREE.TorusGeometry(0.075, 0.021, 4, 8), glaze, mug);
  handle.position.set(0.14, 0.125, 0);
  mug.position.set(tableW / 2 - 0.6, tableTop, 0.12);
  mug.rotation.y = -0.35;
  scene.add(mug);
  const puffTex = texture(12, 12, (c) => {
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 12; x++) {
        const d = Math.hypot(x - 5.5, y - 5.5) / 6;
        c.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - d) * 0.9})`;
        c.fillRect(x, y, 1, 1);
      }
  });
  const steam = Array.from({ length: 6 }, () => {
    const m = keep(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false }));
    const puff = new THREE.Sprite(m);
    scene.add(puff);
    return puff;
  });
  const drift = (time: number, lit: number) =>
    steam.forEach((puff, i) => {
      const t = (time * 0.24 + i / steam.length) % 1;
      const sway = Math.sin(t * 5 + time * 0.7 + i * 0.4) * 0.05 * t;
      puff.position.set(mug.position.x + sway, tableTop + 0.28 + t * 0.55, mug.position.z);
      puff.scale.set(0.1 + t * 0.13, 0.15 + t * 0.17, 1);
      puff.material.opacity = Math.sin(t * Math.PI) * 0.34 * Math.min(1, lit);
    });

  // The cat naps by the warm TV, or on the floor in front of it on a phone,
  // where the end of the table is out of view.
  const cat = buildCat({ mesh, mat, texture, keep, speckle, rnd }, layout.name === "tall" ? 0.42 : 0.12);
  if (layout.name === "tall") {
    cat.group.position.set(-0.42, 0, 0.98);
    cat.group.scale.setScalar(1.15);
    cat.group.rotation.y = 0.25;
  } else {
    cat.group.position.set(-1.78, tableTop, 0);
    cat.group.scale.setScalar(0.98);
    cat.group.rotation.y = 0.3;
  }
  scene.add(cat.group);

  // The picture is the only lamp in the room. The spot lights the set and the
  // wall behind it; the point light spills onto the floor in front.
  scene.add(new THREE.AmbientLight(0x8a7fa8, 0.05));
  const spot = new THREE.SpotLight(0xfff1e2, 1, 16, 0.42, 1, 1.3);
  spot.position.set(2.1, 3.7, 5.4);
  spot.target.position.set(-0.35, 1.25, -0.6);
  spot.castShadow = true;
  spot.shadow.mapSize.set(512, 512);
  spot.shadow.bias = -0.002;
  spot.shadow.normalBias = 0.03;
  scene.add(spot, spot.target);
  const spill = new THREE.PointLight(0xe9ecff, 1, 9, 1.6);
  tv.add(spill);
  spill.position.set(0, -0.1, 1.15);

  return {
    scene,
    tv,
    glass,
    buttons,
    led,
    lights: [
      { light: spot, base: 34 },
      { light: spill, base: 4.2 },
    ],
    tvSize: { w, h, cy },
    cat,
    drift,
    dispose: () => trash.forEach((x) => x.dispose()),
  };
}
