/* global YSS_DEFAULTS */
const fields = Object.keys(YSS_DEFAULTS).map((key) => document.getElementById(key));
const status = document.getElementById('status');
// The version comes from manifest.json, the one place it is set.
document.getElementById('version').textContent = `Version ${chrome.runtime.getManifest().version}`;
let statusTimer = null;
let lastChange = 0; // counts changes, so a slow earlier save can't report over a later one
// The values currently shown, so an invalid entry can go back to what was there before.
const current = { ...YSS_DEFAULTS };

function render(values) {
  Object.assign(current, values);
  for (const el of fields) {
    if (el.type === 'checkbox') el.checked = values[el.id];
    else el.value = values[el.id];
  }
}

// Shows a message under the settings; ms = 0 keeps it until the next one.
function showStatus(text, ms = 0) {
  clearTimeout(statusTimer);
  status.textContent = text;
  if (ms) statusTimer = setTimeout(() => (status.textContent = ''), ms);
}

// The field's new value, or null if it isn't allowed.
function readField(el) {
  if (el.type === 'checkbox') return el.checked;
  if (el.tagName === 'SELECT') {
    const allowed = [...el.options].map((o) => o.value);
    return allowed.includes(el.value) ? el.value : null;
  }
  const n = Math.round(Number(el.value));
  const valid = Number.isFinite(n) && n >= Number(el.min) && n <= Number(el.max);
  return valid ? n : null;
}

chrome.storage.sync.get(YSS_DEFAULTS, render);

// Keep the page current if the toolbar icon toggles "enabled" while it's open.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  chrome.storage.sync.get(YSS_DEFAULTS, render);
});

for (const el of fields) {
  el.addEventListener('change', () => {
    const value = readField(el);
    if (value === null) {
      lastChange++;
      el.value = current[el.id];
      showStatus(el.type === 'number' ? `Not saved: enter ${el.min}–${el.max}.` : 'Not saved.');
      return;
    }
    if (el.type !== 'checkbox') el.value = value; // shows a rounded number
    const change = ++lastChange;
    chrome.storage.sync.set({ [el.id]: value }, () => {
      if (chrome.runtime.lastError) {
        // Usually Chrome's limit on sync writes per minute.
        showStatus('Not saved. Wait a minute and try again.');
        chrome.storage.sync.get(YSS_DEFAULTS, render); // back to what is stored
        return;
      }
      current[el.id] = value;
      if (change === lastChange) showStatus('Saved', 1200);
    });
  });
}
