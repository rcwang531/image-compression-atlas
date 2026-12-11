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
});

(() => {
  const presets = [
    ["aaaaaaab", ["几乎全是 a", "Almost all a"]],
    ["abcdefgh", ["8 个都不同", "All 8 different"]],
    ["0 0 1 0 -1 0 0 2 0 -1 1 0 0 0 -2 0", ["典型预测残差", "Typical residuals"]],
    ["52 55 61 66 70 61 64 73 63 66 69 71 70 62 64 72", ["原始像素", "Raw pixels"]],
  ];

  // Space-separated input is read as numbers/tokens; otherwise as characters.
  const tokenize = text => text.trim().includes(" ") ? text.trim().split(/\s+/) : [...text];

  function binaryCurve(p) {
    const width = 420, height = 190, left = 34, right = 10, top = 12, bottom = 30;
    const x = v => left + v * (width - left - right);
    const y = v => top + (1 - v) * (height - top - bottom);
    const h = q => q <= 0 || q >= 1 ? 0 : -q * Math.log2(q) - (1 - q) * Math.log2(1 - q);
    let path = "";
    for (let i = 0; i <= 100; i++) path += (i ? "L" : "M") + x(i / 100).toFixed(1) + " " + y(h(i / 100)).toFixed(1);
    const grid = [0, 0.5, 1].map(v => '<line class="grid" x1="' + left + '" x2="' + (width - right) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>' +
      '<text class="muted" x="' + (left - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + "</text>").join("");
    const ticks = [0, 0.5, 1].map(v => '<text class="muted" x="' + x(v) + '" y="' + (height - 12) + '" text-anchor="middle">' + v + "</text>").join("");
    return '<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="H(p)">' + grid + ticks +
      '<path class="curve" d="' + path + '"/>' +
      '<line class="axis" x1="' + x(p) + '" x2="' + x(p) + '" y1="' + y(0) + '" y2="' + y(h(p)) + '" stroke-dasharray="3 3"/>' +
      '<circle class="dot-mark" r="6" cx="' + x(p) + '" cy="' + y(h(p)) + '"/>' +
      '<text class="muted" x="' + (width - right) + '" y="' + (height - 1) + '" text-anchor="end">p = P(0)</text>' +
      '<text class="muted" x="' + (left + 4) + '" y="' + (top + 2) + '" dominant-baseline="hanging">H(p) bits</text></svg>';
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
    needs: ["pipeline"],
    milestones: ["shannon"],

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
            <p class="toy-hint">${L(`假设一种${term("residual")}只取 0 或 1。拖动 0 的概率，看每种结果的信息量和平均值（熵）。`,
              `Suppose a ${term("residual")} can only be 0 or 1. Drag the probability of 0 and watch the information of each outcome and its average, the entropy.`)}</p>
            <div class="toy-row"><label><span>P(0) = <output></output></span><input type="range" min="1" max="99" value="80"></label></div>
            <div class="two-col"><div data-curve></div><div data-bars></div></div>
            <p class="readout" data-binary-readout></p>
          </div>
          <div class="toy" data-string-toy>
            <h3>${L("玩具 2：一段数据的熵", "Toy 2: the entropy of some data")}</h3>
            <p class="toy-hint">${L(`输入任意字符；用空格分隔时按“词”（例如数字）计数。对比“原始像素”和“典型预测残差”两个预设：残差集中在 0 附近，熵低得多。（两组是各自独立的例子，不是同一组像素。）`,
              `Type any characters; separate with spaces to count tokens such as numbers. Compare the "Raw pixels" and "Typical residuals" presets: residuals cluster near 0, so their entropy is much lower. (They are two separate examples, not the same pixels.)`)}</p>
            <div class="toy-row">
              <label>${L("数据", "Data")}<input type="text" data-text value="${presets[0][0]}" spellcheck="false"></label>
              <div class="seg" role="group" aria-label="${L("预设", "Presets")}">${presets.map(([text, name]) =>
                `<button type="button" data-preset="${text}">${pick(name)}</button>`).join("")}</div>
            </div>
            <div data-histogram></div>
            <div data-table></div>
            <div class="stat-row" data-string-stats></div>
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
            "真实分布 P(0)=0.9, P(1)=0.1，熵 0.47 比特。若模型误以为两者各占一半，每个符号都要付 1 比特：多付了 0.53 比特。这个“多付”的量叫 KL 散度。学习型压缩器的训练损失里，“码率”那一项正是这个交叉熵，所以它直接等于（估计的）文件大小。",
            "True distribution P(0)=0.9, P(1)=0.1 has entropy 0.47 bits. A model that wrongly assumes 50/50 pays 1 bit per symbol: 0.53 bits too many. That excess is called the KL divergence. In learned codecs, the rate term of the training loss is exactly this cross-entropy, so it directly equals the (estimated) file size.") + "</p>")}`,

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
            why: L("预测可逆，所以不丢信息；但残差集中在 0 附近，直方图更“尖”，逐符号熵更低。在玩具 2 里对比两个预设即可看到。", "Prediction is reversible, so nothing is lost, but residuals cluster near 0, giving a peakier histogram and a lower per-symbol entropy. Compare the two presets in Toy 2."),
          },
        ],
      };
    },

    mount(root) {
      const binary = root.querySelector("[data-binary-toy]");
      const range = binary.querySelector("input");
      const drawBinary = () => {
        const p = Number(range.value) / 100;
        const i0 = -Math.log2(p), i1 = -Math.log2(1 - p);
        const h = p * i0 + (1 - p) * i1;
        binary.querySelector("output").textContent = p.toFixed(2);
        binary.querySelector("[data-curve]").innerHTML = binaryCurve(p);
        binary.querySelector("[data-bars]").innerHTML = barChart([i0, i1, h], {
          labels: [L("0 的信息量", "info(0)"), L("1 的信息量", "info(1)"), L("熵 H", "entropy H")],
          max: 7, height: 190, width: 300, highlight: 2, format: v => v.toFixed(2),
        });
        binary.querySelector("[data-binary-readout]").innerHTML = L(
          `0 出现时花 <b>${i0.toFixed(2)}</b> 比特，1 出现时花 <b>${i1.toFixed(2)}</b> 比特。平均下来每个符号 <b>${h.toFixed(3)}</b> 比特，而${term("fixed-length-code")}要 1 比特。p = 0.5 时熵最大：完全无法预测。`,
          `A 0 costs <b>${i0.toFixed(2)}</b> bits, a 1 costs <b>${i1.toFixed(2)}</b> bits. On average that is <b>${h.toFixed(3)}</b> bits per symbol, versus 1 bit for a ${term("fixed-length-code")}. Entropy peaks at p = 0.5, where the outcome is completely unpredictable.`);
      };
      range.addEventListener("input", drawBinary);
      drawBinary();

      const box = root.querySelector("[data-string-toy]");
      const input = box.querySelector("[data-text]");
      const drawString = () => {
        const data = tokenize(input.value);
        box.querySelectorAll("[data-preset]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.preset === input.value)));
        if (!data.length) {
          box.querySelector("[data-histogram]").innerHTML = box.querySelector("[data-table]").innerHTML = box.querySelector("[data-string-stats]").innerHTML = "";
          return;
        }
        const map = counts(data);
        const entries = [...map.entries()].sort((a, b) => b[1] - a[1]);
        const n = data.length;
        const h = entropyOf(data);
        const fixedBits = Math.max(1, Math.ceil(Math.log2(map.size)));
        box.querySelector("[data-histogram]").innerHTML = barChart(entries.map(e => e[1]), {
          labels: entries.map(e => e[0]), height: 140, width: Math.min(640, 80 + entries.length * 40), title: L("直方图", "Histogram"),
        });
        box.querySelector("[data-table]").innerHTML = table(
          [L("符号", "Symbol"), L("次数", "Count"), "p", "−log₂ p", L("贡献 p·(−log₂ p)", "Share p·(−log₂ p)")],
          entries.slice(0, 10).map(([s, c]) => [s, c, (c / n).toFixed(3), (-Math.log2(c / n)).toFixed(2), (-(c / n) * Math.log2(c / n)).toFixed(3)]),
          { compact: true }) + (entries.length > 10 ? '<p class="toy-hint">' + L("（只显示前 10 行）", "(first 10 rows shown)") + "</p>" : "");
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        box.querySelector("[data-string-stats]").innerHTML =
          stat(L("符号数 / 种类", "Symbols / distinct"), n + " / " + map.size) +
          stat(L("熵 H（比特/符号）", "Entropy H (bits/symbol)"), h.toFixed(3)) +
          stat(L("定长码（比特/符号）", "Fixed-length code (bits/symbol)"), fixedBits) +
          stat(L("总比特下界 n·H", "Lower bound on total bits, n·H"), (n * h).toFixed(1));
      };
      input.addEventListener("input", drawString);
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
