// Settings read from the environment. README lists all of them.
const int = (v, d) => { const n = Number.parseInt(v, 10); return Number.isFinite(n) ? n : d; };
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const env = process.env.NODE_ENV || 'development';
const ice = () => { try { if (process.env.ICE_SERVERS) return JSON.parse(process.env.ICE_SERVERS); } catch { console.error('ICE_SERVERS is not valid JSON, using the default STUN server'); } return [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }]; };
const hard = clamp(int(process.env.HARD_CAP, 24), 2, 60);

export const config = {
  env, isProd: env === 'production', port: int(process.env.PORT, 3000), host: process.env.HOST || '0.0.0.0',
  /** The one public address, such as https://example.com, used in search engine tags and the sitemap. */
  siteUrl: (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, ''),
  trustProxy: process.env.TRUST_PROXY === 'true' ? true : int(process.env.TRUST_PROXY, 1),
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
  /** Most players in one campus. */
  hardCap: hard,
  /** Automatic matching stops here, so the last seats stay free for friends who use a code. */
  softCap: clamp(int(process.env.SOFT_CAP, 20), 1, hard),
  /** Most campuses running at once. After that, new players wait in line. */
  maxServers: Math.max(1, int(process.env.MAX_SERVERS, 12)),
  /** Most players on the whole server. Anyone past this waits in line. */
  maxPlayers: Math.max(1, int(process.env.MAX_PLAYERS, 200)),
  /** Snapshots a second. */
  tickRate: clamp(int(process.env.TICK_RATE, 12), 5, 30),
  /** UW Royale: most players in one match, fewest to start one, and the countdown once there are enough. */
  royaleCap: clamp(int(process.env.ROYALE_CAP, 31), 2, 60), royaleMin: clamp(int(process.env.ROYALE_MIN, 2), 1, 60), royaleLobbyMs: int(process.env.ROYALE_LOBBY_MS, 20000),
  graceMs: int(process.env.RECONNECT_GRACE_MS, 45000), emptyMs: int(process.env.EMPTY_SERVER_TTL_MS, 60000),
  /** Idle players give up their seat after this long, but only when someone is waiting for it. */
  idleMs: int(process.env.IDLE_MS, 10 * 60000), maxPerIp: int(process.env.MAX_PER_IP, 80), iceServers: ice(),
  /** Web requests per address: a steady rate and a burst. */
  httpRate: int(process.env.HTTP_RATE, 300), httpBurst: int(process.env.HTTP_BURST, 6000),
  /** Check movement on the server (server/move.js). Only tests turn it off. */
  moveCheck: process.env.MOVE_CHECK !== 'false',
  /** Proximity voice is closed unless explicitly enabled after relay-only TURN is configured. */
  voiceEnabled: process.env.VOICE_ENABLED === 'true',
};
