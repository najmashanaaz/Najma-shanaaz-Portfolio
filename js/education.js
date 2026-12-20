/* ==========================================================================
   Education Section Logic
   - IntersectionObserver single-box reveal (runs once)
   - Respects prefers-reduced-motion
   ========================================================================== */

(function () {
  "use strict";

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

  function init() {
    var section = document.getElementById("education");
    if (!section) {
      return;
    }

    var box = section.querySelector(".edu-box");
    if (!box) {
      return;
    }

    if (isReducedMotion() || !("IntersectionObserver" in window)) {
      box.classList.add("is-visible");
      return;
    }

    var observer = new IntersectionObserver(
      function (entries, obs) {
        for (var i = 0; i < entries.length; i += 1) {
          if (entries[i].isIntersecting) {
            entries[i].target.classList.add("is-visible");
            obs.unobserve(entries[i].target);
          }
        }
      },
      {
        root: null,
        threshold: 0.2,
        rootMargin: "0px 0px -6% 0px"
      }
    );

    observer.observe(box);
  }

  window.PortfolioEducation = {
    init: init
  };
})();
