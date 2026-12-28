// What changed and when it may be sent. No network and no store here, so all of it can be tested.
import words from '../docs/alerts.js';
export const {STATES, OPENS, CLOSES, message} = words;

/** The state's own date and hour. */
export function local(zone, now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(now).map(x => [x.type, x.value]));
  return {day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, minute: +p.minute};
}
export const open = t => t.hour >= OPENS && t.hour < CLOSES;
/** Seconds until the day's last alert. The push service drops anything a phone hasn't picked up by then, so one
    that was off all day isn't woken at night. */
export const secondsLeft = t => Math.max(0, (CLOSES - t.hour) * 3600 - t.minute * 60);

/** Compare a state's published list with what was already told. before is null the first time: remember, say nothing.
    Returns {after, gone, fresh}, or null when the list looks broken or old and shouldn't be believed. */
export function changes(before, data, now) {
  const games = Array.isArray(data?.games) ? data.games.filter(g => g && g.id != null) : [];
  if (!games.length || !(now - Date.parse(data.generated_at) < 48 * 3600e3)) return null;
  const isGone = g => g.top_rem === 0, id = g => String(g.id);
  const after = {n: games.length, seen: games.map(id), gone: games.filter(isGone).map(id)};
  if (!before) return {after, gone: [], fresh: []};
  if (games.length < before.n * 0.6) return null;                      // half the list missing is a bad read
  const seen = new Set(before.seen), told = new Set(before.gone);
  const gone = games.filter(g => isGone(g) && !told.has(id(g)));
  if (gone.length > 5 && gone.length > games.length * 0.25) return null; // so is a quarter of it running out at once
  const fresh = games.filter(g => !seen.has(id(g)) && !isGone(g));
  // Told once is told for good, even if a game drops off the list and comes back.
  after.seen = [...new Set([...before.seen, ...after.seen])]; after.gone = [...new Set([...before.gone, ...after.gone])];
  return {after, gone: gone.filter(g => seen.has(id(g))), fresh};
}
