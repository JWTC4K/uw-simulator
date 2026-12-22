/** The one shader of the library interior. Bounced light comes from volumes baked by tools/bake_suzzallo.mjs, direct sun from the game's own shadow map. All lighting is worked out in the building's own frame. */
import * as THREE from 'three';
import { TEX } from './mesh';
import { TILE, MOD } from './paint';

const list = (f: (i: number) => string) => TEX.map((_, i) => f(i)).join(','), L = (t: typeof TEX[number]) => TEX.indexOf(t);
const VERT = /* glsl */`
attribute vec4 mat, col; varying vec3 vP, vN, vV, vC; varying vec2 vU; flat varying vec4 vM; uniform vec3 eye;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  vec4 l = vec4(position, 1.); vec3 n = normal;
  #ifdef USE_INSTANCING
    l = instanceMatrix * l; n = mat3(instanceMatrix) * n;
  #endif
  vP = l.xyz; vN = n; vV = eye - vP; vU = uv; vM = mat; vC = col.rgb * col.rgb * (col.rgb * .305306011 + .682171111) + col.rgb * .012522878;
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
uniform sampler2DArray tC, tN; uniform sampler2D tG, tS, tA; uniform sampler3D v0, v1; uniform vec3 zA, zB, zD, sunL, skyC; uniform float zK, gain, glow, sunK; uniform vec4 blob[4];
const float TILE[${TEX.length}] = float[](${list(i => (TILE[TEX[i]] || 1).toFixed(2))}); const float MODK[${TEX.length}] = float[](${list(i => MOD.includes(TEX[i]) ? '2.' : '1.')});
/** Mean light and its direction at a point. */
void probe(vec3 p, out vec3 e, out vec3 d) { vec3 t = (clamp((p - zA) / (zB - zA), 0., 1.) * (zD - 1.) + .5) / zD; vec4 a = texture(v0, t); e = a.rgb * a.rgb * zK * vec3(.91, 1., 1.17); /* the eye settles on lamp light */ d = texture(v1, t).xyz * 2. - 1.; }
void main() {
  int id = int(vM.x + .5); float kind = floor(vM.w + .5); vec3 V = normalize(vV), N = normalize(vN), G = N; vec2 u = vU / TILE[id], ux = dFdx(vU), uy = dFdy(vU);
  #ifdef PANE
    vec3 g = id == ${L('plaster')} ? texture(tG, vU).rgb : vec3(.93, .96, 1.); vec3 sun = max(dot(-N, sunL), 0.) * sunK * vec3(1., .86, .62); float up = .72 + .28 * smoothstep(0., 9., vP.y - zA.y);
    vec3 e, d; probe(vP + N * .6, e, d); vec3 c = g * (skyC * up + sun) * vC + e * .05 * gain;
    gl_FragColor = vec4(c, 1.);
  #else
    vec3 q1 = dFdx(vP), q2 = dFdy(vP); vec4 tx, nx;
    if (id == ${L('globe')}) { u = vec2(atan(N.z, -N.x) * .1591549 + .5, asin(clamp(N.y, -1., 1.)) * .3183099 + .5); tx = textureLod(tC, vec3(u, float(id)), 0.); nx = vec4(.5, .5, .5, 1.); }
    else { vec2 a = ux / TILE[id], b = uy / TILE[id]; tx = textureGrad(tC, vec3(u, float(id)), a, b); nx = textureGrad(tN, vec3(u, float(id)), a, b); }
    if (id == ${L('sign')}) tx.rgb = mix(vec3(.028, .015, .05), vec3(.92), textureGrad(tS, vU, ux, uy).r); if (id == ${L('art')}) tx.rgb = textureGrad(tA, vU, ux, uy).rgb;
    vec3 base = vC * tx.rgb * MODK[id]; float ro = clamp(vM.y / 255. * nx.b * 1.99, .06, 1.), me = vM.z / 255., cav = nx.a;
    { vec3 p1 = cross(q2, N), p2 = cross(N, q1), T = p1 * ux.x + p2 * uy.x, B = p1 * ux.y + p2 * uy.y; float m = max(dot(T, T), dot(B, B)); if (m > 0. && id != ${L('globe')}) { m = inversesqrt(m); vec2 k = nx.xy * 2. - 1.; N = normalize(N + (T * k.x + B * k.y) * m * .9); } }
    if (kind == 2. || kind == 3.) { gl_FragColor = vec4(base * (kind == 2. ? glow : 1.1), 1.); }
    else {
      vec3 e, d; probe(vP + G * .55, e, d); e *= gain; float nv = max(dot(N, V), .02); float r1 = min(length(d), .98), a1 = (1. - r1) / (1. + r1), q1l = .5 + .5 * dot(d, N) / max(r1, 1e-3), p1l = 1. + 2. * r1; vec3 irr = e * (a1 + (1. - a1) * (p1l + 1.) * pow(max(q1l, 1e-4), p1l));
      vec3 R = reflect(-V, N), f0 = mix(vec3(.04), base, me); float r4 = 1. - ro, ds = length(d), w = r4 * r4; vec3 dn = d / max(ds, 1e-3); float lobe = max(dot(R, dn), 0.); vec3 env = e * max(.25, 1. + 2.6 * dot(d, R)) + e * ds * w * 7. * pow(lobe, 4. + 60. * w);
      vec4 k4 = ro * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a004 = min(k4.x * k4.x, exp2(-9.28 * nv)) * k4.x + k4.y; vec2 ab = vec2(-1.04, 1.04) * a004 + k4.zw; vec3 spec = env * (f0 * ab.x + ab.y);
      float ao = cav; for (int i = 0; i < 4; i++) { vec3 o = vP - blob[i].xyz; if (blob[i].w > 0. && abs(o.y) < .3) ao *= 1. - .55 * blob[i].w * (1. - smoothstep(.12, .5, length(o.xz))) * step(.7, G.y); }
      vec3 c = base * (1. - me) * irr * ao + spec * ao;
      #if NUM_DIR_LIGHTS > 0
        float nl = max(dot(N, sunL), 0.); if (nl > 0. && sunK > 0. && dot(G, sunL) > 0.) { float sh = 1.;
        #if NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow s = directionalLightShadows[0]; vec3 sc = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w; if (any(lessThan(sc, vec3(.002))) || any(greaterThan(sc, vec3(.998)))) sh = 0.; else sh = getShadow(directionalShadowMap[0], s.shadowMapSize, s.shadowIntensity, -.00002, s.shadowRadius, vDirectionalShadowCoord[0]);
        #endif
        c += base * (1. - me) * RECIPROCAL_PI * directionalLights[0].color * nl * sh * vec3(.92, .86, .70) * sunK * 1.5; }
      #endif
      gl_FragColor = vec4(c, 1.);
    }
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export type Shared = Record<'tC' | 'tN' | 'tG' | 'tS' | 'tA' | 'sunL' | 'skyC' | 'gain' | 'glow' | 'eye' | 'blob', THREE.IUniform>;
export const shared = (): Shared => ({ tC: { value: null }, tN: { value: null }, tG: { value: null }, tS: { value: null }, tA: { value: null }, sunL: { value: new THREE.Vector3(0, 1, 0) }, skyC: { value: new THREE.Color(1, 1, 1) }, gain: { value: 1 }, glow: { value: 3 }, eye: { value: new THREE.Vector3() }, blob: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) } });
export function material(S: Shared, zone: Record<string, THREE.IUniform>, pane = false) { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, lights: true, defines: pane ? { PANE: 1 } : {}, uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.lights) }); Object.assign(m.uniforms, S, zone); return m; }
