// Background service worker for Time is Money extension

// Default settings (for checking activation)
const DEFAULT_SETTINGS = {
  income: 0,
  incomeType: 'monthly',
  currency: 'USD',
  hoursPerWeek: 40,
  commuteHours: 0,
  taxRate: 0,
  hourlyRate: 0,
  enabledDomains: [],
  disabledDomains: [],
  autoDetectShopping: true,
  extensionEnabled: true
};

// Shopping domain patterns (subset for quick check)
const SHOPPING_PATTERNS = [
  'amazon', 'ebay', 'aliexpress', 'wish', 'etsy', 'walmart', 'target',
  'zalando', 'hm.com', 'zara.com', 'asos', 'shein', 'boozt',
  'bestbuy', 'newegg', 'elgiganten', 'mediamarkt', 'ikea',
  'nike', 'adidas', 'sephora', 'nordstrom', 'wayfair', 'overstock',
  'costco', 'macys', 'kohls', 'homedepot', 'lowes', 'chewy'
];

// Track conversion counts per tab
const tabCounts = new Map();

// Get settings
async function getSettings() {
  return new Promise(resolve => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, resolve);
  });
}

// Check if domain is shopping site
function isShoppingDomain(hostname) {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  return SHOPPING_PATTERNS.some(pattern => host.includes(pattern));
}

// Check if extension should be active for this URL
async function shouldActivate(url) {
  if (!url || !url.startsWith('http')) {
    return false;
  }

  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.replace(/^www\./, '');
    const settings = await getSettings();

    if (!settings.extensionEnabled) {
      return false;
    }

    if (settings.disabledDomains.includes(hostname)) {
      return false;
    }

    if (settings.enabledDomains.includes(hostname)) {
      return true;
    }

    if (settings.autoDetectShopping && isShoppingDomain(hostname)) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

// Update icon and badge for a tab
async function updateBadge(tabId, url) {
  const isActive = await shouldActivate(url);
  const count = tabCounts.get(tabId) || 0;

  // Set icon
  const iconPath = isActive ? {
    16: 'icons/icon16.png',
    48: 'icons/icon48.png',
    128: 'icons/icon128.png'
  } : {
    16: 'icons/icon16-inactive.png',
    48: 'icons/icon48.png',
    128: 'icons/icon128.png'
  };

  try {
    await chrome.action.setIcon({ tabId, path: iconPath });

    // Set badge
    if (isActive && count > 0) {
      const badgeText = count > 999 ? '999+' : count.toString();
      await chrome.action.setBadgeText({ tabId, text: badgeText });
      await chrome.action.setBadgeBackgroundColor({ tabId, color: '#4a90d9' });
    } else {
      await chrome.action.setBadgeText({ tabId, text: '' });
    }
  } catch (e) {
    // Tab might be closed or invalid
  }
}

// Handle messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'CONVERSION_COUNT') {
    const tabId = sender.tab?.id;
    if (tabId) {
      tabCounts.set(tabId, message.count);
      updateBadge(tabId, sender.tab.url);
    }
  } else if (message.type === 'UPDATE_BADGE') {
    // Request from popup to update badge
    if (message.tabId) {
      chrome.tabs.get(message.tabId, (tab) => {
        if (!chrome.runtime.lastError && tab) {
          updateBadge(tab.id, tab.url);
        }
      });
    }
  }
  return true;
});

// Handle tab updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    updateBadge(tabId, tab.url);
  }
});

// Handle tab activation
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    updateBadge(tab.id, tab.url);
  } catch {
    // Tab might not exist
  }
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  tabCounts.delete(tabId);
});

// Handle storage changes
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync') {
    // Settings changed, update all active tabs
    chrome.tabs.query({}, (tabs) => {
      tabs.forEach(tab => {
        if (tab.url) {
          updateBadge(tab.id, tab.url);
          // Notify content script
          chrome.tabs.sendMessage(tab.id, { type: 'SETTINGS_CHANGED' }).catch(() => {});
        }
      });
    });
  }
});

// Initialize on install
chrome.runtime.onInstalled.addListener(() => {
  console.log('[Time is Money] Extension installed');
});
