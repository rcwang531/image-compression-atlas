"use strict";

defineTerms({
  codec: {
    zh: ["编解码器 (codec)", "编码器（encoder）与解码器（decoder）的合称：编码器把图像变成比特串，解码器把比特串变回图像。"],
    en: ["Codec", "Short for coder–decoder: the encoder turns an image into a string of bits, and the decoder turns those bits back into an image."],
  },
  bit: {
    zh: ["比特 (bit)", "信息的最小单位，取 0 或 1。一个比特可以区分两种等可能的情况。"],
    en: ["Bit", "The smallest unit of information, a 0 or a 1. One bit distinguishes between two equally likely cases."],
  },
  bitstream: {
    zh: ["码流 (bitstream)", "编码器输出的比特序列，也就是压缩后的文件内容。"],
    en: ["Bitstream", "The sequence of bits the encoder produces: the contents of the compressed file."],
  },
  bpp: {
    zh: ["每像素比特数 (bpp)", "bits per pixel：总比特数除以像素数。未压缩的 8 位灰度图是 8 bpp；越小表示压缩得越多。"],
    en: ["Bits per pixel (bpp)", "Total bits divided by the number of pixels. An uncompressed 8-bit grayscale image is 8 bpp; smaller means more compression."],
  },
  "compression-ratio": {
    zh: ["压缩比", "原始大小除以压缩后大小。8 bpp 压到 2 bpp，压缩比是 4:1。"],
    en: ["Compression ratio", "Original size divided by compressed size. Going from 8 bpp to 2 bpp is a 4:1 ratio."],
  },
  redundancy: {
    zh: ["冗余", "数据中可以从别处推测出来的部分。比如相邻像素通常很像，所以知道左邻居后，当前像素就没有那么“意外”。压缩就是去掉冗余。"],
    en: ["Redundancy", "The part of the data that can be guessed from elsewhere. Neighboring pixels are usually similar, so once you know the left neighbor, the current pixel is less surprising. Compression removes redundancy."],
  },
  lossless: {
    zh: ["无损压缩", "解码后的每个像素都和原图完全相同的压缩方式。例：PNG。"],
    en: ["Lossless compression", "Compression where every decoded pixel equals the original exactly. Example: PNG."],
  },
  lossy: {
    zh: ["有损压缩", "允许解码图和原图不同，用误差换更少的比特。例：常见的 JPEG。"],
    en: ["Lossy compression", "Compression that allows the decoded image to differ from the original, trading error for fewer bits. Example: everyday JPEG."],
  },
  "near-lossless": {
    zh: ["近无损压缩", "允许误差，但保证每个像素的误差都不超过一个事先给定的上限 δ（例如 |误差| ≤ 2）。"],
    en: ["Near-lossless compression", "Lossy compression with a guarantee: every pixel's error stays within a preset bound δ (for example |error| ≤ 2)."],
  },
  prediction: {
    zh: ["预测", "用已经解码的像素（如左边、上边的邻居）猜当前像素的值。编码器和解码器用同一规则，所以猜测值不需要传输。"],
    en: ["Prediction", "Guessing the current pixel from pixels already decoded, such as its left and upper neighbors. Encoder and decoder use the same rule, so the guess itself never has to be sent."],
  },
  residual: {
    zh: ["残差", "真实值减去预测值（或减去近似值）。预测得好时，残差大多是接近 0 的小数，容易压缩。"],
    en: ["Residual", "The true value minus the prediction (or minus an approximation). When prediction is good, residuals are mostly small numbers near zero, which are cheap to code."],
  },
  transform: {
    zh: ["变换", "把一组像素换一种“坐标”来描述，例如描述成若干图样的加权和。可逆变换本身不丢信息，但能让图像的大部分“内容”集中到少数几个大数上，其余数值都接近 0。"],
    en: ["Transform", "Describing a group of pixels in a different set of coordinates, for example as a weighted sum of patterns. A reversible transform loses nothing, but it can pack most of the image's content into a few large numbers and leave the rest near zero."],
  },
  quantization: {
    zh: ["量化", "把数值归到较粗的格点上，例如除以步长再取整。这是整个流水线中唯一会丢信息的步骤。"],
    en: ["Quantization", "Snapping values onto a coarser grid, for example dividing by a step size and rounding. It is the only step in the pipeline that throws information away."],
  },
  "probability-model": {
    zh: ["概率模型", "对“下一个符号是什么”给出的概率分布。模型越准，常见符号得到越高的概率，平均码长就越短。"],
    en: ["Probability model", "A probability distribution over what the next symbol will be. The better the model, the more probability it gives to what actually happens, and the shorter the average code."],
  },
  "entropy-coding": {
    zh: ["熵编码", "把符号按概率变成比特的无损步骤：概率为 p 的符号大约花 −log₂ p 比特。Huffman、算术编码、ANS 都是熵编码器。"],
    en: ["Entropy coding", "The lossless step that turns symbols into bits according to their probabilities: a symbol with probability p costs about −log₂ p bits. Huffman, arithmetic coding, and ANS are entropy coders."],
  },
  symbol: {
    zh: ["符号", "熵编码器一次处理的基本单位，例如一个像素值、一个残差或一个字母。所有可能符号的集合叫字母表。"],
    en: ["Symbol", "The unit an entropy coder handles at a time, such as a pixel value, a residual, or a letter. The set of all possible symbols is the alphabet."],
  },
  "exp-golomb": {
    zh: ["指数哥伦布码 (Exp-Golomb)", "一种固定规则的变长码：0 用 1 位，1–2 用 3 位，3–6 用 5 位……数越小越短。H.264 等标准中常用。"],
    en: ["Exp-Golomb code", "A fixed variable-length code: 0 takes 1 bit, 1–2 take 3 bits, 3–6 take 5 bits, and so on, so smaller numbers get shorter codes. Used in standards such as H.264.", "Exp-Golomb code"],
  },
  "zigzag-map": {
    zh: ["正负交错映射", "把有符号整数排成 0, −1, 1, −2, 2, … 并编号为 0, 1, 2, 3, 4, …，这样小的正负数都得到小编号。"],
    en: ["Zigzag mapping", "Ordering signed integers as 0, −1, 1, −2, 2, … and numbering them 0, 1, 2, 3, 4, …, so small positive and negative values both get small numbers."],
  },
});

(() => {
  const row = [52, 55, 61, 66, 70, 61, 64, 73, 120, 124, 127, 125, 126, 128, 131, 130];

  const zigzag = v => v >= 0 ? 2 * v : -2 * v - 1;
  function expGolomb(v) {
    const binary = (zigzag(v) + 1).toString(2);
    return "0".repeat(binary.length - 1) + binary;
  }

  // Closed-loop DPCM: predict each pixel from the previously *decoded* pixel.
  function encode(step) {
    const predictions = [], residuals = [], indices = [], decoded = [];
    let previous = 128;
    for (const x of row) {
      const residual = x - previous;
      const index = Math.round(residual / step);
      const value = Math.max(0, Math.min(255, previous + index * step));
      predictions.push(previous);
      residuals.push(residual);
      indices.push(index);
      decoded.push(value);
      previous = value;
    }
    const codes = indices.map(expGolomb);
    const bits = codes.join("").length;
    const maxError = Math.max(...row.map((x, i) => Math.abs(x - decoded[i])));
    return { predictions, residuals, indices, codes, bits, decoded, maxError };
  }

  const stages = [
    ["image", ["图像", "Image"], ["原始像素", "raw pixels"]],
    ["predict", ["预测", "Predict"], ["去相关", "decorrelate"]],
    ["quantize", ["量化", "Quantize"], ["仅有损", "lossy only"]],
    ["model", ["建模", "Model"], ["分配概率", "assign probabilities"]],
    ["code", ["编码", "Code"], ["写出比特", "write bits"]],
    ["decode", ["解码", "Decode"], ["反向重建", "reconstruct"]],
  ];

  registerModule({
    id: "pipeline",
    part: "foundations",
    order: 1,
    track: "foundation",
    title: ["压缩流水线全景", "The compression pipeline"],
    summary: [
      "几乎所有图像压缩器都是同一条流水线：去相关、（可选的）量化、建模、熵编码。",
      "Almost every image codec is the same pipeline: decorrelate, quantize (optionally), model, and entropy-code.",
    ],
    milestones: ["jpeg", "png", "jpeg-ls"],

    render() {
      return {
        idea: `
          <p>${L(
            `一个${term("codec")}有两半：编码器把图像变成${term("bitstream")}，解码器把它变回图像。衡量压缩效果最常用的单位是${term("bpp")}：一张未压缩的 8 位灰度图（每个像素是 0–255 的整数）每个像素花 8 比特。`,
            `A ${term("codec")} has two halves: the encoder turns an image into a ${term("bitstream")} and the decoder turns it back. The usual yardstick is ${term("bpp")}: an uncompressed 8-bit grayscale image (each pixel an integer 0–255) spends 8 bits on every pixel.`)}</p>
          <p>${L(
            `为什么能压缩？因为真实图像充满${term("redundancy")}。相邻像素通常很接近；有些数值远比其他数值常见。压缩器的工作就是把这些“可以猜到的部分”找出来，不再为它们付比特。`,
            `Why is compression possible at all? Because real images are full of ${term("redundancy")}. Neighboring pixels tend to be close, and some values are far more common than others. A codec's job is to find the part you could have guessed, and stop paying bits for it.`)}</p>
          ${note("key", "<p>" + L(
            `几乎每个压缩器都按这四步组织：<br>① <b>去相关</b>：用${term("prediction")}或${term("transform")}，把“相似的像素”变成“大量接近 0 的数”。这一步可逆，本身不省比特。<br>② <b>${term("quantization")}</b>：把数值取整到粗格点。<b>唯一丢信息的一步</b>；无损压缩跳过它。<br>③ <b>建模</b>：给每个可能的值一个概率（${term("probability-model")}）。<br>④ <b>${term("entropy-coding")}</b>：常见值用短码，罕见值用长码。`,
            `Almost every codec is organized as four steps:<br>① <b>Decorrelate</b> with ${term("prediction")} or a ${term("transform")}: turn "similar pixels" into "lots of numbers near zero". This step is reversible and saves nothing by itself.<br>② <b>${term("quantization", "Quantize")}</b>: round values onto a coarse grid. <b>The only step that loses information</b>; lossless codecs skip it.<br>③ <b>Model</b>: give every possible value a probability (a ${term("probability-model")}).<br>④ <b>${term("entropy-coding", "Entropy-code")}</b>: short codes for common values, long codes for rare ones.`) + "</p>")}
          <p>${L(
            `是否量化、怎么量化，决定了三种压缩：${term("lossless")}（不量化，逐像素精确）、${term("lossy")}（量化，不保证每个像素的误差上限）和${term("near-lossless")}（量化，但每个像素的误差 ≤ δ）。`,
            `Whether and how you quantize decides which of three kinds you get: ${term("lossless")} (no quantization, every pixel exact), ${term("lossy")} (quantize, no per-pixel error guarantee), and ${term("near-lossless")} (quantize, but every pixel's error ≤ δ).`)}</p>
          ${note("warn", "<p>" + L(
            "解码器只能看到码流。编码器的每个决定（用哪个预测、用什么概率）要么写进码流，要么必须能由解码器从已解码的数据中重新算出来。这条“同步”规则会在后面每个模块里反复出现。",
            "The decoder only sees the bitstream. Every decision the encoder makes (which prediction, which probabilities) must either be written into the stream or be recomputable by the decoder from data it has already decoded. This synchronization rule comes back in every module.") + "</p>")}`,

        play: `
          <div class="toy" data-pipeline-toy>
            <p class="toy-hint">${L(
              "下面是一行 16 个像素。点击流水线中的每一步，看数据在这一步变成什么样。把步长调到大于 1 就变成有损压缩。",
              "Below is a row of 16 pixels. Click each stage of the pipeline to see what the data looks like there. Set the step above 1 to make the codec lossy.")}</p>
            <div class="toy-row">
              <label><span>${L("量化步长", "Quantization step")} <output></output></span><input type="range" min="1" max="12" value="1" data-step-size></label>
            </div>
            <div class="pipe" style="--n:${stages.length}" role="group" aria-label="${L("流水线阶段", "Pipeline stages")}">
              ${stages.map(([key, name, sub], i) => `<button type="button" data-stage="${key}" aria-pressed="${i === 0}">${i + 1}. ${pick(name)}<small>${pick(sub)}</small></button>`).join("")}
            </div>
            <div data-stage-view></div>
            <div class="stat-row" data-stats></div>
          </div>`,

        build: `
          <p>${L(
            `上面玩具的编码器只有几行。它用“左邻居”作预测，用${term("exp-golomb")}作熵编码。注意第 5 行：编码器把 previous 更新成<b>解码器将会得到的值</b>，而不是原像素 x，所以两边的预测始终一致。这正是上面说的同步规则。`,
            `The encoder in the toy above is only a few lines. It predicts from the left neighbor and uses an ${term("exp-golomb")} as its entropy coder. Notice line 5: the encoder updates previous to <b>the value the decoder will reconstruct</b>, not to the original pixel x, so both sides always make the same prediction. That is exactly the synchronization rule above.`)}</p>
          ${pseudo([
            "function ENCODE(pixels, step):",
            "  previous ← 128                      // both sides start from mid-gray",
            "  for each x in pixels:",
            "    q ← round((x − previous) / step)  // predict, then quantize the residual",
            "    previous ← previous + q · step    // what the decoder will reconstruct",
            "    emit EXP_GOLOMB(ZIGZAG(q))        // small |q| → short code",
            "",
            "function DECODE(bits, step):",
            "  previous ← 128",
            "  repeat until bits are used up:",
            "    q ← UNZIGZAG(READ_EXP_GOLOMB(bits))",
            "    previous ← previous + q · step",
            "    output previous",
          ])}
          <p>${L(
            `${term("zigzag-map")}把有符号的残差变成非负整数：0→0, −1→1, 1→2, −2→3……。Exp-Golomb 码把 m 写成：m+1 的二进制前面补上 (位数−1) 个 0。所以 0 → <code>1</code>，1 → <code>010</code>，2 → <code>011</code>，3 → <code>00100</code>。`,
            `The ${term("zigzag-map")} turns signed residuals into non-negative integers: 0→0, −1→1, 1→2, −2→3, …. The Exp-Golomb code writes m as the binary form of m+1, preceded by (number of digits − 1) zeros. So 0 → <code>1</code>, 1 → <code>010</code>, 2 → <code>011</code>, 3 → <code>00100</code>.`)}</p>
          ${note("example", "<p>" + L(
            "这里的“模型”是隐含的：码长为 ℓ 的码字相当于假设该值的概率约为 2<sup>−ℓ</sup>。后面的模块会把模型和编码器拆开：先显式估计概率，再用 Huffman、算术编码或 ANS 把概率变成比特。",
            "The model here is implicit: a codeword of length ℓ amounts to assuming a probability of about 2<sup>−ℓ</sup> for that value. Later modules separate the two: first estimate probabilities explicitly, then turn them into bits with Huffman, arithmetic coding, or ANS.") + "</p>")}`,

        remember: [
          L("去相关（预测或变换）不省比特，它把数据变成容易建模的样子。", "Decorrelation (prediction or transform) saves no bits by itself; it reshapes the data so it is easy to model."),
          L("量化是唯一丢信息的步骤。无损 = 不量化；近无损 = 量化但误差有上限。", "Quantization is the only lossy step. Lossless means no quantization; near-lossless means quantization with an error bound."),
          L("真正省比特的是“模型 + 熵编码”：可预测的值得到高概率，于是得到短码。", "The bits are saved by model plus entropy coder: predictable values get high probability, and so short codes."),
          L("解码器必须能重复编码器的每个决定。", "The decoder must be able to repeat every decision the encoder made."),
        ],

        check: [
          {
            q: L("在上面的玩具里，步长为 1 时，“预测”这一步本身让数据变小了吗？", "In the toy, with step 1, does the predict stage by itself make the data smaller?"),
            options: [
              L("变小了：残差比像素少", "Yes: there are fewer residuals than pixels"),
              L("没有：仍是 16 个数，只是大多变得接近 0", "No: still 16 numbers, but most are now close to zero"),
              L("变小了：残差只需要 4 位", "Yes: residuals always fit in 4 bits"),
            ],
            answer: 1,
            why: L("预测是可逆的一一对应。省比特发生在熵编码阶段：接近 0 的数得到更短的码。", "Prediction is a reversible one-to-one map. The saving happens in entropy coding, where values near zero get shorter codes."),
          },
          {
            q: L("哪一步决定了压缩是有损还是无损？", "Which stage decides whether compression is lossy or lossless?"),
            options: [L("预测", "Prediction"), L("量化", "Quantization"), L("熵编码", "Entropy coding")],
            answer: 1,
            why: L("只有量化把多个不同的值映射到同一个值，所以只有它丢信息。", "Only quantization maps several different values onto the same value, so only it loses information."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-pipeline-toy]");
      const slider = toy.querySelector("[data-step-size]");
      const view = toy.querySelector("[data-stage-view]");
      let stage = "image";

      const draw = () => {
        const step = Number(slider.value);
        const r = encode(step);
        toy.querySelector("output").textContent = step + (step === 1 ? L("（无损）", " (lossless)") : L("（有损）", " (lossy)"));
        toy.querySelectorAll("[data-stage]").forEach(button => {
          button.setAttribute("aria-pressed", String(button.dataset.stage === stage));
          button.classList.toggle("skipped", button.dataset.stage === "quantize" && step === 1);
        });
        const lengths = r.codes.map(code => code.length);
        const views = {
          image: cells(row, { shade: grayShade, title: L("16 个 8 位像素（0–255）", "16 eight-bit pixels (0–255)") }) +
            "<p>" + L("未压缩时每个像素 8 比特，一共 16 × 8 = 128 比特。像素值分布很散，直接给它们编短码并不划算。",
              "Uncompressed, each pixel costs 8 bits: 16 × 8 = 128 bits in total. The values are spread out, so giving them short codes directly would not help.") + "</p>",
          predict: cells(r.predictions, { title: L("预测值 = 左边那个（已解码）像素", "Prediction = the (decoded) pixel to the left") }) +
            cells(r.residuals, { title: L("残差 = 像素 − 预测", "Residual = pixel − prediction"), classes: r.residuals.map(v => Math.abs(v) <= 6 ? "zero" : "") }) +
            barChart(r.residuals, { height: 120, title: L("残差", "Residuals") }) +
            "<p>" + L("大多数残差落在 0 附近。只有两处跳得很大：第 1 个像素没有左邻居，只能用中灰 128 去猜；第 9 个像素处是一条边。数据还是 16 个数，但“形状”变好了。",
              "Most residuals sit near 0. Two jump: the first pixel, which has no left neighbor and is predicted as mid-gray 128, and the edge at pixel 9. It is still 16 numbers, but their shape is now friendly.") + "</p>",
          quantize: step === 1
            ? "<p>" + L("步长为 1：量化什么也不做，残差原样保留。这就是无损路径。把上面的步长调大试试。", "Step 1: quantization does nothing and residuals pass through unchanged. That is the lossless path. Try a bigger step above.") + "</p>" +
              cells(r.indices, { title: L("量化索引", "Quantization indices") })
            : cells(r.residuals, { title: L("残差（用已解码邻居计算）", "Residual (computed from the decoded neighbor)") }) +
              cells(r.indices, { title: L("量化索引 q = round(残差 / " + step + ")", "Quantization index q = round(residual / " + step + ")"), classes: r.indices.map(v => v === 0 ? "zero" : "") }) +
              "<p>" + L("相近的残差被并到同一个整数，零变得更多。被并掉的差别就是丢掉的信息。",
                "Nearby residuals collapse onto the same integer and zeros become more common. The differences that collapse are the information we throw away.") + "</p>",
          model: table(
            [L("值 q", "Value q"), L("码字", "Codeword"), L("长度 ℓ", "Length ℓ"), L("隐含概率 2^−ℓ", "Implied probability 2^−ℓ")],
            [0, -1, 1, -2, 2, -3, 3].map(v => [v, "<code>" + expGolomb(v) + "</code>", expGolomb(v).length, (2 ** -expGolomb(v).length).toFixed(3)]),
            { compact: true }) +
            "<p>" + L("Exp-Golomb 码隐含了一个模型：越接近 0 越可能。预测让这个假设变成真的。",
              "The Exp-Golomb code carries an implicit model: the closer to 0, the more likely. Prediction is what makes that assumption true.") + "</p>",
          code: cells(r.indices, { title: L("每个值及其码长", "Each value and its code length"), labels: lengths.map(n => n + "b") }) +
            '<p class="readout" style="word-break:break-all"><b>' + r.codes.join("·") + "</b></p>" +
            "<p>" + L("把码字首尾相连就是码流（这里用 · 分隔便于阅读）。", "Concatenating the codewords gives the bitstream (dots added for readability).") + "</p>",
          decode: cells(r.decoded, { shade: grayShade, title: L("解码结果", "Decoded row") }) +
            cells(row.map((x, i) => r.decoded[i] - x), { title: L("误差 = 解码 − 原值", "Error = decoded − original"), classes: row.map((x, i) => r.decoded[i] === x ? "zero" : "bad") }) +
            "<p>" + (r.maxError === 0
              ? L("每个像素都和原值一样：无损。", "Every pixel matches the original: lossless.")
              : L("最大误差 " + r.maxError + "，不超过 ⌊步长/2⌋ = " + Math.floor(step / 2) + "（取整保证每个像素离原值最多半个步长）。这就是近无损的思路：步长决定误差上限。",
                "Max error is " + r.maxError + ", never more than ⌊step/2⌋ = " + Math.floor(step / 2) + " (rounding keeps every pixel within half a step of the original). That is the near-lossless idea: the step size sets the error bound.")) + "</p>",
        };
        view.innerHTML = views[stage];
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        toy.querySelector("[data-stats]").innerHTML =
          stat(L("原始大小", "Raw size"), L("128 比特", "128 bits")) +
          stat(L("压缩后", "Compressed"), r.bits + L(" 比特", " bits")) +
          stat(L("每像素比特 (bpp)", "Bits per pixel"), (r.bits / row.length).toFixed(2)) +
          stat(L("最大像素误差", "Max pixel error"), r.maxError);
      };

      toy.querySelector(".pipe").addEventListener("click", event => {
        const button = event.target.closest("[data-stage]");
        if (!button) return;
        stage = button.dataset.stage;
        draw();
      });
      slider.addEventListener("input", draw);
      draw();
    },
  });
})();
