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
      params: () => null,
      p: () => 1 / 256,
    },
    fixed: {
      name: ["固定拉普拉斯（左邻居）", "Fixed Laplace (left neighbor)"],
      params: i => i === 0 ? null : { mu: seq[i - 1], b: 8 },
    },
    fitted: {
      name: ["“学习型”替身", "“Learned” stand-in"],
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

  // Bars of p(k) for k in a window around the true value; the true value is highlighted.
  function distributionChart(key, i) {
    const x = seq[i];
    const lo = x - 24, hi = x + 24;
    const ks = [];
    for (let k = lo; k <= hi; k++) ks.push(k);
    const ps = ks.map(k => probability(key, i, k));
    const width = 640, height = 190, top = 18, bottom = 26, left = 8, right = 8;
    const max = Math.max(0.05, ...ps);
    const slot = (width - left - right) / ks.length;
    const yOf = p => top + (1 - p / max) * (height - top - bottom);
    let svg = "";
    ks.forEach((k, j) => {
      const bx = left + j * slot + 1;
      const y = yOf(ps[j]);
      const hit = k === x;
      svg += '<rect class="bar-mark' + (hit ? " hit" : "") + '" x="' + bx.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (slot - 2).toFixed(1) +
        '" height="' + Math.max(hit ? 1.5 : 0, height - bottom - y).toFixed(1) + '" rx="1.5"><title>p(' + k + ") = " + ps[j].toFixed(4) + "</title></rect>";
      if ((k - lo) % 8 === 0) svg += '<text class="bar-label-text" x="' + (bx + slot / 2 - 1).toFixed(1) + '" y="' + (height - 8) + '">' + k + "</text>";
    });
    const params = models[key].params(i);
    if (params) {
      const cx = left + (params.mu - lo + 0.5) * slot;
      if (cx > left && cx < width - right) {
        svg += '<line class="axis" stroke-dasharray="4 3" x1="' + cx.toFixed(1) + '" x2="' + cx.toFixed(1) + '" y1="' + (top - 6) + '" y2="' + (height - bottom) + '"/>' +
          '<text class="muted" x="' + (cx + 4).toFixed(1) + '" y="' + (top + 2) + '">μ = ' + params.mu + "</text>";
      }
    }
    const tx = left + (x - lo + 0.5) * slot;
    svg += '<text class="bar-value" x="' + tx.toFixed(1) + '" y="' + (yOf(probability(key, i, x)) - 5).toFixed(1) + '">' + L("真实值 ", "actual ") + x + "</text>";
    svg = '<line class="baseline" x1="' + left + '" x2="' + (width - right) + '" y1="' + (height - bottom) + '" y2="' + (height - bottom) + '"/>' + svg;
    return '<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="' +
      esc(L("模型对像素 " + (i + 1) + " 的预测分布", "Predicted distribution for pixel " + (i + 1))) + '">' + svg + "</svg>";
  }

  const families = () => [
    [L("自回归", "Autoregressive"), L("逐像素预测分布，按" + term("raster-scan", "光栅扫描") + "顺序编码；准确，但解码只能一个像素接一个像素地串行进行。", "Predict a distribution per pixel in " + term("raster-scan") + " order; accurate, but decoding must run one pixel after another."), "pixelcnn"],
    [L("多尺度", "Multiscale"), L("先发粗分辨率，再以它为条件预测细节；同一尺度内的像素可并行。", "Send a coarse version first, then predict finer detail conditioned on it; pixels within a scale run in parallel."), "l3c"],
    [L("超分辨率", "Super-resolution"), L("把无损压缩看成一级级“超分辨率”：每一级根据小图预测放大一倍后的像素分布。", "Treat lossless coding as a ladder of super-resolution steps: each step predicts the pixels of a twice-larger image from the smaller one."), "srec"],
    [L("整数流", "Integer flows"), L("学一个能精确还原的整数到整数" + term("transform", "变换") + "，让变换后的值分布更简单、更好建模。", "Learn an integer-to-integer " + term("transform") + " that can be undone exactly, so the transformed values have a simpler distribution that is easier to model."), "idf"],
    [L("潜变量 + bits-back", "Latent variables + bits-back"), L("编码器先从已有码流里“借”比特来选" + term("latent", "潜变量") + "，解码器解出图像后再把这些比特还原出来；借助" + term("ans", "ANS") + "后进先出的特性，潜变量的成本大部分被抵消。", "The encoder \"borrows\" bits from the existing stream to choose the " + term("latent", "latents") + ", and the decoder recovers those bits after decoding the image; " + term("ans") + "'s last-in-first-out order makes this work, so most of the latent cost is refunded."), "bits-back"],
    [L("有损底图 + 残差", "Lossy base + residual"), L("先发一张" + term("lossy", "有损") + "底图（用 BPG 这种现成有损格式），再用以它为条件的模型无损编码" + term("residual", "残差") + "。", "Send a " + term("lossy") + " base image (made by BPG, an existing lossy format), then code the " + term("residual") + " losslessly with a model conditioned on it."), "mentzer"],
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
            <p class="toy-hint">${L(
              "一行 16 个像素，从左到右逐个编码。每一步，模型只能看到左边已经解码的像素，给出下一个像素的分布；深绿色柱是真实值，它的高度就是 p，代价是 −log₂ p 比特。切换模型比较总比特数。",
              "A row of 16 pixels, coded left to right. At each step the model sees only the already-decoded pixels to the left and outputs a distribution for the next one. The dark bar is the actual value: its height is p, and its cost is −log₂ p bits. Switch models and compare the totals.")}</p>
            <div class="toy-row">
              <div class="seg" role="group" aria-label="${L("概率模型", "Probability model")}">
                ${Object.entries(models).map(([key, m]) => `<button type="button" data-model="${key}" aria-pressed="${key === "fitted"}">${pick(m.name)}</button>`).join("")}
              </div>
            </div>
            ${stepperControls("learned")}
            <div data-learned-seq></div>
            <div data-learned-chart></div>
            <p class="explain" data-learned-explain></p>
            <div class="stat-row" data-learned-stats></div>
            ${note("warn", "<p>" + L(
              "诚实声明：这里的“学习型”模型是手写的替身——用最近两个像素做线性外推得到 μ，用最近几步的外推误差估计 b。真实网络会从大量图像中学到这类规则以及更复杂的规则，但它扮演的角色完全相同：输出 (μ, b)。",
              "Honest disclaimer: the \"learned\" model here is a hand-made stand-in. It sets μ by linear extrapolation from the last two pixels and b from the size of its recent extrapolation errors. A real network learns rules like this, and far richer ones, from many images, but it plays exactly the same role: it outputs (μ, b).") + "</p>")}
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
      let modelKey = "fitted";
      let current = 0;
      const totals = Object.fromEntries(Object.keys(models).map(key => [key, bitsFor(key)]));

      const draw = i => {
        current = i;
        const bits = totals[modelKey];
        toy.querySelectorAll("[data-model]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.model === modelKey)));
        toy.querySelector("[data-learned-seq]").innerHTML = cells(seq, {
          title: L("像素（下方小字：该模型花的比特）", "Pixels (small print: bits spent by this model)"),
          classes: seq.map((_, j) => j === i ? "hit" : j < i ? "" : "dim"),
          labels: bits.map((b, j) => j <= i ? b.toFixed(1) : "·"),
        });
        toy.querySelector("[data-learned-chart]").innerHTML = distributionChart(modelKey, i);
        const params = models[modelKey].params(i);
        const p = probability(modelKey, i, seq[i]);
        const where = params
          ? L("模型预测 μ = " + params.mu + "，宽度 b = " + params.b.toFixed(1) + "。", "The model predicts μ = " + params.mu + " with width b = " + params.b.toFixed(1) + ". ")
          : L("没有可用的上下文（或模型不使用上下文），只能均匀猜：每个值 1/256。", "No usable context (or the model ignores it), so it guesses uniformly: 1/256 per value. ");
        toy.querySelector("[data-learned-explain]").innerHTML = where +
          L("真实值 " + seq[i] + " 的概率 p = " + p.toFixed(4) + "，代价 −log₂ p = <b>" + (-Math.log2(p)).toFixed(2) + "</b> 比特。",
            "The actual value " + seq[i] + " has probability p = " + p.toFixed(4) + ", costing −log₂ p = <b>" + (-Math.log2(p)).toFixed(2) + "</b> bits.");
        const sum = arr => arr.reduce((a, c) => a + c, 0);
        toy.querySelector("[data-learned-stats]").innerHTML = Object.entries(models).map(([key, m]) =>
          '<div class="stat"' + (key === modelKey ? ' style="border-color:var(--green)"' : "") + "><span>" + pick(m.name) + L(" · 全部 16 像素", " · all 16 pixels") + "</span><b>" +
          sum(totals[key]).toFixed(1) + L(" 比特", " bits") + "</b><span>" + (sum(totals[key]) / seq.length).toFixed(2) + " bpp</span></div>").join("");
      };

      const steps = seq.map((_, i) => i);
      const walker = stepper(toy, { id: "learned", steps, render: (_, i) => draw(i) });
      toy.querySelector(".seg").addEventListener("click", event => {
        const button = event.target.closest("[data-model]");
        if (!button) return;
        modelKey = button.dataset.model;
        walker.go(current);
      });
    },
  });
})();
