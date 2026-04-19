# Hyper Pong

An arcade-style Pong + brick-breaker experience with profile progression, unlockable levels, visual effects, and optional backend-powered auth/profile sync.

## Live Website

After GitHub Pages is enabled, the site will be available at:

**https://sharancode3.github.io/Hyper-Pong/**

## Why Hyper Pong Is Fun

- Fast-paced arcade gameplay with 50 levels.
- Unlock progression system (score + level tracking).
- Theme customization and effect modes.
- Local save support via browser storage.
- Optional backend features: auth, profile sync, leaderboard, and levels API.

## Project Highlights

| Area | What You Get |
|------|---------------|
| Gameplay | Ball physics, paddle controls, level difficulty scaling |
| Profile | Player name, best score, highest unlocked level |
| Pages | Profile, Games, Levels, About, Credits, Auth |
| Persistence | localStorage by default, backend API when connected |
| Deployment | Automated GitHub Pages deployment with GitHub Actions |

## Website Structure

- `index.html` - Player profile and entry point.
- `games.html` - Games library and theme controls.
- `levels.html` - Main game experience and level progression.
- `about.html` - Game and creator information.
- `credits.html` - Acknowledgements.
- `auth.html` - Sign in / register UI.
- `api.js` - Frontend API helper.
- `profile.js` and `levels.js` - Client gameplay/profile logic.
- `server.js` - Optional Node.js backend.

## GitHub Pages Deployment (Configured)

This repository now includes an automated Pages workflow:

- Workflow file: `.github/workflows/deploy-pages.yml`
- Trigger: push to `main`
- Deployment target: GitHub Pages

### Enable It Once on GitHub

1. Open your repository on GitHub.
2. Go to **Settings > Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Push to `main` (or run the workflow manually from the **Actions** tab).
5. Wait for deployment to finish and open your live URL.

## Local Development

### Run Frontend Only (Static)

Open `index.html` directly, or serve files with a local static server.

### Run Backend (Optional)

Use this if you want login/profile sync/leaderboard APIs.

```bash
npm install
npm start
```

Backend default:

- API URL: `http://localhost:3000`
- Database: `cp_data.sqlite`

## API Integration Notes

- Frontend default API base is `http://localhost:3000` (see `api.js`).
- If backend is not running, core gameplay still works with local saves.
- For custom API host, in browser console:

```js
localStorage.setItem('cp_api_base', 'https://your-api.example.com');
```

## Feature Walkthrough

1. Open Profile and set your player name.
2. Enter Levels and start at level 1.
3. Beat levels to unlock higher levels.
4. Improve score and track progression.
5. Customize visuals and effects in the game experience.

## Security Notes (Backend)

For production backend deployment, improve these before going live:

- Move JWT secret to secure environment variables.
- Add rate limiting and stronger validation.
- Enforce HTTPS.
- Harden auth and password policies.

## Tech Stack

- Frontend: HTML, CSS, Vanilla JavaScript
- Backend: Node.js, Express
- Storage: SQLite
- Deployment: GitHub Pages + GitHub Actions

## Roadmap Ideas

- Add touch-first controls for mobile gameplay.
- Add global leaderboard UI on the website.
- Add sound/music settings panel.
- Add achievement badges and milestones.

## Contributing

1. Fork the repo.
2. Create a feature branch.
3. Commit your changes.
4. Open a pull request.

## License

No license file is currently defined in this repository.
