(function () {
  "use strict";

  /* ---------- Footer year ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Nav: shadow on scroll + mobile menu ---------- */
  var nav = document.querySelector(".nav");
  var toggle = document.querySelector(".nav-toggle");
  var links = document.getElementById("nav-links");

  function onScroll() { nav.classList.toggle("scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  toggle.addEventListener("click", function () {
    var open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  links.addEventListener("click", function (e) {
    if (e.target.tagName === "A") {
      links.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open menu");
    }
  });

  /* ---------- Reveal on scroll ---------- */
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var revealables = document.querySelectorAll(".role, .card, .timeline li, .skill-group, .stat");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    revealables.forEach(function (el) { el.classList.add("reveal"); io.observe(el); });
  }

  /* ---------- Hero: Monte Carlo GBM sample paths ---------- */
  var canvas = document.getElementById("paths");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");

  var N_PATHS = 46, STEPS = 240, MU = 0.06, SIGMA = 0.32, T = 1;
  var paths = [], W = 0, H = 0, dpr = 1, progress = 0, raf = null;

  // Box-Muller standard normal
  function randn() {
    var u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function simulate() {
    var dt = T / STEPS, drift = (MU - 0.5 * SIGMA * SIGMA) * dt, vol = SIGMA * Math.sqrt(dt);
    paths = [];
    for (var p = 0; p < N_PATHS; p++) {
      var x = 0, path = [0];                     // log-price relative to S0
      for (var i = 0; i < STEPS; i++) { x += drift + vol * randn(); path.push(x); }
      paths.push(path);
    }
  }

  function rgb() {
    return getComputedStyle(document.documentElement).getPropertyValue("--path").trim() || "21, 94, 75";
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    var narrow = W < 680;
    var x0 = narrow ? W * 0.1 : W * 0.42, x1 = W - (narrow ? 12 : 64);
    var y0 = H * 0.54, scale = H * (narrow ? 0.4 : 0.48);
    var color = rgb();
    var upto = Math.max(1, Math.floor(progress * STEPS));
    var baseAlpha = narrow ? 0.09 : 0.18;

    function px(i) { return x0 + (x1 - x0) * (i / STEPS); }
    function py(v) { return y0 - v * scale; }

    // individual sample paths
    ctx.lineWidth = 1;
    for (var p = 0; p < paths.length; p++) {
      var path = paths[p];
      ctx.strokeStyle = "rgba(" + color + "," + baseAlpha + ")";
      ctx.beginPath();
      ctx.moveTo(px(0), py(path[0]));
      for (var i = 1; i <= upto; i++) ctx.lineTo(px(i), py(path[i]));
      ctx.stroke();
    }

    // expected log-price (drift line)
    var dt = T / STEPS, d = (MU - 0.5 * SIGMA * SIGMA) * dt;
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = "rgba(" + color + "," + (baseAlpha * 2.6) + ")";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(px(0), py(0));
    ctx.lineTo(px(upto), py(d * upto));
    ctx.stroke();
    ctx.setLineDash([]);

    // terminal distribution histogram, once paths finish
    if (progress >= 1 && !narrow) {
      var bins = 30, lo = -1.2, hi = 1.2, counts = new Array(bins).fill(0), max = 0;
      paths.forEach(function (path) {
        var b = Math.floor((path[STEPS] - lo) / (hi - lo) * bins);
        if (b >= 0 && b < bins) { counts[b]++; if (counts[b] > max) max = counts[b]; }
      });
      var bh = ((hi - lo) / bins) * scale;
      ctx.fillStyle = "rgba(" + color + "," + (baseAlpha * 1.4) + ")";
      for (var k = 0; k < bins; k++) {
        if (!counts[k]) continue;
        var w = (counts[k] / max) * 34;
        var yTop = py(lo + (k + 1) * (hi - lo) / bins);
        ctx.fillRect(x1 + 6, yTop + 1, w, bh - 2);
      }
    }
  }

  function animate(start) {
    var duration = 2600;
    function frame(now) {
      if (!start) start = now;
      var t = Math.min(1, (now - start) / duration);
      progress = 1 - Math.pow(1 - t, 3); // ease-out
      if (t >= 1) progress = 1;
      draw();
      if (t < 1) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }

  simulate();
  resize();
  if (reduceMotion) { progress = 1; draw(); } else { animate(); }

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resize(); draw(); }, 120);
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);

  // Click the hero background to resample the paths
  document.querySelector(".hero").addEventListener("click", function (e) {
    if (e.target.closest("a, button")) return;
    if (raf) cancelAnimationFrame(raf);
    simulate();
    if (reduceMotion) { progress = 1; draw(); } else { progress = 0; animate(); }
  });
})();
