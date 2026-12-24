// Choosing a spot for something from the crafting screen. The game keeps running while the player points.
import { menuFor } from './actions.js';

export class Placing {
  constructor(view, game, recipe, line) { Object.assign(this, { view, game, recipe, line, pointer: null, open: true, why: null, age: 1 }); this.tell(); }
  // The same line the ground menu would offer at this spot.
  entry(at) { return menuFor(this.game, at, [], []).at(-1).entries.find(e => e.key === this.recipe.key); }
  tell() {
    const r = this.recipe, text = this.why || `Click ${r.water ? 'the stream' : 'the ground'} where the ${r.name.toLowerCase()} should go`;
    this.line.hidden = !this.open; if (this.said === text) return; this.said = text;
    this.line.classList.toggle('bad', !!this.why);
    this.line.replaceChildren(text, Object.assign(document.createElement('small'), { textContent: 'Esc or right-click to stop' }));
  }
  look() {
    const at = this.at = this.view.ground(this.pointer.x, this.pointer.y), e = this.entry(at);
    this.why = !e ? (this.recipe.water ? 'That has to go in the stream' : 'Not in the water') : e.why || null;
    this.view.mark(at, 1); this.tell(); return e;
  }
  click(x, y) {
    this.pointer = { x, y }; const e = this.look();
    if (this.why) return this.game.say(`${this.why}.`);
    this.game.order({ ...e }); this.close();
  }
  close() { this.open = false; this.line.hidden = true; this.view.mark(null); }
  remove() { this.close(); }
  frame(dt) { this.age += dt; if (this.open && this.pointer && this.age > 0.12) { this.age = 0; this.look(); } return this.open; }
}
