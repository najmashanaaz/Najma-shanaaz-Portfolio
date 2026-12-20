/* ==========================================================================
   Projects Section Logic
   - IntersectionObserver staggered card reveal (runs once)
   - Placeholder href="#" handling (prevents page jump + adds tooltip)
   - External target="_blank" rel="noopener noreferrer" for real URLs
   - Respects prefers-reduced-motion
   ========================================================================== */

(function () {
  "use strict";

  var cards = [];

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
    for (var i = 0; i < cards.length; i += 1) {
      cards[i].classList.add("is-visible");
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

    for (var i = 0; i < cards.length; i += 1) {
      observer.observe(cards[i]);
    }
  }

  function setupLinks(section) {
    var links = section.querySelectorAll(".project-card__link");
    for (var i = 0; i < links.length; i += 1) {
      var link = links[i];
      var href = (link.getAttribute("href") || "").trim();

      if (!href || href === "#") {
        link.classList.add("is-placeholder");
        if (!link.getAttribute("title")) {
          link.setAttribute("title", "Link coming soon");
        }
        link.addEventListener("click", function (event) {
          event.preventDefault();
        });
      } else {
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
      }
    }
  }

  function init() {
    var section = document.getElementById("projects");
    if (!section) {
      return;
    }

    cards = Array.prototype.slice.call(section.querySelectorAll(".project-card"));
    setupLinks(section);

    if (isReducedMotion()) {
      revealAll();
      return;
    }

    setupCardObserver();
  }

  window.PortfolioProjects = {
    init: init
  };
})();
