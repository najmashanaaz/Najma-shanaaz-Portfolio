/* ==========================================================================
   Hero Section Controller
   - Vanilla JS typewriter cycling through Najma's roles
   - Profile image error fallback + reduced-motion support
   ========================================================================== */

(function () {
  "use strict";

  var ROLES = [
    "Python Developer",
    "AI & ML Enthusiast",
    "Data Analytics Intern",
    "UI/UX Designer"
  ];

  var TYPE_SPEED_MS = 65;
  var DELETE_SPEED_MS = 38;
  var HOLD_FULL_MS = 1800;
  var HOLD_EMPTY_MS = 350;

  var roleTextEl = null;
  var roleIndex = 0;
  var charIndex = ROLES[0].length;
  var isDeleting = false;
  var typeTimer = 0;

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

  /* ------------------------------------------------------------------------
     Typewriter Role Line
     ------------------------------------------------------------------------ */

  function clearTypeTimer() {
    if (typeTimer) {
      window.clearTimeout(typeTimer);
      typeTimer = 0;
    }
  }

  function stepTypewriter() {
    if (!roleTextEl || isReducedMotion() || document.hidden) {
      return;
    }

    var currentRole = ROLES[roleIndex];

    if (!isDeleting) {
      if (charIndex < currentRole.length) {
        charIndex += 1;
        roleTextEl.textContent = currentRole.slice(0, charIndex);
        typeTimer = window.setTimeout(stepTypewriter, TYPE_SPEED_MS);
      } else {
        isDeleting = true;
        typeTimer = window.setTimeout(stepTypewriter, HOLD_FULL_MS);
      }
    } else if (charIndex > 0) {
      charIndex -= 1;
      roleTextEl.textContent = currentRole.slice(0, charIndex);
      typeTimer = window.setTimeout(stepTypewriter, DELETE_SPEED_MS);
    } else {
      isDeleting = false;
      roleIndex = (roleIndex + 1) % ROLES.length;
      typeTimer = window.setTimeout(stepTypewriter, HOLD_EMPTY_MS);
    }
  }

  function startTypewriter() {
    clearTypeTimer();
    if (!roleTextEl) {
      return;
    }

    if (isReducedMotion()) {
      roleIndex = 0;
      charIndex = ROLES[0].length;
      isDeleting = false;
      roleTextEl.textContent = ROLES[0];
      return;
    }

    // Start holding the initial role briefly before deleting to next role
    typeTimer = window.setTimeout(function () {
      isDeleting = true;
      stepTypewriter();
    }, HOLD_FULL_MS);
  }

  /* ------------------------------------------------------------------------
     Avatar Image Error Fallback
     ------------------------------------------------------------------------ */

  function setupAvatarFallback() {
    var avatar = document.getElementById("hero-avatar");
    var img = document.getElementById("hero-avatar-img");
    if (!avatar || !img) {
      return;
    }

    var activateFallback = function () {
      avatar.classList.add("is-fallback");
    };

    img.addEventListener("error", activateFallback);

    // Handle cases where the image already failed before deferred JS ran
    if (img.complete && img.naturalWidth === 0) {
      activateFallback();
    }
  }

  /* ------------------------------------------------------------------------
     Resume Download Availability Check (non-blocking)
     ------------------------------------------------------------------------ */

  function setupResumeDownload() {
    var btn = document.getElementById("hero-resume-btn");
    var tooltip = document.getElementById("hero-resume-tooltip");
    if (!btn || !tooltip) {
      return;
    }

    var resumeMissing = false;
    var hideTimer = 0;
    var href = btn.getAttribute("href");

    if (
      href &&
      window.fetch &&
      (window.location.protocol === "http:" || window.location.protocol === "https:")
    ) {
      window
        .fetch(href, { method: "HEAD" })
        .then(function (res) {
          if (!res.ok) {
            resumeMissing = true;
          }
        })
        .catch(function () {
          // Leave resumeMissing false on network/offline errors so native click proceeds
        });
    }

    btn.addEventListener("click", function (event) {
      if (!resumeMissing) {
        return;
      }
      event.preventDefault();
      tooltip.classList.add("is-visible");
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(function () {
        tooltip.classList.remove("is-visible");
      }, 2200);
    });
  }

  /* ------------------------------------------------------------------------
     Initialization & Lifecycle
     ------------------------------------------------------------------------ */

  function init() {
    roleTextEl = document.getElementById("hero-role-text");

    setupAvatarFallback();
    setupResumeDownload();
    startTypewriter();

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        clearTypeTimer();
      } else {
        stepTypewriter();
      }
    });

    if (reducedMotionQuery) {
      var onMotionChange = function () {
        startTypewriter();
      };

      if (typeof reducedMotionQuery.addEventListener === "function") {
        reducedMotionQuery.addEventListener("change", onMotionChange);
      } else if (typeof reducedMotionQuery.addListener === "function") {
        reducedMotionQuery.addListener(onMotionChange);
      }
    }
  }

  window.PortfolioHero = {
    init: init
  };
})();
