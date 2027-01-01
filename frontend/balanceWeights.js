(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CohleidoscopeWeights = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  const KEYS = ["alpha", "beta", "gamma"];

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function parseToPct(raw) {
    if (typeof raw === "number" && Number.isFinite(raw)) {
      return clamp(Math.round(raw * 100), 0, 100);
    }
    const normalized = String(raw ?? "").trim().replace(",", ".");
    if (!normalized) return null;
    const num = Number(normalized);
    if (!Number.isFinite(num)) return null;
    return clamp(Math.round(num * 100), 0, 100);
  }

  function formatFromPct(pct) {
    return (clamp(Math.round(pct), 0, 100) / 100).toFixed(2);
  }

  function balanceWeights(state, locked, changedKey, rawNewValue, isPct = false) {
    const lockedCount = KEYS.filter((k) => Boolean(locked[k])).length;
    if (lockedCount >= 3) {
      return { ...state, lockedAll: true, changed: false };
    }

    const next = {
      alpha: Math.round(state.alpha),
      beta: Math.round(state.beta),
      gamma: Math.round(state.gamma),
    };

    const parsed = isPct
      ? clamp(Math.round(Number(rawNewValue)), 0, 100)
      : parseToPct(rawNewValue);

    if (parsed === null || Number.isNaN(parsed)) {
      return { ...next, lockedAll: false, changed: false };
    }

    const otherLockedSum = KEYS.reduce(
      (sum, k) => (k !== changedKey && locked[k] ? sum + next[k] : sum),
      0
    );

    const maxAllowed = clamp(100 - otherLockedSum, 0, 100);
    const newVal = clamp(parsed, 0, maxAllowed);
    next[changedKey] = newVal;

    const freeKeys = KEYS.filter((k) => k !== changedKey && !locked[k]);
    const rem = 100 - newVal - otherLockedSum;

    if (freeKeys.length === 1) {
      next[freeKeys[0]] = rem;
    } else if (freeKeys.length === 2) {
      const [kA, kB] = freeKeys;
      const curA = next[kA];
      const curB = next[kB];
      const sumFree = curA + curB;

      if (sumFree > 0) {
        const newA = Math.round((rem * curA) / sumFree);
        next[kA] = newA;
        next[kB] = rem - newA;
      } else {
        const newA = Math.floor(rem / 2);
        next[kA] = newA;
        next[kB] = rem - newA;
      }
    }

    return { ...next, lockedAll: false, changed: true };
  }

  return { KEYS, parseToPct, formatFromPct, balanceWeights };
});
