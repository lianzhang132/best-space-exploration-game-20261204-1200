// Vesper Reach — the ship's log. A running list of what was found, newest
// first, kept short enough to read at a glance while flying.

const MAX_ENTRIES = 9;

/** Append a line to the log panel. `fresh` marks the newest entry in amber. */
export function addLog(listEl, text, fresh = true) {
  const li = document.createElement('li');
  li.textContent = text;
  if (fresh) li.classList.add('fresh');
  listEl.prepend(li);
  // Fade older entries so the newest discovery always stands out.
  const items = listEl.querySelectorAll('li');
  items.forEach((item, i) => {
    item.classList.toggle('fresh', i === 0);
    item.classList.toggle('dim', i >= 5);
  });
  while (listEl.children.length > MAX_ENTRIES) {
    listEl.removeChild(listEl.lastChild);
  }
}

/** Clear the log (a new shift starts with an empty page). */
export function clearLog(listEl) {
  listEl.innerHTML = '';
}
