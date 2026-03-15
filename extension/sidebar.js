// Sidebar Script - WebLayer Comments
// Main UI logic with Firebase Firestore integration

// State
let state = {
  pageUrl: '',
  pageTitle: '',
  username: '',
  comments: [],
  sortBy: 'newest',
  loading: false,
  votes: {}
};

// Firebase
let db = null;
let unsubscribe = null;

// DOM Elements
const elements = {};

// Initialize
document.addEventListener('DOMContentLoaded', init);

async function init() {
  // Cache DOM elements
  elements.pageTitle = document.getElementById('page-title');
  elements.userAvatar = document.getElementById('user-avatar');
  elements.usernameInput = document.getElementById('username-input');
  elements.commentCount = document.getElementById('comment-count');
  elements.commentInput = document.getElementById('comment-input');
  elements.postBtn = document.getElementById('post-btn');
  elements.commentsList = document.getElementById('comments-list');
  elements.loading = document.getElementById('loading');
  elements.setupNotice = document.getElementById('setup-notice');
  elements.closeBtn = document.getElementById('close-btn');
  
  // Load username
  const stored = await chrome.storage.local.get(['weblayer_username', 'weblayer_votes']);
  state.username = stored.weblayer_username || 'Anonymous';
  state.votes = stored.weblayer_votes || {};
  
  elements.usernameInput.value = state.username;
  elements.userAvatar.textContent = state.username.charAt(0).toUpperCase();
  
  // Initialize Firebase
  initFirebase();
  
  // Event listeners
  attachEventListeners();
  
  // Listen for page info from content script
  window.addEventListener('message', handlePageInfo);
}

function initFirebase() {
  // Check if Firebase config is set
  if (!firebaseConfig || firebaseConfig.apiKey === 'YOUR_API_KEY') {
    elements.setupNotice.classList.remove('hidden');
    elements.postBtn.disabled = true;
    return;
  }
  
  try {
    // Initialize Firebase
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    db = firebase.firestore();
    
    // Enable offline persistence
    db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    
  } catch (error) {
    console.error('Firebase init error:', error);
    elements.setupNotice.classList.remove('hidden');
  }
}

function attachEventListeners() {
  // Close button
  elements.closeBtn.addEventListener('click', () => {
    window.parent.postMessage({ type: 'WEBLAYER_CLOSE_SIDEBAR' }, '*');
  });
  
  // Post comment
  elements.postBtn.addEventListener('click', postComment);
  elements.commentInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      postComment();
    }
  });
  
  // Username change
  elements.usernameInput.addEventListener('change', async (e) => {
    const newUsername = e.target.value.trim() || 'Anonymous';
    state.username = newUsername;
    elements.userAvatar.textContent = newUsername.charAt(0).toUpperCase();
    await chrome.storage.local.set({ weblayer_username: newUsername });
  });
  
  // Sort buttons
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.sortBy = btn.dataset.sort;
      document.querySelectorAll('.sort-btn').forEach(b => {
        b.classList.remove('bg-indigo-100', 'text-indigo-700', 'font-medium');
        b.classList.add('bg-gray-100', 'text-gray-600');
      });
      btn.classList.remove('bg-gray-100', 'text-gray-600');
      btn.classList.add('bg-indigo-100', 'text-indigo-700', 'font-medium');
      renderComments();
    });
  });
}

function handlePageInfo(event) {
  if (event.data.type === 'WEBLAYER_PAGE_INFO') {
    state.pageUrl = normalizeUrl(event.data.url);
    state.pageTitle = event.data.title;
    
    elements.pageTitle.textContent = state.pageTitle || state.pageUrl;
    
    // Load comments for this page
    loadComments();
  }
}

async function loadComments() {
  if (!db) return;
  
  showLoading(true);
  
  // Listen for real-time updates
  if (unsubscribe) unsubscribe();
  
  unsubscribe = db.collection('comments')
    .where('pageUrl', '==', state.pageUrl)
    .orderBy('createdAt', 'desc')
    .limit(100)
    .onSnapshot(snapshot => {
      state.comments = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      renderComments();
      showLoading(false);
    }, error => {
      console.error('Load comments error:', error);
      showLoading(false);
    });
}

async function postComment() {
  const text = elements.commentInput.value.trim();
  if (!text || !db) return;
  
  elements.postBtn.disabled = true;
  elements.postBtn.textContent = 'Posting...';
  
  try {
    await db.collection('comments').add({
      pageUrl: state.pageUrl,
      pageTitle: state.pageTitle,
      text: text,
      username: state.username,
      upvotes: 0,
      downvotes: 0,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    
    elements.commentInput.value = '';
    
  } catch (error) {
    console.error('Post comment error:', error);
    alert('Failed to post comment. Please try again.');
  }
  
  elements.postBtn.disabled = false;
  elements.postBtn.textContent = 'Post Comment';
}

async function vote(commentId, voteType) {
  if (!db) return;
  
  const voteKey = `${commentId}_${voteType}`;
  const currentVote = state.votes[commentId];
  
  // Prevent double voting same direction
  if (currentVote === voteType) return;
  
  const commentRef = db.collection('comments').doc(commentId);
  
  try {
    await db.runTransaction(async (transaction) => {
      const doc = await transaction.get(commentRef);
      if (!doc.exists) return;
      
      const data = doc.data();
      let upvotes = data.upvotes || 0;
      let downvotes = data.downvotes || 0;
      
      // Remove previous vote
      if (currentVote === 'upvote') upvotes--;
      if (currentVote === 'downvote') downvotes--;
      
      // Add new vote
      if (voteType === 'upvote') upvotes++;
      if (voteType === 'downvote') downvotes++;
      
      transaction.update(commentRef, { upvotes, downvotes });
    });
    
    // Update local vote tracking
    const newVotes = { ...state.votes };
    if (currentVote && currentVote !== voteType) {
      // Changed vote
      newVotes[commentId] = voteType;
    } else if (!currentVote) {
      // New vote
      newVotes[commentId] = voteType;
    }
    
    state.votes = newVotes;
    await chrome.storage.local.set({ weblayer_votes: newVotes });
    
  } catch (error) {
    console.error('Vote error:', error);
  }
}

function renderComments() {
  let comments = [...state.comments];
  
  // Sort
  if (state.sortBy === 'top') {
    comments.sort((a, b) => (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes));
  } else if (state.sortBy === 'oldest') {
    comments.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
  }
  // 'newest' is default from query
  
  // Update count
  elements.commentCount.textContent = `${comments.length} comment${comments.length !== 1 ? 's' : ''}`;
  
  // Render
  if (comments.length === 0) {
    elements.commentsList.innerHTML = `
      <div class="text-center text-gray-400 text-sm py-8">
        <p>No comments yet</p>
        <p class="text-xs mt-1">Be the first to comment!</p>
      </div>
    `;
    return;
  }
  
  elements.commentsList.innerHTML = comments.map(comment => renderComment(comment)).join('');
  
  // Attach vote handlers
  elements.commentsList.querySelectorAll('.vote-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const commentId = btn.closest('.comment').dataset.id;
      const voteType = btn.dataset.vote;
      vote(commentId, voteType);
    });
  });
}

function renderComment(comment) {
  const date = comment.createdAt?.seconds 
    ? new Date(comment.createdAt.seconds * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : 'Just now';
  
  const userVote = state.votes[comment.id];
  const netVotes = (comment.upvotes || 0) - (comment.downvotes || 0);
  
  return `
    <div class="comment bg-gray-50 rounded-lg p-3" data-id="${comment.id}">
      <div class="flex items-start justify-between mb-2">
        <div class="flex items-center gap-2">
          <div class="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-xs font-medium">
            ${escapeHtml(comment.username?.charAt(0) || '?')}
          </div>
          <span class="text-sm font-medium text-gray-900">${escapeHtml(comment.username || 'Anonymous')}</span>
        </div>
        <span class="text-xs text-gray-400">${date}</span>
      </div>
      <p class="text-sm text-gray-700 mb-2 whitespace-pre-wrap">${escapeHtml(comment.text)}</p>
      <div class="flex items-center gap-3">
        <button class="vote-btn flex items-center gap-1 text-xs ${userVote === 'upvote' ? 'text-indigo-600 font-medium' : 'text-gray-500 hover:text-gray-700'}" data-vote="upvote">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="${userVote === 'upvote' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
          </svg>
          ${comment.upvotes || 0}
        </button>
        <button class="vote-btn flex items-center gap-1 text-xs ${userVote === 'downvote' ? 'text-red-600 font-medium' : 'text-gray-500 hover:text-gray-700'}" data-vote="downvote">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="${userVote === 'downvote' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
            <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/>
          </svg>
          ${comment.downvotes || 0}
        </button>
        <span class="text-xs text-gray-400 ml-auto">${netVotes > 0 ? '+' : ''}${netVotes}</span>
      </div>
    </div>
  `;
}

function showLoading(show) {
  state.loading = show;
  elements.loading.classList.toggle('hidden', !show);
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
