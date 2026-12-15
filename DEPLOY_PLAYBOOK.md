# Mile 51 — GitHub & Render Deployment Playbook

**Mile 51** is a 100% static web app (HTML/CSS/Three.js + sprite/texture assets, no build step or backend server required), so it deploys cleanly as a free **Render Static Site**.

---

## Part 1 — Create GitHub Repository & Push

1. Open https://github.com/new (signed into your GitHub account).
2. Set **Repository name** to `mile51` (Public or Private—Render supports both).
3. Leave **"Add a README file"** and **".gitignore"** unchecked (they are already in this folder).
4. Click **Create repository**.
5. Run these commands in Terminal (or paste your new repo URL in chat and let Antigravity push it):

```bash
cd /Users/paulmiddleton/Documents/mile51
git remote add origin https://github.com/<YOUR-GITHUB-USERNAME>/mile51.git
git push -u origin main
```

---

## Part 2 — Deploy on Render (Free Static Site)

1. Sign in to https://dashboard.render.com/ with your Render account.
2. Click **New +** → **Static Site** *(or **New +** → **Blueprint** to auto-import `render.yaml`)*.
3. Connect your GitHub account (if not already connected) and select the **`mile51`** repository.
4. Confirm the settings:
   - **Name**: `mile51` *(your live URL will be `https://mile51.onrender.com`)*
   - **Branch**: `main`
   - **Build Command**: *(leave blank)*
   - **Publish Directory**: `.`
5. Click **Create Static Site**. Render will deploy in ~15–30 seconds and give you a live HTTPS URL.

---

## Part 3 — Pushing Future Updates

Whenever you make changes to the game locally:

```bash
cd /Users/paulmiddleton/Documents/mile51
git add .
git commit -m "Describe your update"
git push
```

Render automatically detects every push to `main` and redeploys within ~30 seconds.

---

## Part 4 — Local Testing & Notes

- **Local preview server**:
  ```bash
  cd /Users/paulmiddleton/Documents/mile51
  python3 -m http.server 5173
  ```
  Then open http://localhost:5173/ (hard refresh with `Cmd+Shift+R` after edits).
- **Save data (`localStorage`)**: Browser saves are stored per-origin, so your live Render URL (`https://mile51.onrender.com`) keeps its own save slot separate from `http://localhost:5173/`.
