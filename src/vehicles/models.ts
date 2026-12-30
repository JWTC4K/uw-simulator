/** Vehicles. Bodies are CC-BY models baked to one mesh each (docs/assets.json lists authors); parked and moving cars share them. */
import * as THREE from 'three';
import { loadBaked, type Baked } from '../core/assets';
export interface CarSpec { name: string; len: number; w: number; roof: number; paint: boolean; b: Baked }
const NAMES: Record<string, string> = { sedan: 'old sedan', sedan2: 'land yacht', wagon: 'wagon', pickup: 'pickup', hatch: 'hatchback', hatch2: 'new hatchback', van: 'work van', compact: 'compact', boxtruck: 'box truck', ambulance: 'ambulance', police: 'security hybrid', bus: 'city bus', foodtruck: 'ice cream truck', pizzatruck: 'pizza truck', car0: 'city car', car1: 'coupe', car2: 'crossover', car3: 'minivan', car4: 'off-roader', car5: 'big pickup', car6: 'faded sedan', car7: 'midlife crisis', car8: 'SUV', car9: 'estate car', uwfm: 'UWFM 5' };
import { JOKES, makeJoke } from './jokes';
import { makePrius } from './prius';
export const CARS: Record<string, CarSpec> = {};
/** The secret car (mission/secret.ts). Never parked by the world and never driven by traffic. */
export const SECRET = 'uwfm';
/** Weighted lists: what parks at the kerb and what drives past. */
export const PARKED = ['sedan', 'wagon', 'hatch', 'hatch', 'hatch2', 'hatch2', 'hatch2', 'compact', 'compact', 'pickup', 'van', 'car0', 'car0', 'car1', 'car2', 'car2', 'car3', 'car4', 'car5', 'car6', 'car8', 'car8', 'car9', 'car9', 'sedan2'];
export const DRIVING = [...PARKED, 'hatch2', 'car2', 'car8', 'car3', 'boxtruck', 'van', 'car7'];
/** Every car a player can drive, in the order the network packet counts them. Add new ones at the end. */
export const WIRE = [...DRIVING, ...JOKES, SECRET];
export const PAINT = ['#c9cccd', '#f3f3ef', '#17191c', '#4d545b', '#1d3a5f', '#7d161b', '#23402f', '#857f6d', '#3b2a6b', '#8d4a1d', '#93a4ad', '#b89526'];
export async function loadVehicles() { await Promise.all(Object.keys(NAMES).map(async id => { const b = id === 'police' ? makePrius() : await loadBaked(id); CARS[id] = { name: NAMES[id], len: b.size.z, w: Math.min(b.size.x, id === 'bus' ? 2.6 : id.endsWith('truck') ? 2.4 : 1.95), roof: Math.min(b.size.y, 3), paint: ['sedan', 'sedan2', 'wagon', 'pickup', 'hatch', 'hatch2', 'van', 'compact', 'boxtruck'].includes(id), b }; })); for (const id of JOKES) { const b = makeJoke(id); CARS[id] = { name: { couch: 'motorized couch', hotdog: 'hot dog car', swan: 'swan boat' }[id], len: b.size.z, w: b.size.x, roof: b.size.y, paint: false, b }; } }
/** Fans out a tinted copy for a single vehicle the player rides. */
export function rideMesh(b: Baked, color: string) { const m = b.roll.clone(); m.onBeforeCompile = b.roll.onBeforeCompile; m.customProgramCacheKey = b.roll.customProgramCacheKey; const i = new THREE.InstancedMesh(b.g.clone(), m, 1); i.geometry.setAttribute('aRoll', new THREE.InstancedBufferAttribute(new Float32Array(1), 1)); i.geometry.setAttribute('aSteer', new THREE.InstancedBufferAttribute(new Float32Array(1), 1)); i.setMatrixAt(0, new THREE.Matrix4()); i.setColorAt(0, new THREE.Color(color)); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; return i; }
