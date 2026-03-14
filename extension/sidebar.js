// Sidebar React App - Main UI for WebLayer Comments

const API_BASE = 'http://localhost:3000/api';

// State
let state = {
  user: null,
  comments: [],
  pageUrl: '',
  pageTitle: '',
  loading: true,
  error: null,
  replyTo: null,
  highlightData: null,
  sortBy: 'newest'
};

// Initialize
document.addEventListener('DOMContentLoaded', init);

async function init() {
  // Listen for page info from content script
  window.addEventListener('message', handleParentMessage);
  
  // Check for stored user
  chrome.storage.local.get(['user', 'authToken'], (data) => {
    if (data.user && data.authToken) {
      state.user = data.user;
    }
  });
  
  // Request page info
  window.parent.postMessage({ type: 'WEBLAYER_GET_PAGE_INFO' }, '*');
  
  // Render initial state
  render();
}

// Handle messages from parent window (content script)
function handleParentMessage(event) {
  if (!event.data || !event.data.type) return;
  
  switch (event.data.type) {
    case 'WEBLAYER_PAGE_INFO':
      state.pageUrl = event.data.data.url;
      state.pageTitle = event.data.data.title;
      loadComments();
      break;
      
    case 'WEBLAYER_HIGHLIGHT':
      state.highlightData = event.data.data;
      state.replyTo = null;
      render();
      // Focus on comment input
      setTimeout(() => {
        const input = document.getElementById('comment-input');
        if (input) input.focus();
      }, 100);
      break;
  }
}

// Load comments from API
async function loadComments() {
  if (!state.pageUrl) return;
  
  state.loading = true;
  state.error = null;
  render();
  
  try {
    const response = await fetch(`${API_BASE}/comments?pageUrl=${encodeURIComponent(normalizeUrl(state.pageUrl))}`);
    
    if (!response.ok) throw new Error('Failed to load comments');
    
    const comments = await response.json();
    state.comments = comments;
  } catch (error) {
    state.error = error.message;
  } finally {
    state.loading = false;
    render();
  }
}

// Normalize URL
function normalizeUrl(url) {
  try {
    const urlObj = new URL(url);
    let normalized = urlObj.origin + urlObj.pathname;
    if (normalized.endsWith('/')) normalized = normalized.slice(0, -1);
    return normalized.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

// Render the sidebar
function render() {
  const root = document.getElementById('root');
  
  root.innerHTML = `
    <div class="flex flex-col h-full">
      <!-- Header -->
      <div class="p-4 border-b border-gray-200 bg-white sticky top-0 z-10">
        <h1 class="text-lg font-semibold text-gray-900">WebLayer Comments</h1>
        <p class="text-sm text-gray-500 truncate mt-1" title="${escapeHtml(state.pageTitle)}">${escapeHtml(state.pageTitle || 'Loading...')}</p>
      </div>
      
      <!-- Auth Section -->
      ${!state.user ? renderAuthSection() : renderUserInfo()}
      
      <!-- Highlight Preview -->
      ${state.highlightData ? renderHighlightPreview() : ''}
      
      <!-- Comment Input -->
      ${state.user ? renderCommentInput() : ''}
      
      <!-- Sort Options -->
      ${state.comments.length > 0 ? renderSortOptions() : ''}
      
      <!-- Comments List -->
      <div class="flex-1 overflow-y-auto p-4">
        ${state.loading ? renderLoading() : renderComments()}
      </div>
    </div>
  `;
  
  // Attach event listeners
  attachEventListeners();
}

// Render auth section
function renderAuthSection() {
  return `
    <div class="p-4 bg-gray-50 border-b border-gray-200">
      <p class="text-sm text-gray-600 mb-3">Sign in to join the conversation</p>
      <div class="flex gap-2">
        <button id="login-btn" class="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm font-medium">
          Login
        </button>
        <button id="register-btn" class="flex-1 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition text-sm font-medium">
          Sign Up
        </button>
      </div>
      <button id="google-login-btn" class="w-full mt-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition text-sm font-medium flex items-center justify-center gap-2">
        <svg class="w-4 h-4" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        Continue with Google
      </button>
    </div>
  `;
}

// Render user info
function renderUserInfo() {
  return `
    <div class="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
          <span class="text-indigo-600 font-medium text-sm">${state.user.username?.charAt(0).toUpperCase() || '?'}</span>
        </div>
        <span class="text-sm font-medium text-gray-900">${escapeHtml(state.user.username)}</span>
      </div>
      <button id="logout-btn" class="text-sm text-gray-500 hover:text-gray-700 transition">Logout</button>
    </div>
  `;
}

// Render highlight preview
function renderHighlightPreview() {
  return `
    <div class="p-3 bg-yellow-50 border-l-4 border-yellow-400 mx-4 mt-4 rounded-r">
      <div class="flex justify-between items-start">
        <p class="text-sm text-yellow-800 font-medium">Commenting on:</p>
        <button id="clear-highlight" class="text-yellow-600 hover:text-yellow-800 text-sm">Clear</button>
      </div>
      <p class="text-sm text-yellow-900 mt-1 italic">"${escapeHtml(state.highlightData.text.substring(0, 100))}${state.highlightData.text.length > 100 ? '...' : ''}"</p>
    </div>
  `;
}

// Render comment input
function renderCommentInput() {
  return `
    <div class="p-4 border-b border-gray-200">
      ${state.replyTo ? `
        <div class="mb-2 p-2 bg-gray-100 rounded flex justify-between items-center">
          <span class="text-sm text-gray-600">Replying to <strong>${escapeHtml(state.replyTo.username)}</strong></span>
          <button id="cancel-reply" class="text-gray-400 hover:text-gray-600">✕</button>
        </div>
      ` : ''}
      <textarea 
        id="comment-input" 
        placeholder="${state.replyTo ? 'Write a reply...' : 'Share your thoughts...'}"
        class="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
        rows="3"
      ></textarea>
      <div class="flex justify-between items-center mt-2">
        <span class="text-xs text-gray-400">${state.replyTo ? '' : 'Be respectful and constructive'}</span>
        <button id="submit-comment" class="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm font-medium">
          ${state.replyTo ? 'Reply' : 'Post'}
        </button>
      </div>
    </div>
  `;
}

// Render sort options
function renderSortOptions() {
  return `
    <div class="px-4 py-2 border-b border-gray-200 flex gap-2">
      <button class="sort-btn px-3 py-1 text-sm rounded-full ${state.sortBy === 'newest' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500 hover:bg-gray-100'}" data-sort="newest">
        Newest
      </button>
      <button class="sort-btn px-3 py-1 text-sm rounded-full ${state.sortBy === 'top' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500 hover:bg-gray-100'}" data-sort="top">
        Top
      </button>
      <button class="sort-btn px-3 py-1 text-sm rounded-full ${state.sortBy === 'oldest' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500 hover:bg-gray-100'}" data-sort="oldest">
        Oldest
      </button>
    </div>
  `;
}

// Render loading state
function renderLoading() {
  return `
    <div class="flex items-center justify-center py-12">
      <div class="animate-pulse text-gray-400">Loading comments...</div>
    </div>
  `;
}

// Render comments
function renderComments() {
  if (state.error) {
    return `
      <div class="text-center py-12">
        <p class="text-red-500 mb-2">${escapeHtml(state.error)}</p>
        <button id="retry-btn" class="text-indigo-600 hover:underline text-sm">Try again</button>
      </div>
    `;
  }
  
  if (state.comments.length === 0) {
    return `
      <div class="text-center py-12">
        <div class="text-4xl mb-3">💬</div>
        <p class="text-gray-500">No comments yet</p>
        <p class="text-gray-400 text-sm mt-1">Be the first to share your thoughts!</p>
      </div>
    `;
  }
  
  const sortedComments = sortComments([...state.comments]);
  
  return sortedComments.map(comment => renderComment(comment, 0)).join('');
}

// Render single comment
function renderComment(comment, depth) {
  const replies = state.comments.filter(c => c.parentCommentId === comment._id);
  const maxDepth = 3;
  
  return `
    <div class="comment animate-fade-in ${depth > 0 ? 'ml-4 pl-4 border-l-2 border-gray-100' : ''} mb-4" data-id="${comment._id}">
      ${comment.highlightText ? `
        <div class="mb-2 p-2 bg-yellow-50 border-l-2 border-yellow-400 rounded-r text-xs text-yellow-800">
          "${escapeHtml(comment.highlightText.substring(0, 80))}${comment.highlightText.length > 80 ? '...' : ''}"
        </div>
      ` : ''}
      <div class="flex items-start gap-3">
        <div class="w-8 h-8 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-full flex items-center justify-center flex-shrink-0">
          <span class="text-white font-medium text-sm">${comment.userId?.username?.charAt(0).toUpperCase() || '?'}</span>
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-medium text-gray-900 text-sm">${escapeHtml(comment.userId?.username || 'Anonymous')}</span>
            <span class="text-xs text-gray-400">${formatTime(comment.createdAt)}</span>
          </div>
          <p class="text-gray-700 text-sm mt-1 break-words">${escapeHtml(comment.text)}</p>
          <div class="flex items-center gap-4 mt-2">
            <div class="flex items-center gap-1">
              <button class="vote-btn ${comment.userVote === 'upvote' ? 'upvoted' : ''}" data-id="${comment._id}" data-vote="upvote">
                <svg class="w-4 h-4" fill="${comment.userVote === 'upvote' ? 'currentColor' : 'none'}" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7"/>
                </svg>
              </button>
              <span class="text-sm font-medium ${comment.upvotes > 0 ? 'text-gray-700' : 'text-gray-400'}">${comment.upvotes || 0}</span>
              <button class="vote-btn ${comment.userVote === 'downvote' ? 'downvoted' : ''}" data-id="${comment._id}" data-vote="downvote">
                <svg class="w-4 h-4" fill="${comment.userVote === 'downvote' ? 'currentColor' : 'none'}" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
                </svg>
              </button>
            </div>
            ${state.user && depth < maxDepth ? `
              <button class="reply-btn text-xs text-gray-500 hover:text-indigo-600 transition" data-id="${comment._id}" data-username="${escapeHtml(comment.userId?.username || 'Anonymous')}">
                Reply
              </button>
            ` : ''}
            ${state.user && (state.user._id === comment.userId?._id || state.user.id === comment.userId?._id) ? `
              <button class="delete-btn text-xs text-gray-400 hover:text-red-500 transition" data-id="${comment._id}">
                Delete
              </button>
            ` : ''}
          </div>
          ${replies.length > 0 && depth < maxDepth ? `
            <div class="replies mt-3">
              ${replies.map(r => renderComment(r, depth + 1)).join('')}
            </div>
          ` : ''}
          ${replies.length > 0 && depth >= maxDepth ? `
            <button class="view-replies-btn text-xs text-indigo-600 hover:underline mt-2" data-id="${comment._id}">
              View ${replies.length} more ${replies.length === 1 ? 'reply' : 'replies'}
            </button>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

// Sort comments
function sortComments(comments) {
  const topLevel = comments.filter(c => !c.parentCommentId);
  
  switch (state.sortBy) {
    case 'newest':
      return topLevel.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    case 'oldest':
      return topLevel.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    case 'top':
      return topLevel.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
    default:
      return topLevel;
  }
}

// Attach event listeners
function attachEventListeners() {
  // Login button
  const loginBtn = document.getElementById('login-btn');
  if (loginBtn) loginBtn.addEventListener('click', showLoginModal);
  
  // Register button
  const registerBtn = document.getElementById('register-btn');
  if (registerBtn) registerBtn.addEventListener('click', showRegisterModal);
  
  // Google login
  const googleBtn = document.getElementById('google-login-btn');
  if (googleBtn) googleBtn.addEventListener('click', handleGoogleLogin);
  
  // Logout
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
  
  // Submit comment
  const submitBtn = document.getElementById('submit-comment');
  if (submitBtn) submitBtn.addEventListener('click', handleSubmitComment);
  
  // Reply buttons
  document.querySelectorAll('.reply-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.replyTo = {
        id: btn.dataset.id,
        username: btn.dataset.username
      };
      state.highlightData = null;
      render();
    });
  });
  
  // Cancel reply
  const cancelReply = document.getElementById('cancel-reply');
  if (cancelReply) {
    cancelReply.addEventListener('click', () => {
      state.replyTo = null;
      render();
    });
  }
  
  // Vote buttons
  document.querySelectorAll('.vote-btn').forEach(btn => {
    btn.addEventListener('click', () => handleVote(btn.dataset.id, btn.dataset.vote));
  });
  
  // Delete buttons
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => handleDeleteComment(btn.dataset.id));
  });
  
  // Clear highlight
  const clearHighlight = document.getElementById('clear-highlight');
  if (clearHighlight) {
    clearHighlight.addEventListener('click', () => {
      state.highlightData = null;
      render();
    });
  }
  
  // Sort buttons
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.sortBy = btn.dataset.sort;
      render();
    });
  });
  
  // Retry button
  const retryBtn = document.getElementById('retry-btn');
  if (retryBtn) retryBtn.addEventListener('click', loadComments);
}

// Show login modal
function showLoginModal() {
  const email = prompt('Email:');
  if (!email) return;
  
  const password = prompt('Password:');
  if (!password) return;
  
  handleLogin(email, password);
}

// Show register modal
function showRegisterModal() {
  const username = prompt('Username:');
  if (!username) return;
  
  const email = prompt('Email:');
  if (!email) return;
  
  const password = prompt('Password:');
  if (!password) return;
  
  handleRegister(username, email, password);
}

// Handle login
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
    state.user = data.user;
    await chrome.storage.local.set({ authToken: data.token, user: data.user });
    render();
  } catch (error) {
    alert(error.message);
  }
}

// Handle register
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
    state.user = data.user;
    await chrome.storage.local.set({ authToken: data.token, user: data.user });
    render();
  } catch (error) {
    alert(error.message);
  }
}

// Handle Google login
async function handleGoogleLogin() {
  try {
    // Send message to background script for OAuth
    const response = await chrome.runtime.sendMessage({ action: 'googleLogin' });
    
    if (response.success) {
      state.user = response.user;
      render();
    } else {
      throw new Error(response.error || 'Google login failed');
    }
  } catch (error) {
    alert(error.message);
  }
}

// Handle logout
async function handleLogout() {
  await chrome.storage.local.remove(['authToken', 'user']);
  state.user = null;
  render();
}

// Handle submit comment
async function handleSubmitComment() {
  const input = document.getElementById('comment-input');
  const text = input?.value.trim();
  
  if (!text) {
    alert('Please enter a comment');
    return;
  }
  
  try {
    const token = (await chrome.storage.local.get(['authToken'])).authToken;
    
    const response = await fetch(`${API_BASE}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        pageUrl: normalizeUrl(state.pageUrl),
        pageTitle: state.pageTitle,
        text,
        parentCommentId: state.replyTo?.id || null,
        highlightText: state.highlightData?.text || null,
        highlightPosition: state.highlightData?.position || null
      })
    });
    
    if (!response.ok) throw new Error('Failed to post comment');
    
    // Clear input and refresh
    state.replyTo = null;
    state.highlightData = null;
    await loadComments();
  } catch (error) {
    alert(error.message);
  }
}

// Handle vote
async function handleVote(commentId, voteType) {
  if (!state.user) {
    alert('Please login to vote');
    return;
  }
  
  try {
    const token = (await chrome.storage.local.get(['authToken'])).authToken;
    
    const response = await fetch(`${API_BASE}/comments/${commentId}/vote`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ voteType })
    });
    
    if (!response.ok) throw new Error('Failed to vote');
    
    await loadComments();
  } catch (error) {
    console.error('Vote error:', error);
  }
}

// Handle delete comment
async function handleDeleteComment(commentId) {
  if (!confirm('Delete this comment?')) return;
  
  try {
    const token = (await chrome.storage.local.get(['authToken'])).authToken;
    
    const response = await fetch(`${API_BASE}/comments/${commentId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (!response.ok) throw new Error('Failed to delete comment');
    
    await loadComments();
  } catch (error) {
    alert(error.message);
  }
}

// Utility functions
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatTime(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  const diffWeek = Math.floor(diffDay / 7);
  const diffMonth = Math.floor(diffDay / 30);
  const diffYear = Math.floor(diffDay / 365);
  
  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  if (diffWeek < 4) return `${diffWeek}w ago`;
  if (diffMonth < 12) return `${diffMonth}mo ago`;
  return `${diffYear}y ago`;
}
