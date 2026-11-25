# Prototype lab

A small site for building and showing UI experiments. Each prototype is its own page in plain HTML, CSS and JavaScript. The home page lists them and previews the selected one live, with Fit, Tablet and Phone widths.

There is no build step and nothing to install.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Add a prototype

```bash
node scripts/new.mjs my-idea
```

This creates `prototypes/my-idea/index.html` from `template/index.html` and adds an entry at the top of `prototypes.js`. Edit the description and tags there, then build your idea in that one file.

Keep each prototype self-contained (inline CSS and JS) so it can be opened, shared or copied on its own.

## Put it live

**GitHub Pages**
1. Push this folder to a GitHub repo.
2. In the repo, go to Settings, then Pages.
3. Set the source to your main branch and the root folder, then save.

**Vercel or Netlify**
Import the repo and deploy. Leave the build command empty and set the output directory to `.` (the project root).

## Make it work for your portfolio

- Link each prototype from your portfolio with a one-line note on the decision you made, such as why you picked a spring over an ease.
- Add a short "what I'd change next" line to each description in `prototypes.js`.
- Keep adding small prototypes. A lab with ten polished pieces says more than one big project.

## Structure

```
index.html            the lab: list plus live preview
css/lab.css           lab styles
js/lab.js             renders the list and controls the preview
prototypes.js         the list of prototypes
prototypes/           one folder per prototype
template/index.html   starting point for new prototypes
scripts/new.mjs       creates a new prototype
```
