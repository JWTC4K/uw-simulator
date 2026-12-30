export interface PostRow { id: string; pid: string; who: string; kind: 'photo' | 'clip'; text: string; sec: number; at: number; cover: ArrayBuffer | null; likes: number; liked: boolean }
export const KEEP: number; export const REPORTS: number; export const PIECE: number; export const COVER: number; export const TOTAL: number; export const MAX: { photo: number; clip: number };
export function jpegSize(b: Uint8Array): [number, number] | null;
