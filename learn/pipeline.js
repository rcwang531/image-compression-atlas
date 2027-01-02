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
  codeword: {
    zh: ["码字", "一个值被写成的那一串 0 和 1。常见的值用短码字，罕见的值用长码字。"],
    en: ["Codeword", "The string of 0s and 1s that one value is written as. Common values get short codewords, rare values get long ones."],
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
    ["image", ["图像", "Image"], ["原始像素", "raw pixels"],
      ["输入：16 个灰度像素，每个 8 比特。", "The input: 16 gray pixels, 8 bits each."]],
    ["predict", ["预测", "Predict"], ["去相关", "decorrelate"],
      ["用左边的邻居猜每个像素，只保留“猜错了多少”（残差）。", "Guess each pixel from its left neighbor and keep only how far off the guess was (the residual)."]],
    ["quantize", ["量化", "Quantize"], ["仅有损", "lossy only"],
      ["把残差除以步长再取整。唯一会丢信息的一步；步长为 1 时跳过。", "Divide each residual by the step and round. The only step that loses information; skipped when the step is 1."]],
    ["model", ["建模", "Model"], ["分配概率", "assign probabilities"],
      ["决定每个值有多常见，也就是它该用多长的码。", "Decide how likely each value is, which decides how long its code should be."]],
    ["code", ["编码", "Code"], ["写出比特", "write bits"],
      ["把每个值写成码字，首尾相连得到码流。", "Write each value as a codeword and join them into the bitstream."]],
    ["decode", ["解码", "Decode"], ["反向重建", "reconstruct"],
      ["解码器只拿到码流，倒着做一遍，重建出像素。", "The decoder gets only the bitstream and runs everything backwards to rebuild the pixels."]],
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
    tldr: [
      "相邻的像素很像，有些数值又比别的常见得多，所以一张图里有很大一部分本来就猜得到。压缩就是不为猜得到的部分付费，而几乎所有编码器都用同样的四步来做。第一步用预测或变换改写像素，让大多数数字接近 0；这时还没有省下什么。第二步，如果允许有一点误差，就把这些数字取整（量化）；这是唯一会丢信息的一步，跳过它就是无损压缩。第三步估计每个数值出现的可能性；第四步给常见的数值写短码、给罕见的写长码，比特就是在这里省下来的。因为解码器只看得到文件，所以编码器的每个决定，要么写进文件，要么能让解码器根据已经解出的内容自己推算出来。",
      "Neighboring pixels look alike, and some values are far more common than others, so much of an image could have been guessed. Compressing means not paying for what can be guessed, and almost every codec does it in the same four steps. First it rewrites the pixels, by prediction or a transform, so that most numbers are close to 0; nothing is saved yet. Then, if a little error is acceptable, it rounds those numbers (quantization); this is the only step that loses information, and skipping it is what makes a codec lossless. Next it estimates how likely each value is, and finally it writes likely values with short codes and unlikely ones with long codes, which is where the bits are saved. Because the decoder sees only the file, every choice the encoder makes must either be written there or be something the decoder can work out from what it has already decoded.",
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
            `几乎每个压缩器都按这四步组织：<br>① <b>去相关</b>：用${term("prediction")}或${term("transform")}，把“相似的像素”变成“大量接近 0 的数”。这一步可逆，本身不省比特。<br>② <b>${term("quantization")}</b>：把数值取整到粗格点。<b>唯一丢信息的一步</b>；无损压缩跳过它。<br>③ <b>建模</b>：给每个可能的值一个概率（${term("probability-model")}）。<br>④ <b>${term("entropy-coding")}</b>：常见值用短码，罕见值用长码。<br>这是简化的图景：有些有损编码器在别处也会丢信息，例如 JPEG 常先缩小颜色分量，学习型编码器的变换也不完全可逆。`,
            `Almost every codec is organized as four steps:<br>① <b>Decorrelate</b> with ${term("prediction")} or a ${term("transform")}: turn "similar pixels" into "lots of numbers near zero". This step is reversible and saves nothing by itself.<br>② <b>${term("quantization", "Quantize")}</b>: round values onto a coarse grid. <b>The only step that loses information</b>; lossless codecs skip it.<br>③ <b>Model</b>: give every possible value a probability (a ${term("probability-model")}).<br>④ <b>${term("entropy-coding", "Entropy-code")}</b>: short codes for common values, long codes for rare ones.<br>This picture is simplified: some lossy codecs also lose information elsewhere. JPEG often shrinks the color components first, and the transforms in learned codecs are not fully reversible.`) + "</p>")}
          <p>${L(
            `是否量化、怎么量化，决定了三种压缩：${term("lossless")}（不量化，逐像素精确）、${term("lossy")}（量化，不保证每个像素的误差上限）和${term("near-lossless")}（量化，但每个像素的误差 ≤ δ）。`,
            `Whether and how you quantize decides which of three kinds you get: ${term("lossless")} (no quantization, every pixel exact), ${term("lossy")} (quantize, no per-pixel error guarantee), and ${term("near-lossless")} (quantize, but every pixel's error ≤ δ).`)}</p>
          ${note("warn", "<p>" + L(
            "解码器只能看到码流。编码器的每个决定（用哪个预测、用什么概率）要么写进码流，要么必须能由解码器从已解码的数据中重新算出来。这条“同步”规则会在后面每个模块里反复出现。",
            "The decoder only sees the bitstream. Every decision the encoder makes (which prediction, which probabilities) must either be written into the stream or be recomputable by the decoder from data it has already decoded. This synchronization rule comes back in every module.") + "</p>")}`,

        play: `
          <div class="toy" data-pipeline-toy>
            ${guide({
              shows: L(
                "一行 16 个像素走完整条压缩流水线。六个按钮是六个阶段，点一个就看数据在那一步长什么样；底部四个数字是最终结果：压缩后多少比特、误差多大。",
                "A row of 16 pixels travels through the whole pipeline. The six buttons are the six stages: click one to see the data at that point. The four numbers at the bottom are the end result: how many bits, and how much error."),
              tries: [
                {
                  do: L("点“2. 预测”。", "Click “2. Predict”."),
                  set: { target: '[data-stage="predict"]', value: "click" },
                  see: L(
                    "16 个像素变成 16 个残差（像素减去左边邻居）。除了开头的 −76 和边缘处的 47（橙色格子），其余都在 −9 到 9 之间（绿色格子）。数的个数没变，但大多数都变小了。",
                    "The 16 pixels become 16 residuals (pixel minus its left neighbor). Apart from −76 at the start and 47 at the edge (orange boxes), all lie between −9 and 9 (green boxes). Still 16 numbers, but mostly small ones."),
                },
                {
                  do: L("点“5. 编码”。", "Click “5. Code”."),
                  set: { target: '[data-stage="code"]', value: "click" },
                  see: L(
                    "每个数变成一个码字，格子下面写着它的长度：−9 到 9 之间的数只要 3–9 比特，47 要 13 比特，−76 要 15 比特。合计 110 比特，比原始的 128 比特少，而且最大误差仍是 0：无损。",
                    "Each number becomes a codeword; the small label under each box is its length. Values between −9 and 9 take 3–9 bits, 47 takes 13, and −76 takes 15. The total is 110 bits instead of 128, and the max error is still 0: lossless."),
                },
                {
                  do: L("把量化步长拖到 8。", "Drag the quantization step to 8."),
                  set: { target: "[data-step-size]", value: "8" },
                  see: L(
                    "底部“压缩后”从 110 降到 40 比特，但“最大像素误差”从 0 变成 4。这就是有损压缩的交易：用误差换比特。",
                    "At the bottom, Compressed drops from 110 to 40 bits, but Max pixel error rises from 0 to 4. That is the lossy trade: error in exchange for bits."),
                },
                {
                  do: L("步长保持 8，点“6. 解码”。", "Keep step 8 and click “6. Decode”."),
                  set: { target: "[data-demo-decode8]", value: "click" },
                  see: L(
                    "“原始”和“解码结果”两行上下对齐，灰度几乎一样。最下面的误差行里，橙色框的像素有偏差，但没有一个超过 4（步长的一半）。",
                    "The Original and Decoded rows sit one above the other and their grays look almost the same. In the error row at the bottom, orange-outlined pixels are off, but none by more than 4 (half the step)."),
                },
              ],
              reassure: L(
                "不必看懂每个数字。只要盯住底部的“压缩后”和“最大像素误差”：整条流水线讲的就是这两者的取舍。",
                "You don't need to follow every number. Watch the Compressed and Max pixel error boxes at the bottom: the whole pipeline is about that trade."),
            })}
            <style>
              [data-pipeline-toy] .cell.pp-small { background: #cfe8bb; border-color: #7fb35f; }
              [data-pipeline-toy] .cell.pp-big { background: #f7d3a6; border-color: #b0742f; }
              [data-pipeline-toy] .chart .bar-mark, [data-pipeline-toy] .chart .bar-mark.neg { fill: #7fb35f; }
              [data-pipeline-toy] .chart .bar-mark.hit, [data-pipeline-toy] .chart .bar-mark.neg.hit { fill: #d08a3c; }
              [data-pipeline-toy] .cells.pp-faint { opacity: .55; }
              [data-pipeline-toy] .pp-code { display: inline-block; white-space: nowrap; }
              [data-pipeline-toy] .pp-flash { animation: pp-flash 1.4s ease-out; }
              @keyframes pp-flash { 0%, 40% { box-shadow: 0 0 0 4px #f2c879; } 100% { box-shadow: 0 0 0 0 transparent; } }
              [data-pipeline-toy] [data-quick-result] { display: block; margin-top: 2px; font-weight: 600; }
            </style>
            <div class="toy-row">
              <label><span>${L("量化步长", "Quantization step")} <output></output></span><input type="range" min="1" max="12" value="1" data-step-size>
                <span class="toy-hint" data-quick-result aria-live="polite"></span></label>
            </div>
            <p class="toy-hint">${L(
              "步长越大，比特通常越少、误差越大。只有 16 个像素时取整有点“颠簸”：偶尔会出现小反弹（例如步长 9 → 10 时比特从 40 变成 42）。这不是你理解错了，看大趋势就好。",
              "A bigger step usually means fewer bits and more error. With only 16 pixels the rounding is lumpy, so small bumps happen (step 9 → 10 goes from 40 to 42 bits). You haven't misunderstood anything: watch the overall trend.")}</p>
            <button type="button" hidden data-demo-decode8></button>
            <div class="pipe" style="--n:${stages.length}" role="group" aria-label="${L("流水线阶段", "Pipeline stages")}">
              ${stages.map(([key, name, sub], i) => `<button type="button" data-stage="${key}" aria-pressed="${i === 0}">${i + 1}. ${pick(name)}<small>${pick(sub)}</small></button>`).join("")}
            </div>
            <p class="toy-hint" data-stage-about></p>
            <div data-stage-view></div>
            <p><button type="button" data-next-stage></button></p>
            <div class="stat-row" data-stats></div>
            <p class="toy-hint">${L(
              "原始大小 = 16 个像素 × 8 比特；压缩后 = 所有码字的总长度；最大像素误差 = 解码结果与原像素相差最多的那一个（0 表示无损）。",
              "Raw size = 16 pixels × 8 bits. Compressed = total length of all codewords. Max pixel error = the largest gap between a decoded pixel and the original (0 means lossless).")}</p>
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
      const about = toy.querySelector("[data-stage-about]");
      const nextButton = toy.querySelector("[data-next-stage]");
      let stage = "image";

      const draw = () => {
        const step = Number(slider.value);
        const r = encode(step);
        const bound = Math.floor(step / 2);
        toy.querySelector("output").textContent = step + (step === 1 ? L("（无损）", " (lossless)") : L("（有损：误差 ≤ " + bound + "）", " (lossy: error ≤ " + bound + ")"));
        toy.querySelector("[data-quick-result]").textContent = L("→ " + r.bits + " 比特 · 最大误差 " + r.maxError, "→ " + r.bits + " bits · max error " + r.maxError);
        const isBig = v => Math.abs(v) > 15;
        const sizeClasses = values => values.map(v => isBig(v) ? "pp-big" : "pp-small");
        const sizeLegend = legend([
          ['<i style="background:#cfe8bb;border-color:#7fb35f"></i>', L("绿色 = 小残差（−15 到 15）：编码便宜", "green = small residual (−15 to 15): cheap to code")],
          ['<i style="background:#f7d3a6;border-color:#b0742f"></i>', L("橙色 = 大跳变：编码贵", "orange = big jump: expensive to code")],
        ]);
        const others = r.indices.filter(v => Math.abs(v) >= 4).length;
        toy.querySelectorAll("[data-stage]").forEach(button => {
          button.setAttribute("aria-pressed", String(button.dataset.stage === stage));
          button.classList.toggle("skipped", button.dataset.stage === "quantize" && step === 1);
        });
        const lengths = r.codes.map(code => code.length);
        const counts = new Map();
        r.indices.forEach(v => counts.set(v, (counts.get(v) ?? 0) + 1));
        const longest = r.indices.reduce((a, b) => expGolomb(b).length > expGolomb(a).length ? b : a);
        const views = {
          image: cells(row, { shade: grayShade, title: L("16 个 8 位像素（0–255）", "16 eight-bit pixels (0–255)") }) +
            "<p>" + L("未压缩时每个像素 8 比特，一共 16 × 8 = 128 比特。像素值分布很散，直接给它们编短码并不划算。",
              "Uncompressed, each pixel costs 8 bits: 16 × 8 = 128 bits in total. The values are spread out, so giving them short codes directly would not help.") + "</p>",
          predict: (step > 1 ? cells(row, { title: L("原始像素（仅供对照）", "Original pixels (for comparison only)") }).replace('class="cells"', 'class="cells pp-faint"') : "") +
            cells(r.predictions, { title: step === 1
              ? L("预测值 = 左边那个像素（第 1 个没有左邻居，用中灰 128）", "Prediction = the pixel to the left (the first has none, so it uses mid-gray 128)")
              : L("预测值 = 左边那个像素的<b>解码值</b>", "Prediction = the <b>decoded</b> value of the pixel to the left") }) +
            cells(r.residuals, { title: L("残差 = 像素 − 预测", "Residual = pixel − prediction"), classes: sizeClasses(r.residuals) }) +
            sizeLegend +
            barChart(r.residuals, { height: 120, title: L("残差", "Residuals"), highlight: new Set(r.residuals.map((v, i) => isBig(v) ? i : -1).filter(i => i >= 0)) }) +
            '<p class="toy-hint">' + L("柱状图：每根柱子是一个残差，横线是 0；柱子在横线下方表示负数。颜色和上面的格子一样：绿 = 小，橙 = 大。", "Bar chart: one bar per residual; the baseline is 0 and bars below it are negative. Colors match the boxes above: green = small, orange = big.") + "</p>" +
            "<p>" + L("大多数残差落在 0 附近。只有两处跳得很大：第 1 个像素没有左邻居，只能用中灰 128 去猜；第 9 个像素处是一条边。数据还是 16 个数，但“形状”变好了。",
              "Most residuals sit near 0. Two jump: the first pixel, which has no left neighbor and is predicted as mid-gray 128, and the edge at pixel 9. It is still 16 numbers, but their shape is now friendly.") + "</p>" +
            (step > 1 ? note("key", "<p>" + L(
              "为什么预测值和步长 1 时不一样？步长大于 1 时，解码器手里只有<b>解码后</b>的像素（有少许误差），没有原始像素。所以编码器也改用解码值来猜，两边才能猜得一模一样。因此这些预测值和残差会和步长 1 时略有不同，这是正常的。",
              "Why are the predictions different from step 1? With a step above 1 the decoder only has the <b>decoded</b> pixels (slightly off), not the originals. So the encoder guesses from the decoded values too, which keeps both sides making exactly the same guess. That is why these predictions and residuals differ a little from step 1. This is expected.") + "</p>") : ""),
          quantize: step === 1
            ? "<p>" + L("步长为 1：量化什么也不做，残差原样保留。这就是无损路径。把上面的步长调大试试。", "Step 1: quantization does nothing and residuals pass through unchanged. That is the lossless path. Try a bigger step above.") + "</p>" +
              cells(r.indices, { title: L("量化索引", "Quantization indices") })
            : cells(r.residuals, { title: L("残差（用已解码邻居计算）", "Residual (computed from the decoded neighbor)") }) +
              cells(r.indices, { title: L("量化索引 q = round(残差 / " + step + ")", "Quantization index q = round(residual / " + step + ")"), classes: r.indices.map(v => v === 0 ? "pp-small" : "") }) +
              legend([['<i style="background:#cfe8bb;border-color:#7fb35f"></i>', L("q = 0：只要 1 比特", "q = 0: costs just 1 bit")]]) +
              "<p>" + L("现在有 " + r.indices.filter(v => v === 0).length + " 个 0（共 16 个）。相近的残差被并到同一个整数，零变得更多。被并掉的差别就是丢掉的信息。",
                "Now " + r.indices.filter(v => v === 0).length + " of the 16 are 0. Nearby residuals collapse onto the same integer and zeros become more common. The differences that collapse are the information we throw away.") + "</p>",
          model: "<p>" + L(
              "这一步不改变数据，只决定“每个值配多长的" + term("codeword") + "”。这里用一套现成的规则：" + term("exp-golomb") + "。下表列出它给接近 0 的值的码字。",
              "This step does not change the data; it only decides how long each value's " + term("codeword") + " is. Here a ready-made rule does it: the " + term("exp-golomb") + ". The table lists its codewords for values near 0.") + "</p>" +
            table(
            [L("值 q", "Value q"), term("codeword", L("码字", "Codeword")), L("长度（比特）", "Length (bits)"), L("这套码假设它多常见（2^−长度）", "How often the code assumes it (2^−length)"), L("本行出现次数", "Times in this row")],
            [0, -1, 1, -2, 2, -3, 3].map(v => [v, "<code>" + expGolomb(v) + "</code>", expGolomb(v).length, "1/" + 2 ** expGolomb(v).length, counts.get(v) ?? 0])
              .concat([[L("其他（|q| ≥ 4）", "others (|q| ≥ 4)"), "…", L("7 位或更长", "7 or more"), L("更少见", "rarer"), others]]),
            { compact: true }) +
            "<p>" + L("最后一列加起来是 16。读法：1 比特的码等于假设这个值“一半时间都会出现”，3 比特 ≈ 8 次里出现 1 次。码越短，表示这套码认为这个值越常见。它的假设是“越接近 0 越可能”，而预测正是让这个假设成真的一步。",
              "The last column adds up to 16. How to read it: a 1-bit code is like assuming the value shows up half the time; 3 bits is about 1 time in 8. A shorter code means the code expects that value more often. Its built-in assumption is \"the closer to 0, the more likely\", and prediction is what makes it true.") + " " +
            L("本行最长码的值是 " + longest + "，要 " + expGolomb(longest).length + " 比特。" + (step === 1 ? "步长为 1 时 0 一次都没出现；把步长调大，看最后一列如何向 0 集中。" : "步长越大，最后一列越向 0 集中。"),
              "The value with the longest code in this row is " + longest + ", at " + expGolomb(longest).length + " bits. " + (step === 1 ? "At step 1 the value 0 never appears; raise the step and watch the last column pile up at 0." : "The bigger the step, the more the last column piles up at 0.")) + "</p>",
          code: cells(r.indices, { title: step === 1 ? L("每个残差及其码长", "Each residual and its code length") : L("每个量化索引 q 及其码长", "Each quantization index q and its code length"), labels: lengths.map(n => n + "b") }) +
            legend([["<small>7b</small>", L("格子下方 = 这个值的码长（比特）", "under each box = that value's code length in bits")]]) +
            '<p class="readout" style="word-break:break-all"><b>' + r.codes.map(c => '<span class="pp-code">' + c + "</span>").join("·<wbr>") + "</b></p>" +
            "<p>" + L("把码字首尾相连就是码流（这里用 · 分隔便于阅读）。码长加起来是 " + r.bits + " 比特，就是底部的“压缩后”。",
              "Concatenating the codewords gives the bitstream (dots added for readability). The lengths add up to " + r.bits + " bits: the Compressed number at the bottom.") + "</p>",
          decode: cells(row, { shade: grayShade, title: L("原始像素（对照）", "Original row (for comparison)") }) +
            cells(r.decoded, { shade: grayShade, title: L("解码结果", "Decoded row") }) +
            cells(row.map((x, i) => r.decoded[i] - x), { title: L("误差 = 解码 − 原值", "Error = decoded − original"), classes: row.map((x, i) => r.decoded[i] === x ? "pp-small" : "bad") }) +
            legend([['<i style="background:#cfe8bb;border-color:#7fb35f"></i>', L("与原值完全相同", "exactly the original")], ['<i style="background:#fff;border:2px solid #b0742f"></i>', L("有偏差", "off by a little")]]) +
            "<p>" + (r.maxError === 0
              ? L("每个像素都和原值一样：无损。", "Every pixel matches the original: lossless.")
              : L("最大误差 " + r.maxError + "，永远不会超过步长的一半（向下取整）= " + bound + "，因为取整让每个像素离原值最多半个步长。所以这种有损设置带着保证：步长决定误差上限。这种“有上限的有损”就叫" + term("near-lossless") + "。",
                "Max error is " + r.maxError + ", and it can never be more than half the step, rounded down (= " + bound + "), because rounding keeps every pixel within half a step of the original. So this lossy setting comes with a guarantee: the step sets the error bound. Lossy-with-a-bound is what " + term("near-lossless") + " means.")) + "</p>",
        };
        const at = stages.findIndex(([key]) => key === stage);
        about.innerHTML = "<b>" + L("第 " + (at + 1) + "/6 步 · " + pick(stages[at][1]) + "：", "Stage " + (at + 1) + " of 6 · " + pick(stages[at][1]) + ": ") + "</b>" + pick(stages[at][3]);
        view.innerHTML = views[stage];
        const next = stages[(at + 1) % stages.length];
        nextButton.textContent = at === stages.length - 1 ? L("⟲ 回到第 1 步", "⟲ Back to stage 1") : L("下一步：", "Next stage: ") + pick(next[1]) + " →";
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
      nextButton.addEventListener("click", () => {
        stage = stages[(stages.findIndex(([key]) => key === stage) + 1) % stages.length][0];
        draw();
      });
      slider.addEventListener("input", draw);
      // Try 4's "Do it for me": set step 8 and open the Decode stage in one go.
      toy.querySelector("[data-demo-decode8]").addEventListener("click", () => {
        slider.value = "8";
        stage = "decode";
        draw();
      });
      // After "Do it for me", keep the answer hidden so the learner looks first, and flash what changed.
      toy.addEventListener("click", event => {
        const button = event.target.closest(".do-it");
        if (!button) return;
        setTimeout(() => {
          button.closest("li")?.querySelector(".guide-see")?.removeAttribute("open");
          const changed = button.dataset.setTarget === "[data-step-size]" ? [toy.querySelector("[data-quick-result]"), toy.querySelector("[data-stats]")] : [view];
          changed.forEach(el => { el.classList.remove("pp-flash"); void el.offsetWidth; el.classList.add("pp-flash"); setTimeout(() => el.classList.remove("pp-flash"), 1500); });
          changed[0].scrollIntoView({ block: "nearest", behavior: "smooth" });
        }, 0);
      });
      draw();
    },
  });
})();
