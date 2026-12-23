// Calvin's cat: long blue-grey fur, a plume of a tail and a bell. Fast asleep.

import * as THREE from "three";
import type { Kit } from "./room";

export type Cat = {
  group: THREE.Group;
  /** Breathing, and the odd ear twitch. */
  update(time: number): void;
};

/** `tilt` turns the face up, for when the camera looks down on it. */
export function buildCat({ mesh, mat, texture, keep, speckle, rnd }: Kit, tilt = 0): Cat {
  const furTex = (base: number[]) =>
    texture(32, 32, (c) => {
      speckle(c, 32, 32, base, 26, 0);
      // Short strokes read as long hair once the pixels get big.
      for (let i = 0; i < 46; i++) {
        c.fillStyle = rnd() > 0.5 ? "rgba(255,248,240,0.13)" : "rgba(20,16,22,0.2)";
        c.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 1, 3 + rnd() * 5);
      }
    });
  const fur = mat(0xffffff, furTex([142, 134, 133]));
  const pale = mat(0xffffff, furTex([166, 157, 154]));
  const coat = mat(0xffffff, furTex([112, 105, 107]));
  const dark = mat(0xffffff, furTex([92, 86, 90]));

  /** Pushes vertices in and out so a smooth shape looks unbrushed. */
  const shag = <T extends THREE.BufferGeometry>(g: T, amount: number) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      // Keyed on position, so vertices shared between faces stay together.
      const n = Math.sin(Math.round(x * 90) * 12.9 + Math.round(y * 90) * 78.2 + Math.round(z * 90) * 37.7) * 43758.5;
      const k = 1 + (n - Math.floor(n) - 0.5) * amount;
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    return g;
  };
  /** A lock of hair from `at`, pointing along `to`. */
  const tuft = (parent: THREE.Object3D, m: THREE.Material, at: number[], to: number[], length: number, width: number) => {
    const g = new THREE.ConeGeometry(width, length, 4);
    g.translate(0, length / 2, 0);
    const o = mesh(g, m, parent, false);
    o.position.fromArray(at);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().fromArray(to).normalize());
  };

  const group = new THREE.Group();

  // Curled up with its face towards +z: back behind, haunch on the right, tail
  // wrapped round the front as a pillow.
  const body = new THREE.Group();
  group.add(body);
  const lump = (r: number, at: number[], scale: number[], m = coat, detail = 2, rough = 0.13) => {
    const o = mesh(shag(new THREE.IcosahedronGeometry(r, detail), rough), m, body);
    o.position.fromArray(at);
    o.scale.fromArray(scale);
    return o;
  };
  lump(0.36, [0.02, 0.19, -0.06], [1.16, 0.66, 0.96]);
  lump(0.22, [0.25, 0.17, 0.12], [0.95, 0.86, 1.05]);
  lump(0.2, [-0.26, 0.17, 0.02], [0.95, 0.84, 1.05]);
  // Loose hair along the back and flank
  for (let i = 0; i < 16; i++) {
    const a = (i / 15 - 0.5) * 2.7;
    const high = i % 2 ? 0.3 : 0.2;
    tuft(
      body,
      i % 3 ? coat : fur,
      [Math.sin(a) * 0.33, high, -0.04 + Math.cos(a) * 0.2],
      [Math.sin(a), -0.75, Math.cos(a) * 0.8],
      0.11 + rnd() * 0.05,
      0.06,
    );
  }

  // Tail: a chain of shaggy clumps from the right hip round to the chin
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.44, 0.09, -0.02),
    new THREE.Vector3(0.42, 0.085, 0.24),
    new THREE.Vector3(0.2, 0.08, 0.4),
    new THREE.Vector3(-0.06, 0.075, 0.43),
    new THREE.Vector3(-0.3, 0.07, 0.36),
  ]);
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const clump = mesh(shag(new THREE.IcosahedronGeometry(0.062 + Math.sin(t * 2.6) * 0.03, 1), 0.3), i > 7 ? fur : dark, group);
    clump.position.copy(curve.getPoint(t));
  }

  // Head, resting on the tail and tipped to one side
  const head = new THREE.Group();
  head.position.set(-0.12, 0.27, 0.3);
  head.rotation.set(0.04 - tilt, 0.1, 0.17);
  head.scale.setScalar(1.24);
  group.add(head);
  mesh(shag(new THREE.IcosahedronGeometry(0.175, 2), 0.05), fur, head).scale.set(1.24, 0.92, 0.95);
  const ears = [-1, 1].map((x) => {
    const ear = new THREE.Group();
    ear.position.set(x * 0.122, 0.112, -0.02);
    ear.rotation.set(-0.15, x * 0.3, -x * 0.36);
    const outer = mesh(new THREE.ConeGeometry(0.08, 0.19, 4), coat, ear);
    outer.scale.z = 0.6;
    outer.position.y = 0.05;
    const inner = mesh(new THREE.ConeGeometry(0.05, 0.13, 4), mat(0xb98c8a), ear, false);
    inner.scale.z = 0.4;
    inner.position.set(0, 0.036, 0.032);
    head.add(ear);
    for (const [y, l] of [[-0.01, 0.08], [-0.06, 0.1], [-0.1, 0.085]])
      tuft(head, fur, [x * 0.16, y, 0.02], [x, -0.6, 0.1], l, 0.04);
    return ear;
  });
  for (const x of [-1, 1]) {
    const puff = mesh(new THREE.IcosahedronGeometry(0.05, 1), pale, head, false);
    puff.scale.set(1.05, 0.76, 0.8);
    puff.position.set(x * 0.036, -0.066, 0.15);
  }
  const nose = mesh(new THREE.ConeGeometry(0.03, 0.034, 3), mat(0x2b2529), head, false);
  nose.rotation.set(Math.PI, Math.PI, 0);
  nose.position.set(0, -0.032, 0.187);

  // Closed eyes: two soft downward curves
  const lidTex = texture(12, 8, (c) => {
    c.fillStyle = "#17131a";
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 4], [5, 5], [6, 5], [7, 4], [8, 4], [9, 3], [10, 2], [11, 1]].forEach(([x, y]) =>
      c.fillRect(x, y, 1, 3),
    );
  });
  const lidMat = keep(new THREE.MeshBasicMaterial({ map: lidTex, alphaTest: 0.5 }));
  for (const x of [-1, 1]) {
    const lid = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.108, 0.075)), lidMat);
    lid.position.set(x * 0.086, 0.012, 0.176);
    lid.rotation.set(-0.05, x * 0.36, 0);
    head.add(lid);
  }

  const bell = mesh(new THREE.IcosahedronGeometry(0.03, 1), mat(0x4b4a52), group, false);
  bell.position.set(0.12, 0.175, 0.4);
  mesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), mat(0xe08a94), group, false).position.set(0.112, 0.21, 0.385);

  return {
    group,
    update(time) {
      const breath = Math.sin(time * 1.5);
      body.scale.set(1 + breath * 0.008, 1 + breath * 0.035, 1 + breath * 0.008);
      head.position.y = 0.27 + breath * 0.004;
      const beat = time % 7.4;
      ears[1].rotation.x = -0.15 - (beat < 0.3 ? Math.sin((beat / 0.3) * Math.PI * 2) * 0.35 : 0);
    },
  };
}
