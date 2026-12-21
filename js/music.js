/* ==========================================================================
   Background Music Controller (Autoplay + First-Gesture Fallback)
   Cross-browser compatible (Brave, Chrome, Firefox, Safari).

   Brave-safe design:
   1. Plain <audio preload="auto"> + audio.volume only (no AudioContext /
      createMediaElementSource routing).
   2. On DOMContentLoaded, attempts audio.play() on the active theme's track
      at volume 0 and fades in to targetVolume (default 0.25) over 2s.
   3. If blocked (NotAllowedError), pulses the music button and registers
      one-time capture listeners on pointerdown, touchend, keydown, click.
      Inside that handler, audio.play() is called SYNCHRONOUSLY as the first
      action without preventDefault() or stopPropagation().
   4. Respects visitor pause choice via localStorage("music") = "off".
   ========================================================================== */

(function () {
  "use strict";

  var KEY_PREF = "music";
  var KEY_VOLUME = "portfolio-music-volume";

  var DEFAULT_VOLUME = 0.25;
  var FADE_IN_MS = 2000;
  var FADE_OUT_MS = 1000;
  var CROSSFADE_MS = 1500;
  var LONG_PRESS_MS = 450;

  var GESTURE_EVENTS = ["pointerdown", "touchend", "keydown", "click"];

  var controlWrap = null;
  var toggleBtn = null;
  var tooltipEl = null;
  var volumeSlider = null;
  var nightAudio = null;
  var eveningAudio = null;

  var targetVolume = DEFAULT_VOLUME;
  var wantPlaying = false;
  var canCrossfadeOnTheme = false;
  var pausedByVisibility = false;
  var isWaitingForGesture = false;
  var errorMessage = "";

  var nightFailed = false;
  var eveningFailed = false;

  var rampRafs = new Map();
  var longPressTimer = 0;
  var ignoreNextClick = false;
  var gestureListenersActive = false;

  function safeGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function safeSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      // Ignore storage errors in restricted contexts
    }
  }

  function isReducedMotion() {
    return Boolean(
      window.Portfolio &&
        typeof window.Portfolio.prefersReducedMotion === "function" &&
        window.Portfolio.prefersReducedMotion()
    );
  }

  function isLightTheme() {
    return document.documentElement.getAttribute("data-theme") === "light";
  }

  function isAudioActuallyPlaying() {
    var nightActive = Boolean(nightAudio && !nightAudio.paused && !nightAudio.ended);
    var eveningActive = Boolean(
      eveningAudio && !eveningAudio.paused && !eveningAudio.ended
    );
    return nightActive || eveningActive;
  }

  function getActiveAudio() {
    if (isLightTheme()) {
      if (!eveningFailed && eveningAudio) return eveningAudio;
      if (!nightFailed && nightAudio) return nightAudio;
    } else {
      if (!nightFailed && nightAudio) return nightAudio;
      if (!eveningFailed && eveningAudio) return eveningAudio;
    }
    return null;
  }

  function getInactiveAudio(active) {
    if (active === nightAudio && !eveningFailed) return eveningAudio;
    if (active === eveningAudio && !nightFailed) return nightAudio;
    return null;
  }

  function syncUI() {
    if (!toggleBtn) {
      return;
    }

    var playing = isAudioActuallyPlaying();
    toggleBtn.classList.toggle("is-playing", playing);
    toggleBtn.classList.toggle(
      "is-waiting-gesture",
      !playing && isWaitingForGesture && !isReducedMotion()
    );
    toggleBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    toggleBtn.setAttribute(
      "aria-label",
      playing ? "Pause background music" : "Play background music"
    );

    if (tooltipEl) {
      if (playing) {
        tooltipEl.textContent = "Music: on";
      } else if (isWaitingForGesture) {
        tooltipEl.textContent = "Music will start when you click anywhere";
      } else if (errorMessage) {
        tooltipEl.textContent = errorMessage;
      } else {
        tooltipEl.textContent = "Music: off";
      }
    }
  }

  function formatPlayError(err, audioEl) {
    var name = err && err.name ? err.name : "Error";
    if (name === "NotAllowedError") {
      return "Tap the music button to play";
    }
    if (name === "NotSupportedError" || (audioEl && audioEl.error)) {
      return "Music file not found or unsupported";
    }
    return "Couldn't play the music";
  }

  /* ------------------------------------------------------------------------
     Volume Ramp (requestAnimationFrame + direct fallback)
     ------------------------------------------------------------------------ */

  function clampVol(v) {
    return Math.max(0, Math.min(1, v));
  }

  function cancelRamp(audio) {
    var id = rampRafs.get(audio);
    if (id) {
      window.cancelAnimationFrame(id);
      rampRafs.delete(audio);
    }
  }

  function rampVolume(audio, toVolume, durationMs, onComplete) {
    if (!audio) {
      if (onComplete) onComplete();
      return;
    }

    cancelRamp(audio);

    var clampedTarget = clampVol(toVolume);
    var fromVolume = clampVol(audio.volume);

    if (durationMs <= 0 || Math.abs(clampedTarget - fromVolume) < 0.002) {
      audio.volume = clampedTarget;
      if (onComplete) onComplete();
      return;
    }

    var startTime = null;

    function step(timestamp) {
      try {
        if (startTime === null) {
          startTime = timestamp;
        }
        var progress = Math.min(1, (timestamp - startTime) / durationMs);
        audio.volume = clampVol(fromVolume + (clampedTarget - fromVolume) * progress);

        if (progress < 1) {
          rampRafs.set(audio, window.requestAnimationFrame(step));
        } else {
          rampRafs.delete(audio);
          audio.volume = clampedTarget;
          if (onComplete) onComplete();
        }
      } catch (error) {
        rampRafs.delete(audio);
        audio.volume = clampedTarget;
        if (onComplete) onComplete();
      }
    }

    try {
      rampRafs.set(audio, window.requestAnimationFrame(step));
    } catch (error) {
      audio.volume = clampedTarget;
      if (onComplete) onComplete();
    }
  }

  /* ------------------------------------------------------------------------
     First-Gesture Fallback Listeners
     ------------------------------------------------------------------------ */

  function removeGestureListeners() {
    if (!gestureListenersActive) {
      return;
    }
    gestureListenersActive = false;
    for (var i = 0; i < GESTURE_EVENTS.length; i += 1) {
      document.removeEventListener(GESTURE_EVENTS[i], onFirstUserGesture, true);
    }
  }

  function registerGestureListeners() {
    if (gestureListenersActive) {
      return;
    }
    gestureListenersActive = true;
    for (var i = 0; i < GESTURE_EVENTS.length; i += 1) {
      document.addEventListener(GESTURE_EVENTS[i], onFirstUserGesture, {
        once: true,
        capture: true
      });
    }
  }

  function onFirstUserGesture(event) {
    // Let the music button's own click handler toggle playback cleanly
    if (
      event &&
      event.target &&
      typeof event.target.closest === "function" &&
      event.target.closest("#music-toggle")
    ) {
      if (event.type === "click") {
        removeGestureListeners();
      }
      return;
    }

    removeGestureListeners();

    if (safeGet(KEY_PREF) === "off") {
      isWaitingForGesture = false;
      syncUI();
      return;
    }

    // Call play() SYNCHRONOUSLY as the very first action in the gesture handler
    playTrackSynchronously(getActiveAudio(), FADE_IN_MS, false);
  }

  /* ------------------------------------------------------------------------
     Playback Controls
     ------------------------------------------------------------------------ */

  function playTrackSynchronously(audio, fadeMs, isExplicitButtonClick) {
    if (!audio) {
      isWaitingForGesture = false;
      wantPlaying = false;
      errorMessage = "Music file not found or unsupported";
      syncUI();
      return;
    }

    cancelRamp(audio);
    audio.muted = false;
    audio.volume = 0;

    var playPromise;
    try {
      playPromise = audio.play();
    } catch (err) {
      console.warn("Background music play() error:", err && err.name ? err.name : err);
      isWaitingForGesture = false;
      wantPlaying = false;
      errorMessage = formatPlayError(err, audio);
      syncUI();
      return;
    }

    var onStarted = function () {
      isWaitingForGesture = false;
      errorMessage = "";
      wantPlaying = true;
      canCrossfadeOnTheme = true;
      if (isExplicitButtonClick) {
        safeSet(KEY_PREF, "on");
      }
      rampVolume(audio, targetVolume, fadeMs || FADE_IN_MS);
      syncUI();
    };

    var onRejected = function (err) {
      console.warn(
        "Background music play() rejected:",
        err && err.name ? err.name : err
      );
      isWaitingForGesture = false;
      wantPlaying = false;
      errorMessage = formatPlayError(err, audio);
      syncUI();
    };

    if (playPromise && typeof playPromise.then === "function") {
      playPromise.then(onStarted).catch(onRejected);
    } else {
      onStarted();
    }
  }

  function attemptAutoplay() {
    var audio = getActiveAudio();
    if (!audio) {
      errorMessage = "Music file not found or unsupported";
      syncUI();
      return;
    }

    cancelRamp(audio);
    audio.muted = false;
    audio.volume = 0;

    var playPromise;
    try {
      playPromise = audio.play();
    } catch (err) {
      var errName = err && err.name ? err.name : "Error";
      console.warn("Background music autoplay blocked:", errName);
      isWaitingForGesture = true;
      wantPlaying = false;
      registerGestureListeners();
      syncUI();
      return;
    }

    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(function () {
          isWaitingForGesture = false;
          errorMessage = "";
          wantPlaying = true;
          canCrossfadeOnTheme = true;
          rampVolume(audio, targetVolume, FADE_IN_MS);
          syncUI();
        })
        .catch(function (err) {
          var errName = err && err.name ? err.name : "Error";
          console.warn("Background music autoplay blocked:", errName);
          wantPlaying = false;
          if (errName === "NotAllowedError") {
            isWaitingForGesture = true;
            registerGestureListeners();
          } else {
            isWaitingForGesture = false;
            errorMessage = formatPlayError(err, audio);
          }
          syncUI();
        });
    } else {
      isWaitingForGesture = false;
      errorMessage = "";
      wantPlaying = true;
      canCrossfadeOnTheme = true;
      rampVolume(audio, targetVolume, FADE_IN_MS);
      syncUI();
    }
  }

  function stopMusic(fadeMs, persistOff) {
    wantPlaying = false;
    isWaitingForGesture = false;
    removeGestureListeners();

    if (persistOff) {
      safeSet(KEY_PREF, "off");
    }

    [nightAudio, eveningAudio].forEach(function (audio) {
      if (!audio) return;
      if (!audio.paused) {
        rampVolume(audio, 0, fadeMs || FADE_OUT_MS, function () {
          audio.pause();
          syncUI();
        });
      } else {
        cancelRamp(audio);
        audio.volume = 0;
      }
    });

    syncUI();
  }

  function handleMusicButtonClick() {
    if (ignoreNextClick) {
      ignoreNextClick = false;
      return;
    }

    removeGestureListeners();
    isWaitingForGesture = false;

    if (isAudioActuallyPlaying() || wantPlaying) {
      stopMusic(FADE_OUT_MS, true);
      return;
    }

    // Call play() synchronously as the very first action in the click handler
    playTrackSynchronously(getActiveAudio(), FADE_IN_MS, true);
  }

  /* ------------------------------------------------------------------------
     Theme Crossfade
     ------------------------------------------------------------------------ */

  function handleThemeChange() {
    if (!canCrossfadeOnTheme || (!wantPlaying && !isAudioActuallyPlaying())) {
      return;
    }

    var incoming = getActiveAudio();
    var outgoing = getInactiveAudio(incoming);

    if (!incoming || !outgoing || incoming === outgoing) {
      return;
    }

    cancelRamp(incoming);
    incoming.muted = false;
    incoming.volume = 0;

    var playPromise;
    try {
      playPromise = incoming.play();
    } catch (err) {
      console.warn("Theme crossfade play() threw:", err && err.name ? err.name : err);
      return;
    }

    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(function () {
          rampVolume(incoming, targetVolume, CROSSFADE_MS);
          if (!outgoing.paused) {
            rampVolume(outgoing, 0, CROSSFADE_MS, function () {
              outgoing.pause();
              syncUI();
            });
          }
        })
        .catch(function (err) {
          console.warn(
            "Theme crossfade play() rejected:",
            err && err.name ? err.name : err
          );
        });
    } else {
      rampVolume(incoming, targetVolume, CROSSFADE_MS);
      if (!outgoing.paused) {
        rampVolume(outgoing, 0, CROSSFADE_MS, function () {
          outgoing.pause();
          syncUI();
        });
      }
    }
  }

  /* ------------------------------------------------------------------------
     Volume Slider & Touch Long-Press
     ------------------------------------------------------------------------ */

  function setupVolumeControl() {
    var savedVol = parseFloat(safeGet(KEY_VOLUME));
    if (!isNaN(savedVol) && savedVol >= 0 && savedVol <= 1) {
      targetVolume = savedVol;
    }

    if (volumeSlider) {
      volumeSlider.value = String(Math.round(targetVolume * 100));
      volumeSlider.addEventListener("input", function () {
        var val = parseInt(volumeSlider.value, 10);
        targetVolume = clampVol((isNaN(val) ? 25 : val) / 100);
        safeSet(KEY_VOLUME, targetVolume.toFixed(2));

        var active = getActiveAudio();
        if (isAudioActuallyPlaying() && active) {
          cancelRamp(active);
          active.volume = targetVolume;
        }
      });
    }

    if (toggleBtn && controlWrap) {
      toggleBtn.addEventListener(
        "pointerdown",
        function (event) {
          if (event.pointerType === "mouse") {
            return;
          }
          longPressTimer = window.setTimeout(function () {
            ignoreNextClick = true;
            controlWrap.classList.toggle("is-volume-open");
          }, LONG_PRESS_MS);
        },
        { passive: true }
      );

      var cancelLongPress = function () {
        if (longPressTimer) {
          window.clearTimeout(longPressTimer);
          longPressTimer = 0;
        }
      };

      toggleBtn.addEventListener("pointerup", cancelLongPress, { passive: true });
      toggleBtn.addEventListener("pointercancel", cancelLongPress, { passive: true });

      document.addEventListener("pointerdown", function (event) {
        if (
          controlWrap.classList.contains("is-volume-open") &&
          event.target &&
          typeof event.target.closest === "function" &&
          !event.target.closest(".music-control")
        ) {
          controlWrap.classList.remove("is-volume-open");
        }
      });

      document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") {
          return;
        }
        var hadOpen = controlWrap.classList.contains("is-volume-open");
        var hadFocus =
          document.activeElement && controlWrap.contains(document.activeElement);
        if (hadOpen) {
          controlWrap.classList.remove("is-volume-open");
        }
        if (hadFocus && typeof document.activeElement.blur === "function") {
          document.activeElement.blur();
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Error Handling & Initialization
     ------------------------------------------------------------------------ */

  function handleTrackError(which, audioEl) {
    var code = audioEl && audioEl.error ? audioEl.error.code : 0;
    console.warn("Audio error on", which, "track. MediaError code:", code);

    if (which === "night") {
      nightFailed = true;
    } else {
      eveningFailed = true;
    }

    if (nightFailed && eveningFailed) {
      wantPlaying = false;
      isWaitingForGesture = false;
      removeGestureListeners();
      errorMessage = "Music file not found or unsupported";
      syncUI();
    } else if (canCrossfadeOnTheme && wantPlaying) {
      playTrackSynchronously(getActiveAudio(), 600, false);
    }
  }

  function init() {
    controlWrap = document.getElementById("music-control");
    toggleBtn = document.getElementById("music-toggle");
    tooltipEl = document.getElementById("music-tooltip");
    volumeSlider = document.getElementById("music-volume");
    nightAudio = document.getElementById("music-night");
    eveningAudio = document.getElementById("music-evening");

    if (!toggleBtn || !nightAudio || !eveningAudio) {
      return;
    }

    nightAudio.volume = 0;
    eveningAudio.volume = 0;

    // Truthful button state synced to real media events
    nightAudio.addEventListener("playing", syncUI);
    nightAudio.addEventListener("pause", syncUI);
    eveningAudio.addEventListener("playing", syncUI);
    eveningAudio.addEventListener("pause", syncUI);

    nightAudio.addEventListener("error", function () {
      handleTrackError("night", nightAudio);
    });
    eveningAudio.addEventListener("error", function () {
      handleTrackError("evening", eveningAudio);
    });

    setupVolumeControl();
    syncUI();

    toggleBtn.addEventListener("click", handleMusicButtonClick);

    if (window.MutationObserver) {
      var themeObserver = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i += 1) {
          if (mutations[i].attributeName === "data-theme") {
            handleThemeChange();
            break;
          }
        }
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"]
      });
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (isAudioActuallyPlaying() || wantPlaying) {
          pausedByVisibility = true;
          stopMusic(300, false);
        }
      } else if (pausedByVisibility && safeGet(KEY_PREF) !== "off") {
        pausedByVisibility = false;
        playTrackSynchronously(getActiveAudio(), 1400, false);
      }
    });

    // Autostart by default unless the visitor previously paused
    if (safeGet(KEY_PREF) !== "off") {
      attemptAutoplay();
    }
  }

  window.PortfolioMusic = {
    init: init
  };
})();
