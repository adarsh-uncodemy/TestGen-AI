/**
 * Offline generator: builds test cases from the crawled page analysis and from the
 * requirement text using fixed heuristics. Used when no AI key is set or the AI call fails.
 */
const tc = (area, type, priority, title, steps, expected, extra = {}) => ({
  area, type, priority, title, steps, expected, preconditions: extra.pre || '', testData: extra.data || ''
});

function fieldCases(form, f, url) {
  const out = [];
  const area = form.name;
  const nm = f.label || f.name || f.type;
  const open = `Open ${url}`;
  const fill = `Fill in all other fields with valid data`;
  const submit = `Click "${form.submitLabel}"`;

  if (f.required) {
    out.push(tc(area, 'negative', 'P1', `${area}: submit with empty required field "${nm}"`,
      [open, fill, `Leave "${nm}" empty`, submit], `Form is not submitted and a clear validation message is shown for "${nm}"`));
  }
  if (f.type === 'email') {
    out.push(tc(area, 'negative', 'P1', `${area}: reject invalid email format in "${nm}"`,
      [open, `Enter an invalid email in "${nm}"`, submit], 'Validation error for the email format; form is not submitted', { data: 'plainaddress, user@, @domain.com, user@@domain.com, user name@domain.com' }));
    out.push(tc(area, 'functional', 'P2', `${area}: accept valid email in "${nm}"`,
      [open, `Enter a valid email in "${nm}"`, submit], 'Value is accepted without validation errors', { data: 'qa.tester+1@example.com' }));
  }
  if (f.type === 'password') {
    out.push(tc(area, 'security', 'P1', `${area}: password field "${nm}" masks input`,
      [open, `Type characters in "${nm}"`], 'Characters are hidden and cannot be copied as plain text'));
    out.push(tc(area, 'negative', 'P2', `${area}: weak password is rejected in "${nm}"`,
      [open, `Enter a very short or common password`, submit], 'Password policy message is shown and the form is not submitted', { data: '123, password, abc' }));
  }
  if (f.type === 'number' || f.min || f.max) {
    out.push(tc(area, 'boundary', 'P2', `${area}: boundary values for "${nm}"`,
      [open, `Enter the minimum, maximum and out-of-range values in "${nm}"`, submit], 'Values inside the range are accepted; values outside are rejected with a message', { data: `min=${f.min ?? 'n/a'}, max=${f.max ?? 'n/a'}, min-1, max+1, 0, -1` }));
    out.push(tc(area, 'negative', 'P2', `${area}: non-numeric input in "${nm}"`,
      [open, `Enter letters and symbols in "${nm}"`, submit], 'Input is blocked or a validation message is shown', { data: 'abc, 1e5, --1, 1,2' }));
  }
  if (f.maxlength) {
    out.push(tc(area, 'boundary', 'P2', `${area}: "${nm}" at and beyond max length (${f.maxlength})`,
      [open, `Enter exactly ${f.maxlength} characters`, submit, `Repeat with ${f.maxlength + 1} characters`], `${f.maxlength} characters are accepted; ${f.maxlength + 1} are blocked or trimmed`));
  }
  if (f.minlength) {
    out.push(tc(area, 'boundary', 'P2', `${area}: "${nm}" below min length (${f.minlength})`,
      [open, `Enter ${f.minlength - 1} characters`, submit], 'A min-length validation message is shown'));
  }
  if (['text', 'textarea', 'search', 'url', 'tel'].includes(f.type)) {
    out.push(tc(area, 'security', 'P1', `${area}: script injection in "${nm}"`,
      [open, `Enter a script payload in "${nm}"`, submit], 'Input is sanitised or rejected; no script executes and no raw HTML is rendered', { data: '<script>alert(1)</script>, "><img src=x onerror=alert(1)>' }));
    out.push(tc(area, 'security', 'P1', `${area}: SQL injection in "${nm}"`,
      [open, `Enter an SQL payload in "${nm}"`, submit], 'Input is handled safely; no database error or unexpected data is returned', { data: "' OR '1'='1, '; DROP TABLE users;--" }));
    out.push(tc(area, 'negative', 'P3', `${area}: whitespace-only value in "${nm}"`,
      [open, `Enter only spaces in "${nm}"`, submit], 'Value is treated as empty and validation is shown'));
  }
  if (f.type === 'tel') {
    out.push(tc(area, 'negative', 'P2', `${area}: invalid phone number in "${nm}"`, [open, `Enter an invalid phone number`, submit], 'Validation error is shown', { data: 'abcd, 123, +++999, 00000000000000000' }));
  }
  if (f.type === 'file') {
    out.push(tc(area, 'security', 'P1', `${area}: unsupported or oversized file upload in "${nm}"`, [open, `Upload an executable and a very large file`, submit], 'Upload is rejected with a clear message', { data: '.exe, .php, file larger than the stated limit' }));
  }
  if (f.type === 'select' && f.options?.length) {
    out.push(tc(area, 'functional', 'P3', `${area}: every option in "${nm}" can be selected`, [open, `Select each option in "${nm}" in turn`], 'Each option is selectable and reflected in the form', { data: f.options.join(', ') }));
  }
  if (f.type === 'checkbox' && f.required) {
    out.push(tc(area, 'negative', 'P2', `${area}: submit without ticking "${nm}"`, [open, `Leave "${nm}" unticked`, submit], 'Form is blocked with a message asking the user to tick the box'));
  }
  return out;
}

function fromPage(a) {
  const out = [];
  const url = a.url;
  out.push(tc('Page', 'functional', 'P1', 'Page loads successfully', [`Open ${url}`], `Page returns HTTP 200 and renders without errors${a.title ? `; title is "${a.title}"` : ''}`));
  if (a.title) out.push(tc('Page', 'usability', 'P3', 'Page title is correct', [`Open ${url}`, 'Read the browser tab title'], `Title reads "${a.title}"`));
  out.push(tc('Page', 'security', 'P2', 'Site is served over HTTPS', [`Open ${url} using http://`], 'Request is redirected to https and the certificate is valid'));
  out.push(tc('Page', 'performance', 'P2', 'Page load time is acceptable', [`Open ${url} with cache cleared`, 'Measure load time (DevTools Network tab)'], 'Page is usable in under 3 seconds on a standard connection'));
  out.push(tc('Page', 'compatibility', 'P2', 'Layout works on mobile, tablet and desktop', [`Open ${url} at 375px, 768px and 1440px widths`], 'No overlapping or cut-off content; no horizontal scrolling on mobile'));
  out.push(tc('Page', 'compatibility', 'P2', 'Works in Chrome, Firefox, Safari and Edge', [`Open ${url} in each browser`], 'Layout and functionality are consistent across browsers'));
  if (!a.hasViewportMeta) out.push(tc('Page', 'usability', 'P2', 'Mobile viewport is configured', [`Open ${url} on a phone`], 'Page scales to the device width (no viewport meta tag was found, so this is likely to fail)'));
  if (a.headings.h1Count !== 1) out.push(tc('Page', 'accessibility', 'P2', 'Page has exactly one H1 heading', [`Open ${url}`, 'Inspect heading structure'], `Exactly one H1 exists (found ${a.headings.h1Count})`));
  if (a.imagesWithoutAlt > 0) out.push(tc('Page', 'accessibility', 'P2', 'All images have alt text', [`Open ${url}`, 'Inspect every image'], `Every informative image has alt text (${a.imagesWithoutAlt} of ${a.imageCount} currently have none)`));
  out.push(tc('Page', 'accessibility', 'P2', 'Keyboard navigation reaches every interactive element', [`Open ${url}`, 'Press Tab repeatedly through the page'], 'Focus order is logical, focus is visible and nothing traps the keyboard'));
  out.push(tc('Page', 'accessibility', 'P3', 'Text colour contrast meets WCAG AA', [`Open ${url}`, 'Check text and background colours with a contrast tool'], 'Contrast ratio is at least 4.5:1 for body text'));
  if (a.navLinks.length) out.push(tc('Navigation', 'functional', 'P1', 'Main navigation links open the correct pages', [`Open ${url}`, 'Click each navigation link in turn'], 'Each link opens the right page with no 404 errors', { data: a.navLinks.join(', ') }));
  out.push(tc('Navigation', 'functional', 'P2', 'No broken links on the page', [`Open ${url}`, 'Run a link checker or click each link'], `All ${a.linkCount} links return a valid response`));
  if (a.externalLinks) out.push(tc('Navigation', 'security', 'P3', 'External links open safely', [`Click an external link`], 'External links open in a new tab with rel="noopener noreferrer"'));
  a.buttons.slice(0, 6).forEach(b => out.push(tc('Buttons', 'functional', 'P2', `Button "${b}" performs its action`, [`Open ${url}`, `Click "${b}"`], 'The expected action happens with visible feedback')));
  if (a.hasSearch) {
    out.push(tc('Search', 'functional', 'P1', 'Search returns relevant results', [`Open ${url}`, 'Enter a known keyword in search', 'Submit'], 'Relevant results are listed'));
    out.push(tc('Search', 'negative', 'P2', 'Search with no matching results', [`Search for a nonsense term`], 'A friendly "no results" message is shown'));
    out.push(tc('Search', 'negative', 'P3', 'Search with empty input', ['Submit search with an empty field'], 'No crash; a prompt or the full list is shown'));
  }
  if (a.hasCookieBanner) out.push(tc('Cookie banner', 'functional', 'P2', 'Cookie consent banner can be accepted and dismissed', [`Open ${url} in a fresh session`, 'Accept cookies', 'Reload the page'], 'Banner disappears and does not return'));
  if (a.hasVideo) out.push(tc('Media', 'functional', 'P3', 'Embedded video plays and pauses', [`Open ${url}`, 'Play then pause the video'], 'Playback controls work'));
  a.forms.forEach(form => {
    const url2 = url;
    out.push(tc(form.name, 'functional', 'P1', `${form.name}: submit with valid data`,
      [`Open ${url2}`, `Fill every field with valid data`, `Click "${form.submitLabel}"`], 'Form submits successfully and a confirmation or next step is shown', { data: form.fields.map(f => f.label || f.name).join(', ') }));
    out.push(tc(form.name, 'negative', 'P1', `${form.name}: submit completely empty`, [`Open ${url2}`, `Click "${form.submitLabel}" without entering anything`], 'Validation messages are shown for required fields and nothing is submitted'));
    out.push(tc(form.name, 'security', 'P2', `${form.name}: double submit is handled`, [`Fill valid data`, `Click "${form.submitLabel}" twice quickly`], 'Only one submission is created'));
    out.push(tc(form.name, 'usability', 'P3', `${form.name}: Enter key submits the form`, ['Fill valid data', 'Press Enter in the last field'], 'Form submits as if the button was clicked'));
    form.fields.forEach(f => out.push(...fieldCases(form, f, url2)));
    if (form.fields.some(f => f.type === 'password')) {
      out.push(tc(form.name, 'negative', 'P1', `${form.name}: wrong credentials`, ['Enter a valid username and a wrong password', `Click "${form.submitLabel}"`], 'A generic error is shown that does not reveal which field was wrong'));
      out.push(tc(form.name, 'security', 'P1', `${form.name}: lockout after repeated failures`, ['Submit wrong credentials 5-10 times'], 'Account is temporarily locked or a CAPTCHA/delay is applied'));
    }
  });
  return out;
}

function fromRequirements(text) {
  const out = [];
  const lines = text.split(/\r?\n|(?<=[.!?])\s+(?=[A-Z])/).map(l => l.replace(/^[\s\-*•\d.)]+/, '').trim()).filter(l => l.length > 8);
  lines.forEach((req, i) => {
    const short = req.length > 90 ? req.slice(0, 87) + '…' : req;
    const area = `Requirement ${i + 1}`;
    out.push(tc(area, 'functional', 'P1', `Verify: ${short}`, ['Set up the preconditions described in the requirement', 'Perform the described action with valid input'], `Behaviour matches the requirement: "${req}"`));
    out.push(tc(area, 'negative', 'P2', `Invalid input for: ${short}`, ['Perform the same action with invalid, empty or unexpected input'], 'The system rejects the input gracefully with a clear message and no side effects'));
    if (/\b(\d+|limit|maximum|minimum|at least|at most|between|characters|days|hours|minutes)\b/i.test(req))
      out.push(tc(area, 'boundary', 'P2', `Boundary values for: ${short}`, ['Test values exactly at, just below and just above each limit in the requirement'], 'Values at the limit are accepted; values beyond it are rejected'));
    if (/\b(login|password|admin|permission|role|authori[sz]|private|payment|card|personal)\b/i.test(req))
      out.push(tc(area, 'security', 'P1', `Access control for: ${short}`, ['Attempt the action as an unauthenticated user and as a user without the right role'], 'Access is denied and no data is exposed'));
  });
  return out;
}

function generateWithRules({ analysis, requirements }) {
  let all = [];
  if (requirements && requirements.trim()) all = all.concat(fromRequirements(requirements));
  if (analysis) all = all.concat(fromPage(analysis));
  const seen = new Set();
  return all.filter(t => { const k = t.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

module.exports = { generateWithRules };
