"use strict";

/* Entropy coding: Shannon, Huffman, arithmetic coding, ANS, LZ77. */

defineEntry("shannon", {
  short: ["Shannon 熵", "Shannon entropy"],
  parentNotes: {},
  hook: [
    "越常见的符号越不“意外”，就该花越少的比特；熵给出了平均最少要花多少。",
    "The more common a symbol, the less surprising it is and the fewer bits it should cost; entropy says how few bits are possible on average.",
  ],
  problem: () => [
    `摩尔斯电码早就给常用字母 E 配了最短的“·”，但这只是经验。1948 年以前，没有人能回答：一段数据<b>最少</b>要用多少比特才能${term("lossless")}地存下来？当有的符号常见、有的罕见时，“信息”该怎么量？`,
    `Morse code already gave the common letter E the shortest signal, a single dot, but only by rule of thumb. Before 1948 nobody could answer: what is the <b>fewest</b> bits needed to store some data ${term("lossless", "losslessly")}? And how do you measure “information” when some symbols are common and others rare?`,
  ],
  idea: () => [
    `Shannon 把信息看成“意外程度”。概率为 p 的事件，像是在玩“猜猜看”：每问一个是/否问题能把可能性砍掉一半，所以概率 1/8 的事件要问 3 次，即 ${term("information-content")} −log₂ p 比特。把它按出现频率取平均，就是${term("entropy")}。他证明了<b>任何无损编码的平均码长都不能低于熵，而且可以任意接近它</b>（${term("source-coding-theorem")}）。`,
    `Shannon treated information as surprise. Think of a guessing game: each yes/no question cuts the possibilities in half, so an event with probability 1/8 takes 3 questions. That is its ${term("information-content")}, −log₂ p bits. Averaged over how often each symbol occurs, it gives the ${term("entropy")}. He proved that <b>no lossless code can average fewer bits than the entropy, and codes can get as close to it as you like</b> (the ${term("source-coding-theorem")}).`,
  ],
  figure: () => {
    const cols = [
      { s: "0", p: "1/2", h: 100, bits: "0" },
      { s: "+1", p: "1/4", h: 50, bits: "10" },
      { s: "−1", p: "1/8", h: 25, bits: "110" },
      { s: "+2", p: "1/8", h: 25, bits: "111" },
    ];
    const x0 = 190, dx = 110, base = 130;
    return figSvg(620, 262,
      fig.text(10, base - 40, L("出现概率", "probability"), "fig-small fig-muted-text", "start") +
      fig.text(10, base + 22, L("残差值", "residual"), "fig-small fig-muted-text", "start") +
      fig.text(10, base + 46, L("−log₂ p", "−log₂ p"), "fig-small fig-muted-text", "start") +
      fig.text(10, base + 76, L("一种码字", "a codeword"), "fig-small fig-muted-text", "start") +
      fig.line(x0 - 50, base, x0 + 3 * dx + 50, base) +
      cols.map((c, i) => {
        const cx = x0 + i * dx, n = c.bits.length;
        return fig.box(cx - 28, base - c.h, 56, c.h, "", i === 0 ? "fig-box-accent" : "fig-box-blue") +
          fig.text(cx, base - c.h - 8, c.p, "fig-small fig-strong") +
          fig.text(cx, base + 22, c.s, "fig-strong") +
          fig.text(cx, base + 46, n + L(" 比特", n > 1 ? " bits" : " bit"), "fig-small fig-accent-text") +
          [...c.bits].map((b, k) => fig.box(cx - n * 10 + k * 20, base + 60, 20, 22, b, "fig-box-muted")).join("");
      }).join("") +
      fig.text(10, 250, L("平均 = ½·1 + ¼·2 + ⅛·3 + ⅛·3 = 1.75 比特/符号", "Average = ½·1 + ¼·2 + ⅛·3 + ⅛·3 = 1.75 bits/symbol"), "fig-small fig-strong fig-accent-text", "start") +
      fig.text(610, 250, L("对比：定长码 2 比特/符号", "vs. fixed-length code: 2 bits/symbol"), "fig-small fig-muted-text", "end"),
      L("四种残差的概率、信息量和码字", "Probabilities, information content, and codewords for four residual values"));
  },
  caption: () => [
    `例子里的符号是${term("residual")}（像素与预测值之差），0 最常见。概率每减半，信息量就多 1 比特。给 0 配 1 比特、罕见的配 3 比特，平均正好等于熵 1.75 比特，比每个符号都用 2 比特省了八分之一。`,
    `The symbols here are ${term("residual", "residuals")} (pixel minus its prediction), where 0 is most common. Each time the probability halves, the cost grows by one bit. Giving 0 one bit and the rare values three bits averages exactly the entropy, 1.75 bits, an eighth less than spending 2 bits on every symbol.`,
  ],
  how: [
    ["先给出一个概率模型：每种符号（例如每个残差值）出现的概率 p。", "Start from a probability model: the probability p of each symbol, such as each residual value."],
    ["每个符号的理想代价是 −log₂ p 比特：越常见越便宜。", "Each symbol's ideal cost is −log₂ p bits: the more common, the cheaper."],
    ["按概率加权平均这些代价，得到熵 H = Σ p·(−log₂ p)。", "Average those costs weighted by probability to get the entropy H = Σ p·(−log₂ p)."],
    ["把熵和定长码比较：差距就是好的编码器能省下的冗余。", "Compare the entropy with a fixed-length code: the gap is the redundancy a good coder can remove."],
  ],
  tradeoff: () => [
    `熵是一个<b>极限</b>，不是一个算法：它说明能压到多少，却没说怎么造出这样的码。而且熵取决于你假设的概率：单看像素值，自然图像的熵很高；知道邻居之后，当前像素就没那么意外了。所以“能压多少”最终取决于${term("probability-model")}有多准，这正是后来所有预测和变换方法要解决的问题。`,
    `Entropy is a <b>limit</b>, not an algorithm: it says how far you can compress but not how to build the code. And it depends on the probabilities you assume. Looked at one by one, the pixels of a natural image have high entropy; once you know the neighbors, the current pixel is much less surprising. So how far you can go comes down to how good the ${term("probability-model")} is, which is what every later prediction and transform method works on.`,
  ],
  legacy: () => [
    `此后每个熵编码器都以熵为标尺：Huffman 码是逐符号能做到的最好，算术编码和 ANS 几乎贴着熵。Shannon 把同样的思路推广到有损压缩（1948 年论文已提出，1959 年系统化），就是${term("rate-distortion")}理论。今天的学习型编解码器训练时压低的码率项是${term("cross-entropy")}，本质上就是预期码长。`,
    `Every later entropy coder is measured against it: Huffman codes are the best you can do symbol by symbol, while arithmetic coding and ANS come within a hair of the entropy. Shannon extended the same thinking to lossy compression (sketched in 1948, worked out in 1959): the ${term("rate-distortion")} theory. The rate term that learned codecs minimize during training is a ${term("cross-entropy")}, which is, at heart, the expected code length.`,
  ],
  modules: ["pipeline", "entropy"],
});

defineEntry("huffman", {
  short: ["Huffman 码", "Huffman code"],
  parentNotes: {
    shannon: [
      "以 Shannon 的熵为标尺：它找到了逐符号编码中平均码长最短的码，并保证与熵的差距不到 1 比特。",
      "It uses Shannon's entropy as the yardstick: it finds the shortest average length possible for a symbol-by-symbol code, always within 1 bit of the entropy.",
    ],
  },
  hook: [
    "反复把两个最罕见的符号合并成一组，自下而上搭出一棵树，就得到最优的逐符号码。",
    "Keep merging the two rarest symbols into one group; the tree you build from the bottom up gives the best possible symbol-by-symbol code.",
  ],
  problem: () => [
    `Shannon 和 Fano 已经知道常见符号该配短码，也各自给出了编码方法。Fano 的做法是自上而下把符号按概率“对半分”，但这样分出来的码<b>不一定最短</b>。码还必须是${term("prefix-code")}，比特串才能不靠分隔符读回。1951 年，MIT 学生 Huffman 在 Fano 的课上接下了这个题目：怎样构造平均码长最短的前缀码？`,
    `Shannon and Fano already knew that common symbols should get short codes, and each gave a method. Fano's split the symbols top-down into two halves of roughly equal probability, but the result was <b>not always the shortest</b>. The code also had to be a ${term("prefix-code")} so the bitstream can be read back without separators. In 1951 Huffman, a student in Fano's class at MIT, took on the question: how do you build the prefix code with the shortest average length?`,
  ],
  idea: () => [
    `换个方向，<b>自下而上</b>：最罕见的两个符号总可以放在树的最深处、只差最后一位，那就先把它们合并成一个“组合符号”，概率相加。问题少了一个符号，重复同样的步骤，直到只剩一个根。从根走到叶子的路径（左 0 右 1）就是码字。`,
    `Work <b>bottom-up</b> instead. The two rarest symbols can always be placed deepest in the tree, differing only in their last bit, so merge them first into one combined symbol whose probability is their sum. The problem now has one symbol fewer; repeat until a single root is left. The path from the root to each leaf (left 0, right 1) is that symbol's codeword.`,
  ],
  figure: () => {
    const leaf = (x, y, s, p, cls) => fig.box(x - 30, y - 15, 60, 30, s + "  " + p, cls);
    const node = (x, y, p, step) => fig.circle(x, y, 18, "fig-box-dark") + fig.text(x, y + 4, p, "fig-small fig-light-text") +
      fig.text(x + 26, y + 4, step, "fig-small fig-accent-text", "start");
    const edge = (x1, y1, x2, y2, b) => fig.line(x1, y1, x2, y2) + fig.text((x1 + x2) / 2 + (x2 < x1 ? -10 : 10), (y1 + y2) / 2, b, "fig-small fig-strong");
    const rows = [["A", "0.4", "0"], ["B", "0.3", "10"], ["C", "0.2", "110"], ["D", "0.1", "111"]];
    return figSvg(620, 260,
      edge(140, 30, 70, 90, "0") + edge(140, 30, 220, 90, "1") +
      edge(220, 90, 150, 150, "0") + edge(220, 90, 300, 150, "1") +
      edge(300, 150, 240, 215, "0") + edge(300, 150, 360, 215, "1") +
      node(140, 30, "1.0", "③ A + (B,C,D)") + node(220, 90, "0.6", "② B + (C,D)") + node(300, 150, "0.3", "① C + D") +
      leaf(70, 90, "A", "0.4", "fig-box-accent") + leaf(150, 150, "B", "0.3", "fig-box-blue") +
      leaf(240, 215, "C", "0.2", "fig-box-blue") + leaf(360, 215, "D", "0.1", "fig-box-blue") +
      fig.text(440, 30, L("符号", "symbol"), "fig-small fig-muted-text", "start") +
      fig.text(500, 30, "p", "fig-small fig-muted-text", "start") +
      fig.text(545, 30, L("码字", "code"), "fig-small fig-muted-text", "start") +
      rows.map(([s, p, c], i) => fig.text(440, 58 + i * 26, s, "fig-strong", "start") + fig.text(500, 58 + i * 26, p, "fig-small", "start") +
        fig.text(545, 58 + i * 26, c, "fig-mono fig-accent-text", "start")).join("") +
      fig.text(440, 172, L("平均 1.9 比特", "Average 1.9 bits"), "fig-small fig-strong", "start") +
      fig.text(440, 192, L("熵 1.85 比特", "Entropy 1.85 bits"), "fig-small fig-muted-text", "start") +
      fig.text(440, 212, L("定长码 2 比特", "Fixed-length 2 bits"), "fig-small fig-muted-text", "start"),
      L("四个符号的 Huffman 树", "A Huffman tree for four symbols"));
  },
  caption: [
    "按 ①②③ 的顺序合并：先合并最轻的 C 和 D，再把结果与 B 合并，最后与 A 合并。最常见的 A 离根最近，只要 1 比特；平均 1.9 比特，离熵 1.85 比特只差一点。",
    "Merges happen in the order ①②③: first the two lightest, C and D, then that pair with B, and finally with A. The most common symbol, A, sits next to the root and costs 1 bit; the average of 1.9 bits is just above the entropy of 1.85.",
  ],
  how: [
    ["统计每个符号出现的次数（或概率），每个符号先当成一棵只有叶子的树。", "Count how often each symbol occurs (or take its probability); each symbol starts as a one-leaf tree."],
    ["取出两棵最轻的树，挂到一个新节点下面，新节点的重量是两者之和。", "Take the two lightest trees and hang them under a new node whose weight is their sum."],
    ["重复上一步，直到只剩一棵树。", "Repeat until only one tree is left."],
    ["从根到每个叶子的路径（左 0 右 1）就是它的码字。码表要随数据一起传，或双方事先约定。", "Each leaf's codeword is its path from the root (left 0, right 1). The code table is sent along with the data or agreed on in advance."],
  ],
  tradeoff: () => [
    `每个码字至少 1 比特，而且只能是整数比特。概率 0.95 的符号理想代价只有约 0.07 比特，Huffman 却要花整整 1 比特。若把黑白传真的像素逐个编码，白像素占绝大多数，这个浪费就很明显；实际的传真改为给“连续多少个白像素”编码来绕开它。另外概率一变就得重建码表，很难做到边编码边${term("adaptive-model", "自适应")}。`,
    `Every codeword costs at least 1 bit, and always a whole number of bits. A symbol with probability 0.95 ideally costs about 0.07 bits, yet Huffman spends a full bit on it. Code a black-and-white fax pixel by pixel, where most pixels are white, and that waste adds up; real fax codes the lengths of white runs instead to dodge it. And whenever the probabilities change the table has to be rebuilt, so ${term("adaptive-model", "adapting")} on the fly is awkward.`,
  ],
  legacy: [
    "Huffman 码简单、解码极快，至今无处不在：传真、JPEG 基本模式、zip/gzip 与 PNG 用的 DEFLATE、WebP 无损模式都用它。它“整数比特”的局限则直接催生了算术编码，后来的 ANS 也是想同时拥有 Huffman 的速度和算术编码的压缩率。",
    "Simple and very fast to decode, Huffman codes are still everywhere: fax, baseline JPEG, the DEFLATE format inside zip, gzip and PNG, and WebP Lossless. Its whole-bit limit is what arithmetic coding set out to remove, and ANS later aimed to combine Huffman's speed with arithmetic coding's compression.",
  ],
  modules: ["entropy", "huffman"],
});

defineEntry("arithmetic", {
  short: ["算术编码", "Arithmetic coding"],
  parentNotes: {
    shannon: [
      "思路和 Shannon 论文里的一个构造相同（这是我们的对照）：用累积概率在 [0, 1) 上标出位置，码字就是这个位置的二进制展开。Shannon 要先把所有可能的消息按概率排好序；算术编码不用排，逐个符号就能算出位置。",
      "It shares an idea with a construction in Shannon's paper (our comparison): mark a position in [0, 1) using cumulative probabilities and take its binary expansion as the codeword. Shannon first had to sort all possible messages by probability; arithmetic coding needs no sorting and finds the position symbol by symbol.",
    ],
    huffman: [
      "它要突破的正是 Huffman 的“每个符号至少 1 比特”，并把固定码表换成可以逐符号变化的概率模型。",
      "It sets out to break Huffman's “at least one whole bit per symbol”, and swaps the fixed code table for a probability model that can change from symbol to symbol.",
    ],
  },
  hook: [
    "把整条消息变成 [0, 1) 里的一个小区间，一个符号可以只花零点几个比特。",
    "Turn the whole message into one small interval inside [0, 1), so a symbol can cost a fraction of a bit.",
  ],
  problem: () => [
    `Huffman 给每个符号整数个比特。当某个符号非常常见（比如传真里的白像素），理想代价远低于 1 比特，Huffman 却至少花 1 比特。把几个符号打包成一组再编码能缓解，但码表会随组长指数式膨胀。而且好的${term("probability-model")}每个位置给出的概率都不同，Huffman 码表跟不上。`,
    `Huffman gives each symbol a whole number of bits. When a symbol is very common, like white pixels in a fax, its ideal cost is far below 1 bit, but Huffman spends at least one. Grouping several symbols and coding the group helps, but the table grows exponentially with the group size. And a good ${term("probability-model")} gives different probabilities at every position, which a fixed Huffman table cannot follow.`,
  ],
  idea: () => [
    `不给单个符号发码字，而是<b>给整条消息找一个${term("interval", "区间")}</b>。从 [0, 1) 开始，每读一个符号，就按它的概率把当前区间切开，只留下属于它的那一段。最后区间的宽度等于所有符号概率的乘积，写出落在区间里的一个二进制小数大约只需 −log₂(宽度) 比特，也就是各符号信息量之和，小数部分不会被浪费。`,
    `Instead of a codeword per symbol, <b>find one ${term("interval")} for the whole message</b>. Start with [0, 1). For each symbol, cut the current interval in proportion to the probabilities and keep only that symbol's piece. The final width is the product of all the symbols' probabilities, and writing a binary fraction inside it takes about −log₂(width) bits: the sum of the symbols' information content, with no rounding wasted on each one.`,
  ],
  figure: () => {
    const x0 = 120, s = 450;
    const row = (y, hi, split, label, endLabel) =>
      fig.text(10, y + 20, label, "fig-small fig-muted-text", "start") +
      (hi < 1 ? fig.box(x0 + hi * s, y, (1 - hi) * s, 30, "", "fig-box-muted") : "") +
      fig.box(x0, y, split * s, 30, "A", "fig-box-accent") +
      fig.box(x0 + split * s, y, (hi - split) * s, 30, "B", "fig-box-warn") +
      fig.text(x0 + hi * s + 6, y + 20, endLabel, "fig-small fig-mono", "start");
    return figSvg(620, 290,
      fig.text(x0, 16, L("P(A) = 0.8，P(B) = 0.2；消息：A A A", "P(A) = 0.8, P(B) = 0.2; message: A A A"), "fig-small fig-strong", "start") +
      row(30, 1, 0.8, L("开始", "start"), "1") +
      row(90, 0.8, 0.64, L("读入 A", "after A"), "0.8") +
      row(150, 0.64, 0.512, L("读入 A A", "after A A"), "0.64") +
      fig.text(10, 230, L("读入 A A A", "after A A A"), "fig-small fig-muted-text", "start") +
      fig.box(x0 + 0.512 * s, 210, 0.488 * s, 30, "", "fig-box-muted") +
      fig.box(x0, 210, 0.512 * s, 30, "[0, 0.512)", "fig-box-accent") +
      fig.path("M" + x0 + " 248 V256 H" + (x0 + 0.5 * s) + " V248", "") +
      fig.text(x0, 276, L("码字 “0” 代表 [0, 0.5)，整段落在区间内：3 个符号只花 1 比特", "Codeword “0” stands for [0, 0.5), which fits inside: 1 bit for 3 symbols"), "fig-small fig-accent-text", "start"),
      L("算术编码逐步收窄区间", "Arithmetic coding narrows the interval step by step"));
  },
  caption: [
    "每读一个 A，区间就缩到原来的 0.8 倍。三次之后宽度是 0.8³ = 0.512，理想代价 −log₂ 0.512 ≈ 0.97 比特。Huffman 对两种符号的字母表至少要 3 比特。",
    "Each A shrinks the interval to 0.8 of its width. After three, the width is 0.8³ = 0.512, an ideal cost of −log₂ 0.512 ≈ 0.97 bits. For a two-symbol alphabet Huffman would need at least 3 bits.",
  ],
  how: [
    ["当前区间从 [0, 1) 开始。", "Start with the interval [0, 1)."],
    () => [
      `按${term("probability-model")}给出的概率把区间切成几段，每个可能的符号一段；保留实际符号那一段。概率可以每一步都不同。`,
      `Split the interval into one piece per possible symbol, sized by the ${term("probability-model")}'s probabilities, and keep the piece of the actual symbol. The probabilities may change at every step.`,
    ],
    () => [
      `实际实现用有限位整数：区间开头已经确定的比特就先写出去，再把区间放大（${term("renormalization")}），精度永远不会用完。`,
      `Real implementations use fixed-size integers: once the leading bits of the interval are settled they are written out and the interval is scaled back up (${term("renormalization")}), so precision never runs out.`,
    ],
    ["解码器用同样的模型做同样的切分，看码字落在哪一段，就知道是哪个符号。", "The decoder makes the same cuts with the same model and sees which piece the codeword falls in, which tells it the symbol."],
  ],
  tradeoff: [
    "每个符号都要做乘除和区间调整，比查 Huffman 码表慢；编码天生是串行的，一个符号接一个，难以并行。早期的整数实现细节很容易出错，而且 IBM 等公司持有大量专利，使 JPEG 的算术编码选项多年几乎没人用。",
    "Every symbol needs multiplications or divisions and interval updates, which is slower than a Huffman table lookup, and coding is inherently serial, one symbol after another. Early integer implementations were easy to get subtly wrong, and patents held by IBM and others meant JPEG's arithmetic-coding option went almost unused for years.",
  ],
  legacy: () => [
    `区间的想法可以追溯到 1960 年代的 Elias，1976 年 Rissanen 和 Pasco 解决了有限精度问题；1981 年 Rissanen 和 Langdon 提出把“模型”和“编码器”分开；1987 年 Witten、Neal 和 Cleary 的论文配上了可直接运行的代码，让它流行起来。只要模型能给出概率，就能编码，这让${term("adaptive-model")}和${term("context-model")}大显身手：JBIG、JPEG 2000、H.264 的 CABAC、CALIC，以及今天的学习型压缩都靠它（或 ANS）把概率变成比特。`,
    `The interval idea goes back to Elias in the 1960s; in 1976 Rissanen and Pasco solved the finite-precision problem. In 1981 Rissanen and Langdon proposed splitting the model from the coder, and the 1987 paper by Witten, Neal, and Cleary made it popular by publishing working code. Any model that can produce probabilities can be coded, which let ${term("adaptive-model", "adaptive models")} and ${term("context-model")} shine: JBIG, JPEG 2000, H.264's CABAC, CALIC, and today's learned codecs all rely on it, or on ANS, to turn probabilities into bits.`,
  ],
  modules: ["entropy", "arithmetic", "context"],
});

defineEntry("ans", {
  short: ["ANS", "ANS"],
  parentNotes: {
    arithmetic: [
      "保留了算术编码的精度：任意概率、零点几个比特的代价、整数频数表；但把“两个端点的区间”换成了一个整数状态。",
      "It keeps arithmetic coding's precision (any probabilities, fractional-bit costs, integer frequency tables) but replaces the two-ended interval with a single integer state.",
    ],
    huffman: [
      "目标是 Huffman 的速度：查表版本 tANS 解码时每个符号只查一次表，和 Huffman 解码器一样。",
      "It aims for Huffman's speed: the table-driven variant, tANS, decodes each symbol with one table lookup, just like a Huffman decoder.",
    ],
  },
  hook: [
    "把整条消息“塞”进一个整数：常见符号让它长得慢，罕见符号让它长得快。",
    "Pack the whole message into one integer: common symbols make it grow slowly, rare ones make it grow fast.",
  ],
  problem: [
    "到 2000 年代，人们只能二选一：Huffman 快但每个符号只能花整数比特，算术编码压得好但每个符号都要做乘除、维护区间的两个端点，速度慢不少。对 zip 一类追求速度的压缩器来说，算术编码太贵。",
    "By the 2000s there was a choice to make: Huffman is fast but spends whole bits per symbol; arithmetic coding compresses better but needs multiplications or divisions and two interval endpoints per symbol, which is noticeably slower. For speed-minded compressors in the zip family, arithmetic coding was too expensive.",
  ],
  idea: () => [
    `想想十进制：在数 x 后面添一位数字 d，就是 x → 10x + d，x 的二进制长度增加 log₂10 ≈ 3.3 比特，每个数字代价相同。Duda 让“数字”变得<b>不对称</b>：概率为 p 的符号只让 x 变大约 1/p 倍，于是增加约 −log₂ p 比特。整条消息就存在一个整数 ${term("coding-state", "状态")} x 里。解码时按相反顺序一个个取出，${term("lifo", "后进先出")}。`,
    `Think of decimal numbers: appending a digit d is x → 10x + d, which adds log₂10 ≈ 3.3 bits to x, the same for every digit. Duda made the digits <b>asymmetric</b>: a symbol with probability p makes x grow only about 1/p times, which adds about −log₂ p bits. The whole message lives in one integer ${term("coding-state", "state")} x, and decoding takes symbols back out in reverse order, ${term("lifo", "last in, first out")}.`,
  ],
  figure: () => {
    const states = [["4", "2.0"], ["5", "2.3"], ["6", "2.6"], ["27", "4.8"], ["36", "5.2"]];
    const syms = [["A", "+0.3"], ["A", "+0.3"], ["B", "+2.2"], ["A", "+0.4"]];
    const x = i => 20 + i * 122;
    return figSvg(620, 250,
      fig.text(20, 18, L("频数 M = 4：A 占 3 份（p = 3/4），B 占 1 份（p = 1/4）", "Frequencies, M = 4: A gets 3 slots (p = 3/4), B gets 1 (p = 1/4)"), "fig-small fig-strong", "start") +
      [0, 1, 2].map(i => fig.box(20 + i * 30, 28, 28, 22, "A", "fig-box-accent")).join("") + fig.box(110, 28, 28, 22, "B", "fig-box-warn") +
      fig.text(148, 44, L("x mod 4 落在哪一格，就是哪个符号", "the slot x mod 4 lands in is the symbol"), "fig-small fig-muted-text", "start") +
      fig.text(20, 82, L("编码 →", "encode →"), "fig-small fig-accent-text", "start") +
      states.map(([v, b], i) => fig.box(x(i), 92, 80, 40, "x = " + v, i === 4 ? "fig-box-dark" : "fig-box-blue") +
        fig.text(x(i) + 40, 152, "log₂x ≈ " + b, "fig-small fig-muted-text")).join("") +
      syms.map(([s, c], i) => fig.arrow(x(i) + 82, 112, x(i + 1) - 2, 112) +
        fig.text(x(i) + 101, 104, s, "fig-small fig-strong") +
        fig.text(x(i) + 101, 128, c, "fig-small " + (s === "B" ? "fig-strong" : "fig-muted-text"))).join("") +
      '<path class="fig-arrow fig-dash" d="M' + (x(4) + 40) + " 162 V180 H" + (x(0) + 40) + ' V164" marker-end="url(#fig-head)"/>' +
      fig.text(310, 204, L("← 解码：依次取出 A、B、A、A，顺序正好相反", "← decode: take out A, B, A, A, in the reverse order"), "fig-small fig-accent-text") +
      fig.text(310, 236, L("编码规则（rANS）：x → ⌊x / f⌋·M + 起点 + (x mod f)", "Encoding rule (rANS): x → ⌊x / f⌋·M + start + (x mod f)"), "fig-small fig-mono fig-muted-text"),
      L("用一个整数状态编码 A A B A", "Coding A A B A with one integer state"));
  },
  caption: [
    "常见的 A 每次只让 x 增加零点几个比特，罕见的 B 让它多出约 2 比特，接近理想的 −log₂ p（A 0.42，B 2）。数这么小时取整会让每步略有出入，但合计 3.17 比特，与理想的 3.25 很接近。状态 36 里记着整条消息，解码器从最后一个符号开始取。",
    "Each common A adds only a fraction of a bit to x, while the rare B adds about 2 bits, close to the ideal −log₂ p (0.42 for A, 2 for B). With numbers this small, rounding makes single steps uneven, but the total, 3.17 bits, is close to the ideal 3.25. The final state, 36, holds the whole message, and the decoder takes it apart starting from the last symbol.",
  ],
  how: [
    () => [
      `把概率近似成整数${term("symbol-frequency", "频数")} f，总和为 M（通常是 2 的幂），每个符号占连续的 f 格。`,
      `Approximate the probabilities by integer ${term("symbol-frequency", "frequencies")} f that sum to M (usually a power of 2); each symbol owns a run of f slots.`,
    ],
    ["编码一个符号：x → ⌊x / f⌋·M + 起点 + (x mod f)。x 大约变成原来的 M / f = 1/p 倍。", "Encode a symbol: x → ⌊x / f⌋·M + start + (x mod f). x grows by about M / f = 1/p."],
    () => [
      `x 太大时，把它的低位写到输出里再缩小（${term("renormalization")}），所以 x 永远放得进一个机器整数。`,
      `When x gets too big, write its low bits to the output and shift them away (${term("renormalization")}), so x always fits in a machine integer.`,
    ],
    ["解码：x mod M 落在哪个符号的格子里，就读出哪个符号，再把那一步运算倒回去。顺序与编码相反，所以编码器通常倒着处理数据。", "Decode: the slot that x mod M lands in names the symbol; then undo that step. The order is reversed, so encoders usually process the data backwards."],
  ],
  tradeoff: [
    "后进先出意味着编码器要先缓冲一整块数据、倒着编码，解码器才能正着读；概率模型若依赖刚解出的符号，编码端要多费心安排。查表版 tANS 的表要预先建好，概率一变就得重建，所以快速变化的自适应模型更常配合算术编码或 rANS 使用。",
    "Last in, first out means the encoder must buffer a block and code it backwards so the decoder can read forwards, which takes extra care when the model depends on symbols just decoded. The table version, tANS, must build its table in advance and rebuild it when the probabilities change, so fast-changing adaptive models are more often paired with arithmetic coding or rANS.",
  ],
  legacy: [
    "Duda 的想法最早出现在他 2007 年一篇 arXiv 论文的后续版本里（不晚于 2008 年），2009 年单独成文，2013 年的这篇给出了更多变体。它随后被广泛采用：Zstandard 和 Apple 的 LZFSE 用 tANS，JPEG XL 用 ANS 编码残差和系数。它的“栈”性质还意外地成就了 bits-back 编码：解码一个符号等于“借出”比特，学习型无损压缩用这一点来高效编码隐变量。",
    "Duda's idea first appeared in later versions (by 2008) of an arXiv paper he posted in 2007, got its own paper in 2009, and gained more variants in this 2013 one. It was then widely adopted: Zstandard and Apple's LZFSE use tANS, and JPEG XL codes its residuals and coefficients with ANS. Its stack-like behavior also made bits-back coding practical: decoding a symbol “borrows” bits, which learned lossless compressors use to code hidden variables efficiently.",
  ],
  modules: ["entropy", "arithmetic", "ans"],
});

defineEntry("lz77", {
  short: ["LZ77", "LZ77"],
  parentNotes: {
    shannon: [
      "它追求的仍是 Shannon 的极限，但不需要事先知道概率：后来证明，数据足够长、窗口也足够大时，它的码率会逼近信源的熵率。",
      "It still aims at Shannon's limit, but without knowing the probabilities in advance: later proofs showed its rate approaches the source's entropy rate when the data are long enough and the window large enough.",
    ],
  },
  hook: [
    "遇到之前出现过的片段，就写“往回数多少、复制多长”，不需要任何概率表。",
    "When a piece has appeared before, write “go back this far, copy this many”. No probability table needed.",
  ],
  problem: () => [
    `Huffman 码需要知道每个符号的概率，可是数据来之前往往不知道，逐个字符统计又抓不住<b>成段的重复</b>：一个单词、一行重复的像素，它们的规律在于整段相同，而不只是某个字符常见。`,
    `Huffman coding needs each symbol's probability, which is often unknown before the data arrives. Counting characters one at a time also misses <b>repeated stretches</b>: a word, or a row of pixels that repeats, is regular because the whole stretch is the same, not because one character is common.`,
  ],
  idea: () => [
    `把<b>已经处理过的数据本身当作字典</b>。编码器在最近的一段${term("sliding-window", "窗口")}里找和接下来内容最长的匹配，找到了就写一个${term("back-reference")} ⟨距离, 长度⟩，找不到就原样写一个${term("literal")}（这是 DEFLATE 等后来格式的写法；1977 年的原版每一步都写固定长度的三样东西：位置、长度、下一个符号）。解码器手里有同样的前文，照着复制即可。像在笔记里写“同上”。`,
    `Use <b>the data already processed as the dictionary</b>. The encoder searches a recent ${term("sliding-window", "window")} for the longest match with what comes next. If it finds one, it writes a ${term("back-reference")} ⟨distance, length⟩; if not, it writes a ${term("literal")}. (That is how later formats such as DEFLATE do it; the 1977 original always writes three things in a fixed-length codeword: position, length, and the next symbol.) The decoder has the same earlier text, so it just copies. It is like writing “ditto” in your notes.`,
  ],
  figure: () => {
    const text = [..."TO BE OR NOT TO BE"];
    const w = 30, x0 = 40, y = 90;
    const show = c => c === " " ? "␣" : c;
    return figSvg(620, 250,
      fig.text(x0, 20, L("输入", "input"), "fig-small fig-muted-text", "start") +
      '<path class="fig-arrow" d="M' + (x0 + 13 * w + 75) + " " + (y - 4) + " C" + (x0 + 13 * w + 75) + " " + (y - 60) + " " + (x0 + 75) + " " + (y - 60) + " " + (x0 + 75) + " " + (y - 4) + '" marker-end="url(#fig-head)"/>' +
      fig.text(x0 + 7 * w + 15, y - 60, L("往回 13 个，复制 5 个", "go back 13, copy 5"), "fig-small fig-accent-text") +
      text.map((c, i) => fig.box(x0 + i * w, y, w - 2, 30, show(c), i < 5 ? "fig-box-blue" : i >= 13 ? "fig-box-accent" : "")).join("") +
      fig.text(x0, y + 50, "0", "fig-small fig-muted-text", "start") + fig.text(x0 + 13 * w, y + 50, "13", "fig-small fig-muted-text", "start") +
      fig.text(x0, 184, L("输出：13 个字面量 + 1 个回引用", "output: 13 literals + 1 back-reference"), "fig-small fig-muted-text", "start") +
      text.slice(0, 13).map((c, i) => fig.box(x0 + i * w, 194, w - 2, 30, show(c), "fig-box-muted")).join("") +
      fig.box(x0 + 13 * w, 194, 100, 30, "⟨13, 5⟩", "fig-box-dark"),
      L("LZ77 把重复的 “TO BE” 换成一个回引用", "LZ77 replaces the repeated “TO BE” with a back-reference"));
  },
  caption: [
    "第二个 “TO BE” 在 13 个字符之前出现过，于是 5 个字符变成一个 ⟨距离 13, 长度 5⟩。重复越长、越多，省得越多；前面的字符因为没有足够长的重复，只能原样输出。",
    "The second “TO BE” already appeared 13 characters earlier, so its 5 characters become one ⟨distance 13, length 5⟩. The longer and more frequent the repeats, the bigger the saving; the earlier characters have no long enough repeat and go out as literals.",
  ],
  how: [
    ["在当前位置，向前文的窗口里找最长的匹配（实际中用哈希表加速）。", "At the current position, search the window of earlier data for the longest match (in practice, a hash table speeds this up)."],
    ["匹配够长（例如 DEFLATE 中至少 3 个字节）就输出 ⟨距离, 长度⟩，跳过这么多字符；否则输出一个字面量，前进一格。", "If the match is long enough (at least 3 bytes in DEFLATE), output ⟨distance, length⟩ and skip that many characters; otherwise output one literal and move on by one."],
    ["匹配可以和自己重叠：⟨1, 100⟩ 表示把前一个字符重复 100 次，一段平坦颜色就这么被压掉。", "A match may overlap itself: ⟨1, 100⟩ means “repeat the previous character 100 times”, which is how a run of flat color collapses."],
    () => [
      `这些记号本身仍有统计规律，所以实用格式再用熵编码写出：${term("deflate")} 用 Huffman 码。`,
      `The tokens themselves still have statistics, so practical formats entropy-code them: ${term("deflate")} uses Huffman codes.`,
    ],
  ],
  tradeoff: [
    "它只认<b>完全相同</b>的重复。照片里相邻像素只是相近、带噪声，几乎没有逐字节相同的长片段，所以 LZ77 直接用在照片上效果很差，必须先做预测（如 PNG 的滤波）。编码端找匹配也很费时，窗口越大越慢；解码端只是复制，非常快。",
    "It only recognizes <b>exact</b> repeats. In a photo, neighboring pixels are close but noisy, with almost no long byte-for-byte repeats, so LZ77 alone does poorly on photographs; a prediction step, like PNG's filters, has to come first. Searching for matches is also slow for the encoder, more so with bigger windows, while the decoder only copies and is very fast.",
  ],
  legacy: [
    "LZ77 衍生出一大家族：DEFLATE（zip、gzip、PNG）把它和 Huffman 结合；LZMA、Brotli、Zstandard 用更大的窗口和更强的熵编码。图像格式里，PNG 在滤波之后使用它，WebP 无损模式给“上一行、左边一个”这类二维近邻的距离配上最小的编号，JPEG XL 也保留了 LZ77 选项，专门对付截图和图标里的重复。",
    "LZ77 started a large family: DEFLATE (zip, gzip, PNG) pairs it with Huffman coding; LZMA, Brotli, and Zstandard use bigger windows and stronger entropy coders. Among image formats, PNG applies it after filtering, WebP Lossless gives the smallest distance codes to nearby 2-D offsets such as “one row up, one pixel left”, and JPEG XL keeps an LZ77 option for the repeats in screenshots and icons.",
  ],
  modules: ["lz77", "huffman"],
});
