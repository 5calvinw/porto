export const quadVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const screenVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const hash = /* glsl */ `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`;

/** How far the picture bows inside the glass. Pointer mapping uses it too. */
export const CRT_CURVE = 0.13;

export const crtFragment = /* glsl */ `
precision highp float;
uniform sampler2D map;
uniform vec2 grid;     // scanlines and columns
uniform float time;
uniform float power;   // 0 off, 1 on
uniform float noise;   // 0 clean, 1 all static
uniform float calm;    // 1 when reduced motion is requested
varying vec2 vUv;
${hash}

float box(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

void main() {
  vec2 c = vUv - 0.5;
  c *= 1.0 + dot(c, c) * ${CRT_CURVE.toFixed(3)};
  float r2 = dot(c, c);

  // Switching on: a dot becomes a line, the line opens into a picture.
  float wide = smoothstep(0.0, 0.4, power);
  float open = mix(0.006, 1.0, pow(smoothstep(0.35, 1.0, power), 1.6));
  vec2 p = vec2(c.x / max(wide, 0.001), c.y / open);
  float lit = step(abs(p.x), 0.5) * step(abs(p.y), 0.5) * step(0.001, power);

  float tick = calm > 0.5 ? 1.0 : floor(time * 24.0);
  float line = floor((p.y + 0.5) * grid.y);
  // Horizontal tearing, strongest while changing channel.
  float band = hash(vec2(floor(line / 9.0), tick));
  p.x += (band - 0.5) * 0.16 * noise * step(0.45, band);
  p.x += (hash(vec2(line, tick)) - 0.5) * 0.0012 * (1.0 - calm);
  vec2 uv = p + 0.5;

  float split = 0.0007 + r2 * 0.0028 + noise * 0.006;
  vec3 col = vec3(
    texture2D(map, uv + vec2(split, 0.0)).r,
    texture2D(map, uv).g,
    texture2D(map, uv - vec2(split, 0.0)).b
  );
  // Phosphor bloom from the blurred mip levels.
  vec3 bloom = max(texture2D(map, uv, 3.0).rgb - 0.13, 0.0) * 0.26
             + max(texture2D(map, uv, 5.0).rgb - 0.13, 0.0) * 0.18;
  col += bloom * max(1.0 - col, 0.0);

  // Uneven colour purity: old tubes stain green and magenta near the corners.
  float a = smoothstep(0.75, 0.0, distance(p, vec2(-0.48, 0.42)));
  float b = smoothstep(0.8, 0.0, distance(p, vec2(0.5, -0.38)));
  col += vec3(-0.012, 0.035, 0.022) * a + vec3(0.05, 0.004, 0.034) * b;
  col *= 1.12 - r2 * 0.95;

  // Snow, plus the short bright dashes of a weak signal.
  vec2 cell = vec2(floor(uv.x * grid.x), line);
  float snow = hash(cell + tick * vec2(17.0, 31.0));
  vec3 tint = 0.82 + 0.36 * vec3(hash(cell + tick), hash(cell + tick + 7.0), hash(cell + tick + 13.0));
  col = mix(col, vec3(snow * snow) * tint * 0.95, clamp(noise, 0.0, 1.0) * 0.94);
  col += (snow - 0.5) * 0.05;
  float dash = hash(vec2(floor(uv.x * grid.x / 7.0), line) + tick * vec2(3.0, 11.0));
  col += step(0.9988, dash) * 0.13 * (1.0 - calm);

  // Scanlines and a slow rolling bar. Lines fade out before they can alias.
  float density = fwidth(c.y / open * grid.y);
  float scan = 0.5 + 0.5 * cos((p.y + 0.5) * grid.y * 6.28318);
  col *= 1.0 - 0.24 * scan * (1.0 - smoothstep(0.25, 0.6, density));
  col *= 1.0 + 0.035 * sin(p.y * 5.0 + time * 1.3) * (1.0 - calm);

  col *= lit;
  col += lit * (1.0 - smoothstep(0.35, 1.0, power)) * vec3(0.95, 1.0, 1.0);

  // Glass: rounded edge, then a faint reflection that shows even when off.
  float edge = box(c, vec2(0.503), 0.055);
  float glass = 1.0 - smoothstep(-0.012, 0.004, edge);
  float sheen = smoothstep(0.34, 0.0, distance(vUv * vec2(1.0, 0.8), vec2(0.17, 0.72)));
  col += vec3(0.028, 0.03, 0.034) * sheen + 0.008;
  gl_FragColor = vec4(max(col, 0.0) * glass, 1.0);
}`;

export const compositeFragment = /* glsl */ `
precision highp float;
uniform sampler2D room;    // low resolution, linear light; alpha 0 marks the glass
uniform sampler2D screen;  // full resolution, already in display space
uniform vec2 roomSize;
uniform float aspect;
uniform float bend;
uniform float glow;
uniform float time;
varying vec2 vUv;
${hash}

float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  vec2 k = vec2(aspect, 1.0);
  vec2 c = (vUv - 0.5) * k;
  float corner = dot(k, k) * 0.25;
  vec2 uv = c * (1.0 + bend * dot(c, c)) / (1.0 + bend * corner) / k + 0.5;

  vec2 cell = floor(uv * roomSize);
  vec2 mid = (cell + 0.5) / roomSize;
  vec4 r = texture2D(room, mid);
  float isGlass = 1.0 - step(0.5, r.a);

  vec3 col = pow(max(r.rgb, 0.0), vec3(1.0 / 2.2));
  // The picture bleeds light into the air around it.
  vec3 halo = textureLod(screen, mid, 5.0).rgb * 0.4 + textureLod(screen, mid, 6.5).rgb * 0.6;
  col += halo * glow;
  float grain = hash(cell + floor(time * 14.0) * vec2(7.0, 19.0)) - 0.5;
  col += grain * 0.018;
  // Few colours, ordered dither: the banding is the point.
  float levels = 26.0;
  col = floor(col * levels + bayer4(cell)) / levels;

  col = mix(col, texture2D(screen, uv).rgb, isGlass);
  float v = dot(vUv - 0.5, vUv - 0.5);
  col *= 1.0 - min(v * 1.5, 0.8) * (1.0 - isGlass);
  gl_FragColor = vec4(col, 1.0);
}`;
