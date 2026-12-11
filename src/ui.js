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
      sectorVal: $('sectorVal'),
      sectorChip: $('sectorChip'),
      o2v: $('o2v'),
      o2bar: $('o2bar'),
      o2vTxt: $('o2vTxt'),
      heatv: $('heatv'),
      heatbar: $('heatbar'),
      heatvTxt: $('heatvTxt'),
      boostv: $('boostv'),
      boostbar: $('boostbar'),
      boostvTxt: $('boostvTxt'),
      layerTag: $('layerTag'),
      warnline: $('warnline'),
      prompt: $('prompt'),
      digwrap: $('digwrap'),
      digName: $('digName'),
      digbar: $('digbar'),
      digpct: $('digpct'),
      toasts: $('toasts'),
      start: $('start'),
      playBtn: $('playBtn'),
      resetLink: $('resetLink'),
      inviteBtn: $('inviteBtn'),
      muteBtn: $('muteBtn'),
      camBtn: $('camBtn'),
      modal: $('modal'),
      modalTitle: $('modalTitle'),
      modalTabs: $('modalTabs'),
      modalBody: $('modalBody'),
      modalClose: $('modalClose'),
      touchpad: $('touchpad'),
      stick: $('stick'),
      stickKnob: $('stickKnob'),
      btnDig: $('btnDig'),
      btnAutoDig: $('btnAutoDig'),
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
      contractHud: $('contractHud'),
      contractHudTxt: $('contractHudTxt'),
      contractHudProg: $('contractHudProg'),
      overdriveHud: $('overdriveHud'),
      overdriveTxt: $('overdriveTxt'),
      comboBadge: $('comboBadge'),
      comboVal: $('comboVal'),
      lockBadge: $('lockBadge'),
      lockVal: $('lockVal'),
      hotbar: $('hotbar'),
      btnScan: $('btnScan'),
      scanLbl: $('scanLbl'),
      btnFlare: $('btnFlare'),
      flareLbl: $('flareLbl'),
      btnCharge: $('btnCharge'),
      chargeLbl: $('chargeLbl'),
      btnWinch: $('btnWinch'),
    };

    this.handlers = {};
    this.isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    if (new URLSearchParams(window.location.search).has('touch')) this.isTouch = true;
    this.digHold = false;
    this.autoDig = false;
    this.jumpHold = false;
    this.ropeHold = false;
    this.moveX = 0;
    this.moveY = 0;
    this.panelOpen = false;
    this._cache = {};
    this.el.ui.classList.add('hud-hidden');
    if (this.isTouch && this.el.camBtn) this.el.camBtn.classList.add('hidden');
    if (this.el.runCard) this.el.runCard.addEventListener('click', () => this.hideRun());
    this._bind();
  }

  _bind() {
    this.el.playBtn.addEventListener('click', () => this.handlers.onPlay?.());
    this.el.resetLink.addEventListener('click', () => this.handlers.onReset?.());
    if (this.el.inviteBtn) this.el.inviteBtn.addEventListener('click', () => this.handlers.onInvite?.());
    this.el.muteBtn.addEventListener('click', () => this.handlers.onMute?.());
    if (this.el.camBtn) this.el.camBtn.addEventListener('click', () => this.handlers.onCamMode?.());
    this.el.bagBtn.addEventListener('click', () => this.handlers.onBag?.());
    if (this.el.toolBtn) this.el.toolBtn.addEventListener('click', () => this.handlers.onBench?.());
    if (this.el.sectorChip) this.el.sectorChip.addEventListener('click', () => this.handlers.onTab?.('sectors'));
    if (this.el.contractHud) this.el.contractHud.addEventListener('click', () => this.handlers.onTab?.('trade'));
    if (this.el.btnScan) this.el.btnScan.addEventListener('click', () => this.handlers.onScan?.());
    if (this.el.btnFlare) this.el.btnFlare.addEventListener('click', () => this.handlers.onFlare?.());
    if (this.el.btnCharge) this.el.btnCharge.addEventListener('click', () => this.handlers.onCharge?.());
    if (this.el.btnWinch) this.el.btnWinch.addEventListener('click', () => this.handlers.onWinch?.());

    this.el.modalClose.addEventListener('click', () => this.handlers.onClosePanel?.());
    this.el.modal.addEventListener('click', (e) => {
      if (e.target === this.el.modal && !this.el.modal.classList.contains('locked')) {
        this.handlers.onClosePanel?.();
      }
    });
    this.el.modalTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-tab]');
      if (tab) this.handlers.onTab?.(tab.dataset.tab);
    });
    this.el.modalBody.addEventListener('click', (e) => {
      const buy = e.target.closest('[data-buy]');
      if (buy) { this.handlers.onBuy?.(buy.dataset.buy); return; }
      if (e.target.closest('#sellAll')) { this.handlers.onSellAll?.(); return; }
      if (e.target.closest('#bonusAd')) { this.handlers.onBonusAd?.(); return; }
      if (e.target.closest('#overdriveAd')) { this.handlers.onOverdriveAd?.(); return; }
      const sell = e.target.closest('[data-sell]');
      if (sell) { this.handlers.onSellRow?.(sell.dataset.sell); return; }
      if (e.target.closest('#acceptContract')) { this.handlers.onAcceptContract?.(); return; }
      if (e.target.closest('#fulfillContract')) { this.handlers.onFulfillContract?.(); return; }
      const buyGadget = e.target.closest('[data-gadget]');
      if (buyGadget) { this.handlers.onBuyGadget?.(buyGadget.dataset.gadget); return; }
      const buyTool = e.target.closest('[data-buytool]');
      if (buyTool) { this.handlers.onBuyTool?.(buyTool.dataset.buytool); return; }
      const equipTool = e.target.closest('[data-equip]');
      if (equipTool) { this.handlers.onEquipTool?.(equipTool.dataset.equip); return; }
      const sectorBtn = e.target.closest('[data-sector]');
      if (sectorBtn) { this.handlers.onSelectSector?.(Number(sectorBtn.dataset.sector)); return; }
      if (e.target.closest('#confirmResetYes')) { this.handlers.onConfirmReset?.(); return; }
      if (e.target.closest('#confirmResetNo')) { this.handlers.onClosePanel?.(); return; }
      if (e.target.closest('#rescueAdBtn')) { this.handlers.onRescueAd?.(); return; }
      if (e.target.closest('#rescueNormalBtn')) { this.handlers.onRescueNormal?.(); return; }
    });
    this.el.prompt.addEventListener('click', () => {
      if (this.el.prompt.classList.contains('clickable')) this.handlers.onInteract?.();
    });

    // Virtual stick for touch devices.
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

    const digDown = (e) => { e.preventDefault(); this.digHold = true; };
    const digUp = (e) => { if (e) e.preventDefault(); this.digHold = false; };
    this.el.btnDig.addEventListener('pointerdown', digDown);
    this.el.btnDig.addEventListener('pointerup', digUp);
    this.el.btnDig.addEventListener('pointercancel', digUp);
    this.el.btnDig.addEventListener('pointerleave', digUp);

    if (this.el.btnAutoDig) {
      this.el.btnAutoDig.addEventListener('click', () => {
        this.autoDig = !this.autoDig;
        this.el.btnAutoDig.classList.toggle('on', this.autoDig);
      });
    }

    const jumpDown = (e) => { e.preventDefault(); this.jumpHold = true; };
    const jumpUp = (e) => { if (e) e.preventDefault(); this.jumpHold = false; };
    this.el.btnJump.addEventListener('pointerdown', jumpDown);
    this.el.btnJump.addEventListener('pointerup', jumpUp);
    this.el.btnJump.addEventListener('pointercancel', jumpUp);
    this.el.btnJump.addEventListener('pointerleave', jumpUp);
    this.el.btnInteract.addEventListener('click', () => this.handlers.onInteract?.());

    const ropeDown = (e) => { e.preventDefault(); this.ropeHold = true; };
    const ropeUp = (e) => { if (e) e.preventDefault(); this.ropeHold = false; };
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
    this.el.bagBtn.classList.toggle('full', count >= cap);
  }

  setSector(name) {
    this._text('sector', this.el.sectorVal, name.toUpperCase());
  }

  setCamMode(dragMode) {
    if (!this.el.camBtn) return;
    this.el.camBtn.textContent = dragMode ? 'LOOK: DRAG' : 'LOOK: LOCK';
    this.el.camBtn.classList.toggle('altmode', dragMode);
  }

  setInviteVisible(show) {
    if (this.el.inviteBtn) this.el.inviteBtn.classList.toggle('hidden', !show);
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

  setVignette(strength) {
    const key = Math.max(0, Math.min(0.75, strength)).toFixed(2);
    if (this._cache.vig === key) return;
    this._cache.vig = key;
    this.el.grade.style.setProperty('--vig', key);
  }

  layerBanner(name, sub) {
    this.el.layerBanner.querySelector('b').textContent = name;
    this.el.layerBanner.querySelector('span').textContent = sub || '';
    this.el.layerBanner.classList.add('show');
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => this.el.layerBanner.classList.remove('show'), 2300);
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

  setContractTracker(info) {
    if (!this.el.contractHud) return;
    if (!info) {
      this.el.contractHud.classList.add('hidden');
      return;
    }
    this.el.contractHud.classList.remove('hidden');
    this.el.contractHud.classList.toggle('ready', Boolean(info.ready));
    this._text('chTxt', this.el.contractHudTxt, info.label);
    this._text('chProg', this.el.contractHudProg, info.prog);
  }

  setOverdrive(secLeft) {
    if (!this.el.overdriveHud) return;
    if (secLeft <= 0) {
      this.el.overdriveHud.classList.add('hidden');
      return;
    }
    this.el.overdriveHud.classList.remove('hidden');
    const s = Math.ceil(secLeft);
    const txt = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    this._text('odTxt', this.el.overdriveTxt, txt);
  }

  setCombo(count) {
    if (!this.el.comboBadge) return;
    if (count < 2) {
      this.el.comboBadge.classList.add('hidden');
      return;
    }
    this.el.comboBadge.classList.remove('hidden');
    this._text('combo', this.el.comboVal, '×' + count);
  }

  setLockBadge(reqPower) {
    if (!this.el.lockBadge) return;
    if (!reqPower) {
      this.el.lockBadge.classList.add('hidden');
      return;
    }
    this.el.lockBadge.classList.remove('hidden');
    this._text('lock', this.el.lockVal, String(reqPower));
  }

  setHotbar({ scanCd, flares, charges, hasWinch, depth }) {
    if (this.el.btnScan) {
      const ready = scanCd <= 0;
      this.el.btnScan.classList.toggle('cool', !ready);
      this._text('scanLbl', this.el.scanLbl, ready ? 'SCAN' : Math.ceil(scanCd) + 's');
    }
    if (this.el.btnFlare) {
      this.el.btnFlare.classList.toggle('empty', flares <= 0);
      this._text('flareLbl', this.el.flareLbl, String(flares));
    }
    if (this.el.btnCharge) {
      this.el.btnCharge.classList.toggle('empty', charges <= 0);
      this._text('chargeLbl', this.el.chargeLbl, String(charges));
    }
    if (this.el.btnWinch) {
      this.el.btnWinch.classList.toggle('hidden', !hasWinch);
      this.el.btnWinch.classList.toggle('empty', depth < 1.2);
    }
  }

  setHud(s) {
    this._text('cash', this.el.cashVal, '$' + fmt(s.cash));
    this._text('depth', this.el.depthVal, String(Math.floor(s.depth)));
    this._text('best', this.el.bestVal, String(Math.floor(s.best)));

    const o2p = Math.max(0, Math.min(100, s.o2Pct));
    const heatp = Math.max(0, Math.min(100, s.heatPct));
    const boostp = Math.max(0, Math.min(100, s.boostPct));
    this.el.o2bar.style.width = o2p + '%';
    this.el.heatbar.style.width = heatp + '%';
    this.el.boostbar.style.width = boostp + '%';
    this._text('o2txt', this.el.o2vTxt, Math.round(o2p) + '%');
    this._text('heattxt', this.el.heatvTxt, Math.round(heatp) + '%');
    this._text('boosttxt', this.el.boostvTxt, Math.round(boostp) + '%');

    // Contextual auto-collapse for Heat & Jet Fuel so HUD stays ultra-clean!
    this.el.heatv.classList.toggle('hidden', heatp < 1);
    this.el.boostv.classList.toggle('hidden', boostp > 98.5 && !s.jetActive);

    this.el.o2v.classList.toggle('warn', o2p <= 45 && o2p > 22);
    this.el.o2v.classList.toggle('crit', o2p <= 22);
    this.el.heatv.classList.toggle('warn', heatp >= 65 && heatp < 88);
    this.el.heatv.classList.toggle('crit', heatp >= 88);
    this._text('layer', this.el.layerTag, s.layerName);
    this.el.layerTag.style.color = s.layerTint;

    let warn = '';
    if (o2p <= 22) warn = 'OXYGEN LOW — RETURN TO SURFACE';
    else if (heatp >= 88) warn = 'HEAT CRITICAL — COOL OFF OR EXIT';
    else if (s.bagFull) warn = 'BACKPACK FULL — WALK INTO WAREHOUSE TO AUTO-STORE';
    else if (heatp >= 65) warn = 'HEAT RISING';
    this.el.warnline.textContent = warn;
    this.el.warnline.classList.toggle('hidden', !warn);
  }

  _text(key, el, value) {
    if (!el || this._cache[key] === value) return;
    this._cache[key] = value;
    el.textContent = value;
  }

  showDig(show, blockName = 'DIGGING') {
    this.el.digwrap.classList.toggle('show', show);
    if (show && this.el.digName) this._text('digName', this.el.digName, blockName.toUpperCase());
  }

  setDig(pct, charged = false) {
    const p = Math.max(0, Math.min(100, pct));
    this.el.digbar.style.width = p + '%';
    this.el.digpct.textContent = Math.round(p) + '%';
    this.el.digwrap.classList.toggle('charged', Boolean(charged));
  }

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
    this._runTimer = setTimeout(() => this.hideRun(), 6500);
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

  toast(text, type = '', ms = 2500) {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = text;
    this.el.toasts.appendChild(el);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove();
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 260);
    }, ms);
  }

  flash(kind) {
    this.el.flash.className = kind || '';
  }

  openModal(title, html, { tabs = null, activeTab = '', locked = false } = {}) {
    this.el.modalTitle.textContent = title;
    this.el.modalBody.innerHTML = html;
    if (tabs && tabs.length) {
      this.el.modalTabs.innerHTML = tabs
        .map((t) => `<button class="mtab${t.id === activeTab ? ' on' : ''}" data-tab="${t.id}">${t.label}${t.badge ? ` <em>${t.badge}</em>` : ''}</button>`)
        .join('');
      this.el.modalTabs.classList.remove('hidden');
    } else {
      this.el.modalTabs.classList.add('hidden');
    }
    this.el.modal.classList.toggle('locked', Boolean(locked));
    this.el.modalClose.classList.toggle('hidden', Boolean(locked));
    this.el.modal.classList.remove('hidden');
    this.panelOpen = true;
    this.el.resumeHint.classList.add('hidden');
  }

  updateModal(html, { tabs = null, activeTab = '' } = {}) {
    this.el.modalBody.innerHTML = html;
    if (tabs && tabs.length) {
      this.el.modalTabs.innerHTML = tabs
        .map((t) => `<button class="mtab${t.id === activeTab ? ' on' : ''}" data-tab="${t.id}">${t.label}${t.badge ? ` <em>${t.badge}</em>` : ''}</button>`)
        .join('');
    }
  }

  closeModal() {
    this.el.modal.classList.add('hidden');
    this.el.modal.classList.remove('locked');
    this.el.modalClose.classList.remove('hidden');
    this.panelOpen = false;
  }

  setResumeHint(show) {
    this.el.resumeHint.classList.toggle('hidden', !show);
  }
}

export { fmt };
