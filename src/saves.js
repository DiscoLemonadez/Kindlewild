// Five places to keep a run. Each holds one whole run, and dying empties it.
import { LAND } from './world.js';
import { dayAt, dateOf } from './starts.js';

export const SLOTS = [1, 2, 3, 4, 5];
const KEY = n => `boreal-slot-${n}`, OLD = 'boreal-run-v1';                    // OLD held the only run there was before the five
export class Saves {
  constructor(store) { this.store = store; this.adopt(); }
  // A run from before moves into the first empty place, or over its own earlier copy. It stays where it was until that has worked.
  adopt() {
    const old = this.store.get(OLD); if (!old || !old.state) return;
    const all = SLOTS.map(n => this.look(n)), same = all.find(s => s.save && s.save.state.seed === old.state.seed && s.save.old), to = same || all.find(s => !s.save); if (!to) return;
    if (same && same.save.state.t >= old.state.t) return this.store.drop(OLD);
    if (this.store.set(KEY(to.n), { ...old, old: 1, at: same ? Date.now() : 1 })) this.store.drop(OLD);
  }
  // What is in one place. ok: this version can still grow the land it is on. at: when it was last saved, 0 if that is not known.
  look(n) {
    const save = this.store.get(KEY(n)); if (!save || !save.state) return { n, save: null };
    const { t, came } = save.state;
    return { n, save, ok: (save.land || 1) <= LAND, day: dayAt(t, came), date: dateOf(t), seed: save.state.seed, at: save.at > 1 ? save.at : 0 };
  }
  all() { return SLOTS.map(n => this.look(n)); }
  latest() { return this.all().filter(s => s.save && s.ok).sort((a, b) => b.at - a.at)[0] || null; }
  empty() { return this.all().find(s => !s.save)?.n || 0; }
  keep(n, run) { return this.store.set(KEY(n), { ...run, at: Date.now() }); }
  drop(n) { this.store.drop(KEY(n)); }
}
