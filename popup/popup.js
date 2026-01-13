// Popup script for Time is Money extension

// Default settings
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

// Currency symbols for display
const CURRENCY_SYMBOLS = {
  USD: '$', EUR: '€', GBP: '£', SEK: 'kr', NOK: 'kr', DKK: 'kr',
  CHF: 'CHF', CAD: '$', AUD: '$', JPY: '¥', CNY: '¥',
  PLN: 'zł', INR: '₹', BRL: 'R$', MXN: '$'
};

// Shopping domains (simplified list for status check)
const SHOPPING_PATTERNS = [
  'amazon', 'ebay', 'aliexpress', 'wish', 'etsy', 'walmart', 'target',
  'zalando', 'hm.com', 'zara.com', 'asos', 'shein', 'boozt',
  'bestbuy', 'newegg', 'elgiganten', 'mediamarkt', 'ikea',
  'nike', 'adidas', 'sephora', 'nordstrom'
];

let currentTab = null;
let currentDomain = null;

// Get settings from storage
async function getSettings() {
  return new Promise(resolve => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, resolve);
  });
}

// Save settings to storage
async function saveSettings(settings) {
  return new Promise(resolve => {
    chrome.storage.sync.set(settings, resolve);
  });
}

// Calculate hourly rate
function calculateHourlyRate(settings) {
  if (!settings.income || settings.income <= 0) return 0;

  let hourlyRate;
  if (settings.incomeType === 'hourly') {
    hourlyRate = settings.income;
  } else {
    const weeksPerMonth = 52 / 12;
    const hoursPerMonth = settings.hoursPerWeek * weeksPerMonth;
    hourlyRate = settings.income / hoursPerMonth;
  }

  if (settings.taxRate > 0) {
    hourlyRate = hourlyRate * (1 - settings.taxRate / 100);
  }

  if (settings.commuteHours > 0 && settings.hoursPerWeek > 0) {
    const totalWeeklyHours = settings.hoursPerWeek + settings.commuteHours;
    const weeklyEarnings = hourlyRate * settings.hoursPerWeek;
    hourlyRate = weeklyEarnings / totalWeeklyHours;
  }

  return Math.round(hourlyRate * 100) / 100;
}

// Check if domain is a shopping site
function isShoppingDomain(hostname) {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  return SHOPPING_PATTERNS.some(pattern => host.includes(pattern));
}

// Get activation status for domain
function getActivationStatus(hostname, settings) {
  const host = hostname.toLowerCase().replace(/^www\./, '');

  if (!settings.extensionEnabled) {
    return { active: false, reason: 'extension-disabled', text: 'Extension disabled' };
  }

  if (settings.disabledDomains.includes(host)) {
    return { active: false, reason: 'manually-disabled', text: 'Manually disabled' };
  }

  if (settings.enabledDomains.includes(host)) {
    return { active: true, reason: 'manually-enabled', text: 'Manually enabled' };
  }

  if (settings.autoDetectShopping && isShoppingDomain(hostname)) {
    return { active: true, reason: 'auto-shopping', text: 'Shopping site (auto)' };
  }

  return { active: false, reason: 'not-enabled', text: 'Inactive' };
}

// Update hourly rate display
function updateHourlyRateDisplay(settings) {
  const rate = calculateHourlyRate(settings);
  const symbol = CURRENCY_SYMBOLS[settings.currency] || settings.currency;
  document.getElementById('hourlyRateDisplay').textContent = `${symbol}${rate.toFixed(2)}/hour`;
}

// Load settings into form
async function loadSettings() {
  const settings = await getSettings();

  document.getElementById('extensionEnabled').checked = settings.extensionEnabled;
  document.getElementById('income').value = settings.income || '';
  document.getElementById('incomeType').value = settings.incomeType;
  document.getElementById('currency').value = settings.currency;
  document.getElementById('hoursPerWeek').value = settings.hoursPerWeek || '';
  document.getElementById('commuteHours').value = settings.commuteHours || '';
  document.getElementById('taxRate').value = settings.taxRate || '';
  document.getElementById('autoDetectShopping').checked = settings.autoDetectShopping;

  updateHourlyRateDisplay(settings);
  updateDomainLists(settings);
  updateSiteSection(settings);
  updatePopupState(settings);
}

// Update popup enabled/disabled state
function updatePopupState(settings) {
  const popup = document.querySelector('.popup');
  if (settings.extensionEnabled) {
    popup.classList.remove('disabled');
  } else {
    popup.classList.add('disabled');
  }
}

// Update current site section
function updateSiteSection(settings) {
  if (!currentDomain) return;

  const domainEl = document.getElementById('currentDomain');
  const statusEl = document.getElementById('siteStatus');
  const toggleEl = document.getElementById('siteEnabled');

  domainEl.textContent = currentDomain;

  const status = getActivationStatus(currentDomain, settings);
  statusEl.textContent = status.text;
  statusEl.className = 'site-status';

  if (status.active) {
    statusEl.classList.add('active');
    if (status.reason === 'auto-shopping') {
      statusEl.classList.add('auto');
    }
  }

  toggleEl.checked = status.active;
}

// Update domain lists
function updateDomainLists(settings) {
  const enabledList = document.getElementById('enabledDomainsList');
  const disabledList = document.getElementById('disabledDomainsList');

  // Enabled domains
  if (settings.enabledDomains.length === 0) {
    enabledList.innerHTML = '<li class="empty">No sites manually enabled</li>';
  } else {
    enabledList.innerHTML = settings.enabledDomains.map(domain =>
      `<li><span>${domain}</span><button class="remove-btn" data-domain="${domain}" data-list="enabled">&times;</button></li>`
    ).join('');
  }

  // Disabled domains
  if (settings.disabledDomains.length === 0) {
    disabledList.innerHTML = '<li class="empty">No sites manually disabled</li>';
  } else {
    disabledList.innerHTML = settings.disabledDomains.map(domain =>
      `<li><span>${domain}</span><button class="remove-btn" data-domain="${domain}" data-list="disabled">&times;</button></li>`
    ).join('');
  }

  // Add remove button listeners
  document.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const domain = e.target.dataset.domain;
      const list = e.target.dataset.list;
      const settings = await getSettings();

      if (list === 'enabled') {
        settings.enabledDomains = settings.enabledDomains.filter(d => d !== domain);
      } else {
        settings.disabledDomains = settings.disabledDomains.filter(d => d !== domain);
      }

      await saveSettings(settings);
      updateDomainLists(settings);
      updateSiteSection(settings);
      notifyContentScript();
    });
  });
}

// Get current tab
async function getCurrentTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

// Extract domain from URL
function extractDomain(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

// Notify content script of changes
function notifyContentScript() {
  if (currentTab) {
    chrome.tabs.sendMessage(currentTab.id, { type: 'SETTINGS_CHANGED' }).catch(() => {});
  }
  // Also notify background to update badge
  chrome.runtime.sendMessage({ type: 'UPDATE_BADGE', tabId: currentTab?.id }).catch(() => {});
}

// Initialize popup
async function init() {
  // Get current tab info
  currentTab = await getCurrentTab();
  if (currentTab && currentTab.url) {
    currentDomain = extractDomain(currentTab.url);
  }

  // Load settings
  await loadSettings();

  // Tab switching
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

      tab.classList.add('active');
      const tabId = tab.dataset.tab + '-tab';
      document.getElementById(tabId).classList.add('active');
    });
  });

  // Master toggle
  document.getElementById('extensionEnabled').addEventListener('change', async (e) => {
    const settings = await getSettings();
    settings.extensionEnabled = e.target.checked;
    await saveSettings(settings);
    updatePopupState(settings);
    updateSiteSection(settings);
    notifyContentScript();
  });

  // Site toggle
  document.getElementById('siteEnabled').addEventListener('change', async (e) => {
    if (!currentDomain) return;

    const settings = await getSettings();
    const host = currentDomain.toLowerCase();

    if (e.target.checked) {
      // Enable site
      settings.disabledDomains = settings.disabledDomains.filter(d => d !== host);
      if (!settings.enabledDomains.includes(host) && !isShoppingDomain(currentDomain)) {
        settings.enabledDomains.push(host);
      }
    } else {
      // Disable site
      settings.enabledDomains = settings.enabledDomains.filter(d => d !== host);
      if (isShoppingDomain(currentDomain) && settings.autoDetectShopping) {
        // Add to disabled to override auto-detect
        if (!settings.disabledDomains.includes(host)) {
          settings.disabledDomains.push(host);
        }
      }
    }

    await saveSettings(settings);
    updateSiteSection(settings);
    updateDomainLists(settings);
    notifyContentScript();
  });

  // Auto-detect shopping toggle
  document.getElementById('autoDetectShopping').addEventListener('change', async (e) => {
    const settings = await getSettings();
    settings.autoDetectShopping = e.target.checked;
    await saveSettings(settings);
    updateSiteSection(settings);
    notifyContentScript();
  });

  // Clear all domains
  document.getElementById('clearAllDomains').addEventListener('click', async () => {
    const settings = await getSettings();
    settings.enabledDomains = [];
    settings.disabledDomains = [];
    await saveSettings(settings);
    updateDomainLists(settings);
    updateSiteSection(settings);
    notifyContentScript();
  });

  // Save settings button
  document.getElementById('saveSettings').addEventListener('click', async () => {
    const settings = await getSettings();

    settings.income = parseFloat(document.getElementById('income').value) || 0;
    settings.incomeType = document.getElementById('incomeType').value;
    settings.currency = document.getElementById('currency').value;
    settings.hoursPerWeek = parseFloat(document.getElementById('hoursPerWeek').value) || 40;
    settings.commuteHours = parseFloat(document.getElementById('commuteHours').value) || 0;
    settings.taxRate = parseFloat(document.getElementById('taxRate').value) || 0;
    settings.hourlyRate = calculateHourlyRate(settings);

    await saveSettings(settings);
    updateHourlyRateDisplay(settings);

    // Visual feedback
    const btn = document.getElementById('saveSettings');
    btn.textContent = 'Saved!';
    btn.classList.add('saved');
    setTimeout(() => {
      btn.textContent = 'Save Settings';
      btn.classList.remove('saved');
    }, 1500);

    notifyContentScript();
  });

  // Update hourly rate on input changes
  ['income', 'incomeType', 'hoursPerWeek', 'commuteHours', 'taxRate', 'currency'].forEach(id => {
    document.getElementById(id).addEventListener('input', async () => {
      const settings = await getSettings();
      settings.income = parseFloat(document.getElementById('income').value) || 0;
      settings.incomeType = document.getElementById('incomeType').value;
      settings.currency = document.getElementById('currency').value;
      settings.hoursPerWeek = parseFloat(document.getElementById('hoursPerWeek').value) || 40;
      settings.commuteHours = parseFloat(document.getElementById('commuteHours').value) || 0;
      settings.taxRate = parseFloat(document.getElementById('taxRate').value) || 0;
      updateHourlyRateDisplay(settings);
    });
  });
}

// Run on DOM load
document.addEventListener('DOMContentLoaded', init);
