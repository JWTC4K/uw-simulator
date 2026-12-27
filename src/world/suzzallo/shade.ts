/** The one shader of the library interior. Bounced light comes from volumes baked by tools/bake_library.mjs, direct sun from the game's own shadow map. All lighting is worked out in the building's own frame. */
import * as THREE from 'three';
import { TEX } from './mesh';
import { TILE, MOD } from './paint';

const list = (f: (i: number) => string) => TEX.map((_, i) => f(i)).join(','), L = (t: typeof TEX[number]) => TEX.indexOf(t);
const VERT = /* glsl */`
attribute vec4 mat, col; varying vec3 vP, vN, vV, vC; varying vec2 vU; flat varying vec4 vM; uniform vec3 eye;
#ifdef BEND
attribute vec4 aB; /* the Loop's tunnel: curvature sideways and upwards of this piece of track, distance along it, and which track */ varying vec2 vS;
#endif
#ifdef RIDE
attribute vec2 aS; /* a carriage: where it is within the lamps of the tunnel, and which way it points */ varying vec4 vQ; flat varying vec2 vR;
#endif
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  vec4 l = vec4(position, 1.); vec3 n = normal;
  #ifdef BEND
    l.xy += .5 * aB.xy * l.z * l.z; vS = vec2(aB.z + position.z, aB.w);
  #endif
  #ifdef USE_INSTANCING
    l = instanceMatrix * l;
    #ifndef SELF
      n = mat3(instanceMatrix) * n;
    #endif
  #endif
  vP = l.xyz; vN = n; vV = eye - vP;
  #ifdef SELF /* lit in its own frame, by the one volume that all its copies share */
    vV = transpose(mat3(instanceMatrix)) * vV; vP = position;
  #endif
  #ifdef RIDE
    vQ = vec4(position.xy, aS.x + position.z * aS.y, aS.y); vR = vec2(instanceMatrix[0][0], instanceMatrix[2][0]);
  #endif
  vU = uv; vM = mat; vC = col.rgb * col.rgb * (col.rgb * .305306011 + .682171111) + col.rgb * .012522878;
  vec4 worldPosition = modelMatrix * l, mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #undef HAS_NORMAL
  #include <shadowmap_vertex>
}`;
const FRAG = /* glsl */`
precision highp sampler2DArray; precision highp sampler3D;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
varying vec3 vP, vN, vV, vC; varying vec2 vU; flat varying vec4 vM;
uniform sampler2DArray tC, tN; uniform sampler2D tG, tS, tA; uniform sampler3D v0, v1; uniform vec3 zA, zB, zD, sunL, skyC; uniform float zK, gain, glow, sunK; uniform vec4 blob[4]; uniform vec4 pA[2]; uniform vec3 pB[2], pC[2]; uniform float pT;
const float TILE[${TEX.length}] = float[](${list(i => (TILE[TEX[i]] || 1).toFixed(2))}); const float MODK[${TEX.length}] = float[](${list(i => MOD.includes(TEX[i]) ? '2.' : '1.')});
#ifdef BEND
varying vec2 vS; uniform vec4 heads[4];
#endif
#ifdef RIDE
varying vec4 vQ; flat varying vec2 vR; uniform sampler3D t0, t1; uniform vec3 qA, qB, qD, sO; uniform vec4 sT; uniform float qK;
/** A carriage is lit by the station while it stands in it and by the lamps of the tunnel outside. */
void probe(vec3 p, out vec3 e, out vec3 d) {
  vec3 o = p - sO, q = vec3(o.x * sT.x - o.z * sT.y, o.y, o.x * sT.y + o.z * sT.x); float k = smoothstep(sT.z - 1.5, sT.z + 1.5, q.z) * (1. - smoothstep(sT.w - 1.5, sT.w + 1.5, q.z)) * step(abs(q.x), 14.) * step(abs(o.y), 20.); vec3 e1 = vec3(0.), e2 = e1, d1 = e1, d2 = e1;
  if (k > 0.) { vec3 t = (clamp((q - zA) / (zB - zA), 0., 1.) * (zD - 1.) + .5) / zD; vec4 a = texture(v0, t); e1 = a.rgb * a.rgb * zK; d1 = texture(v1, t).xyz * 2. - 1.; d1 = vec3(d1.x * sT.x + d1.z * sT.y, d1.y, d1.z * sT.x - d1.x * sT.y); }
  if (k < 1.) { vec3 r = p - vP; vec2 h = vec2(r.x * vR.x - r.z * vR.y, r.x * vR.y + r.z * vR.x); vec3 w = vec3((vQ.x + h.x) * vQ.w, vQ.y + r.y, mod(vQ.z + h.y * vQ.w, 12.) - 6.), t = (clamp((w - qA) / (qB - qA), 0., 1.) * (qD - 1.) + .5) / qD; vec4 a = texture(t0, t); e2 = a.rgb * a.rgb * qK; d2 = (texture(t1, t).xyz * 2. - 1.) * vec3(vQ.w, 1., vQ.w); d2 = vec3(d2.x * vR.x + d2.z * vR.y, d2.y, d2.z * vR.x - d2.x * vR.y); }
  e = mix(e2, e1, k) * vec3(.91, 1., 1.17); d = mix(d2, d1, k); }
#else
/** Mean light and its direction at a point. */
void probe(vec3 p, out vec3 e, out vec3 d) { vec3 t = (clamp((p - zA) / (zB - zA), 0., 1.) * (zD - 1.) + .5) / zD; vec4 a = texture(v0, t); e = a.rgb * a.rgb * zK * vec3(.91, 1., 1.17); /* the eye settles on lamp light */ d = texture(v1, t).xyz * 2. - 1.; }
#endif
#ifdef PANE
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); } float n1(float x) { float i = floor(x), f = x - i; return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }
float n2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); float k = i.x + i.y * 57.; return mix(mix(h1(k), h1(k + 1.), f.x), mix(h1(k + 57.), h1(k + 58.), f.x), f.y); }
/** What little of the campus is seen past a window: brick paving, a line of trees with halls behind it, sky. Drawn on a sheet about twenty-five metres out, so that it shifts as you walk by. */
vec3 outside(vec3 r, vec3 g) {
  float t = 25. / max(-dot(r, g), .12); vec3 p = vP + r * t; float s = dot(p, vec3(g.z, 0., -g.x)) + g.x * 31. + g.z * 57., h = p.y, bl = floor(s / 23.), hall = 9. + 5. * step(.45, h1(bl)) + step(.5, h1(bl + 7.)) * 3., soft = .35 + 14. * fwidth(s);
  float leaf = n2(vec2(s, h) * 1.1) * .5 + n2(vec2(s, h) * 2.7 + 9.) * .3 + n2(vec2(s, h) * 6.3 + 4.) * .2, tree = 3. + 8. * n1(s * .13) + 3. * (leaf - .3) + 1.5 * n1(s * .9), gap = n2(vec2(s, h) * .8 + 31.);
  vec3 sky = mix(vec3(1.02, 1.03, 1.), vec3(.66, .82, 1.06), smoothstep(-.02, .55, r.y)), wall = mix(vec3(.40, .27, .21), vec3(.5, .46, .39), h1(bl + 3.)) * (1. - .22 * smoothstep(.55, .6, fract(h * .28)) * smoothstep(.4, .45, fract(s * .3))), c = mix(mix(wall, sky, .3), sky, smoothstep(hall - .1, hall + .1, h));
  vec3 green = mix(vec3(.10, .13, .075), vec3(.33, .37, .2), smoothstep(.25, .75, leaf)) * (.65 + .35 * smoothstep(1.5, max(tree, 2.), h)); c = mix(mix(green, sky, .1), c, max(smoothstep(tree - soft, tree + soft, h), smoothstep(.72, .8, gap) * .7 * smoothstep(1.5, 4., h)));
  float gy = -vP.y - 1.; if (r.y < 0. && gy / r.y < t) c = vec3(.36, .22, .18) * (.85 + .3 * n1(dot(vP + r * gy / r.y, vec3(3., 0., 2.))));
  return c * skyC * .8;
}
#endif
void main() {
  int id = int(vM.x + .5); float kind = floor(vM.w + .5); vec3 V = normalize(vV), N = normalize(vN), G = N; vec2 u = vU / TILE[id], ux = dFdx(vU), uy = dFdy(vU);
  #ifdef CLEAR
    if (!gl_FrontFacing) N = -N; vec3 e, d; probe(vP + N * .5, e, d); float f = .04 + .96 * pow(1. - abs(dot(N, V)), 5.), k = .05 + .7 * f; gl_FragColor = vec4(e * gain * (.35 + .5 * f) * vec3(.94, 1., .98), k);
  #elif defined(PANE)
    if (id == ${L('perf')}) { gl_FragColor = vec4(outside(-V, G), 1.); } else {
    vec3 g = id == ${L('plaster')} ? texture(tG, vU).rgb : vec3(.93, .96, 1.); vec3 sun = max(dot(-N, sunL), 0.) * sunK * vec3(1., .86, .62); float up = .72 + .28 * smoothstep(0., 9., vP.y - zA.y);
    vec3 e, d; probe(vP + N * .6, e, d); vec3 c = g * (skyC * up + sun) * vC + e * .05 * gain;
    gl_FragColor = vec4(c, 1.); }
  #else
    vec3 q1 = dFdx(vP), q2 = dFdy(vP); vec4 tx, nx;
    if (id == ${L('globe')}) { u = vec2(atan(N.z, -N.x) * .1591549 + .5, asin(clamp(N.y, -1., 1.)) * .3183099 + .5); tx = textureLod(tC, vec3(u, float(id)), 0.); nx = vec4(.5, .5, .5, 1.); }
    else { vec2 a = ux / TILE[id], b = uy / TILE[id]; tx = textureGrad(tC, vec3(u, float(id)), a, b); nx = textureGrad(tN, vec3(u, float(id)), a, b); }
    if (id == ${L('sign')}) tx.rgb = mix(vec3(.028, .015, .05), vec3(.92), textureGrad(tS, vU, ux, uy).r); if (id == ${L('art')}) tx.rgb = textureGrad(tA, vU, ux, uy).rgb;
    if (id == ${L('net')}) { /* cord and gaps; far off the cords thin out into a screen */ vec2 k = vU * 10., w = fwidth(k), f = abs(fract(k + .5) - .5); float a = max(1. - smoothstep(.045, .045 + w.x, f.x), 1. - smoothstep(.045, .045 + w.y, f.y)), fd = smoothstep(.3, .9, max(w.x, w.y)); a = mix(a, .3, fd); if (a < mix(.5, fract(dot(floor(gl_FragCoord.xy), vec2(.7548777, .5698403))), fd)) discard; }
    vec3 base = vC * tx.rgb * MODK[id]; float ro = clamp(vM.y / 255. * nx.b * 1.99, .06, 1.), me = vM.z / 255., cav = nx.a; vec3 lit = vec3(0.);
    if (id == ${L('mark')}) { /* lettering on the mesh's own colour: white, dark, or amber lamps */ base = mix(vC, me < .3 ? vec3(.9) : me < .7 ? vec3(.012, .014, .02) : vec3(1., .33, .03), smoothstep(.25, .75, textureGrad(tS, vU, ux, uy).r)); me = 0.; }
    if (id == ${L('strata')}) { float w = min(1., length(ux) * 1.2); lit = tx.r * mix(vec3(.05, .42, 1.), vec3(.3, .85, 1.), smoothstep(.3, .9, tx.r)) * (1.5 + 1.2 * w) * (.75 + .25 * sin(vU.x * .21 + vU.y * .17)); base = vC; }
    { vec3 p1 = cross(q2, N), p2 = cross(N, q1), T = p1 * ux.x + p2 * uy.x, B = p1 * ux.y + p2 * uy.y; float m = max(dot(T, T), dot(B, B)); if (m > 0. && id != ${L('globe')}) { m = inversesqrt(m); vec2 k = nx.xy * 2. - 1.; N = normalize(N + (T * k.x + B * k.y) * m * .9); } }
    if (kind == 2. || kind == 3.) { float off = 1.; for (int i = 0; i < 2; i++) if (kind == 2. && pA[i].w > 0. && vP.y > pA[i].y + 1.6 && all(greaterThan(vP, pA[i].xyz)) && all(lessThan(vP, pB[i]))) off = .09; gl_FragColor = vec4(base * off * (kind == 2. ? glow : 1.1), 1.); }
    else {
      vec3 e, d; probe(vP + G * .55, e, d); e *= gain; float nv = max(dot(N, V), .02); float r1 = min(length(d), .98), a1 = (1. - r1) / (1. + r1), q1l = .5 + .5 * dot(d, N) / max(r1, 1e-3), p1l = 1. + 2. * r1; vec3 irr = e * (a1 + (1. - a1) * (p1l + 1.) * pow(max(q1l, 1e-4), p1l));
      vec3 R = reflect(-V, N), f0 = mix(vec3(.04), base, me); float r4 = 1. - ro, ds = length(d), w = r4 * r4; vec3 dn = d / max(ds, 1e-3); float lobe = max(dot(R, dn), 0.); vec3 env = e * max(.25, 1. + 2.6 * dot(d, R)) + e * ds * w * 7. * pow(lobe, 4. + 60. * w);
      vec4 k4 = ro * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a004 = min(k4.x * k4.x, exp2(-9.28 * nv)) * k4.x + k4.y; vec2 ab = vec2(-1.04, 1.04) * a004 + k4.zw; vec3 spec = env * (f0 * ab.x + ab.y);
      float ao = cav; for (int i = 0; i < 4; i++) { vec3 o = vP - blob[i].xyz; if (blob[i].w > 0. && abs(o.y) < .3) ao *= 1. - .55 * blob[i].w * (1. - smoothstep(.12, .5, length(o.xz))) * step(.7, G.y); }
      vec3 c = base * (1. - me) * irr * ao + spec * ao + lit;
      #ifdef BEND
        for (int i = 0; i < 4; i++) if (heads[i].w == vS.y) { /* headlights of a coming train */ float x = (vS.x - heads[i].x) * heads[i].y; if (x > -2.) c += (base * .5 + .02) * heads[i].z * exp(-max(x, 0.) / 34.) * smoothstep(-2., 6., x) * vec3(1., .97, .9); }
      #endif
      #if NUM_DIR_LIGHTS > 0
        float nl = max(dot(N, sunL), 0.); if (nl > 0. && sunK > 0. && dot(G, sunL) > 0.) { float sh = 1.;
        #if NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow s = directionalLightShadows[0]; vec3 sc = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w; if (any(lessThan(sc, vec3(.002))) || any(greaterThan(sc, vec3(.998)))) sh = 0.; else sh = getShadow(directionalShadowMap[0], s.shadowMapSize, s.shadowIntensity, -.00002, s.shadowRadius, vDirectionalShadowCoord[0]);
        #endif
        c += base * (1. - me) * RECIPROCAL_PI * directionalLights[0].color * nl * sh * vec3(.92, .86, .70) * sunK * 1.5; }
      #endif
      for (int i = 0; i < 2; i++) if (pA[i].w > 0. && all(greaterThan(vP, pA[i].xyz)) && all(lessThan(vP, pB[i]))) { /* a party: lamps down, spots from the mirror ball, a wash on the beat */
        vec3 o = vP - pC[i]; float D = dot(o, o), an = pT * .35; o /= sqrt(D); vec3 q = vec3(o.x * cos(an) - o.z * sin(an), o.y, o.x * sin(an) + o.z * cos(an)); float row = floor(asin(clamp(q.y, -1., 1.)) * 5.7), n = max(5., floor(cos((row + .5) / 5.7) * 22.)), lon = (atan(q.z, q.x) * .1591549 + .5) * n, id = floor(lon); vec2 f = vec2((fract(lon) - .5) * 1.1, fract(asin(clamp(q.y, -1., 1.)) * 5.7) - .5);
        float hs = fract(sin(id * 12.99 + row * 78.23) * 43758.5), s = (1. - smoothstep(.13, .3, length(f))) * step(.3, hs), k = exp(-4. * fract(pT * 2.1333333)); vec3 hu = .5 + .5 * cos(6.2831853 * (hs * 3. + vec3(0., .3333, .6667))), wa = .5 + .5 * cos(6.2831853 * (pT * .13 + vP.x * .1 + vP.z * .06 + vec3(0., .3333, .6667)));
        c = c * .3 + base * (hu * s * 2.6 / (1. + D * .05) * max(.25, dot(G, -o)) + wa * wa * (.1 + .24 * k)); }
      gl_FragColor = vec4(c, 1.);
    }
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export type Shared = Record<'tC' | 'tN' | 'tG' | 'tS' | 'tA' | 'sunL' | 'skyC' | 'gain' | 'glow' | 'eye' | 'blob' | 'pA' | 'pB' | 'pC' | 'pT', THREE.IUniform>;
export const shared = (): Shared => ({ tC: { value: null }, tN: { value: null }, tG: { value: null }, tS: { value: null }, tA: { value: null }, sunL: { value: new THREE.Vector3(0, 1, 0) }, skyC: { value: new THREE.Color(1, 1, 1) }, gain: { value: 1 }, glow: { value: 3 }, eye: { value: new THREE.Vector3() }, blob: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, /* boxes where a party is on, the mirror ball in each, and the time */ pA: { value: [0, 1].map(() => new THREE.Vector4()) }, pB: { value: [0, 1].map(() => new THREE.Vector3()) }, pC: { value: [0, 1].map(() => new THREE.Vector3()) }, pT: { value: 0 } });
export function material(S: Shared, zone: Record<string, THREE.IUniform>, kind?: 'PANE' | 'CLEAR', /** The Loop: SELF, BEND or RIDE. */ more: string[] = []) { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, lights: true, defines: Object.fromEntries([...(kind ? [kind] : []), ...more].map(k => [k, 1])), ...(kind === 'CLEAR' ? { transparent: true, depthWrite: false, side: THREE.DoubleSide } : {}), uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.lights) }); Object.assign(m.uniforms, S, zone); return m; }
