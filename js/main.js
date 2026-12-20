/* ==========================================================================
   Main Application Entrypoint
   Initializes theme and page modules while providing shared utilities
   including prefers-reduced-motion detection.
   ========================================================================== */

(function () {
  "use strict";

  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  /**
   * Check whether the user prefers reduced motion.
   */
  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  /**
   * Initialize all active modules once the DOM is ready.
   */
  function bootstrap() {
    if (window.PortfolioTheme && typeof window.PortfolioTheme.init === "function") {
      window.PortfolioTheme.init();
    }
    if (window.PortfolioNavbar && typeof window.PortfolioNavbar.init === "function") {
      window.PortfolioNavbar.init();
    }
    if (window.PortfolioSky && typeof window.PortfolioSky.init === "function") {
      window.PortfolioSky.init();
    }
    if (
      window.PortfolioLandscape &&
      typeof window.PortfolioLandscape.init === "function"
    ) {
      window.PortfolioLandscape.init();
    }
    if (window.PortfolioHero && typeof window.PortfolioHero.init === "function") {
      window.PortfolioHero.init();
    }
    if (window.PortfolioWork && typeof window.PortfolioWork.init === "function") {
      window.PortfolioWork.init();
    }
    if (window.PortfolioEducation && typeof window.PortfolioEducation.init === "function") {
      window.PortfolioEducation.init();
    }
    if (window.PortfolioProjects && typeof window.PortfolioProjects.init === "function") {
      window.PortfolioProjects.init();
    }
    if (window.PortfolioSkills && typeof window.PortfolioSkills.init === "function") {
      window.PortfolioSkills.init();
    }
    if (window.PortfolioHighlights && typeof window.PortfolioHighlights.init === "function") {
      window.PortfolioHighlights.init();
    }
    if (window.PortfolioContact && typeof window.PortfolioContact.init === "function") {
      window.PortfolioContact.init();
    }
    if (window.PortfolioMusic && typeof window.PortfolioMusic.init === "function") {
      window.PortfolioMusic.init();
    }
    if (window.PortfolioCursor && typeof window.PortfolioCursor.init === "function") {
      window.PortfolioCursor.init();
    }
  }

  window.Portfolio = {
    prefersReducedMotion: prefersReducedMotion
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
