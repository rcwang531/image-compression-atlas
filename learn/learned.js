"use strict";

defineTerms({
  vae: {
    zh: ["变分自编码器（VAE）", "一对网络：编码网络把图像 x 变成隐藏代码 z 的概率分布 q(z|x)，解码网络根据 z 给出 x 的概率分布 p(x|z)；再配一个 z 的先验 p(z)。训练目标是 ELBO。"],
    en: ["Variational autoencoder (VAE)", "A pair of networks: an encoder turns an image x into a probability distribution q(z|x) over a hidden code z, and a decoder turns z into a probability distribution p(x|z) over images; a prior p(z) completes it. It is trained with the ELBO.", "VAE"],
  },
  elbo: {
    zh: ["ELBO（证据下界）", "VAE 的训练目标：𝔼q[log p(x|z)] − KL(q(z|x)‖p(z))。它总是 ≤ log p(x)。换成比特、取负号后，就是“码率 + 失真”，也正是 bits-back 编码的平均文件大小。"],
    en: ["ELBO (evidence lower bound)", "The VAE's training objective: 𝔼q[log p(x|z)] − KL(q(z|x)‖p(z)). It is always ≤ log p(x). Negated and measured in bits, it is “rate + distortion”, which is also the average file size of bits-back coding.", "ELBO"],
  },
  "mutual-information": {
    zh: ["互信息", "知道一个变量后，对另一个变量的不确定性平均减少多少比特，记作 I(X;Z)。z 完全不含 x 的信息时为 0。"],
    en: ["Mutual information", "How many bits, on average, knowing one variable removes from the uncertainty about another, written I(X;Z). It is 0 when z says nothing about x.", "mutual information"],
  },
  "neural-network": {
    zh: ["神经网络", "由大量可调参数组成的函数，通过在数据上训练（不断调整参数，让衡量“错得多厉害”的损失变小）来学会从输入算出想要的输出。"],
    en: ["Neural network", "A function with many adjustable parameters that learns, by training on data (adjusting the parameters to shrink a “loss” that measures how wrong it is), to compute a desired output from its input."],
  },
  "autoregressive-model": {
    zh: ["自回归模型", "按固定顺序逐个预测：每个像素的概率分布只依赖于它之前已经出现的像素。PixelCNN 就是这类。"],
    en: ["Autoregressive model", "A model that predicts in a fixed order: each pixel's distribution depends only on the pixels that came before it. PixelCNN is one."],
  },
  "negative-log-likelihood": {
    zh: ["负对数似然 (NLL)", "模型给真实数据的概率取 −log₂ 后求平均。以 2 为底时单位是比特，它正好是用这个模型做熵编码的平均码长，也就是模型在这批数据上的交叉熵。"],
    en: ["Negative log-likelihood (NLL)", "The average of −log₂ of the probability a model gives the actual data. In base 2 it is measured in bits, and it equals the average code length when that model drives an entropy coder, i.e. the model's cross-entropy on that data.", "negative log-likelihood (NLL)"],
  },
  "laplace-distribution": {
    zh: ["拉普拉斯分布", "以 μ 为中心、两侧指数下降的尖峰分布，尺度 b 控制宽窄。预测残差的分布常常很接近它。"],
    en: ["Laplace distribution", "A peaked distribution centered at μ that falls off exponentially on both sides; the scale b sets its width. Prediction residuals often follow it closely.", "Laplace distribution"],
  },
  latent: {
    zh: ["潜变量", "模型内部的一组隐藏数值，不是像素本身，而是对图像的一种紧凑描述。学习型有损编码器量化并传输的就是它。"],
    en: ["Latent", "A set of hidden numbers inside a model: not the pixels themselves but a compact description of the image. Learned lossy codecs quantize and transmit these."],
  },
  hyperprior: {
    zh: ["超先验 (hyperprior)", "Ballé 等人提出：额外传一小段描述潜变量“局部尺度”的信息，让解码器能更准确地估计每个潜变量的概率。"],
    en: ["Hyperprior", "From Ballé et al.: send a small extra stream describing the local scale of the latents, so the decoder can estimate each latent's probability more accurately."],
  },
  "side-information": {
    zh: ["边信息", "为了帮助解码而额外传输的少量数据（例如模型参数、尺度），它本身也要花比特。"],
    en: ["Side information", "A small amount of extra data sent only to help decoding, such as model parameters or scales; it costs bits too."],
  },
});

(() => {
  // A smooth 1-D profile that rises, levels off, then falls.
  const seq = [80, 84, 89, 95, 102, 108, 113, 117, 120, 122, 123, 123, 122, 120, 117, 113];

  const laplaceCdf = (x, mu, b) => x < mu ? 0.5 * Math.exp((x - mu) / b) : 1 - 0.5 * Math.exp(-(x - mu) / b);
  // Probability of integer k in 0..255 under a Laplace(mu, b) discretized to integer bins.
  function laplaceP(k, mu, b) {
    const hi = k === 255 ? 1 : laplaceCdf(k + 0.5, mu, b);
    const lo = k === 0 ? 0 : laplaceCdf(k - 0.5, mu, b);
    return Math.max(hi - lo, 1e-12);
  }

  // Each model returns a distribution for pixel i given the pixels before it.
  const models = {
    uniform: {
      name: ["均匀分布", "Uniform"],
      tip: ["不猜：256 个值一样可能", "No guess: all 256 values equally likely"],
      params: () => null,
      p: () => 1 / 256,
    },
    fixed: {
      name: ["固定拉普拉斯（左邻居）", "Fixed Laplace (left neighbor)"],
      tip: ["以左邻居为中心、宽度固定（b = 8）的尖峰", "A peak centered on the left neighbor, always the same width (b = 8)"],
      params: i => i === 0 ? null : { mu: seq[i - 1], b: 8 },
    },
    fitted: {
      name: ["“学习型”替身", "“Learned” stand-in"],
      tip: ["延续最近两个像素的趋势来猜，并根据最近猜得准不准调整峰宽", "Continues the trend of the last two pixels, and narrows the peak when recent guesses were accurate"],
      params: i => {
        if (i === 0) return null;
        if (i === 1) return { mu: seq[0], b: 6 };
        const mu = Math.max(0, Math.min(255, 2 * seq[i - 1] - seq[i - 2]));
        const recent = [];
        for (let j = Math.max(2, i - 3); j < i; j++) recent.push(Math.abs(seq[j] - (2 * seq[j - 1] - seq[j - 2])));
        const b = recent.length ? Math.max(0.6, recent.reduce((a, c) => a + c, 0) / recent.length) : 4;
        return { mu, b };
      },
    },
  };
  const probability = (key, i, k) => {
    const params = models[key].params(i);
    return params ? laplaceP(k, params.mu, params.b) : 1 / 256;
  };
  const bitsFor = key => seq.map((x, i) => -Math.log2(probability(key, i, x)));

  // One shared y-scale for every model and pixel, so bar heights can be compared across models.
  // The tallest bar anywhere is the Learned model's peak, p ≈ 0.39.
  const P_MAX = 0.4;
  const fmtP = p => p >= 0.1 ? p.toFixed(2) : p.toFixed(3);

  // Bars of p(k) for k in a window around the true value; the true value is highlighted.
  // half = how many values to show on each side (smaller on phones so labels stay readable).
  function distributionChart(key, i, half = 24) {
    const x = seq[i];
    const lo = x - half, hi = x + half;
    const ks = [];
    for (let k = lo; k <= hi; k++) ks.push(k);
    const ps = ks.map(k => probability(key, i, k));
    const left = 40, right = 8, top = 46, bottom = 26;
    const width = half >= 20 ? 640 : 400, height = 230;
    const plotBottom = height - bottom;
    const slot = (width - left - right) / ks.length;
    const yOf = p => top + (1 - Math.min(p, P_MAX) / P_MAX) * (plotBottom - top);
    let svg = "";
    // y-axis: gridlines with probability ticks
    [0, 0.1, 0.2, 0.3, 0.4].forEach(t => {
      const y = yOf(t).toFixed(1);
      if (t > 0) svg += '<line class="grid" x1="' + left + '" x2="' + (width - right) + '" y1="' + y + '" y2="' + y + '"/>';
      svg += '<text class="muted" text-anchor="end" x="' + (left - 5) + '" y="' + (Number(y) + 4) + '">' + (t === 0 ? "0" : t.toFixed(1)) + "</text>";
    });
    svg += '<text class="muted" text-anchor="start" x="2" y="' + (top - 12) + '">p</text>';
    svg += '<line class="baseline" x1="' + left + '" x2="' + (width - right) + '" y1="' + plotBottom + '" y2="' + plotBottom + '"/>';
    const step = half >= 20 ? 8 : 4;
    ks.forEach((k, j) => {
      const bx = left + j * slot + 1;
      const y = yOf(ps[j]);
      const hit = k === x;
      svg += '<rect class="bar-mark' + (hit ? " hit" : "") + '" x="' + bx.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(1, slot - 2).toFixed(1) +
        '" height="' + Math.max(hit ? 2 : 0.8, plotBottom - y).toFixed(1) + '" rx="1.5"><title>p(' + k + ") = " + ps[j].toFixed(4) + "</title></rect>";
      if ((k - lo) % step === 0) svg += '<text class="bar-label-text" x="' + (bx + slot / 2 - 1).toFixed(1) + '" y="' + (height - 8) + '">' + k + "</text>";
    });
    const params = models[key].params(i);
    const halo = ' style="paint-order:stroke;stroke:var(--paper,#fff);stroke-width:4px;stroke-linejoin:round"';
    if (params) {
      const cx = left + (params.mu - lo + 0.5) * slot;
      if (cx > left && cx < width - right) {
        // Put the μ label on the side away from the actual value, so the two labels never meet.
        const toLeft = params.mu > x;
        svg += '<line class="axis" stroke-dasharray="4 3" x1="' + cx.toFixed(1) + '" x2="' + cx.toFixed(1) + '" y1="6" y2="' + plotBottom + '"/>' +
          '<text class="muted"' + halo + ' text-anchor="' + (toLeft ? "start" : "end") + '" x="' + (cx + (toLeft ? 5 : -5)).toFixed(1) + '" y="14">' +
          L("μ = " + params.mu + "（模型的猜测）", "μ = " + params.mu + " (the guess)") + "</text>";
      }
    } else {
      svg += '<text class="muted"' + halo + ' text-anchor="middle" x="' + ((left + width - right) / 2).toFixed(1) + '" y="' + (top + 40) + '">' +
        L("没有猜测：每个值都是 1/256 ≈ 0.004，柱子几乎贴地", "No guess: every value gets 1/256 ≈ 0.004, so the bars lie almost flat") + "</text>";
    }
    // The actual value: label directly above its bar, with a short leader line down to the bar.
    const px = probability(key, i, x);
    const barX = left + (x - lo + 0.5) * slot;
    const barTop = yOf(px);
    // Put the label beside the bar, on the side away from μ, where the neighboring bars are lower.
    const toRight = !params || params.mu <= x;
    const labelY = Math.max(30, barTop - 10);
    const labelText = L("真实值 " + x + "：p = " + fmtP(px), "actual " + x + ": p = " + fmtP(px));
    const textW = labelText.length * (L("中", "e") === "中" ? 9 : 6.6);
    const fits = toRight ? barX + slot + textW < width - right : barX - slot - textW > left;
    const goRight = fits ? toRight : !toRight;
    const labelX = barX + (goRight ? slot * 0.9 : -slot * 0.9);
    svg += '<line stroke="var(--green)" stroke-width="1.2" x1="' + barX.toFixed(1) + '" y1="' + (barTop - 2).toFixed(1) + '" x2="' + (labelX + (goRight ? -2 : 2)).toFixed(1) + '" y2="' + (labelY - 4).toFixed(1) + '"/>' +
      '<text class="bar-value" style="text-anchor:' + (goRight ? "start" : "end") + ';paint-order:stroke;stroke:var(--paper,#fff);stroke-width:4px;stroke-linejoin:round" x="' + labelX.toFixed(1) + '" y="' + labelY.toFixed(1) + '">' + labelText + "</text>";
    return '<span class="cells-title">' + L("像素 " + (i + 1) + " 的可能取值（横轴）及模型给每个值的概率 p（柱高；所有模型用同一把尺子）",
      "Possible values for pixel " + (i + 1) + " (across) and the probability p the model gives each (bar height; the same scale for every model)") + "</span>" +
      '<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="' +
      esc(L("模型对像素 " + (i + 1) + " 的预测分布", "Predicted distribution for pixel " + (i + 1))) + '">' + svg + "</svg>";
  }

  const families = () => [
    [L("自回归", "Autoregressive"), L("逐像素预测分布，按" + term("raster-scan", "光栅扫描") + "顺序编码；准确，但解码只能一个像素接一个像素地串行进行。", "Predict a distribution per pixel in " + term("raster-scan") + " order; accurate, but decoding must run one pixel after another."), "pixelcnn"],
    [L("多尺度", "Multiscale"), L("先发粗分辨率，再以它为条件预测细节；同一尺度内的像素可并行。", "Send a coarse version first, then predict finer detail conditioned on it; pixels within a scale run in parallel."), "l3c"],
    [L("超分辨率", "Super-resolution"), L("把无损压缩看成一级级“超分辨率”：每一级根据小图预测放大一倍后的像素分布。", "Treat lossless coding as a ladder of super-resolution steps: each step predicts the pixels of a twice-larger image from the smaller one."), "srec"],
    [L("整数流", "Integer flows"), L("学一个能精确还原的整数到整数" + term("transform", "变换") + "，让变换后的值分布更简单、更好建模。", "Learn an integer-to-integer " + term("transform") + " that can be undone exactly, so the transformed values have a simpler distribution that is easier to model."), "idf"],
    [L("潜变量 + bits-back", "Latent variables + bits-back"), L("编码器先从已有码流里“借”比特来选" + term("latent", "潜变量") + "，解码器解出图像后再把这些比特还原出来；借助" + term("ans", "ANS") + "后进先出的特性，潜变量的成本大部分被抵消。", "The encoder \"borrows\" bits from the existing stream to choose the " + term("latent", "latents") + ", and the decoder recovers those bits after decoding the image; " + term("ans") + "'s last-in-first-out order makes this work, so most of the latent cost is refunded."), "bits-back"],
    [L("有损底图 + 残差", "Lossy base + residual"), L("先发一张" + term("lossy", "有损") + "底图（用 BPG 这种现成有损格式），再用以它为条件的模型无损编码" + term("residual", "残差") + "。", "Send a " + term("lossy", "lossy") + " base image (made by BPG, an existing lossy format), then code the " + term("residual") + " losslessly with a model conditioned on it."), "mentzer"],
  ];

  // Toy 2: a hand-made VAE on one 8-bit pixel (uniform source, H = 8 bits).
  // Encoder keeps the top r bits (deterministic, so R = r exactly); decoder is uniform-in-bin or a discretized Gaussian.
  const H8 = 8;
  const binOf = (x, r) => x >> (8 - r);
  const centre = (z, r) => { const w = 2 ** (8 - r); return z * w + (w - 1) / 2; };
  function distortionBits(r, sigma) {
    if (sigma === null) return 8 - r;                       // uniform over the bin: −log2(1/width)
    const cache = new Map();
    let total = 0;
    for (let x = 0; x < 256; x++) {
      const z = binOf(x, r);
      if (!cache.has(z)) {
        const c = centre(z, r);
        const w = Array.from({ length: 256 }, (_, k) => Math.exp(-((k - c) ** 2) / (2 * sigma * sigma)));
        const s = w.reduce((a, b) => a + b, 0);
        cache.set(z, w.map(v => Math.max(v / s, 1e-300)));
      }
      total += -Math.log2(cache.get(z)[x]);
    }
    return total / 256;
  }
  const mseOf = r => { const w = 2 ** (8 - r); return (w * w - 1) / 12; };

  function mountElbo(root) {
    const toy = root.querySelector("[data-elbo-toy]");
    if (!toy) return;
    const rIn = toy.querySelector("[data-elbo-r]"), sIn = toy.querySelector("[data-elbo-sigma]");
    let gaussian = false;
    const row = Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(255, Math.round(40 + i * 5.6 + 18 * Math.sin(i * 0.9) + (i % 3 === 0 ? 9 : 0)))));

    const draw = () => {
      const r = Number(rIn.value), sigma = Number(sIn.value) / 10;
      const sg = gaussian ? sigma : null;
      toy.querySelector("[data-out=r]").textContent = r + L(" 位", r === 1 ? " bit" : " bits");
      toy.querySelector("[data-out=sigma]").textContent = gaussian ? sigma.toFixed(1) : L("（均匀解码器不用 σ）", "(not used by the uniform decoder)");
      toy.querySelectorAll("[data-elbo-preset]").forEach(b => b.setAttribute("aria-pressed", String(
        b.dataset.elboPreset === "uniform" ? !gaussian : gaussian && Math.abs(sigma - (b.dataset.elboPreset === "gauss1" ? 1 : 4.6)) < 0.05)));
      const D = distortionBits(r, sg), R = r, total = R + D;
      const all = Array.from({ length: 9 }, (_, k) => ({ r: k, D: distortionBits(k, sg) }));
      const best = all.reduce((a, b) => (b.r + b.D < a.r + a.D - 1e-9 ? b : a));

      // ① stacked bar
      const W = 300, Hh = 236, base = 200, top = 16, maxT = 22, clip = v => Math.min(v, maxT);
      const Y = v => base - v / maxT * (base - top);
      const ticks = Array.from({ length: maxT / 2 + 1 }, (_, i) => i * 2).map(v => `<line x1="54" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e9e5"/><text x="48" y="${Y(v) + 4}" text-anchor="end" class="ent-axis">${v}</text>`).join("");
      const bx = 90, bw = 90;
      toy.querySelector("[data-elbo-bar]").innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(L("−ELBO 的两段", "The two parts of the −ELBO"))}">${ticks}
        <rect x="${bx}" y="${Y(R)}" width="${bw}" height="${Y(0) - Y(R)}" fill="#4670a7"/>
        <rect x="${bx}" y="${Y(clip(total))}" width="${bw}" height="${Y(R) - Y(clip(total))}" fill="#9c642e"/>
        ${total > maxT ? `<path d="M${bx} ${Y(maxT) + 8} l15 -6 l15 6 l15 -6 l15 6 l15 -6 l15 6" fill="none" stroke="#fcfdfb" stroke-width="3"/>` : ""}
        ${R >= 0.8 ? `<text x="${bx + bw / 2}" y="${(Y(0) + Y(R)) / 2 + 4}" text-anchor="middle" class="bb-seg bb-light">R = ${R}</text>` : ""}
        ${D >= 0.8 ? `<text x="${bx + bw / 2}" y="${(Y(R) + Y(clip(total))) / 2 + 4}" text-anchor="middle" class="bb-seg bb-light">D = ${D.toFixed(2)}</text>` : ""}
        <line x1="70" x2="${W - 10}" y1="${Y(H8)}" y2="${Y(H8)}" stroke="#265d49" stroke-width="2" stroke-dasharray="5 4"/>
        <text x="${bx - 6}" y="${Y(H8) - 5}" text-anchor="end" class="ent-best" style="fill:#265d49">H = 8</text>
        <text x="${bx + bw + 8}" y="${Y(clip(total)) + 16}" class="ent-total">${total.toFixed(2)}${total > maxT ? " ↑" : ""}</text>
        <text x="${bx + bw + 8}" y="${Y(clip(total)) + 30}" class="ent-axis">${L("无损文件", "lossless file")}</text>
        <text x="${bx + bw + 8}" y="${Y(R / 2) + 4}" class="ent-axis" style="fill:#4670a7">${R && R <= 6 ? L("← 有损只发 R", "← lossy: only R") : ""}</text>
        <text x="16" y="${(top + base) / 2}" transform="rotate(-90 16 ${(top + base) / 2})" text-anchor="middle" class="ent-axis">${L("bit / 像素", "bits per pixel")}</text></svg>`;

      // ② R–D plane
      const P = 300, l = 44, pb = 200, pt = 14, maxD = 18;
      const X = v => l + v / 9 * (P - l - 12), YY = v => pb - Math.min(v, maxD) / maxD * (pb - pt);
      const gridX = Array.from({ length: 10 }, (_, i) => `<text x="${X(i)}" y="${pb + 14}" text-anchor="middle" class="ent-axis">${i}</text>`).join("");
      const gridY = Array.from({ length: Math.floor(maxD / 2) + 1 }, (_, i) => i * 2).map(v => `<line x1="${l}" x2="${P - 12}" y1="${YY(v)}" y2="${YY(v)}" stroke="#eef2ef"/><text x="${l - 6}" y="${YY(v) + 4}" text-anchor="end" class="ent-axis">${v}</text>`).join("");
      toy.querySelector("[data-elbo-plane]").innerHTML = `<svg viewBox="0 0 ${P} ${Hh}" role="img" aria-label="${esc(L("率失真平面", "Rate–distortion plane"))}">${gridY}
        <polygon points="${X(0)},${YY(0)} ${X(8)},${YY(0)} ${X(0)},${YY(8)}" fill="#e5e9e6"/>
        <text x="${X(0.3)}" y="${YY(0.7)}" class="ent-axis" style="font-weight:650">${L("R + D < H：不可能", "R + D < H: impossible")}</text>
        <line x1="${X(0)}" y1="${YY(8)}" x2="${X(8)}" y2="${YY(0)}" stroke="#265d49" stroke-width="2" stroke-dasharray="5 4"/>
        <text x="${X(0.25)}" y="${YY(8.7)}" class="ent-axis" style="fill:#265d49;font-weight:650">R + D = H</text>
        ${all.map(a => a.D > maxD ? `<path d="M${X(a.r) - 5} ${pt + 8} l5 -8 l5 8 z" fill="${a.r === r ? "#9c642e" : "#c9a37e"}"/>` : `<circle cx="${X(a.r)}" cy="${YY(a.D)}" r="${a.r === r ? 7 : 3.5}" fill="${a.r === r ? "#9c642e" : "#c9a37e"}" stroke="#fcfdfb" stroke-width="2"/>`).join("")}
        ${all.some(a => a.D > maxD) ? `<text x="${P - 12}" y="${pt + 8}" text-anchor="end" class="ent-axis">${L("▲ = 超出图表", "▲ = off the chart")}</text>` : ""}
        ${gaussian ? `<circle cx="${X(best.r)}" cy="${YY(best.D)}" r="11" fill="none" stroke="#4670a7" stroke-width="2"/><text x="${X(best.r)}" y="${YY(best.D) - 15}" text-anchor="middle" class="ent-axis" style="fill:#4670a7;font-weight:650">${L("总和最小", "lowest total")}</text>` : ""}
        ${gridX}<line x1="${l}" x2="${P - 12}" y1="${pb}" y2="${pb}" stroke="#53636a"/>
        <text x="${(l + P) / 2}" y="${pb + 30}" text-anchor="middle" class="ent-axis">${L("R：码率（bit）", "R: rate (bits)")}</text>
        <text x="12" y="${(pt + pb) / 2}" transform="rotate(-90 12 ${(pt + pb) / 2})" text-anchor="middle" class="ent-axis">${L("D：失真（bit）", "D: distortion (bits)")}</text></svg>`;

      // ③ pixel strip
      const cell = 17;
      const sq = (vals, y) => vals.map((v, i) => `<rect x="${70 + i * cell}" y="${y}" width="${cell - 1}" height="${cell * 1.4}" fill="rgb(${v},${v},${v})"/>`).join("");
      const rec = row.map(x => Math.round(centre(binOf(x, r), r)));
      toy.querySelector("[data-elbo-strip]").innerHTML = `<svg viewBox="0 0 ${70 + 32 * cell + 4} 64" role="img" aria-label="${esc(L("原像素与有损重建", "Original pixels and lossy reconstruction"))}">
        <text x="64" y="17" text-anchor="end" class="ent-row">${L("原图", "original")}</text>${sq(row, 2)}
        <text x="64" y="50" text-anchor="end" class="ent-row">${L("有损", "lossy")}</text>${sq(rec, 34)}</svg>`;

      const mse = mseOf(r), psnr = mse > 0 ? (10 * Math.log10(255 * 255 / mse)).toFixed(1) + " dB" : "∞";
      toy.querySelector("[data-elbo-sum]").innerHTML = L(
        `无损：R ${R} + D ${D.toFixed(2)} = <b>${total.toFixed(2)} bit/像素</b>（下限 H = 8，多出 ${(total - H8).toFixed(2)}）· 有损：只发 R = <b>${R} bit/像素</b>，均方误差 ${mse.toFixed(2)}，PSNR ${psnr}`,
        `Lossless: R ${R} + D ${D.toFixed(2)} = <b>${total.toFixed(2)} bits/pixel</b> (floor H = 8, excess ${(total - H8).toFixed(2)}) · Lossy: send R only = <b>${R} bits/pixel</b>, MSE ${mse.toFixed(2)}, PSNR ${psnr}`);
      const lambda = gaussian ? 1 / (2 * sigma * sigma) : null;
      toy.querySelector("[data-elbo-explain]").innerHTML = !gaussian
        ? L(`解码器和编码器完全匹配，所以每个 r 的点都正好落在斜线 R + D = H 上：<b>无损文件永远是 8 bit</b>，r 只决定比特在 z 和“修正”之间怎么分。对有损压缩，r 才是全部：r 越小越省，误差越大。这就是率失真权衡。`,
            `Decoder and encoder match exactly, so every r lands right on the diagonal R + D = H: <b>the lossless file is always 8 bits</b>, and r only decides how the bits are split between z and the correction. For lossy compression r is everything: a smaller r saves bits and costs error. That is the rate–distortion trade-off.`)
        : L(`高斯解码器 σ = ${sigma.toFixed(1)}，相当于有损训练里 λ = 1/(2σ²) = ${lambda.toFixed(3)}（码率按自然对数计；按比特计要再除以 ln 2）。点离斜线越远，模型的分布越不合适，−ELBO 比 H 多得越多。这个 σ 下 R + D 最小的是 <b>r = ${best.r}</b>（蓝圈）：用这个 λ 训练出来的编码器会停在那里。σ 越大（λ 越小），最佳 r 越小，也就是越省比特、误差越大。`,
            `Gaussian decoder σ = ${sigma.toFixed(1)}, equivalent to λ = 1/(2σ²) = ${lambda.toFixed(3)} in lossy training (with the rate in natural-log units; divide by ln 2 for bits). The further a point sits above the diagonal, the worse the model's distribution fits, and the more the −ELBO exceeds H. For this σ the lowest R + D is at <b>r = ${best.r}</b> (blue ring): an encoder trained with this λ would settle there. A larger σ (smaller λ) moves the best r down: fewer bits, more error.`);
    };
    rIn.addEventListener("input", draw);
    sIn.addEventListener("input", () => { gaussian = true; draw(); });
    toy.querySelectorAll("[data-elbo-preset]").forEach(b => b.addEventListener("click", () => {
      const k = b.dataset.elboPreset;
      gaussian = k !== "uniform";
      if (k === "gauss1") { sIn.value = 10; rIn.value = 4; }
      if (k === "gauss46") { sIn.value = 46; rIn.value = 4; }
      draw();
    }));
    draw();
  }

  registerModule({
    id: "learned",
    part: "learned",
    order: 1,
    track: "learned",
    title: ["学习型概率模型", "Learned probability models"],
    summary: [
      "神经网络在压缩里的主要角色是更准的概率模型：训练损失（以比特计的负对数似然）就是文件大小。",
      "In compression, a neural network is mainly a better probability model: its training loss, the negative log-likelihood in bits, is the file size.",
    ],
    tldr: [
      "只要有了概率，算术编码就能把数据写成几乎最小的文件，所以想再进一步，只能把概率估计得更准。这就是交给神经网络的工作：它看着已经解码的像素，给出下一个像素取每个值的可能性，依据的是从大量图像里学到的规律，而不是几条人工写的规则。训练的目标是让真实的像素显得尽可能“意料之中”，而用比特来衡量，这个目标几乎就等于文件大小，所以模型学得更好，文件就直接变小。另一类模型先用一段简短的隐藏编码描述整张图，再根据它预测像素：无损压缩把两部分都存下来，有损压缩只存这段编码，把剩下的当作误差接受。代价是解码器必须运行同一个网络，所以公平的比较还要算上模型的大小和运行时间。",
      "Given the probabilities, arithmetic coding already writes almost the smallest possible file, so the way to do better is to estimate the probabilities more accurately. That is the job given to a neural network. It looks at the pixels already decoded and says how likely each value of the next one is, relying on regularities learned from many images instead of a few hand-written rules. It is trained to make the real pixels as unsurprising as possible, and measured in bits that goal is almost exactly the file size, so a better model directly means a smaller file. Another kind of model first describes the whole image with a short hidden code and then predicts the pixels from it. Lossless compression stores both parts, while lossy compression stores only the code and accepts the rest as error. The price is that the decoder has to run the same network, so a fair comparison also counts the size of the model and the time it takes.",
    ],
    needs: ["entropy", "context", "arithmetic"],
    milestones: ["vae", "pixelcnn", "toderici-rnn", "balle-2017", "elbo-rd", "hyperprior", "minnen-2018", "elic-2022", "tcm-2023", "siren-2020", "coin-2021", "cool-chic-2023", "c3-2024", "gaussianimage-2024", "hific", "cdc-2023", "perco-2024", "jpeg-ai", "lmic-2023", "l3c", "idf", "bits-back", "local-bits-back", "hilloc", "mcbits", "srec", "mentzer", "fitted"],

    render() {
      return {
        idea: `
          <p>${L(
            `回忆前面的结论：只要有一个${term("probability-model")}，${term("arithmetic-coding")}或${term("ans")}就能把概率为 p 的值编成约 −log₂ p 比特。所以压缩的难点不在编码器，而在<b>概率估计得准不准</b>。`,
            `Recall the earlier result: given any ${term("probability-model")}, ${term("arithmetic-coding")} or ${term("ans")} turns a value of probability p into about −log₂ p bits. So the hard part of compression is not the coder; it is <b>how good the probabilities are</b>.`)}</p>
          <p>${L(
            `${term("neural-network")}正好擅长这件事。它读入已经解码的邻居（上下文），输出下一个像素的整个${term("distribution")}，比如一个${term("laplace-distribution")}的中心 μ 和宽度 b。手工设计的预测器只能用几条固定规则，网络可以从数百万张图里学到更细的规律。`,
            `A ${term("neural-network")} is good at exactly this. It reads the already-decoded neighbors (the context) and outputs a whole ${term("distribution")} for the next pixel, for example the center μ and width b of a ${term("laplace-distribution")}. A hand-designed predictor follows a few fixed rules; a network can learn finer regularities from millions of images.`)}</p>
          ${note("key", "<p>" + L(
            `训练目标就是${term("negative-log-likelihood")}：真实像素在模型下的平均 −log₂ p。它和文件大小是<b>同一个数</b>（只差熵编码器零点几个百分点的开销）。所以“模型更好”可以直接读成“文件更小”。`,
            `The training objective is the ${term("negative-log-likelihood")}: the average −log₂ p of the actual pixels under the model. That is <b>the same number</b> as the file size, up to a fraction of a percent of entropy-coder overhead. So "a better model" reads directly as "a smaller file".`) + "</p>")}
          <p>${L(
            `学习型<b>有损</b>编码器（如 Ballé 等人的${term("hyperprior")}）多了两步：网络先把图像变换成${term("latent")}并${term("quantization", "量化")}，再用学到的概率模型编码这些潜变量。超先验额外传一点${term("side-information")}告诉解码器各处潜变量的尺度，用少量比特换来更准的概率。`,
            `Learned <b>lossy</b> codecs such as Ballé et al.'s ${term("hyperprior")} add two steps: a network transforms the image into ${term("latent", "latents")} and ${term("quantization", "quantizes")} them, and a learned probability model codes those latents. The hyperprior sends a little ${term("side-information")} about the local scale of the latents, spending a few bits to make the probabilities sharper.`)}</p>
          ${note("warn", "<p>" + L(
            "别只看 NLL。网络参数、解码时间也是成本：解码器必须运行同一个网络。若像 FNLIC 那样为每张图单独训练一个小网络，它的参数也要写进码流。公平的比较是“总比特（含模型）+ 运行时间”。",
            "Don't look at NLL alone. Parameters and decoding time are costs too: the decoder must run the same network. If a small network is trained for each image, as in FNLIC, its parameters must go into the bitstream. A fair comparison counts total bits (including the model) and runtime.") + "</p>")}
          <h3>${L("隐藏代码：VAE 与 ELBO", "Hidden codes: the VAE and the ELBO")}</h3>
          <p>${L(
            `另一类模型不直接预测像素，而是先想象一个简短的<b>隐藏代码</b> z（“这是一张什么样的图”），再根据 z 预测像素。${term("vae")}就是这样：编码网络给出 q(z|x)，解码网络给出 p(x|z)，再加一个先验 p(z)。它的训练目标${term("elbo")}换成比特以后正好分成两项：`,
            `Another kind of model does not predict pixels directly. It first imagines a short <b>hidden code</b> z (“what sort of image this is”), then predicts the pixels from z. A ${term("vae")} works this way: an encoder network gives q(z|x), a decoder network gives p(x|z), and there is a prior p(z). Measured in bits, its training objective, the ${term("elbo")}, splits into exactly two terms:`)}</p>
          <div class="math"><span class="lbl">${L('<span class="r">R：描述 z 要多少比特</span> · <span class="d">D：知道 z 后，把 x 说准还要多少比特</span>', '<span class="r">R: bits to describe z</span> · <span class="d">D: bits still needed to pin down x once z is known</span>')}</span>
            −ELBO = <span class="r">R</span> + <span class="d">D</span> = <span class="r">KL( q(z|x) ‖ p(z) )</span> + <span class="d">𝔼<sub>q</sub>[ −log₂ p(x|z) ]</span></div>
          <p>${L(
            `这两项正是${term("rate-distortion", "率失真")}里的“码率”和“失真”。<b>无损</b>压缩两项都要付，文件大小就是 R + D（BB-ANS 就是这样做的）；<b>有损</b>压缩只发 R，把 D 换成看得见的误差（Ballé 等人的学习型编码器就是这样）。同一个目标，两种读法。下面第二个玩具会让你亲手看到这件事。`,
            `These two terms are exactly the “rate” and the “distortion” of ${term("rate-distortion")} theory. <b>Lossless</b> compression pays both, so the file is R + D (this is what BB-ANS does); <b>lossy</b> compression sends only R and turns D into visible error (this is what Ballé et al.'s learned codecs do). One objective, read two ways. The second toy below lets you see this for yourself.`)}</p>
`,

        play: `
          <div class="toy" data-learned-toy>
            ${guide({
              shows: L(
                "一行 16 个像素，从左到右逐个编码。每一步，模型只看左边已解出的像素，给下一个像素的每个可能值一个概率 p。真实值拿到的 p 越大，花的比特（−log₂ p）越少。模型猜得越准，总比特越少。三个模型：“均匀分布”完全不猜；“固定拉普拉斯”猜“和左邻居一样”；“学习型”替身延续最近两个像素的趋势（89 → 95，就猜下一个是 101）。",
                "A row of 16 pixels is coded left to right. At each step the model looks only at the pixels already decoded on the left and gives every possible value of the next pixel a probability p. The larger the p the actual value gets, the fewer bits it costs (−log₂ p). Better guesses, smaller total. The three models: Uniform makes no guess; Fixed Laplace guesses “same as the left neighbor”; the “Learned” stand-in continues the trend of the last two pixels (89 → 95 suggests 101 next)."),
              tries: [
                {
                  do: L("从第 5 个像素、“学习型”替身开始（这就是起始状态，“重来”也会回到这里）。看图：深绿柱（真实值 102）有多高？", "Start at pixel 5 with the “Learned” stand-in (this is the starting state; Reset also brings you back here). Look at the chart: how tall is the dark bar (the actual value 102)?"),
                  see: L("模型猜 μ = 101，只差 1，而且峰很窄很高。深绿柱就在峰顶旁边，标着 p = 0.19，所以这个像素只花 2.38 比特。", "The model guessed μ = 101, off by only 1, and its peak is narrow and tall. The dark bar sits right next to the top, labeled p = 0.19, so this pixel costs just 2.38 bits."),
                  set: { target: '[data-step="reset"]', value: "click" },
                },
                {
                  do: L("还在第 5 个像素，点“固定拉普拉斯（左邻居）”。", "Still at pixel 5, click “Fixed Laplace (left neighbor)”."),
                  see: L("山峰移到 μ = 95（就是左边那个像素），而且变得又宽又矮。深绿柱 102 落在山坡上，变得很矮：p 从 0.19 掉到 0.026，这个像素要 5.26 比特，而不是 2.38。", "The hill moves to μ = 95 (simply the left neighbor) and becomes wide and low. The dark bar 102 is now down on the slope and much shorter: p drops from 0.19 to 0.026, so this pixel costs 5.26 bits instead of 2.38."),
                  set: { target: '[data-model="fixed"]', value: "click" },
                },
                {
                  do: L("还在第 5 个像素，点“均匀分布”。", "Still at pixel 5, click “Uniform”."),
                  see: L("所有柱子几乎贴地（每个值都是 1/256 ≈ 0.004），也没有虚线：模型什么都没猜。每个像素都要 8 比特，16 个像素共 128 比特。", "All bars lie almost flat (1/256 ≈ 0.004 per value) and there is no dashed line: the model makes no guess at all. Every pixel costs 8 bits, 128 bits for all 16."),
                  set: { target: '[data-model="uniform"]', value: "click" },
                },
                {
                  do: L("选“学习型”替身，一直按“下一步”到第 16 个像素，看每个格子下面的小字（该像素花的比特），再看底部三个总数。", "With the “Learned” stand-in, press Next step until pixel 16, then read the small numbers under the cells (bits spent on each pixel) and the three totals at the bottom."),
                  see: L("从第 4 个像素起，学习型每格都是 2.4 比特；换成“固定拉普拉斯”，同样的格子是 4.0–5.3 比特。总数：均匀 128 → 固定 77.6 → 学习型 46.9 比特。猜得越准，文件越小——这正是训练网络要做的事。", "From pixel 4 on, every cell shows 2.4 bits for Learned; switch to Fixed and the same cells show 4.0–5.3 bits. Totals: Uniform 128 → Fixed 77.6 → Learned 46.9 bits. Better guesses, smaller file: that is exactly what training a network does."),
                  set: { target: '[data-step="next"]', value: "next:11" },
                },
              ],
              reassure: L("不用弄懂 μ、b、p 的每个数字。只看深绿柱有多高：高 = 便宜（比特少），矮 = 贵。",
                "You don't need to follow every μ, b or p. Just watch how tall the dark bar is: tall = cheap (few bits), short = expensive."),
            })}
            <div class="toy-row">
              <div class="seg" role="group" aria-label="${L("概率模型", "Probability model")}">
                ${Object.entries(models).map(([key, m]) => `<button type="button" data-model="${key}" title="${esc(pick(m.tip))}" aria-pressed="${key === "fitted"}">${pick(m.name)}</button>`).join("")}
              </div>
            </div>
            ${stepperControls("learned")}
            <div data-learned-output>
              <div data-learned-seq></div>
              <div data-learned-chart></div>
              ${legend([
                ["#7fa894", L("模型给每个可能值的概率 p（越高越被看好）", "probability p the model gives each possible value (taller = more expected)")],
                ["var(--green)", L("真实值：越高越便宜", "the actual value: the taller, the cheaper")],
                ['<i style="width:14px;height:0;border:0;border-top:2px dashed #888;border-radius:0"></i>', L("虚线 μ = 模型的最佳猜测（均匀分布不猜，所以没有）", "dashed line μ = the model's best guess (Uniform makes none, so it has no line)")],
              ])}
              <p class="explain" data-learned-explain></p>
            </div>
            <div class="stat-row" data-learned-stats></div>
            <aside class="note note-key"><strong>${L("关于这个玩具", "About this toy")}</strong><p>${L(
              "这里的“学习型”模型是手写的替身——用最近两个像素做线性外推得到 μ，用最近几步的外推误差估计 b。真实网络会从大量图像中学到这类规则以及更复杂的规则，但它扮演的角色完全相同：输出 (μ, b)。",
              "The \"learned\" model here is a hand-made stand-in. It sets μ by linear extrapolation from the last two pixels and b from the size of its recent extrapolation errors. A real network learns rules like this, and far richer ones, from many images, but it plays exactly the same role: it outputs (μ, b).")}</p></aside>
          </div>
          <h3 class="toy-title">${L("玩具 2：ELBO = 码率 + 失真", "Toy 2: the ELBO is rate + distortion")}</h3>
          <div class="toy" data-elbo-toy>
            ${guide({
              shows: L(
                "一个最小的“VAE”，作用在一个 8 位像素上（0–255，这里每个值一样常见，所以数据的熵 H = 8 bit）。编码器只保留像素的高 r 位作为隐藏代码 z，也就是把 256 个值分成 2ʳ 格、记下落在哪一格。解码器拿到 z，给格子里的值分配概率 p(x|z)。左图：R（蓝，发 z 的比特）和 D（橙，把 x 说准还要的比特）叠起来就是 −ELBO。右图：每个 r 是平面上的一个点，灰色区域 R + D < H 是任何模型都到不了的地方。",
                "A minimal “VAE” acting on one 8-bit pixel (0–255; here every value is equally common, so the data's entropy is H = 8 bits). The encoder keeps only the top r bits of the pixel as the hidden code z, which splits the 256 values into 2ʳ bins and records the bin. The decoder, given z, spreads probability p(x|z) over the values. Left: R (blue, bits to send z) stacked with D (orange, bits still needed to pin down x) is the −ELBO. Right: each r is a point on the plane; the gray region R + D < H is where no model can ever be."),
              tries: [
                { do: L("让 z 保留全部 8 位", "Let z keep all 8 bits"), set: { target: "[data-elbo-r]", value: "8" },
                  see: L("R = 8、D = 0：z 就是像素本身，有损和无损一样，没有误差。点在右图斜线的右下端。", "R = 8, D = 0: z is the pixel itself, so lossy equals lossless and there is no error. The point sits at the bottom-right end of the diagonal.") },
                { do: L("只保留 4 位", "Keep only 4 bits"), set: { target: "[data-elbo-r]", value: "4" },
                  see: L("R = 4、D = 4，总和还是 8：<b>无损文件大小完全没变</b>，只是比特从 z 挪到了“修正”里。但如果只发 R（有损），每像素只要 4 bit，代价是均方误差 21.25，下面的像素条明显变成一格格的台阶。",
                    "R = 4, D = 4, still 8 in total: <b>the lossless file size has not changed at all</b>; the bits have only moved from z into the “correction”. But if you send only R (lossy), each pixel costs 4 bits, at the price of a mean squared error of 21.25, and the pixel strip below turns visibly steppy.") },
                { do: L("换成高斯解码器（σ = 1）", "Switch to a Gaussian decoder (σ = 1)"), set: { target: "[data-elbo-preset=gauss1]", value: "click" },
                  see: L("真实 VAE 的解码器常用高斯分布。σ 太小，格子边上的值几乎拿不到概率，D 暴涨，点跑到斜线上方：−ELBO 比 H 多出来的就是模型“猜错分布”的浪费。看右图的小点和蓝圈：这个 σ 下总和最小的是 r = 6。",
                    "Real VAE decoders often use a Gaussian. With σ too small, values near the edge of a bin get almost no probability, D shoots up, and the point jumps above the diagonal: whatever the −ELBO exceeds H by is waste from the model having the wrong distribution. Look at the small dots and the blue ring: with this σ, the lowest total is at r = 6.") },
                { do: L("把 σ 调到 4.6（约等于格宽 16 ÷ √12）", "Set σ to 4.6 (about the bin width 16 ÷ √12)"), set: { target: "[data-elbo-preset=gauss46]", value: "click" },
                  see: L("σ 和格子大小匹配了，r = 4 的点回到斜线附近，而且这个 σ 下最划算的 r 也变成 4。σ 对应有损训练里的 λ（λ = 1/(2σ²)）：<b>选 λ 就是选在率失真曲线上的哪个点</b>。",
                    "Now σ matches the bin size: the r = 4 point is back near the diagonal, and the best r for this σ has become 4. σ plays the role of λ in lossy training (λ = 1/(2σ²)): <b>choosing λ is choosing where on the rate–distortion curve you sit</b>.") },
              ],
              reassure: L("这里的“VAE”是手写的（编码器 = 取高位，解码器 = 均匀或高斯），没有神经网络，所以所有数字都能精确算出来。真实 VAE 的 z 是学出来的，但账目的形状完全一样。",
                "The “VAE” here is hand-made (encoder = take the top bits, decoder = uniform or Gaussian) with no neural network, so every number can be computed exactly. A real VAE learns its z, but the bookkeeping has exactly the same shape."),
            })}
            <div class="ent-presets" role="group">
              <button type="button" class="ent-preset" data-elbo-preset="uniform">${L("解码器：格内均匀（完全匹配）", "Decoder: uniform in the bin (matched)")}</button>
              <button type="button" class="ent-preset" data-elbo-preset="gauss1">${L("高斯解码器 σ = 1", "Gaussian decoder σ = 1")}</button>
              <button type="button" class="ent-preset" data-elbo-preset="gauss46">${L("高斯解码器 σ = 4.6", "Gaussian decoder σ = 4.6")}</button>
            </div>
            <div class="lab-controls">
              <label><span>${L("z 保留的位数 r", "Bits kept in z, r")} <output data-out="r"></output></span><input type="range" data-elbo-r min="0" max="8" value="4"></label>
              <label><span>${L("高斯解码器的 σ（像素单位）", "Gaussian decoder's σ (pixel units)")} <output data-out="sigma"></output></span><input type="range" data-elbo-sigma min="5" max="200" value="46"></label>
            </div>
            <div class="ent-grid elbo-grid">
              <figure><figcaption>${L("① −ELBO 拆成两段（bit / 像素）", "① The −ELBO in two parts (bits per pixel)")}</figcaption><div data-elbo-bar></div></figure>
              <figure><figcaption>${L("② 率失真平面：R 横、D 纵", "② The rate–distortion plane: R across, D up")}</figcaption><div data-elbo-plane></div></figure>
            </div>
            <figure class="elbo-strip"><figcaption>${L("③ 一行像素：原图 / 只发 R 的有损重建（解码器取格子中心）", "③ A row of pixels: original / lossy reconstruction from R alone (decoder outputs the bin centre)")}</figcaption><div data-elbo-strip></div></figure>
            ${legend([["#4670a7", L("R：码率，发 z 的比特", "R: rate, bits to send z")], ["#9c642e", L("D：失真，以比特计", "D: distortion, in bits")], ["#e5e9e6", L("R + D < H：不可能区域", "R + D < H: impossible")]])}
            <p class="ent-sum" data-elbo-sum aria-live="polite"></p>
            <p class="explain" data-elbo-explain></p>
          </div>
`,

        build: `
          <p>${L(
            `一个${term("autoregressive-model")}编码器只有几行。网络 NET 是唯一“学”出来的部分，其余都是前面模块里的老朋友。解码器在第 3–5 行运行同一个 NET、得到同一个 p，再解出 x；而下一个像素的 ctx 里就有这个 x，所以它必须等前一个像素解完才能继续。`,
            `An ${term("autoregressive-model")} encoder is only a few lines. The network NET is the only learned part; everything else is an old friend from earlier modules. The decoder runs the same NET on lines 3–5 to get the same p and then decodes x; that x is part of the next pixel's ctx, so it must wait for each pixel before starting the next.`)}</p>
          ${pseudo([
            "function ENCODE(image, NET, coder):",
            "  for each pixel x in raster-scan order:",
            "    ctx ← pixels already coded            // above, left, …",
            "    (μ, b) ← NET(ctx)                      // network outputs distribution parameters",
            "    p ← DISCRETIZED_LAPLACE(μ, b)          // a probability for each value 0…255",
            "    coder.ENCODE(x, p)                     // arithmetic coding or ANS: ≈ −log2 p(x) bits",
            "",
            "function TRAINING_LOSS(images, NET):     // = average code length",
            "  total ← 0;  n ← 0",
            "  for each pixel x with context ctx in images:",
            "    total ← total − log2 DISCRETIZED_LAPLACE(NET(ctx))[x]",
            "    n ← n + 1",
            "  return total / n                         // bits per pixel this model would cost",
          ])}
          <h3>${L("主要的模型家族", "The main families")}</h3>
          <p>${L("它们的区别主要在于：用什么作上下文，以及为了速度能并行多少。", "They differ mainly in what they use as context, and how much they can parallelize for speed.")}</p>
          ${table([L("家族", "Family"), L("思路", "Idea"), L("代表", "Example")],
            families().map(([name, idea, id]) => {
              const found = chapters.find(c => c.id === id);
              const chapter = typeof chapterForLanguage === "function" ? chapterForLanguage(found) : found;
              return [name, idea, '<a class="text-link" href="#method/' + id + '">' + chapter.name + "</a>"];
            }))}
          <h3>${L("VAE 与率失真理论：数学上的联系", "The VAE and rate–distortion theory: the mathematical link")}</h3>
          <p>${L(
            `从对数似然出发。对任何编码分布 q(z|x)，都有下面这个恒等式（把 log p(x) 拆开、整理即可得到）：`,
            `Start from the log-likelihood. For any encoder distribution q(z|x), the following identity holds (expand log p(x) and rearrange):`)}</p>
          <div class="math"><span class="lbl">${L("① ELBO 是 log p(x) 的下界；差距是编码器的误差", "① The ELBO lower-bounds log p(x); the gap is the encoder's error")}</span>
            log₂ p(x) = ELBO(x) + <span class="k">KL( q(z|x) ‖ p(z|x) )</span> ≥ ELBO(x)</div>
          <p>${L("把 ELBO 换个分组，就出现了率失真的两项：", "Grouping the ELBO's terms differently gives the two terms of rate–distortion:")}</p>
          <div class="math"><span class="lbl">${L("② 码率 + 失真", "② Rate + distortion")}</span>
            −ELBO(x) = <span class="d">𝔼<sub>q(z|x)</sub>[ −log₂ p(x|z) ]</span> + <span class="r">KL( q(z|x) ‖ p(z) )</span> = <span class="d">D</span> + <span class="r">R</span></div>
          <ul>
            <li>${L(
              `<b class="r">R（码率）</b>：发送 z 的净比特。KL = 𝔼[−log₂ p(z)] − H(q)，即“按先验编码 z 的价钱”减去“抽签选 z 能退回的比特”。z 若由 x 唯一决定（量化后的潜变量），H(q) = 0，R 就是普通的熵编码码长。`,
              `<b class="r">R (rate)</b>: the net bits for sending z. KL = 𝔼[−log₂ p(z)] − H(q): the price of coding z under the prior minus the bits a bits-back draw can refund. If z is fully determined by x (a quantized latent), H(q) = 0 and R is an ordinary entropy-coded length.`)}</li>
            <li>${L(
              `<b class="d">D（失真）</b>：知道 z 以后，把 x 精确说出来还需要的比特。若解码器是均值 μ(z)、方差 σ² 的高斯，则 −log₂ p(x|z) = ‖x − μ(z)‖² / (2σ² ln 2) + 常数：就是换了单位的${term("mse")}，权重由 σ 决定。`,
              `<b class="d">D (distortion)</b>: the bits still needed, once z is known, to state x exactly. If the decoder is a Gaussian with mean μ(z) and variance σ², then −log₂ p(x|z) = ‖x − μ(z)‖² / (2σ² ln 2) + const: the ${term("mse")} in different units, weighted by σ.`)}</li>
          </ul>
          <p>${L(
            `${term("rate-distortion", "率失真")}理论问的是：平均失真不超过 D 时，最少要多少比特？答案是 R(D) = min I(X;Z)，在所有满足 𝔼[d] ≤ D 的编码方式中取最小，其中 I 是${term("mutual-information")}。VAE 的码率项（对数据取平均）是 I(X;Z) 的上界；当失真按上面的方式用比特计量时，Alemi 等（2018）给出了一串不等式：`,
            `${term("rate-distortion", "Rate–distortion")} theory asks: with average distortion at most D, how few bits will do? The answer is R(D) = min I(X;Z) over all encoders with 𝔼[d] ≤ D, where I is the ${term("mutual-information")}. The VAE's rate term, averaged over the data, is an upper bound on I(X;Z); with distortion measured in bits as above, Alemi et al. (2018) give a chain of inequalities:`)}</p>
          <div class="math"><span class="lbl">${L("③ H 是数据本身的熵", "③ H is the entropy of the data itself")}</span>
            H − <span class="d">D</span> ≤ I(X;Z) ≤ <span class="r">R</span>   ⇒   <span class="r">R</span> + <span class="d">D</span> ≥ H</div>
          <p>${L(
            `这就是玩具 2 右图里的灰色区域：任何 VAE 的点都在斜线 R + D = H 之上。下表的几种做法只是在这张图上选不同的点、用不同的方式付账：`,
            `This is the gray region in Toy 2's right-hand chart: every VAE's point lies on or above the diagonal R + D = H. The practices in the table just pick different points on that chart and pay differently:`)}</p>
          ${table([L("做法", "Practice"), L("训练目标", "Objective"), L("发什么", "What is sent"), L("结果", "Result")], [
            [L("VAE 训练", "VAE training"), "D + R", "—", L("β = 1：目标就是无损文件大小", "β = 1: the objective is the lossless file size")],
            [L("β-VAE", "β-VAE"), "D + β·R", "—", L("β 越大，z 越“省”，点沿曲线往左上滑", "a larger β makes z thriftier and slides the point up and to the left")],
            [L("学习型有损编码（Ballé 等）", "Learned lossy coding (Ballé et al.)"), "R + λ·MSE", L("只发 R", "R only"), L("λ = 1/(2σ²)（码率按自然对数计；按比特计要再除以 ln 2），选定一个率失真点；D 变成误差", "λ = 1/(2σ²) (rate in natural-log units; divide by ln 2 for bits) picks one rate–distortion point; D becomes error")],
            [L("bits-back 无损（BB-ANS）", "Bits-back lossless (BB-ANS)"), "D + R", L("R 和 D 都发", "R and D"), L("文件 = −ELBO，精确还原 x", "file = −ELBO, x restored exactly")],
          ])}
          ${pseudo([
            "function VAE_LOSS(x, ENC, DEC, PRIOR, β):        // in bits",
            "  q ← ENC(x)                         // distribution over the hidden code z",
            "  z ← SAMPLE(q)",
            "  D ← −log2 DEC(z)[x]                 // distortion: bits to pin down x given z",
            "  R ← log2 q[z] − log2 PRIOR[z]       // rate: one-sample estimate of KL(q ‖ prior)",
            "  return D + β · R                    // β = 1: −ELBO = lossless file size",
            "",
            "function LOSSY_ENCODE(x, ENC, PRIOR, coder):     // Ballé-style",
            "  z ← ROUND(MEAN(ENC(x)))             // deterministic: H(q) = 0, nothing to refund",
            "  coder.ENCODE(z, PRIOR)              // ≈ R bits; D is never sent",
            "",
            "function LOSSLESS_ENCODE(x, ENC, DEC, PRIOR, ans):  // bits-back (BB-ANS)",
            "  z ← ans.DECODE(ENC(x))              // borrow ≈ −log2 q(z|x) bits to choose z",
            "  ans.ENCODE(x, DEC(z))               // pay D",
            "  ans.ENCODE(z, PRIOR)                // pay −log2 p(z); net for z = R",
          ])}
          <p>${L(
            `历史图谱里有三页分别展开：<a class="text-link" href="#method/vae">VAE 与 ELBO</a>（VAE 是什么、为什么能做无损压缩），<a class="text-link" href="#method/elbo-rd">ELBO 与率失真理论</a>（D + R ≥ H(X) 和有损编码器的权重），<a class="text-link" href="#method/bits-back">BB-ANS 与 Bit-Swap</a>（bits-back 怎样把 KL 项真正变成码长）；有损这一支见 <a class="text-link" href="#method/hyperprior">超先验</a>。`,
            `Three pages in the history map expand on this: <a class="text-link" href="#method/vae">VAE and the ELBO</a> (what a VAE is and why it can compress losslessly), <a class="text-link" href="#method/elbo-rd">The ELBO and rate–distortion theory</a> (D + R ≥ H(X) and the weights of lossy codecs), and <a class="text-link" href="#method/bits-back">BB-ANS and Bit-Swap</a> (how bits-back turns the KL term into an actual code length); for the lossy branch, see <a class="text-link" href="#method/hyperprior">the hyperprior</a>.`)}</p>
`,

        remember: [
          L("VAE 的 −ELBO（以比特计）= 码率 R + 失真 D。无损（bits-back）两项都付，文件 = −ELBO；有损只发 R，把 D 换成误差。", "A VAE's −ELBO in bits = rate R + distortion D. Lossless (bits-back) pays both, so the file is the −ELBO; lossy sends only R and turns D into error."),
          L("R + D ≥ H：没有模型能低于数据的熵。β 或 λ 只是选择在率失真曲线上停在哪里。", "R + D ≥ H: no model beats the data's entropy. β or λ only choose where on the rate–distortion curve to sit."),
          L("神经网络在这里的角色是概率模型；熵编码器还是算术编码或 ANS。", "Here the network's job is the probability model; the entropy coder is still arithmetic coding or ANS."),
          L("以比特计的负对数似然 = 平均码长，所以训练损失就是文件大小。", "Negative log-likelihood in bits equals average code length, so the training loss is the file size."),
          L("比较方法时要算上模型参数、边信息和解码时间。", "When comparing methods, count model parameters, side information, and decoding time."),
        ],

        check: [
          {
            q: L("玩具 2 里用匹配的解码器，把 r 从 8 降到 4。无损文件大小会怎样？", "In Toy 2 with the matched decoder, you lower r from 8 to 4. What happens to the lossless file size?"),
            options: [
              L("减半：z 只剩 4 位", "It halves: z has only 4 bits left"),
              L("不变，还是 8 bit：少掉的码率全部变成了失真项 D", "It stays at 8 bits: the rate saved turns entirely into the distortion term D"),
              L("变大：信息丢了，要补更多", "It grows: information was lost, so more must be added back"),
            ],
            answer: 1,
            why: L("模型匹配时 R + D = H。减少 R 只是把比特挪进 D；只有有损压缩（不发 D）才真正省比特。", "With a matched model, R + D = H. Lowering R only moves bits into D; only lossy compression, which never sends D, actually saves bits."),
          },
          {
            q: L("Ballé 等人的有损编码器损失是 R + λ·MSE。从 VAE 的角度看，λ 对应什么？", "Ballé et al.'s lossy codec minimizes R + λ·MSE. From the VAE's point of view, what is λ?"),
            options: [
              L("高斯解码器的方差：λ = 1/(2σ²)", "The Gaussian decoder's variance: λ = 1/(2σ²)"),
              L("潜变量的层数", "The number of latent layers"),
              L("熵编码器的精度", "The precision of the entropy coder"),
            ],
            answer: 0,
            why: L("按自然对数算，−log p(x|z) 对高斯解码器等于 MSE/(2σ²) + 常数，所以 R + λ·MSE 就是 σ² = 1/(2λ) 时的 −ELBO（差一个常数）。", "In natural logarithms, for a Gaussian decoder, −log p(x|z) equals MSE/(2σ²) + const, so R + λ·MSE is the −ELBO with σ² = 1/(2λ), up to a constant."),
          },
          {
            q: L("一个模型在测试图像上的 NLL 是 2.9 比特/像素。用它配合算术编码压缩一张 1000×1000 的灰度图，大约多大？", "A model's NLL on test images is 2.9 bits per pixel. With arithmetic coding, roughly how large is a 1000×1000 grayscale image?"),
            options: [
              L("约 2.9 兆比特（约 363 KB）", "About 2.9 megabits (about 363 KB)"),
              L("约 8 兆比特，因为像素是 8 位的", "About 8 megabits, because pixels are 8-bit"),
              L("无法估计，必须先跑编码器", "Impossible to say without running the coder"),
            ],
            answer: 0,
            why: L("算术编码的码长非常接近 Σ −log₂ p，所以 NLL × 像素数就是文件大小（若模型参数不随文件发送）。",
              "Arithmetic coding gets very close to Σ −log₂ p, so NLL times the number of pixels is the file size (as long as the model is not sent with the file)."),
          },
          {
            q: L("为什么 PixelCNN 这类自回归模型解码很慢？", "Why is decoding slow for autoregressive models such as PixelCNN?"),
            options: [
              L("因为网络参数太多", "Because the network has too many parameters"),
              L("因为每个像素的分布依赖于前面解出的像素，只能一个接一个地跑网络", "Because each pixel's distribution depends on the pixels decoded before it, so the network must run one pixel at a time"),
              L("因为算术编码本身很慢", "Because arithmetic coding itself is slow"),
            ],
            answer: 1,
            why: L("编码时所有像素已知，可以并行算出全部分布；解码时却必须串行。L3C、SReC 等多尺度方法就是为了打破这种串行依赖。",
              "When encoding, all pixels are known and every distribution can be computed in parallel; decoding has to go in sequence. Multiscale methods such as L3C and SReC exist to break that serial dependency."),
          },
        ],
      };
    },

    mount(root) {
      mountElbo(root);
      const toy = root.querySelector("[data-learned-toy]");
      const START = 4; // pixel 5, where the models already disagree
      let modelKey = "fitted";
      let current = 0;
      const totals = Object.fromEntries(Object.keys(models).map(key => [key, bitsFor(key)]));
      const narrow = () => toy.clientWidth > 0 && toy.clientWidth < 560;
      let wasNarrow = narrow();

      const draw = i => {
        current = i;
        wasNarrow = narrow();
        const bits = totals[modelKey];
        toy.querySelectorAll("[data-model]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.model === modelKey)));
        toy.querySelector("[data-learned-seq]").innerHTML = cells(seq, {
          title: L("16 个像素的灰度值（绿框 = 正在编码；淡色 = 还没解码，模型看不到；小字 = 当前模型在这个像素上花的比特）", "The 16 pixel values (green box = being coded now; faded = not decoded yet, so the model can't see it; small print = bits the current model spent on that pixel)"),
          classes: seq.map((_, j) => j === i ? "hit" : j < i ? "" : "dim"),
          labels: bits.map((b, j) => j <= i ? b.toFixed(1) : "·"),
        });
        toy.querySelector("[data-learned-chart]").innerHTML = distributionChart(modelKey, i, wasNarrow ? 12 : 24);
        const params = models[modelKey].params(i);
        const p = probability(modelKey, i, seq[i]);
        const cost = -Math.log2(p);
        const pText = p >= 0.1 ? p.toFixed(2) : p.toFixed(3);
        let where;
        if (i === 0) where = L("第 1 个像素左边什么都没有，三个模型都只能均匀乱猜（每个值 1/256），所以都花 8 比特。按“下一步”看模型开始用上下文。",
          "Pixel 1 has nothing to its left, so all three models can only guess uniformly (1/256 per value) and pay 8 bits. Press Next step to see the models start using context. ");
        else if (!params) where = L("均匀模型不看左边的像素，每个值都给 1/256，所以每个像素都是 8 比特。",
          "The Uniform model ignores the pixels on the left and gives every value 1/256, so every pixel costs 8 bits. ");
        else {
          const off = Math.abs(seq[i] - params.mu);
          const b = params.b.toFixed(1);
          const head = L("模型猜 μ = " + params.mu + "（峰宽 b = " + b + "），真实值是 " + seq[i] + "，差 " + off + "。",
            "The model guesses μ = " + params.mu + " (peak width b = " + b + "); the actual value is " + seq[i] + ", off by " + off + ". ");
          const spot = off === 0 ? L("正好在峰顶", "exactly at the peak") : L("就在峰顶旁边", "right next to the peak");
          let verdict;
          if ((off <= 1 || off <= params.b / 2) && cost < 3) verdict = L("真实值" + spot + "，而且峰又窄又高，所以 p 很大，很便宜。",
            "The actual value is " + spot + ", and the peak is narrow and tall, so p is large and it is cheap. ");
          else if (off <= 1 || off <= params.b / 2) verdict = L("真实值" + (off <= 1 ? spot : "离峰顶不远") + "，但这个模型的峰又宽又矮（b = " + b + "），所以就算" + (off === 0 ? "正在峰顶" : "在峰顶附近") + "，p 也只有约 " + pText + "，要 " + cost.toFixed(1) + " 比特。更窄的峰会更便宜。",
            "The actual value is " + (off <= 1 ? spot : "not far from the peak") + ", but this model's peak is wide and low (b = " + b + "), so even " + (off === 0 ? "at" : "near") + " the top p is only about " + pText + ", about " + cost.toFixed(1) + " bits. A narrower peak would be cheaper. ");
          else verdict = L("真实值落在山坡上，p 小，比较贵。", "The actual value is out on the slope, where p is small, so it is expensive. ");
          where = head + verdict;
        }
        const compare = Object.entries(models).map(([key, m]) => pick(m.name) + " " + totals[key][i].toFixed(2)).join(L("，", ", "));
        toy.querySelector("[data-learned-explain]").innerHTML = where +
          L("p = " + p.toFixed(4) + "，代价 −log₂ p = <b>" + cost.toFixed(2) + "</b> 比特。<br>同一个像素在三个模型下的比特：" + compare + " 比特。",
            "p = " + p.toFixed(4) + ", cost −log₂ p = <b>" + cost.toFixed(2) + "</b> bits.<br>This same pixel under each model: " + compare + " bits.");
        const sum = arr => arr.reduce((a, c) => a + c, 0);
        toy.querySelector("[data-learned-stats]").innerHTML = Object.entries(models).map(([key, m]) => {
          const active = key === modelKey;
          return '<div class="stat"' + (active ? ' style="border:2px solid var(--green);box-shadow:0 0 0 2px rgba(38,93,73,.15)"' : "") + "><span>" +
            (active ? '<strong style="display:block;font-size:.8rem;color:var(--green)">' + L("▶ 当前图表用的模型", "▶ the model in the chart") + "</strong>" : "") +
            pick(m.name) + L(" · 16 个像素总计", " · total for all 16 pixels") + "</span><b>" +
            sum(totals[key]).toFixed(1) + L(" 比特", " bits") + "</b><span>" + (sum(totals[key]) / seq.length).toFixed(2) + L(" 比特/像素", " bits per pixel") + "</span></div>";
        }).join("");
      };

      const steps = seq.map((_, i) => i);
      const walker = stepper(toy, { id: "learned", steps, render: (_, i) => draw(i) });
      walker.go(START);
      toy.querySelector(".seg").addEventListener("click", event => {
        const button = event.target.closest("[data-model]");
        if (!button) return;
        modelKey = button.dataset.model;
        walker.go(current);
      });
      // Reset returns to the starting state the guide describes (pixel 5, Learned), not pixel 1.
      // This listener runs after the stepper's own one, so it overrides its go(0).
      toy.querySelector('[data-stepper="learned"]').addEventListener("click", event => {
        if (event.target.closest("[data-step]")?.dataset.step !== "reset") return;
        modelKey = "fitted";
        walker.go(START);
      });
      // Every "Do it for me" first returns to the starting state, so the numbers in the guide match,
      // then (after the shared handler acts) scrolls the chart and explanation into view.
      toy.addEventListener("click", event => {
        if (!event.target.closest(".do-it")) return;
        modelKey = "fitted";
        walker.go(START);
        setTimeout(() => toy.querySelector("[data-learned-output]")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 80);
      });
      // Use a narrower value window on phones so the chart labels stay readable.
      const onResize = () => {
        if (!toy.isConnected) return window.removeEventListener("resize", onResize);
        if (narrow() !== wasNarrow) walker.go(current);
      };
      window.addEventListener("resize", onResize);
    },
  });
})();
