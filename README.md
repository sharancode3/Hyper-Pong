Crazy Pong — Local Backend & Frontend

Quick start (backend)

- Ensure Node.js (>=14) is installed.
- Open a terminal in the project folder: `c:\Users\tms10\Desktop\minigames\pong game`
- Install dependencies:

```powershell
npm install
```

- Start the backend API server:

```powershell
npm start
```

Open the app in your browser at `http://localhost:3000/`.

The server listens on `http://localhost:3000` by default and creates `cp_data.sqlite` in the project folder.

Client integration

- The frontend includes a lightweight client helper `api.js` that talks to the API.
- On the Profile page (`index.html`) there are Sign Up / Log In buttons — these will store a token in `localStorage` and the game (`levels.html`) will attempt to persist `bestScore` and `maxLevel` when playing.

New pages
- `auth.html` — nicer sign in / register page (also has a "Sign in with Google" button placeholder). To enable Google sign-in, put your Google OAuth client id into localStorage:

```powershell
# in browser console
localStorage.setItem('cp_google_client_id','YOUR_GOOGLE_CLIENT_ID');
```

- `games.html` — games library where you can add multiple games and set per-game theme customizations (saved per-game). Click "Play" to open the game with `?g=game-id` query param.
- `about.html` — information about the game and developer.

Notes & next steps

- This is a minimal prototype backend intended for local testing. For production you should:
  - Replace the JWT secret with a secure secret (via env var `CP_JWT_SECRET`).
  - Serve the frontend and backend over HTTPS.
  - Add rate-limiting, input validation, and stronger password rules.
  - Consider a hosted DB if you need remote persistence.
