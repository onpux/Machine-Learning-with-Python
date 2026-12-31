(function () {
  "use strict";

  function parseScores(text) {
    const values = text.split(",").map(function (value) { return value.trim(); }).filter(Boolean).map(Number);
    if (!values.length) throw new Error("Enter at least one score.");
    if (values.some(function (value) { return !Number.isFinite(value) || value < 0 || value > 1; })) {
      throw new Error("Scores must be finite numbers from 0 through 1.");
    }
    return values;
  }

  function ratio(numerator, denominator) {
    return denominator === 0 ? 0 : numerator / denominator;
  }

  function evaluateBinary(positive, negative, threshold) {
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) throw new Error("Threshold must be from 0 through 1.");
    const tp = positive.filter(function (score) { return score >= threshold; }).length;
    const fn = positive.length - tp;
    const fp = negative.filter(function (score) { return score >= threshold; }).length;
    const tn = negative.length - fp;
    const accuracy = ratio(tp + tn, tp + tn + fp + fn);
    const precision = ratio(tp, tp + fp);
    const recall = ratio(tp, tp + fn);
    const specificity = ratio(tn, tn + fp);
    const f1 = ratio(2 * precision * recall, precision + recall);

    const thresholds = [2].concat(positive.concat(negative).filter(function (score, index, all) {
      return all.indexOf(score) === index;
    }).sort(function (a, b) { return b - a; })).concat([-1]);
    const roc = [{ fpr: 0, tpr: 0 }];
    thresholds.forEach(function (cut) {
      if (cut === 2 || cut === -1) return;
      const sweepTP = positive.filter(function (score) { return score >= cut; }).length;
      const sweepFP = negative.filter(function (score) { return score >= cut; }).length;
      roc.push({ fpr: ratio(sweepFP, negative.length), tpr: ratio(sweepTP, positive.length) });
    });
    roc.push({ fpr: 1, tpr: 1 });

    let auc = 0;
    for (let i = 1; i < roc.length; i++) {
      const width = roc[i].fpr - roc[i - 1].fpr;
      auc += width * (roc[i].tpr + roc[i - 1].tpr) / 2;
    }
    return { tp: tp, fn: fn, fp: fp, tn: tn, accuracy: accuracy, precision: precision, recall: recall, specificity: specificity, f1: f1, auc: auc, roc: roc };
  }

  function pct(value) { return (value * 100).toFixed(1) + "%"; }

  function drawRoc(points) {
    const svg = document.getElementById("roc-chart");
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const ns = "http://www.w3.org/2000/svg";
    const left = 42, top = 16, right = 302, bottom = 196;
    function line(x1, y1, x2, y2, cls) {
      const node = document.createElementNS(ns, "line");
      node.setAttribute("x1", x1); node.setAttribute("y1", y1); node.setAttribute("x2", x2); node.setAttribute("y2", y2);
      node.setAttribute("class", cls);
      svg.appendChild(node);
    }
    line(left, bottom, right, bottom, "axis");
    line(left, top, left, bottom, "axis");
    line(left, bottom, right, top, "chance");
    [0, 0.5, 1].forEach(function (value) {
      const x = left + value * (right - left);
      const y = bottom - value * (bottom - top);
      line(x, bottom - 4, x, bottom + 4, "tick");
      line(left - 4, y, left + 4, y, "tick");
    });
    const polyline = document.createElementNS(ns, "polyline");
    polyline.setAttribute("class", "roc");
    polyline.setAttribute("points", points.map(function (point) {
      return (left + point.fpr * (right - left)) + "," + (bottom - point.tpr * (bottom - top));
    }).join(" "));
    svg.appendChild(polyline);
  }

  window.MLTools = Object.freeze({ parseScores: parseScores, evaluateBinary: evaluateBinary });

  function run() {
    try {
      const positive = parseScores(document.getElementById("positive-scores").value);
      const negative = parseScores(document.getElementById("negative-scores").value);
      const threshold = Number(document.getElementById("threshold").value);
      const result = evaluateBinary(positive, negative, threshold);
      ["tp", "fn", "fp", "tn", "accuracy", "precision", "recall", "specificity", "f1", "auc"].forEach(function (key) {
        const element = document.getElementById(key);
        element.textContent = ["accuracy", "precision", "recall", "specificity", "f1", "auc"].includes(key) ? pct(result[key]) : String(result[key]);
      });
      document.getElementById("metric-error").textContent = "";
      drawRoc(result.roc);
    } catch (error) {
      document.getElementById("metric-error").textContent = error.message;
    }
  }

  document.getElementById("evaluate").addEventListener("click", run);
  window.addEventListener("DOMContentLoaded", run);
  run();
})();
