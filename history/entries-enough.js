"use strict";

/*
 * Read only enough to answer: threshold-algorithm, selection-queries, bitweaving-2013, certify-topk-2026.
 * Each entry was written from the full text of its paper. The small worked examples are our own.
 */

defineEntry("threshold-algorithm", {
  short: ["阈值算法 TA", "Threshold algorithm"],
  tldr: [
    "每个对象有好几项分数，每项分数各有一张从高到低排好的表。怎样找出总分最高的 k 个，又不把所有表读完？阈值算法（TA）从每张表的顶端往下读，每遇到一个对象，就去别的表查齐它的分数，算出总分。各表当前读到的分数合起来是一个阈值：没见过的对象，总分不可能超过它。一旦手里有 k 个对象不低于阈值，就可以停，答案是准确的。Fagin、Lotem 和 Naor 证明，只要总分随各项分数只增不减，TA 在每一个数据库上的读取代价，最多是同类正确算法的一个固定倍数，再加一个常数。“同类”指不去查还没在表里见到的对象。这个倍数随表的张数和随机读取的价格增长，可能不小。论文全是证明，没有实验。",
    "Every object has several scores, and each kind of score has its own list, sorted from high to low. How do you find the k best totals without reading every list to the end? The threshold algorithm (TA) reads down from the top of each list. For each object it meets, it looks up the missing scores and computes the total. The scores just reached in the lists combine into a threshold: no unseen object can beat it. Once k objects are at or above the threshold, TA can stop, and the answer is exact. Fagin, Lotem and Naor proved that if the total never falls when a score rises, TA's reading cost on every database is at most a fixed multiple of any comparable correct algorithm's, plus a constant. Comparable means never looking up objects not yet met in a list. The multiple grows with the number of lists and the price of random reads, and can be large. The paper is all proofs, with no experiments.",
  ],
  hook: ["从每张表的顶端往下读，没见过的对象已经不可能更好时就停。", "Read down from the top of each list and stop when nothing unseen can be better."],
  problem: ["要按综合分数找前 k 名，最直接的办法是把每张表从头读到尾。Fagin 较早提出的算法 FA 能提前停，但它的读法与总分公式无关，对有些公式会白读很多；它还要记住见过的所有对象，数据越多，占用的内存越大。",
    "The direct way to find the top k by a combined score is to read every list to the end. Fagin's earlier algorithm, FA, can stop early. But it reads the same way whatever the formula for the total, so for some formulas it reads far too much, and it must remember every object it has seen, so its memory grows with the data."],
  idea: ["表是排好序的，所以每张表<b>读到哪里</b>，本身就是一条信息：下面的分数都不会更高。把各表当前的分数代入总分公式，就得到所有未见对象的上限。答案不需要和每个对象比，只需要和这个上限比。",
    "The lists are sorted, so <b>how far you have read</b> is information in itself: nothing further down scores higher. Put the current score of each list into the formula for the total and you get a ceiling for every unseen object. The answer need not be compared with each object, only with that ceiling."],
  figure: () => {
    const a = [["A", 9], ["B", 8], ["C", 5], ["D", 3], ["E", 1]], b = [["B", 9], ["D", 7], ["A", 6], ["E", 4], ["C", 2]];
    const list = (x, rows) => rows.map(([n, v], i) => fig.box(x, 34 + i * 30, 90, 24, n + "   " + v, i < 2 ? "fig-box-blue" : "fig-box-muted")).join("");
    return figSvg(560, 200,
      fig.text(65, 22, L("分数 1", "score 1"), "fig-small") + fig.text(175, 22, L("分数 2", "score 2"), "fig-small") + list(20, a) + list(130, b) +
      fig.line(10, 91, 232, 91, "fig-dash") + fig.arrow(238, 91, 286, 91) +
      fig.box(292, 40, 250, 34, L("最好的已见对象 B：8 + 9 = 17", "best seen, B: 8 + 9 = 17"), "fig-box-accent") +
      fig.box(292, 82, 250, 34, L("没见过的最多：8 + 7 = 15", "unseen, at most: 8 + 7 = 15")) +
      fig.text(417, 146, L("17 ≥ 15，可以停", "17 ≥ 15, so stop"), "fig-strong"),
      L("两张排好序的表，读两行就能停", "Two sorted lists, where two rows are enough"));
  },
  caption: ["找总分最高的一个对象。蓝色是读过的行，灰色不用再往下读。", "Finding the single best total. Blue rows were read; the lists need not be read further into the gray."],
  how: [
    ["同时从每张表的顶端往下读，一次一行。这叫顺序读取。", "Read down all the lists together from the top, one row at a time. This is sorted access."],
    ["每遇到一个对象，去其他表直接查它的分数，算出总分。这叫随机读取。只保留目前最好的 k 个。", "For each object met, look up its scores in the other lists and compute its total. This is random access. Keep only the best k so far."],
    ["把每张表刚读到的分数代入总分公式，得到阈值 τ。", "Put the score just reached in each list into the formula to get the threshold τ."],
    ["已有 k 个对象的总分不低于 τ 时停下，输出它们；否则读下一行。", "When k objects have totals of at least τ, stop and output them; otherwise read the next row."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>这是我们自己编的例子。五个对象，总分是两项分数之和，只找第一名（k = 1）。</p>`,
        `<p>This example is our own. There are five objects, the total is the sum of two scores, and we want only the best one (k = 1).</p>`) +
        table([L("读到第几行", "Row"), L("表 1", "List 1"), L("表 2", "List 2"), L("阈值 τ", "Threshold τ"), L("目前最好", "Best so far"), L("能停吗", "Stop?")], [
          ["1", "A 9", "B 9", "9 + 9 = 18", "B 8 + 9 = 17", L("不能，17 &lt; 18", "no, 17 &lt; 18")],
          ["2", "B 8", "D 7", "8 + 7 = 15", "B 17", L("能，17 ≥ 15", "yes, 17 ≥ 15")],
        ]) +
        L(`<p>第一行之后还不能停：也许有个没见过的对象，两项都是 9，总分 18。第二行之后，没见过的对象每项最多是 8 和 7，总分最多 15，已经追不上 B。C 和 E 从来没有出现过，我们也不知道它们的总分，但不影响答案。</p><p>就算两张表下面再接一百万行，也还是在第二行停下。</p>`,
          `<p>After row 1 we cannot stop: some unseen object might score 9 in both lists, for a total of 18. After row 2 an unseen object can score at most 8 and 7, so at most 15, and cannot catch B. C and E never appeared. We do not know their totals, and it does not matter.</p><p>With a million more rows below, the algorithm would still stop at row 2.</p>`),
    },
    {
      id: "guarantee",
      title: ["保证是什么，靠哪些条件", "What is guaranteed, and under which conditions"],
      body: () => L(
        `<p><b>结果正确。</b>条件只有一个：总分公式 t 是单调的，也就是每一项分数都不降低时，总分也不降低。求和、平均、取最小值都满足。</p>
        <p><b>怎样算代价。</b>论文规定每项分数都在 0 到 1 之间。顺序读一次花 c<sub>S</sub>，随机读一次花 c<sub>R</sub>，都是正数。代价 = 顺序读次数 × c<sub>S</sub> + 随机读次数 × c<sub>R</sub>。计算本身不计入。</p>
        <p><b>实例最优（instance optimality）。</b>取一类算法和一类数据库。如果存在常数 c 和 c′，使得对这类里的<b>每一个</b>算法 A 和<b>每一个</b>数据库 D 都有</p>
        <p>代价(TA, D) ≤ c · 代价(A, D) + c′</p>
        <p>就说 TA 在这个范围内实例最优，c 叫最优比。它比“最坏情况下最优”强，因为要在每个数据库上分别比较。这里把 k、表的张数 m 和 t 都看成固定的。</p>
        <p>论文给出两组条件，满足任意一组即可：</p>
        <ul>
        <li><b>定理 6.1</b>：t 单调；数据库任意；对手是所有不“瞎猜”的正确算法。“瞎猜”指一个对象还没在顺序读取中出现，就直接去查它的分数。这时 c 最多是 m + m(m−1)·c<sub>R</sub>/c<sub>S</sub>。如果 t 还是“严格”的（只有各项都是满分 1 时总分才是 1），没有确定性算法能做到更小的 c。</li>
        <li><b>定理 6.5</b>：对手可以瞎猜，但要求 t 严格单调（每一项都变大时，总分一定变大），而且同一张表里没有相同的分数。这时 c 最多是 m² 乘以 c<sub>R</sub>/c<sub>S</sub> 与 c<sub>S</sub>/c<sub>R</sub> 中较大的一个。</li>
        </ul>
        <p>条件不能随便去掉。定理 6.4 说明：两项取最小值、分数可以相同、又允许瞎猜时，<b>任何</b>算法都做不到实例最优，因为总有对手碰巧两次就猜中。</p>`,
        `<p><b>The result is correct.</b> There is one condition: the formula t for the total is monotone, meaning that if no score goes down, the total does not go down. Sum, average and minimum all qualify.</p>
        <p><b>How cost is counted.</b> In the paper every score lies between 0 and 1. One sorted read costs c<sub>S</sub> and one random read c<sub>R</sub>, both positive. Cost = sorted reads × c<sub>S</sub> + random reads × c<sub>R</sub>. Computation is not counted.</p>
        <p><b>Instance optimality.</b> Fix a class of algorithms and a class of databases. If there are constants c and c′ such that for <b>every</b> algorithm A and <b>every</b> database D in those classes</p>
        <p>cost(TA, D) ≤ c · cost(A, D) + c′</p>
        <p>then TA is instance optimal over them, and c is the optimality ratio. This is stronger than being optimal in the worst case, because the comparison is made on each database separately. Here k, the number of lists m, and t are treated as fixed.</p>
        <p>The paper gives two sets of conditions; either one is enough:</p>
        <ul>
        <li><b>Theorem 6.1</b>: t is monotone, the database is arbitrary, and the rivals are all correct algorithms that make no “wild guesses”. A wild guess looks up an object's score before that object has appeared in sorted reading. Then c is at most m + m(m−1)·c<sub>R</sub>/c<sub>S</sub>. If t is also “strict” (the total is 1 only when every score is the full 1), no deterministic algorithm has a smaller c.</li>
        <li><b>Theorem 6.5</b>: rivals may guess, but t must be strictly monotone (if every score rises, the total rises) and no two objects may share a score within a list. Then c is at most m² times the larger of c<sub>R</sub>/c<sub>S</sub> and c<sub>S</sub>/c<sub>R</sub>.</li>
        </ul>
        <p>The conditions matter. Theorem 6.4 shows that for the minimum of two scores, with ties and guessing both allowed, <b>no</b> algorithm is instance optimal, because some rival always happens to guess right in two reads.</p>`),
    },
    {
      id: "results",
      title: ["论文得出了什么", "What the paper established"],
      body: () => L(`<p>论文没有实验，结果是一组证明出来的上限。除了 TA，它还给出两个变体。NRA 完全不做随机读取，靠每个对象总分的上限和下限来判断。CA 介于两者之间：主要顺序读，每隔一段才挑最有希望的对象，用随机读取查齐它的分数。这两个变体只要求给出是哪 k 个对象，不要求给出总分。</p>`,
        `<p>There are no experiments; the results are proved bounds. Besides TA the paper gives two variants. NRA never uses random reads and decides from upper and lower limits on each object's total. CA is in between: it mostly reads in sorted order and only now and then does random reads, for the most promising object. These two only have to name the k objects, not their totals.</p>`) +
        table([L("算法", "Algorithm"), L("和谁比", "Compared with"), L("最优比 c 的上限", "Bound on c")], [
          ["TA", L("不瞎猜的正确算法；t 单调", "correct algorithms without wild guesses; t monotone"), "m + m(m−1)·c<sub>R</sub>/c<sub>S</sub>"],
          ["NRA", L("不做随机读取的正确算法；t 单调", "correct algorithms without random reads; t monotone"), "m"],
          ["CA", L("所有正确算法；每一项单独变大时总分都变大，表内无相同分数，c<sub>R</sub> ≥ c<sub>S</sub>", "all correct algorithms; the total rises when any single score rises, no ties within a list, c<sub>R</sub> ≥ c<sub>S</sub>"), "4m + k"],
        ], { prose: true }) +
        L(`<p>代入数字看看（我们自己算的）：两张表、两种读取一样贵时，TA 的倍数是 2 + 2 = 4。三张表、随机读取贵 10 倍时，是 3 + 6 × 10 = 63。CA 的上限不含 c<sub>R</sub>/c<sub>S</sub>，就是为随机读取很贵的情况设计的。</p>
        <p>TA 也可以提前停。当前第 k 名的总分是 β，阈值是 τ，那么没入选的对象，总分最多是入选者的 τ/β 倍。用户可以看着这个数决定要不要继续。</p>
        <p>这些数字不说明实际运行有多快。它们只统计读取次数，不算计算、缓存和磁盘的影响。</p>`,
          `<p>Some numbers (our own arithmetic): with two lists and equal prices, TA's multiple is 2 + 2 = 4. With three lists and random reads ten times dearer, it is 3 + 6 × 10 = 63. CA's bound does not contain c<sub>R</sub>/c<sub>S</sub>; it was designed for the case where random reads are expensive.</p>
          <p>TA can also be stopped early. If the k-th best total so far is β and the threshold is τ, no object left out has a total more than τ/β times that of any object kept. A user can watch this number and decide whether to go on.</p>
          <p>None of this says how fast a real run is. Only reads are counted, not computation, caching or disk effects.</p>`),
    },
  ],
  tradeoff: ["作者说明的限制：TA 不记住见过的对象，所以同一个对象可能被反复查；随机读取很贵时，它的倍数会变大；NRA 和 CA 减少了随机读取，但每一步都要更新很多对象的上下限，记账量大。我们的理解：如果各项分数互相矛盾，一张表的高分在另一张表里是低分，阈值会降得很慢，要读很深才能停。",
    "Limits stated by the authors: TA does not remember the objects it has seen, so it may look one up repeatedly; its multiple grows when random reads are expensive; NRA and CA use fewer random reads but must update the limits of many objects at every step. Our reading: if the scores disagree, with high ones in one list matching low ones in another, the threshold falls slowly and the lists must be read deep before stopping."],
  legacy: () => [`论文自己说明，至少有三个小组各自独立发现了这个算法，最早发表的是 Nepal 和 Ramakrishna（1999）；这篇论文的贡献主要是实例最优的定义和证明。2026 年研究向量检索的论文仍把它列为经典框架。同样是“界限分开就停”，分数本身要花钱才能算出的情况，见<a class="text-link" href="#method/certify-topk-2026">只证明决定</a>。`,
    `The paper itself says that at least three groups found this algorithm independently and that Nepal and Ramakrishna (1999) published first; its own contribution is mainly the definition and proofs of instance optimality. Work on vector retrieval in 2026 still lists it as a classical framework. For another method that stops once limits separate, where the scores themselves are costly to compute, see <a class="text-link" href="#method/certify-topk-2026">certify the choice</a>.`],
  modules: ["fusion"],
});

defineEntry("selection-queries", {
  short: ["逐步收窄的选择", "Selection by ranges"],
  parentNotes: {
    "median-uncertainty": [
      "沿用同一个问题：只知道每个数的范围，要找第 k 小。改动有两处：查一次可以只得到更窄的范围，不一定是准确值；比较对象换成“对这一份输入最省的查法”，而不是最坏情况下最好的算法。",
      "It keeps the same question: find the k-th smallest when each number is known only as a range. Two things change. A query may return just a narrower range instead of the exact value, and the yardstick is the cheapest set of queries for this particular input, not the best worst-case algorithm.",
    ],
  },
  tldr: [
    "手上的数只知道范围，查一次能让范围变窄，但不一定得到准确值。要找出第 k 小的是哪一个，最少查几次？Gupta、Sabharwal 和 Sen 在 2011 年研究了这个问题，举的例子是分层存放的卫星地图：先看粗的，不够再放大。做法是每次找出两个范围，保证任何正确的查法都至少要查其中一个，于是两个都查。查到第 k 小的范围与其他都分开，就停。如果输入和查询结果都只是区间，这样最多查最优次数的 2 倍，而且不可能有更好的保证。如果输入是开区间或准确值，查询直接返回准确值，倍数的保证做不到比 k 更好，但另一种算法最多只比最优多查 k 次。每次查询都按同样的代价计算；论文只有证明，没有实验。",
    "You know some numbers only as ranges. A query narrows one range but may not give the exact value. How few queries tell you which number is the k-th smallest? Gupta, Sabharwal and Sen studied this in 2011. One of their examples is satellite maps stored in layers: look at the coarse one, and zoom in only if needed. Each round finds two ranges such that any correct procedure must query at least one of them, and queries both. It stops when the k-th range is separated from all others. If inputs and answers are all intervals, this takes at most twice the fewest possible queries, and no better guarantee exists. If inputs are open intervals or exact values and queries return exact values, no multiple better than k can be guaranteed, but another algorithm uses at most k queries more than the fewest. Every query costs the same, and the paper has proofs but no experiments.",
  ],
  hook: ["每次挑两个范围来查，保证其中至少有一个非查不可。", "Each round queries two ranges, at least one of which nobody could have skipped."],
  problem: ["以前的研究大多假设查一次就得到准确值。可是分层存放的数据往往做不到：多读一层，只是知道得更细一些。这时查一个数可能要查很多次，也不知道哪一次才有用，原来的分析不能直接用。",
    "Earlier work mostly assumed that one query reveals the exact value. Data stored in layers often cannot do that: reading one more layer only tells you a little more. A number may need many queries, with no way to know in advance which one will help, so the earlier analysis does not carry over directly."],
  idea: ["不必知道最省的查法是什么，也能和它比较。如果能指出一小组数，<b>任何正确的查法都必须查其中至少一个</b>，那么把这一组全查一遍也浪费不了多少。这样的一组叫<b>见证集</b>。每组只有两个，总次数就不超过最优的两倍。",
    "You can compare yourself with the cheapest procedure without knowing what it is. If you can point to a small group of numbers of which <b>every correct procedure must query at least one</b>, then querying the whole group wastes little. Such a group is called a <b>witness set</b>. With two numbers per group, the total is at most twice the optimum."],
  figure: () => {
    const x = v => 46 + (v - 8) * 6.1;
    const bar = (a, b, y, cls) => '<rect class="fig-box ' + cls + '" x="' + x(a) + '" y="' + y + '" width="' + (x(b) - x(a)) + '" height="16" rx="3"/>' + fig.text(x(b) + 6, y + 13, a + "–" + b, "fig-small", "start");
    const part = (dx, rows) => '<g transform="translate(' + dx + ' 0)">' + rows.map(([n, a, b, cls], i) => fig.text(24, 57 + i * 34, n, "fig-strong") + bar(a, b, 44 + i * 34, cls)).join("") + "</g>";
    return figSvg(600, 172,
      fig.text(130, 24, L("查之前", "before"), "fig-small") + fig.text(430, 24, L("A、B 各查一次之后", "after querying A and B once"), "fig-small") +
      part(0, [["A", 10, 20, "fig-box-blue"], ["B", 14, 24, "fig-box-blue"], ["C", 30, 40, "fig-box-muted"]]) + fig.arrow(286, 86, 312, 86) +
      part(306, [["A", 10, 13, "fig-box-blue"], ["B", 18, 22, "fig-box-accent"], ["C", 30, 40, "fig-box-muted"]]) +
      fig.text(430, 160, L("B 是第 2 小", "B is the 2nd smallest"), "fig-strong"),
      L("三个范围，查两次后分出第二小", "Three ranges; two queries settle the second smallest"));
  },
  caption: ["找第 2 小。A 和 B 重叠，所以各查一次；C 一定最大，从头到尾不用查。最后不知道 B 的准确值，只知道就是它。",
    "Finding the 2nd smallest. A and B overlap, so each is queried once; C is certainly the largest and is never queried. In the end B's exact value is unknown, only that it is the one."],
  how: [
    ["按下限从小到大排列所有范围。", "Sort all ranges by their lower ends."],
    ["检查第 k 个范围：前面的都不高于它，后面的都不低于它，就停，答案就是它。", "Check the k-th range: if everything before it lies below and everything after it lies above, stop; it is the answer."],
    ["否则找出两个必须查其一的范围，两个都查一次。", "Otherwise find two ranges of which one must be queried, and query both once."],
    ["用更窄的新范围替换旧的，回到第一步。", "Replace the old ranges with the narrower ones and start again."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>这是我们自己编的例子，就是上面的图。三个数，要找第 2 小（k = 2）。</p>
        <ol><li>范围是 A (10, 20)、B (14, 24)、C (30, 40)。按下限排是 A、B、C，第 2 个是 B。</li>
        <li>A 和 B 重叠，还不能确定。规则选出 B，以及排在它前面、上限最大的那个，这里只有 A。</li>
        <li>两个各查一次，得到 A (10, 13)、B (18, 22)。现在 A 全在 B 下面，C 全在 B 上面，停。答案是 B。</li></ol>
        <p>一共查了 2 次。事后看，只查 A 就够了：A 变成 (10, 13) 后，已经和 B 原来的 (14, 24) 分开。所以这一次最优是 1 次，我们正好用了 2 倍。但在查之前没人知道该查 A 还是 B。</p>`,
        `<p>This example is our own and is the one in the figure. There are three numbers and we want the 2nd smallest (k = 2).</p>
        <ol><li>The ranges are A (10, 20), B (14, 24) and C (30, 40). Sorted by lower end they are A, B, C, so the 2nd is B.</li>
        <li>A and B overlap, so nothing is settled. The rule picks B, and among the ranges before it the one with the largest upper end, here only A.</li>
        <li>Query each once and get A (10, 13) and B (18, 22). Now A is entirely below B and C entirely above. Stop: the answer is B.</li></ol>
        <p>That took 2 queries. In hindsight A alone would have done: once A is (10, 13) it is already clear of B's original (14, 24). So the optimum here is 1 and we used exactly twice as many. But before querying, nobody could tell whether to query A or B.</p>`),
    },
    {
      id: "guarantee",
      title: ["算法和保证", "The algorithm and its guarantee"],
      body: () => L(
        `<p><b>设定。</b>有 n 个数，每个数落在一个已知范围里。查一次，得到包含在原范围里的一个新范围；对一个数的查询结果，不受其他查询影响。每次查询代价都是 1。记 OPT 为<b>对这一份输入</b>，能证明答案的最少查询次数。OPT 可以事先“知道”该查谁，所以是很强的对手。</p>
        <p><b>“c 倍竞争”</b>指算法的查询次数不超过 c · OPT。</p>
        <p><b>选两个范围的规则</b>（开区间、查询也返回开区间的情况）。按下限排好，看前 k − 1 个是否都在其余的下面：</p>
        <ul><li>是：在其余的里面，取下限最小的两个。</li><li>不是：取第 k 个，以及前 k − 1 个里上限最大的那个。</li></ul>
        <p>论文证明，只要答案还没确定，任何正确的查法都至少要查这两个中的一个。每查完一组，OPT 剩下的次数至少少 1，而我们用了 2 次，所以总数不超过 2 · OPT。</p>
        <p><b>为什么 2 不能再小。</b>一个范围 (1, 5) 和 n 个范围 (3, 7) 比谁最小。对手可以一直给出没用的回答，让算法查满 2n 次；而事后看，只查前者或只查后者，n 次就够。</p>`,
        `<p><b>Setting.</b> There are n numbers, each in a known range. A query returns a new range contained in the old one, and the answers for one number do not depend on queries to the others. Every query costs 1. OPT is the fewest queries that can prove the answer <b>for this particular input</b>. OPT may “know” in advance whom to query, so it is a very strong rival.</p>
        <p><b>“c-competitive”</b> means the algorithm uses at most c · OPT queries.</p>
        <p><b>The rule for picking two ranges</b> (open intervals, with queries that also return open intervals). Sort by lower end and ask whether the first k − 1 all lie below the rest:</p>
        <ul><li>Yes: among the rest, take the two with the smallest lower ends.</li><li>No: take the k-th, and among the first k − 1 the one with the largest upper end.</li></ul>
        <p>The paper proves that while the answer is open, every correct procedure must query at least one of these two. Each round therefore removes at least 1 from what OPT still has to do and costs us 2, so the total is at most 2 · OPT.</p>
        <p><b>Why 2 cannot be improved.</b> Take one range (1, 5) and n ranges (3, 7), and ask which is smallest. An adversary can keep giving useless answers until the algorithm has made 2n queries, while in hindsight n queries, all to the former or all to the latter, are enough.</p>`),
    },
    {
      id: "results",
      title: ["不同情况下的结果", "Results for the different models"],
      body: () => L(`<p>论文没有实验，结果都是证明。结论取决于两件事：开始时给的是什么，查询返回的是什么。论文用“输入-返回”来命名，O 是开区间（不含端点），C 是闭区间（含端点），P 是准确值。例如 OP-P 表示输入里有开区间和准确值，查询直接返回准确值。</p>`,
        `<p>There are no experiments; the results are proofs. They depend on two things: what you start with and what a query returns. The paper names each model “input-return”, where O is an open interval (without its ends), C a closed interval (with its ends) and P an exact value. OP-P, for example, means open intervals and exact values as input, and queries that return exact values.</p>`) +
        table([L("情况", "Model"), L("找最小的一个", "Finding the smallest"), L("找第 k 小", "Finding the k-th smallest")], [
          [L("输入和返回都只有区间（O-O、C-C、OC-OC）", "only intervals in and out (O-O, C-C, OC-OC)"), L("2 · OPT，不能更好", "2 · OPT, cannot be improved"), L("2 · OPT，不能更好", "2 · OPT, cannot be improved")],
          [L("输入可含准确值，返回区间（OP-O、CP-C、OCP-OC）", "exact values allowed in, intervals out (OP-O, CP-C, OCP-OC)"), L("2 · OPT，不能更好", "2 · OPT, cannot be improved"), L("倍数不可能小于 k", "no multiple below k is possible")],
          [L("开区间或准确值，返回准确值（OP-P）", "open intervals or exact values in, exact values out (OP-P)"), L("OPT + 1", "OPT + 1"), L("倍数不可能小于 k；但有 OPT + k 的算法", "no multiple below k is possible, but an algorithm with OPT + k exists")],
        ], { prose: true }) +
        L(`<p>“倍数不可能小于 k”来自论文的一个例子，里面有 2k 个数：k 个范围是 (0, 5)，另外 k 个的准确值都是 3。对手让先查的 k − 1 个都很小，第 k 个才大于 3，算法要查 k 次；而事后看，只查大于 3 的那一个，就能确定第 k 小是 3。数的个数不到 2k 时，这个例子用不上。</p>
        <p>最后一行的两句话并不矛盾。OPT 很小时，比如只要 1 次，多查 k 次就已经是许多倍；OPT 很大时，多查 k 次几乎不算什么。</p>
        <p>如果输入有闭区间、查询又返回准确值，就没有固定的倍数。例如 n 个数的范围都是 [1, 3]，前面查到的都是 2，最后一个才是 1，而 OPT 一次就能查中那个 1。论文的办法是改变问题：有并列答案时，要求给出编号最靠前的那个，这样又能得到 2 倍。论文对“找最小”给出了证明，对“找第 k 小”只说可以用类似的方法。</p>
        <p>这些结果不涉及计算时间，也不说明平均情况下要查多少次。论文还把同样的方法用于最小生成树，这里不展开。</p>`,
          `<p>“No multiple below k” comes from an example in the paper with 2k numbers: k have the range (0, 5) and the other k are known to be exactly 3. The adversary makes the first k − 1 queried small and only the k-th larger than 3, so the algorithm needs k queries. In hindsight, querying just the one above 3 proves that the k-th smallest is 3. With fewer than 2k numbers this example does not apply.</p>
          <p>The two statements in the last row do not conflict. When OPT is small, say 1, then k extra queries are already many times as much; when OPT is large, k extra queries hardly matter.</p>
          <p>If the input has closed intervals and queries return exact values, no fixed multiple exists. Suppose n numbers all have the range [1, 3]: the first ones queried turn out to be 2 and only the last is 1, while OPT hits that 1 at once. The paper's way out is to change the question: when answers tie, the one that comes first in the numbering is required. That brings back a factor of 2. The paper proves this for the smallest; for the k-th smallest it only says that similar techniques work.</p>
          <p>These results say nothing about computing time or about how many queries are needed on average. The paper also applies the approach to minimum spanning trees, which we leave out here.</p>`),
    },
  ],
  tradeoff: ["作者说明的限制：每次查询代价都一样，论文提到也可以让代价随回答的精度变化，但没有研究；只比较查询次数，没有考虑算法本身的计算量。我们的理解：保证针对最坏情况，实际数据上用掉的次数可能离 2 倍还远；另外，这里一次只回答一个“第 k 小”的问题。",
    "Limits stated by the authors: every query costs the same (they mention that the cost could depend on how precise the answer is, but do not study it), and only queries are compared, not the algorithm's own computation. Our reading: the guarantee is for the worst case, so real data may stay well below the factor of 2, and only one “k-th smallest” question is answered at a time."],
  legacy: () => [`论文发表于 FSTTCS 2011，期刊版在 Theory of Computing Systems。见证集不是它首创的，它借用了 Bruce 等人 2005 年的框架。后来的研究把一次查一个改成每轮并行查几个（Erlebach 等，2021）。“确定答案就停”用在按综合分数选前几名上，见<a class="text-link" href="#method/certify-topk-2026">只证明决定</a>。`,
    `It appeared at FSTTCS 2011, with a journal version in Theory of Computing Systems. Witness sets were not new here; the paper borrows the framework from Bruce and colleagues (2005). Later work moved from one query at a time to several in parallel per round (Erlebach and colleagues, 2021). For stopping once the answer is certain when picking the best few by a combined score, see <a class="text-link" href="#method/certify-topk-2026">certify the choice</a>.`],
  modules: ["fusion"],
});

defineEntry("bitweaving-2013", {
  short: ["BitWeaving 按位扫描", "BitWeaving"],
  tldr: [
    "数据库常要扫一整列数，找出满足条件的行，例如“价格小于 20”。这些数压缩后常常只有 8 到 16 位，而处理器一次能处理 64 位，逐个取出来比较很浪费。Li 和 Patel 在 2013 年提出 BitWeaving，有两种存法。竖式把 64 个数的最高位放进一个 64 位的字，次高位放进下一个字，依此类推，一条指令就同时处理 64 个数的同一位。比较从最高位开始，一旦这 64 个数都分出了大小，剩下的低位就不用读，结果仍然准确。论文在十亿个均匀随机数上测量：4 位的数，扫描比当时的 SIMD-scan 快 20 倍；超过 12 位时，常常快 3 倍以上。代价是取回某一个数变慢，因为它的各位散在不同地方。横式取数快，但不能提前停。",
    "Databases often scan a whole column to find the rows that meet a condition, such as “price below 20”. Compressed, the numbers often take only 8 to 16 bits, while a processor handles 64 bits at a time, so comparing them one by one is wasteful. BitWeaving, by Li and Patel (2013), offers two layouts. The vertical one puts the top bits of 64 numbers into one 64-bit word, their second bits into the next word, and so on, so one instruction handles the same bit of 64 numbers. Comparison starts at the top bit. Once all 64 are decided, the lower bits are not read, and the result is still exact. On one billion uniform random numbers, scans were 20 times faster than the earlier SIMD-scan for 4-bit values and often more than 3 times faster above 12 bits. The price is slower retrieval of a single number, whose bits are spread out. The horizontal layout retrieves quickly but does not stop early.",
  ],
  hook: ["把 64 个数的同一位放进一个字，从最高位比起，分出大小就不再读低位。", "Pack the same bit of 64 numbers into one word, compare from the top, and skip the low bits once decided."],
  problem: ["一列数压缩后，每个可能只占 9 位。以前用 SIMD（一条指令处理几个数）的方法要先把每个数补到 32 位，再四个一组比较，9 位的数就浪费了 23 位，还要花指令去对齐。更早的“位切片索引”按位存放，但数越长，占用的缓存越多，扫描越慢。",
    "A compressed column may need only 9 bits per number. The earlier approach with SIMD, where one instruction handles several numbers, first pads each to 32 bits and compares them in fours. A 9-bit number then wastes 23 bits, and extra instructions go into alignment. The older bit-sliced index stores data bit by bit, but the longer the numbers, the more cache it occupies and the slower the scan."],
  idea: () => [`比较两个数的大小，从最高位看起，<b>第一个不同的位</b>就决定了结果，后面的位不用看。把许多数的同一${term("bit", "位")}放在一起，就能让一条普通的逻辑指令同时推进许多个比较，而且可以一起提前结束。`,
    `When two numbers are compared from the top, the <b>first bit where they differ</b> decides, and the rest can be ignored. Storing the same ${term("bit", "bit")} of many numbers together lets one ordinary logic instruction advance many comparisons at once, and lets them all finish early together.`],
  figure: () => {
    const v = [2, 9, 12, 3, 14, 1, 8, 10], name = [L("最高位", "top bit"), L("第 2 位", "2nd bit"), L("第 3 位", "3rd bit"), L("最低位", "last bit")];
    return figSvg(560, 224,
      fig.text(66, 28, L("数值", "values"), "fig-small", "end") + v.map((n, i) => fig.text(100 + i * 40, 28, n, "fig-strong")).join("") +
      fig.text(436, 28, L("和 6 比", "vs. 6"), "fig-small") +
      [0, 1, 2, 3].map(r => fig.text(66, 57 + r * 32, name[r], "fig-small", "end") +
        v.map((n, i) => fig.box(83 + i * 40, 40 + r * 32, 34, 24, (n >> (3 - r)) & 1, r < 2 ? "fig-box-blue" : "fig-box-muted")).join("") +
        fig.text(436, 57 + r * 32, (6 >> (3 - r)) & 1, "fig-strong") +
        fig.text(462, 57 + r * 32, r < 2 ? L("读", "read") : L("跳过", "skipped"), "fig-small", "start")).join("") +
      fig.text(66, 201, L("小于 6？", "below 6?"), "fig-small", "end") + v.map((n, i) => fig.box(83 + i * 40, 184, 34, 24, n < 6 ? 1 : 0, "fig-box-accent")).join(""),
      L("八个数按位存放，读两位就完成比较", "Eight numbers stored bit by bit; two bits finish the comparison"));
  },
  caption: ["一行就是内存里的一个字。读完前两行，八个数都已经分出大小，后两行不用读。", "Each row is one word in memory. After two rows all eight numbers are decided, and the last two rows are not read."],
  how: [
    ["先把每个值换成位数固定的整数编码，编码的大小顺序和原值一致，这样可以直接在编码上比较。", "Turn each value into a fixed-length integer code that keeps the original order, so comparisons work directly on the codes."],
    ["竖式：每 w 个数一段（w 是字长，例如 64），把同一位的 w 个比特存成一个字。", "Vertical layout: take segments of w numbers (w is the word length, such as 64) and store the w bits of each position as one word."],
    ["从最高位的字开始，用与、或、异或同时更新“已经更小”和“到目前为止相等”两组标记。", "Starting with the top word, use AND, OR and XOR to update two sets of flags: “already smaller” and “equal so far”."],
    ["“到目前为止相等”全部变成 0 时，这一段结束，跳到下一段。论文每读 4 位检查一次，避免频繁判断拖慢处理器。", "When “equal so far” is all zeros, the segment is finished; move to the next. The paper checks once every 4 bits, because constant checking slows the processor."],
    ["输出每行一个比特，表示是否满足条件；它还能传给下一个条件，让已经淘汰的行不再参与。", "Output one bit per row saying whether it matches. This can feed the next condition, so rows already ruled out no longer take part."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>这是我们自己编的例子，就是上面的图。八个 4 位的数，字长当作 8，条件是“小于 6”，6 的二进制是 0110。</p>`,
        `<p>This example is our own and is the one in the figure: eight 4-bit numbers, a word length of 8, and the condition “below 6”. In binary, 6 is 0110.</p>`) +
        table([L("数值", "Value"), "2", "9", "12", "3", "14", "1", "8", "10"], [
          [L("二进制", "Binary"), "0010", "1001", "1100", "0011", "1110", "0001", "1000", "1010"],
          [L("看完第 1 位", "After bit 1"), L("平", "tie"), L("大", "above"), L("大", "above"), L("平", "tie"), L("大", "above"), L("平", "tie"), L("大", "above"), L("大", "above")],
          [L("看完第 2 位", "After bit 2"), L("小", "below"), L("大", "above"), L("大", "above"), L("小", "below"), L("大", "above"), L("小", "below"), L("大", "above"), L("大", "above")],
        ], { compact: true }) +
        L(`<p>读两个字就有了答案：2、3、1 满足条件。另外两个字没有读，省了一半。</p><p>把 3 换成 7（0111）就不一样了：7 和 6 的前三位相同，要读到最后一位才分得出来，这一段一点也省不了。一段里只要有一个数和常数很接近，整段就得继续读。</p>`,
          `<p>Two words give the answer: 2, 3 and 1 match. The other two words are not read, saving half.</p><p>Replace 3 by 7 (0111) and things change: 7 and 6 share their first three bits, so the last bit is needed and this segment saves nothing. One number close to the constant is enough to keep the whole segment going.</p>`),
    },
    {
      id: "guarantee",
      title: ["算法、准确性和节省的估计", "The algorithm, its exactness and the expected saving"],
      body: () => L(
        `<p>以“小于 C”为例。v<sub>i</sub> 是装着第 i 位的字，C<sub>i</sub> 是把常数 C 的第 i 位重复 w 次。开始时 lt（已经更小）全为 0，eq（到目前为止相等）全为 1。从最高位起，每一位做：</p>
        <p><code>lt = lt OR (eq AND C<sub>i</sub> AND NOT v<sub>i</sub>)</code><br><code>eq = eq AND NOT (v<sub>i</sub> XOR C<sub>i</sub>)</code></p>
        <p><b>准确性。</b>eq 全为 0 时，每个数都已经在某一位和 C 分出大小，低位改变不了结果。所以提前停不带来任何误差。</p>
        <p><b>能省多少只是估计。</b>论文假设，每一位上，数和常数相同的概率都是 1/2。这样，看完前 b 位就能结束一段的概率是</p>
        <p>P(b) = (1 − (1/2)<sup>b</sup>)<sup>w·f</sup></p>
        <p>w 是字长，f 是这一段里还需要判断的数所占的比例。w = 64、f = 1 时，P(12) 约为 98%。如果前面的条件已经淘汰九成的行（f = 10%），看 8 位就有约 97.5% 的概率结束。真实数据不一定符合这个假设，最坏情况下所有位都要读。</p>
        <p><b>横式</b>把每个 k 位的数完整存放，前面加一个分隔位，用一次加法和几条逻辑指令同时比较一个字里的所有数。它也试过提前停，但多出来的计算抵消了好处，所以最后没有采用。</p>`,
        `<p>Take “below C”. v<sub>i</sub> is the word holding bit i, and C<sub>i</sub> is bit i of the constant C repeated w times. At the start lt (already smaller) is all zeros and eq (equal so far) all ones. From the top bit down, each step does:</p>
        <p><code>lt = lt OR (eq AND C<sub>i</sub> AND NOT v<sub>i</sub>)</code><br><code>eq = eq AND NOT (v<sub>i</sub> XOR C<sub>i</sub>)</code></p>
        <p><b>Exactness.</b> When eq is all zeros, every number has already differed from C at some bit, and lower bits cannot change the outcome. Stopping early therefore adds no error.</p>
        <p><b>The saving is only an estimate.</b> The paper assumes that at each bit a number agrees with the constant with probability 1/2. Then the probability that a segment can finish after b bits is</p>
        <p>P(b) = (1 − (1/2)<sup>b</sup>)<sup>w·f</sup></p>
        <p>where w is the word length and f the share of the segment's numbers still to be judged. With w = 64 and f = 1, P(12) is about 98%. If earlier conditions have removed nine rows in ten (f = 10%), 8 bits are enough with probability about 97.5%. Real data need not follow this assumption, and in the worst case every bit is read.</p>
        <p><b>The horizontal layout</b> stores each k-bit number whole, with one separator bit in front, and compares all numbers in a word with one addition and a few logic instructions. Early stopping was tried there too, but the extra work cancelled the benefit, so it was left out.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(`<p>测试用两颗 2.67 GHz 的 6 核 Xeon，数据全在内存里，单线程。第一组是十亿个均匀随机整数，条件是“小于某数”，约 10% 的行满足。</p>`,
        `<p>The tests ran on two 2.67 GHz six-core Xeons with all data in memory and one thread. The first set is one billion uniform random integers with a “less than” condition that about 10% of rows meet.</p>`) +
        table([L("比较", "Comparison"), L("结果", "Result")], [
          [L("4 位的数，两种 BitWeaving 对 SIMD-scan", "4-bit numbers, both BitWeaving layouts against SIMD-scan"), L("快 20 倍", "20 times faster")],
          [L("超过 12 位，对 SIMD-scan、位切片和 BL（紧密横排，仿 IBM Blink）", "above 12 bits, against SIMD-scan, bit-sliced and BL (tightly packed rows, modelled on IBM's Blink)"), L("常常快 3 倍以上", "often more than 3 times faster")],
          [L("竖式加提前停，数从 12 位加长到 32 位", "vertical with early stopping, from 12 up to 32 bits"), L("时间几乎不变", "time almost constant")],
          [L("改用 128 位 SIMD 指令", "switching to 128-bit SIMD instructions"), L("竖式只快约 20%，横式约 10%", "only about 20% faster for vertical, 10% for horizontal")],
          [L("TPC-H（约 10 GB）六个查询的扫描部分，对逐个比较", "scan part of six TPC-H queries (about 10 GB), against one-by-one comparison"), L("多数快一个数量级以上", "over ten times faster for most")],
        ], { prose: true }) +
        L(`<p>两种存法各有长处。条件多、数较长、筛选很严时，竖式更快；要取回很多数值时，横式更好。例如 TPC-H 的 Q6 要取出 24 位的价格来求和，横式就更快。</p>
        <p>要注意：那六个 TPC-H 查询事先已经把表连接好，测的只是扫描，不是整个查询。均匀随机数也正好接近论文的概率假设，如果许多值集中在比较常数附近，提前停的机会会少一些（这一点是我们的理解）。</p>`,
          `<p>Each layout has its strengths. The vertical one is faster with many conditions, longer numbers and strict filters; the horizontal one is better when many values must be fetched. In TPC-H Q6, for example, 24-bit prices are fetched and summed, and the horizontal layout wins.</p>
          <p>Note that for those six TPC-H queries the tables had been joined beforehand, so only the scan was measured, not the whole query. Uniform random numbers also happen to fit the paper's probability assumption; if many values sat close to the constant, there would be fewer chances to stop early (this last point is our reading).</p>`),
    },
  ],
  tradeoff: ["论文说明的代价：竖式里一个数的各位分散在多处，取回它可能多次错过缓存，明显变慢；横式每个数多占 1 位，也不能提前停。编码必须保持大小顺序，涉及算术或文本匹配的条件要先还原数值。我们的理解：它省的是内存带宽和指令，数据仍然全部存着；编码长度固定，没有再做熵编码。",
    "Costs stated in the paper: in the vertical layout a number's bits are scattered, so fetching it can miss the cache several times and is clearly slower; the horizontal layout spends 1 extra bit per number and does not stop early. Codes must keep the original order, and conditions with arithmetic or text matching need the values decoded first. Our reading: what it saves is memory traffic and instructions. All the data are still stored, in fixed-length codes with no entropy coding on top."],
  legacy: () => [`它的竖式受 1997 年位切片索引的启发，新增的是存放方式和提前停。2015 年 ByteSlice 改为按字节切，兼顾扫描和取数；同年 Feng 和 Lo 把按位并行推广到求和、最大值和中位数等汇总计算。从高位比起、分出大小就停，这个道理和<a class="text-link" href="#method/bit-median">按位求中位数</a>相同，不过论文没有引用那项工作。跳过整块数据的做法见<a class="text-link" href="#method/sma">SMA</a>。`,
    `Its vertical layout was inspired by the bit-sliced index of 1997; what it added is the arrangement in memory and early stopping. In 2015 ByteSlice cut by bytes instead, to serve both scanning and fetching, and Feng and Lo extended bit-parallel processing to sums, maxima, medians and other aggregates. Working from the top bit and stopping once decided is also the principle of the <a class="text-link" href="#method/bit-median">bitwise median</a>, though the paper does not cite that work. For skipping whole blocks of data, see <a class="text-link" href="#method/sma">SMA</a>.`],
  modules: ["fusion", "entropy"],
});

defineEntry("seacow-2022", {
  short: ["SEACOW 带摘要的压缩", "SEACOW"],
  tldr: [
    "科学家常在很大的数组里找东西，例如天文图里的亮点，或某一小块区域。一般的压缩文件要全部解开才能找。Kim、Lee 和 Chung 在 2022 年提出 SEACOW：用最简单的 Haar 小波无损压缩整数数组，切成能单独解码的小块，并在文件里附上两份摘要。一份是分层的最小值和最大值，用来判断哪些块不可能有要找的数，直接跳过；另一份是小波本来就会产生的缩略图。八个数据集上，两份摘要平均只占压缩后大小的约 1.5% 和 5%。相似的数聚在一起时，查找可以比不压缩还快；亮暗到处混杂时，一块也跳不过，就没有好处。它只支持整数。",
    "Scientists often search very large arrays, for bright spots in a telescope image or for one small region. An ordinary compressed file must be unpacked completely first. SEACOW, by Kim, Lee and Chung (2022), compresses integer arrays losslessly with the simplest wavelet, Haar, cuts them into blocks that can be decoded alone, and puts two summaries in the file. One holds minimum and maximum values in layers, to rule out blocks that cannot contain the value sought. The other is the thumbnail that the wavelet produces anyway. Across eight datasets the two take on average about 1.5% and 5% of the compressed size. When similar values sit together, a search can be faster than on uncompressed data; when bright and dark are mixed everywhere, no block can be skipped and nothing is gained. It handles integers only.",
  ],
  hook: ["压缩文件自带每块的最小、最大值和缩略图，查找时跳过不可能的块。", "The compressed file carries each block's min and max and a thumbnail, so a search skips blocks that cannot match."],
  problem: ["数组数据库存放望远镜、卫星和气象雷达的数据，当时大多只用通用压缩方法。压得紧的，解码太慢；解码快的，压得不够。为某种查询专门设计的索引格式虽然快，但要做别的运算，就得先还原成普通数组。",
    "Array databases hold data from telescopes, satellites and weather radar, and at the time mostly relied on general-purpose compression. Methods that compress well decode slowly, and fast ones compress less. Index formats designed for one kind of query are quick, but other operations first need the ordinary array back."],
  idea: () => [`要压缩一块数，本来就得知道<b>这一块的数有多大</b>，才能决定每个数用几${term("bit", "位")}。SEACOW 把这份信息做成一棵最小、最大值的树存进文件，于是同一份信息用两次：压缩时决定位数，查找时排除不可能的块。`,
    `To pack a block of numbers you already need to know <b>how large they are</b>, because that decides how many ${term("bit", "bits")} each one gets. SEACOW stores this as a tree of minimum and maximum values, so the same information works twice: it sets the bit lengths when compressing and rules out blocks when searching.`],
  figure: () => {
    const x = [20, 154, 288, 422], node = (cx, w, y, text, cls) => fig.box(cx - w / 2, y, w, 34, text, cls);
    return figSvg(560, 250,
      fig.line(280, 58, 140, 82) + fig.line(280, 58, 420, 82) + fig.line(140, 116, 79, 140) + fig.line(140, 116, 213, 140) + fig.line(420, 116, 347, 140) + fig.line(420, 116, 481, 140) +
      fig.text(280, 16, L("找大于 90 的数（每格写着最小–最大值）", "find values above 90 (each box shows min–max)"), "fig-small") +
      node(280, 118, 24, "12–102", "fig-box-blue") + node(140, 118, 82, "12–44", "fig-box-muted") + node(420, 118, 82, "13–102", "fig-box-blue") +
      ["12–14", "40–44", "100–102", "13–15"].map((t, i) => node(x[i] + 59, 118, 140, t, i === 2 ? "fig-box-accent" : "fig-box-muted")).join("") +
      [L("不用看", "never checked"), L("不用看", "never checked"), L("解码这块", "decode this one"), L("跳过", "skip")].map((t, i) => fig.text(x[i] + 59, 200, t, i === 2 ? "fig-strong" : "fig-small")).join("") +
      fig.text(280, 236, L("左半边最大只有 44，下面两块一起排除", "the left half never exceeds 44, so both its blocks are ruled out"), "fig-small"),
      L("从上往下查最小值和最大值，只剩一块要解码", "Checking minimum and maximum from the top leaves one block to decode"));
  },
  caption: ["示意图，用一维数据；二维数组里每个节点分成四个。只有第三块需要解码。", "A sketch with one-dimensional data; in a 2D array each node splits into four. Only the third block has to be decoded."],
  how: [
    ["把数组切成大块（chunk），这是一次读盘的单位；大块里再分小块（block），这是解码的单位。", "Cut the array into chunks, the unit read from disk, and each chunk into blocks, the unit that is decoded."],
    ["从小块往上，逐层合并出最小值和最大值，建成一棵树，压缩后放在文件头。", "From the blocks upwards, merge minimum and maximum layer by layer into a tree, compress it and put it in the file header."],
    ["对每个大块做 Haar 小波，得到一张取平均的缩略图和几层细节。", "Apply a Haar wavelet to every chunk, giving an averaged thumbnail and several layers of detail."],
    ["用树估计每个小块需要几位，再把块里的数按这个位数紧密排好。", "Use the tree to estimate how many bits each block needs, and pack its numbers tightly at that length."],
    ["可选的最后一步（论文叫 BR）：游程编码加固定码表的 Huffman 编码，更小但更慢。", "An optional last step, called BR: run-length coding plus Huffman coding with fixed tables, smaller but slower."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>数字是我们编的，就是上面的图。八个数，两个一块：<code>12 14 | 40 44 | 100 102 | 13 15</code>。</p><ol><li><b>查找。</b>要找大于 90 的数。整个数组是 12–102，可能有；左半是 12–44，不可能，两块一起跳过；右半是 13–102，继续往下；100–102 要解码，13–15 跳过。四块只解一块。</li><li><b>小波。</b>每两个数换成平均和差：平均是 13、42、101、14，差是 2、4、2、2。</li><li><b>位数。</b>把左右两半各当成一个大块，做一层小波，每个大块就有一个平均块和一个细节块，每块两个数。同一块里的数用同样的位数：最大的数要几位，再加 1 位符号。左半的平均最大是 42，要 6 + 1 = 7 位，差最大是 4，要 3 + 1 = 4 位；右半的平均最大是 101，要 7 + 1 = 8 位，差是 2，要 2 + 1 = 3 位。</li><li>一共 2 × (7 + 4 + 8 + 3) = 44 位，原来是 8 × 8 = 64 位。这里没算树和块头，真实数据里要算进去。</li></ol><p>如果把 102 和第一块的 14 对调，第一块成为 <code>12 102</code>，第一块也要解码，它的差变成 90，位数随之变多。<b>相近的数聚在一起，查找和压缩才会同时受益。</b></p>`,
        `<p>The numbers are ours and match the figure. Eight values, two per block: <code>12 14 | 40 44 | 100 102 | 13 15</code>.</p><ol><li><b>Search.</b> Find values above 90. The whole array spans 12–102, so perhaps. The left half spans 12–44, impossible, and both its blocks are skipped. The right half spans 13–102, so go down: 100–102 must be decoded, 13–15 is skipped. One block in four is decoded.</li><li><b>Wavelet.</b> Replace each pair by its average and difference: averages 13, 42, 101, 14 and differences 2, 4, 2, 2.</li><li><b>Bit lengths.</b> Treat each half as one chunk with one wavelet level, so each chunk has one block of averages and one of details, two numbers in each. All numbers in a block get the same length: the bits of the largest one plus 1 for the sign. In the left half the largest average, 42, needs 6 + 1 = 7 bits and the largest difference, 4, needs 3 + 1 = 4. In the right half the largest average, 101, needs 7 + 1 = 8 and the differences, 2, need 2 + 1 = 3.</li><li>That is 2 × (7 + 4 + 8 + 3) = 44 bits against 8 × 8 = 64. The tree and the block headers are left out here; in real data they count.</li></ol><p>Swap the 102 with the 14, so the first block is <code>12 102</code>, and that block must be decoded too, while its difference becomes 90 and needs more bits. <b>Searching and compressing gain together only when similar values sit together.</b></p>`),
    },
    {
      id: "architecture",
      title: ["树怎样存得很小，位数怎样定", "How the tree stays small and the bit lengths are set"],
      body: () => L(
        `<p><b>最小、最大值树（HMMT）。</b>二维数组里每个节点有 4 个孩子，三维有 8 个，最底层一个节点对应一个小块。节点太多会占空间，所以：</p><ul><li>只有根节点存准确的最小值和最大值。</li><li>其他节点只记<b>最高的 1 在第几位</b>。例如 100 的二进制是 1100100，最高的 1 在第 7 位。</li><li>孩子的最小值不会比父亲小，最大值不会比父亲大，所以父子记的是同一个位次时，只存和父亲的差，也不用存正负号；换到更低的位时（见下一条），直接存新的位置。</li><li>最小值和最大值的最高位相同时，把两者相同的后续几位也记下来，再往更低的位看，范围就更准。</li></ul><p>因此这棵树给出的是<b>近似范围</b>。按我们的理解，这个范围只会偏宽，不会偏窄：最坏是多解码几块，不会漏掉结果。</p><p><b>缩略图块需要几位。</b>平均值一定落在原来的最小值和最大值之间，所以直接由树算出：</p>
        <div class="math"><span class="lbl">估计位数</span>max( B(min), B(max) ) + 1</div><p>B 是一个数的二进制位数，加的 1 位是符号。</p><p><b>细节块需要几位。</b>细节通常比原数小。论文大致假设，小波层数每加 1，就少 1 位：</p>
        <div class="math"><span class="lbl">估计位数</span>max( 0, max( B(min), B(max) ) + 1 − L )</div><p>L 是小波的层号。这只是估计，所以每个小块的开头还记下“估计和实际差几位”。估计不准只会多花一点空间，<b>不影响无损还原</b>。</p><p><b>Huffman 码表是固定的。</b>作者只在 Star 数据集上统计了一次，按“这块用几位”分别拟合正态分布，得到一组码表，所有数据集共用，所以文件里不必另存码表。这些都是人工设计的规则，没有神经网络，也没有训练的 loss。</p>`,
        `<p><b>The tree of minimum and maximum values (HMMT).</b> A node has 4 children in a 2D array and 8 in 3D, and each bottom node belongs to one block. Many nodes would take space, so:</p><ul><li>Only the root stores its exact minimum and maximum.</li><li>Other nodes record only <b>the position of the highest 1</b>. In binary 100 is 1100100, so its highest 1 is at position 7.</li><li>A child's minimum is never below its parent's and its maximum never above, so while parent and child refer to the same bit, only the difference from the parent is stored, without a sign. After moving to a lower bit (next point), the new position itself is stored.</li><li>When minimum and maximum have the same highest position, the further bits they share are written too, and the tree moves on to lower bits, which makes the range tighter.</li></ul><p>The tree therefore gives <b>approximate ranges</b>. As we read it, they can only be too wide, never too narrow: at worst a few extra blocks are decoded, and no result is missed.</p><p><b>Bits for the thumbnail block.</b> An average always lies between the original minimum and maximum, so the tree gives it directly:</p>
        <div class="math"><span class="lbl">Estimated bits</span>max( B(min), B(max) ) + 1</div><p>B is the number of binary digits of a value; the added 1 is for the sign.</p><p><b>Bits for the detail blocks.</b> Details are usually smaller than the original values. The paper roughly assumes one bit less for each further wavelet level:</p>
        <div class="math"><span class="lbl">Estimated bits</span>max( 0, max( B(min), B(max) ) + 1 − L )</div><p>L is the wavelet level. This is only an estimate, so each block starts with the difference between the estimated and the real length. A poor estimate costs a little space and <b>does not affect lossless recovery</b>.</p><p><b>The Huffman tables are fixed.</b> The authors gathered statistics once, on the Star dataset, fitting a normal distribution for each block bit length, and use the resulting tables for every dataset, so no table has to be stored. All of this is hand-designed: there is no neural network and no training loss.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        `<p>数据是八个整数数组：望远镜和太阳图像、火星影像、水星和月球的高程，以及四维的气象雷达数据。全部无损。表里是<b>压缩率</b>（原大小除以压缩后大小，越大越好），已计入树和缩略图。</p>`,
        `<p>The data are eight integer arrays: telescope and solar images, a Mars mosaic, elevation maps of Mercury and the Moon, and four-dimensional weather radar. Everything is lossless. The table gives the <b>compression ratio</b> (original size over compressed size, larger is better), with tree and thumbnail included.</p>`) +
        table([L("数据集", "Dataset"), "SEACOW", "SEACOW+BR", "Huffman", "LZW+Huffman", "SPIHT", "ZFP"], [
          [L("Star（星空）", "Star"), "1.19", "1.36", "<b>1.62</b>", "1.20", "1.17", "1.00"],
          [L("Jupiter（木星）", "Jupiter"), "4.13", "<b>4.57</b>", "2.38", "2.27", "2.83", "2.18"],
          [L("Mercury（水星高程）", "Mercury elevation"), "1.77", "2.11", "1.19", "<b>2.22</b>", "1.69", "1.12"],
          [L("Lunar（月球高程）", "Lunar elevation"), "1.76", "1.78", "1.13", "1.11", "1.57", "<b>2.45</b>"],
          [L("GridRad（雷达，大多是 0）", "GridRad radar, mostly 0"), "20.44", "41.21", "7.39", "<b>49.94</b>", "7.66", "10.45"],
        ]) +
        L(`<p>（八个中的五个，粗体是这几列里最好的。）加上 BR 后，它在八个里的四个（Jupiter、Solar、Mars、SDO）领先于其他无损方法。论文说它的平均压缩率最高，这要看怎么平均：我们按表直接求算术平均，LZW+Huffman 是 7.63，高于它的 7.17，因为 GridRad 一个数据集的数字特别大；去掉 GridRad，或改用几何平均，SEACOW+BR 都是最高。</p>
        <p><b>查找速度。</b>没有 BR 的版本，在 Mars、Mercury、Lunar 上找一个数的时间和不压缩差不多，在 Solar 和 SDO 上快一些；Jupiter 上相近的数聚在一起，只用不到一半的时间；GridRad 大多是 0，几乎都能跳过，快了十倍以上（都从论文的柱状图估读）。最差的是 Star：黑底上到处是亮星，每一块都有 0 到 255，一块也跳不过，比不压缩慢。加上 BR 后，查找平均慢 36%。</p>
        <p><b>写入。</b>压缩 6 GB 的月球数据，连建树共 360 秒（不带 BR），原样存放是 296 秒。</p>
        <p><b>这些数字没有说明的事。</b>论文没有和 PNG、JPEG 2000 无损、JPEG XL 这类图像格式比较。查找实验测的是找某个数和在一个区域里找数；用缩略图加快求和、求平均是论文提出的用途，没有给出测量。</p>`,
          `<p>(Five of the eight; bold marks the best in these columns.) With BR it leads the other lossless methods on four of the eight: Jupiter, Solar, Mars and SDO. The paper says its average ratio is the highest, but that depends on the average. Taking the plain mean of the table ourselves, LZW+Huffman gets 7.63 against 7.17, because the one number for GridRad is so large; without GridRad, or with a geometric mean, SEACOW+BR does come first.</p>
          <p><b>Search speed.</b> Without BR, finding a value takes about as long as on uncompressed data for Mars, Mercury and Lunar, and somewhat less for Solar and SDO. On Jupiter, where similar values sit together, it takes less than half the time. GridRad is mostly 0 and nearly all of it can be skipped, making it over ten times faster (all read off the paper's bar charts). Star is the worst case: bright stars lie all over a black background, every block spans 0 to 255, nothing can be skipped, and it is slower than uncompressed. Adding BR makes searches 36% slower on average.</p>
          <p><b>Writing.</b> Compressing the 6 GB lunar data takes 360 seconds including the tree (without BR), against 296 seconds to store it as it is.</p>
          <p><b>What the numbers do not show.</b> There is no comparison with image formats such as PNG, lossless JPEG 2000 or JPEG XL. The search tests look for a value, in the whole array or inside a region. Speeding up sums and averages with the thumbnail is proposed as a use, but no measurement is given.</p>`),
    },
  ],
  parentNotes: {
    mallat: ["变换部分就是逐层分解的小波，选了最简单的 Haar：低频部分正好是取平均的缩略图，可以直接当摘要用。",
      "The transform is the layer-by-layer wavelet decomposition with the simplest filter, Haar, whose low-frequency part is exactly an averaged thumbnail and so serves as a summary."],
    huffman: ["可选的最后一步用 Huffman 编码，码表事先定好，按每块的位数选用。",
      "The optional last step uses Huffman coding with tables fixed in advance and chosen by each block's bit length."],
  },
  tradeoff: ["论文说明的限制：只支持整数，小数要先乘上 10 的若干次方变成整数。小波层数增加，文件一般会变小（水星数据到第五层反而变大），但从四层起解码明显变慢，所以实验用三层；大块切得小也有类似的取舍。我们的理解：跳过数据靠的是相近的数聚在一起，这一点和其他存最小、最大值的方法一样；另外 Haar 加简单编码偏重速度；它在论文比较的方法里压缩率不差，但和专门的图像无损格式相比如何，论文没有测。",
    "Limits stated in the paper: integers only, so decimals must first be multiplied by a power of ten. More wavelet levels generally make the file smaller (though on Mercury the fifth level makes it larger), but decoding slows sharply from four levels on, so the tests use three; smaller chunks bring a similar trade-off. Our reading: skipping depends on similar values sitting together, as with any method that stores minimum and maximum, and Haar with simple coding favours speed. Its ratios hold up well among the methods compared, but how they compare with dedicated lossless image formats was not tested."],
  legacy: () => [`给每块数据存最小值和最大值的想法早就有，见<a class="text-link" href="#method/sma">SMA</a>（论文没有引用它）；多层的版本见相关论文里的 MRA-tree。SEACOW 的做法是把树和小波缩略图放进压缩文件，并让树同时服务于压缩。能只解一小块、又自带缩略图，这一点和<a class="text-link" href="#method/jpeg-2000">JPEG 2000</a> 相似，但 JPEG 2000 没有这种供查找用的最小、最大值树。`,
    `Storing a minimum and maximum per block is an old idea; see <a class="text-link" href="#method/sma">SMA</a>, which the paper does not cite, and for a layered version the MRA-tree among the related papers. What SEACOW does is put the tree and the wavelet thumbnail inside the compressed file and let the tree serve compression as well. Decoding a small part alone and having a thumbnail built in also resembles <a class="text-link" href="#method/jpeg-2000">JPEG 2000</a>, which however has no such minimum–maximum tree for searching.`],
  modules: ["wavelet", "fusion"],
});

defineEntry("certify-topk-2026", {
  short: ["只证明决定", "Certify the choice"],
  tldr: [
    "要从几十个算法里挑出最稳健的三个，按理得把每个算法在每个测试场景上都跑一遍。Sui 和 Tang（2026）指出，要确定的只是“选哪三个”，不是每个的准确分数。他们给每个候选的分数保留一个有保证的范围，这里的分数是最坏那部分场景的平均损失。入选者的最坏可能，仍比落选者的最好可能要好，就可以停，结果保证准确。预测模型只用来决定先查哪个，不能决定何时停，所以预测再差也不会选错，只会多查。在两个公开数据表上，它用 3150 次中的 630 次、2200 次中的 981 次查询就确定了前三名，是事后算出的最少次数的 1.14 和 1.18 倍。这是在现成结果上回放得到的查询次数，不是省下的运行时间。预印本，尚未同行评审。",
    "To pick the three most robust of a few dozen algorithms, you would normally run every one on every test scenario. Sui and Tang (2026) point out that only the choice of three must be certain, not each exact score. They keep a guaranteed range for every candidate's score, here the average loss over its worst scenarios. When the worst possible score of every selected candidate still beats the best possible score of every rejected one, they stop, and the choice is guaranteed exact. A prediction model only decides what to query next, never when to stop, so bad predictions cost extra queries but cannot cause a wrong choice. On two public tables it settled the top three after 630 of 3150 and 981 of 2200 queries, 1.14 and 1.18 times the minimum computed in hindsight. These are query counts replayed on existing results, not running time saved. It is a preprint, not peer reviewed.",
  ],
  hook: ["预测决定先查哪个，有保证的上下限决定什么时候停。", "Predictions decide what to query next; guaranteed limits decide when to stop."],
  problem: ["评估一次可能就是跑一遍程序或解一道优化题，候选数乘以场景数，总量很大。用模型预测分数可以很快，但平均预测得准，不等于分得清第 k 名和第 k + 1 名，也没法保证没查过的场景里不会有意外。",
    "One evaluation may mean running a program or solving an optimization problem, and the total is candidates times scenarios. A model can predict scores quickly, but being accurate on average does not mean telling rank k from rank k + 1, and it cannot rule out a surprise in a scenario nobody checked."],
  idea: ["把两件事<b>分开</b>：下一步查什么，可以靠猜；什么时候能停，只看有保证的上下限。猜得好，查得少；猜得不好，多查几次，答案不变。最后要证明的是“这几个入选”，分数本身可以一直不精确。",
    "<b>Separate</b> two jobs. What to query next may be guessed; when to stop depends only on guaranteed limits. Good guesses mean fewer queries, bad guesses mean more, and the answer is the same. What gets proved is that these candidates are the ones to select; their scores can stay imprecise."],
  figure: () => {
    const x = v => 90 + v * 400;
    const bar = (n, a, b, i, cls) => fig.text(70, 45 + i * 34, n, "fig-strong", "end") + '<rect class="fig-box ' + cls + '" x="' + x(a) + '" y="' + (31 + i * 34) + '" width="' + (x(b) - x(a)) + '" height="20" rx="3"/>';
    return figSvg(560, 200,
      bar("A", .1, .32, 0, "fig-box-accent") + bar("B", .18, .4, 1, "fig-box-accent") + bar("C", .5, .78, 2, "fig-box-blue") + bar("D", .6, .95, 3, "fig-box-blue") +
      fig.line(x(.45), 22, x(.45), 164, "fig-dash") +
      fig.text(x(.45), 14, L("分界", "cut"), "fig-small") +
      fig.text(x(.2), 186, L("入选：最坏也在分界左边", "selected: worst case is left"), "fig-small") +
      fig.text(x(.74), 186, L("落选：最好也在分界右边", "rejected: best case is right"), "fig-small") +
      fig.text(x(1), 14, L("损失越大越差 →", "more loss, worse →"), "fig-small", "end"),
      L("四个候选的分数范围，被一条分界线分开", "Score ranges of four candidates separated by one cut"));
  },
  caption: ["选损失最小的两个。A 和 B 的范围重叠，谁第一还不知道，但入选的一定是它们，可以停了。",
    "Selecting the two with the least loss. The ranges of A and B overlap, so we do not know which is first, but they are certainly the two to select. We can stop."],
  how: [
    ["每个“候选 × 场景”先给一个一定成立的损失范围，例如 0 到 1，由此算出每个候选分数的上下限。", "Give every candidate–scenario pair a loss range that certainly holds, such as 0 to 1, and derive an upper and a lower limit for each candidate's score."],
    ["暂时选出下限最小的 k 个。", "Tentatively select the k candidates with the lowest lower limits."],
    ["检查：入选者中最大的上限，是否小于落选者中最小的下限。是就停。", "Check whether the largest upper limit among the selected is below the smallest lower limit among the rejected. If so, stop."],
    ["否则，在卡住分界的那个候选里，挑一个预测损失很高、最可能改变下限的场景去查。", "Otherwise take the candidate that blocks the cut and query the scenario whose predicted loss would raise its lower limit most."],
    ["用准确结果替换那一格的范围，更新上下限和预测，重复。", "Replace that pair's range with the exact result, update limits and predictions, and repeat."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>这是我们自己编的例子。两个候选 A、B，三个场景，选损失较小的一个。分数是最坏两个场景的平均损失。开始时只知道每个损失在 0 到 1 之间。</p>`,
        `<p>This example is our own. There are two candidates, A and B, and three scenarios; pick the one with less loss. The score is the average loss over the two worst scenarios. At the start each loss is only known to be between 0 and 1.</p>`) +
        table([L("查了什么", "Query"), L("A 的分数范围", "Range of A's score"), L("B 的分数范围", "Range of B's score")], [
          [L("还没查", "none yet"), "0 – 1", "0 – 1"],
          [L("B 场景 1 = 0.9", "B, scenario 1 = 0.9"), "0 – 1", "0.45 – 1"],
          [L("B 场景 2 = 0.8", "B, scenario 2 = 0.8"), "0 – 1", "0.85 – 0.95"],
          [L("A 场景 1 = 0.2", "A, scenario 1 = 0.2"), "0.1 – 1", "0.85 – 0.95"],
          [L("A 场景 3 = 0.3", "A, scenario 3 = 0.3"), "0.25 – 0.65", "0.85 – 0.95"],
        ]) +
        L(`<p>A 最坏是 0.65，B 最好是 0.85，所以选 A，不会错。六格只查了四格。A 的场景 2 和 B 的场景 3 是多少，仍然不知道，也不需要知道。</p><p>可以看到，查出大的损失会抬高下限，适合用来淘汰；查出小的损失会压低上限，适合用来确认入选。为了简单，这里的查询顺序是我们自己排的，不是论文算法选出来的。</p>`,
          `<p>A is at worst 0.65 and B at best 0.85, so choosing A cannot be wrong. Only four of the six pairs were queried. A's scenario 2 and B's scenario 3 are still unknown, and need not be known.</p><p>Finding a large loss raises a lower limit, which helps reject; finding a small loss lowers an upper limit, which helps select. To keep things simple we chose the order of queries ourselves; it is not the order the paper's algorithm would pick.</p>`),
    },
    {
      id: "guarantee",
      title: ["保证是什么，靠哪些条件", "What is guaranteed, and under which conditions"],
      body: () => L(
        `<p><b>前提。</b>查一次得到准确值；公开给出的初始范围一定包含真值；不同候选之间没有共用的查询，任何一种组合都可能出现；分数并列时按固定编号决定先后。</p>
        <p><b>停止条件（定理 2）。</b>记 U<sub>i</sub> 为入选者 i 分数的上限，L<sub>j</sub> 为落选者 j 分数的下限，分数越小越好。结果已经确定，<b>当且仅当</b></p>
        <p>所有入选者中最大的 U<sub>i</sub> &lt; 所有落选者中最小的 L<sub>j</sub>（相等时看编号）</p>
        <p>够不够都由它说了算：满足就一定对；不满足，就一定存在一种还没被排除的情况，会让选择改变。</p>
        <p><b>预测不影响正确性（命题 5）。</b>主算法叫 CAS-PG。无论预测多差，哪怕故意误导，它都返回准确的前 k 名，并且在自己的查询顺序里，一能确定就立刻停。最多查完整张表。</p>
        <p><b>不保证查得少（命题 4）。</b>有些输入，事后看查 1 次就够，但任何不出错的确定性算法，在某种情况下都要把 n 个未知格全查完；随机算法平均也至少要 (n + 1)/2 次。所以论文不声称有固定倍数，而是逐个例子和事后最少次数比。对这里用的分数，在每次查询代价相同时，这个最少次数可以在多项式时间内准确算出。</p>`,
        `<p><b>Assumptions.</b> A query returns the exact value. The ranges given at the start certainly contain the true values. Candidates share no queries, and every combination of values is possible. Ties are broken by fixed numbering.</p>
        <p><b>Stopping condition (Theorem 2).</b> Let U<sub>i</sub> be the upper limit of selected candidate i's score and L<sub>j</sub> the lower limit of rejected candidate j's, with lower scores better. The choice is certain <b>if and only if</b></p>
        <p>the largest U<sub>i</sub> among the selected &lt; the smallest L<sub>j</sub> among the rejected (equal values go by number)</p>
        <p>It works both ways: if it holds, the choice is right; if it fails, there is a case not yet ruled out in which the choice would change.</p>
        <p><b>Predictions do not affect correctness (Proposition 5).</b> The main algorithm is called CAS-PG. However bad the predictions, even deliberately misleading ones, it returns the exact top k and stops as soon as its own sequence of queries makes the choice certain. At most it queries the whole table.</p>
        <p><b>Few queries are not guaranteed (Proposition 4).</b> For some inputs 1 query is enough in hindsight, yet any error-free deterministic algorithm must in some case query all n unknown entries, and a randomized one needs at least (n + 1)/2 on average. So the paper claims no fixed multiple and compares each case with the minimum in hindsight. For the score used here, with equal query costs, that minimum can be computed exactly in polynomial time.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(`<p>主要实验用两张公开的算法成绩表：OPENML-WEKA-2017 是 30 个分类器 × 105 个数据集，按最坏 10% 的平均损失打分；CSP-Minizinc-Obj-2016 是 22 个求解器 × 100 个实例，按最坏 50% 打分。都选前三名。表里是查询次数，括号里是事后最少次数的倍数。所有方法用同一个停止条件，答案都准确，差别只在查询顺序。</p>`,
        `<p>The main experiments use two public tables of algorithm results. OPENML-WEKA-2017 has 30 classifiers × 105 datasets, scored by the average over the worst 10%; CSP-Minizinc-Obj-2016 has 22 solvers × 100 instances, scored over the worst 50%. Both select the top three. The table gives query counts and, in brackets, multiples of the minimum in hindsight. All methods share the same stopping condition and return the exact answer; only the order of queries differs.</p>`) +
        table([L("方法", "Method"), "OPENML", "MiniZinc"], [
          [L("全部查完", "query everything"), "3150 (5.69×)", "2200 (2.64×)"],
          [L("CAS-PD，不用预测", "CAS-PD, no prediction"), "1872 (3.38×)", "1699 (2.04×)"],
          [L("CAS-PG-T，只从本次已查的结果中学习", "CAS-PG-T, learns only from this run's queries"), "709 (1.28×)", "1144 (1.37×)"],
          [L("CAS-PG，另外使用历史数据", "CAS-PG, also uses historical data"), "630 (1.14×)", "981 (1.18×)"],
          [L("事后算出的最少次数", "minimum in hindsight"), "554 (1.00×)", "834 (1.00×)"],
        ], { highlight: 3 }) +
        L(`<p>CAS-PG 训练时用到了其他实例的完整成绩，这部分没有计入查询次数。所以和不用预测的方法作公平比较，应该看 CAS-PG-T。把历史预测打乱后，查询次数升到最少次数的 1.17 到 1.43 倍，答案仍然准确。</p>
        <p>另一个实验是合成的储能调度题，每次查询真的要解一道优化题。不用预测的版本省去了 93.0% 的求解；最差的一组省 71.0%。但在四个能算出最少次数的小题上，它用了 2 到 11 倍，所以省得多不等于接近最优。</p>
        <p><b>这些数字没有说明什么：</b>主要实验是在现成表格上回放，数的是查询次数，不是运行时间。证据只有两张表、各一个打分标准。MiniZinc 表里 2200 个值有 1528 个正好是 0 或 1，这会影响结果。</p>`,
          `<p>CAS-PG was trained on complete results from other instances, which are not counted as queries. The fair comparison with methods that use no prediction is therefore CAS-PG-T. When the historical predictions were shuffled, the count rose to 1.17–1.43 times the minimum and the answers stayed exact.</p>
          <p>Another experiment uses synthetic battery scheduling, where each query really solves an optimization problem. A version without prediction avoided 93.0% of the solves, and 71.0% in the worst setting. But on four small problems where the minimum could be computed, it used 2 to 11 times as many, so large savings do not mean close to optimal.</p>
          <p><b>What the numbers do not show:</b> the main experiments replay existing tables and count queries, not running time. The evidence is two tables with one scoring level each. In the MiniZinc table 1528 of the 2200 values are exactly 0 or 1, which affects the outcome.</p>`),
    },
  ],
  tradeoff: ["作者说明的限制：候选之间共用计算，或者查询只返回范围时，上面的定理和倍数都不能直接套用；论文的金融例子属于这种情况，几次重复计时没有显示出稳定的加速。验收标准是在看过初步数值之后定下的。我们的理解：方法依赖一个可靠的初始范围，范围太宽时，要查很多次上下限才会动；如果第 k 名和第 k + 1 名很接近，也省不了多少。",
    "Limits stated by the authors: when candidates share computations, or queries return only ranges, the theorems and multiples above do not carry over directly. The paper's finance example is such a case, and repeated timings showed no consistent speedup. The pass marks were set after pilot values had been seen. Our reading: the method depends on reliable starting ranges, and if these are wide, many queries pass before the limits move; if ranks k and k + 1 are close, little is saved."],
  legacy: () => [`这是 2026 年 10 月的 arXiv 预印本，截至 2026 年底没有查到正式发表的版本。同年 11 月，Cao 和 Xiao 的预印本把“确定排名就停”用在磁盘上的向量检索，并引用了它；他们把几次读取合并的代价也算了进去。更早的同类思想见<a class="text-link" href="#method/threshold-algorithm">阈值算法</a>和<a class="text-link" href="#method/selection-queries">逐步收窄的选择</a>，这篇论文没有引用这两项工作。`,
    `This is an arXiv preprint from October 2026; at the end of 2026 we found no formally published version. In November a preprint by Cao and Xiao applied stopping at a certain ranking to vector search on disk, citing this paper, and also counted the effect of merging several reads. For earlier ideas of the same kind see the <a class="text-link" href="#method/threshold-algorithm">threshold algorithm</a> and <a class="text-link" href="#method/selection-queries">selection by ranges</a>; this paper cites neither.`],
  modules: ["fusion", "learned"],
});
