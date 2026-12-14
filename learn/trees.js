"use strict";

defineTerms({
  "conditional-entropy": {
    zh: ["条件熵", "先知道 C，再看 X 还剩多少不确定性：H(X|C) = Σ_c p(c)·H(X | C=c)，即把 C 的每种取值下 X 的熵按出现比例加权平均。它总是 ≤ H(X)。"],
    en: ["Conditional entropy", "How much uncertainty about X is left once you know C: H(X|C) = Σ_c p(c)·H(X | C=c), the entropy of X within each value of C, averaged by how often that value occurs. It is never above H(X).", "conditional entropy"],
  },
  "information-gain": {
    zh: ["信息增益", "问一个问题 C 之后，X 的熵下降了多少：H(X) − H(X|C)。它就是 X 与 C 的互信息 I(X;C)，单位是比特。"],
    en: ["Information gain", "How much the entropy of X drops after asking a question C: H(X) − H(X|C). It equals the mutual information I(X;C), in bits.", "information gain"],
  },
  "decision-tree": {
    zh: ["决策树", "一串是/否问题排成的树：每个内部节点问输入的一个问题（如“a < 97？”），按答案往左或往右走，最后落到一个叶子。叶子里存着答案：一个类别、一个数值或一张概率表。"],
    en: ["Decision tree", "Yes/no questions arranged as a tree: each inner node asks one question about the input (such as “a < 97?”), the answer sends you left or right, and you end at a leaf. The leaf stores the answer: a class, a number, or a probability table.", "decision tree"],
  },
  autoencoder: {
    zh: ["自编码器", "一对函数：编码器 E 把输入 x 压成一个短的代码 z = E(x)，解码器 D 从 z 重建 x̂ = D(z)。代码比输入短（“瓶颈”），所以它必须学会保留最重要的信息。"],
    en: ["Autoencoder", "A pair of functions: an encoder E squeezes the input x into a short code z = E(x), and a decoder D rebuilds x̂ = D(z) from it. The code is shorter than the input (the “bottleneck”), so the pair must learn to keep what matters most.", "autoencoder"],
  },
  "vector-quantization": {
    zh: ["矢量量化", "把一组数（一个矢量）整体换成一个码本条目的编号：输入空间被分成 K 个区域，每个区域存一个代表点。编码 = 找所在区域，解码 = 取代表点。"],
    en: ["Vector quantization", "Replacing a whole group of numbers (a vector) by the index of one codebook entry: input space is split into K regions, each with one representative point. Encoding finds the region; decoding returns its representative.", "vector quantization"],
  },
  mdl: {
    zh: ["最小描述长度 (MDL)", "选模型的原则：总比特 = 描述模型本身的比特 + 用模型描述数据的比特，取总和最小的模型。模型越复杂，第二项越小，第一项越大。"],
    en: ["Minimum description length (MDL)", "A rule for choosing models: total bits = bits to describe the model + bits to describe the data with it; pick the model with the smallest total. A more complex model shrinks the second term and grows the first.", "minimum description length (MDL)"],
  },
});

(() => {
  // Pairs of neighboring pixels (a = left, b = right) from a synthetic image row:
  // smooth shading, so b is usually close to a, plus a few pairs that straddle an edge.
  const pairs = (() => {
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const out = [];
    for (let i = 0; i < 80; i++) {
      const a = Math.round(20 + rand() * 215);
      const edge = rand() < 0.12;
      const b = Math.round(edge ? 20 + rand() * 215 : a + (rand() - 0.5) * 14);
      out.push([a, Math.max(0, Math.min(255, b))]);
    }
    return out;
  })();

  const R2 = Math.SQRT1_2;
  // Coordinates the tree is allowed to ask about.
  const spaces = {
    pixel: {
      to: ([a, b]) => [a, b], from: ([a, b]) => [a, b],
      names: [["a（左像素）", "a (left pixel)"], ["b（右像素）", "b (right pixel)"]], short: ["a", "b"],
    },
  };

  const sse = pts => {
    if (!pts.length) return 0;
    const m = [0, 1].map(j => pts.reduce((t, p) => t + p[j], 0) / pts.length);
    return pts.reduce((t, p) => t + (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2, 0);
  };
  const mean = pts => [0, 1].map(j => pts.reduce((t, p) => t + p[j], 0) / pts.length);

  // Greedy tree growth: repeatedly make the single split (leaf, axis, threshold)
  // that removes the most squared error, until there are K leaves.
  function grow(space, K) {
    const pts = pairs.map(spaces[space].to);
    const root = { idx: pts.map((_, i) => i), box: [[-Infinity, Infinity], [-Infinity, Infinity]] };
    const leaves = [root];
    const splits = [];
    while (leaves.length < K) {
      let best = null;
      for (const leaf of leaves) {
        const own = leaf.idx.map(i => pts[i]);
        const base = sse(own);
        for (const axis of [0, 1]) {
          const values = [...new Set(own.map(p => p[axis]))].sort((x, y) => x - y);
          for (let v = 0; v + 1 < values.length; v++) {
            const t = (values[v] + values[v + 1]) / 2;
            const left = own.filter(p => p[axis] < t), right = own.filter(p => p[axis] >= t);
            const gain = base - sse(left) - sse(right);
            if (!best || gain > best.gain + 1e-9) best = { leaf, axis, t, gain };
          }
        }
      }
      if (!best) break;
      const { leaf, axis, t } = best;
      const boxL = leaf.box.map(r => r.slice()), boxR = leaf.box.map(r => r.slice());
      boxL[axis][1] = t; boxR[axis][0] = t;
      const kidL = { idx: leaf.idx.filter(i => pts[i][axis] < t), box: boxL };
      const kidR = { idx: leaf.idx.filter(i => pts[i][axis] >= t), box: boxR };
      Object.assign(leaf, { axis, t, kids: [kidL, kidR] });
      leaves.splice(leaves.indexOf(leaf), 1, kidL, kidR);
      splits.push(best);
    }
    leaves.forEach((leaf, k) => { leaf.k = k; leaf.center = mean(leaf.idx.map(i => pts[i])); });
    // Encoder: walk from the root, answering one question per node.
    const encode = p => {
      let node = root; const path = [];
      while (node.kids) { const yes = p[node.axis] < node.t; path.push({ axis: node.axis, t: node.t, yes }); node = node.kids[yes ? 0 : 1]; }
      return { leaf: node, path };
    };
    const n = pts.length;
    const distortion = leaves.reduce((t, leaf) => t + sse(leaf.idx.map(i => pts[i])), 0) / (2 * n); // per pixel
    const H = -leaves.reduce((t, leaf) => { const p = leaf.idx.length / n; return t + (p > 0 ? p * Math.log2(p) : 0); }, 0);
    return { pts, root, leaves, splits, encode, distortion, H, fixed: Math.ceil(Math.log2(leaves.length)) };
  }

  const W = 300, PAD = 34;
  function plot(model, space, selected) {
    const sp = spaces[space];
    const xs = model.pts.map(p => p[0]), ys = model.pts.map(p => p[1]);
    const lo = [Math.min(...xs) - 8, Math.min(...ys) - 8], hi = [Math.max(...xs) + 8, Math.max(...ys) + 8];
    const X = v => PAD + (v - lo[0]) / (hi[0] - lo[0]) * (W - PAD - 8);
    const Y = v => W - PAD - (v - lo[1]) / (hi[1] - lo[1]) * (W - PAD - 8);
    const clampX = v => Math.max(lo[0], Math.min(hi[0], v)), clampY = v => Math.max(lo[1], Math.min(hi[1], v));
    let svg = "";
    const sel = selected != null ? model.encode(model.pts[selected]) : null;
    for (const leaf of model.leaves) {
      const [[x0, x1], [y0, y1]] = leaf.box;
      const on = sel && sel.leaf === leaf;
      svg += `<rect class="tr-box${on ? " on" : ""}" x="${X(clampX(x0)).toFixed(1)}" y="${Y(clampY(y1)).toFixed(1)}" width="${(X(clampX(x1)) - X(clampX(x0))).toFixed(1)}" height="${(Y(clampY(y0)) - Y(clampY(y1))).toFixed(1)}"/>`;
    }
    model.pts.forEach((p, i) => {
      svg += `<circle class="tr-pt${i === selected ? " on" : ""}" data-pt="${i}" cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${i === selected ? 5.5 : 3.6}"><title>${sp.short[0]} = ${fmt(p[0], 1)}, ${sp.short[1]} = ${fmt(p[1], 1)}</title></circle>`;
    });
    for (const leaf of model.leaves) {
      const [cx, cy] = leaf.center;
      svg += `<path class="tr-center" d="M${X(cx).toFixed(1)} ${(Y(cy) - 6).toFixed(1)}l6 6-6 6-6-6z"/>`;
    }
    if (sel) {
      const p = model.pts[selected], c = sel.leaf.center;
      svg += `<line class="tr-err" x1="${X(p[0]).toFixed(1)}" y1="${Y(p[1]).toFixed(1)}" x2="${X(c[0]).toFixed(1)}" y2="${Y(c[1]).toFixed(1)}"/>`;
    }
    svg += `<line class="baseline" x1="${PAD}" y1="${W - PAD}" x2="${W - 8}" y2="${W - PAD}"/><line class="baseline" x1="${PAD}" y1="8" x2="${PAD}" y2="${W - PAD}"/>`;
    svg += `<text class="bar-label-text" x="${(PAD + W) / 2}" y="${W - 8}">${pick(sp.names[0])}</text>`;
    svg += `<text class="bar-label-text" transform="translate(12 ${(W - PAD) / 2}) rotate(-90)">${pick(sp.names[1])}</text>`;
    return `<svg class="chart tr-plot" viewBox="0 0 ${W} ${W}" role="img" aria-label="${L("像素对散点图与树的划分", "Scatter of pixel pairs and the tree's boxes")}">${svg}</svg>`;
  }

  registerModule({
    id: "trees",
    part: "learned",
    order: 2,
    track: "learned",
    title: ["熵、决策树与自编码器", "Entropy, decision trees and autoencoders"],
    summary: [
      "同一个问题——“问什么最能减少不确定性？”——同时撑起了香农的熵、决策树的分裂准则和自编码器的瓶颈。",
      "One question, “what should I ask to remove the most uncertainty?”, sits under Shannon's entropy, the decision tree's splitting rule, and the autoencoder's bottleneck.",
    ],
    needs: ["entropy", "context", "quantization", "learned"],
    milestones: ["calic", "jpeg-xl", "vae", "balle-2017"],

    render() {
      return {
        idea: `
          <p>${L(
            `${term("entropy")} H(X) 大致是“还不知道 X 时，平均最少要问几个是/否问题才能确定它”（概率都是 ½ 的幂时恰好相等，否则最多差 1 个问题，见 Huffman 模块），单位是比特。如果先知道另一件事 C（例如左边邻居的值），剩下的不确定性就是${term("conditional-entropy")} H(X|C)，它不会比 H(X) 大。两者之差就是${term("information-gain")}：`,
            `${term("entropy", "Entropy")} H(X) is, roughly, the fewest yes/no questions needed on average to pin down X when you know nothing yet (exactly, when all probabilities are powers of ½; otherwise within one question, as in the Huffman module), measured in bits. If you first learn something else, C (say, the value of the left neighbor), the uncertainty left is the ${term("conditional-entropy")} H(X|C), which is never larger than H(X). The difference is the ${term("information-gain")}:`)}</p>
          <div class="math"><span class="lbl">${L(`问了 C 之后省下的比特 = X 与 C 的${term("mutual-information")}`, `Bits saved by asking C = the ${term("mutual-information")} of X and C`)}</span>
            IG(C) = H(X) − H(X|C) = I(X; C) &nbsp;≥ 0, &nbsp;&nbsp; H(X|C) = Σ<sub>c</sub> p(c) · H(X | C = c)</div>
          <p>${L(
            `这一个式子在三个地方出现，只是“X”和“C”换了名字。`,
            `This one equation shows up in three places; only the names of X and C change.`)}</p>

          <h3>${L("1. 决策树：一次挑一个最省比特的问题", "1. Decision trees: ask the question that saves the most bits")}</h3>
          <p>${L(
            `${term("decision-tree")}把输入按一串是/否问题分到叶子里。分类树根据输入的若干“特征”（测得的属性）预测一个类别，即“标签” Y（例如“边缘”或“平坦”）。它生长时（经典算法 ID3 正是如此；后继的 C4.5 会把增益除以问题本身答案的熵，免得偏爱答案很多的问题），在每个节点试遍候选问题，选<b>信息增益最大</b>的那个：问完之后，标签 Y 剩下的熵最小。每个叶子存一张标签的概率表。`,
            `A ${term("decision-tree")} sorts inputs into leaves with a chain of yes/no questions. A classification tree predicts a category, the label Y (say “edge” or “flat”), from features, which are measured properties of the input. While it grows (the classic algorithm ID3 does exactly this; its successor C4.5 divides the gain by the entropy of the question's own answers, so questions with many answers are not favored), each node tries the candidate questions and keeps the one with the <b>largest information gain</b>: after asking it, the entropy left in the label Y is smallest. Each leaf stores a probability table over labels.`)}</p>
          <p>${L(
            `换成比特来读：用叶子的概率表给训练标签编码，总长度是 Σ −log₂ p<sub>叶子</sub>(yᵢ) 比特；除以样本数，就是分类器的${term("cross-entropy")}（机器学习里叫 log-loss）。<b>信息增益 = 问了这个问题后，平均每个样本少花的比特。</b>`,
            `Read it in bits: coding the training labels with the leaves' tables costs Σ −log₂ p<sub>leaf</sub>(yᵢ) bits in total; divided by the number of samples, this is the classifier's ${term("cross-entropy")} (machine learning calls it log-loss). <b>Information gain = the bits saved per sample, on average, because the question was asked.</b>`)}</p>

          <h3>${L("2. 无损压缩：树就是上下文模型", "2. Lossless compression: the tree is a context model")}</h3>
          <p>${L(
            `把“标签 Y”换成“要编码的像素（或残差）X”，把“特征”换成“已经解码的邻居”，决策树就成了${term("context-model")}：每个像素沿树走到一个叶子，用叶子的概率表做熵编码，平均码长约为 H(X | 叶子)。“上下文建模”模块里 CALIC 和 JPEG-LS 那些精心设计的上下文，其实是人手把邻居间的梯度量化成几档得到的；JPEG XL 的 MA 树（meta-adaptive，“元自适应”树）则是编码器为每张图<b>学出来</b>的决策树，并写进文件。`,
            `Swap “label Y” for “the pixel (or residual) X to be coded” and “features” for “neighbors already decoded”, and the decision tree becomes a ${term("context-model")}: each pixel walks down the tree to a leaf, and that leaf's probability table drives the entropy coder, so the average cost is about H(X | leaf). The carefully designed contexts of CALIC and JPEG-LS in the context-modeling module are in fact made by hand, by quantizing gradients between neighbors into a few levels; JPEG XL's MA (meta-adaptive) tree is a decision tree the encoder <b>learns</b> for each image and writes into the file.`)}</p>
          ${note("warn", "<p>" + L(
            `树不能无限长。叶子越多，H(X|叶子) 越小，但每个叶子的概率表要么占码流，要么要靠很少的样本去学——这就是${term("context-dilution")}。两者的平衡就是${term("mdl")}：总比特 = 描述树和叶子的比特 + 用树编码数据的比特。决策树的“剪枝”（剪掉不划算的分裂）和压缩里的“别把上下文分太细”是同一件事。`,
            `The tree cannot grow forever. More leaves make H(X|leaf) smaller, but every leaf's table either costs bits in the stream or must be learned from very few samples: that is ${term("context-dilution")}. The balance is ${term("mdl")}: total bits = bits to describe the tree and its leaves + bits to code the data with it. Pruning a decision tree (cutting back splits that do not pay for themselves) and “don't split contexts too finely” in compression are the same act.`) + "</p>")}

          <h3>${L("3. 有损压缩：树就是自编码器", "3. Lossy compression: the tree is an autoencoder")}</h3>
          <p>${L(
            `${term("autoencoder")}由编码器 E 和解码器 D 组成，中间是一个短代码。一棵有 K 个叶子的树天然就是一对这样的函数：树把输入空间切成 K 个与坐标轴平行的方盒 R₁…R_K。`,
            `An ${term("autoencoder")} is an encoder E and a decoder D with a short code between them. A tree with K leaves is such a pair already: it cuts input space into K axis-aligned boxes R₁ … R_K.`)}</p>
          <div class="math"><span class="lbl">${L("编码器：落在哪个盒子 · 解码器：查表取盒子的代表点 · 目标：率失真", "Encoder: which box · Decoder: look up the box's representative · Objective: rate–distortion")}</span>
            E(x) = k &nbsp;当 x ∈ R<sub>k</sub> &nbsp;&nbsp;·&nbsp;&nbsp; D(k) = c<sub>k</sub> = 𝔼[ x | x ∈ R<sub>k</sub> ]<br>
            min &nbsp;<span class="d">𝔼‖x − D(E(x))‖²</span> + λ · <span class="r">𝔼[ −log₂ p(E(x)) ]</span></div>
          <p>${L(
            `代码就是叶子编号：定长要 ⌈log₂ K⌉ 比特，熵编码后约为叶子使用频率的熵 H(叶子) ≤ log₂ K；解码器存每个叶子里样本的平均值，这是让${term("mse")}最小的选择。这正是${term("vector-quantization")}：K 个区域、K 个代表点。把码本组织成一棵树、逐层二选一的矢量量化叫“树结构矢量量化”（TSVQ）；经典 TSVQ 的每一刀一般是斜的（离两个子代表点哪个更近），这里只沿坐标轴切的方盒树是它的特例。Chou、Lookabaugh 和 Gray（1989）用 CART（分类与回归树，Breiman、Friedman、Olshen、Stone 1984）中的剪枝算法来做 TSVQ 的率失真优化。下面的玩具固定 K、只最小化失真项；加入码率项并剪枝，正是他们的做法。`,
            `The code is the leaf number: ⌈log₂ K⌉ bits with a fixed-length code, or about H(leaf) ≤ log₂ K, the entropy of how often each leaf is used, after entropy coding. The decoder stores the mean of the samples in each leaf, the choice that minimizes ${term("mse")}. That is exactly ${term("vector-quantization")}: K regions, K representatives. A quantizer whose codebook is searched as a tree of two-way choices is called tree-structured vector quantization (TSVQ); its cuts are usually slanted (pick the nearer of two child codewords), and our box tree is the special case that cuts along one axis at a time. Chou, Lookabaugh and Gray (1989) optimized TSVQ's rate–distortion trade-off with the pruning algorithm of CART (Classification And Regression Trees, Breiman, Friedman, Olshen and Stone, 1984). The toy below fixes K and minimizes only the distortion term; adding the rate term and pruning is what they did.`)}</p>
          <p>${L(
            `这里的分裂准则换成了“哪一刀让平方误差下降最多”，这是回归树（叶子存一个数值即均值、而不是类别的决策树）的准则。对高斯分布，连续取值的熵是 ½·log₂(2πe·σ²) 比特，随方差升降：σ² 减半就少 ½ 比特。所以“方差下降”是“熵下降”的近亲：同一个问题的连续版本，但两个分数并不完全相同（熵跟的是方差的对数），有时会挑出不同的一刀。`,
            `The splitting rule here becomes “which cut removes the most squared error”. This is the rule of a regression tree, a decision tree whose leaves store a number (here, the mean) instead of a class. For a Gaussian, the entropy of a continuous value is ½·log₂(2πe·σ²) bits, so it rises and falls with the variance: halving σ² removes ½ bit. Cutting variance is therefore a close cousin of cutting entropy, the same question asked about a continuous value, but the two scores are not identical (entropy follows the logarithm of the variance) and can prefer different cuts.`)}</p>
          ${note("key", "<p>" + L(
            `一句话总结：<b>熵</b>量出还剩多少不确定性；<b>决策树</b>一次问一个最能减少它的问题；<b>自编码器</b>把“问过的所有问题的答案”打包成一个短代码送给解码器。树的叶子编号就是最简单的这种代码。`,
            `In one line: <b>entropy</b> measures how much uncertainty is left; a <b>decision tree</b> asks, one at a time, the questions that remove the most of it; an <b>autoencoder</b> packs the answers to all its questions into a short code for the decoder. A tree's leaf number is the simplest such code.`) + "</p>")}`,

        play: `
          <div class="toy" data-trees-toy>
            ${guide({
              shows: L(
                "每个点是图像里一对左右相邻的像素 (a, b)。树每多切一刀就多一个叶子（方盒）；编码器只发“落在哪个盒子”，解码器用盒子的平均值（菱形）重建。看比特和误差如何此消彼长。",
                "Each dot is one pair of side-by-side pixels (a, b) from an image. Every cut the tree makes adds a leaf (a box). The encoder sends only which box a pair falls in; the decoder rebuilds it as the box's mean (a diamond). Watch bits and error trade off."),
              tries: [
                {
                  do: L("叶子数拖到 1。", "Drag the leaves to 1."),
                  set: { target: "[data-tr-k]", value: "1" },
                  see: L("只有一个盒子：编码器什么都不用发（0 比特），解码器对每一对都输出同一个平均值，误差很大。", "One box: the encoder sends nothing (0 bits) and the decoder outputs the same average for every pair, so the error is large."),
                },
                {
                  do: L("叶子数拖到 4。", "Drag the leaves to 4."),
                  set: { target: "[data-tr-k]", value: "4" },
                  see: L("每一刀都选“让平方误差下降最多”的问题，所以菱形（各盒子的平均值）沿对角线排开（相邻像素很像）。代码 2 比特，误差从 4356 降到约 416。", "Each cut is the question that removes the most squared error, so the diamonds (the boxes' means) line up along the diagonal (neighboring pixels are alike). The code is 2 bits and the error drops from 4356 to about 416."),
                },
                {
                  do: L("点图上任意一个点。", "Click any dot in the plot."),
                  see: L("下方列出编码器问的每个问题和答案，最后落到的叶子编号就是代码；红线是这一对的重建误差。", "Below the plot you see each question the encoder asked and its answer; the leaf it lands in is the code. The red line is that pair's reconstruction error."),
                },
                {
                  do: L("叶子数拖到 16。", "Drag the leaves to 16."),
                  set: { target: "[data-tr-k]", value: "16" },
                  see: L("误差从 1 个叶子时的 4356 降到 31，代码只有 4 比特（原始数据每对 16 比特）。熵编码的 3.70 比特比定长的 4 比特少：有些叶子装的点多，常用的叶子码就短。（这假定解码器已经有这 16 个均值；若要随这 80 对一起发送，每对约多 3.2 比特，而且有几个叶子只装了一个点——又是 MDL 代价。）", "The error falls from 4356 with one leaf to 31, and the code is only 4 bits (raw data is 16 bits per pair). Entropy coding needs 3.70 bits instead of the fixed 4: some leaves hold more points, and busy leaves get shorter codes. (This assumes the decoder already has the 16 means. If they had to be sent with these 80 pairs, they would add about 3.2 bits per pair, and several leaves hold only one point: the MDL cost again.)"),
                },
              ],
              reassure: L("不必记住每个数字，只看“比特”和“误差”两格怎么一起变。", "You don't need to track every number: just watch how the Bits and Error boxes move together."),
            })}
            <div class="toy-row">
              <label><span>${L("叶子数 K", "Leaves K")} <output data-tr-k-out></output></span><input type="range" min="1" max="16" value="4" data-tr-k></label>
            </div>
            <div class="tr-wrap">
              <div data-tr-plot></div>
              <div>
                <div class="stat-row" data-tr-stats aria-live="polite"></div>
                ${legend([
                  ['<i class="tr-key-pt"></i>', L("一对像素", "a pixel pair")],
                  ['<i class="tr-key-box"></i>', L("叶子（方盒）", "a leaf (box)")],
                  ['<i class="tr-key-c"></i>', L("解码器输出的代表点", "the decoder's representative")],
                ])}
                <div data-tr-path class="tr-path"></div>
              </div>
            </div>
            <style>
              [data-trees-toy] .tr-wrap { display: grid; grid-template-columns: minmax(240px, 340px) 1fr; gap: 18px; align-items: start; }
              @media (max-width: 640px) { [data-trees-toy] .tr-wrap { grid-template-columns: 1fr; } }
              [data-trees-toy] .tr-box { fill: #f1f5f2; stroke: #7fa894; stroke-width: 1; }
              [data-trees-toy] .tr-box.on { fill: #e3f0d6; stroke: var(--green); stroke-width: 2; }
              [data-trees-toy] .tr-pt { fill: #4670a7; stroke: #fff; stroke-width: 1; cursor: pointer; }
              [data-trees-toy] .tr-pt.on { fill: #c0392b; }
              [data-trees-toy] .tr-center { fill: #182530; stroke: #fff; stroke-width: 1.5; pointer-events: none; }
              [data-trees-toy] .tr-err { stroke: #c0392b; stroke-width: 2; }
              [data-trees-toy] .tr-key-pt, [data-trees-toy] .tr-key-box, [data-trees-toy] .tr-key-c { display: inline-block; width: 11px; height: 11px; margin-right: 6px; vertical-align: -1px; }
              [data-trees-toy] .tr-key-pt { border-radius: 50%; background: #4670a7; }
              [data-trees-toy] .tr-key-box { background: #f1f5f2; border: 1px solid #7fa894; }
              [data-trees-toy] .tr-key-c { background: #182530; transform: rotate(45deg) scale(.8); }
              [data-trees-toy] .tr-path { margin-top: 10px; font-size: .92rem; }
              [data-trees-toy] .tr-path code { font-family: var(--mono); }
            </style>
            <p class="toy-hint">${L(
              "比特 = 每对像素的代码长度。“定长”用 ⌈log₂ K⌉（向上取整的整数比特）；“熵编码”用叶子使用频率的熵 H(叶子)，常用的叶子码更短。误差 = 每个像素的均方误差。原始数据每对 16 比特。",
              "Bits = code length per pixel pair. “Fixed” uses ⌈log₂ K⌉ (rounded up to whole bits); “entropy-coded” uses H(leaf), the entropy of how often each leaf is used, so busy leaves get shorter codes. Error = mean squared error per pixel. Raw data is 16 bits per pair.")}</p>
          </div>`,

        build: `
          <p>${L(
            "上面的树是这样长出来的：每一步试遍所有叶子、两条坐标轴和所有切点，挑出让平方误差下降最多的一刀。这和回归树（CART）的生长方式一样，只是目标是“重建输入本身”，而不是预测另一个标签。",
            "The tree above grows like this: at each step, try every leaf, both axes and every cut point, and keep the cut that removes the most squared error. It is how a regression tree (CART) grows, except the target is the input itself rather than a separate label.")}</p>
          ${pseudo([
            "function GROW(points, K):",
            "  leaves ← [ all points ]",
            "  while |leaves| < K:",
            "    for each leaf, axis, threshold t:            // candidate question: x[axis] < t ?",
            "      gain ← SSE(leaf) − SSE(left) − SSE(right)    // squared error removed",
            "    split the (leaf, axis, t) with the largest gain",
            "  for each leaf k: c[k] ← mean of its points      // the decoder's codebook",
            "",
            "function ENCODE(x):   walk from the root; return the leaf number k",
            "function DECODE(k):   return c[k]",
          ])}
          <p>${L(
            `换成无损的${term("context-model")}版本，只改两处：问题问的是<b>已解码的邻居</b>（解码器也能问），每个叶子存的是一张<b>概率表</b>（像 JPEG XL 那样，还可以存一个预测器，表用来编码它的残差），而不是一个代表点；分裂准则换回信息增益，像素用叶子的表做熵编码。`,
            `For the lossless ${term("context-model")} version, change two things: the questions ask about <b>already-decoded neighbors</b> (so the decoder can ask them too), and each leaf stores a <b>probability table</b> (and, as in JPEG XL, its own predictor, whose residual the table codes) instead of a representative; the splitting rule goes back to information gain, and pixels are entropy-coded with their leaf's table.`)}</p>
          ${pseudo([
            "for each pixel x_i in raster order:",
            "  k ← WALK(tree, decoded neighbors of x_i)    // same walk on both sides",
            "  cost += −log2 p_k(x_i − prediction_k)        // leaf k: predictor + table",
            "total bits = cost + bits(tree)                 // MDL: the tree is paid for too",
          ], { id: "ctx" })}
          ${note("example", "<p>" + L(
            `一片森林也可以当自编码器：Feng 与 Zhou（AAAI 2018，eForest）让每棵树各给出一个叶子编号作为代码 z = (k₁ … k_T)；每个叶子对应一个方盒，x 必然落在所有方盒的交集里（仍是一个方盒），解码器就从这个交集中取一点。树越多，交集越小，重建越准。`,
            `A forest works as an autoencoder too: Feng and Zhou (AAAI 2018, eForest) take one leaf number from each tree as the code z = (k₁ … k_T). Each leaf is a box, x must lie in the intersection of all of them (still a box), and the decoder picks a point inside it. More trees, smaller intersection, better reconstruction.`) + "</p>")}
          <h3>${L("和神经自编码器比", "Compared with a neural autoencoder")}</h3>
          <div class="table-wrap"><table class="data compact">
            <thead><tr><th></th><th>${L("树 / 森林", "Tree / forest")}</th><th>${L("神经自编码器", "Neural autoencoder")}</th></tr></thead>
            <tbody>
              <tr><th>${L("代码", "Code")}</th><td>${L("离散的叶子编号（自带量化）", "discrete leaf numbers (quantized by construction)")}</td><td>${L("连续的潜变量 z，之后再量化", "continuous latent z, quantized afterwards")}</td></tr>
              <tr><th>${L("区域形状", "Region shape")}</th><td>${L("与坐标轴平行的方盒", "axis-aligned boxes")}</td><td>${L("任意弯曲的区域", "arbitrary curved regions")}</td></tr>
              <tr><th>${L("解码器", "Decoder")}</th><td>${L("查表", "table lookup")}</td><td>${L("一个网络 D(z)", "a network D(z)")}</td></tr>
              <tr><th>${L("训练", "Training")}</th><td>${L("贪心分裂 + 剪枝", "greedy splits + pruning")}</td><td>${L("梯度下降，端到端", "gradient descent, end to end")}</td></tr>
              <tr><th>${L("概率", "Probabilities")}</th><td>${L("叶子频率（可直接熵编码）", "leaf frequencies (ready for entropy coding)")}</td><td>${L("要另配先验；VAE 把它写进目标", "needs a separate prior; a VAE builds it into the objective")}</td></tr>
            </tbody></table></div>
          <p>${L(
            `树的弱点在高维：一张 256×256 的图是 65,536 维空间里的一个点，一次只切一个像素的方盒要指数多的叶子才能贴合图像结构，而且学不到“边缘出现在任何位置都一样”这种共享规律。所以树在压缩里主要用在<b>少量特征</b>上（梯度、位置）做上下文选择；从像素里自己学特征，交给变换和神经网络。`,
            `Trees struggle in high dimensions: a 256×256 image is a point in 65,536-dimensional space, boxes that cut one pixel at a time need exponentially many leaves to follow image structure, and they cannot learn shared rules like “an edge looks the same wherever it is”. So in compression trees mostly choose contexts from a <b>few features</b> (gradients, position); learning features from raw pixels is left to transforms and neural networks.`)}</p>`,

        remember: [
          L("信息增益 H(X) − H(X|C) = I(X;C)：问一个问题省下的平均比特。决策树的分裂、压缩的上下文选择都在最大化它。", "Information gain H(X) − H(X|C) = I(X;C) is the average number of bits a question saves. Tree splitting and context selection in compression both maximize it."),
          L("无损：树 = 上下文模型，叶子存概率表；代价是 H(X|叶子) + 描述树的比特（MDL，剪枝 = 防止上下文稀释）。", "Lossless: tree = context model, leaves hold probability tables; cost is H(X|leaf) plus the bits to describe the tree (MDL; pruning = avoiding context dilution)."),
          L("有损：树 = 自编码器 = 矢量量化。E(x) = 叶子编号，D(k) = 叶子均值，代码约 H(叶子) ≤ log₂ K 比特。", "Lossy: tree = autoencoder = vector quantizer. E(x) = leaf number, D(k) = leaf mean, code ≈ H(leaf) ≤ log₂ K bits."),
          L("方盒一次只切一个坐标：维度一高就需要指数多的叶子。所以树用在少量特征上，从像素学特征交给变换和神经网络。", "Boxes cut one coordinate at a time, so in high dimensions they need exponentially many leaves. Trees work on a few chosen features; learning features from pixels is left to transforms and neural networks."),
        ],
        check: [
          {
            q: L("一个问题把 H(X) 从 3 比特降到 H(X|C) = 2.2 比特。它的信息增益是多少？", "A question lowers H(X) from 3 bits to H(X|C) = 2.2 bits. What is its information gain?"),
            options: [L("0.8 比特", "0.8 bits"), L("2.2 比特", "2.2 bits"), L("5.2 比特", "5.2 bits")],
            answer: 0,
            why: L("IG = H(X) − H(X|C) = 3 − 2.2 = 0.8：用这个上下文编码，每个符号平均省 0.8 比特。", "IG = H(X) − H(X|C) = 3 − 2.2 = 0.8: coding with this context saves 0.8 bits per symbol on average."),
          },
          {
            q: L("把一棵有 8 个叶子的树当自编码器用，编码器最多要为每个输入发多少比特？", "Used as an autoencoder, a tree with 8 leaves sends at most how many bits per input?"),
            options: [L("1 比特", "1 bit"), L("3 比特", "3 bits"), L("8 比特", "8 bits")],
            answer: 1,
            why: L("代码就是叶子编号，8 个叶子要 log₂ 8 = 3 比特；若叶子使用不均匀，熵编码后会更少。", "The code is the leaf number: 8 leaves need log₂ 8 = 3 bits, and fewer after entropy coding if some leaves are used more often."),
            hint: L("代码只需要区分 K 个叶子。", "The code only has to tell K leaves apart."),
          },
          {
            q: L("为什么无损上下文树不能一直分裂下去？", "Why can't a lossless context tree keep splitting forever?"),
            options: [
              L("因为信息增益会变成负数", "Because information gain turns negative"),
              L("因为叶子的概率表要付比特或缺少样本，总长度（MDL）会变大", "Because leaf tables cost bits or lack samples, so the total length (MDL) grows"),
              L("因为解码器只能走 3 层", "Because the decoder can only walk 3 levels"),
            ],
            answer: 1,
            why: L("信息增益总是 ≥ 0，但模型本身也要描述；叶子太多就是上下文稀释。", "Information gain is never negative, but the model must be described too; too many leaves is context dilution."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-trees-toy]");
      const slider = toy.querySelector("[data-tr-k]");
      const space = "pixel";
      let selected = null;
      const draw = () => {
        const K = Number(slider.value);
        const model = grow(space, K);
        const sp = spaces[space];
        toy.querySelector("[data-tr-k-out]").textContent = model.leaves.length;
        toy.querySelector("[data-tr-plot]").innerHTML = plot(model, space, selected);
        const stat = (label, value) => `<div class="stat"><span>${label}</span><b>${value}</b></div>`;
        toy.querySelector("[data-tr-stats]").innerHTML =
          stat(L("比特/对（定长 ⌈log₂ K⌉）", "Bits/pair (fixed, ⌈log₂ K⌉)"), String(model.fixed)) +
          stat(L("比特/对（熵编码 H(叶子)）", "Bits/pair (entropy-coded, H(leaf))"), fmt(model.H, 2)) +
          stat(L("误差（每像素 MSE）", "Error (MSE per pixel)"), fmt(model.distortion, 1));
        const pathBox = toy.querySelector("[data-tr-path]");
        if (selected == null) {
          pathBox.innerHTML = `<p class="toy-hint">${L("点图上的一个点，看编码器问了哪些问题。", "Click a dot to see the questions the encoder asks.")}</p>`;
        } else {
          const p = model.pts[selected];
          const { leaf, path } = model.encode(p);
          const back = sp.from(leaf.center).map(v => Math.round(v));
          const orig = pairs[selected];
          pathBox.innerHTML = `<p><b>${L("输入", "Input")}</b> a = ${orig[0]}, b = ${orig[1]}</p>` +
            (path.length ? `<ol>${path.map(q => `<li><code>${sp.short[q.axis]} &lt; ${fmt(q.t, 1)} ?</code> → ${q.yes ? L("是", "yes") : L("否", "no")}</li>`).join("")}</ol>`
              : `<p>${L("没有问题可问：只有一个叶子。", "No questions to ask: there is only one leaf.")}</p>`) +
            `<p><b>${L("代码", "Code")}</b> ${L("叶子", "leaf")} ${leaf.k + 1} / ${model.leaves.length} · <b>${L("解码", "Decoded")}</b> a ≈ ${back[0]}, b ≈ ${back[1]}</p>`;
        }
      };
      slider.addEventListener("input", draw);
      toy.addEventListener("click", event => {
        const dot = event.target.closest?.("[data-pt]");
        if (!dot) return;
        selected = Number(dot.dataset.pt);
        draw();
      });
      draw();
    },
  });
})();
