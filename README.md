# Najma Shanaaz S — Portfolio

Personal portfolio website for **Najma Shanaaz S** (final-year B.Sc. Computer Science student from Chennai, India), built with plain HTML5, CSS3, and vanilla ES6+ JavaScript — no frameworks, build tools, or npm dependencies.

Live URL: [https://najmashanaaz.github.io/Najma-shanaaz-Portfolio/](https://najmashanaaz.github.io/Najma-shanaaz-Portfolio/)

## Project Structure
```text
├── index.html
├── 404.html
├── css/
│   ├── variables.css
│   ├── base.css
│   ├── sky.css
│   ├── landscape.css
│   ├── navbar.css
│   ├── hero.css
│   ├── work.css
│   ├── education.css
│   ├── projects.css
│   ├── skills.css
│   ├── highlights.css
│   ├── contact.css
│   ├── cursor.css
│   └── music.css
├── js/
│   ├── theme.js
│   ├── sky.js
│   ├── landscape.js
│   ├── navbar.js
│   ├── hero.js
│   ├── work.js
│   ├── education.js
│   ├── projects.js
│   ├── skills.js
│   ├── highlights.js
│   ├── contact.js
│   ├── cursor.js
│   ├── music.js
│   └── main.js
└── assets/
    ├── favicon.svg
    ├── profile/profile.jpg.jpeg
    ├── highlights/
    ├── skills/
    ├── audio/
    └── Najma_Shanaaz_Resume.pdf   # Add resume PDF here
```

## Run Locally
Because all paths are relative and scripts use standard `<script defer>`, you can preview the site in two ways:
1. **Local static server (recommended):**
   ```bash
   python -m http.server 8080
   ```
   Then visit `http://localhost:8080`.
2. **Direct file open:** Open `index.html` directly in your browser.

## Deploy to GitHub Pages
1. Commit and push all files to the `main` branch of `najmashanaaz/Najma-shanaaz-Portfolio`.
2. On GitHub, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
5. Once published, the site will be live at `https://najmashanaaz.github.io/Najma-shanaaz-Portfolio/`.
