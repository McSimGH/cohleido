const assert = require("assert");
const { balanceWeights } = require("../frontend/balanceWeights.js");

const tests = [
  {
    id: "T1",
    name: "Пропорциональное перераспределение без замков",
    run: () => {
      const res = balanceWeights(
        { alpha: 40, beta: 30, gamma: 30 },
        { alpha: false, beta: false, gamma: false },
        "alpha",
        0.60
      );
      assert.deepStrictEqual(
        { alpha: res.alpha, beta: res.beta, gamma: res.gamma },
        { alpha: 60, beta: 20, gamma: 20 }
      );
      assert.strictEqual(res.alpha + res.beta + res.gamma, 100);
    },
  },
  {
    id: "T2",
    name: "Один замок (α), изменение β через запятую",
    run: () => {
      const res = balanceWeights(
        { alpha: 50, beta: 25, gamma: 25 },
        { alpha: true, beta: false, gamma: false },
        "beta",
        "0,4"
      );
      assert.deepStrictEqual(
        { alpha: res.alpha, beta: res.beta, gamma: res.gamma },
        { alpha: 50, beta: 40, gamma: 10 }
      );
      assert.strictEqual(res.alpha + res.beta + res.gamma, 100);
    },
  },
  {
    id: "T3",
    name: "Два замка (α и β), изменение α",
    run: () => {
      const res = balanceWeights(
        { alpha: 50, beta: 30, gamma: 20 },
        { alpha: true, beta: true, gamma: false },
        "alpha",
        0.60
      );
      assert.deepStrictEqual(
        { alpha: res.alpha, beta: res.beta, gamma: res.gamma },
        { alpha: 60, beta: 30, gamma: 10 }
      );
      assert.strictEqual(res.alpha + res.beta + res.gamma, 100);
    },
  },
  {
    id: "T4",
    name: "Clamp при превышении доступного остатка",
    run: () => {
      const res = balanceWeights(
        { alpha: 50, beta: 25, gamma: 25 },
        { alpha: true, beta: false, gamma: false },
        "beta",
        0.80
      );
      assert.deepStrictEqual(
        { alpha: res.alpha, beta: res.beta, gamma: res.gamma },
        { alpha: 50, beta: 50, gamma: 0 }
      );
      assert.strictEqual(res.alpha + res.beta + res.gamma, 100);
    },
  },
  {
    id: "T5",
    name: "Деление остатка пополам при нулях у свободных весов",
    run: () => {
      const res = balanceWeights(
        { alpha: 100, beta: 0, gamma: 0 },
        { alpha: false, beta: false, gamma: false },
        "alpha",
        0.50
      );
      assert.deepStrictEqual(
        { alpha: res.alpha, beta: res.beta, gamma: res.gamma },
        { alpha: 50, beta: 25, gamma: 25 }
      );
      assert.strictEqual(res.alpha + res.beta + res.gamma, 100);
    },
  },
  {
    id: "T6",
    name: "Полная блокировка при 3 замках",
    run: () => {
      const res = balanceWeights(
        { alpha: 40, beta: 30, gamma: 30 },
        { alpha: true, beta: true, gamma: true },
        "alpha",
        0.70
      );
      assert.strictEqual(res.lockedAll, true);
      assert.strictEqual(res.changed, false);
      assert.deepStrictEqual(
        { alpha: res.alpha, beta: res.beta, gamma: res.gamma },
        { alpha: 40, beta: 30, gamma: 30 }
      );
    },
  },
];

let failed = 0;
for (const t of tests) {
  try {
    t.run();
    console.log(`[PASS] ${t.id}: ${t.name}`);
  } catch (err) {
    failed += 1;
    console.error(`[FAIL] ${t.id}: ${t.name} -> ${err.message}`);
  }
}

process.exit(failed > 0 ? 1 : 0);
