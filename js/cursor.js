/* ==========================================================================
   Sparkly Star Cursor, Sparkle Trail & Leaf-Dust Click Burst
   - Custom star cursor enabled only on (hover: hover) and (pointer: fine)
   - Delegated pointerdown burst works on both desktop and touch devices
   - Uses transform & opacity only via Web Animations API + single rAF loop
   ========================================================================== */

(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var INTERACTIVE_SELECTOR =
    'a, button, [role="button"], label, .theme-toggle, .navbar__link, .hero__btn, .hero__social, .music-toggle, .work-card, .edu-card, .skills-tile';

  var MAX_SPARKLES = 30;
  var MAX_BURST_PARTICLES = 80;
  var TRAIL_THROTTLE_MS = 46;
  var LERP_FACTOR = 0.25;

  var LEAF_COLORS_DARK = ["#1d6459", "#2f8f7a", "#5fbfa5"];
  var LEAF_COLORS_LIGHT = ["#6f9a3a", "#9bbf4a", "#e0b04a"];

  var cursorEl = null;
  var effectsEl = null;

  var isFine = false;
  var isVisible = false;
  var targetX = -100;
  var targetY = -100;
  var currentX = -100;
  var currentY = -100;
  var cursorRafId = 0;

  var lastTrailTime = 0;
  var activeSparkles = 0;
  var activeBurstCount = 0;

  var finePointerQuery = window.matchMedia
    ? window.matchMedia("(hover: hover) and (pointer: fine)")
    : null;
  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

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

  /* ------------------------------------------------------------------------
     SVG Helpers
     ------------------------------------------------------------------------ */

  function createLeafSvg(color) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 14 20");
    svg.setAttribute("fill", "none");

    var body = document.createElementNS(SVG_NS, "path");
    body.setAttribute(
      "d",
      "M7 1 C11 5 13 10 10.5 15.5 C9.2 18 7.8 19 7 19 C6.2 19 4.8 18 3.5 15.5 C1 10 3 5 7 1 Z"
    );
    body.setAttribute("fill", color);

    var vein = document.createElementNS(SVG_NS, "path");
    vein.setAttribute("d", "M7 3 L7 18");
    vein.setAttribute("stroke", "rgba(255, 255, 255, 0.42)");
    vein.setAttribute("stroke-width", "0.9");
    vein.setAttribute("stroke-linecap", "round");

    svg.appendChild(body);
    svg.appendChild(vein);
    return svg;
  }

  function createSparkleStarSvg() {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute(
      "d",
      "M8 1 Q9.2 6.8 15 8 Q9.2 9.2 8 15 Q6.8 9.2 1 8 Q6.8 6.8 8 1 Z"
    );
    path.setAttribute("fill", "currentColor");
    svg.appendChild(path);
    return svg;
  }

  /* ------------------------------------------------------------------------
     Smooth Star Cursor Follow Loop
     ------------------------------------------------------------------------ */

  function showCursor() {
    if (!cursorEl || isVisible) {
      return;
    }
    isVisible = true;
    cursorEl.classList.add("is-visible");
  }

  function hideCursor() {
    if (!cursorEl || !isVisible) {
      return;
    }
    isVisible = false;
    cursorEl.classList.remove("is-visible", "is-hover", "is-pressed");
  }

  function cursorLoop() {
    if (!isFine || document.hidden) {
      cursorRafId = 0;
      return;
    }

    var dx = targetX - currentX;
    var dy = targetY - currentY;

    currentX += dx * LERP_FACTOR;
    currentY += dy * LERP_FACTOR;

    if (cursorEl) {
      cursorEl.style.transform =
        "translate3d(" + currentX.toFixed(2) + "px, " + currentY.toFixed(2) + "px, 0)";
    }

    if (Math.abs(dx) < 0.12 && Math.abs(dy) < 0.12) {
      currentX = targetX;
      currentY = targetY;
      if (cursorEl) {
        cursorEl.style.transform =
          "translate3d(" + currentX.toFixed(2) + "px, " + currentY.toFixed(2) + "px, 0)";
      }
      cursorRafId = 0;
      return;
    }

    cursorRafId = window.requestAnimationFrame(cursorLoop);
  }

  function requestCursorFrame() {
    if (!cursorRafId && isFine && !document.hidden) {
      cursorRafId = window.requestAnimationFrame(cursorLoop);
    }
  }

  /* ------------------------------------------------------------------------
     Sparkle Trail (4-8px, capped at 30 active, transform + opacity only)
     ------------------------------------------------------------------------ */

  function spawnTrailSparkle(x, y) {
    if (!effectsEl || !isFine || isReducedMotion() || activeSparkles >= MAX_SPARKLES) {
      return;
    }

    var now = performance.now();
    if (now - lastTrailTime < TRAIL_THROTTLE_MS) {
      return;
    }
    lastTrailTime = now;

    var size = 4 + Math.random() * 4;
    var isStar = Math.random() > 0.45;
    var el = document.createElement("span");
    el.className = "cursor-sparkle" + (isStar ? "" : " cursor-sparkle--dot");
    el.style.width = size.toFixed(1) + "px";
    el.style.height = size.toFixed(1) + "px";

    if (isStar) {
      el.appendChild(createSparkleStarSvg());
    }

    var startX = x + (Math.random() - 0.5) * 10;
    var startY = y + (Math.random() - 0.5) * 10;
    var driftX = 4 + Math.random() * 10;
    var driftY = 8 + Math.random() * 12;
    var duration = 600 + Math.random() * 300;

    effectsEl.appendChild(el);
    activeSparkles += 1;

    var cleaned = false;
    var cleanup = function () {
      if (cleaned) {
        return;
      }
      cleaned = true;
      activeSparkles = Math.max(0, activeSparkles - 1);
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    };

    if (typeof el.animate === "function") {
      var anim = el.animate(
        [
          {
            opacity: 0.9,
            transform:
              "translate3d(" + startX.toFixed(1) + "px, " + startY.toFixed(1) + "px, 0) scale(1)"
          },
          {
            opacity: 0,
            transform:
              "translate3d(" +
              (startX + driftX).toFixed(1) +
              "px, " +
              (startY + driftY).toFixed(1) +
              "px, 0) scale(0.2)"
          }
        ],
        { duration: duration, easing: "ease-out", fill: "forwards" }
      );
      anim.onfinish = cleanup;
    }
    window.setTimeout(cleanup, duration + 60);
  }

  /* ------------------------------------------------------------------------
     Leaf-Dust Burst on Click (works on both desktop & touch)
     ------------------------------------------------------------------------ */

  function spawnExpandingRing(x, y) {
    if (!effectsEl || isReducedMotion() || typeof HTMLElement.prototype.animate !== "function") {
      return;
    }

    var ring = document.createElement("span");
    ring.className = "burst-ring";
    ring.style.transform = "translate3d(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px, 0) scale(0.6)";
    effectsEl.appendChild(ring);

    var cleanup = function () {
      if (ring.parentNode) {
        ring.parentNode.removeChild(ring);
      }
    };

    var anim = ring.animate(
      [
        {
          opacity: 0.55,
          transform: "translate3d(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px, 0) scale(0.6)"
        },
        {
          opacity: 0,
          transform: "translate3d(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px, 0) scale(4)"
        }
      ],
      { duration: 400, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
    );
    anim.onfinish = cleanup;
    window.setTimeout(cleanup, 460);
  }

  function spawnBurstParticle(x, y, type, dark) {
    if (!effectsEl || activeBurstCount >= MAX_BURST_PARTICLES) {
      return;
    }

    var el = document.createElement("span");
    el.className = "burst-particle burst-" + type;

    if (type === "leaf") {
      var len = 8 + Math.random() * 6;
      el.style.width = (len * 0.7).toFixed(1) + "px";
      el.style.height = len.toFixed(1) + "px";
      var palette = dark ? LEAF_COLORS_DARK : LEAF_COLORS_LIGHT;
      var color = palette[Math.floor(Math.random() * palette.length)];
      el.appendChild(createLeafSvg(color));
    } else if (type === "star") {
      var starSize = 6 + Math.random() * 4;
      el.style.width = starSize.toFixed(1) + "px";
      el.style.height = starSize.toFixed(1) + "px";
      el.style.color = "var(--burst-sparkle)";
      el.appendChild(createSparkleStarSvg());
    } else {
      var dotSize = 1.6 + Math.random() * 1.6;
      el.style.width = dotSize.toFixed(1) + "px";
      el.style.height = dotSize.toFixed(1) + "px";
      el.style.backgroundColor = "var(--burst-dust)";
    }

    effectsEl.appendChild(el);
    activeBurstCount += 1;

    var cleaned = false;
    var cleanup = function () {
      if (cleaned) {
        return;
      }
      cleaned = true;
      activeBurstCount = Math.max(0, activeBurstCount - 1);
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    };

    var angle = Math.random() * Math.PI * 2;
    var dist = isReducedMotion() ? 18 + Math.random() * 24 : 40 + Math.random() * 70;
    var outX = x + Math.cos(angle) * dist;
    var outY = y + Math.sin(angle) * dist;
    // Slight breeze drift right + gentle downward float
    var endX = outX + (isReducedMotion() ? 4 : 14 + Math.random() * 14);
    var endY = outY + (isReducedMotion() ? 6 : 16 + Math.random() * 22);
    var spin =
      type === "leaf" && !isReducedMotion()
        ? (Math.random() > 0.5 ? 1 : -1) * (90 + Math.random() * 270)
        : 0;
    var duration = isReducedMotion() ? 550 : 900 + Math.random() * 500;

    if (typeof el.animate === "function") {
      var anim = el.animate(
        [
          {
            opacity: 0.95,
            transform: "translate3d(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px, 0) rotate(0deg) scale(0.85)"
          },
          {
            opacity: 0.9,
            offset: 0.38,
            transform:
              "translate3d(" +
              outX.toFixed(1) +
              "px, " +
              outY.toFixed(1) +
              "px, 0) rotate(" +
              (spin * 0.45).toFixed(0) +
              "deg) scale(1)"
          },
          {
            opacity: 0,
            transform:
              "translate3d(" +
              endX.toFixed(1) +
              "px, " +
              endY.toFixed(1) +
              "px, 0) rotate(" +
              spin.toFixed(0) +
              "deg) scale(0.35)"
          }
        ],
        { duration: duration, easing: "cubic-bezier(0.16, 0.84, 0.38, 1)", fill: "forwards" }
      );
      anim.onfinish = cleanup;
    }
    window.setTimeout(cleanup, duration + 80);
  }

  function spawnClickBurst(x, y, isInteractive) {
    var dark = isDarkTheme();

    if (isReducedMotion()) {
      for (var r = 0; r < 6; r += 1) {
        spawnBurstParticle(x, y, "dust", dark);
      }
      return;
    }

    spawnExpandingRing(x, y);

    if (!isInteractive) {
      // Empty space: smaller 6-particle burst
      spawnBurstParticle(x, y, "leaf", dark);
      spawnBurstParticle(x, y, "leaf", dark);
      spawnBurstParticle(x, y, "dust", dark);
      spawnBurstParticle(x, y, "dust", dark);
      spawnBurstParticle(x, y, "dust", dark);
      spawnBurstParticle(x, y, "star", dark);
      return;
    }

    // Full interactive burst: 7 leaves, 7 dust specks, 2-3 sparkles (16-17 total)
    var i;
    for (i = 0; i < 7; i += 1) {
      spawnBurstParticle(x, y, "leaf", dark);
    }
    for (i = 0; i < 7; i += 1) {
      spawnBurstParticle(x, y, "dust", dark);
    }
    var starCount = Math.random() > 0.5 ? 3 : 2;
    for (i = 0; i < starCount; i += 1) {
      spawnBurstParticle(x, y, "star", dark);
    }
  }

  /* ------------------------------------------------------------------------
     Event Listeners & Initialization
     ------------------------------------------------------------------------ */

  function updateFinePointerMode() {
    isFine = finePointerQuery ? finePointerQuery.matches : !("ontouchstart" in window);
    document.documentElement.classList.toggle("has-custom-cursor", isFine);
    if (!isFine) {
      hideCursor();
    }
  }

  function handleMouseMove(event) {
    if (!isFine) {
      return;
    }

    targetX = event.clientX;
    targetY = event.clientY;

    if (!isVisible) {
      currentX = targetX;
      currentY = targetY;
      showCursor();
    }

    requestCursorFrame();
    spawnTrailSparkle(targetX, targetY);

    if (cursorEl) {
      var target = event.target;
      var interactive =
        target && typeof target.closest === "function"
          ? target.closest(INTERACTIVE_SELECTOR)
          : null;
      cursorEl.classList.toggle("is-hover", Boolean(interactive));
    }
  }

  function handlePointerDown(event) {
    if (event.button && event.button !== 0) {
      return;
    }

    if (isFine && cursorEl) {
      cursorEl.classList.add("is-pressed");
    }

    var target = event.target;
    var interactive =
      target && typeof target.closest === "function"
        ? target.closest(INTERACTIVE_SELECTOR)
        : null;

    spawnClickBurst(event.clientX, event.clientY, Boolean(interactive));
  }

  function handlePointerUp() {
    if (cursorEl) {
      cursorEl.classList.remove("is-pressed");
    }
  }

  function init() {
    cursorEl = document.getElementById("star-cursor");
    effectsEl = document.getElementById("cursor-effects");

    updateFinePointerMode();

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", hideCursor);
    window.addEventListener("blur", hideCursor);
    document.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointerup", handlePointerUp, { passive: true });
    window.addEventListener("pointercancel", handlePointerUp, { passive: true });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden && cursorRafId) {
        window.cancelAnimationFrame(cursorRafId);
        cursorRafId = 0;
      }
    });

    if (finePointerQuery) {
      if (typeof finePointerQuery.addEventListener === "function") {
        finePointerQuery.addEventListener("change", updateFinePointerMode);
      } else if (typeof finePointerQuery.addListener === "function") {
        finePointerQuery.addListener(updateFinePointerMode);
      }
    }
  }

  window.PortfolioCursor = {
    init: init
  };
})();
