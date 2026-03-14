// Popup Script - WebLayer Comments

const API_BASE = 'http://localhost:3000/api';

document.addEventListener('DOMContentLoaded', init);

async function init() {
  await loadUserSection();
  await loadStats();
  attachEventListeners();
}

async function loadUserSection() {
  const userSection = document.getElementById('user-section');
  const data = await chrome.storage.local.get(['user']);
  
  if (data.user) {
    userSection.innerHTML = `
      <div class="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
        <div class="w-10 h-10 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-full flex items-center justify-center">
          <span class="text-white font-semibold">${data.user.username?.charAt(0).toUpperCase() || '?'}</span>
        </div>
        <div class="flex-1">
          <div class="font-medium text-gray-900">${escapeHtml(data.user.username)}</div>
          <div class="text-xs text-gray-500">${escapeHtml(data.user.email)}</div>
        </div>
        <button id="logout-btn" class="text-gray-400 hover:text-gray-600">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
          </svg>
        </button>
      </div>
    `;
    
    document.getElementById('logout-btn')?.addEventListener('click', handleLogout);
  } else {
    userSection.innerHTML = `
      <div class="text-center py-4">
        <p class="text-sm text-gray-600 mb-3">Sign in to start commenting</p>
        <div class="flex gap-2">
          <button id="login-btn" class="flex-1 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition">
            Login
          </button>
          <button id="register-btn" class="flex-1 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition">
            Sign Up
          </button>
        </div>
        <button id="google-login-btn" class="w-full mt-2 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg text-sm hover:bg-gray-50 transition flex items-center justify-center gap-2">
          <svg class="w-4 h-4" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Google
        </button>
      </div>
    `;
    
    document.getElementById('login-btn')?.addEventListener('click', showLoginModal);
    document.getElementById('register-btn')?.addEventListener('click', showRegisterModal);
    document.getElementById('google-login-btn')?.addEventListener('click', handleGoogleLogin);
  }
}

async function loadStats() {
  const data = await chrome.storage.local.get(['user', 'authToken']);
  
  if (!data.user || !data.authToken) {
    document.getElementById('total-comments').textContent = '-';
    document.getElementById('total-upvotes').textContent = '-';
    return;
  }
  
  try {
    const response = await fetch(`${API_BASE}/users/stats`, {
      headers: { 'Authorization': `Bearer ${data.authToken}` }
    });
    
    if (response.ok) {
      const stats = await response.json();
      document.getElementById('total-comments').textContent = stats.totalComments || 0;
      document.getElementById('total-upvotes').textContent = stats.totalUpvotes || 0;
    }
  } catch (error) {
    console.error('Failed to load stats:', error);
  }
}

function attachEventListeners() {
  document.getElementById('open-sidebar-btn')?.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { action: 'toggleSidebar' });
    window.close();
  });
  
  document.getElementById('notifications-btn')?.addEventListener('click', async () => {
    // Open notifications page or show notifications
    chrome.tabs.create({ url: chrome.runtime.getURL('notifications.html') });
  });
}

function showLoginModal() {
  const email = prompt('Email:');
  if (!email) return;
  
  const password = prompt('Password:');
  if (!password) return;
  
  handleLogin(email, password);
}

function showRegisterModal() {
  const username = prompt('Username:');
  if (!username) return;
  
  const email = prompt('Email:');
  if (!email) return;
  
  const password = prompt('Password (min 6 characters):');
  if (!password) return;
  
  handleRegister(username, email, password);
}

async function handleLogin(email, password) {
  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Login failed');
    }
    
    const data = await response.json();
    await chrome.storage.local.set({ authToken: data.token, user: data.user });
    
    await loadUserSection();
    await loadStats();
  } catch (error) {
    alert(error.message);
  }
}

async function handleRegister(username, email, password) {
  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Registration failed');
    }
    
    const data = await response.json();
    await chrome.storage.local.set({ authToken: data.token, user: data.user });
    
    await loadUserSection();
    await loadStats();
  } catch (error) {
    alert(error.message);
  }
}

async function handleGoogleLogin() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'googleLogin' });
    
    if (response.success) {
      await loadUserSection();
      await loadStats();
    } else {
      throw new Error(response.error || 'Google login failed');
    }
  } catch (error) {
    alert(error.message);
  }
}

async function handleLogout() {
  await chrome.storage.local.remove(['authToken', 'user']);
  await loadUserSection();
  document.getElementById('total-comments').textContent = '-';
  document.getElementById('total-upvotes').textContent = '-';
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
