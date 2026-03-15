// Background Service Worker - WebLayer Comments
// Minimal background script for extension lifecycle

// Handle extension install
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('WebLayer Comments installed!');
    
    // Set default settings
    chrome.storage.local.set({
      weblayer_username: generateUsername(),
      weblayer_votes: {}
    });
  }
});

// Generate random anonymous username
function generateUsername() {
  const adjectives = ['Happy', 'Clever', 'Swift', 'Bright', 'Cool', 'Quick', 'Sharp', 'Witty', 'Brave', 'Calm'];
  const nouns = ['Panda', 'Tiger', 'Eagle', 'Dragon', 'Phoenix', 'Wolf', 'Bear', 'Fox', 'Hawk', 'Lion'];
  const num = Math.floor(Math.random() * 999);
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]}${nouns[Math.floor(Math.random() * nouns.length)]}${num}`;
}

// Handle messages from content script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getUsername') {
    chrome.storage.local.get(['weblayer_username'], (result) => {
      sendResponse({ username: result.weblayer_username });
    });
    return true; // Keep channel open for async response
  }
  
  if (message.action === 'setUsername') {
    chrome.storage.local.set({ weblayer_username: message.username }, () => {
      sendResponse({ success: true });
    });
    return true;
  }
});
