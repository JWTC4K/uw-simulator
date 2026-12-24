/**
 * The DJ spinning on the SAE (4506 17th Ave NE) 2nd-floor upper deck:
 * an animated Person with headphones and sunglasses, beat-synced booth LEDs,
 * and proximity-attenuated, low-pass-filtered EDM audio.
 */
import * as THREE from 'three';
import { G, clamp } from '../core/ctx';
import { Person, addClip, clip, type Look } from '../npc/chars';
import { solve, type Bones, type Spec, type V3 } from '../hero/poses';
import { Kit, KM } from '../world/kit';
import { CG, grp } from '../world/world';
import { SAE_DJ, SAE_DJ_LIGHTS } from '../world/sae';
import { EDM_BEAT, EDM_FAR, edmMix } from '../audio/edm';

const CLIP = 'Dance_DJ';
const LOOP = EDM_BEAT * 8; // 8 beats at 128 BPM (3.75 s)
const LOOK: Look = { shape: 'm0', outfit: 1, hair: 1, skin: 2, tint: '#5a3899', pant: '#1d1f26', hairTint: '#2a1d14', h: 1.03 };
const { sin, cos, PI } = Math;
const ease = (x: number) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const win = (b: number, a: number, e: number, s = 0.45) => ease((b - a) / s) * (1 - ease((b - e + s) / s));
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const mixH = (a: Spec['lh'], b: Spec['lh'], k: number): Spec['lh'] => ({
  p: lerp3(a.p, b.p, k), e: lerp3(a.e, b.e, k), d: lerp3(a.d, b.d, k), n: lerp3(a.n, b.n, k),
  c: (a.c ?? 0) + ((b.c ?? 0) - (a.c ?? 0)) * k,
});

/** 8-beat DJ loop: mixing on the decks, cupping one headphone earcup, then pumping a fist on the beat. */
function djPose(b: number): Spec {
  const dip = 0.5 + 0.5 * cos(b * 2 * PI); // down on every beat
  const sway = sin(b * PI * 0.5);
  const cup = win(b, 1.8, 3.9, 0.45);
  const hype = win(b, 4.1, 7.6, 0.45);
  const scrub = sin(b * 2 * PI * 2);
  const tweak = cos(b * 2 * PI);

  // Controller top sits at z ~ 0.46 m, y ~ 1.01 m in unscaled character space.
  const lhDeck: Spec['lh'] = {
    p: [0.23 + scrub * 0.035, 1.08 + Math.max(0, -scrub) * 0.015, 0.43 + cos(b * 2 * PI) * 0.025],
    e: [0.85, -0.55, -0.35], d: [-0.15, -0.18, 0.96], n: [0, -1, 0.15], c: 0.35,
  };
  const lhEar: Spec['lh'] = {
    p: [0.125, 1.49 - dip * 0.025, 0.03],
    e: [1, -0.18, 0.30], d: [-0.25, 0.9, 0.2], n: [-1, 0, 0.1], c: 0.4,
  };
  const rhDeck: Spec['lh'] = {
    p: [-0.15 + tweak * 0.07, 1.08 + dip * 0.015, 0.44 - sin(b * 2 * PI) * 0.025],
    e: [-0.85, -0.55, -0.35], d: [0.15, -0.18, 0.96], n: [0, -1, 0.15], c: 0.50,
  };
  const rhHype: Spec['lh'] = {
    p: [-0.29 + sway * 0.04, 1.66 + (1 - dip) * 0.16, 0.14],
    e: [-0.95, -0.25, 0.15], d: [-0.1, 1, 0.15], n: [0.3, 0, 1], c: 0.95,
  };

  return {
    pel: [sway * 0.04, 0.895 - dip * 0.042, 0.0],
    pr: [0.06, sway * 0.08, -sway * 0.03],
    s1: [0.06 - hype * 0.03, sway * 0.04, sway * 0.02],
    s2: [0.06 - hype * 0.03, -sway * 0.03, cup * 0.05],
    s3: [0.04 - hype * 0.05, 0, cup * 0.06],
    nk: [0.04 + dip * 0.06 - hype * 0.06, -sway * 0.08, cup * 0.08],
    hd: [0.08 + dip * 0.14 - hype * 0.08, -sway * 0.10, cup * 0.10],
    cl: cup * 0.18,
    cr: hype * 0.24,
    lf: { p: [0.19, 0.075, 0.01], k: [0.22, 0, 1], f: [0.14, 0, 1], u: [0, 1, 0] },
    rf: { p: [-0.19, 0.075, -0.01], k: [-0.22, 0, 1], f: [-0.14, 0, 1], u: [0, 1, 0] },
    lh: mixH(lhDeck, lhEar, cup),
    rh: mixH(rhDeck, rhHype, hype),
  };
}

function bakeDjClip(bones: Bones) {
  if (clip(CLIP)) return;
  const N = 48, t = Array.from({ length: N + 1 }, (_, i) => (i / N) * LOOP);
  const S = t.map((_, i) => solve(bones, djPose(((i % N) / N) * 8)));
  const tr: THREE.KeyframeTrack[] = Object.keys(S[0].q).map(n => {
    const o: number[] = [];
    let prev: THREE.Quaternion | null = null;
    for (const s of S) {
      const q = s.q[n].clone();
      if (prev && prev.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      prev = q;
      o.push(q.x, q.y, q.z, q.w);
    }
    return new THREE.QuaternionKeyframeTrack(n + '.quaternion', t, o);
  });
  tr.push(new THREE.VectorKeyframeTrack('pelvis.position', t, S.flatMap(s => s.pel.toArray())));
  addClip(new THREE.AnimationClip(CLIP, LOOP, tr));
}

/** Attaches over-ear DJ headphones and dark sunglasses to the Head bone in neutral pose. */
function attachDjGear(p: Person) {
  const head = p.bones.Head;
  if (!head) return;
  p.root.position.set(0, 0, 0);
  p.root.quaternion.identity();
  p.play('Idle_Loop', 0);
  p.mixer.update(0);
  p.root.updateMatrixWorld(true);
  const H = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld);
  const k = new Kit();
  const blk = { c: '#18191e', m: 0.35, g: 0.42 };
  const gold = { c: '#d4af4f', m: 0.78, g: 0.28 };
  const pad = { c: '#26272e', g: 0.75 };
  // Over-ear headband hugging the crown
  k.tor(0.106, 0.013, { p: [0, 0.068, -0.008], r: [0.06, 0, 0], ...blk }, PI);
  k.tor(0.107, 0.007, { p: [0, 0.069, -0.008], r: [0.06, 0, PI * 0.175], ...gold }, PI * 0.65);
  // Left & right padded earcups over the ears (right cup tucked slightly back like a club DJ)
  for (const sg of [-1, 1] as const) {
    const zOff = sg < 0 ? -0.026 : -0.006;
    k.cyl(0.044, 0.044, 0.026, { p: [sg * 0.095, 0.044, zOff], r: [0, 0, PI / 2], ...pad }, 14);
    k.cyl(0.040, 0.035, 0.020, { p: [sg * 0.111, 0.044, zOff], r: [0, 0, PI / 2], ...blk }, 14);
    k.cyl(0.022, 0.022, 0.008, { p: [sg * 0.122, 0.044, zOff], r: [0, 0, PI / 2], ...gold }, 12);
    k.box(0.011, 0.048, 0.015, { p: [sg * 0.103, 0.066, zOff * 0.5], ...blk });
  }
  // Dark sunglasses sitting squarely across the eyes and nose bridge
  const lens = { c: '#0d1018', m: 0.65, g: 0.12 };
  for (const sg of [-1, 1] as const) {
    k.rbox(0.052, 0.030, 0.012, 0.005, { p: [sg * 0.034, 0.046, 0.122], r: [0, sg * -0.1, 0], ...lens });
    k.box(0.007, 0.007, 0.118, { p: [sg * 0.062, 0.050, 0.062], ...blk });
  }
  k.box(0.022, 0.007, 0.010, { p: [0, 0.052, 0.126], ...gold });
  const m = new THREE.Mesh(k.geo(), KM);
  m.position.copy(H);
  m.castShadow = true;
  m.updateMatrixWorld(true);
  head.attach(m);
}

const PALETTE = [new THREE.Color('#a855f7'), new THREE.Color('#e8c547'), new THREE.Color('#22d3ee'), new THREE.Color('#ec4899')];

export class SaeDj {
  person: Person | null = null;
  private solid?: { setEnabled(on: boolean): void };
  private lamps: THREE.MeshBasicMaterial[] = [];
  private lampGroup = new THREE.Group();
  private t = 0;
  private right = new THREE.Vector3();
  private fwd = new THREE.Vector3();

  async init() {
    // Two compact pulsing LED PAR lenses on the DJ booth corners, synced to 128 BPM
    const lg = new THREE.SphereGeometry(0.066, 12, 10);
    for (const [x, y, z] of SAE_DJ_LIGHTS) {
      const mat = new THREE.MeshBasicMaterial({ color: PALETTE[0] });
      const m = new THREE.Mesh(lg, mat);
      m.position.set(x, y, z);
      this.lampGroup.add(m);
      this.lamps.push(mat);
    }
    this.lampGroup.visible = false;
    G.scene.add(this.lampGroup);

    const p = await Person.make({ ...LOOK });
    bakeDjClip(p.bones);
    attachDjGear(p);
    p.root.name = 'sae_dj';
    p.root.position.set(SAE_DJ.x, SAE_DJ.y, SAE_DJ.z);
    p.root.rotation.y = SAE_DJ.yaw;
    p.play(CLIP, 0);
    p.root.visible = false;
    G.scene.add(p.root);
    this.person = p;
    this.solid = G.phys.createCollider(
      G.R.ColliderDesc.cylinder(0.85, 0.34)
        .setTranslation(SAE_DJ.x, SAE_DJ.y + 0.85, SAE_DJ.z)
        .setCollisionGroups(grp(CG.PROP, 0xffff)),
    );
    this.solid.setEnabled(false);
  }

  private get away() {
    return G.royale?.on || G.titan?.on || G.mog?.on || G.chess?.on || !!G.mission?.air || !!G.mission?.away;
  }

  update(dt: number) {
    this.t += dt;
    const pl = G.player.p;
    const dx = SAE_DJ.x - pl.x, dz = SAE_DJ.z - pl.z;
    const d = Math.hypot(dx, dz);
    const away = this.away;
    const show = d < 170 && !away;
    const p = this.person;
    if (p && show !== p.root.visible) {
      p.root.visible = show;
      this.lampGroup.visible = show;
      this.solid?.setEnabled(show);
    }
    if (!show) return;

    if (p) {
      p.setLod(d < 45 ? 0 : 1);
      p.update(dt);
    }

    // Pulse the booth PAR lights on each 128 BPM beat
    const beat = this.t / EDM_BEAT;
    const bi = Math.floor(beat), pulse = 0.45 + 0.55 * Math.pow(1 - (beat - bi), 2);
    for (let i = 0; i < this.lamps.length; i++) {
      this.lamps[i].color.copy(PALETTE[(bi + i * 2) % PALETTE.length]).multiplyScalar(pulse);
    }

    // Proximity EDM playback (yields to Howlify phone music, matching Undead)
    if (d < EDM_FAR && !G.snd.playing) {
      const { gain, cutoff } = edmMix(d);
      G.cam.getWorldDirection(this.fwd);
      this.fwd.y = 0;
      if (this.fwd.lengthSq() > 1e-6) this.fwd.normalize();
      this.right.set(-this.fwd.z, 0, this.fwd.x);
      const cx = SAE_DJ.x - G.cam.position.x, cz = SAE_DJ.z - G.cam.position.z;
      const cd = Math.hypot(cx, cz) || 1;
      const pan = clamp(((cx * this.right.x + cz * this.right.z) / cd) * Math.min(1, cd / 8) * 0.65, -0.65, 0.65);
      G.snd.edm(gain, cutoff, pan, this.t);
    }
  }
}
