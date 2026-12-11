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
  const tokenize = text => text.trim().includes(" ") ? text.trim().split(/\s+/) : [...text.trim()];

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
    return '<svg class="chart tree" viewBox="0 0 ' + width + " " + height + '" style="max-width:' + Math.max(260, width * 1.15) + 'px" role="img" aria-label="Huffman forest">' + svgEdges + svgNodes + "</svg>";
  }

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
            `剩下的问题是：哪棵树的平均${term("code-length")}最短？Huffman 给出一个贪心（每一步只做眼前最划算的选择）的答案：<b>最罕见的两个符号应该是最深处的一对兄弟</b>。把它们合并成一个“权重为两者之和”的新节点，问题就少了一个符号，然后重复。`,
            `The remaining question: which tree has the shortest average ${term("code-length")}? Huffman's answer is greedy, meaning each step simply makes the locally best choice: <b>the two rarest symbols should be sibling leaves at the very bottom</b>. Merge them into one node whose weight is their sum, and the problem has one symbol fewer. Repeat.`)}</p>
          ${note("key", "<p>" + L(
            `${term("huffman-code")}在“每个符号单独编码”的方法中是最优的，平均码长落在 [H, H+1) 之间，H 是${term("entropy")}。弱点也来自“整数比特”：一个概率 0.95 的符号信息量只有 0.07 比特，Huffman 却至少要给它 1 比特。下一个模块的${term("arithmetic-coding")}解决了这个问题。`,
            `The ${term("huffman-code")} is optimal among codes that encode each symbol on its own; its average length lies in [H, H+1), where H is the ${term("entropy")}. Its weakness comes from whole bits: a symbol with probability 0.95 carries only 0.07 bits of information, but Huffman must still give it at least 1 bit. ${term("arithmetic-coding", "Arithmetic coding")}, the next module, removes that limit.`) + "</p>")}`,

        play: `
          <div class="toy" data-huffman-play>
            <p class="toy-hint">${L("输入一段消息（含空格时按空格切分，每个词或数字算一个符号）。看最终的树、码表和编出的比特串。对比每行的“码长”和 −log₂ p：码长只能是整数，只能近似理想值，所以平均码长不低于熵；只有每个 p 都是 1/2 的整数次幂时才正好相等。最后一个预设是一串小的预测误差（残差）。",
              "Type a message (if it contains spaces, each space-separated word or number is one symbol). See the final tree, the code table, and the bitstream the message becomes. Compare each row's Length with −log₂ p: lengths must be whole numbers, so they only approximate the ideal cost and the average never falls below the entropy; it equals it only when every p is a power of 1/2. The last preset is a list of small prediction errors (residuals).")}</p>
            <div class="toy-row">
              <label>${L("消息", "Message")}<input type="text" data-text value="${presets[0]}" spellcheck="false"></label>
              <div class="seg" role="group" aria-label="${L("预设", "Presets")}">${presets.map(text =>
                `<button type="button" data-preset="${text}">${text.length > 12 ? L("残差", "Residuals") : text}</button>`).join("")}</div>
            </div>
            <div class="two-col"><div data-final-tree></div><div data-code-table></div></div>
            <p class="readout" data-bits style="word-break:break-all"></p>
            <div class="stat-row" data-huffman-stats></div>
          </div>`,

        build: `
          <p>${L(
            `算法用一个${term("priority-queue")}保存所有“还没有父节点”的树。逐步运行它（消息与上面的玩具相同）：浅绿色是本轮取出的两个最轻节点，深绿色是合并出的新节点。`,
            `The algorithm keeps every tree that has no parent yet in a ${term("priority-queue")}. Step through it below, on the same message as the toy above. Light green marks the two lightest nodes taken out this round; dark green is the new node made from them.`)}</p>
          <div class="toy" data-huffman-build>
            ${stepperControls()}
            <div class="walk">
              <div class="walk-state"><div data-forest></div><p class="explain" data-explain></p></div>
              ${pseudo([
                "function HUFFMAN(counts):",
                "  Q ← priority queue of leaves, one per symbol, keyed by count",
                "  while Q has more than one tree:",
                "    // the two rarest trees become siblings",
                "    a ← Q.pop_min()",
                "    b ← Q.pop_min()",
                "    Q.push(node(weight = a.weight + b.weight, left = a, right = b))",
                "  return Q.pop_min()                // the root; read codes from paths",
              ])}
            </div>
          </div>
          <p>${L(
            "有了树，编码就是查表（每个符号 → 它的路径），解码就是沿树走。为什么贪心是对的？在任何最优树里，最深的一对兄弟叶子都可以换成最罕见的两个符号，而平均码长不会变大；合并后剩下的问题与原问题结构相同，于是可以归纳。",
            "Once the tree exists, encoding is a table lookup (symbol → its path) and decoding is a walk down the tree. Why is greedy right? In any optimal tree, the deepest pair of sibling leaves can be swapped for the two rarest symbols without increasing the average length, and after merging them the smaller problem has the same shape, so induction finishes the proof.")}</p>
          ${note("warn", "<p>" + L(
            "解码器也需要这棵树。实际格式（如 DEFLATE、JPEG）会把每个符号的码长写进码流，再按固定规则重建同一套码（规范 Huffman 码）。这部分开销在短消息上可能比省下的还多。",
            "The decoder needs the tree too. Real formats such as DEFLATE and JPEG write each symbol's code length into the stream and rebuild the same code by a fixed rule (canonical Huffman codes). For a short message this overhead can exceed the savings.") + "</p>")}`,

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

      const explainStep = (step, i, steps) => {
        if (i === 0) return L("每个符号是一片叶子，权重是它出现的次数，按权重从小到大排好。", "Each symbol is a leaf weighted by its count, sorted lightest first.");
        if (step.single) return L("只有一种符号时树只有一片叶子。真正的 Huffman 会给它 0 比特（解码器根本不用读），这里为了让比特串可见，给它一个 1 比特的码字 0。", "With only one kind of symbol the tree has a single leaf. Strict Huffman would give it 0 bits (the decoder need not read anything); here it gets the 1-bit codeword 0 so the bitstream stays visible.");
        if (i === steps.length - 1) return L("只剩一棵树：完成。从根到每片叶子的路径就是它的码字。出现次数多的符号离根近，码字短。", "Only one tree is left, so we are done. The path from the root to each leaf is its codeword. Frequent symbols sit near the root and get short codes.");
        const [a, b] = step.pair;
        const leaves = n => !n ? [] : n.symbol !== undefined ? [esc(n.symbol)] : [...leaves(n.left), ...leaves(n.right)];
        const name = n => n.symbol !== undefined ? "“" + esc(n.symbol) + "”" : L("子树 {", "subtree {") + leaves(n).join(", ") + "}";
        return step.merged
          ? L(`合并为权重 ${step.merged.weight} 的新节点并放回队列。${name(a)} 走 0 分支，${name(b)} 走 1 分支。`, `Merge them into a new node of weight ${step.merged.weight} and put it back. ${name(a)} takes the 0 branch, ${name(b)} the 1 branch.`)
          : L(`取出最轻的两个：${name(a)}（${a.weight}）和${name(b)}（${b.weight}）。`, `Take out the two lightest: ${name(a)} (${a.weight}) and ${name(b)} (${b.weight}).`);
      };

      const draw = () => {
        const data = tokenize(input.value);
        play.querySelectorAll("[data-preset]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.preset === input.value)));
        if (!data.length) return;
        const steps = huffmanSteps(data);
        currentSteps = steps;
        const rootNode = steps[steps.length - 1].forest[0];
        const codes = codesOf(rootNode);
        const map = counts(data);
        const n = data.length;
        const rows = [...map.entries()].sort((a, b) => b[1] - a[1]);
        play.querySelector("[data-final-tree]").innerHTML = forestSvg([rootNode]);
        play.querySelector("[data-code-table]").innerHTML = table(
          [L("符号", "Symbol"), L("次数", "Count"), L("码字", "Codeword"), L("码长", "Length"), "−log₂ p"],
          rows.map(([s, c]) => [esc(s), c, "<code>" + codes.get(s) + "</code>", codes.get(s).length, (-Math.log2(c / n)).toFixed(2)]),
          { compact: true });
        const palette = ["#e9eff7", "#e8f3e9", "#f0ebf7", "#f6ecdd", "#f7eaf0", "#eceff0"];
        const order = rows.map(r => r[0]);
        play.querySelector("[data-bits]").innerHTML = data.map(s =>
          '<span title="' + esc(s) + '" style="background:' + palette[order.indexOf(s) % palette.length] + ';padding:1px 2px;border-radius:3px;margin-right:1px">' + codes.get(s) + "</span>").join("");
        const total = data.reduce((sum, s) => sum + codes.get(s).length, 0);
        const h = entropyOf(data);
        const fixed = Math.max(1, Math.ceil(Math.log2(map.size)));
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        play.querySelector("[data-huffman-stats]").innerHTML =
          stat(L("定长码总比特", "Fixed-length total"), n * fixed) +
          stat(L("Huffman 总比特", "Huffman total"), total) +
          stat(L("Huffman 平均码长", "Huffman bits/symbol"), (total / n).toFixed(3)) +
          stat(L("熵 H（下界）", "Entropy H (bound)"), h.toFixed(3));

        const render = (step, i) => {
          build.querySelector("[data-forest]").innerHTML = forestSvg(step.forest, step);
          build.querySelector("[data-explain]").innerHTML = explainStep(step, i, currentSteps);
          highlightLines(build, step.line);
        };
        if (walker) walker.refresh(steps);
        else walker = stepper(build, { steps, render });
      };

      input.addEventListener("input", draw);
      play.querySelector(".seg").addEventListener("click", event => {
        const button = event.target.closest("[data-preset]");
        if (!button) return;
        input.value = button.dataset.preset;
        draw();
      });
      draw();
    },
  });
})();
