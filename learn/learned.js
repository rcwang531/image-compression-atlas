"use strict";

defineTerms({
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
    needs: ["entropy", "context", "arithmetic"],
    milestones: ["pixelcnn", "hyperprior", "l3c", "idf", "bits-back", "srec", "mentzer", "fitted"],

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
            "别只看 NLL。网络参数、解码时间也是成本：解码器必须运行同一个网络。若像 FNLIC 那样为每张图单独微调模型，改动的参数也要写进码流。公平的比较是“总比特（含模型）+ 运行时间”。",
            "Don't look at NLL alone. Parameters and decoding time are costs too: the decoder must run the same network. If the model is fine-tuned per image, as in FNLIC, the changed parameters must go into the bitstream. A fair comparison counts total bits (including the model) and runtime.") + "</p>")}`,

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
          </div>`,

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
            }))}`,

        remember: [
          L("神经网络在这里的角色是概率模型；熵编码器还是算术编码或 ANS。", "Here the network's job is the probability model; the entropy coder is still arithmetic coding or ANS."),
          L("以比特计的负对数似然 = 平均码长，所以训练损失就是文件大小。", "Negative log-likelihood in bits equals average code length, so the training loss is the file size."),
          L("比较方法时要算上模型参数、边信息和解码时间。", "When comparing methods, count model parameters, side information, and decoding time."),
        ],

        check: [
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
