export type Reply<T> = T | { ok: false; err: string; pos?: number };
export function rejoin<T extends { ok: true }>(ask: (code?: string) => Promise<Reply<T>>, code: string): Promise<Reply<T>>;
