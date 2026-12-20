// Doppel Restock · MIT · https://github.com/doppeltech/restock
// Edit STORE in your PRIVATE copy. Use a new project for each store.
const STORE = {
  site: 'https://shop.example.com',  // canonical HTTPS origin, no trailing slash
  name: 'Studio North',
  replyTo: 'hello@example.com',
  paths: { en: '', tr: '/tr' },     // default language uses the empty prefix
  accent: '#124e40',                // dark enough for white text
  handles: []                       // optional product allowlist, e.g. ['lamp', 'vase']
};

const TEXT = {
  en: {
    subject: ' is back in stock',
    body: 'The item you were waiting for is available again.',
    action: 'View product',
    footer: 'You requested this one-time alert. Your request is now complete.',
    privacy: 'Privacy policy'
  },
  tr: {
    subject: ' yeniden stokta',
    body: 'Beklediğin ürün geri geldi.',
    action: 'Ürünü gör',
    footer: 'Bu e-postayı stok bildirimi istediğin için aldın. Bu ürün için kaydın sona erdi.',
    privacy: 'Gizlilik politikası'
  }
};

const DAY = 86400000;
const WATCH = 'watch:';
const MAX_AGE = 90 * DAY;
const HANDLE = /^[a-z0-9][a-z0-9_-]{0,149}$/;
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_{}|~-]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,63}$/i;

function configured_() {
  const langs = Object.keys(STORE.paths);
  return /^https:\/\/(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,63}$/i.test(STORE.site)
    && !/\.example\.com$/i.test(STORE.site)
    && EMAIL.test(STORE.replyTo) && !/@example\.com$/i.test(STORE.replyTo)
    && STORE.name.trim() && !/[\r\n]/.test(STORE.name)
    && /^#[0-9a-f]{6}$/i.test(STORE.accent)
    && langs.length && langs.every(l => /^(en|tr)$/.test(l) && /^(\/[a-zA-Z0-9-]+)?$/.test(STORE.paths[l]))
    && new Set(Object.values(STORE.paths)).size === langs.length
    && Array.isArray(STORE.handles) && STORE.handles.every(h => HANDLE.test(h));
}

// Run manually once. No test message is sent.
function setup() {
  if (!configured_()) throw Error('Check STORE settings and replace the example values.');
  const store = PropertiesService.getScriptProperties();
  if (store.getProperty('origin') && store.getProperty('origin') !== STORE.site) {
    throw Error('Use a separate project for a different store.');
  }
  const quota = MailApp.getRemainingDailyQuota();
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'checkStock')) {
    ScriptApp.newTrigger('checkStock').timeBased().everyMinutes(5).create();
  }
  store.setProperty('origin', STORE.site);
  console.log('Ready. Remaining recipient quota: ' + quota);
}

function url_(lang, handle) {
  if (!Object.prototype.hasOwnProperty.call(STORE.paths, lang) || !HANDLE.test(handle)) throw Error('Invalid route');
  return STORE.site + STORE.paths[lang] + '/products/' + handle;
}

function product_(row) {
  const res = UrlFetchApp.fetch(url_(row.lang, row.handle) + '.js', {
    followRedirects: false, muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw Error('Product lookup failed');
  const product = JSON.parse(res.getContentText());
  if (product.handle !== row.handle || typeof product.title !== 'string'
      || !Array.isArray(product.variants)) throw Error('Unexpected product data');
  return product;
}

function parse_(event) {
  const raw = event && event.postData && event.postData.contents;
  if (!raw || raw.length > 1200) return;
  let input;
  try { input = JSON.parse(raw); } catch (_) { return; }
  if (!input || input.consent !== true || input.website || typeof input.email !== 'string') return;
  const email = input.email.trim().toLowerCase();
  const {handle, variant, lang} = input;
  if (email.length > 254 || !EMAIL.test(email) || email.startsWith('.') || email.includes('..') || email.includes('.@')
      || typeof handle !== 'string' || !HANDLE.test(handle)
      || (STORE.handles.length && !STORE.handles.includes(handle))
      || typeof variant !== 'string' || !/^[1-9]\d{0,15}$/.test(variant)
      || typeof lang !== 'string' || !Object.prototype.hasOwnProperty.call(STORE.paths, lang)) return;
  return {email, handle, variant, lang, consent: 'restock-v1', created: Date.now()};
}

function reply_(result) {
  return ContentService.createTextOutput(JSON.stringify({result})).setMimeType(ContentService.MimeType.JSON);
}

function pending_(store, now) {
  const values = store.getProperties();
  const pending = [];
  for (const key of Object.keys(values).filter(k => k.startsWith(WATCH))) {
    const row = JSON.parse(values[key]);
    if (now - row.created >= MAX_AGE) store.deleteProperty(key);
    else pending.push({...row, key});
  }
  return pending.sort((a,b) => a.created - b.created);
}

// Only this handler accepts public requests. Never trust client-supplied URLs or mail content.
function doPost(e) {
  const row = parse_(e);
  if (!row) return reply_('invalid');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return reply_('busy');
  try {
    const store = PropertiesService.getScriptProperties();
    if (!configured_() || store.getProperty('origin') !== STORE.site) return reply_('busy');
    // Bound lookups even if every request is for a nonexistent product.
    const meter = JSON.parse(store.getProperty('meter') || 'null');
    const now = Date.now();
    const rate = meter && now - meter.start < 60000 ? meter : {start: now, count: 0};
    if (rate.count >= 15) return reply_('busy');
    rate.count++;
    store.setProperty('meter', JSON.stringify(rate));
    const queue = pending_(store, now);
    const personal = queue.filter(r => r.email === row.email);
    if (personal.some(r => r.variant === row.variant && r.handle === row.handle)) return reply_('ok');
    if (personal.length >= 12 || queue.length >= 400) return reply_('busy');
    const product = product_(row);
    const variant = product.variants.find(v => String(v.id) === row.variant);
    if (!variant || typeof variant.available !== 'boolean') return reply_('invalid');
    if (variant.available) return reply_('available');
    store.setProperty(WATCH + Utilities.getUuid(), JSON.stringify(row));
    return reply_('ok');
  } catch (_) {
    return reply_('busy');
  } finally { lock.releaseLock(); }
}

function checkStock() {
  const store = PropertiesService.getScriptProperties();
  if (!configured_() || store.getProperty('origin') !== STORE.site) throw Error('Run setup first.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  let groups;
  try {
    const rows = pending_(store, Date.now()).filter(r => !r.claimed);
    if (!rows.length) return;
    const byProduct = new Map();
    for (const row of rows) {
      const key = row.lang + '/' + row.handle;
      if (!byProduct.has(key)) byProduct.set(key, []);
      byProduct.get(key).push(row);
    }
    // Rotate the start group so a large backlog cannot starve newer products.
    const all = Array.from(byProduct.values());
    const start = Number(store.getProperty('cursor') || 0) % all.length;
    groups = all.slice(start).concat(all.slice(0, start)).slice(0, 20);
    store.setProperty('cursor', String((start + groups.length) % all.length));
  } finally { lock.releaseLock(); }

  let quota = Math.min(20, MailApp.getRemainingDailyQuota());
  let errors = 0;
  for (const group of groups) {
    if (quota <= 0) break;
    let product;
    try { product = product_(group[0]); } catch (_) { errors++; continue; }
    for (const row of group) {
      if (quota <= 0) break;
      const option = product.variants.find(v => String(v.id) === row.variant);
      if (!option || option.available !== true || !lock.tryLock(5000)) continue;
      try {
        const current = JSON.parse(store.getProperty(row.key) || 'null');
        if (!current || current.claimed || Date.now() - current.created >= MAX_AGE) continue;
        const mail = message_(current, product, option);
        // A mail server can accept a message even if the call times out.
        // Hold uncertain deliveries for manual review instead of sending twice.
        store.setProperty(row.key, JSON.stringify({...current, claimed: Date.now()}));
        quota--;
        MailApp.sendEmail(mail);
        store.deleteProperty(row.key);
      } catch (_) { errors++; }
      finally { lock.releaseLock(); }
    }
  }
  if (errors) throw Error('Review failed lookups or held deliveries: ' + errors);
}

function escape_(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function message_(row, product, option) {
  const t = TEXT[row.lang];
  const suffix = option.public_title || (option.title === 'Default Title' ? '' : option.title);
  const title = (product.title + (suffix ? ' · ' + suffix : '') + t.subject).replace(/[\r\n]+/g, ' ');
  const link = url_(row.lang, row.handle) + '?variant=' + row.variant;
  const privacy = STORE.site + STORE.paths[row.lang] + '/policies/privacy-policy';
  const name = escape_(STORE.name);
  const htmlBody = '<!doctype html><html lang="' + row.lang + '"><body style="margin:0;color:#182720;background:#f6f7f4;font:16px/1.55 Arial,sans-serif">' +
    '<div style="max-width:500px;margin:auto;padding:38px 24px">' +
    '<strong style="font-size:23px;color:' + STORE.accent + '">' + name + '</strong>' +
    '<h1 style="font-size:28px;line-height:1.2;margin:34px 0 12px">' + escape_(title) + '</h1>' +
    '<p>' + escape_(t.body) + '</p>' +
    '<a style="display:inline-block;background:' + STORE.accent + ';color:white;border-radius:12px;padding:12px 24px;margin:8px 0 24px;text-decoration:none" href="' + escape_(link) + '">' + escape_(t.action) + '</a>' +
    '<p style="font-size:14px;border-top:1px solid #cdd4cf;padding-top:18px">' + escape_(t.footer) + '</p>' +
    '<a style="color:' + STORE.accent + '" href="mailto:' + escape_(STORE.replyTo) + '">' + escape_(STORE.replyTo) + '</a> · ' +
    '<a style="color:' + STORE.accent + '" href="' + privacy + '">' + escape_(t.privacy) + '</a></div></body></html>';
  return {name: STORE.name, replyTo: STORE.replyTo, to: row.email, subject: STORE.name + ' — ' + title,
    htmlBody, body: [STORE.name, title, t.body, t.action + ' → ' + link, t.footer, STORE.replyTo, t.privacy + ' → ' + privacy].join('\n\n')};
}
