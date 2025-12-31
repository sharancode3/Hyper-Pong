// api.js — small client helper to talk to the Crazy Pong backend
(function(){
  const BASE = localStorage.getItem('cp_api_base') || 'http://localhost:3000';

  async function request(path, opts = {}){
    const token = localStorage.getItem('cp_token');
    const headers = opts.headers || {};
    headers['Content-Type'] = 'application/json';
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const res = await fetch(BASE + path, Object.assign({}, opts, { headers }));
    if (!res.ok) {
      const txt = await res.text();
      let json = null;
      try { json = JSON.parse(txt); } catch(e) {}
      throw new Error((json && json.error) ? json.error : `HTTP ${res.status}`);
    }
    return res.json();
  }

  window.API = {
    async signup(username, password){
      const data = await request('/api/signup', { method: 'POST', body: JSON.stringify({ username, password }) });
      if (data && data.token) localStorage.setItem('cp_token', data.token);
      return data;
    },
    async login(username, password){
      const data = await request('/api/login', { method: 'POST', body: JSON.stringify({ username, password }) });
      if (data && data.token) localStorage.setItem('cp_token', data.token);
      return data;
    },
    async getProfile(){
      return request('/api/profile');
    },
    async saveProfile(payload){
      return request('/api/profile', { method: 'POST', body: JSON.stringify(payload) });
    },
    async getLevels(){
      return request('/api/levels');
    },
    async getLeaderboard(){
      return request('/api/leaderboard');
    },
    logout(){
      localStorage.removeItem('cp_token');
    },
    setBase(url){
      localStorage.setItem('cp_api_base', url);
    }
  };
})();
