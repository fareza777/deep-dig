const $ = (id) => document.getElementById(id);

const fmt = (n) => Math.floor(n).toLocaleString('en-US');

export class UI {
  constructor() {
    this.el = {
      ui: $('ui'),
      brandbar: $('brandbar'),
      cashVal: $('cashVal'),
      depthVal: $('depthVal'),
      bestVal: $('bestVal'),
      o2v: $('o2v'),
      o2bar: $('o2bar'),
      o2vTxt: $('o2vTxt'),
      heatv: $('heatv'),
      heatbar: $('heatbar'),
      heatvTxt: $('heatvTxt'),
      bagv: $('bagv'),
      bagbar: $('bagbar'),
      bagvTxt: $('bagvTxt'),
      boostv: $('boostv'),
      boostbar: $('boostbar'),
      boostvTxt: $('boostvTxt'),
      layerTag: $('layerTag'),
      warnline: $('warnline'),
      prompt: $('prompt'),
      digwrap: $('digwrap'),
      digbar: $('digbar'),
      digpct: $('digpct'),
      toasts: $('toasts'),
      start: $('start'),
      playBtn: $('playBtn'),
      resetLink: $('resetLink'),
      muteBtn: $('muteBtn'),
      modal: $('modal'),
      modalTitle: $('modalTitle'),
      modalBody: $('modalBody'),
      modalClose: $('modalClose'),
      touchpad: $('touchpad'),
      stick: $('stick'),
      stickKnob: $('stickKnob'),
      btnDig: $('btnDig'),
      btnJump: $('btnJump'),
      btnInteract: $('btnInteract'),
      resumeHint: $('resumeHint'),
      flash: $('flash'),
      bagBtn: $('bagBtn'),
      bagCount: $('bagCount'),
      pickups: $('pickups'),
      layerBanner: $('layerBanner'),
      ropehint: $('ropehint'),
      btnRope: $('btnRope'),
      grade: $('grade'),
      runCard: $('runCard'),
      toolBtn: $('toolBtn'),
      toolName: $('toolName'),
    };

    this.handlers = {};
    this.isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    if (new URLSearchParams(window.location.search).has('touch')) this.isTouch = true;
    this.digHold = false;
    this.jumpHold = false;
    this.ropeHold = false;
    this.moveX = 0;
    this.moveY = 0;
    this.panelOpen = false;
    this._cache = {};
    this.el.ui.classList.add('hud-hidden');
    if (this.el.runCard) this.el.runCard.addEventListener('click', () => this.hideRun());
    this._bind();
  }

  _bind() {
    this.el.playBtn.addEventListener('click', () => {
      if (this.handlers.onPlay) this.handlers.onPlay();
    });
    this.el.resetLink.addEventListener('click', () => {
      if (this.handlers.onReset) this.handlers.onReset();
    });
    this.el.muteBtn.addEventListener('click', () => {
      if (this.handlers.onMute) this.handlers.onMute();
    });
    this.el.bagBtn.addEventListener('click', () => {
      if (this.handlers.onBag) this.handlers.onBag();
    });
    if (this.el.toolBtn) {
      this.el.toolBtn.addEventListener('click', () => {
        if (this.handlers.onBench) this.handlers.onBench();
      });
    }
    this.el.modalClose.addEventListener('click', () => {
      if (this.handlers.onClosePanel) this.handlers.onClosePanel();
    });
    this.el.modal.addEventListener('click', (e) => {
      if (e.target === this.el.modal) {
        if (this.handlers.onClosePanel) this.handlers.onClosePanel();
      }
    });
    this.el.modalBody.addEventListener('click', (e) => {
      const buy = e.target.closest('[data-buy]');
      if (buy) {
        if (this.handlers.onBuy) this.handlers.onBuy(buy.dataset.buy);
        return;
      }
      if (e.target.closest('#sellAll')) {
        if (this.handlers.onSellAll) this.handlers.onSellAll();
        return;
      }
      if (e.target.closest('#bonusAd')) {
        if (this.handlers.onBonusAd) this.handlers.onBonusAd();
        return;
      }
      const sell = e.target.closest('[data-sell]');
      if (sell) {
        if (this.handlers.onSellRow) this.handlers.onSellRow(sell.dataset.sell);
        return;
      }
      if (e.target.closest('#acceptContract')) {
        if (this.handlers.onAcceptContract) this.handlers.onAcceptContract();
        return;
      }
      if (e.target.closest('#fulfillContract')) {
        if (this.handlers.onFulfillContract) this.handlers.onFulfillContract();
        return;
      }
      const buyTool = e.target.closest('[data-buytool]');
      if (buyTool) {
        if (this.handlers.onBuyTool) this.handlers.onBuyTool(buyTool.dataset.buytool);
        return;
      }
      const equipTool = e.target.closest('[data-equip]');
      if (equipTool) {
        if (this.handlers.onEquipTool) this.handlers.onEquipTool(equipTool.dataset.equip);
        return;
      }
    });
    this.el.prompt.addEventListener('click', () => {
      if (this.el.prompt.classList.contains('clickable') && this.handlers.onInteract) this.handlers.onInteract();
    });

    // Virtual stick.
    let stickId = null;
    const moveStick = (e) => {
      const rect = this.el.stick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const max = rect.width * 0.36;
      const len = Math.hypot(dx, dy);
      if (len > max) {
        dx = (dx / len) * max;
        dy = (dy / len) * max;
      }
      this.el.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.moveX = dx / max;
      this.moveY = -dy / max;
    };
    const resetStick = () => {
      stickId = null;
      this.el.stickKnob.style.transform = 'translate(0px, 0px)';
      this.moveX = 0;
      this.moveY = 0;
    };
    this.el.stick.addEventListener('pointerdown', (e) => {
      stickId = e.pointerId;
      this.el.stick.setPointerCapture(e.pointerId);
      moveStick(e);
      e.preventDefault();
      e.stopPropagation();
    });
    this.el.stick.addEventListener('pointermove', (e) => {
      if (e.pointerId !== stickId) return;
      moveStick(e);
      e.preventDefault();
    });
    this.el.stick.addEventListener('pointerup', resetStick);
    this.el.stick.addEventListener('pointercancel', resetStick);

    const digDown = (e) => {
      e.preventDefault();
      this.digHold = true;
    };
    const digUp = (e) => {
      if (e) e.preventDefault();
      this.digHold = false;
    };
    this.el.btnDig.addEventListener('pointerdown', digDown);
    this.el.btnDig.addEventListener('pointerup', digUp);
    this.el.btnDig.addEventListener('pointercancel', digUp);
    this.el.btnDig.addEventListener('pointerleave', digUp);

    const jumpDown = (e) => {
      e.preventDefault();
      this.jumpHold = true;
    };
    const jumpUp = (e) => {
      if (e) e.preventDefault();
      this.jumpHold = false;
    };
    this.el.btnJump.addEventListener('pointerdown', jumpDown);
    this.el.btnJump.addEventListener('pointerup', jumpUp);
    this.el.btnJump.addEventListener('pointercancel', jumpUp);
    this.el.btnJump.addEventListener('pointerleave', jumpUp);
    this.el.btnInteract.addEventListener('click', () => {
      if (this.handlers.onInteract) this.handlers.onInteract();
    });

    const ropeDown = (e) => {
      e.preventDefault();
      this.ropeHold = true;
    };
    const ropeUp = (e) => {
      if (e) e.preventDefault();
      this.ropeHold = false;
    };
    this.el.btnRope.addEventListener('pointerdown', ropeDown);
    this.el.btnRope.addEventListener('pointerup', ropeUp);
    this.el.btnRope.addEventListener('pointercancel', ropeUp);
    this.el.btnRope.addEventListener('pointerleave', ropeUp);

    window.addEventListener('pointerup', () => {
      this.digHold = false;
      this.jumpHold = false;
      this.ropeHold = false;
    });
  }

  bind(handlers) {
    this.handlers = handlers;
  }

  setHudHidden(hidden) {
    this.el.ui.classList.toggle('hud-hidden', hidden);
  }

  setBag(count, cap) {
    const text = count + '/' + cap;
    if (this._cache.bag === text) return;
    this._cache.bag = text;
    this.el.bagCount.textContent = text;
  }

  setRope(on) {
    this.el.ropehint.classList.toggle('hidden', !on || this.isTouch);
    this.el.btnRope.classList.toggle('hidden', !on || !this.isTouch);
    if (!on) this.ropeHold = false;
  }

  setGrade(kind) {
    if (this._cache.grade === kind) return;
    this._cache.grade = kind;
    this.el.grade.className = kind || '';
  }

  layerBanner(name, sub) {
    this.el.layerBanner.querySelector('b').textContent = name;
    this.el.layerBanner.querySelector('span').textContent = sub || '';
    this.el.layerBanner.classList.add('show');
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => this.el.layerBanner.classList.remove('show'), 2400);
  }

  setMuteLabel(muted) {
    this.el.muteBtn.textContent = this.isTouch ? (muted ? 'SFX OFF' : 'SFX ON') : muted ? 'MUTED' : 'SOUND ON';
    this.el.muteBtn.classList.toggle('off', muted);
  }

  hideStart() {
    this.el.start.classList.add('hide');
    setTimeout(() => this.el.start.classList.add('hidden'), 320);
    this.setHudHidden(false);
    this.showTouch();
  }

  showTouch() {
    this.el.touchpad.classList.toggle('hidden', !this.isTouch);
  }

  setHud(s) {
    this._text('cash', this.el.cashVal, '$' + fmt(s.cash));
    this._text('depth', this.el.depthVal, String(Math.floor(s.depth)));
    this._text('best', this.el.bestVal, String(Math.floor(s.best)));

    const o2p = Math.max(0, Math.min(100, s.o2Pct));
    const heatp = Math.max(0, Math.min(100, s.heatPct));
    const bagp = Math.max(0, Math.min(100, s.bagPct));
    const boostp = Math.max(0, Math.min(100, s.boostPct));
    this.el.o2bar.style.width = o2p + '%';
    this.el.heatbar.style.width = heatp + '%';
    this.el.bagbar.style.width = bagp + '%';
    this.el.boostbar.style.width = boostp + '%';
    this._text('o2txt', this.el.o2vTxt, Math.round(o2p) + '%');
    this._text('heattxt', this.el.heatvTxt, Math.round(heatp) + '%');
    this._text('bagtxt', this.el.bagvTxt, s.bagText);
    this._text('boosttxt', this.el.boostvTxt, Math.round(boostp) + '%');
    this.el.o2v.classList.toggle('warn', o2p <= 45 && o2p > 22);
    this.el.o2v.classList.toggle('crit', o2p <= 22);
    this.el.heatv.classList.toggle('warn', heatp >= 65 && heatp < 88);
    this.el.heatv.classList.toggle('crit', heatp >= 88);
    this.el.bagv.classList.toggle('crit', bagp >= 100);
    this._text('layer', this.el.layerTag, s.layerName);
    this.el.layerTag.style.color = s.layerTint;

    let warn = '';
    if (o2p <= 22) warn = 'OXYGEN LOW — RETURN TO THE SURFACE';
    else if (heatp >= 88) warn = 'HEAT CRITICAL — GET OUT NOW';
    else if (bagp >= 100) warn = 'BACKPACK FULL — GO TO THE WAREHOUSE';
    else if (heatp >= 65) warn = 'HEAT RISING';
    this.el.warnline.textContent = warn;
    this.el.warnline.classList.toggle('hidden', !warn);
  }

  _text(key, el, value) {
    if (this._cache[key] === value) return;
    this._cache[key] = value;
    el.textContent = value;
  }

  showDig(show) {
    this.el.digwrap.classList.toggle('show', show);
  }

  setDig(pct, charged = false) {
    const p = Math.max(0, Math.min(100, pct));
    this.el.digbar.style.width = p + '%';
    this.el.digpct.textContent = Math.round(p) + '%';
    this.el.digwrap.classList.toggle('charged', Boolean(charged));
  }

  // Quick pulse on the dig bar for every tool strike.
  digHit() {
    const el = this.el.digwrap;
    if (!el) return;
    el.classList.remove('hit');
    void el.offsetWidth;
    el.classList.add('hit');
  }

  setTool(name) {
    if (!this.el.toolName) return;
    if (this._cache.tool === name) return;
    this._cache.tool = name;
    this.el.toolName.textContent = name.toUpperCase();
  }

  showRun(data) {
    if (!this.el.runCard) return;
    const rows = [
      ['DEPTH', data.depth + ' m'],
      ['BEST ORE', data.topName + ' ×' + data.topCount],
      ['EARNED', '$' + fmt(data.cash)],
      ['BLOCKS', String(data.dug)],
    ];
    this.el.runCard.innerHTML = `<div class="runKicker">RUN SUMMARY</div>
      <div class="runGrid">${rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="runHint">CLICK TO CLOSE</div>`;
    this.el.runCard.classList.remove('hidden');
    this.el.digwrap.classList.remove('charged');
    requestAnimationFrame(() => this.el.runCard.classList.add('show'));
    clearTimeout(this._runTimer);
    this._runTimer = setTimeout(() => this.hideRun(), 7000);
  }

  hideRun() {
    if (!this.el.runCard) return;
    this.el.runCard.classList.remove('show');
    clearTimeout(this._runTimer);
    this._runTimer = setTimeout(() => this.el.runCard.classList.add('hidden'), 320);
  }

  setPrompt(html, clickable = false) {
    if (!html) {
      this.el.prompt.classList.remove('show', 'clickable');
      this.el.btnInteract.classList.add('hidden');
      return;
    }
    if (this._cache.prompt !== html) {
      this._cache.prompt = html;
      this.el.prompt.innerHTML = html;
    }
    this.el.prompt.classList.add('show');
    this.el.prompt.classList.toggle('clickable', clickable);
    if (this.isTouch && clickable) this.el.btnInteract.classList.remove('hidden');
    else this.el.btnInteract.classList.add('hidden');
  }

  toast(text, type = '', ms = 2600) {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = text;
    this.el.toasts.appendChild(el);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 260);
    }, ms);
  }

  flash(kind) {
    this.el.flash.className = kind || '';
  }

  openModal(title, html) {
    this.el.modalTitle.textContent = title;
    this.el.modalBody.innerHTML = html;
    this.el.modal.classList.remove('hidden');
    this.panelOpen = true;
    this.el.resumeHint.classList.add('hidden');
  }

  updateModal(html) {
    this.el.modalBody.innerHTML = html;
  }

  closeModal() {
    this.el.modal.classList.add('hidden');
    this.panelOpen = false;
  }

  setResumeHint(show) {
    this.el.resumeHint.classList.toggle('hidden', !show);
  }
}

export { fmt };
