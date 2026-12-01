/*
  Dipole magnetosphere figure.
  Field lines of a magnetic dipole satisfy r = L sin^2(theta), where theta is the
  colatitude and L is the equatorial crossing distance in planetary radii.
  Trapped charged particles bounce between mirror points along each line;
  their bounce period grows roughly linearly with L.
*/
(function () {
  "use strict";

  var canvas = document.getElementById("field");
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext("2d");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var SHELLS = [1.45, 1.9, 2.5, 3.3, 4.3, 5.6, 7.3, 9.5];
  var TILT = -0.19;           // dipole tilt in radians (about 11 degrees)
  var STOPS = [               // pink -> violet -> blue
    [255, 95, 168],
    [176, 112, 255],
    [111, 141, 255]
  ];

  var W, H, R, cx, cy, dpr;
  var particles = [];

  function colorAt(t) {
    var seg = t < 0.5 ? 0 : 1;
    var local = seg === 0 ? t / 0.5 : (t - 0.5) / 0.5;
    var a = STOPS[seg], b = STOPS[seg + 1];
    return [
      Math.round(a[0] + (b[0] - a[0]) * local),
      Math.round(a[1] + (b[1] - a[1]) * local),
      Math.round(a[2] + (b[2] - a[2]) * local)
    ];
  }

  function rgba(c, a) {
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  }

  // Point on field line L at colatitude theta, side = +1 (right) or -1 (left)
  function point(L, theta, side) {
    var s = Math.sin(theta);
    var r = L * s * s * R;
    var x = side * r * s;
    var y = -r * Math.cos(theta);
    var ct = Math.cos(TILT), st = Math.sin(TILT);
    return [cx + x * ct - y * st, cy + x * st + y * ct];
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W / 13, H / 6.6);
    cx = W * 0.5;
    cy = H * 0.5;
  }

  function seedParticles() {
    particles = [];
    var seed = 7;
    function rand() {               // small deterministic PRNG so the figure is stable
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    SHELLS.forEach(function (L, i) {
      var theta0 = Math.asin(Math.sqrt(1 / L));      // where the line meets the surface
      var maxAmp = Math.PI / 2 - theta0 - 0.04;
      [-1, 1].forEach(function (side) {
        var n = i < 2 ? 1 : 2;
        for (var k = 0; k < n; k++) {
          particles.push({
            L: L,
            side: side,
            amp: maxAmp * (0.45 + 0.5 * rand()),     // sets the mirror latitude
            omega: 1.9 / L,                          // bounce period ~ L
            phase: rand() * Math.PI * 2,
            color: colorAt(i / (SHELLS.length - 1)),
            trail: []
          });
        }
      });
    });
  }

  function drawLines() {
    ctx.lineWidth = 1;
    SHELLS.forEach(function (L, i) {
      var theta0 = Math.asin(Math.sqrt(1 / L));
      var c = colorAt(i / (SHELLS.length - 1));
      ctx.strokeStyle = rgba(c, 0.32);
      [-1, 1].forEach(function (side) {
        ctx.beginPath();
        var steps = 180;
        for (var j = 0; j <= steps; j++) {
          var th = theta0 + (Math.PI - 2 * theta0) * (j / steps);
          var p = point(L, th, side);
          if (j === 0) ctx.moveTo(p[0], p[1]);
          else ctx.lineTo(p[0], p[1]);
        }
        ctx.stroke();
      });
    });
  }

  function drawBody() {
    var g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
    g.addColorStop(0, "#1a1622");
    g.addColorStop(1, "#050407");
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(236,232,244,0.55)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // magnetic axis
    var ct = Math.cos(TILT), st = Math.sin(TILT);
    var len = R * 1.55;
    ctx.setLineDash([2, 5]);
    ctx.strokeStyle = "rgba(152,147,168,0.6)";
    ctx.beginPath();
    ctx.moveTo(cx + len * st, cy - len * ct);
    ctx.lineTo(cx - len * st, cy + len * ct);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawParticles(t) {
    ctx.globalCompositeOperation = "lighter";
    particles.forEach(function (p) {
      var theta = Math.PI / 2 + p.amp * Math.sin(p.omega * t + p.phase);
      var pos = point(p.L, theta, p.side);
      p.trail.push(pos);
      if (p.trail.length > 22) p.trail.shift();

      for (var k = 1; k < p.trail.length; k++) {
        var a = (k / p.trail.length) * 0.55;
        ctx.strokeStyle = rgba(p.color, a);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.trail[k - 1][0], p.trail[k - 1][1]);
        ctx.lineTo(p.trail[k][0], p.trail[k][1]);
        ctx.stroke();
      }

      var glow = ctx.createRadialGradient(pos[0], pos[1], 0, pos[0], pos[1], 9);
      glow.addColorStop(0, rgba([255, 240, 250], 0.95));
      glow.addColorStop(0.25, rgba(p.color, 0.7));
      glow.addColorStop(1, rgba(p.color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(pos[0], pos[1], 9, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalCompositeOperation = "source-over";
  }

  function frame(t) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    drawLines();
    drawBody();
    drawParticles(t);
  }

  var start = null;
  var running = true;

  function loop(now) {
    if (start === null) start = now;
    if (running) frame((now - start) / 1000);
    requestAnimationFrame(loop);
  }

  function init() {
    resize();
    seedParticles();
    if (reduceMotion) {
      // Static figure: advance once so each particle has a short trail
      for (var i = 0; i < 22; i++) frame(4 + i * 0.03);
    } else {
      requestAnimationFrame(loop);
    }
  }

  // Pause when the figure scrolls out of view
  if ("IntersectionObserver" in window && !reduceMotion) {
    new IntersectionObserver(function (entries) {
      running = entries[0].isIntersecting;
    }).observe(canvas);
  }

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resize();
      particles.forEach(function (p) { p.trail = []; });
      if (reduceMotion) for (var i = 0; i < 22; i++) frame(4 + i * 0.03);
    }, 120);
  });

  init();
})();
