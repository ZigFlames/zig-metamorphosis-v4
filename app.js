/*! Zig Metamorphosis v4.0.0 © 2026 ZigFlames (zigflames.com). All rights reserved. Unauthorized copying, redistribution, resale, or removal of this notice is prohibited. License ZIGMETA4-D82B-4E19-F3A1 · sig:ZS-E94A1D7C82F06B14 */
/* Zig Metamorphosis v4.0.0 morph page. 30 modes (11 Pull warps). On-device only. Nothing is uploaded. */
'use strict';
(() => {
  const ZIG_OWNER = 'Zig Metamorphosis v4.0.0 © 2026 ZigFlames (zigflames.com). All rights reserved. Unauthorized copying, redistribution, resale, or removal of this notice is prohibited. License ZIGMETA4-D82B-4E19-F3A1 · sig:ZS-E94A1D7C82F06B14';
  const VERT = `/* Zig Metamorphosis v3.0.0 — vertex shader (full-screen triangle pair) */
attribute vec2 a_pos;
varying vec2 v_uv;
void main() { v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }
`;
  const FRAG = `/* Zig Metamorphosis v4.0.0 — lite/mobile fragment shader (mediump) */
precision mediump float;
    varying vec2 v_uv;
    uniform sampler2D u_tex;
    uniform float u_time, u_int, u_modeA, u_modeB, u_mix;
    uniform vec2  u_res;
    uniform vec4  u_crop;
    uniform float u_brain, u_bType, u_bAlpha, u_bPhase, u_bSpin;
    uniform vec4 u_vis; uniform float u_vh, u_th;  // Zig Vision round state
    uniform float u_lt, u_gl;
    uniform vec2  u_pull;      // interactive pull focus (0..1)  // light clock (capped, for brightness changes) + glow gain (fades sparkle at high speed)

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm2(vec2 p) { return 0.65 * noise(p) + 0.35 * noise(p * 2.03 + 7.1); } // two octaves
    vec3 tex(vec2 uv) {
      uv = clamp(uv, 0.002, 0.998);
      return texture2D(u_tex, uv * u_crop.xy + u_crop.zw).rgb;
    }
    vec3 hueShift(vec3 c, float a) {
      const vec3 k = vec3(0.57735);
      float ca = cos(a);
      return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
    }

    // Liquid Melt: smooth trig flow warped by one noise lookup (no curl/fbm stack)
    vec3 liquid(vec2 uv, float t, float k) {
      vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 2.2;
      float n = noise(p * 1.3 + vec2(t * 0.15, -t * 0.2));
      vec2 d = vec2(sin(p.y * 3.1 + t * 0.7 + n * 4.0), cos(p.x * 2.7 - t * 0.5 + n * 4.0)) * 0.016 * k;
      d.y += n * n * 0.05 * k * (1.0 - uv.y);
      vec3 c = tex(uv + d);
      return c + smoothstep(0.7, 1.0, n) * 0.10 * k * u_gl;
    }

    // Dissolve & Reform: one noise field, one hash per cell, two texture reads
    vec3 dissolve(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      float n = fbm2(uv * vec2(aspect, 1.0) * 4.0 + vec2(0.0, t * 0.12));
      float th = (0.5 - 0.5 * cos(u_lt * 0.6)) * (0.25 + 0.6 * k);
      float edgeW = 0.03 + 0.05 * k;
      float solid = smoothstep(th - edgeW, th + edgeW, n);
      vec3 base = tex(uv);
      if (solid > 0.995) return base;             // most pixels: one read and done
      float cells = mix(110.0, 50.0, k);
      vec2 g = uv * vec2(cells * aspect, cells);
      vec2 cell = floor(g);
      float h = hash(cell);
      vec2 drift = (vec2(h, fract(h * 13.7)) - 0.5) * 0.10 * k * (1.0 - solid);
      drift.y += 0.04 * k * (1.0 - solid) * h;
      vec3 particle = tex((cell + 0.5) / vec2(cells * aspect, cells) - drift);
      vec2 f = fract(g) - 0.5;
      float dotMask = step(dot(f, f), 0.09) * step(1.0 - (1.0 - solid) * 0.9, h + 0.35);
      vec3 c = mix(particle * dotMask * 1.15 + base * 0.12, base, solid);
      float edge = 1.0 - smoothstep(0.0, edgeW * 1.5, abs(n - th));
      c += mix(vec3(1.0, 0.35, 0.9), vec3(0.3, 0.9, 1.0), n) * edge * (0.25 + 0.9 * k) * step(0.02, th);
      return c;
    }

    // Refraction: one-octave density gradient + two unrolled lenses, dispersion
    vec3 refraction(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 p = uv * vec2(aspect, 1.0);
      vec2 q = p * 2.0 + vec2(t * 0.07, t * 0.05);
      float d0 = noise(q);
      vec2 grad = vec2(noise(q + vec2(0.05, 0.0)) - d0, noise(q + vec2(0.0, 0.05)) - d0) * 20.0;
      vec2 c1 = vec2(0.5 * aspect + 0.3 * aspect * sin(t * 0.21), 0.5 + 0.25 * cos(t * 0.17));
      vec2 c2 = vec2(0.5 * aspect + 0.35 * aspect * cos(t * 0.13 + 1.0), 0.5 + 0.3 * sin(t * 0.19 + 2.0));
      vec2 d1 = p - c1, d2 = p - c2;
      float r1 = length(d1) + 1e-3, r2 = length(d2) + 1e-3;
      vec2 lens = d1 / r1 * sin(r1 * 26.0 - t * 2.2) * exp(-r1 * 3.2) * 0.5
                + d2 / r2 * sin(r2 * 26.0 - t * 2.2) * exp(-r2 * 3.2) * 0.5;
      vec2 off = (grad * 0.012 + lens * 0.018) * k;
      float disp = 0.35 * k;
      vec3 c = vec3(tex(uv + off * (1.0 + disp)).r, tex(uv + off).g, tex(uv + off * (1.0 - disp)).b);
      return c + smoothstep(0.3, 1.0, length(lens)) * 0.08 * k * u_gl;
    }

    // Chroma Morph: one noise, three reads
    vec3 chroma(vec2 uv, float t, float k) {
      float n = noise(uv * 2.5 + t * 0.08);
      float ang = t * 0.35 + n * 3.0;
      vec2 dir = vec2(cos(ang), sin(ang)) * (0.004 + 0.016 * k) * (0.6 + 0.8 * n);
      vec3 c = vec3(tex(uv + dir).r, tex(uv).g, tex(uv - dir).b);
      float hue = (sin(t * 0.25) * 0.6 + (n - 0.5) * 2.0) * k * 1.6;
      return mix(c, hueShift(c, hue), 0.35 + 0.65 * k);
    }

    // ---- v2 morphs: all cheap (mediump-safe, <=9 noise/hash lookups, 1-3 texture reads), continuous, no hard swaps.
    // 6: Ripple Pool: rings spread from three slowly wandering drops, like a still pool being touched
    vec3 ripple(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 p = uv * vec2(aspect, 1.0), g = vec2(0.0);
      for (int i = 0; i < 3; i++) {
        float fi = float(i);
        vec2 c = vec2(aspect * (0.5 + 0.32 * sin(t * (0.11 + 0.04 * fi) + fi * 2.1)), 0.5 + 0.3 * cos(t * (0.09 + 0.03 * fi) + fi * 1.3));
        vec2 d = p - c;
        float r = length(d) + 0.001;
        g += d / r * sin(r * 34.0 - t * 2.4 + fi * 2.0) * exp(-r * 2.6);
      }
      vec3 c = tex(uv + g * 0.010 * k);
      return c + max(0.0, dot(g, vec2(0.6, 0.8))) * 0.06 * k * u_gl;
    }
    // 7: Kaleido Bloom: a soft six-petal mirror fold opens out from the centre, then closes back to the real picture
    vec3 kaleido(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
      float r = length(p), a = atan(p.y, p.x) + t * 0.05;
      float fa = abs(mod(a, 1.0471976) - 0.5235988);
      vec2 q = vec2(cos(fa), sin(fa)) * r * (1.0 + 0.04 * k * sin(t * 0.4 + r * 6.0));
      float bloom = (0.5 - 0.5 * cos(u_lt * 0.35)) * k;
      float w = clamp(bloom * smoothstep(0.05, 0.45, r) * (0.75 + 0.5 * noise(p * 3.0 + t * 0.1)), 0.0, 0.7);
      return mix(tex(uv), tex(q / vec2(aspect, 1.0) + 0.5), w);
    }
    // 8: Smoke Drift: the picture rises and curls like smoke (curl-noise flow) with soft haze in the wisps
    vec3 smoke(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 p = uv * vec2(aspect, 1.0) * 3.0 - vec2(0.0, t * 0.25);
      float n0 = noise(p), nx = noise(p + vec2(0.08, 0.0)), ny = noise(p + vec2(0.0, 0.08));
      vec2 cu = vec2(ny - n0, n0 - nx) * 12.5;
      float n2 = noise(p * 2.1 + cu * 0.4 + 5.0);
      vec3 c = tex(uv + (cu * 0.012 - vec2(0.0, 0.02 * n2)) * k);
      float wisp = smoothstep(0.45, 0.9, n2) * k * u_gl;
      return mix(c, mix(vec3(dot(c, vec3(0.333))), vec3(0.86, 0.86, 0.9), 0.35), wisp * 0.35);
    }
    // 9: Mirror Twin: a mirrored twin of the picture fuses in and out along a softly swaying axis
    vec3 mirror(vec2 uv, float t, float k) {
      float axis = 0.5 + 0.06 * sin(t * 0.13);
      vec2 m = vec2(2.0 * axis - uv.x, uv.y) + (vec2(noise(uv * 3.0 + t * 0.1), noise(uv * 3.0 - t * 0.1 + 4.0)) - 0.5) * 0.02 * k;
      float w = clamp(k * (0.3 + 0.25 * sin(u_lt * 0.3)) * (0.7 + 0.6 * noise(uv * 2.0 + t * 0.05)), 0.0, 0.6);
      return mix(tex(uv), tex(m), w);
    }
    // 10: Glass Shatter Flow: slow crystalline facets, each bending the light a little differently
    vec3 shatter(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 p = uv * vec2(aspect, 1.0) * 5.0, ip = floor(p), fp = fract(p), id = ip;
      float d1 = 8.0, d2 = 8.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        float h = hash(ip + g);
        float d = length(g + 0.5 + 0.38 * sin(t * 0.25 + 6.2831 * vec2(h, fract(h * 7.3))) - fp);
        if (d < d1) { d2 = d1; d1 = d; id = ip + g; } else if (d < d2) { d2 = d; }
      }
      float h = hash(id), ang = 6.2831 * h + t * 0.15;
      vec2 off = vec2(cos(ang), sin(ang)) * (0.006 + 0.014 * h) * k;
      float dp = 0.3 * k;
      vec3 c = vec3(tex(uv + off * (1.0 + dp)).r, tex(uv + off).g, tex(uv + off * (1.0 - dp)).b);
      return c + (1.0 - smoothstep(0.0, 0.06, d2 - d1)) * 0.10 * k * u_gl;
    }
    // 11: Pulse Breathe: the frame gently inhales and exhales (centre-weighted zoom with a soft twist)
    vec3 breathe(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
      float br = sin(u_lt * 0.9), fall = exp(-length(p) * 2.2);
      float sw = br * 0.12 * k * fall + (noise(p * 2.0 + t * 0.1) - 0.5) * 0.06 * k;
      float cs = cos(sw), sn = sin(sw);
      vec2 q = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y) * (1.0 - br * 0.06 * k * fall);
      return tex(q / vec2(aspect, 1.0) + 0.5);
    }

    // 12: Zig Vision (perception boost): unsharp mask + vibrance, soft vignette focus pull, slow low-contrast peripheral
    // drift texture at the edges, and now and then a soft complementary-tint primer that fades so true colours look richer.
    // All round parameters (u_vis = primer, enhance, vignette, edge drift; u_vh = primer hue) ease over seconds in JS.
    vec3 vision(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 px = 1.5 / u_res;
      vec3 c = tex(uv);
      vec3 bl = (tex(uv + vec2(px.x, 0.0)) + tex(uv - vec2(px.x, 0.0)) + tex(uv + vec2(0.0, px.y)) + tex(uv - vec2(0.0, px.y))) * 0.25;
      c += (c - bl) * (0.6 + 1.2 * u_vis.y) * k;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      float sat = max(max(c.r, c.g), c.b) - min(min(c.r, c.g), c.b);
      c = mix(vec3(l), c, 1.0 + (0.12 + 0.25 * u_vis.y) * k * (1.0 - sat));
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
      float r = length(p);
      c *= 1.0 - u_vis.z * k * smoothstep(0.35, 0.95, r) * 0.45;
      float saw = fract(atan(p.y, p.x) * 3.8197 + r * 6.0 - t * 0.05);
      c += (saw - 0.5) * 0.06 * smoothstep(0.45, 0.85, r) * u_vis.w * k;
      c = mix(c, mix(vec3(l), hueShift(vec3(0.62, 0.5, 0.42), u_vh), 0.5), u_vis.x * 0.35);
      return c;
    }

    // 13: Thick: smooth, organic horizontal widening of the lower-middle of the frame (roughly 45-80% down), strongest at the
    // centre and fading out toward the sides and above/below (waist-preserving falloff), slowly breathing; plus a warm skin
    // glow (warm tint, soft smoothing, highlight bloom, light saturation). u_th = amount (eased in over 3 s in JS).
    vec3 thick(vec2 uv, float t, float k) {
      float amt = u_th * (0.85 + 0.15 * sin(t * 0.5));
      float band = exp(-pow((uv.y - 0.375) / 0.16, 2.0));
      float dx = uv.x - 0.5;
      float s = 1.0 + amt * band * exp(-pow(dx / 0.32, 2.0));
      vec2 q = vec2(0.5 + dx / s, uv.y);
      vec3 c = tex(q), w = vec3(1.06, 1.0, 0.92);
      vec3 soft = (tex(q + vec2(0.004, 0.0)) + tex(q - vec2(0.004, 0.0)) + tex(q + vec2(0.0, 0.004)) + tex(q - vec2(0.0, 0.004))) * 0.25;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, soft, 0.25 * k) * w + smoothstep(0.55, 1.0, l) * 0.05 * k;
      return mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.0 + 0.12 * k);
    }


    // 14: Gravity Pull — gravitational lensing pulling pixels toward u_pull with subtle rim sheen
    vec3 gravityPull(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 center = u_pull + vec2(sin(t * 0.28), cos(t * 0.23)) * 0.04;
      vec2 d = (uv - center) * vec2(aspect, 1.0);
      float r = length(d) + 1e-4;
      float well = exp(-r * 3.0) * (0.20 + 0.06 * sin(u_lt * 0.7)) * k;
      vec2 pulled = uv + (d / vec2(aspect, 1.0)) * (well / (r + 0.22));
      vec3 c = tex(pulled);
      float rim = exp(-pow((r - 0.22) * 8.0, 2.0)) * 0.14 * k * u_gl;
      return c + vec3(0.62, 0.45, 1.0) * rim;
    }

    // 15: Vortex Pull — spiraling inward suction twisting around u_pull
    vec3 vortexPull(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 center = u_pull;
      vec2 d = (uv - center) * vec2(aspect, 1.0);
      float r = length(d) + 1e-4;
      float fall = exp(-r * 2.4);
      float ang = fall * (1.5 + 0.5 * sin(t * 0.35)) * k * sin(t * 0.25 + 1.2);
      float cs = cos(ang), sn = sin(ang);
      vec2 rot = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
      float pullIn = 1.0 + fall * 0.28 * k;
      return tex(center + (rot * pullIn) / vec2(aspect, 1.0));
    }

    // 16: Magnet Pull — dual-pole magnetic field curving video streams between opposing poles
    vec3 magnetPull(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 p = uv * vec2(aspect, 1.0);
      vec2 c = u_pull * vec2(aspect, 1.0);
      vec2 off = vec2(cos(t * 0.25), sin(t * 0.25)) * 0.24;
      vec2 d1 = p - (c + off), d2 = p - (c - off);
      vec2 f1 = d1 / (dot(d1, d1) + 0.08);
      vec2 f2 = d2 / (dot(d2, d2) + 0.08);
      vec2 field = (f1 - f2) * 0.018 * k;
      return tex(uv + field / vec2(aspect, 1.0));
    }

    // 17: Elastic Pull — rubber-band taffy stretch and smooth elastic snap-back
    vec3 elasticPull(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 d = (uv - u_pull) * vec2(aspect, 1.0);
      float r = length(d);
      float wave = sin(u_lt * 0.85) * exp(-r * 1.9);
      vec2 dir = vec2(cos(t * 0.22), sin(t * 0.19));
      vec2 stretch = dir * wave * 0.15 * k + d * (wave * 0.14 * k);
      return tex(uv - stretch / vec2(aspect, 1.0));
    }

    // 18: Liquid Pull — viscous downward and inward surface-tension drag
    vec3 liquidPull(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 d = (uv - u_pull) * vec2(aspect, 1.0);
      float r = length(d);
      float n = noise(uv * 5.0 + vec2(0.0, -t * 0.35));
      float drag = exp(-r * 2.2) * (0.12 + 0.08 * n) * k;
      vec2 q = uv + (d / vec2(aspect, 1.0)) * drag + vec2(0.0, -drag * 0.55);
      return tex(q);
    }

    // 19: Pinch & Pull — smooth alternating center pinch and outer pull
    vec3 pinchPull(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 d = (uv - u_pull) * vec2(aspect, 1.0);
      float r = length(d) + 1e-4;
      float phase = sin(u_lt * 0.75);
      float amt = phase * 0.36 * k * exp(-r * 1.6);
      float nr = r * (1.0 + amt);
      return tex(u_pull + (d * (nr / r)) / vec2(aspect, 1.0));
    }

    // 20: Horizon Pull — cinema anamorphic horizontal stretch toward left/right edges
    vec3 horizonPull(vec2 uv, float t, float k) {
      float dx = uv.x - u_pull.x;
      float dy = uv.y - u_pull.y;
      float band = exp(-dy * dy * 4.5);
      float sway = 0.7 + 0.3 * sin(t * 0.35);
      float pullX = dx * (1.0 - 0.34 * k * band * sway * exp(-abs(dx) * 1.8));
      vec2 q = vec2(u_pull.x + pullX, uv.y + sin(dx * 5.0 + t * 0.3) * 0.015 * k * band);
      return tex(q);
    }

    // 21: Radial Pull — star-burst radial zoom pull streaming outward from u_pull
    vec3 radialPull(vec2 uv, float t, float k) {
      vec2 d = uv - u_pull;
      float r = length(d);
      float s = (0.015 + 0.025 * (0.5 + 0.5 * sin(u_lt * 0.6))) * k * smoothstep(0.05, 0.75, r);
      vec3 c0 = tex(uv);
      vec3 c1 = tex(uv - d * s);
      vec3 c2 = tex(uv - d * s * 2.0);
      vec3 c3 = tex(uv - d * s * 3.0);
      return (c0 * 0.4 + c1 * 0.3 + c2 * 0.2 + c3 * 0.1);
    }

    // 22: Twin Pull — two orbiting gravity wells pulling in opposite directions
    vec3 twinPull(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 p = uv * vec2(aspect, 1.0);
      vec2 mid = u_pull * vec2(aspect, 1.0);
      vec2 sep = vec2(cos(t * 0.3), sin(t * 0.3)) * 0.22;
      vec2 d1 = p - (mid + sep);
      vec2 d2 = p - (mid - sep);
      vec2 pull1 = d1 * exp(-length(d1) * 3.2) * 0.28 * k;
      vec2 pull2 = -d2 * exp(-length(d2) * 3.2) * 0.24 * k;
      return tex(uv + (pull1 + pull2) / vec2(aspect, 1.0));
    }

    // 23: Edge Pull — stretches the outer frame borders while keeping center clear
    vec3 edgePull(vec2 uv, float t, float k) {
      vec2 d = uv - u_pull;
      float r = length(d);
      float edge = smoothstep(0.25, 0.72, r);
      float sway = 1.0 + 0.25 * sin(t * 0.4 + atan(d.y, d.x) * 2.0);
      vec2 q = u_pull + d * (1.0 - edge * 0.28 * k * sway);
      vec3 c = tex(q);
      vec3 c2 = tex(u_pull + d * (1.0 - edge * 0.14 * k));
      return mix(c, c2, 0.35 * edge);
    }

    // 24: Pulse Pull — concentric shockwave pull rings radiating from u_pull
    vec3 pulsePull(vec2 uv, float t, float k) {
      float aspect = u_res.x / u_res.y;
      vec2 d = (uv - u_pull) * vec2(aspect, 1.0);
      float r = length(d) + 1e-4;
      float ring = sin(r * 18.0 - u_lt * 2.4) * exp(-r * 1.8);
      vec2 q = uv + (d / r) * (ring * 0.035 * k) / vec2(aspect, 1.0);
      return tex(q);
    }

    // 25: Silk Wave — satin ribbon undulations with soft specular sheen
    vec3 silkWave(vec2 uv, float t, float k) {
      float w1 = sin(uv.y * 8.0 + uv.x * 3.0 + t * 0.65);
      float w2 = cos(uv.x * 7.0 - uv.y * 4.0 - t * 0.5);
      vec2 q = uv + vec2(w1, w2) * 0.022 * k;
      vec3 c = tex(q);
      float sheen = smoothstep(0.35, 1.0, 0.5 + 0.5 * sin((uv.x + uv.y) * 6.0 + t * 0.4 + w1));
      return c + vec3(0.08, 0.07, 0.11) * sheen * k * u_gl;
    }

    // 26: Prism Drift — drifting glass prism facets with gentle RGB split
    vec3 prismDrift(vec2 uv, float t, float k) {
      vec2 p = uv * 5.0 + vec2(t * 0.12, -t * 0.09);
      float f = sin(p.x + cos(p.y)) * cos(p.y - sin(p.x));
      vec2 dir = vec2(cos(f * 3.14), sin(f * 3.14)) * 0.014 * k;
      float r = tex(uv + dir * 1.3).r;
      float g = tex(uv + dir * 0.3).g;
      float b = tex(uv - dir * 1.1).b;
      return vec3(r, g, b);
    }

    // 27: Heat Haze — rising thermal shimmer waves
    vec3 heatHaze(vec2 uv, float t, float k) {
      float n1 = noise(vec2(uv.x * 9.0, uv.y * 6.0 - t * 0.85)) - 0.5;
      float n2 = noise(vec2(uv.x * 16.0 + 3.1, uv.y * 10.0 - t * 1.2)) - 0.5;
      vec2 q = uv + vec2(n1 * 0.028 + n2 * 0.012, n2 * 0.014) * k;
      vec3 c = tex(q);
      return c * vec3(1.0 + 0.04 * k, 1.0 + 0.01 * k, 1.0 - 0.03 * k);
    }

    // 28: Velvet Glow — dreamy warm halation bloom with gentle micro-warp
    vec3 velvetGlow(vec2 uv, float t, float k) {
      vec2 drift = vec2(sin(uv.y * 4.0 + t * 0.3), cos(uv.x * 4.0 - t * 0.25)) * 0.008 * k;
      vec2 q = uv + drift;
      vec3 c = tex(q);
      float r = 0.006 * (0.5 + k);
      vec3 blur = (tex(q + vec2(r, 0.0)) + tex(q - vec2(r, 0.0)) + tex(q + vec2(0.0, r)) + tex(q - vec2(0.0, r))) * 0.25;
      float lum = dot(blur, vec3(0.299, 0.587, 0.114));
      vec3 bloom = blur * smoothstep(0.35, 0.95, lum) * 0.42 * k * u_gl;
      return c * vec3(1.03, 1.0, 1.04) + bloom;
    }

    // 29: Echo Flow — single-pass curved multi-tap motion trail smear
    vec3 echoFlow(vec2 uv, float t, float k) {
      float ang = t * 0.35 + (uv.x - 0.5) * 1.8;
      vec2 dir = vec2(cos(ang), sin(ang)) * 0.016 * k;
      vec3 c0 = tex(uv);
      vec3 c1 = tex(uv - dir);
      vec3 c2 = tex(uv - dir * 2.1);
      vec3 c3 = tex(uv - dir * 3.3);
      return c0 * 0.45 + c1 * 0.26 + c2 * 0.17 + c3 * 0.12;
    }

    vec3 effect(float m, vec2 uv, float t, float k) {
      if (m < 0.5) return liquid(uv, t, k);
      if (m < 1.5) return dissolve(uv, t, k);
      if (m < 2.5) return refraction(uv, t, k);
      if (m < 3.5) return chroma(uv, t, k);
      if (m < 6.5) return ripple(uv, t, k);
      if (m < 7.5) return kaleido(uv, t, k);
      if (m < 8.5) return smoke(uv, t, k);
      if (m < 9.5) return mirror(uv, t, k);
      if (m < 10.5) return shatter(uv, t, k);
      if (m < 11.5) return breathe(uv, t, k);
      if (m < 12.5) return vision(uv, t, k);
      if (m < 13.5) return thick(uv, t, k);
      if (m < 14.5) return gravityPull(uv, t, k);
      if (m < 15.5) return vortexPull(uv, t, k);
      if (m < 16.5) return magnetPull(uv, t, k);
      if (m < 17.5) return elasticPull(uv, t, k);
      if (m < 18.5) return liquidPull(uv, t, k);
      if (m < 19.5) return pinchPull(uv, t, k);
      if (m < 20.5) return horizonPull(uv, t, k);
      if (m < 21.5) return radialPull(uv, t, k);
      if (m < 22.5) return twinPull(uv, t, k);
      if (m < 23.5) return edgePull(uv, t, k);
      if (m < 24.5) return pulsePull(uv, t, k);
      if (m < 25.5) return silkWave(uv, t, k);
      if (m < 26.5) return prismDrift(uv, t, k);
      if (m < 27.5) return heatHaze(uv, t, k);
      if (m < 28.5) return velvetGlow(uv, t, k);
      return echoFlow(uv, t, k);
    }

    // Brain Morph overlay: smooth sinusoidal patterns; per-pixel temporal freq = phase rate (< 1 Hz, set in JS)
    vec4 brain(vec2 uv) {
      float aspect = u_res.x / u_res.y;
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
      float r = length(p) + 1e-3;
      float th = atan(p.y, p.x);
      float lum, a;
      if (u_bType < 0.5) {
        lum = 0.5 + 0.5 * sin(4.0 * (th + u_bSpin) + 9.0 * log(r) - 6.2831853 * u_bPhase);
        a = smoothstep(0.02, 0.12, r);
      } else if (u_bType < 1.5) {
        lum = 0.5 + 0.5 * sin(10.0 * log(r) + 0.09 * sin(3.0 * th + u_bSpin * 2.0) - 6.2831853 * u_bPhase);
        a = smoothstep(0.02, 0.12, r);
      } else {
        float saw = fract((th + u_bSpin * 0.2) / 6.2831853 * 24.0 + mod(floor(r * 9.0), 2.0) * 0.5);
        lum = mix(0.15, 0.85, saw < 0.8 ? saw / 0.8 : (1.0 - saw) / 0.2);
        a = smoothstep(0.12, 0.35, r) * 0.8;
      }
      float alpha = u_bAlpha * a * (0.18 + 0.47 * u_int);
      vec3 col = mix(vec3(0.05, 0.03, 0.10), vec3(0.95, 0.92, 1.0), lum);
      float dotA = (1.0 - smoothstep(0.006, 0.010, r)) * u_bAlpha * 0.9;
      col = mix(col, vec3(1.0, 0.3, 0.3), dotA);
      alpha = max(alpha, dotA);
      return vec4(col * alpha, alpha);
    }

    void main() {
      if (u_brain > 0.5) { gl_FragColor = brain(v_uv); return; }
      vec3 col = effect(u_modeA, v_uv, u_time, u_int);
      if (u_mix > 0.001) {
        vec3 b = effect(u_modeB, v_uv, u_time, u_int);
        float front = noise(v_uv * 3.0 + u_time * 0.1);
        col = mix(col, b, smoothstep(front - 0.25, front + 0.25, u_mix * 1.5 - 0.25));
      }
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
`;
  const $ = (id) => document.getElementById(id);

  const MODES = {
    liquid: 0, dissolve: 1, refraction: 2, chroma: 3, cycle: 4, brain: 5,
    ripple: 6, kaleido: 7, smoke: 8, mirror: 9, shatter: 10, breathe: 11, vision: 12, thick: 13,
    gravity_pull: 14, vortex_pull: 15, magnet_pull: 16, elastic_pull: 17, liquid_pull: 18,
    pinch_pull: 19, horizon_pull: 20, radial_pull: 21, twin_pull: 22, edge_pull: 23, pulse_pull: 24,
    silk_wave: 25, prism_drift: 26, heat_haze: 27, velvet_glow: 28, echo_flow: 29
  };
  const PULL_MODES = new Set([
    'gravity_pull','vortex_pull','magnet_pull','elastic_pull','liquid_pull',
    'pinch_pull','horizon_pull','radial_pull','twin_pull','edge_pull','pulse_pull'
  ]);
  const CYCLE = [0, 14, 6, 15, 1, 17, 8, 19, 2, 21, 10, 22, 3, 25, 7, 24, 11, 28, 9, 29];
  const PACE = { slow: 0.5, normal: 1, fast: 2, turbo: 3.5 };
  const PERF = {
    low:    { label: '2013 Mac / Eco', fps: 15, scale: 0.50, max: 640,  dpr: 1.0  },
    medium: { label: 'Balanced',       fps: 24, scale: 0.65, max: 960,  dpr: 1.25 },
    high:   { label: 'Sharp',          fps: 30, scale: 0.85, max: 1280, dpr: 1.5  }
  };
  const LIGHT_CAP = 3, BRAIN_MAX_HZ = 0.9, BRAIN_FPS = 15;
  const STORE = 'zigMobileSettingsV4';
  const UNIFORMS = [
    'u_tex','u_time','u_int','u_res','u_crop','u_modeA','u_modeB','u_mix',
    'u_brain','u_bType','u_bAlpha','u_bPhase','u_bSpin','u_lt','u_gl','u_vis','u_vh','u_th','u_pull'
  ];

  function detectDefaultPerf() {
    const cores = navigator.hardwareConcurrency || 4;
    const isOldMac = /Macintosh.*Mac OS X 10_1[45]|Intel Mac OS X/i.test(navigator.userAgent) && cores <= 4;
    if (isOldMac || cores <= 4) return 'low';
    return 'medium';
  }

  const DEFAULTS = { mode: 'gravity_pull', intensity: 60, speed: 40, adapt: 25, perf: detectDefaultPerf(), pace: 'normal', cat: 'all' };
  let settings = { ...DEFAULTS };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch (e) {}
  if (!(settings.mode in MODES)) settings.mode = DEFAULTS.mode;
  if (!PERF[settings.perf]) settings.perf = DEFAULTS.perf;
  if (!PACE[settings.pace]) settings.pace = DEFAULTS.pace;
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) {} };

  let pullTarget = [0.5, 0.5];
  let pullCur = [0.5, 0.5];
  let pullDragging = false;

  let vRound = null;
  function visionState() {
    const now = performance.now() / 1000, R = Math.random;
    const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
    if (!vRound || now >= vRound.end || now < vRound.start) {
      const from = vRound ? vRound.cur.slice() : [0, 0.6, 0.6, 0.6];
      vRound = { start: now, end: now + 30 + 15 * R(), from, to: [0, 0.4 + 0.6 * R(), 0.3 + 0.7 * R(), 0.3 + 0.7 * R()], hue: 6.2832 * R(), prime: 0.5 + 0.5 * R(), cur: from };
    }
    const x = now - vRound.start, m = ease(x / 3), cur = vRound.from.map((a, i) => a + (vRound.to[i] - a) * m);
    cur[0] = vRound.prime * (x < 2 ? ease(x / 2) : 1 - ease((x - 5) / 3));
    vRound.cur = cur;
    return [cur[0], cur[1], cur[2], cur[3], vRound.hue];
  }
  let thickSince = 0;
  function thickAmt(st) {
    if (!st || (st.a !== 13 && st.b !== 13)) { thickSince = 0; return 0; }
    const now = performance.now();
    if (!thickSince) thickSince = now;
    const u = Math.min(1, (now - thickSince) / 3000);
    return (0.08 + 0.10 * intensity()) * u * u * (3 - 2 * u);
  }
  const perfOf = () => PERF[settings.perf] || PERF.low;
  const paceOf = () => PACE[settings.pace] || 1;
  const speedFactor = () => (0.1 + (settings.speed / 100) * 2.4) * paceOf();
  const glowGain = () => Math.min(1, 2.5 / speedFactor());
  const intensity = () => Math.max(0, Math.min(1, settings.intensity / 100));

  let clock = 0, lclock = 0, lastNow = performance.now(), brainHz = 0;
  function tick() {
    const now = performance.now(), dt = Math.min(0.1, (now - lastNow) / 1000), sf = speedFactor();
    clock += dt * sf; lclock += dt * Math.min(sf, LIGHT_CAP); lastNow = now;
    pullCur[0] += (pullTarget[0] - pullCur[0]) * Math.min(1, dt * 8);
    pullCur[1] += (pullTarget[1] - pullCur[1]) * Math.min(1, dt * 8);
    return clock;
  }
  function cycleState() {
    const n = CYCLE.length, pos = lclock / 6.5, i = Math.floor(pos) % n, f = pos - Math.floor(pos);
    const blend = f < 0.6 ? 0 : (f - 0.6) / 0.4;
    return { a: CYCLE[i], b: CYCLE[(i + 1) % n], mix: blend * blend * (3 - 2 * blend) };
  }
  let brainStart = performance.now(), brainPhase = 0, brainSpin = 0, brainLast = performance.now();
  function brainState() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - brainLast) / 1000); brainLast = now;
    const spin = 0.05 * paceOf();
    const rate = Math.min(0.25 + 0.6 * (settings.speed / 100), BRAIN_MAX_HZ - 4.8 * spin / (2 * Math.PI));
    brainHz = rate + 4.8 * spin / (2 * Math.PI);
    brainPhase = (brainPhase + dt * rate) % 1;
    brainSpin += dt * spin;
    const adapt = Math.max(10, Math.min(60, settings.adapt));
    const el = (now - brainStart) / 1000;
    const type = Math.floor(el / (adapt + 4)) % 3;
    const phase = el % (adapt + 4);
    let alpha = 1;
    if (phase < 1.5) alpha = phase / 1.5;
    else if (phase > adapt) alpha = Math.max(0, 1 - (phase - adapt) / 2);
    return { type, alpha };
  }
  function modeState() {
    const id = MODES[settings.mode];
    if (id === 4) return cycleState();
    if (id === 5) return { brain: true, a: 5, b: 5, mix: 0 };
    return { a: id, b: id, mix: 0 };
  }

  const home = $('home'), stage = $('stage'), video = $('video'), canvas = $('canvas');
  const pullDot = $('pullDot'), bigPlay = $('bigPlay'), toastEl = $('toast');
  const playBtn = $('playBtn'), seek = $('seek'), tCur = $('tCur'), tDur = $('tDur');
  const stats = { draws: 0, uploads: 0, errors: [] };
  let gl = null, prog = null, tex = null, u = {}, hasFrame = false, texBlocked = false;
  let running = false, raf = 0, lastDraw = 0, objUrl = null, gpuName = 'WebGL1';

  function toast(msg, ms) {
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => { toastEl.hidden = true; }, ms || 3500);
  }
  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function initGL() {
    if (gl) return true;
    try {
      const opts = { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: true };
      gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
      if (!gl) { stats.errors.push('webgl-unavailable'); return false; }
      try {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const r = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '';
          gpuName = r.slice(0, 36) || 'WebGL1';
          if (/Intel.*(HD|Iris|4000|5000)|SwiftShader|Software/i.test(r) && !localStorage.getItem(STORE)) {
            settings.perf = 'low';
          }
        }
      } catch (e) {}
      const sh = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
        return s;
      };
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      for (const name of UNIFORMS) u[name] = gl.getUniformLocation(prog, name);
      gl.uniform1i(u.u_tex, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      return true;
    } catch (e) {
      stats.errors.push(String(e && e.message || e));
      gl = null;
      return false;
    }
  }

  function sizeBuffer() {
    if (!gl) return;
    const p = perfOf();
    const dpr = Math.min(window.devicePixelRatio || 1, p.dpr);
    const rw = Math.max(1, stage.clientWidth || window.innerWidth);
    const rh = Math.max(1, stage.clientHeight || window.innerHeight);
    let w = Math.round(rw * dpr * p.scale), h = Math.round(rh * dpr * p.scale);
    const m = Math.max(w, h);
    if (m > p.max) { const k = p.max / m; w = Math.round(w * k); h = Math.round(h * k); }
    w = Math.max(160, w); h = Math.max(90, h);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    updateSpecBadge();
  }

  function updateSpecBadge() {
    const p = perfOf();
    const b = $('specBadge');
    if (b) b.textContent = p.label + ' · ' + p.fps + 'fps · ' + (canvas.width || 0) + '×' + (canvas.height || 0) + ' · ' + (gl && !texBlocked ? 'WebGL1' : 'CSS Fallback');
  }

  function coverCrop() {
    const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
    const cw = stage.clientWidth || 16, ch = stage.clientHeight || 9;
    const va = vw / vh, ca = cw / ch;
    if (va > ca) { const sx = ca / va; return [sx, 1, (1 - sx) * 0.5, 0]; }
    const sy = va / ca; return [1, sy, 0, (1 - sy) * 0.5];
  }

  function applyFallbackCss(t, k) {
    const hue = Math.round((t * 18) % 360);
    const sat = (1 + 0.45 * k).toFixed(2);
    const con = (1 + 0.18 * k).toFixed(2);
    video.style.filter = 'hue-rotate(' + hue + 'deg) saturate(' + sat + ') contrast(' + con + ')';
    video.style.opacity = '1';
    canvas.style.display = 'none';
  }

  function draw(now) {
    if (!running) return;
    raf = requestAnimationFrame(draw);
    if (document.hidden) return;
    const st = modeState();
    const p = perfOf();
    const minDt = 1000 / (st.brain ? BRAIN_FPS : p.fps);
    if (now - lastDraw < minDt) return;
    lastDraw = now;

    const t = tick(), k = intensity();
    if (!gl || texBlocked) {
      applyFallbackCss(t, k);
      stats.draws++;
      return;
    }

    gl.useProgram(prog);
    gl.uniform2f(u.u_res, canvas.width, canvas.height);
    gl.uniform1f(u.u_int, k);
    gl.uniform2f(u.u_pull, pullCur[0], pullCur[1]);

    if (st.brain) {
      video.style.opacity = '1'; video.style.filter = '';
      canvas.style.display = 'block';
      const b = brainState();
      gl.uniform1f(u.u_brain, 1); gl.uniform1f(u.u_bType, b.type);
      gl.uniform1f(u.u_bAlpha, b.alpha); gl.uniform1f(u.u_bPhase, brainPhase); gl.uniform1f(u.u_bSpin, brainSpin);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      stats.draws++;
      return;
    }

    gl.uniform1f(u.u_brain, 0);
    if (video.readyState >= 2 && video.videoWidth > 0) {
      try {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
        hasFrame = true; stats.uploads++;
      } catch (e) {
        texBlocked = true;
        $('fallbackNote').textContent = 'This remote link blocks direct pixel access — switched to smooth CSS fallback. Local videos get full WebGL1 effects.';
        $('fallbackNote').hidden = false;
        updateSpecBadge();
        return;
      }
    }
    if (!hasFrame) return;
    canvas.style.display = 'block';
    video.style.opacity = '0.001';
    video.style.filter = '';
    const vs = visionState(), crop = coverCrop();
    gl.uniform1f(u.u_time, t); gl.uniform1f(u.u_lt, lclock); gl.uniform1f(u.u_gl, glowGain());
    gl.uniform4f(u.u_vis, vs[0], vs[1], vs[2], vs[3]); gl.uniform1f(u.u_vh, vs[4]);
    gl.uniform1f(u.u_th, thickAmt(st));
    gl.uniform4f(u.u_crop, crop[0], crop[1], crop[2], crop[3]);
    gl.uniform1f(u.u_modeA, st.a); gl.uniform1f(u.u_modeB, st.b); gl.uniform1f(u.u_mix, st.mix);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    stats.draws++;
  }

  function startLoop() {
    if (running) return;
    running = true; lastNow = performance.now(); lastDraw = 0;
    raf = requestAnimationFrame(draw);
  }
  function stopLoop() {
    running = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function syncUI() {
    for (const b of document.querySelectorAll('#catBar button')) {
      b.setAttribute('aria-selected', String(b.dataset.cat === settings.cat));
    }
    for (const b of document.querySelectorAll('#modes button')) {
      const match = settings.cat === 'all' || b.dataset.cat === settings.cat;
      b.hidden = !match;
      b.setAttribute('aria-checked', String(b.dataset.mode === settings.mode));
    }
    for (const b of document.querySelectorAll('#pace button')) {
      b.setAttribute('aria-checked', String(b.dataset.pace === settings.pace));
    }
    for (const b of document.querySelectorAll('#perf button')) {
      b.setAttribute('aria-checked', String(b.dataset.perf === settings.perf));
    }
    $('intensity').value = settings.intensity;
    $('intensityVal').textContent = settings.intensity + '%';
    $('speed').value = settings.speed;
    $('speedVal').textContent = settings.speed + '%';
    $('adapt').value = settings.adapt;
    $('adaptVal').textContent = settings.adapt + 's';
    $('adaptRow').hidden = settings.mode !== 'brain';
    $('brainHint').hidden = settings.mode !== 'brain';
    const isPull = PULL_MODES.has(settings.mode);
    $('pullBar').hidden = !isPull;
    pullDot.hidden = !isPull;
    positionPullDot();
    updateSpecBadge();
  }

  function positionPullDot() {
    pullDot.style.left = (pullTarget[0] * 100).toFixed(1) + '%';
    pullDot.style.top = ((1 - pullTarget[1]) * 100).toFixed(1) + '%';
  }

  function setPullFromClient(cx, cy) {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = Math.max(0.05, Math.min(0.95, (cx - r.left) / r.width));
    const y = Math.max(0.05, Math.min(0.95, 1 - (cy - r.top) / r.height));
    pullTarget = [x, y];
    positionPullDot();
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!PULL_MODES.has(settings.mode)) return;
    pullDragging = true;
    setPullFromClient(e.clientX, e.clientY);
  });
  window.addEventListener('pointermove', (e) => {
    if (!pullDragging) return;
    setPullFromClient(e.clientX, e.clientY);
  }, { passive: true });
  window.addEventListener('pointerup', () => { pullDragging = false; });

  $('resetPullBtn').addEventListener('click', () => {
    pullTarget = [0.5, 0.5];
    positionPullDot();
    toast('Pull point centered');
  });

  function load(src, title, isObj, muted) {
    if (objUrl && objUrl !== src) { URL.revokeObjectURL(objUrl); objUrl = null; }
    if (isObj) objUrl = src;
    hasFrame = false; texBlocked = false;
    $('fallbackNote').hidden = true;
    home.hidden = true; stage.hidden = false;
    $('title').textContent = title || 'Video';
    initGL(); sizeBuffer();
    video.crossOrigin = isObj ? null : 'anonymous';
    video.muted = !!muted;
    video.src = src;
    video.load();
    const p = video.play();
    if (p && p.catch) {
      p.catch(() => { bigPlay.hidden = false; });
    }
    syncUI();
  }

  $('file').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    load(URL.createObjectURL(f), f.name, true, false);
  });
  $('urlForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = $('url').value.trim();
    if (!raw) return;
    load(raw, raw.split('/').pop() || 'Video link', false, false);
  });
  $('demoBtn').addEventListener('click', () => load('demo.mp4', 'Demo clip', false, true));
  $('backBtn').addEventListener('click', () => {
    stopLoop(); video.pause(); video.removeAttribute('src'); video.load();
    stage.hidden = true; home.hidden = false;
  });
  $('toggleUiBtn').addEventListener('click', () => {
    $('controlsBody').classList.toggle('collapsed');
  });
  $('muteBtn').addEventListener('click', () => {
    video.muted = !video.muted;
    $('muteBtn').textContent = video.muted ? '✕' : '♪';
  });
  bigPlay.addEventListener('click', () => { bigPlay.hidden = true; video.play().catch(() => {}); });
  playBtn.addEventListener('click', () => { video.paused ? video.play().catch(() => {}) : video.pause(); });
  video.addEventListener('play', () => { bigPlay.hidden = true; playBtn.textContent = '❚❚'; startLoop(); });
  video.addEventListener('pause', () => { playBtn.textContent = '▶'; stopLoop(); });
  video.addEventListener('ended', () => { playBtn.textContent = '▶'; stopLoop(); });
  video.addEventListener('loadedmetadata', () => { tDur.textContent = fmt(video.duration); sizeBuffer(); });
  video.addEventListener('timeupdate', () => {
    if (!isFinite(video.duration) || !video.duration) return;
    tCur.textContent = fmt(video.currentTime);
    seek.value = String(Math.round((video.currentTime / video.duration) * 1000));
  });
  seek.addEventListener('input', () => {
    if (!isFinite(video.duration) || !video.duration) return;
    video.currentTime = (Number(seek.value) / 1000) * video.duration;
  });
  window.addEventListener('resize', sizeBuffer, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else if (!stage.hidden && !video.paused) startLoop();
  });

  $('catBar').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cat]'); if (!b) return;
    settings.cat = b.dataset.cat; save(); syncUI();
  });
  $('modes').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]'); if (!b) return;
    settings.mode = b.dataset.mode;
    if (settings.mode === 'brain') brainStart = performance.now();
    save(); syncUI();
  });
  $('pace').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-pace]'); if (!b) return;
    settings.pace = b.dataset.pace; save(); syncUI();
  });
  $('perf').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-perf]'); if (!b) return;
    settings.perf = b.dataset.perf; save(); syncUI(); sizeBuffer();
  });
  for (const id of ['intensity', 'speed', 'adapt']) {
    $(id).addEventListener('input', () => { settings[id] = Number($(id).value); save(); syncUI(); });
  }
  if ($('fsBtn') && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) {
    $('fsBtn').hidden = false;
    $('fsBtn').addEventListener('click', () => {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else {
        (stage.requestFullscreen || stage.webkitRequestFullscreen).call(stage);
      }
    });
  }

  const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!standalone && /iPhone|iPad|iPod/.test(navigator.userAgent)) $('installTip').hidden = false;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  syncUI();

  window.__zigMorphPageV4 = {
    owner: ZIG_OWNER, version: '4.0.0',
    modeCount: Object.keys(MODES).length,
    pullModes: [...PULL_MODES],
    allModes: Object.keys(MODES),
    setMode(m) { if (m in MODES) { settings.mode = m; save(); syncUI(); } },
    setPerf(p) { if (p in PERF) { settings.perf = p; save(); syncUI(); sizeBuffer(); } },
    setCat(c) { settings.cat = c; save(); syncUI(); },
    setPull(x, y) { pullTarget = [x, y]; pullCur = [x, y]; positionPullDot(); },
    startDemo() { load('demo.mp4', 'Demo clip', false, true); },
    stats: () => ({
      ...stats, running, hasFrame, texBlocked, mode: settings.mode, perf: settings.perf,
      gpuName, width: canvas.width, height: canvas.height,
      draws: stats.draws, errors: stats.errors.slice(), brainHz,
      lightRate: Math.min(speedFactor(), LIGHT_CAP), pull: [...pullCur]
    })
  };
})();
