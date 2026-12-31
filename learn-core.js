"use strict";

/*
 * Learning-path framework.
 *
 * Every module file in learn/ calls registerModule({...}) and defineTerms({...}).
 * learn-pages.js renders a module page from that object; README.md describes the schema.
 */

const modules = [];
const glossary = {};

const parts = {
  intro: ["引言", "Introduction"],
  foundations: ["第一部分 · 基础：信息与编码", "Part I · Foundations: information and codes"],
  lossless: ["第二部分 · 无损工具箱：利用规律", "Part II · The lossless toolbox: exploiting structure"],
  lossy: ["第三部分 · 变换、量化与误差控制", "Part III · Transforms, quantization, and error control"],
  learned: ["第四部分 · 学习型压缩", "Part IV · Learned compression"],
  cases: ["第五部分 · 真实案例", "Part V · Real-world examples"],
  practice: ["第六部分 · 检验与实战", "Part VI · Test and practice"],
};

function registerModule(module) {
  modules.push(module);
}

function defineTerms(terms) {
  Object.assign(glossary, terms);
}

// L(zh, en): pick the text for the current language.
const L = (zh, en) => localized(zh, en);
const pick = pair => Array.isArray(pair) ? L(pair[0], pair[1]) : pair;

function orderedModules() {
  const order = Object.keys(parts);
  return [...modules].sort((a, b) => order.indexOf(a.part) - order.indexOf(b.part) || a.order - b.order);
}

function moduleById(id) {
  return modules.find(module => module.id === id);
}

function moduleNumber(module) {
  return orderedModules().indexOf(module) + 1;
}

/* ---------- Links to other lessons ---------- */

// Topics that have their own lesson, and how a page names them. linkLessons() turns
// the first plain-text mention of each into a link to that lesson, so a page never
// names the DCT (say) without a way to reach the DCT lesson.
const lessonTopics = {
  dct: { en: /\bDCT\b|\bdiscrete cosine transform\b/i, zh: /\bDCT\b|离散余弦变换/ },
  wavelet: { en: /\bwavelets?\b/i, zh: /小波/ },
  huffman: { en: /\bHuffman\b/, zh: /\bHuffman\b|霍夫曼|哈夫曼/ },
  arithmetic: { en: /\barithmetic cod(?:ing|er|ers)\b/i, zh: /算术编码/ },
  ans: { en: /\bANS\b|\basymmetric numeral systems\b/i, zh: /\bANS\b|非对称数字系统/ },
  lz77: { en: /\bLZ77\b/, zh: /\bLZ77\b/ },
  quantization: { en: /\bquantiz(?:ation|ed|er|ing|e)\b/i, zh: /量化/ },
};

// Text inside these elements is never linked: links, buttons and glossary terms,
// headings, labels, code and figures.
const noLinkTags = /^(a|button|h[1-6]|label|code|pre|svg|script|style|select|option|textarea|summary)$/;

// linkLessons(html, currentId): link the first mention of each lesson topic in html,
// skipping the current lesson. A link html already has to a lesson counts as its first
// mention, so text after it is left alone.
function linkLessons(html, currentId) {
  if (!html) return html;
  const pending = Object.keys(lessonTopics).filter(id => id !== currentId);
  const lang = language === "en" ? "en" : "zh";
  let skip = 0;
  return html.split(/(<[^>]*>)/).map(piece => {
    if (piece.startsWith("<")) {
      const linked = /href="#learn\/([\w-]+)"/.exec(piece)?.[1];
      if (linked && pending.includes(linked)) pending.splice(pending.indexOf(linked), 1);
      const tag = /^<\/?([a-zA-Z0-9]+)/.exec(piece)?.[1]?.toLowerCase();
      if (tag && noLinkTags.test(tag) && !piece.endsWith("/>")) skip += piece[1] === "/" ? -1 : 1;
      skip = Math.max(0, skip);
      return piece;
    }
    if (skip || !piece.trim() || !pending.length) return piece;
    // Split this text into plain and linked pieces, one topic at a time.
    let parts = [{ text: piece }];
    for (const id of [...pending]) {
      const re = lessonTopics[id][lang];
      const at = parts.findIndex(p => !p.link && re.test(p.text));
      if (at < 0) continue;
      const part = parts[at];
      const m = re.exec(part.text);
      parts.splice(at, 1,
        { text: part.text.slice(0, m.index) },
        { text: m[0], link: id },
        { text: part.text.slice(m.index + m[0].length) });
      pending.splice(pending.indexOf(id), 1);
    }
    return parts.map(p => p.link ? '<a class="text-link lesson-link" href="#learn/' + p.link + '">' + p.text + "</a>" : p.text).join("");
  }).join("");
}

/* ---------- Glossary terms ---------- */

function termName(key) {
  const entry = glossary[key];
  return entry ? pick([entry.zh[0], entry.en[0]]) : key;
}

function termDefinition(key) {
  const entry = glossary[key];
  return entry ? pick([entry.zh[1], entry.en[1]]) : "";
}

// How a term reads inside a sentence. An entry may give it as a third element
// (zh: [name, definition, inline]); otherwise Chinese drops a trailing "(...)" and
// English lowercases the first letter of an ordinary word ("Codec" -> "codec").
function termInline(key) {
  const entry = glossary[key];
  if (!entry) return key;
  if (language === "en") {
    if (entry.en[2]) return entry.en[2];
    const name = entry.en[0];
    return /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
  }
  return entry.zh[2] ?? entry.zh[0].replace(/\s*[(（][^)）]*[)）]$/, "");
}

// term("entropy") or term("entropy", "custom label"): a word with a pop-up definition.
function term(key, label) {
  if (!glossary[key]) console.warn("Missing glossary term:", key);
  return '<button type="button" class="term" data-term="' + key + '">' + (label ?? termInline(key)) + '</button>';
}

// The pop-up: hover or focus shows it; a click or tap pins it until a click
// elsewhere or Escape. Tab from a term moves into the "Open in glossary" link.
let termPopover;
let termAnchor = null;
let termPinned = false;
let termHideTimer = null;

function showTerm(button) {
  const key = button.dataset.term;
  const entry = glossary[key];
  if (!entry) return;
  clearTimeout(termHideTimer);
  if (!termPopover) {
    termPopover = document.createElement("div");
    termPopover.className = "term-popover";
    termPopover.id = "term-popover";
    termPopover.setAttribute("role", "tooltip");
    document.body.append(termPopover);
  }
  if (termAnchor && termAnchor !== button) {
    termAnchor.removeAttribute("aria-describedby");
    termPinned = false;
  }
  termAnchor = button;
  termPopover.innerHTML = "<strong>" + termName(key) + "</strong><p>" + termDefinition(key) + "</p>" +
    '<a href="#glossary/' + key + '">' + L("在术语表中查看", "Open in glossary") + " →</a>" +
    // A term that is also a lesson topic (the DCT, wavelets, ...) links to its lesson too.
    (lessonTopics[key] && moduleById(key) ? '<a href="#learn/' + key + '">' + L("去读这一课", "Open the lesson") + " →</a>" : "");
  termPopover.hidden = false;
  const box = button.getBoundingClientRect();
  const width = Math.min(320, window.innerWidth - 24);
  termPopover.style.width = width + "px";
  const left = Math.max(12, Math.min(window.innerWidth - width - 12, box.left + box.width / 2 - width / 2));
  termPopover.style.left = left + window.scrollX + "px";
  const height = termPopover.offsetHeight;
  const fitsBelow = box.bottom + 8 + height < window.innerHeight;
  const fitsAbove = box.top - 8 - height > 0;
  const top = fitsBelow || !fitsAbove ? box.bottom + 8 : box.top - height - 8;
  termPopover.style.top = top + window.scrollY + "px";
  button.setAttribute("aria-describedby", "term-popover");
}

function hideTerm() {
  clearTimeout(termHideTimer);
  if (termPopover) termPopover.hidden = true;
  termAnchor?.removeAttribute("aria-describedby");
  termAnchor = null;
  termPinned = false;
}

// A short delay lets the pointer cross the gap from the word to the pop-up.
function hideTermSoon() {
  if (termPinned || !termAnchor) return;
  clearTimeout(termHideTimer);
  termHideTimer = setTimeout(hideTerm, 300);
}

const insidePopover = target => Boolean(target.closest?.(".term-popover"));

document.addEventListener("mouseover", event => {
  const button = event.target.closest?.(".term");
  if (button) {
    if (!(termPinned && termAnchor === button)) showTerm(button);
  } else if (insidePopover(event.target)) clearTimeout(termHideTimer);
  else hideTermSoon();
});
document.addEventListener("focusin", event => {
  const button = event.target.closest?.(".term");
  if (button) showTerm(button);
  else if (!insidePopover(event.target)) hideTerm();
});
document.addEventListener("click", event => {
  const button = event.target.closest?.(".term");
  if (button) {
    showTerm(button);
    termPinned = true;
  } else if (!insidePopover(event.target)) hideTerm();
});
document.addEventListener("keydown", event => {
  if (!termPopover || termPopover.hidden || !termAnchor) return;
  const anchor = termAnchor;
  const link = termPopover.querySelector("a");
  if (event.key === "Escape") {
    const wasInside = insidePopover(document.activeElement);
    hideTerm();
    if (wasInside) anchor.focus();
  } else if (event.key === "Tab" && !event.shiftKey && document.activeElement === anchor) {
    event.preventDefault();
    link.focus();
  } else if (event.key === "Tab" && document.activeElement === link) {
    event.preventDefault();
    if (event.shiftKey) return anchor.focus();
    // Continue to whatever comes after the term in the page.
    const focusable = [...document.querySelectorAll("a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex='-1'])")]
      .filter(element => !insidePopover(element) && element.getClientRects().length);
    const nextElement = focusable[focusable.indexOf(anchor) + 1];
    hideTerm();
    nextElement?.focus();
  }
});
window.addEventListener("hashchange", hideTerm);
window.addEventListener("resize", hideTerm);

/* ---------- Small HTML builders ---------- */

const esc = value => String(value).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fmt = (value, digits = 2) => Number.isInteger(value) ? String(value) : value.toFixed(digits);

// A short highlighted callout: note("key", html) with kind "key" | "warn" | "math".
function note(kind, html) {
  const titles = {
    key: L("要点", "Key idea"),
    warn: L("常见误区", "Common pitfall"),
    math: L("公式", "The formula"),
    example: L("例子", "Example"),
  };
  return '<aside class="note note-' + kind + '"><strong>' + titles[kind] + "</strong>" + html + "</aside>";
}

// A row of numbered boxes, e.g. a pixel row. opts.classes[i] adds a class per cell,
// opts.labels[i] puts a small caption under a cell, opts.title labels the row.
function cells(values, opts = {}) {
  const items = values.map((value, i) => {
    const cls = "cell" + (opts.classes?.[i] ? " " + opts.classes[i] : "");
    const shade = opts.shade ? ' style="--shade:' + opts.shade(value, i) + '"' : "";
    const label = opts.labels?.[i] !== undefined ? "<small>" + opts.labels[i] + "</small>" : "";
    return '<span class="' + cls + '"' + shade + "><b>" + value + "</b>" + label + "</span>";
  }).join("");
  return '<div class="cells">' + (opts.title ? '<span class="cells-title">' + opts.title + "</span>" : "") +
    '<div class="cells-row">' + items + "</div></div>";
}

// A gray shade for a 0–255 value, usable with cells({shade}).
const grayShade = value => {
  const v = Math.max(0, Math.min(255, Math.round(value)));
  return "rgb(" + v + "," + v + "," + v + ")";
};

// A simple table: table(["a","b"], [[1,2],[3,4]]). opts.prose sets cells of words in the text font.
function table(head, rows, opts = {}) {
  return '<div class="table-wrap"><table class="data' + (opts.compact ? " compact" : "") + (opts.prose ? " prose" : "") + '"><thead><tr>' +
    head.map(h => "<th>" + h + "</th>").join("") + "</tr></thead><tbody>" +
    rows.map((row, r) => '<tr' + (opts.highlight === r ? ' class="hit"' : "") + ">" +
      row.map(c => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table></div>";
}

/*
 * barChart(values, opts) -> SVG string. Handles negative values with a zero baseline.
 * opts: labels[], width, height, max, min, highlight (index or Set), color, format(v),
 *       title (aria label), valueLabels (bool, default true when <= 16 bars)
 */
function barChart(values, opts = {}) {
  const width = opts.width ?? 420;
  const height = opts.height ?? 150;
  const max = opts.max ?? Math.max(0, ...values);
  const min = opts.min ?? Math.min(0, ...values);
  // Leave room under negative bars for their value labels.
  const pad = { top: 16, bottom: (opts.labels ? 22 : 8) + (min < 0 ? 14 : 0), left: 6, right: 6 };
  const span = max - min || 1;
  const plotH = height - pad.top - pad.bottom;
  const y = v => pad.top + (max - v) / span * plotH;
  const n = values.length;
  const slot = (width - pad.left - pad.right) / n;
  const barW = Math.max(2, slot - Math.min(8, slot * 0.25));
  const showValues = opts.valueLabels ?? n <= 16;
  const highlight = opts.highlight instanceof Set ? opts.highlight : new Set(opts.highlight === undefined ? [] : [opts.highlight]);
  const format = opts.format ?? (v => fmt(v, 1));
  let marks = "";
  values.forEach((v, i) => {
    const x = pad.left + i * slot + (slot - barW) / 2;
    const top = Math.min(y(v), y(0));
    const h = Math.max(v === 0 ? 0 : 1.5, Math.abs(y(v) - y(0)));
    const cls = "bar-mark" + (highlight.has(i) ? " hit" : "") + (v < 0 ? " neg" : "");
    marks += '<rect class="' + cls + '" x="' + x.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + barW.toFixed(1) +
      '" height="' + h.toFixed(1) + '" rx="2"><title>' + (opts.labels ? opts.labels[i] + ": " : "") + format(v) + "</title></rect>";
    if (showValues) {
      const ty = v >= 0 ? top - 4 : top + h + 11;
      marks += '<text class="bar-value" x="' + (x + barW / 2).toFixed(1) + '" y="' + ty.toFixed(1) + '">' + format(v) + "</text>";
    }
    if (opts.labels) {
      marks += '<text class="bar-label-text" x="' + (x + barW / 2).toFixed(1) + '" y="' + (height - 6) + '">' + opts.labels[i] + "</text>";
    }
  });
  const baseline = '<line class="baseline" x1="' + pad.left + '" x2="' + (width - pad.right) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '"/>';
  return '<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="' + esc(opts.title ?? "") + '">' +
    baseline + marks + "</svg>";
}

/* ---------- Pseudocode ---------- */

const pseudoKeywords = /\b(function|for|each|in|while|if|else|then|return|do|to|repeat|until|and|or|not|emit|output|input)\b/g;

// pseudo(lines, opts) -> HTML. Lines are plain strings; indentation is kept.
// "// comment" at the end of a line is shown muted.
function pseudo(lines, opts = {}) {
  const body = lines.map((line, i) => {
    const [code, comment] = splitComment(line);
    const html = esc(code).replace(pseudoKeywords, "<b>$1</b>") +
      (comment ? '<span class="cm">' + esc(comment) + "</span>" : "");
    return '<li data-line="' + i + '"><code>' + (html || " ") + "</code></li>";
  }).join("");
  return '<figure class="pseudo-figure">' + (opts.title ? "<figcaption>" + opts.title + "</figcaption>" : "") +
    '<ol class="pseudo" data-pseudo="' + (opts.id ?? "main") + '">' + body + "</ol></figure>";
}

function splitComment(line) {
  const index = line.indexOf("//");
  return index < 0 ? [line, ""] : [line.slice(0, index), line.slice(index)];
}

// Highlight one or more lines (numbers or array) in a pseudocode block inside root.
function highlightLines(root, lines, id = "main") {
  const list = root.querySelector('[data-pseudo="' + id + '"]');
  if (!list) return;
  const active = new Set([].concat(lines));
  for (const li of list.children) li.classList.toggle("on", active.has(Number(li.dataset.line)));
}

/*
 * stepper(root, { steps, render }) wires the Back / Next / Reset / Play controls
 * that stepperControls() produced. steps is an array; render(step, index) draws it.
 * Returns { go(i), refresh(newSteps) }.
 */
function stepperControls(id = "main") {
  return '<div class="stepper" data-stepper="' + id + '">' +
    '<button type="button" data-step="reset">⟲ ' + L("重来", "Reset") + "</button>" +
    '<button type="button" data-step="prev">← ' + L("上一步", "Back") + "</button>" +
    '<button type="button" class="primary-step" data-step="next">' + L("下一步", "Next step") + " →</button>" +
    '<button type="button" data-step="play">▶ ' + L("自动播放", "Play") + "</button>" +
    '<span class="step-count" aria-live="polite"></span></div>';
}

function stepper(root, { steps, render, id = "main" }) {
  const bar = root.querySelector('[data-stepper="' + id + '"]');
  let index = 0;
  let timer = null;
  const counter = bar.querySelector(".step-count");
  const playButton = bar.querySelector('[data-step="play"]');
  const stop = () => {
    clearInterval(timer);
    timer = null;
    playButton.textContent = "▶ " + L("自动播放", "Play");
  };
  const go = i => {
    index = Math.max(0, Math.min(steps.length - 1, i));
    counter.textContent = L("第 ", "Step ") + (index + 1) + " / " + steps.length;
    bar.querySelector('[data-step="prev"]').disabled = index === 0;
    bar.querySelector('[data-step="next"]').disabled = index === steps.length - 1;
    render(steps[index], index);
  };
  bar.addEventListener("click", event => {
    const action = event.target.closest("[data-step]")?.dataset.step;
    if (!action) return;
    if (action !== "play") stop();
    if (action === "reset") go(0);
    if (action === "prev") go(index - 1);
    if (action === "next") go(index + 1);
    if (action === "play") {
      if (timer) return stop();
      if (index === steps.length - 1) go(0);
      playButton.textContent = "❚❚ " + L("暂停", "Pause");
      timer = setInterval(() => {
        if (index >= steps.length - 1 || !root.isConnected) return stop();
        go(index + 1);
      }, 1100);
    }
  });
  go(0);
  return {
    go,
    refresh(newSteps) {
      stop();
      steps = newSteps;
      go(0);
    },
  };
}

/* ---------- Check-yourself quiz ---------- */

function quizMarkup(questions) {
  return questions.map((q, qi) => '<div class="quiz" data-quiz="' + qi + '"><p class="quiz-q">' + q.q + "</p>" +
    '<div class="quiz-options">' + q.options.map((option, oi) =>
      '<button type="button" data-option="' + oi + '">' + option + "</button>").join("") + "</div>" +
    '<p class="quiz-why" hidden></p></div>').join("");
}

function mountQuiz(root, questions) {
  root.querySelectorAll("[data-quiz]").forEach(box => {
    const q = questions[Number(box.dataset.quiz)];
    box.addEventListener("click", event => {
      const button = event.target.closest("[data-option]");
      if (!button) return;
      const chosen = Number(button.dataset.option);
      box.querySelectorAll("[data-option]").forEach(b => {
        b.classList.toggle("right", Number(b.dataset.option) === q.answer && chosen === q.answer);
        b.classList.toggle("wrong", b === button && chosen !== q.answer);
      });
      const why = box.querySelector(".quiz-why");
      why.hidden = false;
      why.innerHTML = (chosen === q.answer ? "✓ " + L("对。", "Right. ") : "✗ " + L("再想想。", "Not quite. ")) +
        (chosen === q.answer ? q.why : (q.hint ?? q.why));
    });
  });
}

/* ---------- Shared tiny math ---------- */

function counts(symbols) {
  const map = new Map();
  for (const s of symbols) map.set(s, (map.get(s) ?? 0) + 1);
  return map;
}

function entropyOf(symbols) {
  const n = symbols.length;
  if (!n) return 0;
  let h = 0;
  for (const c of counts(symbols).values()) h -= c / n * Math.log2(c / n);
  return h;
}

/* ---------- Guidance for activities ---------- */

/*
 * guide({ shows, tries, reassure, open }) -> HTML for a "How to use this" box.
 *   shows:    one sentence saying what the activity demonstrates.
 *   tries:    [{ do, see, set }] concrete things to try, in order.
 *             do:  the action, in plain words ("Drag the step to 8").
 *             see: what the learner should notice; hidden until they ask, so they look first.
 *             set: optional { target, value } where target is a CSS selector inside the same
 *                  activity (the nearest .toy, [data-lab] or .lesson). value sets an input or
 *                  select; value "click" clicks a button; value "next:N" presses Next N times.
 *                  The box shows a "Do it for me" button for it.
 *   reassure: optional sentence that lowers the stakes ("You don't need to follow every number").
 *   open:     start expanded (default true).
 */
function guide({ shows, tries = [], reassure, open = true }) {
  return '<details class="guide"' + (open ? " open" : "") + "><summary>" + L("怎么玩", "How to use this") + "</summary>" +
    (shows ? '<p class="guide-shows">' + shows + "</p>" : "") +
    (tries.length ? '<ol class="guide-tries">' + tries.map(t => "<li><span>" + t.do + "</span>" +
      (t.set ? ' <button type="button" class="do-it" data-set-target="' + esc(t.set.target) + '" data-set-value="' + esc(t.set.value) + '">' +
        L("帮我操作", "Do it for me") + "</button>" : "") +
      (t.see ? '<details class="guide-see"><summary>' + L("你应该看到什么？", "What should I notice?") + "</summary><p>" + t.see + "</p></details>" : "") +
      "</li>").join("") + "</ol>" : "") +
    (reassure ? '<p class="guide-reassure">' + reassure + "</p>" : "") + "</details>";
}

// legend([[swatch, meaning], ...]) -> "How to read the picture" line. swatch is a CSS color or HTML.
function legend(items, title) {
  return '<div class="legend"><strong>' + (title ?? L("图例：", "How to read it: ")) + "</strong>" + items.map(([swatch, meaning]) =>
    '<span class="legend-item">' + (swatch.startsWith("<") ? swatch : '<i style="background:' + swatch + '"></i>') +
    meaning + "</span>").join("") + "</div>";
}

document.addEventListener("click", event => {
  const button = event.target.closest?.(".do-it");
  if (!button) return;
  const scope = button.closest(".toy, [data-lab], .lab, .lesson, .chapter, main") ?? document;
  const target = scope.querySelector(button.dataset.setTarget) ?? document.querySelector(button.dataset.setTarget);
  if (!target) return;
  const value = button.dataset.setValue;
  if (value === "click") target.click();
  else if (value.startsWith("next:")) {
    for (let i = 0; i < Number(value.slice(5)); i++) target.click();
  } else {
    target.value = value;
    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.dispatchEvent(new Event("change", { bubbles: true }));
  }
  const item = button.closest("li");
  item?.querySelector(".guide-see")?.setAttribute("open", "");
  target.scrollIntoView({ block: "nearest", behavior: "smooth" });
});
