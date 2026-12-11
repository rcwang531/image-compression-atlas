"use strict";

const side = 8;
const samples = {
  edge: ["斜边", "Diagonal edge"],
  gradient: ["渐变", "Gradient"],
  texture: ["细纹", "Fine texture"],
};
const clampPixel = value => Math.max(0, Math.min(255, Math.round(value)));
const emptyBlock = () => Array.from({ length: side }, () => Array(side).fill(0));

function sampleBlock(kind) {
  return emptyBlock().map((row, y) => row.map((_, x) => {
    if (kind === "gradient") return 30 + 17 * x + 10 * y;
    if (kind === "texture") return 82 + 13 * x + (x % 2 ? 47 : -23) + (y % 2 ? 17 : -9);
    return x + y * 0.75 < 6.5 ? 35 + 8 * y + 4 * x : 210 - 5 * y + 3 * x;
  }));
}

const basis = emptyBlock().map((row, frequency) => row.map((_, x) =>
  (frequency === 0 ? 1 / Math.sqrt(8) : 0.5) * Math.cos((2 * x + 1) * frequency * Math.PI / 16)
));

const jpegLuma = [
  [16,11,10,16,24,40,51,61], [12,12,14,19,26,58,60,55],
  [14,13,16,24,40,57,69,56], [14,17,22,29,51,87,80,62],
  [18,22,37,56,68,109,103,77], [24,35,55,64,81,104,113,92],
  [49,64,78,87,103,121,120,101], [72,92,95,98,112,100,103,99],
];

function maxError(original, decoded) {
  return Math.max(...original.flatMap((row, y) => row.map((value, x) => Math.abs(value - decoded[y][x]))));
}

function jpegBlock(original, quality) {
  const scale = quality < 50 ? 5000 / quality : 200 - 2 * quality;
  const steps = jpegLuma.map(row => row.map(value => Math.min(255, Math.max(1, Math.floor((value * scale + 50) / 100)))));
  const coefficients = emptyBlock();
  for (let v = 0; v < side; v++) {
    for (let u = 0; u < side; u++) {
      let sum = 0;
      for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
          sum += (original[y][x] - 128) * basis[v][y] * basis[u][x];
        }
      }
      coefficients[v][u] = Math.round(sum / steps[v][u]);
    }
  }
  const decoded = emptyBlock().map((row, y) => row.map((_, x) => {
    let sum = 128;
    for (let v = 0; v < side; v++) {
      for (let u = 0; u < side; u++) {
        sum += coefficients[v][u] * steps[v][u] * basis[v][y] * basis[u][x];
      }
    }
    return clampPixel(sum);
  }));
  return { coefficients, decoded };
}

function paeth(left, up, corner) {
  const estimate = left + up - corner;
  const distances = [left, up, corner].map(value => Math.abs(estimate - value));
  return [left, up, corner][distances.indexOf(Math.min(...distances))];
}

const pngPredictors = {
  None: () => 0,
  Sub: left => left,
  Up: (_, up) => up,
  Average: (left, up) => Math.floor((left + up) / 2),
  Paeth: paeth,
};

function pngFilter(source, predict) {
  const filtered = emptyBlock();
  const decoded = emptyBlock();
  const at = (block, x, y) => x < 0 || y < 0 ? 0 : block[y][x];
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const p = predict(at(source, x - 1, y), at(source, x, y - 1), at(source, x - 1, y - 1));
      filtered[y][x] = (source[y][x] - p + 256) % 256;
      const q = predict(at(decoded, x - 1, y), at(decoded, x, y - 1), at(decoded, x - 1, y - 1));
      decoded[y][x] = (q + filtered[y][x]) % 256;
    }
  }
  return { filtered, decoded };
}

function haarLine(line, inverse) {
  const half = line.length / 2;
  const result = Array(line.length);
  for (let i = 0; i < half; i++) {
    if (inverse) {
      const detail = line[i + half];
      const even = line[i] - Math.floor(detail / 2);
      result[2 * i] = even;
      result[2 * i + 1] = even + detail;
    } else {
      const detail = line[2 * i + 1] - line[2 * i];
      result[i] = line[2 * i] + Math.floor(detail / 2);
      result[i + half] = detail;
    }
  }
  return result;
}

function haarBlock(original, inverse = false) {
  const block = original.map(row => [...row]);
  const sizes = inverse ? [2, 4, 8] : [8, 4, 2];
  for (const size of sizes) {
    const rows = () => {
      for (let y = 0; y < size; y++) {
        block[y].splice(0, size, ...haarLine(block[y].slice(0, size), inverse));
      }
    };
    const columns = () => {
      for (let x = 0; x < size; x++) {
        const line = haarLine(block.slice(0, size).map(row => row[x]), inverse);
        line.forEach((value, y) => { block[y][x] = value; });
      }
    };
    if (inverse) {
      columns();
      rows();
    } else {
      rows();
      columns();
    }
  }
  return block;
}

function residualBlock(original, delta) {
  const base = emptyBlock().map((row, y) => row.map((_, x) => {
    const x0 = x - x % 2;
    const y0 = y - y % 2;
    return Math.round((original[y0][x0] + original[y0][x0 + 1] +
      original[y0 + 1][x0] + original[y0 + 1][x0 + 1]) / 4);
  }));
  const stride = 2 * delta + 1;
  const residual = original.map((row, y) => row.map((value, x) =>
    stride * Math.round((value - base[y][x]) / stride)
  ));
  const decoded = base.map((row, y) => row.map((value, x) => clampPixel(value + residual[y][x])));
  return { base, residual, decoded };
}

function draw(canvas, block, mode = "gray") {
  canvas.width = side;
  canvas.height = side;
  canvas.labBlock = block;
  const context = canvas.getContext("2d");
  if (!context) return;
  const frame = context.createImageData(side, side);
  let i = 0;
  for (const value of block.flat()) {
    if (mode === "gray") {
      const gray = clampPixel(value);
      frame.data.set([gray, gray, gray, 255], i);
    } else {
      // Every nonzero value gets at least 35% brightness, so a ±1 square is clearly lit and
      // counting the lit squares gives the same number as the readout.
      const intensity = value === 0 ? 0 : 0.35 + 0.65 * Math.min(1, Math.log1p(Math.abs(value)) / 5);
      const tint = value < 0 ? [239, 149, 137] : [211, 239, 168];
      frame.data.set([24, 41, 45, 255].map((c, k) => k === 3 ? 255 : Math.round(c + intensity * (tint[k] - c))), i);
    }
    i += 4;
  }
  context.putImageData(frame, 0, 0);
}

// Panels: [title, hint] pairs; the hint is a short plain-language line under the picture.
const figures = panels => panels.map(([label, hint]) =>
  '<figure><canvas role="img" aria-label="' + label + '"></canvas><figcaption>' + label +
  (hint ? '<small style="display:block;font-size:.8rem;opacity:.85;line-height:1.3;margin-top:2px">' + hint + "</small>" : "") +
  '<small data-cell style="display:block;font-size:.78rem;font-family:var(--mono);min-height:1.2em;opacity:.9"></small>' +
  "</figcaption></figure>"
).join("");

// Hover or tap a square to read its number under the picture.
function inspectCells(canvases) {
  canvases.forEach(canvas => {
    const out = canvas.closest("figure")?.querySelector("[data-cell]");
    if (!out) return;
    const show = event => {
      const box = canvas.getBoundingClientRect();
      const x = Math.floor((event.clientX - box.left) / box.width * side);
      const y = Math.floor((event.clientY - box.top) / box.height * side);
      const value = canvas.labBlock?.[y]?.[x];
      if (value === undefined) return;
      out.textContent = localized("第 " + (y + 1) + " 行第 " + (x + 1) + " 列：", "row " + (y + 1) + ", col " + (x + 1) + ": ") + value;
    };
    canvas.addEventListener("pointermove", show);
    canvas.addEventListener("pointerdown", show);
    canvas.addEventListener("pointerleave", event => { if (event.pointerType === "mouse") out.textContent = ""; });
  });
}

const averageError = (original, decoded) =>
  original.flat().reduce((sum, value, i) => sum + Math.abs(value - decoded.flat()[i]), 0) / 64;

// "How to read it" items shared by the block labs.
const grayLegend = () => ["linear-gradient(90deg,#000,#fff)", localized("灰度图：每个小方格是 1 个像素（放大显示），越白越亮", "gray pictures: each square is one pixel (enlarged); whiter = brighter")];
const heatLegend = () => [
  ["#18292d", localized("彩色面板：深色 = 0", "colored panel: dark = 0")],
  ["#d3efa8", localized("绿 = 正数", "green = positive")],
  ["#ef9589", localized("红 = 负数", "red = negative")],
  ["<span></span>", localized("颜色越亮，数值的绝对值越大", "the brighter the color, the bigger the number")],
];

function entropyLab(container) {
  const N = 100;
  const realLabel = localized("真实数据：残差为 0 的比例", "Real data: share of residuals that are 0");
  const modelLabel = localized("编码器的模型以为的比例", "What the coder's model believes");
  const hosted = container.closest(".toy")?.querySelector(".guide");
  const presets = [
    ["fair", 50, 50, localized("五五开", "50 / 50")],
    ["skewed", 90, 90, localized("0 占 90%", "0 is 90%")],
    ["extreme", 99, 99, localized("0 占 99%", "0 is 99%")],
    ["wrong", 90, 60, localized("模型猜错了", "Model is wrong")],
  ];
  container.innerHTML = `
    ${hosted ? "" : guide({
      shows: localized(
        "一条消息里有 100 个残差，每个要么是 0，要么是“非 0”（为了简单只分两类）。编码器有一张<b>价目表</b>：模型认为概率为 p 的值，要付 −log₂ p 比特。下面两条带子把这 100 个残差一个个排开，<b>每块的宽度就是它花的比特</b>，所以带子的总长度就是文件大小。",
        "A message holds 100 residuals; each is either 0 or “not 0” (two kinds only, to keep it simple). The coder has a <b>price list</b>: a value the model gives probability p costs −log₂ p bits. The two strips below lay the 100 residuals out one by one, and <b>each block is as wide as the bits it costs</b>, so a strip's total length is the file size."),
      tries: [
        { do: localized("先看五五开", "Start with 50 / 50"), set: { target: "[data-preset=fair]", value: "click" },
          see: localized("两种值各占一半，价格都是 −log₂ 0.5 = 1 bit。两条带子一样长（100 bit）：数据没有偏向，就没什么可省。",
            "Each kind is half the data, so each costs −log₂ 0.5 = 1 bit. Both strips are the same length (100 bits): when the data has no lean, there is nothing to save.") },
        { do: localized("让 0 占 90%", "Make 0 be 90%"), set: { target: "[data-preset=skewed]", value: "click" },
          see: localized("0 变成细条（0.152 bit），非 0 变成宽块（3.32 bit）。宽块只有 10 个，细条有 90 个，总长 46.9 bit，不到固定编码的一半。常见的变便宜，少见的变贵，总账更省。",
            "Zeros become slivers (0.152 bits) and non-zeros wide blocks (3.32 bits). There are only 10 wide blocks and 90 slivers, totalling 46.9 bits, less than half the fixed code. Common gets cheap, rare gets expensive, and the total drops.") },
        { do: localized("让 0 占 99%", "Make 0 be 99%"), set: { target: "[data-preset=extreme]", value: "click" },
          see: localized("99 个 0 几乎没有宽度，只剩 1 个很贵的非 0（6.6 bit），总长约 8 bit。这就是“预测得好 → 残差几乎全是 0 → 文件很小”。",
            "The 99 zeros nearly vanish; what is left is one expensive non-zero (6.6 bits), about 8 bits in total. That is “good prediction → residuals almost all 0 → tiny file”.") },
        { do: localized("让模型猜错：数据里 0 占 90%，模型却以为只有 60%", "Make the model wrong: the data is 90% zeros, but the model believes 60%"), set: { target: "[data-preset=wrong]", value: "click" },
          see: localized("价目表按错误的 60% 定价，0 不够便宜。总长约 80 bit，而用正确概率只要 46.9 bit：多付的约 33 bit 就是模型的错误（KL 散度）。好的编码器不够，还要<b>好的概率模型</b>，这正是后面学习型模型在做的事。",
            "The price list uses the wrong 60%, so zeros are not cheap enough. The total is about 80 bits, versus 46.9 with the right odds: the extra ~33 bits is the price of the model's mistake (the KL divergence). A good coder is not enough; you need a <b>good probability model</b>, which is what the learned models later on are for.") },
      ],
      reassure: localized("不到 1 bit 的价格是平均意义上的：算术编码和 ANS 把很多残差打包成一个码，总长就等于带子的长度（只差零点几比特）。公式不用背，看带子变短就行。",
        "A price below 1 bit is meant on average: arithmetic coding and ANS pack many residuals into one code, and the total matches the strip's length to within a fraction of a bit. No need to memorize the formula; just watch the strip shrink."),
    })}
    <div class="ent-presets" role="group" aria-label="${localized("预设", "Presets")}">${presets.map(([key, , , label]) =>
      `<button type="button" class="ent-preset" data-preset="${key}">${label}</button>`).join("")}</div>
    <div class="lab-controls">
      <label><span>${realLabel} <output data-out="real"></output></span>
        <input type="range" data-real min="50" max="99" value="80" aria-label="${realLabel}"></label>
      <label><span>${modelLabel} <output data-out="model"></output> <small data-linked style="color:var(--muted)"></small></span>
        <input type="range" data-model min="50" max="99" value="80" aria-label="${modelLabel}"></label>
    </div>
    <div class="ent-grid">
      <figure class="ent-price"><figcaption>${localized("① 价目表：概率 → 比特", "① Price list: probability → bits")}</figcaption><div data-price></div></figure>
      <figure class="ent-strips"><figcaption>${localized("② 同样 100 个残差，按两种价格付账（块宽 = 比特数）", "② The same 100 residuals, paid two ways (block width = bits)")}</figcaption><div data-strips></div></figure>
    </div>
    ${legend([["#d3efa8", localized("残差 = 0", "residual = 0")], ["#265d49", localized("残差 ≠ 0", "residual ≠ 0")], ["#e3e9e5", localized("固定编码：每个 1 bit", "fixed code: 1 bit each")]])}
    <p class="ent-sum" aria-live="polite"></p>
    <p class="explain" data-lab-explain></p>`;

  const real = container.querySelector("[data-real]");
  const model = container.querySelector("[data-model]");
  let linked = true;
  const fmt = (v, d = 3) => v.toFixed(d);
  const cost = p => -Math.log2(p);

  function priceSvg(q, p) {
    const W = 300, H = 210, l = 40, r = 12, t = 14, b = 34, maxBits = 7;
    const X = v => l + v * (W - l - r), Y = bits => t + (1 - Math.min(bits, maxBits) / maxBits) * (H - t - b);
    let d = "";
    for (let i = 0; i <= 200; i++) { const v = 0.0079 + i * (1 - 0.0079) / 200; d += (i ? "L" : "M") + X(v).toFixed(1) + " " + Y(cost(v)).toFixed(1); }
    const grid = [0, 1, 2, 3, 4, 5, 6, 7].map(k => `<line x1="${l}" x2="${W - r}" y1="${Y(k)}" y2="${Y(k)}" stroke="#e3e9e5"/><text x="${l - 6}" y="${Y(k) + 4}" text-anchor="end" class="ent-axis">${k}</text>`).join("");
    const xt = [0, .25, .5, .75, 1].map(v => `<text x="${X(v)}" y="${H - b + 16}" text-anchor="middle" class="ent-axis">${v}</text>`).join("");
    const dot = (v, fill, label, anchor) => `<line x1="${X(v)}" x2="${X(v)}" y1="${Y(0)}" y2="${Y(cost(v))}" stroke="${fill}" stroke-dasharray="3 3"/>` +
      `<circle cx="${X(v)}" cy="${Y(cost(v))}" r="6" fill="${fill}" stroke="#fcfdfb" stroke-width="2"/>` +
      `<text x="${X(v) + (anchor === "start" ? 9 : -9)}" y="${Y(cost(v)) - 8}" text-anchor="${anchor}" class="ent-dot">${label}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(localized("价格曲线：比特 = −log₂ p", "Price curve: bits = −log₂ p"))}">${grid}${xt}
      <path d="${d}" fill="none" stroke="#53636a" stroke-width="2"/>
      ${dot(q, "#9bc46a", localized("0：", "0: ") + fmt(cost(q), 2) + " bit", q > 0.6 ? "end" : "start")}
      ${dot(1 - q, "#265d49", localized("非 0：", "≠0: ") + fmt(cost(1 - q), 2) + " bit", "start")}
      <text x="${(l + W - r) / 2}" y="${H - 4}" text-anchor="middle" class="ent-axis">${localized("模型给的概率 p", "probability p the model gives")}</text>
      <text x="10" y="${t + 70}" transform="rotate(-90 10 ${t + 70})" text-anchor="middle" class="ent-axis">${localized("价格（bit）", "price (bits)")}</text></svg>`;
  }

  function stripSvg(p, q) {
    const zeros = Math.round(N * p);
    // Spread the non-zeros evenly through the message (deterministic, so the picture is stable).
    const seq = Array.from({ length: N }, (_, i) => Math.floor((i + 1) * (N - zeros) / N) > Math.floor(i * (N - zeros) / N));
    const priceZero = cost(q), priceOther = cost(1 - q);
    const total = zeros * priceZero + (N - zeros) * priceOther;
    const best = zeros * cost(zeros / N || 1e-9) + (N - zeros) * (N - zeros ? cost((N - zeros) / N) : 0);
    const W = 560, l = 4, maxBits = Math.max(N, total) * 1.02, scale = (W - l - 8) / maxBits;
    const row = (y, widths, colors, label) => {
      let x = l, out = `<text x="${l}" y="${y - 6}" class="ent-row">${label}</text>`;
      widths.forEach((w, i) => { out += `<rect x="${x.toFixed(2)}" y="${y}" width="${Math.max(w * scale - 0.6, 0.6).toFixed(2)}" height="26" fill="${colors[i]}"/>`; x += w * scale; });
      return out + `<text x="${Math.min(x + 6, W - 4)}" y="${y + 18}" class="ent-total" text-anchor="${x + 70 > W ? "end" : "start"}">${fmt(widths.reduce((a, c) => a + c, 0), 1)} bit</text>`;
    };
    const fixed = row(26, seq.map(() => 1), seq.map((o, i) => i % 2 ? "#e3e9e5" : "#d3dbd6"), localized("固定编码：不管概率，每个 1 bit", "Fixed code: ignore probabilities, 1 bit each"));
    const priced = row(88, seq.map(o => o ? priceOther : priceZero), seq.map(o => o ? "#265d49" : "#d3efa8"),
      localized("按价目表付账（算术编码 / ANS）", "Paid by the price list (arithmetic coding / ANS)"));
    const bestX = l + best * scale;
    const bestMark = Math.abs(total - best) > 0.5
      ? `<line x1="${bestX}" x2="${bestX}" y1="80" y2="122" stroke="#9c642e" stroke-width="2" stroke-dasharray="4 3"/><text x="${bestX}" y="136" text-anchor="middle" class="ent-best">${localized("用正确概率能做到：", "with the right odds: ")}${fmt(best, 1)}</text>`
      : "";
    return { svg: `<svg viewBox="0 0 ${W} 142" role="img" aria-label="${esc(localized("两种编码的总长度对比", "Total length of the two codes"))}">${fixed}${priced}${bestMark}</svg>`, zeros, total, best, priceZero, priceOther };
  }

  const render = () => {
    if (linked) model.value = real.value;
    const p = Number(real.value) / 100, q = Number(model.value) / 100;
    container.querySelector("[data-out=real]").textContent = real.value + "%";
    container.querySelector("[data-out=model]").textContent = model.value + "%";
    container.querySelector("[data-linked]").textContent = linked ? localized("（跟随真实数据，可单独拖动）", "(follows the data until you drag it)") : "";
    container.querySelector("[data-price]").innerHTML = priceSvg(q, p);
    const s = stripSvg(p, q);
    container.querySelector("[data-strips]").innerHTML = s.svg;
    const ones = N - s.zeros;
    container.querySelector(".ent-sum").innerHTML = localized(
      `总长 = ${s.zeros} 个 0 × ${fmt(s.priceZero)} + ${ones} 个非 0 × ${fmt(s.priceOther)} = <b>${fmt(s.total, 1)} bit</b>，平均每个残差 <b>${fmt(s.total / N)} bit</b>（固定编码：1.000）`,
      `Total = ${s.zeros} zeros × ${fmt(s.priceZero)} + ${ones} non-zeros × ${fmt(s.priceOther)} = <b>${fmt(s.total, 1)} bits</b>, i.e. <b>${fmt(s.total / N)} bits per residual</b> (fixed code: 1.000)`);
    const gap = s.total - s.best;
    container.querySelector("[data-lab-explain]").innerHTML = gap > 0.5
      ? localized(
        `模型的价格按 ${model.value}% 定，可数据里 0 实际占 ${real.value}%。用正确的概率只要 ${fmt(s.best, 1)} bit，现在多付了 <b>${fmt(gap, 1)} bit</b>。这笔“猜错税”平均到每个残差就是 ${term("kl-divergence", "KL 散度")}（${fmt(gap / N)} bit）。把第二个滑块拖回 ${real.value}% 就能消掉它。`,
        `The model prices things as if 0 were ${model.value}%, but the data is really ${real.value}% zeros. The right odds would cost ${fmt(s.best, 1)} bits, so you now pay <b>${fmt(gap, 1)} extra bits</b>. Per residual, that “wrong-guess tax” is the ${term("kl-divergence")} (${fmt(gap / N)} bits). Drag the second slider back to ${real.value}% to remove it.`)
      : p === 0.5
        ? localized("两种值一样常见，价格都是 1 bit，按价目表付账并不比固定编码省。把第一个滑块往右拖，让 0 更常见。",
          "Both kinds are equally common, so both cost 1 bit, and paying by the price list saves nothing over the fixed code. Drag the first slider right to make 0 more common.")
        : localized(
          `价格用的是正确的概率，所以这已经是最好的结果：平均 ${fmt(s.total / N)} bit 就是这份数据的${term("entropy", "熵")}。比固定编码省了 ${Math.round(100 - s.total)}%。`,
          `The prices use the right probabilities, so this is already the best possible: ${fmt(s.total / N)} bits on average is the ${term("entropy")} of this data, ${Math.round(100 - s.total)}% less than the fixed code.`);
  };
  real.addEventListener("input", render);
  model.addEventListener("input", () => { linked = false; render(); });
  container.querySelectorAll(".ent-preset").forEach(button => button.addEventListener("click", () => {
    const [, r, m] = presets.find(([key]) => key === button.dataset.preset);
    real.value = r; model.value = m; linked = r === m; render();
  }));
  render();
}

// BB-ANS / Bit-Swap: an exact toy ledger (where the refund comes from, and why it equals −ELBO),
// then the stack height while coding one image with L latent layers (why Bit-Swap needs fewer initial bits).
function bitsBackLab(container) {
  const PZ = 3, PX = 10;          // prior over 8 styles = 3 bits; coding x given a fitting style = 10 bits
  const presets = [
    ["one", 0, 0, localized("只有 1 种风格说得通", "Only 1 style fits")],
    ["four", 2, 2, localized("4 种都说得通，编码器在 4 种里抽", "4 fit, encoder draws among 4")],
    ["narrow", 3, 1, localized("8 种都说得通，编码器只在 2 种里抽", "8 fit, encoder draws among only 2")],
  ];
  container.innerHTML = `
    ${guide({
      shows: localized(
        "一个极小的“VAE”：隐藏变量 z 是 8 种“风格”之一，先验 p(z) 让每种各占 1/8（3 bit）。我们的图像 x 恰好能由其中 k 种风格同样好地生成，给定任一种，编码 x 要 10 bit。上半部分是一张账单：BB-ANS 先付 z 和 x 的钱，再拿回“抽签选 z”用掉的比特。下半部分看编码时比特栈的高度变化，比较 BB-ANS 和 Bit-Swap 需要预先垫多少比特。",
        "A tiny “VAE”: the hidden z is one of 8 “styles”, and the prior p(z) gives each 1/8 (3 bits). Our image x can be generated equally well by k of those styles; given any of them, coding x costs 10 bits. The top half is a bill: BB-ANS pays for z and for x, then gets back the bits it spent “drawing lots” to choose z. The bottom half follows the height of the bit stack while coding, comparing how many bits BB-ANS and Bit-Swap must have on the stack beforehand."),
      tries: [
        { do: localized("只有 1 种风格说得通", "Only 1 style fits"), set: { target: "[data-bb-preset=one]", value: "click" },
          see: localized("没有选择余地，抽签用不掉任何比特，退款为 0：付 3 + 10 = 13 bit。z 由 x 唯一决定时（比如超先验里的 z）就是这样。",
            "There is no choice to make, so the draw uses no bits and the refund is 0: you pay 3 + 10 = 13 bits. This is the case whenever z is fully determined by x, as with the hyperprior's z.") },
        { do: localized("4 种都说得通，编码器在这 4 种里均匀抽", "4 styles fit, and the encoder draws evenly among those 4"), set: { target: "[data-bb-preset=four]", value: "click" },
          see: localized("抽签用掉 log₂4 = 2 bit，解码时还回来，净花 11 bit，正好等于理想值 −log₂ p(x) = 11。编码器的 q(z|x) 等于真实后验时，bits-back 一点不浪费：−ELBO = −log p(x)。",
            "The draw uses log₂4 = 2 bits and decoding returns them, so the net is 11 bits, exactly the ideal −log₂ p(x) = 11. When the encoder's q(z|x) equals the true posterior, bits-back wastes nothing: −ELBO = −log p(x).") },
        { do: localized("8 种都说得通，编码器却只在 2 种里抽", "8 styles fit, but the encoder draws among only 2"), set: { target: "[data-bb-preset=narrow]", value: "click" },
          see: localized("只退回 1 bit，净 12 bit；理想是 10 bit。多出的 2 bit = log₂(8/2) 就是 KL(q‖真实后验)：编码器的后验太窄，ELBO 就松了。训练 VAE（最大化 ELBO）其实就是在缩小这笔浪费。",
            "Only 1 bit comes back, so the net is 12 bits against an ideal of 10. The extra 2 bits = log₂(8/2) are KL(q‖true posterior): the encoder's posterior is too narrow, so the ELBO is loose. Training a VAE (maximizing the ELBO) is exactly shrinking this waste.") },
        { do: localized("下半部分：把潜变量层数调到 4", "Bottom half: set the number of latent layers to 4"), set: { target: "[data-bb-layers]", value: "4" },
          see: localized("BB-ANS 一开始连抽 4 层，栈要先降 4 × 6 = 24 bit，这些必须事先垫好。Bit-Swap 抽一层就马上放回 x 或下一层的 z，栈只降 6 bit。两条线最后停在同一高度：总码长不变，省的只是开头要垫的比特。",
            "BB-ANS draws all 4 layers first, so the stack dips by 4 × 6 = 24 bits that must be there beforehand. Bit-Swap pushes x or the layer below right after each draw, so the stack only dips by 6 bits. Both lines end at the same height: the total length is unchanged; only the bits needed up front shrink.") },
      ],
      reassure: localized("数字是为了好算而挑的整数，真实模型里是成百上千比特，但账目的结构完全一样。看不懂公式也没关系：账单里“退回”那一格就是 bits-back 的全部秘密。",
        "The numbers are round values picked to be easy to add; real models deal in hundreds or thousands of bits, but the bookkeeping has exactly the same shape. If the formulas are unfamiliar, that is fine: the “refund” cell in the bill is the whole trick of bits-back."),
    })}
    <h3 class="bb-h">${localized("① 一张图的账单", "① The bill for one image")}</h3>
    <div class="ent-presets" role="group">${presets.map(([key, , , label]) => `<button type="button" class="ent-preset" data-bb-preset="${key}">${label}</button>`).join("")}</div>
    <div class="lab-controls">
      <label><span>${localized("能生成 x 的风格数 k", "Styles that can generate x, k")} <output data-out="k"></output></span>
        <input type="range" data-bb-k min="0" max="3" value="2"></label>
      <label><span>${localized("编码器 q(z|x) 在几种里均匀抽", "Encoder q(z|x) draws evenly among")} <output data-out="m"></output></span>
        <input type="range" data-bb-m min="0" max="2" value="2"></label>
    </div>
    <div data-bb-bill></div>
    <p class="ent-sum" data-bb-sum aria-live="polite"></p>
    <h3 class="bb-h">${localized("② 编码一张图时比特栈的高度：BB-ANS 与 Bit-Swap", "② Height of the bit stack while coding one image: BB-ANS vs Bit-Swap")}</h3>
    <p class="bb-note">${localized(
      "多层潜变量 x → z₁ → z₂ → … ：每层“抽”（pop）一个 z 借走 6 bit，“放”（push）x 花 40 bit，放每层 z 花 9 bit。栈高度跌到 0 以下的部分，必须事先垫上比特（initial bits）。",
      "A hierarchy x → z₁ → z₂ → …: each draw (pop) of a z borrows 6 bits, pushing x costs 40 bits, and pushing each layer's z costs 9 bits. Whatever the stack dips below 0 must be covered by bits put there beforehand (the initial bits).")}</p>
    <div class="lab-controls"><label><span>${localized("潜变量层数 L", "Latent layers L")} <output data-out="L"></output></span>
      <input type="range" data-bb-layers min="1" max="5" value="2"></label></div>
    <div data-bb-stack></div>
    ${legend([["#9c642e", localized("BB-ANS：先抽完所有层，再依次放回", "BB-ANS: draw every layer first, then push them back")], ["#4670a7", localized("Bit-Swap：抽一层，立刻放回下面一层", "Bit-Swap: draw a layer, then immediately push the one below")], ["#f6ecdd", localized("0 以下：必须预先垫的比特", "below 0: bits that must be there beforehand")]])}
    <p class="explain" data-bb-explain></p>`;

  const kIn = container.querySelector("[data-bb-k]"), mIn = container.querySelector("[data-bb-m]"), LIn = container.querySelector("[data-bb-layers]");

  function bill() {
    const lk = Number(kIn.value);
    mIn.max = lk;
    if (Number(mIn.value) > lk) mIn.value = lk;
    const lm = Number(mIn.value), k = 2 ** lk, m = 2 ** lm;
    container.querySelector("[data-out=k]").textContent = k + localized(" 种", "");
    container.querySelector("[data-out=m]").textContent = m + localized(" 种", "");
    const W = 600, l = 168, unit = (W - l - 70) / 13, h = 26;
    const seg = (x, w, fill, text, light) => `<rect x="${l + x * unit}" y="0" width="${Math.max(w * unit - 1, 0)}" height="${h}" fill="${fill}" rx="3"/>` +
      (w > 0.6 ? `<text x="${l + (x + w / 2) * unit}" y="17" text-anchor="middle" class="bb-seg${light ? " bb-light" : ""}">${text}</text>` : "");
    const row = (y, label, body, total) => `<g transform="translate(0 ${y})"><text x="${l - 8}" y="17" text-anchor="end" class="ent-row">${label}</text>${body}` +
      `<text x="${W - 4}" y="17" text-anchor="end" class="ent-total">${total} bit</text></g>`;
    const refund = lm;
    const svg = `<svg viewBox="0 0 ${W} 132" role="img" aria-label="${esc(localized("bits-back 账单", "bits-back bill"))}">
      ${row(4, localized("先发 z 再发 x（不退款）", "Send z, then x (no refund)"), seg(0, PZ, "#4670a7", "z: 3", true) + seg(PZ, PX, "#9c642e", "x|z: 10", true), PZ + PX)}
      ${row(48, "BB-ANS", seg(0, PZ, "#4670a7", "z: 3", true) + seg(PZ, PX, "#9c642e", "x|z: 10", true) +
        (refund ? `<rect x="${l + (PZ + PX - refund) * unit}" y="0" width="${refund * unit - 1}" height="${h}" fill="url(#bb-hatch)" stroke="#9c642e" rx="3"/><text x="${l + (PZ + PX - refund / 2) * unit}" y="17" text-anchor="middle" class="bb-seg">−${refund}</text>` : ""), PZ + PX - refund)}
      ${row(92, localized("理想：−log₂ p(x)", "Ideal: −log₂ p(x)"), `<rect x="${l}" y="0" width="${(PZ + PX - lk) * unit - 1}" height="${h}" fill="#d3efa8" stroke="#265d49" rx="3"/><text x="${l + (PZ + PX - lk) * unit / 2}" y="17" text-anchor="middle" class="bb-seg">${localized("p(x) = k/8 × 2⁻¹⁰", "p(x) = k/8 × 2⁻¹⁰")}</text>`, PZ + PX - lk)}
      <defs><pattern id="bb-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fcfdfb"/><line x1="0" y1="0" x2="0" y2="6" stroke="#9c642e" stroke-width="2"/></pattern></defs></svg>`;
    container.querySelector("[data-bb-bill]").innerHTML = svg;
    const gap = lk - lm;
    container.querySelector("[data-bb-sum]").innerHTML = localized(
      `净码长 = 付 z ${PZ} + 付 x ${PX} − 退回 log₂${m} = ${refund} → <b>${PZ + PX - refund} bit</b> = −ELBO。理想 −log₂ p(x) = ${PZ + PX - lk} bit，差距 <b>${gap} bit</b> = KL(q(z|x) ‖ p(z|x))` + (gap ? "：编码器的后验比真实后验窄。" : "：q 等于真实后验，一点不浪费。"),
      `Net length = pay z ${PZ} + pay x ${PX} − refund log₂${m} = ${refund} → <b>${PZ + PX - refund} bits</b> = −ELBO. The ideal −log₂ p(x) is ${PZ + PX - lk} bits; the gap of <b>${gap} bit${gap === 1 ? "" : "s"}</b> = KL(q(z|x) ‖ p(z|x))` + (gap ? ": the encoder's posterior is narrower than the true one." : ": q equals the true posterior, so nothing is wasted."));
  }

  function trace(L, swap) {
    const ops = [];
    if (!swap) {
      for (let i = 1; i <= L; i++) ops.push(["−z" + sub(i), -6]);
      ops.push(["+x", 40]);
      for (let i = 1; i <= L; i++) ops.push(["+z" + sub(i), 9]);
    } else {
      ops.push(["−z₁", -6], ["+x", 40]);
      for (let i = 2; i <= L; i++) ops.push(["−z" + sub(i), -6], ["+z" + sub(i - 1), 9]);
      ops.push(["+z" + sub(L), 9]);
    }
    let h = 0; const pts = [0];
    ops.forEach(([, d]) => pts.push(h += d));
    return { ops, pts, dip: -Math.min(...pts) };
  }
  const sub = i => "₀₁₂₃₄₅₆₇₈₉"[i];

  function stack() {
    const L = Number(LIn.value);
    container.querySelector("[data-out=L]").textContent = L;
    const bb = trace(L, false), bs = trace(L, true);
    const W = 600, H = 250, l = 44, r = 16, t = 16, b = 40, top = 40 + 3 * 5 + 10, bottom = -6 * 5 - 4;
    const n = bb.ops.length, X = i => l + i * (W - l - r) / n, Y = v => t + (top - v) / (top - bottom) * (H - t - b);
    const line = (tr, color, dy) => `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${tr.pts.map((v, i) => X(i).toFixed(1) + "," + Y(v).toFixed(1)).join(" ")}"/>` +
      tr.pts.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3.5" fill="${color}"/>`).join("") +
      tr.ops.map(([name], i) => `<text x="${(X(i) + X(i + 1)) / 2}" y="${H - b + 14 + dy}" text-anchor="middle" class="bb-op" fill="${color}">${name}</text>`).join("");
    const ticks = [-30, -20, -10, 0, 10, 20, 30, 40, 50, 60].filter(v => v >= bottom && v <= top)
      .map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v ? "#e3e9e5" : "#53636a"}"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end" class="ent-axis">${v}</text>`).join("");
    const dipMark = (tr, color, label) => `<text x="${W - r}" y="${Y(-tr.dip) + 14}" text-anchor="end" class="bb-dip" fill="${color}">${label} ${tr.dip} bit</text><line x1="${l}" x2="${W - r}" y1="${Y(-tr.dip)}" y2="${Y(-tr.dip)}" stroke="${color}" stroke-dasharray="4 3"/>`;
    container.querySelector("[data-bb-stack]").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(localized("比特栈高度随编码步骤变化", "Bit-stack height over the coding steps"))}">
      <rect x="${l}" y="${Y(0)}" width="${W - l - r}" height="${Y(bottom) - Y(0)}" fill="#f6ecdd"/>${ticks}
      ${dipMark(bb, "#9c642e", localized("BB-ANS 需预垫", "BB-ANS needs"))}${bs.dip !== bb.dip ? dipMark(bs, "#4670a7", localized("Bit-Swap 需预垫", "Bit-Swap needs")) : ""}
      ${line(bb, "#9c642e", 0)}${line(bs, "#4670a7", 14)}
      <text x="12" y="${t + 80}" transform="rotate(-90 12 ${t + 80})" text-anchor="middle" class="ent-axis">${localized("栈高度（bit，相对开始）", "stack height (bits, vs start)")}</text></svg>`;
    const net = 40 + 3 * L;
    container.querySelector("[data-bb-explain]").innerHTML = localized(
      `两种顺序最后都净增 40 + ${L} × 9 − ${L} × 6 = <b>${net} bit</b>（就是 −ELBO），码长完全一样。区别在途中最低点：BB-ANS 要先垫 <b>${bb.dip} bit</b>（每层都要），Bit-Swap 只要 <b>${bs.dip} bit</b>（第一层）。对一串图像，只有第一张需要垫；但压单张图时，这些垫的比特就是纯粹的浪费，层数越多，Bit-Swap 省得越多。`,
      `Both orders end with the same net growth, 40 + ${L} × 9 − ${L} × 6 = <b>${net} bits</b> (the −ELBO), so the code length is identical. What differs is the lowest point along the way: BB-ANS needs <b>${bb.dip} bits</b> up front (every layer's draw), Bit-Swap only <b>${bs.dip} bits</b> (the first layer's). For a sequence of images only the first one needs them, but when compressing a single image those bits are pure waste, and the more layers, the more Bit-Swap saves.`);
  }

  kIn.addEventListener("input", bill);
  mIn.addEventListener("input", bill);
  LIn.addEventListener("input", stack);
  container.querySelectorAll("[data-bb-preset]").forEach(button => button.addEventListener("click", () => {
    const [, k, m] = presets.find(([key]) => key === button.dataset.bbPreset);
    kIn.value = k; mIn.max = k; mIn.value = m; bill();
  }));
  bill();
  stack();
}

const predictorGuess = {
  None: ["不猜（猜 0），残差就是像素本身", "no guess (guess 0), so the residual is the pixel itself"],
  Sub: ["猜它等于左边的像素", "guess = the pixel to the left"],
  Up: ["猜它等于上面的像素", "guess = the pixel above"],
  Average: ["猜左边和上面的平均", "guess = average of left and above"],
  Paeth: ["从左、上、左上三个邻居里挑最可能的一个", "guess = whichever of left, above, upper-left looks most likely"],
};

// What the residual lab's rough base picture stands in for on each milestone page.
function residualBaseNote() {
  const page = location.hash.split("/")[1];
  if (page === "bai") return localized(
    "这里用一个简单的 2×2 平均代替神经网络生成的粗略底图；按 δ 取整修正量这一步和论文是同一个思路。",
    "Here a simple 2×2 average stands in for the neural network's rough picture; the δ-bounded correction step is the same idea as in the paper.");
  if (page === "mentzer") return localized(
    "这里用一个简单的 2×2 平均代替 BPG 底图（论文用神经网络来编码修正量）。δ = 0 就是论文里的无损情形。",
    "Here a simple 2×2 average stands in for the BPG base picture (the paper uses a neural network to code the correction). δ = 0 is the paper's lossless case.");
  return localized(
    "真实编码器用更好的方法得到粗略图（小波、预测或神经网络）；这里用简单的 2×2 平均代替，修正量这一步是同一个思路。",
    "Real codecs make the rough picture with a better method (a wavelet, prediction, or a neural network); here a plain 2×2 average stands in for it, and the correction step is the same idea.");
}

function siteLab(container, type, mini = false) {
  if (type === "entropy") return entropyLab(container);
  if (type === "bitsback") return bitsBackLab(container);

  const toy = container.closest(".toy");
  const hostGuide = toy?.querySelector(".guide");
  const hostLegend = toy?.querySelector(".legend");
  const hostExplain = toy?.querySelector(".explain, .readout");
  const inputPanel = [localized("原图块", "Input block"), localized("要压缩的 8×8 像素", "the 8×8 pixels to compress")];
  const reconstruction = localized("重建图块", "Reconstruction");
  const maximumError = localized("最大像素误差 ", "Max pixel error ");
  const look = error => error === 0 ? localized("完全一样", "identical")
    : error <= 4 ? localized("几乎看不出", "practically invisible")
    : error <= 15 ? localized("轻微", "slight")
    : localized("明显可见", "clearly visible");
  const ofScale = error => error + localized(" / 255（", " of 255 (") + look(error) + localized("）", ")");
  const configs = {
    dct: {
      panels: [inputPanel,
        [localized("量化系数", "Quantized coefficients"), localized("真正要存的数；深色 = 0，几乎不占空间", "the numbers actually stored; dark = 0, nearly free")],
        [reconstruction, localized("解码器用这些数重建的结果", "what the decoder rebuilds from them")]],
      name: localized("JPEG 质量（1 最差，100 最好）", "JPEG quality (1 worst, 100 best)"),
      min: 1, max: 100, value: 40,
      intro: localized("JPEG 把 8×8 块换成 64 个余弦图样的权重（系数），再按质量决定的步长取整。质量越低，步长越大，越多系数变成 0，文件越小，误差也越大。",
        "JPEG turns an 8×8 block into 64 weights of cosine patterns (coefficients), then rounds them with a step set by quality. Lower quality means bigger steps, more zeros, a smaller file, and more error."),
      guide: {
        tries: [
          { do: localized("把质量拖到 95（斜边图块）", "Drag quality up to 95 (diagonal edge block)"), preset: { sample: "edge", value: 95 },
            see: localized("中间面板几乎全亮：64 个系数里 58 个非零（只有 6 个深色方格），最大误差只有 4。细节都在，但要存的数也多。",
              "The middle panel lights up almost everywhere: 58 of 64 coefficients are nonzero (only 6 dark squares) and the max error is only 4. All the detail survives, but there are many numbers to store.") },
          { do: localized("把质量拖到 10", "Drag quality down to 10"), preset: { sample: "edge", value: 10 },
            see: localized("只剩 8 个亮方格（非零系数），挤在左上角；右边的重建块糊成一团，最大误差 91。斜边需要很多高频图样，它们被取整成 0 了。",
              "Only 8 lit squares (nonzero coefficients) remain, crowded in the top-left; the reconstruction is a blurry blob with max error 91. The sharp edge needs many high-frequency patterns, and they were rounded to 0.") },
          { do: localized("质量 10，把示例图块换成“渐变”", "At quality 10, switch the sample block to Gradient"), preset: { sample: "gradient", value: 10 },
            see: localized("只需 2 个非零系数，最大误差 14，比斜边的 91 好得多。平滑的块只靠左上角几个低频图样就够了，所以 JPEG 很适合照片。",
              "Just 2 nonzero coefficients and a max error of 14, far better than the edge's 91. A smooth block needs only a few low-frequency patterns, which is why JPEG suits photos.") },
        ],
        reassure: localized("不用看懂每个系数。只看两件事：还剩多少非零系数（越少文件越小），以及右边的图有多糊。相邻的质量之间，最大误差可能因为取整跳动 1 左右：看大趋势，不必纠结单步。",
          "No need to understand each coefficient. Watch two things: how many nonzero coefficients remain (fewer = smaller file) and how blurry the right block gets. Between nearby qualities the max error can jump by about 1 because of rounding: follow the trend, not single steps."),
      },
      run: (source, setting, kind) => {
        const { coefficients, decoded } = jpegBlock(source, setting);
        const count = coefficients.flat().filter(Boolean).length;
        const error = maxError(source, decoded);
        return {
          blocks: [source, coefficients, decoded],
          message: localized("非零系数 ", "Nonzero coefficients ") + count + " / 64 · " + maximumError + ofScale(error),
          explain: localized(
            "质量 " + setting + "：64 个系数里 " + count + " 个在取整后仍非零，要存下来；另外 " + (64 - count) + " 个变成 0，几乎不占空间。最坏的像素差了 " + ofScale(error) + "。" +
              (kind === "texture" ? "细纹每两列、每两行精确重复，只需要很少几种余弦图样，所以即使质量 100 也最多 9 个非零系数。" : ""),
            "Quality " + setting + ": " + count + " of 64 coefficients are still nonzero after rounding and must be stored; the other " + (64 - count) + " became 0 and cost almost nothing. The worst pixel is off by " + ofScale(error) + "." +
              (kind === "texture" ? " The fine texture repeats exactly every two columns and rows, so it needs only a few cosine patterns: even at quality 100 there are at most 9 nonzero coefficients." : "")),
        };
      },
    },
    predict: {
      panels: [inputPanel,
        [localized("残差 = 像素 − 猜测", "Residual = pixel − guess"), localized("深色 = 猜对了（0）", "dark = guessed right (0)")],
        [reconstruction, localized("解码器做同样的猜测再加回残差", "decoder makes the same guess and adds the residual back")]],
      name: localized("预测滤波器（怎么猜）", "Prediction filter (how to guess)"),
      options: Object.keys(pngPredictors),
      optionLabel: option => option + " — " + localized(...{
        None: ["不猜", "no guess"], Sub: ["猜左边", "guess left"], Up: ["猜上面", "guess above"],
        Average: ["左和上的平均", "average of left and above"], Paeth: ["挑最像的邻居", "pick the best neighbor"],
      }[option]),
      defaultSample: "gradient",
      intro: localized("PNG 先用邻居猜每个像素，只存“差了多少”（残差）。猜得越准，残差越小、越重复，后面的压缩就越省。这一步完全无损。",
        "PNG guesses each pixel from its neighbors and stores only how far off the guess was (the residual). Better guesses give smaller, more repetitive residuals, which compress better. Nothing is lost."),
      guide: {
        tries: [
          { do: localized("从“渐变”+ None（不猜）开始", "Start with Gradient and None (no guess)"), preset: { sample: "gradient", value: "None" },
            see: localized("残差就是像素本身，中间面板到处都亮，平均残差大小 90.2。右下部分变红并不是亮度为负：PNG 按字节存残差，132 记成 132 − 256 = −124。",
              "The residual is just the pixel, so the middle panel is bright everywhere; average residual size 90.2. The lower-right part turns red, but brightness is not negative: PNG stores residuals as bytes, so 132 is stored as 132 − 256 = −124.") },
          { do: localized("把滤波器换成 Sub（猜左边）", "Switch the filter to Sub (guess left)"), preset: { sample: "gradient", value: "Sub" },
            see: localized("平均残差从 90.2 降到 23.0。中间面板除了最左一列，全是同一个颜色：每个像素都比左边亮 17，所以残差全是 17。",
              "The average residual drops from 90.2 to 23.0. Apart from the leftmost column, the middle panel is one even shade: every pixel is 17 brighter than its left neighbor, so every residual is 17.") },
          { do: localized("换成 Paeth", "Switch to Paeth"), preset: { sample: "gradient", value: "Paeth" },
            see: localized("平均残差只有 11.1，整块只出现 3 种不同的值（第一个像素 30，第一行 17，其余全是 10）。值越少越重复，越好压缩。",
              "The average residual is only 11.1 and the whole block uses just 3 different values (30 for the first pixel, 17 along the top row, 10 everywhere else). Fewer, more repetitive values compress best.") },
          { do: localized("Paeth 不变，把示例换成“斜边”", "With Paeth, switch the sample to Diagonal edge"), preset: { sample: "edge", value: "Paeth" },
            see: localized("除了最上一行和最左一列，平坦的地方残差很小（−5 到 4 之间），但沿着斜边有一串很亮的红、绿方格：边缘旁的猜测来自另一侧（暗猜亮、亮猜暗），所以残差很大。预测在边缘处最难。",
              "Away from the top row and left column, flat areas have tiny residuals (between −5 and 4), but a line of bright red and green squares runs along the diagonal: next to the edge the guess comes from the other side (dark guessing bright, or bright guessing dark), so the residual is large. Edges are where prediction struggles.") },
        ],
        reassure: localized("右边的图永远和左边一模一样（误差 0），这正是 PNG 无损的意思。只看中间面板和“平均残差大小”就够了。",
          "The right picture always equals the left one (error 0): that is what lossless means. Just watch the middle panel and the average residual size."),
      },
      run: (source, setting) => {
        const { filtered, decoded } = pngFilter(source, pngPredictors[setting]);
        const signed = filtered.map(row => row.map(value => value < 128 ? value : value - 256));
        const size = block => (block.flat().reduce((sum, value) => sum + Math.abs(value), 0) / 64).toFixed(1);
        const raw = pngFilter(source, pngPredictors.None).filtered.map(row => row.map(value => value < 128 ? value : value - 256));
        const distinct = new Set(signed.flat()).size;
        const wrapped = filtered.flat().some(value => value >= 128);
        return {
          blocks: [source, signed, decoded],
          message: localized("平均残差大小 ", "Average residual size ") + size(signed) +
            localized("（不猜时 " + size(raw) + "）", " (no guess: " + size(raw) + ")") +
            localized(" · 不同的残差值 ", " · Different residual values ") + distinct +
            " · " + maximumError + maxError(source, decoded),
          explain: localized(
            setting + "：" + predictorGuess[setting][0] + "。平均残差大小 " + size(signed) + "，共 " + distinct + " 种不同的值；越小、种类越少，越好压缩。" +
              (setting === "None" ? (wrapped ? "这里的红色不代表亮度为负：PNG 把残差存成 0–255 的字节，128 以上的值会回绕，比如 132 记成 132 − 256 = −124。" : "") : "上边缘和左边缘没有邻居（当作 0），那里的残差可能偏大。") + "重建误差为 0：无损。",
            setting + ": " + predictorGuess[setting][1] + ". Average residual size " + size(signed) + ", with " + distinct + " different values; smaller and fewer means easier to compress. " +
              (setting === "None" ? (wrapped ? "Red here does not mean negative brightness: PNG stores residuals as bytes (0–255), so values of 128 and above wrap around, e.g. 132 is stored as 132 − 256 = −124. " : "") : "Pixels on the top or left edge have no neighbor there (treated as 0), so their residuals can stay large. ") + "Reconstruction error 0: lossless."),
        };
      },
    },
    wave: {
      panels: [inputPanel,
        [localized("保留的小波系数", "Wavelet coefficients kept"), localized("左上 = 粗略缩略图，其余 = 细节；深色 = 0 或被丢掉", "top-left = coarse thumbnail, rest = details; dark = 0 or dropped")],
        [reconstruction, localized("只用保留的系数逆变换", "inverse transform of what was kept")]],
      name: localized("保留的细节层", "Detail levels retained"),
      min: 0, max: 3, value: 3, standaloneValue: 1,
      outputText: levels => levels + " · " + localized("保留左上 ", "keeps top-left ") + 2 ** levels + "×" + 2 ** levels,
      intro: localized("Haar 小波把 8×8 块拆成一张很小的粗略缩略图（左上角）加上三层细节。只保留几层细节，图就变成方块；三层都留着，就能原样还原。",
        "A Haar wavelet splits the 8×8 block into a tiny coarse thumbnail (top-left corner) plus three layers of detail. Keep fewer layers and the picture turns blocky; keep all three and it comes back exactly."),
      guide: {
        tries: [
          { do: localized("把滑块拖到 0（斜边图块）", "Drag the slider to 0 (diagonal edge block)"), preset: { sample: "edge", value: 0 },
            see: localized("只留 1 个数（整块的平均亮度），重建图变成一整块灰色，平均误差 69.4。",
              "Only 1 number is kept (the block's average brightness), so the reconstruction is one flat gray square; average error 69.4.") },
          { do: localized("拖到 2", "Drag it to 2"), preset: { sample: "edge", value: 2 },
            see: localized("保留左上 4×4 = 16 个数，重建图由 2×2 像素的小方块组成，平均误差降到 13.7。但最大误差反而升高了（1 层时 98，现在 125）：跨在斜边上的 2×2 小方块会把 3 个亮像素和 1 个暗像素平均，那个暗像素就差得很远。平均误差会变好，单个最坏像素却可能跳来跳去。",
              "16 numbers (the top-left 4×4) are kept and the reconstruction is made of 2×2-pixel squares; the average error falls to 13.7. But the max error went UP (98 at level 1, now 125): a 2×2 square that straddles the edge averages 3 bright pixels with 1 dark one, so that dark pixel ends up far off. Averages improve; the single worst pixel can jump around.") },
          { do: localized("保持 2，把示例换成“渐变”", "Keep it at 2 and switch the sample to Gradient"), preset: { sample: "gradient", value: 2 },
            see: localized("平滑的渐变在 2 层时平均误差只有 8.5、最大 14：没有锐利边缘时，粗略缩略图已经很像原图。",
              "At level 2 the smooth gradient has an average error of only 8.5 and a max of 14: without sharp edges, the coarse thumbnail already looks close.") },
          { do: localized("拖到 3", "Drag it to 3"), preset: { value: 3 },
            see: localized("64 个数全保留，重建和原图完全一样，误差 0：整数 lifting 是无损的。无论哪个示例都一样。",
              "All 64 numbers are kept and the reconstruction equals the input, error 0: integer lifting is lossless, whatever the sample.") },
        ],
        reassure: localized("系数的具体数值不重要。看右边的方块有多大，以及“平均误差”怎么变。",
          "The exact coefficient values do not matter. Watch how big the squares on the right are and how the average error changes."),
      },
      run: (source, levels) => {
        const decode = count => {
          const limit = 2 ** count;
          const transformed = haarBlock(source).map((row, y) => row.map((value, x) => x < limit && y < limit ? value : 0));
          return { transformed, decoded: haarBlock(transformed, true).map(row => row.map(clampPixel)) };
        };
        const limit = 2 ** levels;
        const { transformed, decoded } = decode(levels);
        const mean = averageError(source, decoded).toFixed(1);
        const worst = maxError(source, decoded);
        const before = levels > 0 ? maxError(source, decode(levels - 1).decoded) : 0;
        const rose = levels > 0 && levels < 3 && worst > before;
        const square = 8 / limit;
        return {
          blocks: [source, transformed, decoded],
          message: localized("保留的数 ", "Numbers kept ") + limit ** 2 + " / 64 · " + localized("平均误差 ", "Average error ") + mean + " · " + maximumError + worst,
          explain: levels === 3
            ? localized("三层细节全部保留：逆变换把原图块原样还原，误差 0。把滑块往左拖，看看丢掉细节会怎样。",
              "All three detail levels are kept, so the inverse transform rebuilds the block exactly (error 0). Drag the slider left to see what dropping detail does.")
            : levels === 0
            ? localized("只保留 1 个数：整块的平均亮度。其余全部设为 0，所以重建图是一整块平坦的灰色。平均每个像素差 " + mean + "，最坏的差 " + worst + "。",
              "Only 1 number is kept: the block's average brightness. Everything else is set to 0, so the reconstruction is one flat gray square. Pixels are off by " + mean + " on average, the worst by " + worst + ".")
            : localized(
              "只保留左上角 " + limit + "×" + limit + " = " + limit ** 2 + " 个数，其余细节设为 0。所以重建图由 " + square + "×" + square + " 像素的平坦方块组成。平均每个像素差 " + mean + "，最坏的差 " + worst + "。" +
                (rose ? "注意最大误差比少一层时（" + before + "）反而升高了：跨在边缘上的小方块把亮像素和暗像素平均在一起，个别像素会差得更远。平均误差变好了，单个最坏像素却可能跳来跳去。" : ""),
              "Only the top-left " + limit + "×" + limit + " = " + limit ** 2 + " numbers are kept; the other details are set to 0. So the reconstruction is made of flat " + square + "×" + square + "-pixel squares. Pixels are off by " + mean + " on average, the worst by " + worst + "." +
                (rose ? " Note the max error went UP compared with one level fewer (" + before + "): a small square straddling the edge averages bright and dark pixels together, so a single pixel can end up further off. The average improves; the single worst pixel can jump around." : "")),
        };
      },
    },
    residual: {
      panels: [inputPanel,
        [localized("底图", "Base"), localized("每 2×2 取平均：粗糙、有损", "average of each 2×2: rough, lossy")],
        [localized("量化残差", "Quantized residual"), localized("修正量 = 原图 − 底图，取整后发送；深色 = 0", "correction = input − base, rounded and sent; dark = 0")],
        [reconstruction, localized("底图 + 修正量", "base + correction")]],
      name: localized("允许误差 δ（每个像素最多差几级灰度）", "Allowed error δ (max gray levels any pixel may be off)"),
      min: 0, max: 25, value: 0,
      intro: localized("两阶段近无损：先发一张粗糙的底图，再发修正量。修正量取整到 2δ+1 的倍数，所以每个像素最多差 δ。真正发送的是“修正量 ÷ 步长”这个整数：δ 越大，这些数越小、越多变成 0，越省比特。",
        "Two-stage near-lossless coding: send a rough base picture, then a correction. The correction is rounded to a multiple of 2δ+1, so no pixel is off by more than δ. What is actually sent is the whole number “correction ÷ step”: a bigger δ makes these numbers smaller and turns more of them into 0, which saves bits.") +
        " " + residualBaseNote(),
      guide: {
        tries: [
          { do: localized("从 δ = 0 开始（斜边图块）", "Start at δ = 0 (diagonal edge block)"), preset: { sample: "edge", value: 0 },
            see: localized("底图很糊（斜边被抹平），修正量面板很亮，把每个像素都补准了：重建和原图一样，误差 0，但 64 个修正量没有一个是 0，发送的数平均 13.7。",
              "The base is rough (the edge is smeared), and the bright correction panel fixes every pixel exactly: the reconstruction equals the input, error 0, but none of the 64 corrections is 0 and the numbers sent average 13.7.") },
          { do: localized("把 δ 拖到 2", "Drag δ to 2"), preset: { sample: "edge", value: 2 },
            see: localized("修正量按 5 的倍数取整，26 / 64 个变成 0（面板变暗了一些），发送的数平均降到 2.6，实测最大误差 2，正好不超过 δ。",
              "Corrections are rounded to multiples of 5; 26 of 64 become 0 (the panel gets darker), the numbers sent average just 2.6, and the measured max error is 2, within δ.") },
          { do: localized("把 δ 拖到 6", "Drag δ to 6"), preset: { sample: "edge", value: 6 },
            see: localized("52 / 64 个修正量是 0，只剩斜边附近还有修正。最大误差 6：用很小的、有保证的误差换来大量的 0。",
              "52 of 64 corrections are 0; only the ones near the edge remain. Max error 6: a small, guaranteed error buys lots of zeros.") },
          { do: localized("把 δ 拖到 12", "Drag δ to 12"), preset: { sample: "edge", value: 12 },
            see: localized("仍然是 52 个 0，发送的数只从 0.9 降到 0.5，但最大误差涨到 12。剩下的修正量都很大（斜边处），再放宽也省不了多少：δ 不是越大越好。",
              "Still 52 zeros and the numbers sent shrink only from 0.9 to 0.5, but the max error rises to 12. The remaining corrections are large ones at the edge, so loosening further saves little: a bigger δ is not always better.") },
          { do: localized("δ = 6，把示例换成“细纹”", "At δ = 6, switch the sample to Fine texture"), preset: { sample: "texture", value: 6 },
            see: localized("一个 0 都没有（0 / 64）：细纹让每个像素都和 2×2 平均差很多。但发送的数平均从 41.5（δ = 0）降到 3.0，所以还是省了不少比特。纹理是最难的情形。",
              "Not a single zero (0 of 64): the stripes make every pixel differ a lot from its 2×2 average. But the numbers sent shrink from 41.5 (at δ = 0) to 3.0 on average, so bits are still saved. Texture is the hard case.") },
        ],
        reassure: localized("只要盯住三个数：有多少修正量是 0、发送的数平均多大（都是越多 / 越小越省），以及最大误差有没有超过 δ（永远不会）。",
          "Watch just three numbers: how many corrections are 0 and how big the numbers sent are (more zeros and smaller numbers = cheaper), and whether the max error ever exceeds δ (it never does)."),
      },
      run: (source, delta) => {
        const { base, residual, decoded } = residualBlock(source, delta);
        const zeros = residual.flat().filter(value => value === 0).length;
        const error = maxError(source, decoded);
        const stride = 2 * delta + 1;
        const sentSize = d => (residualBlock(source, d).residual.flat().reduce((sum, value) => sum + Math.abs(value) / (2 * d + 1), 0) / 64).toFixed(1);
        const sent = sentSize(delta);
        const exact = sentSize(0);
        return {
          blocks: [source, base, residual, decoded],
          message: localized("实测最大误差 ", "Measured max error ") + error + " ≤ " + delta +
            localized(" · 为 0 的修正量 ", " · Corrections that are 0: ") + zeros + " / 64" +
            localized(" · 发送的数平均 ", " · Numbers sent average ") + sent + (delta ? localized("（δ = 0 时 " + exact + "）", " (δ = 0: " + exact + ")") : "") +
            localized(" · 取整步长 2δ+1 = ", " · Rounding step 2δ+1 = ") + stride,
          explain: delta === 0
            ? localized("δ = 0：修正量原样发送（步长 1），重建和原图完全一样。没有节省：" + zeros + " / 64 个修正量是 0，发送的数平均 " + sent + "。把 δ 往右拖试试。",
              "δ = 0: corrections are sent exactly (step 1), so the reconstruction equals the input. No savings: " + zeros + " of 64 corrections are 0 and the numbers sent average " + sent + ". Try dragging δ to the right.")
            : localized(
              "δ = " + delta + "：每个修正量取整到 " + stride + " 的倍数，所以最多偏 " + delta + "。发送的是修正量 ÷ " + stride + "，平均 " + sent + "（δ = 0 时 " + exact + "）。" +
                (zeros === 0 ? "这里没有一个修正量被取整到 0：每个像素和 2×2 平均都差得较多。但发送的数变小了，仍然省比特。" : zeros + " / 64 个修正量变成 0，发送它们几乎不花比特。") +
                "实测最坏误差 " + error + "，不超过 δ，这是保证。",
              "δ = " + delta + ": each correction is rounded to a multiple of " + stride + ", so it is off by at most " + delta + ". What is sent is the correction ÷ " + stride + ", averaging " + sent + " (at δ = 0: " + exact + "). " +
                (zeros === 0 ? "No correction rounded all the way to 0 here: every pixel differs a lot from its 2×2 average. The numbers sent still got smaller, which saves bits. " : zeros + " of 64 corrections became 0 and cost almost nothing to send. ") +
                "The measured worst error is " + error + ", never more than δ: that is the guarantee."),
        };
      },
    },
  };

  const config = configs[type];
  const standalone = !toy && !mini;
  const startValue = standalone && config.standaloneValue !== undefined ? config.standaloneValue : config.value;
  const startSample = config.defaultSample ?? "edge";
  const rangeMarkup = '<input type="range" min="' + config.min + '" max="' + config.max + '" value="' + startValue + '" aria-label="' + config.name + '">';
  const optionsMarkup = options => options.map(option => '<option value="' + option + '">' + (config.optionLabel ? config.optionLabel(option) : option) + "</option>").join("");
  const sampleOptions = Object.entries(samples).map(([value, names]) =>
    '<option value="' + value + '"' + (value === startSample ? " selected" : "") + ">" + localized(...names) + "</option>"
  ).join("");
  const hintStyle = ' style="margin:8px 0 0;font-size:.82rem;color:#d3e4da;line-height:1.4"';
  // Each guide try sets the whole state (sample and setting) through a hidden preset button, so
  // "Do it for me" always reproduces exactly what its "What should I notice?" text describes.
  const tries = (config.guide?.tries ?? []).map((item, i) =>
    item.preset ? { ...item, set: { target: '[data-preset="' + i + '"]', value: "click" } } : item);
  if (mini) {
    container.innerHTML = '<div class="mini-panels">' + figures(config.panels.map(([label]) => [label])) +
      '</div><label class="mini-control">' + config.name.replace(/[（(].*$/, "").trim() + rangeMarkup + "<output></output></label>" +
      "<p" + hintStyle + ">" + localized(
        "中间的图：深色 = 0（几乎不占空间），绿 / 红 = 必须存下来的正 / 负数。往左拖：更多系数被取整成 0，右边的块变糊。",
        "Middle picture: dark = 0 (nearly free), green / red = positive / negative numbers that must be stored. Drag left: more coefficients round to 0 and the right block gets blurrier.") + "</p>" +
      '<p class="result" data-mini-result aria-live="polite"' + hintStyle.replace("margin:8px", "margin:4px") + "></p>";
    container.querySelectorAll("canvas").forEach(canvas => {
      canvas.style.border = "1px solid rgba(237,246,240,.45)";
      canvas.style.boxSizing = "border-box";
    });
  } else {
    const setting = config.options
      ? '<select data-setting aria-label="' + config.name + '">' + optionsMarkup(config.options) + "</select>"
      : rangeMarkup;
    const resetStyle = ' style="align-self:end;border:1px solid var(--line);background:var(--white);border-radius:6px;padding:3px 10px;font-size:.86rem"';
    container.innerHTML = (hostGuide ? "" : guide({ shows: config.intro, ...config.guide, tries })) +
      (hostGuide ? "" : '<span hidden>' + tries.map((item, i) => item.preset ? '<button type="button" data-preset="' + i + '" tabindex="-1"></button>' : "").join("") + "</span>") +
      '<div class="lab-controls"><label>' + localized("示例图块", "Sample block") + "<select data-sample>" + sampleOptions + "</select></label>" +
      "<label><span>" + config.name + " <output></output></span>" + setting + "</label>" +
      "<button type=\"button\" data-reset" + resetStyle + ">" + localized("重置", "Reset") + "</button></div>" +
      (hostLegend ? "" : legend([grayLegend(), ...heatLegend(),
        ["<span></span>", localized("把鼠标移到（或点一下）小方格上，可以看到它的数值", "hover over (or tap) a square to see its number")]])) +
      '<div class="sample-grid">' + figures(config.panels) + '</div><p class="result" aria-live="polite"></p>' +
      '<p data-lab-notice hidden style="margin:6px 0 0;padding:6px 10px;background:#eef7e6;border-radius:6px;border-left:3px solid #8fb57d;font-size:.92rem"></p>' +
      (hostExplain ? "" : '<p class="explain" data-lab-explain aria-live="polite"></p>');
  }

  const canvases = [...container.querySelectorAll("canvas")];
  const control = container.querySelector("input, [data-setting]");
  const sample = container.querySelector("[data-sample]");
  const output = container.querySelector("output");
  const summary = container.querySelector(".result");
  const explain = container.querySelector("[data-lab-explain]");
  const notice = container.querySelector("[data-lab-notice]");
  const initialSetting = control.value;
  const render = () => {
    const kind = sample?.value ?? "edge";
    const pixels = sampleBlock(kind);
    const setting = config.options ? control.value : Number(control.value);
    const result = config.run(pixels, setting, kind);
    const heatmapIndex = type === "residual" ? 2 : 1;
    result.blocks.forEach((block, i) => draw(canvases[i], block, i === heatmapIndex ? "heat" : "gray"));
    container.querySelectorAll("[data-cell]").forEach(cell => { cell.textContent = ""; });
    output.textContent = config.options ? "" : mini || !config.outputText ? setting : config.outputText(setting);
    if (summary) summary.textContent = mini
      ? localized("非零系数 ", "Nonzero ") + result.blocks[1].flat().filter(Boolean).length + " / 64 · " + maximumError + ofScale(maxError(pixels, result.blocks[2]))
      : result.message;
    if (explain) explain.textContent = result.explain;
  };
  // A change made by hand makes the "What to notice" note stale, so hide it.
  const manual = () => { if (notice) notice.hidden = true; render(); };
  control.addEventListener("input", manual);
  control.addEventListener("change", manual);
  sample?.addEventListener("input", manual);
  sample?.addEventListener("change", manual);
  if (!mini) inspectCells(canvases);

  const apply = (sampleValue, value) => {
    if (sample && sampleValue) sample.value = sampleValue;
    control.value = String(value);
    render();
  };
  container.querySelector("[data-reset]")?.addEventListener("click", () => {
    apply(startSample, initialSetting);
    if (notice) notice.hidden = true;
    container.querySelectorAll(".guide-see[open]").forEach(box => box.removeAttribute("open"));
  });
  container.querySelectorAll("[data-preset]").forEach(button => button.addEventListener("click", () => {
    const index = Number(button.dataset.preset);
    const item = tries[index];
    apply(item.preset.sample, item.preset.value);
    if (notice && item.see) {
      notice.innerHTML = "<strong>" + localized("现在对比看看：", "Now compare: ") + "</strong>" + item.see;
      notice.hidden = false;
    }
    // Runs after the shared "Do it for me" handler: bring the pictures and numbers into view
    // (not just the hidden button), flash what changed, and open the guide's answer only after a
    // moment so the learner looks at the pictures first.
    setTimeout(() => {
      const seeBox = container.querySelectorAll(".guide-tries > li")[index]?.querySelector(".guide-see");
      seeBox?.removeAttribute("open");
      setTimeout(() => seeBox?.setAttribute("open", ""), 900);
      const grid = container.querySelector(".sample-grid");
      if (grid) {
        const header = document.querySelector("header, .site-header, .topbar");
        const offset = header && getComputedStyle(header).position.match(/sticky|fixed/) ? header.getBoundingClientRect().height + 12 : 12;
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        // Show the pictures down to the "Now compare" note. Include the color legend above the
        // pictures when everything fits; on a small screen keep the note in view and let the top go.
        const legendBox = grid.previousElementSibling?.classList.contains("legend") ? grid.previousElementSibling : null;
        const end = (notice && !notice.hidden ? notice : summary ?? grid).getBoundingClientRect().bottom;
        const room = window.innerHeight - offset;
        const legendTop = legendBox?.getBoundingClientRect().top;
        const gridTop = grid.getBoundingClientRect().top;
        const from = legendTop !== undefined && end - legendTop <= room ? legendTop - offset
          : end - gridTop <= room ? gridTop - offset
          : end - window.innerHeight + 12;
        window.scrollTo({ top: from + window.scrollY, behavior: reduce ? "auto" : "smooth" });
        [grid, summary, notice].forEach(element => element?.animate?.(
          [{ boxShadow: "0 0 0 3px #8fb57d" }, { boxShadow: "0 0 0 3px rgba(143,181,125,0)" }],
          { duration: 1600, easing: "ease-out" }));
      }
    }, 0);
  }));
  render();
}
