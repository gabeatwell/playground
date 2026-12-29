# Atwell Playground

A small static site for building, showing and sharing UI experiments. Every
prototype is a plain HTML/CSS/JS page; the home page renders a live index of
them with a resizable preview frame, and a separate code editor page lets you
sketch HTML/CSS/JS with a live preview.

The project is intentionally dependency-light: no framework, no bundler and no
build step. The only runtime JavaScript in the lab itself is the list/preview
logic, the prototype manifest and the editor (which vendors CodeMirror 5).

## How it works

There are two entry points:

- `index.html` — the lab: a sidebar list of prototypes plus a live preview stage
- `editor/index.html` — a three-pane HTML / CSS / JS editor with live preview

### The lab (`index.html`, `css/lab.css`, `js/lab.js`)

- Reads `window.PROTOTYPES` from `prototypes.js` and renders the sidebar list
  (title, one-line description, tags, month/year, newest first).
- Selection is hash-based (`#slug`), so each prototype has a shareable URL. On
  selection it updates the iframe `src` to `prototypes/<slug>/index.html`, the
  stage title/description, the "Open full page" link and `document.title`.
- Preview controls: **Fit** (100%), **Tablet** (820px) and **Phone** (390px)
  set a `--frame-w` custom property on the frame wrapper; the width change is
  animated with a cubic-bezier unless reduced motion is requested.
- Styling: Bricolage Grotesque (variable font from Google Fonts), light/dark
  tokens via `prefers-color-scheme`, native CSS nesting, responsive collapse to
  a single column below 900px.
- Accessibility basics: skip-free single `<main>`, `aria-current` on the active
  list item, `aria-pressed` on the size buttons, visible `:focus-visible`
  outlines, `prefers-reduced-motion` fallbacks.

### Prototype manifest (`prototypes.js`)

`prototypes.js` is auto-generated from each prototype's own `index.html`:
`<title>`, `<meta name="description">`, `<meta name="tags">` (comma-separated)
and `<meta name="date">`. The generator is `scripts/build-manifest.mjs`:

- Scans every directory in `prototypes/`.
- Self-heals missing head metadata in each prototype's `index.html` (title,
  description, tags, date) so a prototype created by hand still appears.
- Formats dates as "Mon YYYY" and sorts newest first.
- Supports `--watch` to rebuild on changes.

Because the file is generated, edit the prototype's HTML metadata instead of
editing `prototypes.js` by hand (after running the script or `scripts/new.mjs`).

### Prototypes (`prototypes/<slug>/`)

Each prototype is a self-contained page under its own folder. It can inline
CSS and JS in one `index.html` (the template's recommendation, so a prototype
can be opened, shared or copied on its own) or keep `style.css` / `script.js`
alongside it. Current set:

- **spring-toggle** — mass-spring-damper editor: tune stiffness/damping, see
  the simulated response curve, copy the generated CSS `linear()` easing, and
  watch an ease vs. spring toggle plus an animated ball and synced playhead.
- **easing-curve** — draggable cubic-bezier editor with control points,
  presets and copyable CSS.
- **skeleton-morph** — a skeleton loading state that morphs into real content.
- **animation-checklist** — a checklist of considerations for animation work.
- **expanding-bottom-nav** — an expanding bottom navigation.
- **image-transitions** — expand, delete and restore images.
- **image-zoom** — image zoom interactions (uses GSAP from a CDN).
- **vertical-text** — vertical text animation (GSAP).
- **mobile-video** — mobile video simulation (GSAP + SplitText).
- **streaming-chat** — a simulated streaming chat response.

Prototypes are styled to match the lab (same palette tokens, Bricolage
Grotesque, `:focus-visible`, reduced-motion fallbacks) and use native CSS
nesting where it improves readability. Some prototypes load GSAP or fonts from
a CDN; everything else is local.

#### Spring toggle details

`prototypes/spring-toggle` is the most involved prototype:

- The spring is a mass-spring-damper with mass 1, integrated at 240 Hz until it
  settles (position within 0.002 and velocity within 0.01).
- The step response is sampled into a ~48-point `linear()` easing written to
  `--spring-ease` / `--spring-dur` on `:root`; browsers without `linear()`
  fall back to a cubic-bezier overshoot curve and show a note.
- Two comparison switches (fixed 200 ms `ease` vs. the live spring), plus a
  "Spring in action" ball on a rail, a Play button, and stats for duration,
  overshoot percentage and damping regime (from ζ = c / 2√k).
- The response graph can trace the curve in sync with the toggle knobs in
  either direction, and the ball's travel is scaled by the simulated peak so
  even heavily underdamped springs stay inside the rail.
- Reduced motion disables the playhead and collapses transitions to 1 ms.

### The editor (`editor/`)

- `editor/index.html` — layout: three editor panes (HTML, CSS, JS), draggable
  vertical/horizontal dividers, and a live preview iframe.
- `editor/vendor/codemirror` — vendored CodeMirror 5 with XML, CSS, JS and
  HTML-mixed modes plus match-brackets, close-brackets and close-tags addons.
- `editor/script.js` — editor setup and tooling:
    - Live preview rebuilt into the iframe via `srcdoc` on a 250 ms debounce;
      a small injected bootstrap script forwards runtime errors and
      `console.error` calls to the parent status bar.
    - Code is persisted in `localStorage` under a single key and restored on load.
    - Each pane can be saved to a real file (`index.html`, `style.css`,
      `script.js`) using the File System Access API when available, with file
      handles persisted in IndexedDB; otherwise it downloads the file.
    - Emmet-style abbreviation expansion for HTML (tags, ids, classes, nesting,
      siblings, multiplication) and CSS shorthand expansion (spacing, sizing,
      colors, borders, flex/grid, transforms, animation, etc.), bound to the
      editor's keymaps.
    - Pane split sizes are draggable and persisted; layout stacks on narrow
      viewports.
- `editor/theme.js` — dark/light theme toggle persisted under
  `showcase-theme` (defaults to dark), applied via `data-theme` on `<html>`.

### Scripts

- `scripts/new.mjs <slug>` — validates the slug (lowercase letters, numbers,
  dashes), creates `prototypes/<slug>/index.html` from `template/index.html`,
  fills in the title/date placeholders and inserts a manifest entry at the top
  of `prototypes.js`.
- `scripts/build-manifest.mjs` (flags: `--watch`) — regenerates `prototypes.js`
  from prototype metadata as described above.
- `scripts/deploy.mjs ["commit message"]` — regenerates the manifest, runs
  `git add -A`, skips if nothing changed, otherwise commits and pushes; the
  push triggers the host's auto-deploy. The default commit message is a UTC
  timestamp.

### Hosting note

The site is static, so the project root is the web root. Prototypes reference
their `style.css` / `script.js` with relative paths (`./style.css`); the host
must keep a trailing slash on directory URLs (e.g. Vercel `trailingSlash: true`
in `vercel.json`) so `/prototypes/<slug>` resolves those assets from the
prototype folder instead of the parent directory. GitHub Pages already adds the
trailing slash for directory indexes.

## Structure
