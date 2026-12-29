"use strict";

/* The history section: the family tree over time, and milestone pages. */

let historyPin = null;   // the milestone whose family stays shown (picked in the menu, tapped, or set from a milestone page)
let activeFamily = null; // controller of the tree on screen: { pin(id, reveal), refresh() }

const chapterById = id => chapters.find(c => c.id === id);
const named = id => chapterForLanguage(chapterById(id));
const hookOf = id => historyEntries[id] ? say(historyEntries[id].hook) : named(id).lead;

// Touch screens have no hover: there the first tap shows the family and a second tap opens the page.
const noHover = () => window.matchMedia?.("(hover: none)").matches ?? false;
const narrowScreen = () => window.matchMedia?.("(max-width: 860px)").matches ?? false;
let historyRevealOnMount = false; // set by "See it in the family tree": land on the picked dot
let familyBoxSmall = false;       // the dark box can be shrunk to one line

function historyPicker() {
  const options = historyAreas.map(area => '<optgroup label="' + esc(pick(area.name)) + '">' +
    chapters.filter(c => historyPlacement[c.id]?.branch?.startsWith(area.key + ".")).sort((a, b) => a.year - b.year)
      .map(c => '<option value="' + c.id + '"' + (c.id === historyPin ? " selected" : "") + ">" + c.year + " · " + esc(named(c.id).name) + "</option>").join("") +
    "</optgroup>").join("");
  return '<label class="hist-pick-label">' + L("显示这个里程碑的家族：", "Show the family of: ") +
    '<select class="hist-pick"><option value="">' + L("（选一个里程碑）", "(choose a milestone)") + "</option>" + options + "</select></label>";
}

function historyLegend() {
  return legend([
    ['<i class="lg-dot"></i>', L("圆点颜色 = 它所属的领域", "dot color = its area")],
    ['<i class="lg-line-up"></i>', L("蓝色实线：全部祖先", "solid blue line: all its ancestors")],
    ['<i class="lg-line-down"></i>', L("绿色虚线：全部后代", "dashed green line: all its descendants")],
    ["<span></span>", L("年份间距不均匀：1985 年以前被压缩，2012 年以后被拉宽。", "Years are not evenly spaced: before 1985 is squeezed, after 2012 is stretched.") +
      (narrowScreen() ? L("可以左右滑动这张图；点领域名或分支名可以看它的说明。", " Swipe the picture sideways; tap an area or branch name to read what it is about.") : "")]
  ]);
}

function historySectionMarkup() {
  return `
    <div class="timeline-head">
      <h2 class="section-heading" id="timeline-title">${L("历史图谱：时间上的家族树", "History: the family tree over time")}</h2>
    </div>
    <p class="section-lead">${L(
      `${chapters.length} 个里程碑，分在 ${historyAreas.length} 个领域里，每个圆点都通向一页讲解。领域可以组合：例如 JPEG = 变换编码 + 熵编码。`,
      `${chapters.length} milestones in ${historyAreas.length} areas; every dot leads to a page that explains it. Areas combine: JPEG, for example, is transform coding plus entropy coding.`)}</p>
    <div class="hist-tools">${historyPicker()}<div data-history-legend></div></div>
    <div data-history-view></div>`;
}

function mountHistory(root) {
  const holder = root.querySelector("[data-history-view]");
  const legendHolder = root.querySelector("[data-history-legend]");
  const picker = root.querySelector(".hist-pick");
  const draw = () => {
    legendHolder.innerHTML = historyLegend();
    // A fresh element each time, so listeners from an earlier drawing go away with it.
    const view = document.createElement("div");
    view.innerHTML = lineageMarkup();
    holder.replaceChildren(view);
    activeFamily = mountLineage(view, picker);
  };
  picker.addEventListener("change", () => activeFamily?.pin(picker.value, true));
  draw();
  // Arriving from "See it in the family tree": scroll on to the picked dot (after the page's own jump to the section).
  if (historyRevealOnMount && historyPin) setTimeout(() => activeFamily?.pin(historyPin, true), 0);
  historyRevealOnMount = false;
  // The narrow picture leaves the descriptions to the dark box, so it is drawn differently.
  let wasNarrow = narrowScreen();
  window.addEventListener("resize", () => {
    if (!holder.isConnected || narrowScreen() === wasNarrow) return;
    wasNarrow = narrowScreen();
    draw();
  });
}

window.addEventListener("resize", () => activeFamily?.refresh());

// Scroll a picked milestone into view. Smooth scrolling is skipped by some browsers,
// or stopped halfway on a long page, so check twice and jump there directly if it is still off screen.
function revealNode(node, options) {
  if (!node) return;
  node.scrollIntoView({ ...options, behavior: "smooth" });
  const check = () => {
    if (!node.isConnected) return;
    const r = node.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight - 120) node.scrollIntoView({ ...options, behavior: "auto" });
  };
  setTimeout(check, 450);
  setTimeout(check, 1200);
}

const panelTitle = name => "<strong>" + name +
  '<button type="button" class="fam-size" aria-expanded="' + !familyBoxSmall + '">' +
  (familyBoxSmall ? L("▴ 展开", "▴ show") : L("▾ 收起", "▾ hide")) + "</button></strong>";

// Topics are areas ("transform") and branches ("transform.wavelet").
const branchAt = path => {
  const [areaKey, branchKey] = path.split(".");
  const area = historyAreas.find(a => a.key === areaKey);
  return branchKey ? area?.branches.find(b => b.key === branchKey) : area;
};
const milestonesIn = topic => byYear(chapters.filter(c => {
  const branch = historyPlacement[c.id]?.branch;
  return branch === topic || branch?.startsWith(topic + ".");
}));
const topicButton = (topic, cls = "fam-jump") => '<button type="button" class="' + cls + '" data-topic="' + topic + '">' + pick(branchAt(topic).name) + "</button>";
const areaLessons = area => area.modules.map(moduleById).filter(Boolean);

// The dark box for an area or a branch: what it is about, and what is in it.
function topicPanel(topic) {
  const item = branchAt(topic), isArea = !topic.includes(".");
  const title = panelTitle(pick(item.name));
  if (familyBoxSmall) return title;
  return title + '<span class="fam-hook">' + pick(item.gist) + "</span>" +
    (isArea
      ? '<span class="fam-row"><em>' + L("分支", "Branches") + "</em> " + item.branches.map(b => topicButton(topic + "." + b.key)).join(" ") + "</span>" +
        '<span class="fam-row"><em>' + L("学习", "Learn") + "</em> " + areaLessons(item).map(m => '<a class="fam-open" href="#learn/' + m.id + '">' + pick(m.title) + "</a>").join(L("、", ", ")) + "</span>"
      : '<span class="fam-row"><em>' + L("里程碑", "Milestones") + "</em> " + milestonesIn(topic).map(c =>
          '<button type="button" class="fam-jump" data-id="' + c.id + '">' + c.year + " " + named(c.id).name + "</button>").join(" ") + "</span>" +
        '<span class="fam-row"><em>' + L("领域", "Area") + "</em> " + topicButton(topic.split(".")[0]) + "</span>") +
    '<span class="fam-actions"><button type="button" class="fam-clear">' + L("取消选中", "Clear") + "</button></span>";
}

// The words in the dark box: direct family as buttons (to walk the tree), and a link to the page.
// It can be shrunk to one line, so it does not hide the bottom of the picture.
function familyPanel(id, { pinned, touch }) {
  const title = panelTitle(named(id).name + " <time>" + chapterById(id).year + "</time>");
  if (familyBoxSmall) return title;
  const parents = byYear(parentsOf(id)), children = byYear(childrenOf(id));
  const list = items => items.map(p => '<button type="button" class="fam-jump" data-id="' + p.id + '">' + named(p.id).name + "</button>").join(" ");
  const { up, down } = lineageOf(id);
  const place = historyPlacement[id].branch;
  return title + '<span class="fam-hook">' + hookOf(id) + "</span>" +
    '<span class="fam-row"><em>' + L("位置", "Where") + "</em> " + topicButton(place.split(".")[0]) + " › " + topicButton(place) + "</span>" +
    '<span class="fam-row"><em class="fam-up">' + L("借用了", "Built on") + "</em> " +
      (parents.length ? list(parents) : L("无：这是起点，不依赖更早的里程碑", "nothing: a starting point, it builds on no earlier milestone")) + "</span>" +
    '<span class="fam-row"><em class="fam-down">' + L("被借用于", "Led to") + "</em> " +
      (children.length ? list(children) : L("还没有：本图谱里没有更晚的里程碑建立在它之上", "nothing yet: no later milestone here builds on it")) + "</span>" +
    (up.size > parents.length || down.size > children.length
      ? '<span class="fam-note">' + L("图上亮起的是整条家族线：" + up.size + " 个祖先、" + down.size + " 个后代（不只是直接的父母和孩子）。",
        "The picture lights up the whole line: " + up.size + (up.size === 1 ? " ancestor" : " ancestors") + " and " + down.size +
          (down.size === 1 ? " descendant" : " descendants") + ", not only the direct ones listed here.") + "</span>" : "") +
    '<span class="fam-actions"><a class="fam-open" href="' + methodLink(id) + '">' + L("打开它的页面 →", "Open its page →") + "</a>" +
      (pinned && touch ? "<small>" + L("（或再点一次这个圆点）", "(or tap the dot again)") + "</small>" : "") +
      (pinned ? '<button type="button" class="fam-clear">' + L("取消选中", "Clear") + "</button>" : "") + "</span>";
}

const byYear = items => [...items].sort((a, b) => chapterById(a.id).year - chapterById(b.id).year);

// Hover or keyboard focus previews a family; the menu, a tap
// (touch screens have no hover) or a name in the dark box pins it. A second tap opens the page.
// Clicking an area or branch name pins that topic instead.
function wireFamily({ holder, picker, nodeSelector, inspector, paint, paintTopic, unpaint, reveal, idle }) {
  let pointer = "mouse", timer = 0;
  const exists = id => id && holder.querySelector(nodeSelector + '[data-id="' + id + '"]');
  let current = null;     // the milestone the dark box describes right now
  let pinnedTopic = null; // an area or branch picked by its name
  const render = id => {
    current = id;
    if (!id && pinnedTopic) {
      paintTopic(pinnedTopic);
      inspector.innerHTML = topicPanel(pinnedTopic);
      return;
    }
    if (!exists(id)) {
      unpaint();
      inspector.innerHTML = "<span>" + idle + "</span>";
      return;
    }
    paint(id);
    inspector.innerHTML = familyPanel(id, { pinned: id === historyPin, touch: pointer === "touch" || noHover() });
  };
  const settle = () => render(historyPin);
  const pin = (id, show) => {
    pinnedTopic = null;
    historyPin = exists(id) ? id : null;
    picker.value = historyPin ?? "";
    settle();
    if (show && historyPin) setTimeout(() => reveal(historyPin), 60);
  };

  const pinTopic = topic => {
    historyPin = null;
    picker.value = "";
    pinnedTopic = topic;
    settle();
  };

  holder.addEventListener("pointerdown", event => { pointer = event.pointerType || "mouse"; });
  holder.addEventListener("keydown", event => {
    pointer = "key";
    if (event.key === "Escape" && (historyPin || pinnedTopic)) pin(null);
    const name = event.target.closest('g[data-topic]');
    if (name && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      pinTopic(name.dataset.topic);
    }
  });
  holder.addEventListener("mouseover", event => {
    const node = event.target.closest(nodeSelector);
    clearTimeout(timer);
    // A short pause, so sweeping the mouse across dots on the way to the dark box does not change it.
    if (node) timer = setTimeout(() => render(node.dataset.id), 90);
  });
  holder.addEventListener("mouseleave", () => { clearTimeout(timer); settle(); });
  holder.addEventListener("focusin", event => {
    const node = event.target.closest(nodeSelector);
    if (node) render(node.dataset.id);
  });
  holder.addEventListener("focusout", event => {
    if (!holder.contains(event.relatedTarget)) settle();
  });
  inspector.addEventListener("click", event => {
    if (!event.target.closest(".fam-size")) return;
    familyBoxSmall = !familyBoxSmall;
    render(current);
    inspector.querySelector(".fam-size")?.focus({ preventScroll: true });
  });
  holder.addEventListener("click", event => {
    const node = event.target.closest(nodeSelector);
    if (node && (pointer === "touch" || (pointer !== "key" && noHover())) && event.detail !== 0 && historyPin !== node.dataset.id) {
      event.preventDefault();
      pin(node.dataset.id);
      return;
    }
    const topic = event.target.closest("[data-topic]");
    if (topic) return pinTopic(topic.dataset.topic);
    const jump = event.target.closest(".fam-jump");
    if (jump) pin(jump.dataset.id, true);
    if (event.target.closest(".fam-clear")) pin(null);
  });
  settle();
  return { pin, refresh: settle };
}

/* ---------- The family tree over time ---------- */

// Piecewise time scale: early decades are compressed; the busy 2012–2026 period gets the most room.
function yearX(year, left, width) {
  const stops = [[1945, 0], [1985, 0.14], [2012, 0.56], [2026, 1]];
  for (let i = 1; i < stops.length; i++) {
    const [y0, f0] = stops[i - 1], [y1, f1] = stops[i];
    if (year <= y1) return left + (f0 + (Math.max(year, y0) - y0) / (y1 - y0) * (f1 - f0)) * width;
  }
  return left + width;
}

// Dot labels: short forms of the milestone names.
// (Some entries' own short labels are author names that appear nowhere else.)
const treeLabels = {
  jpeg: ["初代 JPEG", "Original JPEG"],
  mallat: ["Mallat 小波", "Mallat’s wavelets"],
  yea: ["两阶段小波近无损", "Two-stage near-lossless"],
  mentzer: ["有损底图 + 学习残差", "Lossy base + residual"],
  bai: ["逐点误差神经压缩", "Per-pixel-bound neural"],
  hyperprior: ["Scale Hyperprior", "Scale hyperprior"],
  "bits-back": ["BB-ANS / Bit-Swap", "BB-ANS / Bit-Swap"],
  idf: ["整数离散流 IDF", "Integer flows (IDF)"],
  fitted: ["按图拟合", "Per-image fitted"],
  ans: ["ANS", "ANS (numeral systems)"],
  fax: ["Group 4 传真", "Group 4 fax"],
  webp: ["WebP Lossless", "WebP Lossless"],
  huffman: ["Huffman 前缀码", "Huffman codes"]
};
const treeLabel = id => treeLabels[id] ? pick(treeLabels[id]) : historyEntries[id]?.short ? say(historyEntries[id].short) : named(id).name;

// Text width in picture units, measured with the page's own font.
let measureContext = null;
function textWidth(text, size, weight = 400) {
  measureContext ??= document.createElement("canvas").getContext("2d");
  measureContext.font = weight + " " + size + "px " + getComputedStyle(document.body).fontFamily;
  return measureContext.measureText(text).width;
}

// Break text into lines that fit maxWidth: between words, or between any two Chinese characters.
function wrapLines(text, maxWidth, size) {
  const lines = [""];
  for (const piece of text.match(/[⺀-￯][，。、；：！？”）]*|[^\s⺀-￯]+\s*|\s+/g) ?? []) {
    const last = lines.length - 1;
    if (lines[last] && textWidth((lines[last] + piece).trimEnd(), size) > maxWidth) lines.push(piece);
    else lines[last] += piece;
  }
  return lines.map(line => line.trim());
}

// Place one row's dots and labels. Labels go just above or below their dot, or one or more
// levels further out (joined by a thin line) when a neighbor is in the way.
function layoutRow(items, left, width, total, gap = 0) {
  const dots = items.map(c => ({ id: c.id, year: c.year, x: yearX(c.year, left, width) }));
  // Milestones of the same year would share one dot: set them side by side.
  dots.forEach(d => {
    const same = dots.filter(o => o.year === d.year);
    d.dx = (same.indexOf(d) - (same.length - 1) / 2) * 20;
  });
  dots.forEach(d => { d.x += d.dx; });
  // The small tree is so narrow that dots a year apart would overlap: keep them `gap` apart.
  dots.sort((a, b) => a.x - b.x).forEach((d, n) => { if (n) d.x = Math.max(d.x, dots[n - 1].x + gap); });
  for (const d of dots) {
    d.label = treeLabel(d.id);
    d.half = textWidth(d.label, 13, 600) / 2 + 5;
    // The label may be centered on its dot, or start or end there.
    d.txAt = [0, 1, -1].map(align => Math.max(left + d.half, Math.min(total - d.half - 2, d.x + align * (d.half - 8))));
  }
  // Two labels clash if they overlap on the same level, or if one's line runs through the other.
  const clash = (a, b) => {
    if (a.side !== b.side) return false;
    if (a.level === b.level) return Math.abs(a.tx - b.tx) < a.half + b.half;
    const [near, far] = a.level < b.level ? [a, b] : [b, a];
    return Math.abs(far.x - near.tx) < near.half;
  };
  // Try every placement (a row has at most a handful of dots) and keep the most compact one.
  const spots = [1, 2, 3, 4].flatMap(level => [0, 1, 2].flatMap(align => [-1, 1].map(side => ({ side, level, align, cost: level ** 2 + (align ? 0.6 : 0) }))));
  let best = null, bestCost = Infinity;
  const place = (n, cost) => {
    if (cost + dots.length - n >= bestCost) return; // every remaining label costs at least 1
    if (n === dots.length) {
      best = dots.map(({ side, level, tx }) => ({ side, level, tx }));
      bestCost = cost;
      return;
    }
    for (const spot of spots) {
      Object.assign(dots[n], { side: spot.side, level: spot.level, tx: dots[n].txAt[spot.align] });
      if (!dots.slice(0, n).some(o => clash(o, dots[n]))) place(n + 1, cost + spot.cost);
    }
  };
  place(0, 0);
  dots.forEach((d, n) => Object.assign(d, best?.[n] ?? { side: n % 2 ? 1 : -1, level: 1, tx: d.txAt[0] }));
  const levels = side => Math.max(0, ...dots.filter(d => d.side === side).map(d => d.level));
  return { dots, up: levels(-1), down: levels(1) };
}

// With `only` (a list of milestone ids) it draws a small tree of just those, for use inside a lesson.
function lineageMarkup(only = null) {
  const narrow = only || narrowScreen();
  const shown = topic => milestonesIn(topic).filter(c => !only || only.includes(c.id));
  const left = narrow ? 175 : 320, width = only ? 600 : narrow ? 1000 : 900, total = left + width + (only ? 75 : narrow ? 125 : 90);
  const top = 40, headH = narrow ? 26 : 46, levelH = 17, gistSize = 11.5;
  const pos = {};
  let y = top, bands = "", names = "";
  for (const area of historyAreas) {
    if (!shown(area.key).length) continue;
    const bandTop = y;
    const lessons = areaLessons(area);
    // On a wide screen each band says what the area is about and links its lessons.
    const nameW = textWidth(pick(area.name), 15, 750);
    names += '<g data-track="' + area.track + '"><g class="lin-topic" data-topic="' + area.key + '" role="button" tabindex="0"><rect class="lin-hit" x="4" y="' + (y + 2) + '" width="' + (nameW + 14) + '" height="24"/>' +
      '<text class="lin-area" x="10" y="' + (y + 19) + '">' + esc(pick(area.name)) + "</text></g>" +
      (narrow ? "" : '<text class="lin-gist" x="' + (nameW + 26) + '" y="' + (y + 19) + '">' + esc(pick(area.gist)) + "</text>" +
        '<text class="lin-learn" x="10" y="' + (y + 37) + '">' + L("学习：", "Learn: ") + lessons.map(m => '<a href="#learn/' + m.id + '">' + esc(pick(m.title)) + "</a>").join(L("、", ", ")) + "</text>") + "</g>";
    y += headH;
    for (const branch of area.branches) {
      const path = area.key + "." + branch.key;
      if (!shown(path).length) continue;
      const row = layoutRow(shown(path), left, width, total, only ? 17 : 0);
      const gist = narrow ? [] : wrapLines(pick(branch.gist), left - 40, gistSize);
      const need = row.up * levelH + row.down * levelH + 30, textH = 22 + gist.length * 14 + 6;
      const rowH = Math.max(need, textH, 44);
      const dotY = y + (rowH - need) / 2 + row.up * levelH + 15;
      bands += '<line class="lin-row" x1="0" x2="' + total + '" y1="' + y + '" y2="' + y + '"/>';
      names += '<g class="lin-topic" data-topic="' + path + '" role="button" tabindex="0"><rect class="lin-hit" x="4" y="' + (y + 3) + '" width="' + (textWidth(pick(branch.name), 12.5, 650) + 14) + '" height="22"/>' +
        '<text class="lin-branch" x="10" y="' + (y + 18) + '">' + esc(pick(branch.name)) + "</text></g>" +
        gist.map((line, i) => '<text class="lin-gist" x="10" y="' + (y + 33 + i * 14) + '">' + esc(line) + "</text>").join("");
      row.dots.forEach(d => { pos[d.id] = { ...d, y: dotY, ty: d.side < 0 ? dotY - 12 - (d.level - 1) * levelH : dotY + 22 + (d.level - 1) * levelH, track: area.track }; });
      y += rowH;
    }
    bands = '<g data-track="' + area.track + '"><rect class="lin-band" x="0" y="' + bandTop + '" width="' + total + '" height="' + (y - bandTop) + '"/></g>' + bands;
  }
  const height = y + 26;
  const ticks = [1950, 1970, 1990, 2000, 2010, 2015, 2020, 2025].map(year => {
    const x = yearX(year, left, width);
    return '<line class="lin-tick" x1="' + x + '" x2="' + x + '" y1="' + (top - 8) + '" y2="' + (y + 6) + '"/>' +
      [top - 14, y + 19].map(ty => '<text class="lin-year" x="' + x + '" y="' + ty + '">' + year + "</text>").join("");
  }).join("");
  const edges = chapters.flatMap(c => parentsOf(c.id).map(p => [p.id, c.id])).filter(([a, b]) => pos[a] && pos[b]).map(([a, b]) => {
    const p = pos[a], q = pos[b];
    const mx = (p.x + q.x) / 2;
    // In the small tree every line shows, so a link that would run through another dot of its row bows around it.
    if (only && p.y === q.y && Object.values(pos).some(o => o.y === p.y && o.x > p.x && o.x < q.x)) {
      const bow = p.y + Math.min(30, 20 + (q.x - p.x) * 0.03);
      return '<path class="lin-edge" data-from="' + a + '" data-to="' + b + '" d="M' + p.x + " " + p.y + " C" + (p.x + 12) + " " + bow + " " + (q.x - 12) + " " + bow + " " + q.x + " " + q.y + '"/>';
    }
    return '<path class="lin-edge" data-from="' + a + '" data-to="' + b + '" d="M' + p.x + " " + p.y + " C" + mx + " " + p.y + " " + mx + " " + q.y + " " + q.x + " " + q.y + '"/>';
  }).join("");
  const nodes = Object.entries(pos).map(([id, p]) => {
    const full = esc(named(id).name + " · " + chapterById(id).year);
    return '<a href="' + methodLink(id) + '" class="lin-node" data-id="' + id + '" data-track="' + p.track + '" aria-label="' + full + '">' +
      (p.level > 1 ? '<line class="lin-leader" x1="' + p.x + '" x2="' + p.x + '" y1="' + p.y + '" y2="' + (p.side < 0 ? p.ty + 3 : p.ty - 11) + '"/>' : "") +
      '<circle class="lin-hit" cx="' + p.x + '" cy="' + p.y + '" r="' + (p.dx ? 10 : 16) + '"/>' +
      '<circle class="lin-dot" cx="' + p.x + '" cy="' + p.y + '" r="7"/>' +
      '<text x="' + p.tx + '" y="' + p.ty + '">' + esc(p.label) + "</text><title>" + full + "</title></a>";
  }).join("");
  // On a narrow screen the names slide over the picture, so they go on top.
  const labels = '<g class="lin-labels">' + names + '<text class="lin-axis" x="10" y="' + (top - 14) + '">' + L("年份 →", "Year →") + "</text></g>";
  if (only) {
    // Here the area and branch names are plain labels, not buttons.
    const plain = labels.replaceAll(' role="button" tabindex="0"', "");
    return `<div class="lineage-wrap"><svg class="lineage lineage-small" viewBox="0 0 ${total} ${height}" role="group"
      aria-label="${L("这些方法的家族树", "Family tree of these methods")}">${bands}${ticks}${edges}${plain}${nodes}</svg></div>`;
  }
  return `<div class="lineage-wrap"><svg class="lineage" viewBox="0 0 ${total} ${height}" role="group"
      aria-label="${L("里程碑家族树", "Family tree of milestones")}">${bands}${ticks}${edges}${narrow ? nodes + labels : labels + nodes}</svg></div>
    <div class="lineage-inspector" aria-live="polite"></div>`;
}

function mountLineage(holder, picker) {
  const svg = holder.querySelector(".lineage");
  const nodeFor = id => svg.querySelector('.lin-node[data-id="' + id + '"]');
  const unpaint = () => {
    svg.classList.remove("focus");
    svg.querySelectorAll(".self,.up,.down,.in").forEach(el => el.classList.remove("self", "up", "down", "in"));
  };
  const paintTopic = topic => {
    unpaint();
    svg.classList.add("focus");
    milestonesIn(topic).forEach(c => nodeFor(c.id)?.classList.add("in"));
  };
  const paint = id => {
    unpaint();
    const { up, down } = lineageOf(id);
    svg.classList.add("focus");
    nodeFor(id).classList.add("self");
    up.forEach(x => nodeFor(x)?.classList.add("up"));
    down.forEach(x => nodeFor(x)?.classList.add("down"));
    svg.querySelectorAll(".lin-edge").forEach(edge => {
      const { from, to } = edge.dataset;
      if ((up.has(from) || from === id) && (up.has(to) || to === id)) edge.classList.add("up");
      if ((down.has(to) || to === id) && (down.has(from) || from === id)) edge.classList.add("down");
    });
  };
  const family = wireFamily({
    holder, picker, nodeSelector: ".lin-node", inspector: holder.querySelector(".lineage-inspector"), paint, paintTopic, unpaint,
    reveal: id => revealNode(nodeFor(id), { block: "center", inline: "center" }),
    idle: L("在上面的菜单里选一个里程碑，或把鼠标移到一个圆点上（手机上：点一下圆点）。左边的领域名和分支名也可以点。",
      "Pick a milestone in the menu above, or hover over a dot (on a phone: tap a dot). The area and branch names on the left can be clicked too.")
  });
  // On a narrow screen the picture scrolls sideways. Keep the area and row names at the left edge,
  // so a learner always knows which band a dot is in.
  const wrap = holder.querySelector(".lineage-wrap"), labels = svg.querySelector(".lin-labels");
  const keepLabels = () => {
    const scale = svg.viewBox.baseVal.width / svg.getBoundingClientRect().width;
    labels.setAttribute("transform", "translate(" + (wrap.scrollLeft * scale) + " 0)");
    labels.classList.toggle("floating", wrap.scrollLeft > 4);
  };
  wrap.addEventListener("scroll", keepLabels, { passive: true });
  // Start with the picked milestone in view.
  if (historyPin && nodeFor(historyPin)) {
    const dot = nodeFor(historyPin).querySelector(".lin-dot").getBoundingClientRect(), box = wrap.getBoundingClientRect();
    wrap.scrollLeft += dot.left - box.left - box.width / 2;
  }
  keepLabels();
  return family;
}

/* ---------- Milestone page ---------- */

// Plainer wording for "what was borrowed" notes that are dense with jargon, keyed [child][parent].
const familyPlainWords = {
  "jpeg-2000": {
    jpeg: () => L("JPEG 2000 由同一个委员会制定，目的是解决 JPEG 的 8×8 方块问题，以及它有损、无损两套模式互不相干的问题。",
      "JPEG 2000 was made by the same committee, to fix JPEG's 8×8 blocks and its separate, unrelated lossy and lossless modes."),
    arithmetic: () => L("每个比特都由一种自适应的二进制" + term("arithmetic-coding", "算术编码") + "器写出（名叫 MQ 编码器），它是 JPEG 可选的算术编码模式里那个编码器的近亲。",
      "Every bit is written by an adaptive binary " + term("arithmetic-coding", "arithmetic coder") + " (called the MQ coder), a cousin of the one in JPEG's optional arithmetic mode."),
    ezw: () => L("沿用了 EZW“先发最重要的位”的想法（按" + term("bit-plane", "位平面") + "从高到低），所以文件在哪里截断都能用；但不再用跨层的“零树”，而是把系数分成小块，每块单独编码。",
      "It kept EZW's idea of sending the most important bits first (" + term("bit-plane", "bit-plane") + " by bit-plane), so the file can be cut anywhere. But instead of EZW's trees that link levels, it codes small blocks of coefficients one by one."),
    lifting: () => L("无损模式用一种能原样撤销的整数小波（名叫 5/3），靠的正是" + term("integer-lifting", "整数 lifting") + "；有损模式用的小波（名叫 9/7）通常也用 lifting 来计算。",
      "Its lossless mode uses a whole-number wavelet (called 5/3) that can be undone exactly, which is what " + term("integer-lifting", "integer lifting") + " gives. The wavelet of its lossy mode (called 9/7) is usually computed with lifting too.")
  }
};

// "Built on / Led to" cards for a milestone. Used on milestone pages and in a lesson's History section.
function entryFamilyMarkup(chapter) {
  const item = chapterForLanguage(chapter);
  const parents = byYear(parentsOf(chapter.id)), children = byYear(childrenOf(chapter.id));
  const plain = id => familyPlainWords[chapter.id]?.[id];
  // The whole card is a link (stretched over the card in CSS); the area name says what its colour means.
  const famCard = (p, dir) => {
    const note = dir === "up" ? plain(p.id) ?? p.how : familyPlainWords[p.id]?.[chapter.id] ?? p.how;
    const area = areaOf(p.id)?.area;
    return '<li data-track="' + chapterById(p.id).track + '"><a href="' + methodLink(p.id) + '"><time>' + chapterById(p.id).year + "</time><b>" +
      named(p.id).name + "</b></a>" + (area ? '<small class="fam-area">' + pick(area.name) + "</small>" : "") +
      (note ? "<span>" + say(note) + "</span>" : "") + "</li>";
  };
  return `
    <section class="family" aria-label="${L("家族关系", "Family")}">
      <p class="family-help">${L("“借用了”列出它借用过的更早里程碑，“被借用于”列出后来借用它的里程碑，都按年份排列；每张卡片写着借用了什么，左边的颜色表示它属于哪个领域（和历史图谱的颜色相同）。点卡片可以跳过去。",
        "“Built on” lists earlier milestones it borrowed from; “Led to” lists later ones that borrowed from it, both in year order. Each card says what was borrowed, and its left colour shows its area (the same colours as the history map). Click a card to go there.")}${L("", " ")}<a class="text-link family-tree-link" href="#timeline">${L("在家族树上看它 →", "See it in the family tree →")}</a></p>
      <div><h3>${L("借用了", "Built on")}</h3>${parents.length ? '<ul>' + parents.map(p => famCard(p, "up")).join("") + "</ul>"
        : '<p class="muted">' + L("起点：不依赖更早的里程碑。", "A starting point: it builds on no earlier milestone.") + "</p>"}</div>
      <div class="family-self" data-track="${chapter.track}"><time>${chapter.year}</time><b>${item.name}</b></div>
      <div><h3>${L("被借用于", "Led to")}</h3>${children.length ? "<ul>" + children.map(c => famCard(c, "down")).join("") + "</ul>"
        : '<p class="muted">' + L("在本图谱里还没有后续。", "Nothing later in this atlas builds on it.") + "</p>"}</div>
    </section>`;
}

// The family-tree link opens the history map with this milestone picked.
function mountEntryFamily(root, chapter) {
  root.querySelector(".family-tree-link")?.addEventListener("click", () => {
    historyPin = chapter.id;
    historyRevealOnMount = true;
  });
}

// A lesson split into its methods: a small tree of them and what they built on, then one card each.
// groups: [{ title, methods: [{ id, used }] }]; places, links and notes come from the history data.
function mountMethodFamily(root, groups) {
  const ids = groups.flatMap(g => g.methods.map(m => m.id));
  const withParents = [...new Set([...ids, ...ids.flatMap(id => parentsOf(id).map(p => p.id))])];
  const card = ({ id, used }) => {
    const { area, branch } = areaOf(id), parents = byYear(parentsOf(id));
    return '<li data-track="' + chapterById(id).track + '"><h4><time>' + chapterById(id).year + '</time> <a href="' + methodLink(id) + '">' + named(id).name + "</a></h4>" +
      "<p>" + hookOf(id) + "</p><dl>" +
      "<dt>" + L("位置", "Where") + "</dt><dd>" + pick(area.name) + " › " + pick(branch.name) + "</dd>" +
      "<dt>" + L("借用了", "Built on") + "</dt><dd>" + (parents.length
        ? parents.map(p => '<p><a class="text-link" href="' + methodLink(p.id) + '">' + named(p.id).name + "</a>" + L("：", ": ") + say(p.how) + "</p>").join("")
        : L("起点：图谱里没有更早的里程碑是它的前身。", "A starting point: no earlier milestone in this atlas leads to it.")) + "</dd>" +
      "<dt>" + L("谁在用", "Used by") + "</dt><dd>" + used + "</dd></dl>" +
      '<a class="text-link" href="#timeline" data-see="' + id + '">' + L("在完整的家族树上看它 →", "See it in the full family tree →") + "</a></li>";
  };
  root.innerHTML = lineageMarkup(withParents) +
    groups.map(g => "<h4>" + g.title + '</h4><ul class="method-cards">' + g.methods.map(card).join("") + "</ul>").join("");
  // Only what these methods borrowed; links among the earlier methods would distract.
  root.querySelectorAll(".lin-edge").forEach(edge => { if (!ids.includes(edge.dataset.to)) edge.remove(); });
  ids.forEach(id => root.querySelector('.lin-node[data-id="' + id + '"]').classList.add("self"));
  root.addEventListener("click", event => {
    const link = event.target.closest("[data-see]");
    if (!link) return;
    historyPin = link.dataset.see;
    historyRevealOnMount = true;
  });
}

// A lesson's History section, for a method that is also a milestone: where it came from,
// its family, its limits, what came next, and the original papers. The method itself is
// taught by the lesson, so the milestone's own "key idea" and "how it works" are left out.
function entryHistoryMarkup(chapter) {
  const item = chapterForLanguage(chapter);
  const entry = historyEntries[chapter.id];
  const place = areaOf(chapter.id);
  const part = (title, body) => body ? "<h3>" + title + "</h3>" + body : "";
  return '<p class="chapter-meta" data-track="' + chapter.track + '"><time datetime="' + chapter.year + '">' + chapter.year + "</time>" +
    (place ? '<span class="chip">' + pick(place.area.name) + (place.branch ? " › " + pick(place.branch.name) : "") + "</span>" : "") + "</p>" +
    part(L("它要解决的问题", "The problem it solved"), entry?.problem ? "<p>" + say(entry.problem) + "</p>" : "") +
    entryFamilyMarkup(chapter) +
    part(L("代价与局限", "Trade-offs and limits"), entry?.tradeoff ? "<p>" + say(entry.tradeoff) + "</p>" : "") +
    part(L("后来怎样", "What happened next"), entry?.legacy ? "<p>" + say(entry.legacy) + "</p>" : "") +
    part(L("原论文与标准", "Original papers and standards"), listMarkup(item.papers.map(([title, url]) => ({ title, url }))));
}

function showEntry(chapter) {
  const index = chapters.indexOf(chapter);
  const item = chapterForLanguage(chapter);
  const entry = historyEntries[chapter.id];
  const place = areaOf(chapter.id);
  const previous = chapterForLanguage(chapters[index - 1]);
  const next = chapterForLanguage(chapters[index + 1]);
  document.title = item.name + " · " + brand();

  const demo = item.lab ? labForLanguage(item.lab, labs[item.lab]) : null;
  const linkedExample = item.example === undefined ? [] : [referenceEntry(references[item.example], item.example)];
  const family = entryFamilyMarkup(chapter);
  const section = (title, body) => body ? "<section><h2>" + title + "</h2>" + body + "</section>" : "";
  const pagination = (neighbor, label) => neighbor
    ? '<div><span>' + label + '</span><a class="text-link" href="' + methodLink(neighbor.id) + '">' + neighbor.name + "</a></div>"
    : "<div></div>";

  const rich = entry ? `
      ${section(L("要解决的问题", "The problem"), "<p>" + say(entry.problem) + "</p>")}
      ${section(L("关键想法", "The key idea"), "<p>" + say(entry.idea) + "</p>" + (entry.example ? entry.example() : "") +
        (entry.figure ? '<figure class="diagram entry-figure">' + entry.figure() + (entry.caption ? "<figcaption>" + say(entry.caption) + "</figcaption>" : "") + "</figure>" : ""))}
      ${section(L("它怎么工作", "How it works"), entry.how?.length ? '<ol class="how-steps">' + entry.how.map(step => "<li>" + say(step) + "</li>").join("") + "</ol>" : "")}
      ${(entry.deep ?? []).map(d => '<section class="entry-deep" id="' + d.id + '"><h2>' + say(d.title) + "</h2>" + say(d.body) +
        (d.figure ? '<figure class="diagram entry-figure">' + d.figure() + (d.caption ? "<figcaption>" + say(d.caption) + "</figcaption>" : "") + "</figure>" : "") + "</section>").join("")}
      ${section(L("代价与局限", "Trade-offs and limits"), entry.tradeoff ? "<p>" + say(entry.tradeoff) + "</p>" : "")}
      ${section(L("后来怎样", "What happened next"), entry.legacy ? "<p>" + say(entry.legacy) + "</p>" : "")}`
    : `
      <section><h2>${L("为什么这样设计", "Why it works this way")}</h2><p>${item.context}</p>
        <ol class="flow">${item.steps.map(step => "<li>" + step + "</li>").join("")}</ol></section>`;

  const moduleIds = [...new Set([...(entry?.modules ?? []), ...orderedModules().filter(m => m.milestones?.includes(chapter.id)).map(m => m.id)])];

  main.innerHTML = `
    <article class="chapter entry-page">
      <a class="text-link" href="#timeline">${L("返回历史图谱", "Back to the history map")}</a>
      <div class="chapter-meta" data-track="${chapter.track}">
        <time datetime="${chapter.year}">${chapter.year}</time>
        ${place ? '<span class="chip">' + pick(place.area.name) + (place.branch ? " › " + pick(place.branch.name) : "") + "</span>" : ""}
      </div>
      <h1>${item.name}</h1>
      ${entry?.tldr
        ? '<section class="tldr" aria-label="' + L("一分钟读完", "One-minute summary") + '"><strong>' + L("一分钟读完", "TL;DR") + "</strong><p>" + linkLessons(say(entry.tldr)) + "</p></section>"
        : '<p class="lead">' + (entry ? say(entry.hook) : item.lead) + "</p>"}
      ${codeLabJump(chapter.id, "#method/" + chapter.id + "/code")}
      ${family}
      ${rich}
      ${hasPython(chapter.id) ? '<section id="chapter-code"><h2>' + pythonTitle() + "</h2>" + codeLabMarkup(chapter.id) + "</section>" : ""}
      ${demo ? `<section class="lab" id="chapter-lab"><h2>${L("动手试试：", "Try it: ")}${demo.title}</h2><div data-lab></div>
        ${linkedExample.length ? listMarkup(linkedExample) : ""}</section>` : linkedExample.length ? section(L("外部演示", "Demo elsewhere"), listMarkup(linkedExample)) : ""}
      ${moduleIds.length ? `<section class="blocks"><h2>${L("要真正读懂，先学这些模块", "To really understand it, learn these modules")}</h2>
        <ul class="module-links">${moduleIds.map(moduleById).filter(Boolean).map(m => '<li data-track="' + m.track + '"><a href="#learn/' + m.id + '"><span class="path-num">' +
          String(moduleNumber(m)).padStart(2, "0") + "</span>" + pick(m.title) + "</a></li>").join("")}</ul></section>` : ""}
      <section>
        <h2>${L("原论文与标准", "Original papers and standards")}</h2>
        ${listMarkup(item.papers.map(([title, url]) => ({ title, url })))}
      </section>
      <nav class="chapter-nav" aria-label="${L("按时间相邻的里程碑", "Milestones before and after")}">
        ${pagination(previous, L("更早", "Earlier"))}
        ${pagination(next, L("更晚", "Later"))}
      </nav>
    </article>`;
  mountEntryFamily(main, chapter);
  mountCodeLab(main);
  if (demo) siteLab(main.querySelector("[data-lab]"), item.lab);
}
