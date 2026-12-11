// CrazyGames SDK v3 wrapper. Every call is guarded so the game works offline,
// on localhost and on CrazyGames portal.

export class CrazyGames {
  constructor() {
    this.sdk = null;
    this.active = false;
    this.playing = false;
    this.adBusy = false;
    this.lastHappy = 0;
    this.muteAudio = false;
    this.onMuteChange = null;
    this._loadingEnded = false;
  }

  async init(timeoutMs = 3500) {
    const sdk = window.CrazyGames && window.CrazyGames.SDK;
    if (!sdk) return false;
    try {
      await Promise.race([
        sdk.init(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('sdk timeout')), timeoutMs)),
      ]);
    } catch (err) {
      console.info('[cg] SDK not active:', err && err.message ? err.message : err);
      return false;
    }
    if (sdk.environment === 'disabled') return false;
    this.sdk = sdk;
    this.active = true;
    try {
      this.muteAudio = Boolean(sdk.game && sdk.game.settings && sdk.game.settings.muteAudio);
      if (sdk.game && typeof sdk.game.addSettingsChangeListener === 'function') {
        sdk.game.addSettingsChangeListener((settings) => {
          this.muteAudio = Boolean(settings && settings.muteAudio);
          if (this.onMuteChange) this.onMuteChange(this.muteAudio);
        });
      }
    } catch (err) {
      /* settings are optional */
    }
    return true;
  }

  loadingStart() {
    if (!this.active) return;
    try {
      if (this.sdk.game && typeof this.sdk.game.loadingStart === 'function') {
        this.sdk.game.loadingStart();
      }
    } catch (err) {
      /* ignore */
    }
  }

  loadingStop() {
    if (!this.active || this._loadingEnded) return;
    this._loadingEnded = true;
    try {
      if (this.sdk.game && typeof this.sdk.game.loadingStop === 'function') {
        this.sdk.game.loadingStop();
      }
    } catch (err) {
      /* ignore */
    }
  }

  gameplayStart() {
    if (!this.active || this.playing) return;
    this.playing = true;
    try {
      this.sdk.game.gameplayStart();
    } catch (err) {
      /* ignore */
    }
  }

  gameplayStop() {
    if (!this.active || !this.playing) return;
    this.playing = false;
    try {
      this.sdk.game.gameplayStop();
    } catch (err) {
      /* ignore */
    }
  }

  happytime() {
    if (!this.active) return;
    const now = Date.now();
    if (now - this.lastHappy < 20000) return;
    this.lastHappy = now;
    try {
      this.sdk.game.happytime();
    } catch (err) {
      /* ignore */
    }
  }

  // Resolves true when the player earned the reward. Works without the SDK:
  // local play resolves true after a short delay (no ad, reward still given).
  requestAd(type = 'midgame') {
    return new Promise((resolve) => {
      if (!this.active || !this.sdk.ad || typeof this.sdk.ad.requestAd !== 'function') {
        setTimeout(() => resolve(true), type === 'midgame' ? 60 : 420);
        return;
      }
      this.adBusy = true;
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        this.adBusy = false;
        resolve(ok);
      };
      try {
        this.sdk.ad.requestAd(type, {
          adStarted: () => {},
          adFinished: () => done(true),
          adError: () => done(false),
        });
      } catch (err) {
        done(false);
      }
      setTimeout(() => done(false), 45000);
    });
  }

  getItem(key) {
    if (!this.active) return null;
    try {
      return this.sdk.data.getItem(key);
    } catch (err) {
      return null;
    }
  }

  setItem(key, value) {
    if (!this.active) return;
    try {
      this.sdk.data.setItem(key, value);
    } catch (err) {
      /* ignore */
    }
  }

  removeItem(key) {
    if (!this.active) return;
    try {
      this.sdk.data.removeItem(key);
    } catch (err) {
      /* ignore */
    }
  }

  inviteLink() {
    if (!this.active) return null;
    try {
      return this.sdk.game.inviteLink({});
    } catch (err) {
      return null;
    }
  }
}
