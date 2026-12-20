/* ==========================================================================
   Animated Sky Controller
   - Seeded canvas starfield (~220 stars) with DPR scaling & visibility pause
   - Periodic shooting stars (15-25s) in dark mode
   - Subtle mouse parallax (5-15px) with lerp, disabled on touch/reduced motion
   ========================================================================== */

(function () {
  "use strict";

  var STAR_COUNT = 220;
  var STAR_SEED = 0x5a4e19;
  var STAR_FRAME_MS = 32; // ~30fps cap keeps mobile canvas work light
  var STAR_TINTS = [
    "255, 255, 255",
    "235, 243, 255",
    "214, 230, 255",
    "194, 218, 255"
  ];

  var canvas = null;
  var ctx = null;
  var shootingLayer = null;
  var parallaxNodes = [];

  var stars = [];
  var viewportW = 0;
  var viewportH = 0;
  var starRafId = 0;
  var lastStarDraw = 0;
  var starPauseTimer = 0;
  var shootingTimer = 0;
  var resizeRafId = 0;

  var parallaxRafId = 0;
  var targetNormX = 0;
  var targetNormY = 0;
  var currentNormX = 0;
  var currentNormY = 0;

  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  var finePointerQuery = window.matchMedia
    ? window.matchMedia("(hover: hover) and (pointer: fine)")
    : null;

  /**
   * Deterministic Mulberry32 PRNG so star positions stay consistent.
   */
  function createRng(seed) {
    var state = seed >>> 0;
    return function () {
      state += 0x6d2b79f5;
      var t = Math.imul(state ^ (state >>> 15), 1 | state);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function isReducedMotion() {
    if (
      window.Portfolio &&
      typeof window.Portfolio.prefersReducedMotion === "function"
    ) {
      return window.Portfolio.prefersReducedMotion();
    }
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function isDarkTheme() {
    return document.documentElement.getAttribute("data-theme") !== "light";
  }

  function isParallaxAllowed() {
    if (isReducedMotion()) {
      return false;
    }
    if (finePointerQuery) {
      return finePointerQuery.matches;
    }
    return !("ontouchstart" in window);
  }

  /* ------------------------------------------------------------------------
     Canvas Starfield
     ------------------------------------------------------------------------ */

  function generateStars() {
    var rand = createRng(STAR_SEED);
    var generated = [];

    for (var i = 0; i < STAR_COUNT; i += 1) {
      var tint = STAR_TINTS[Math.floor(rand() * STAR_TINTS.length)];
      // Bias toward upper 84% of sky; ~10% slightly brighter for natural depth
      var yNorm = Math.pow(rand(), 1.15) * 0.84;
      var isBright = rand() > 0.9;

      generated.push({
        xNorm: rand(),
        yNorm: yNorm,
        size: isBright ? 1.35 + rand() * 0.45 : 0.6 + rand() * 0.95,
        baseAlpha: isBright ? 0.72 + rand() * 0.26 : 0.24 + rand() * 0.54,
        twinkleAmp: 0.14 + rand() * 0.26,
        speed: 0.55 + rand() * 1.65,
        phase: rand() * Math.PI * 2,
        tint: tint
      });
    }

    stars = generated;
  }

  function resizeCanvas() {
    if (!canvas || !ctx) {
      return;
    }

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewportW = window.innerWidth;
    viewportH = window.innerHeight;

    canvas.width = Math.max(1, Math.floor(viewportW * dpr));
    canvas.height = Math.max(1, Math.floor(viewportH * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (isReducedMotion() || !isDarkTheme()) {
      drawStars(0);
    }
  }

  function drawStars(timeSeconds) {
    if (!ctx || !viewportW || !viewportH) {
      return;
    }

    ctx.clearRect(0, 0, viewportW, viewportH);

    var reduced = isReducedMotion();
    for (var i = 0; i < stars.length; i += 1) {
      var s = stars[i];
      var twinkle = reduced
        ? 0
        : Math.sin(timeSeconds * s.speed + s.phase) * s.twinkleAmp;
      var alpha = Math.max(0.08, Math.min(1, s.baseAlpha + twinkle));

      ctx.fillStyle = "rgba(" + s.tint + ", " + alpha.toFixed(2) + ")";
      ctx.fillRect(s.xNorm * viewportW, s.yNorm * viewportH, s.size, s.size);
    }
  }

  function starLoop(timestamp) {
    if (document.hidden || isReducedMotion()) {
      starRafId = 0;
      return;
    }

    if (timestamp - lastStarDraw >= STAR_FRAME_MS) {
      lastStarDraw = timestamp;
      drawStars(timestamp * 0.001);
    }
    starRafId = window.requestAnimationFrame(starLoop);
  }

  function startStarLoop() {
    if (starPauseTimer) {
      window.clearTimeout(starPauseTimer);
      starPauseTimer = 0;
    }

    if (isReducedMotion()) {
      stopStarLoop();
      drawStars(0);
      return;
    }

    if (document.hidden || !isDarkTheme()) {
      return;
    }

    if (!starRafId) {
      starRafId = window.requestAnimationFrame(starLoop);
    }
  }

  function stopStarLoop() {
    if (starRafId) {
      window.cancelAnimationFrame(starRafId);
      starRafId = 0;
    }
  }

  /* ------------------------------------------------------------------------
     Shooting Stars (every 15-25s in dark mode)
     ------------------------------------------------------------------------ */

  function clearShootingTimer() {
    if (shootingTimer) {
      window.clearTimeout(shootingTimer);
      shootingTimer = 0;
    }
  }

  function spawnShootingStar() {
    if (!shootingLayer || document.hidden || isReducedMotion() || !isDarkTheme()) {
      return;
    }

    var wrapper = document.createElement("div");
    wrapper.className = "shooting-star";

    var streak = document.createElement("div");
    streak.className = "shooting-star__streak";

    // Random angle: either downward-right or downward-left
    var goRight = Math.random() > 0.35;
    var angle = goRight
      ? 16 + Math.random() * 20
      : 144 + Math.random() * 20;

    var startX = goRight
      ? 8 + Math.random() * 52
      : 42 + Math.random() * 48;
    var startY = 6 + Math.random() * 34;
    var distance = 240 + Math.random() * 140;

    wrapper.style.left = startX.toFixed(1) + "%";
    wrapper.style.top = startY.toFixed(1) + "%";
    wrapper.style.setProperty("--shoot-angle", angle.toFixed(1) + "deg");
    wrapper.style.setProperty("--shoot-dist", distance.toFixed(0) + "px");

    wrapper.appendChild(streak);
    shootingLayer.appendChild(wrapper);

    var cleanup = function () {
      if (wrapper.parentNode) {
        wrapper.parentNode.removeChild(wrapper);
      }
    };

    streak.addEventListener("animationend", cleanup, { once: true });
    window.setTimeout(cleanup, 1800);
  }

  function scheduleShootingStar() {
    clearShootingTimer();
    if (document.hidden || isReducedMotion() || !isDarkTheme()) {
      return;
    }

    var delay = 15000 + Math.random() * 10000;
    shootingTimer = window.setTimeout(function () {
      spawnShootingStar();
      scheduleShootingStar();
    }, delay);
  }

  /* ------------------------------------------------------------------------
     Subtle Mouse Parallax (5-15px eased with lerp)
     ------------------------------------------------------------------------ */

  function resetParallaxTransforms() {
    currentNormX = 0;
    currentNormY = 0;
    targetNormX = 0;
    targetNormY = 0;

    for (var i = 0; i < parallaxNodes.length; i += 1) {
      parallaxNodes[i].el.style.transform = "";
    }
  }

  function parallaxLoop() {
    if (!isParallaxAllowed() || document.hidden) {
      parallaxRafId = 0;
      return;
    }

    var dx = targetNormX - currentNormX;
    var dy = targetNormY - currentNormY;

    currentNormX += dx * 0.065;
    currentNormY += dy * 0.065;

    for (var i = 0; i < parallaxNodes.length; i += 1) {
      var item = parallaxNodes[i];
      // 14px max horizontal and 9px max vertical at depth 1 (~7.7-14px across layers)
      var moveX = (-currentNormX * 14 * item.depth).toFixed(2);
      var moveY = (-currentNormY * 9 * item.depth).toFixed(2);
      item.el.style.transform = "translate3d(" + moveX + "px, " + moveY + "px, 0)";
    }

    if (Math.abs(dx) < 0.0015 && Math.abs(dy) < 0.0015) {
      parallaxRafId = 0;
      return;
    }

    parallaxRafId = window.requestAnimationFrame(parallaxLoop);
  }

  function handleMouseMove(event) {
    if (!isParallaxAllowed() || !viewportW || !viewportH) {
      return;
    }

    targetNormX = (event.clientX / viewportW - 0.5) * 2;
    targetNormY = (event.clientY / viewportH - 0.5) * 2;

    if (!parallaxRafId) {
      parallaxRafId = window.requestAnimationFrame(parallaxLoop);
    }
  }

  /* ------------------------------------------------------------------------
     Lifecycle & Theme/Visibility Sync
     ------------------------------------------------------------------------ */

  function syncActivityState() {
    if (document.hidden) {
      stopStarLoop();
      clearShootingTimer();
      if (parallaxRafId) {
        window.cancelAnimationFrame(parallaxRafId);
        parallaxRafId = 0;
      }
      return;
    }

    if (isDarkTheme()) {
      startStarLoop();
      scheduleShootingStar();
    } else {
      // Allow stars to keep twinkling smoothly during the 700ms crossfade out
      clearShootingTimer();
      if (starPauseTimer) {
        window.clearTimeout(starPauseTimer);
      }
      starPauseTimer = window.setTimeout(function () {
        if (!isDarkTheme()) {
          stopStarLoop();
        }
      }, 750);
    }
  }

  function handleResize() {
    if (resizeRafId) {
      return;
    }
    resizeRafId = window.requestAnimationFrame(function () {
      resizeRafId = 0;
      resizeCanvas();
    });
  }

  function init() {
    canvas = document.getElementById("sky-stars-canvas");
    shootingLayer = document.getElementById("sky-shooting-layer");

    var rawParallax = document.querySelectorAll("[data-parallax]");
    parallaxNodes = [];
    for (var i = 0; i < rawParallax.length; i += 1) {
      var depth = parseFloat(rawParallax[i].getAttribute("data-parallax")) || 0.5;
      parallaxNodes.push({ el: rawParallax[i], depth: depth });
    }

    if (canvas) {
      ctx = canvas.getContext("2d");
      generateStars();
      resizeCanvas();
    }

    window.addEventListener("resize", handleResize, { passive: true });
    document.addEventListener("visibilitychange", syncActivityState);
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    // Observe data-theme changes on <html> to pause/resume dark-sky loops cleanly
    if (window.MutationObserver) {
      var themeObserver = new MutationObserver(function (mutations) {
        for (var j = 0; j < mutations.length; j += 1) {
          if (mutations[j].attributeName === "data-theme") {
            syncActivityState();
            break;
          }
        }
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"]
      });
    }

    // Respond if reduced motion preference changes dynamically
    if (reducedMotionQuery) {
      var onMotionChange = function () {
        if (isReducedMotion()) {
          stopStarLoop();
          clearShootingTimer();
          resetParallaxTransforms();
          drawStars(0);
        } else {
          syncActivityState();
        }
      };

      if (typeof reducedMotionQuery.addEventListener === "function") {
        reducedMotionQuery.addEventListener("change", onMotionChange);
      } else if (typeof reducedMotionQuery.addListener === "function") {
        reducedMotionQuery.addListener(onMotionChange);
      }
    }

    syncActivityState();
  }

  window.PortfolioSky = {
    init: init
  };
})();
