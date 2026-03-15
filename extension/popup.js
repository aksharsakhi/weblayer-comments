// Popup Script - WebLayer Comments

document.addEventListener('DOMContentLoaded', init);

async function init() {
  const usernameInput = document.getElementById('username-input');
  const openBtn = document.getElementById('open-btn');
  
  // Load current username
  const stored = await chrome.storage.local.get(['weblayer_username']);
  usernameInput.value = stored.weblayer_username || 'Anonymous';
  
  // Save username on change
  usernameInput.addEventListener('change', async () => {
    const newUsername = usernameInput.value.trim() || 'Anonymous';
    await chrome.storage.local.set({ weblayer_username: newUsername });
  });
  
  // Open sidebar on current page
  openBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Check if we can inject (not chrome:// or extension pages)
    if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
      alert('Cannot open comments on this page');
      return;
    }
    
    chrome.tabs.sendMessage(tab.id, { action: 'toggleSidebar' });
    window.close();
  });
}
