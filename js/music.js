/* ==========================================================================
   Optional Ambient Background Music Controller
   Cross-browser compatible (Brave, Chrome, Firefox, Safari).

   Brave-specific issues handled:
   1. Plain <audio> + audio.volume only: avoids AudioContext /
      createMediaElementSource routing, which Brave's fingerprinting
      protection can interfere with or silence.
   2. Synchronous play() inside the user click handler: called as the first
      action before any async work, fade setup, or state updates so Brave's
      strict autoplay/gesture check permits playback.
   3. Non-zero initial volume (0.01) + muted = false before play(), ramping
      to target only after play() resolves so Brave does not treat the stream
      as muted/inaudible.
   4. Explicit NotAllowedError tooltip prompting the visitor to check Brave's
      per-site Sound / Autoplay permission if blocked.
   ========================================================================== */

(function () {
  "use strict";

  var KEY_ENABLED = "portfolio-music-enabled";
  var KEY_VOLUME = "portfolio-music-volume";
  var KEY_NUDGED = "portfolio-music-nudged";

  var DEFAULT_VOLUME = 0.25;
  var INITIAL_AUDIBLE_VOL = 0.01;
  var FADE_IN_MS = 2000;
  var FADE_OUT_MS = 1000;
  var CROSSFADE_MS = 1500;
  var NUDGE_DELAY_MS = 4000;
  var LONG_PRESS_MS = 450;

  var controlWrap = null;
  var toggleBtn = null;
  var tooltipEl = null;
  var volumeSlider = null;
  var nightAudio = null;
  var eveningAudio = null;

  var targetVolume = DEFAULT_VOLUME;
  var wantPlaying = false;
  var userStartedWithClick = false;
  var pausedByVisibility = false;
  var pendingResume = false;
  var hasPressedOnce = false;
  var errorMessage = "";

  var nightFailed = false;
  var eveningFailed = false;

  var rampRafs = new Map();
  var nudgeTimer = 0;
  var longPressTimer = 0;
  var ignoreNextClick = false;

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
    toggleBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    toggleBtn.setAttribute(
      "aria-label",
      playing ? "Pause background music" : "Play background music"
    );

    if (tooltipEl) {
      tooltipEl.textContent = errorMessage
        ? errorMessage
        : playing
          ? "Music: on"
          : "Music: off";
    }
  }

  function formatPlayError(err, audioEl) {
    var name = err && err.name ? err.name : "Error";
    var msg = err && err.message ? err.message : String(err);
    console.error("Background music playback error:", name, msg, err);

    if (name === "NotAllowedError") {
      return "Your browser blocked the music. Check this site's Sound/Autoplay setting.";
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
     Playback Controls
     play() is called SYNCHRONOUSLY as the first action inside user gesture.
     ------------------------------------------------------------------------ */

  function playTrackSynchronously(audio, fadeMs) {
    if (!audio) {
      errorMessage = "Music file not found or unsupported";
      syncUI();
      return;
    }

    audio.muted = false;
    audio.volume = INITIAL_AUDIBLE_VOL;

    if (!hasPressedOnce) {
      hasPressedOnce = true;
      if (audio.readyState === 0) {
        audio.load();
      }
    }

    var playPromise;
    try {
      playPromise = audio.play();
    } catch (err) {
      wantPlaying = false;
      errorMessage = formatPlayError(err, audio);
      syncUI();
      return;
    }

    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(function () {
          errorMessage = "";
          wantPlaying = true;
          userStartedWithClick = true;
          safeSet(KEY_ENABLED, "true");
          stopNudgeForever();
          rampVolume(audio, targetVolume, fadeMs || FADE_IN_MS);
          syncUI();
        })
        .catch(function (err) {
          wantPlaying = false;
          errorMessage = formatPlayError(err, audio);
          syncUI();
        });
    } else {
      errorMessage = "";
      wantPlaying = true;
      userStartedWithClick = true;
      safeSet(KEY_ENABLED, "true");
      stopNudgeForever();
      rampVolume(audio, targetVolume, fadeMs || FADE_IN_MS);
      syncUI();
    }
  }

  function stopMusic(fadeMs, persistOff) {
    wantPlaying = false;
    if (persistOff) {
      safeSet(KEY_ENABLED, "false");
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

    pendingResume = false;

    if (isAudioActuallyPlaying() || wantPlaying) {
      stopMusic(FADE_OUT_MS, true);
      return;
    }

    // Call play() synchronously as the very first action in the click handler
    playTrackSynchronously(getActiveAudio(), FADE_IN_MS);
  }

  /* ------------------------------------------------------------------------
     Theme Crossfade (only resumes/crossfades if visitor already started music)
     ------------------------------------------------------------------------ */

  function handleThemeChange() {
    if (!userStartedWithClick || (!wantPlaying && !isAudioActuallyPlaying())) {
      return;
    }

    var incoming = getActiveAudio();
    var outgoing = getInactiveAudio(incoming);

    // If only one track exists/works, keep playing it with no crossfade
    if (!incoming || !outgoing || incoming === outgoing) {
      return;
    }

    cancelRamp(incoming);
    incoming.muted = false;
    incoming.volume = INITIAL_AUDIBLE_VOL;

    var playPromise;
    try {
      playPromise = incoming.play();
    } catch (err) {
      console.error("Theme crossfade play() threw:", err.name, err.message, err);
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
          console.error("Theme crossfade play() rejected:", err.name, err.message, err);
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
     First-Visit 4s Nudge & Saved-State Resume
     ------------------------------------------------------------------------ */

  function stopNudgeForever() {
    if (nudgeTimer) {
      window.clearTimeout(nudgeTimer);
      nudgeTimer = 0;
    }
    if (toggleBtn) {
      toggleBtn.classList.remove("is-nudging");
    }
    safeSet(KEY_NUDGED, "true");
  }

  function scheduleFirstVisitNudge() {
    if (safeGet(KEY_NUDGED) === "true" || isReducedMotion() || !toggleBtn) {
      return;
    }

    nudgeTimer = window.setTimeout(function () {
      if (!isAudioActuallyPlaying() && toggleBtn && safeGet(KEY_NUDGED) !== "true") {
        toggleBtn.classList.add("is-nudging");
        toggleBtn.addEventListener(
          "animationend",
          function () {
            toggleBtn.classList.remove("is-nudging");
          },
          { once: true }
        );
      }
    }, NUDGE_DELAY_MS);
  }

  function setupPendingResume() {
    if (safeGet(KEY_ENABLED) !== "true") {
      return;
    }

    pendingResume = true;
    var resumeOnGesture = function (event) {
      if (!pendingResume) {
        return;
      }
      pendingResume = false;
      if (
        toggleBtn &&
        event.target &&
        typeof event.target.closest === "function" &&
        event.target.closest("#music-toggle")
      ) {
        return;
      }
      playTrackSynchronously(getActiveAudio(), FADE_IN_MS);
    };

    document.addEventListener("pointerdown", resumeOnGesture, {
      capture: true,
      once: true
    });
    document.addEventListener("keydown", resumeOnGesture, {
      capture: true,
      once: true
    });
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
    }
  }

  /* ------------------------------------------------------------------------
     Error Handling & Media Event Sync
     ------------------------------------------------------------------------ */

  function handleTrackError(which, audioEl) {
    var code = audioEl && audioEl.error ? audioEl.error.code : 0;
    console.error("Audio error on", which, "track. MediaError code:", code);

    if (which === "night") {
      nightFailed = true;
    } else {
      eveningFailed = true;
    }

    if (nightFailed && eveningFailed) {
      wantPlaying = false;
      errorMessage = "Music file not found or unsupported";
      syncUI();
    } else if (userStartedWithClick && wantPlaying) {
      playTrackSynchronously(getActiveAudio(), 600);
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
      } else if (pausedByVisibility && userStartedWithClick) {
        pausedByVisibility = false;
        playTrackSynchronously(getActiveAudio(), 1400);
      }
    });

    setupPendingResume();
    scheduleFirstVisitNudge();
  }

  window.PortfolioMusic = {
    init: init
  };
})();
