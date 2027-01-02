"use strict";

defineTerms({
  "conditional-entropy": {
    zh: ["条件熵", "先知道 C，再看 X 还剩多少不确定性：H(X|C) = Σ_c p(c)·H(X | C=c)，即把 C 的每种取值下 X 的熵按出现比例加权平均。它总是 ≤ H(X)。"],
    en: ["Conditional entropy", "How much uncertainty about X is left once you know C: H(X|C) = Σ_c p(c)·H(X | C=c), the entropy of X within each value of C, averaged by how often that value occurs. It is never above H(X).", "conditional entropy"],
  },
  "information-gain": {
    zh: ["信息增益", "问一个问题 C 之后，X 的熵下降了多少：H(X) − H(X|C)。它就是 X 与 C 的互信息 I(X;C)，单位是比特。"],
    en: ["Information gain", "How much the entropy of X drops after asking a question C: H(X) − H(X|C). It equals the mutual information I(X;C), in bits.", "information gain"],
  },
  "decision-tree": {
    zh: ["决策树", "一串是/否问题排成的树：每个内部节点问输入的一个问题（如“a < 97？”），按答案往左或往右走，最后落到一个叶子。叶子里存着答案：一个类别、一个数值或一张概率表。"],
    en: ["Decision tree", "Yes/no questions arranged as a tree: each inner node asks one question about the input (such as “a < 97?”), the answer sends you left or right, and you end at a leaf. The leaf stores the answer: a class, a number, or a probability table.", "decision tree"],
  },
  autoencoder: {
    zh: ["自编码器", "一对函数：编码器 E 把输入 x 压成一个短的代码 z = E(x)，解码器 D 从 z 重建 x̂ = D(z)。代码比输入短（“瓶颈”），所以它必须学会保留最重要的信息。"],
    en: ["Autoencoder", "A pair of functions: an encoder E squeezes the input x into a short code z = E(x), and a decoder D rebuilds x̂ = D(z) from it. The code is shorter than the input (the “bottleneck”), so the pair must learn to keep what matters most.", "autoencoder"],
  },
  "vector-quantization": {
    zh: ["矢量量化", "把一组数（一个矢量）整体换成一个码本条目的编号：输入空间被分成 K 个区域，每个区域存一个代表点。编码 = 找所在区域，解码 = 取代表点。"],
    en: ["Vector quantization", "Replacing a whole group of numbers (a vector) by the index of one codebook entry: input space is split into K regions, each with one representative point. Encoding finds the region; decoding returns its representative.", "vector quantization"],
  },
  mdl: {
    zh: ["最小描述长度 (MDL)", "选模型的原则：总比特 = 描述模型本身的比特 + 用模型描述数据的比特，取总和最小的模型。模型越复杂，第二项越小，第一项越大。"],
    en: ["Minimum description length (MDL)", "A rule for choosing models: total bits = bits to describe the model + bits to describe the data with it; pick the model with the smallest total. A more complex model shrinks the second term and grows the first.", "minimum description length (MDL)"],
  },
});

(() => {
  // Pairs of neighboring pixels (a = left, b = right) from a synthetic image row:
  // smooth shading, so b is usually close to a, plus a few pairs that straddle an edge.
  const pairs = (() => {
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const out = [];
    for (let i = 0; i < 80; i++) {
      const a = Math.round(20 + rand() * 215);
      const edge = rand() < 0.12;
      const b = Math.round(edge ? 20 + rand() * 215 : a + (rand() - 0.5) * 14);
      out.push([a, Math.max(0, Math.min(255, b))]);
    }
    return out;
  })();

  const R2 = Math.SQRT1_2;
  // Coordinates the tree is allowed to ask about.
  const spaces = {
    pixel: {
      to: ([a, b]) => [a, b], from: ([a, b]) => [a, b],
      names: [["a（左像素）", "a (left pixel)"], ["b（右像素）", "b (right pixel)"]], short: ["a", "b"],
    },
  };

  const sse = pts => {
    if (!pts.length) return 0;
    const m = [0, 1].map(j => pts.reduce((t, p) => t + p[j], 0) / pts.length);
    return pts.reduce((t, p) => t + (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2, 0);
  };
  const mean = pts => [0, 1].map(j => pts.reduce((t, p) => t + p[j], 0) / pts.length);

  // Greedy tree growth: repeatedly make the single split (leaf, axis, threshold)
  // that removes the most squared error, until there are K leaves.
  function grow(space, K) {
    const pts = pairs.map(spaces[space].to);
    const root = { idx: pts.map((_, i) => i), box: [[-Infinity, Infinity], [-Infinity, Infinity]] };
    const leaves = [root];
    const splits = [];
    while (leaves.length < K) {
      let best = null;
      for (const leaf of leaves) {
        const own = leaf.idx.map(i => pts[i]);
        const base = sse(own);
        for (const axis of [0, 1]) {
          const values = [...new Set(own.map(p => p[axis]))].sort((x, y) => x - y);
          for (let v = 0; v + 1 < values.length; v++) {
            const t = (values[v] + values[v + 1]) / 2;
            const left = own.filter(p => p[axis] < t), right = own.filter(p => p[axis] >= t);
            const gain = base - sse(left) - sse(right);
            if (!best || gain > best.gain + 1e-9) best = { leaf, axis, t, gain };
          }
        }
      }
      if (!best) break;
      const { leaf, axis, t } = best;
      const boxL = leaf.box.map(r => r.slice()), boxR = leaf.box.map(r => r.slice());
      boxL[axis][1] = t; boxR[axis][0] = t;
      const kidL = { idx: leaf.idx.filter(i => pts[i][axis] < t), box: boxL };
      const kidR = { idx: leaf.idx.filter(i => pts[i][axis] >= t), box: boxR };
      Object.assign(leaf, { axis, t, kids: [kidL, kidR] });
      leaves.splice(leaves.indexOf(leaf), 1, kidL, kidR);
      splits.push(best);
    }
    leaves.forEach((leaf, k) => { leaf.k = k; leaf.center = mean(leaf.idx.map(i => pts[i])); });
    // Encoder: walk from the root, answering one question per node.
    const encode = p => {
      let node = root; const path = [];
      while (node.kids) { const yes = p[node.axis] < node.t; path.push({ axis: node.axis, t: node.t, yes }); node = node.kids[yes ? 0 : 1]; }
      return { leaf: node, path };
    };
    const n = pts.length;
    const distortion = leaves.reduce((t, leaf) => t + sse(leaf.idx.map(i => pts[i])), 0) / (2 * n); // per pixel
    const H = -leaves.reduce((t, leaf) => { const p = leaf.idx.length / n; return t + (p > 0 ? p * Math.log2(p) : 0); }, 0);
    return { pts, root, leaves, splits, encode, distortion, H, fixed: Math.ceil(Math.log2(leaves.length)) };
  }

  const W = 300, PAD = 34;
  function plot(model, space, selected) {
    const sp = spaces[space];
    const xs = model.pts.map(p => p[0]), ys = model.pts.map(p => p[1]);
    const lo = [Math.min(...xs) - 8, Math.min(...ys) - 8], hi = [Math.max(...xs) + 8, Math.max(...ys) + 8];
    const X = v => PAD + (v - lo[0]) / (hi[0] - lo[0]) * (W - PAD - 8);
    const Y = v => W - PAD - (v - lo[1]) / (hi[1] - lo[1]) * (W - PAD - 8);
    const clampX = v => Math.max(lo[0], Math.min(hi[0], v)), clampY = v => Math.max(lo[1], Math.min(hi[1], v));
    let svg = "";
    const sel = selected != null ? model.encode(model.pts[selected]) : null;
    for (const leaf of model.leaves) {
      const [[x0, x1], [y0, y1]] = leaf.box;
      const on = sel && sel.leaf === leaf;
      svg += `<rect class="tr-box${on ? " on" : ""}" x="${X(clampX(x0)).toFixed(1)}" y="${Y(clampY(y1)).toFixed(1)}" width="${(X(clampX(x1)) - X(clampX(x0))).toFixed(1)}" height="${(Y(clampY(y0)) - Y(clampY(y1))).toFixed(1)}"/>`;
    }
    model.pts.forEach((p, i) => {
      svg += `<circle class="tr-pt${i === selected ? " on" : ""}" data-pt="${i}" cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${i === selected ? 5.5 : 3.6}"><title>${sp.short[0]} = ${fmt(p[0], 1)}, ${sp.short[1]} = ${fmt(p[1], 1)}</title></circle>`;
    });
    for (const leaf of model.leaves) {
      const [cx, cy] = leaf.center;
      svg += `<path class="tr-center" d="M${X(cx).toFixed(1)} ${(Y(cy) - 6).toFixed(1)}l6 6-6 6-6-6z"/>`;
    }
    if (sel) {
      const p = model.pts[selected], c = sel.leaf.center;
      svg += `<line class="tr-err" x1="${X(p[0]).toFixed(1)}" y1="${Y(p[1]).toFixed(1)}" x2="${X(c[0]).toFixed(1)}" y2="${Y(c[1]).toFixed(1)}"/>`;
    }
    svg += `<line class="baseline" x1="${PAD}" y1="${W - PAD}" x2="${W - 8}" y2="${W - PAD}"/><line class="baseline" x1="${PAD}" y1="8" x2="${PAD}" y2="${W - PAD}"/>`;
    svg += `<text class="bar-label-text" x="${(PAD + W) / 2}" y="${W - 8}">${pick(sp.names[0])}</text>`;
    svg += `<text class="bar-label-text" transform="translate(12 ${(W - PAD) / 2}) rotate(-90)">${pick(sp.names[1])}</text>`;
    return `<svg class="chart tr-plot" viewBox="0 0 ${W} ${W}" role="img" aria-label="${L("像素对散点图与树的划分", "Scatter of pixel pairs and the tree's boxes")}">${svg}</svg>`;
  }

  /* ---------- The shared equation, read through three lenses ---------- */

  // A smooth row of 33 pixels with 4 gray levels (0 = dark … 3 = light).
  // Each of the last 32 pixels is a sample x; its left neighbor is the pixel before it.
  const ROW = [0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 2, 2, 1, 1, 1, 0, 0, 0, 0, 1, 2, 3, 3, 3, 2, 1, 1, 0, 0];
  const samples = ROW.slice(1).map((x, i) => ({ x, left: ROW[i], pos: i }));
  const LEVEL_GRAY = [38, 105, 172, 236];

  // Candidate questions C. kind: "none" (ask nothing), "context" (uses only what is
  // already known: the left neighbor or the position), "self" (looks at x itself).
  const questions = [
    { id: "none", kind: "none", ask: ["不提问", "Ask nothing"], f: () => "—" },
    { id: "leftDark", kind: "context", ask: ["左邻居是暗的（0–1）吗？", "Is the left neighbor dark (0–1)?"], f: s => s.left <= 1 ? L("是", "yes") : L("否", "no") },
    { id: "leftLevel", kind: "context", ask: ["左邻居是几级？", "What level is the left neighbor?"], f: s => String(s.left) },
    { id: "half", kind: "context", ask: ["在前半段吗？", "Is it in the first half?"], f: s => s.pos < 16 ? L("前", "1st") : L("后", "2nd") },
    { id: "selfBright", kind: "self", ask: ["这个像素是亮的（2–3）吗？", "Is this pixel light (2–3)?"], f: s => s.x >= 2 ? L("是", "yes") : L("否", "no") },
    { id: "selfLevel", kind: "self", ask: ["这个像素是几级？", "What level is this pixel?"], f: s => String(s.x) },
  ];

  const H = counts => {
    const n = counts.reduce((a, b) => a + b, 0);
    return n ? -counts.reduce((t, c) => t + (c ? c / n * Math.log2(c / n) : 0), 0) : 0;
  };
  const levelCounts = list => [0, 1, 2, 3].map(v => list.filter(s => s.x === v).length);

  function measure(question) {
    const groups = new Map();
    for (const s of samples) {
      const a = question.f(s);
      if (!groups.has(a)) groups.set(a, []);
      groups.get(a).push(s);
    }
    const n = samples.length;
    const hx = H(levelCounts(samples));
    const rows = [...groups].map(([answer, list]) => ({ answer, n: list.length, counts: levelCounts(list), h: H(levelCounts(list)) }));
    const hxc = rows.reduce((t, r) => t + r.n / n * r.h, 0);
    const hc = H(rows.map(r => r.n));
    return { hx, hxc, gain: hx - hxc, hc, rows };
  }

  // The three lenses: what X and C are, who may compute C, and which part is the bill.
  const lenses = {
    code: {
      name: ["压缩（香农）", "Compression (Shannon)"],
      allowed: kind => kind !== "self",
      lock: ["解码器还没有这个像素，没法回答关于它自己的问题。", "The decoder doesn't have this pixel yet, so it can't answer a question about it."],
      part: ["上下文模型", "context model"],
      blue: ["上下文省下的比特", "bits the context saves"],
      sand: ["每个像素要付的比特（文件大小）", "bits paid per pixel (the file size)"],
      verdict: m => L(
        `文件 ≈ ${fmt(m.hxc, 2)} 比特/像素 × 32 = ${fmt(m.hxc * 32, 1)} 比特（不用上下文是 ${fmt(m.hx * 32, 1)}；假设解码器已知每个答案下的概率表）。`,
        `File ≈ ${fmt(m.hxc, 2)} bits/pixel × 32 = ${fmt(m.hxc * 32, 1)} bits (${fmt(m.hx * 32, 1)} without context), if the decoder already knows each answer's probability table.`),
    },
    tree: {
      name: ["决策树", "Decision tree"],
      allowed: kind => kind !== "self",
      lock: ["这就是要预测的标签本身：拿它当问题等于偷看答案。", "That is the label you are predicting: using it as a question is peeking at the answer."],
      part: ["分裂节点", "split node"],
      blue: ["这一刀的信息增益", "information gain of this split"],
      sand: ["叶子里剩下的不纯度", "impurity left in the leaves"],
      verdict: m => L(
        `信息增益 = ${fmt(m.gain, 2)} 比特。树会在所有候选问题里挑增益最大的那个；每个答案变成一片叶子，存 p(X | 答案)。`,
        `Information gain = ${fmt(m.gain, 2)} bits. The tree keeps whichever candidate has the largest gain; each answer becomes a leaf storing p(X | answer).`),
    },
    ae: {
      name: ["自编码器", "Autoencoder"],
      allowed: kind => kind !== "context",
      lock: ["编码器只看这个像素 x 本身；邻居和位置都不是它的输入。", "The encoder sees only this pixel x; neighbors and position are not its input."],
      part: ["瓶颈代码 z", "bottleneck code z"],
      blue: ["代码 z 带走的信息 = 要发送的码率 H(z)", "information the code z carries = the rate H(z) you send"],
      sand: ["解码器无法确定的部分（以比特衡量的失真）", "what the decoder cannot pin down (distortion, measured in bits)"],
      verdict: m => L(
        `发送 H(z) = ${fmt(m.hc, 2)} 比特/像素；丢掉 H(X|z) = ${fmt(m.hxc, 2)} 比特/像素。z 由 x 算出，所以 H(z) = I(X;z)：发多少，带走多少。`,
        `Send H(z) = ${fmt(m.hc, 2)} bits/pixel; lose H(X|z) = ${fmt(m.hxc, 2)} bits/pixel. z is computed from x, so H(z) = I(X;z): every bit you send is a bit of x.`),
    },
  };

  // One bar: H(X) split into I(X;C) (blue) and H(X|C) (sand).
  function bar(m, lens) {
    const Wb = 620, Hb = 66, x0 = 0, scale = (Wb - 2) / 2; // 2 bits = full width
    const wI = m.gain * scale, wR = m.hxc * scale;
    const gap = wI > 0.5 && wR > 0.5 ? 2 : 0;
    let s = `<rect x="${x0}" y="8" width="${(2 * scale).toFixed(1)}" height="30" rx="5" class="eq-track"/>`;
    if (wI > 0.5) s += `<rect x="${x0}" y="8" width="${Math.max(0, wI - gap / 2).toFixed(1)}" height="30" rx="4" class="eq-blue"/>`;
    if (wR > 0.5) s += `<rect x="${(x0 + wI + gap / 2).toFixed(1)}" y="8" width="${Math.max(0, wR - gap / 2).toFixed(1)}" height="30" rx="4" class="eq-sand"/>`;
    s += `<line x1="${(m.hx * scale).toFixed(1)}" y1="2" x2="${(m.hx * scale).toFixed(1)}" y2="44" class="eq-mark"/>`;
    s += `<text x="${(m.hx * scale - 4).toFixed(1)}" y="58" class="eq-tick" text-anchor="end">H(X) = ${fmt(m.hx, 2)} ${L("比特", "bits")}</text>`;
    s += `<text x="2" y="58" class="eq-tick">0</text>`;
    return `<svg class="eq-bar" viewBox="0 0 ${Wb} ${Hb}" role="img" aria-label="H(X) = I(X;C) + H(X|C)">${s}</svg>
      <div class="eq-legend">
        <span><i class="eq-swatch eq-blue"></i><b>I(X;C) = ${fmt(m.gain, 2)}</b> · ${pick(lens.blue)}</span>
        <span><i class="eq-swatch eq-sand"></i><b>H(X|C) = ${fmt(m.hxc, 2)}</b> · ${pick(lens.sand)}</span>
      </div>`;
  }

  // A small pipeline diagram for a lens card, with one stage highlighted.
  const pipe = (stages, hot) => `<div class="lens-pipe">${stages.map((st, i) =>
    `<span class="${i === hot ? "hot" : ""}">${st}</span>`).join("<em>→</em>")}</div>`;

  const STYLE = `<style>
    .eq-hero { margin: 8px 0 18px; padding: 18px 20px; border-radius: 12px; background: #f1f5f2; text-align: center; }
    .eq-hero .eq-main { font: 400 clamp(1.25rem, 3.4vw, 2rem)/1.5 "STIX Two Math", "Cambria Math", Georgia, serif; }
    .eq-hero .eq-main b { font-weight: 600; padding: 0 .12em; border-radius: 4px; }
    .eq-hero .t { color: #182530; }
    .eq-hero .i { background: #d6e4f5; color: #1b4f8a; }
    .eq-hero .r { background: #f2e4d3; color: #7a4a1c; }
    .eq-hero .eq-words { display: flex; justify-content: center; flex-wrap: wrap; gap: 6px 26px; margin-top: 8px; font-size: .9rem; color: var(--muted); }
    .eq-hero .eq-words span::before { content: ""; display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; background: var(--c); }
    .lens-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 14px 0; }
    @media (max-width: 760px) { .lens-cards { grid-template-columns: 1fr; } }
    .lens-card { border: 1px solid var(--line); border-radius: 12px; background: var(--white); padding: 14px; display: flex; flex-direction: column; gap: 8px; }
    .lens-card h3 { margin: 0; font-size: 1.02rem; }
    .lens-card dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; font-size: .88rem; }
    .lens-card dt { color: var(--muted); white-space: nowrap; }
    .lens-card dd { margin: 0; }
    .lens-card .goal { margin-top: auto; padding: 8px 10px; border-radius: 8px; background: #f1f5f2; font: 600 .95rem/1.5 "STIX Two Math", "Cambria Math", Georgia, serif; text-align: center; }
    .lens-pipe { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-size: .78rem; }
    .lens-pipe span { padding: 3px 7px; border: 1px solid var(--line); border-radius: 6px; background: var(--paper); }
    .lens-pipe span.hot { border-color: #1b4f8a; background: #d6e4f5; font-weight: 650; }
    .lens-pipe em { font-style: normal; color: var(--muted); }
    .eq-bar { width: 100%; max-width: 640px; height: auto; display: block; }
    .eq-track { fill: #eef1ef; }
    .eq-blue { fill: #4670a7; background: #4670a7; }
    .eq-sand { fill: #d9b48c; background: #d9b48c; }
    .eq-mark { stroke: #182530; stroke-width: 1.5; stroke-dasharray: 6 4; }
    .eq-tick { font: 11px var(--mono); fill: var(--muted); }
    .eq-legend { display: flex; flex-direction: column; gap: 4px; margin: 6px 0 10px; font-size: .9rem; }
    .eq-swatch { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 7px; vertical-align: -1px; }
    .eq-strip { display: flex; gap: 2px; flex-wrap: wrap; margin: 8px 0; }
    .eq-strip span { width: 26px; display: flex; flex-direction: column; align-items: center; font: 10px/1.3 var(--mono); color: var(--muted); }
    .eq-strip i { width: 26px; height: 22px; border-radius: 3px; display: grid; place-items: center; font-style: normal; font-weight: 650; font-size: 11px; }
    .eq-q { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
    .eq-q button { border: 1px solid var(--line); border-radius: 999px; padding: 5px 11px; background: var(--white); font: inherit; font-size: .86rem; cursor: pointer; color: var(--ink); }
    .eq-q button[aria-pressed="true"] { background: var(--ink); border-color: var(--ink); color: var(--white); }
    .eq-q button.locked { color: #9aa4a8; border-style: dashed; }
    .eq-q button.locked::before { content: "🔒 "; }
    .eq-verdict { font-weight: 600; margin: 4px 0 10px; }
    .eq-lock { color: #8a4b12; font-size: .9rem; min-height: 1.3em; }
    .od-img { display: inline-flex; gap: 1px; padding: 2px; border: 1px solid var(--line); border-radius: 4px; margin: 2px 2px 0 0; vertical-align: middle; }
    .od-img i { width: 14px; height: 14px; border-radius: 2px; }
    .od-grid { display: grid; grid-template-columns: auto 1fr; gap: 14px 24px; margin: 6px 0 4px; font-size: .9rem; }
    .od-note { color: var(--muted); }
    .od-bar { display: block; height: 6px; margin-top: 6px; border-radius: 3px; background: #eef1ef; }
    .od-bar span { display: block; height: 100%; border-radius: 3px; background: #4670a7; }
  </style>`;

  /* ---------- Lossless + overfitting: what does the decoder already know? ---------- */

  // Tiny images: 4 pixels, 4 gray levels each, so 8 bits raw (256 possible images).
  const GALLERY = [[0, 0, 1, 1], [1, 1, 1, 1], [2, 2, 3, 3], [3, 3, 2, 2], [0, 1, 2, 3], [3, 2, 1, 0], [1, 2, 2, 1], [2, 1, 1, 2]];
  const TARGETS = [
    { img: GALLERY[0], name: ["图 1（背过的那张）", "Image 1 (the memorized one)"] },
    { img: GALLERY[4], name: ["图 5（在 8 张里）", "Image 5 (one of the 8)"] },
    { img: [1, 1, 2, 2], name: ["没见过的平滑图", "A new smooth image"] },
    { img: [3, 0, 3, 0], name: ["没见过的噪声图", "A new noisy image"] },
  ];
  const same = (a, b) => a.every((v, i) => v === b[i]);
  // The "rule" decoder: neighbors are alike. p(next | prev) ∝ weight of |difference|.
  const WEIGHT = [6, 3, 1, 0.5];
  const ruleBits = img => img.reduce((bits, v, i) => {
    if (i === 0) return bits + 2; // first pixel: 4 equally likely levels
    const prev = img[i - 1];
    const total = [0, 1, 2, 3].reduce((t, u) => t + WEIGHT[Math.abs(u - prev)], 0);
    return bits - Math.log2(WEIGHT[Math.abs(v - prev)] / total);
  }, 0);

  // What each decoder stores, and how many bits z needs for a target (null = cannot do it).
  const decoders = {
    one: {
      name: ["背下 1 张图", "Memorized 1 image"],
      stores: ["1 张图 = 8 比特", "1 image = 8 bits"], storeBits: 8,
      z: img => same(img, GALLERY[0]) ? 0 : null,
      job: ["解码器只会输出这一张图，对它来说毫无意外，所以“关键信息”= 0 比特：z 是空的，编码器没东西可提取。不是编码器坏了：什么算“关键信息”，由解码器已经知道什么决定，而这张图已全部搬进了解码器。", "The decoder can only output this image, so to it the image holds no surprise and the “key information” is 0 bits: z is empty and the encoder has nothing to extract. The encoder is not broken. What counts as key information depends on what the decoder already knows, and this whole image has moved into the decoder."],
    },
    eight: {
      name: ["背下 8 张图", "Memorized 8 images"],
      stores: ["8 张图 = 64 比特", "8 images = 64 bits"], storeBits: 64,
      z: img => GALLERY.some(g => same(g, img)) ? 3 : null,
      job: ["只需说“是第几张”：log₂ 8 = 3 比特的编号。", "Just say which one: a log₂ 8 = 3-bit index."],
    },
    rule: {
      name: ["学会规律“邻居相似”", "Learned the rule “neighbors are alike”"],
      stores: ["一条规律：4 个权重（很小，只付一次，所有图共用）", "One rule: 4 weights (small, paid once, shared by every image)"], storeBits: null,
      z: img => ruleBits(img),
      job: ["说出“哪里出乎意料”：可预测的变化便宜，意外的跳变贵。对任何图都能用；规律越准，z 越短。", "Say what is surprising: predictable changes are cheap, surprising jumps are expensive. Works for any image; the better the rule predicts it, the shorter z is."],
    },
    none: {
      name: ["什么都不知道", "Knows nothing"],
      stores: ["0 比特（什么都没存）", "0 bits (stores nothing)"], storeBits: 0,
      z: () => 8,
      job: ["每个像素都要原样发：8 比特。", "Every pixel must be sent as is: 8 bits."],
    },
  };

  registerModule({
    id: "trees",
    part: "learned",
    order: 2,
    track: "learned",
    title: ["熵、决策树与自编码器", "Entropy, decision trees and autoencoders"],
    summary: [
      "一个等式，三种用法：H(X) = I(X;C) + H(X|C)。",
      "One equation, three jobs: H(X) = I(X;C) + H(X|C).",
    ],
    tldr: [
      "压缩、决策树和自编码器看起来毫不相干，其实都在问同一件事：知道了一个信息，对另一个信息还剩多少不确定？任何不确定性都可以分成两部分：一个问题的答案告诉你的，和听完答案之后仍然不知道的。在无损压缩里，问题问的是已经解码的像素，仍然不知道的部分就是要付的比特，所以越小越好。决策树要预测一个标签，每一步都挑最能说明这个标签的问题。自编码器把输入压成一段短编码，再从它还原；用来压缩时，编码说明了输入的一部分，需要传送，没说明的部分就成了误差，训练就是在两者之间权衡。三者真正的区别在于谁能看什么：压缩只能用解码器已经有的内容，决策树只能用特征，而自编码器可以看输入本身，所以它的编码必须付费传送。",
      "Compression, decision trees and autoencoders seem unrelated, but they all ask the same thing: once you know one piece of information, how much about another is still uncertain? Any uncertainty splits into two parts, what the answer to a question tells you and what you still don't know afterwards. In lossless compression the question is about pixels already decoded, and what you still don't know is the bits you have to pay, so it should be as small as possible. A decision tree tries to predict a label, and at each step it picks the question that says the most about that label. An autoencoder squeezes its input into a short code and rebuilds it from there. When it is used for compression, the code describes part of the input and has to be sent, the rest becomes error, and training balances the two. The real difference is who may look at what. Compression may use only what the decoder already has and a tree only the features, but an autoencoder sees the input itself, which is why its code has to be paid for.",
    ],
    needs: ["entropy", "context", "quantization", "learned"],
    milestones: ["calic", "jpeg-xl", "vae", "balle-2017"],

    render() {
      return {
        idea: `${STYLE}
          <div class="eq-hero">
            <div class="eq-main"><b class="t">H(X)</b> = <b class="i">I(X; C)</b> + <b class="r">H(X | C)</b></div>
            <div class="eq-words">
              <span style="--c:#9aa4a8">${L("X 的全部不确定性", "all the uncertainty in X")}</span>
              <span style="--c:#4670a7">${L("问题 C 告诉你的", "what question C tells you")}</span>
              <span style="--c:#d9b48c">${L("问完还剩的", "what is still unknown")}</span>
            </div>
          </div>
          <p>${L(
            `问一个问题 C，${term("entropy", "熵")}被切成两段：<b>蓝</b> = ${term("information-gain")}（即${term("mutual-information")}），<b>米</b> = ${term("conditional-entropy")}。三个领域切的是同一根条，区别只在 <b>C 能看什么</b>、<b>哪一段是账单</b>。`,
            `A question C cuts ${term("entropy")} in two: <b>blue</b> = ${term("information-gain")} (the ${term("mutual-information")}), <b>sand</b> = ${term("conditional-entropy")}. All three fields cut the same bar; they differ only in <b>what C may look at</b> and <b>which piece is the bill</b>.`)}</p>
          <div class="lens-cards">
            <article class="lens-card">
              <h3>${L("压缩（香农）", "Compression (Shannon)")}</h3>
              ${pipe([L("已解码邻居", "decoded neighbors"), pick(lenses.code.part), L("熵编码器", "entropy coder"), L("比特", "bits")], 1)}
              <dl>
                <dt>${L("用在", "Used in")}</dt><dd><b>${pick(lenses.code.part)}</b></dd>
                <dt>X</dt><dd>${L("下一个像素", "the next pixel")}</dd>
                <dt>C</dt><dd>${L("已解码的邻居", "already-decoded neighbors")}</dd>
                <dt>${L("C 能看什么", "C may look at")}</dt><dd>${L("已解码的像素（解码器也能算）", "already-decoded pixels (the decoder can compute it too)")}</dd>
                <dt>${L("账单", "The bill")}</dt><dd><b>H(X|C)</b> ${L("比特/像素", "bits per pixel")}</dd>
              </dl>
              <div class="goal">min H(X | C)</div>
            </article>
            <article class="lens-card">
              <h3>${L("决策树", "Decision tree")}</h3>
              ${pipe([L("特征", "features"), pick(lenses.tree.part), L("叶子 p(X)", "leaf p(X)")], 1)}
              <dl>
                <dt>${L("用在", "Used in")}</dt><dd><b>${pick(lenses.tree.part)}</b></dd>
                <dt>X</dt><dd>${L("标签（要预测的类别）", "the label (the class to predict)")}</dd>
                <dt>C</dt><dd>${L("关于特征的一个问题（常为是/否）", "a question about the features (often yes/no)")}</dd>
                <dt>${L("C 能看什么", "C may look at")}</dt><dd>${L("特征，不能看标签", "features, never the label")}</dd>
                <dt>${L("账单", "The bill")}</dt><dd>${L("叶子里剩的 <b>H(X|C)</b>（也有很多树用基尼不纯度代替熵）", "<b>H(X|C)</b> left in the leaves (many trees use Gini impurity instead of entropy)")}</dd>
              </dl>
              <div class="goal">max<sub>C</sub> I(X; C)</div>
            </article>
            <article class="lens-card">
              <h3>${L("自编码器（用于压缩）", "Autoencoder (for compression)")}</h3>
              ${pipe(["x", L("编码器", "encoder"), pick(lenses.ae.part), L("解码器", "decoder"), "x̂"], 2)}
              <dl>
                <dt>${L("用在", "Used in")}</dt><dd><b>${pick(lenses.ae.part)}</b></dd>
                <dt>X</dt><dd>${L("输入 x 本身", "the input x itself")}</dd>
                <dt>C</dt><dd>${L("代码 z = E(x)", "the code z = E(x)")}</dd>
                <dt>${L("C 能看什么", "C may look at")}</dt><dd>${L("x 本身（只有编码器有，所以 z 要发送）", "x itself (only the encoder has it, so z must be sent)")}</dd>
                <dt>${L("账单", "The bill")}</dt><dd>${L("发送 <b>H(z) = I(X;z)</b>；H(X|z) 留给解码器猜", "send <b>H(z) = I(X;z)</b>; H(X|z) is left for the decoder to guess")}</dd>
              </dl>
              <div class="goal">min 𝔼 d(x, x̂) + λ·H(z)</div>
            </article>
          </div>
          ${note("key", "<p>" + L(
            "压缩：缩短米色 · 决策树：拉长蓝色 · 自编码器：在蓝色（码率）与失真之间取舍。",
            "Compression: shrink the sand · Tree: grow the blue · Autoencoder: trade the blue (rate) against distortion.") + "</p>")}`,

        play: `
          <div class="toy" data-eq-toy>
            ${guide({
              shows: L(
                "32 个像素（4 级灰度）。选一个“镜头”和一个问题 C，看同一根 H(X) 条怎么被切开，以及这个镜头把哪一段当账单。",
                "32 pixels with 4 gray levels. Pick a lens and a question C, and watch the same H(X) bar get cut, and which piece that lens treats as the bill."),
              tries: [
                {
                  do: L("压缩镜头，问“左邻居是几级？”。", "Compression lens: ask “What level is the left neighbor?”."),
                  set: { target: '[data-eq-q="leftLevel"]', value: "click" },
                  see: L("米色段从 1.99 比特缩到 1.17 比特，蓝色段 0.82 比特：相邻像素很像，知道左邻居后每个像素便宜了约 40%。", "The sand piece shrinks from 1.99 bits to 1.17 and the blue piece is 0.82: neighbors are alike, so once the left neighbor is known each pixel costs about 40% less."),
                },
                {
                  do: L("再试“在前半段吗？”。", "Now try “Is it in the first half?”."),
                  set: { target: '[data-eq-q="half"]', value: "click" },
                  see: L("蓝色段只有 0.10 比特：位置对灰度几乎没有信息。决策树在这几个问题里会挑增益最大的“左邻居是几级？”（0.82），不会选这一刀。", "The blue piece is only 0.10 bits: position says almost nothing about the gray level. Among these questions a decision tree would pick the one with the largest gain, “What level is the left neighbor?” (0.82), not this one."),
                },
                {
                  do: L("换到自编码器镜头。", "Switch to the autoencoder lens."),
                  set: { target: '[data-eq-lens="ae"]', value: "click" },
                  see: L("邻居和位置问题上锁：编码器只看 x 本身，问题回到“不提问”。", "Neighbor and position questions lock: the encoder sees only x, and the question resets to “Ask nothing”."),
                },
                {
                  do: L("问“这个像素是亮的（2–3）吗？”。", "Ask “Is this pixel light (2–3)?”."),
                  set: { target: '[data-eq-q="selfBright"]', value: "click" },
                  see: L("蓝 1.00 = 发送的码率（1 比特代码）；米 1.00 = 解码器无法确定的部分。", "Blue 1.00 = the rate sent (a 1-bit code); sand 1.00 = what the decoder cannot pin down."),
                },
                {
                  do: L("再问“这个像素是几级？”。", "Then ask “What level is this pixel?”."),
                  set: { target: '[data-eq-q="selfLevel"]', value: "click" },
                  see: L("米色变成 0：无损，但要发满 1.99 比特。", "Sand drops to 0: lossless, but you send the full 1.99 bits."),
                },
              ],
              reassure: L("只看蓝、米两段的长度和每个镜头的“账单”那一行。", "Just watch the lengths of the blue and sand pieces and each lens's bill."),
            })}
            <div class="toy-row">
              <div class="seg" role="group" aria-label="${L("镜头", "Lens")}">
                ${Object.entries(lenses).map(([key, lens], i) => `<button type="button" data-eq-lens="${key}" aria-pressed="${i === 0}">${pick(lens.name)}</button>`).join("")}
              </div>
            </div>
            <div class="eq-q" role="group" aria-label="${L("问题 C", "Question C")}">
              ${questions.map((q, i) => `<button type="button" data-eq-q="${q.id}" aria-pressed="${i === 0}">${pick(q.ask)}</button>`).join("")}
            </div>
            <p class="eq-lock" data-eq-lock aria-live="polite"></p>
            <div data-eq-strip></div>
            <div data-eq-bar></div>
            <p class="eq-verdict" data-eq-verdict></p>
            <div data-eq-table></div>
          </div>
          <h3>${L("无损 + 过拟合：解码器已经知道什么？", "Lossless + overfitting: what does the decoder already know?")}</h3>
          <div class="toy" data-od-toy>
            ${guide({
              shows: L(
                "无损时，代码 z 必须带上“解码器自己猜不到的一切”。换一个解码器（它背了什么、学了什么），看 z 要多少比特。每张小图 4 个像素、4 级灰度，原始 8 比特。",
                "For lossless coding, the code z must carry everything the decoder cannot guess by itself. Change the decoder (what it memorized or learned) and see how many bits z needs. Each tiny image has 4 pixels with 4 gray levels: 8 bits raw."),
              tries: [
                { do: L("选“背下 1 张图”，目标“图 1”。", "Pick “Memorized 1 image” and target “Image 1”."), set: { target: '[data-od-dec="one"]', value: "click" },
                  see: L("z = 0 比特：解码器已经知道答案，编码器无事可做。但 8 比特全在解码器里——它本身就是文件。", "z = 0 bits: the decoder already knows the answer, so the encoder has nothing to do. But all 8 bits sit in the decoder: it is the file.") },
                { do: L("目标换成“没见过的平滑图”。", "Change the target to “A new smooth image”."), set: { target: '[data-od-target="2"]', value: "click" },
                  see: L("做不到：只背了一张图的解码器只会输出那一张。", "Impossible: a decoder that memorized one image can only output that image.") },
                { do: L("解码器换成“学会规律”。", "Switch the decoder to “Learned the rule”."), set: { target: '[data-od-dec="rule"]', value: "click" },
                  see: L("新图也能无损发送，z ≈ 6.35 比特，比原始 8 比特少。再试噪声图：z ≈ 15.2 比特，比原始还贵——规律猜错时要多付。", "The new image can be sent losslessly, with z ≈ 6.35 bits, less than the raw 8. Try the noisy image: z ≈ 15.2 bits, more than raw, because a wrong guess costs extra.") },
              ],
            })}
            <div class="toy-row"><div class="seg" role="group" aria-label="${L("解码器", "Decoder")}">
              ${Object.entries(decoders).map(([key, d], i) => `<button type="button" data-od-dec="${key}" aria-pressed="${i === 0}">${pick(d.name)}</button>`).join("")}
            </div></div>
            <div class="toy-row"><div class="seg" role="group" aria-label="${L("要发送的图", "Image to send")}">
              ${TARGETS.map((t, i) => `<button type="button" data-od-target="${i}" aria-pressed="${i === 0}">${pick(t.name)}</button>`).join("")}
            </div></div>
            <div data-od-view></div>
          </div>`,

        buildTitle: L("连续版本：一棵树就是一个自编码器", "Continuous version: a tree is an autoencoder"),
        build: `
          <p>${L(
            `上面是离散的。像素值连续时，树的每个叶子是一个方盒：<b>编码器</b> E(x) = 落在哪个盒子，<b>解码器</b> D(k) = 盒子里的平均值。代码就是叶子编号，这就是${term("vector-quantization")}。`,
            `Above, everything was discrete. For continuous pixel values each leaf is a box: the <b>encoder</b> E(x) = which box x falls in, the <b>decoder</b> D(k) = the mean of that box. The code is the leaf number: ${term("vector-quantization")}.`)}</p>
          <div class="math"><span class="lbl">${L("蓝 = 代码（码率），米 = 盒子里剩下的误差（失真）", "Blue = the code (rate), sand = the error left inside a box (distortion)")}</span>
            E(x) = k ${L("当", "if")} x ∈ R<sub>k</sub> &nbsp;·&nbsp; D(k) = 𝔼[x | x ∈ R<sub>k</sub>] &nbsp;·&nbsp; min <span class="d">𝔼‖x − D(E(x))‖²</span> + λ·<span class="r">H(k)</span></div>
          <div class="toy" data-trees-toy>
            ${guide({
              shows: L(
                "每个点是一对左右相邻的像素 (a, b)。每多一个叶子（方盒），代码多一点比特，误差少一点。",
                "Each dot is a pair of side-by-side pixels (a, b). Each extra leaf (box) costs a little more code and removes some error."),
              tries: [
                { do: L("叶子数拖到 1。", "Drag the leaves to 1."), set: { target: "[data-tr-k]", value: "1" },
                  see: L("0 比特，误差 4356：解码器对每一对都只能输出同一个平均值。", "0 bits, error 4356: the decoder outputs the same average for every pair.") },
                { do: L("拖到 4，再点任意一个点。", "Drag to 4, then click any dot."), set: { target: "[data-tr-k]", value: "4" },
                  see: L("2 比特，误差约 416。右侧列出编码器问的问题；落到的叶子编号就是代码 z。", "2 bits, error about 416. On the right are the questions the encoder asked; the leaf it lands in is the code z.") },
                { do: L("拖到 16。", "Drag to 16."), set: { target: "[data-tr-k]", value: "16" },
                  see: L("误差降到 31；熵编码只要 3.70 比特（不到定长的 4 比特）。若解码器还没有这 16 个均值，发送它们每对约多 3.2 比特：模型本身也要付账。", "Error falls to 31, and entropy coding needs only 3.70 bits (under the fixed 4). If the decoder didn't already have the 16 means, sending them would add about 3.2 bits per pair: the model has a bill too.") },
              ],
            })}
            <div class="toy-row">
              <label><span>${L("叶子数 K", "Leaves K")} <output data-tr-k-out></output></span><input type="range" min="1" max="16" value="4" data-tr-k></label>
            </div>
            <div class="tr-wrap">
              <div data-tr-plot></div>
              <div>
                <div class="stat-row" data-tr-stats aria-live="polite"></div>
                ${legend([
                  ['<i class="tr-key-pt"></i>', L("一对像素", "a pixel pair")],
                  ['<i class="tr-key-box"></i>', L("叶子（方盒）", "a leaf (box)")],
                  ['<i class="tr-key-c"></i>', L("解码器输出的代表点", "the decoder's representative")],
                ])}
                <div data-tr-path class="tr-path"></div>
              </div>
            </div>
            <style>
              [data-trees-toy] .tr-wrap { display: grid; grid-template-columns: minmax(240px, 340px) 1fr; gap: 18px; align-items: start; }
              @media (max-width: 640px) { [data-trees-toy] .tr-wrap { grid-template-columns: 1fr; } }
              [data-trees-toy] .tr-box { fill: #f1f5f2; stroke: #7fa894; stroke-width: 1; }
              [data-trees-toy] .tr-box.on { fill: #e3f0d6; stroke: var(--green); stroke-width: 2; }
              [data-trees-toy] .tr-pt { fill: #4670a7; stroke: #fff; stroke-width: 1; cursor: pointer; }
              [data-trees-toy] .tr-pt.on { fill: #c0392b; }
              [data-trees-toy] .tr-center { fill: #182530; stroke: #fff; stroke-width: 1.5; pointer-events: none; }
              [data-trees-toy] .tr-err { stroke: #c0392b; stroke-width: 2; }
              [data-trees-toy] .tr-key-pt, [data-trees-toy] .tr-key-box, [data-trees-toy] .tr-key-c { display: inline-block; width: 11px; height: 11px; margin-right: 6px; vertical-align: -1px; }
              [data-trees-toy] .tr-key-pt { border-radius: 50%; background: #4670a7; }
              [data-trees-toy] .tr-key-box { background: #f1f5f2; border: 1px solid #7fa894; }
              [data-trees-toy] .tr-key-c { background: #182530; transform: rotate(45deg) scale(.8); }
              [data-trees-toy] .tr-path { margin-top: 10px; font-size: .92rem; }
              [data-trees-toy] .tr-path code { font-family: var(--mono); }
            </style>
          </div>
          ${note("example", "<p>" + L(
            `真实例子：JPEG XL 的 MA 树（meta-adaptive，元自适应树）是编码器可以为每张图专门学出的决策树（最快的几档用固定的树），按已解码的邻居和位置等提问，叶子选预测器和概率表——压缩镜头。Feng 与 Zhou（AAAI 2018）的 eForest 把森林里每棵树的叶子编号拼成代码，解码时取所有叶子方盒的交集——自编码器镜头。`,
            `Real examples: JPEG XL's MA (meta-adaptive) tree is a decision tree the encoder can learn for each image (the fastest settings use a fixed tree); it asks about decoded neighbors, position and the like, and its leaves pick a predictor and a probability table (the compression lens). Feng and Zhou's eForest (AAAI 2018) joins the leaf numbers of every tree in a forest into a code and decodes by intersecting the leaves' boxes (the autoencoder lens).`) + "</p>")}`,

        remember: [
          L("无损时 z 只需带“解码器猜不到的部分”。解码器背下了图，z 就是 0 比特，编码器无事可做；但信息全搬进了解码器权重，而权重也得发送。", "For lossless coding z carries only what the decoder cannot guess. If the decoder memorized the image, z is 0 bits and the encoder has nothing to do; but the information has moved into the decoder's weights, which must be sent too."),
          L("H(X) = I(X;C) + H(X|C)：问题 C 把不确定性切成“告诉你的”和“还剩的”。", "H(X) = I(X;C) + H(X|C): a question C splits uncertainty into what it tells you and what is left."),
          L("压缩：C 只能用解码器已有的信息；账单是 H(X|C)。", "Compression: C may use only what the decoder already has; the bill is H(X|C)."),
          L("决策树：C 只能用特征；以熵为标准的树，每个节点挑 I 最大的问题。", "Decision tree: C may use only the features; in a tree that splits by entropy, each node picks the question with the largest I."),
          L("自编码器：C = z 由 x 算出并要发送；码率 H(z) = I(X;z)，H(X|z) 是解码器无法确定的部分（以比特衡量失真时即为失真）。", "Autoencoder: C = z is computed from x and must be sent; rate H(z) = I(X;z), and H(X|z) is what the decoder cannot pin down (the distortion, when distortion is measured in bits)."),
        ],
        check: [
          {
            q: L("H(X) = 2 比特，问了 C 之后 H(X|C) = 0.9 比特。I(X;C) 是多少？", "H(X) = 2 bits, and after asking C, H(X|C) = 0.9 bits. What is I(X;C)?"),
            options: [L("0.9 比特", "0.9 bits"), L("1.1 比特", "1.1 bits"), L("2.9 比特", "2.9 bits")],
            answer: 1,
            why: L("I = H(X) − H(X|C) = 2 − 0.9 = 1.1 比特。", "I = H(X) − H(X|C) = 2 − 0.9 = 1.1 bits."),
          },
          {
            q: L("为什么压缩器不能问“这个像素是几级？”", "Why can't a compressor ask “What level is this pixel?”"),
            options: [
              L("因为信息增益为 0", "Because its information gain is 0"),
              L("因为解码器还没有这个像素，答不出来", "Because the decoder doesn't have the pixel yet, so it can't answer"),
              L("因为它会让文件变大", "Because it makes the file bigger"),
            ],
            answer: 1,
            why: L("压缩里 C 必须是解码器也能算的；自编码器可以问，但答案 z 要发送，代价是 H(z)。", "In compression C must be computable by the decoder; an autoencoder may ask it, but the answer z must then be sent, costing H(z)."),
          },
          {
            q: L("自编码器的 1 比特代码 z（确定性编码器）最多能带走多少关于 x 的信息？", "A deterministic autoencoder's 1-bit code z can carry at most how much information about x?"),
            options: [L("1 比特", "1 bit"), L("2 比特", "2 bits"), L("H(X) 比特", "H(X) bits")],
            answer: 0,
            why: L("I(X;z) = H(z) ≤ 1 比特。其余 H(X) − 1 比特至少有这么多丢在 H(X|z) 里。", "I(X;z) = H(z) ≤ 1 bit, so at least H(X) − 1 bits are left in H(X|z)."),
          },
        ],
      };
    },

    mount(root) {
      // Equation bar with three lenses.
      const eq = root.querySelector("[data-eq-toy]");
      let lensKey = "code", qId = "none";
      const drawEq = () => {
        const lens = lenses[lensKey];
        const q = questions.find(item => item.id === qId);
        eq.querySelectorAll("[data-eq-lens]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.eqLens === lensKey)));
        eq.querySelectorAll("[data-eq-q]").forEach(b => {
          const item = questions.find(x => x.id === b.dataset.eqQ);
          b.classList.toggle("locked", !lens.allowed(item.kind));
          b.setAttribute("aria-pressed", String(item.id === qId));
        });
        const m = measure(q);
        eq.querySelector("[data-eq-strip]").innerHTML = `<div class="eq-strip">${samples.map(s => {
          const g = LEVEL_GRAY[s.x];
          return `<span><i style="background:rgb(${g},${g},${g});color:${g < 140 ? "#fff" : "#182530"}">${s.x}</i>${q.f(s)}</span>`;
        }).join("")}</div>`;
        eq.querySelector("[data-eq-bar]").innerHTML = bar(m, lens);
        eq.querySelector("[data-eq-verdict]").textContent = L("用在：", "Used in: ") + pick(lens.part) + L("。", ". ") + lens.verdict(m);
        eq.querySelector("[data-eq-table]").innerHTML = table(
          [L("答案", "Answer"), L("像素数", "Pixels"), L("0·1·2·3 级各几个", "Count at levels 0·1·2·3"), "H(X | C = c)"],
          m.rows.map(r => [esc(r.answer), r.n, r.counts.join("·"), fmt(r.h, 2)]), { compact: true });
      };
      eq.addEventListener("click", event => {
        const lensButton = event.target.closest("[data-eq-lens]");
        const qButton = event.target.closest("[data-eq-q]");
        const lockBox = eq.querySelector("[data-eq-lock]");
        if (lensButton) {
          lensKey = lensButton.dataset.eqLens;
          const current = questions.find(item => item.id === qId);
          if (!lenses[lensKey].allowed(current.kind)) { qId = "none"; lockBox.textContent = "🔒 " + pick(lenses[lensKey].lock); }
          else lockBox.textContent = "";
        } else if (qButton) {
          const item = questions.find(x => x.id === qButton.dataset.eqQ);
          if (!lenses[lensKey].allowed(item.kind)) { lockBox.textContent = "🔒 " + pick(lenses[lensKey].lock); return; }
          qId = item.id;
          lockBox.textContent = "";
        } else return;
        drawEq();
      });
      drawEq();

      // Lossless + overfitting.
      const od = root.querySelector("[data-od-toy]");
      let decKey = "one", targetIndex = 0;
      const strip = img => `<span class="od-img">${img.map(v => { const g = LEVEL_GRAY[v]; return `<i style="background:rgb(${g},${g},${g})"></i>`; }).join("")}</span>`;
      const drawOd = () => {
        const dec = decoders[decKey], target = TARGETS[targetIndex];
        od.querySelectorAll("[data-od-dec]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.odDec === decKey)));
        od.querySelectorAll("[data-od-target]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.odTarget) === targetIndex)));
        const zBits = dec.z(target.img);
        const known = decKey === "one" ? [GALLERY[0]] : decKey === "eight" ? GALLERY : [];
        const zBar = zBits == null ? "" : `<span class="od-bar"><span style="width:${Math.min(100, zBits / 10 * 100).toFixed(1)}%"></span></span>`;
        od.querySelector("[data-od-view]").innerHTML = `
          <div class="od-grid">
            <div><b>${L("要发送", "To send")}</b><br>${strip(target.img)}</div>
            <div><b>${L("解码器存着", "Decoder stores")}</b><br>${known.length ? known.map(strip).join(" ") : `<span class="od-note">${pick(dec.stores)}</span>`}</div>
          </div>
          <div class="stat-row">
            <div class="stat"><span>${L("代码 z（无损）", "Code z (lossless)")}</span><b>${zBits == null ? L("做不到", "impossible") : fmt(zBits, 2) + L(" 比特", " bits")}</b>${zBar}</div>
            <div class="stat"><span>${L("解码器本身", "The decoder itself")}</span><b>${pick(dec.stores)}</b></div>
            <div class="stat"><span>${L("原始", "Raw")}</span><b>8 ${L("比特", "bits")}</b></div>
          </div>
          <p class="eq-verdict">${zBits == null ? L("无损做不到：这个解码器只能输出它背过的图，换一张图就得在自编码器之外把 8 比特原样发出去。", "Lossless is impossible: this decoder can only output the images it memorized, so any other image must be sent as its raw 8 bits outside the autoencoder.") : L("编码器的工作：", "The encoder's job: ") + pick(dec.job)}</p>`;
      };
      od.addEventListener("click", event => {
        const d = event.target.closest("[data-od-dec]"), t = event.target.closest("[data-od-target]");
        if (d) decKey = d.dataset.odDec; else if (t) targetIndex = Number(t.dataset.odTarget); else return;
        drawOd();
      });
      drawOd();

      // Tree as autoencoder (continuous version).
      const toy = root.querySelector("[data-trees-toy]");
      const slider = toy.querySelector("[data-tr-k]");
      const space = "pixel";
      let selected = null;
      const draw = () => {
        const model = grow(space, Number(slider.value));
        const sp = spaces[space];
        toy.querySelector("[data-tr-k-out]").textContent = model.leaves.length;
        toy.querySelector("[data-tr-plot]").innerHTML = plot(model, space, selected);
        const stat = (label, value) => `<div class="stat"><span>${label}</span><b>${value}</b></div>`;
        toy.querySelector("[data-tr-stats]").innerHTML =
          stat(L("比特/对（定长 ⌈log₂ K⌉）", "Bits/pair (fixed, ⌈log₂ K⌉)"), String(model.fixed)) +
          stat(L("比特/对（熵编码 H(叶子)）", "Bits/pair (entropy-coded, H(leaf))"), fmt(model.H, 2)) +
          stat(L("误差（每像素 MSE）", "Error (MSE per pixel)"), fmt(model.distortion, 1));
        const pathBox = toy.querySelector("[data-tr-path]");
        if (selected == null) {
          pathBox.innerHTML = `<p class="toy-hint">${L("点图上的一个点，看编码器问了哪些问题。", "Click a dot to see the questions the encoder asks.")}</p>`;
        } else {
          const { leaf, path } = model.encode(model.pts[selected]);
          const back = sp.from(leaf.center).map(v => Math.round(v));
          const orig = pairs[selected];
          pathBox.innerHTML = `<p><b>${L("输入", "Input")}</b> a = ${orig[0]}, b = ${orig[1]}</p>` +
            (path.length ? `<ol>${path.map(q => `<li><code>${sp.short[q.axis]} &lt; ${fmt(q.t, 1)} ?</code> → ${q.yes ? L("是", "yes") : L("否", "no")}</li>`).join("")}</ol>`
              : `<p>${L("没有问题可问：只有一个叶子。", "No questions to ask: there is only one leaf.")}</p>`) +
            `<p><b>${L("代码 z", "Code z")}</b> ${L("叶子", "leaf")} ${leaf.k + 1} / ${model.leaves.length} · <b>${L("解码", "Decoded")}</b> a ≈ ${back[0]}, b ≈ ${back[1]}</p>`;
        }
      };
      slider.addEventListener("input", draw);
      toy.addEventListener("click", event => {
        const dot = event.target.closest?.("[data-pt]");
        if (!dot) return;
        selected = Number(dot.dataset.pt);
        draw();
      });
      draw();
    },
  });
})();
