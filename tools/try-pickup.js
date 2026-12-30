// Only on the page for trying the pickup out: two buttons that jump to the day the plane comes back. The game itself never loads this.
window.__try = async api => {
  const { DAYS, landing } = await import('./src/pickup.js'), { along } = await import('./src/landing.js'), { Game } = await import('./src/game.js');
  const jump = (shore, b) => {
    const now = api.game; if (!now || !now.pickup || now.pickup.state || now.day >= DAYS) return; b.textContent = 'Jumping…';
    setTimeout(() => {
      const g = new Game({ save: now.serialize() }), p = landing(g), well = () => { Object.assign(g.body, { core: 37, quick: 1300, thirst: 0.2, tired: 15, mood: 70, dead: null, down: 0 }); g.over = null; g.plight = null; if (g.lying) g.getUp(); };
      while (g.day < DAYS || (shore ? !p.comes || g.t < p.comes - 5 : g.hour < 10)) { if (g.day < DAYS || g.hour < 9.5) { g.t += 14; g.updateEnv(0); } g.update(0.25); well(); }
      if (shore) { Object.assign(g.p, along(p.edge, p.out, -2.6, -3.4)); g._cover = null; g.updateEnv(0); }
      api.load(g.serialize());
    }, 60);
  };
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:14px;bottom:18px;z-index:9;display:flex;flex-direction:column;gap:6px;font:500 14px "Alegreya Sans",sans-serif'; document.body.append(box);
  const add = (text, shore) => { const b = document.createElement('button'); b.style.cssText = 'padding:7px 12px;border-radius:5px;background:#e8b04a;color:#1c1608;font:inherit;text-align:left'; b.onclick = () => { jump(shore, b); b.blur(); }; box.append(b); return [b, text]; };
  const all = [add(`Test: jump to day ${DAYS}`, false), add(`Test: day ${DAYS}, already at the lake`, true)];
  setInterval(() => { const g = api.game; box.hidden = !g || !g.pickup || !!g.pickup.state || g.day >= DAYS; box.style.display = box.hidden ? 'none' : 'flex'; if (box.hidden) for (const [b, t] of all) b.textContent = t; else for (const [b, t] of all) if (!b.textContent) b.textContent = t; }, 300);
};
