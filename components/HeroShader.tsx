"use client"

import { useEffect, useRef } from "react"
import { useReducedMotion } from "motion/react"

/*
 * The hero's light stream drawn live in WebGL, as an alternative to the video.
 * Everything is one fragment shader:
 *   1. a soft haze of saffron, lilac and cobalt bands, rippled by noise like smoke,
 *      that narrows as it is pulled toward the focal point;
 *   2. fine bright threads that sway through the haze and converge on the point;
 *   3. dust that rides the same paths and speeds up as it falls in;
 *   4. a bloom at the point and one beam out to the right edge.
 * The scene is laid out for a 21:9 frame and scaled to cover, like object-fit: cover.
 */

const VERT = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uDark; // 0 light page, 1 dark page (eases between the two)
uniform float uPass; // 0: the soft cloud, drawn small; 1: the sharp details, full size
uniform sampler2D uCloud; // the cloud pass, read back in the sharp pass

const vec2 F = vec2(0.74, 0.5);          // the focal point, in scene units
const vec3 BG_LIGHT = vec3(0.992, 0.988, 0.988); // the page colour, light
const vec3 BG_DARK = vec3(0.078, 0.071, 0.063);  // and dark (#141210)
const vec3 SAFFRON = vec3(1.0, 0.60, 0.22);
const vec3 PEACH = vec3(1.0, 0.76, 0.56);
const vec3 LILAC = vec3(0.86, 0.62, 0.96);
const vec3 VIOLET = vec3(0.58, 0.48, 0.98);
const vec3 COBALT = vec3(0.24, 0.44, 0.96);

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return v / 0.875; // 3 octaves, rescaled to the same range as 4
}

float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

// How far a path still sits from the beam at x: 1 at the left edge, bending in
// harder and harder until it reaches 0 at the focal point.
float pull(float x) {
  float k = clamp(x / F.x, 0.0, 1.0);
  return pow(1.0 - pow(k, 2.3), 1.35);
}

// A point on one of the looping threads, at position sN along it (scene units, already
// stretched to screen proportions). It can turn back on itself, which makes the loops.
vec2 curlPt(float sN, float lanec, float k1, float k2, float k3, float t) {
  float env2 = smoothstep(0.35, 0.9, 0.5 + 0.5 * sin(sN * 11.0 + k1 * 6.283 - t * 0.3)); // loops form and unravel
  float rad = (0.065 + 0.02 * k2) * env2 * (1.0 - smoothstep(0.2, 0.46, sN));
  float th = sN * (66.0 + 10.0 * k3) + k2 * 6.283 - t * 0.9;
  float yb = 0.5 + pow(pull(sN), 0.7) * (lanec + 0.1 * sin(sN * 8.0 + k3 * 6.283 - t * 0.4));
  return vec2((sN + rad / 2.333 * sin(th)) * 2.333, yb + rad * cos(th));
}

// On the light page, semi-transparent colour over near-white washes out, cobalt and
// pink most of all. This lifts saturation there (cool colours more than saffron);
// the dark page already has plenty of colour, so it is left as is.
vec3 rich(vec3 c, float dark) {
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float cool = smoothstep(0.0, 0.25, c.b - c.r * 0.6);   // 0 for saffron, 1 for cobalt and violet
  float k = mix(1.0 + 0.2 + 0.3 * cool, 1.0, dark);
  return clamp(mix(vec3(lum), c, k) - vec3(0.08, 0.06, 0.0) * cool * (1.0 - dark), 0.0, 1.0);
}
const vec3 PINK = vec3(0.92, 0.52, 0.86);
vec3 palette(float t) { // 0 top (saffron) to 1 bottom (cobalt)
  t = clamp(t, 0.0, 1.0);
  if (t < 0.25) return mix(SAFFRON, PEACH, t / 0.25);
  if (t < 0.42) return mix(PEACH, PINK, (t - 0.25) / 0.17);
  if (t < 0.58) return mix(PINK, LILAC, (t - 0.42) / 0.16);
  if (t < 0.72) return mix(LILAC, VIOLET, (t - 0.58) / 0.14);
  return mix(VIOLET, COBALT, (t - 0.72) / 0.28);
}

void main() {
  // Cover a 21:9 scene. A tall screen (a phone) would only show the middle slice and
  // crop off the star and beam, so there the scene is zoomed out a little and slid
  // sideways until the meeting point sits about three quarters across the screen,
  // and lowered so it sits just below the words rather than behind them.
  bool tall = uRes.x < uRes.y;
  float boxH = tall ? max(uRes.y * 0.62, uRes.x / 2.333) : max(uRes.y, uRes.x / 2.333);
  vec2 box = vec2(boxH * 2.333, boxH);
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / box + 0.5;
  if (tall) {
    uv.x += F.x - 0.5 - 0.25 * uRes.x / box.x;
    uv.y += 0.42; // lower, so the star and beam sit just under the words
  }
  float px = 1.0 / boxH;
  float t = uTime;
  float x = uv.x;
  float p = pull(x);
  float before = 1.0 - smoothstep(F.x - 0.01, F.x + 0.02, x);

  vec3 col = mix(BG_LIGHT, BG_DARK, uDark);
  // Two passes: the soft cloud is drawn at low resolution (cheap, and its softness
  // hides it), then everything that must stay crisp is drawn over it at full size.
  bool cloudPass = uPass < 0.5;

  // how far the stream spreads at this x: wide and tall on the left, pinched at the point
  float spread = 0.04 + 0.30 * pow(p, 0.55); // stays thick until close to the point
  float vy = (uv.y - 0.5) / spread;           // -1 bottom edge .. 1 top edge of the stream
  float lead = smoothstep(-0.1, 0.12, x) * (0.3 + 0.7 * before)
             * (1.0 - smoothstep(F.x + 0.08, F.x + 0.2, x)); // fades out before the cut-off below

  // Most of the frame (above, below and right of the stream) shows no cloud at all,
  // so the expensive noise below only runs inside it. This keeps scrolling smooth.
  bool inStream = cloudPass && x < F.x + 0.21 && abs(vy) < 3.4;

  // 1. the haze. One shared smoke field: noise swirled by more noise (domain warping)
  // and stretched along the flow, so it reads as wisps of cloud, not a gradient.
  vec2 warp = vec2(0.0);
  float smoke = 0.0, shift = 0.0, opacity = 1.0;
  if (inStream) {
    vec2 sp = vec2(x * 2.0 - t * 0.07, uv.y * 4.5);
    warp = vec2(fbm(sp + vec2(0.0, t * 0.03)), fbm(sp + vec2(5.2, 1.3) - t * 0.02));
    smoke = smoothstep(0.22, 0.82, fbm(vec2(x * 2.4 - t * 0.09, uv.y * 7.5) + warp * 1.9));
    // Large, slow blotches: where colours drift across the bands, and where the cloud
    // is thick and saturated or thin and see-through. Both move, so patches form and fade.
    shift = (fbm(vec2(x * 1.1 - t * 0.05, uv.y * 1.8 + t * 0.02) + warp) - 0.5) * 0.8;
    float body = fbm(vec2(x * 1.4 - t * 0.07, uv.y * 2.4 - t * 0.03) + warp * 1.3);
    opacity = 0.5 + 0.5 * smoothstep(0.3, 0.62, body); // thin patches stay visible
  }

  vec3 acc = vec3(0.0);
  float dens = 0.0;

  // a light cloud under the whole stream, saffron above and cobalt below
  float env = exp(-vy * vy * 1.8) * lead;
  float cloud = env * (0.2 + 0.8 * smoke) * 0.3;
  acc += palette(0.5 - vy * 0.5 + shift) * cloud;
  dens += cloud;

  // big clouds with a life of their own: they billow, swirl and drift a little up
  // and down at their own pace, independent of the threads
  if (inStream) {
  vec2 cp = vec2(x * 1.1, uv.y * 2.0);
  vec2 cw = vec2(fbm(cp * 1.3 + vec2(t * 0.03, -t * 0.02)),
                 fbm(cp * 1.3 + vec2(4.1 - t * 0.025, 2.7 + t * 0.035)));
  // the streaks point in a direction that varies from place to place and slowly
  // turns over time, so the clouds swirl instead of all lying flat
  float ang = (fbm(cp * 0.7 + vec2(t * 0.02, -t * 0.015)) - 0.5) * 4.0;
  mat2 R = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 rq = R * (cp + cw * 1.5);
  float billow = fbm(vec2(rq.x * 0.8, rq.y * 2.6) + vec2(-t * 0.03, t * 0.02));
  billow = smoothstep(0.34, 0.78, billow);
  float benv = exp(-vy * vy * 0.9) * lead;
  float bc = billow * benv * 0.6;
  acc += palette(0.5 - vy * 0.45 + (fbm(cp * 0.8 + vec2(t * 0.02, 1.0)) - 0.5) * 0.9) * bc;
  dens += bc;
  }

  // 2. the threads, each carrying its own cloudy trail. The trail follows the
  // thread's curve, its texture is read in the thread's own coordinates so it flows
  // along it toward the point, and it swells and thins as it travels.
  // Threads 9 to 12 are trails only, to give the stream more body.
  float lines = 0.0;
  float halo = 0.0;
  for (int j = 0; j < 13; j++) {
    float fj = float(j);
    float h1 = hash(fj + 1.3), h2 = hash(fj + 7.7), h3 = hash(fj + 13.1), h4 = hash(fj + 21.9);
    float lane01 = j < 9 ? (fj + 0.5) / 9.0 : hash(fj + 31.0);
    float lane = mix(0.21, -0.21, lane01);
    float sway = (0.12 + 0.08 * h1) * sin(x * (7.0 + 5.0 * h2) + h3 * 6.283 - t * (0.45 + 0.3 * h4))
               + 0.03 * sin(x * (15.0 + 6.0 * h1) - t * (0.35 + 0.3 * h2));
    float pb = pow(p, 0.7);
    float y = 0.5 + pb * (lane + sway);
    float d = uv.y - y;

    // the trail
    float tw = mix(0.01, 0.1, pb) * (0.75 + 0.5 * h2)
             * (0.75 + 0.35 * sin(x * 3.0 - t * 0.6 + h1 * 6.283));   // swells as it travels
    // only where the trail can actually be seen (beyond ~2.6 widths it is invisible)
    if (cloudPass && abs(d) < tw * 2.6 && x < F.x + 0.21) {
      float along = x * 2.6 - t * (0.3 + 0.2 * h4);                   // flows toward the point
      // long streaks along the thread, fine striations across it, like silk
      float wisp = fbm(vec2(along, d / tw * 1.6 + h3 * 9.0));
      wisp = 0.5 * wisp + 0.5 * noise(vec2(along * 0.5 + 3.0, d / tw * 0.5 + h2 * 4.0));
      float patch = smoothstep(0.2, 0.72, noise(vec2(x * 1.2 - t * (0.25 + 0.15 * h2) + h1 * 7.0, h4 * 5.0)));
      float tst = smoothstep(0.2, 0.9, noise(vec2(along * 0.8, d / tw * 2.0 + h4 * 5.0)));
      float trail = exp(-d * d / (tw * tw)) * (0.35 + 0.5 * wisp + 0.15 * tst) * (0.4 + 0.6 * patch) * lead;
      trail *= j < 9 ? 0.6 : 0.45;
      acc += palette(lane01 + shift * 0.6 + (h1 - 0.5) * 0.15 + (tst - 0.5) * 0.25) * trail;
      dens += trail;
    }

    // the bright line itself, with pulses running toward the point
    if (!cloudPass && j < 9) {
      float th = px * (1.1 + 0.9 * h4);
      float ad = abs(d);
      float run = 0.7 + 0.3 * sin(x * 38.0 - t * 3.5 + h1 * 6.283);
      float bright = (0.55 + 0.45 * (1.0 - p)) * run * smoothstep(-0.02, 0.12, x) * before;
      lines += exp(-ad * ad / (th * th)) * bright;
      halo += exp(-ad / (px * 7.0)) * bright * 0.3;
    }
  }
  // Loops: a few threads on the left curl into real loops that form, twist and
  // unravel as they drift. Drawn as a curve that can turn back on itself, measured by
  // distance to its segments, and skipped wherever a loop cannot be. They fade out
  // well before the meeting point.
  float curls = 0.0;
  if (!cloudPass && x < 0.52 && abs(uv.y - 0.5) < 0.42) {
    for (int c = 0; c < 3; c++) {
      float fc = float(c);
      float k1 = hash(fc + 81.0), k2 = hash(fc + 87.0), k3 = hash(fc + 93.0);
      float lanec = mix(0.17, -0.17, (fc + 0.5) / 3.0);
      float ybHere = 0.5 + pow(pull(x), 0.7) * (lanec + 0.1 * sin(x * 8.0 + k3 * 6.283 - t * 0.4));
      if (abs(uv.y - ybHere) > 0.1) continue;
      // Smooth curves without many points: a coarse pass finds roughly where on the loop
      // the nearest point is, then only that short stretch is measured, finely.
      vec2 q = uv * vec2(2.333, 1.0);
      const float S0 = -0.02;
      const float SL = 0.5;
      // The coarse pass keeps the nearest stretch and the nearest stretch on another part
      // of the curve, so where a loop crosses itself both strands stay unbroken.
      const float DS = SL / 64.0;
      vec2 prev = curlPt(S0, lanec, k1, k2, k3, t);
      float b1 = 1.0, s1 = S0, b2 = 1.0, s2 = S0;
      for (int n = 1; n <= 64; n++) {
        float sN = S0 + float(n) * DS;
        vec2 pt = curlPt(sN, lanec, k1, k2, k3, t);
        float dd = segDist(q, prev, pt);
        if (dd < b1) {
          if (abs(sN - s1) > DS * 3.0) { b2 = b1; s2 = s1; }
          b1 = dd; s1 = sN;
        } else if (dd < b2 && abs(sN - s1) > DS * 3.0) {
          b2 = dd; s2 = sN;
        }
        prev = pt;
      }
      float best = 1.0;
      for (int w = 0; w < 2; w++) {
        float a0 = (w == 0 ? s1 : s2) - DS * 1.5;
        prev = curlPt(a0, lanec, k1, k2, k3, t);
        for (int n = 1; n <= 20; n++) {
          vec2 pt = curlPt(a0 + float(n) / 20.0 * DS * 2.0, lanec, k1, k2, k3, t);
          best = min(best, segDist(q, prev, pt));
          prev = pt;
        }
      }
      float cth = px * 1.2;
      curls += exp(-best * best / (cth * cth)) * 0.8 + exp(-best / (px * 6.0)) * 0.14;
    }
    curls *= smoothstep(-0.02, 0.08, x);
  }
  // The loops stop curling by x = 0.46 and the curve above is only traced that far, so
  // from there on each loop thread carries on as a plain thread (the same path, now
  // just a line) all the way into the point, rather than ending in mid-air.
  curls *= 1.0 - smoothstep(0.44, 0.46, x);
  if (!cloudPass && x > 0.43 && x < F.x + 0.01) {
    float tails = 0.0;
    for (int c = 0; c < 3; c++) {
      float fc = float(c);
      float k3 = hash(fc + 93.0);
      float lanec = mix(0.17, -0.17, (fc + 0.5) / 3.0);
      float yb = 0.5 + pow(pull(x), 0.7) * (lanec + 0.1 * sin(x * 8.0 + k3 * 6.283 - t * 0.4));
      float ad = abs(uv.y - yb);
      float cth = px * 1.2;
      tails += exp(-ad * ad / (cth * cth)) * 0.8 + exp(-ad / (px * 6.0)) * 0.14;
    }
    curls += tails * smoothstep(0.44, 0.46, x) * before;
  }

  if (cloudPass) {
  // a touch denser on the light page, so thick patches feel richer
  float hazeA = (1.0 - exp(-dens * mix(2.5, 2.2, uDark))) * opacity;
  col = mix(col, rich(acc / max(dens, 1e-4), uDark), clamp(hazeA, 0.0, 0.95));

  // broad cloud ribbons that sweep up and down at steep angles on their own slow
  // waves. Each one's texture is streaked along its own direction (measured across
  // the ribbon, not straight up), and its colour warms as it rises and cools as it falls.
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float g1 = hash(fk + 51.0), g2 = hash(fk + 57.0), g3 = hash(fk + 63.0), g4 = hash(fk + 69.0);
    float lane01 = (fk + 0.5) / 4.0;
    float lane = mix(0.16, -0.16, lane01);
    float A = 0.26 + 0.14 * g1;
    float kf = 3.0 + 2.5 * g2;
    float arg = x * kf + g3 * 6.283 - t * (0.22 + 0.14 * g4);
    float pbr = pow(p, 0.6);
    float yy = 0.5 + pbr * (lane + A * sin(arg) + 0.06 * sin(2.1 * arg + g4 * 6.283));
    float slope = pbr * (A * kf * cos(arg) + 0.06 * 2.1 * kf * cos(2.1 * arg + g4 * 6.283));
    float dperp = (uv.y - yy) / sqrt(1.0 + pow(slope / 2.333, 2.0));
    float rw = mix(0.02, 0.13, pbr) * (0.8 + 0.4 * g1);
    if (abs(dperp) > rw * 2.6 || x > F.x + 0.21) continue;     // invisible this far out
    float tex = fbm(vec2(x * 2.2 - t * 0.15 + g2 * 5.0, dperp / rw * 1.3 + g3 * 9.0));
    // fine streaks running along the ribbon, like combed silk: long along it, thin
    // across it, sharpened a little so they read as defined strokes inside the softness
    float along2 = x * 1.6 - t * 0.12 + g1 * 4.0;
    float st = noise(vec2(along2, dperp / rw * 1.6 + g4 * 7.0)) * 0.75
             + noise(vec2(along2 * 1.5, dperp / rw * 3.2 + g2 * 3.0)) * 0.25;
    float streak = smoothstep(0.2, 0.9, st);
    float prof = exp(-dperp * dperp / (rw * rw));
    float rg = prof * (0.35 + 0.4 * tex + 0.3 * streak) * lead * (0.45 + 0.55 * opacity);
    // painted on top as its own translucent layer, so its edges and the places
    // where two ribbons cross stay visible
    // each streak takes a slightly different colour, so the colours stay distinct
    vec3 rc = rich(palette(lane01 + shift * 0.5 - sin(arg) * 0.18 + (st - 0.5) * 0.25), uDark);
    col = mix(col, rc, clamp(rg * mix(0.66, 0.6, uDark), 0.0, 0.75));
  }

  gl_FragColor = vec4(col, 1.0);
  return;
  }

  // the sharp pass starts from the soft cloud, scaled up
  col = texture2D(uCloud, gl_FragCoord.xy / uRes).rgb;
  col = mix(col, vec3(1.0, 0.84, 0.62), clamp(halo, 0.0, 0.6));
  col = mix(col, vec3(1.0, 0.95, 0.84), clamp(lines, 0.0, 1.0) * 0.95);
  col = mix(col, vec3(1.0, 0.92, 0.80), clamp(curls, 0.0, 0.9));

  // 3. dust. Two layers: specks that ride the threads in "lane space" (so they
  // converge with them and speed up as the paths pinch), and a finer drift of
  // sparkles scattered through and around the cloud.
  float speed = 1.4;
  float v = (uv.y - 0.5) / max(p, 0.03);
  vec2 q = vec2(x * 40.0 - t * speed, v * 16.0);
  vec2 cell = floor(q);
  float r = hash2(cell);
  if (r > 0.5 && abs(v) < 0.5 && x < F.x + 0.01) {
    vec2 at = vec2(hash2(cell + 3.1), hash2(cell + 9.7)) * 0.8 + 0.1;
    float dx = (cell.x + at.x + t * speed) / 40.0;
    float dy = 0.5 + ((cell.y + at.y) / 16.0) * pull(dx);
    float dist = length((uv - vec2(dx, dy)) * box);
    float size = 0.7 + 1.2 * hash2(cell + 5.5);
    float twinkle = 0.55 + 0.45 * sin(t * 3.0 + r * 40.0);
    float spark = smoothstep(size, size * 0.15, dist) * twinkle;
    float halo3 = exp(-dist / (size * 2.5)) * 0.25 * twinkle;
    vec3 dc = palette(clamp(0.5 - ((cell.y + at.y) / 16.0), 0.0, 1.0));
    col = mix(col, mix(dc, vec3(1.0, 0.95, 0.85), 0.4), clamp(halo3, 0.0, 1.0));
    col = mix(col, vec3(1.0, 0.98, 0.94), spark);
  }
  vec2 q2 = vec2((x - t * 0.02) * 90.0, uv.y * 38.0);
  vec2 c2 = floor(q2);
  float r2 = hash2(c2 + 17.0);
  float near = exp(-vy * vy * 0.5) * smoothstep(-0.05, 0.1, x) * (0.25 + 0.75 * before);
  if (r2 > 0.62) {
    vec2 at2 = vec2(hash2(c2 + 2.3), hash2(c2 + 8.1)) * 0.8 + 0.1;
    vec2 pos2 = vec2((c2.x + at2.x) / 90.0 + t * 0.02, (c2.y + at2.y) / 38.0);
    float dist2 = length((uv - pos2) * box);
    float size2 = 0.6 + 1.1 * hash2(c2 + 4.4);
    float tw2 = 0.5 + 0.5 * sin(t * (2.0 + 3.0 * r2) + r2 * 60.0);
    float s2 = smoothstep(size2, size2 * 0.1, dist2) * tw2 * near;
    vec3 dc2 = palette(clamp(0.5 - vy * 0.5, 0.0, 1.0));
    float g2 = exp(-dist2 / (size2 * 3.0)) * 0.3 * tw2 * near;
    col = mix(col, vec3(1.0, 0.9, 0.75), clamp(g2, 0.0, 1.0));
    col = mix(col, mix(dc2, vec3(1.0, 0.98, 0.95), 0.75), clamp(s2 * 1.2, 0.0, 1.0));
  }

  // larger dust that wanders on its own: soft glowing specks, each drifting slowly
  // and turning in its own small loop
  vec2 q3 = vec2(uv.x * 26.0, uv.y * 11.0);
  vec2 c3 = floor(q3);
  float r3 = hash2(c3 + 41.0);
  if (r3 > 0.5) {
    float ph = r3 * 50.0;
    vec2 wander = vec2(sin(t * (0.25 + 0.3 * r3) + ph), cos(t * (0.2 + 0.25 * r3) + ph * 1.3)) * 0.22;
    vec2 at3 = vec2(hash2(c3 + 6.1), hash2(c3 + 2.9)) * 0.4 + 0.3 + wander;
    vec2 pos3 = (c3 + at3) / vec2(26.0, 11.0);
    float dist3 = length((uv - pos3) * box);
    float size3 = 1.8 + 2.6 * hash2(c3 + 7.7);
    float tw3 = 0.55 + 0.45 * sin(t * (0.8 + r3) + ph);
    float vy3 = (pos3.y - 0.5) / (0.04 + 0.3 * pow(pull(pos3.x), 0.55));
    float in3 = (0.06 + 0.94 * exp(-vy3 * vy3 * 0.6)) * smoothstep(-0.05, 0.1, pos3.x) * (1.0 - smoothstep(F.x, F.x + 0.2, pos3.x) * 0.8);
    float core3 = smoothstep(size3, size3 * 0.3, dist3);
    float glow3 = exp(-dist3 / (size3 * 1.8)) * 0.8;
    // a warm glow around each speck so it shows on the pale cloud, then a bright core
    col = mix(col, vec3(1.0, 0.80, 0.55), clamp(glow3 * tw3 * in3, 0.0, 0.5));
    col = mix(col, vec3(1.0, 0.99, 0.96), clamp(core3 * tw3 * in3, 0.0, 0.95));
  }

  // 4. the beam and the bloom
  float bx = x - F.x;
  float dyb = uv.y - 0.5;
  if (bx > -0.03) {
    float fade = smoothstep(-0.03, 0.0, bx) * (1.0 - 0.55 * smoothstep(0.0, 0.3, bx));
    float pulse = 0.85 + 0.15 * sin(bx * 40.0 - t * 5.0);
    // a crisp core with a thin warm edge, and only a faint glow around it
    float bw = px * 1.6;
    float core = exp(-dyb * dyb / (bw * bw)) * fade * pulse;
    float warm = exp(-abs(dyb) / (0.0045 + max(bx, 0.0) * 0.012)) * fade;
    float haze2 = exp(-abs(dyb) / (0.025 + max(bx, 0.0) * 0.04)) * fade * 0.5;
    col = mix(col, vec3(1.0, 0.86, 0.70), clamp(haze2, 0.0, 1.0) * 0.22);
    col = mix(col, vec3(1.0, 0.66, 0.30), clamp(warm, 0.0, 1.0) * 0.75);
    // a gold core on the light page (white would vanish there), white on dark
    col = mix(col, mix(vec3(0.98, 0.62, 0.28), vec3(1.0, 0.98, 0.93), uDark), clamp(core, 0.0, 1.0));
  }
  // the star at the meeting point: it swells and shrinks slowly, flickers quickly,
  // and throws four long rays and four short diagonal ones
  vec2 fd = (uv - F) * box / boxH;
  float rr = length(fd);
  float swell = 0.9 + 0.08 * sin(t * 0.8) + 0.04 * sin(t * 2.1 + 1.3); // slow, gentle grow and shrink
  float flick = 0.94 + 0.03 * sin(t * 11.0) + 0.02 * sin(t * 19.0 + 2.0)
              + 0.04 * (noise(vec2(t * 6.0, 3.7)) - 0.5);                // faint twinkle
  float glow = swell * flick;
  float sz = 0.85 + 0.3 * swell;                                         // overall size
  float wide = exp(-rr * 5.0 / sz) * glow;
  float mid = exp(-rr * 18.0 / sz) * 1.2 * glow;
  float tight = exp(-rr * 55.0 / sz) * 1.5 * glow;   // a small, defined core
  float len = 7.0 / sz;   // smaller number = longer rays
  float rw2 = mix(105.0, 160.0, uDark); // rays a little thicker on the light page
  float rays = exp(-abs(fd.y) * rw2) * exp(-abs(fd.x) * len * 2.2)
             + exp(-abs(fd.x) * rw2) * exp(-abs(fd.y) * len * 3.0);
  vec2 dg = vec2(fd.x + fd.y, fd.x - fd.y) * 0.7071;
  float diag = (exp(-abs(dg.y) * 220.0) * exp(-abs(dg.x) * len * 9.0)
              + exp(-abs(dg.x) * 220.0) * exp(-abs(dg.y) * len * 9.0)) * 0.35;
  float star = (rays + diag) * glow;
  // a softer, wider copy of the rays in gold, so they show against the pale page
  float raysSoft = exp(-abs(fd.y) * 45.0) * exp(-abs(fd.x) * len * 2.0)
                 + exp(-abs(fd.x) * 45.0) * exp(-abs(fd.y) * len * 2.6);
  // on a dark page a wide pale glow turns muddy, so it is kept tighter there
  // the glow is kept small and faint so the star and the beam keep their shape
  col = mix(col, vec3(1.0, 0.86, 0.70), clamp(wide, 0.0, 1.0) * mix(0.28, 0.1, uDark));
  col = mix(col, vec3(1.0, 0.70, 0.38), clamp(mid, 0.0, 1.0) * mix(0.45, 0.35, uDark));
  col = mix(col, vec3(1.0, 0.68, 0.34), clamp(raysSoft * glow * 0.25, 0.0, 0.35));
  // White on a near-white page has no edge, so in light mode the rays are drawn in a
  // warm gold and only the very centre is white. In dark mode white reads on its own.
  vec3 rayCol = mix(vec3(0.96, 0.58, 0.22), vec3(1.0, 0.99, 0.96), uDark);
  col = mix(col, rayCol, clamp(star * mix(1.6, 1.15, uDark), 0.0, 1.0));
  float pin = exp(-rr * mix(95.0, 55.0, uDark) / sz) * 1.5 * glow;       // the centre
  col = mix(col, mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.99, 0.96), uDark), clamp(tight * (1.0 - uDark) * 1.1, 0.0, 1.0));
  col = mix(col, vec3(1.0, 0.99, 0.96), clamp(pin, 0.0, 1.0));

  // fine grain
  col += (hash2(gl_FragCoord.xy + fract(t) * 100.0) - 0.5) * 0.015;
  gl_FragColor = vec4(col, 1.0);
}
`

export default function HeroShader({ className = "" }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const gl = el.getContext("webgl", { antialias: false, premultipliedAlpha: false })
    if (!gl) return

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, "a")
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const uRes = gl.getUniformLocation(prog, "uRes")
    const uTime = gl.getUniformLocation(prog, "uTime")
    const uDark = gl.getUniformLocation(prog, "uDark")
    const uPass = gl.getUniformLocation(prog, "uPass")
    gl.uniform1i(gl.getUniformLocation(prog, "uCloud"), 0)

    // The soft cloud is drawn into a small offscreen texture, then scaled up under
    // the sharp details, which are drawn at full screen resolution.
    const cloudTex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, cloudTex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const fbo = gl.createFramebuffer()
    let cw = 1
    let ch = 1

    // Follow the site's theme (data-theme on <html>) and ease between light and dark
    const isDark = () => document.documentElement.getAttribute("data-theme") === "dark"
    let dark = isDark() ? 1 : 0
    let darkTarget = dark

    const resize = () => {
      // sharp details at full resolution (capped at 1.25x on retina screens) ...
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
      el.width = Math.max(1, Math.round(el.clientWidth * dpr))
      el.height = Math.max(1, Math.round(el.clientHeight * dpr))
      // ... the soft cloud at half the CSS size, which its blur hides completely
      cw = Math.max(1, Math.round(el.clientWidth * 0.5))
      ch = Math.max(1, Math.round(el.clientHeight * 0.5))
      gl.bindTexture(gl.TEXTURE_2D, cloudTex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cloudTex, 0)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    resize()

    let elapsed = 4 // start mid-flow so the first frame already looks settled
    let last = 0
    let raf = 0
    const draw = () => {
      gl.uniform1f(uTime, elapsed)
      gl.uniform1f(uDark, dark)
      // pass 1: the soft cloud, small and offscreen (its texture must not be bound
      // for reading while it is being drawn into, or the browser skips the draw)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.viewport(0, 0, cw, ch)
      gl.uniform2f(uRes, cw, ch)
      gl.uniform1f(uPass, 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      // pass 2: the cloud scaled up, with the sharp details over it, full size
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, el.width, el.height)
      gl.uniform2f(uRes, el.width, el.height)
      gl.uniform1f(uPass, 1)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, cloudTex)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const loop = (now: number) => {
      const dt = last ? Math.min(now - last, 50) / 1000 : 0
      // the stream slows as the hero scrolls away, to a fifth of its pace at the bottom
      const r = el.getBoundingClientRect()
      const away = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)))
      elapsed += dt * (1 - 0.8 * away)
      last = now
      dark += (darkTarget - dark) * Math.min(1, dt * 6)
      draw()
      raf = requestAnimationFrame(loop)
    }

    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf)
      last = 0
      if (entry.isIntersecting && !reduce) raf = requestAnimationFrame(loop)
    })
    io.observe(el)
    const mo = new MutationObserver(() => {
      darkTarget = isDark() ? 1 : 0
      if (reduce) {
        dark = darkTarget
        draw()
      }
    })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
    const ro = new ResizeObserver(() => {
      resize()
      draw()
    })
    ro.observe(el)
    draw()

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      mo.disconnect()
    }
  }, [reduce])

  return <canvas ref={canvas} aria-hidden className={`block h-full w-full ${className}`} />
}
