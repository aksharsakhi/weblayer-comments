// Background Service Worker for WebLayer Comments

const API_BASE = 'http://localhost:3000/api'; // Change for production

// Store for user session
let currentUser = null;

// Initialize on install
chrome.runtime.onInstalled.addListener(() => {
  console.log('WebLayer Comments installed');
  
  // Set up alarm for notification checks
  chrome.alarms.create('checkNotifications', { periodInMinutes: 5 });
});

// Handle messages from content script and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender, sendResponse);
  return true; // Keep channel open for async response
});

async function handleMessage(message, sender, sendResponse) {
  try {
    switch (message.action) {
      case 'getComments':
        const comments = await fetchComments(message.pageUrl);
        sendResponse({ success: true, comments });
        break;
        
      case 'addComment':
        const newComment = await addComment(message.data);
        sendResponse({ success: true, comment: newComment });
        break;
        
      case 'vote':
        const voteResult = await voteComment(message.commentId, message.voteType, message.userId);
        sendResponse({ success: true, result: voteResult });
        break;
        
      case 'login':
        const user = await login(message.email, message.password);
        sendResponse({ success: true, user });
        break;
        
      case 'googleLogin':
        const googleUser = await googleSignIn();
        sendResponse({ success: true, user: googleUser });
        break;
        
      case 'register':
        const registeredUser = await register(message.username, message.email, message.password);
        sendResponse({ success: true, user: registeredUser });
        break;
        
      case 'logout':
        await logout();
        sendResponse({ success: true });
        break;
        
      case 'getCurrentUser':
        const user_data = await getCurrentUser();
        sendResponse({ success: true, user: user_data });
        break;
        
      case 'deleteComment':
        await deleteComment(message.commentId);
        sendResponse({ success: true });
        break;
        
      case 'highlightComment':
        const highlightResult = await addHighlightComment(message.data);
        sendResponse({ success: true, comment: highlightResult });
        break;
        
      default:
        sendResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error) {
    console.error('Error handling message:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// Fetch comments for a page
async function fetchComments(pageUrl) {
  const normalizedUrl = normalizeUrl(pageUrl);
  const response = await fetch(`${API_BASE}/comments?pageUrl=${encodeURIComponent(normalizedUrl)}`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch comments');
  }
  
  return await response.json();
}

// Add a new comment
async function addComment(data) {
  const response = await fetch(`${API_BASE}/comments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${await getAuthToken()}`
    },
    body: JSON.stringify({
      pageUrl: normalizeUrl(data.pageUrl),
      pageTitle: data.pageTitle,
      text: data.text,
      parentCommentId: data.parentCommentId || null,
      highlightText: data.highlightText || null,
      highlightPosition: data.highlightPosition || null
    })
  });
  
  if (!response.ok) {
    throw new Error('Failed to add comment');
  }
  
  return await response.json();
}

// Add highlight-specific comment
async function addHighlightComment(data) {
  return addComment(data);
}

// Vote on a comment
async function voteComment(commentId, voteType, userId) {
  const response = await fetch(`${API_BASE}/comments/${commentId}/vote`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${await getAuthToken()}`
    },
    body: JSON.stringify({ voteType, userId })
  });
  
  if (!response.ok) {
    throw new Error('Failed to vote');
  }
  
  return await response.json();
}

// Login with email/password
async function login(email, password) {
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
  currentUser = data.user;
  return data.user;
}

// Google Sign In
async function googleSignIn() {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: true }, async (token) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      
      // Get user info from Google
      const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const googleUser = await response.json();
      
      // Send to our backend
      const authResponse = await fetch(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: googleUser.email,
          name: googleUser.name,
          googleId: googleUser.id,
          picture: googleUser.picture
        })
      });
      
      const data = await authResponse.json();
      await chrome.storage.local.set({ authToken: data.token, user: data.user });
      currentUser = data.user;
      resolve(data.user);
    });
  });
}

// Register new user
async function register(username, email, password) {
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
  currentUser = data.user;
  return data.user;
}

// Logout
async function logout() {
  await chrome.storage.local.remove(['authToken', 'user']);
  currentUser = null;
  
  // Remove Google OAuth token if exists
  chrome.identity.getAuthToken({ interactive: false }, (token) => {
    if (token) {
      chrome.identity.removeCachedAuthToken({ token });
    }
  });
}

// Get current user from storage
async function getCurrentUser() {
  if (currentUser) return currentUser;
  
  const data = await chrome.storage.local.get(['user']);
  currentUser = data.user || null;
  return currentUser;
}

// Get auth token
async function getAuthToken() {
  const data = await chrome.storage.local.get(['authToken']);
  return data.authToken;
}

// Delete comment
async function deleteComment(commentId) {
  const response = await fetch(`${API_BASE}/comments/${commentId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${await getAuthToken()}`
    }
  });
  
  if (!response.ok) {
    throw new Error('Failed to delete comment');
  }
  
  return await response.json();
}

// Normalize URL for consistent storage
function normalizeUrl(url) {
  try {
    const urlObj = new URL(url);
    // Remove trailing slash, fragment, and common tracking params
    let normalized = urlObj.origin + urlObj.pathname;
    
    // Remove trailing slash
    if (normalized.endsWith('/')) {
      normalized = normalized.slice(0, -1);
    }
    
    return normalized.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

// Notification check alarm
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'checkNotifications') {
    await checkForNotifications();
  }
});

async function checkForNotifications() {
  const token = await getAuthToken();
  if (!token) return;
  
  try {
    const response = await fetch(`${API_BASE}/notifications`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (response.ok) {
      const notifications = await response.json();
      
      for (const notification of notifications) {
        showNotification(notification);
      }
    }
  } catch (error) {
    console.error('Error checking notifications:', error);
  }
}

function showNotification(notification) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: 'New Reply on WebLayer',
    message: notification.message,
    priority: 2
  });
}
