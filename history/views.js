"use strict";

/* The history section: an area map, a family tree over time, and milestone pages. */

let historyView = "map";
let historyPin = null;   // the milestone whose family stays shown (picked in the menu, tapped, or set from a milestone page)
let activeFamily = null; // controller of the view on screen: { pin(id, reveal), refresh() }

const chapterById = id => chapters.find(c => c.id === id);
const named = id => chapterForLanguage(chapterById(id));
const hookOf = id => historyEntries[id] ? say(historyEntries[id].hook) : named(id).lead;

// Touch screens have no hover: there the first tap shows the family and a second tap opens the page.
const noHover = () => window.matchMedia?.("(hover: none)").matches ?? false;
const narrowScreen = () => window.matchMedia?.("(max-width: 860px)").matches ?? false;
let historyRevealOnMount = false; // set by "See it in the family tree": land on the picked dot
let familyBoxSmall = false;       // the dark box can be shrunk to one line

// The guide is written for the view on screen, and rebuilt when the view changes.
function historyGuide() {
  const list = ids => ids.map(id => named(id).name).join(L("、", ", "));
  const huffman = "“1952 · " + named("huffman").name + "”", j2k = "“2000 · " + named("jpeg-2000").name + "”";
  const tryJump = { do: L("在底部深色框里点一个名字（比如“" + named("jpeg").name + "”）。", "In the dark box at the bottom, click a name (for example “" + named("jpeg").name + "”)."),
    see: L("选中的里程碑换成了它，于是你可以沿着家族一步步往前或往后走。只有“打开它的页面”才会离开这张图。",
      "The selection jumps to that milestone, so you can walk the family step by step. Only “Open its page” leaves the picture.") };
  if (historyView === "lineage") {
    return guide({
      shows: L("每个圆点是一个里程碑；从左到右是时间；每条浅色色带是一个领域，色带里的每一行是一个分支。选中一个圆点，就能看到它的整条家族线。",
        "Each dot is one milestone; left to right is time; each pale band is one area, and each row inside it is one branch. Pick a dot to see its whole family line."),
      tries: [
        { do: L("在下面的菜单里选" + huffman + "（也可以把鼠标移到它的圆点上；手机上点一下圆点）。",
            "Pick " + huffman + " in the menu below (or hover over its dot; on a phone, tap the dot)."),
          set: { target: ".hist-pick", value: "huffman" },
          see: L("一条蓝色实线向左连到“" + named("shannon").name + "”：Huffman 建立在它之上。绿色虚线向右连到 23 个后来的方法：五个直接借用它的（" + list(["arithmetic", "fax", "jpeg", "png", "ans"]) +
              "），以及它们的后代，一直到 " + named("jpeg-xl").name + " 这样的“孙辈”。几乎整棵树都亮了：Huffman 无处不在。",
            "A solid blue line runs left to “" + named("shannon").name + "”: Huffman built on it. Dashed green lines run right to 23 later methods: the five that borrowed from it directly (" +
              list(["arithmetic", "fax", "jpeg", "png", "ans"]) + ") and their own descendants, including grandchildren such as " + named("jpeg-xl").name + ". Almost the whole tree lights up: Huffman is everywhere.") },
        { do: L("再选" + j2k + "。", "Now pick " + j2k + "."),
          set: { target: ".hist-pick", value: "jpeg-2000" },
          see: L("四条蓝线直接连到它的圆点，来自两条色带：变换编码（" + list(["jpeg", "ezw", "lifting"]) + "）和熵编码（" + named("arithmetic").name +
              "）。蓝线继续向左，连到它们自己的祖先，一直到 Shannon。向右只有一条绿色虚线，连到最下面一条色带里的 " + named("iwave").name + "。",
            "Four blue lines arrive at its dot from two bands: transform coding (" + list(["jpeg", "ezw", "lifting"]) + ") and entropy coding (" + named("arithmetic").name +
              "). The blue keeps going left to their own ancestors, all the way back to Shannon. Only one dashed green line runs right, to " + named("iwave").name + " in the bottom band.") },
        tryJump,
        { do: L("切换回“按领域归类”。", "Switch back to “Map by area”."),
          set: { target: '[data-view="map"]', value: "click" },
          see: L("你选的里程碑仍然选中，只是换成了卡片：直接的父母和孩子有彩色边框，深色框里的文字不变。",
            "Your pick stays selected, shown as cards: its direct parents and children get coloured outlines, and the words in the dark box stay the same.") }
      ],
      reassure: L("不需要看懂每一条线，也不需要记住这棵树。读到某个方法提起更早的想法时，回来看看它在哪里就好。",
        "You don't need to follow every line or memorize the tree. Come back whenever a page mentions an older idea and you want to see where it fits.")
    });
  }
  return guide({
    shows: L("每张卡片是一个里程碑，按领域排好。选中一张，就能看到它的“家族”：它借用了哪些更早的想法，又有哪些后来的方法借用了它。",
      "Each card is one milestone, sorted by area. Pick one to see its family: which earlier ideas it borrowed, and which later methods borrowed from it."),
    tries: [
      { do: L("在下面的菜单里选" + huffman + "（也可以把鼠标移到它的卡片上；手机上点一下卡片）。",
          "Pick " + huffman + " in the menu below (or hover over its card; on a phone, tap the card)."),
        set: { target: ".hist-pick", value: "huffman" },
        see: L("“" + named("shannon").name + "”出现蓝色边框：Huffman 建立在它之上。五张更晚的卡片出现绿色边框（" + list(["arithmetic", "fax", "jpeg", "png", "ans"]) +
            "）：它们都借用了 Huffman。宽屏上还有箭头把它们连起来。再往后的“孙辈”半透明，无关的卡片几乎看不见。底部的深色框用文字列出同样的关系。",
          "“" + named("shannon").name + "” gets a blue outline: Huffman built on it. Five later cards get green outlines (" + list(["arithmetic", "fax", "jpeg", "png", "ans"]) +
            "): they borrowed from Huffman. On wide screens, arrows join them too. Later “grandchildren” stay half-faded and unrelated cards almost disappear. The dark box at the bottom says the same thing in words.") },
      { do: L("再选" + j2k + "。", "Now pick " + j2k + "."),
        set: { target: ".hist-pick", value: "jpeg-2000" },
        see: L("它有四个“父母”，来自两个领域：变换编码里的" + list(["jpeg", "ezw", "lifting"]) + "，以及熵编码里的" + named("arithmetic").name +
            "。其中两张卡片在很靠上的地方，不用往上翻：底部深色框已经把四个都列出来了。一个真实的编码器，通常是几块更早的积木拼起来的。",
          "It has four parents from two areas: " + list(["jpeg", "ezw", "lifting"]) + " from transform coding, and " + named("arithmetic").name +
            " from entropy coding. Two of those cards are far above; you don't need to scroll, because the dark box at the bottom lists all four. A real codec is usually several older building blocks put together.") },
      tryJump,
      { do: L("切换到“时间上的家族树”。", "Switch to “Family tree over time”."),
        set: { target: '[data-view="lineage"]', value: "click" },
        see: L("你选的里程碑仍然选中，变成了一个圆点。现在整条家族线都亮起来：蓝色实线一路向左（更早）连到所有祖先，绿色虚线向右（更晚）连到所有后代。上面的说明也换成了这张图的玩法。",
          "Your pick stays selected, now as a dot. The whole line lights up: solid blue lines run left (earlier) through all its ancestors, dashed green lines run right (later) to all its descendants. This guide also switches to that picture.") }
    ],
    reassure: L("不需要记住这棵树。读到某个方法提起更早的想法时，回来看看它在哪里就好。",
      "You don't need to memorize the tree. Come back whenever a page mentions an older idea and you want to see where it fits.")
  });
}

function historyPicker() {
  const options = historyAreas.map(area => '<optgroup label="' + esc(pick(area.name)) + '">' +
    chapters.filter(c => historyPlacement[c.id]?.branch?.startsWith(area.key + ".")).sort((a, b) => a.year - b.year)
      .map(c => '<option value="' + c.id + '"' + (c.id === historyPin ? " selected" : "") + ">" + c.year + " · " + esc(named(c.id).name) + "</option>").join("") +
    "</optgroup>").join("");
  return '<label class="hist-pick-label">' + L("显示这个里程碑的家族：", "Show the family of: ") +
    '<select class="hist-pick"><option value="">' + L("（选一个里程碑）", "(choose a milestone)") + "</option>" + options + "</select></label>";
}

function historyLegend() {
  return historyView === "map"
    ? legend([
      ['<i class="lg-self"></i>', L("选中的里程碑", "the one you picked")],
      ['<i class="lg-up"></i>', L("蓝色边框：它借用的（更早）", "blue outline: what it built on (earlier)")],
      ['<i class="lg-down"></i>', L("绿色边框：借用它的（更晚）", "green outline: what built on it (later)")],
      ['<i class="lg-far"></i>', L("半透明：更远的亲戚（如祖辈）；几乎看不见：无关", "half-faded: more distant relatives; almost hidden: unrelated")]
    ].concat(narrowScreen() ? [] : [["<span></span>", L("箭头把它们连起来（实线 = 借用了，虚线 = 被借用于）", "arrows join them (solid = built on, dashed = led to)")]]))
    : legend([
      ['<i class="lg-dot"></i>', L("圆点颜色 = 它所属的领域（和背后色带相同）", "dot color = its area (same as the band behind it)")],
      ['<i class="lg-line-up"></i>', L("蓝色实线：全部祖先", "solid blue line: all its ancestors")],
      ['<i class="lg-line-down"></i>', L("绿色虚线：全部后代", "dashed green line: all its descendants")],
      ["<span></span>", noHover()
        ? L("点一下圆点，底部深色框会写出它的全名。", "Tap a dot to see its full name in the dark box below.")
        : L("鼠标移到圆点上，底部深色框会写出它的全名。", "Hover a dot to see its full name in the dark box below.")],
      ["<span></span>", L("横轴是年份，但不均匀：1985 年以前被压缩，2012 年以后被拉宽。",
        "Left to right is the year, but not evenly: before 1985 is squeezed, after 2012 is stretched.") +
        (narrowScreen() ? L("可以左右滑动这张图。小贴士：用上面的菜单选里程碑最容易。", " Swipe the picture sideways. Tip: the menu above is the easiest way to pick a milestone.") : "")]
    ]);
}

function historySectionMarkup() {
  return `
    <div class="timeline-head">
      <h2 class="section-heading" id="timeline-title">${L("历史图谱", "History map")}</h2>
      <div class="seg view-switch" role="group" aria-label="${L("视图", "View")}">
        <button type="button" data-view="map" aria-pressed="${historyView === "map"}">${L("按领域归类", "Map by area")}</button>
        <button type="button" data-view="lineage" aria-pressed="${historyView === "lineage"}">${L("时间上的家族树", "Family tree over time")}</button>
      </div>
    </div>
    <p class="section-lead">${L(
      `${chapters.length} 个里程碑分在 ${historyAreas.length} 个领域里。每张卡片都通向一页讲解。两种视图显示的是同一份家族关系：一种按领域排，一种按时间排。`,
      `${chapters.length} milestones, sorted into ${historyAreas.length} areas. Every card leads to a page that explains it. Both views show the same family links: one sorted by area, one by time.`)}</p>
    <div data-history-guide>${historyGuide()}</div>
    <div class="hist-tools">${historyPicker()}<div data-history-legend></div></div>
    <div data-history-view></div>`;
}

function mountHistory(root) {
  const holder = root.querySelector("[data-history-view]");
  const legendHolder = root.querySelector("[data-history-legend]");
  const guideHolder = root.querySelector("[data-history-guide]");
  const picker = root.querySelector(".hist-pick");
  const draw = () => {
    root.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === historyView)));
    // Rebuild the guide for this view, keeping it open or closed as the learner left it.
    const wasOpen = guideHolder.querySelector(".guide")?.open ?? true;
    guideHolder.innerHTML = historyGuide();
    guideHolder.querySelector(".guide").open = wasOpen;
    legendHolder.innerHTML = historyLegend();
    holder.innerHTML = historyView === "map" ? areaMapMarkup() : lineageMarkup();
    activeFamily = historyView === "map" ? mountAreaMap(holder, picker) : mountLineage(holder, picker);
  };
  root.querySelector(".view-switch").addEventListener("click", event => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    historyView = button.dataset.view;
    draw();
  });
  picker.addEventListener("change", () => activeFamily?.pin(picker.value, true));
  draw();
  // Arriving from "See it in the family tree": scroll on to the picked dot (after the page's own jump to the section).
  if (historyRevealOnMount && historyPin) setTimeout(() => activeFamily?.pin(historyPin, true), 0);
  historyRevealOnMount = false;
  let wasNarrow = narrowScreen();
  window.addEventListener("resize", () => {
    if (!legendHolder.isConnected || narrowScreen() === wasNarrow) return;
    wasNarrow = narrowScreen();
    legendHolder.innerHTML = historyLegend();
  });
}

window.addEventListener("resize", () => activeFamily?.refresh());

// Scroll a picked milestone into view. Smooth scrolling is skipped by some browsers,
// so check a moment later and jump there directly if it is still off screen.
function revealNode(node, options) {
  if (!node) return;
  node.scrollIntoView({ ...options, behavior: "smooth" });
  setTimeout(() => {
    if (!node.isConnected) return;
    const r = node.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight - 120) node.scrollIntoView({ ...options, behavior: "auto" });
  }, 450);
}

// The words in the dark box: direct family as buttons (to walk the tree), and a link to the page.
// It can be shrunk to one line, so it does not hide the bottom of the picture.
function familyPanel(id, { pinned, touch, lineage }) {
  const title = '<strong>' + named(id).name + ' <time>' + chapterById(id).year + "</time>" +
    '<button type="button" class="fam-size" aria-expanded="' + !familyBoxSmall + '">' +
    (familyBoxSmall ? L("▴ 展开", "▴ show") : L("▾ 收起", "▾ hide")) + "</button></strong>";
  if (familyBoxSmall) return title;
  const parents = byYear(parentsOf(id)), children = byYear(childrenOf(id));
  const list = items => items.map(p => '<button type="button" class="fam-jump" data-id="' + p.id + '">' + named(p.id).name + "</button>").join(" ");
  const { up, down } = lineageOf(id);
  return title +
    '<span class="fam-row"><em class="fam-up">' + L("借用了", "Built on") + "</em> " +
      (parents.length ? list(parents) : L("无：这是起点，不依赖更早的里程碑", "nothing: a starting point, it builds on no earlier milestone")) + "</span>" +
    '<span class="fam-row"><em class="fam-down">' + L("被借用于", "Led to") + "</em> " +
      (children.length ? list(children) : L("还没有：本图谱里没有更晚的里程碑建立在它之上", "nothing yet: no later milestone here builds on it")) + "</span>" +
    (lineage && (up.size > parents.length || down.size > children.length)
      ? '<span class="fam-note">' + L("图上亮起的是整条家族线：" + up.size + " 个祖先、" + down.size + " 个后代（不只是直接的父母和孩子）。",
        "The picture lights up the whole line: " + up.size + (up.size === 1 ? " ancestor" : " ancestors") + " and " + down.size +
          (down.size === 1 ? " descendant" : " descendants") + ", not only the direct ones listed here.") + "</span>" : "") +
    '<span class="fam-actions"><a class="fam-open" href="' + methodLink(id) + '">' + L("打开它的页面 →", "Open its page →") + "</a>" +
      (pinned && touch ? "<small>" + (lineage ? L("（或再点一次这个圆点）", "(or tap the dot again)") : L("（或再点一次这张卡片）", "(or tap the card again)")) + "</small>" : "") +
      (pinned ? '<button type="button" class="fam-clear">' + L("取消选中", "Clear") + "</button>" : "") + "</span>";
}

const byYear = items => [...items].sort((a, b) => chapterById(a.id).year - chapterById(b.id).year);

// Shared behaviour of both views. Hover or keyboard focus previews a family; the menu, a tap
// (touch screens have no hover) or a name in the dark box pins it. A second tap opens the page.
function wireFamily({ holder, picker, nodeSelector, inspector, paint, unpaint, reveal, idle, lineage }) {
  let pointer = "mouse", timer = 0;
  const exists = id => id && holder.querySelector(nodeSelector + '[data-id="' + id + '"]');
  let current = null; // the milestone the dark box describes right now
  const render = id => {
    current = id;
    if (!exists(id)) {
      unpaint();
      inspector.innerHTML = "<span>" + idle + "</span>";
      return;
    }
    paint(id);
    inspector.innerHTML = familyPanel(id, { pinned: id === historyPin, touch: pointer === "touch" || noHover(), lineage });
  };
  const settle = () => render(historyPin);
  const pin = (id, show) => {
    historyPin = exists(id) ? id : null;
    picker.value = historyPin ?? "";
    settle();
    if (show && historyPin) setTimeout(() => reveal(historyPin), 60);
  };

  holder.addEventListener("pointerdown", event => { pointer = event.pointerType || "mouse"; });
  holder.addEventListener("keydown", event => {
    pointer = "key";
    if (event.key === "Escape" && historyPin) pin(null);
  });
  holder.addEventListener("mouseover", event => {
    const node = event.target.closest(nodeSelector);
    clearTimeout(timer);
    // A short pause, so sweeping the mouse across cards on the way to the dark box does not change it.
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
    const jump = event.target.closest(".fam-jump");
    if (jump) pin(jump.dataset.id, true);
    if (event.target.closest(".fam-clear")) pin(null);
  });
  settle();
  return { pin, refresh: settle };
}

/* ---------- View 1: the area map ---------- */

function areaMapMarkup() {
  const byBranch = path => chapters.filter(c => historyPlacement[c.id]?.branch === path).sort((a, b) => a.year - b.year);
  return `
    <div class="hmap">
      <div class="hmap-root"><strong>${L("图像压缩", "Image compression")}</strong>
        <span>${L("五个领域可以组合：例如 JPEG = 变换编码 + 熵编码。", "The areas combine: JPEG, for example, is transform coding plus entropy coding.")}</span></div>
      ${historyAreas.map(area => `
        <section class="hmap-area" data-track="${area.track}">
          <header class="hmap-area-head">
            <h3>${pick(area.name)}</h3>
            <p>${pick(area.gist)}</p>
            <p class="hmap-learn">${L("学习：", "Learn: ")}${area.modules.map(id => moduleById(id))
              .filter(Boolean).map(m => '<a href="#learn/' + m.id + '">' + pick(m.title) + "</a>").join(L("、", ", "))}</p>
          </header>
          <div class="hmap-branches">
            ${area.branches.map(branch => `
              <div class="hmap-branch">
                <div class="hmap-branch-head"><strong>${pick(branch.name)}</strong><span>${pick(branch.gist)}</span></div>
                <ol class="hmap-leaves">
                  ${byBranch(area.key + "." + branch.key).map(c => {
                    const item = named(c.id);
                    return `<li><a class="hmap-node" data-id="${c.id}" href="${methodLink(c.id)}">
                      <time>${c.year}</time><b>${item.name}</b><span>${hookOf(c.id)}</span></a></li>`;
                  }).join("")}
                </ol>
              </div>`).join("")}
          </div>
        </section>`).join("")}
      <svg class="hmap-links" aria-hidden="true"></svg>
      <aside class="hmap-inspector" aria-live="polite"></aside>
    </div>`;
}

function mountAreaMap(holder, picker) {
  const map = holder.querySelector(".hmap");
  const svg = map.querySelector(".hmap-links");
  const nodeFor = id => map.querySelector('.hmap-node[data-id="' + id + '"]');
  const unpaint = () => {
    map.classList.remove("focus");
    map.querySelectorAll(".hmap-node").forEach(n => n.classList.remove("self", "up", "down", "far"));
    svg.innerHTML = "";
  };
  const paint = id => {
    unpaint();
    const { up, down } = lineageOf(id);
    map.classList.add("focus");
    nodeFor(id).classList.add("self");
    // Direct parents and children are outlined; more distant relatives stay half visible.
    [...up, ...down].forEach(x => nodeFor(x)?.classList.add("far"));
    parentsOf(id).forEach(p => nodeFor(p.id)?.classList.replace("far", "up"));
    childrenOf(id).forEach(c => nodeFor(c.id)?.classList.replace("far", "down"));

    // Draw curves for direct links only (parents -> node -> children).
    const box = map.getBoundingClientRect();
    svg.setAttribute("width", box.width);
    svg.setAttribute("height", box.height);
    const curve = (fromId, toId, cls) => {
      const a = nodeFor(fromId), b = nodeFor(toId);
      if (!a || !b) return "";
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      const mid = r => r.top + r.height / 2 - box.top;
      let d;
      if (ra.right <= rb.left || rb.right <= ra.left) {
        // Side by side: leave from the facing edges.
        const forward = ra.right <= rb.left;
        const p = { x: (forward ? ra.right : ra.left) - box.left, y: mid(ra) };
        const q = { x: (forward ? rb.left : rb.right) - box.left - (forward ? 6 : -6), y: mid(rb) };
        const bend = Math.max(30, Math.abs(q.x - p.x) * 0.4);
        const dx = forward ? bend : -bend;
        d = "M" + p.x + " " + p.y + " C" + (p.x + dx) + " " + p.y + " " + (q.x - dx) + " " + q.y + " " + q.x + " " + q.y;
      } else {
        // Stacked: loop around the right-hand side so the line never crosses card text.
        const x = Math.max(ra.right, rb.right) - box.left;
        const p = { x: ra.right - box.left, y: mid(ra) };
        const q = { x: rb.right - box.left + 6, y: mid(rb) };
        const bulge = 26 + Math.min(60, Math.abs(q.y - p.y) * 0.12);
        d = "M" + p.x + " " + p.y + " C" + (x + bulge) + " " + p.y + " " + (x + bulge) + " " + q.y + " " + q.x + " " + q.y;
      }
      return '<path class="' + cls + '" d="' + d + '" marker-end="url(#hmap-head-' + cls + ')"/>';
    };
    const defs = ["link-up", "link-down"].map(cls => '<marker id="hmap-head-' + cls + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path class="' + cls + '-head" d="M0 0 L10 5 L0 10 z"/></marker>').join("");
    svg.innerHTML = "<defs>" + defs + "</defs>" + parentsOf(id).map(p => curve(p.id, id, "link-up")).join("") +
      childrenOf(id).map(c => curve(id, c.id, "link-down")).join("");
  };
  return wireFamily({
    holder, picker, nodeSelector: ".hmap-node", inspector: map.querySelector(".hmap-inspector"), paint, unpaint,
    reveal: id => revealNode(nodeFor(id), { block: "center" }),
    idle: L("在上面的菜单里选一个里程碑，或把鼠标移到一张卡片上（手机上：点一下卡片）。",
      "Pick a milestone in the menu above, or hover over a card (on a phone: tap a card).")
  });
}

/* ---------- View 2: the family tree over time ---------- */

// Piecewise time scale: early decades are compressed; the busy 2012–2026 period gets the most room.
function yearX(year, left, width) {
  const stops = [[1945, 0], [1985, 0.14], [2012, 0.56], [2026, 1]];
  for (let i = 1; i < stops.length; i++) {
    const [y0, f0] = stops[i - 1], [y1, f1] = stops[i];
    if (year <= y1) return left + (f0 + (Math.max(year, y0) - y0) / (y1 - y0) * (f1 - f0)) * width;
  }
  return left + width;
}

// Dot labels: short forms of the card names, so a dot and its card are easy to match.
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

function lineageMarkup() {
  const rows = historyAreas.flatMap(area => area.branches.map(branch => ({ area, branch, path: area.key + "." + branch.key })));
  const rowH = 50, top = 40, left = 175, width = 1000, right = 150;
  const height = top + rows.length * rowH + 16;
  const pos = {};
  rows.forEach((row, r) => {
    chapters.filter(c => historyPlacement[c.id]?.branch === row.path).sort((a, b) => a.year - b.year).forEach((c, i) => {
      pos[c.id] = { x: yearX(c.year, left, width), y: top + r * rowH + rowH / 2, above: i % 2 === 0, track: row.area.track };
    });
  });

  const bands = historyAreas.map(area => {
    const first = rows.findIndex(r => r.area === area);
    const count = rows.filter(r => r.area === area).length;
    return '<g data-track="' + area.track + '"><rect class="lin-band" x="0" y="' + (top + first * rowH) + '" width="' + (left + width + right) + '" height="' + (count * rowH) + '"/></g>';
  }).join("");
  // Area and row names sit in their own group, which slides along when the picture is swiped sideways.
  const areaNames = historyAreas.map(area => {
    const first = rows.findIndex(r => r.area === area);
    return '<text class="lin-area" data-track="' + area.track + '" x="10" y="' + (top + first * rowH + 16) + '">' + esc(pick(area.name)) + "</text>";
  }).join("");
  const rowLabels = rows.map((row, r) => '<text class="lin-branch" x="10" y="' + (top + r * rowH + rowH / 2 + 13) + '">' + esc(pick(row.branch.name)) + "</text>").join("");
  const ticks = [1950, 1970, 1990, 2000, 2010, 2015, 2020, 2025].map(year => {
    const x = yearX(year, left, width);
    return '<line class="lin-tick" x1="' + x + '" x2="' + x + '" y1="' + (top - 8) + '" y2="' + (height - 6) + '"/><text class="lin-year" x="' + x + '" y="' + (top - 14) + '">' + year + "</text>";
  }).join("");
  const edges = chapters.flatMap(c => parentsOf(c.id).map(p => [p.id, c.id])).filter(([a, b]) => pos[a] && pos[b]).map(([a, b]) => {
    const p = pos[a], q = pos[b];
    const mx = (p.x + q.x) / 2;
    return '<path class="lin-edge" data-from="' + a + '" data-to="' + b + '" d="M' + p.x + " " + p.y + " C" + mx + " " + p.y + " " + mx + " " + q.y + " " + q.x + " " + q.y + '"/>';
  }).join("");
  const nodes = Object.entries(pos).map(([id, p]) => {
    const item = named(id);
    const short = treeLabel(id);
    const label = esc(short.length > 26 ? short.slice(0, 25) + "…" : short);
    return '<a href="' + methodLink(id) + '" class="lin-node" data-id="' + id + '" data-track="' + p.track + '" aria-label="' + esc(item.name + " · " + chapterById(id).year) + '">' +
      '<circle class="lin-hit" cx="' + p.x + '" cy="' + p.y + '" r="19"/>' +
      '<circle class="lin-dot" cx="' + p.x + '" cy="' + p.y + '" r="7"/>' +
      '<text x="' + p.x + '" y="' + (p.above ? p.y - 12 : p.y + 23) + '">' + label + "</text>" +
      "<title>" + esc(item.name + " · " + chapterById(id).year) + "</title></a>";
  }).join("");
  return `<div class="lineage-wrap"><svg class="lineage" viewBox="0 0 ${left + width + right} ${height}" role="img"
      aria-label="${L("里程碑家族树", "Family tree of milestones")}">${bands}${ticks}<g class="lin-labels">${areaNames}${rowLabels}<text class="lin-axis" x="10" y="${top - 14}">${L("年份 →", "Year →")}</text></g>${edges}${nodes}</svg></div>
    <div class="lineage-inspector" aria-live="polite"></div>`;
}

function mountLineage(holder, picker) {
  const svg = holder.querySelector(".lineage");
  const nodeFor = id => svg.querySelector('.lin-node[data-id="' + id + '"]');
  const unpaint = () => {
    svg.classList.remove("focus");
    svg.querySelectorAll(".self,.up,.down").forEach(el => el.classList.remove("self", "up", "down"));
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
    holder, picker, nodeSelector: ".lin-node", inspector: holder.querySelector(".lineage-inspector"), paint, unpaint, lineage: true,
    reveal: id => revealNode(nodeFor(id), { block: "center", inline: "center" }),
    idle: L("在上面的菜单里选一个里程碑，或把鼠标移到一个圆点上（手机上：点一下圆点）。",
      "Pick a milestone in the menu above, or hover over a dot (on a phone: tap a dot).")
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
    historyView = "lineage";
    historyPin = chapter.id;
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
      <p class="lead">${entry ? say(entry.hook) : item.lead}</p>
      ${family}
      ${rich}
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
  if (demo) siteLab(main.querySelector("[data-lab]"), item.lab);
}
