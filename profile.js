// profile.js – handle player name & stats on profile page

const nameInput = document.getElementById('player-name-input');
const nameDisplay = document.getElementById('player-name-display');
const bestScoreDisplay = document.getElementById('best-score-display');
const maxLevelDisplay = document.getElementById('max-level-display');
const goBtn = document.getElementById('go-to-game-btn');
const signupBtn = document.getElementById('signup-btn');
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const serverStatusEl = document.getElementById('server-status');

// load stored data
const storedName = localStorage.getItem('cp_playerName') || 'Player';
const storedBestScore = parseInt(localStorage.getItem('cp_bestScore') || '0', 10);
const storedMaxLevel = parseInt(localStorage.getItem('cp_maxLevel') || '1', 10);

nameInput.value = storedName;
nameDisplay.textContent = storedName;
bestScoreDisplay.textContent = storedBestScore;
maxLevelDisplay.textContent = storedMaxLevel;

// show server status & restore session if token present
async function setServerStatusOnline(ok, username) {
  if (ok) {
    serverStatusEl.textContent = username ? `Connected as ${username}` : 'Connected';
    serverStatusEl.style.color = '#9be6a0';
  } else {
    serverStatusEl.textContent = 'Offline';
    serverStatusEl.style.color = '';
  }
}

async function tryRestoreSession() {
  const token = localStorage.getItem('cp_token');
  if (!token) { setServerStatusOnline(false); return; }
  if (!window.API) { setServerStatusOnline(false); return; }
  try {
    const p = await window.API.getProfile();
    // update UI to server values
    nameDisplay.textContent = p.username || nameDisplay.textContent;
    bestScoreDisplay.textContent = p.bestScore || bestScoreDisplay.textContent;
    maxLevelDisplay.textContent = p.maxLevel || maxLevelDisplay.textContent;
    signupBtn.style.display = 'none';
    loginBtn.style.display = 'none';
    logoutBtn.style.display = '';
    setServerStatusOnline(true, p.username);
  } catch (e) {
    // token invalid
    localStorage.removeItem('cp_token');
    setServerStatusOnline(false);
  }
}

tryRestoreSession();

nameInput.addEventListener('input', () => {
  const val = nameInput.value.trim() || 'Player';
  nameDisplay.textContent = val;
  localStorage.setItem('cp_playerName', val);
  // if logged in, do not change server username here — server username is controlled by account
});

goBtn.addEventListener('click', () => {
  if (!localStorage.getItem('cp_maxLevel')) {
    localStorage.setItem('cp_maxLevel', '1');
  }
  window.location.href = 'levels.html';
});

// Simple auth UI using prompt() for quick prototype
if (signupBtn) {
  signupBtn.addEventListener('click', async () => {
    if (!window.API) return alert('Server API not loaded');
    const username = prompt('Choose a username (no spaces):');
    if (!username) return;
    const password = prompt('Choose a password:');
    if (!password) return;
    try {
      await window.API.signup(username.trim(), password);
      await tryRestoreSession();
      alert('Signed up and logged in');
    } catch (e) { alert('Sign up failed: ' + e.message); }
  });
}

if (loginBtn) {
  loginBtn.addEventListener('click', async () => {
    if (!window.API) return alert('Server API not loaded');
    const username = prompt('Username:');
    if (!username) return;
    const password = prompt('Password:');
    if (!password) return;
    try {
      await window.API.login(username.trim(), password);
      await tryRestoreSession();
      alert('Logged in');
    } catch (e) { alert('Login failed: ' + e.message); }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    if (window.API) window.API.logout();
    localStorage.removeItem('cp_token');
    signupBtn.style.display = '';
    loginBtn.style.display = '';
    logoutBtn.style.display = 'none';
    setServerStatusOnline(false);
    alert('Logged out (local session cleared)');
  });
}
