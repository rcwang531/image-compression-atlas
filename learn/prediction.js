"use strict";

defineTerms({
  "causal-neighborhood": {
    zh: ["因果邻域", "当前像素周围、按扫描顺序已经解码的那些像素，通常是左 (W)、上 (N)、左上 (NW) 和右上 (NE)。只有它们能用来预测，因为解码器此时只知道它们。"],
    en: ["Causal neighborhood", "The pixels around the current one that come earlier in scan order and are therefore already decoded, usually left (W), above (N), upper-left (NW), and upper-right (NE). Only these may be used for prediction, because they are all the decoder knows at that moment."],
  },
  "raster-scan": {
    zh: ["光栅扫描", "从左到右、从上到下逐行访问像素的顺序，就像读书一样。编码器和解码器按同一顺序处理像素。"],
    en: ["Raster scan", "Visiting pixels left to right, top to bottom, row by row, like reading a page. Encoder and decoder process pixels in this same order."],
  },
  "med-predictor": {
    zh: ["MED 预测器", "median edge detector（中值边缘检测器），JPEG-LS 使用的预测器：在 W、N 和平面估计 W+N−NW 三者中取中位数，遇到边缘时自动退回到 W 或 N。"],
    en: ["MED predictor", "The median edge detector used by JPEG-LS: it takes the median of W, N, and the plane estimate W+N−NW, so near an edge it falls back to W or N.", "MED predictor"],
  },
  "paeth-predictor": {
    zh: ["Paeth 预测器", "PNG 的一种滤波器：先算平面估计 W+N−NW，再从 W、N、NW 中选出离这个估计最近的那个邻居作为预测。"],
    en: ["Paeth predictor", "One of PNG's filters: it computes the plane estimate W+N−NW, then predicts with whichever of W, N, and NW is closest to that estimate.", "Paeth predictor"],
  },
  "plane-prediction": {
    zh: ["平面预测", "用 W + N − NW 作预测，相当于假设亮度在局部是一个倾斜的平面。对线性渐变它是完全准确的。"],
    en: ["Plane prediction", "Predicting with W + N − NW, which assumes brightness is locally a tilted plane. It is exact on linear gradients."],
  },
});

(() => {
  const size = 16;
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  const noise = (x, y, amp) => {
    const h = (Math.imul(x + 1, 73856093) ^ Math.imul(y + 7, 19349663)) >>> 0;
    return (h % (2 * amp + 1)) - amp;
  };
  const scenes = {
    edge: [["斜边", "Diagonal edge"], (x, y) => (x + 0.8 * y < 9 ? 50 + 3 * x + 2 * y : 205 - 2 * x + y) + noise(x, y, 1)],
    gradient: [["线性渐变", "Linear gradient"], (x, y) => 20 + 9 * x + 5 * y],
    photo: [["平滑 + 噪声（类似照片）", "Smooth + noise (photo-like)"], (x, y) =>
      120 + 60 * Math.sin(x / 5) * Math.cos(y / 6) + noise(x, y, 3)],
    stripes: [["细条纹", "Fine stripes"], (x, y) => (x % 2 ? 170 : 90) + 2 * y],
  };
  const image = kind => Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => clamp(scenes[kind][1](x, y))));

  const med = (W, N, NW) => NW >= Math.max(W, N) ? Math.min(W, N) : NW <= Math.min(W, N) ? Math.max(W, N) : W + N - NW;
  const paethPick = (W, N, NW) => {
    const p = W + N - NW;
    const dW = Math.abs(p - W), dN = Math.abs(p - N), dNW = Math.abs(p - NW);
    return dW <= dN && dW <= dNW ? W : dN <= dNW ? N : NW;
  };
  const predictors = {
    none: [["无（预测为 0）", "None (predict 0)"], () => 0],
    w: [["左邻居 W", "Left neighbor W"], (W) => W],
    n: [["上邻居 N", "Upper neighbor N"], (W, N) => N],
    avg: [["平均 ⌊(W+N)/2⌋", "Average ⌊(W+N)/2⌋"], (W, N) => Math.floor((W + N) / 2)],
    plane: [["平面 W+N−NW", "Plane W+N−NW"], (W, N, NW) => W + N - NW],
    paeth: [["Paeth (PNG)", "Paeth (PNG)"], paethPick],
    med: [["MED (JPEG-LS)", "MED (JPEG-LS)"], med],
  };

  // Border rule: first pixel → 128; first row → W; first column → N.
  function residuals(img, key) {
    const f = predictors[key][1];
    return img.map((row, y) => row.map((x0, x) => {
      let p;
      if (key === "none") p = 0;
      else if (x === 0 && y === 0) p = 128;
      else if (y === 0) p = row[x - 1];
      else if (x === 0) p = img[y - 1][x];
      else p = f(row[x - 1], img[y - 1][x], img[y - 1][x - 1]);
      return x0 - p;
    }));
  }

  function paint(canvas, block, signed) {
    canvas.width = block[0].length;
    canvas.height = block.length;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const frame = ctx.createImageData(canvas.width, canvas.height);
    block.flat().forEach((v, i) => {
      let rgb;
      if (!signed) rgb = [clamp(v), clamp(v), clamp(v)];
      else {
        const t = Math.min(1, Math.abs(v) / 40);
        const end = v < 0 ? [176, 100, 50] : [38, 93, 73];
        rgb = [244, 246, 243].map((c, k) => Math.round(c + t * (end[k] - c)));
      }
      frame.data.set([...rgb, 255], i * 4);
    });
    ctx.putImageData(frame, 0, 0);
  }

  // Causal neighborhood diagram (SVG).
  function neighborhoodSvg() {
    const s = 44, cols = 6, rows = 4, cx = 3, cy = 2;
    let out = "";
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const known = y < cy || (y === cy && x < cx);
        const current = x === cx && y === cy;
        const named = { [(cx - 1) + "," + cy]: "W", [cx + "," + (cy - 1)]: "N", [(cx - 1) + "," + (cy - 1)]: "NW", [(cx + 1) + "," + (cy - 1)]: "NE" }[x + "," + y];
        const fill = current ? "#d3efa8" : named ? "#7fa894" : known ? "#c9d6cf" : "#fcfdfb";
        const stroke = current ? "#265d49" : known ? "#9fb0a8" : "#c4cec9";
        out += `<rect x="${x * s + 2}" y="${y * s + 2}" width="${s - 4}" height="${s - 4}" rx="4" fill="${fill}" stroke="${stroke}" ${known || current ? "" : 'stroke-dasharray="4 3"'} stroke-width="${current ? 2.5 : 1}"/>`;
        if (named) out += `<text x="${x * s + s / 2}" y="${y * s + s / 2 + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#fcfdfb">${named}</text>`;
        if (current) out += `<text x="${x * s + s / 2}" y="${y * s + s / 2 + 6}" text-anchor="middle" font-size="18" font-weight="800" fill="#182530">x</text>`;
      }
    }
    const lx = cols * s + 18;
    const legend = [
      ["#c9d6cf", L("已解码（可以用）", "already decoded (usable)")],
      ["#7fa894", L("常用的邻居", "the neighbors usually used")],
      ["#d3efa8", L("当前像素 x", "current pixel x")],
      ["#fcfdfb", L("尚未解码（不能用）", "not decoded yet (off limits)")],
    ].map(([c, t], i) => `<rect x="${lx}" y="${16 + i * 30}" width="18" height="18" rx="3" fill="${c}" stroke="#9fb0a8" ${i === 3 ? 'stroke-dasharray="4 3"' : ""}/><text x="${lx + 26}" y="${30 + i * 30}" font-size="13" fill="#182530" font-family="system-ui, sans-serif">${t}</text>`).join("");
    return `<svg viewBox="0 0 ${lx + 230} ${rows * s + 4}" role="img" aria-label="${L("因果邻域示意图", "Causal neighborhood diagram")}">${out}${legend}</svg>`;
  }

  function histogram(values) {
    const lo = -12, hi = 12;
    const bins = Array(hi - lo + 3).fill(0);
    for (const v of values) bins[v < lo ? 0 : v > hi ? bins.length - 1 : v - lo + 1]++;
    const labels = bins.map((_, i) => i === 0 ? "<" : i === bins.length - 1 ? ">" : (i - 1 + lo) % 6 === 0 ? String(i - 1 + lo) : "");
    return { bins, labels };
  }

  // Guided tries for the predictor toy. Each sets BOTH the test image and the predictor,
  // so its "see" text is true no matter what the learner did before.
  const predTries = () => [
    { scene: "photo", pred: "none",
      do: L("把预测器改成“无（预测为 0）”（测试图：平滑 + 噪声）。", "Set the predictor to “None (predict 0)” (test image: Smooth + noise)."),
      see: L("残差就是像素本身：每个猜测都差了 70–180，残差图变成一片深绿，直方图全挤在最右端那根柱子上，两个熵都是 6.30 比特/像素，什么也没省。",
        "The residuals are just the pixels: every guess misses by 70–180, so the residual map turns solid dark green, the whole histogram piles into the far-right bar, and both entropies read 6.30 bits/pixel. Nothing saved.") },
    { scene: "photo", pred: "w",
      do: L("再改成“左邻居 W”（同一张图）。", "Now switch to “Left neighbor W” (same image)."),
      see: L("残差图变浅了，残差的熵降到 4.54 比特/像素：只是“猜和左边一样”，就省了大约 1.8 比特/像素。默认的 MED 更好，是 3.96。",
        "The residual map gets paler and the residual entropy drops to 4.54 bits/pixel: just \"guess the same as the left pixel\" saves about 1.8 bits per pixel. The default, MED, does better at 3.96.") },
    { scene: "stripes", pred: "w",
      do: L("换成“细条纹”测试图，仍用 W。", "Switch the test image to “Fine stripes”, still with W."),
      see: L("条纹是竖的，每往右一格亮度就跳 80，所以残差图是一列列深绿/深橙：每个猜测都差了 80，只有 6% 的猜测与真实值相差不超过 2。出乎意料的是，比特数仍然降了很多（1.29 比 5.00）：因为每次都正好差 +80 或 −80，而熵只看数值重复得多不多。下一步看一个“既猜得准、又便宜”的预测器。",
        "The stripes are vertical, so brightness jumps by 80 at every step to the right. The map is solid dark green/orange columns: nearly every guess misses by 80, and only 6% of guesses are within 2 of the truth. Surprisingly, the bits still drop a lot (1.29 vs 5.00), because the miss is always +80 or −80, and entropy only cares how repetitive the values are. The next try shows a predictor that is right AND cheap.") },
    { scene: "stripes", pred: "n",
      do: L("条纹图不变，把预测器换成“上邻居 N”。", "Keep the stripes and switch the predictor to “Upper neighbor N”."),
      see: L("沿着条纹方向往上看，像素几乎不变：残差图变浅，94% 的猜测与真实值相差不超过 2，熵从 1.29 降到 0.42。预测要顺着图像“不变”的方向。",
        "Looking up along a stripe, pixels barely change: the map goes pale, 94% of guesses are within 2 of the truth, and the entropy falls from 1.29 to 0.42. Predict along the direction in which the image does not change.") },
    { scene: "gradient", pred: "plane",
      do: L("换成“线性渐变”和“平面 W+N−NW”（上文说它对渐变完全准确），再切回 W 比较。", "Switch to “Linear gradient” with “Plane W+N−NW” (the text above says it is exact on gradients), then switch back to W to compare."),
      see: L("平面预测在图内部确实完全准确：残差图几乎全浅，88% 的猜测相差不超过 2。但熵是 0.67，反而比 W 的 0.36 高！原因在边界：第一行和第一列只能退回用 W 或 N，留下一些 9 和 5，和内部的 0 混在一起；三种值混合比 W 的“几乎总是 9”更贵。",
        "Inside the image Plane really is exact: the map is almost all pale and 88% of guesses are within 2. Yet its entropy is 0.67, higher than W's 0.36! The cause is the border: the first row and column fall back to W or N and leave some 9s and 5s among the 0s. A mix of three values costs more than W's \"almost always 9\".") },
  ];

  const flash = el => el?.animate?.([{ boxShadow: "0 0 0 3px #a9d38a" }, { boxShadow: "0 0 0 0 rgba(169,211,138,0)" }], { duration: 1400 });
  const resetStyle = "border:1px solid #afc0b7;background:#fff;color:inherit;border-radius:6px;padding:5px 11px;font-size:.9rem";
  const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  registerModule({
    id: "prediction",
    part: "lossless",
    order: 1,
    track: "prediction",
    title: ["预测与残差", "Prediction and residuals"],
    summary: [
      "用已知邻居猜当前像素，只传“猜错了多少”。猜得越准，残差越集中在 0 附近，熵越低。",
      "Guess each pixel from neighbors already known and send only how wrong the guess was. Better guesses put residuals near zero, which lowers the entropy.",
    ],
    tldr: [
      "直接压缩像素值很难，因为几乎每种亮度都会出现。但一个像素通常和它的邻居差不多，所以可以先用邻居猜它，只存猜错了多少。这些差值大多接近 0，而一串大多很小的数字熵很低，容易压缩。猜测本身不用传送：只要规则只用到已经解码的像素，也就是上方和左边的，解码器就能对同样的邻居用同样的规则，得到同样的猜测，再加上存下的差值，就精确地还原出像素，什么都没有丢。没有哪条规则处处都好：顺着邻居的坡度往下猜，在平滑的渐变上很准，在边缘处却错得厉害。所以 PNG 的 Paeth 规则和 JPEG-LS 的规则都会先判断附近有没有边缘，再在那里照抄合适的邻居。",
      "Pixel values are hard to compress directly, because almost every brightness appears somewhere. But a pixel is usually close to its neighbors, so you can guess it from them and store only how wrong the guess was. Those differences are mostly near 0, and a list of mostly small numbers has low entropy and compresses well. The guess itself never has to be sent: as long as the rule uses only pixels that are already decoded, those above and to the left, the decoder can apply the same rule to the same neighbors and get the same guess. Adding the stored difference gives back the exact pixel, so nothing is lost. No rule is best everywhere. Continuing the slope of the neighbors is accurate on smooth gradients but badly wrong at edges, so PNG's Paeth rule and the rule in JPEG-LS look for signs of an edge and copy a suitable neighbor there.",
    ],
    needs: ["entropy"],
    milestones: ["fax", "png", "jpeg", "jpeg-ls", "webp", "jpeg-xl", "centroid"],

    render() {
      return {
        idea: `
          <p>${L(
            `直接对像素值做${term("entropy-coding")}效果很差：一张图里 0–255 的值几乎都会出现，${term("histogram")}铺得很开，${term("entropy")}往往比 8 比特低不了多少。但相邻像素通常很像。如果先猜一个值，再只传“真实值 − 猜测值”，这些${term("residual")}大多接近 0，分布变得很尖，熵就降下来了。`,
            `${term("entropy-coding", "Entropy coding")} raw pixel values works poorly: almost every value from 0 to 255 shows up, the ${term("histogram")} is spread out, and the ${term("entropy")} is often not far below 8 bits. But neighboring pixels are usually alike. If you first guess a value and send only "true value − guess", these ${term("residual", "residuals")} are mostly near zero; the distribution becomes sharply peaked and the entropy drops.`)}</p>
          <p>${L(
            `关键限制是：只能用解码器<b>已经知道</b>的像素来猜。像素按${term("raster-scan")}顺序处理，所以当前像素 x 可用的是它的${term("causal-neighborhood")}：左 W、上 N、左上 NW、右上 NE。`,
            `The one constraint: you may only guess from pixels the decoder <b>already knows</b>. Pixels are processed in ${term("raster-scan")} order, so the current pixel x can use its ${term("causal-neighborhood")}: left W, above N, upper-left NW, upper-right NE.`)}</p>
          <figure class="diagram">${neighborhoodSvg()}
            <figcaption>${L("按光栅顺序扫描时，x 上方和左侧的像素已解码，右侧和下方的还没有。", "In raster order, everything above x and to its left is decoded; everything to its right and below is not.")}</figcaption>
          </figure>
          ${note("key", "<p>" + L(
            `预测器只是一条规则，不传输任何东西。编码器和解码器用同一条规则、同样的邻居，算出同样的猜测值。${term("bitstream", "码流")}里只有残差。`,
            `A predictor is just a rule; nothing about it is transmitted. Encoder and decoder apply the same rule to the same neighbors and get the same guess. Only the residual goes into the ${term("bitstream")}.`) + "</p>")}
          <p>${L(
            `不同预测器擅长不同的结构。W 擅长水平方向平滑的区域，N 擅长竖直方向的。${term("plane-prediction")} W+N−NW 对渐变完全准确，但在边缘处会严重出错。${term("paeth-predictor")}（PNG）和 ${term("med-predictor")}（JPEG-LS）都先算出平面估计，用它判断附近有没有边缘：MED 在平滑处直接用平面估计、在边缘处改用 W 或 N；Paeth 则总是挑一个离平面估计最近的真实邻居。`,
            `Different predictors suit different structure. W is good where the image is smooth horizontally, N where it is smooth vertically. ${term("plane-prediction", "Plane prediction")} W+N−NW is exact on gradients but badly wrong at edges. The ${term("paeth-predictor")} (PNG) and the ${term("med-predictor")} (JPEG-LS) both compute the plane estimate first and use it to sense an edge: MED returns the plane estimate where things look smooth and falls back to W or N at an edge; Paeth always returns whichever real neighbor lies closest to the plane estimate.`)}</p>`,

        play: `
          <div class="toy" data-pred-toy>
            ${guide({
              shows: L(
                "左边是一张 16×16 的小图，右边是“真实值 − 猜测值”（残差）。猜得准，残差图就几乎全是浅色，下方直方图挤成一根高柱，需要的比特数就少。",
                "Left: a tiny 16×16 image. Right: \"true value − guess\" (the residual) for every pixel. Good guesses make the residual map almost all pale, squeeze the histogram into one tall bar, and cut the bits needed."),
              tries: predTries().map((t, i) => ({ do: t.do, see: t.see, set: { target: `[data-preset="${i}"]`, value: "click" } })),
              reassure: L("不用记住每个数字。只看两件事：残差图是不是变浅了，“残差的熵”是不是变小了。随时可以点“回到开始”。",
                "You don't need to track every number. Watch two things: does the residual map get paler, and does “Entropy of residuals” get smaller? You can press “Reset to start” at any time."),
            })}
            <span hidden>${predTries().map((_, i) => `<button type="button" tabindex="-1" data-preset="${i}"></button>`).join("")}</span>
            <div class="toy-row">
              <label>${L("测试图", "Test image")}<select data-scene>${Object.entries(scenes).map(([k, v]) => `<option value="${k}"${k === "photo" ? " selected" : ""}>${pick(v[0])}</option>`).join("")}</select></label>
              <label>${L("预测器", "Predictor")}<select data-predictor>${Object.entries(predictors).map(([k, v]) => `<option value="${k}"${k === "med" ? " selected" : ""}>${pick(v[0])}</option>`).join("")}</select></label>
              <button type="button" style="${resetStyle}" data-pred-reset>${L("回到开始（平滑 + 噪声，MED）", "Reset to start (Smooth + noise, MED)")}</button>
            </div>
            <div class="sample-grid" style="max-width:420px">
              <figure><canvas role="img" aria-label="${L("原图", "Image")}"></canvas><figcaption>${L("原图（真实像素）", "Image (true pixels)")}</figcaption></figure>
              <figure><canvas role="img" aria-label="${L("残差图", "Residual map")}"></canvas><figcaption>${L("残差 = 真实值 − 猜测", "Residual = true − guess")}</figcaption></figure>
            </div>
            ${legend([
              ["rgb(244,246,243)", L("≈ 0（猜对了）", "≈ 0 (good guess)")],
              ["rgb(38,93,73)", L("正：比猜的亮", "positive: brighter than guessed")],
              ["rgb(176,100,50)", L("负：比猜的暗", "negative: darker than guessed")],
            ])}
            <p class="toy-hint">${L("颜色越深，猜错得越多（±40 以上都画成最深色）。", "The darker the color, the bigger the miss (anything beyond ±40 gets the darkest shade).")}</p>
            <div class="stat-row" data-stats></div>
            <p class="explain" data-try-echo hidden></p>
            <p class="readout" data-verdict></p>
            <div data-hist></div>
          </div>`,

        build: `
          <p>${L(
            "编码和解码是同一个双重循环，唯一的区别是方向：编码器减去预测，解码器加回预测。第 4 行和第 10 行的输入完全相同，这就是解码器能重复编码器猜测的原因。",
            "Encoding and decoding are the same double loop run in opposite directions: the encoder subtracts the prediction, the decoder adds it back. Lines 4 and 10 see exactly the same inputs, which is why the decoder can repeat the encoder's guess.")}</p>
          ${pseudo([
            "function ENCODE(image, PREDICT):",
            "  for y ← 0 to height−1:",
            "    for x ← 0 to width−1:             // raster order",
            "      p ← PREDICT(decoded neighbors of (x, y))",
            "      emit ENTROPY_CODE(image[y][x] − p)",
            "",
            "function DECODE(bits, PREDICT):",
            "  for y ← 0 to height−1:",
            "    for x ← 0 to width−1:",
            "      p ← PREDICT(decoded neighbors of (x, y))  // same inputs",
            "      image[y][x] ← p + ENTROPY_DECODE(bits)",
          ], { id: "loop" })}
          <p>${L(
            "在图像边界上有的邻居不存在。这里用 JPEG 无损模式的规则：第一个像素猜 128，第一行用 W，第一列用 N。各格式的规则不同，例如 PNG 把图外的邻居当作 0。",
            "At the borders some neighbors do not exist. Here we use the rule of JPEG's lossless mode: guess 128 for the first pixel, use W along the first row, and N down the first column. Formats differ: PNG, for example, treats neighbors outside the image as 0.")}</p>
          <h3>${L("两个“会看边缘”的预测器", "Two edge-aware predictors")}</h3>
          <p>${L(
            "MED 和 Paeth 都先算平面估计 W+N−NW，再判断附近是不是有一条边。下面只有三个已知邻居和一个要猜的像素 x，你来拖动邻居的亮度。",
            "MED and Paeth both compute the plane estimate W+N−NW first, then decide whether an edge is nearby. Below are just three known neighbors and the pixel x to guess; you drag the neighbors' brightness.")}</p>
          <div class="toy" data-med-toy>
            ${guide({
              shows: L(
                "同样三个邻居，平面估计、MED 和 Paeth 各猜多少？x 格子用灰度画出猜测（左半是 MED，右半是 Paeth），代码里高亮的行就是这次走的分支。",
                "For the same three neighbors, what do the plane estimate, MED and Paeth each guess? The x square shows the guesses as gray shades (left half MED, right half Paeth), and the highlighted code lines are the branch taken this time."),
              tries: [
                { do: L("先看默认值：NW 200、N 190 很亮，W 60 很暗。", "Start with the defaults: NW 200 and N 190 are bright, W 60 is dark."),
                  see: L("上面一行亮、左边暗，说明 x 附近有一条边。平面估计是 60+190−200 = 50，比两个邻居都暗；MED 走“边缘”分支，返回较暗的 W = 60。Paeth 也选 W（60 离 50 最近）。x 格子是暗的：猜测照搬了左边那一侧。",
                    "Bright row above, dark pixel to the left: an edge runs near x. The plane estimate is 60+190−200 = 50, darker than both neighbors; MED takes an edge branch and returns the darker one, W = 60. Paeth also picks W (60 is closest to 50). The x square is dark: the guess copies the left side of the edge."),
                  set: { target: "[data-mini-reset]", value: "click" } },
                { do: L("把 NW 拖到 120（在 W 和 N 之间；N 190、W 60 不变）。", "Drag NW to 120 (between W and N; N stays 190, W stays 60)."),
                  see: L("现在像一块平滑的斜坡，MED 走最后一个分支，直接相信平面估计：60+190−120 = 130。Paeth 不同：它只能返回真实的邻居，选了离 130 最近的 NW = 120。x 格子分成两半：左半 130（MED，延续斜坡），右半 120（Paeth）。",
                    "Now it looks like a smooth slope, so MED takes the last branch and trusts the plane estimate: 60+190−120 = 130. Paeth differs: it can only return a real neighbor, and picks the one closest to 130, NW = 120. The x square splits in two: left half 130 (MED, continuing the slope), right half 120 (Paeth)."),
                  set: { target: '[data-mini-preset="120,190,60"]', value: "click" } },
                { do: L("把 NW 拖到 30（比 W 和 N 都暗；N 190、W 60 不变）。", "Drag NW to 30 (darker than both W and N; N stays 190, W stays 60)."),
                  see: L("又是一条边，方向反过来。平面估计 60+190−30 = 220 太亮了；MED 改走第二个分支，返回较亮的 N = 190。Paeth 也选 N（190 离 220 最近）。",
                    "An edge again, the other way round. The plane estimate 60+190−30 = 220 overshoots; MED takes the second branch and returns the brighter neighbor, N = 190. Paeth also picks N (190 is closest to 220)."),
                  set: { target: '[data-mini-preset="30,190,60"]', value: "click" } },
                { do: L("把三个都设成 100（一块平坦区域）。", "Set all three to 100 (a flat patch)."),
                  see: L("三种猜测都是 100，x 格子和邻居一样灰。没有边、没有坡，怎么猜都对。Paeth 遇到“一样近”时先查 W，所以说它选了 W。",
                    "All three guesses are 100, and the x square is the same gray as its neighbors. No edge, no slope: every rule gets it right. When neighbors are equally close, Paeth checks W first, so it reports W."),
                  set: { target: '[data-mini-preset="100,100,100"]', value: "click" } },
              ],
              reassure: L("不用读懂每一行代码。只看三件事：哪一行亮了、“MED”和“Paeth”两个数是多少、下面那句解释。",
                "You don't need to read every code line. Watch three things: which line lights up, the MED and Paeth numbers, and the sentence under them."),
            })}
            <span hidden>${["120,190,60", "30,190,60", "100,100,100"].map(v => `<button type="button" tabindex="-1" data-mini-preset="${v}"></button>`).join("")}</span>
            <div class="toy-row">
              <label><span>NW <output data-o="nw"></output></span><input type="range" min="0" max="255" value="200" data-v="nw"></label>
              <label><span>N <output data-o="n"></output></span><input type="range" min="0" max="255" value="190" data-v="n"></label>
              <label><span>W <output data-o="w"></output></span><input type="range" min="0" max="255" value="60" data-v="w"></label>
              <button type="button" style="${resetStyle}" data-mini-reset>${L("回到默认（200 / 190 / 60）", "Reset (200 / 190 / 60)")}</button>
            </div>
            <div class="walk">
              <div class="walk-state">
                <div data-mini></div>
                <div class="stat-row" data-mini-stats></div>
                <p class="explain" data-mini-explain></p>
              </div>
              <div>
                ${pseudo([
                  "function MED(W, N, NW):",
                  "  if NW ≥ max(W, N):",
                  "    return min(W, N)",
                  "  else if NW ≤ min(W, N):",
                  "    return max(W, N)",
                  "  else:",
                  "    return W + N − NW",
                ], { id: "med", title: "MED · JPEG-LS" })}
                ${pseudo([
                  "function PAETH(W, N, NW):",
                  "  p ← W + N − NW",
                  "  dW ← |p − W|",
                  "  dN ← |p − N|",
                  "  dNW ← |p − NW|",
                  "  if dW ≤ min(dN, dNW): return W",
                  "  else if dN ≤ dNW: return N",
                  "  else: return NW",
                ], { id: "paeth", title: "Paeth · PNG" })}
              </div>
            </div>
          </div>
          ${note("warn", "<p>" + L(
            "真实格式还要处理残差的存法。PNG 把每个残差按模 256 存成一个字节（−3 存成 253），解码时再按模 256 加回，结果一定落回 0–255。JPEG-LS 也把残差折回固定范围，再用 Golomb 码（一种“越小的数码字越短”的简单变长码）编码。细节不同，思路相同：预测 → 残差 → 熵编码。",
            "Real formats must also decide how to store residuals. PNG keeps each residual modulo 256 in one byte (−3 becomes 253); the decoder adds it back modulo 256, so the result always lands in 0–255. JPEG-LS likewise wraps residuals into a fixed range, then codes them with Golomb codes (a simple variable-length code that gives smaller numbers shorter codewords). The details differ; the idea is the same: predict, take the residual, entropy-code it.") + "</p>")}`,

        remember: [
          L("预测本身可逆、不省比特；它把平坦的像素直方图变成尖峰状的残差直方图，熵编码再从中省比特。",
            "Prediction is reversible and saves no bits by itself; it turns a flat pixel histogram into a peaked residual histogram, and entropy coding saves bits from that."),
          L("只能用因果邻域（已解码的像素），这样解码器才能算出同样的预测。",
            "Only the causal neighborhood (already-decoded pixels) may be used, so the decoder can compute the same prediction."),
          L("没有一种预测器处处最好：平面预测在渐变内部完全准确，但在边缘处会严重出错；Paeth/MED 用平面估计来察觉边缘，因此更稳妥。",
            "No predictor wins everywhere: plane prediction is exact inside gradients but badly wrong at edges; Paeth and MED use the plane estimate to sense edges, so they are safer all-rounders."),
        ],

        check: [
          {
            q: L("在“线性渐变”上用左邻居 W 预测，几乎每个残差都是 9。残差不是 0，为什么残差的熵只有约 0.36 比特（像素本身约 7.4 比特）？",
              "On the linear gradient, predicting from W makes almost every residual equal 9. The residuals are not zero, so why is the residual entropy only about 0.36 bits (versus about 7.4 bits for the pixels)?"),
            options: [
              L("因为 9 很小", "Because 9 is a small number"),
              L("熵只看分布有多集中，不看数值大小；几乎总是同一个值就几乎不含信息", "Entropy measures how concentrated the distribution is, not how big the values are; a value that is almost always the same carries almost no information"),
              L("因为解码器知道渐变的斜率", "Because the decoder knows the slope of the gradient"),
            ],
            answer: 1,
            why: L("熵只取决于概率。一个总是出现的值概率接近 1，信息量 −log₂1 = 0。", "Entropy depends only on probabilities. A value that always appears has probability near 1 and information −log₂ 1 = 0."),
          },
          {
            q: L("为什么预测器不能用当前像素正下方的像素？", "Why can't a predictor use the pixel directly below the current one?"),
            options: [
              L("它离得太远", "It is too far away"),
              L("解码器解到当前像素时还不知道它", "When the decoder reaches the current pixel, it does not know that pixel yet"),
              L("会让残差变大", "It would make residuals larger"),
            ],
            answer: 1,
            why: L("光栅顺序下，下方像素在当前像素之后才解码。用它预测，解码器就无法重复编码器的猜测。", "In raster order, the pixel below is decoded after the current one. A prediction using it could not be repeated by the decoder."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-pred-toy]");
      const [imgCanvas, resCanvas] = toy.querySelectorAll("canvas");
      const draw = () => {
        const img = image(toy.querySelector("[data-scene]").value);
        const key = toy.querySelector("[data-predictor]").value;
        const res = residuals(img, key);
        paint(imgCanvas, img, false);
        paint(resCanvas, res, true);
        const flatPix = img.flat(), flatRes = res.flat();
        const { bins, labels } = histogram(flatRes);
        toy.querySelector("[data-hist]").innerHTML =
          '<p class="cells-title">' + L("残差直方图：每根柱子 = 有多少个像素的残差等于这个值（高亮的是 0；最左/最右两根统计所有超出 ±12 的）。一根又高又窄的尖峰 = 省比特。",
            "Residual histogram: each bar counts the pixels whose residual has that value (the highlighted bar is 0; the far-left and far-right bars count everything beyond ±12). One tall, narrow spike = few bits.") + "</p>" +
          barChart(bins, { labels, height: 130, valueLabels: false, highlight: 13, title: L("残差直方图", "Residual histogram") });
        const hPix = entropyOf(flatPix), hRes = entropyOf(flatRes);
        const small = flatRes.filter(v => Math.abs(v) <= 2).length / flatRes.length;
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        toy.querySelector("[data-stats]").innerHTML =
          stat(L("像素的熵（不预测）", "Entropy of pixels (no prediction)"), hPix.toFixed(2) + L(" 比特/像素", " bits/px")) +
          stat(L("残差的熵（越小越好）", "Entropy of residuals (lower is better)"), hRes.toFixed(2) + L(" 比特/像素", " bits/px")) +
          stat(L("猜测与真实值相差不超过 2 的比例", "Guesses within 2 of the truth"), Math.round(small * 100) + "%") +
          stat(L("整张图（256 像素）理论上最少要几比特：传残差 vs 传原像素", "Total bits for all 256 pixels (theoretical minimum): send residuals vs. raw pixels"),
            Math.round(hRes * 256) + L(" vs ", " vs ") + Math.round(hPix * 256));
        const sceneKey = toy.querySelector("[data-scene]").value;
        const saved = L(`残差只需 <b>${hRes.toFixed(2)}</b> 比特/像素，原来要 ${hPix.toFixed(2)}，省了约 <b>${Math.round((1 - hRes / hPix) * 100)}%</b>。`,
          `Residuals need <b>${hRes.toFixed(2)}</b> bits/pixel instead of ${hPix.toFixed(2)}: about <b>${Math.round((1 - hRes / hPix) * 100)}%</b> fewer bits.`);
        toy.querySelector("[data-verdict]").innerHTML = sceneKey === "gradient" && key === "med"
          ? L("有意思：这个渐变向右、向下都变亮，所以 NW 总比 W 和 N 都暗，MED 把它当成“边缘”，返回 N，内部残差恒为 5。换成平面预测，内部残差恒为 0，但它的熵反而更高（0.67 比 0.36）：边界像素退回用 W 或 N，残差里混进了 9 和 5。对熵来说，“总是 5”和“总是 0”一样便宜。",
            "Interesting: this ramp brightens both rightward and downward, so NW is always darker than both W and N. MED reads that as an edge and returns N, leaving a constant residual of 5 inside the image. Plane prediction makes the inner residuals exactly 0, yet its entropy is higher (0.67 vs 0.36): border pixels fall back to W or N, mixing 9s and 5s in with the 0s. For entropy, “always 5” is just as cheap as “always 0”.")
          : sceneKey === "gradient" && (key === "plane" || key === "avg")
          ? saved + (key === "plane"
            ? L(" 为什么比 W（0.36）还高？图内部平面预测完全准确（残差 0），但第一行和第一列只能退回用 W 或 N，留下一些 9 和 5。0、9、5 三种值混在一起，比 W 的“几乎总是 9”更费比特。",
              " Why is that higher than W (0.36)? Inside the image Plane is exact (residual 0), but the first row and column fall back to W or N and leave some 9s and 5s. Mixing three values (0, 9, 5) costs more bits than W's \"almost always 9\".")
            : L(" 为什么比 W（0.36）还高？图内部平均值总是差 7（W 差 9、N 差 5，取中间），但第一行和第一列退回用 W 或 N，留下 9 和 5。7、9、5 三种值混在一起，比 W 的“几乎总是 9”更费比特。",
              " Why is that higher than W (0.36)? Inside the image Average always misses by 7 (halfway between W's 9 and N's 5), but the first row and column fall back to W or N and leave 9s and 5s. Mixing three values (7, 9, 5) costs more bits than W's \"almost always 9\"."))
          : sceneKey === "stripes" && key === "med"
          ? saved + L(" 为什么 MED 在这里不如 Paeth（0.42）？MED 在一半像素上相信平面估计，正好猜对（残差 0）；在另一半像素上把条纹交界当成“边缘”，返回 N，差 2。0 和 2 各占一半，每个像素要多花约 1 比特。Paeth 在这张图上总是选 N，总是差 2，只有一种值，几乎不花比特。没有哪个预测器处处最好。",
            " Why is MED worse than Paeth (0.42) here? On half of the pixels MED trusts the plane estimate and is exactly right (residual 0); on the other half it treats the stripe boundary as an edge, returns N, and misses by 2. A half-and-half mix of 0 and 2 costs about 1 extra bit per pixel. On this image Paeth always picks N and always misses by exactly 2: one repeated value, almost free. No predictor wins everywhere.")
          : key === "none"
          ? L("不预测时残差就是像素本身，熵不变。选一个真正的预测器试试。", "With no prediction the residuals are the pixels themselves, so the entropy is unchanged. Pick a real predictor.")
          : hRes < 1.5 && small < 0.5
          ? saved + L(" 奇怪：大多数残差并不接近 0（残差图有颜色），熵却很低。原因：残差几乎只取<b>一两个固定值</b>。熵只看“重复得多不多”，不看数值大小。",
            " Odd: most residuals are not near 0 (the map is colored), yet the entropy is low. The reason: the residuals take only <b>one or two fixed values</b>. Entropy cares about how repetitive the values are, not how big they are.")
          : saved + L(" （这是只用 256 个像素算的熵，只适合拿来比较不同预测器。）",
            " (This entropy comes from only 256 pixels, so use it to compare predictors, not as an exact file size.)");
      };
      const echo = toy.querySelector("[data-try-echo]");
      const output = toy.querySelector(".sample-grid");
      const setState = (scene, pred, echoHtml) => {
        toy.querySelector("[data-scene]").value = scene;
        toy.querySelector("[data-predictor]").value = pred;
        draw();
        echo.hidden = !echoHtml;
        echo.innerHTML = echoHtml || "";
        // Bring the pictures and numbers into view (on a phone they are far below the guide).
        // Deferred so the shared "Do it for me" handler's own scroll does not cancel it.
        setTimeout(() => output.scrollIntoView({ block: "start", behavior: reduceMotion() ? "auto" : "smooth" }), 30);
        [echo, toy.querySelector("[data-stats]"), toy.querySelector("[data-verdict]")].forEach(el => { if (!el.hidden) flash(el); });
      };
      const tries = predTries();
      toy.querySelectorAll("[data-preset]").forEach(button => button.addEventListener("click", () => {
        const i = Number(button.dataset.preset), t = tries[i];
        setState(t.scene, t.pred, "<b>" + L(`第 ${i + 1} 步：`, `Try ${i + 1}: `) + "</b>" + t.do + "<br><b>" +
          L("看这里：", "What to notice: ") + "</b>" + t.see);
      }));
      toy.querySelector("[data-pred-reset]").addEventListener("click", () => setState("photo", "med", ""));
      // A manual change makes the echoed hint stale, so hide it.
      toy.addEventListener("input", () => { echo.hidden = true; draw(); });
      draw();

      const mini = root.querySelector("[data-med-toy]");
      const drawMini = () => {
        const v = k => Number(mini.querySelector(`[data-v="${k}"]`).value);
        const W = v("w"), N = v("n"), NW = v("nw");
        ["w", "n", "nw"].forEach(k => { mini.querySelector(`[data-o="${k}"]`).textContent = v(k); });
        const branch = NW >= Math.max(W, N) ? 2 : NW <= Math.min(W, N) ? 4 : 6;
        const m = med(W, N, NW);
        const plane = W + N - NW;
        const p = paethPick(W, N, NW);
        const pd = [Math.abs(plane - W), Math.abs(plane - N), Math.abs(plane - NW)];
        const pLine = pd[0] <= pd[1] && pd[0] <= pd[2] ? 5 : pd[1] <= pd[2] ? 6 : 7;
        highlightLines(mini, [branch - 1, branch], "med");
        highlightLines(mini, [1, pLine], "paeth");
        const split = `linear-gradient(90deg, ${grayShade(m)} 50%, ${grayShade(p)} 50%)`;
        mini.querySelector("[data-mini]").innerHTML =
          cells([NW, N], { shade: grayShade, labels: ["NW", "N"] }) +
          cells([W, m === p ? m : m + "|" + p], { shade: (val, i) => i === 0 ? grayShade(W) : split,
            labels: ["W", "x"], classes: ["", "hit"] }) +
          '<p class="toy-hint">' + (m === p
            ? L(`x 格子显示猜测：MED 和 Paeth 都猜 ${m}。`, `The x square shows the guess: MED and Paeth both say ${m}.`)
            : L(`x 格子显示猜测：左半是 MED 的 ${m}，右半是 Paeth 的 ${p}。`, `The x square shows the guesses: left half MED's ${m}, right half Paeth's ${p}.`)) + "</p>";
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        mini.querySelector("[data-mini-stats]").innerHTML =
          stat(L("平面估计 W+N−NW", "Plane estimate W+N−NW"), plane) + stat(L("MED 的猜测", "MED's guess"), m) + stat(L("Paeth 的猜测", "Paeth's guess"), p);
        const pName = { 5: "W", 6: "N", 7: "NW" }[pLine];
        const best = Math.min(...pd);
        const tied = ["W", "N", "NW"].filter((_, i) => pd[i] === best);
        const tieText = tied.length > 1
          ? L(` ${tied.join("、")} 离 ${plane} 一样近；Paeth 按 W、N、NW 的顺序检查，平局时先到先得，所以选 ${pName}。`,
            ` ${tied.length === 3 ? "W, N and NW" : tied.join(" and ")} are equally close to ${plane}; Paeth checks W first, then N, then NW, so ties go to ${pName}.`)
          : "";
        const paethText = tied.length > 1
          ? L(` Paeth 只能返回真实邻居。`, ` Paeth can only return a real neighbor.`) + tieText + L(` 结果 ${pName} = ${p}。`, ` Result: ${pName} = ${p}.`)
          : L(` Paeth 只能返回真实邻居，选了离 ${plane} 最近的 ${pName} = ${p}。`,
            ` Paeth can only return a real neighbor; it picks the one closest to ${plane}: ${pName} = ${p}.`);
        const eqText = NW === W && NW === N
          ? L(`三个邻居都等于 ${NW}：一块平坦区域。MED 的所有分支都给出 ${m}。`, `All three neighbors equal ${NW}: a flat patch. Every MED branch gives ${m}.`)
          : L(`NW 等于 ${NW === W ? "W" : "N"}（${NW}），所以平面估计 W+N−NW 正好就是 ${NW === W ? "N" : "W"} = ${plane}；MED 的边缘分支也返回 ${m}，走哪条分支结果都一样。`,
            `NW equals ${NW === W ? "W" : "N"} (${NW}), so the plane estimate W+N−NW is exactly ${NW === W ? "N" : "W"} = ${plane}; MED's edge branch also returns ${m}, so the branch makes no difference.`);
        const medLines = L(`<b>MED 走了：${branch === 6 ? "平滑分支" : "边缘分支"}（第 ${branch}–${branch + 1} 行）。</b> `,
          `<b>MED took: the ${branch === 6 ? "smooth" : "edge"} branch (lines ${branch}–${branch + 1}).</b> `);
        mini.querySelector("[data-mini-explain]").innerHTML = medLines + (branch !== 6 && plane === m
          ? eqText
          : branch === 6
          ? L(`NW 落在 W 和 N 之间：看起来是一块平滑的斜坡，MED 相信平面估计 ${plane}，让斜坡继续延伸。`, `NW lies between W and N: this looks like a smooth slope, so MED trusts the plane estimate ${plane} and continues the slope.`)
          : L(`NW 比 W、N 都${branch === 2 ? "亮" : "暗"}：很可能有一条边经过 x 附近。平面估计 ${plane} ${plane < 0 || plane > 255 ? "甚至超出了 0–255" : "不可靠"}，MED 改为返回${branch === 2 ? "较小" : "较大"}的邻居 ${m}，照搬边的一侧。`,
            `NW is ${branch === 2 ? "brighter" : "darker"} than both W and N: an edge probably runs near x. The plane estimate ${plane} ${plane < 0 || plane > 255 ? "even falls outside 0–255" : "is unreliable"}, so MED returns the ${branch === 2 ? "smaller" : "larger"} neighbor, ${m}, copying one side of the edge.`)) +
          "<br><b>" + L(`Paeth 走了：第 ${pLine + 1} 行。</b>`, `Paeth took: line ${pLine + 1}.</b>`) + paethText;
      };
      const setMini = (nw, n, w) => {
        [["nw", nw], ["n", n], ["w", w]].forEach(([k, val]) => { mini.querySelector(`[data-v="${k}"]`).value = val; });
        drawMini();
        setTimeout(() => mini.querySelector(".walk-state").scrollIntoView({ block: "nearest", behavior: reduceMotion() ? "auto" : "smooth" }), 30);
        flash(mini.querySelector("[data-mini-explain]"));
      };
      mini.querySelectorAll("[data-mini-preset]").forEach(b => b.addEventListener("click", () => setMini(...b.dataset.miniPreset.split(",").map(Number))));
      mini.querySelector("[data-mini-reset]").addEventListener("click", () => setMini(200, 190, 60));
      mini.addEventListener("input", drawMini);
      drawMini();
    },
  });
})();
