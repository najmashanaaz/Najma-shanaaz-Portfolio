# Project Context — Najma Shanaaz S Portfolio

## Overview & Stack
- **Owner**: Najma Shanaaz S (final-year B.Sc. Computer Science student from Chennai — Python, AI/ML, full-stack, UI/UX).
- **Stack**: Plain HTML, CSS, and vanilla JavaScript only. No frameworks, no Tailwind, no npm, no build step.
- **Deployment**: Must run via `file://` (`index.html`), local server, and GitHub Pages (`https://najmashanaaz.github.io/Najma-shanaaz-Portfolio/`).
  - **All paths must be relative** (no leading `/`) and **match exact file casing**.

## Rules for Future Tasks
1. Read `PROJECT_CONTEXT.md` first; change only the files the task names.
2. Keep plain HTML, CSS, and vanilla JS; keep all paths relative.
3. Keep both `dark` and `light` themes working with WCAG AA contrast.
4. Animate only `transform` and `opacity`; respect `prefers-reduced-motion`.
5. **Do not re-add intentionally removed features**: hero stats strip, hero "Scroll" indicator, click sound toggle/audio, footer music credit line, or background mountains.

## Design Direction & Architecture
- **Themes**: `<html data-theme="dark|light">`, driven by CSS variables in `css/variables.css`, 600–700ms crossfades, no flash on load (inline `<head>` script), persisted in `localStorage("portfolio-theme")`.
  - `dark`: Late-night starry sky (`#020617` → `#12307a`), twinkling canvas stars, 7 round bright stars, 5 drifting cumulus clouds, shooting stars.
  - `light`: Evening sky (`#5b6aa8` → `#c9a0b9` → `#ffb98a`), horizon glow, 2 faint stars, 5 blurred warm clouds.
- **Sky & Landscape**: `#sky` is fixed (`z-index: -1`) behind all content. Grassland (hills, left oak tree, swaying grass tufts, pale-blue flowers, fireflies/pollen) lives **only** inside `<footer id="landscape-footer">`.
- **Typography & Glass**: `Cormorant Garamond` (`700`, `--font-name`, hero `<h1>` only), `Fraunces` (headings & footer quote, `--font-heading`), and `DM Sans` (body, `--font-body`). Glass cards use `var(--glass-bg)`, `var(--glass-border)`, `backdrop-filter: blur(14px)` + `-webkit-backdrop-filter: blur(14px)`.
- **Sections (nav order)**: `About` (`#about`), `Work` (`#work`), `Education` (`#education`), `Projects` (`#projects`), `Skills` (`#skills`), `Highlights` (`#highlights`), `Contact` (`#contact`).

## File Map
- `index.html` — Single-page markup, inline pre-paint theme script, sections, footer, `<audio>`, custom cursor.
- `404.html` — Standalone glassmorphic 404 page.
- `css/`
  - `variables.css` — Theme tokens (`--sky-*`, `--text`, `--accent`, `--accent-text`, `--glass-*`, landscape palette).
  - `base.css` — Reset, typography, `.skip-link`, `.sr-only`, `.theme-toggle`, `.site-footer__pill`, reduced-motion rules.
  - `sky.css` / `landscape.css` — Fixed sky backdrop (pre-softened CSS radial-gradient clouds without `contain: paint`) and footer-only normal-flow quote + `.landscape-footer__stage` grassland.
  - `navbar.css` — Floating glass pill navbar, mobile full-width link row (2-row wrap `<360px`), sliding `.navbar__indicator`.
  - `hero.css`, `work.css`, `education.css`, `projects.css`, `skills.css`, `highlights.css`, `contact.css` — Section styles.
  - `cursor.css` — Fine-pointer star cursor, trail sparkles, click bursts.
  - `music.css` — Navbar `.music-control` (left of `#theme-toggle`), 40px equalizer button, downward tooltip & volume popover.
- `js/` (IIFEs exposing `window.Portfolio*`, initialized in `js/main.js` on `DOMContentLoaded`)
  - `main.js` — `window.Portfolio.prefersReducedMotion()` and module bootstrapper.
  - `theme.js` — `PortfolioTheme` (toggle, `localStorage`, `meta[name="theme-color"]`).
  - `sky.js` — `PortfolioSky` (220-star canvas, shooting stars, mouse parallax).
  - `landscape.js` — `PortfolioLandscape` (scroll reveal, `#landscape-quote` fade-in, seeded grass/flowers, particles, wind gusts).
  - `navbar.js` — `PortfolioNavbar` (`.scrolled`, `IntersectionObserver` active link, indicator).
  - `hero.js` — `PortfolioHero` (typewriter roles, avatar fallback).
  - `work.js` — `PortfolioWork` (scroll reveals, timeline progress, Design Lead "See my work" gallery modal `#work-gallery-modal`, and "Check their social" placeholder link `#shebuilds-social-link`).
  - `education.js`, `projects.js`, `contact.js` — Scroll reveals, placeholder links, email copy.
  - `skills.js` — `PortfolioSkills` (spring-repulsion physics, collisions, sparkles, keyboard focus lock).
  - `highlights.js` — `PortfolioHighlights` (rAF marquee, pop-out, drag, pause toggle).
  - `cursor.js` — `PortfolioCursor` (star cursor, trail, leaf-dust click burst).
  - `music.js` — `PortfolioMusic` (plain `<audio preload="auto">`, autostarts on load with first-gesture synchronous `play()` fallback, `localStorage("music") = "off"` when paused, theme crossfade, volume).
- `assets/` — `favicon.svg`, `resume.pdf`, `profile/profile.jpg.jpeg`, `audio/`, `design/` (9 `.jpg.png` files), `highlights/`, `skills/` (16 SVGs).

## Conventions
- **JS Modules**: Plain IIFEs (`(function () { "use strict"; ... window.PortfolioX = { init: init }; })();`) registered in `js/main.js`.
- **Adding Design Work**: Edit `DESIGN_WORK` under `// EDIT YOUR DESIGN WORK HERE` in `js/work.js` (`src`, `alt`, `caption`).
- **Adding a Highlight**: Edit the `HIGHLIGHTS_DATA` array under `// EDIT YOUR HIGHLIGHTS HERE` in `js/highlights.js` (`title`, `info`, `image`, `type`: `"event"|"award"|"paper"`, optional `ariaLabel`, optional `details` — omitted when empty), and place `highlight-N.jpg` in `assets/highlights/`.
- **Adding a Project**: Duplicate a `<li class="projects-grid__item">` block in `index.html` under `#projects` (`.project-card__label`, optional `.project-card__status`, `.project-card__title`, `.project-card__subtitle`, `.project-card__desc`, `.project-card__links`). Placeholder `href="#"` links are automatically styled/prevented by `js/projects.js`.
