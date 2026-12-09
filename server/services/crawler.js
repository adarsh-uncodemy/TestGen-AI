const cheerio = require('cheerio');
const dns = require('dns').promises;
const net = require('net');

function isPrivateIp(ip) {
  if (net.isIPv6(ip)) return ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80');
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

async function assertAllowed(urlObj) {
  if (!['http:', 'https:'].includes(urlObj.protocol)) throw new Error('Only http and https URLs are supported');
  if (String(process.env.BLOCK_PRIVATE_URLS).toLowerCase() === 'true') {
    const host = urlObj.hostname;
    const ips = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map(r => r.address);
    if (ips.some(isPrivateIp)) throw new Error('Private and local network URLs are blocked by server configuration');
  }
}

const clean = s => (s || '').replace(/\s+/g, ' ').trim();

function labelFor($, el) {
  const $el = $(el);
  const id = $el.attr('id');
  let label = id ? clean($(`label[for="${id}"]`).first().text()) : '';
  if (!label) label = clean($el.closest('label').text());
  return label || $el.attr('aria-label') || $el.attr('placeholder') || $el.attr('name') || '';
}

async function analyzeUrl(rawUrl) {
  let urlObj;
  try { urlObj = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : 'https://' + rawUrl); }
  catch { throw new Error('Invalid URL'); }
  await assertAllowed(urlObj);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(process.env.CRAWL_TIMEOUT_MS) || 15000);
  const started = Date.now();
  let res, html;
  try {
    res = await fetch(urlObj.href, { signal: controller.signal, redirect: 'follow', headers: { 'User-Agent': 'TestGenAI/1.0 (+test case generator)', Accept: 'text/html,*/*' } });
    html = await res.text();
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'The website took too long to respond' : `Could not fetch the website: ${e.message}`);
  } finally { clearTimeout(timer); }
  const loadMs = Date.now() - started;

  const $ = cheerio.load(html);
  const forms = [];
  $('form').each((i, f) => {
    const fields = [];
    $(f).find('input, select, textarea').each((_, el) => {
      const tag = el.tagName.toLowerCase();
      const type = tag === 'input' ? ($(el).attr('type') || 'text').toLowerCase() : tag;
      if (['hidden', 'submit', 'button', 'image', 'reset'].includes(type)) return;
      fields.push({
        label: clean(labelFor($, el)), name: $(el).attr('name') || $(el).attr('id') || '', type,
        required: $(el).is('[required]') || $(el).attr('aria-required') === 'true',
        maxlength: $(el).attr('maxlength') ? Number($(el).attr('maxlength')) : null,
        minlength: $(el).attr('minlength') ? Number($(el).attr('minlength')) : null,
        min: $(el).attr('min') || null, max: $(el).attr('max') || null, pattern: $(el).attr('pattern') || null,
        options: tag === 'select' ? $(el).find('option').map((_, o) => clean($(o).text())).get().slice(0, 8) : undefined
      });
    });
    const submit = clean($(f).find('button[type=submit], input[type=submit], button:not([type])').first().text() || $(f).find('input[type=submit]').attr('value'));
    forms.push({ index: i + 1, name: $(f).attr('id') || $(f).attr('name') || $(f).attr('aria-label') || `Form ${i + 1}`, action: $(f).attr('action') || '', method: ($(f).attr('method') || 'get').toUpperCase(), submitLabel: submit || 'Submit', fields });
  });

  const links = $('a[href]').map((_, a) => ({ text: clean($(a).text()).slice(0, 60), href: $(a).attr('href') })).get();
  const images = $('img');
  const analysis = {
    url: urlObj.href, status: res.status, https: urlObj.protocol === 'https:', loadMs, htmlBytes: Buffer.byteLength(html),
    title: clean($('title').first().text()),
    metaDescription: $('meta[name=description]').attr('content') || '',
    hasViewportMeta: $('meta[name=viewport]').length > 0,
    lang: $('html').attr('lang') || '',
    headings: { h1: $('h1').map((_, e) => clean($(e).text())).get().slice(0, 5), h2: $('h2').map((_, e) => clean($(e).text())).get().slice(0, 10), h1Count: $('h1').length },
    navLinks: $('nav a').map((_, a) => clean($(a).text())).get().filter(Boolean).slice(0, 15),
    buttons: $('button, [role=button], input[type=button]').map((_, b) => clean($(b).text() || $(b).attr('value') || $(b).attr('aria-label'))).get().filter(Boolean).slice(0, 15),
    forms,
    linkCount: links.length, externalLinks: links.filter(l => /^https?:\/\//i.test(l.href) && !l.href.includes(urlObj.hostname)).length,
    sampleLinks: links.slice(0, 12),
    imageCount: images.length, imagesWithoutAlt: images.filter((_, i) => $(i).attr('alt') === undefined).length,
    hasSearch: $('input[type=search], [role=search], input[name*=search i]').length > 0,
    hasCookieBanner: /cookie/i.test($('body').text().slice(0, 20000)) && /accept|agree/i.test($('body').text().slice(0, 20000)),
    hasVideo: $('video, iframe[src*=youtube], iframe[src*=vimeo]').length > 0,
    hasTables: $('table').length, hasFileUpload: $('input[type=file]').length > 0,
    textPreview: clean($('body').text()).slice(0, 700)
  };
  if (res.status >= 400) analysis.warning = `The site responded with HTTP ${res.status}; results may be limited.`;
  if (!forms.length && analysis.htmlBytes < 4000 && $('script').length > 2) analysis.warning = 'The page looks like a JavaScript app; only server-rendered HTML was analysed, so forms and buttons rendered in the browser may be missing.';
  return analysis;
}

module.exports = { analyzeUrl };
