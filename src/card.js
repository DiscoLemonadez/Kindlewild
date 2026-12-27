// The card that asks him what to do. The world waits while it is up. moments.js says what is on it.
import { choose, hint } from './moments.js';
import { price } from './actions.js';

const big = s => s && s[0].toUpperCase() + s.slice(1), stop = s => s && s + (/[.?!]$/.test(s) ? '' : '.');
export class Card {
  constructor(box, el) { this.box = box; this.el = el; this.game = null; this.up = false; this.at = 0; }
  // Draws whatever moment is waiting for an answer, or nothing.
  show(game, m) {
    const s = m && m.scene, { el, box } = this; this.game = game; if (!s) return this.hide();
    const rows = s.choices.map((q, i) => {
      const b = el('button', { onclick: () => this.pick(i) }, el('i', { textContent: i + 1 }), el('b', { textContent: q.label })), min = q.job ? q.job.time : q.min;
      const tell = [stop(hint(game, q)), min > 0 && big(stop(price(game, q.job || { time: q.min, met: q.met || 1.6 })))].filter(Boolean).join(' '); if (tell) b.append(el('small', { textContent: tell }));
      if (q.why) b.setAttribute('aria-disabled', 'true'); return b;
    });
    box.replaceChildren(el('h2', { textContent: s.title }), el('p', { textContent: s.text }), ...(s.kept ? [el('p', { className: 'kept', textContent: s.kept })] : []), el('div', { className: 'rows' }, ...rows));
    box.hidden = false; box.scrollTop = 0; this.up = true; this.at = performance.now(); box.focus({ preventScroll: true });
  }
  hide() { if (!this.up) return; this.up = false; this.box.hidden = true; this.box.replaceChildren(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
  // A click or key meant for walking must not answer a card that has only just come up.
  pick(i) { if (!this.up || performance.now() - this.at < 350) return; choose(this.game, i); }
  key(e) {
    const k = e.key, all = [...this.box.querySelectorAll('button')]; if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-5]$/.test(k)) { e.preventDefault(); if (!e.repeat && all[k - 1]) this.pick(k - 1); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); const i = all.indexOf(document.activeElement); all[k === 'ArrowDown' ? (i + 1) % all.length : (Math.max(i, 0) - 1 + all.length) % all.length].focus(); }
    else if (k === 'Tab') { e.preventDefault(); const i = all.indexOf(document.activeElement); all[(i + (e.shiftKey ? all.length - 1 + (i < 0) : 1)) % all.length].focus(); }
  }
}
