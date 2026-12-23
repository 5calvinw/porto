// Runs the scene: rendering, camera, power, and turning pointer positions into
// places on the glass. Knows nothing about React or the page around it.

import * as THREE from "three";
import { channelOf } from "../content";
import { buildRoom, type ButtonId, type Room } from "./room";
import { Screen, type Layout, type LoadImage, type Region } from "./screen";
import { compositeFragment, CRT_CURVE, crtFragment, quadVertex, screenVertex } from "./shaders";

export type EngineOptions = {
  canvas: HTMLCanvasElement;
  context?: WebGL2RenderingContext;
  layout: Layout;
  font: string;
  path: string;
  calm: boolean;
  createCanvas: (w: number, h: number) => HTMLCanvasElement;
  loadImage: LoadImage;
};

export type Hit =
  | { kind: "glass"; x: number; y: number; region?: Region }
  | { kind: "button"; id: ButtonId }
  | { kind: "tv" }
  | { kind: "room" };

const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);

export class Engine {
  readonly screen: Screen;
  on = false;

  private renderer: THREE.WebGLRenderer;
  private room: Room;
  private camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  private glassScene = new THREE.Scene();
  private glassMesh: THREE.Mesh;
  private crt: THREE.ShaderMaterial;
  private texture: THREE.CanvasTexture;
  private composite: THREE.ShaderMaterial;
  private quadScene = new THREE.Scene();
  private quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quadGeometry = new THREE.PlaneGeometry(2, 2);
  private roomTarget: THREE.WebGLRenderTarget;
  private screenTarget: THREE.WebGLRenderTarget;
  private ray = new THREE.Raycaster();

  private width = 1;
  private height = 1;
  private time = 0;
  private power = 0;
  private burst = 0;
  private glance = 0;
  private zoom: number;
  private pointer = new THREE.Vector2();
  private sway = new THREE.Vector2();
  private dirty = true;
  private lastDraw = 0;
  private pressed: { mesh: THREE.Mesh; t: number } | null = null;

  constructor(private o: EngineOptions) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: o.canvas,
      context: o.context,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.autoClear = true;
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    // Nothing that casts a shadow moves enough to matter, so draw them once.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    this.room = buildRoom(o.layout, o.createCanvas);
    this.screen = new Screen(o.layout, o.font, o.createCanvas, o.loadImage, () => this.invalidate());
    this.screen.setPath(o.path);

    this.texture = new THREE.CanvasTexture(this.screen.canvas);
    this.texture.colorSpace = THREE.NoColorSpace;
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.anisotropy = 4;

    const lines = o.layout.name === "tall" ? 300 : 260;
    this.crt = new THREE.ShaderMaterial({
      vertexShader: screenVertex,
      fragmentShader: crtFragment,
      uniforms: {
        map: { value: this.texture },
        grid: { value: new THREE.Vector2(Math.round((lines * o.layout.sw) / o.layout.sh), lines) },
        time: { value: 0 },
        power: { value: 0 },
        noise: { value: 0 },
        calm: { value: o.calm ? 1 : 0 },
      },
    });
    this.glassMesh = new THREE.Mesh(this.room.glass.geometry, this.crt);
    this.glassMesh.matrixAutoUpdate = false;
    this.glassScene.add(this.glassMesh);

    this.roomTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    this.screenTarget = new THREE.WebGLRenderTarget(1, 1, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      depthBuffer: false,
    });
    this.composite = new THREE.ShaderMaterial({
      vertexShader: quadVertex,
      fragmentShader: compositeFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        room: { value: this.roomTarget.texture },
        screen: { value: this.screenTarget.texture },
        roomSize: { value: new THREE.Vector2(1, 1) },
        aspect: { value: 1 },
        bend: { value: 0.2 },
        glow: { value: 0.4 },
        time: { value: 0 },
      },
    });
    this.quadScene.add(new THREE.Mesh(this.quadGeometry, this.composite));

    this.zoom = this.zoomTarget;
  }

  /** 0 looking at the room, 1 leaning in to read. */
  private get zoomTarget() {
    return this.on && channelOf(this.screen.path) > 0 ? 1 : 0;
  }

  resize(width: number, height: number, ratio: number) {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // About 3 CSS pixels per room pixel on a laptop, 2 on a phone.
    const rows = Math.round(Math.min(400, Math.max(220, height / (this.o.layout.name === "wide" ? 3 : 2))));
    const cols = Math.round(rows * this.camera.aspect);
    this.roomTarget.setSize(cols, rows);
    this.screenTarget.setSize(Math.round(width * ratio), Math.round(height * ratio));
    this.composite.uniforms.roomSize.value.set(cols, rows);
    this.composite.uniforms.aspect.value = this.camera.aspect;
  }

  setPower(on: boolean) {
    if (on === this.on) return;
    this.on = on;
    if (on) this.burst = this.o.calm ? 0 : 1.15;
  }

  /** Jump straight to the finished state; used when motion is unwelcome. */
  settle() {
    this.power = this.on ? 1 : 0;
    this.burst = 0;
    this.zoom = this.zoomTarget;
  }

  setPath(path: string) {
    if (path === this.screen.path) return;
    this.screen.setPath(path, this.screen.path);
    if (!this.o.calm) this.burst = Math.max(this.burst, 0.85);
    this.dirty = true;
  }

  invalidate() {
    this.dirty = true;
  }

  press(id: ButtonId) {
    const mesh = this.room.buttons.find((b) => b.userData.id === id);
    if (mesh) this.pressed = { mesh, t: 0.16 };
  }

  /** Pointer in -1..1, y up. */
  look(x: number, y: number) {
    this.pointer.set(x, y);
  }

  hit(x: number, y: number): Hit {
    // Undo the lens the compositor applies, then ask the scene.
    const { aspect, bend } = this.composite.uniforms;
    const cx = (x / 2) * aspect.value;
    const cy = y / 2;
    const corner = (aspect.value ** 2 + 1) / 4;
    const k = (1 + bend.value * (cx * cx + cy * cy)) / (1 + bend.value * corner);
    this.ray.setFromCamera(new THREE.Vector2(x * k, y * k), this.camera);
    // Keycaps are tiny; accept near misses by testing the panel area around them.
    const [hit] = this.ray.intersectObject(this.room.tv, true);
    if (!hit) return { kind: "room" };
    if (hit.object === this.room.glass && hit.uv) {
      let u = hit.uv.x - 0.5;
      let v = hit.uv.y - 0.5;
      const f = 1 + (u * u + v * v) * CRT_CURVE;
      u = u * f + 0.5;
      v = v * f + 0.5;
      const lx = u * this.screen.layout.w;
      const ly = (1 - v) * this.screen.layout.h;
      return { kind: "glass", x: lx, y: ly, region: this.on ? this.screen.hit(lx, ly) : undefined };
    }
    const p = this.room.tv.worldToLocal(hit.point.clone());
    for (const b of this.room.buttons)
      if (Math.abs(p.x - b.position.x) < 0.105 && Math.abs(p.y - b.position.y) < 0.14)
        return { kind: "button", id: b.userData.id };
    return { kind: "tv" };
  }

  /** Logical screen pixels per CSS pixel, so drags track the finger. */
  get dragScale() {
    const a = this.hit(0, 0.1);
    const b = this.hit(0, -0.1);
    if (a.kind !== "glass" || b.kind !== "glass") return 1.5;
    return Math.abs(b.y - a.y) / (this.height * 0.1);
  }

  frame(dt: number) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const { calm } = this.o;

    const speed = calm ? 100 : this.on ? 2.4 : 3.4;
    this.power = Math.min(1, Math.max(0, this.power + (this.on ? dt : -dt) * speed));
    this.burst = Math.max(0, this.burst - dt * 2.3);
    const noise = Math.min(1, this.burst * 1.5) ** 1.5;
    this.zoom = calm ? this.zoomTarget : damp(this.zoom, this.zoomTarget, 5.5, dt);

    const animated = this.screen.isAnimated && !calm && this.time - this.lastDraw > 1 / 12;
    if (this.dirty || animated) {
      this.screen.draw(calm ? 0 : this.time);
      this.texture.needsUpdate = true;
      this.lastDraw = this.time;
      this.dirty = false;
    }

    const flicker = calm ? 1 : 1 + Math.sin(this.time * 31) * 0.012 + (Math.random() - 0.5) * (0.02 + noise * 0.3);
    const lit = this.power ** 2 * flicker * (1 + noise * 0.25);
    for (const { light, base } of this.room.lights) light.intensity = base * lit;
    this.room.led.color.setHex(this.on ? 0x59ff7a : 0xd0261c);

    if (this.pressed) {
      const { mesh } = this.pressed;
      this.pressed.t -= dt;
      const down = this.pressed.t > 0;
      mesh.position.z = mesh.userData.z - (down ? 0.03 : 0);
      if (!down) this.pressed = null;
    }
    this.moveCamera(dt);
    this.animateRoom(dt, lit);

    const u = this.crt.uniforms;
    u.time.value = this.time % 600;
    u.power.value = this.power;
    u.noise.value = noise;
    const c = this.composite.uniforms;
    c.time.value = calm ? 0 : this.time % 600;
    c.bend.value = 0.3 - this.zoom * 0.2;
    c.glow.value = 0.3 - this.zoom * 0.1;

    this.room.scene.updateMatrixWorld();
    this.glassMesh.matrix.copy(this.room.glass.matrixWorld);
    const { renderer } = this;
    renderer.setRenderTarget(this.roomTarget);
    renderer.render(this.room.scene, this.camera);
    renderer.setRenderTarget(this.screenTarget);
    renderer.render(this.glassScene, this.camera);
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
  }

  /** The cat watches you, and turns to the TV whenever the picture changes. */
  private animateRoom(dt: number, lit: number) {
    const { calm } = this.o;
    const { cat, tv } = this.room;
    const time = calm ? 1 : this.time;
    if (this.burst > 0) this.glance = 1.6;
    else this.glance = Math.max(0, this.glance - dt);
    const idle = time % 13 > 10.5;
    const target = this.on && !calm && (this.glance > 0 || idle) ? tv.position : this.camera.position;
    const from = cat.group.localToWorld(new THREE.Vector3(0, 0.86, 0));
    const to = target.clone().sub(from);
    const clamp = THREE.MathUtils.clamp;
    let yaw = Math.atan2(to.x, to.z) - cat.group.rotation.y;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const pitch = -Math.atan2(to.y, Math.hypot(to.x, to.z));
    cat.update(time, lit, { yaw: clamp(yaw, -1.25, 1.25), pitch: clamp(pitch, -0.45, 0.2) }, calm ? 10 : dt);
    this.room.drift(time, lit);
  }

  private moveCamera(dt: number) {
    const { layout } = this.screen;
    const { tv, tvSize } = this.room;
    const tall = layout.name === "tall";
    const { calm } = this.o;
    this.sway.x = calm ? 0 : damp(this.sway.x, this.pointer.x, 3, dt);
    this.sway.y = calm ? 0 : damp(this.sway.y, this.pointer.y, 3, dt);

    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const { aspect } = this.camera;
    // The lens magnifies the middle of the frame, so stand back to compensate.
    const lens = (bend: number) => 1 + bend * ((aspect * aspect + 1) / 4) * 0.8;
    const fit = (w: number, h: number, bend: number) =>
      Math.max(w / 2 / (half * aspect), h / 2 / half) * lens(bend);

    const centre = tv.localToWorld(new THREE.Vector3(0, tvSize.cy, 0.1));
    const far = tall ? fit(tvSize.w * 1.12, tvSize.h * 1.5, 0.3) : fit(tvSize.w * 1.4, tvSize.h * 1.5, 0.3);
    const homeDir = new THREE.Vector3(0.1 + this.sway.x * 0.14, 0.1 + this.sway.y * 0.07, 1).normalize();
    const homePos = centre.clone().addScaledVector(homeDir, far);
    const homeAim = centre.clone().add(new THREE.Vector3(tall ? 0 : -0.12, tall ? -0.42 : -0.2, 0));

    const near = tall
      ? fit(layout.sw * 1.06, layout.sh * 1.3, 0.1)
      : fit(layout.sw * 1.1, layout.sh * (layout.name === "short" ? 1.05 : 1.09), 0.1);
    // On a phone, sit the glass a little high to leave room for the remote.
    const drop = tall ? -0.16 : layout.name === "short" ? 0 : -0.05;
    const readAim = tv.localToWorld(new THREE.Vector3(0, drop, 0));
    const readPos = tv.localToWorld(new THREE.Vector3(this.sway.x * 0.1, drop + this.sway.y * 0.06, near));

    this.camera.position.lerpVectors(homePos, readPos, this.zoom);
    this.camera.lookAt(homeAim.lerp(readAim, this.zoom));
    this.camera.updateMatrixWorld();
  }

  dispose() {
    this.room.dispose();
    this.crt.dispose();
    this.composite.dispose();
    this.texture.dispose();
    this.quadGeometry.dispose();
    this.roomTarget.dispose();
    this.screenTarget.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
