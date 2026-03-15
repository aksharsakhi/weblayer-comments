// Sidebar Script - WebLayer Comments
// Works out of the box with localStorage, optional Firebase for sharing

(function() {
  'use strict';
  
  // State
  const state = {
    pageUrl: '',
    pageTitle: '',
    username: 'Anonymous',
    comments: [],
    sortBy: 'newest',
    votes: {}
  };
  
  // DOM Elements
  const $ = id => document.getElementById(id);
  const els = {};
  
  // Initialize
  document.addEventListener('DOMContentLoaded', init);
  
  async function init() {
    // Cache elements
    els.pageUrl = $('page-url');
    els.userAvatar = $('user-avatar');
    els.usernameInput = $('username-input');
    els.commentCount = $('comment-count');
    els.commentInput = $('comment-input');
    els.postBtn = $('post-btn');
    els.commentsList = $('comments-list');
    els.loading = $('loading');
    els.closeBtn = $('close-btn');
    els.modeBadge = $('mode-badge');
    
    // Load stored data
    await loadData();
    
    // Event listeners
    setupEventListeners();
    
    // Listen for page info from content script
    window.addEventListener('message', handlePageInfo);
  }
  
  async function loadData() {
    try {
      const stored = await chrome.storage.local.get([
        'weblayer_username',
        'weblayer_votes',
        'weblayer_comments'
      ]);
      
      state.username = stored.weblayer_username || generateUsername();
      state.votes = stored.weblayer_votes || {};
      
      // Update UI
      els.usernameInput.value = state.username;
      els.userAvatar.textContent = state.username.charAt(0).toUpperCase();
      
      // Save username if new
      if (!stored.weblayer_username) {
        await chrome.storage.local.set({ weblayer_username: state.username });
      }
    } catch (e) {
      console.error('Load error:', e);
    }
  }
  
  function generateUsername() {
    const adjectives = ['Happy', 'Clever', 'Swift', 'Bright', 'Cool', 'Epic', 'Super', 'Mega', 'Ultra', 'Neo'];
    const nouns = ['Panda', 'Fox', 'Eagle', 'Tiger', 'Dragon', 'Phoenix', 'Wolf', 'Hawk', 'Lion', 'Shark'];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const num = Math.floor(Math.random() * 100);
    return `${adj}${noun}${num}`;
  }
  
  function setupEventListeners() {
    // Close button
    els.closeBtn.addEventListener('click', () => {
      window.parent.postMessage({ type: 'WEBLAYER_CLOSE_SIDEBAR' }, '*');
    });
    
    // Post comment
    els.postBtn.addEventListener('click', postComment);
    els.commentInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        postComment();
      }
    });
    
    // Username change
    els.usernameInput.addEventListener('change', async (e) => {
      const newName = e.target.value.trim() || generateUsername();
      state.username = newName;
      els.userAvatar.textContent = newName.charAt(0).toUpperCase();
      await chrome.storage.local.set({ weblayer_username: newName });
    });
    
    // Sort tabs
    document.querySelectorAll('.sort-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.sort-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        state.sortBy = tab.dataset.sort;
        renderComments();
      });
    });
  }
  
  function handlePageInfo(event) {
    if (event.data.type === 'WEBLAYER_PAGE_INFO') {
      state.pageUrl = normalizeUrl(event.data.url);
      state.pageTitle = event.data.title;
      
      els.pageUrl.textContent = state.pageTitle || state.pageUrl;
      els.pageUrl.title = event.data.url;
      
      // Load comments for this page
      loadComments();
    }
  }
  
  async function loadComments() {
    showLoading(true);
    
    try {
      const stored = await chrome.storage.local.get('weblayer_comments');
      const allComments = stored.weblayer_comments || {};
      state.comments = allComments[state.pageUrl] || [];
      
      renderComments();
    } catch (e) {
      console.error('Load comments error:', e);
    }
    
    showLoading(false);
  }
  
  async function postComment() {
    const text = els.commentInput.value.trim();
    if (!text) return;
    
    els.postBtn.disabled = true;
    els.postBtn.textContent = 'Posting...';
    
    const comment = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      text: text,
      username: state.username,
      upvotes: 0,
      downvotes: 0,
      createdAt: Date.now()
    };
    
    // Add to state
    state.comments.unshift(comment);
    
    // Save to storage
    await saveComments();
    
    // Clear input and render
    els.commentInput.value = '';
    renderComments();
    
    els.postBtn.disabled = false;
    els.postBtn.textContent = 'Post Comment';
  }
  
  async function saveComments() {
    try {
      const stored = await chrome.storage.local.get('weblayer_comments');
      const allComments = stored.weblayer_comments || {};
      allComments[state.pageUrl] = state.comments;
      await chrome.storage.local.set({ weblayer_comments: allComments });
    } catch (e) {
      console.error('Save error:', e);
    }
  }
  
  async function vote(commentId, voteType) {
    const comment = state.comments.find(c => c.id === commentId);
    if (!comment) return;
    
    const currentVote = state.votes[commentId];
    
    // Prevent double voting same direction
    if (currentVote === voteType) return;
    
    // Adjust counts
    if (currentVote === 'upvote') comment.upvotes--;
    if (currentVote === 'downvote') comment.downvotes--;
    
    if (voteType === 'upvote') comment.upvotes++;
    if (voteType === 'downvote') comment.downvotes++;
    
    // Update vote tracking
    state.votes[commentId] = voteType;
    
    // Save
    await saveComments();
    await chrome.storage.local.set({ weblayer_votes: state.votes });
    
    renderComments();
  }
  
  function renderComments() {
    let comments = [...state.comments];
    
    // Sort
    if (state.sortBy === 'top') {
      comments.sort((a, b) => (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes));
    } else if (state.sortBy === 'oldest') {
      comments.sort((a, b) => a.createdAt - b.createdAt);
    }
    // 'newest' is default (already unshifted)
    
    // Update count
    els.commentCount.textContent = comments.length;
    
    // Render
    if (comments.length === 0) {
      els.commentsList.innerHTML = `
        <div class="empty-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          <p>No comments yet</p>
          <p class="hint">Be the first to share your thoughts!</p>
        </div>
      `;
      return;
    }
    
    els.commentsList.innerHTML = comments.map(c => renderComment(c)).join('');
    
    // Attach vote handlers
    els.commentsList.querySelectorAll('.vote-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const card = btn.closest('.comment-card');
        const id = card.dataset.id;
        const type = btn.dataset.vote;
        vote(id, type);
      });
    });
  }
  
  function renderComment(c) {
    const date = formatTime(c.createdAt);
    const userVote = state.votes[c.id];
    const score = c.upvotes - c.downvotes;
    const scoreClass = score > 0 ? 'positive' : score < 0 ? 'negative' : '';
    
    return `
      <div class="comment-card" data-id="${c.id}">
        <div class="comment-header">
          <div class="comment-user">
            <div class="comment-avatar">${escapeHtml(c.username.charAt(0))}</div>
            <span class="comment-username">${escapeHtml(c.username)}</span>
          </div>
          <span class="comment-time">${date}</span>
        </div>
        <p class="comment-text">${escapeHtml(c.text)}</p>
        <div class="comment-actions">
          <button class="vote-btn ${userVote === 'upvote' ? 'upvoted' : ''}" data-vote="upvote">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="${userVote === 'upvote' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
            </svg>
            ${c.upvotes}
          </button>
          <button class="vote-btn ${userVote === 'downvote' ? 'downvoted' : ''}" data-vote="downvote">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="${userVote === 'downvote' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/>
            </svg>
            ${c.downvotes}
          </button>
          <span class="vote-score ${scoreClass}">${score > 0 ? '+' : ''}${score}</span>
        </div>
      </div>
    `;
  }
  
  function formatTime(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    
    return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  
  function showLoading(show) {
    els.loading.classList.toggle('visible', show);
  }
  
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
  
  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
})();
