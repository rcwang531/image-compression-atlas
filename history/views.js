"use strict";

/* The history section: an area map, a family tree over time, and milestone pages. */

let historyView = "map";

const chapterById = id => chapters.find(c => c.id === id);
const named = id => chapterForLanguage(chapterById(id));
const hookOf = id => historyEntries[id] ? say(historyEntries[id].hook) : named(id).lead;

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
      "30 个里程碑分在 5 个领域里。把鼠标移到一个方法上（或用 Tab 键聚焦），可以看到它继承了谁、又影响了谁。点击进入详细介绍。",
      "30 milestones, sorted into 5 areas. Hover over a method (or focus it with Tab) to see what it built on and what it led to. Click to open its page.")}</p>
    <div data-history-view></div>`;
}

function mountHistory(root) {
  const holder = root.querySelector("[data-history-view]");
  const draw = () => {
    root.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === historyView)));
    holder.innerHTML = historyView === "map" ? areaMapMarkup() : lineageMarkup();
    if (historyView === "map") mountAreaMap(holder);
    else mountLineage(holder);
  };
  root.querySelector(".view-switch").addEventListener("click", event => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    historyView = button.dataset.view;
    draw();
  });
  draw();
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
                    return `<li><a class="hmap-node" data-id="${c.id}" href="#method/${c.id}">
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

function familyText(id) {
  const parents = parentsOf(id), children = childrenOf(id);
  const list = items => items.map(p => "<b>" + named(p.id).name + "</b>").join(L("、", ", "));
  return '<strong>' + named(id).name + ' <time>' + chapterById(id).year + "</time></strong>" +
    "<span>" + (parents.length ? L("继承自 ", "Builds on ") + list(parents) : L("起点：不依赖更早的里程碑", "A starting point: builds on no earlier milestone")) + "</span>" +
    "<span>" + (children.length ? L("影响了 ", "Led to ") + list(children) : L("尚无后续里程碑", "No later milestone builds on it here")) + "</span>";
}

function mountAreaMap(holder) {
  const map = holder.querySelector(".hmap");
  const svg = map.querySelector(".hmap-links");
  const inspector = map.querySelector(".hmap-inspector");
  const idle = L("把鼠标移到一个方法上，查看它的家族关系。", "Hover over a method to see its family.");
  inspector.innerHTML = "<span>" + idle + "</span>";

  const nodeFor = id => map.querySelector('.hmap-node[data-id="' + id + '"]');
  const clear = () => {
    map.classList.remove("focus");
    map.querySelectorAll(".hmap-node").forEach(n => n.classList.remove("self", "up", "down", "near"));
    svg.innerHTML = "";
    inspector.innerHTML = "<span>" + idle + "</span>";
  };
  const show = id => {
    clear();
    const { up, down } = lineageOf(id);
    map.classList.add("focus");
    nodeFor(id).classList.add("self");
    up.forEach(x => nodeFor(x)?.classList.add("up"));
    down.forEach(x => nodeFor(x)?.classList.add("down"));
    inspector.innerHTML = familyText(id);

    // Draw curves for direct links only (parents -> node -> children).
    const box = map.getBoundingClientRect();
    svg.setAttribute("width", box.width);
    svg.setAttribute("height", box.height);
    const anchor = (el, side) => {
      const r = el.getBoundingClientRect();
      return { x: (side === "left" ? r.left : side === "right" ? r.right : r.left + r.width / 2) - box.left, y: r.top + r.height / 2 - box.top };
    };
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

  map.addEventListener("mouseover", event => {
    const node = event.target.closest(".hmap-node");
    if (node) show(node.dataset.id);
  });
  map.addEventListener("mouseleave", clear);
  map.addEventListener("focusin", event => {
    const node = event.target.closest(".hmap-node");
    if (node) show(node.dataset.id);
  });
  map.addEventListener("focusout", event => {
    if (!map.contains(event.relatedTarget)) clear();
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

function lineageMarkup() {
  const rows = historyAreas.flatMap(area => area.branches.map(branch => ({ area, branch, path: area.key + "." + branch.key })));
  const rowH = 46, top = 40, left = 170, width = 900, right = 150;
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
    return '<g data-track="' + area.track + '"><rect class="lin-band" x="0" y="' + (top + first * rowH) + '" width="' + (left + width + right) + '" height="' + (count * rowH) + '"/>' +
      '<text class="lin-area" x="10" y="' + (top + first * rowH + 16) + '">' + esc(pick(area.name)) + "</text></g>";
  }).join("");
  const rowLabels = rows.map((row, r) => '<text class="lin-branch" x="10" y="' + (top + r * rowH + rowH / 2 + 12) + '">' + esc(pick(row.branch.name)) + "</text>").join("");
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
    const short = historyEntries[id]?.short ? say(historyEntries[id].short) : item.name;
    const label = esc(short.length > 24 ? short.slice(0, 23) + "…" : short);
    return '<a href="#method/' + id + '" class="lin-node" data-id="' + id + '" data-track="' + p.track + '">' +
      '<circle cx="' + p.x + '" cy="' + p.y + '" r="7"/>' +
      '<text x="' + p.x + '" y="' + (p.above ? p.y - 12 : p.y + 21) + '">' + label + "</text>" +
      "<title>" + esc(item.name + " · " + chapterById(id).year) + "</title></a>";
  }).join("");
  return `<div class="lineage-wrap"><svg class="lineage" viewBox="0 0 ${left + width + right} ${height}" role="img"
      aria-label="${L("里程碑家族树", "Family tree of milestones")}">${bands}${rowLabels}${ticks}${edges}${nodes}</svg></div>
    <p class="lineage-inspector" aria-live="polite"></p>`;
}

function mountLineage(holder) {
  const svg = holder.querySelector(".lineage");
  const inspector = holder.querySelector(".lineage-inspector");
  const idle = L("把鼠标移到一个点上，高亮它的祖先（蓝）和后代（绿）。横轴是年份，但不均匀：1985 年以前被压缩，2012 年以后被拉宽。",
    "Hover over a dot to highlight its ancestors (blue) and descendants (green). The horizontal axis is the year, but not evenly: before 1985 is squeezed and after 2012 is stretched.");
  inspector.innerHTML = idle;
  const clear = () => {
    svg.classList.remove("focus");
    svg.querySelectorAll(".self,.up,.down").forEach(el => el.classList.remove("self", "up", "down"));
    inspector.innerHTML = idle;
  };
  const show = id => {
    clear();
    const { up, down } = lineageOf(id);
    svg.classList.add("focus");
    svg.querySelector('.lin-node[data-id="' + id + '"]').classList.add("self");
    up.forEach(x => svg.querySelector('.lin-node[data-id="' + x + '"]')?.classList.add("up"));
    down.forEach(x => svg.querySelector('.lin-node[data-id="' + x + '"]')?.classList.add("down"));
    svg.querySelectorAll(".lin-edge").forEach(edge => {
      const { from, to } = edge.dataset;
      if ((up.has(from) || from === id) && (up.has(to) || to === id)) edge.classList.add("up");
      if ((down.has(to) || to === id) && (down.has(from) || from === id)) edge.classList.add("down");
    });
    inspector.innerHTML = familyText(id);
  };
  svg.addEventListener("mouseover", event => {
    const node = event.target.closest(".lin-node");
    if (node) show(node.dataset.id);
  });
  svg.addEventListener("mouseleave", clear);
  svg.addEventListener("focusin", event => {
    const node = event.target.closest(".lin-node");
    if (node) show(node.dataset.id);
  });
}

/* ---------- Milestone page ---------- */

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
  const parents = parentsOf(chapter.id), children = childrenOf(chapter.id);
  const famCard = (p, dir) => '<li data-track="' + chapterById(p.id).track + '"><a href="#method/' + p.id + '"><time>' + chapterById(p.id).year + "</time><b>" +
    named(p.id).name + "</b></a>" + (p.how ? "<span>" + say(p.how) + "</span>" : "") + "</li>";
  const family = `
    <section class="family" aria-label="${L("家族关系", "Family")}">
      <div><h3>${L("继承自", "Builds on")}</h3>${parents.length ? '<ul>' + parents.map(p => famCard(p, "up")).join("") + "</ul>"
        : '<p class="muted">' + L("起点：不依赖更早的里程碑。", "A starting point: it builds on no earlier milestone.") + "</p>"}</div>
      <div class="family-self" data-track="${chapter.track}"><time>${chapter.year}</time><b>${item.name}</b></div>
      <div><h3>${L("影响了", "Led to")}</h3>${children.length ? "<ul>" + children.map(c => famCard(c, "down")).join("") + "</ul>"
        : '<p class="muted">' + L("在本图谱里还没有后续。", "Nothing later in this atlas builds on it.") + "</p>"}</div>
    </section>`;
  const section = (title, body) => body ? "<section><h2>" + title + "</h2>" + body + "</section>" : "";
  const pagination = (neighbor, label) => neighbor
    ? '<div><span>' + label + '</span><a class="text-link" href="' + methodLink(neighbor.id) + '">' + neighbor.name + "</a></div>"
    : "<div></div>";

  const rich = entry ? `
      ${section(L("要解决的问题", "The problem"), "<p>" + say(entry.problem) + "</p>")}
      ${section(L("关键想法", "The key idea"), "<p>" + say(entry.idea) + "</p>" +
        (entry.figure ? '<figure class="diagram entry-figure">' + entry.figure() + (entry.caption ? "<figcaption>" + say(entry.caption) + "</figcaption>" : "") + "</figure>" : ""))}
      ${section(L("它怎么工作", "How it works"), entry.how?.length ? '<ol class="how-steps">' + entry.how.map(step => "<li>" + say(step) + "</li>").join("") + "</ol>" : "")}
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
  if (demo) siteLab(main.querySelector("[data-lab]"), item.lab);
}
