/* ==========================================================================
   Work Experience Section Logic
   - IntersectionObserver staggered card reveal (runs once)
   - Scroll-driven vertical timeline line draw (scaleY via CSS custom prop)
   - Respects prefers-reduced-motion
   ========================================================================== */

(function () {
  "use strict";

  var timelineEl = null;
  var items = [];
  var rafId = 0;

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

  function revealAll() {
    for (var i = 0; i < items.length; i += 1) {
      items[i].classList.add("is-visible");
    }
    if (timelineEl) {
      timelineEl.style.setProperty("--timeline-progress", "1");
    }
  }

  function setupCardObserver() {
    if (!("IntersectionObserver" in window)) {
      revealAll();
      return;
    }

    var observer = new IntersectionObserver(
      function (entries, obs) {
        for (var i = 0; i < entries.length; i += 1) {
          var entry = entries[i];
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        }
      },
      {
        root: null,
        threshold: 0.15,
        rootMargin: "0px 0px -6% 0px"
      }
    );

    for (var i = 0; i < items.length; i += 1) {
      observer.observe(items[i]);
    }
  }

  function updateTimelineLine() {
    rafId = 0;
    if (!timelineEl) {
      return;
    }

    var rect = timelineEl.getBoundingClientRect();
    var viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    var triggerY = viewportHeight * 0.72;
    var total = rect.height;

    if (total <= 0) {
      timelineEl.style.setProperty("--timeline-progress", "1");
      return;
    }

    var drawn = (triggerY - rect.top) / total;
    var progress = Math.max(0, Math.min(1, drawn));
    timelineEl.style.setProperty("--timeline-progress", progress.toFixed(4));
  }

  function requestLineUpdate() {
    if (rafId) {
      return;
    }
    rafId = window.requestAnimationFrame(updateTimelineLine);
  }

  function init() {
    var section = document.getElementById("work");
    if (!section) {
      return;
    }

    timelineEl = section.querySelector(".work-timeline");
    items = Array.prototype.slice.call(
      section.querySelectorAll(".work-timeline__item")
    );

    if (isReducedMotion()) {
      revealAll();
      return;
    }

    setupCardObserver();
    updateTimelineLine();

    window.addEventListener("scroll", requestLineUpdate, { passive: true });
    window.addEventListener("resize", requestLineUpdate, { passive: true });
  }

  window.PortfolioWork = {
    init: init
  };
})();
