/* 在 clock.html?phone#full-0 的独立测试页导入。调用 await bots([{}, { hard:true }],20)。
   手部输入走 Hud 和 Grip。不会直接改船距、修复进度或任务。每个批次用相同的种子表。 */
window.JH_BOT = true;
window.bot = async function bot(o = {}) {
  const { G, UI, A, frame, grip } = window.JH,
    h = G.hud;
  const { way } = await import('/js/chain.js');
  const { Helm } = await import('/tools/test/helm.js');
  const { GR, XR } = await import('/js/gear.js');
  const hard = !!o.hard,
    skill = o.skill ?? 1,
    steer = o.steer || 'normal',
    tapping = o.tapping || 'beat',
    think = o.think ?? 1.25;
  const tapTime = o.tap ?? 0.55,
    dt = 1 / 60,
    pad = { x: G.w * 0.78, y: G.h * 0.63 };
  let seed = o.seed ?? 7291,
    time = 0,
    max = 0,
    turns = 0,
    observed = 0,
    marks = 0,
    nearest = 1e5,
    steps = 0,
    overlap = 0,
    red = 0;
  const tools = [0, 0, 0, 0, 0, 0];
  const draw = !!o.draw,
    history = [],
    rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const noise = x => (rnd() - 0.5) * 2 * x;
  const active = () => G.state === 'play' && time < (o.stop ?? 350);
  const tip = f => {
    const q = G.scr(f.mid ? f.mid() : f.a());
    return { x: q.x + noise(9), y: q.y + noise(9) };
  };
  const look = { d: {}, worst(message) { throw Error(message); } };
  const pilot = new Helm({ w: window, hud: h, look, slow: 1 / skill, thumb: { get on() { return grip.touch; } } });
  pilot.reaction = o.react ?? (steer === 'late' ? 1.75 : steer === 'careful' ? 0.25 : 0.5) / skill;
  pilot.off = steer === 'never';
  pilot.single = steer === 'single' || steer === 'singleRush';
  if (steer === 'right' || steer === 'left') pilot.fixed = steer === 'left' ? -1 : 1;
  const old = Math.random;
  Math.random = rnd;
  const ticks = n => {
    for (let i = 0; i < n && active(); i++) {
      frame(dt, draw);
      if (!draw && steps % 6 === 0) UI.frame(0.1);
      look.d.act = G.steer && !G.rv ? { steer: true, lesson: !!G.sim.lesson } : null;
      pilot.step(dt);
      if (G.sim.dir && grip.touch) overlap += dt;
      if (G.sim.err >= 0.68 && !G.sim.lesson) red += dt;
      time += dt;
      steps++;
      max = Math.max(max, G.faults.length);
      if (!grip.t && G.host.ready() && G.faults.length > 1 && G.ct >= 1) {
        const p = G.faults.map(f => G.scr(f.mid ? f.mid() : f.a()));
        for (let a = 1; a < p.length; a++)
          for (let b = 0; b < a; b++) nearest = Math.min(nearest, Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y));
      }
      if (o.each) o.each(G);
    }
  };
  const wait = t => ticks(Math.max(1, Math.round(t / dt)));
  function until(valid, limit = 15) {
    let n = 0;
    while (active() && !valid() && ++n < limit / dt) ticks(1);
  }
  const letGo = () => {
    if (!pilot.single || !pilot.dir) return;
    // 一只手只碰一处。一般先把船拉回虚线，合圈那一拍则优先敲钟。
    // singleRush 用作对照，拿工具、拿新件、修钟时一律立刻离舵。
    if (steer === 'single' && grip.mode !== 'tap') until(() => !pilot.dir, 2);
    pilot.release();
  };
  const down = (x, y) => {
    letGo();
    h.down(x, y);
  };
  function tap(q) {
    down(q.x, q.y);
    ticks(3);
    h.up();
    ticks(3);
    marks++;
  }
  const wayDir = f => f.s.dir || 1;
  function fix(f) {
    const mode = grip.mode,
      stage = f.st,
      same = () => active() && grip.t === f && !f.done && f.st === stage;
    let limit = 0;
    if (mode === 'turn') {
      let a = -1;
      down(pad.x + 34 * Math.cos(a), pad.y + 34 * Math.sin(a));
      while (same() && ++limit < 600) {
        a += wayDir(f) * dt * 6.28318 * 1.55 * skill;
        h.move(pad.x + 34 * Math.cos(a) + noise(1), pad.y + 34 * Math.sin(a) + noise(1));
        ticks(1);
      }
      h.up();
    } else if (mode === 'drag' || mode === 'pump') {
      const angle = way(f),
        n = Math.ceil((mode === 'pump' ? 0.46 : 0.34) / skill / dt);
      const origin = { x: G.w * 0.68, y: G.h * 0.55 };
      down(origin.x, origin.y);
      for (let i = 1; i <= n && same(); i++) {
        h.move(origin.x + (Math.cos(angle) * 151 * i) / n, origin.y + (Math.sin(angle) * 151 * i) / n + noise(1));
        ticks(1);
      }
      ticks(3);
      h.up();
      wait(0.21);
    } else if (mode === 'tap') {
      const lag = noise(0.063 / skill);
      if (tapping === 'beat') until(() => f.late() >= lag && f.late() < lag + dt * 1.7, 2.5);
      else if (tapping === 'blind') wait(Math.max(0.12, 0.48 + noise(0.08)));
      else wait(0.12);
      tap(pad);
      turns++;
      if (tapping === 'beat') wait(0.155);
    } else if (mode === 'hold') {
      down(pad.x, pad.y);
      until(() => !same(), 5.5);
      h.up();
      wait(0.11);
    } else if (mode === 'trace') {
      let x = pad.x,
        y = pad.y;
      down(x, y);
      while (same() && ++limit < 630) {
        if (!grip.v) {
          ticks(1);
          continue;
        }
        const b = G.scr(f.at(f.i + 8)),
          dx = b.x - grip.v.x,
          dy = b.y - grip.v.y;
        const speed = clampSpeed(((108 + noise(11)) * skill * dt) / Math.max(1, Math.hypot(dx, dy)));
        const gain = typeof grip.spec.gain === 'function' ? grip.spec.gain() : grip.spec.gain || 1;
        x += (dx * speed) / gain + noise(0.4);
        y += (dy * speed) / gain + noise(0.4);
        if (x > G.w - 14) {
          h.up();
          x = pad.x;
          y = pad.y;
          down(x, y);
        }
        h.move(x, y);
        ticks(1);
      }
      h.up();
    }
  }
  function clampSpeed(m) {
    return Math.min(1, Math.max(0.01, m));
  }
  const prior = { ...UI.told },
    before = window.JH_HOLD,
    aOn = A.on;
  try {
    window.JH_HOLD = true;
    A.on = false;
    UI.told = { open: 1, helm: !o.lesson, end: 1, ring: 1, hold: 1, part: 1 };
    UI.go(hard);
    ticks(2);
    // 只在抽样中打断，防止阻塞本机计算和其它窗口。
    const seen = new Set(),
      jobs = new Set();
    while (active()) {
      for (const task of G.faults)
        if (!jobs.has(task)) {
          jobs.add(task);
          for (const step of task.steps) tools[step.k]++;
        }
      if (grip.t && !grip.t.done) {
        fix(grip.t);
        ticks(1);
        continue;
      }
      if (G.rv) {
        ticks(2);
        continue;
      }
      if (G.scan) {
        if (o.eye === 0) {
          wait(0.5);
          continue;
        }
        wait(tapTime);
        letGo();
        h.pick(XR);
        wait(0.6);
        const scan = G.scan;
        const x = scan?.x;
        if (x?.on) {
          const from = x.hand(G.scr(x.a)),
            to = x.hand(G.scr(x.pos));
          const n = Math.ceil((0.72 + Math.hypot(from.x - to.x, from.y - to.y) / 176) / skill / dt);
          down(from.x, from.y);
          for (let i = 1; i <= n && active() && !x.found; i++) {
            h.move(from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n);
            ticks(1);
          }
          until(() => x.found, 1.12);
          h.up();
          observed += x.found ? 1 : 0;
        }
        wait(0.52);
        continue;
      }
      const f = G.first();
      if (!f || !G.host.ready()) {
        ticks(5);
        continue;
      }
      if (!seen.has(f)) {
        seen.add(f);
        wait(think * (1 + noise(0.18)));
        history.push([f.constructor.name, Math.round(time), Math.round(G.sim.v), +G.sim.delta.toFixed(2)]);
      }
      if (f.done || !active()) continue;
      const needs = [].concat(f.need()),
        k = o.force ? needs.at(-1) : needs[0];
      if (h.tool !== k) {
        wait(tapTime);
        letGo();
        h.pick(k);
        marks++;
      }
      if (f.want && G.got !== f.want && k === GR) {
        wait(0.48 / skill);
        letGo();
        h.host.take();
        marks++;
        UI.frame(0.001);
      }
      wait(tapTime);
      tap(tip(f));
      wait(0.26);
      if (time > 50 && steps > 5500) {
        await new Promise(resolve => setTimeout(resolve, 0));
        steps = 0;
      }
    }
    const s = G.sim;
    return {
      win: G.state === 'win',
      state: G.state,
      leg: G.leg,
      time: Math.round(time),
      remain: Math.round(s.v),
      low: Math.round(s.low),
      saved: Math.round(s.rescued),
      missed: s.misses,
      scuffs: s.scuffs,
      turns,
      steers: s.steers,
      leftTurns: pilot.left,
      rightTurns: pilot.right,
      red: +red.toFixed(2),
      overlap: +overlap.toFixed(2),
      course: s.seed,
      progress: G.progress,
      observed,
      max,
      fixed: G.made,
      rank: G.state === 'win' ? G.res.rank : null,
      marks,
      tools,
      nearest: nearest < 1e5 ? Math.round(nearest) : null,
      left: G.faults.map(f => f.label),
      history,
    };
  } finally {
    pilot.release();
    Math.random = old;
    UI.told = prior;
    A.on = aOn;
    window.JH_HOLD = before;
  }
};
window.bots = async function bots(sets, n = 20) {
  const out = [];
  for (const s of sets) {
    const list = [];
    for (let i = 0; i < n; i++) {
      list.push(await window.bot({ ...s, seed: 733 + i * 83 }));
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    const values = k => list.map(r => r[k]);
    const gaps = values('nearest').filter(Number.isFinite);
    const average = k => +(values(k).reduce((a, b) => a + b, 0) / n).toFixed(1);
    out.push({
      set: s,
      wins: list.filter(q => q.win).length,
      n,
      time: average('time'),
      remain: average('remain'),
      low: Math.min(...values('low')),
      saved: average('saved'),
      steers: average('steers'),
      overlap: average('overlap'),
      red: average('red'),
      missed: average('missed'),
      scuffs: average('scuffs'),
      max: Math.max(...values('max')),
      nearest: gaps.length ? Math.min(...gaps) : null,
      ranks: values('rank')
        .map(v => v || '-')
        .join(''),
      lossAt: list.filter(r => !r.win).map(r => r.leg),
    });
  }
  return out;
};
