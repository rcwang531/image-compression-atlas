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
    tldr: [
      "有损压缩通常只控制平均误差，所以仍然可能有少数像素错得很厉害，这在医学或科学图像里往往不能接受。近无损编码换了一种承诺：任何一个像素的误差都不超过你选定的上限 δ。它先像无损编码那样用邻居预测每个像素，再把差值按 2δ+1 的步长取整。每一档正好包含 2δ+1 个相邻的整数，解码器取中间那个，所以误差永远不会超过 δ；δ = 0 时不做任何取整，就是无损。有一个陷阱：编码器必须用解码器将会得到的、取整之后的像素来预测，而不是用原始像素，否则小误差会一个像素接一个像素地累积。作为回报，每个像素最多大约能省 log₂(2δ+1) 比特，δ = 1 时约为 1.6 比特。",
      "Lossy codecs usually control only the average error, so a few pixels may still be badly wrong, which is often unacceptable in medical or scientific images. Near-lossless coding makes a different promise: no pixel will be off by more than a limit you choose, called δ. It first predicts each pixel from its neighbors, as a lossless codec does, and then rounds the difference in steps of 2δ+1. Each step covers exactly 2δ+1 neighboring whole numbers and the decoder takes the middle one, so it can never be off by more than δ; with δ = 0 nothing is rounded, and the result is lossless. There is one trap. The encoder must predict from the rounded pixels the decoder will have, not from the original ones, or small errors pile up from pixel to pixel. In return, each pixel can cost up to about log₂(2δ+1) fewer bits, which is about 1.6 bits when δ = 1.",
    ],
    needs: ["quantization", "prediction"],
    milestones: ["jpeg-ls", "yea", "mentzer", "bai", "szops", "hzccl"],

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
            classes: [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map(e => (e % 5 === 0 ? "ref " : "") + (Math.abs(e) <= 2 ? "zero" : "")),
          })}
          ${legend([
            ['<i style="background:#fff;border:2px solid #5a6db0"></i>', L("格子中心：解码器实际用的值", "bin center: the value the decoder actually uses")],
            ["#edf6e5", L("q = 0 这一格：−2…2 都被当成 0，误差最多 2", "the q = 0 bin: −2…2 are all sent as 0, so the error is at most 2")],
          ])}
          ${note("warn", "<p>" + L(
            `陷阱在预测上。如果编码器用<b>原始</b>左邻居做预测，而解码器只有<b>重建</b>的左邻居，两边的预测就不一样了。每一步的量化误差会一个个叠加起来，这叫${term("drift")}。解决办法是${term("closed-loop")}：编码器自己也先重建，再用重建值预测。另一种办法是先把所有像素取整，再对取整后的值做无损预测，SZOps 和 hZCCL 就是这样：编码器手里的值本来就和解码器一样。`,
            `The trap is in prediction. If the encoder predicts from the <b>original</b> left neighbor while the decoder only has the <b>reconstructed</b> one, their predictions differ. Each step's quantization error then piles onto the previous ones: this is ${term("drift")}. The fix is ${term("closed-loop")}: the encoder reconstructs each pixel itself and predicts from that. Another way is to round all pixels first and then predict the rounded values losslessly, as SZOps and hZCCL do: the encoder then already holds the same values as the decoder.`) + "</p>")}`,

        play: `
          <div class="toy" data-near-toy>
            <h3>${L("开环与闭环", "Open loop versus closed loop")}</h3>
            ${guide({
              shows: L(
                "我们要求每个像素的误差不超过 δ。这里用同一个近无损编码器压一行 16 个像素，只换一件事：编码器拿什么来做预测。错的做法（开环）会让误差越积越大，对的做法（闭环）把误差一直关在 ±δ 以内。",
                "We ask that no pixel be off by more than δ. The same near-lossless coder compresses one row of 16 pixels; only one thing changes: what the encoder predicts from. The wrong way (open loop) lets the error pile up; the right way (closed loop) keeps every error inside ±δ."),
              tries: [
                { do: L("先看默认状态：δ = 2，开环。看“误差”那一行和下面的柱子。", "Start with the default: δ = 2, open loop. Look at the “Error” row and the bars below it."),
                  see: L("误差一路往上爬：−2, 0, 2, 3, 5 … 25。16 个像素里 13 个标了橙框、柱子也变成橙红色（超出 ±2），最大误差 25，远超你要求的 2。原因：每步真实只涨 +3 或 +4，可解码器每次都加 +5，多出来的部分没人纠正。",
                    "The error keeps climbing: −2, 0, 2, 3, 5 … 25. 13 of the 16 pixels get an orange outline and an orange-red bar (outside ±2) and the max error is 25, far above the 2 you asked for. Why: the true rise is only +3 or +4 per pixel, but the decoder adds +5 every time and nobody corrects the extra.") },
                { do: L("点“闭环”按钮。", "Click the “Closed loop” button."),
                  see: L("误差只在 −2 到 2 之间来回跳，没有橙框（0 / 16），最大误差 2。q 那一行不再全是 1，偶尔出现 0：那就是编码器发现解码器“跑快了”，让它停一步。代价是 q 的熵从 0.34 升到 1.20 比特/像素。",
                    "The error now bounces between −2 and 2, no orange outlines (0 / 16), max error 2. The q row is no longer all 1s: an occasional 0 appears whenever the encoder sees the decoder has got ahead and tells it to hold still. The price: entropy of q rises from 0.34 to 1.20 bits/pixel."),
                  set: { target: '[data-loop="closed"]', value: "click" } },
                { do: L("保持闭环，把 δ 拖到 6。", "Stay in closed loop and drag δ to 6."),
                  see: L("步长变成 13，大多数 q 变成 0：解码器先原地不动，落后够多了再一下跳 13。误差最大 6，仍然没有一个超出 ±6；熵降到 1.01。注意它并不比无损（δ = 0 也是 1.01）更省：这一行太平滑了，连无损都很便宜。δ 省比特的效果要在有噪声的图上才明显，见下面第二个玩具。",
                    "The step becomes 13 and most q become 0: the decoder stands still, then jumps 13 once it has fallen far enough behind. The max error is 6 and still no pixel is outside ±6; entropy drops to 1.01. Note that this is no cheaper than lossless (δ = 0 is also 1.01): this row is so smooth that even lossless is cheap. The savings from δ show up on noisier pictures; see the second toy."),
                  set: { target: "[data-delta]", value: "6" } },
                { do: L("把 δ 拖到 0。", "Drag δ to 0."),
                  see: L("步长 1，q 就是每步真实的涨幅（3 或 4），误差全为 0：这就是无损。此时开环和闭环完全一样，因为没有取整误差可以累积。",
                    "Step 1: q is just the true rise at each pixel (3 or 4) and every error is 0. This is lossless. Open and closed loop are now identical, because there is no rounding error to pile up."),
                  set: { target: "[data-delta]", value: "0" } },
              ],
              reassure: L("不用核对每个数字。只看两样东西：“误差”那一行有没有橙框，有没有橙红色的柱子越过虚线。",
                "You don't need to check every number. Watch two things: are there orange outlines in the “Error” row, and do any orange-red bars cross the dashed lines?"),
            })}
            <p class="toy-hint">${L(
              "一行平滑渐变，每步大约 +3 或 +4。从上往下读：原始像素 → 编码器发出的 q → 解码器重建 x̂（= 上一个 x̂ + q × 步长）→ 误差。第一个像素没有左邻居，两边都从猜 128 开始，所以第一个 q 是一个较大的负数。",
              "A smooth ramp that rises by about 3 or 4 per pixel. Read top to bottom: original pixels → the q the encoder sends → the decoder's rebuild x̂ (= previous x̂ + q × step) → the error. The first pixel has no left neighbor, so both sides start from a guess of 128; that is why the first q is a large negative number.")}</p>
            <div class="toy-row">
              <label><span>${L("允许误差 δ", "Allowed error δ")} <output></output></span><input type="range" min="0" max="6" value="2" data-delta></label>
              <div class="seg" role="group" aria-label="${L("预测方式", "Prediction mode")}">
                <button type="button" data-loop="open" aria-pressed="true">${L("开环（陷阱）：用原值预测", "Open loop (the trap): predict from original")}</button>
                <button type="button" data-loop="closed" aria-pressed="false">${L("闭环（正解）：用重建值预测", "Closed loop (the fix): predict from reconstruction")}</button>
              </div>
            </div>
            <div class="stat-row" data-near-stats></div>
            <p class="explain" data-near-explain></p>
            ${legend([
              ['<i style="background:#fff;border:2px solid #b0742f"></i>', L("橙框（误差那一行）：误差超出 ±δ（违反保证）", "orange outline (Error row): error outside ±δ (guarantee broken)")],
              ["#d0602a", L("橙红色柱子：误差超出 ±δ；灰色柱子：在 ±δ 以内，没问题", "orange-red bar: error outside ±δ; gray bar: inside ±δ, fine")],
              ["#edf6e5", L("浅绿：q = 0 或误差 = 0", "pale green: q = 0 or error = 0")],
              ['<i style="background:none;border:0;border-top:2px dashed #b0742f;height:0;width:18px;border-radius:0"></i>', L("柱状图虚线：+δ 和 −δ；柱子越过虚线就是超标", "dashed lines in the chart: +δ and −δ; a bar past them is too far off")],
            ])}
            <div data-near-view></div>
          </div>
          <div class="toy">
            <h3>${L("两阶段：有损底图 + 量化残差", "Two stages: lossy base plus quantized residual")}</h3>
            ${guide({
              shows: L(
                "四张 8×8 小图，从左到右：原图 → 模糊的底图（每个 2×2 方块取平均）→ 要额外发送的修正量（量化残差）→ 最终结果 = 底图 + 修正。滑块 δ 决定修正可以有多粗糙。",
                "Four 8×8 tiles, left to right: the original → a blurry base (each 2×2 square averaged) → the correction that is also sent (quantized residual) → the final result = base + correction. The δ slider sets how rough the correction may be."),
              tries: [
                { do: L("先看默认状态：δ = 0，“斜边”图块。", "Start with the default: δ = 0, the “Diagonal edge” block."),
                  see: L("底图在斜边处糊了，所以第三张修正图沿着斜边很亮（要修很多），其他地方也带着红绿色：64 个修正没有一个是 0。最终结果和原图一模一样：下方写着“实测最大误差 0 ≤ 0”。",
                    "The base is smeared along the edge, so the correction tile is bright along the edge (big fixes) and tinted red or green everywhere else: none of the 64 corrections is 0. The result matches the original exactly: the line below says “Measured max error 0 ≤ 0”.") },
                { do: L("把 δ 拖到 6。", "Drag δ to 6."),
                  see: L("修正图大部分变黑：64 个修正里有 52 个被取整成 0，几乎不花比特，只剩斜边附近还要修。结果看起来仍和原图一样，下方显示“实测最大误差 6 ≤ 6”，保证仍然成立。再往右拖到 12 也几乎不变（还是 52 个 0）：剩下的斜边修正量比步长还大，取整不成 0。",
                    "Most of the correction tile turns dark: 52 of the 64 corrections round to 0 and cost almost nothing; only pixels near the edge still need fixing. The result still looks like the original, and the line reads “Measured max error 6 ≤ 6”: the guarantee holds. Dragging on to 12 changes little (still 52 zeros): the remaining edge corrections are bigger than the step, so they never round to 0."),
                  set: { target: "[data-near-lab] input[type=range]", value: "6" } },
                { do: L("保持 δ = 6，把图块换成“渐变”。", "Keep δ = 6 and switch the block to “Gradient”."),
                  see: L("渐变很平滑，底图本身只差几个灰度（最多 14），所以修正图有一半是黑的（32 / 64 个修正为 0），实测最大误差只有 4，比允许的 6 还小。",
                    "The gradient is smooth, so the base alone is only a few gray levels off (at most 14). Half of the correction tile is dark (32 of 64 corrections are 0), and the measured max error is only 4, below the allowed 6."),
                  set: { target: "[data-near-lab] [data-sample]", value: "gradient" } },
                { do: L("还是“渐变”，把 δ 拖到最大 25。", "Still on “Gradient”, drag δ to its maximum, 25."),
                  see: L("修正图全黑（64 / 64 个修正为 0）：第二阶段什么都不用发，结果就是底图，实测最大误差 14 ≤ 25。底图越好，残差就越便宜。",
                    "The correction tile is completely dark (64 of 64 corrections are 0): the second stage sends nothing, the result is just the base, and the measured max error is 14 ≤ 25. A better base makes the residual cheaper."),
                  set: { target: "[data-near-lab] input[type=range]", value: "25" } },
                { do: L("换成“细纹”图块，再随意拖动 δ。", "Switch to “Fine texture” and drag δ around."),
                  see: L("无论 δ 多大，“为 0 的修正量”一直是 0 / 64，修正图始终是一片红绿：2×2 平均把细纹整个抹掉了，底图处处差很多（最多 55），每个像素都还得修。对比“渐变”：底图太差，第二阶段就很贵。误差仍然 ≤ δ。",
                    "Whatever δ you pick, “Corrections that are 0” stays at 0 / 64 and the correction tile stays red and green: the 2×2 average wipes out the fine pattern, so the base is far off everywhere (up to 55) and every pixel still needs a correction. Compare with Gradient: a poor base makes the second stage expensive. The error still stays ≤ δ."),
                  set: { target: "[data-near-lab] [data-sample]", value: "texture" } },
              ],
              reassure: L("不用理解底图怎么算。只看第三张图有多少是黑的（黑 = 不用发），以及下方的“≤”是否成立。",
                "You don't need to know how the base is made. Just watch how much of the third tile is dark (dark = nothing to send) and check that the “≤” below holds."),
            })}
            <p class="toy-hint">${L(
              `${term("two-stage-coding")}是保证 δ 的另一种办法：先发一张粗糙的底图，再发一个取整到 2δ+1 倍数的修正量。`,
              `${term("two-stage-coding", "Two-stage coding")} is another way to get the same guarantee: send a rough picture first, then a correction rounded to a multiple of 2δ+1.`)}</p>
            <div data-near-lab></div>
            ${legend([
              ["rgb(24,41,45)", L("修正图里的纯深色：修正正好 = 0，不用发", "plain dark in the correction tile: correction exactly 0, nothing to send")],
              ["rgb(150,200,90)", L("任何绿色：原图比底图亮，要往上修（越亮修得越多）", "any green: original brighter than base, fix upward (brighter = bigger fix)")],
              ["rgb(225,110,95)", L("任何红色：原图比底图暗，要往下修", "any red: original darker than base, fix downward")],
            ])}
            <p class="explain" data-near-lab-explain aria-live="polite"></p>
          </div>`,

        build: `
          <p>${L(
            "下面是 JPEG-LS（一种无损/近无损图像标准）近无损模式的核心循环（这里只用左邻居预测，JPEG-LS 实际用左、上、左上三个邻居，还有上下文修正和游程模式）。关键在第 5 行和第 8 行：预测来自重建值，编码器算出的 x̂ 与解码器完全一致。",
            "Here is the core loop of the near-lossless mode of JPEG-LS (a lossless and near-lossless image standard) (simplified to a left-neighbor prediction; JPEG-LS really uses the left, upper, and upper-left neighbors, plus context correction and a run mode). The key lines are 5 and 8: prediction uses reconstructed values, and the encoder's x̂ is exactly what the decoder will compute.")}</p>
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
          L("预测必须用解码器也会得到的值（闭环，或先整体取整），否则误差会漂移、累积。", "Predict from values the decoder will also have (closed loop, or round everything first), or errors drift and accumulate."),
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
          chartWithBand(r.errors, delta);
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        toy.querySelector("[data-near-stats]").innerHTML =
          stat(L("最大 |误差|", "Max |error|"), r.maxError) +
          stat(L("超出 ±δ 的像素", "Pixels outside ±δ"), bad + " / " + row.length) +
          stat(L("发送 q 每像素要的比特（" + term("entropy", "熵") + "，越小越省）", "Bits per pixel to send q (" + term("entropy", "entropy") + "; lower = cheaper)"), entropyOf(r.indices).toFixed(2));
        const other = encode(delta, !closed);
        const [openH, closedH] = (closed ? [other, r] : [r, other]).map(x => entropyOf(x.indices).toFixed(2));
        // What the decoder adds per pixel after the first (q × step), versus the true rise of +3 or +4.
        const adds = [...new Set(r.indices.slice(1).map(q => q * (2 * delta + 1)))].sort((a, b) => a - b).map(v => (v > 0 ? "+" : "") + v).join(L(" 或 ", " or "));
        toy.querySelector("[data-near-explain]").innerHTML = delta === 0
          ? L("δ = 0：步长为 1，q 就是真实的涨幅，误差全为 0，两种模式完全一样，这就是无损。把 δ 调大试试。",
            "δ = 0: the step is 1, q is just the true rise, every error is 0, and both modes are identical. This is lossless. Try a larger δ.")
          : closed
            ? L("闭环：编码器拿解码器手里的 x̂ 来预测，所以每次解码器跑快或落后，这个差距都会算进下一个残差里被拉回来。误差在 ±" + delta + " 之间来回跳，从不越界。熵是 " + closedH + " 比特/像素，比开环的 " + openH + " 高，这是守住保证的代价。别指望这里的熵随 δ 平稳下降：这一行太平滑（每步只涨 3～4），连无损都很便宜。δ 省比特的效果要在有噪声的图上才明显，见下面第二个玩具。",
              "Closed loop: the encoder predicts from the decoder's own x̂, so whenever the decoder gets ahead or falls behind, that gap is folded into the next residual and pulled back. The error bounces around inside ±" + delta + " and never leaves it. Entropy is " + closedH + " bits/pixel versus " + openH + " for open loop: more, and that is the price of the guarantee. Don't expect the entropy to drop smoothly as δ grows here: this row is so smooth (steps of 3–4) that even lossless is cheap. The savings from δ show up on noisier pictures; see the second toy.")
            : L("开环：真实像素每步涨 +3 或 +4，但解码器每步加的是 q × 步长 = " + adds + "。差出来的部分没人纠正，一步步累积，误差最大到 " + r.maxError + "，超出了 δ = " + delta + "。熵（" + openH + "）看着更省，但结果违反了保证，这些比特省了也没用。点“闭环”对比。",
              "Open loop: the true pixels rise by +3 or +4 each step, but the decoder adds q × step = " + adds + " each step. Nobody corrects the difference, so it piles up and the error reaches " + r.maxError + ", beyond δ = " + delta + ". The entropy (" + openH + ") looks cheaper, but the result breaks the guarantee, so those savings are worthless. Click “Closed loop” to compare.");
      };

      // Error bars with dashed lines at +δ and −δ, so "outside the band" is visible at a glance.
      const chartWithBand = (errors, delta) => {
        const height = 120, min = Math.min(-delta - 1, ...errors), max = Math.max(delta + 1, ...errors);
        const top = 16, bottom = 8 + (min < 0 ? 14 : 0);
        const y = v => (top + (max - v) / (max - min) * (height - top - bottom)).toFixed(1);
        const line = v => '<line x1="6" x2="414" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#b0742f" stroke-width="1.5" stroke-dasharray="5 4"/>';
        let bar = 0;
        // One neutral color inside the band, orange-red (like the cell outline) outside it.
        const svg = barChart(errors, { height, min, max, title: L("每个像素的误差", "Error per pixel") })
          .replace(/<rect class="bar-mark/g, match => '<rect style="fill:' + (Math.abs(errors[bar++]) > delta ? "#d0602a" : "#a3aca8") + '" ' + match.slice(6));
        return '<span class="cells-title">' + L("每个像素的误差（柱子），虚线 = ±δ，橙红 = 超标", "Error per pixel (bars); dashed lines = ±δ; orange-red = too far off") + "</span>" +
          svg.replace("</svg>", (delta > 0 ? line(delta) + line(-delta) : line(0)) + "</svg>");
      };

      toy.querySelector(".seg").addEventListener("click", event => {
        const button = event.target.closest("[data-loop]");
        if (!button) return;
        closed = button.dataset.loop === "closed";
        draw();
      });
      slider.addEventListener("input", draw);
      draw();
      const lab = root.querySelector("[data-near-lab]");
      siteLab(lab, "residual");
      const labExplain = root.querySelector("[data-near-lab-explain]");
      const zerosAt = (pixels, d) => residualBlock(pixels, d).residual.flat().filter(v => v === 0).length;
      // Runs after the lab's own redraw: repaint the correction tile so that exact 0 is plain dark
      // and even a ±1 correction is clearly green or red, then explain what changed.
      const explainLab = () => {
        const kind = lab.querySelector("[data-sample]").value;
        const delta = Number(lab.querySelector("input[type=range]").value);
        const pixels = sampleBlock(kind);
        const { base, residual, decoded } = residualBlock(pixels, delta);
        const canvas = lab.querySelectorAll("canvas")[2];
        const context = canvas && canvas.getContext("2d");
        if (context) {
          const frame = context.createImageData(canvas.width, canvas.height);
          residual.flat().forEach((v, i) => {
            const dark = [24, 41, 45];
            const tint = v < 0 ? [239, 149, 137] : [211, 239, 168];
            const t = v === 0 ? 0 : 0.5 + 0.5 * Math.min(1, Math.log1p(Math.abs(v)) / 5);
            frame.data.set([...dark.map((c, k) => Math.round(c + t * (tint[k] - c))), 255], i * 4);
          });
          context.putImageData(frame, 0, 0);
        }
        const flatOriginal = pixels.flat();
        const zeros = residual.flat().filter(v => v === 0).length;
        const error = Math.max(...decoded.flat().map((v, i) => Math.abs(v - flatOriginal[i])));
        const baseError = Math.max(...base.flat().map((v, i) => Math.abs(v - flatOriginal[i])));
        const step = 2 * delta + 1;
        let text;
        if (delta === 0) {
          text = L("δ = 0：修正量原样发送（步长 1），重建和原图完全一样。没有节省：" + zeros + " / 64 个修正量是 0，修正图里每个带红绿色的格子都要发送。把 δ 往右拖试试。",
            "δ = 0: corrections are sent exactly (step 1), so the result equals the original. No savings: " + zeros + " of 64 corrections are 0, and every red or green cell in the correction tile has to be sent. Try dragging δ to the right.");
        } else if (zeros === 0) {
          text = L("δ = " + delta + "：没有一个修正量变成 0。底图的每个像素都偏得比取整步长 " + step + " 的一半（" + step / 2 + "）还多（最多差 " + baseError + "），没有一个能取整成 0，所以每个像素都还得修。底图差，第二阶段就贵。保证仍然成立：实测最大误差 " + error + " ≤ " + delta + "。",
            "δ = " + delta + ": none of the corrections became 0. Every pixel of the base is off by at least half the rounding step " + step + " (" + step / 2 + "; up to " + baseError + "), so nothing rounds to 0 and every pixel still needs a correction. A poor base makes the second stage expensive. The guarantee still holds: measured max error " + error + " ≤ " + delta + ".");
        } else if (zeros === 64) {
          text = L("δ = " + delta + "：64 个修正量全是 0，第二阶段什么都不用发，结果就是底图本身。底图最多差 " + baseError + "，已经在 ±" + delta + " 以内，所以实测最大误差 " + error + " ≤ " + delta + "。",
            "δ = " + delta + ": all 64 corrections are 0, so the second stage sends nothing and the result is just the base. The base is off by at most " + baseError + ", already inside ±" + delta + ", so the measured max error is " + error + " ≤ " + delta + ".");
        } else {
          const same = zerosAt(pixels, delta - 1) === zeros;
          text = L("δ = " + delta + "：每个修正量取整到 " + step + " 的倍数，所以最多偏 " + delta + "。" + zeros + " / 64 个修正量变成 0（修正图里的纯深色格子），发送它们几乎不花比特。实测最大误差 " + error + " ≤ " + delta + "，保证成立。" +
              (same ? "和 δ = " + (delta - 1) + " 时一样多：剩下的修正量比这个步长还大，取整不成 0，所以把 δ 加大这一格没有多省比特。" : ""),
            "δ = " + delta + ": each correction is rounded to a multiple of " + step + ", so it is off by at most " + delta + ". " + zeros + " of 64 corrections became 0 (the plain dark cells in the correction tile) and cost almost nothing to send. Measured max error " + error + " ≤ " + delta + ": the guarantee holds." +
              (same ? " That is the same count as at δ = " + (delta - 1) + ": the corrections that are left are bigger than this step can absorb, so raising δ by this one notch saved no extra bits." : ""));
        }
        labExplain.textContent = text;
      };
      lab.addEventListener("input", explainLab);
      lab.addEventListener("change", explainLab);
      explainLab();
    },
  });
})();
