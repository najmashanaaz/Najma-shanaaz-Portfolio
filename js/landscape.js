/* ==========================================================================
   End-of-Page Grassland Landscape Controller
   - Scroll-linked reveal (IntersectionObserver + scroll progress: +40px -> 0, opacity 0 -> 1)
   - Seeded lush curved grass tuft clumps (18 mobile / 28 desktop) + base flowers
   - Traveling wind wave delays & 12-20s soft --wind gusts
   - 10 floating particles (golden pollen in light, fireflies in dark)
   - Multi-depth mouse parallax (4-11px) disabled on touch & reduced motion
   ========================================================================== */

(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var XLINK_NS = "http://www.w3.org/1999/xlink";
  var GRASS_SEED = 0x7e4c21;
  var PARTICLE_SEED = 0x3b9a12;
  var MOBILE_BREAKPOINT = 768;
  var LEAF_SYMBOLS = ["#leaf-curve-l", "#leaf-curve-r", "#leaf-curve-m"];

  var footerEl = null;
  var landscapeEl = null;
  var revealEl = null;
  var quoteEl = null;
  var particlesEl = null;
  var parallaxNodes = [];

  var lastIsMobile = null;
  var isFooterInView = false;
  var revealRafId = 0;
  var gustTimer = 0;
  var gustResetTimer = 0;

  var parallaxRafId = 0;
  var targetNormX = 0;
  var targetNormY = 0;
  var currentNormX = 0;
  var currentNormY = 0;
  var viewportW = 0;
  var viewportH = 0;

  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  var finePointerQuery = window.matchMedia
    ? window.matchMedia("(hover: hover) and (pointer: fine)")
    : null;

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
     Scroll-Linked Footer Reveal (40px rise + opacity 0 -> 1)
     ------------------------------------------------------------------------ */

  function updateScrollReveal() {
    revealRafId = 0;
    if (!footerEl || !revealEl) {
      return;
    }

    if (isReducedMotion()) {
      revealEl.style.setProperty("--reveal-y", "0px");
      revealEl.style.setProperty("--reveal-opacity", "1");
      return;
    }

    var rect = footerEl.getBoundingClientRect();
    var vh = window.innerHeight || 900;
    if (rect.top < vh && rect.bottom > 0 && quoteEl && !quoteEl.classList.contains("is-visible")) {
      quoteEl.classList.add("is-visible");
    }
    var span = Math.max(120, Math.min(rect.height * 0.72, vh * 0.52));
    var raw = (vh - rect.top) / span;
    var clamped = Math.max(0, Math.min(1, raw));
    var eased = 1 - Math.pow(1 - clamped, 3);

    revealEl.style.setProperty("--reveal-y", ((1 - eased) * 40).toFixed(1) + "px");
    revealEl.style.setProperty("--reveal-opacity", eased.toFixed(3));
  }

  function requestRevealUpdate() {
    if (!revealRafId) {
      revealRafId = window.requestAnimationFrame(updateScrollReveal);
    }
  }

  function setupScrollReveal() {
    if (!footerEl || !revealEl) {
      return;
    }

    if (isReducedMotion() || !("IntersectionObserver" in window)) {
      revealEl.style.setProperty("--reveal-y", "0px");
      revealEl.style.setProperty("--reveal-opacity", "1");
      if (quoteEl) {
        quoteEl.classList.add("is-visible");
      }
      return;
    }

    var quoteShown = false;
    var observer = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i += 1) {
          isFooterInView = entries[i].isIntersecting;
          if (entries[i].isIntersecting && !quoteShown && quoteEl) {
            quoteShown = true;
            quoteEl.classList.add("is-visible");
          }
        }
        requestRevealUpdate();
      },
      { threshold: 0 }
    );

    observer.observe(footerEl);
    window.addEventListener(
      "scroll",
      function () {
        if (isFooterInView) {
          requestRevealUpdate();
        }
      },
      { passive: true }
    );
    updateScrollReveal();
  }

  /* ------------------------------------------------------------------------
     Seeded Lush Curved Grass Tuft Clumps & Base Flowers
     ------------------------------------------------------------------------ */

  function clearGroup(id) {
    var el = document.getElementById(id);
    if (el) {
      el.textContent = "";
    }
    return el;
  }

  function createClump(rand, centerX, baseY, isFront) {
    var group = document.createElementNS(SVG_NS, "g");
    group.setAttribute(
      "class",
      "grass-clump " + (isFront ? "grass-clump--front" : "grass-clump--back")
    );

    // Traveling wind wave delay based on horizontal x position
    var waveDelay = -((centerX / 1440) * 5.6 + rand() * 0.3);
    var swayDur = 5.0 + rand() * 2.8;
    group.style.setProperty("--sway-delay", waveDelay.toFixed(2) + "s");
    group.style.setProperty("--sway-dur", swayDur.toFixed(2) + "s");

    var bladeCount = isFront ? 6 + Math.floor(rand() * 4) : 5 + Math.floor(rand() * 3);
    var scaleFactor = isFront ? 0.88 + rand() * 0.28 : 0.65 + rand() * 0.22;

    for (var b = 0; b < bladeCount; b += 1) {
      var t = bladeCount > 1 ? b / (bladeCount - 1) - 0.5 : 0;
      var symbolId =
        t < -0.15
          ? LEAF_SYMBOLS[0]
          : t > 0.15
            ? LEAF_SYMBOLS[1]
            : LEAF_SYMBOLS[2];

      var bladeW = (18 + rand() * 12) * scaleFactor;
      var bladeH = Math.min(88, (44 + rand() * 40) * scaleFactor);
      var bx = centerX + t * 24 * scaleFactor - bladeW * 0.5 + (rand() - 0.5) * 4;
      var by = baseY - bladeH;

      var shadeRoll = rand();
      var shadeCls = isFront
        ? shadeRoll > 0.62
          ? "grass-leaf--2"
          : shadeRoll > 0.25
            ? "grass-leaf--1"
            : "grass-leaf--3"
        : shadeRoll > 0.45
          ? "grass-leaf--3"
          : "grass-leaf--2";

      var use = document.createElementNS(SVG_NS, "use");
      use.setAttribute("href", symbolId);
      use.setAttributeNS(XLINK_NS, "xlink:href", symbolId);
      use.setAttribute("x", bx.toFixed(1));
      use.setAttribute("y", by.toFixed(1));
      use.setAttribute("width", bladeW.toFixed(1));
      use.setAttribute("height", bladeH.toFixed(1));
      use.setAttribute("class", shadeCls);

      group.appendChild(use);
    }

    return group;
  }

  function buildGrass() {
    var isMobile = window.innerWidth < MOBILE_BREAKPOINT;
    if (lastIsMobile === isMobile) {
      return;
    }
    lastIsMobile = isMobile;

    var rowBack = clearGroup("grass-row-back");
    var rowFront = clearGroup("grass-row-front");
    var flowerGroup = clearGroup("grass-flowers");

    if (!rowBack || !rowFront || !flowerGroup) {
      return;
    }

    var rand = createRng(GRASS_SEED);
    var totalClumps = isMobile ? 18 : 28;
    var backCount = Math.round(totalClumps * 0.44);
    var frontCount = totalClumps - backCount;

    var clumpPositions = [];

    // Back row: smaller clumps along mid-foreground edge
    for (var i = 0; i < backCount; i += 1) {
      var bx = ((i + 0.15 + rand() * 0.7) / backCount) * 1440;
      var by = 136 + rand() * 10;
      rowBack.appendChild(createClump(rand, bx, by, false));
    }

    // Front row: larger clumps, some overlapping & cropped by bottom edge (150-164)
    for (var j = 0; j < frontCount; j += 1) {
      var fx = ((j + 0.1 + rand() * 0.8) / frontCount) * 1440;
      var fy = 148 + rand() * 16;
      rowFront.appendChild(createClump(rand, fx, fy, true));
      clumpPositions.push({ x: fx, y: Math.min(144, fy - 6) });
    }

    // 10-16 tiny pale-blue flowers nestled at the base of clumps
    var flowerCount = isMobile ? 10 : 15;
    for (var f = 0; f < flowerCount; f += 1) {
      var anchor = clumpPositions[Math.floor((f / flowerCount) * clumpPositions.length)];
      var flowerX = anchor.x + (rand() - 0.5) * 26;
      var flowerY = Math.min(142, anchor.y - 4 + (rand() - 0.5) * 8);
      var fSize = 8 + rand() * 4.5;

      var flower = document.createElementNS(SVG_NS, "use");
      flower.setAttribute("href", "#meadow-flower");
      flower.setAttributeNS(XLINK_NS, "xlink:href", "#meadow-flower");
      flower.setAttribute("x", flowerX.toFixed(1));
      flower.setAttribute("y", flowerY.toFixed(1));
      flower.setAttribute("width", fSize.toFixed(1));
      flower.setAttribute("height", fSize.toFixed(1));
      flower.setAttribute("class", "meadow-flower");
      flowerGroup.appendChild(flower);
    }
  }

  /* ------------------------------------------------------------------------
     Floating Particles (Max 10: Golden Pollen in Light, Fireflies in Dark)
     ------------------------------------------------------------------------ */

  function buildParticles() {
    if (!particlesEl) {
      return;
    }
    particlesEl.textContent = "";

    var rand = createRng(PARTICLE_SEED);
    for (var i = 0; i < 10; i += 1) {
      var isLightParticle = i < 5;
      var span = document.createElement("span");

      span.className =
        "landscape-particle " +
        (isLightParticle ? "landscape-particle--light" : "landscape-particle--dark");

      var size = isLightParticle ? 3 + rand() * 2.5 : 4 + rand() * 3;
      span.style.width = size.toFixed(1) + "px";
      span.style.height = size.toFixed(1) + "px";
      span.style.left = (8 + rand() * 84).toFixed(1) + "%";
      span.style.bottom = (16 + rand() * 62).toFixed(1) + "%";
      span.style.setProperty("--p-dur", (10 + rand() * 8).toFixed(1) + "s");
      span.style.setProperty("--p-delay", (-rand() * 12).toFixed(1) + "s");
      span.style.setProperty("--p-dx", ((rand() - 0.35) * 40).toFixed(0) + "px");
      span.style.setProperty("--p-dy", (-14 - rand() * 24).toFixed(0) + "px");
      span.style.setProperty("--p-opacity", (0.55 + rand() * 0.35).toFixed(2));

      particlesEl.appendChild(span);
    }
  }

  /* ------------------------------------------------------------------------
     Soft Passing Wind Gust (every 12-20s)
     ------------------------------------------------------------------------ */

  function clearGustTimers() {
    if (gustTimer) {
      window.clearTimeout(gustTimer);
      gustTimer = 0;
    }
    if (gustResetTimer) {
      window.clearTimeout(gustResetTimer);
      gustResetTimer = 0;
    }
  }

  function scheduleGust() {
    clearGustTimers();
    if (!landscapeEl || document.hidden || isReducedMotion()) {
      return;
    }

    var delay = 12000 + Math.random() * 8000;
    gustTimer = window.setTimeout(function () {
      if (!document.hidden && !isReducedMotion()) {
        landscapeEl.style.setProperty("--wind", "1.45");
        gustResetTimer = window.setTimeout(function () {
          if (landscapeEl) {
            landscapeEl.style.setProperty("--wind", "1");
          }
          scheduleGust();
        }, 2800);
      }
    }, delay);
  }

  /* ------------------------------------------------------------------------
     Landscape Layer Mouse Parallax (4-11px)
     ------------------------------------------------------------------------ */

  function resetParallax() {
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

    currentNormX += dx * 0.06;
    currentNormY += dy * 0.06;

    for (var i = 0; i < parallaxNodes.length; i += 1) {
      var item = parallaxNodes[i];
      var moveX = (-currentNormX * item.depth).toFixed(2);
      var moveY = (-currentNormY * item.depth * 0.45).toFixed(2);
      item.el.style.transform = "translate3d(" + moveX + "px, " + moveY + "px, 0)";
    }

    if (Math.abs(dx) < 0.0015 && Math.abs(dy) < 0.0015) {
      parallaxRafId = 0;
      return;
    }

    parallaxRafId = window.requestAnimationFrame(parallaxLoop);
  }

  function handleMouseMove(event) {
    if (!isParallaxAllowed() || !viewportW || !viewportH || !isFooterInView) {
      return;
    }

    targetNormX = (event.clientX / viewportW - 0.5) * 2;
    targetNormY = (event.clientY / viewportH - 0.5) * 2;

    if (!parallaxRafId) {
      parallaxRafId = window.requestAnimationFrame(parallaxLoop);
    }
  }

  /* ------------------------------------------------------------------------
     Visibility & Resize Sync
     ------------------------------------------------------------------------ */

  function syncActivityState() {
    if (!landscapeEl) {
      return;
    }

    if (document.hidden || isReducedMotion()) {
      landscapeEl.classList.toggle("is-paused", document.hidden);
      clearGustTimers();
      landscapeEl.style.setProperty("--wind", "1");
      if (parallaxRafId) {
        window.cancelAnimationFrame(parallaxRafId);
        parallaxRafId = 0;
      }
      if (isReducedMotion()) {
        resetParallax();
        updateScrollReveal();
      }
      return;
    }

    landscapeEl.classList.remove("is-paused");
    scheduleGust();
  }

  function handleResize() {
    viewportW = window.innerWidth;
    viewportH = window.innerHeight;
    buildGrass();
    requestRevealUpdate();
  }

  function init() {
    footerEl = document.getElementById("landscape-footer");
    landscapeEl = document.getElementById("landscape");
    revealEl = document.getElementById("landscape-reveal");
    quoteEl = document.getElementById("landscape-quote");
    particlesEl = document.getElementById("landscape-particles");

    if (!footerEl || !landscapeEl) {
      return;
    }

    viewportW = window.innerWidth;
    viewportH = window.innerHeight;

    var rawNodes = landscapeEl.querySelectorAll("[data-landscape-depth]");
    parallaxNodes = [];
    for (var i = 0; i < rawNodes.length; i += 1) {
      parallaxNodes.push({
        el: rawNodes[i],
        depth: parseFloat(rawNodes[i].getAttribute("data-landscape-depth")) || 6
      });
    }

    buildGrass();
    buildParticles();
    setupScrollReveal();

    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("visibilitychange", syncActivityState);

    if (reducedMotionQuery) {
      var onMotionChange = function () {
        syncActivityState();
      };
      if (typeof reducedMotionQuery.addEventListener === "function") {
        reducedMotionQuery.addEventListener("change", onMotionChange);
      } else if (typeof reducedMotionQuery.addListener === "function") {
        reducedMotionQuery.addListener(onMotionChange);
      }
    }

    syncActivityState();
  }

  window.PortfolioLandscape = {
    init: init
  };
})();
