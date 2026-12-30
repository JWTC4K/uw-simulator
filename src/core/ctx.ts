/** Shared game context. Systems register themselves here; nothing else is global. */
import type * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { World } from '../world/world';
import type { Input } from './input';
import type { Player } from '../player/player';
import type { Vehicles } from '../vehicles/vehicles';
import type { Crowd } from '../npc/crowd';
import type { UI } from '../ui/ui';
import type { Game } from '../game/game';
import type { SS } from '../hero/ss';
import type { Mog } from '../mog/mog';
import type { Chess } from '../chess/chess';
import type { Pals } from '../pals/pals';
import type { Geese } from '../npc/geese';
import type { Sound } from '../audio/sound';
import type { Net } from '../net/net';
import type { Others } from '../net/others';
import type { Voice } from '../net/voice';
import type { Races } from '../game/race';
import type { Kart } from '../game/kart';
import type { PizzaRun } from '../game/pizza';
import type { Barber } from '../game/barber';
import type { Foot } from '../game/foot';
import type { Kitchen } from '../game/kitchen/kitchen';
import type { UWRoyale } from '../game/royale';
import type { Tumbling } from '../titan/tumbling';
import type { Undead } from '../undead/undead';
import type { Duels } from '../net/duel';
import type { SideMissions } from '../mission/missions';
import type { Econ } from '../game/econ';
import type { Security } from '../game/security';
import type { Clips, Shared } from '../game/clips';
import type { Carry } from '../game/carry';
import type { Jobs } from '../game/jobs';
import type { Errands } from '../mission/errands';
import type { Secret } from '../mission/secret';
import type { Transit } from '../vehicles/transit';
import type { Trials } from '../game/trials';
import type { Neighbors } from '../game/neighbors';
import type { Thieves } from '../game/thieves';
import type { Pets } from '../game/pets';
import type { Gear } from '../game/gear';
import type { Extras } from '../game/extras';
import type { Rags } from '../ragdoll/ragdoll';
import type { Suz } from '../world/suzzallo/suz';
import type { Ode } from '../world/odegaard/ode';
import type { MccartyHall } from '../world/mccarty/mccarty';
import type { Loop } from '../world/loop/loop';
import type { SaveState, Settings } from './state';
export interface Ctx { suz: Suz; ode: Ode; mcc: MccartyHall; loop: Loop; foot: Foot; kart: Kart; pizza: PizzaRun; barber: Barber; kitchen: Kitchen; scene: THREE.Scene; cam: THREE.PerspectiveCamera; r: THREE.WebGLRenderer; R: typeof RAPIER; phys: RAPIER.World; world: World; input: Input; player: Player; veh: Vehicles; crowd: Crowd; ui: UI; game: Game; econ: Econ; sec: Security; carry: Carry; clips: Clips; shared: Shared; jobs: Jobs; errands: Errands; secret: Secret; transit: Transit; trials: Trials; hood: Neighbors; thieves: Thieves; pets: Pets; gear: Gear; extras: Extras; ss: SS; mog: Mog; chess: Chess; pals: Pals; geese: Geese; snd: Sound; net: Net; others: Others; voice: Voice; race: Races; royale: UWRoyale; titan: Tumbling; undead: Undead; rag: Rags; duel: Duels; mission: SideMissions; s: SaveState; set: Settings; t: number; paused: boolean; playing: boolean }
export const G = {} as Ctx;
/** The building the player is inside, if any. */
export const room = () => G.suz?.inside ? G.suz : G.ode?.inside ? G.ode : G.mcc?.inside ? G.mcc : G.loop?.room ?? null;
type Ev = { hour: { hour: number }; photo: { targets: string[] }; ride: { kind: string }; /** Something campus security would object to, at x, z: ram (knocking people over with a vehicle), steal (taking a parked car), throw. */ crime: { k: string; x: number; z: number } };
const H: { [K in keyof Ev]?: ((e: Ev[K]) => void)[] } = {};
export function on<K extends keyof Ev>(k: K, f: (e: Ev[K]) => void) { ((H[k] ??= []) as ((e: Ev[K]) => void)[]).push(f); }
export function emit<K extends keyof Ev>(k: K, e: Ev[K]) { for (const f of H[k] ?? []) (f as (e: Ev[K]) => void)(e); }
export const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent smoothing factor. */
export const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);
export const angDiff = (a: number, b: number) => { let d = (b - a) % 6.283185307; if (d > Math.PI) d -= 6.283185307; if (d < -Math.PI) d += 6.283185307; return d; };
