/* ==========================================================================
   Top Navigation Bar Controller
   - Sliding accent indicator on hover/focus/active link
   - IntersectionObserver active-section highlighting (aria-current="true")
   - .scrolled glass opacity/blur toggle past 20px scroll
   - Auto-scroll active link into view on horizontal mobile strip
   ========================================================================== */

(function () {
  "use strict";

  var SCROLL_THRESHOLD = 20;

  var navbar = null;
  var track = null;
  var linksList = null;
  var indicator = null;
  var navLinks = [];
  var linkBySectionId = Object.create(null);

  var activeLink = null;
  var hoveredLink = null;
  var visibleRatios = Object.create(null);

  /* ------------------------------------------------------------------------
     Scrolled Glass State
     ------------------------------------------------------------------------ */

  function updateScrolledState() {
    if (!navbar) {
      return;
    }
    navbar.classList.toggle("scrolled", window.scrollY > SCROLL_THRESHOLD);
  }

  /* ------------------------------------------------------------------------
     Sliding Accent Indicator
     ------------------------------------------------------------------------ */

  function moveIndicatorTo(link) {
    if (!indicator || !track || !link) {
      return;
    }

    var trackRect = track.getBoundingClientRect();
    var linkRect = link.getBoundingClientRect();
    var inset = Math.min(10, Math.floor(linkRect.width * 0.2));
    var width = Math.max(12, linkRect.width - inset * 2);
    var offsetX = linkRect.left - trackRect.left + inset;
    var offsetY = linkRect.bottom - trackRect.top - 4;

    indicator.style.width = width.toFixed(1) + "px";
    indicator.style.transform =
      "translate3d(" + offsetX.toFixed(1) + "px, " + offsetY.toFixed(1) + "px, 0)";
    indicator.style.opacity = "1";
  }

  function hideIndicator() {
    if (!indicator) {
      return;
    }
    indicator.style.opacity = "0";
  }

  function syncIndicator() {
    var target = hoveredLink || activeLink;
    if (target) {
      moveIndicatorTo(target);
    } else {
      hideIndicator();
    }
  }

  /* ------------------------------------------------------------------------
     Active Link State
     ------------------------------------------------------------------------ */

  function setActiveLink(nextLink) {
    if (activeLink === nextLink) {
      return;
    }

    for (var i = 0; i < navLinks.length; i += 1) {
      var item = navLinks[i];
      var isCurrent = item === nextLink;
      item.classList.toggle("is-active", isCurrent);
      if (isCurrent) {
        item.setAttribute("aria-current", "true");
      } else {
        item.removeAttribute("aria-current");
      }
    }

    activeLink = nextLink || null;
    syncIndicator();
  }

  /* ------------------------------------------------------------------------
     IntersectionObserver for Active Section Highlighting
     ------------------------------------------------------------------------ */

  function evaluateMostVisibleSection() {
    // At the very top of the page, ensure the first section ("about") highlights
    if (window.scrollY <= 10 && navLinks.length > 0) {
      setActiveLink(navLinks[0]);
      return;
    }

    // At very bottom of page, ensure the final section ("contact") highlights
    var scrollBottom = window.innerHeight + window.scrollY;
    var docHeight = document.documentElement.scrollHeight;
    if (docHeight - scrollBottom <= 4 && navLinks.length > 0) {
      setActiveLink(navLinks[navLinks.length - 1]);
      return;
    }

    var bestId = null;
    var bestRatio = 0;

    for (var id in visibleRatios) {
      if (Object.prototype.hasOwnProperty.call(visibleRatios, id)) {
        if (visibleRatios[id] > bestRatio) {
          bestRatio = visibleRatios[id];
          bestId = id;
        }
      }
    }

    if (!bestId) {
      return;
    }

    if (linkBySectionId[bestId]) {
      setActiveLink(linkBySectionId[bestId]);
    }
  }

  function setupSectionObserver() {
    var observedSections = [];

    for (var i = 0; i < navLinks.length; i += 1) {
      var href = navLinks[i].getAttribute("href") || "";
      if (href.charAt(0) === "#") {
        var sectionId = href.slice(1);
        var sectionEl = document.getElementById(sectionId);
        if (sectionEl) {
          linkBySectionId[sectionId] = navLinks[i];
          observedSections.push(sectionEl);
        }
      }
    }

    if (!("IntersectionObserver" in window) || observedSections.length === 0) {
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        for (var j = 0; j < entries.length; j += 1) {
          var entry = entries[j];
          visibleRatios[entry.target.id] = entry.isIntersecting
            ? entry.intersectionRatio
            : 0;
        }
        evaluateMostVisibleSection();
      },
      {
        root: null,
        rootMargin: "-22% 0px -52% 0px",
        threshold: [0, 0.1, 0.25, 0.5, 0.75]
      }
    );

    for (var k = 0; k < observedSections.length; k += 1) {
      observer.observe(observedSections[k]);
    }
  }

  /* ------------------------------------------------------------------------
     Event Binding & Initialization
     ------------------------------------------------------------------------ */

  function bindEvents() {
    window.addEventListener("scroll", updateScrolledState, { passive: true });
    window.addEventListener(
      "scroll",
      function () {
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
          evaluateMostVisibleSection();
        }
      },
      { passive: true }
    );

    window.addEventListener("resize", syncIndicator, { passive: true });
    window.addEventListener("orientationchange", function () {
      window.requestAnimationFrame(syncIndicator);
    }, { passive: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncIndicator);
    }

    for (var i = 0; i < navLinks.length; i += 1) {
      (function (link) {
        link.addEventListener("mouseenter", function () {
          hoveredLink = link;
          syncIndicator();
        });

        link.addEventListener("focus", function () {
          hoveredLink = link;
          syncIndicator();
        });

        link.addEventListener("click", function () {
          setActiveLink(link);
        });
      })(navLinks[i]);
    }

    if (linksList) {
      linksList.addEventListener("mouseleave", function () {
        hoveredLink = null;
        syncIndicator();
      });

      linksList.addEventListener("focusout", function (event) {
        if (!event.relatedTarget || !linksList.contains(event.relatedTarget)) {
          hoveredLink = null;
          syncIndicator();
        }
      });
    }
  }

  function init() {
    navbar = document.getElementById("navbar");
    track = document.getElementById("navbar-track");
    linksList = document.getElementById("navbar-links");
    indicator = document.getElementById("navbar-indicator");

    if (!navbar || !linksList) {
      return;
    }

    navLinks = Array.prototype.slice.call(
      linksList.querySelectorAll(".navbar__link")
    );

    updateScrolledState();
    setupSectionObserver();
    if (window.scrollY <= 10 && navLinks.length > 0) {
      setActiveLink(navLinks[0]);
    }
    bindEvents();
  }

  window.PortfolioNavbar = {
    init: init
  };
})();
