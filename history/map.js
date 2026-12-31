"use strict";

/*
 * The map on the home page: milestones grow outward from the most borrowed-from one.
 *   nearer the center, bigger dot = more later milestones build on it directly
 *   darker dot = older; hue = its area; sector = its dimension and group (historyDimensions)
 * views.js adds the filter buttons, the hover and click behavior, and the dark box.
 */

let mapFilter = "all"; // "all" or a key of historyDimensions

const mapGroups = historyDimensions.flatMap(d => d.groups.map(g => ({ ...g, dimension: d })));
const mapGroupOf = id => mapGroups.find(g => g.ids?.includes(id)) ??
  mapGroups.find(g => g.area && (historyPlacement[id].branch + ".").startsWith(g.area + "."));
const dimensionOf = id => mapGroupOf(id).dimension;

// A filtered map keeps the outside milestones its own ones build on, so no link is lost.
const mapOwn = id => mapFilter === "all" || dimensionOf(id).key === mapFilter;
const mapShows = id => mapOwn(id) || childrenOf(id).some(c => mapOwn(c.id));

// Where a year falls between the oldest (0) and the newest (1); recent years get more of the range.
const yearShare = year => yearX(year, 0, 1);

// The one parent a milestone "grows from": its nearest relative by group, then area, then dimension, then year.
function mainParent(id) {
  const near = p => (mapGroupOf(p) === mapGroupOf(id) ? 4 : 0) + (areaOf(p).area === areaOf(id).area ? 2 : 0) + (dimensionOf(p) === dimensionOf(id) ? 1 : 0);
  return parentsOf(id).map(p => p.id).filter(mapShows)
    .sort((a, b) => near(b) - near(a) || chapterById(b).year - chapterById(a).year)[0];
}

// Positions: a target from importance and group, then boxes (dot + label) push each other apart.
function layoutMap(W, H) {
  const ids = chapters.map(c => c.id).filter(mapShows);
  const weight = Object.fromEntries(ids.map(id => [id, childrenOf(id).length]));
  const hub = ids.reduce((a, b) => weight[b] > weight[a] ? b : a);
  const cx = W / 2, cy = H / 2, rx = W / 2 - 62, ry = H / 2 - 44;
  const at = (angle, r) => ({ x: cx + Math.cos(angle) * r * rx, y: cy + Math.sin(angle) * r * ry });

  // Sectors (angles run clockwise from the right): each dimension, and each group in it, gets room for its number of milestones.
  const dims = historyDimensions.filter(d => mapFilter === "all" || d.key === mapFilter);
  const groups = mapGroups.filter(g => dims.includes(g.dimension)).map(g => ({ ...g, own: ids.filter(id => mapGroupOf(id) === mapGroups.find(m => m.ids ? m.ids === g.ids : m.area === g.area) && id !== hub) }));
  const share = g => (g.own.length + 1) ** 0.85;
  const sum = groups.reduce((s, g) => s + share(g), 0);
  let angle = mapFilter === "all" ? Math.PI * 0.43 : -Math.PI * 0.75;
  for (const g of groups) {
    g.from = angle;
    angle += share(g) / sum * 2 * Math.PI;
    g.to = angle;
  }

  const boxes = [];
  const addBox = (id, a, r, sector) => {
    const dot = 5 + 2.5 * Math.sqrt(weight[id]), size = id === hub ? 16 : 12.5;
    const label = treeLabel(id), w = textWidth(label, size, 650) + 10;
    const { x, y } = at(a, r);
    boxes.push({ id, label, dot, size, sector, hub: id === hub, x, y, tx: x, ty: y, hw: Math.max(w / 2, dot + 3), up: dot + 3, down: dot + size + 5 });
  };
  addBox(hub, 0, 0);
  for (const g of groups) {
    // Families stay side by side: list each root, then what grows from it.
    const order = [];
    const visit = id => { if (g.own.includes(id) && !order.includes(id)) { order.push(id); g.own.filter(c => mainParent(c) === id).forEach(visit); } };
    g.own.filter(id => !g.own.includes(mainParent(id))).forEach(visit);
    order.forEach((id, n) => {
      const a = g.from + (n + 0.5) / order.length * (g.to - g.from);
      const r = weight[id] ? 1.02 - Math.sqrt(weight[id] / 14) * 0.92 : [0.94, 0.66, 0.8][n % 3];
      addBox(id, a, Math.max(0.2, Math.min(0.96, r)), g);
    });
    // The group's name sits at the rim and does not move.
    const mid = (g.from + g.to) / 2, spot = at(mid, 0.985), text = pick((g.area ? branchAt(g.area) : g).name);
    g.box = { fixed: true, group: g, label: text, x: spot.x, y: spot.y, hw: textWidth(text, 13.5, 750) / 2 + 8, up: 13, down: 13 };
    g.box.x = Math.max(g.box.hw + 4, Math.min(W - g.box.hw - 4, g.box.x));
    // Two names at the narrow top or bottom may collide: the later one moves toward the center.
    for (const b of boxes) if (b.fixed && Math.abs(b.x - g.box.x) < b.hw + g.box.hw + 4 && Math.abs(b.y - g.box.y) < 28) g.box.y = b.y + (spot.y < cy ? 28 : -28);
    boxes.push(g.box);
  }
  // Outside milestones in a filtered map: near the center, on the side of what builds on them.
  ids.filter(id => id !== hub && !mapOwn(id)).forEach(id => {
    const kids = boxes.filter(b => b.id && parentsOf(b.id).some(p => p.id === id));
    const a = Math.atan2(kids.reduce((s, b) => s + (b.y - cy) / ry, 0), kids.reduce((s, b) => s + (b.x - cx) / rx, 0));
    addBox(id, a, 0.36);
  });

  const ROUNDS = 900;
  for (let round = 0; round < ROUNDS; round++) {
    const pull = 0.06 * (1 - round / ROUNDS);
    for (const b of boxes) if (!b.fixed && !b.hub) { b.x += (b.tx - b.x) * pull; b.y += (b.ty - b.y) * pull; }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const ox = a.hw + b.hw - Math.abs(a.x - b.x);
      const oy = a.y < b.y ? a.y + a.down - (b.y - b.up) : b.y + b.down - (a.y - a.up);
      if (ox <= 0 || oy <= 0) continue;
      const still = [a, b].map(n => n.fixed || n.hub);
      if (still[0] && still[1]) continue;
      const step = Math.min(ox, oy) * (still[0] || still[1] ? 1 : 0.35);
      const axis = ox < oy ? "x" : "y", sign = a[axis] < b[axis] ? -1 : 1;
      if (!still[0]) a[axis] += sign * step;
      if (!still[1]) b[axis] -= sign * step;
    }
    for (const b of boxes) {
      if (b.fixed || b.hub) continue;
      // Stay inside the ellipse and, away from the crowded center, inside the group's own sector.
      const dx = (b.x - cx) / rx, dy = (b.y - cy) / ry, r = Math.hypot(dx, dy);
      if (b.sector && r > 0.15 && round < ROUNDS - 80) { // the last rounds only clear overlaps
        const mid = (b.sector.from + b.sector.to) / 2, half = (b.sector.to - b.sector.from) / 2;
        const off = Math.atan2(Math.sin(Math.atan2(dy, dx) - mid), Math.cos(Math.atan2(dy, dx) - mid));
        const edge = Math.max(0, half - 0.03 / r);
        const spot = at(mid + Math.max(-edge, Math.min(edge, off)), Math.min(r, 1));
        b.x = spot.x;
        b.y = spot.y;
      }
      b.x = Math.max(b.hw + 2, Math.min(W - b.hw - 2, b.x));
      b.y = Math.max(b.up + 4, Math.min(H - b.down - 2, b.y));
    }
  }
  return { cx, cy, rx, ry, at, dims, groups, nodes: boxes.filter(b => b.id) };
}

function mapMarkup() {
  const all = mapFilter === "all", narrow = narrowScreen();
  const W = narrow ? (all ? 900 : 620) : all ? 1240 : 1060, H = narrow ? (all ? 1480 : 1000) : all ? 1220 : 840;
  const { cx, cy, rx, ry, at, dims, groups, nodes } = layoutMap(W, H);
  const pos = Object.fromEntries(nodes.map(n => [n.id, n]));
  const n1 = v => v.toFixed(1);

  const sectors = groups.map(g => {
    const p = at(g.from, 1.07), q = at(g.to, 1.07), track = g.track ?? areaOf(g.own[0]).area.track;
    return '<path class="map-sector" data-track="' + track + '" d="M' + cx + " " + cy + " L" + n1(p.x) + " " + n1(p.y) +
      " A" + n1(rx * 1.07) + " " + n1(ry * 1.07) + " 0 " + (g.to - g.from > Math.PI ? 1 : 0) + " 1 " + n1(q.x) + " " + n1(q.y) + ' Z"/>';
  }).join("");
  // White gaps part the dimensions, and each one's name stands in a corner beside its sectors.
  const gaps = dims.length > 1 ? dims.map(d => {
    const p = at(groups.find(g => g.dimension === d).from, 1.09);
    return '<line class="map-gap" x1="' + cx + '" y1="' + cy + '" x2="' + n1(p.x) + '" y2="' + n1(p.y) + '"/>';
  }).join("") : "";
  const corners = { image: [14, 26, "start"], remote: [W - 14, 26, "end"], compute: [W - 14, H - 14, "end"] };
  const titles = dims.map(d => {
    const [x, y, anchor] = all ? corners[d.key] : corners.image;
    return '<g class="lin-topic" data-topic="' + d.key + '" role="button" tabindex="0"><text class="map-title" x="' + x + '" y="' + y + '" text-anchor="' + anchor + '">' + esc(pick(d.name)) + "</text></g>";
  }).join("");
  const names = groups.map(g => '<g class="lin-topic" data-track="' + (g.track ?? areaOf(g.own[0]).area.track) + '" data-topic="' + (g.area ?? g.key) + '" role="button" tabindex="0">' +
    '<rect class="map-name" x="' + n1(g.box.x - g.box.hw) + '" y="' + n1(g.box.y - 11) + '" width="' + n1(g.box.hw * 2) + '" height="22" rx="11"/>' +
    '<text class="lin-area" x="' + n1(g.box.x) + '" y="' + n1(g.box.y + 4.5) + '">' + esc(g.box.label) + "</text></g>").join("");

  const edges = nodes.flatMap(n => parentsOf(n.id).filter(p => pos[p.id]).map(p => {
    const a = pos[p.id], b = n, cross = dimensionOf(p.id) !== dimensionOf(n.id);
    const kind = cross ? " cross" : mainParent(n.id) === p.id ? " main" : "";
    // Lines bend a little toward the center, so they fan out of it like branches.
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, qx = mx + (cx - mx) * 0.14, qy = my + (cy - my) * 0.14;
    return '<path class="lin-edge' + kind + '" data-track="' + areaOf(n.id).area.track + '" data-from="' + p.id + '" data-to="' + n.id + '" d="M' + n1(a.x) + " " + n1(a.y) + " Q" + n1(qx) + " " + n1(qy) + " " + n1(b.x) + " " + n1(b.y) + '"/>';
  })).join("");
  const dots = nodes.map(n => {
    const year = chapterById(n.id).year, full = esc(named(n.id).name + " · " + year);
    return '<a href="' + methodLink(n.id) + '" class="lin-node' + (n.hub ? " map-hub" : "") + (mapOwn(n.id) ? "" : " map-guest") + '" data-id="' + n.id + '" data-track="' + areaOf(n.id).area.track + '" aria-label="' + full + '">' +
      '<circle class="lin-hit" cx="' + n1(n.x) + '" cy="' + n1(n.y) + '" r="' + n1(Math.max(13, n.dot + 3)) + '"/>' +
      '<circle class="lin-dot" cx="' + n1(n.x) + '" cy="' + n1(n.y) + '" r="' + n1(n.dot) + '" style="--age:' + Math.round(100 - 82 * yearShare(year)) + '%"/>' +
      '<text x="' + n1(n.x) + '" y="' + n1(n.y + n.dot + n.size) + '"">' + esc(n.label) + "</text><title>" + full + "</title></a>";
  }).join("");
  return `<div class="lineage-wrap"><svg class="lineage map" viewBox="0 0 ${W} ${H}" style="min-width:${narrow ? W : 0}px" role="group"
      aria-label="${L("里程碑图谱：从中心向外生长", "Map of milestones, growing out from the center")}">${sectors}${gaps}${edges}${titles}${names}${dots}</svg></div>
    <div class="lineage-inspector" aria-live="polite"></div>`;
}
