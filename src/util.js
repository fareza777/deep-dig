// Small math helpers used by the camera, HUD and prop tweens.

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Frame-rate independent smoothing (exponential damp).
export const damp = (current, target, lambda, dt) => target + (current - target) * Math.exp(-lambda * dt);

export const lerp = (a, b, t) => a + (b - a) * t;

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

export const easeOutBack = (t) => {
  const c = 1.70158;
  const p = t - 1;
  return 1 + (c + 1) * p * p * p + c * p * p;
};

export const shortNum = (n) => {
  const v = Math.floor(n);
  if (v >= 1000000) return (v / 1000000).toFixed(v % 1000000 === 0 ? 0 : 1) + 'M';
  if (v >= 10000) return (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'K';
  return v.toLocaleString('en-US');
};
