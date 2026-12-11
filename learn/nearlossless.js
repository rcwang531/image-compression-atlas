"use strict";

defineTerms({
  "linf-error": {
    zh: ["最大误差（L∞ 误差）", "所有像素里误差绝对值的最大者 max |x − x̂|。近无损压缩保证它不超过 δ。"],
    en: ["Maximum error (L∞ error)", "The largest absolute error over all pixels, max |x − x̂|. Near-lossless coding guarantees it stays within δ.", "maximum error (L∞)"],
  },
  "closed-loop": {
    zh: ["闭环预测", "编码器用“解码器将会重建出的值”而不是原始值来做下一次预测，使两边的预测完全相同。"],
    en: ["Closed-loop prediction", "The encoder predicts from the values the decoder will reconstruct, not from the originals, so both sides make identical predictions."],
  },
  drift: {
    zh: ["漂移", "编码器和解码器的预测不一致时，每一步的小误差会叠加起来，越走越远。"],
    en: ["Drift", "When encoder and decoder predict from different values, each step's small error adds onto the last and the reconstruction wanders further and further off."],
  },
  "two-stage-coding": {
    zh: ["两阶段编码", "先发一张有损的底图，再发“原图 − 底图”的残差（无损或按 δ 量化），两段码流合起来满足精度要求。"],
    en: ["Two-stage coding", "First send a lossy base image, then send the residual (original − base), losslessly or quantized to δ; together the two streams meet the accuracy target."],
  },
});

(() => {
  // A smooth ramp, like a patch of sky: most steps are +3 or +4.
  const row = [60, 63, 66, 70, 73, 76, 79, 83, 86, 89, 92, 96, 99, 102, 105, 108];
  const clamp = v => Math.max(0, Math.min(255, v));
  const quantize = (e, delta) => Math.sign(e) * Math.floor((Math.abs(e) + delta) / (2 * delta + 1));

  function encode(delta, closed) {
    const step = 2 * delta + 1;
    const indices = [], decoded = [];
    let decodedPrev = 128, originalPrev = 128;
    for (const x of row) {
      // Closed loop predicts from what the decoder has; open loop from the original neighbor.
      const prediction = closed ? decodedPrev : originalPrev;
      const q = quantize(x - prediction, delta);
      const value = clamp(decodedPrev + q * step); // the decoder always adds to ITS previous value
      indices.push(q);
      decoded.push(value);
      decodedPrev = value;
      originalPrev = x;
    }
    const errors = decoded.map((v, i) => v - row[i]);
    return { indices, decoded, errors, maxError: Math.max(...errors.map(Math.abs)) };
  }

  registerModule({
    id: "nearlossless",
    part: "lossy",
    order: 4,
    track: "residual",
    title: ["近无损：给每个像素的误差设上限", "Near-lossless: a bound on every pixel's error"],
    summary: [
      "用步长 2δ+1 量化预测残差，并从重建值出发预测，就能保证每个像素的误差都不超过 δ。",
      "Quantize prediction residuals with step 2δ+1 and predict from reconstructed values, and every pixel's error is guaranteed to stay within δ.",
    ],
    needs: ["quantization", "prediction"],
    milestones: ["jpeg-ls", "yea", "mentzer", "bai"],

    render() {
      return {
        idea: `
          <p>${L(
            `普通有损压缩通常控制${term("mse")}，那是一个<b>平均值</b>：大部分像素很准，少数像素可以错得很离谱。医学、遥感、科学数据往往不能接受这一点。${term("near-lossless")}要的是${term("linf-error")}的保证：<span class="math">|x − x̂| ≤ δ</span> 对<b>每一个</b>像素成立。`,
            `Ordinary lossy coding usually controls the ${term("mse")}, which is an <b>average</b>: most pixels can be very accurate while a few are badly wrong. Medical, remote-sensing, and scientific images often cannot accept that. ${term("near-lossless", "Near-lossless")} coding instead guarantees the ${term("linf-error")}: <span class="math">|x − x̂| ≤ δ</span> for <b>every</b> pixel.`)}</p>
          <p>${L(
            `做法很简单：先预测像素，再对整数${term("residual")}（真实值 − 预测值）用${term("step-size", "步长")} <span class="math">2δ+1</span> 量化。每个量化格子正好装下 2δ+1 个相邻整数，只传格子编号 q，解码器取格子中心。中心离格子里任何整数都不超过 δ（见下图，δ = 2）。δ = 0 时步长为 1，退化成无损。`,
            `The recipe is simple: predict each pixel, then quantize the integer ${term("residual")} (actual − predicted) with ${term("step-size", "step")} <span class="math">2δ+1</span>. Each bin holds exactly 2δ+1 consecutive integers; only the bin number q is sent, and the decoder uses the bin's center. The center is at most δ away from any integer in its bin (see below, δ = 2). With δ = 0 the step is 1 and the coder becomes lossless.`)}</p>
          ${cells([-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7], {
            title: L("残差 e（δ = 2，步长 5）：每 5 个整数一格，框出的是格子中心 q·5", "Residual e (δ = 2, step 5): five integers per bin; the outlined cell is the center q·5"),
            labels: [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map(e => "q=" + Math.sign(e) * Math.floor((Math.abs(e) + 2) / 5)),
            classes: [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map(e => e % 5 === 0 ? "ref" : Math.abs(e) <= 2 ? "zero" : ""),
          })}
          ${note("warn", "<p>" + L(
            `陷阱在预测上。如果编码器用<b>原始</b>左邻居做预测，而解码器只有<b>重建</b>的左邻居，两边的预测就不一样了。每一步的量化误差会一个个叠加起来，这叫${term("drift")}。解决办法是${term("closed-loop")}：编码器自己也先重建，再用重建值预测。`,
            `The trap is in prediction. If the encoder predicts from the <b>original</b> left neighbor while the decoder only has the <b>reconstructed</b> one, their predictions differ. Each step's quantization error then piles onto the previous ones: this is ${term("drift")}. The fix is ${term("closed-loop")}: the encoder reconstructs each pixel itself and predicts from that.`) + "</p>")}`,

        play: `
          <div class="toy" data-near-toy>
            <h3>${L("开环与闭环", "Open loop versus closed loop")}</h3>
            <p class="toy-hint">${L(
              "一行平滑渐变，每步大约 +3 或 +4。调大 δ，再在两种预测方式之间切换。超出 δ 的误差会标成橙色。",
              "A smooth ramp that rises by about 3 or 4 per pixel. Raise δ, then switch between the two ways of predicting. Errors beyond δ are flagged in orange.")}</p>
            <div class="toy-row">
              <label><span>${L("允许误差 δ", "Allowed error δ")} <output></output></span><input type="range" min="0" max="6" value="2" data-delta></label>
              <div class="seg" role="group" aria-label="${L("预测方式", "Prediction mode")}">
                <button type="button" data-loop="closed" aria-pressed="false">${L("闭环：用重建值预测", "Closed loop: predict from reconstruction")}</button>
                <button type="button" data-loop="open" aria-pressed="true">${L("开环：用原值预测", "Open loop: predict from original")}</button>
              </div>
            </div>
            <div data-near-view></div>
            <div class="stat-row" data-near-stats></div>
            <p class="explain" data-near-explain></p>
          </div>
          <div class="toy">
            <h3>${L("两阶段：有损底图 + 量化残差", "Two stages: lossy base plus quantized residual")}</h3>
            <p class="toy-hint">${L(
              `${term("two-stage-coding")}是另一种保证 δ 的方式：先用任意有损编码器（比如${term("wavelet", "小波")}编码器或神经网络）发一张底图，再把“原图 − 底图”的残差按 2δ+1 量化后发出去。底图越好，残差越小越便宜；Yea 与 Pearlman、Bai 等人研究的正是两段码率怎样分配。下面用 2×2 平均当底图。`,
              `${term("two-stage-coding")} is another route to the δ guarantee: send a base image with any lossy coder (for example a ${term("wavelet", "wavelet")} coder or a neural network), then send the residual original − base, quantized with step 2δ+1. A better base makes the residual smaller and cheaper; Yea and Pearlman, and Bai et al., study how to split the bits between the two. Here the base is a 2×2 average.`)}</p>
            <div data-near-lab></div>
          </div>`,

        build: `
          <p>${L(
            "下面是 JPEG-LS（一种无损/近无损图像标准）近无损模式的核心循环（这里只用左邻居预测，JPEG-LS 实际用左、上、左上三个邻居）。关键在第 5 行和第 8 行：预测来自重建值，编码器算出的 x̂ 与解码器完全一致。",
            "Here is the core loop of the near-lossless mode of JPEG-LS (a lossless and near-lossless image standard) (simplified to a left-neighbor prediction; JPEG-LS really uses the left, upper, and upper-left neighbors). The key lines are 5 and 8: prediction uses reconstructed values, and the encoder's x̂ is exactly what the decoder will compute.")}</p>
          ${pseudo([
            "function ENCODE_NEAR_LOSSLESS(pixels, δ):",
            "  step ← 2δ + 1",
            "  x̂_prev ← 128                           // the decoder's last reconstructed pixel",
            "  for each x in pixels:",
            "    pred ← x̂_prev                        // from the RECONSTRUCTION, not x_prev",
            "    e ← x − pred",
            "    q ← sign(e) · floor((|e| + δ) / step) // nearest bin: |e − q·step| ≤ δ",
            "    x̂ ← clamp(pred + q · step, 0, 255)   // what the decoder will compute",
            "    emit ENTROPY_CODE(q)",
            "    x̂_prev ← x̂",
          ])}
          ${note("math", "<p>" + L(
            "为什么误差 ≤ δ？设 e = q·(2δ+1) + r，量化选的是让余数 r 落在 [−δ, δ] 的 q，于是 x − x̂ = e − q·(2δ+1) = r。截断到 [0, 255] 只会把 x̂ 拉向 x，不会变差。",
            "Why is the error ≤ δ? Write e = q·(2δ+1) + r. The quantizer picks the q that leaves the remainder r in [−δ, δ], so x − x̂ = e − q·(2δ+1) = r. Clamping to [0, 255] only pulls x̂ toward x, never away.") + "</p>")}
          <p>${L(
            `代价是什么？量化索引 q 的取值范围大约缩小到原来的 1/(2δ+1)，所以当残差分布很宽时，每像素大约省下 log₂(2δ+1) 比特：δ=1 约省 1.6 比特，δ=2 约省 2.3 比特。上面的玩具里残差本来就只有 3、4 左右，没什么可省，所以它的${term("entropy")}不会照这个公式下降。`,
            `What does it buy? The indices q span roughly 1/(2δ+1) of the original range, so when residuals are spread widely you save about log₂(2δ+1) bits per pixel: about 1.6 bits for δ=1, about 2.3 bits for δ=2. In the toy above the residuals are already tiny (about 3 or 4), so there is little to save and its ${term("entropy")} does not follow this rule.`)}</p>`,

        remember: [
          L("近无损控制的是每个像素的最大误差，而不是平均误差。", "Near-lossless controls the worst pixel's error, not the average error."),
          L("步长 2δ+1 的整数量化保证 |误差| ≤ δ；δ = 0 就是无损。", "Integer quantization with step 2δ+1 guarantees |error| ≤ δ; δ = 0 is lossless."),
          L("预测必须用重建值（闭环），否则误差会漂移、累积。", "Predict from reconstructed values (closed loop), or errors drift and accumulate."),
        ],

        check: [
          {
            q: L("δ = 2 时，保证 |误差| ≤ 2 的<b>最大</b>整数量化步长是多少？", "With δ = 2, what is the <b>largest</b> integer quantization step that still guarantees |error| ≤ 2?"),
            options: ["4", "5", "6"],
            answer: 1,
            why: L("步长 2δ+1 = 5：每个格子装 5 个相邻整数，中心离两端各 2。步长 6 会让某些整数离中心 3；步长 4 也满足上限，但格子更多，浪费比特。",
              "Step 2δ+1 = 5: each bin holds 5 consecutive integers and its center is 2 from either end. Step 6 leaves some integer 3 away from its bin's center; step 4 also meets the bound but uses more bins, which wastes bits."),
          },
          {
            q: L("开环模式下，误差为什么会越来越大？", "In open loop, why does the error keep growing?"),
            options: [
              L("因为步长太大", "Because the step is too large"),
              L("因为解码器把量化残差加到自己的重建值上，而编码器的残差是按原值算的，每步的取整误差都被保留下来", "Because the decoder adds each quantized residual to its own reconstruction, while the encoder computed residuals from the originals, so every step's rounding error is kept"),
              L("因为熵编码器丢了比特", "Because the entropy coder drops bits"),
            ],
            answer: 1,
            why: L("开环时每个像素的重建误差 = 到它为止所有取整误差之和。闭环让编码器每一步都把之前的误差算进残差里，从而抵消。",
              "In open loop, each reconstructed pixel's error is the sum of all rounding errors up to and including that pixel. In closed loop the encoder folds the accumulated error into the next residual, which cancels it."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-near-toy]");
      const slider = toy.querySelector("[data-delta]");
      let closed = false;

      const draw = () => {
        const delta = Number(slider.value);
        const r = encode(delta, closed);
        toy.querySelector("output").textContent = delta + L("（步长 ", " (step ") + (2 * delta + 1) + L("）", ")");
        toy.querySelectorAll("[data-loop]").forEach(button =>
          button.setAttribute("aria-pressed", String((button.dataset.loop === "closed") === closed)));
        const bad = r.errors.filter(e => Math.abs(e) > delta).length;
        toy.querySelector("[data-near-view]").innerHTML =
          cells(row, { shade: grayShade, title: L("原始像素 x", "Original pixels x") }) +
          cells(r.indices, { title: L("发送的量化索引 q", "Quantization indices q that are sent"), classes: r.indices.map(q => q === 0 ? "zero" : "") }) +
          cells(r.decoded, { shade: grayShade, title: L("解码器重建 x̂", "Decoder's reconstruction x̂") }) +
          cells(r.errors, { title: L("误差 x̂ − x", "Error x̂ − x"), classes: r.errors.map(e => Math.abs(e) > delta ? "bad" : e === 0 ? "zero" : "") }) +
          barChart(r.errors, { height: 120, min: Math.min(-delta - 1, ...r.errors), max: Math.max(delta + 1, ...r.errors), highlight: new Set(r.errors.map((e, i) => Math.abs(e) > delta ? i : -1)), title: L("每个像素的误差", "Error per pixel") });
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        toy.querySelector("[data-near-stats]").innerHTML =
          stat(L("最大 |误差|", "Max |error|"), r.maxError) +
          stat(L("超出 δ 的像素", "Pixels beyond δ"), bad + " / " + row.length) +
          stat(L("索引 q 的熵（比特/像素）", "Entropy of q (bits/pixel)"), entropyOf(r.indices).toFixed(2));
        toy.querySelector("[data-near-explain]").innerHTML = delta === 0
          ? L("δ = 0：步长为 1，量化不做任何事，两种模式都精确无损。把 δ 调大试试。", "δ = 0: the step is 1, quantization does nothing, and both modes are exactly lossless. Try a larger δ.")
          : closed
            ? L("闭环：每一步的残差都相对重建值来算，之前的误差被下一步自动修正，误差始终在 ±" + delta + " 以内。",
              "Closed loop: each residual is measured from the reconstruction, so the next step corrects any earlier error and the error stays within ±" + delta + ".")
            : L("开环：编码器按原值算残差，解码器却加在自己的重建值上。看误差条：每一步的取整误差都累积下来，最大误差达到 " + r.maxError + "，远超 δ = " + delta + "。",
              "Open loop: the encoder measures residuals from the originals, but the decoder adds them to its own reconstruction. Watch the error bars: every rounding error accumulates, reaching " + r.maxError + ", far beyond δ = " + delta + ".");
      };

      toy.querySelector(".seg").addEventListener("click", event => {
        const button = event.target.closest("[data-loop]");
        if (!button) return;
        closed = button.dataset.loop === "closed";
        draw();
      });
      slider.addEventListener("input", draw);
      draw();
      siteLab(root.querySelector("[data-near-lab]"), "residual");
    },
  });
})();
