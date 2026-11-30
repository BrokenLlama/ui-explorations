/* ------------------------------------------------------------------
 * Day 05 · Site search (component only, not wired into the site yet)
 *
 * SCALABLE THUMBNAIL SYSTEM
 * - Each entry has a snapshot image in ./thumbs/<slug>.png
 *   e.g. { slug: "day-01-power-button", thumb: "thumbs/day-01-power-button.png" }
 * - To add Day 06:
 *     1. Add { day, name, src, slug, thumb } to ENTRIES below.
 *     2. Drop a 480×340 PNG into ./thumbs/<slug>.png (see capture steps).
 *     3. Done — search picks it up, missing files fall back to the icon.
 * - To (re)capture: open each component page (?embed=1 gives the
 *   gallery look), screenshot it, save into ./thumbs/. Keep the same
 *   viewport every time so all thumbs match.
 * ------------------------------------------------------------------ */

const ENTRIES = [
  { day: "Day 01", name: "Power Button", src: "day-01-power-button/index.html", slug: "day-01-power-button", thumb: "thumbs/day-01-power-button.png" },
  { day: "Day 02", name: "Slider", src: "day-02-slider/index.html", slug: "day-02-slider", thumb: "thumbs/day-02-slider.png" },
  { day: "Day 03", name: "Segmented Buttons", src: "day-03-segmented-buttons/index.html", slug: "day-03-segmented-buttons", thumb: "thumbs/day-03-segmented-buttons.png" },
  { day: "Day 04", name: "Download Button", src: "day-04-download-button/index.html", slug: "day-04-download-button", thumb: "thumbs/day-04-download-button.png" },
  { day: "Day 05", name: "Search Bar", src: "day-05-search-bar/index.html", slug: "day-05-search-bar", thumb: "thumbs/day-05-search-bar.png" },
];

const input = document.getElementById("input");
const drop = document.getElementById("drop");
const clearBtn = document.getElementById("clear");
const statusEl = document.getElementById("status");
const wrap = document.querySelector(".wrap");

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Glide the whole card so bar + results stay centered as a unit.
   Debounced: runs once typing pauses, never mid-keystroke. */
let recenterTimer = 0;

function recenter() {
  if (reduceMotion || !wrap) return;
  if (window.matchMedia("(max-width: 600px)").matches) {
    wrap.style.transform = "";
    return;
  }
  const h = drop.hidden ? 0 : drop.offsetHeight;
  if (!h) {
    wrap.style.transform = "";
    return;
  }
  const minTop = document.documentElement.classList.contains("embed") ? 8 : 24;
  const top = wrap.getBoundingClientRect().top;
  const shift = Math.min(h / 2, Math.max(0, top - minTop));
  wrap.style.transform = shift > 1 ? `translateY(${-Math.round(shift)}px)` : "";
}

function scheduleRecenter() {
  clearTimeout(recenterTimer);
  recenterTimer = setTimeout(recenter, 180);
}

const params = new URLSearchParams(window.location.search);

if (params.has("embed")) {
  document.documentElement.classList.add("embed");
}

function broadcastState(query) {
  if (window.parent === window) return;
  try {
    window.parent.postMessage({ type: "ui-state", params: query }, "*");
  } catch (_) {}
}

window.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "ui-restore" || typeof data.params !== "string") return;
  const q = new URLSearchParams(data.params);
  if (!q.has("q")) return;
  setQuery(q.get("q") ?? "", false);
  render(true);
  scheduleRecenter();
});

const SEARCH_ICON = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>`;

/* "No results" icon: magnifier with a small x in the lens. */
const NO_MATCH_ICON = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /><path d="m13.5 8.5-5 5" /><path d="m8.5 8.5 5 5" /></svg>`;

function thumbFor(entry) {
  // Snapshot image with icon fallback if the file is missing.
  // Loading is eager here (few small rows); the gallery iframe lazy-loads anyway.
  const fallback = `this.closest('.thumb').classList.add('is-fallback');this.remove()`;
  return `<span class="thumb" aria-hidden="true"><img class="thumb-img" src="${entry.thumb}" alt="" width="96" height="68" loading="eager" decoding="async" onerror="${fallback}" /><span class="thumb-fallback">${SEARCH_ICON}</span></span>`;
}

/* Escape user-controlled text before injecting into HTML. */
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

/* Wrap every occurrence of any query token in a highlight span (escaped). */
function highlightTokens(text, tokens) {
  const ranges = [];
  const lower = text.toLowerCase();
  tokens.forEach((t) => {
    if (!t) return;
    const tl = t.toLowerCase();
    let from = 0;
    while (true) {
      const idx = lower.indexOf(tl, from);
      if (idx < 0) break;
      ranges.push([idx, idx + tl.length]);
      from = idx + tl.length;
    }
  });
  ranges.sort((a, b) => a[0] - b[0] || b[1] - b[0]);
  const merged = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] < last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  if (!merged.length) return esc(text);
  let out = "";
  let at = 0;
  for (const [s, e] of merged) {
    out += esc(text.slice(at, s)) + `<span class="hl">${esc(text.slice(s, e))}</span>`;
    at = e;
  }
  return out + esc(text.slice(at));
}

function announce(msg) {
  clearTimeout(announceTimer);
  if (statusEl) statusEl.textContent = msg;
}

/* Counts update on every keystroke — debounce those so screen readers
   hear one settled total instead of a running commentary. */
let announceTimer = 0;

function announceCount(n) {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    if (statusEl) statusEl.textContent = n === 1 ? "1 result" : `${n} results`;
  }, 450);
}

function syncClear() {
  clearBtn.hidden = input.value.length === 0;
}

let activeIndex = -1;
let currentMatches = [];

/* Normalize for matching: lowercase, single spaces, "01" == "1". */
function norm(s) {
  return String(s).toLowerCase().trim().replace(/\s+/g, " ").replace(/\b0+(\d)/g, "$1");
}

function findMatches(q) {
  const query = norm(q);
  if (!query) return [];
  const compact = query.replace(/\s+/g, "");
  const tokens = query.split(" ");
  const scored = [];
  ENTRIES.forEach((entry) => {
    const hay = norm(`${entry.day} ${entry.name}`);
    const ok =
      hay.includes(query) ||
      hay.replace(/\s+/g, "").includes(compact) ||
      tokens.every((t) => hay.includes(t));
    if (!ok) return;
    // Rank prefix hits first so "slider" beats "segmented … slider…" style ties.
    const name = norm(entry.name);
    const score = name.startsWith(query) ? 0 : hay.startsWith(query) ? 1 : 2;
    scored.push({ entry, score });
  });
  scored.sort((a, b) => a.score - b.score);
  return scored.map((s) => s.entry);
}

function visibleRows() {
  return [...drop.querySelectorAll(".row")];
}

function setActive(index) {
  const list = visibleRows();
  activeIndex = index;
  list.forEach((row, i) => {
    const on = i === activeIndex;
    row.classList.toggle("is-active", on);
    row.setAttribute("aria-selected", String(on));
  });
  input.setAttribute(
    "aria-activedescendant",
    activeIndex >= 0 && list[activeIndex] ? list[activeIndex].id : ""
  );
}

function render(forceOpen = false) {
  const q = input.value;
  const wasOpen = !drop.hidden;
  currentMatches = findMatches(q);

  drop.replaceChildren();

  const query = norm(q);
  // Suppress the echo: a single exact-name match means "already there",
  // so don't pop a dropdown containing only itself.
  if (query.length > 0 && currentMatches.length === 1 && norm(currentMatches[0].name) === query) {
    drop.hidden = true;
    input.setAttribute("aria-expanded", "false");
    announce("");
    setActive(-1);
    return;
  }
  if (currentMatches.length === 0) {
    // Show a "no results" row only while the user has typed something.
    if (q.trim().length > 0 && (forceOpen || document.activeElement === input)) {
      const empty = document.createElement("div");
      empty.className = "row static";
      empty.setAttribute("aria-disabled", "true");
      empty.setAttribute("role", "presentation");
      const iconWrap = document.createElement("span");
      iconWrap.innerHTML = NO_MATCH_ICON;
      const msg = document.createElement("span");
      msg.className = "empty";
      msg.textContent = `No matches for “${q.trim()}”`;
      empty.append(iconWrap.firstChild, msg);
      drop.appendChild(empty);
      drop.hidden = false;
      input.setAttribute("aria-expanded", "true");
      announce("No matches");
    } else {
      drop.hidden = true;
      input.setAttribute("aria-expanded", "false");
      announce("");
    }
    setActive(-1);
    return;
  }

  currentMatches.forEach((entry, i) => {
    const row = document.createElement("button");
    row.className = "row";
    row.type = "button";
    row.id = `result-${i}`;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", "false");
    row.tabIndex = -1;
    row.dataset.index = String(i);
    row.style.setProperty("--i", String(i));
    // Already open = user is refining: don't replay the enter animation.
    if (wasOpen) row.style.animation = "none";
    const tokens = norm(q).split(" ");
    row.innerHTML = `${thumbFor(entry)}<span class="texts"><span class="day">${highlightTokens(entry.day, tokens)}</span><span class="name">${highlightTokens(entry.name, tokens)}</span></span>`;
    row.addEventListener("click", () => chooseMatch(i));
    /* Keep focus in the input so typing can continue after a click. */
    row.addEventListener("mousedown", (e) => e.preventDefault());
    drop.appendChild(row);
  });

  drop.hidden = false;
  input.setAttribute("aria-expanded", "true");
  if (wasOpen) announceCount(currentMatches.length);
  else announce(currentMatches.length === 1 ? "1 result" : `${currentMatches.length} results`);
  setActive(-1);
}

function setQuery(value, broadcast = true) {
  const v = value ?? "";
  if (input.value !== v) input.value = v;
  syncClear();
  if (broadcast) broadcastState(`q=${encodeURIComponent(v)}`);
}

function closeResults() {
  drop.hidden = true;
  input.setAttribute("aria-expanded", "false");
  setActive(-1);
  scheduleRecenter();
}

function chooseMatch(i) {
  const entry = currentMatches[i];
  if (!entry) return;
  setQuery(entry.name);
  closeResults();
  announce(`Selected ${entry.day} ${entry.name}`);
  // Hand the host site a navigation event; standalone follows the link.
  try {
    window.parent.postMessage({ type: "ui-navigate", slug: entry.slug, src: entry.src }, "*");
  } catch (_) {}
  if (window.parent === window) {
    window.location.href = "../" + entry.src;
    return;
  }
  input.focus({ preventScroll: true });
  const end = input.value.length;
  try {
    input.setSelectionRange(end, end);
  } catch (_) {}
}

input.addEventListener("input", () => {
  setQuery(input.value);
  render(true);
  scheduleRecenter();
});

clearBtn.addEventListener("click", () => {
  setQuery("");
  render(false);
  closeResults();
  announce("");
  input.focus({ preventScroll: true });
});

input.addEventListener("focus", () => {
  syncClear();
  render(true);
  scheduleRecenter();
  if (window.matchMedia("(max-width: 600px)").matches) {
    try {
      document.getElementById("field")?.scrollIntoView({ block: "start" });
    } catch (_) {}
  }
});

/* Delay hiding so a result click registers first. */
input.addEventListener("blur", () => {
  setTimeout(() => {
    drop.hidden = true;
    input.setAttribute("aria-expanded", "false");
    setActive(-1);
    scheduleRecenter();
  }, 120);
});

input.addEventListener("keydown", (e) => {
  const list = visibleRows().filter((row) => row.tagName === "BUTTON");
  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (list.length) {
      setActive((activeIndex + 1 + list.length) % list.length);
      list[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (list.length) {
      setActive((activeIndex - 1 + list.length) % list.length);
      list[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
  } else if (e.key === "Enter") {
    if (activeIndex >= 0 && list[activeIndex]) {
      e.preventDefault();
      chooseMatch(Number(list[activeIndex].dataset.index));
    } else if (list.length) {
      // Nothing highlighted: Enter takes the top hit.
      e.preventDefault();
      chooseMatch(Number(list[0].dataset.index));
    }
  } else if (e.key === "Escape") {
    if (!drop.hidden) {
      e.preventDefault();
      closeResults();
    } else if (input.value) {
      e.preventDefault();
      setQuery("");
      render(false);
      closeResults();
      announce("");
    } else {
      input.blur();
    }
  }
});

drop.addEventListener("pointermove", (e) => {
  const row = e.target.closest(".row");
  if (!row || row.tagName !== "BUTTON") return;
  const list = visibleRows().filter((r) => r.tagName === "BUTTON");
  setActive(list.indexOf(row));
});

/* Init: empty by default = just the search bar. ?q=... restores typing state. */
setQuery(params.has("q") ? params.get("q") ?? "" : "", false);
render(false);
closeResults();
syncClear();

window.addEventListener("resize", scheduleRecenter);
