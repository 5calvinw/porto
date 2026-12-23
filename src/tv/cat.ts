// Calvin's cat: long blue-grey fur, amber eyes, a plume of a tail and a bell.

import * as THREE from "three";
import type { Kit } from "./room";

export type Cat = {
  group: THREE.Group;
  /** Seconds since start, how lit the room is, and where to look (radians, relative to the body). */
  update(time: number, lit: number, look: { yaw: number; pitch: number }, dt: number): void;
};

export function buildCat({ mesh, mat, texture, keep, speckle, rnd }: Kit): Cat {
  const furTex = (base: number[]) =>
    texture(32, 32, (c) => {
      speckle(c, 32, 32, base, 26, 0);
      // Short strokes read as long hair once the pixels get big.
      for (let i = 0; i < 46; i++) {
        c.fillStyle = rnd() > 0.5 ? "rgba(255,248,240,0.13)" : "rgba(20,16,22,0.2)";
        c.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 1, 3 + rnd() * 5);
      }
    });
  const fur = mat(0xffffff, furTex([132, 124, 124]));
  const pale = mat(0xffffff, furTex([150, 142, 141]));
  const dark = mat(0xffffff, furTex([96, 89, 91]));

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

  // Sitting, facing +z
  const body = mesh(shag(new THREE.IcosahedronGeometry(0.36, 2), 0.14), fur, group);
  body.scale.set(0.98, 1.02, 1.12);
  body.position.set(0, 0.34, -0.12);
  const chest = mesh(shag(new THREE.IcosahedronGeometry(0.25, 2), 0.16), fur, group);
  chest.scale.set(1, 1.3, 0.9);
  chest.position.set(0, 0.52, 0.08);
  for (const x of [-1, 1]) {
    mesh(shag(new THREE.CylinderGeometry(0.075, 0.07, 0.36, 6), 0.08), fur, group).position.set(x * 0.115, 0.18, 0.24);
    const paw = mesh(new THREE.IcosahedronGeometry(0.085, 1), dark, group);
    paw.scale.set(1, 0.6, 1.25);
    paw.position.set(x * 0.115, 0.045, 0.29);
    const haunch = mesh(shag(new THREE.IcosahedronGeometry(0.2, 1), 0.14), fur, group);
    haunch.scale.set(0.8, 1, 1.15);
    haunch.position.set(x * 0.27, 0.19, -0.08);
  }
  // The ruff: overlapping rows of short hair, fullest at the front
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 9; i++) {
      const a = ((i + (row % 2) * 0.5) / 8 - 0.5) * 2.8;
      const r = 0.15 + row * 0.022;
      tuft(
        group,
        (i + row) % 3 ? fur : pale,
        [Math.sin(a) * r * 1.1, 0.74 - row * 0.075, 0.06 + Math.cos(a) * r],
        [Math.sin(a) * 0.5, -1, Math.cos(a) * 0.42],
        0.15 + rnd() * 0.05,
        0.075,
      );
    }
  const bell = mesh(new THREE.IcosahedronGeometry(0.036, 1), mat(0x4b4a52), group, false);
  bell.position.set(0, 0.6, 0.31);
  mesh(new THREE.BoxGeometry(0.024, 0.024, 0.024), mat(0xe08a94), group, false).position.set(0, 0.642, 0.3);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.86, 0.08);
  group.add(head);
  mesh(shag(new THREE.IcosahedronGeometry(0.225, 2), 0.05), fur, head).scale.set(1.24, 0.97, 0.98);
  for (const x of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(x * 0.155, 0.15, -0.01);
    ear.rotation.set(-0.1, x * 0.3, -x * 0.3);
    const outer = mesh(new THREE.ConeGeometry(0.095, 0.2, 4), fur, ear);
    outer.scale.z = 0.6;
    outer.position.y = 0.07;
    const inner = mesh(new THREE.ConeGeometry(0.056, 0.13, 4), mat(0x9b7f80), ear, false);
    inner.scale.z = 0.4;
    inner.position.set(0, 0.05, 0.04);
    head.add(ear);
    // Cheeks
    for (const [y, l] of [[-0.02, 0.1], [-0.08, 0.13], [-0.13, 0.11]])
      tuft(head, fur, [x * 0.2, y, 0.03], [x, -0.55, 0.1], l, 0.05);
  }
  for (const x of [-1, 1]) {
    const puff = mesh(new THREE.IcosahedronGeometry(0.064, 1), pale, head, false);
    puff.scale.set(1.05, 0.78, 0.8);
    puff.position.set(x * 0.046, -0.082, 0.193);
  }
  const nose = mesh(new THREE.ConeGeometry(0.031, 0.036, 3), mat(0x2b2529), head, false);
  nose.rotation.set(Math.PI, Math.PI, 0);
  nose.position.set(0, -0.038, 0.24);

  // Eyes: mostly pupil, with an amber rim and a glint of the room
  const eyeTex = texture(16, 16, (c) => {
    const disc = (r: number, color: string) => {
      c.fillStyle = color;
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) if (Math.hypot(x - 7.5, y - 7.5) < r) c.fillRect(x, y, 1, 1);
    };
    disc(8, "#2a2427");
    disc(7.2, "#e3a83e");
    disc(5.7, "#0c0b0e");
    c.fillStyle = "#ffffff";
    c.fillRect(8, 3, 3, 3);
  });
  const eyeMat = keep(new THREE.MeshBasicMaterial({ map: eyeTex, alphaTest: 0.5 }));
  const eyes = [-1, 1].map((x) => {
    const eye = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.108, 0.108)), eyeMat);
    eye.position.set(x * 0.098, 0.022, 0.213);
    eye.rotation.set(-0.06, x * 0.34, 0);
    head.add(eye);
    return eye;
  });

  const whiskerMat = keep(new THREE.LineBasicMaterial({ color: 0xffffff }));
  const whiskers: number[] = [];
  for (const x of [-1, 1])
    for (const d of [-0.03, 0.03]) whiskers.push(x * 0.09, -0.08, 0.215, x * 0.33, -0.09 + d * 1.8, 0.2);
  const whiskerGeo = keep(new THREE.BufferGeometry());
  whiskerGeo.setAttribute("position", new THREE.Float32BufferAttribute(whiskers, 3));
  head.add(new THREE.LineSegments(whiskerGeo, whiskerMat));

  // Tail: a chain of shaggy clumps, thickest past the middle
  const tail = new THREE.Group();
  tail.position.set(-0.16, 0.1, -0.38);
  group.add(tail);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.28, 0.0, -0.02),
    new THREE.Vector3(-0.47, 0.03, 0.2),
    new THREE.Vector3(-0.46, 0.06, 0.46),
  ]);
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const clump = mesh(shag(new THREE.IcosahedronGeometry(0.075 + Math.sin(t * 2.5) * 0.06, 1), 0.3), i > 4 ? pale : fur, tail);
    clump.position.copy(curve.getPoint(t));
  }

  let yaw = 0;
  let pitch = 0;
  return {
    group,
    update(time, lit, look, dt) {
      const k = 1 - Math.exp(-4.5 * dt);
      yaw += (look.yaw - yaw) * k;
      pitch += (look.pitch - pitch) * k;
      head.rotation.set(pitch, yaw, Math.sin(time * 0.43) * 0.05);
      tail.rotation.y = Math.sin(time * 1.3) * 0.13;
      chest.scale.y = 1.3 + Math.sin(time * 1.9) * 0.018;
      const beat = time % 5.3;
      const lid = beat < 0.16 ? 0.08 : 1;
      for (const eye of eyes) eye.scale.y = lid;
      // Cat eyes hold on to a little light after the screen goes dark.
      eyeMat.color.setScalar(Math.min(1, 0.1 + lit * 0.85));
      whiskerMat.color.setScalar(Math.min(0.3, lit * 0.24));
    },
  };
}
