// Content Script - Injected into every webpage
// Creates floating comment button and sidebar

let sidebar = null;
let floatingBtn = null;
let isSidebarOpen = false;
let highlightSelection = null;

// Initialize on load
document.addEventListener('DOMContentLoaded', init);

function init() {
  // Wait a bit for page to fully load
  setTimeout(() => {
    createFloatingButton();
    setupTextHighlighting();
  }, 1000);
}

// Create floating comment button
function createFloatingButton() {
  // Remove existing button if any
  if (floatingBtn) {
    floatingBtn.remove();
  }
  
  floatingBtn = document.createElement('div');
  floatingBtn.id = 'weblayer-floating-btn';
  floatingBtn.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M21 11.5C21 16.75 16.75 21 11.5 21C9.64 21 7.9 20.42 6.46 19.43L3 20L3.57 16.54C2.58 15.1 2 13.36 2 11.5C2 6.25 6.25 2 11.5 2C16.75 2 21 6.25 21 11.5Z" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="8" cy="11" r="1" fill="white"/>
      <circle cx="11.5" cy="11" r="1" fill="white"/>
      <circle cx="15" cy="11" r="1" fill="white"/>
    </svg>
  `;
  floatingBtn.title = 'Open WebLayer Comments';
  
  // Styling
  Object.assign(floatingBtn.style, {
    position: 'fixed',
    bottom: '20px',
    right: '20px',
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    backgroundColor: '#4F46E5',
    boxShadow: '0 4px 12px rgba(79, 70, 229, 0.4)',
    cursor: 'pointer',
    zIndex: '2147483647',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'transform 0.2s, box-shadow 0.2s',
    userSelect: 'none'
  });
  
  // Hover effect
  floatingBtn.addEventListener('mouseenter', () => {
    floatingBtn.style.transform = 'scale(1.1)';
    floatingBtn.style.boxShadow = '0 6px 16px rgba(79, 70, 229, 0.5)';
  });
  
  floatingBtn.addEventListener('mouseleave', () => {
    floatingBtn.style.transform = 'scale(1)';
    floatingBtn.style.boxShadow = '0 4px 12px rgba(79, 70, 229, 0.4)';
  });
  
  // Click handler
  floatingBtn.addEventListener('click', toggleSidebar);
  
  document.body.appendChild(floatingBtn);
}

// Toggle sidebar visibility
function toggleSidebar() {
  if (isSidebarOpen) {
    closeSidebar();
  } else {
    openSidebar();
  }
}

// Open sidebar
function openSidebar() {
  if (sidebar) return;
  
  isSidebarOpen = true;
  
  // Create sidebar container
  sidebar = document.createElement('div');
  sidebar.id = 'weblayer-sidebar';
  
  Object.assign(sidebar.style, {
    position: 'fixed',
    top: '0',
    right: '0',
    width: '400px',
    height: '100vh',
    backgroundColor: '#ffffff',
    boxShadow: '-4px 0 16px rgba(0, 0, 0, 0.1)',
    zIndex: '2147483646',
    transition: 'transform 0.3s ease-out',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    display: 'flex',
    flexDirection: 'column'
  });
  
  // Create iframe for React app
  const iframe = document.createElement('iframe');
  iframe.id = 'weblayer-sidebar-iframe';
  iframe.src = chrome.runtime.getURL('sidebar.html');
  
  Object.assign(iframe.style, {
    width: '100%',
    height: '100%',
    border: 'none',
    backgroundColor: '#ffffff'
  });
  
  sidebar.appendChild(iframe);
  document.body.appendChild(sidebar);
  
  // Animate in
  requestAnimationFrame(() => {
    sidebar.style.transform = 'translateX(0)';
  });
  
  // Close button
  const closeBtn = document.createElement('div');
  closeBtn.id = 'weblayer-close-btn';
  closeBtn.innerHTML = '×';
  
  Object.assign(closeBtn.style, {
    position: 'absolute',
    top: '12px',
    right: '12px',
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: '#f3f4f6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    fontSize: '20px',
    color: '#6b7280',
    zIndex: '10',
    transition: 'background-color 0.2s'
  });
  
  closeBtn.addEventListener('mouseenter', () => {
    closeBtn.style.backgroundColor = '#e5e7eb';
  });
  
  closeBtn.addEventListener('mouseleave', () => {
    closeBtn.style.backgroundColor = '#f3f4f6';
  });
  
  closeBtn.addEventListener('click', closeSidebar);
  sidebar.appendChild(closeBtn);
  
  // Add escape key listener
  document.addEventListener('keydown', handleEscapeKey);
  
  // Send page info to sidebar
  setTimeout(() => {
    sendPageInfoToSidebar();
  }, 100);
}

// Close sidebar
function closeSidebar() {
  if (!sidebar) return;
  
  isSidebarOpen = false;
  sidebar.style.transform = 'translateX(100%)';
  
  setTimeout(() => {
    if (sidebar) {
      sidebar.remove();
      sidebar = null;
    }
  }, 300);
  
  document.removeEventListener('keydown', handleEscapeKey);
}

// Handle escape key
function handleEscapeKey(e) {
  if (e.key === 'Escape' && isSidebarOpen) {
    closeSidebar();
  }
}

// Send page info to sidebar iframe
function sendPageInfoToSidebar() {
  const iframe = document.getElementById('weblayer-sidebar-iframe');
  if (!iframe || !iframe.contentWindow) return;
  
  iframe.contentWindow.postMessage({
    type: 'WEBLAYER_PAGE_INFO',
    data: {
      url: window.location.href,
      title: document.title
    }
  }, '*');
}

// Setup text highlighting for comment attachment
function setupTextHighlighting() {
  document.addEventListener('mouseup', handleTextSelection);
}

// Handle text selection
function handleTextSelection(e) {
  const selection = window.getSelection();
  const selectedText = selection.toString().trim();
  
  if (selectedText.length > 0) {
    // Show highlight comment button
    showHighlightButton(selection, selectedText);
  } else {
    hideHighlightButton();
  }
}

// Show button to comment on highlighted text
function showHighlightButton(selection, selectedText) {
  hideHighlightButton(); // Remove existing button
  
  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  
  const btn = document.createElement('div');
  btn.id = 'weblayer-highlight-btn';
  btn.innerHTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M21 11.5C21 16.75 16.75 21 11.5 21C9.64 21 7.9 20.42 6.46 19.43L3 20L3.57 16.54C2.58 15.1 2 13.36 2 11.5C2 6.25 6.25 2 11.5 2C16.75 2 21 6.25 21 11.5Z" fill="#4F46E5"/>
    </svg>
    <span>Comment</span>
  `;
  
  Object.assign(btn.style, {
    position: 'fixed',
    top: `${rect.top + window.scrollY - 50}px`,
    left: `${rect.left + (rect.width / 2) - 50}px`,
    padding: '8px 16px',
    backgroundColor: '#4F46E5',
    color: 'white',
    borderRadius: '20px',
    fontSize: '13px',
    fontWeight: '500',
    cursor: 'pointer',
    zIndex: '2147483647',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    boxShadow: '0 2px 8px rgba(79, 70, 229, 0.4)',
    userSelect: 'none'
  });
  
  btn.addEventListener('click', () => {
    highlightSelection = {
      text: selectedText,
      position: {
        startOffset: range.startOffset,
        endOffset: range.endOffset,
        startContainer: getNodePath(range.startContainer),
        endContainer: getNodePath(range.endContainer)
      }
    };
    
    openSidebar();
    
    // Wait for sidebar to open then send highlight info
    setTimeout(() => {
      const iframe = document.getElementById('weblayer-sidebar-iframe');
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage({
          type: 'WEBLAYER_HIGHLIGHT',
          data: highlightSelection
        }, '*');
      }
    }, 200);
    
    hideHighlightButton();
  });
  
  document.body.appendChild(btn);
}

// Hide highlight button
function hideHighlightButton() {
  const btn = document.getElementById('weblayer-highlight-btn');
  if (btn) btn.remove();
}

// Get node path for storing highlight position
function getNodePath(node) {
  const path = [];
  let current = node;
  
  while (current && current !== document.body) {
    const parent = current.parentNode;
    if (parent) {
      const index = Array.from(parent.childNodes).indexOf(current);
      path.unshift(index);
    }
    current = parent;
  }
  
  return path;
}

// Listen for messages from sidebar iframe
window.addEventListener('message', (event) => {
  if (event.data && event.data.type) {
    switch (event.data.type) {
      case 'WEBLAYER_CLOSE_SIDEBAR':
        closeSidebar();
        break;
        
      case 'WEBLAYER_GET_PAGE_INFO':
        sendPageInfoToSidebar();
        break;
    }
  }
});

// Send initial page info when sidebar loads
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'getPageInfo') {
    sendResponse({
      url: window.location.href,
      title: document.title
    });
  }
  return true;
});

console.log('WebLayer Comments content script loaded');
