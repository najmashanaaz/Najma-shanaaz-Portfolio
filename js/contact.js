/* ==========================================================================
   Contact Section Logic
   - IntersectionObserver reveal for box and staggered rows (runs once)
   - Copy email button with navigator.clipboard + textarea execCommand fallback
   - Polite aria-live announcement and 1.5s "Copied!" tooltip
   ========================================================================== */

(function () {
  "use strict";

  var EMAIL_ADDRESS = "najmashanaaz@gmail.com";
  var copyResetTimer = 0;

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

  function fallbackCopyText(text) {
    var textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }

    document.body.removeChild(textarea);
    return ok;
  }

  function copyEmail(btn, liveRegion) {
    var finishSuccess = function () {
      btn.classList.add("is-copied");
      if (liveRegion) {
        liveRegion.textContent = "Email copied";
      }
      window.clearTimeout(copyResetTimer);
      copyResetTimer = window.setTimeout(function () {
        btn.classList.remove("is-copied");
        if (liveRegion) {
          liveRegion.textContent = "";
        }
      }, 1500);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard
        .writeText(EMAIL_ADDRESS)
        .then(finishSuccess)
        .catch(function () {
          if (fallbackCopyText(EMAIL_ADDRESS)) {
            finishSuccess();
          }
        });
    } else if (fallbackCopyText(EMAIL_ADDRESS)) {
      finishSuccess();
    }
  }

  function init() {
    var section = document.getElementById("contact");
    if (!section) {
      return;
    }

    var box = section.querySelector(".contact-box");
    var copyBtn = document.getElementById("copy-email-btn");
    var liveRegion = document.getElementById("copy-email-status");

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        copyEmail(copyBtn, liveRegion);
      });
    }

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
        threshold: 0.15,
        rootMargin: "0px 0px -6% 0px"
      }
    );

    observer.observe(box);
  }

  window.PortfolioContact = {
    init: init
  };
})();
