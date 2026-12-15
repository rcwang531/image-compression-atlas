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

// Every intermediate number of one JPEG block, so the walkthrough can show each line of code.
function jpegBlockDetail(original, quality) {
  // The quality number is used exactly once: it sets a percentage that scales the base table.
  const scale = quality < 50 ? 5000 / quality : 200 - 2 * quality;
  const steps = jpegLuma.map(row => row.map(value => Math.min(255, Math.max(1, Math.floor((value * scale + 50) / 100)))));
  const centered = original.map(row => row.map(value => value - 128));
  const transformed = emptyBlock();
  for (let v = 0; v < side; v++) {
    for (let u = 0; u < side; u++) {
      let sum = 0;
      for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
          sum += centered[y][x] * basis[v][y] * basis[u][x];
        }
      }
      transformed[v][u] = sum;
    }
  }
  const coefficients = transformed.map((row, v) => row.map((value, u) => Math.round(value / steps[v][u]) + 0));
  const restored = coefficients.map((row, v) => row.map((value, u) => value * steps[v][u]));
  const decoded = emptyBlock().map((row, y) => row.map((_, x) => {
    let sum = 128;
    for (let v = 0; v < side; v++) {
      for (let u = 0; u < side; u++) {
        sum += restored[v][u] * basis[v][y] * basis[u][x];
      }
    }
    return clampPixel(sum);
  }));
  return { scale, steps, centered, transformed, coefficients, restored, decoded };
}

function jpegBlock(original, quality) {
  const { coefficients, decoded } = jpegBlockDetail(original, quality);
  return { coefficients, decoded };
}

// An 8×8 grid of numbers. mark(v, row, col) may return a class: "zero", "hit" or "".
function numberGrid(block, { title, format = v => String(v), mark } = {}) {
  const rows = block.map((row, r) => "<tr>" + row.map((v, c) => {
    const cls = mark?.(v, r, c) ?? "";
    return "<td" + (cls ? ' class="' + cls + '"' : "") + ">" + format(v).replace("-", "−") + "</td>";
  }).join("") + "</tr>").join("");
  return '<div class="num-grid-wrap">' + (title ? '<span class="cells-title">' + title + "</span>" : "") +
    '<table class="num-grid"><tbody>' + rows + "</tbody></table></div>";
}

// Step-through of one block, with the line of code being run highlighted. `getState` returns
// { pixels, quality, kind } for what the lab above currently shows.
function jpegWalkHtml() {
  return '<div class="lab-walk" data-jpeg-walk><h3>' + localized("一步一步：质量这个数在代码里做了什么", "Step by step: what the quality number does in the code") + "</h3>" +
    '<p class="lab-intro">' + localized("上面的图是结果。这里把同一个图块、同一个质量背后的计算一行一行走一遍；拖动上面的质量滑块，当前这一步的数字会跟着变。",
      "The pictures above are the result. Here is the work behind them, for the same block and quality, one line of code at a time. Drag the quality slider above and the numbers in the current step change with it.") + "</p>" +
    stepperControls("jpeg-walk") +
    '<div class="walk"><div class="walk-state"><div data-jw-body></div><p class="explain" data-jw-explain aria-live="polite"></p></div>' +
    pseudo([
      "function JPEG_BLOCK(pixels, quality):",
      "  if quality < 50: scale ← 5000 / quality",
      "  else:            scale ← 200 − 2·quality",
      "  step ← ⌊(base · scale + 50) / 100⌋",
      "  x ← pixels − 128",
      "  X ← DCT_2D(x)           // nothing lost yet",
      "  q ← round(X / step)     // the lossy line",
      "  store q                 // zeros are cheap",
      "// decoder",
      "  X̂ ← q · step",
      "  pixels′ ← IDCT_2D(X̂) + 128",
    ], { id: "jpeg-walk" }) + "</div></div>";
}

function mountJpegWalk(root, getState) {
  const body = root.querySelector("[data-jw-body]");
  const explain = root.querySelector("[data-jw-explain]");
  const L2 = (zh, en) => localized(zh, en);
  const n1 = v => (Math.round(v * 10) / 10).toFixed(1).replace("-", "−");
  const n0 = v => String(v).replace("-", "−");
  let current = 0;
  const kinds = ["scale", "steps", "center", "dct", "round", "restore", "idct"];
  const draw = (kind, index) => {
    current = index;
    const { pixels, quality } = getState();
    const d = jpegBlockDetail(pixels, quality);
    const nonzero = d.coefficients.flat().filter(Boolean).length;
    // Two example coefficients: the largest one, and the largest one that rounds to 0.
    let big = [0, 0], lost = null;
    d.transformed.forEach((row, v) => row.forEach((value, u) => {
      if (Math.abs(value) > Math.abs(d.transformed[big[0]][big[1]])) big = [v, u];
      if (d.coefficients[v][u] === 0 && (!lost || Math.abs(value) > Math.abs(d.transformed[lost[0]][lost[1]]))) lost = [v, u];
    }));
    const [bv, bu] = big;
    const isEx = (r, c) => (r === bv && c === bu) || (lost && r === lost[0] && c === lost[1]);
    const exMark = (v, r, c) => isEx(r, c) ? "hit" : "";
    let html = "", text = "", lines = [];
    if (kind === "scale") {
      lines = [0, 1, 2];
      html = '<p class="jw-formula">quality = <b>' + quality + "</b><br>" +
        (quality < 50 ? "scale = 5000 / " + quality + " = <b>" + n1(d.scale) + "%</b>" : "scale = 200 − 2 × " + quality + " = <b>" + n1(d.scale) + "%</b>") + "</p>" +
        '<p class="muted" style="font-size:.88rem">' + L2("例如：质量 10 → 500%，50 → 100%，90 → 20%，100 → 0%（步长最小只能是 1）。", "For example: quality 10 → 500%, 50 → 100%, 90 → 20%, 100 → 0% (a step can't go below 1).") + "</p>";
      text = L2("质量这个数只在这里用到一次：把它换成一个百分比 scale，下一步用它把一张标准步长表整体放大或缩小。质量越低，scale 越大，步长越大。",
        "The quality number is used only here: it becomes a percentage, scale, which the next line uses to stretch or shrink a standard table of step sizes. Lower quality means a bigger scale and bigger steps.");
    } else if (kind === "steps") {
      lines = [3];
      html = numberGrid(d.steps, { title: L2("64 个步长 step（每个系数一个）", "The 64 step sizes (one per coefficient)") });
      text = L2("每个系数都有自己的步长：JPEG 标准附带一张基础表 base（按人眼的敏感程度定的），乘上 scale% 就是这里的步长。左上角管粗图样（人眼敏感），步长小；右下角管细纹（人眼不敏感），步长大。质量 " + quality + " 时，左上角步长 " + d.steps[0][0] + "，右下角 " + d.steps[7][7] + "。",
        "Each coefficient gets its own step: the JPEG standard comes with a base table (tuned to what the eye notices), and scale% of it gives the steps here. Top-left handles coarse patterns the eye is sensitive to, so its steps are small; bottom-right handles fine ripples the eye barely sees, so its steps are large. At quality " + quality + " the top-left step is " + d.steps[0][0] + " and the bottom-right one is " + d.steps[7][7] + ".");
    } else if (kind === "center") {
      lines = [4];
      html = numberGrid(d.centered, { title: L2("x = 像素 − 128", "x = pixel − 128") });
      text = L2("把每个像素减去 128，让数值围绕 0 分布（比中灰暗为负，亮为正）。这一步和质量无关。",
        "Subtract 128 from every pixel so the values sit around 0 (darker than mid-gray is negative, brighter is positive). This step doesn't depend on quality.");
    } else if (kind === "dct") {
      lines = [5];
      html = numberGrid(d.transformed, { title: L2("DCT 系数 X（取一位小数显示）", "DCT coefficients X (shown to one decimal)"), format: v => n1(v).replace(/\.0$/, ""), mark: exMark });
      text = L2("对 8×8 块做二维 DCT：先每行、再每列做一次一维 DCT，得到 64 个系数。左上角是平均亮度，往右、往下是越来越细的图样。这一步也和质量无关，而且可以完全逆转，什么都没丢。",
        "Run the 2-D DCT on the 8×8 block: a 1-D DCT on every row, then on every column, giving 64 coefficients. Top-left is the average brightness; further right and down are finer and finer patterns. This step doesn't depend on quality either, and it can be undone exactly: nothing is lost yet.");
    } else if (kind === "round") {
      lines = [6, 7];
      html = numberGrid(d.coefficients, { title: L2("q = round(X / step)：真正存下来的数", "q = round(X / step): the numbers actually stored"), mark: (v, r, c) => isEx(r, c) ? "hit" : v === 0 ? "zero" : "" });
      const dc = L2("最大的系数：" + n1(d.transformed[bv][bu]) + " / " + d.steps[bv][bu] + " = " + n1(d.transformed[bv][bu] / d.steps[bv][bu]) + " → " + n0(d.coefficients[bv][bu]) + "。",
        "The largest coefficient: " + n1(d.transformed[bv][bu]) + " / " + d.steps[bv][bu] + " = " + n1(d.transformed[bv][bu] / d.steps[bv][bu]) + " → " + n0(d.coefficients[bv][bu]) + ".");
      const lz = lost ? L2("另一个高亮格原来是 " + n1(d.transformed[lost[0]][lost[1]]) + "，但它的步长是 " + d.steps[lost[0]][lost[1]] + "，" + n1(d.transformed[lost[0]][lost[1]]) + " / " + d.steps[lost[0]][lost[1]] + " = " + n1(d.transformed[lost[0]][lost[1]] / d.steps[lost[0]][lost[1]]) + " → 0：这个图样被丢掉了。",
        "The other highlighted cell was " + n1(d.transformed[lost[0]][lost[1]]) + ", but its step is " + d.steps[lost[0]][lost[1]] + ": " + n1(d.transformed[lost[0]][lost[1]]) + " / " + d.steps[lost[0]][lost[1]] + " = " + n1(d.transformed[lost[0]][lost[1]] / d.steps[lost[0]][lost[1]]) + " → 0, so that pattern is gone.") : "";
      html += '<p class="jw-formula" style="font-size:.88rem">' + dc + (lz ? "<br>" + lz : "") + "</p>";
      text = L2("这是唯一丢信息的一行：每个系数除以自己的步长再四舍五入。步长越大，越多系数变成 0。质量 " + quality + " 时，64 个里剩 " + nonzero + " 个非零，" + (64 - nonzero) + " 个是 0。0 排成长串后几乎不占空间（后面的游程和 Huffman 编码负责这件事）。",
        "This is the only line that loses information: each coefficient is divided by its own step and rounded. The bigger the steps, the more coefficients become 0. At quality " + quality + ", " + nonzero + " of 64 are nonzero and " + (64 - nonzero) + " are 0. Long runs of zeros take almost no space (run-length and Huffman coding take care of that afterwards).");
    } else if (kind === "restore") {
      lines = [8, 9];
      html = numberGrid(d.restored, { title: L2("解码器：X̂ = q × step", "Decoder: X̂ = q × step"), mark: exMark });
      text = L2("解码器只拿到 q 和步长表，把它们乘回去。最大的系数变回 " + n0(d.restored[bv][bu]) + "（原来是 " + n1(d.transformed[bv][bu]) + "）：差了 " + n1(Math.abs(d.restored[bv][bu] - d.transformed[bv][bu])) + "，这就是取整的误差，最多半个步长。" +
          (lost ? "被取整成 0 的那个仍是 0（原来是 " + n1(d.transformed[lost[0]][lost[1]]) + "），它的图样回不来了。" : ""),
        "The decoder only has q and the step table, and multiplies them back. The largest coefficient becomes " + n0(d.restored[bv][bu]) + " (it was " + n1(d.transformed[bv][bu]) + "), off by " + n1(Math.abs(d.restored[bv][bu] - d.transformed[bv][bu])) + ": that is the rounding error, at most half a step. " +
          (lost ? "The one rounded to 0 stays 0 (it was " + n1(d.transformed[lost[0]][lost[1]]) + "); its pattern can't come back." : ""));
    } else {
      lines = [10];
      const err = maxError(pixels, d.decoded);
      html = numberGrid(d.decoded, { title: L2("解码出的像素（高亮 = 误差超过 10）", "Decoded pixels (highlighted = off by more than 10)"), mark: (v, r, c) => Math.abs(v - pixels[r][c]) > 10 ? "hit" : "" });
      text = L2("逆 DCT 把图样按 X̂ 加回去，再加 128，就是上面右边那张重建图块。最大误差 " + err + " / 255。回顾一下：质量只改变了步长，步长决定了多少系数被取整成 0，也就决定了文件大小和误差。",
        "The inverse DCT adds the patterns back using X̂, then adds 128: that is the Reconstruction picture above. Max error " + err + " of 255. To recap: quality only changes the steps; the steps decide how many coefficients round to 0, and that decides both the file size and the error.");
    }
    body.innerHTML = html;
    explain.innerHTML = text;
    highlightLines(root, lines, "jpeg-walk");
  };
  const controller = stepper(root, { id: "jpeg-walk", steps: kinds, render: draw });
  return () => controller.go(current);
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

// BB-ANS borrowing, step by step, with exact rANS integers (the rule of the ANS module: rows of M cells).
// The model splits the ANS module's table A5 B2 C1 into two hidden "styles" of 16 cells each: four rows of the
// ANS module's table (4 × 8 = 32 cells: 20 A, 8 B, 4 C) sorted into style 0 = A11 B2 C3 and style 1 = A9 B6 C1. No M=16
// table repeats a count of another (prior 8, 8; likelihoods 11 2 3 and 9 6 1; posterior q(z|B) 4, 12). Some coincidences
// remain and are forced (with 8 columns per row every model is worse): B2 and C1 also occur in the ANS table, and
// q(z=0|B) = 4/16 equals p(B) = 2/8, so the text always shows the formula behind each number.
const bbwTables = {
  q: [["0", 4], ["1", 12]],                      // q(z | x = B): B's cells split 2 : 6 between the styles (the exact posterior)
  pz: [["0", 8], ["1", 8]],                      // prior p(z): each style is 16 of the 32 cells
  px0: [["A", 11], ["B", 2], ["C", 3]],          // p(x | z = 0)
  px1: [["A", 9], ["B", 6], ["C", 1]],           // p(x | z = 1)
  ans: [["A", 5], ["B", 2], ["C", 1]],           // the ANS module's table = the model's overall p(x)
};
const bbwColors = { "0": "#e2c26a", "1": "#a89bd6", A: "#7fa894", B: "#8ea3cf", C: "#d6a879" };
const bbwM = table => table.reduce((sum, [, f]) => sum + f, 0);
function bbwStart(table, sym) { let c = 0; for (const [s, f] of table) { if (s === sym) return c; c += f; } return 0; }
function bbwFreq(table, sym) { return table.find(([s]) => s === sym)[1]; }
function bbwEncode(x, sym, table) { const f = bbwFreq(table, sym); return Math.floor(x / f) * bbwM(table) + bbwStart(table, sym) + (x % f); }
function bbwDecode(x, table) {
  const M = bbwM(table), r = x % M;
  let c = 0;
  for (const [s, f] of table) { if (r < c + f) return { sym: s, x: f * Math.floor(x / M) + r - c, col: r }; c += f; }
}
const bbwPx = z => (z === "0" ? bbwTables.px0 : bbwTables.px1);
const bbwName = s => (s === "0" || s === "1" ? "z=" + s : s);

function bbwTrace(s0) {
  const borrow = bbwDecode(s0, bbwTables.q), z = borrow.sym, s1 = borrow.x;
  const s2 = bbwEncode(s1, "B", bbwPx(z)), s3 = bbwEncode(s2, z, bbwTables.pz);
  const d1 = bbwDecode(s3, bbwTables.pz), d2 = bbwDecode(d1.x, bbwPx(d1.sym));
  const back = bbwEncode(d2.x, d1.sym, bbwTables.q);
  const naive = bbwEncode(bbwEncode(s0, "B", bbwPx(z)), z, bbwTables.pz);
  const plain = bbwEncode(s0, "B", bbwTables.ans);
  return { s0, z, s1, s2, s3, d1, d2, back, naive, plain };
}

// One row of the ANS integer grid: the M cells of the row holding `cell`, coloured by the symbol owning each column.
function bbwRow(table, cell, caption, mode) {
  const M = bbwM(table), row = Math.floor(cell / M), cw = 40, left = 4, W = 2 * left + M * cw;
  let svg = "", c = 0, hitOwner = table[0];
  { let st = 0; for (const e of table) { if (cell % M < st + e[1]) { hitOwner = e; break; } st += e[1]; } }
  for (const [s, f] of table) {
    svg += `<text x="${left + (c + f / 2) * cw}" y="13" text-anchor="middle" class="bbw-head">${bbwName(s)}</text>`;
    c += f;
  }
  for (let col = 0; col < M; col++) {
    const n = row * M + col;
    let start = 0, owner = table[0], k = 0;
    for (const entry of table) { if (col < start + entry[1]) { owner = entry; k = col - start; break; } start += entry[1]; }
    const hit = n === cell, px = left + col * cw;
    svg += `<rect x="${px + 1}" y="20" width="${cw - 2}" height="40" rx="4" fill="${bbwColors[owner[0]]}" opacity="${hit ? 1 : 0.38}"${hit ? ' stroke="#16282d" stroke-width="2.5"' : ""}/>` +
      `<text x="${px + cw / 2}" y="38" text-anchor="middle" class="bbw-num${hit ? " bbw-hit" : ""}">${n}</text>` +
      (owner === hitOwner ? `<text x="${px + cw / 2}" y="55" text-anchor="middle" class="bbw-idx">#${owner[1] * row + k}</text>` : "");
  }
  const hname = bbwName(hitOwner[0]), hf = hitOwner[1], first = hf * row;
  const how = localized(
    `ANS 网格第 ${row} 行（每行 ${M} 个整数：${cell} = ${row} × ${M} + ${cell % M}）。${hname} 每行占 ${hf} 格，前 ${row} 行共有它的 #0–#${first - 1}；本行它的格子是 #${first}–#${first + hf - 1}（只在 ${hname} 的格子上标了 #）。` +
      (mode === "decode" ? `<b>解码</b>：加粗格子属于谁，就解出谁；它的 # 就是新状态。` : `<b>编码</b>：新状态是 # 等于旧状态的那个 ${hname} 格子（加粗）。`),
    `Row ${row} of the ANS grid (${M} integers per row: ${cell} = ${row} × ${M} + ${cell % M}). ${hname} owns ${hf} cells per row, so rows 0–${row - 1} hold its cells #0–#${first - 1}; in this row its cells are #${first}–#${first + hf - 1} (# is shown only on ${hname}'s cells). ` +
      (mode === "decode" ? `<b>Decoding</b>: whoever owns the outlined cell is the decoded symbol, and its # is the new state.` : `<b>Encoding</b>: the new state is the ${hname} cell whose # equals the old state (outlined).`));
  return `<figure class="bbw-row"><figcaption>${caption}</figcaption><svg viewBox="0 0 ${W} 64" role="img" aria-label="${esc(localized("ANS 网格的一行", "One row of the ANS grid"))}">${svg}</svg><p class="bbw-rowhow">${how}</p></figure>`;
}

function bbwChart(t, upto) {
  const states = [t.s0, t.s1, t.s2, t.s3, t.d1.x, t.d2.x, t.back];
  const v = states.map(s => Math.log2(s / t.s0));
  const naive = Math.log2(t.naive / t.s0), plain = Math.log2(t.plain / t.s0);
  const W = 440, H = 214, l = 34, r = 10, top = 14, bot = 40;
  const hi = Math.max(1.6, naive + 0.3), lo = Math.min(-0.95, Math.min(...v) - 0.2);
  const X = i => l + (i + 0.5) * (W - l - r) / 7, Y = y => top + (hi - y) / (hi - lo) * (H - top - bot);
  let svg = `<rect x="${l}" y="${Y(0)}" width="${W - l - r}" height="${Y(lo) - Y(0)}" fill="#f6ecdd"/>` +
    `<text x="${W - r - 5}" y="${Y(lo) - 5}" text-anchor="end" class="ent-axis">${localized("0 以下 = 借走、还没还的比特", "below 0 = borrowed, not yet returned")}</text>`;
  for (let g = Math.ceil(lo); g <= Math.floor(hi); g++) svg += `<line x1="${l}" x2="${W - r}" y1="${Y(g)}" y2="${Y(g)}" stroke="${g ? "#e3e9e5" : "#53636a"}"/><text x="${l - 5}" y="${Y(g) + 4}" text-anchor="end" class="ent-axis">${g > 0 ? "+" + g : g}</text>`;
  svg += `<line x1="${l}" x2="${W - r}" y1="${Y(plain)}" y2="${Y(plain)}" stroke="#2f6f9f" stroke-width="1.4" stroke-dasharray="5 4"/>` +
    `<text x="${W - r - 5}" y="${Y(plain) - 6}" text-anchor="end" class="ent-axis" fill="#2f6f9f">${localized("普通 ANS：", "plain ANS: ")}+${plain.toFixed(2)}</text>`;
  svg += `<line x1="${(X(3) + X(4)) / 2}" x2="${(X(3) + X(4)) / 2}" y1="${top - 4}" y2="${H - bot + 4}" stroke="#9fb0a8" stroke-dasharray="3 3"/>` +
    `<text x="${(X(0) + X(3)) / 2}" y="${H - 3}" text-anchor="middle" class="bb-op">${localized("发送方（编码）", "sender (encodes)")}</text>` +
    `<text x="${(X(4) + X(6)) / 2}" y="${H - 3}" text-anchor="middle" class="bb-op">${localized("接收方（解码）", "receiver (decodes)")}</text>`;
  ["s₀", "①", "②", "③", "④", "⑤", "⑥"].forEach((lab, i) => { svg += `<text x="${X(i)}" y="${H - bot + 14}" text-anchor="middle" class="ent-axis">${lab}</text>`; });
  if (upto >= 3) svg += `<circle cx="${X(3)}" cy="${Y(naive)}" r="4.5" fill="#fcfdfb" stroke="#53636a" stroke-width="1.6"/>` +
    `<text x="${X(3) - 9}" y="${Y(naive) + 4}" text-anchor="end" class="ent-axis">${localized("不借：", "no borrowing: ")}+${naive.toFixed(2)}</text>`;
  const shown = v.slice(0, Math.min(upto, 6) + 1);
  svg += `<polyline fill="none" stroke="#265d49" stroke-width="2.5" points="${shown.map((y, i) => X(i).toFixed(1) + "," + Y(y).toFixed(1)).join(" ")}"/>` +
    shown.map((y, i) => `<circle cx="${X(i)}" cy="${Y(y)}" r="${i === Math.min(upto, 6) ? 6 : 3.5}" fill="${y < -1e-9 ? "#9c642e" : "#265d49"}"/>`).join("") +
    shown.map((y, i) => i === Math.min(upto, 6) && i > 0 ? (y < -0.005
      ? `<text x="${X(i)}" y="${Y(y) + 20}" text-anchor="middle" class="bb-dip">−${Math.abs(y).toFixed(2)}</text>`
      : `<text x="${X(i) + 10}" y="${Y(y) + 18}" text-anchor="start" class="bb-dip">+${Math.abs(y).toFixed(2)}</text>`) : "").join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(localized("相对开始时多出的比特", "Bits relative to the start"))}">${svg}
    <text x="10" y="${top + 66}" transform="rotate(-90 10 ${top + 66})" text-anchor="middle" class="ent-axis">${localized("比特（相对 s₀）", "bits vs s₀")}</text></svg>`;
}

// The model as one picture: the ANS module's row A5 B2 C1 (as a bar), and 32 cells of it sorted into two style strips.
function bbwModelSvg() {
  const W = 660, lw = 150, rw = 56, n = 16, cw = (W - lw - rw) / n, h = 30;
  const cell = (x, w, y, s, strong) => `<rect x="${x + 1.5}" y="${y}" width="${w - 3}" height="${h}" rx="4" fill="${bbwColors[s]}" opacity="${strong ? 1 : 0.62}"${strong ? ' stroke="#16282d" stroke-width="2.4"' : ""}/>` +
    `<text x="${x + w / 2}" y="${y + 20}" text-anchor="middle" class="bbw-num${strong ? " bbw-hit" : ""}">${s}</text>`;
  const strip = (table, y, label, sub, markB, w) => {
    let out = `<text x="${lw - 8}" y="${y + 13}" text-anchor="end" class="bbw-head">${label}</text><text x="${lw - 8}" y="${y + 27}" text-anchor="end" class="bbw-idx">${sub}</text>`, col = 0;
    for (const [s, f] of table) for (let k = 0; k < f; k++) out += cell(lw + (col++) * w, w, y, s, markB && s === "B");
    if (markB) out += `<text x="${W - rw + 8}" y="${y + 20}" class="bbw-head">${bbwFreq(table, "B")} × B</text>`;
    return out;
  };
  return `<svg class="bbw-model" viewBox="0 0 ${W} 160" role="img" aria-label="${esc(localized("模型：ANS 模块的表拆成两种风格", "The model: the ANS module's table split into two styles"))}">
    ${strip(bbwTables.ans, 4, localized("ANS 模块的表", "ANS module table"), "A 5/8 · B 2/8 · C 1/8", false, 2 * cw)}
    <text x="${lw + 8 * cw}" y="58" text-anchor="middle" class="bbw-idx">${localized("这张表取 4 行 = 32 格（20 个 A、8 个 B、4 个 C），分成两种风格各 16 格；8 个 B 分成 2 + 6 ↓", "4 rows of this table = 32 cells (20 A, 8 B, 4 C), sorted into two styles of 16; the 8 B cells split 2 + 6 ↓")}</text>
    ${strip(bbwTables.px0, 72, localized("风格 z=0", "style z=0"), "A 11/16 · B 2/16 · C 3/16", true, cw)}
    ${strip(bbwTables.px1, 114, localized("风格 z=1", "style z=1"), "A 9/16 · B 6/16 · C 1/16", true, cw)}
  </svg>`;
}

// The example's setting, explained from scratch. Shared by the history page (before the figure) and the lab (as a recap).
function bbwSetupHtml(where) {
  const cols = (table, i) => { const start = table.slice(0, i).reduce((a, [, f]) => a + f, 0), f = table[i][1]; return f === 1 ? localized("第 " + start + " 列", "column " + start) : localized("第 " + start + "–" + (start + f - 1) + " 列", "columns " + start + "–" + (start + f - 1)); };
  const tbl = (name, table, use) => `<div class="bbw-tbl"><b>${name}</b>${table.map(([s, f], i) => `<span><i style="background:${bbwColors[s]}"></i>${bbwName(s)}: ${f}/${bbwM(table)} <small class="bbw-cols">(${cols(table, i)})</small></span>`).join("")}<small>${use}</small></div>`;
  const item = (head, body) => `<li><b>${head}</b> ${body}</li>`;
  const plain = bbwEncode(2071, "B", bbwTables.ans);
  return `<div class="bbw-setup">
    <p class="bbw-setup-title">${where === "figure"
      ? localized("下图用的例子（页面下方“动手试试”用的是同一个例子）", "The example used in the figure below (the “Try it” section further down uses the same one)")
      : localized("这个例子的设定", "The setting of this example")}</p>
    <p class="bbw-note"><b>${localized("记号：", "Notation:")}</b> ${localized(
      "ANS 模块里状态叫 x、符号叫 s。这一页 x 留给要压缩的数据（一个符号：A、B 或 C），ANS 状态改叫 <b>s</b>。",
      "in the ANS module the state was called x and a symbol s. On this page x is the data we compress (one symbol: A, B or C), and the ANS state is called <b>s</b>.")}</p>
    <p class="bbw-note"><b>${localized("ANS 速记：", "ANS in brief:")}</b> ${localized(
      "ANS 把已压缩的所有内容存成一个整数，即状态 s。把整数每行 M 个排开：n 在第 ⌊n/M⌋ 行、第 n mod M 列。一张频数表（像 ANS 模块里的 f[A]、f[B]、f[C]，加起来是 M）把每行的 M 列分给各个符号。<b>编码</b>一个符号：新状态 = 这个符号的第 #(旧状态) 个格子。<b>解码</b>：看 s 落在哪一列，就解出哪个符号；再看这一格是该符号的第几个格子（#），这个编号就是新状态。编码一个占 k 列的符号，让 log₂ s 增加约 log₂(M/k) 比特；解码让它减少同样多。最后编码的最先被解出（像一摞盘子，叫“栈”），所以 s 里的比特也叫“栈里的比特”。ANS 模块用的是 M = 8；下面的表用 M = 16，规则完全一样。（详见 <a class='text-link' href='#learn/ans'>ANS 模块</a>。）",
      "ANS stores everything compressed so far as one integer, the state s. Write the integers in rows of M: n sits in row ⌊n/M⌋, column n mod M. A table of counts (like the ANS module's f[A], f[B], f[C], adding up to M) hands the M columns of every row to the symbols. <b>Encode</b> a symbol: the new state is that symbol's cell number #(old state). <b>Decode</b>: the column of s names the symbol, and the cell's number # among that symbol's cells is the new state. Encoding a symbol that owns k columns grows log₂ s by about log₂(M/k) bits; decoding shrinks it by the same amount. The last thing encoded is the first decoded (like a stack of plates), so the bits inside s are also called the bits on the stack. The ANS module used M = 8; the tables below use M = 16, with exactly the same rule. (Full walkthrough in the <a class='text-link' href='#learn/ans'>ANS module</a>.)")}</p>
    <ol>
      ${item(localized("从 ANS 模块停下的地方接着走：", "Pick up where the ANS module stopped:"), localized(
        `ANS 模块的逐步演示用表 A 5、B 2、C 1（M = 8），从 16 开始编码消息 ABAAC，最后状态是 <b>2071</b>。现在再来一个符号 <b>x = B</b>。普通 ANS 直接用同一张表编码它：B 的第 #2071 个格子是 <b>${plain}</b>，log₂ s 多了 log₂(${plain}/2071) ≈ <b>2 比特</b>，也就是 log₂(8/2)。`,
        `The ANS module's walkthrough used the table A 5, B 2, C 1 (M = 8), started from 16, encoded the message ABAAC and ended at the state <b>2071</b>. Now one more symbol arrives: <b>x = B</b>. Plain ANS just encodes it with the same table: B's cell #2071 is <b>${plain}</b>, so log₂ s grows by log₂(${plain}/2071) ≈ <b>2 bits</b>, that is, log₂(8/2).`))}
      ${item(localized("同一张表，加一个隐藏的“风格”：", "The same table, with a hidden “style”:"), localized(
        "潜变量模型换一种方式描述同样的数据。取 ANS 模块那张表的 4 行（4 × 8 = 32 格）：20 个 A、8 个 B、4 个 C。模型把它们重新排成两条，每条 16 格，叫作两种<b>风格</b> z = 0 和 z = 1（见下图）。模型分两步造一个符号：先选一种风格（一条），再在这一条里选一格。32 格合起来，A、B、C 仍是 32 格里的 20、8、4 格，也就是 5/8、2/8、1/8，总体上就是 ANS 模块的表。z 不在数据里，是模型自己设想的。（真实的图像模型里，z 描述整张图的大致样子，比如“大半是天空”，知道它以后像素更好预测。）",
        "A latent-variable model describes the same data in a different way. Take 4 rows of the ANS module's table (4 × 8 = 32 cells): 20 A, 8 B and 4 C. The model sorts them into two strips of 16 cells, called <b>styles</b> z = 0 and z = 1 (picture below). It makes a symbol in two moves: pick a style (a strip), then pick a cell in that strip. All 32 cells together still hold 20 A, 8 B and 4 C, that is 5/8, 2/8 and 1/8: overall it is the ANS module's table. z is not part of the data; the model makes it up. (In a real image model z describes the whole picture roughly, say “mostly sky”, and knowing it makes the pixels easier to predict.)"))}
    </ol>
    ${bbwModelSvg()}
    <p class="bbw-note">${localized(
      "注意：图里的两条是用这 32 格排成的两种风格，不是下面步骤里那个每行 16 个整数的 ANS 网格的“行”。",
      "Note: the two strips are styles made from those 32 cells. They are not rows of the 16-per-row ANS integer grid used in the steps below.")}</p>
    <ol start="3">
      ${item(localized("从图里读出三种表：", "Three kinds of table, read off the picture:"), localized(
        "竖线 | 读作“已知”：p(x | z=1) 是已知 z = 1 时各个符号的概率。不带竖线的 p(B) 是把两种风格合起来的总概率：2/8。似然每种风格一张，只用抽到的那一张。每张表都当作 ANS 的频数表来用（M = 16）；括号里的列号是 ANS 整数网格（每行 16 个整数）里的列。发送方用这三种表各一次，接收方按相反顺序再各用一次。",
        "A bar | reads “given”: p(x | z=1) is the probability of each symbol once we know z = 1. p(B) with no bar is the overall probability over both styles: 2/8. The likelihood has one table per style, and only the one for the drawn z is used. Each table is used as an ANS frequency table (M = 16); the column numbers in brackets are columns of the ANS integer grid (16 integers per row). The sender uses each kind of table once, and the receiver uses each once more, in reverse order."))}
    </ol>
    <div class="bbw-tables">
      ${tbl(localized("先验 p(z)", "prior p(z)"), bbwTables.pz, localized("每种风格是 32 格里的 16 格：看到 x 之前各 8/16。用于第 ③ 步和第 ④ 步。", "each style is 16 of the 32 cells: 8/16 each, before seeing x. Used in steps ③ and ④."))}
      ${tbl(localized("似然 p(x | z=0)", "likelihood p(x | z=0)"), bbwTables.px0, localized("风格 0 里各符号有多常见：沿这一条数。抽到 z=0 时用于第 ② 步和第 ⑤ 步。", "how common each symbol is inside style 0: count along that strip. Used in steps ② and ⑤ when z=0 is drawn."))}
      ${tbl(localized("似然 p(x | z=1)", "likelihood p(x | z=1)"), bbwTables.px1, localized("风格 1 里各符号有多常见。抽到 z=1 时用于第 ② 步和第 ⑤ 步。", "how common each symbol is inside style 1. Used in steps ② and ⑤ when z=1 is drawn."))}
      ${tbl(localized("后验 p(z | B)，下面记作 q(z|B)", "posterior p(z | B), written q(z|B) below"), bbwTables.q, localized("已知 x = B，是哪种风格造的？只数加粗的 B 格：风格 0 有 2 个，风格 1 有 6 个，比例 2 : 6，换成 16 份就是 4/16 和 12/16。用于第 ① 步和第 ⑥ 步。", "given x = B, which style made it? Count only the outlined B cells: 2 in style 0, 6 in style 1, a ratio of 2 : 6, which out of 16 is 4/16 and 12/16. Used in steps ① and ⑥."))}
    </div>
    <p class="bbw-note">${localized(
      "为什么写成 q：真实的 VAE 里后验数不出来，由一个神经网络（叫“编码网络”，是模型的一部分，和做压缩的编码器不是一回事）给出近似的猜测，记作 q(z|x)。这里数得出来，所以 q 就取精确的后验。先验、似然、后验这几个词，<a class='text-link' href='#learn/bayes'>先验、似然与后验</a>模块用数票的方法讲得更细。",
      "Why the letter q: in a real VAE the posterior cannot be counted, so a neural network (called the “encoder network”; it is part of the model and is not the compressing encoder) gives an approximate guess, written q(z|x). Here we can count, so q is the exact posterior. The words prior, likelihood and posterior are explained by counting tickets in the <a class='text-link' href='#learn/bayes'>Prior, likelihood and posterior</a> module.")}</p>
    <ol start="4">
      ${item(localized("难点：", "The difficulty:"), localized(
        "接收方必须先知道 z，才能用那种风格的表解出 x。ANS 最后编码的最先解出，所以发送方先编码 x、<b>最后</b>编码 z。如果发送方自己选 z = 1，老老实实付两笔钱：z 花 log₂(16/8) = 1 比特，风格 1 里的 B 花 log₂(16/6) ≈ 1.415 比特，合计约 2.415 比特，比普通 ANS 的 2 比特多。bits-back 能把多出来的要回来。",
        "The receiver must know z before it can decode x with that style's table. ANS gives back the last thing encoded first, so the sender encodes x first and z <b>last</b>. If the sender simply picks z = 1 and pays both prices honestly, z costs log₂(16/8) = 1 bit and B within style 1 costs log₂(16/6) ≈ 1.415 bits: about 2.415 bits in all, more than plain ANS's 2. Bits-back gets the extra back."))}
      ${item(localized("任务：", "The task:"), localized(
        "从状态 2071 出发（它装着 ABAAC，之后必须还能照常解码），用风格模型再压进 B，只发一个整数。目标：像普通 ANS 一样只多约 2 比特。",
        "Start from the state 2071 (it holds ABAAC, which must still decode afterwards), add B using the style model, and send a single integer. The goal: only about 2 bits more, like plain ANS."))}
    </ol>
  </div>`;
}

function bitsBackWalkHtml() {
  return `
    <h3 class="bb-h">${localized("第一部分 · 逐步看“借”和“还”：真实的 ANS 整数", "Part 1 · Borrowing and returning, step by step, with real ANS integers")}</h3>
    <div class="toy" data-bbw>
      ${guide({
        shows: localized(
          "规则和 ANS 模块完全一样（编码：新状态 = 该符号的第 #(旧状态) 个格子；解码反过来），只是这里每行 16 格。例子的设定在页面上方图的前面，下方也可以点开回顾。发送方走三步（①②③），每步用一张表；接收方按相反顺序用同样三张表把它们一一撤销：①↔⑥ 用 q(z|B)，②↔⑤ 用 p(x|z)，③↔④ 用 p(z)。",
          "The rule is exactly the ANS module's (encode: the new state is the symbol's cell #(old state); decode runs it backwards), only with 16 cells per row. The setting of the example is above the figure higher up the page; a recap you can open sits below. The sender makes three moves (①②③), each with one table; the receiver undoes them one by one in reverse order with the same three tables: ①↔⑥ use q(z|B), ②↔⑤ use p(x|z), ③↔④ use p(z)."),
        tries: [
          { do: localized("按一次“下一步”：发送方的第 ① 步“借”。", "Press “Next step” once: the sender's step ①, “borrow”."), set: { target: "[data-bbw-go='1']", value: "click" },
            see: localized("发送方没有自己挑 z，而是用表 q(z|B) 对状态做了一次 ANS <b>解码</b>。2071 mod 16 = 7，落在第 7 列；q(z|B) 把第 4–15 列给了 z=1，所以抽出 z=1；2071 是 z=1 的第 #1551 个格子，状态变成 1551。log₂ s 少了约 0.42 比特（理想值 log₂(16/12) = 0.415）：这些旧比特变成了“抽到的是 z=1”这件事。",
              "The sender does not pick z itself; it runs an ANS <b>decode</b> on the state with the table q(z|B). 2071 mod 16 = 7, so it sits in column 7; q(z|B) gives columns 4–15 to z=1, so it draws z=1; 2071 is z=1's cell #1551, so the state becomes 1551. log₂ s lost about 0.42 bits (ideal log₂(16/12) = 0.415): those old bits turned into the fact “z=1 was drawn”.") },
          { do: localized("跳到第 ③ 步：编码完成。", "Jump to step ③: encoding is done."), set: { target: "[data-bbw-go='3']", value: "click" },
            see: localized("发出的整数是 8284：比 2071 多约 2.00 比特，就是理想值 −log₂ p(B) = 2，和普通 ANS 的结果 8286（蓝色虚线）几乎一样。灰色空心点是“自己选 z=1、x 和 z 都照价付”：11066，多约 2.42 比特。差的约 0.42 比特，正是第 ① 步借走的。",
              "The integer sent is 8284: about 2.00 bits more than 2071, the ideal −log₂ p(B) = 2, and almost the same as plain ANS's 8286 (blue dashed line). The hollow gray dot is “pick z=1 yourself and pay full price for x and z”: 11066, about 2.42 bits more. The difference, about 0.42 bits, is what step ① borrowed.") },
          { do: localized("跳到第 ⑥ 步：接收方还比特。", "Jump to step ⑥: the receiver gives the bits back."), set: { target: "[data-bbw-go='6']", value: "click" },
            see: localized("接收方此时已经知道 x = B，于是能数出同一张表 q(z|B)，再把 z=1 <b>编码</b>回去：z=1 的第 #1551 个格子正是 2071。状态回到开始时的 s₀ = 2071，借的比特一位不差地还上了，ABAAC 可以接着解码。",
              "By now the receiver knows x = B, so it can count out the same table q(z|B) and <b>encode</b> z=1 back: z=1's cell #1551 is 2071. The state is back to the starting s₀ = 2071; the borrowed bits are back to the last bit, and ABAAC can be decoded next.") },
          { do: localized("把开始时的状态 s₀ 改成 2064，再看第 ③ 步。", "Set the starting state s₀ to 2064, then look at step ③."), set: { target: "[data-bbw-s0]", value: "2064" },
            see: localized("2064 落在第 0 列，q 把第 0–3 列给了 z=0，这次抽到 z=0。风格 0 里 B 很少见（16 格里只有 2 格），x 要花 log₂(16/2) = 3 比特；但这次借走的也多：log₂(16/4) = 2 比特。净增 log₂(8275/2064) ≈ 2.00 比特（发出 8275），仍是 −log₂ p(B) = log₂(8/2) = 2。（借走的 2 和净增的 2 相等，只是这个模型的巧合：q(z=0|B) = 4/16 恰好和 p(B) = 2/8 一样大。）抽到哪个 z 由原有比特决定，像抽签一样：滑块上的 16 个起始值（2064–2079，正好一整行）里，落在第 0–3 列的 4 个抽到 z=0，正好是 q(z=0|B) = 4/16。",
              "2064 sits in column 0, and q gives columns 0–3 to z=0, so this time z=0 is drawn. B is rare in style 0 (2 cells of 16), so x costs log₂(16/2) = 3 bits, but more is borrowed too: log₂(16/4) = 2 bits. The net is log₂(8275/2064) ≈ 2.00 bits (8275 is sent), still −log₂ p(B) = log₂(8/2) = 2. (That the borrowed 2 equals the net 2 is only a quirk of this model: q(z=0|B) = 4/16 happens to equal p(B) = 2/8.) Which z comes out is decided by the earlier bits, like drawing lots: of the 16 starting values on the slider (2064–2079, exactly one row), the 4 in columns 0–3 draw z=0, exactly q(z=0|B) = 4/16.") },
        ],
        reassure: localized("每一步只用 ANS 模块的那一条规则。读每张行图时只问一个问题：加粗的格子属于哪个符号、是它的第几个格子？",
          "Every step uses the one rule from the ANS module. For each row picture ask just one thing: which symbol owns the outlined cell, and which of its cells (#) is it?"),
      })}
      <details class="bbw-recap"><summary>${localized("例子设定回顾（和页面上方图前的设定相同，点开查看）", "Recap of the example setting (the same as above the figure; click to open)")}</summary>${bbwSetupHtml("lab")}</details>
      <div class="toy-row">
        <label><span>${localized("开始时的状态 s₀（装着更早的数据）", "Starting state s₀ (holds the earlier data)")} = <output data-bbw-s0out></output></span>
          <input type="range" min="2064" max="2079" value="2071" data-bbw-s0></label>
        ${[1, 3, 6].map(k => `<button type="button" hidden data-bbw-go="${k}"></button>`).join("")}
      </div>
      <p class="toy-hint">${localized("伪代码里 s 是 ANS 状态；(·) 表示整张表；DECODE 返回一个符号，同时把 s 变小。", "In the pseudocode s is the ANS state; (·) means the whole table; DECODE returns a symbol and also shrinks s.")}</p>
      ${stepperControls("bbw")}
      <div class="walk">
        <div class="walk-state">
          <div class="stat-row" data-bbw-state></div>
          <div data-bbw-row></div>
          <div data-bbw-chart></div>
          <p class="explain" data-bbw-explain aria-live="polite"></p>
        </div>
        ${pseudo([
          "// " + localized("发送方：发送 x", "sender: send x"),
          "s ← s₀ // " + localized("开始时的状态（更早的数据）", "starting state (earlier data)"),
          "(z, s) ← DECODE(s, q(·|x)) // ① " + localized("借；例子里是 q(z|B)", "borrow; here q(z|B)"),
          "s ← ENCODE(s, x, p(·|z)) // ② " + localized("例子里是 p(x|z=1)", "here p(x|z=1)"),
          "s ← ENCODE(s, z, p(·)) // ③ p(z)",
          localized("发出 s", "send s"),
          "// " + localized("接收方：收到 s", "receiver: receive s"),
          "(z, s) ← DECODE(s, p(·)) // ④ p(z)",
          "(x, s) ← DECODE(s, p(·|z)) // ⑤ " + localized("例子里是 p(x|z=1)", "here p(x|z=1)"),
          "s ← ENCODE(s, z, q(·|x)) // ⑥ " + localized("还；例子里是 q(z|B)", "give back; here q(z|B)"),
          localized("从 s 接着解码更早的数据（ABAAC）", "decode the earlier data (ABAAC) from s"),
        ], { id: "bbw" })}
      </div>
    </div>
    ${note("key", "<p><b>" + localized("“解码一个从没被编码过的 z”不是作弊吗？", "Isn't “decoding a z that was never encoded” cheating?") + "</b></p><ul>" + [
      localized("ANS 解码对<b>任何</b>整数、<b>任何</b>表都有答案：每个整数都落在某一列，那一列就属于某个符号。所以“从别人的比特里解码出 z”总能做。",
        "An ANS decode has an answer for <b>any</b> integer and <b>any</b> table: every integer sits in some column, and that column belongs to some symbol. So “decoding z out of someone else's bits” always works."),
      localized("用同一张表，解码和编码互为精确的逆运算（“第 k 个格子”和“是第几个格子”）。所以只要最后用同一张 q(z|B) 把 z 编码回去，状态就分毫不差地恢复。",
        "With the same table, decoding and encoding are exact inverses (“the k-th cell” versus “which cell is this”). So as long as z is finally encoded back with the same q(z|B), the state is restored exactly."),
      localized("接收方能做最后这一步，是因为那时它已经知道 x，而 q(z|x) 只依赖 x（例子里就是数 B 格；真实 VAE 里算 q 的编码网络是模型的一部分，接收方也有一份）。顺序必须是后进先出，ANS 正好如此；算术编码先进先出，这一步就很别扭。",
        "The receiver can do that last step because by then it knows x, and q(z|x) depends only on x (in the example, by counting B cells; in a real VAE the encoder network that computes q is part of the model, so the receiver has a copy). The order has to be last-in-first-out, which is exactly ANS; with first-in-first-out arithmetic coding this step is awkward."),
      localized("省下的比特去哪了？z 在第 ③ 步花 log₂(16/8) = 1 比特，但其中一部分其实是第 ① 步借来、最后又还回去的旧数据。按抽中的次数平均，退回 0.811 比特，所以 z 平均净花 1 − 0.811 = 0.189 比特（<a class='text-link' href='#method/elbo-rd'>ELBO 与率失真</a>一页叫它码率 R）。下面第二部分把整张账单画出来。",
        "Where did the saved bits go? z costs log₂(16/8) = 1 bit in step ③, but part of that is earlier data that was borrowed in step ① and handed back at the end. Averaged over the draws the refund is 0.811 bits, so z's net price is 1 − 0.811 = 0.189 bits on average (<a class='text-link' href='#method/elbo-rd'>The ELBO and rate–distortion</a> page calls it the rate R). Part 2 below draws the whole bill."),
    ].map(t => "<li>" + t + "</li>").join("") + "</ul>")}`;
}

function mountBitsBackWalk(root) {
  const s0In = root.querySelector("[data-bbw-s0]");
  let current = () => {};
  const controller = stepper(root, { id: "bbw", steps: [0], render: (step, i) => current(i) });
  const fmtB = v => Math.abs(v) < 0.005 ? "0.00" : (v > 0 ? "+" : "−") + Math.abs(v).toFixed(2);
  const build = () => {
    const t = bbwTrace(Number(s0In.value)), z = t.z;
    root.querySelector("[data-bbw-s0out]").textContent = t.s0 + localized("（会抽到 z=" + z + "）", " (draws z=" + z + ")");
    const borrowed = Math.log2(t.s0 / t.s1), costX = Math.log2(t.s2 / t.s1), costZ = Math.log2(t.s3 / t.s2);
    const net = Math.log2(t.s3 / t.s0), naive = Math.log2(t.naive / t.s0), plainBits = Math.log2(t.plain / t.s0);
    const px = "p(x | z=" + z + ")", fB = bbwFreq(bbwPx(z), "B"), fq = bbwFreq(bbwTables.q, z);
    const span = (table, sym) => { const c = bbwStart(table, sym), f = bbwFreq(table, sym); return f === 1 ? localized("第 " + c + " 列", "column " + c) : localized("第 " + c + "–" + (c + f - 1) + " 列", "columns " + c + "–" + (c + f - 1)); };
    const steps = [
      { s: t.s0, lines: [1], row: null },
      { s: t.s1, lines: [2], row: [bbwTables.q, t.s0, localized("① 解码用的表：q(z | B)。加粗的是 s₀ = " + t.s0, "① Table used: q(z | B). Outlined: s₀ = " + t.s0), "decode"] },
      { s: t.s2, lines: [3], row: [bbwPx(z), t.s2, localized("② 编码用的表：" + px + "（风格 " + z + " 那一条）。加粗的是 B 的第 #" + t.s1 + " 个格子", "② Table used: " + px + " (style " + z + "'s strip). Outlined: B's cell #" + t.s1), "encode"] },
      { s: t.s3, lines: [4, 5], row: [bbwTables.pz, t.s3, localized("③ 编码用的表：p(z)。加粗的是 z=" + z + " 的第 #" + t.s2 + " 个格子", "③ Table used: p(z). Outlined: z=" + z + "'s cell #" + t.s2), "encode"] },
      { s: t.d1.x, lines: [7], row: [bbwTables.pz, t.s3, localized("④ 解码用的表：p(z)。加粗的是收到的 " + t.s3, "④ Table used: p(z). Outlined: the received " + t.s3), "decode"] },
      { s: t.d2.x, lines: [8], row: [bbwPx(z), t.d1.x, localized("⑤ 解码用的表：" + px + "。加粗的是 " + t.d1.x, "⑤ Table used: " + px + ". Outlined: " + t.d1.x), "decode"] },
      { s: t.back, lines: [9], row: [bbwTables.q, t.back, localized("⑥ 编码用的表：q(z | B)。加粗的是 z=" + z + " 的第 #" + t.d2.x + " 个格子", "⑥ Table used: q(z | B). Outlined: z=" + z + "'s cell #" + t.d2.x), "encode"] },
      { s: t.back, lines: [10], row: null },
    ];
    const isABAAC = t.s0 === 2071;
    const texts = [
      localized(`<b>开始</b>：栈里已经有一段更早的数据，整个状态是 s₀ = ${t.s0}。` + (isABAAC ? "（2071 正是 ANS 模块逐步演示里编码完 ABAAC 后的状态。）" : "") + `现在要再发一个符号 x = B。普通 ANS 用表 A5 B2 C1 会把状态变成 ${t.plain}（约 +${plainBits.toFixed(2)} 比特）；看看风格模型加上 bits-back 能不能做到一样好。按“下一步”。`,
        `<b>Start</b>: the stack already holds some earlier data; the whole state is s₀ = ${t.s0}.` + (isABAAC ? " (2071 is exactly where the ANS module's walkthrough ended after encoding ABAAC.)" : "") + ` Now we want to send one more symbol, x = B. Plain ANS with the table A5 B2 C1 would turn the state into ${t.plain} (about +${plainBits.toFixed(2)} bits); let's see whether the style model plus bits-back does as well. Press “Next step”.`),
      localized(`<b>发送方 ① 借</b>：发送方不自己挑 z，而是用表 q(z|B) 对状态做一次 ANS <b>解码</b>。${t.s0} mod 16 = ${t.s0 % 16}；q(z|B) 把${span(bbwTables.q, z)}给了 z=${z}，所以抽出 <b>z=${z}</b>。${t.s0} 是 z=${z} 的第 #${t.s1} 个格子，状态变成 ${t.s1}。log₂ s <b>少了约 ${borrowed.toFixed(2)} 比特</b>（理想值 log₂(16/${fq}) = ${Math.log2(16 / fq).toFixed(3)}）。这些比特没有消失：它们变成了“抽到的是 z=${z}”这件事。`,
        `<b>Sender ① borrow</b>: instead of picking z itself, the sender runs an ANS <b>decode</b> on the state with the table q(z|B). ${t.s0} mod 16 = ${t.s0 % 16}, and q(z|B) gives ${span(bbwTables.q, z)} to z=${z}, so it draws <b>z=${z}</b>. ${t.s0} is z=${z}'s cell #${t.s1}, so the state becomes ${t.s1}. log₂ s <b>lost about ${borrowed.toFixed(2)} bits</b> (ideal log₂(16/${fq}) = ${Math.log2(16 / fq).toFixed(3)}). They did not vanish: they turned into the fact “z=${z} was drawn”.`),
      localized(`<b>发送方 ②</b>：有了 z，就用风格 ${z} 那一条的表 ${px} 编码 x = B，规则和 ANS 模块一样：新状态 = B 的第 #${t.s1} 个格子 = ${t.s2}。B 在这一条的 16 格里占 ${fB} 格，花约 ${costX.toFixed(2)} 比特（理想值 log₂(16/${fB}) = ${Math.log2(16 / fB).toFixed(3)}）。`,
        `<b>Sender ②</b>: with z in hand, encode x = B with style ${z}'s strip, ${px}, by the same rule as the ANS module: the new state is B's cell #${t.s1}, which is ${t.s2}. B owns ${fB} of this strip's 16 cells, so it costs about ${costX.toFixed(2)} bits (ideal log₂(16/${fB}) = ${Math.log2(16 / fB).toFixed(3)}).`),
      localized(`<b>发送方 ③</b>：按先验 p(z) 编码 z=${z}（z 放在最后，接收方就能最先解出它）：z=${z} 的第 #${t.s2} 个格子 = ${t.s3}，花约 ${costZ.toFixed(2)} 比特。<b>编码完成</b>，发出 ${t.s3}，比开始多约 <b>${net.toFixed(2)} 比特</b>，就是理想值 −log₂ p(B) = 2；普通 ANS 得到 ${t.plain}，几乎一样。如果不借（直接在 ${t.s0} 上编码 x 和 z），会得到 ${t.naive}，多约 ${naive.toFixed(2)} 比特。省下的约 ${(naive - net).toFixed(2)} 比特，就是第 ① 步借走的 log₂(16/${fq}) 比特（整数取整只差一点点）。`,
        `<b>Sender ③</b>: encode z=${z} with the prior p(z) (z goes on last, so the receiver gets it out first): z=${z}'s cell #${t.s2} is ${t.s3}, costing about ${costZ.toFixed(2)} bits. <b>Encoding done</b>; send ${t.s3}. That is about <b>${net.toFixed(2)} bits</b> more than at the start: the ideal −log₂ p(B) = 2. Plain ANS gives ${t.plain}, nearly the same. Without borrowing (encode x and z straight on top of ${t.s0}) you would get ${t.naive}, about ${naive.toFixed(2)} bits more. The roughly ${(naive - net).toFixed(2)} bits saved are what step ① borrowed, log₂(16/${fq}) bits (integer rounding moves it by a hair).`),
      localized(`<b>接收方 ④</b>：接收方只有 ${t.s3}。它知道先验 p(z)，于是用它解码：${t.s3} mod 16 = ${t.s3 % 16}，p(z) 把${span(bbwTables.pz, t.d1.sym)}给了 z=${t.d1.sym}；${t.s3} 是 z=${t.d1.sym} 的第 #${t.d1.x} 个格子，状态回到 ${t.d1.x}。`,
        `<b>Receiver ④</b>: the receiver has only ${t.s3}. It knows the prior p(z), so it decodes with it: ${t.s3} mod 16 = ${t.s3 % 16}, and p(z) gives ${span(bbwTables.pz, t.d1.sym)} to z=${t.d1.sym}; ${t.s3} is z=${t.d1.sym}'s cell #${t.d1.x}, so the state goes back to ${t.d1.x}.`),
      localized(`<b>接收方 ⑤</b>：知道了 z，就能用风格 ${z} 那一条的表 ${px} 解码：${t.d1.x} mod 16 = ${t.d1.x % 16}，这张表把${span(bbwPx(z), t.d2.sym)}给了 <b>${t.d2.sym}</b>。符号收到了，状态是 ${t.d2.x}。但注意：状态是 ${t.d2.x}，不是 s₀ = ${t.s0}。第 ① 步借走的约 ${borrowed.toFixed(2)} 比特还没还，更早的数据现在还解不出来。`,
        `<b>Receiver ⑤</b>: knowing z, it decodes with style ${z}'s strip, ${px}: ${t.d1.x} mod 16 = ${t.d1.x % 16}, and this table gives ${span(bbwPx(z), t.d2.sym)} to <b>${t.d2.sym}</b>. The symbol is received and the state is ${t.d2.x}. But note: the state is ${t.d2.x}, not s₀ = ${t.s0}. The roughly ${borrowed.toFixed(2)} bits borrowed in step ① are still missing, so the earlier data cannot be decoded yet.`),
      localized(`<b>接收方 ⑥ 还</b>：接收方现在知道 x = B，所以能数出发送方用过的同一张表 q(z|B)（数一数 B 格在两条里各有几个），也知道抽到的是 z=${z}。它把 z=${z} 按 q <b>编码</b>回去：z=${z} 的第 #${t.d2.x} 个格子 = <b>${t.back}</b>。状态和 s₀ 一模一样：同一张表的解码和编码互为逆运算，借的比特一位不差地还上了。`,
        `<b>Receiver ⑥ give back</b>: the receiver now knows x = B, so it can count out the same table q(z|B) the sender used (count the B cells in each strip), and it knows z=${z} was drawn. It <b>encodes</b> z=${z} with q: z=${z}'s cell #${t.d2.x} is <b>${t.back}</b>. The state equals s₀ exactly: with the same table, decoding and encoding are inverses, so the borrowed bits come back to the last bit.`),
      localized(`<b>为什么一定要还</b>：s₀ = ${t.s0} 是更早数据的编码。` + (isABAAC ? "接收方现在可以接着用 ANS 模块的表（A 5、B 2、C 1，M = 8）解码，依次解出 C、A、A、B、A，回到 ANS 模块开始时的状态 16（这是一个状态值，和这里每行 16 格无关），旧消息 ABAAC 完整无缺。" : "接收方现在可以接着解码它，旧数据完整无缺。") + `所以发送 B 的全部代价就是文件多出的那约 ${net.toFixed(2)} 比特。实际系统里，s₀ 就是前一张图压出来的比特，所以一串图像里每一张都在给下一张提供可借的比特。`,
        `<b>Why the bits must come back</b>: s₀ = ${t.s0} is the code of the earlier data.` + (isABAAC ? " The receiver can now carry on with the ANS module's table (A 5, B 2, C 1, M = 8) and decode C, A, A, B, A, ending at the state 16 where the ANS module started (a state value, unrelated to the 16 columns per row used here): the old message ABAAC is intact." : " The receiver can now go on decoding it, intact.") + ` So the whole cost of sending B is the roughly ${net.toFixed(2)} bits the file grew by. In a real system s₀ is the previous image's compressed bits, so in a sequence each image funds the draw for the next one.`),
    ];
    const opNames = [localized("开始", "start"), localized("① 借 z", "① borrow z"), localized("② 编码 x", "② encode x"), localized("③ 编码 z", "③ encode z"),
      localized("④ 解码 z", "④ decode z"), localized("⑤ 解码 x", "⑤ decode x"), localized("⑥ 还 z", "⑥ give z back"), localized("完成", "done")];
    current = i => {
      const st = steps[i];
      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      root.querySelector("[data-bbw-state]").innerHTML =
        stat(localized("这一步", "This step"), opNames[i]) + stat(localized("状态 s", "State s"), st.s) +
        stat(localized("相对 s₀ 的比特", "Bits vs s₀"), fmtB(Math.log2(st.s / t.s0))) +
        stat(localized("手上的 z", "z in hand"), i === 0 ? "—" : i <= 3 ? "z=" + z : i === 4 || i === 5 ? "z=" + t.d1.sym : localized("已还回", "returned"));
      root.querySelector("[data-bbw-row]").innerHTML = st.row ? bbwRow(...st.row) : "";
      root.querySelector("[data-bbw-chart]").innerHTML = bbwChart(t, i);
      root.querySelector("[data-bbw-explain]").innerHTML = texts[i];
      highlightLines(root, st.lines, "bbw");
    };
    controller.refresh(steps);
  };
  s0In.addEventListener("input", () => { build(); controller.go(3); });
  root.addEventListener("click", event => {
    const b = event.target.closest("[data-bbw-go]");
    if (!b) return;
    if (Number(s0In.value) !== 2071) { s0In.value = 2071; build(); }
    controller.go(Number(b.dataset.bbwGo));
  });
  build();
}

// BB-ANS on the same two-style example, averaged over the draws (Part 2), then the bit-stack height of a bigger,
// multi-layer model (Part 3: why Bit-Swap needs fewer initial bits).
function bitsBackLab(container) {
  const pB = [2 / 16, 6 / 16];                    // p(B | z=0), p(B | z=1)
  const IDEAL = 2;                                // −log₂ p(B) = −log₂(2/8)
  const presets = [
    ["exact", 4, localized("精确后验：4/16、12/16", "Exact posterior: 4/16, 12/16")],
    ["sure", 0, localized("过分自信：总抽 z=1", "Overconfident: always z=1")],
    ["spread", 7, localized("猜得太散：7/16、9/16", "Too spread out: 7/16, 9/16")],
  ];
  container.innerHTML = `
    ${bitsBackWalkHtml()}
    <h3 class="bb-h">${localized("第二部分 · 平均下来的账单：为什么是 −ELBO", "Part 2 · The bill, averaged: why it equals the −ELBO")}</h3>
    ${guide({
      shows: localized(
        "还是第一部分的例子。第一部分看的是一次抽签；这里按 q(z|B) 抽中各个 z 的次数取平均，算一张账单：付 z 的比特 + 付 x 的比特 − 退回的比特（第 ① 步借走、第 ⑥ 步还回的那些）。拖动滑块，改变抽 z 用的表 q(z|B)。接收方在第 ⑥ 步用同一张表，所以解码照样正确，变的只是文件大小。",
        "Still the example of Part 1. Part 1 followed a single draw; here we average over how often q(z|B) draws each z, and draw up a bill: bits paid for z + bits paid for x − bits refunded (the ones borrowed in step ① and given back in step ⑥). Drag the slider to change the table q(z|B) used to draw z. The receiver uses the same table in step ⑥, so decoding still works; only the file size changes."),
      tries: [
        { do: localized("选“精确后验”。", "Pick “Exact posterior”."), set: { target: "[data-bb-preset=exact]", value: "click" },
          see: localized("付 z 1 比特 + 付 x 平均 1.811 比特（4/16 × log₂(16/2) + 12/16 × log₂(16/6)）− 退回平均 0.811 比特（4/16 × log₂(16/4) + 12/16 × log₂(16/12)）= <b>2 比特</b>，正好是理想值 −log₂ p(B)。q 等于精确后验时，bits-back 一点也不浪费。",
            "Pay z 1 bit + pay x 1.811 bits on average (4/16 × log₂(16/2) + 12/16 × log₂(16/6)) − refund 0.811 bits on average (4/16 × log₂(16/4) + 12/16 × log₂(16/12)) = <b>2 bits</b>, exactly the ideal −log₂ p(B). When q equals the exact posterior, bits-back wastes nothing.") },
        { do: localized("选“过分自信：总抽 z=1”。", "Pick “Overconfident: always z=1”."), set: { target: "[data-bb-preset=sure]", value: "click" },
          see: localized("q 只有一种可能，抽签用不掉任何比特，退款为 0：1 + log₂(16/6) = 1 + 1.415 = 2.415 比特，比理想多 0.415 比特。多出的正是 KL(q(z|B) ‖ p(z|B))：猜测离精确后验有多远；这里它等于 log₂(16/12)，就是精确后验抽到 z=1 时本该退回、现在放弃掉的那笔。这和 <a class='text-link' href='#method/vae'>VAE 与 ELBO</a> 一页里“猜测乙”的数字相同。",
            "q has only one possible outcome, so the draw uses no bits and nothing is refunded: 1 + log₂(16/6) = 1 + 1.415 = 2.415 bits, 0.415 more than the ideal. The excess is exactly KL(q(z|B) ‖ p(z|B)): how far the guess is from the exact posterior; here it is log₂(16/12), the refund the exact posterior would have earned on a z=1 draw, now given up. These are the numbers of “guess 2” on the <a class='text-link' href='#method/vae'>VAE and the ELBO</a> page.") },
        { do: localized("选“猜得太散”。", "Pick “Too spread out”."), set: { target: "[data-bb-preset=spread]", value: "click" },
          see: localized("退款变大到 0.989 比特，但现在 16 次里有 7 次抽到 B 很贵的风格 0，付 x 平均要 2.108 比特：净 2.120 比特，多 0.120 = KL(q ‖ p(z|B))。猜得太散和猜得太窄都会浪费；训练 VAE（最大化 ELBO）就是在缩小这笔浪费。",
            "The refund grows to 0.989 bits, but style 0, where B is expensive, is now drawn 7 times in 16, so x costs 2.108 bits on average: 2.120 bits net, 0.120 too many = KL(q ‖ p(z|B)). A guess that is too spread out wastes bits just like one that is too narrow; training a VAE (maximizing the ELBO) shrinks this waste.") },
      ],
      reassure: localized("“平均”就是按抽中的次数加权：q(z=0|B) = 4/16 时，16 次里 4 次抽到 z=0、12 次抽到 z=1。账单里“退回”那一格就是 bits-back 的全部秘密。",
        "“Average” means weighting each z by how often it is drawn: with q(z=0|B) = 4/16, z=0 comes out 4 times in 16 and z=1 12 times. The “refund” cell in the bill is the whole trick of bits-back."),
    })}
    <div class="ent-presets" role="group">${presets.map(([key, , label]) => `<button type="button" class="ent-preset" data-bb-preset="${key}">${label}</button>`).join("")}</div>
    <div class="lab-controls">
      <label><span>${localized("抽 z 用的表 q(z=0|B)（发送方和接收方共用）", "The draw table q(z=0|B) (shared by sender and receiver)")} = <output data-out="q"></output></span>
        <input type="range" data-bb-q min="0" max="16" value="4"></label>
    </div>
    <div data-bb-bill></div>
    <p class="ent-sum" data-bb-sum aria-live="polite"></p>
    <h3 class="bb-h">${localized("第三部分 · 编码一张图时比特栈的高度：BB-ANS 与 Bit-Swap", "Part 3 · Height of the bit stack while coding one image: BB-ANS vs Bit-Swap")}</h3>
    <p class="bb-note">${localized(
      "这里换一个更大的模型（不是 A、B、C 的例子），数字是为了好算而取的整数比特。多层潜变量 x ← z₁ ← z₂ ← …（每层由上一层生成；编码时按 z₁、z₂、… 的顺序依次抽）：每层“抽”一个 z（用 q 做一次 ANS 解码）借走 7 比特，“放”x（做一次 ANS 编码）花 40 比特，放每层 z 花 9 比特。栈高度跌到 0 以下的部分，必须事先垫上比特（初始比特）。",
      "This part switches to a bigger model (not the A/B/C example), with round bit amounts picked to be easy to add. A hierarchy x ← z₁ ← z₂ ← … (each layer generated from the one above; the sender draws z₁, z₂, … in that order): each draw of a z (an ANS decode with q) borrows 7 bits, pushing x (an ANS encode) costs 40 bits, and pushing each layer's z costs 9 bits. Whatever the stack dips below 0 must be covered by bits put there beforehand (the initial bits).")}</p>
    ${guide({
      shows: localized("比较两种顺序下比特栈的高度：BB-ANS 先抽完所有层再放回，Bit-Swap 抽一层就放回一层。", "Compare the height of the bit stack under two orders: BB-ANS draws every layer before pushing anything back; Bit-Swap pushes one layer back right after each draw."),
      tries: [
        { do: localized("把潜变量层数调到 4。", "Set the number of latent layers to 4."), set: { target: "[data-bb-layers]", value: "4" },
          see: localized("BB-ANS 一开始连抽 4 层，栈要先降 4 × 7 = 28 比特，这些必须事先垫好。Bit-Swap 抽一层就马上放回 x 或下一层的 z，栈只降 7 比特。两条线最后停在同一高度：总码长不变，省的只是开头要垫的比特。",
            "BB-ANS draws all 4 layers first, so the stack dips by 4 × 7 = 28 bits that must be there beforehand. Bit-Swap pushes x or the layer below right after each draw, so the stack only dips by 7 bits. Both lines end at the same height: the total length is unchanged; only the bits needed up front shrink.") },
      ],
      reassure: localized("两条线的终点一样高：总码长相同，差别只在开头要预先垫多少比特。", "Both lines end at the same height: the total length is the same; only the bits needed up front differ."),
    })}
    <div class="lab-controls"><label><span>${localized("潜变量层数 L", "Latent layers L")} <output data-out="L"></output></span>
      <input type="range" data-bb-layers min="1" max="5" value="2"></label></div>
    <div data-bb-stack></div>
    ${legend([["#9c642e", localized("BB-ANS：先抽完所有层，再依次放回", "BB-ANS: draw every layer first, then push them back")], ["#4670a7", localized("Bit-Swap：抽一层，立刻放回下面一层", "Bit-Swap: draw a layer, then immediately push the one below")], ["#f6ecdd", localized("0 以下：必须预先垫的比特", "below 0: bits that must be there beforehand")]])}
    <p class="explain" data-bb-explain></p>`;
  const qIn = container.querySelector("[data-bb-q]"), LIn = container.querySelector("[data-bb-layers]");

  function bill() {
    const t = Number(qIn.value), q = [t / 16, 1 - t / 16];
    container.querySelector("[data-out=q]").textContent = t + "/16" + localized("（q(z=1|B) = " + (16 - t) + "/16）", " (q(z=1|B) = " + (16 - t) + "/16)");
    const payZ = 1;
    const payX = q.reduce((sum, w, z) => sum + w * -Math.log2(pB[z]), 0);
    const refund = q.reduce((sum, w) => sum + (w > 0 ? -w * Math.log2(w) : 0), 0);
    const net = payZ + payX - refund, gap = Math.max(0, net - IDEAL);
    const W = 600, l = 176, unit = (W - l - 74) / 4.2, h = 26;
    const seg = (x, w, fill, text, light) => `<rect x="${l + x * unit}" y="0" width="${Math.max(w * unit - 1, 0)}" height="${h}" fill="${fill}" rx="3"/>` +
      (w > 0.45 ? `<text x="${l + (x + w / 2) * unit}" y="17" text-anchor="middle" class="bb-seg${light ? " bb-light" : ""}">${text}</text>` : "");
    const row = (y, label, body, total) => `<g transform="translate(0 ${y})"><text x="${l - 8}" y="17" text-anchor="end" class="ent-row">${label}</text>${body}` +
      `<text x="${W - 4}" y="17" text-anchor="end" class="ent-total">${total.toFixed(3)} ${localized("比特", "bits")}</text></g>`;
    const paid = seg(0, payZ, "#4670a7", "z: 1", true) + seg(payZ, payX, "#9c642e", "x: " + payX.toFixed(3), true);
    const svg = `<svg viewBox="0 0 ${W} 132" role="img" aria-label="${esc(localized("bits-back 账单", "bits-back bill"))}">
      ${row(4, localized("先发 z 再发 x（不退款）", "Send z, then x (no refund)"), paid, payZ + payX)}
      ${row(48, "BB-ANS", paid +
        (refund > 0.001 ? `<rect x="${l + (payZ + payX - refund) * unit}" y="0" width="${refund * unit - 1}" height="${h}" fill="url(#bb-hatch)" stroke="#9c642e" rx="3"/><text x="${l + (payZ + payX - refund / 2) * unit}" y="17" text-anchor="middle" class="bb-seg">−${refund.toFixed(3)}</text>` : ""), net)}
      ${row(92, localized("理想：−log₂ p(B)", "Ideal: −log₂ p(B)"), `<rect x="${l}" y="0" width="${IDEAL * unit - 1}" height="${h}" fill="#d3efa8" stroke="#265d49" rx="3"/><text x="${l + IDEAL * unit / 2}" y="17" text-anchor="middle" class="bb-seg">p(B) = 2/8</text>`, IDEAL)}
      <defs><pattern id="bb-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fcfdfb"/><line x1="0" y1="0" x2="0" y2="6" stroke="#9c642e" stroke-width="2"/></pattern></defs></svg>`;
    container.querySelector("[data-bb-bill]").innerHTML = svg;
    container.querySelector("[data-bb-sum]").innerHTML = localized(
      `平均净码长 = 付 z 1 + 付 x ${payX.toFixed(3)} − 退回 ${refund.toFixed(3)} = <b>${net.toFixed(3)} 比特</b> = −ELBO。理想 −log₂ p(B) = 2 比特，差距 <b>${gap.toFixed(3)} 比特</b> = KL(q(z|B) ‖ p(z|B))` + (gap > 0.0005 ? "：q 离精确后验（4/16、12/16）越远，浪费越多。" : "：q 等于精确后验，一点不浪费。") +
        `（付 x 的平均 = 按 q 加权的 log₂(16/2) = 3 与 log₂(16/6) ≈ 1.415；退回的平均 = q 的熵。）`,
      `Average net length = pay z 1 + pay x ${payX.toFixed(3)} − refund ${refund.toFixed(3)} = <b>${net.toFixed(3)} bits</b> = the −ELBO. The ideal −log₂ p(B) is 2 bits; the gap of <b>${gap.toFixed(3)} bits</b> = KL(q(z|B) ‖ p(z|B))` + (gap > 0.0005 ? ": the further q is from the exact posterior (4/16, 12/16), the more is wasted." : ": q equals the exact posterior, so nothing is wasted.") +
        ` (Paying for x averages log₂(16/2) = 3 and log₂(16/6) ≈ 1.415 weighted by q; the average refund is the entropy of q.)`);
    container.querySelectorAll("[data-bb-preset]").forEach(b => b.setAttribute("aria-pressed", String(presets.find(([k]) => k === b.dataset.bbPreset)[1] === t)));
  }

  function trace(L, swap) {
    const ops = [];
    if (!swap) {
      for (let i = 1; i <= L; i++) ops.push(["−z" + sub(i), -7]);
      ops.push(["+x", 40]);
      for (let i = 1; i <= L; i++) ops.push(["+z" + sub(i), 9]);
    } else {
      ops.push(["−z₁", -7], ["+x", 40]);
      for (let i = 2; i <= L; i++) ops.push(["−z" + sub(i), -7], ["+z" + sub(i - 1), 9]);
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
    const W = 600, H = 250, l = 44, r = 16, t = 16, b = 40, top = 40 + 2 * 5 + 10, bottom = -7 * 5 - 4;
    const n = bb.ops.length, X = i => l + i * (W - l - r) / n, Y = v => t + (top - v) / (top - bottom) * (H - t - b);
    const line = (tr, color, dy) => `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${tr.pts.map((v, i) => X(i).toFixed(1) + "," + Y(v).toFixed(1)).join(" ")}"/>` +
      tr.pts.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3.5" fill="${color}"/>`).join("") +
      tr.ops.map(([name], i) => `<text x="${(X(i) + X(i + 1)) / 2}" y="${H - b + 14 + dy}" text-anchor="middle" class="bb-op" fill="${color}">${name}</text>`).join("");
    const ticks = [-30, -20, -10, 0, 10, 20, 30, 40, 50, 60].filter(v => v >= bottom && v <= top)
      .map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v ? "#e3e9e5" : "#53636a"}"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end" class="ent-axis">${v}</text>`).join("");
    const dipMark = (tr, color, label) => `<text x="${W - r}" y="${Y(-tr.dip) + 14}" text-anchor="end" class="bb-dip" fill="${color}">${label} ${tr.dip} ${localized("比特", "bits")}</text><line x1="${l}" x2="${W - r}" y1="${Y(-tr.dip)}" y2="${Y(-tr.dip)}" stroke="${color}" stroke-dasharray="4 3"/>`;
    container.querySelector("[data-bb-stack]").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(localized("比特栈高度随编码步骤变化", "Bit-stack height over the coding steps"))}">
      <rect x="${l}" y="${Y(0)}" width="${W - l - r}" height="${Y(bottom) - Y(0)}" fill="#f6ecdd"/>${ticks}
      ${dipMark(bb, "#9c642e", localized("BB-ANS 需预垫", "BB-ANS needs"))}${bs.dip !== bb.dip ? dipMark(bs, "#4670a7", localized("Bit-Swap 需预垫", "Bit-Swap needs")) : ""}
      ${line(bb, "#9c642e", 0)}${line(bs, "#4670a7", 14)}
      <text x="12" y="${t + 80}" transform="rotate(-90 12 ${t + 80})" text-anchor="middle" class="ent-axis">${localized("栈高度（比特，相对开始）", "stack height (bits, vs start)")}</text></svg>`;
    const net = 40 + 2 * L;
    container.querySelector("[data-bb-explain]").innerHTML = localized(
      `两种顺序最后都净增 40 + ${L} × 9 − ${L} × 7 = <b>${net} 比特</b>（就是 −ELBO），码长完全一样。区别在途中最低点：BB-ANS 要先垫 <b>${bb.dip} 比特</b>（每层都要），Bit-Swap 只要 <b>${bs.dip} 比特</b>（第一层）。对一串图像，只有第一张需要垫；但压单张图时，这些垫的比特就是纯粹的浪费，层数越多，Bit-Swap 省得越多。`,
      `Both orders end with the same net growth, 40 + ${L} × 9 − ${L} × 7 = <b>${net} bits</b> (the −ELBO), so the code length is identical. What differs is the lowest point along the way: BB-ANS needs <b>${bb.dip} bits</b> up front (every layer's draw), Bit-Swap only <b>${bs.dip} bits</b> (the first layer's). For a sequence of images only the first one needs them, but when compressing a single image those bits are pure waste, and the more layers, the more Bit-Swap saves.`);
  }

  qIn.addEventListener("input", bill);
  LIn.addEventListener("input", stack);
  container.querySelectorAll("[data-bb-preset]").forEach(button => button.addEventListener("click", () => {
    qIn.value = presets.find(([key]) => key === button.dataset.bbPreset)[1]; bill();
  }));
  bill();
  stack();
  mountBitsBackWalk(container.querySelector("[data-bbw]"));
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
      (hostExplain ? "" : '<p class="explain" data-lab-explain aria-live="polite"></p>') +
      (type === "dct" ? jpegWalkHtml() : "");
  }

  const canvases = [...container.querySelectorAll("canvas")];
  const control = container.querySelector("input, [data-setting]");
  const sample = container.querySelector("[data-sample]");
  const output = container.querySelector("output");
  const summary = container.querySelector(".result");
  const explain = container.querySelector("[data-lab-explain]");
  const notice = container.querySelector("[data-lab-notice]");
  const initialSetting = control.value;
  const walkRoot = container.querySelector("[data-jpeg-walk]");
  let refreshWalk = null;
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
    refreshWalk?.();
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
  if (walkRoot) refreshWalk = mountJpegWalk(walkRoot, () => ({ pixels: sampleBlock(sample?.value ?? "edge"), quality: Number(control.value) }));
  render();
}
