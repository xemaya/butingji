// 舵的触指与修钟的触指分开。只捕获按在舵键上的指针，不调用 Hud.down/up 或取消 Grip。
import { Hud } from '../hud.js';

const keys = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1 };
const arrow = '<svg viewBox="0 0 30 22" aria-hidden="true"><path d="M13 2 3 11l10 9M4 11h23"/></svg>';

export class ClockHud extends Hud {
  setPal() {
    // 阿澈保留立绘、表情、来电和对白。这里没有按头像的动作。
    this.face('calm');
    const E = this.e;
    E.pal.disabled = true;
    E.pal.setAttribute('aria-label', this.P.name);
    E.mini.setAttribute('aria-label', '船自动向前，沿虚线穿过礁带');
    this.root.classList.add('clock-hud');
    this.inputs = new Map();
    this.panel = document.createElement('div');
    this.panel.className = 'clock-helm';
    this.panel.setAttribute('role', 'group');
    this.panel.setAttribute('aria-label', '转舵');
    this.root.append(this.panel);

    for (const dir of [-1, 1]) {
      const b = document.createElement('button');
      const side = dir < 0 ? '左' : '右';
      E[dir < 0 ? 'helmL' : 'helmR'] = b;
      b.type = 'button';
      b.dataset.helm = dir;
      b.setAttribute('aria-label', '向' + side + '转');
      b.setAttribute('aria-keyshortcuts', dir < 0 ? 'ArrowLeft A' : 'ArrowRight D');
      b.innerHTML = arrow + '<span>' + side + '</span>';
      this.panel.append(b);
      b.addEventListener('pointerdown', e => {
        e.stopPropagation();
        e.preventDefault();
        if (e.button > 0 || !this.available()) return;
        this.inputs.set(e.pointerId, dir);
        try { b.setPointerCapture(e.pointerId); } catch { /* 合成事件没有系统触点 */ }
        this.command();
      });
      b.addEventListener('lostpointercapture', e => this.release(e.pointerId, true));
      b.addEventListener('contextmenu', e => e.preventDefault());
      // 键盘 Tab 聚焦后的 Enter 或辅助技术触发的无指针点击也可作微调。
      b.addEventListener('click', e => {
        if (!e.detail && this.available() && !this.inputs.size) {
          this.host.steer(dir);
          this.host.steer(0);
        }
      });
    }
    this.prompt = document.createElement('div');
    this.prompt.className = 'clock-lesson';
    this.prompt.setAttribute('aria-live', 'polite');
    this.prompt.innerHTML = '<b>船自动前进</b><span></span>';
    this.root.append(this.prompt);
    for (const t of ['pointerup', 'pointercancel'])
      addEventListener(t, e => this.release(e.pointerId, t === 'pointercancel'), true);
    addEventListener('keydown', e => {
      const dir = keys[e.code];
      if (!dir || e.ctrlKey || e.metaKey || e.altKey || !this.available()) return;
      e.preventDefault();
      if (e.repeat) return;
      this.inputs.set(e.code, dir);
      this.command();
    });
    addEventListener('keyup', e => this.release(e.code));
    for (const t of ['blur', 'pagehide']) addEventListener(t, () => this.clearHelm());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.clearHelm(); });
  }
  // 领航交给舵手，甲板只留转舵。保留工具栏原高度，避免重排导致摄像机跳动。
  deckOnly(on){
    if(this.deck===on)return;
    this.deck=on;
    this.e.rail.style.visibility=on?'hidden':'';
    this.e.rail.inert=on;
  }
  tapPal() {}
  available() {
    return this.live() && !this.panel.inert;
  }
  release(key, cancel = false) {
    if (this.inputs.delete(key)) this.command(cancel);
  }
  command(cancel = false) {
    const held = new Set(this.inputs.values());
    // 同时按两个方向时直行。重复键、同向两根手指都不会加速。
    this.host.steer(Number(held.has(1)) - Number(held.has(-1)), cancel);
  }
  clearHelm() {
    this.inputs.clear();
    this.command(true);
    for (const b of this.panel.children) {
      b.classList.remove('pushed');
      b.setAttribute('aria-pressed', 'false');
    }
    this.last.helmDir = null;
  }
  pal(a) {
    this.set('helmOpen', !!a, on => {
      if (!on) this.clearHelm();
      this.panel.inert = !on;
      this.panel.classList.toggle('off', !on);
    });
    if (!a) {
      this.set('helmHot', false, () => this.root.classList.remove('reef'));
      this.set('helmLesson', false, () => this.root.classList.remove('helm-lesson'));
      return;
    }
    this.set('helmDir', a.dir, d => {
      for (const b of this.panel.children) {
        const active = +b.dataset.helm === d;
        b.classList.toggle('pushed', active);
        b.setAttribute('aria-pressed', String(active));
      }
    });
    this.set('helmGuide', a.guide, d => {
      for (const b of this.panel.children) b.classList.toggle('guide', +b.dataset.helm === d);
    });
    this.set('helmHot', a.v >= a.line, hot => this.root.classList.toggle('reef', hot));
    this.set('helmLesson', a.lesson, on => this.root.classList.toggle('helm-lesson', on));
    if (a.lesson) {
      const cue = a.guide ? '按' + (a.guide < 0 ? '左' : '右') + '，回到虚线就松手' : a.dir ? '松手，保持航向' : a.lesson===2?'下一步向右，亮灯再按':'看船头的虚线';
      this.set('helmCue', cue, text => { this.prompt.lastChild.textContent = text; });
    }
  }
  room() {
    super.room();
    if (!this.box) return;
    // 同一侧上下排海图和舵键。头像和对话移到右上角，给右侧的托盘留位。
    const s = this.box.solid, a = this.e.pal, m = this.e.mini, b = this.panel;
    s[2] = { l: a.offsetLeft, t: a.offsetTop, r: s[2].r, b: a.offsetTop + a.offsetHeight };
    s[5] = { l: m.offsetLeft, t: m.offsetTop, r: m.offsetLeft + m.offsetWidth, b: b.offsetTop + b.offsetHeight };
    this.box.thumb = { x: this.W * 0.75, y: this.H * 0.54, r: Math.min(44, this.H * 0.11) };
  }
}
