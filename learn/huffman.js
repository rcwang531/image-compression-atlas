"use strict";

defineTerms({
  "code-length": {
    zh: ["码长", "一个码字包含的比特数。平均码长 = Σ p(x)·码长(x)。"],
    en: ["Code length", "The number of bits in a codeword. The average code length is Σ p(x)·length(x)."],
  },
  "prefix-code": {
    zh: ["前缀码", "任何码字都不是另一个码字开头的码。这样比特串可以从左到右唯一地切分，不需要分隔符。"],
    en: ["Prefix code", "A code in which no codeword is the beginning of another. A bitstream can then be split left to right in exactly one way, with no separators."],
  },
  "binary-tree": {
    zh: ["二叉树", "每个节点最多有两个孩子（左、右）的树。前缀码可以画成二叉树：左分支记 0，右分支记 1，符号在叶子上。"],
    en: ["Binary tree", "A tree in which every node has at most two children, left and right. A prefix code can be drawn as one: left edges are 0, right edges are 1, and symbols sit at the leaves."],
  },
  "huffman-code": {
    zh: ["Huffman 编码", "1952 年提出的构造方法：反复合并两个概率最小的节点，得到逐符号编码中平均码长最短的前缀码。"],
    en: ["Huffman code", "A 1952 construction that repeatedly merges the two least probable nodes, giving the prefix code with the shortest average length among symbol-by-symbol codes.", "Huffman code"],
  },
  "priority-queue": {
    zh: ["优先队列", "一种能快速取出最小元素的容器。Huffman 用它每次取出两个权重最小的节点。"],
    en: ["Priority queue", "A container that can quickly remove its smallest item. Huffman uses one to take out the two lightest nodes each round."],
  },
});

(() => {
  const presets = ["ABRACADABRA", "AAAAAAAAAB", "ABCDEFGH", "0 0 1 0 -1 0 0 2 0 -1 1 0 0 0 -2 0"];
  const residuals = presets[3];
  // "letters": every character is a symbol (a space shows as ␣); "words": split at spaces.
  const tokenize = (text, mode) => {
    const t = text.trim();
    if (!t) return [];
    return mode === "words" ? t.split(/\s+/) : [...t].map(c => /\s/.test(c) ? "␣" : c);
  };
  const code = [
    "function HUFFMAN(counts):",
    "  Q ← priority queue of leaves, one per symbol, keyed by count",
    "  while Q has more than one tree:",
    "    // the two rarest trees become siblings",
    "    a ← Q.pop_min()",
    "    b ← Q.pop_min()",
    "    Q.push(node(weight = a.weight + b.weight, left = a, right = b))",
    "  return Q.pop_min()                // the root; read codes from paths",
  ];

  // Build the tree, recording a snapshot of the forest after every merge.
  function huffmanSteps(data) {
    const map = counts(data);
    let id = 0;
    let queue = [...map.entries()]
      .sort((a, b) => a[1] - b[1] || String(a[0]).localeCompare(String(b[0])))
      .map(([symbol, weight]) => ({ id: id++, symbol, weight }));
    const sort = () => queue.sort((a, b) => a.weight - b.weight || a.id - b.id);
    sort();
    const steps = [{ forest: [...queue], merged: null, pair: null, line: [1, 2] }];
    if (queue.length === 1) {
      const only = queue[0];
      queue = [{ id: id++, weight: only.weight, left: only, right: null }];
      steps.push({ forest: [...queue], merged: queue[0], pair: [only], line: [], single: true });
    }
    while (queue.length > 1) {
      const a = queue.shift();
      const b = queue.shift();
      steps.push({ forest: [a, b, ...queue], merged: null, pair: [a, b], line: [4, 5] });
      const node = { id: id++, weight: a.weight + b.weight, left: a, right: b };
      queue.push(node);
      sort();
      steps.push({ forest: [...queue], merged: node, pair: [a, b], line: [6] });
    }
    // A separate final step for "return the root", so the last merge is shown on its own.
    steps.push({ forest: [...queue], merged: null, pair: null, line: [7] });
    return steps;
  }

  function codesOf(root) {
    const table = new Map();
    const walk = (node, prefix) => {
      if (!node) return;
      if (node.symbol !== undefined) return table.set(node.symbol, prefix || "0");
      walk(node.left, prefix + "0");
      walk(node.right, prefix + "1");
    };
    walk(root, "");
    return table;
  }

  // Draw a forest of trees as SVG. Leaves get consecutive x slots; parents sit above the middle of their children.
  function forestSvg(forest, opts = {}) {
    const slotW = 46, levelH = 52, pad = 22;
    const depth = node => !node || node.symbol !== undefined ? 0 : 1 + Math.max(depth(node.left), depth(node.right));
    const maxDepth = Math.max(...forest.map(depth));
    let slot = 0;
    const nodes = [], edges = [];
    const place = (node, level) => {
      if (node.symbol !== undefined) {
        node._x = pad + slot++ * slotW + slotW / 2;
      } else {
        const kids = [node.left, node.right].filter(Boolean);
        kids.forEach(kid => place(kid, level + 1));
        node._x = kids.reduce((s, k) => s + k._x, 0) / kids.length;
        kids.forEach((kid, i) => edges.push({ from: node, to: kid, bit: i }));
      }
      node._y = pad + level * levelH;
      nodes.push(node);
    };
    // Align every tree so its leaves sit on the bottom row, roots on their own level.
    forest.forEach((tree, i) => {
      const before = slot;
      const shift = maxDepth - depth(tree);
      place(tree, shift);
      if (i < forest.length - 1 && slot > before) slot += 0.35;
    });
    const width = Math.max(200, pad * 2 + slot * slotW);
    const height = pad * 2 + maxDepth * levelH + 24;
    const pairIds = new Set((opts.pair ?? []).map(n => n.id));
    const svgEdges = edges.map(e =>
      '<line x1="' + e.from._x + '" y1="' + e.from._y + '" x2="' + e.to._x + '" y2="' + e.to._y + '" stroke="#9fb0a8" stroke-width="1.5"/>' +
      '<text x="' + ((e.from._x + e.to._x) / 2 + (e.bit ? 7 : -7)) + '" y="' + ((e.from._y + e.to._y) / 2) + '" text-anchor="middle" font-size="11" fill="#265d49" font-weight="700">' + e.bit + "</text>").join("");
    const svgNodes = nodes.map(node => {
      const leaf = node.symbol !== undefined;
      const isNew = opts.merged && node.id === opts.merged.id;
      const inPair = pairIds.has(node.id);
      const fill = isNew ? "#265d49" : inPair ? "#d3efa8" : leaf ? "#fcfdfb" : "#e8eee9";
      const ink = isNew ? "#fcfdfb" : "#182530";
      const shape = leaf
        ? '<rect x="' + (node._x - 17) + '" y="' + (node._y - 15) + '" width="34" height="30" rx="5" fill="' + fill + '" stroke="' + (inPair ? "#265d49" : "#9fb0a8") + '" stroke-width="' + (inPair ? 2 : 1) + '"/>'
        : '<circle cx="' + node._x + '" cy="' + node._y + '" r="15" fill="' + fill + '" stroke="' + (inPair || isNew ? "#265d49" : "#9fb0a8") + '" stroke-width="' + (inPair || isNew ? 2 : 1) + '"/>';
      const label = leaf
        ? '<text x="' + node._x + '" y="' + (node._y - 1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + ink + '">' + esc(node.symbol) + "</text>" +
          '<text x="' + node._x + '" y="' + (node._y + 11) + '" text-anchor="middle" font-size="9.5" fill="#53636a">' + node.weight + "</text>"
        : '<text x="' + node._x + '" y="' + (node._y + 4) + '" text-anchor="middle" font-size="11.5" font-weight="700" fill="' + ink + '">' + node.weight + "</text>";
      return shape + label;
    }).join("");
    // Wide trees keep a readable size and scroll sideways instead of shrinking into a blur.
    const wide = width > 460;
    const svg = '<svg class="chart tree" viewBox="0 0 ' + width + " " + height + '" style="max-width:' + Math.max(260, width * 1.15) + "px" +
      (wide ? ";min-width:" + Math.round(width * 0.7) + "px" : "") + '" role="img" aria-label="Huffman forest">' + svgEdges + svgNodes + "</svg>";
    return (wide ? '<p class="toy-hint" style="margin:0">' + L("树比较宽：可以左右滑动查看。", "Wide tree: scroll sideways to see all of it.") + "</p>" : "") +
      '<div style="overflow-x:auto">' + svg + "</div>";
  }

  // Legend for the tree pictures. withColors adds the step-through highlight colors.
  const treeLegend = withColors => legend([
    ['<i style="background:#fcfdfb;border-color:#9fb0a8"></i>', L("方框 = 符号（下面的小数字是出现次数）", "box = a symbol (small number = how often it appears)")],
    ['<i style="background:#e8eee9;border-color:#9fb0a8;border-radius:50%"></i>', L("圆圈 = 合并出的节点（数字 = 下面所有符号的次数之和）", "circle = a merged node (number = total count of the symbols below it)")],
    ['<b style="color:#265d49">0 / 1</b>', L("向左写 0，向右写 1", "going left writes 0, going right writes 1")],
    ...(withColors ? [
      ["#d3efa8", L("浅绿 = 这一轮取出的两个最轻节点", "light green = the two lightest nodes taken out this round")],
      ["#265d49", L("深绿 = 由它们合并出的新节点", "dark green = the new node made from them")],
    ] : []),
  ]);

  registerModule({
    id: "huffman",
    part: "foundations",
    order: 3,
    track: "entropy",
    title: ["Huffman 编码", "Huffman coding"],
    summary: [
      "给常见符号短码、罕见符号长码，并保证码流能无歧义地读回。",
      "Give common symbols short codewords and rare ones long codewords, while keeping the bitstream readable in exactly one way.",
    ],
    tldr: [
      "熵告诉我们，常见的符号应该比罕见的少花比特。Huffman 编码用最直接的办法做到这一点：给常见的符号短码字，给罕见的符号长码字。码字一个接一个地写，中间没有分隔，所以任何一个码字都不能是另一个的开头，否则解码器分不清哪里结束；这等于把符号放在一棵分叉的树的末端，从树根走到末端的路线就是码字。Huffman 找到了造出最好的树的方法：把最罕见的两个符号合成一组，把这一组当作一个符号，再重复，直到只剩一棵树，于是越罕见的符号落得越深。在一次只编一个符号的编码里，这已经是最好的，平均每个符号比熵多不到 1 比特。它的弱点是每个符号至少要花整整 1 比特，对几乎肯定会出现的符号来说太浪费；下一课的算术编码解决了这个问题。",
      "Entropy tells us that common symbols should cost fewer bits than rare ones. Huffman coding does this in the most direct way: common symbols get short codewords and rare ones get long codewords. The codewords are written one after another with no gaps, so none may be the beginning of another, or the decoder could not tell where one ends. This is the same as putting the symbols at the tips of a branching tree, where the route from the root to a tip is the codeword. Huffman found how to build the best tree: join the two rarest symbols into a group, treat that group as one symbol, and repeat until a single tree is left, so the rarest symbols end up deepest. No code that handles one symbol at a time does better, and it averages less than 1 bit per symbol above the entropy. Its weakness is that every symbol costs at least one whole bit, which is wasteful for one that is almost certain; the next lesson, arithmetic coding, removes that limit.",
    ],
    needs: ["entropy"],
    milestones: ["huffman", "lz77", "jpeg", "png"],

    render() {
      return {
        idea: `
          <p>${L(
            `上一模块说：概率为 p 的符号理想上花 −log₂ p 比特。但码字（分给一个${term("symbol")}的那串比特）只能是整数个比特，而且解码器要能把一长串比特切回一个个符号。怎样设计这样的码？`,
            `The previous module said a symbol with probability p ideally costs −log₂ p bits. But a codeword (the bit string given to one ${term("symbol")}) must be a whole number of bits, and the decoder has to cut one long run of bits back into symbols. How do we design such a code?`)}</p>
          ${note("example", "<p>" + L(
            "坏例子：A=0，B=01，C=1。收到 <code>01</code> 时，它是 “B” 还是 “A C”？无法判断，因为 A 的码字 0 是 B 的码字 01 的开头。",
            "A bad code: A=0, B=01, C=1. Given <code>01</code>, is it “B” or “A C”? You cannot tell, because A's codeword 0 is the beginning of B's codeword 01.") + "</p>")}
          <p>${L(
            `解决办法是${term("prefix-code")}：没有任何码字是另一个码字的开头。前缀码正好对应一棵${term("binary-tree")}——符号放在叶子上，从根走到叶子，左拐写 0，右拐写 1。解码时从根出发按比特走，碰到叶子就输出一个符号并回到根。`,
            `The fix is a ${term("prefix-code")}: no codeword is the beginning of another. A prefix code is exactly a ${term("binary-tree")} with symbols at the leaves; the path from the root to a leaf, writing 0 for left and 1 for right, is the codeword. To decode, start at the root, follow the bits, and whenever you reach a leaf, output its symbol and jump back to the root.`)}</p>
          <p>${L(
            `剩下的问题是：哪棵树的平均${term("code-length")}最短？Huffman 给出一个贪心（每一步只做眼前最划算的选择）的答案：<b>最罕见的两个符号总可以放在最深处，做一对兄弟</b>。把它们合并成一个“权重为两者之和”的新节点，问题就少了一个符号，然后重复。`,
            `The remaining question: which tree has the shortest average ${term("code-length")}? Huffman's answer is greedy, meaning each step simply makes the locally best choice: <b>the two rarest symbols can always be placed as sibling leaves at the very bottom</b>. Merge them into one node whose weight is their sum, and the problem has one symbol fewer. Repeat.`)}</p>
          ${note("key", "<p>" + L(
            `${term("huffman-code")}在“每个符号单独编码”的方法中是最优的，平均码长落在 [H, H+1) 之间，H 是${term("entropy")}。弱点也来自“整数比特”：一个概率 0.95 的符号信息量只有 0.07 比特，Huffman 却至少要给它 1 比特。下一个模块的${term("arithmetic-coding")}解决了这个问题。`,
            `The ${term("huffman-code")} is optimal among codes that encode each symbol on its own; its average length lies in [H, H+1), where H is the ${term("entropy")}. Its weakness comes from whole bits: a symbol with probability 0.95 carries only 0.07 bits of information, but Huffman must still give it at least 1 bit. ${term("arithmetic-coding", "Arithmetic coding")}, the next module, removes that limit.`) + "</p>")}`,

        play: `
          <div class="toy" data-huffman-play>
            ${guide({
              shows: L("Huffman 给常见符号短码、罕见符号长码。这里你输入一段消息，立刻看到它的树、码表、编出的比特串，以及比“每个符号等长”的码省了多少比特。",
                "Huffman gives common symbols short codes and rare symbols long codes. Type a message and you immediately see its tree, its code table, the bits it becomes, and how many bits it saves over giving every symbol the same length."),
              tries: [
                { do: L("先看已载入的 ABRACADABRA 的码表：A 和 C 各得到几比特？", "Start with ABRACADABRA (already loaded). In the table, how many bits do A and C get?"),
                  see: L("A 出现 5 次，码字是 <code>0</code>，只有 1 比特；C 和 D 只出现 1 次，各要 3 比特。总共 23 比特，而等长码要 33 比特，省了 30%。B 和 R（各 2 次）也是 3 比特，为什么不更短？因为码长只能是整数：在这棵树上，A 之后已没有 2 比特的空位。另一种合法的树给 B 2 比特，却把 C、D 推到 4 比特，总数还是 23。Huffman 保证的是<b>总数</b>最小。",
                    "A appears 5 times and gets the 1-bit codeword <code>0</code>; C and D appear once and need 3 bits each. In total 23 bits, versus 33 for the fixed-length code: 30% fewer. B and R (2 times each) also get 3 bits. Why not shorter? Lengths must be whole numbers, and on this tree no 2-bit slot is left after A. Another valid tree gives B 2 bits but pushes C and D down to 4 bits, and the total is still 23. What Huffman guarantees is the smallest <b>total</b>.") },
                { do: L("点预设 AAAAAAAAAB（一个符号几乎占满）。", "Click the preset AAAAAAAAAB (one symbol almost everywhere)."),
                  set: { target: '[data-preset="AAAAAAAAAB"]', value: "click" },
                  see: L("Huffman 总共 10 比特，和等长码一样，一点没省。熵说平均只需 0.469 比特，但每个符号至少要 1 比特。这正是 Huffman 的弱点，下一模块的算术编码来解决。",
                    "Huffman needs 10 bits, the same as the fixed-length code: no savings at all. The entropy says 0.469 bits per symbol would be enough, but every symbol costs at least 1 bit. That is Huffman's weak spot, fixed by arithmetic coding in the next module.") },
                { do: L("点 ABCDEFGH（每个字母都只出现一次）。", "Click ABCDEFGH (every letter appears once)."),
                  set: { target: '[data-preset="ABCDEFGH"]', value: "click" },
                  see: L("所有码字都是 3 比特，24 = 24，没有节省。没有哪个符号更常见，就没有谁值得更短的码。",
                    "Every codeword is 3 bits, 24 = 24, no savings. When no symbol is more common than another, none deserves a shorter code.") },
                { do: L("点“残差”：一串用空格隔开的小预测误差，大部分是 0。“计数方式”会自动变成“按词”，每个数字算一个符号。", "Click Residuals: small prediction errors separated by spaces, mostly 0. “Count by” switches to words, so each number is one symbol."),
                  set: { target: '[data-preset^="0 0 1"]', value: "click" },
                  see: L("0 出现 16 次中的 10 次，只要 1 比特。总共 28 比特，而等长码要 48 比特。这就是图像编码器先“预测”的原因：预测好时残差大多是 0，Huffman 就能大量省比特。",
                    "0 appears 10 times out of 16 and costs just 1 bit. The total is 28 bits versus 48 for the fixed-length code. This is why image coders predict first: good predictions leave mostly zeros, which Huffman codes very cheaply.") },
                { do: L("现在输入你自己的消息，比如 <code>banana bandana</code>。按字母计数时，空格也是一个符号，显示为 ␣。", "Now type your own message, for example <code>banana bandana</code>. When counting by letters, the space is a symbol too, shown as ␣."),
                  set: { target: "[data-text]", value: "banana bandana" },
                  see: L("输入框下面那行会告诉你：14 个符号，5 种。a 出现 6 次，只要 1 比特；只出现 1 次的空格 ␣ 和 d 要 4 比特。Huffman 共 28 比特，等长码要 42 比特，少了 33%。",
                    "The line under the box tells you: 14 symbols of 5 kinds. a appears 6 times and needs just 1 bit; the space ␣ and d appear once and need 4 bits. Huffman uses 28 bits versus 42 for the fixed-length code: 33% fewer.") },
              ],
              reassure: L("不必弄懂每个数字。主要看两件事：常见符号的码字是不是更短，以及最下面那句“省了多少”。", "You don't need to follow every number. Watch two things: do common symbols get shorter codewords, and what does the one-line summary at the bottom say."),
            })}
            <div class="toy-row">
              <label>${L("消息", "Message")}<input type="text" data-text value="${presets[0]}" spellcheck="false"></label>
              <div class="seg" role="group" aria-label="${L("预设", "Presets")}">${presets.map(text =>
                `<button type="button" data-preset="${text}">${text === residuals ? L("残差", "Residuals") : text}</button>`).join("")}</div>
            </div>
            <div class="toy-row">
              <span>${L("计数方式：", "Count by:")}</span>
              <div class="seg" role="group" aria-label="${L("计数方式", "Count by")}">
                <button type="button" data-mode="letters">${L("字母（每个字符一个符号）", "letters (each character is a symbol)")}</button>
                <button type="button" data-mode="words">${L("词（按空格切开）", "words (split at spaces)")}</button>
              </div>
            </div>
            <p class="toy-hint" data-message-info></p>
            <div class="two-col">
              <div><p class="toy-hint"><b>${L("Huffman 树", "Huffman tree")}</b>${L("：从顶上的根走到某个符号，沿途的 0/1 就是它的码字。", ": walk from the root at the top down to a symbol; the 0s and 1s along the way are its codeword.")}</p>
                <div data-final-tree></div></div>
              <div><p class="toy-hint"><b>${L("码表", "Code table")}</b>${L("：“码长”是 Huffman 实际给的比特数；−log₂ p 是熵模块里的理想代价（可以是小数）。码长只能是整数，所以只能接近它。",
                ": Length is the number of bits Huffman actually gives; Ideal bits (−log₂ p) is the ideal cost from the entropy module (it can be fractional). Lengths must be whole numbers, so they can only come close.")}</p>
                <div data-code-table></div></div>
            </div>
            ${treeLegend()}
            <p class="toy-hint"><b>${L("编出的比特串", "The encoded bits")}</b>${L("：每个色块是一个符号，按消息顺序排列。上面的灰色小字是符号，下面的粗体是它的码字（真正写出的比特）。",
              ": each colored chip is one symbol, in message order. The small grey label on top is the symbol; the bold digits below are its codeword (the bits actually written).")}</p>
            <div data-bits style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0"></div>
            <p class="toy-hint" style="margin-bottom:2px"><b>${L("解码器实际收到的：", "What the decoder actually receives:")}</b>${L("只有这串 0 和 1，没有分隔符也没有标签。", " only this run of 0s and 1s, with no separators or labels.")}</p>
            <p class="readout" data-raw-bits style="word-break:break-all;font-family:var(--mono)"></p>
            <div data-huffman-stats></div>
            <p class="readout" data-huffman-verdict></p>
          </div>`,

        build: `
          <p>${L(
            `算法用一个${term("priority-queue")}保存所有“还没有父节点”的树，每轮取出最轻的两棵合并。下面一步一步地运行它，消息与上面的玩具相同。`,
            `The algorithm keeps every tree that has no parent yet in a ${term("priority-queue")} and, each round, merges the two lightest. Step through it below, on the same message as the toy above.`)}</p>
          <div class="toy" data-huffman-build>
            ${guide({
              shows: L("Huffman 树是怎样从下往上“长”出来的：每轮把两个最罕见的合在一起，罕见的符号因此被压到最深处，码字最长。",
                "How the Huffman tree grows from the bottom up: each round joins the two rarest items, so rare symbols get pushed deepest and end up with the longest codewords."),
              tries: [
                { do: L("按一次“下一步”。", "Press Next step once."),
                  set: { target: '[data-step="next"]', value: "next:1" },
                  see: L("（以 ABRACADABRA 为例）C 和 D 变成浅绿：它们各只出现 1 次，是最轻的两个。说明文字最后会写出正在执行的代码行；图旁边（窄屏上是下方）的代码框里，同一行也会高亮。",
                    "(For ABRACADABRA) C and D turn light green: each appears only once, so they are the two lightest. The end of the explanation names the line of code running now; the same line is highlighted in the code box next to the picture (below it on a narrow screen).") },
                { do: L("再按一次“下一步”。", "Press Next step again."),
                  set: { target: '[data-step="next"]', value: "next:1" },
                  see: L("C 和 D 被挂到一个深绿圆圈下面，圆圈上写 2（= 1 + 1）。现在它们被当成一个整体，参加以后的比较。",
                    "C and D now hang under a dark-green circle labeled 2 (= 1 + 1). From now on they count as one item in later comparisons.") },
                { do: L("一直按到最后一步。", "Keep pressing until the last step."),
                  set: { target: '[data-step="next"]', value: "next:20" },
                  see: L("只剩一棵树，与上面玩具里的树相同。A（出现 5 次）就挂在根下面，码字 1 比特；C、D 在最深处，码字 3 比特。",
                    "One tree is left, the same as the tree in the toy above. A (5 times) hangs right under the root with a 1-bit codeword; C and D are at the bottom with 3 bits.") },
              ],
              reassure: L("不必记住每个数字。只要看：每轮亮起的，总是当前最小的两个数（有并列时任选其一都行，说明里会讲）。在上面的玩具里换一条消息，这里会从头开始。",
                "You don't need to track every number. Just check that each round lights up the two smallest numbers on screen (when there is a tie, either choice is fine; the explanation says so). Change the message in the toy above and this walk-through restarts on it."),
            })}
            <p class="toy-hint" data-build-message></p>
            ${stepperControls()}
            <div class="walk">
              <div class="walk-state"><div data-forest></div>${treeLegend(true)}<p class="explain" data-explain></p></div>
              ${pseudo(code)}
            </div>
          </div>
          <p>${L(
            "有了树，编码就是查表（每个符号 → 它的路径），解码就是沿树走。为什么贪心是对的？在任何最优树里，最深的一对兄弟叶子都可以换成最罕见的两个符号，而平均码长不会变大；合并后剩下的问题与原问题结构相同，于是可以归纳。",
            "Once the tree exists, encoding is a table lookup (symbol → its path) and decoding is a walk down the tree. Why is greedy right? In any optimal tree, the deepest pair of sibling leaves can be swapped for the two rarest symbols without increasing the average length, and after merging them the smaller problem has the same shape, so induction finishes the proof.")}</p>
          ${note("warn", "<p>" + L(
            "解码器也需要这棵树。实际格式（如 DEFLATE、JPEG）只把码长信息写进码流，再按固定规则重建同一套码（规范 Huffman 码）。这部分开销在短消息上可能比省下的还多。",
            "The decoder needs the tree too. Real formats such as DEFLATE and JPEG write only code-length information, not the codes themselves, into the stream and rebuild the same code by a fixed rule (canonical Huffman codes). For a short message this overhead can exceed the savings.") + "</p>")}`,

        remember: [
          L("前缀码 = 叶子上放符号的二叉树，可以无分隔地解码。", "A prefix code is a binary tree with symbols at the leaves; it decodes without separators."),
          L("Huffman 反复合并两个最轻的节点，得到最优的逐符号前缀码。", "Huffman repeatedly merges the two lightest nodes, giving the best symbol-by-symbol prefix code."),
          L("平均码长在 [H, H+1) 内；高概率符号会浪费比特，因为每个符号至少 1 比特。", "Average length is within [H, H+1); highly probable symbols waste bits because every symbol costs at least 1 bit."),
        ],

        check: [
          {
            q: L("码 {A=0, B=10, C=11} 是前缀码吗？", "Is the code {A=0, B=10, C=11} a prefix code?"),
            options: [L("是", "Yes"), L("不是", "No")],
            answer: 0,
            why: L("没有任何码字是另一个的开头：0 不是 10 或 11 的开头。比特串 <code>01011</code> 只能切成 A B C。", "No codeword begins another: 0 does not start 10 or 11. The bits <code>01011</code> can only split as A B C."),
            hint: L("检查每对码字：是否有一个是另一个的开头？", "Check every pair: does one codeword start another?"),
          },
          {
            q: L("消息 “AAAAAAAAAB” 的熵约 0.47 比特/符号。Huffman 平均要花多少？", "The message “AAAAAAAAAB” has entropy of about 0.47 bits per symbol. What does Huffman spend on average?"),
            options: [L("约 0.47 比特", "About 0.47 bits"), L("正好 1 比特", "Exactly 1 bit"), L("2 比特", "2 bits")],
            answer: 1,
            why: L("只有两个符号时，树只有两片叶子，每个符号都是 1 比特。浪费的 0.53 比特正是算术编码要拿回来的。", "With two symbols the tree has two leaves, so every symbol costs 1 bit. The wasted 0.53 bits are what arithmetic coding wins back."),
          },
        ],
      };
    },

    mount(root) {
      const play = root.querySelector("[data-huffman-play]");
      const input = play.querySelector("[data-text]");
      const build = root.querySelector("[data-huffman-build]");
      let walker;
      let currentSteps = [];
      let mode = "letters";

      const leaves = n => !n ? [] : n.symbol !== undefined ? [esc(n.symbol)] : [...leaves(n.left), ...leaves(n.right)];
      const name = n => n.symbol !== undefined ? "“" + esc(n.symbol) + "”" : L("子树 {", "subtree {") + leaves(n).join(", ") + "}";
      const codeNote = lines => {
        if (!lines.length) return "";
        const nums = lines.map(l => l + 1);
        const label = nums.length > 1 ? L(`代码第 ${nums[0]}–${nums[nums.length - 1]} 行`, `Code lines ${nums[0]}–${nums[nums.length - 1]}`) : L(`代码第 ${nums[0]} 行`, `Code line ${nums[0]}`);
        return '<br><small style="color:#53636a">▸ ' + label + L("：", ": ") + lines.map(l => "<code>" + esc(code[l].trim()) + "</code>").join(" ") + "</small>";
      };

      const explainStep = (step, i, steps) => {
        if (step.empty) return L("还没有消息，所以没有树可建。在上面的玩具里输入几个字符，或点一个预设。", "There is no message yet, so there is nothing to build. Type a few characters in the toy above or click a preset.");
        if (i === 0) return L("开始：每个符号自己是一棵小树（方框），下面的数字是它出现的次数。按次数从小到大排好，最罕见的在左边。按“下一步”。",
          "Start: every symbol is its own tiny tree (a box); the number under it is how often it appears. They are sorted lightest first, so the rarest are on the left. Press Next step.");
        if (step.single) return L("只有一种符号时树只有一片叶子。真正的 Huffman 会给它 0 比特（解码器根本不用读），这里为了让比特串可见，给它一个 1 比特的码字 0。", "With only one kind of symbol the tree has a single leaf. Strict Huffman would give it 0 bits (the decoder need not read anything); here it gets the 1-bit codeword 0 so the bitstream stays visible.");
        if (i === steps.length - 1) {
          const codes = codesOf(step.forest[0]);
          const list = [...codes.entries()].sort((x, y) => x[1].length - y[1].length).map(([sym, c]) => "<b>" + esc(sym) + "</b>=<code>" + c + "</code>").join(L("，", ", "));
          return L("只剩一棵树：完成。从根走到每片叶子，沿途的 0/1 就是码字：" + list + "。出现次数多的符号离根近，码字短。",
            "Only one tree is left, so we are done. Walking from the root to each leaf and writing down the 0s and 1s gives the codewords: " + list + ". Frequent symbols sit near the root and get short codes.");
        }
        const [a, b] = step.pair;
        const left = step.forest.length;
        if (step.merged) {
          return L(`把它们挂到一个新的圆圈（深绿）下，圆圈的权重是 ${a.weight} + ${b.weight} = ${step.merged.weight}。${name(a)} 走 0 分支，${name(b)} 走 1 分支，所以它们里面每个符号的码字都多了 1 比特。${left > 1 ? `新的树按权重放回队列里排好，所以它可能挪到别的位置。队列里还剩 ${left} 棵树。` : "这就是根，只剩一棵树了。"}`,
            `Join them under a new (dark-green) circle of weight ${a.weight} + ${b.weight} = ${step.merged.weight}. ${name(a)} takes the 0 branch and ${name(b)} the 1 branch, so every symbol inside them gets one more bit in its codeword. ${left > 1 ? `The new tree goes back into the line, sorted by its weight, so it may move to a different spot. ${left} trees are left in the queue.` : "This is the root: only one tree is left."}`);
        }
        if (left === 2) {
          const maxLeaf = Math.max(...steps[0].forest.map(t => t.weight));
          const top = [a, b].filter(t => t.symbol !== undefined);
          const most = top.filter(t => t.weight === maxLeaf);
          return L(`只剩两棵树：${name(a)}（${a.weight}）和${name(b)}（${b.weight}）。它们会被合并成根。` +
              (top.length ? `${top.map(name).join("、")}${most.length ? "出现得最多，" : ""}会直接挂在根下面，码字只有 1 比特。` : ""),
            `Only two trees are left: ${name(a)} (${a.weight}) and ${name(b)} (${b.weight}). They are joined to make the root. ` +
              (top.length ? `${top.map(name).join(" and ")}${most.length ? ", which appears most often," : ""} ends up right under the root with a 1-bit codeword.` : ""));
        }
        const ties = step.forest.slice(2).filter(t => t.weight === b.weight).length;
        const tieCount = ties + 1 + (a.weight === b.weight ? 1 : 0);
        const tie = ties ? L(`这里有 ${tieCount} 个权重都是 ${b.weight}：任选哪个都行，总比特数一样；这个版本取最左边的（最早进队的）。`,
          ` Note: ${tieCount} items weigh ${b.weight}. Picking any of them works and gives the same total bits; this version takes the leftmost ones (those that joined the line first).`) : "";
        return L(`取出当前最轻的两个：${name(a)}（${a.weight}）和${name(b)}（${b.weight}）。它们是眼下最罕见的，所以应该放到树的更深处，拿更长的码字。`,
          `Take out the two lightest right now: ${name(a)} (${a.weight}) and ${name(b)} (${b.weight}). They are the rarest right now, so they belong deeper in the tree, where codewords are longer.`) + tie;
      };

      const renderStep = (step, i) => {
        build.querySelector("[data-forest]").innerHTML = step.empty
          ? '<p class="toy-hint" style="padding:24px 0;text-align:center">' + L("（没有消息）", "(no message)") + "</p>"
          : forestSvg(step.forest, step);
        build.querySelector("[data-explain]").innerHTML = explainStep(step, i, currentSteps) + (step.empty ? "" : codeNote(step.line));
        highlightLines(build, step.empty ? [] : step.line);
      };
      const setSteps = steps => {
        currentSteps = steps;
        if (walker) walker.refresh(steps);
        else walker = stepper(build, { steps, render: renderStep });
      };

      const draw = () => {
        const data = tokenize(input.value, mode);
        play.querySelectorAll("[data-preset]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.preset === input.value)));
        play.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
        const info = play.querySelector("[data-message-info]");
        const how = mode === "words"
          ? L("（按空格切开：每个词或数字是一个符号）", " (split at spaces: each word or number is one symbol)")
          : L("（逐个字符计数；空格显示为 ␣）", " (counted character by character; a space shows as ␣)");
        if (!data.length) {
          const placeholder = text => '<p class="toy-hint" style="padding:12px;border:1px dashed #b7c5be;border-radius:6px;text-align:center">' + text + "</p>";
          info.innerHTML = L("你的消息：空的。", "Your message: empty.");
          play.querySelector("[data-final-tree]").innerHTML = placeholder(L("输入一条消息，这里就会出现它的树。", "Type a message to see its tree."));
          play.querySelector("[data-code-table]").innerHTML = placeholder(L("输入一条消息，这里就会出现码表。", "Type a message to see its code table."));
          play.querySelector("[data-bits]").innerHTML = "";
          play.querySelector("[data-raw-bits]").textContent = "—";
          play.querySelector("[data-huffman-stats]").innerHTML = "";
          play.querySelector("[data-huffman-verdict]").textContent = L("消息是空的：输入几个字符，或点一个预设。", "The message is empty: type a few characters or click a preset.");
          build.querySelector("[data-build-message]").innerHTML = L("还没有消息可以演示：在上面的玩具里输入一条消息。", "Nothing to build yet: type a message in the toy above.") +
            ' <button type="button" data-use-default>' + L("用 ABRACADABRA", "Use ABRACADABRA") + "</button>";
          setSteps([{ empty: true }]);
          return;
        }
        const map = counts(data);
        const n = data.length;
        info.innerHTML = L(`你的消息：${n} 个符号，${map.size} 种${how}。`,
          `Your message: ${n} symbol${n > 1 ? "s" : ""} of ${map.size} kind${map.size > 1 ? "s" : ""}${how}.`) +
          (mode === "words" && map.size === 1 && n === 1 ? L(" 整条消息只算一个符号，试试切换到“字母”。", " The whole message is one symbol; try switching to letters.") : "");
        const steps = huffmanSteps(data);
        const rootNode = steps[steps.length - 1].forest[0];
        const codes = codesOf(rootNode);
        const rows = [...map.entries()].sort((a, b) => b[1] - a[1]);
        play.querySelector("[data-final-tree]").innerHTML = forestSvg([rootNode]);
        play.querySelector("[data-code-table]").innerHTML = table(
          [L("符号", "Symbol"), L("次数", "Count"), L("码字", "Codeword"), L("码长", "Length"),
            '<span title="−log₂ p">' + L("理想比特", "Ideal bits") + "</span>"],
          rows.map(([s, c]) => [esc(s), c, "<code>" + codes.get(s) + "</code>", codes.get(s).length, (-Math.log2(c / n)).toFixed(2)]),
          { compact: true });
        const palette = ["#e9eff7", "#e8f3e9", "#f0ebf7", "#f6ecdd", "#f7eaf0", "#eceff0"];
        const order = rows.map(r => r[0]);
        play.querySelector("[data-bits]").innerHTML = data.map(s =>
          '<span title="' + esc(s) + " → " + codes.get(s) + '" style="display:inline-flex;flex-direction:column;align-items:center;background:' + palette[order.indexOf(s) % palette.length] + ';padding:1px 5px;border-radius:4px;line-height:1.25">' +
          '<small style="color:#53636a;font-size:.72rem">' + esc(s) + '</small><b style="font-family:var(--mono)">' + codes.get(s) + "</b></span>").join("");
        play.querySelector("[data-raw-bits]").textContent = data.map(s => codes.get(s)).join("");
        const total = data.reduce((sum, s) => sum + codes.get(s).length, 0);
        const h = entropyOf(data);
        const fixed = Math.max(1, Math.ceil(Math.log2(map.size)));
        const fixedTotal = n * fixed;
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        play.querySelector("[data-huffman-stats]").innerHTML =
          '<p class="toy-hint" style="margin:10px 0 0"><b>' + L("整条消息的总比特数", "Total bits for the whole message") + "</b>" + L("：越少越好。", " (fewer is better)") + "</p>" +
          '<div class="stat-row" style="margin-top:4px">' +
          stat(L("等长码", "Fixed-length code"), fixedTotal) +
          stat("Huffman", total) + "</div>" +
          '<p class="toy-hint" style="margin:6px 0 0"><b>' + L("平均每个符号的比特数", "Average bits per symbol") + "</b>" + L("：熵（只按各符号的次数算）是逐个符号编码无法低于的下限。", " (the entropy, computed from the symbol counts alone, is a floor no symbol-by-symbol code can go below)") + "</p>" +
          '<div class="stat-row" style="margin-top:4px">' +
          stat(L("等长码", "Fixed-length code"), fixed) +
          stat("Huffman", (total / n).toFixed(3)) +
          stat(L("熵 H（下限）", "Entropy H (the limit)"), h.toFixed(3)) + "</div>";
        const fixedWhy = map.size === 1
          ? L(`等长码：只有 1 种符号，每个用 1 比特，共 ${n} 个符号 = ${fixedTotal} 比特。`,
            `Fixed-length code: the 1 kind of symbol gets 1 bit, times ${n} symbol${n > 1 ? "s" : ""} = ${fixedTotal} bits.`)
          : L(`等长码：${map.size} 种符号每个都用 ${fixed} 比特，共 ${n} 个符号 = ${fixedTotal} 比特。`,
            `Fixed-length code: each of the ${map.size} kinds of symbol gets ${fixed} bit${fixed > 1 ? "s" : ""}, times ${n} symbols = ${fixedTotal} bits.`);
        const equal = new Set(map.values()).size === 1;
        let verdict;
        if (total < fixedTotal) {
          const pct = Math.round(100 * (1 - total / fixedTotal));
          verdict = L(`Huffman 只用 ${total} 比特，少了 ${pct}%。平均每符号 ${(total / n).toFixed(2)} 比特，只比熵这个下限多 ${(total / n - h).toFixed(2)}。`,
            `Huffman uses only ${total} bits, ${pct}% fewer. That is ${(total / n).toFixed(2)} bits per symbol, just ${(total / n - h).toFixed(2)} above the entropy limit.`);
        } else if (map.size === 1) {
          verdict = L("只有一种符号：解码器其实什么都不用读，真正的 Huffman 会给它 0 比特。码表里显示 1 比特的码字 0，只是为了让你看到一些比特。",
            "Only one kind of symbol: the decoder need not read anything, so strict Huffman would spend 0 bits. The table shows a 1-bit codeword only so you can see some bits.");
        } else if (equal) {
          verdict = L("Huffman 没有省比特：每种符号出现得一样多，没有谁值得更短的码。", "Huffman saves nothing here: every symbol is equally common, so none deserves a shorter code.");
        } else if (map.size > 2) {
          verdict = L("Huffman 没有省比特：各符号的次数差别太小，给谁短码都不划算。", "Huffman saves nothing here: the counts are too even for shorter codes to pay off.");
        } else {
          verdict = L(`Huffman 没有省比特：每个符号至少要 1 比特，可熵说平均 ${h.toFixed(2)} 比特就够了。这个差距要靠算术编码来拿回。`,
            `Huffman saves nothing here: every symbol costs at least 1 bit, while the entropy says ${h.toFixed(2)} bits on average would be enough. Arithmetic coding wins that gap back.`);
        }
        play.querySelector("[data-huffman-verdict]").innerHTML = fixedWhy + L("", " ") + verdict;
        build.querySelector("[data-build-message]").innerHTML = L("正在演示的消息：", "Message being built: ") + "<code>" + esc(input.value.trim()) + "</code>" +
          L("（在上面的玩具里修改）", " (change it in the toy above)") +
          (input.value.trim() === presets[0] && mode === "letters" ? "" : ' <button type="button" data-use-default>' + L("换回 ABRACADABRA（提示里的例子）", "Back to ABRACADABRA (the example the hints describe)") + "</button>");
        setSteps(steps);
      };

      // Until the learner picks a mode, a list of numbers counts by words and anything else by letters.
      let modePicked = false;
      const autoMode = text => /^-?\d+(\s+-?\d+)+$/.test(text.trim()) ? "words" : "letters";
      input.addEventListener("input", () => {
        if (!modePicked) mode = autoMode(input.value);
        // Word mode makes no sense without spaces: the whole message would be one symbol.
        if (mode === "words" && !/\s/.test(input.value.trim())) mode = "letters";
        draw();
      });
      play.addEventListener("click", event => {
        const preset = event.target.closest("[data-preset]");
        const modeButton = event.target.closest("[data-mode]");
        if (preset) {
          input.value = preset.dataset.preset;
          modePicked = false;
          mode = autoMode(input.value);
          draw();
        } else if (modeButton) {
          mode = modeButton.dataset.mode;
          modePicked = true;
          draw();
        }
      });
      build.addEventListener("click", event => {
        if (!event.target.closest("[data-use-default]")) return;
        input.value = presets[0];
        mode = "letters";
        modePicked = false;
        draw();
      });
      draw();
    },
  });
})();
