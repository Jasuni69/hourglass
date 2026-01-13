// Content script for Time is Money extension

(function() {
  'use strict';

  // Access utilities from window.TimeIsMoney namespace
  const { domains, storage, priceParser, converter } = window.TimeIsMoney;

  // State
  let settings = null;
  let isActive = false;
  let conversionCount = 0;
  let observer = null;
  let debounceTimer = null;

  // Mark for processed nodes
  const PROCESSED_ATTR = 'data-tim-original';
  const PROCESSED_CLASS = 'tim-converted';

  // Initialize
  async function init() {
    settings = await storage.getSettings();

    // Check if should activate
    const hostname = window.location.hostname;
    isActive = domains.shouldActivate(hostname, settings);

    if (!isActive) {
      // Send message to update badge (inactive)
      sendConversionCount(0);
      return;
    }

    // Calculate hourly rate if needed
    if (!settings.hourlyRate || settings.hourlyRate <= 0) {
      settings.hourlyRate = storage.calculateHourlyRate(settings);
    }

    if (settings.hourlyRate <= 0) {
      // No valid hourly rate, can't convert
      sendConversionCount(0);
      return;
    }

    // Process page
    processDocument();

    // Set up observer for dynamic content
    setupObserver();

    // Send initial count
    sendConversionCount(conversionCount);
  }

  // Process entire document
  function processDocument() {
    const startTime = performance.now();
    conversionCount = 0;

    // Use TreeWalker for efficient text node traversal
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          if (!priceParser.shouldProcessNode(node)) {
            return NodeFilter.FILTER_REJECT;
          }
          // Check if text might contain a price (quick check)
          const text = node.textContent;
          if (!text || text.trim().length < 2) {
            return NodeFilter.FILTER_REJECT;
          }
          // Quick check for price-like characters
          if (!/[\d$€£¥₹₽]/.test(text)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    const nodesToProcess = [];
    while (walker.nextNode()) {
      nodesToProcess.push(walker.currentNode);
    }

    // Process collected nodes
    nodesToProcess.forEach(node => {
      processTextNode(node);
    });

    const elapsed = performance.now() - startTime;
    console.log(`[Time is Money] Processed ${conversionCount} prices in ${elapsed.toFixed(2)}ms`);
  }

  // Process a single text node
  function processTextNode(textNode) {
    const text = textNode.textContent;
    const prices = priceParser.findPrices(text);

    if (prices.length === 0) return;

    // Sort prices by index (descending) to replace from end to start
    prices.sort((a, b) => b.index - a.index);

    let newText = text;
    let hasConversion = false;

    for (const price of prices) {
      const timeStr = converter.convertPriceToTime(
        price.value,
        price.currency,
        settings
      );

      if (timeStr) {
        // Replace price with time
        newText = newText.substring(0, price.index) +
                  timeStr +
                  newText.substring(price.index + price.length);
        hasConversion = true;
        conversionCount++;
      }
    }

    if (hasConversion) {
      // Store original in parent element
      const parent = textNode.parentElement;
      if (parent && !parent.hasAttribute(PROCESSED_ATTR)) {
        parent.setAttribute(PROCESSED_ATTR, text);
        parent.classList.add(PROCESSED_CLASS);
        parent.title = text; // Tooltip shows original price
      }

      // Update text
      textNode.textContent = newText;
    }
  }

  // Set up MutationObserver for dynamic content
  function setupObserver() {
    if (observer) {
      observer.disconnect();
    }

    observer = new MutationObserver((mutations) => {
      // Debounce processing
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }

      debounceTimer = setTimeout(() => {
        const addedNodes = [];

        mutations.forEach(mutation => {
          if (mutation.type === 'childList') {
            mutation.addedNodes.forEach(node => {
              if (node.nodeType === Node.ELEMENT_NODE) {
                addedNodes.push(node);
              } else if (node.nodeType === Node.TEXT_NODE) {
                if (priceParser.shouldProcessNode(node)) {
                  processTextNode(node);
                }
              }
            });
          }
        });

        // Process added element nodes
        addedNodes.forEach(node => {
          processElementNode(node);
        });

        // Update badge
        sendConversionCount(conversionCount);
      }, 100);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  // Process an element node (scan its text descendants)
  function processElementNode(element) {
    const walker = document.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          if (!priceParser.shouldProcessNode(node)) {
            return NodeFilter.FILTER_REJECT;
          }
          const text = node.textContent;
          if (!text || text.trim().length < 2) {
            return NodeFilter.FILTER_REJECT;
          }
          if (!/[\d$€£¥₹₽]/.test(text)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    while (walker.nextNode()) {
      processTextNode(walker.currentNode);
    }
  }

  // Revert all conversions
  function revertConversions() {
    document.querySelectorAll(`[${PROCESSED_ATTR}]`).forEach(el => {
      const original = el.getAttribute(PROCESSED_ATTR);
      if (original && el.firstChild && el.firstChild.nodeType === Node.TEXT_NODE) {
        el.firstChild.textContent = original;
      }
      el.removeAttribute(PROCESSED_ATTR);
      el.classList.remove(PROCESSED_CLASS);
      el.removeAttribute('title');
    });
    conversionCount = 0;
  }

  // Send conversion count to background script
  function sendConversionCount(count) {
    chrome.runtime.sendMessage({
      type: 'CONVERSION_COUNT',
      count: count
    }).catch(() => {
      // Extension context invalidated, ignore
    });
  }

  // Handle messages from popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'SETTINGS_CHANGED') {
      // Reload settings and re-process
      handleSettingsChange();
    } else if (message.type === 'GET_COUNT') {
      sendResponse({ count: conversionCount });
    }
    return true;
  });

  // Handle settings change
  async function handleSettingsChange() {
    const oldActive = isActive;
    settings = await storage.getSettings();

    const hostname = window.location.hostname;
    isActive = domains.shouldActivate(hostname, settings);

    if (!settings.hourlyRate || settings.hourlyRate <= 0) {
      settings.hourlyRate = storage.calculateHourlyRate(settings);
    }

    if (oldActive && !isActive) {
      // Was active, now inactive - revert
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      revertConversions();
      sendConversionCount(0);
    } else if (!oldActive && isActive && settings.hourlyRate > 0) {
      // Was inactive, now active - process
      processDocument();
      setupObserver();
      sendConversionCount(conversionCount);
    } else if (isActive && settings.hourlyRate > 0) {
      // Still active, re-process with new settings
      revertConversions();
      processDocument();
      sendConversionCount(conversionCount);
    } else {
      sendConversionCount(0);
    }
  }

  // Add CSS for hover effect
  function addStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .${PROCESSED_CLASS} {
        cursor: help;
      }
      .${PROCESSED_CLASS}:hover {
        background-color: rgba(74, 144, 217, 0.1);
        border-radius: 2px;
      }
    `;
    document.head.appendChild(style);
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      addStyles();
      init();
    });
  } else {
    addStyles();
    init();
  }

})();
