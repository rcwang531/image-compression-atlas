"use strict";

defineTerms({
  "step-size": {
    zh: ["量化步长 (Δ)", "量化格点之间的距离。步长越大，格点越稀，能区分的值越少，误差越大，比特越少。"],
    en: ["Step size (Δ)", "The spacing between quantization grid points. A larger step means a coarser grid, fewer distinguishable values, more error, and fewer bits."],
  },
  "dead-zone": {
    zh: ["死区", "量化器在 0 附近特意加宽的区间：落在里面的小数值都变成 0。JPEG 2000 的量化器就是这样；H.264 等视频编码器在编码端取整时也有同样的效果。代价是小值的误差最多可到 Δ（而不是 Δ/2），换来更多很便宜的 0。"],
    en: ["Dead zone", "A deliberately wider quantization bin around 0, so that all small values become 0. JPEG 2000's quantizer works this way, and the rounding inside H.264-style video encoders has the same effect. The price is more error on small values (up to Δ instead of Δ/2); the gain is many more zeros, which are very cheap to code."],
  },
  distortion: {
    zh: ["失真", "重建值与原值之间的差别有多大，需要用一个数来衡量，常用均方误差（MSE）或最大绝对误差。"],
    en: ["Distortion", "A single number for how different the reconstruction is from the original, commonly the mean squared error (MSE) or the maximum absolute error."],
  },
  mse: {
    zh: ["均方误差 (MSE)", "误差平方的平均值。平方让大误差受到更重的惩罚。常见的画质分数 PSNR（峰值信噪比）就是由 MSE 换算出来的：MSE 越小，PSNR 越高。", "均方误差"],
    en: ["Mean squared error (MSE)", "The average of the squared errors. Squaring punishes large errors more. The common quality score PSNR (peak signal-to-noise ratio) is computed from it: lower MSE means higher PSNR.", "mean squared error (MSE)"],
  },
  "rate-distortion": {
    zh: ["率失真权衡", "码率（比特数）和失真不能同时变小：省比特就要接受更多误差。有损编码器就是在这条曲线上选一个点。"],
    en: ["Rate–distortion trade-off", "Rate (bits) and distortion cannot both shrink: saving bits means accepting more error. A lossy codec chooses one point on this curve."],
  },
});

(() => {
  // 40 residual-like values: evenly spaced quantiles of a Laplace distribution (scale 6),
  // so the data is fixed, symmetric, and peaked at 0 like real prediction residuals.
  const data = Array.from({ length: 40 }, (_, i) => {
    const u = (i + 0.5) / 40 - 0.5;
    return Math.round(-6 * Math.sign(u) * Math.log(1 - 2 * Math.abs(u)) * 10) / 10;
  });
  const steps = Array.from({ length: 24 }, (_, i) => (i + 1) / 2); // 0.5 … 12

  const quantizers = {
    uniform: {
      index: (x, d) => Math.sign(x) * Math.round(Math.abs(x) / d), // ties (x/Δ = k + ½) go away from 0, symmetrically
      value: (q, d) => q * d,
    },
    deadzone: {
      index: (x, d) => Math.sign(x) * Math.floor(Math.abs(x) / d),
      value: (q, d) => q === 0 ? 0 : Math.sign(q) * (Math.abs(q) + 0.5) * d,
    },
  };

  function run(mode, d) {
    const Q = quantizers[mode];
    const indices = data.map(x => Q.index(x, d) + 0); // + 0 turns −0 into 0
    const recon = indices.map(q => Q.value(q, d));
    const errors = data.map((x, i) => recon[i] - x);
    return {
      indices,
      recon,
      rate: entropyOf(indices),
      mse: errors.reduce((s, e) => s + e * e, 0) / data.length,
      maxErr: Math.max(...errors.map(Math.abs)),
      zeros: indices.filter(q => q === 0).length,
    };
  }

  function numberLine(mode, d, r) {
    const W = 640, H = 160, lo = -24, hi = 24, left = 14, right = 14;
    const px = v => left + (v - lo) / (hi - lo) * (W - left - right);
    const yTop = 30, yBottom = 100;
    // Spread the original dots over three rows so the crowded middle stays readable.
    const rowY = i => yTop + (i % 3 - 1) * 8;
    let svg = "";
    if (mode === "deadzone") {
      svg += '<rect x="' + px(-d) + '" y="' + (yTop - 12) + '" width="' + (px(d) - px(-d)) + '" height="' + (yBottom - yTop + 24) + '" fill="#f8efe4"/>';
    }
    svg += '<line class="axis" x1="' + left + '" x2="' + (W - right) + '" y1="' + yBottom + '" y2="' + yBottom + '"/>';
    // Grid points the decoder can output.
    const Q = quantizers[mode];
    for (let q = -60; q <= 60; q++) {
      const v = Q.value(q, d);
      if (v < lo || v > hi) continue;
      svg += '<line x1="' + px(v) + '" x2="' + px(v) + '" y1="' + (yBottom - 9) + '" y2="' + (yBottom + 9) + '" stroke="#2f3d44" stroke-width="1.6"/>';
    }
    data.forEach((x, i) => {
      svg += '<line x1="' + px(x).toFixed(1) + '" x2="' + px(r.recon[i]).toFixed(1) + '" y1="' + rowY(i) + '" y2="' + yBottom + '" stroke="#9fb0a8" stroke-width="1" opacity=".6"/>' +
        '<circle cx="' + px(x).toFixed(1) + '" cy="' + rowY(i) + '" r="3.2" fill="#d9822b" opacity=".85"/>';
    });
    const used = counts(r.recon);
    for (const [v, n] of used) {
      if (v < lo || v > hi) continue;
      svg += '<circle class="dot-mark" cx="' + px(v).toFixed(1) + '" cy="' + yBottom + '" r="' + (3 + Math.sqrt(n) * 1.6).toFixed(1) + '"/>';
    }
    for (const v of [-20, -10, 0, 10, 20]) {
      svg += '<text class="muted" x="' + px(v) + '" y="' + (yBottom + 24) + '" text-anchor="middle">' + v + "</text>";
    }
    svg += '<text class="muted" x="' + left + '" y="12">' + L("橙点 = 原值", "orange dots = original values") + "</text>" +
      '<text class="muted" x="' + left + '" y="' + (H - 4) + '">' + L("↑ 绿点 = 重建值 = 用到的索引 q（圆越大，落在此处的值越多）", "↑ green dots = reconstructed values = indices q in use (bigger = more values)") + "</text>";
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + L("量化数轴", "Quantization number line") + '" style="max-width:none;width:100%">' + svg + "</svg>";
  }

  // Both curves are computed once; the axes are shared so the two modes can be compared directly.
  const curves = {
    uniform: steps.map(s => ({ s, ...run("uniform", s) })),
    deadzone: steps.map(s => ({ s, ...run("deadzone", s) })),
  };

  function rdCurve(mode, d) {
    const W = 420, H = 230, left = 44, right = 14, top = 14, bottom = 40;
    const all = curves.uniform.concat(curves.deadzone);
    const maxD = Math.max(...all.map(p => p.mse)) * 1.05;
    const maxR = Math.max(...all.map(p => p.rate)) * 1.08;
    const px = v => left + v / maxD * (W - left - right);
    const py = v => top + (maxR - v) / maxR * (H - top - bottom);
    let svg = '<line class="axis" x1="' + left + '" x2="' + (W - right) + '" y1="' + py(0) + '" y2="' + py(0) + '"/>' +
      '<line class="axis" x1="' + left + '" x2="' + left + '" y1="' + top + '" y2="' + py(0) + '"/>';
    for (let b = 0; b <= maxR; b += 1) {
      svg += '<line class="grid" x1="' + left + '" x2="' + (W - right) + '" y1="' + py(b) + '" y2="' + py(b) + '"/>' +
        '<text class="muted" x="' + (left - 6) + '" y="' + (py(b) + 4) + '" text-anchor="end">' + b + "</text>";
    }
    const tick = maxD > 40 ? 20 : maxD > 20 ? 10 : maxD > 8 ? 4 : 2;
    for (let v = tick; v < maxD; v += tick) {
      svg += '<text class="muted" x="' + px(v).toFixed(1) + '" y="' + (py(0) + 14) + '" text-anchor="middle">' + v + "</text>";
    }
    const path = points => points.map((p, i) => (i ? "L" : "M") + px(p.mse).toFixed(1) + " " + py(p.rate).toFixed(1)).join("");
    const other = mode === "uniform" ? "deadzone" : "uniform";
    // Current mode underneath (thick green), the other mode on top (thin grey dashes), so both stay visible where they overlap.
    svg += '<path class="curve" style="stroke-width:3.5;opacity:.75" d="' + path(curves[mode]) + '"/>' +
      '<path d="' + path(curves[other]) + '" fill="none" stroke="#5f6b70" stroke-width="1.4" stroke-dasharray="4 3"/>';
    const current = curves[mode].find(p => p.s === d);
    svg += '<circle class="dot-mark" r="6" cx="' + px(current.mse).toFixed(1) + '" cy="' + py(current.rate).toFixed(1) + '"/>' +
      '<text x="' + (px(current.mse) + 9).toFixed(1) + '" y="' + (py(current.rate) - 8).toFixed(1) + '" font-size="12" fill="#182530">Δ = ' + d + "</text>" +
      '<text class="muted" x="' + ((left + W - right) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + L("失真：均方误差 →", "distortion: mean squared error →") + "</text>" +
      '<text class="muted" transform="translate(12 ' + ((top + py(0)) / 2) + ') rotate(-90)" text-anchor="middle">' + L("码率：比特/样本 →", "rate: bits per sample →") + "</text>";
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + L("率失真曲线", "Rate–distortion curve") + '">' + svg + "</svg>";
  }

  registerModule({
    id: "quantization",
    part: "lossy",
    order: 2,
    track: "residual",
    title: ["量化与率失真", "Quantization and rate–distortion"],
    summary: [
      "把数值取整到一个粗格点上：比特变少，误差变大。步长就是这两者之间的旋钮。",
      "Round values onto a coarse grid: fewer bits, more error. The step size is the knob between the two.",
    ],
    tldr: [
      "想比无损压得更小，就得放弃一些精度，量化就是放弃精度的办法。它把每个数除以一个步长，再四舍五入成整数；解码器乘回去，得到一个接近的数，误差最多半个步长。之所以省比特，是因为许多不同的输入现在共用同一个值，而且其中很多是 0，写起来很便宜。步长越大，文件越小，误差越大，各种软件里的“质量”滑块，调的其实就是这个取舍。取整无法撤销，所以关键在于把误差放到最不要紧的地方：JPEG 对人眼几乎看不出的细纹用大步长，对大块的形状用小步长；另一些编码器干脆把接近 0 的数都变成 0，因为它们对画面贡献很小。",
      "To make a file smaller than lossless coding allows, you have to give up some precision, and quantization is the way to do it. It divides each number by a step size and rounds to the nearest whole number. The decoder multiplies back and gets something close, off by at most half a step. This saves bits because many different inputs now share one value, and many of those values are 0, which is cheap to write. A larger step means a smaller file and a larger error, and this trade-off is what the quality slider in any program really adjusts. Rounding cannot be undone, so the skill lies in placing the error where it matters least. JPEG uses large steps for fine texture that the eye hardly sees and small steps for broad shapes, while some other codecs turn everything near 0 into 0, because such values add little to the picture.",
    ],
    needs: ["dct", "entropy"],
    milestones: ["jpeg", "jpeg-2000", "jpeg-ls", "smith-rowe", "thc"],

    render() {
      return {
        idea: `
          <p>${L(
            `${term("quantization")}把一个数换成间距为 ${term("step-size")} 的格点中离它最近的那个。编码器只发送整数“索引” q = round(x / Δ)，解码器输出 q · Δ。例如 Δ = 10、x = 23.4：q = 2，重建为 20，误差 3.4。`,
            `${term("quantization", "Quantization")} replaces a number with the nearest point on a grid of spacing ${term("step-size", "Δ (the step size)")}. The encoder sends only the integer index q = round(x / Δ), and the decoder outputs q · Δ. For example, with Δ = 10 and x = 23.4: q = 2, the reconstruction is 20, and the error is 3.4.`)}</p>
          <p>${L(
            `为什么省比特？许多不同的输入共享同一个索引，可能出现的${term("symbol", "符号")}变少了，而 0 附近的索引变得更常见，于是${term("entropy")}下降。代价是${term("distortion")}：每个值最多偏差 Δ/2，常用${term("mse")}来衡量平均误差。`,
            `Why does this save bits? Many different inputs share one index, so there are fewer possible ${term("symbol", "symbols")} and the indices near 0 become even more common, which lowers the ${term("entropy")}. The price is ${term("distortion")}: each value moves by at most Δ/2, and the average damage is usually measured by the ${term("mse")}.`)}</p>
          ${note("key", "<p>" + L(
            `这就是${term("rate-distortion")}：Δ 越大，比特越少、误差越大。多数${term("lossy", "有损")}${term("codec", "编码器")}的“质量”滑块，主要就是在选 Δ，也就是在率失真曲线上选一个点。`,
            `This is the ${term("rate-distortion")}: a bigger Δ gives fewer bits and more error. The quality slider of most ${term("lossy")} ${term("codec", "codecs")} is mainly a choice of Δ, which is a choice of one point on the rate–distortion curve.`) + "</p>")}
          ${note("warn", "<p>" + L(
            "量化不可逆：知道 q = 2 只说明 x 在 15 到 25 之间，解码器无论多聪明都找不回 23.4。所以量化必须放在“可以接受误差”的地方。",
            "Quantization cannot be undone: q = 2 only says that x was between 15 and 25, and no decoder, however clever, can recover 23.4. So quantization belongs only where error is acceptable.") + "</p>")}
          <p>${L(
            `许多编码器（JPEG 2000、H.264）在 0 附近使用更宽的${term("dead-zone")}：很小的${term("coefficient", "系数")}对画面贡献很小，常常只是噪声，干脆归零，换来更多 0 和更短的码流。JPEG 则给 ${term("dct", "DCT")} 的 64 个系数各自一个步长，写在“量化表”里：人眼对细小的纹理（高频）不敏感，所以高频的步长大多更大；常见软件的质量参数就是把整张表放大或缩小（标准本身没有规定这个参数）。`,
            `Many codecs (JPEG 2000, H.264) use a wider ${term("dead-zone")} around 0: tiny ${term("coefficient", "coefficients")} add little to the picture and are often just noise, so they are sent to zero, buying more zeros and a shorter stream. JPEG instead gives each of the 64 ${term("dct", "DCT")} coefficients its own step, listed in a quantization table. The eye is less sensitive to fine texture (high frequencies), so high frequencies mostly get larger steps, and the quality setting in common software scales the whole table up or down (the standard itself defines no such setting).`)}</p>`,

        play: `
          <div class="toy" data-quant-toy>
            ${guide({
              shows: L(
                `40 个类似预测${term("residual", "残差")}的数（大多接近 0，偶尔较大）。量化把每个数“吸”到最近的格点上。你只有一个旋钮：步长 Δ。看它怎样同时改变比特数和误差。`,
                `Forty numbers shaped like prediction ${term("residual", "residuals")}: mostly near 0, occasionally large. Quantization snaps each one to the nearest grid point. You have one knob, the step Δ; watch how it changes bits and error at the same time.`),
              tries: [
                {
                  do: L("选“均匀”，把步长拖到 1（很细的格点）。", "Select “Uniform” and drag the step to 1 (a fine grid)."),
                  see: L("几乎每个橙点都垂直落到下面的格点上，几乎不动：最大误差只有 0.5。但 40 个数用了 27 个不同的索引 q（27 个绿点），每个值约 4.60 比特。质量高，比特贵。",
                    "Almost every orange dot drops straight down onto the line: the largest error is only 0.5. But the 40 numbers use 27 different indices q (27 green dots), about 4.60 bits each. High quality, expensive."),
                  set: { target: "[data-preset]", value: "uniform:1" },
                },
                {
                  do: L("仍用“均匀”，把步长拖到 8（很粗的格点）。", "Still on “Uniform”, drag the step to 8 (a coarse grid)."),
                  see: L("灰线变斜了：很多点被拉到同一个绿点上。只剩 7 个不同索引，比特降到约 2.08，有一半（20/40）的值变成 0；代价是最大误差升到 3.9（上限 8/2 = 4）。",
                    "The grey lines slant: many dots are pulled onto the same green dot. Only 7 different indices remain, bits fall to about 2.08, and half the values (20/40) become 0. The price: the largest error rises to 3.9 (the limit is 8/2 = 4)."),
                  set: { target: "[data-preset]", value: "uniform:8" },
                },
                {
                  do: L("保持 Δ = 8，点“带死区”。", "Keep Δ = 8 and press “With dead zone”."),
                  see: L("出现一条浅色带：落在 −8 到 8 之间的值全部变成 0（30/40，原来是 20/40），比特从 2.08 降到约 1.24；但最大误差从 3.9 升到 7.7（小值的误差最多可到 Δ，而不是 Δ/2）。为什么编码器愿意这样？很小的系数大多只是噪声，丢掉它们画面几乎不变，而一长串 0 编码起来非常便宜。",
                    "A shaded band appears: every value between −8 and 8 becomes 0 (30/40 instead of 20/40), and bits drop from 2.08 to about 1.24. But the largest error grows from 3.9 to 7.7 (small values can now be off by up to Δ, not Δ/2). Why would a codec want this? Tiny coefficients are mostly noise, so dropping them barely changes the picture, and long runs of zeros are very cheap to code."),
                  set: { target: "[data-preset]", value: "deadzone:8" },
                },
                {
                  do: L("切回“均匀”，把步长从最小的 0.5 慢慢拖到最大的 12，只盯着右下角的率失真曲线。", "Switch back to “Uniform”, then slowly drag the step from its smallest value 0.5 to its largest 12, watching only the rate–distortion curve at the bottom right."),
                  see: L("绿色圆点沿曲线从左上滑到右下：比特一路下降（5.17 → 1.49），误差总体上升（只有 40 个数，偶尔有小起伏）。两者不可能同时变好，这就是率失真权衡。",
                    "The green dot slides along the curve from top left to bottom right: bits keep falling (5.17 → 1.49) while error climbs overall (with only 40 numbers there is a tiny wobble). You cannot improve both at once; that is the rate–distortion trade-off."),
                  set: { target: "[data-preset]", value: "sweep" },
                },
              ],
              reassure: L("不必弄懂每个数字。只要盯住两件事：“每个值的比特”和“最大误差”，看它们怎样反向变化。",
                "You don't need to follow every number. Watch two things, “bits per value” and “largest error”, and see them move in opposite directions."),
            })}
            <div class="toy-row">
              <label><span>${L("步长 Δ", "Step size Δ")} <output></output></span><input type="range" min="0" max="${steps.length - 1}" value="5" data-delta></label>
              <input type="hidden" data-preset>
              <div class="seg" role="group" aria-label="${L("量化器", "Quantizer")}">
                <button type="button" data-mode="uniform" aria-pressed="true">${L("均匀", "Uniform")}</button>
                <button type="button" data-mode="deadzone" aria-pressed="false">${L("带死区", "With dead zone")}</button>
              </div>
            </div>
            ${legend([
              ['<i style="background:#d9822b;border-radius:50%"></i>', L("橙点：一个原值（上方，错开成三排以免重叠）", "orange dot: an original value (top, spread over three rows so they don't overlap)")],
              ['<i style="background:#9fb0a8;height:3px"></i>', L("灰线：它被送到哪里", "grey line: where it is sent")],
              ['<i style="background:#53636a;width:2px"></i>', L("黑色竖线：解码器能输出的格点", "dark tick: a grid point the decoder can output")],
              ["var(--green)", L("绿点：实际用到的格点（一个索引 q），越大表示越多值落在这里", "green dot: a grid point in use (one index q); bigger means more values landed there")],
              ["#f8efe4", L("浅色带：死区（只在“带死区”时出现）", "shaded band: the dead zone (only with the dead zone on)")],
            ])}
            <div data-line></div>
            <p class="toy-hint">${L("索引 q = 一个值被送到第几个格点；真正存进文件的就是 q，而不是原值。", "Index q = which grid point a value was sent to; q is what actually gets stored, not the original value.")}</p>
            <p class="toy-hint" data-say aria-live="polite"></p>
            <div class="stat-row" data-stats></div>
            <div class="two-col">
              <div><p class="cells-title">${L(`索引 q 的${term("histogram", "直方图")}`, `${term("histogram", "Histogram")} of the indices q`)}</p><div data-hist></div>
                <p class="toy-hint">${L("每根柱子 = 有多少个值得到这个索引；绿柱是索引 0。柱子越少、越集中，需要的比特越少。", "Each bar = how many values got that index; the green bar is index 0. Fewer, taller bars need fewer bits.")}</p></div>
              <div><p class="cells-title">${L("率失真曲线（每个点是一个 Δ）", "Rate–distortion curve (each point is one Δ)")}</p><div data-rd></div>
                <div data-rd-legend></div>
                <p class="toy-hint">${L("越靠左上：误差小、比特多（高质量）。越靠右下：比特少、误差大。大圆点是你当前的 Δ。", "Top left: small error, many bits (high quality). Bottom right: few bits, big error. The big dot is your current Δ.")}</p>
                <p class="toy-hint">${L("两条曲线几乎重合：在同样的比特下，死区的均方误差和均匀量化差不多。它在真实编码器里的好处来自别处：被归零的小系数大多是噪声，而成串的 0 可以用游程等方法编得极便宜，这个简单的熵计数没有体现出来。", "The two curves almost overlap: at the same bits, the dead zone has about the same mean squared error as uniform. Its real-codec advantage comes from elsewhere: the zeroed small coefficients are mostly noise, and runs of zeros can be coded extremely cheaply (e.g. with run lengths), which this simple entropy count does not show.")}</p></div>
            </div>
          </div>`,

        build: `
          <p>${L(
            "量化器只有两行：编码端除以步长再取整，解码端乘回去。两端只需要约定同一个 Δ（写在码流头部）。",
            "A quantizer is two lines: the encoder divides by the step and rounds, and the decoder multiplies back. Both sides only need to agree on Δ, which is written in the stream header.")}</p>
          ${pseudo([
            "function QUANTIZE(x, Δ):",
            "  return round(x / Δ)                   // nearest integer (ties away from 0) → entropy coder",
            "",
            "function DEQUANTIZE(q, Δ):",
            "  return q · Δ                          // |x − q·Δ| ≤ Δ/2 always",
            "",
            "function QUANTIZE_DEADZONE(x, Δ):      // zero bin is (−Δ, Δ), twice as wide",
            "  return sign(x) · floor(|x| / Δ)",
            "",
            "function DEQUANTIZE_DEADZONE(q, Δ):",
            "  if q = 0 then return 0",
            "  return sign(q) · (|q| + ½) · Δ         // middle of the bin",
          ])}
          ${note("example", "<p>" + L(
            "在带死区的量化器里，0 附近的误差可以接近 Δ（而不是 Δ/2）。如果应用需要“每个像素误差 ≤ δ”的硬保证，就要用均匀量化并选 Δ = 2δ + 1，这正是近无损模块的做法。",
            "With a dead zone, the error near 0 can approach Δ rather than Δ/2. When an application needs a hard guarantee that every pixel's error is at most δ, use uniform quantization with Δ = 2δ + 1 on integers, which is exactly what the near-lossless module does.") + "</p>")}`,

        remember: [
          L("量化：发送 round(x/Δ)，重建 q·Δ；误差不超过 Δ/2。在“变换或预测 → 量化 → 熵编码”里，信息主要丢在这一步（JPEG 常用的降低色度分辨率是另一处损失）。", "Quantization sends round(x/Δ) and reconstructs q·Δ; the error is at most Δ/2. In “transform or predict → quantize → entropy-code”, this is the step where information is mainly lost (lowering the color resolution, as JPEG files often do, is a separate loss)."),
          L("Δ 变大 → 符号更少、熵更低、失真更大：这是率失真权衡。", "A larger Δ gives fewer symbols, lower entropy, and more distortion: the rate–distortion trade-off."),
          L("死区把小值归零：小值的误差变大（最多可到 Δ，而不是 Δ/2），但换来多得多的 0，而 0 编码起来非常便宜。", "A dead zone sends small values to zero: it adds error on small values (up to Δ instead of Δ/2) but makes many more zeros, which are very cheap to code."),
        ],

        check: [
          {
            q: L("Δ = 8 时，均匀量化的最大误差是多少？", "With Δ = 8, what is the largest possible error of a uniform quantizer?"),
            options: ["2", "4", "8"],
            answer: 1,
            why: L("每个值都被送到最近的格点，格点间距 8，所以最远偏 8/2 = 4。", "Every value goes to the nearest grid point; points are 8 apart, so the farthest it can move is 8/2 = 4."),
          },
          {
            q: L("为什么量化能降低熵，而不只是“让数变小”？", "Why does quantization lower the entropy, rather than just making the numbers smaller?"),
            options: [
              L("因为多个输入并到同一个索引，分布变得更集中", "Because many inputs merge into one index, so the distribution becomes more concentrated"),
              L("因为除以 Δ 后数字的位数变少", "Because dividing by Δ gives numbers with fewer digits"),
            ],
            answer: 0,
            why: L("熵只取决于概率分布。量化把概率质量合并到更少、更常见的符号上。", "Entropy depends only on the probability distribution. Quantization pools probability onto fewer, more common symbols."),
            hint: L("熵只看每个符号出现得有多频繁，不看数字有多大。把许多输入并到同一个索引，会让少数几个符号变得非常常见，于是需要的比特更少。", "Entropy only depends on how often each symbol appears, not on how big the numbers are. Merging many inputs into one index makes a few symbols very common, so fewer bits are needed."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-quant-toy]");
      const slider = toy.querySelector("[data-delta]");
      let mode = "uniform";
      const draw = () => {
        const d = steps[Number(slider.value)];
        const r = run(mode, d);
        toy.querySelector("output").textContent = d;
        toy.querySelector("[data-line]").innerHTML = numberLine(mode, d, r);
        const histogram = counts(r.indices);
        const lo = Math.min(...r.indices), hi = Math.max(...r.indices);
        const bins = Array.from({ length: hi - lo + 1 }, (_, i) => histogram.get(lo + i) ?? 0);
        const few = bins.length <= 21;
        toy.querySelector("[data-hist]").innerHTML = barChart(bins, {
          labels: few ? bins.map((_, i) => lo + i) : undefined,
          valueLabels: few,
          highlight: -lo,
          height: 170,
          title: L("索引直方图", "Index histogram"),
        });
        toy.querySelector("[data-rd]").innerHTML = rdCurve(mode, d);
        const dashed = '<i style="background:repeating-linear-gradient(90deg,#5f6b70 0 4px,transparent 4px 7px);height:2px"></i>';
        toy.querySelector("[data-rd-legend]").innerHTML = legend(mode === "uniform" ? [
          ["var(--green)", L("绿色粗线：均匀（当前）", "thick green line: uniform (current)")],
          [dashed, L("灰色虚线：带死区，用来对比", "grey dashed line: dead zone, for comparison")],
        ] : [
          ["var(--green)", L("绿色粗线：带死区（当前）", "thick green line: dead zone (current)")],
          [dashed, L("灰色虚线：均匀，用来对比", "grey dashed line: uniform, for comparison")],
        ]);
        const bound = mode === "uniform" ? d / 2 : d;
        const bits = r.rate.toFixed(2), maxErr = +r.maxErr.toFixed(2), limit = +bound.toFixed(2);
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        toy.querySelector("[data-stats]").innerHTML =
          stat(L("用到的不同索引 q（= 绿点数）", "Different indices q used (= green dots)"), histogram.size) +
          stat(L("每个值的比特（熵）", "Bits per value (entropy)"), bits) +
          stat(L("均方误差", "Mean squared error"), r.mse.toFixed(2)) +
          stat(L("最大误差", "Largest error"), maxErr + L("（上限 ", " (limit ") + limit + L("）", ")")) +
          stat(L("变成 0 的值", "Values sent to 0"), r.zeros + " / 40");
        toy.querySelector("[data-say]").innerHTML = L(
          `Δ = ${d}${mode === "deadzone" ? "（带死区）" : ""}：40 个数被并到 ${histogram.size} 个格点上，平均每个值约 ${bits} 比特；任何一个值最多偏离 ${maxErr}（上限 ${mode === "uniform" ? "Δ/2" : "Δ"} = ${limit}）。`,
          `Δ = ${d}${mode === "deadzone" ? " (dead zone)" : ""}: the 40 numbers collapse onto ${histogram.size} grid points, costing about ${bits} bits per value; no value moves by more than ${maxErr} (limit ${mode === "uniform" ? "Δ/2" : "Δ"} = ${limit}).`);
      };
      let sweep = null;
      const setMode = next => {
        mode = next;
        toy.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === next)));
      };
      const stopSweep = () => { clearInterval(sweep); sweep = null; };
      toy.querySelector(".seg").addEventListener("click", event => {
        const button = event.target.closest("[data-mode]");
        if (!button) return;
        setMode(button.dataset.mode);
        draw();
      });
      slider.addEventListener("input", event => { if (event.isTrusted) stopSweep(); draw(); });
      // "Do it for me" buttons write "mode:Δ" (or "sweep") here, so each try sets both the mode and the step.
      toy.querySelector("[data-preset]").addEventListener("input", event => {
        const [m, d] = event.target.value.split(":");
        if (m !== "sweep" && !quantizers[m]) return;
        stopSweep();
        toy.querySelector(".toy-row").scrollIntoView({ block: "nearest", behavior: "smooth" });
        if (m === "sweep") {
          setMode("uniform");
          slider.value = 0;
          draw();
          sweep = setInterval(() => {
            if (Number(slider.value) >= steps.length - 1 || !toy.isConnected) return stopSweep();
            slider.value = Number(slider.value) + 1;
            draw();
          }, 250);
          return;
        }
        setMode(m);
        slider.value = steps.indexOf(Number(d));
        draw();
      });
      draw();
    },
  });
})();
