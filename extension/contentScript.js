// Content Script - WebLayer Comments
// Injects floating button and sidebar into every webpage

(function() {
  'use strict';
  
  // Prevent double injection
  if (window.__weblayerInjected) return;
  window.__weblayerInjected = true;
  
  // State
  let sidebarOpen = false;
  
  // Create floating button
  function createFloatingButton() {
    const btn = document.createElement('button');
    btn.id = 'weblayer-floating-btn';
    btn.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
    `;
    btn.title = 'WebLayer Comments';
    
    btn.addEventListener('click', toggleSidebar);
    document.body.appendChild(btn);
    
    return btn;
  }
  
  // Create sidebar container
  function createSidebar() {
    const sidebar = document.createElement('div');
    sidebar.id = 'weblayer-sidebar';
    
    const iframe = document.createElement('iframe');
    iframe.id = 'weblayer-sidebar-iframe';
    iframe.src = chrome.runtime.getURL('sidebar.html');
    iframe.style.cssText = 'width:100%;height:100%;border:none;';
    
    sidebar.appendChild(iframe);
    document.body.appendChild(sidebar);
    
    return sidebar;
  }
  
  // Create overlay
  function createOverlay() {
    const overlay = document.createElement('div');
    overlay.id = 'weblayer-overlay';
    overlay.style.display = 'none';
    overlay.addEventListener('click', closeSidebar);
    document.body.appendChild(overlay);
    return overlay;
  }
  
  // Toggle sidebar
  function toggleSidebar() {
    sidebarOpen ? closeSidebar() : openSidebar();
  }
  
  // Open sidebar
  function openSidebar() {
    sidebarOpen = true;
    const sidebar = document.getElementById('weblayer-sidebar');
    const overlay = document.getElementById('weblayer-overlay');
    
    sidebar.classList.add('open');
    overlay.style.display = 'block';
    document.body.style.overflow = 'hidden';
    
    // Send page info to sidebar
    sendPageInfo();
  }
  
  // Close sidebar
  function closeSidebar() {
    sidebarOpen = false;
    const sidebar = document.getElementById('weblayer-sidebar');
    const overlay = document.getElementById('weblayer-overlay');
    
    sidebar.classList.remove('open');
    overlay.style.display = 'none';
    document.body.style.overflow = '';
  }
  
  // Send page info to sidebar iframe
  function sendPageInfo() {
    const iframe = document.getElementById('weblayer-sidebar-iframe');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({
        type: 'WEBLAYER_PAGE_INFO',
        url: window.location.href,
        title: document.title
      }, '*');
    }
  }
  
  // Listen for messages from sidebar
  window.addEventListener('message', (event) => {
    if (event.data.type === 'WEBLAYER_CLOSE_SIDEBAR') {
      closeSidebar();
    }
  });
  
  // Listen for messages from background/popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'toggleSidebar') {
      toggleSidebar();
      sendResponse({ success: true });
    }
    return true;
  });
  
  // Initialize
  function init() {
    // Wait for DOM
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        createFloatingButton();
        createSidebar();
        createOverlay();
      });
    } else {
      createFloatingButton();
      createSidebar();
      createOverlay();
    }
  }
  
  init();
})();
