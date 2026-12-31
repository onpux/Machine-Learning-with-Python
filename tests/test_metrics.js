"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const elements = new Proxy({}, {
  get: (_, id) => ({ value: id === "positive-scores" ? "0.91, 0.84, 0.72, 0.68, 0.42, 0.38" :
    id === "negative-scores" ? "0.87, 0.64, 0.55, 0.31, 0.22, 0.12" : "0.5", textContent: "",
  addEventListener() {}, appendChild() {}, firstChild: null, removeChild() {}, setAttribute() {} })
});
const sandbox = {
  window: { addEventListener() {} },
  document: { getElementById: id => elements[id], createElementNS: () => ({ setAttribute() {} }) }
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync("ml_desert.js", "utf8"), sandbox);
const { evaluateBinary, parseScores } = sandbox.window.MLTools;

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
}

test("initial synthetic example has exact confusion matrix and metrics", () => {
  const result = evaluateBinary(
    parseScores("0.91, 0.84, 0.72, 0.68, 0.42, 0.38"),
    parseScores("0.87, 0.64, 0.55, 0.31, 0.22, 0.12"),
    0.5
  );
  assert.deepEqual(
    { tp: result.tp, fn: result.fn, fp: result.fp, tn: result.tn },
    { tp: 4, fn: 2, fp: 3, tn: 3 }
  );
  close(result.precision, 4 / 7);
  close(result.recall, 2 / 3);
  close(result.f1, 8 / 13);
  close(result.specificity, 1 / 2);
  close(result.auc, 3 / 4);
});

test("threshold zero predicts all positive and threshold one all negative", () => {
  const positive = [0.91, 0.84];
  const negative = [0.64, 0.12];
  const allPositive = evaluateBinary(positive, negative, 0);
  assert.deepEqual(
    { tp: allPositive.tp, fn: allPositive.fn, fp: allPositive.fp, tn: allPositive.tn },
    { tp: 2, fn: 0, fp: 2, tn: 0 }
  );
  close(allPositive.specificity, 0);
  const allNegative = evaluateBinary(positive, negative, 1);
  assert.deepEqual(
    { tp: allNegative.tp, fn: allNegative.fn, fp: allNegative.fp, tn: allNegative.tn },
    { tp: 0, fn: 2, fp: 0, tn: 2 }
  );
  close(allNegative.precision, 0);
  close(allNegative.recall, 0);
});

test("zero predicted-positive and predicted-negative denominators stay finite", () => {
  const positive = [0.8, 0.6];
  const negative = [0.4, 0.2];
  const nonePredictedPositive = evaluateBinary(positive, negative, 1);
  assert.equal(nonePredictedPositive.tp + nonePredictedPositive.fp, 0);
  close(nonePredictedPositive.precision, 0);
  close(nonePredictedPositive.f1, 0);
  const nonePredictedNegative = evaluateBinary(positive, negative, 0);
  assert.equal(nonePredictedNegative.tn + nonePredictedNegative.fn, 0);
  close(nonePredictedNegative.specificity, 0);
  for (const value of Object.values(nonePredictedPositive)) {
    if (typeof value === "number") assert.ok(Number.isFinite(value));
  }
});

test("ROC points are monotonic in both axes and remain inside the unit square", () => {
  const result = evaluateBinary([0.9, 0.6, 0.3], [0.8, 0.5, 0.1], 0.5);
  result.roc.forEach((point, index) => {
    assert.ok(point.fpr >= 0 && point.fpr <= 1);
    assert.ok(point.tpr >= 0 && point.tpr <= 1);
    if (index) {
      assert.ok(point.fpr >= result.roc[index - 1].fpr);
      assert.ok(point.tpr >= result.roc[index - 1].tpr);
    }
  });
});

test("invalid thresholds and scores are rejected", () => {
  assert.throws(() => evaluateBinary([0.5], [0.4], -0.1), /Threshold/);
  assert.throws(() => parseScores("NaN"), /finite numbers/);
});
