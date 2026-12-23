/* ==========================================================================
   Highlights Section Logic
   - Renders highlight cards from HIGHLIGHTS_DATA (duplicated for seamless loop)
   - Continuous delta-time rAF marquee (40px/s) gated by IntersectionObserver & tab
   - Smooth speed ramp down/up on hover, tap, focus, drag, and pause toggle
   - Pop-out item scaling + neighbor parting + keyboard arrow/Escape support
   ========================================================================== */

(function () {
  "use strict";

  // EDIT YOUR HIGHLIGHTS HERE
  var HIGHLIGHTS_DATA = [
    {
      title: "Event Organizer",
      info: "Organized the college Celestra event with 80+ participants",
      image: "assets/highlights/highlight-1.jpg",
      type: "event",
      ariaLabel: "Event Organizer, Celestra event",
      details: "Contributed to event planning, team coordination, and on ground execution, ensuring smooth management of activities and an engaging experience for attendees."
    },
    {
      title: "1st Place",
      info: "Poster Design, SSS Shasun Jain College for Women",
      image: "assets/highlights/highlight-2.jpg",
      type: "award"
    },
    {
      title: "2nd Place",
      info: "IDEATHON '26, SSS Shasun Jain College for Women",
      image: "assets/highlights/highlight-3.jpg",
      type: "award"
    },
    {
      title: "2nd Place",
      info: "Paper Presentation, Patrician College of Arts & Science",
      image: "assets/highlights/highlight-4.jpg",
      type: "award"
    },
    {
      title: "Published Research",
      info: "AI Driven Skincare Recommendation, ICRACC '26",
      image: "assets/highlights/highlight-5.jpg",
      type: "paper",
      details: "Published in ICRACC ’26, ISBN: 978-81-180146-5-2"
    },
    {
      title: "Published Research",
      info: "Towards Safe and Personalized Skincare Recommendations, IJLTEMAS",
      image: "assets/highlights/highlight-6.jpg",
      type: "paper",
      details: "Published in IJLTEMAS, ISSN: 2278-2540 "
    },
    {
      title: "Volunteer of the Month",
      info: "SheBuilds Tech Community",
      image: "assets/highlights/highlight-7.jpg",
      type: "award",
      ariaLabel: "Volunteer of the Month, SheBuilds Tech Community",
      details: "Contributed to Tamil Nadu's first Women tech community for more than 1 year."
    },
    {
      title: "Project Expo",
      info: "Participated in the project expo organised by SSS Shasun Jain College for Women",
      image: "assets/highlights/highlight-8.jpg",
      type: "event",
      ariaLabel: "Project Expo, SSS Shasun Jain College for Women",
      details: "Presented a ui/ux and concept of college community app for students"
    }
  ];

  var BASE_SPEED = 40; // px per second
  var RAMP_RATE = 140; // px/s^2 smooth acceleration/deceleration
  var SVG_NS = "http://www.w3.org/2000/svg";

  var section = null;
  var strip = null;
  var track = null;
  var toggleBtn = null;

  var allItems = [];
  var primaryItems = [];
  var poppedItem = null;

  var isInView = false;
  var isUserPaused = false;
  var isDragging = false;
  var offset = 0;
  var setWidth = 0;
  var currentSpeed = BASE_SPEED;
  var resumeDelayUntil = 0;
  var touchPopTimer = 0;
  var dragResumeTimer = 0;

  var rafId = 0;
  var lastTime = 0;

  var dragStartX = 0;
  var dragStartY = 0;
  var dragStartOffset = 0;
  var dragMoved = false;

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
     Rendering
     ------------------------------------------------------------------------ */

  function createFallbackIcon(type) {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "highlight-item__fallback-icon");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.7");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    if (type === "event") {
      var u1 = document.createElementNS(SVG_NS, "path");
      u1.setAttribute("d", "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2");
      var u2 = document.createElementNS(SVG_NS, "circle");
      u2.setAttribute("cx", "9");
      u2.setAttribute("cy", "7");
      u2.setAttribute("r", "4");
      var u3 = document.createElementNS(SVG_NS, "path");
      u3.setAttribute("d", "M22 21v-2a4 4 0 0 0-3-3.87");
      var u4 = document.createElementNS(SVG_NS, "path");
      u4.setAttribute("d", "M16 3.13a4 4 0 0 1 0 7.75");
      svg.appendChild(u1);
      svg.appendChild(u2);
      svg.appendChild(u3);
      svg.appendChild(u4);
    } else if (type === "paper") {
      var p1 = document.createElementNS(SVG_NS, "path");
      p1.setAttribute(
        "d",
        "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
      );
      var p2 = document.createElementNS(SVG_NS, "polyline");
      p2.setAttribute("points", "14 2 14 8 20 8");
      var p3 = document.createElementNS(SVG_NS, "line");
      p3.setAttribute("x1", "8");
      p3.setAttribute("y1", "13");
      p3.setAttribute("x2", "16");
      p3.setAttribute("y2", "13");
      var p4 = document.createElementNS(SVG_NS, "line");
      p4.setAttribute("x1", "8");
      p4.setAttribute("y1", "17");
      p4.setAttribute("x2", "13");
      p4.setAttribute("y2", "17");
      svg.appendChild(p1);
      svg.appendChild(p2);
      svg.appendChild(p3);
      svg.appendChild(p4);
    } else {
      var t1 = document.createElementNS(SVG_NS, "path");
      t1.setAttribute("d", "M6 9H4.5a2.5 2.5 0 0 1 0-5H6");
      var t2 = document.createElementNS(SVG_NS, "path");
      t2.setAttribute("d", "M18 9h1.5a2.5 2.5 0 0 0 0-5H18");
      var t3 = document.createElementNS(SVG_NS, "path");
      t3.setAttribute("d", "M4 22h16");
      var t4 = document.createElementNS(SVG_NS, "path");
      t4.setAttribute(
        "d",
        "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"
      );
      var t5 = document.createElementNS(SVG_NS, "path");
      t5.setAttribute(
        "d",
        "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"
      );
      var t6 = document.createElementNS(SVG_NS, "path");
      t6.setAttribute("d", "M18 2H6v7a6 6 0 0 0 12 0V2Z");
      svg.appendChild(t1);
      svg.appendChild(t2);
      svg.appendChild(t3);
      svg.appendChild(t4);
      svg.appendChild(t5);
      svg.appendChild(t6);
    }

    return svg;
  }

  function createItemElement(item, index, isDuplicate) {
    var el = document.createElement("div");
    el.className = "highlight-item";
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", item.ariaLabel || item.title + ", " + item.info);
    el.dataset.index = String(index);

    if (isDuplicate) {
      el.setAttribute("aria-hidden", "true");
      el.setAttribute("tabindex", "-1");
    } else {
      el.setAttribute("tabindex", "0");
    }

    var media = document.createElement("div");
    media.className = "highlight-item__media";

    var img = document.createElement("img");
    img.className = "highlight-item__img";
    img.src = item.image;
    img.alt = item.title + " — " + item.info;
    img.width = 180;
    img.height = 180;
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", function () {
      media.classList.add("is-missing");
    });

    var fallback = document.createElement("div");
    fallback.className = "highlight-item__fallback";
    fallback.appendChild(createFallbackIcon(item.type));

    media.appendChild(img);
    media.appendChild(fallback);

    var caption = document.createElement("div");
    caption.className = "highlight-item__caption";

    var title = document.createElement("div");
    title.className = "highlight-item__title";
    title.textContent = item.title;

    var info = document.createElement("div");
    info.className = "highlight-item__info";
    info.textContent = item.info;

    var details = document.createElement("div");
    details.className = "highlight-item__details";
    details.textContent =
      item.details && item.details.trim() ? item.details : "Add more details here";

    caption.appendChild(title);
    caption.appendChild(info);
    caption.appendChild(details);

    el.appendChild(media);
    el.appendChild(caption);
    return el;
  }

  function renderItems() {
    var frag = document.createDocumentFragment();
    primaryItems = [];
    allItems = [];

    for (var pass = 0; pass < 2; pass += 1) {
      var isDup = pass === 1;
      for (var i = 0; i < HIGHLIGHTS_DATA.length; i += 1) {
        var el = createItemElement(HIGHLIGHTS_DATA[i], i, isDup);
        frag.appendChild(el);
        allItems.push(el);
        if (!isDup) {
          primaryItems.push(el);
        }
      }
    }

    track.innerHTML = "";
    track.appendChild(frag);
  }

  /* ------------------------------------------------------------------------
     Measurements & Pop-Out State
     ------------------------------------------------------------------------ */

  function measureWidth() {
    if (!track || primaryItems.length === 0) {
      return;
    }
    var firstPrimary = primaryItems[0];
    var firstDup = allItems[primaryItems.length];
    if (firstPrimary && firstDup) {
      setWidth = firstDup.offsetLeft - firstPrimary.offsetLeft;
    } else {
      setWidth = track.scrollWidth / 2;
    }
  }

  function clearNeighbors() {
    for (var i = 0; i < allItems.length; i += 1) {
      allItems[i].classList.remove("is-neighbor-left", "is-neighbor-right");
    }
  }

  function setPoppedItem(item, delayResume) {
    if (poppedItem === item) {
      return;
    }

    if (poppedItem) {
      poppedItem.classList.remove("is-popped");
    }
    clearNeighbors();
    poppedItem = item || null;

    if (poppedItem) {
      poppedItem.classList.add("is-popped");
      var idx = allItems.indexOf(poppedItem);
      if (idx > 0) {
        allItems[idx - 1].classList.add("is-neighbor-left");
      }
      if (idx >= 0 && idx < allItems.length - 1) {
        allItems[idx + 1].classList.add("is-neighbor-right");
      }
    } else if (delayResume) {
      resumeDelayUntil = performance.now() + 400;
    }
  }

  function applyTrackTransform() {
    if (setWidth > 0) {
      offset = ((offset % setWidth) + setWidth) % setWidth;
    }
    track.style.transform = "translate3d(" + (-offset).toFixed(2) + "px, 0, 0)";
  }

  /* ------------------------------------------------------------------------
     rAF Loop
     ------------------------------------------------------------------------ */

  function startLoop() {
    if (rafId || document.hidden || !isInView || isReducedMotion()) {
      return;
    }
    lastTime = performance.now();
    rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function tick(now) {
    rafId = 0;
    if (document.hidden || !isInView || isReducedMotion()) {
      return;
    }

    var dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    var wantsStop =
      isUserPaused ||
      Boolean(poppedItem) ||
      isDragging ||
      now < resumeDelayUntil;
    var targetSpeed = wantsStop ? 0 : BASE_SPEED;

    if (currentSpeed < targetSpeed) {
      currentSpeed = Math.min(targetSpeed, currentSpeed + RAMP_RATE * dt);
    } else if (currentSpeed > targetSpeed) {
      currentSpeed = Math.max(targetSpeed, currentSpeed - RAMP_RATE * dt);
    }

    if (currentSpeed > 0.05 && setWidth > 0) {
      offset += currentSpeed * dt;
      applyTrackTransform();
    }

    rafId = window.requestAnimationFrame(tick);
  }

  function scrollItemIntoView(item) {
    if (!strip || !item || setWidth <= 0) {
      return;
    }
    var stripWidth = strip.clientWidth;
    var itemLeft = item.offsetLeft;
    var itemWidth = item.offsetWidth;
    var visibleLeft = itemLeft - offset;
    var visibleRight = visibleLeft + itemWidth;
    var pad = 48;

    if (visibleLeft < pad) {
      offset = itemLeft - pad;
      applyTrackTransform();
    } else if (visibleRight > stripWidth - pad) {
      offset = itemLeft + itemWidth - (stripWidth - pad);
      applyTrackTransform();
    }
  }

  /* ------------------------------------------------------------------------
     Events
     ------------------------------------------------------------------------ */

  function bindEvents() {
    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        isUserPaused = !isUserPaused;
        toggleBtn.setAttribute("aria-pressed", isUserPaused ? "true" : "false");
        toggleBtn.setAttribute(
          "aria-label",
          isUserPaused ? "Play highlights" : "Pause highlights"
        );
        if (!isUserPaused) {
          resumeDelayUntil = 0;
          startLoop();
        }
      });
    }

    // Desktop hover pop-out
    track.addEventListener("pointerover", function (event) {
      if (event.pointerType === "touch" || isDragging) {
        return;
      }
      var item = event.target.closest ? event.target.closest(".highlight-item") : null;
      if (item) {
        setPoppedItem(item, false);
      }
    });

    track.addEventListener("pointerout", function (event) {
      if (event.pointerType === "touch") {
        return;
      }
      var related = event.relatedTarget;
      var nextItem =
        related && related.closest ? related.closest(".highlight-item") : null;
      if (!nextItem) {
        setPoppedItem(null, true);
      }
    });

    // Horizontal swipe drag + touch tap pop-out
    track.addEventListener("pointerdown", function (event) {
      if (event.button && event.button !== 0) {
        return;
      }
      isDragging = true;
      dragMoved = false;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      dragStartOffset = offset;
      window.clearTimeout(dragResumeTimer);
    });

    window.addEventListener("pointermove", function (event) {
      if (!isDragging) {
        return;
      }
      var dx = event.clientX - dragStartX;
      var dy = event.clientY - dragStartY;
      if (!dragMoved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        dragMoved = true;
        setPoppedItem(null, false);
      }
      if (dragMoved && setWidth > 0) {
        offset = dragStartOffset - dx;
        applyTrackTransform();
      }
    });

    window.addEventListener("pointerup", function (event) {
      if (!isDragging) {
        return;
      }
      var wasDrag = dragMoved;
      isDragging = false;

      if (wasDrag) {
        resumeDelayUntil = performance.now() + 1500;
        return;
      }

      if (event.pointerType === "touch") {
        var item = event.target.closest
          ? event.target.closest(".highlight-item")
          : null;
        window.clearTimeout(touchPopTimer);
        if (!item || item === poppedItem) {
          setPoppedItem(null, true);
        } else {
          setPoppedItem(item, false);
          touchPopTimer = window.setTimeout(function () {
            setPoppedItem(null, true);
          }, 4000);
        }
      }
    });

    // Tap outside strip on touch releases pop
    document.addEventListener("pointerdown", function (event) {
      if (
        poppedItem &&
        event.pointerType === "touch" &&
        !track.contains(event.target)
      ) {
        window.clearTimeout(touchPopTimer);
        setPoppedItem(null, true);
      }
    });

    // Keyboard accessibility
    track.addEventListener("focusin", function (event) {
      var item = event.target.closest ? event.target.closest(".highlight-item") : null;
      if (item && !isReducedMotion()) {
        setPoppedItem(item, false);
        scrollItemIntoView(item);
      }
    });

    track.addEventListener("focusout", function (event) {
      var related = event.relatedTarget;
      if (!related || !track.contains(related)) {
        setPoppedItem(null, true);
      }
    });

    track.addEventListener("keydown", function (event) {
      var item = event.target.closest ? event.target.closest(".highlight-item") : null;
      if (!item) {
        return;
      }

      if (event.key === "Escape") {
        setPoppedItem(null, true);
        item.blur();
        return;
      }

      var idx = primaryItems.indexOf(item);
      if (idx === -1) {
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        var next = primaryItems[(idx + 1) % primaryItems.length];
        next.focus();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        var prev =
          primaryItems[(idx - 1 + primaryItems.length) % primaryItems.length];
        prev.focus();
      }
    });

    window.addEventListener(
      "resize",
      function () {
        measureWidth();
        applyTrackTransform();
      },
      { passive: true }
    );

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        stopLoop();
      } else if (isInView) {
        measureWidth();
        startLoop();
      }
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        measureWidth();
      });
    }
  }

  function init() {
    section = document.getElementById("highlights");
    if (!section) {
      return;
    }

    strip = section.querySelector(".highlights-strip");
    track = section.querySelector(".highlights-track");
    toggleBtn = document.getElementById("highlights-toggle");
    if (!strip || !track) {
      return;
    }

    renderItems();
    measureWidth();
    bindEvents();

    if (isReducedMotion()) {
      return;
    }

    if (!("IntersectionObserver" in window)) {
      isInView = true;
      startLoop();
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i += 1) {
          if (entries[i].isIntersecting) {
            isInView = true;
            measureWidth();
            startLoop();
          } else {
            isInView = false;
            stopLoop();
          }
        }
      },
      {
        root: null,
        threshold: 0.05
      }
    );

    observer.observe(section);
  }

  window.PortfolioHighlights = {
    init: init
  };
})();
