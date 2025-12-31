// auth.js — powers the nicer auth page (auth.html)
(function(){
  const registerBtn = document.getElementById('btn-register');
  const loginBtn = document.getElementById('btn-login');
  const guestBtn = document.getElementById('btn-guest');
  const userIn = document.getElementById('auth-username');
  const passIn = document.getElementById('auth-password');
  const googleBtn = document.getElementById('google-signin');

  function show(msg){ alert(msg); }

  registerBtn.addEventListener('click', async () => {
    const u = (userIn.value||'').trim();
    const p = (passIn.value||'').trim();
    if (!u || !p) return show('Please provide username and password');
    if (!window.API) return show('API not available');
    try{
      await window.API.signup(u,p);
      show('Account created and logged in');
      location.href = 'index.html';
    }catch(e){ show('Sign up failed: '+e.message); }
  });

  loginBtn.addEventListener('click', async () => {
    const u = (userIn.value||'').trim();
    const p = (passIn.value||'').trim();
    if (!u || !p) return show('Please provide username and password');
    if (!window.API) return show('API not available');
    try{
      await window.API.login(u,p);
      show('Logged in');
      location.href = 'index.html';
    }catch(e){ show('Login failed: '+e.message); }
  });

  guestBtn.addEventListener('click', () => { location.href='index.html'; });

  // Google sign-in placeholder: client ID must be set in localStorage as 'cp_google_client_id'
  googleBtn.addEventListener('click', () => {
    const clientId = localStorage.getItem('cp_google_client_id');
    if (!clientId) return show('No Google Client ID found. Set localStorage key cp_google_client_id with your Google OAuth client id.');
    // If you want to implement proper Google Identity, include the Google SDK and handle the id_token server-side.
    show('Google sign-in flow not fully configured in this prototype. See README and set up a Google OAuth client for production.');
  });

})();
