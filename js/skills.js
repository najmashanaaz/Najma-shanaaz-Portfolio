/* ==========================================================================
   Skills Section Logic
   - IntersectionObserver reveal + viewport-gated spring dodge physics
   - Repels logo tiles from mouse/touch pointer, clamps inside box,
     handles tile-to-tile soft collisions, corner hops, and startle sparkles
   - Respects prefers-reduced-motion and pauses when off-screen or hidden
   ========================================================================== */

(function () {
  "use strict";

  var REPULSE_RADIUS_MOUSE = 90;
  var REPULSE_RADIUS_TOUCH = 70;
  var SPRING_STIFFNESS = 0.06;
  var DAMPING = 0.82;
  var MAX_SPEED = 24;
  var BOX_PADDING = 8;
  var SPARKLE_COOLDOWN_MS = 600;
  var MAX_SPARKLES = 24;
  var HOP_COOLDOWN_MS = 550;

  var box = null;
  var sparklesLayer = null;
  var tiles = [];

  var isInView = false;
  var isPointerInside = false;
  var pointerX = 0;
  var pointerY = 0;
  var pointerRadius = REPULSE_RADIUS_MOUSE;
  var pointerFocusedTile = null;

  var boxRect = null;
  var rafId = 0;
  var activeSparkles = 0;
  var scrollTimer = 0;
  var touchDownInfo = null;

  function isReducedMotion() {
    if (
      window.Portfolio &&
      typeof window.Portfolio.prefersReducedMotion === "function"
    ) {
      return window.Portfolio.prefersReducedMotion();
    }
    return Boolean(
      window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  /* ------------------------------------------------------------------------
     Layout Cache (updated only on init, resize, throttled scroll, pointerenter)
     ------------------------------------------------------------------------ */

  function measureLayout() {
    if (!box) {
      return;
    }

    var rect = box.getBoundingClientRect();
    boxRect = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height
    };

    for (var i = 0; i < tiles.length; i += 1) {
      var t = tiles[i];
      var tr = t.el.getBoundingClientRect();
      // Subtract current live offset so home position stays true even mid-dodge
      t.homeX = tr.left - rect.left + tr.width * 0.5 - t.x;
      t.homeY = tr.top - rect.top + tr.height * 0.5 - t.y;
      t.halfW = tr.width * 0.5;
      t.halfH = tr.height * 0.5;
    }
  }

  /* ------------------------------------------------------------------------
     Startle Sparkles
     ------------------------------------------------------------------------ */

  function emitSparkles(tile) {
    if (!sparklesLayer || activeSparkles >= MAX_SPARKLES) {
      return;
    }

    var count = 3 + Math.floor(Math.random() * 2); // 3-4 dots
    var cx = tile.homeX + tile.x;
    var cy = tile.homeY + tile.y;

    for (var i = 0; i < count; i += 1) {
      if (activeSparkles >= MAX_SPARKLES) {
        break;
      }
      activeSparkles += 1;

      var dot = document.createElement("span");
      dot.className = "skills-sparkle";
      var size = 4 + Math.random() * 2;
      dot.style.width = size.toFixed(1) + "px";
      dot.style.height = size.toFixed(1) + "px";

      var angle = Math.random() * Math.PI * 2;
      var dist = 16 + Math.random() * 24;
      var sx = cx + (Math.random() - 0.5) * 14;
      var sy = cy + (Math.random() - 0.5) * 14;
      var ex = sx + Math.cos(angle) * dist;
      var ey = sy + Math.sin(angle) * dist;

      sparklesLayer.appendChild(dot);

      var anim = dot.animate(
        [
          {
            transform: "translate3d(" + sx.toFixed(1) + "px, " + sy.toFixed(1) + "px, 0) scale(1)",
            opacity: 0.95
          },
          {
            transform: "translate3d(" + ex.toFixed(1) + "px, " + ey.toFixed(1) + "px, 0) scale(0.2)",
            opacity: 0
          }
        ],
        {
          duration: 480 + Math.random() * 100,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards"
        }
      );

      (function (el) {
        anim.onfinish = function () {
          if (el.parentNode) {
            el.parentNode.removeChild(el);
          }
          activeSparkles = Math.max(0, activeSparkles - 1);
        };
      })(dot);
    }
  }

  /* ------------------------------------------------------------------------
     Physics Loop
     ------------------------------------------------------------------------ */

  function startLoop() {
    if (rafId || document.hidden || !isInView) {
      return;
    }
    rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function tick() {
    rafId = 0;
    if (document.hidden || !isInView || !boxRect) {
      return;
    }

    var now = performance.now();
    var anyMoving = false;
    var localPX = pointerX - boxRect.left;
    var localPY = pointerY - boxRect.top;

    // 1. Repulsion + Spring + Damping
    for (var i = 0; i < tiles.length; i += 1) {
      var t = tiles[i];

      // Never dodge the currently keyboard-focused tile
      if (t.el === pointerFocusedTile) {
        t.x = 0;
        t.y = 0;
        t.vx = 0;
        t.vy = 0;
        t.hop = 0;
        continue;
      }

      var fx = -t.x * SPRING_STIFFNESS;
      var fy = -t.y * SPRING_STIFFNESS;

      if (isPointerInside) {
        var cx = t.homeX + t.x;
        var cy = t.homeY + t.y;
        var dx = cx - localPX;
        var dy = cy - localPY;
        var dist = Math.hypot(dx, dy);

        if (dist < pointerRadius) {
          if (!t.inZone && now - t.lastSparkle > SPARKLE_COOLDOWN_MS) {
            t.lastSparkle = now;
            emitSparkles(t);
          }
          t.inZone = true;

          if (dist < 0.01) {
            var randAngle = (i * 1.7) % (Math.PI * 2);
            dx = Math.cos(randAngle);
            dy = Math.sin(randAngle);
            dist = 1;
          }

          var factor = 1 - dist / pointerRadius;
          var push = factor * factor * 24 + factor * 5;
          fx += (dx / dist) * push;
          fy += (dy / dist) * push;
        } else {
          t.inZone = false;
        }
      } else {
        t.inZone = false;
      }

      t.vx = (t.vx + fx) * DAMPING;
      t.vy = (t.vy + fy) * DAMPING;

      var speed = Math.hypot(t.vx, t.vy);
      if (speed > MAX_SPEED) {
        var scale = MAX_SPEED / speed;
        t.vx *= scale;
        t.vy *= scale;
      }

      t.x += t.vx;
      t.y += t.vy;
    }

    // 2. Light tile-to-tile collision so tiles never overlap
    for (var a = 0; a < tiles.length; a += 1) {
      var ta = tiles[a];
      for (var b = a + 1; b < tiles.length; b += 1) {
        var tb = tiles[b];
        var ax = ta.homeX + ta.x;
        var ay = ta.homeY + ta.y;
        var bx = tb.homeX + tb.x;
        var by = tb.homeY + tb.y;
        var cdx = bx - ax;
        var cdy = by - ay;
        var cdist = Math.hypot(cdx, cdy);
        var minDist = (ta.halfW + tb.halfW) * 0.96;

        if (cdist > 0.01 && cdist < minDist) {
          var overlap = (minDist - cdist) * 0.35;
          var nx = cdx / cdist;
          var ny = cdy / cdist;
          if (ta.el !== pointerFocusedTile) {
            ta.x -= nx * overlap;
            ta.y -= ny * overlap;
            ta.vx -= nx * 0.6;
            ta.vy -= ny * 0.6;
          }
          if (tb.el !== pointerFocusedTile) {
            tb.x += nx * overlap;
            tb.y += ny * overlap;
            tb.vx += nx * 0.6;
            tb.vy += ny * 0.6;
          }
        }
      }
    }

    // 3. Clamp inside box + corner hop + apply transforms
    for (var k = 0; k < tiles.length; k += 1) {
      var tk = tiles[k];
      if (tk.el === pointerFocusedTile) {
        tk.el.style.transform = "translate3d(0, 0, 0)";
        tk.el.style.setProperty("--tile-glow", "0");
        continue;
      }

      var minX = BOX_PADDING + tk.halfW - tk.homeX;
      var maxX = boxRect.width - BOX_PADDING - tk.halfW - tk.homeX;
      var minY = BOX_PADDING + tk.halfH - tk.homeY;
      var maxY = boxRect.height - BOX_PADDING - tk.halfH - tk.homeY;

      var hitEdge = false;
      if (tk.x < minX) {
        tk.x = minX;
        tk.vx = Math.abs(tk.vx) * 0.45;
        hitEdge = true;
      } else if (tk.x > maxX) {
        tk.x = maxX;
        tk.vx = -Math.abs(tk.vx) * 0.45;
        hitEdge = true;
      }

      if (tk.y < minY) {
        tk.y = minY;
        tk.vy = Math.abs(tk.vy) * 0.45;
        hitEdge = true;
      } else if (tk.y > maxY) {
        tk.y = maxY;
        tk.vy = -Math.abs(tk.vy) * 0.45;
        hitEdge = true;
      }

      // Playful hop & slide when cornered and pushed
      if (hitEdge && tk.inZone && now - tk.lastHop > HOP_COOLDOWN_MS) {
        tk.lastHop = now;
        tk.hop = 1;
        // Nudge sideways along the perpendicular free direction
        var sideDir = tk.homeX + tk.x < localPX ? -1 : 1;
        tk.vx += sideDir * 5.5;
      }

      var hopY = 0;
      var hopStretch = 0;
      if (tk.hop > 0.01) {
        hopY = -16 * Math.sin(tk.hop * Math.PI);
        hopStretch = Math.sin(tk.hop * Math.PI) * 0.08;
        tk.hop = Math.max(0, tk.hop - 0.085);
      }

      var spd = Math.hypot(tk.vx, tk.vy);
      var angle = clamp(tk.vx * 1.15, -12, 12);
      var squash = Math.min(0.06, spd * 0.004);
      var sx = 1 - squash - hopStretch * 0.5;
      var sy = 1 + squash * 0.5 + hopStretch;

      var settled =
        !tk.inZone &&
        tk.hop <= 0.01 &&
        Math.abs(tk.x) < 0.12 &&
        Math.abs(tk.y) < 0.12 &&
        Math.abs(tk.vx) < 0.05 &&
        Math.abs(tk.vy) < 0.05;

      if (settled) {
        tk.x = 0;
        tk.y = 0;
        tk.vx = 0;
        tk.vy = 0;
        tk.hop = 0;
        tk.el.style.transform = "translate3d(0, 0, 0)";
        tk.el.style.setProperty("--tile-glow", "0");
      } else {
        anyMoving = true;
        tk.el.style.transform =
          "translate3d(" +
          tk.x.toFixed(2) +
          "px, " +
          (tk.y + hopY).toFixed(2) +
          "px, 0) rotate(" +
          angle.toFixed(2) +
          "deg) scale(" +
          sx.toFixed(3) +
          ", " +
          sy.toFixed(3) +
          ")";
        tk.el.style.setProperty("--tile-glow", Math.min(1, spd / 11).toFixed(2));
      }
    }

    if (anyMoving || isPointerInside) {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  /* ------------------------------------------------------------------------
     Pointer, Touch, Focus & Lifecycle Events
     ------------------------------------------------------------------------ */

  function bindPhysicsEvents() {
    box.addEventListener("pointerenter", function (event) {
      measureLayout();
      isPointerInside = true;
      pointerRadius =
        event.pointerType === "touch" ? REPULSE_RADIUS_TOUCH : REPULSE_RADIUS_MOUSE;
      pointerX = event.clientX;
      pointerY = event.clientY;
      startLoop();
    });

    box.addEventListener("pointermove", function (event) {
      if (!boxRect) {
        measureLayout();
      }
      isPointerInside = true;
      pointerRadius =
        event.pointerType === "touch" ? REPULSE_RADIUS_TOUCH : REPULSE_RADIUS_MOUSE;
      pointerX = event.clientX;
      pointerY = event.clientY;
      startLoop();
    });

    box.addEventListener("pointerleave", function () {
      isPointerInside = false;
      startLoop();
    });

    box.addEventListener(
      "touchstart",
      function (event) {
        if (!event.touches || event.touches.length === 0) {
          return;
        }
        measureLayout();
        var touch = event.touches[0];
        isPointerInside = true;
        pointerRadius = REPULSE_RADIUS_TOUCH;
        pointerX = touch.clientX;
        pointerY = touch.clientY;
        touchDownInfo = {
          x: touch.clientX,
          y: touch.clientY,
          time: performance.now()
        };
        startLoop();
      },
      { passive: true }
    );

    box.addEventListener(
      "touchend",
      function (event) {
        isPointerInside = false;
        if (touchDownInfo && event.changedTouches && event.changedTouches.length > 0) {
          var touch = event.changedTouches[0];
          var dt = performance.now() - touchDownInfo.time;
          var moveDist = Math.hypot(
            touch.clientX - touchDownInfo.x,
            touch.clientY - touchDownInfo.y
          );
          // Quick tap: hop tapped tile & gently scatter nearby tiles
          if (dt < 260 && moveDist < 12 && boxRect) {
            var lx = touch.clientX - boxRect.left;
            var ly = touch.clientY - boxRect.top;
            for (var i = 0; i < tiles.length; i += 1) {
              var t = tiles[i];
              var dx = t.homeX + t.x - lx;
              var dy = t.homeY + t.y - ly;
              var d = Math.hypot(dx, dy);
              if (d < 46) {
                t.hop = 1;
                t.vx += (Math.random() - 0.5) * 8;
                t.vy -= 5;
                emitSparkles(t);
              } else if (d < 115 && d > 0.1) {
                var push = (1 - d / 115) * 7;
                t.vx += (dx / d) * push;
                t.vy += (dy / d) * push;
              }
            }
          }
        }
        touchDownInfo = null;
        startLoop();
      },
      { passive: true }
    );

    // Keyboard focus must NOT dodge the tile; clear focus flag on blur
    box.addEventListener("focusin", function (event) {
      var tile = event.target.closest ? event.target.closest(".skills-tile") : null;
      if (tile) {
        pointerFocusedTile = tile;
      }
    });

    box.addEventListener("focusout", function () {
      pointerFocusedTile = null;
      startLoop();
    });

    window.addEventListener(
      "resize",
      function () {
        measureLayout();
      },
      { passive: true }
    );

    window.addEventListener(
      "scroll",
      function () {
        if (scrollTimer) {
          return;
        }
        scrollTimer = window.setTimeout(function () {
          scrollTimer = 0;
          if (isInView) {
            measureLayout();
          }
        }, 100);
      },
      { passive: true }
    );

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        stopLoop();
      } else if (isInView) {
        measureLayout();
        startLoop();
      }
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        measureLayout();
      });
    }
  }

  function init() {
    var section = document.getElementById("skills");
    if (!section) {
      return;
    }

    box = section.querySelector(".skills-box");
    sparklesLayer = section.querySelector(".skills-sparkles");
    if (!box) {
      return;
    }

    var tileEls = Array.prototype.slice.call(box.querySelectorAll(".skills-tile"));
    tiles = tileEls.map(function (el) {
      return {
        el: el,
        homeX: 0,
        homeY: 0,
        halfW: 32,
        halfH: 32,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        hop: 0,
        inZone: false,
        lastSparkle: 0,
        lastHop: 0
      };
    });

    if (isReducedMotion()) {
      box.classList.add("is-visible");
      return;
    }

    if (!("IntersectionObserver" in window)) {
      box.classList.add("is-visible", "is-physics-ready");
      isInView = true;
      measureLayout();
      bindPhysicsEvents();
      return;
    }

    var revealed = false;
    var observer = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i += 1) {
          var entry = entries[i];
          if (entry.isIntersecting) {
            isInView = true;
            if (!revealed) {
              revealed = true;
              box.classList.add("is-visible");
              // Allow initial staggered pop-in (~760ms) before handing transforms to rAF
              window.setTimeout(function () {
                box.classList.add("is-physics-ready");
                measureLayout();
              }, 850);
            } else {
              measureLayout();
              startLoop();
            }
          } else {
            isInView = false;
            isPointerInside = false;
            stopLoop();
          }
        }
      },
      {
        root: null,
        threshold: 0.12,
        rootMargin: "0px 0px -4% 0px"
      }
    );

    observer.observe(box);
    bindPhysicsEvents();
  }

  window.PortfolioSkills = {
    init: init
  };
})();
