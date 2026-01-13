// Storage wrapper for chrome.storage.sync

const DEFAULT_SETTINGS = {
  // User settings
  income: 0,
  incomeType: 'monthly', // 'monthly' or 'hourly'
  currency: 'USD',
  hoursPerWeek: 40,
  commuteHours: 0,
  taxRate: 0,
  hourlyRate: 0,

  // Site activation
  enabledDomains: [],
  disabledDomains: [],
  autoDetectShopping: true,

  // Global toggle
  extensionEnabled: true
};

// Get all settings
async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(DEFAULT_SETTINGS, (result) => {
      resolve(result);
    });
  });
}

// Save settings
async function saveSettings(settings) {
  return new Promise((resolve) => {
    chrome.storage.sync.set(settings, resolve);
  });
}

// Calculate hourly rate from settings
function calculateHourlyRate(settings) {
  if (!settings.income || settings.income <= 0) {
    return 0;
  }

  let hourlyRate;

  if (settings.incomeType === 'hourly') {
    hourlyRate = settings.income;
  } else {
    // Monthly salary to hourly
    const weeksPerMonth = 52 / 12;
    const hoursPerMonth = settings.hoursPerWeek * weeksPerMonth;
    hourlyRate = settings.income / hoursPerMonth;
  }

  // Apply tax rate
  if (settings.taxRate > 0) {
    hourlyRate = hourlyRate * (1 - settings.taxRate / 100);
  }

  // Add commute time (unpaid work time)
  if (settings.commuteHours > 0 && settings.hoursPerWeek > 0) {
    const totalWeeklyHours = settings.hoursPerWeek + settings.commuteHours;
    const weeklyEarnings = hourlyRate * settings.hoursPerWeek;
    hourlyRate = weeklyEarnings / totalWeeklyHours;
  }

  return Math.round(hourlyRate * 100) / 100;
}

// Add domain to enabled list
async function enableDomain(domain) {
  const settings = await getSettings();
  const host = domain.toLowerCase().replace(/^www\./, '');

  // Remove from disabled if present
  settings.disabledDomains = settings.disabledDomains.filter(d => d !== host);

  // Add to enabled if not present
  if (!settings.enabledDomains.includes(host)) {
    settings.enabledDomains.push(host);
  }

  await saveSettings(settings);
  return settings;
}

// Add domain to disabled list
async function disableDomain(domain) {
  const settings = await getSettings();
  const host = domain.toLowerCase().replace(/^www\./, '');

  // Remove from enabled if present
  settings.enabledDomains = settings.enabledDomains.filter(d => d !== host);

  // Add to disabled if not present
  if (!settings.disabledDomains.includes(host)) {
    settings.disabledDomains.push(host);
  }

  await saveSettings(settings);
  return settings;
}

// Remove domain from both lists (reset to default behavior)
async function resetDomain(domain) {
  const settings = await getSettings();
  const host = domain.toLowerCase().replace(/^www\./, '');

  settings.enabledDomains = settings.enabledDomains.filter(d => d !== host);
  settings.disabledDomains = settings.disabledDomains.filter(d => d !== host);

  await saveSettings(settings);
  return settings;
}

// Export for content script context
if (typeof window !== 'undefined') {
  window.TimeIsMoney = window.TimeIsMoney || {};
  window.TimeIsMoney.storage = {
    DEFAULT_SETTINGS,
    getSettings,
    saveSettings,
    calculateHourlyRate,
    enableDomain,
    disableDomain,
    resetDomain
  };
}
