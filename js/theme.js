/* ==========================================================================
   Theme Controller (Dark: late-night sky | Light: evening sky)
   Handles toggling, localStorage persistence, meta theme-color syncing,
   and accessible ARIA state on the ThemeToggle button.
   ========================================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "portfolio-theme";
  var THEMES = {
    dark: {
      metaColor: "#020617",
      labelText: "Dark",
      nextAriaLabel: "Switch to evening light theme",
      pressed: "false"
    },
    light: {
      metaColor: "#5b6aa8",
      labelText: "Light",
      nextAriaLabel: "Switch to late-night dark theme",
      pressed: "true"
    }
  };

  /**
   * Read saved theme from localStorage safely.
   * Returns "dark", "light", or null if unavailable/unset.
   */
  function getSavedTheme() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      return saved === "dark" || saved === "light" ? saved : null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Save user's explicit theme choice to localStorage safely.
   */
  function saveTheme(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      // Ignore storage errors in restricted environments
    }
  }

  /**
   * Resolve initial theme: saved choice -> prefers-color-scheme -> dark.
   */
  function resolvePreferredTheme() {
    var saved = getSavedTheme();
    if (saved) {
      return saved;
    }
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: light)").matches
    ) {
      return "light";
    }
    return "dark";
  }

  /**
   * Read the active theme from <html data-theme="...">, falling back safely.
   */
  function getTheme() {
    var current = document.documentElement.getAttribute("data-theme");
    return current === "light" || current === "dark"
      ? current
      : resolvePreferredTheme();
  }

  /**
   * Update toggle button ARIA attributes and visible label.
   */
  function syncToggleUI(theme) {
    var toggleBtn = document.getElementById("theme-toggle");
    if (!toggleBtn) {
      return;
    }

    var config = THEMES[theme] || THEMES.dark;
    toggleBtn.setAttribute("aria-pressed", config.pressed);
    toggleBtn.setAttribute("aria-label", config.nextAriaLabel);

    var textEl = toggleBtn.querySelector(".theme-toggle__text");
    if (textEl) {
      textEl.textContent = config.labelText;
    }
  }

  /**
   * Apply a theme to <html>, update <meta name="theme-color">, and sync UI.
   */
  function applyTheme(theme, options) {
    var normalized = theme === "light" ? "light" : "dark";
    var shouldPersist = options && options.persist === true;

    document.documentElement.setAttribute("data-theme", normalized);

    var metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute("content", THEMES[normalized].metaColor);
    }

    syncToggleUI(normalized);

    if (shouldPersist) {
      saveTheme(normalized);
    }

    return normalized;
  }

  /**
   * Toggle between dark and light themes and persist the choice.
   */
  function toggleTheme() {
    var nextTheme = getTheme() === "dark" ? "light" : "dark";
    return applyTheme(nextTheme, { persist: true });
  }

  /**
   * Initialize theme controls and OS color-scheme listener.
   */
  function init() {
    var activeTheme = getTheme();
    applyTheme(activeTheme, { persist: false });

    var toggleBtn = document.getElementById("theme-toggle");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", toggleTheme);
    }

    // Follow OS preference changes only if the user hasn't stored an explicit choice
    if (window.matchMedia) {
      var colorSchemeQuery = window.matchMedia("(prefers-color-scheme: light)");
      var handleSystemChange = function (event) {
        if (getSavedTheme() === null) {
          applyTheme(event.matches ? "light" : "dark", { persist: false });
        }
      };

      if (typeof colorSchemeQuery.addEventListener === "function") {
        colorSchemeQuery.addEventListener("change", handleSystemChange);
      } else if (typeof colorSchemeQuery.addListener === "function") {
        colorSchemeQuery.addListener(handleSystemChange);
      }
    }
  }

  window.PortfolioTheme = {
    init: init,
    getTheme: getTheme,
    applyTheme: applyTheme,
    toggleTheme: toggleTheme
  };
})();
