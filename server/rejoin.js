// Getting a dropped player's seat back once the line is up again. Only the client runs this; it sits in server/ with the other plain-JS rules (no src/ imports) so that tests/server.mjs can run the same steps against a real server.

/** Asks for the old seat on the old campus, then for any seat when that is refused (the campus closed, filled up, or the game hit its player limit and
 *  only lets returning seats in by code). ask(code) sends one join; the result is the last reply: a seat, a place in line, or why there is neither. */
export async function rejoin(ask, code) { let r = await ask(code || undefined); if (!r.ok && code && r.err !== 'queue' && r.err !== 'off') r = await ask(undefined); return r; }
