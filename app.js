/* ==========================================================================
   ClearRate — freelance pay & rate calculator
   Vanilla JS. No dependencies, no network calls, no tracking.
   All fee data is stored below with its source and the date it was checked.
   ========================================================================== */

(function () {
  "use strict";

  /* ---------------------------------------------------------------------
     1. Fee data (checked December 2026 — see sources in the UI and guides)
     --------------------------------------------------------------------- */

  var DATA_CHECKED = "December 2026";

  var PLATFORMS = {
    fiverr: {
      name: "Fiverr",
      feePct: 0.2,
      feeMin: 0,
      feeNote: "20% of every order, including extras and tips",
      routes: [
        { id: "fiverr-paypal", label: "PayPal", fixed: 0, minWithdrawal: 1, note: "No Fiverr fee; PayPal conversion may apply" },
        { id: "fiverr-bank", label: "Bank transfer (via Payoneer)", fixed: 1, minWithdrawal: 20, note: "$1 per withdrawal" },
        { id: "fiverr-payoneer", label: "Payoneer account", fixed: 3, minWithdrawal: 10, note: "$3 per withdrawal" }
      ]
    },
    upwork: {
      name: "Upwork",
      feePct: null, // set per contract, entered by the user
      feeMin: 0,
      feeNote: "0%–15% per contract, fixed once the contract starts",
      routes: [
        { id: "upwork-local", label: "Direct to Local Bank", fixed: 0.99, minWithdrawal: 5, note: "$0.99 per transfer" },
        { id: "upwork-usbank", label: "Direct to U.S. Bank (non-US tax address)", fixed: 2.99, minWithdrawal: 5, note: "$2.99 per transfer" },
        { id: "upwork-paypal", label: "PayPal", fixed: 0, minWithdrawal: 0, note: "No Upwork fee; PayPal conversion may apply" },
        { id: "upwork-wire", label: "U.S. Dollar wire transfer", fixed: 50, minWithdrawal: 0, note: "$50 per transfer" }
      ]
    },
    freelancer: {
      name: "Freelancer.com",
      feePct: 0.1,
      feeMin: 5,
      feeNote: "10%, with a $5 minimum on fixed-price projects",
      routes: [
        { id: "fl-paypal", label: "PayPal / Skrill / Express", fixed: 1, minWithdrawal: 50, note: "$1 per withdrawal, $50 minimum" },
        { id: "fl-wire", label: "International wire", fixed: 25, minWithdrawal: 500, note: "$25 per withdrawal" }
      ]
    },
    direct: {
      name: "Direct (no marketplace)",
      feePct: 0,
      feeMin: 0,
      feeNote: "You invoice the client yourself — only the payment method takes a cut",
      routes: [
        { id: "direct-paypal-dom", label: "PayPal (domestic payer)", fixed: 0.49, minWithdrawal: 0, procPct: 0.0349, note: "3.49% + $0.49" },
        { id: "direct-paypal-intl", label: "PayPal (international payer)", fixed: 0.49, minWithdrawal: 0, procPct: 0.0499, note: "3.49% + 1.50% + $0.49" },
        { id: "direct-wise", label: "Wise", fixed: 0, minWithdrawal: 0, procPct: 0, note: "Free to receive; conversion fee applies" },
        { id: "direct-payoneer", label: "Payoneer", fixed: 1, minWithdrawal: 0, procPct: 0.01, note: "1% to receive (min $1); withdrawal costs extra" },
        { id: "direct-bank", label: "Bank transfer / invoice", fixed: 0, minWithdrawal: 0, procPct: 0, note: "No processor fee (bank charges may apply)" }
      ]
    },
    custom: {
      name: "Custom",
      feePct: null,
      feeMin: 0,
      feeNote: "Enter the percentage and fixed fee from your own agreement",
      routes: [{ id: "custom-route", label: "Custom payout", fixed: 0, minWithdrawal: 0, note: "" }]
    }
  };

  /* Comparison rows: each is one realistic way to get paid. */
  var COMPARE = [
    { id: "fiverr-paypal", label: "Fiverr", sub: "PayPal payout", platformPct: 0.2, platformMin: 0, procPct: 0, procFixed: 0, payoutFixed: 0 },
    { id: "fiverr-bank", label: "Fiverr", sub: "Bank transfer via Payoneer", platformPct: 0.2, platformMin: 0, procPct: 0, procFixed: 0, payoutFixed: 1 },
    { id: "upwork-local", label: "Upwork", sub: "Direct to Local Bank", platformPct: null, platformMin: 0, procPct: 0, procFixed: 0, payoutFixed: 0.99 },
    { id: "freelancer-paypal", label: "Freelancer.com", sub: "PayPal, $5 minimum", platformPct: 0.1, platformMin: 5, procPct: 0, procFixed: 0, payoutFixed: 1 },
    { id: "direct-paypal-dom", label: "Direct", sub: "PayPal, domestic payer", platformPct: 0, platformMin: 0, procPct: 0.0349, procFixed: 0.49, payoutFixed: 0 },
    { id: "direct-paypal-intl", label: "Direct", sub: "PayPal, international payer", platformPct: 0, platformMin: 0, procPct: 0.0499, procFixed: 0.49, payoutFixed: 0 },
    { id: "direct-wise", label: "Direct", sub: "Wise transfer", platformPct: 0, platformMin: 0, procPct: 0, procFixed: 0, payoutFixed: 0 },
    { id: "direct-payoneer", label: "Direct", sub: "Payoneer, 1% to receive", platformPct: 0, platformMin: 0, procPct: 0.01, procFixed: 1, payoutFixed: 0 }
  ];

  /* ---------------------------------------------------------------------
     2. Helpers
     --------------------------------------------------------------------- */

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  var usd2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function money(n, cents) {
    if (!isFinite(n)) return "—";
    return cents ? usd2.format(n) : usd0.format(n);
  }
  function deduction(n) {
    if (!isFinite(n) || n <= 0.004) return money(0, true);
    return "−" + money(n, true);
  }
  function pct(n, digits) {
    if (!isFinite(n)) return "—";
    return (n * 100).toFixed(digits === undefined ? 1 : digits) + "%";
  }
  function clamp(n, min, max) {
    if (!isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }
  function num(el, fallback) {
    var v = parseFloat(el.value);
    return isFinite(v) ? v : fallback;
  }
  function pctInput(el, fallback) {
    return clamp(num(el, fallback), 0, 100) / 100;
  }

  /* ---------------------------------------------------------------------
     3. Math
     --------------------------------------------------------------------- */

  /**
   * Work out what lands in the bank for one invoice.
   * route = { platformPct, platformMin, procPct, procFixed, payoutFixed, fxPct, taxPct, otherFixed }
   */
  function payout(gross, route) {
    gross = Math.max(0, gross || 0);
    var platformFee = Math.max(gross * (route.platformPct || 0), route.platformMin || 0);
    var afterPlatform = Math.max(0, gross - platformFee);

    var procFee = afterPlatform * (route.procPct || 0) + (route.procFixed || 0);
    var afterProc = Math.max(0, afterPlatform - procFee);

    var payoutFee = route.payoutFixed || 0;
    var beforeFx = Math.max(0, afterProc - payoutFee);

    var fx = beforeFx * (route.fxPct || 0);
    var preTax = Math.max(0, beforeFx - fx);

    var other = route.otherFixed || 0;
    var preTaxAfterOther = Math.max(0, preTax - other);
    var tax = preTaxAfterOther * (route.taxPct || 0);
    var net = Math.max(0, preTaxAfterOther - tax);

    return {
      gross: gross,
      platformFee: platformFee,
      procFee: procFee,
      payoutFee: payoutFee,
      fx: fx,
      other: other,
      tax: tax,
      net: net,
      totalFees: gross - net,
      kept: gross > 0 ? net / gross : 0
    };
  }

  /** Invoice amount needed to keep exactly `target` (monotonic → binary search). */
  function invoiceFor(target, route) {
    if (!(target > 0)) return 0;
    var lo = 0;
    var hi = Math.max(target * 4, 100);
    var guard = 0;
    while (payout(hi, route).net < target && guard < 40) {
      hi *= 2;
      guard++;
    }
    for (var i = 0; i < 80; i++) {
      var mid = (lo + hi) / 2;
      if (payout(mid, route).net < target) lo = mid; else hi = mid;
    }
    return hi;
  }

  /**
   * Rate builder: what to charge to reach a take-home target.
   * cfg = { takeHome, expenses, taxPct, hoursPerWeek, weeksOff, billableShare, feePct }
   */
  function ratePlan(cfg) {
    var workingWeeks = Math.max(1, 52 - clamp(cfg.weeksOff, 0, 51));
    var hoursPerYear = Math.max(0, clamp(cfg.hoursPerWeek, 0, 100)) * workingWeeks;
    var billableHours = hoursPerYear * clamp(cfg.billableShare, 0, 1);
    var taxPct = clamp(cfg.taxPct, 0, 0.99);
    var feePct = clamp(cfg.feePct, 0, 0.99);

    var preTaxProfit = cfg.takeHome / (1 - taxPct || 1);
    var revenue = (preTaxProfit + Math.max(0, cfg.expenses)) / (1 - feePct || 1);
    var fees = revenue * feePct;
    var tax = preTaxProfit * taxPct;
    var hourly = billableHours > 0 ? revenue / billableHours : 0;

    return {
      workingWeeks: workingWeeks,
      hoursPerYear: hoursPerYear,
      billableHours: billableHours,
      revenue: revenue,
      fees: fees,
      tax: tax,
      expenses: Math.max(0, cfg.expenses),
      takeHome: cfg.takeHome,
      hourly: hourly,
      dayRate: hourly * 8,
      monthlyRevenue: revenue / 12,
      allHoursRate: hoursPerYear > 0 ? revenue / hoursPerYear : 0,
      takeHomeFromRate: function (rate) {
        var rev = rate * billableHours;
        var profit = rev * (1 - feePct) - Math.max(0, cfg.expenses);
        return Math.max(0, profit) * (1 - taxPct);
      }
    };
  }

  /* ---------------------------------------------------------------------
     4. State
     --------------------------------------------------------------------- */

  var DEFAULTS = {
    mode: "pay",
    gross: 500,
    platform: "fiverr",
    upworkFee: 10,
    customFee: 10,
    customMin: 0,
    route: "fiverr-paypal",
    fx: 0,
    tax: 25,
    other: 0,
    target: 1000,
    takeHome: 60000,
    expenses: 6000,
    rateTax: 25,
    hours: 35,
    weeksOff: 4,
    billable: 65,
    feeLoad: 0
  };

  var state = Object.assign({}, DEFAULTS);
  var STORE_KEY = "clearrate:v1";

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        Object.keys(DEFAULTS).forEach(function (k) {
          if (saved[k] !== undefined && saved[k] !== null) state[k] = saved[k];
        });
      }
    } catch (e) { /* storage unavailable — defaults are fine */ }
  }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  /* ---------------------------------------------------------------------
     5. DOM wiring
     --------------------------------------------------------------------- */

  function el(id) { return document.getElementById(id); }

  var nodes = {};
  var currentRoute = null;

  function buildRouteOptions(platformId, selectedId) {
    var p = PLATFORMS[platformId];
    var sel = el("route");
    sel.innerHTML = "";
    p.routes.forEach(function (r) {
      var o = document.createElement("option");
      o.value = r.id;
      o.textContent = r.label + (r.fixed ? " — " + money(r.fixed, true) : "");
      sel.appendChild(o);
    });
    var match = p.routes.filter(function (r) { return r.id === selectedId; })[0];
    sel.value = (match || p.routes[0]).id;
  }

  function routeFor(platformId, routeId) {
    var p = PLATFORMS[platformId];
    var r = p.routes.filter(function (x) { return x.id === routeId; })[0] || p.routes[0];

    var platformPct = p.feePct;
    var platformMin = p.feeMin || 0;
    if (platformId === "upwork") platformPct = pctInput(el("upworkFee"), 10);
    if (platformId === "custom") {
      platformPct = pctInput(el("customFee"), 10);
      platformMin = Math.max(0, num(el("customMin"), 0));
    }

    return {
      id: r.id,
      label: r.label,
      platformPct: platformPct,
      platformMin: platformMin,
      procPct: r.procPct || 0,
      procFixed: r.procFixed || 0,
      payoutFixed: r.fixed || 0,
      fxPct: pctInput(el("fx"), 0),
      taxPct: pctInput(el("tax"), 0),
      otherFixed: Math.max(0, num(el("other"), 0)),
      minWithdrawal: r.minWithdrawal || 0
    };
  }

  function readPayState() {
    state.gross = clamp(num(el("gross"), DEFAULTS.gross), 0, 100000000);
    state.platform = el("platform").value;
    state.upworkFee = clamp(num(el("upworkFee"), 10), 0, 15);
    state.customFee = clamp(num(el("customFee"), 10), 0, 100);
    state.customMin = clamp(num(el("customMin"), 0), 0, 100000);
    state.route = el("route").value;
    state.fx = clamp(num(el("fx"), 0), 0, 100);
    state.tax = clamp(num(el("tax"), 0), 0, 100);
    state.other = clamp(num(el("other"), 0), 0, 10000000);
    state.target = clamp(num(el("target"), 1000), 0, 100000000);
  }

  function readRateState() {
    state.takeHome = clamp(num(el("takeHome"), DEFAULTS.takeHome), 0, 100000000);
    state.expenses = clamp(num(el("expenses"), DEFAULTS.expenses), 0, 100000000);
    state.rateTax = clamp(num(el("rateTax"), 25), 0, 99);
    state.hours = clamp(num(el("hours"), 35), 0, 100);
    state.weeksOff = clamp(num(el("weeksOff"), 4), 0, 51);
    state.billable = clamp(num(el("billable"), 65), 1, 100);
    state.feeLoad = clamp(num(el("feeLoad"), 0), 0, 99);
  }

  function writeInputs() {
    el("gross").value = state.gross;
    el("platform").value = state.platform;
    el("upworkFee").value = state.upworkFee;
    el("customFee").value = state.customFee;
    el("customMin").value = state.customMin;
    buildRouteOptions(state.platform, state.route);
    el("fx").value = state.fx;
    el("tax").value = state.tax;
    el("other").value = state.other;
    el("target").value = state.target;

    el("takeHome").value = state.takeHome;
    el("expenses").value = state.expenses;
    el("rateTax").value = state.rateTax;
    el("hours").value = state.hours;
    el("weeksOff").value = state.weeksOff;
    el("billable").value = state.billable;
    el("feeLoad").value = state.feeLoad;

    syncPlatformFields();
    syncMode(state.mode, true);
  }

  function syncPlatformFields() {
    var platform = el("platform").value;
    $$("[data-when]").forEach(function (n) {
      n.hidden = n.getAttribute("data-when").split(" ").indexOf(platform) === -1;
    });
    var p = PLATFORMS[platform];
    var note = el("routeNote");
    if (note) note.textContent = p.feeNote;
  }

  function syncMode(mode, silent) {
    state.mode = mode;
    $$(".tab").forEach(function (t) {
      var on = t.getAttribute("data-mode") === mode;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    el("panel-pay").hidden = mode !== "pay";
    el("panel-rate").hidden = mode !== "rate";
    if (el("results-pay")) el("results-pay").hidden = mode !== "pay";
    if (el("results-rate")) el("results-rate").hidden = mode !== "rate";
    if (!silent) updateUrl();
  }

  function updateUrl() {
    try {
      var q = new URLSearchParams();
      q.set("m", state.mode);
      if (state.mode === "pay") {
        q.set("g", Math.round(state.gross));
        q.set("p", state.platform);
      } else {
        q.set("t", Math.round(state.takeHome));
        q.set("h", state.hours);
      }
      history.replaceState(null, "", "?" + q.toString() + location.hash);
    } catch (e) { /* file:// or blocked history — ignore */ }
  }

  function readUrl() {
    try {
      var q = new URLSearchParams(location.search);
      if (q.get("m") === "rate") state.mode = "rate";
      if (q.get("g")) state.gross = clamp(parseFloat(q.get("g")), 0, 1e8);
      if (q.get("p") && PLATFORMS[q.get("p")]) state.platform = q.get("p");
      if (q.get("t")) state.takeHome = clamp(parseFloat(q.get("t")), 0, 1e8);
      if (q.get("h")) state.hours = clamp(parseFloat(q.get("h")), 0, 100);
    } catch (e) { /* ignore */ }
  }

  /* ---------------------------------------------------------------------
     6. Rendering
     --------------------------------------------------------------------- */

  function renderPay() {
    var route = routeFor(state.platform, state.route);
    currentRoute = route;
    var r = payout(state.gross, route);
    var pdata = PLATFORMS[state.platform];
    var routeMeta = pdata.routes.filter(function (x) { return x.id === route.id; })[0] || pdata.routes[0];

    el("netValue").textContent = money(r.net, true);
    el("netKept").textContent = pct(r.kept, 1) + " kept";
    el("netKept").className = "pill " + (r.kept >= 0.75 ? "pill--good" : r.kept >= 0.55 ? "pill--warn" : "pill--warn");

    el("netSub").innerHTML =
      "You invoice <b>" + money(r.gross, true) + "</b>. Fees take <b>" + money(r.totalFees, true) + "</b> — " +
      pct(1 - r.kept, 1) + " of the invoice.";

    var rows = [
      ["Gross invoice", money(r.gross, true), ""],
      [pdata.name + " fee" + (pdata.feePct === null ? "" : " (" + pct(route.platformPct, route.platformPct < 0.01 ? 2 : 1) + ")"), deduction(r.platformFee), r.platformFee ? "fee" : ""],
      ["Payout / withdrawal (" + (routeMeta.label || route.label) + ")", deduction(r.payoutFee), r.payoutFee ? "fee" : ""],
      ["Payment processing", deduction(r.procFee), r.procFee ? "fee" : ""],
      ["Currency conversion", deduction(r.fx), r.fx ? "fee" : ""],
      ["Other business costs", deduction(r.other), r.other ? "fee" : ""],
      ["Tax reserve", deduction(r.tax), r.tax ? "fee" : ""]
    ];

    var html = "";
    rows.forEach(function (row) {
      html += '<div class="breakdown__row' + (row[2] === "fee" ? " breakdown__row--fee" : "") + '"><span class="k">' + row[0] + '</span><span class="v">' + row[1] + "</span></div>";
    });
    html += '<div class="breakdown__row breakdown__row--total"><span class="k">Lands in your bank</span><span class="v">' + money(r.net, true) + "</span></div>";
    el("breakdown").innerHTML = html;

    // Withdrawal minimum notice
    var minNote = "";
    if (routeMeta.minWithdrawal && routeMeta.minWithdrawal > r.net && r.net > 0) {
      minNote = "Note: this payout method needs at least " + money(routeMeta.minWithdrawal, true) + " per withdrawal — your balance would stay on the platform until it reaches that.";
    }
    el("withdrawNote").textContent = minNote;
    el("withdrawNote").hidden = !minNote;

    // Reverse: invoice needed
    var need = invoiceFor(state.target, route);
    var extra = "";
    if (state.gross > 0 && need > state.gross) {
      var ratio = need / state.gross;
      extra = " — " + (ratio >= 2 ? (Math.round(ratio * 10) / 10) + "×" : pct(ratio - 1, 0) + " above") + " the invoice at the top of the page";
    } else if (state.gross > 0 && need <= state.gross) {
      extra = " — less than the invoice at the top of the page";
    }
    el("invoiceNeeded").innerHTML =
      "To keep <b>" + money(state.target, true) + "</b> through " + pdata.name +
      (state.platform === "direct" ? " paid by " + routeMeta.label : " + " + routeMeta.label) +
      ", invoice <b>" + money(need, true) + "</b>" + extra + ".";

    // Comparison
    var rows2 = COMPARE.map(function (c) {
      var rr = {
        platformPct: c.platformPct === null ? pctInput(el("upworkFee"), 10) : c.platformPct,
        platformMin: c.platformMin,
        procPct: c.procPct,
        procFixed: c.procFixed,
        payoutFixed: c.payoutFixed,
        fxPct: route.fxPct,
        taxPct: 0,
        otherFixed: 0
      };
      var res = payout(state.gross, rr);
      return { label: c.label, sub: c.sub, res: res };
    });
    var best = rows2.reduce(function (a, b) { return b.res.net > a.res.net ? b : a; }, rows2[0]);

    var tbody = rows2.map(function (row) {
      var isBest = row === best;
      var totalFee = row.res.platformFee + row.res.procFee + row.res.payoutFee;
      return '<tr' + (isBest ? ' class="is-best"' : "") + ">" +
        '<td class="row-label">' + row.label + (isBest ? '<span class="best-tag">Best</span>' : "") + "<small>" + row.sub + "</small></td>" +
        '<td class="num">' + deduction(totalFee) + "</td>" +
        '<td class="num strong">' + money(row.res.net, true) + "</td>" +
        '<td class="num">' + pct(row.res.kept, 0) + "</td>" +
        "</tr>";
    }).join("");
    el("compareBody").innerHTML = tbody;
    el("compareCaption").textContent = "Same " + money(state.gross, true) + " invoice, every common route";
    if (el("compareNote")) {
      el("compareNote").textContent = "Fees include the platform cut and the payout or processing charge" +
        (route.fxPct > 0 ? ", plus the " + pct(route.fxPct, 1) + " conversion you entered" : "") +
        ". Tax reserve and other job costs are the same whichever route you pick, so they are left out here. Upwork uses the fee you entered.";
    }

    saveState();
  }

  function renderRate() {
    var plan = ratePlan({
      takeHome: state.takeHome,
      expenses: state.expenses,
      taxPct: state.rateTax / 100,
      hoursPerWeek: state.hours,
      weeksOff: state.weeksOff,
      billableShare: state.billable / 100,
      feePct: state.feeLoad / 100
    });

    el("rateValue").textContent = money(plan.hourly, true) + "/hr";
    if (el("rateHours")) el("rateHours").textContent = Math.round(plan.billableHours).toLocaleString("en-US") + " billable hours";
    el("rateSub").innerHTML =
      "Billed hourly rate that pays you <b>" + money(state.takeHome, true) +
      "</b> a year after tax, expenses and fees — across <b>" + Math.round(plan.billableHours).toLocaleString("en-US") + "</b> billable hours.";

    el("dayRate").textContent = money(plan.dayRate, true);
    el("monthRevenue").textContent = money(plan.monthlyRevenue, true);
    el("allHours").textContent = money(plan.allHoursRate, true) + "/hr";
    el("billableHours").textContent = Math.round(plan.billableHours).toLocaleString("en-US") + " h";

    var parts = [
      { k: "Take-home pay", v: plan.takeHome, c: "#0e9f6e" },
      { k: "Tax reserve", v: plan.tax, c: "#1f5eff" },
      { k: "Business expenses", v: plan.expenses, c: "#7c5cff" },
      { k: "Platform & payment fees", v: plan.fees, c: "#f59e0b" }
    ];
    var total = parts.reduce(function (s, p) { return s + p.v; }, 0) || 1;

    el("splitBar").innerHTML = parts.map(function (p) {
      return '<span style="width:' + (p.v / total * 100).toFixed(2) + "%;background:" + p.c + '" title="' + p.k + ": " + money(p.v) + '"></span>';
    }).join("");

    el("splitLegend").innerHTML = parts.map(function (p) {
      return '<li><span class="dot" style="background:' + p.c + '"></span>' + p.k + " · " + money(p.v) + "</li>";
    }).join("");

    el("revenueNeeded").textContent = money(plan.revenue);

    var shares = [40, 50, 60, 70, 80];
    el("sensBody").innerHTML = shares.map(function (s) {
      var p2 = ratePlan({
        takeHome: state.takeHome, expenses: state.expenses, taxPct: state.rateTax / 100,
        hoursPerWeek: state.hours, weeksOff: state.weeksOff, billableShare: s / 100, feePct: state.feeLoad / 100
      });
      var on = s === Math.round(state.billable);
      return "<tr" + (on ? ' class="is-best"' : "") + "><td>" + s + "% billable" + (on ? '<span class="best-tag">You</span>' : "") + "</td>" +
        '<td class="num strong">' + money(p2.hourly, true) + "/hr</td>" +
        '<td class="num">' + Math.round(p2.billableHours).toLocaleString("en-US") + " h</td></tr>";
    }).join("");

    var check = clamp(num(el("checkRate"), 0), 0, 100000);
    el("checkResult").innerHTML = check > 0
      ? "At <b>" + money(check, true) + "/hr</b> you take home about <b>" + money(plan.takeHomeFromRate(check), true) + "</b> a year."
      : "Enter a rate to see the take-home it produces.";

    saveState();
  }

  /* ---------------------------------------------------------------------
     7. Events
     --------------------------------------------------------------------- */

  function bind() {
    $$(".tab").forEach(function (t) {
      t.addEventListener("click", function () {
        syncMode(t.getAttribute("data-mode"));
        scheduleRender();
      });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          var tabs = $$(".tab");
          var i = tabs.indexOf(t);
          var next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
          next.focus();
          next.click();
        }
      });
    });

    // Payout inputs
    ["gross", "upworkFee", "customFee", "customMin", "fx", "tax", "other", "target"].forEach(function (id) {
      var n = el(id);
      if (!n) return;
      n.addEventListener("input", function () { readPayState(); scheduleRender(); });
      n.addEventListener("change", function () { readPayState(); scheduleRender(); });
    });

    el("platform").addEventListener("change", function () {
      state.platform = el("platform").value;
      buildRouteOptions(state.platform);
      state.route = el("route").value;
      syncPlatformFields();
      readPayState();
      scheduleRender();
    });

    el("route").addEventListener("change", function () {
      state.route = el("route").value;
      readPayState();
      scheduleRender();
    });

    // Rate inputs
    ["takeHome", "expenses", "rateTax", "hours", "weeksOff", "billable", "feeLoad"].forEach(function (id) {
      var n = el(id);
      if (!n) return;
      n.addEventListener("input", function () { readRateState(); scheduleRender(); });
      n.addEventListener("change", function () { readRateState(); scheduleRender(); });
    });

    el("checkRate").addEventListener("input", function () { renderRate(); });

    // Quick presets
    $$("[data-quick]").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = parseFloat(b.getAttribute("data-quick"));
        el("gross").value = v;
        readPayState();
        scheduleRender();
      });
    });

    // Copy summary
    el("copyBtn").addEventListener("click", function () {
      var text = state.mode === "pay" ? paySummary() : rateSummary();
      copyText(text, el("copyBtn"));
    });

    // Print
    el("printBtn").addEventListener("click", function () { window.print(); });

    // Mobile nav
    var toggle = $(".nav-toggle");
    var links = $(".nav-links");
    if (toggle && links) {
      toggle.addEventListener("click", function () {
        var open = links.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
      links.addEventListener("click", function () { links.classList.remove("is-open"); });
    }
  }

  function paySummary() {
    var r = payout(state.gross, currentRoute || routeFor(state.platform, state.route));
    var pdata = PLATFORMS[state.platform];
    return [
      "ClearRate — what I keep",
      "Invoice: " + money(r.gross, true) + " (" + pdata.name + ")",
      "Platform fee: −" + money(r.platformFee, true),
      "Payout / processing: −" + money(r.payoutFee + r.procFee, true),
      "Conversion: −" + money(r.fx, true),
      "Tax reserve: −" + money(r.tax, true),
      "Net to bank: " + money(r.net, true),
      "Fee load: " + pct(1 - r.kept, 1),
      "hyunjun071004-art.github.io/clearrate — free, no sign-up"
    ].join("\n");
  }

  function rateSummary() {
    var plan = ratePlan({
      takeHome: state.takeHome, expenses: state.expenses, taxPct: state.rateTax / 100,
      hoursPerWeek: state.hours, weeksOff: state.weeksOff, billableShare: state.billable / 100, feePct: state.feeLoad / 100
    });
    return [
      "ClearRate — what I charge",
      "Take-home target: " + money(state.takeHome) + "/yr",
      "Revenue needed: " + money(plan.revenue) + "/yr",
      "Billable hours: " + Math.round(plan.billableHours).toLocaleString("en-US") + "/yr",
      "Hourly rate: " + money(plan.hourly, true) + "/hr",
      "Day rate: " + money(plan.dayRate, true),
      "Monthly revenue: " + money(plan.monthlyRevenue),
      "hyunjun071004-art.github.io/clearrate — free, no sign-up"
    ].join("\n");
  }

  function copyText(text, btn) {
    var done = function () {
      var old = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(function () { btn.textContent = old; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
    document.body.removeChild(ta);
  }

  var raf = null;
  function scheduleRender() {
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () {
      if (state.mode === "pay") renderPay(); else renderRate();
      updateUrl();
    });
  }

  /* ---------------------------------------------------------------------
     8. Boot
     --------------------------------------------------------------------- */

  function init() {
    if (!el("gross")) return; // not the calculator page
    loadState();
    readUrl();
    writeInputs();
    bind();
    syncMode(state.mode, true);
    updateUrl();
    if (state.mode === "pay") renderPay(); else renderRate();

    // Animate the hero number on first paint
    el("netValue").classList.add("is-ready");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Exposed for tests and for the inline "worked example" boxes on guide pages.
  window.ClearRate = { payout: payout, invoiceFor: invoiceFor, ratePlan: ratePlan, DATA_CHECKED: DATA_CHECKED };
})();
