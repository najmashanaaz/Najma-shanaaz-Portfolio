/* ==========================================================================
   Work Experience Section & Design Work Gallery Modal
   - IntersectionObserver staggered card reveal (runs once)
   - Scroll-driven vertical timeline line draw (scaleY via CSS custom prop)
   - Accessible "See my work" photo gallery modal on the Design Lead card
   - Respects prefers-reduced-motion
   ========================================================================== */

(function () {
  "use strict";

  // EDIT YOUR DESIGN WORK HERE
  var DESIGN_WORK = [
    {
      src: "assets/design/design-1.jpg.png",
      alt: "SheBuilds community event poster design 1",
      caption: "Digital Sticker"
    },
    {
      src: "assets/design/design-2.jpg.png",
      alt: "SheBuilds social media creative design 2",
      caption: "Panel discussion annoucement poster"
    },
    {
      src: "assets/design/design-3.jpg.png",
      alt: "SheBuilds community event poster design 3",
      caption: "Buildathon Event poster"
    },
    {
      src: "assets/design/design-4.jpg.png",
      alt: "SheBuilds promotional banner design 4",
      caption: "Promotional banner"
    },
    {
      src: "assets/design/design-5.jpg.png",
      alt: "SheBuilds social media creative design 5",
      caption: "Thank you Poster"
    },
    {
      src: "assets/design/design-6.jpg.png",
      alt: "SheBuilds community event visual design 6",
      caption: "Security Decoded Event poster"
    },
    {
      src: "assets/design/design-7.jpg.png",
      alt: "SheBuilds community event poster design 7",
      caption: "Speaker Annoucement poster"
    },
    {
      src: "assets/design/design-8.jpg.png",
      alt: "SheBuilds social media creative design 8",
      caption: "Event promotions"
    },
    {
      src: "assets/design/design-9.jpg.png",
      alt: "SheBuilds community event visual design 9",
      caption: "Jury Annoucement poster"
    }
  ];

  var SVG_NS = "http://www.w3.org/2000/svg";
  var INERT_REGION_IDS = [
    "site-header",
    "main-content",
    "landscape-footer",
    "audio-controls"
  ];

  var timelineEl = null;
  var items = [];
  var rafId = 0;

  // Gallery modal state
  var triggerBtn = null;
  var modalEl = null;
  var dialogEl = null;
  var closeBtn = null;
  var viewerEl = null;
  var stageEl = null;
  var viewerImg = null;
  var prevBtn = null;
  var nextBtn = null;
  var counterEl = null;
  var captionEl = null;
  var thumbsEl = null;
  var thumbButtons = [];

  var currentIndex = 0;
  var isOpen = false;
  var isZoomed = false;
  var closeTimer = 0;
  var fadeTimer = 0;
  var swipeStartX = 0;
  var swipeStartY = 0;
  var isSwiping = false;
  var preloadedSrcs = Object.create(null);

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

  /* ------------------------------------------------------------------------
     Timeline Reveal & Scroll Progress
     ------------------------------------------------------------------------ */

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

  /* ------------------------------------------------------------------------
     Design Work Gallery Modal
     ------------------------------------------------------------------------ */

  function createImageFallbackSvg() {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.6");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");

    var rect = document.createElementNS(SVG_NS, "rect");
    rect.setAttribute("width", "18");
    rect.setAttribute("height", "18");
    rect.setAttribute("x", "3");
    rect.setAttribute("y", "3");
    rect.setAttribute("rx", "2");
    rect.setAttribute("ry", "2");

    var circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "9");
    circle.setAttribute("cy", "9");
    circle.setAttribute("r", "2");

    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21");

    svg.appendChild(rect);
    svg.appendChild(circle);
    svg.appendChild(path);
    return svg;
  }

  function renderThumbnails() {
    if (!thumbsEl) {
      return;
    }
    thumbsEl.textContent = "";
    thumbButtons = [];

    for (var i = 0; i < DESIGN_WORK.length; i += 1) {
      (function (index, item) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "work-modal__thumb";
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", "false");
        btn.setAttribute("aria-label", item.caption + " (" + (index + 1) + ")");

        var img = document.createElement("img");
        img.src = item.src;
        img.alt = item.alt;
        img.width = 64;
        img.height = 64;
        img.loading = "lazy";
        img.decoding = "async";
        img.addEventListener("error", function () {
          btn.classList.add("is-missing");
        });

        var fallback = document.createElement("span");
        fallback.className = "work-modal__thumb-fallback";
        fallback.setAttribute("aria-hidden", "true");
        fallback.appendChild(createImageFallbackSvg());

        btn.appendChild(img);
        btn.appendChild(fallback);
        btn.addEventListener("click", function () {
          showImage(index, true);
        });

        thumbsEl.appendChild(btn);
        thumbButtons.push(btn);
      })(i, DESIGN_WORK[i]);
    }
  }

  function resetZoom() {
    isZoomed = false;
    if (viewerImg) {
      viewerImg.classList.remove("is-zoomed");
      viewerImg.style.transformOrigin = "50% 50%";
    }
  }

  function preloadNeighbor(index) {
    if (index < 0 || index >= DESIGN_WORK.length) {
      return;
    }
    var src = DESIGN_WORK[index].src;
    if (preloadedSrcs[src]) {
      return;
    }
    preloadedSrcs[src] = true;
    var preloadImg = new Image();
    preloadImg.src = src;
  }

  function syncActiveThumb(index) {
    for (var i = 0; i < thumbButtons.length; i += 1) {
      var isActive = i === index;
      thumbButtons[i].classList.toggle("is-active", isActive);
      thumbButtons[i].setAttribute("aria-selected", isActive ? "true" : "false");
      if (isActive && typeof thumbButtons[i].scrollIntoView === "function") {
        thumbButtons[i].scrollIntoView({
          block: "nearest",
          inline: "center",
          behavior: isReducedMotion() ? "auto" : "smooth"
        });
      }
    }
  }

  function showImage(index, animateCrossfade) {
    if (index < 0 || index >= DESIGN_WORK.length || !viewerImg || !stageEl) {
      return;
    }

    currentIndex = index;
    resetZoom();

    var item = DESIGN_WORK[index];
    if (counterEl) {
      counterEl.textContent = index + 1 + " / " + DESIGN_WORK.length;
    }
    if (captionEl) {
      captionEl.textContent = item.caption;
    }
    if (prevBtn) {
      prevBtn.disabled = index === 0;
    }
    if (nextBtn) {
      nextBtn.disabled = index === DESIGN_WORK.length - 1;
    }
    syncActiveThumb(index);

    var applyImage = function () {
      stageEl.classList.remove("is-missing");
      viewerImg.loading = index === 0 ? "eager" : "lazy";
      viewerImg.src = item.src;
      viewerImg.alt = item.alt;
      viewerImg.classList.remove("is-fading");
    };

    window.clearTimeout(fadeTimer);
    if (animateCrossfade && !isReducedMotion()) {
      viewerImg.classList.add("is-fading");
      fadeTimer = window.setTimeout(applyImage, 130);
    } else {
      applyImage();
    }

    preloadNeighbor(index - 1);
    preloadNeighbor(index + 1);
  }

  function setBackgroundInert(inertState) {
    for (var i = 0; i < INERT_REGION_IDS.length; i += 1) {
      var el = document.getElementById(INERT_REGION_IDS[i]);
      if (!el) {
        continue;
      }
      if (inertState) {
        el.setAttribute("aria-hidden", "true");
        el.inert = true;
      } else {
        el.removeAttribute("aria-hidden");
        el.inert = false;
      }
    }
  }

  function lockBodyScroll(lock) {
    if (lock) {
      var scrollbarW = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = "hidden";
      if (scrollbarW > 0) {
        document.body.style.paddingRight = scrollbarW + "px";
      }
    } else {
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
    }
  }

  function getFocusableElements() {
    if (!dialogEl) {
      return [];
    }
    var nodes = dialogEl.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    return Array.prototype.slice.call(nodes);
  }

  function openGallery() {
    if (!modalEl || isOpen || DESIGN_WORK.length === 0) {
      return;
    }

    window.clearTimeout(closeTimer);
    isOpen = true;
    modalEl.hidden = false;
    modalEl.classList.remove("is-closing");

    lockBodyScroll(true);
    setBackgroundInert(true);

    if (thumbButtons.length === 0) {
      renderThumbnails();
    }
    showImage(0, false);

    // Force reflow so open transition animates from scale(0.92) -> 1
    void modalEl.offsetWidth;
    modalEl.classList.add("is-open");

    if (closeBtn) {
      closeBtn.focus({ preventScroll: true });
    }
  }

  function closeGallery() {
    if (!modalEl || !isOpen) {
      return;
    }

    isOpen = false;
    resetZoom();
    modalEl.classList.remove("is-open");
    modalEl.classList.add("is-closing");

    var finishClose = function () {
      modalEl.hidden = true;
      modalEl.classList.remove("is-closing");
      lockBodyScroll(false);
      setBackgroundInert(false);
      if (triggerBtn) {
        triggerBtn.focus({ preventScroll: true });
      }
    };

    window.clearTimeout(closeTimer);
    if (isReducedMotion()) {
      finishClose();
    } else {
      closeTimer = window.setTimeout(finishClose, 200);
    }
  }

  function handleModalKeydown(event) {
    if (!isOpen) {
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      closeGallery();
      return;
    }

    if (event.key === "ArrowLeft") {
      if (currentIndex > 0) {
        event.preventDefault();
        showImage(currentIndex - 1, true);
      }
      return;
    }

    if (event.key === "ArrowRight") {
      if (currentIndex < DESIGN_WORK.length - 1) {
        event.preventDefault();
        showImage(currentIndex + 1, true);
      }
      return;
    }

    if (event.key === "Tab") {
      var focusable = getFocusableElements();
      if (focusable.length === 0) {
        return;
      }
      var first = focusable[0];
      var last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function setupGallery() {
    triggerBtn = document.getElementById("design-gallery-trigger");
    modalEl = document.getElementById("work-gallery-modal");
    if (!triggerBtn || !modalEl) {
      return;
    }

    dialogEl = modalEl.querySelector(".work-modal__dialog");
    closeBtn = document.getElementById("work-modal-close");
    viewerEl = document.getElementById("work-modal-viewer");
    stageEl = document.getElementById("work-modal-stage");
    viewerImg = document.getElementById("work-modal-img");
    prevBtn = document.getElementById("work-modal-prev");
    nextBtn = document.getElementById("work-modal-next");
    counterEl = document.getElementById("work-modal-counter");
    captionEl = document.getElementById("work-modal-caption");
    thumbsEl = document.getElementById("work-modal-thumbs");

    triggerBtn.addEventListener("click", openGallery);
    if (closeBtn) {
      closeBtn.addEventListener("click", closeGallery);
    }

    modalEl.addEventListener("click", function (event) {
      if (event.target === modalEl) {
        closeGallery();
      }
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        if (currentIndex > 0) {
          showImage(currentIndex - 1, true);
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        if (currentIndex < DESIGN_WORK.length - 1) {
          showImage(currentIndex + 1, true);
        }
      });
    }

    if (viewerImg && stageEl) {
      viewerImg.addEventListener("error", function () {
        stageEl.classList.add("is-missing");
        resetZoom();
      });

      viewerImg.addEventListener("click", function (event) {
        if (stageEl.classList.contains("is-missing")) {
          return;
        }
        if (isZoomed) {
          resetZoom();
          return;
        }
        var rect = viewerImg.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          var ox = ((event.clientX - rect.left) / rect.width) * 100;
          var oy = ((event.clientY - rect.top) / rect.height) * 100;
          viewerImg.style.transformOrigin =
            ox.toFixed(1) + "% " + oy.toFixed(1) + "%";
        }
        isZoomed = true;
        viewerImg.classList.add("is-zoomed");
      });
    }

    if (viewerEl) {
      viewerEl.addEventListener(
        "pointerdown",
        function (event) {
          if (event.pointerType !== "touch" && event.pointerType !== "pen") {
            return;
          }
          if (event.target && event.target.closest && event.target.closest(".work-modal__nav")) {
            return;
          }
          isSwiping = true;
          swipeStartX = event.clientX;
          swipeStartY = event.clientY;
        },
        { passive: true }
      );

      viewerEl.addEventListener(
        "pointerup",
        function (event) {
          if (!isSwiping) {
            return;
          }
          isSwiping = false;
          var dx = event.clientX - swipeStartX;
          var dy = event.clientY - swipeStartY;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
            if (dx < 0 && currentIndex < DESIGN_WORK.length - 1) {
              showImage(currentIndex + 1, true);
            } else if (dx > 0 && currentIndex > 0) {
              showImage(currentIndex - 1, true);
            }
          }
        },
        { passive: true }
      );

      viewerEl.addEventListener(
        "pointercancel",
        function () {
          isSwiping = false;
        },
        { passive: true }
      );
    }

    document.addEventListener("keydown", handleModalKeydown);
  }

  function setupSocialLink() {
    var link = document.getElementById("shebuilds-social-link");
    if (!link) {
      return;
    }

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

  function init() {
    var section = document.getElementById("work");
    if (!section) {
      return;
    }

    timelineEl = section.querySelector(".work-timeline");
    items = Array.prototype.slice.call(
      section.querySelectorAll(".work-timeline__item")
    );

    setupGallery();
    setupSocialLink();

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
