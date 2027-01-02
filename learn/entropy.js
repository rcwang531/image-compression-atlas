"use strict";

defineTerms({
  probability: {
    zh: ["概率", "某件事发生的可能性，取 0 到 1 之间。在压缩里通常就是“这个值在数据中出现的比例”。"],
    en: ["Probability", "How likely something is, a number between 0 and 1. In compression it is usually the fraction of the data where a value occurs."],
  },
  distribution: {
    zh: ["概率分布", "给每个可能的符号分配一个概率，所有概率加起来等于 1。"],
    en: ["Probability distribution", "An assignment of a probability to every possible symbol, with all probabilities adding up to 1."],
  },
  histogram: {
    zh: ["直方图", "统计每个值出现了多少次的柱状图。除以总数就得到经验概率分布。"],
    en: ["Histogram", "A bar chart of how many times each value occurs. Dividing by the total gives the empirical probability distribution."],
  },
  "information-content": {
    zh: ["信息量（自信息）", "一个概率为 p 的事件发生时带来的“意外程度”：−log₂ p 比特。越罕见，信息量越大。"],
    en: ["Information content", "How surprising an event with probability p is: −log₂ p bits. The rarer the event, the more information it carries."],
  },
  entropy: {
    zh: ["熵", "平均信息量 H = Σ p·(−log₂ p)。它是任何无损编码在该分布下的平均码长下界，单位是比特/符号。"],
    en: ["Entropy", "The average information content, H = Σ p·(−log₂ p). It is the lower bound on the average code length of any lossless code for that distribution, in bits per symbol."],
  },
  "fixed-length-code": {
    zh: ["定长码", "每个符号都用同样多的比特，例如 8 位像素直接存 8 比特。K 种符号需要 ⌈log₂ K⌉ 比特。"],
    en: ["Fixed-length code", "A code that spends the same number of bits on every symbol, like storing an 8-bit pixel in 8 bits. K symbols need ⌈log₂ K⌉ bits each."],
  },
  "cross-entropy": {
    zh: ["交叉熵", "数据服从分布 p，却用模型 q 来编码时的平均码长：Σ p·(−log₂ q)。它总是 ≥ 熵，多出来的部分是模型不准的代价。"],
    en: ["Cross-entropy", "The average code length when data follows p but you code it with model q: Σ p·(−log₂ q). It is never below the entropy; the excess is the price of a wrong model."],
  },
  "source-coding-theorem": {
    zh: ["信源编码定理", "Shannon 1948 年证明：无损压缩的平均码长不能低于熵，而且可以任意接近熵。"],
    en: ["Source coding theorem", "Shannon's 1948 result: the average length of a lossless code cannot go below the entropy, and it can get arbitrarily close to it.", "source coding theorem"],
  },
  "kl-divergence": {
    zh: ["KL 散度", "用错误的模型 q 编码服从 p 的数据时，平均每个符号多花的比特数：交叉熵 − 熵。它总是 ≥ 0，只有 q = p 时等于 0。"],
    en: ["KL divergence", "The extra bits per symbol you pay when you code data from p with a wrong model q: cross-entropy minus entropy. It is never negative, and it is 0 only when q = p.", "KL divergence"],
  },
});

(() => {
  const presets = [
    ["aaaaaaab", ["几乎全是 a", "Almost all a"]],
    ["abcdefgh", ["8 个都不同", "All 8 different"]],
    ["52 55 61 66 70 61 64 73 63 66 69 71 70 62 64 72", ["原始像素", "Raw pixels"]],
    ["0 0 1 0 -1 0 0 2 0 -1 1 0 0 0 -2 0", ["典型预测残差", "Typical residuals"]],
  ];

  // Which way the text is read: "auto" uses words when it contains spaces or commas.
  const wordsMode = (text, mode) => mode === "words" || (mode === "auto" && /[\s,]/.test(text.trim()));
  const tokenize = (text, mode) => !text.trim() ? []
    : wordsMode(text, mode) ? text.trim().split(/[\s,]+/).filter(Boolean) : [...text];
  // Make spaces visible in bar labels and the table.
  const show = s => s === " " ? "␣" : esc(s);

  function binaryCurve(p) {
    const width = 420, height = 205, left = 36, right = 10, top = 12, bottom = 44;
    const x = v => left + v * (width - left - right);
    const y = v => top + (1 - v) * (height - top - bottom);
    const h = q => q <= 0 || q >= 1 ? 0 : -q * Math.log2(q) - (1 - q) * Math.log2(1 - q);
    let path = "";
    for (let i = 0; i <= 100; i++) path += (i ? "L" : "M") + x(i / 100).toFixed(1) + " " + y(h(i / 100)).toFixed(1);
    const big = ' style="font-size:15px"';
    const grid = [0, 0.5, 1].map(v => '<line class="grid" x1="' + left + '" x2="' + (width - right) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>' +
      '<text class="muted"' + big + ' x="' + (left - 6) + '" y="' + (y(v) + 5) + '" text-anchor="end">' + v + "</text>").join("");
    const ticks = [0, 0.5, 1].map(v => '<text class="muted"' + big + ' x="' + x(v) + '" y="' + (height - 24) + '" text-anchor="middle">' + v + "</text>").join("");
    return '<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="H(p)">' + grid + ticks +
      '<path class="curve" d="' + path + '"/>' +
      '<line class="axis" x1="' + x(p) + '" x2="' + x(p) + '" y1="' + y(0) + '" y2="' + y(h(p)) + '" stroke-dasharray="3 3"/>' +
      '<circle class="dot-mark" r="6" cx="' + x(p) + '" cy="' + y(h(p)) + '"/>' +
      '<text class="muted"' + big + ' x="' + (width - right) + '" y="' + (height - 4) + '" text-anchor="end">' + L("P(0)：0 出现的概率", "P(0): chance of a 0") + "</text>" +
      '<text class="muted"' + big + ' x="' + (left + 4) + '" y="' + (top + 2) + '" dominant-baseline="hanging">' + L("H（比特）", "H (bits)") + "</text></svg>";
  }

  registerModule({
    id: "entropy",
    part: "foundations",
    order: 2,
    track: "entropy",
    title: ["信息与熵", "Information and entropy"],
    summary: [
      "越罕见的事越“意外”，要花越多比特。熵是平均意外程度，也是无损压缩的极限。",
      "Rare events are surprising and cost more bits. Entropy is the average surprise, and it is the limit of lossless compression.",
    ],
    tldr: [
      "一件事越不可能发生，它发生时带来的信息就越多。一个公平的“是/否”回答是 1 比特；从 8 个同样可能的结果里确定一个，需要 3 个这样的回答，因为每问一次，可能性就减半。一般来说，概率为 p 的结果要花 log₂(1/p) 比特，所以几乎肯定的事几乎不花比特。把这个代价对所有结果取平均，就是熵；Shannon 证明了，任何无损编码的平均长度都不可能低于它。不过这个下限取决于你怎么看数据：“ababab…”如果只数字母个数，每个字母要 1 比特；一旦知道 a 后面总是 b，就几乎不花比特。所以想压得更小只有两条路：找到更好的模型，让熵变低；或者用更好的编码器，让实际长度更接近熵。模型如果不准，多付的比特正好等于它偏离真实情况的程度。",
      "The less likely something is, the more information you gain when it happens. The answer to a fair yes/no question is 1 bit, and picking one of 8 equally likely outcomes takes 3 such answers, because each one halves the possibilities. In general an outcome with probability p costs log₂(1/p) bits, so things that are nearly certain cost almost nothing. Averaging this cost over all outcomes gives the entropy, and Shannon proved that no lossless code can use fewer bits than that on average. The limit depends on how you look at the data, though: “ababab…” costs 1 bit per letter if you only count letters, but almost nothing once you know that b always follows a. So there are two ways to compress better: find a better model, which lowers the entropy, or use a better coder, which gets closer to it. If the model is wrong, the extra bits you pay measure exactly how wrong it is.",
    ],
    needs: ["pipeline"],
    milestones: ["shannon", "korner-marton"],

    render() {
      return {
        idea: `
          <p>${L(
            `玩一个“猜数”游戏：我心里想 8 个等可能的数之一，你只能问是/否问题。每次问“在前一半吗？”能排除一半，所以需要 3 个问题。一个是/否答案就是 1 ${term("bit")}，而 3 = log₂ 8。`,
            `Play a guessing game: I pick one of 8 equally likely numbers, and you may only ask yes/no questions. "Is it in the first half?" rules out half each time, so you need 3 questions. One yes/no answer is one ${term("bit")}, and 3 = log₂ 8.`)}</p>
          <p>${L(
            `如果结果不等可能呢？一个${term("probability")}为 p 的结果，相当于“1/p 个等可能选项之一”，所以它的${term("information-content")}是`,
            `What if the outcomes are not equally likely? An outcome with ${term("probability")} p is like "one out of 1/p equally likely options", so its ${term("information-content")} is`)}</p>
          <span class="math-block">I(x) = log₂(1/p) = −log₂ p ${L("比特", "bits")}</span>
          <p>${L(
            "p = 1/2 → 1 比特；p = 1/8 → 3 比特；p = 0.99 → 0.014 比特。几乎肯定发生的事几乎不带信息。用对数是因为独立事件的概率相乘，而比特应该相加。",
            "p = 1/2 → 1 bit; p = 1/8 → 3 bits; p = 0.99 → 0.014 bits. Something almost certain carries almost no information. We use a logarithm because probabilities of independent events multiply, while bits should add.")}</p>
          <p>${L(
            `${term("entropy")}就是按${term("distribution")}取平均的信息量：`,
            `${term("entropy", "Entropy")} is the information content averaged over the ${term("distribution")}:`)}</p>
          <span class="math-block">H = Σ<sub>x</sub> p(x) · (−log₂ p(x))</span>
          ${note("key", "<p>" + L(
            `Shannon 的${term("source-coding-theorem")}说：任何${term("lossless", "无损")}编码的平均码长都 ≥ H，而且可以无限接近 H。所以熵是“这批数据在这个${term("probability-model", "模型")}下最少要花多少比特”。压缩器的全部努力，要么是降低 H（更好的${term("prediction")}和模型），要么是让实际码长更接近 H（更好的${term("entropy-coding", "熵编码器")}）。`,
            `Shannon's ${term("source-coding-theorem")} says no ${term("lossless", "lossless")} code can average fewer than H bits per ${term("symbol")}, and you can get arbitrarily close to H. So entropy is the minimum cost of the data under a given ${term("probability-model", "model")}. Every trick in a ${term("codec")} either lowers H (better ${term("prediction")} and modeling) or brings the actual code length closer to H (a better ${term("entropy-coding", "entropy coder")}).`) + "</p>")}
          ${note("warn", "<p>" + L(
            `熵属于<b>模型</b>，不属于数据本身。只数${term("histogram")}的话，“ababab…”每个符号 1 比特；但如果模型知道“a 后面总是 b”，它就几乎是 0 比特。预测、${term("transform", "变换")}和${term("context-model")}之所以有用，就是因为它们换了一个看数据的方式，让熵变小。`,
            `Entropy belongs to a <b>model</b>, not to the data alone. Counting a ${term("histogram")}, "ababab…" costs 1 bit per symbol; a model that knows "b always follows a" makes it nearly 0 bits. Prediction, ${term("transform", "transforms")}, and ${term("context-model")} help precisely because they change how the data is viewed, so that the entropy goes down.`) + "</p>")}`,

        play: `
          <div class="toy" data-binary-toy>
            <h3>${L("玩具 1：只有两种符号", "Toy 1: only two symbols")}</h3>
            ${guide({
              shows: L(`一串数据里只有 0 和 1。滑块设定 0 出现的${term("probability")}。看看：常见的符号便宜，罕见的符号贵，而平均下来（熵）每个符号要花多少比特。`,
                `A stream contains only 0s and 1s. The slider sets the ${term("probability")} that a symbol is 0. Watch how the common symbol is cheap, the rare one is expensive, and what that averages out to per symbol (the entropy).`),
              tries: [
                { do: L("把 P(0) 拖到 0.50", "Drag P(0) to 0.50"), set: { target: "input[type=range]", value: "50" },
                  see: L("0 和 1 各花 1 比特，平均 1.000 比特：三根柱子都正好碰到 1 比特的虚线，圆点在曲线最高点。两者一样常见，没法“押宝”，所以省不了任何比特。",
                    "A 0 and a 1 each cost 1 bit and the average is 1.000 bit: all three bars touch the dashed 1-bit line, and the dot sits at the very top of the curve. Both are equally common, so there is nothing to bet on and no bits to save.") },
                { do: L("把 P(0) 拖到 0.95", "Drag P(0) to 0.95"), set: { target: "input[type=range]", value: "95" },
                  see: L("0 只花 0.07 比特，罕见的 1 要 4.32 比特；但 1 很少出现，平均（绿色柱子）只有 0.286 比特，远低于 1 比特的虚线，省了约 71%。",
                    "A 0 costs only 0.07 bits and the rare 1 costs 4.32 bits, but the 1 hardly ever happens, so the average (green bar) is just 0.286 bits, far below the dashed 1-bit line: about 71% less.") },
                { do: L("再拖到 0.05", "Now drag it to 0.05"), set: { target: "input[type=range]", value: "5" },
                  see: L("熵还是 0.286，只是 0 和 1 的角色对调了。曲线左右对称：重要的是分布有多“偏”，而不是偏向哪个符号。",
                    "The entropy is 0.286 again; 0 and 1 just swapped roles. The curve is symmetric: what matters is how lopsided the odds are, not which symbol is favored.") },
                { do: L("把滑块拖到最右边（0.99）", "Drag the slider all the way to the right (0.99)"), set: { target: "input[type=range]", value: "99" },
                  see: L("几乎全是 0：平均只要 0.081 比特，接近 0。如果 P(0) 正好是 1，就是 0 比特：结果已经确定，没有什么需要告诉对方。",
                    "Almost always 0: the average is just 0.081 bits, nearly zero. At exactly P(0) = 1 it would be 0 bits, because the outcome is certain and there is nothing to tell.") },
              ],
              reassure: L("不用记公式。只要记住：越可预测，平均花的比特越少。", "No need to memorize the formula. Just notice: the more predictable the data, the fewer bits on average."),
            })}
            <div class="toy-row"><label><span>${L("0 出现的概率", "Chance of a 0")} P(0) = <output></output></span><input type="range" min="1" max="99" value="80"></label></div>
            <div class="two-col">
              <div><div data-curve></div>${legend([
                ['<i style="background:var(--green);height:3px;border:0"></i>', L("曲线：每个 P(0) 对应的熵", "curve: the entropy for every P(0)")],
                ['<i style="background:var(--green);border-radius:50%"></i>', L("圆点：你当前的设定", "dot: your current setting")],
              ])}</div>
              <div><div data-bars></div>${legend([
                ["#7fa894", L("出现 0 或 1 时各花的比特", "bits spent when a 0 or a 1 occurs")],
                ["var(--green)", L("平均（熵 H）", "the average (entropy H)")],
                ['<i style="background:none;border:0;border-top:2px dashed var(--ink);height:0;align-self:center"></i>', L("虚线：定长码，每个符号 1 比特", "dashed line: a fixed-length code, 1 bit per symbol")],
              ])}
              <p class="toy-hint" style="margin-top:6px">${L(
                "“0.07 比特”这种不到 1 比特的数是<b>很多符号的平均</b>：一个好的编码器可以把大约 100 个很常见的 0 一起装进约 7 比特。后面的算术编码会讲怎么做到；下一章的 Huffman 编码如果逐个符号编码，每个符号至少要 1 比特。",
                "How can one symbol cost less than 1 bit? It is an <b>average over many symbols</b>: a good coder can pack about 100 very common 0s into about 7 bits together. The arithmetic coding module shows how; Huffman coding (next module), used one symbol at a time, needs at least 1 bit each.")}</p></div>
            </div>
            <p class="readout" data-binary-readout></p>
          </div>
          <div class="toy" data-string-toy>
            <h3>${L("玩具 2：一段数据的熵", "Toy 2: the entropy of some data")}</h3>
            ${guide({
              shows: L(`统计一段数据里每个符号出现几次，算出它的熵：理想的${term("lossless", "无损")}编码平均每个符号最少要几比特。重点对比熵和${term("fixed-length-code")}。`,
                `Count how often each symbol appears in some data and compute its entropy: the fewest bits per symbol an ideal ${term("lossless", "lossless")} coder could use. The point is to compare the entropy with a ${term("fixed-length-code")}.`),
              tries: [
                { do: L("点“8 个都不同”", 'Click "All 8 different"'), set: { target: ".seg button:nth-child(2)", value: "click" },
                  see: L("一开始的“几乎全是 a”只有一根高柱子，熵 0.544 比特，比定长码的 1 比特省一半左右。现在 8 根柱子一样高，熵 = 3.000 = 定长码的 3 比特：每个符号一样常见时，没有任何可省的。",
                    "The starting example \"Almost all a\" had one tall bar and an entropy of 0.544 bits, about half of the 1-bit fixed-length code. Now all 8 bars are the same height and the entropy 3.000 equals the 3-bit fixed-length code: when every symbol is equally common, there is nothing to save.") },
                { do: L("点“原始像素”", 'Click "Raw pixels"'), set: { target: ".seg button:nth-child(3)", value: "click" },
                  see: L("16 个像素有 12 种不同的值，柱子又矮又平，熵 3.500 比特，只比定长码的 4 比特省约 13%。这里的“定长码”是刚好够区分出现过的 12 种值的位数（4 比特）；真实的 8 位像素会用 8 比特。",
                    "16 pixels take 12 different values, so the bars are low and flat: entropy 3.500 bits, only about 13% below the 4-bit fixed-length code. Fixed-length here means just enough bits to tell the 12 values that appear apart (4 bits); a real 8-bit pixel would use 8.") },
                { do: L("再点“典型预测残差”", 'Now click "Typical residuals"'), set: { target: ".seg button:nth-child(4)", value: "click" },
                  see: L(`0 的柱子独高（16 个里有 10 个），熵降到 1.674 比特，约为原始像素的一半。这就是图像压缩先做${term("prediction")}的原因：用左边的像素去猜当前像素，只存“猜错了多少”（残差），而残差大多是 0 或很小的数。（这两组是各自典型的独立例子，不是同一行像素。）`,
                    `The bar for 0 towers over the rest (10 of 16), and the entropy drops to 1.674 bits, about half that of the raw pixels. That is why image codecs ${term("prediction", "predict")} first: guess each pixel from its neighbour and store only the miss (the residual), which is usually 0 or tiny. (The two are separate examples, each typical of its kind, not the same row of pixels.)`) },
                { do: L("在框里输入 mississippi", "Type mississippi in the box"), set: { target: "[data-text]", value: "mississippi" },
                  see: L("i 和 s 各 4 次，熵 1.823 比特（定长码要 2 比特才能区分 4 种字母）。没有空格时，每个字符算一个符号。",
                    "i and s appear 4 times each: entropy 1.823 bits (a fixed-length code needs 2 bits to tell the 4 letters apart). Without spaces, each character is one symbol.") },
                { do: L("输入 ababababab", "Type ababababab"), set: { target: "[data-text]", value: "ababababab" },
                  see: L("熵是 1.000 比特，因为这个玩具只<b>数次数</b>，从不看顺序：a 和 b 各占一半。如果模型知道“a 后面总是 b”，几乎不用花比特（见上面“直觉”一节的提醒框）。熵取决于你用什么模型看数据。",
                    "The entropy is 1.000 bit, because this toy only <b>counts</b>; it never looks at the order, and a and b are half each. A model that knows \"b always follows a\" would need almost 0 bits (see the warning box in the Intuition section above). Entropy depends on the model you use."), },
              ],
              reassure: L("表格是给想看细节的人的；不想看也没关系，只要比较熵和定长码这两个数。框里可以随便输入：有空格或逗号时按“词”（例如数字）统计，否则按字符统计；框下方会写明当前方式，也可以手动切换。",
                "The table is for anyone who wants the details. It is fine to skip it and just compare two numbers: entropy versus fixed-length code. You can type anything: with spaces or commas each word (such as a number) is a symbol, otherwise each character is; the line under the box says which, and you can switch it."),
            })}
            <div class="toy-row">
              <label>${L("数据", "Data")}<input type="text" data-text value="${presets[0][0]}" spellcheck="false"></label>
              <label>${L("怎么数", "Count")}<select data-count-mode>
                <option value="auto">${L("自动", "automatic")}</option>
                <option value="chars">${L("每个字符", "each character")}</option>
                <option value="words">${L("空格/逗号分隔的词", "words split by spaces/commas")}</option>
              </select></label>
              <div class="seg" role="group" aria-label="${L("预设", "Presets")}">${presets.map(([text, name]) =>
                `<button type="button" data-preset="${text}">${pick(name)}</button>`).join("")}</div>
            </div>
            <p class="toy-hint" data-mode></p>
            <div data-histogram></div>
            <div data-table></div>
            <div class="stat-row" data-string-stats></div>
            <p class="readout" data-string-readout></p>
          </div>`,

        build: `
          <p>${L(
            "计算经验熵只需要一个计数表。注意它只看每个值出现的频率，不看顺序。",
            "Computing the empirical entropy only needs a table of counts. Note that it looks at how often each value occurs, never at the order.")}</p>
          ${pseudo([
            "function ENTROPY(data):",
            "  count ← empty map                // value → how many times seen",
            "  for each x in data:",
            "    count[x] ← count[x] + 1",
            "  H ← 0",
            "  for each value v in count:",
            "    p ← count[v] / length(data)    // empirical probability",
            "    H ← H + p · (−log2 p)          // weight the surprise by how often it happens",
            "  return H                         // bits per symbol",
          ])}
          <p>${L(
            `如果编码时用的模型 q 与数据真实的分布 p 不同，平均码长就变成${term("cross-entropy")}：`,
            `If the coder uses a model q that differs from the true distribution p, the average code length becomes the ${term("cross-entropy")}:`)}</p>
          <span class="math-block">H(p, q) = Σ p(x) · (−log₂ q(x)) ≥ H(p)</span>
          ${note("example", "<p>" + L(
            "真实分布 P(0)=0.9, P(1)=0.1，熵 0.47 比特。若模型误以为两者各占一半，每个符号都要付 1 比特：多付了 0.53 比特。这个“多付”的量叫" + term("kl-divergence") + "。（还没接触过学习型压缩可以跳过这句：）学习型压缩器的训练损失里，“码率”那一项正是这个交叉熵，所以它直接等于（估计的）文件大小。",
            "True distribution P(0)=0.9, P(1)=0.1 has entropy 0.47 bits. A model that wrongly assumes 50/50 pays 1 bit per symbol: 0.53 bits too many. That excess is called the " + term("kl-divergence") + ". (You can skip this last sentence if you have not met learned codecs yet.) In learned codecs, the rate term of the training loss is exactly this cross-entropy, so it directly equals the (estimated) file size.") + "</p>")}`,

        remember: [
          L("信息量 = −log₂ p：越罕见越贵。", "Information content = −log₂ p: the rarer, the more expensive."),
          L("熵是平均信息量，也是无损压缩的平均码长下界。", "Entropy is the average information content and the lower bound on the average length of any lossless code."),
          L("熵取决于模型。更好的预测或上下文会让熵变小，这是压缩真正的来源。", "Entropy depends on the model. Better prediction or context lowers it, and that is where compression really comes from."),
          L("用错模型的代价可以精确计算：交叉熵 − 熵。", "The cost of a wrong model is exact: cross-entropy minus entropy."),
        ],

        check: [
          {
            q: L("一个符号的概率是 1/4，理想情况下要花几比特？", "A symbol has probability 1/4. How many bits does it ideally cost?"),
            options: ["0.25", "2", "4"],
            answer: 1,
            why: L("−log₂(1/4) = 2。相当于从 4 个等可能选项里选一个。", "−log₂(1/4) = 2, like picking one of 4 equally likely options."),
          },
          {
            q: L("对 16 个原始像素和它们的预测残差分别算直方图熵。哪个通常更低？", "Compute the histogram entropy of 16 raw pixels and of their prediction residuals. Which is usually lower?"),
            options: [L("原始像素", "Raw pixels"), L("预测残差", "Prediction residuals"), L("一样，因为预测可逆", "The same, because prediction is reversible")],
            answer: 1,
            why: L("预测可逆，所以不丢信息；但残差集中在 0 附近，直方图更“尖”，逐符号熵更低。在玩具 2 里对比“原始像素”和“典型预测残差”两个预设即可看到（它们是独立的例子，但各自很典型）。", "Prediction is reversible, so nothing is lost, but residuals cluster near 0, giving a peakier histogram and a lower per-symbol entropy. Compare the Raw pixels and Typical residuals presets in Toy 2 (separate examples, but each typical of its kind)."),
          },
        ],
      };
    },

    mount(root) {
      // Dashed reference at 1 bit in the bar chart (same scale as barChart: height 160, pad 16 top / 22 bottom).
      // It is drawn under the bars so their value labels stay readable; its label sits in the right margin.
      const withOneBitLine = (svg, max) => {
        const y = (16 + (max - 1) / max * (160 - 16 - 22)).toFixed(1);
        return svg.replace('viewBox="0 0 300 160"', 'viewBox="0 0 378 160"')
          .replace(/(<svg[^>]*>)/, '$1<line x1="6" x2="294" y1="' + y + '" y2="' + y + '" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/>')
          .replace("</svg>", '<text class="muted" x="300" y="' + (Number(y) - 3) + '">' + L("定长码", "fixed-length") + "</text>" +
            '<text class="muted" x="300" y="' + (Number(y) + 11) + '">' + L("= 1 比特", "code: 1 bit") + "</text></svg>");
      };
      const binary = root.querySelector("[data-binary-toy]");
      const range = binary.querySelector("input");
      const drawBinary = () => {
        const p = Number(range.value) / 100;
        const i0 = -Math.log2(p), i1 = -Math.log2(1 - p);
        const h = p * i0 + (1 - p) * i1;
        binary.querySelector("output").textContent = p.toFixed(2);
        binary.querySelector("[data-curve]").innerHTML = binaryCurve(p);
        // Scale to the tallest bar (at least 1.5 bits, so the 1-bit line always shows) to avoid empty space.
        const barMax = Math.max(1.5, i0, i1);
        binary.querySelector("[data-bars]").innerHTML = withOneBitLine(barChart([i0, i1, h], {
          labels: [L("出现 0 时", "if 0"), L("出现 1 时", "if 1"), L("平均 H", "average H")],
          max: barMax, height: 160, width: 300, highlight: 2, format: v => v === h ? v.toFixed(3) : v.toFixed(2),
        }), barMax);
        const saving = Math.round((1 - h) * 100);
        let text;
        if (Math.abs(p - 0.5) < 0.005) {
          text = L(
            `0 和 1 一样常见，各花 <b>1.00</b> 比特，平均 <b>1.000</b> 比特/符号。这是曲线的最高点：结果完全无法预测，和${term("fixed-length-code")}的 1 比特一样，一点也省不了。`,
            `0 and 1 are equally common, so each costs <b>1.00</b> bit and the average is <b>1.000</b> bit per symbol. This is the top of the curve: the outcome is completely unpredictable, so you cannot beat the 1 bit of a ${term("fixed-length-code")}.`);
        } else {
          const common = p > 0.5 ? "0" : "1", rare = p > 0.5 ? "1" : "0";
          const cheap = Math.min(i0, i1), dear = Math.max(i0, i1), rareShare = Math.round(Math.min(p, 1 - p) * 100);
          text = L(
            `常见的 ${common} 只花 <b>${cheap.toFixed(2)}</b> 比特，罕见的 ${rare} 要花 <b>${dear.toFixed(2)}</b> 比特，但 ${rare} 只占 ${rareShare}%。平均下来每个符号 <b>${h.toFixed(3)}</b> 比特，比${term("fixed-length-code")}的 1 比特少约 <b>${saving}%</b>。`,
            `The common ${common} costs only <b>${cheap.toFixed(2)}</b> bits and the rare ${rare} costs <b>${dear.toFixed(2)}</b> bits, but ${rare} is only ${rareShare}% of the data. On average that is <b>${h.toFixed(3)}</b> bits per symbol, about <b>${saving}%</b> less than the 1 bit of a ${term("fixed-length-code")}.`);
        }
        binary.querySelector("[data-binary-readout]").innerHTML = text;
      };
      range.addEventListener("input", drawBinary);
      drawBinary();

      const box = root.querySelector("[data-string-toy]");
      const input = box.querySelector("[data-text]");
      const modeSelect = box.querySelector("[data-count-mode]");
      const plural = (k, one, many) => k === 1 ? one : many;
      const drawString = () => {
        const mode = modeSelect.value;
        const data = tokenize(input.value, mode);
        box.querySelectorAll("[data-preset]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.preset === input.value)));
        const words = wordsMode(input.value, mode);
        const n0 = data.length;
        const modeLine = box.querySelector("[data-mode]");
        // Make the "words" reading stand out, so a sentence that becomes 2 symbols is not a surprise.
        const letterWords = data.length && words && mode === "auto" && /\p{L}/u.test(input.value);
        modeLine.style.cssText = letterWords ? "background:#fff4d6;padding:4px 8px;border-radius:6px;color:var(--ink)" : "";
        modeLine.innerHTML = !data.length
          ? L("框是空的：输入一些字符，或点一个预设。", "The box is empty: type something or click a preset.")
          : words
            ? L(`按空格/逗号分隔的<b>词</b>统计：共 ${n0} 个符号（例如 “1, 2, 3” 是 3 个数）。` + (letterWords ? "想按单个字母统计？把上面的“怎么数”改成“每个字符”。" : ""),
              `Reading <b>words</b> split by spaces or commas as symbols: ${n0} ${plural(n0, "symbol", "symbols")} (e.g. "1, 2, 3" is 3 numbers).` + (letterWords ? ' Want single letters instead? Set "Count" above to "each character".' : ""))
            : L(`按<b>单个字符</b>统计：共 ${n0} 个符号${mode === "chars" ? "（空格显示为 ␣）" : "（要按数字或单词统计，用空格或逗号隔开）"}。`,
              `Reading <b>each character</b> as a symbol: ${n0} ${plural(n0, "symbol", "symbols")}.` + (mode === "chars" ? " (Spaces show as ␣.)" : " (To count numbers or words, separate them with spaces or commas.)"));
        if (!data.length) {
          box.querySelector("[data-histogram]").innerHTML = box.querySelector("[data-table]").innerHTML =
            box.querySelector("[data-string-stats]").innerHTML = box.querySelector("[data-string-readout]").innerHTML = "";
          return;
        }
        const map = counts(data);
        const entries = [...map.entries()].sort((a, b) => b[1] - a[1]);
        const n = data.length;
        const h = entropyOf(data);
        const fixedBits = map.size === 1 ? 0 : Math.ceil(Math.log2(map.size));
        box.querySelector("[data-histogram]").innerHTML = '<p class="toy-hint">' +
          L("直方图：柱高 = 每个符号出现的次数，最常见的在左。", "Histogram: bar height = how many times each symbol appears, most common on the left.") + "</p>" + barChart(entries.map(e => e[1]), {
          labels: entries.map(e => show(e[0])), height: 140, width: Math.min(640, 80 + entries.length * 40),
          title: L("直方图：每个符号出现的次数（最常见的在左）", "Histogram: how many times each symbol appears (most common on the left)"),
        });
        const shown = entries.slice(0, 10);
        box.querySelector("[data-table]").innerHTML = table(
          [L("符号", "Symbol"), L("次数", "Count"), L("概率 p", "Prob. p"), L("每次比特<br>−log₂ p", "Bits each<br>−log₂ p"), L("对平均的贡献<br>p·(−log₂ p)", "Share<br>p·(−log₂ p)")],
          shown.map(([s, c]) => [show(s), c, (c / n).toFixed(3), (-Math.log2(c / n)).toFixed(2), (-(c / n) * Math.log2(c / n)).toFixed(3)])
            .concat([[L("合计", "Total"), n, "1.000", "", "<b>" + h.toFixed(3) + " = H</b>"]]),
          { compact: true }) + (entries.length > 10 ? '<p class="toy-hint">' + L("（只显示前 10 行；合计包含全部符号）", "(first 10 rows shown; the total includes every symbol)") + "</p>" : "");
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        box.querySelector("[data-string-stats]").innerHTML =
          stat(L("符号数 / 种类", "Symbols / kinds"), n + " / " + map.size) +
          stat(L("熵 H（比特/符号）", "Entropy H (bits/symbol)"), h.toFixed(3)) +
          stat(L(`定长码（比特/符号，区分 ${map.size} 种）`, `Fixed-length code (bits/symbol, for ${map.size} ${plural(map.size, "kind", "kinds")})`),
            map.size === 1 ? L("0（无需区分）", "0 (nothing to tell apart)") : fixedBits) +
          stat(L("总比特下界 n·H", "Lower bound on total bits, n·H"), (n * h).toFixed(1));
        const saving = Math.round((1 - h / fixedBits) * 100);
        box.querySelector("[data-string-readout]").innerHTML = map.size === 1
          ? L("只有一种符号，完全可预测：熵是 0，定长码也不需要任何比特来区分符号，只需记下它重复了几次。",
            "Only one kind of symbol, so it is completely predictable: the entropy is 0, and even a fixed-length code needs no bits to tell symbols apart. You only need to store how many times it repeats.")
          : saving <= 0
            ? L(`熵 <b>${h.toFixed(3)}</b> 等于定长码的 <b>${fixedBits}</b> 比特：每种符号一样常见，无法再省。`,
              `The entropy <b>${h.toFixed(3)}</b> equals the <b>${fixedBits}</b>-bit fixed-length code: every symbol is equally common, so nothing can be saved.`)
            : L(`定长码每个符号花 <b>${fixedBits}</b> 比特；按出现频率分配码长，理想情况下只需 <b>${h.toFixed(3)}</b> 比特，省约 <b>${saving}%</b>。柱子越集中在少数几个符号上，省得越多。`,
              `A fixed-length code spends <b>${fixedBits}</b> bit${fixedBits > 1 ? "s" : ""} per symbol; giving common symbols shorter codes needs only <b>${h.toFixed(3)}</b> bits ideally, about <b>${saving}%</b> less. The more the bars pile onto a few symbols, the bigger the saving.`);
      };
      input.addEventListener("input", drawString);
      modeSelect.addEventListener("change", drawString);
      box.querySelector(".seg").addEventListener("click", event => {
        const button = event.target.closest("[data-preset]");
        if (!button) return;
        input.value = button.dataset.preset;
        drawString();
      });
      drawString();
    },
  });
})();
