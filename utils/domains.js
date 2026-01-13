// Shopping domains - auto-enabled by default
const SHOPPING_DOMAINS = [
  // Global marketplaces
  'amazon',
  'ebay',
  'aliexpress',
  'wish',
  'etsy',
  'walmart',
  'target',

  // Fashion
  'zalando',
  'hm.com',
  'zara.com',
  'asos.com',
  'shein',
  'boozt',
  'aboutyou',
  'uniqlo',
  'nike.com',
  'adidas',
  'reebok',
  'puma.com',
  'northface',
  'patagonia',
  'lululemon',
  'gap.com',
  'oldnavy',
  'forever21',
  'urbanoutfitters',
  'nastygal',
  'boohoo',
  'prettylittlething',
  'missguided',
  'mango.com',
  'pullandbear',
  'bershka',
  'stradivarius',
  'massimodutti',
  'oysho',
  'cos.com',
  'arket.com',
  'weekday.com',
  'monki.com',
  'stories.com',

  // Electronics
  'bestbuy',
  'newegg',
  'bhphotovideo',
  'elgiganten',
  'mediamarkt',
  'saturn',
  'currys',
  'komplett',
  'dustin',
  'inet.se',
  'webhallen',
  'power.se',
  'apple.com/shop',
  'store.google',
  'samsung.com/shop',

  // Home & Furniture
  'ikea',
  'wayfair',
  'overstock',
  'westelm',
  'cb2',
  'crateandbarrel',
  'potterybarn',
  'anthropologie',
  'jysk',
  'homesense',
  'homegoods',

  // General retail
  'costco',
  'samsclub',
  'kohls',
  'macys',
  'nordstrom',
  'bloomingdales',
  'neimanmarcus',
  'saksoff5th',
  'jcpenney',
  'belk.com',
  'dillards',
  'tjmaxx',
  'marshalls',
  'ross',

  // Sports & Outdoor
  'rei.com',
  'backcountry',
  'moosejaw',
  'dicks',
  'sportsdirect',
  'decathlon',
  'wiggle',
  'chainreactioncycles',
  'stadiumoutlet',
  'xxl',

  // Beauty
  'sephora',
  'ulta',
  'beautybay',
  'cultbeauty',
  'lookfantastic',
  'dermstore',
  'spacenk',
  'bluemercury',
  'glossier',
  'colourpop',

  // Books & Media
  'bookdepository',
  'barnesandnoble',
  'thriftbooks',
  'abebooks',
  'adlibris',
  'bokus',

  // Grocery & Food
  'instacart',
  'freshdirect',
  'amazon.com/fresh',
  'walmart.com/grocery',
  'ocado',
  'tesco.com',
  'sainsburys',
  'asda.com',
  'morrisons',
  'waitrose',
  'ica.se',
  'coop.se',
  'hemkop',
  'willys',
  'lidl',
  'aldi',

  // Drugstores
  'cvs.com',
  'walgreens',
  'riteaid',
  'boots.com',
  'superdrug',
  'apotek',

  // Deals & Coupons
  'groupon',
  'slickdeals',
  'retailmenot',
  'honey',

  // Luxury
  'farfetch',
  'net-a-porter',
  'mytheresa',
  'matchesfashion',
  'ssense',
  'mrporter',
  'theoutnet',
  'yoox',

  // Scandinavian
  'ellos',
  'nelly',
  'cdon',
  'lyko',
  'bangerhead',
  'apotea',
  'matas',
  'nordicnest',
  'finnishdesignshop',
  'royaldesign',

  // UK specific
  'argos',
  'ao.com',
  'very.co.uk',
  'littlewoods',
  'next.co.uk',
  'johnlewis',
  'selfridges',
  'harrods',

  // German
  'otto',
  'bonprix',
  'tchibo',
  'lidl.de',
  'real.de',
  'notebooksbilliger',
  'alternate',

  // French
  'cdiscount',
  'fnac',
  'darty',
  'laredoute',
  'boulanger',

  // Spanish
  'elcorteingles',
  'pccomponentes',

  // Dutch
  'bol.com',
  'coolblue',
  'wehkamp',

  // Australian
  'jbhifi',
  'harveynorman',
  'kmart.com.au',
  'bigw',
  'myer',
  'davidjones',

  // Asian
  'rakuten',
  'yodobashi',
  'taobao',
  'tmall',
  'jd.com',
  'lazada',
  'shopee',
  'qoo10',
  'gmarket',
  'coupang',

  // DIY & Hardware
  'homedepot',
  'lowes',
  'menards',
  'bunnings',
  'bauhaus',
  'hornbach',
  'obi',
  'screwfix',
  'toolstation',

  // Pet supplies
  'chewy',
  'petco',
  'petsmart',
  'zooplus',
  'bitiba',

  // Office & School
  'staples',
  'officedepot',
  'viking',

  // Toys & Games
  'lego.com/shop',
  'toysrus',
  'gamestop',
  'thinkgeek'
];

// Match hostname against shopping domains
function isShoppingDomain(hostname) {
  const host = hostname.toLowerCase().replace(/^www\./, '');

  for (const domain of SHOPPING_DOMAINS) {
    // Direct match or subdomain match
    if (host === domain || host.endsWith('.' + domain)) {
      return true;
    }

    // Pattern match (e.g., 'amazon' matches amazon.com, amazon.co.uk, amazon.de)
    if (!domain.includes('.')) {
      // Simple pattern - matches domain anywhere in hostname
      if (host.includes(domain + '.') || host.startsWith(domain + '.')) {
        return true;
      }
    }

    // Exact domain with any TLD
    const baseDomain = domain.split('.')[0];
    const hostParts = host.split('.');
    if (hostParts[0] === baseDomain || (hostParts.length > 1 && hostParts[hostParts.length - 2] === baseDomain)) {
      return true;
    }
  }

  return false;
}

// Check if extension should activate on this hostname
function shouldActivate(hostname, settings) {
  // Global kill switch
  if (settings.extensionEnabled === false) {
    return false;
  }

  const host = hostname.toLowerCase().replace(/^www\./, '');

  // Check manually disabled domains first (overrides auto-detect)
  if (settings.disabledDomains && settings.disabledDomains.includes(host)) {
    return false;
  }

  // Check manually enabled domains
  if (settings.enabledDomains && settings.enabledDomains.includes(host)) {
    return true;
  }

  // Check auto-detect shopping sites
  if (settings.autoDetectShopping !== false && isShoppingDomain(hostname)) {
    return true;
  }

  // Default: off
  return false;
}

// Get activation status for display
function getActivationStatus(hostname, settings) {
  const host = hostname.toLowerCase().replace(/^www\./, '');

  if (settings.extensionEnabled === false) {
    return { active: false, reason: 'extension-disabled' };
  }

  if (settings.disabledDomains && settings.disabledDomains.includes(host)) {
    return { active: false, reason: 'manually-disabled' };
  }

  if (settings.enabledDomains && settings.enabledDomains.includes(host)) {
    return { active: true, reason: 'manually-enabled' };
  }

  if (settings.autoDetectShopping !== false && isShoppingDomain(hostname)) {
    return { active: true, reason: 'auto-shopping' };
  }

  return { active: false, reason: 'not-enabled' };
}

// Export for use in other files (content script context)
if (typeof window !== 'undefined') {
  window.TimeIsMoney = window.TimeIsMoney || {};
  window.TimeIsMoney.domains = {
    SHOPPING_DOMAINS,
    isShoppingDomain,
    shouldActivate,
    getActivationStatus
  };
}
