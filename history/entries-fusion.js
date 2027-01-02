"use strict";

/*
 * Computing on compressed data, beyond the mean: many values of one place become one.
 * Medians and quantiles, reading only what a query needs, copying one real observation,
 * and working on a learned codec's latents. Facts checked in December 2026 against the papers,
 * or against the abstract where noted in the entry (median-uncertainty, bit-median, wavelet-fusion).
 */

// Shown on every page of this file, with the current page marked.
const fusionSection = current => ({
  id: "which-fusion",
  title: ["它在融合方法里的位置", "Where it fits among fusion methods"],
  body: () => {
    const list = ids => ids.map(id => id === current ? "<b>" + named(id).name + "</b>" : '<a class="text-link" href="#method/' + id + '">' + named(id).name + "</a>").join(L("、", ", "));
    return L(
      "<p>融合就是把同一位置的许多值变成一个值。求<b>均值</b>时，如果变换是线性的，解开熵编码、乘回量化步长后，可以直接把系数相加；下面这些方法处理不能靠相加解决的情况。</p>",
      "<p>Fusion turns many values of one place into one. For a <b>mean</b>, coefficients of a linear transform can simply be added after entropy decoding and multiplying by the quantization step. The methods below cover the cases where adding is not enough.</p>") +
      table([L("想解决什么", "Goal"), L("怎么做", "How"), L("里程碑", "Milestones")], [
        [L("算出中位数", "Compute a median"), L("比较和计数", "compare and count"), list(["bit-median", "q-digest", "ddsketch", "binmedian", "range-quantile"])],
        [L("少读数据", "Read less"), L("先读粗略值，答案够准就停", "read rough values first and stop once the answer is good enough"), list(["sma", "median-uncertainty", "qoi-retrieval"])],
        [L("保留真实的内容", "Keep real content"), L("在几份里选一份，直接复制", "choose one of several and copy it"), list(["wavelet-fusion", "dct-background", "medoid"])],
        [L("不还原图像", "Skip the pixels"), L("网络在特征上判断或合并，或把所有日期存成一个函数", "a network reads or merges features, or stores all dates as one function"), list(["latent-inference", "v2vnet", "alphaearth", "geondc"])],
      ], { prose: true }) +
      L('<p>各种融合方法的完整对比，以及一个可以动手的例子，见课程<a class="text-link" href="#learn/fusion">把多张图合成一张</a>。</p>',
        '<p>For the full comparison and a hands-on example, see the lesson <a class="text-link" href="#learn/fusion">Many pictures into one</a>.</p>');
  },
});

/* ---------- Median and quantiles ---------- */

defineEntry("bit-median", {
  short: ["按位求中位数", "Bitwise median"],
  tldr: [
    "把每个数写成二进制，从最高位开始，一位一位地确定中位数。每一位只数一件事：剩下的候选里有几个 0。如果要找的名次落在这些 0 里，中位数的这一位就是 0，否则是 1；与它不同的候选已经确定偏大或偏小，可以退出。数是几位就做几轮，不需要排序。Ataman、Aatre 和 Wong 在 1980 年为实时中值滤波提出了逐位确定的方法：看样本的前 k 位，就能定出中位数的第 k 位，不过每一步用的是整字比较。每一位只计数的做法，见于 1987 年申请的一项硬件电路专利。",
    "Write every number in binary and settle the median one bit at a time, starting from the top. For each bit, count one thing: how many of the remaining candidates have a 0. If the rank you want falls among those zeros, the median's bit is 0; otherwise it is 1. Candidates that disagree are now known to be too small or too large and drop out. There are as many rounds as bits, and nothing is sorted. In 1980 Ataman, Aatre and Wong proposed settling the median bit by bit for real-time median filtering: the first k bits of the samples settle the k-th bit of the median, though each step compared full words. Counting a single bit per round appears in a patent for a hardware circuit filed in 1987.",
  ],
  hook: ["从最高位开始数 0 和 1，一位一位确定中位数，不用排序。", "Count zeros from the top bit down and settle the median bit by bit, with no sorting."],
  problem: ["中位数不怕离群值，但不能像均值那样累加，直接的做法是把所有数排序。中值滤波要对每个像素都做一次，在当时的硬件上很难实时完成。",
    "A median shrugs off outliers, but unlike a mean it cannot be accumulated by adding; the direct way is to sort. A median filter does this at every pixel, which was hard to do in real time on the hardware of the day."],
  idea: ["比较两个数的大小，看的是<b>第一个不同的位</b>。所以高位先把候选分成“较小”和“较大”两组，中位数在哪一组，数一数个数就知道。另一组已经不可能是答案，只在名次里占位置。",
    "Which of two numbers is larger depends on the <b>first bit where they differ</b>. So the top bit splits the candidates into a lower and an upper group, and counting tells which group holds the median. The other group can no longer be the answer; it only takes up places in the ranking."],
  figure: () => figSvg(560, 214,
    [["1", "0001"], ["5", "0101"], ["2", "0010"], ["9", "1001"], ["6", "0110"]].map(([v, bits], r) =>
      fig.text(70, 45 + r * 30, v, "fig-strong") + [...bits].map((b, c) => {
        const gone = { 1: 2, 2: 2, 9: 1, 6: 3 }[v] ?? 9; // the round after which the number drops out
        return fig.box(120 + c * 70, 28 + r * 30, 54, 24, b, c < gone ? "fig-box-blue" : "fig-box-muted");
      }).join("")).join("") +
    fig.text(70, 200, L("中位数", "median"), "fig-strong") + [..."0101"].map((b, c) => fig.box(120 + c * 70, 183, 54, 24, b, "fig-box-accent")).join("") +
    fig.text(480, 45, L("蓝：还是候选", "blue: candidate"), "fig-small") + fig.text(480, 65, L("灰：已经退出", "gray: dropped out"), "fig-small fig-muted-text"),
    L("五个数的中位数，一位一位确定", "The median of five numbers, settled bit by bit")),
  caption: ["1、5、2、9、6 的中位数是 5。9 在第一位后退出，1 和 2 在第二位后退出，6 在第三位后退出。",
    "The median of 1, 5, 2, 9, 6 is 5. After the first bit 9 drops out, after the second 1 and 2, after the third 6."],
  how: [
    ["定好名次 k，例如 5 个数的中位数是第 3 小。", "Fix the rank k; for five numbers the median is the 3rd smallest."],
    ["数一数候选在这一位上有几个 0。", "Count how many candidates have a 0 in this bit."],
    ["k 不超过 0 的个数：这一位是 0。否则是 1，并从 k 里减去 0 的个数。", "If k is at most that count, the bit is 0. Otherwise it is 1, and the count is subtracted from k."],
    ["去掉与这一位不同的候选，再看下一位。", "Drop the candidates that disagree and move to the next bit."],
  ],
  deep: [fusionSection("bit-median")],
  tradeoff: ["轮数固定，等于位数，所以值很少时未必比排序快。我们只读到了 1980 年论文的摘要，步骤细节参考了 1987 年申请的专利。专利里不同的数并不退出，而是把后面的位都改成它自己的这一位；这里写成“退出并减去个数”，结果相同。",
    "The number of rounds is fixed at the number of bits, so for a few values it need not beat sorting. We could read only the abstract of the 1980 paper; the detailed steps follow the patent filed in 1987. There a number that disagrees is not dropped; its remaining bits are all set to its own bit. Our version, dropping it and subtracting the count, gives the same result."],
  legacy: () => [`同样从高位到低位处理数据的，还有 <a class="text-link" href="#method/ezw">EZW</a> 和 <a class="text-link" href="#method/jpeg-2000">JPEG 2000</a> ，不过它们处理的是小波系数，目的是压缩。`,
    `Working from the top bit down is also what <a class="text-link" href="#method/ezw">EZW</a> and <a class="text-link" href="#method/jpeg-2000">JPEG 2000</a> do, but on wavelet coefficients and for compression.`],
  modules: ["fusion", "entropy"],
});

defineEntry("q-digest", {
  short: ["q-digest 分位数摘要", "q-digest"],
  tldr: [
    "两组数各自的中位数，合不出整体的中位数。q-digest 换了一种可以合并的东西：一份压缩过的计数。它把取值范围反复对半分成一棵树，每个节点记录有多少个数落在它的范围里；数量很少的相邻节点并进上一层，数量多的保持精细。两份摘要合并时，相同节点的计数相加，再压缩一次。要中位数时，按顺序累加计数，数到一半就停。它是 2004 年为传感器网络提出的：每个节点只转发一份固定大小的摘要，就能得到整个网络的近似中位数，名次误差有上限。",
    "The medians of two groups cannot be combined into the median of all. q-digest combines something else: compact counts. It keeps halving the range of values into a tree, and each node records how many numbers fall in its range. Neighbours with few numbers are folded into their parent, while busy areas stay fine. To merge two digests, add the counts of matching nodes and compress again. To get a median, add up counts in order and stop halfway. It was proposed in 2004 for sensor networks: each node forwards one digest of fixed size, and the network's approximate median comes out with a limit on the error in rank.",
  ],
  hook: ["存一份可以合并的计数摘要，任意几份合起来都能问中位数。", "Keep a small summary of counts that can be merged, then ask any merged set for its median."],
  problem: ["传感器靠电池工作，发送数据最费电。求和、求平均可以边传边算，每个节点只转发一两个数（平均要传总和与个数）；中位数却需要看到所有读数，越靠近基站的节点要转发的越多。",
    "Sensors run on batteries, and sending data costs the most energy. Sums and averages can be computed along the way, with each node forwarding one or two numbers (an average needs a sum and a count). A median needs every reading, so nodes near the base station have more and more to forward."],
  idea: ["<b>计数可以相加，中位数不可以</b>，所以传计数。数量少的区域不需要很细，把它们并进大一点的范围，摘要就小了；每个并过的节点最多只有约 n/k 个数，不知道它们的准确位置，对名次的影响也有限。",
    "<b>Counts can be added; medians cannot</b>, so send counts. Areas with few numbers need no fine detail, and folding them into wider ranges keeps the summary small. A folded node holds at most about n/k numbers, so not knowing exactly where they lie shifts the rank only a little."],
  figure: () => figSvg(560, 196,
    fig.box(20, 30, 150, 44, L("摘要 A：计数", "digest A: counts")) + fig.box(20, 110, 150, 44, L("摘要 B：计数", "digest B: counts")) +
    fig.arrow(174, 52, 226, 82) + fig.arrow(174, 132, 226, 104) + fig.box(230, 70, 130, 46, L("相加，再压缩", "add, squeeze"), "fig-box-blue") +
    fig.arrow(364, 93, 406, 93) + fig.box(410, 70, 136, 46, L("数到一半", "count to half"), "fig-box-accent") + fig.text(478, 138, L("近似中位数", "approximate median"), "fig-small"),
    L("合并两份 q-digest", "Merging two q-digests")),
  caption: ["合并后仍是同样格式的摘要，可以继续合并。", "The merged result is a digest again, so merging can go on."],
  how: [
    ["把取值范围 1…σ 反复对半分成一棵二叉树，在叶子上计数。", "Halve the value range 1…σ repeatedly into a binary tree and count at the leaves."],
    ["一对兄弟加上父节点的计数不超过 n/k 时，并进父节点。", "When two siblings and their parent together hold at most n/k numbers, fold them into the parent."],
    ["合并两份摘要：计数相加，再压缩一次。", "To merge two digests, add the counts and compress again."],
    ["从小到大累加，数到 n/2 的那个范围就是中位数的位置。", "Add up from small to large; the range where the count reaches n/2 holds the median."],
  ],
  deep: [fusionSection("q-digest")],
  tradeoff: ["k 越大越准，也越占空间：摘要最多 3k 个节点，名次误差不超过 (log₂σ ÷ k)·n。误差说的是<b>名次</b>，不是数值。论文用 160 字节的摘要，随机数据的中位数名次误差约 6%。按我们的理解，也不能从摘要里准确地去掉一部分数据。",
    "A larger k is more accurate and takes more space: a digest has at most 3k nodes, and the error in rank is at most (log₂σ ÷ k)·n. The error is in <b>rank</b>, not in value. With 160-byte digests the paper reports a rank error of about 6% for the median of random data. By our reading, data that went in cannot be taken back out exactly."],
  legacy: ["它是较早的可合并分位数摘要之一，后来的数据库和监控系统大量使用同类工具，例如 t-digest 和 KLL。", "It is one of the earlier mergeable quantile summaries. Databases and monitoring systems now use many tools of the same kind, such as t-digest and KLL."],
  modules: ["fusion"],
});

defineEntry("binmedian", {
  short: ["binmedian 分箱", "binmedian"],
  tldr: [
    "binmedian 不排序，靠分箱计数找中位数。它利用一个事实：中位数和均值的距离从不超过一个标准差。所以先算均值和标准差，把这个范围切成 1000 个小箱，扫一遍数据，数出每箱有几个；累加到一半时所在的箱，就装着中位数。再在这个箱里重复，直到只剩几个数。如果直接用那一箱的中心作答，就是近似版 binapprox，误差不超过标准差的千分之一。作者 Tibshirani 说明，对一组固定的数，它和常用的 quickselect 速度相当；它的优势在于更新：新数据来了，只要给已有的计数加一；如果中位数移到了原来的范围之外，就要全部重算。论文测得更新时最多快 3.97 倍，近似版最多快 24.55 倍。",
    "binmedian finds a median by counting in bins instead of sorting. It relies on a fact: the median is never more than one standard deviation from the mean. So compute the mean and standard deviation, cut that range into 1000 bins, and pass over the data once, counting. The bin where the running count reaches half holds the median. Repeat inside that bin until a few numbers are left. Answering with the bin's center instead gives the approximate version, binapprox, whose error is at most a thousandth of the standard deviation. Its author, Tibshirani, reports speed similar to the usual quickselect on one fixed data set; the gain comes in updating, since new data only add to existing counts, unless the median moves outside the original range and everything is recomputed. In the paper updates run up to 3.97 times faster, and up to 24.55 times for the approximate version.",
  ],
  hook: ["先分箱计数，再放大中间那一箱；新数据来了通常只需继续计数。", "Count in bins, then zoom into the middle one; new data usually only add to the counts."],
  problem: ["求中位数最快的通用方法 quickselect 要反复移动数据，而且数据增加后得从头再来。许多应用是边收数据边更新结果。",
    "The fastest general method for a median, quickselect, moves data around repeatedly and starts from scratch when data are added. Many applications keep receiving data and need an updated answer."],
  idea: ["中位数不需要知道所有数的顺序，只需要知道<b>有多少个数比它小</b>。计数正好回答这个问题，而且计数可以累加、可以更新。",
    "A median does not need the full order of the numbers, only <b>how many are smaller</b>. Counts answer exactly that, and counts can be added to and updated."],
  figure: () => figSvg(560, 190,
    [8, 20, 44, 70, 52, 30, 12].map((h, i) => '<rect class="fig-box ' + (i === 3 ? "fig-box-accent" : "fig-box-blue") + '" x="' + (30 + i * 34) + '" y="' + (120 - h) + '" width="28" height="' + h + '"/>').join("") +
    fig.text(150, 142, L("数到一半，落在这一箱", "half the count falls here"), "fig-small") + fig.arrow(280, 84, 326, 84) +
    [14, 26, 40, 24, 10].map((h, i) => '<rect class="fig-box ' + (i === 2 ? "fig-box-accent" : "fig-box-blue") + '" x="' + (346 + i * 34) + '" y="' + (120 - h) + '" width="28" height="' + h + '"/>').join("") +
    fig.text(430, 142, L("只在这一箱里再分箱", "bin again inside it"), "fig-small"),
    L("分箱后逐步放大中间一箱", "Binning and zooming into the middle bin")),
  caption: ["每一轮都把范围缩小到原来的一箱。", "Each round narrows the range to one bin of the last."],
  how: [
    ["算均值 μ 和标准差 σ，中位数一定在 μ ± σ 之内。", "Compute the mean μ and standard deviation σ; the median lies within μ ± σ."],
    ["把这个范围等分成 B = 1000 箱，数每箱的个数，以及左边有几个。", "Cut the range into B = 1000 equal bins; count each bin and everything to the left."],
    ["累加到 (n + 1)/2，找到中间那一箱。", "Add up to (n + 1)/2 to find the middle bin."],
    ["在那一箱里重复；或者直接用箱中心，得到近似值。", "Repeat inside that bin, or take its center as an approximate answer."],
  ],
  deep: [fusionSection("binmedian")],
  tradeoff: ["它要看到每个数，而且要扫几遍：先算均值和标准差，再分箱。它省的是更新时的重算，不是内存；论文说它和 quickselect 需要的额外空间都是固定的。只有几十个数时，直接排序就很快。最坏情况下，数据会挤在一箱里，要多做几轮。",
    "It looks at every number, in several passes: first for the mean and standard deviation, then for the bins. It saves rework when data are added, not memory; the paper says that it and quickselect both need a fixed amount of extra space. For only a few dozen numbers, plain sorting is fast. In the worst case the data crowd into one bin and more rounds are needed."],
  legacy: ["分箱计数求中位数的想法更早就有：Huang 等人在 1979 年用直方图做图像的中值滤波，窗口移动时只更新进出的像素。", "Counting in bins to get a median is older: in 1979 Huang and colleagues used a histogram for median filtering of images, updating only the pixels that enter and leave the window."],
  modules: ["fusion", "quantization"],
});

defineEntry("range-quantile", {
  short: ["区间分位数查询", "Range quantiles"],
  tldr: [
    "把一串数存成一棵“小波树”，就能很快求出其中任意连续一段的中位数。名字里有小波，但它和图像用的小波变换是两回事。树的每一层只存一排 0 和 1：0 表示这个数属于较小的一半，1 表示较大的一半。两半各自保持原来的顺序，再继续分。查询时，数一数这一段里有几个 0，就知道要找的名次在哪一半，然后往下走一层。有几层就走几步，和这一段有多长没有关系。Gagie、Puglisi 和 Turpin 在 2009 年指出了这个用法。它只能回答连续的一段，不能回答随意挑出的几个数。",
    "Store a sequence of numbers as a “wavelet tree” and you can quickly get the median of any stretch of it. Despite the name, this is not the wavelet transform used on images. Each level of the tree stores one row of bits: 0 if a number belongs to the lower half of the values, 1 if to the upper half. Each half keeps its order and is split again. To answer a question, count the zeros in the stretch; that tells which half holds the rank you want, and you move down one level. The number of steps is the number of levels, however long the stretch is. Gagie, Puglisi and Turpin pointed out this use in 2009. It answers for an unbroken stretch, not for an arbitrary handful of numbers.",
  ],
  hook: ["给一串数建一棵 0/1 的树，任意连续一段的中位数几步就能查到。", "Turn a sequence into a tree of bits, and the median of any stretch takes a few steps."],
  problem: ["同一串数据要反复询问不同时段的中位数。每次都取出来排序太慢；把所有时段的答案都预先存好，又太占空间，因为时段的数量随长度的平方增长。",
    "One sequence is asked again and again for the median of different periods. Sorting each time is slow, and storing every answer in advance takes too much room, because the number of periods grows with the square of the length."],
  idea: ["分位数查询只需要不断回答“这一段里，较小的一半有几个？”。把“较小的一半”记成 0，并预先存好<b>每个位置之前有几个 0</b>，两个数一减就是答案，不用扫描这一段。",
    "A quantile query keeps asking “how many in this stretch belong to the lower half?”. Mark the lower half with 0 and store <b>how many zeros come before each place</b>. Subtracting two of those numbers gives the answer without scanning the stretch."],
  figure: () => figSvg(560, 200,
    fig.text(70, 34, L("值", "values"), "fig-strong", "end") + [3, 5, 2, 7, 4, 4, 1, 6].map((v, i) => fig.box(90 + i * 38, 18, 32, 24, v, i < 5 ? "fig-box-accent" : "")).join("") +
    fig.text(70, 72, L("大于 3？", "above 3?"), "fig-strong", "end") + [0, 1, 0, 1, 1, 1, 0, 1].map((v, i) => fig.box(90 + i * 38, 56, 32, 24, v, i < 5 ? "fig-box-accent" : "fig-box-blue")).join("") +
    fig.arrow(180, 86, 140, 116) + fig.arrow(300, 86, 340, 116) +
    fig.text(140, 134, L("0：较小的一半", "0: lower half"), "fig-small") + [3, 2, 1].map((v, i) => fig.box(84 + i * 38, 144, 32, 24, v)).join("") +
    fig.text(350, 134, L("1：较大的一半", "1: upper half"), "fig-small") + [5, 7, 4, 4, 6].map((v, i) => fig.box(256 + i * 38, 144, 32, 24, v, i < 3 ? "fig-box-accent" : "")).join("") +
    fig.text(280, 192, L("前 5 个里有 2 个 0，所以第 3 小的在右边", "2 zeros among the first 5, so the 3rd smallest is on the right"), "fig-small"),
    L("小波树的一层", "One level of a wavelet tree")),
  caption: ["橙色是询问的范围（前 5 个）。数出 0 的个数后，范围缩到右边的 5、7、4 里。", "Orange marks the stretch being asked about, the first 5. After counting zeros, it narrows to 5, 7, 4 on the right."],
  how: [
    ["按取值把数分成两半，记一排 0/1，并存好每个位置之前有几个 0。", "Split the values into two halves, write a row of bits, and store the number of zeros before each place."],
    ["两半各自保持顺序，继续分，直到每片叶子只有一个值。", "Keep each half in order and split again until each leaf is a single value."],
    ["查询一段的第 k 小：数出这段里的 0。够 k 个就往左，否则减去它们往右。", "To find the k-th smallest in a stretch, count its zeros. If there are at least k, go left; otherwise subtract them and go right."],
    ["走到叶子，叶子的值就是答案。", "The leaf you reach is the answer."],
  ],
  deep: [fusionSection("range-quantile")],
  tradeoff: ["查询只要 O(log σ) 步，σ 是不同值的个数。但只能问连续的一段，而且整串数要一起存进树里，新增数据不方便。",
    "A query takes only O(log σ) steps, where σ is the number of distinct values. But it answers only for one unbroken stretch, and the whole sequence is stored together in the tree, so adding data is inconvenient."],
  legacy: ["小波树本身由 Grossi、Gupta 和 Vitter 在 2003 年提出，用于压缩文本索引，至今仍是这个领域的基础工具。", "The wavelet tree itself was introduced by Grossi, Gupta and Vitter in 2003 for compressed text indexes and remains a basic tool there."],
  modules: ["fusion"],
});

/* ---------- Reading only what the answer needs ---------- */

defineEntry("median-uncertainty", {
  short: ["不确定数据的中位数", "Median from ranges"],
  tldr: [
    "有些数暂时只知道大致范围，查准其中一个要付出代价。怎样花最少的代价，把中位数确定到够用的精度？Feder 等五位作者在 2000 年研究了这个问题，给出了事先选好查谁、以及边查边选两种情况下的最优算法。这里用一个简单的事实来说明：把所有下限排序取中间，再把所有上限排序取中间，真正的中位数一定在两者之间。范围完全在外面的数，不用查准，只要记住它偏低还是偏高。论文讨论的是一般的数值，不是压缩数据。",
    "Sometimes you know numbers only as ranges, and finding out one exactly has a cost. How do you pin down the median well enough at the lowest cost? Five authors led by Feder studied this in 2000, with optimal algorithms both for choosing all the queries in advance and for choosing them one after another. A simple fact shows how this can work. Take the middle one of all lower limits, and the middle one of all upper limits: the true median lies between them. A number whose range is entirely outside need not be found exactly; only remember whether it is too low or too high. The paper is about numbers in general, not compressed data.",
  ],
  hook: ["只知道每个数的范围，也能圈出中位数；只查那些还会影响答案的数。", "Ranges are enough to corner the median; look up only the numbers that can still change it."],
  problem: ["数据库为了省通信，常在本地只保存远处数据的一个范围。要算准中位数，把每个数都查一遍太贵，而大多数数其实离中间很远，查准了也不改变答案。",
    "To save communication, a database may keep only a range for each remote value. Looking up every value to get an exact median is expensive, and most of them are far from the middle: knowing them exactly changes nothing."],
  idea: ["中位数只关心<b>名次</b>。一个数只要确定比答案小，它具体是多少就无所谓。所以先用范围圈出答案可能在哪，再只查与这个圈重叠的数；圈每缩小一点，又有更多数可以不查。",
    "A median cares only about <b>rank</b>. Once a number is known to be below the answer, its exact value is irrelevant. So use the ranges to corner the answer, then look up only numbers that overlap that corner. Each time it shrinks, more numbers can be left alone."],
  figure: () => {
    const x = v => 40 + v * 7.6;
    const rows = [["A", 30, 34], ["B", 31, 33], ["C", 32, 36], ["D", 45, 50], ["E", 10, 14]];
    return figSvg(560, 206,
      '<rect class="fig-box fig-box-accent" x="' + x(31) + '" y="14" width="' + (x(34) - x(31)) + '" height="160" rx="0"/>' +
      rows.map(([name, a, b], i) => fig.text(22, 38 + i * 32, name, "fig-strong") +
        '<rect class="fig-box ' + (b < 31 || a > 34 ? "fig-box-muted" : "fig-box-blue") + '" x="' + x(a) + '" y="' + (26 + i * 32) + '" width="' + (x(b) - x(a)) + '" height="16" rx="3"/>' +
        fig.text(x(b) + 8, 39 + i * 32, a + "–" + b, "fig-small", "start")).join("") +
      fig.text(x(32.5), 194, L("中位数在 31–34 之间", "the median is in 31–34"), "fig-small"),
      L("五个范围和中位数可能的位置", "Five ranges and where the median can be"));
  },
  caption: ["下限的中位数是 31，上限的中位数是 34。D 一定偏高，E 一定偏低，只需再查 A、B、C。",
    "The lower limits have median 31 and the upper limits 34. D is certainly above and E below, so only A, B and C need a closer look."],
  how: [
    ["每个数给出下限和上限，以及查准它的代价。", "Give each number a lower limit, an upper limit and a cost of finding it exactly."],
    ["算出下限的中位数和上限的中位数，答案在两者之间。", "Take the median of the lower limits and of the upper limits; the answer lies between."],
    ["如果这个范围已经不超过允许的宽度 δ，就停。", "If that range is no wider than the allowed δ, stop."],
    ["否则查准一个仍与它重叠的数，更新后重复。", "Otherwise look up a number that still overlaps it, update, and repeat."],
  ],
  deep: [fusionSection("median-uncertainty")],
  tradeoff: ["论文里查一次就得到准确值，每个数单独付费。如果许多数彼此接近，它们的范围都会重叠，几乎都得查。我们只读到了论文摘要和开头，没有读到完整算法和证明；上面的步骤是按这个思路写的说明，不是论文的算法。",
    "In the paper one query reveals the exact value, and each number is paid for separately. If many numbers are close, their ranges all overlap and nearly all must be looked up. We could read only the abstract and opening of the paper, not the full algorithms and proofs; the steps above illustrate the idea and are not the paper's algorithm."],
  legacy: () => [`由此发展出“可探查的不确定数据”这一研究方向，后来扩展到最短路径、最小生成树等问题。按误差决定读多少数据的例子，见<a class="text-link" href="#method/qoi-retrieval">按结果误差读取</a>。`,
    `It helped start a line of research on uncertain data that can be probed, later extended to shortest paths, minimum spanning trees and more. For an example where the error decides how much to read, see <a class="text-link" href="#method/qoi-retrieval">reading by result error</a>.`],
  modules: ["fusion"],
});

defineEntry("qoi-retrieval", {
  short: ["按结果误差读取", "Read by result error"],
  tldr: [
    "用户通常不要原始数据，而要由它算出的结果，例如由三个速度分量算出的风速。普通压缩器只保证原始数据的误差，结果会差多少却不清楚。SC24 的这篇论文把数据按精度分层存放，先读一点，算出结果的误差上限；不够准就再读一些，直到结果的误差保证在用户要求之内。它能处理由多项式、开方、加、乘、除组合成的公式。论文在一组流体模拟数据上，要求总速度的相对误差不超过 10⁻⁵，测得传输比直接传原始数据快 2.02 倍。2026 年的 QProR 进一步减少了读取量。两篇论文列出的函数里都没有中位数，因为中位数靠比较，不是这类公式。",
    "Users rarely want the raw data; they want something computed from it, such as a wind speed from three velocity components. An ordinary compressor bounds the error of the raw data and leaves the error of the result unclear. This SC24 paper stores data in layers of precision, reads a little, and works out a limit on the result's error. If that is not good enough it reads more, until the result is guaranteed to be within what the user asked for. It handles formulas built from polynomials, roots, sums, products and quotients. On one set of fluid-simulation data, with the total velocity guaranteed to a relative error of 10⁻⁵, the paper measured a transfer 2.02 times as fast as sending the raw data. QProR reduced the reading further in 2026. Neither paper lists the median among its functions, since a median comes from comparing, not from such a formula.",
  ],
  hook: ["先读一点，算出结果的误差上限；不够准再继续读。", "Read a little, bound the error of the result, and read on only if it is not good enough."],
  problem: ["科学数据太大，不可能每次都完整传输。分层读取的方法已经有了，但只能控制原始数据的误差。用户只好凭经验选一个很严的误差，读得比需要的多，仍然没有保证。",
    "Scientific data are too large to transfer in full each time. Layered reading existed but controlled only the error of the raw data. Users had to guess a strict setting, read more than necessary, and still had no guarantee."],
  idea: () => [`从每个输入的误差上限，可以推出结果的误差上限：相加时误差相加，相乘、相除、开方也各有公式，复杂的公式一步步组合。于是可以<b>反过来问</b>：结果要这么准，还需要读几层？`,
    `From a limit on each input's error you can derive one for the result: errors add when values are added, products, quotients and roots have rules of their own, and long formulas are built up step by step. So you can <b>ask the question backwards</b>: for a result this accurate, how many more layers must be read?`],
  figure: () => figSvg(560, 176,
    fig.box(14, 40, 120, 46, L("读几层数据", "read some layers"), "fig-box-blue") + fig.arrow(138, 63, 180, 63) +
    fig.box(184, 40, 150, 46, L("算结果的误差上限", "bound result's error")) + fig.arrow(338, 63, 390, 63) + fig.text(364, 54, L("够准", "ok"), "fig-small") +
    fig.box(394, 40, 150, 46, L("停下，给出结果", "stop and answer"), "fig-box-accent") +
    fig.path("M259 88 V130 H74 V92") + fig.text(166, 148, L("不够准：再读一些", "not enough: read more"), "fig-small"),
    L("按结果的误差决定读多少", "The result's error decides how much to read")),
  caption: ["是否继续读，由结果的误差决定，而不是原始数据的误差。", "Whether to read on depends on the error of the result, not of the raw data."],
  how: [
    ["把数据从粗到细分层存放，可以逐层读取。", "Store the data in layers of precision that can be read one after another."],
    ["先读少量数据，得到每个变量的误差上限。", "Read a little and get an error limit for each variable."],
    ["用公式推出结果的误差上限，看最差的点。", "Derive the result's error limit and look at the worst point."],
    ["不够准就收紧相关变量的误差，再读一些，重复。", "If it is too large, tighten the variables involved, read more, and repeat."],
  ],
  deep: [fusionSection("qoi-retrieval")],
  tradeoff: ["误差上限按最坏情况推导，公式越长越保守，会多读一些。它对每个变量使用同一个误差上限，由最难的点决定。",
    "The limits assume the worst case, so long formulas give cautious ones and more is read than needed. One error limit applies to a whole variable, set by its hardest point."],
  legacy: ["QProR（HPDC 2026）按每个点对结果的影响来安排存放顺序，论文报告在同样的结果误差下，读取量比已有最好的方法最多减少约 80%。", "QProR (HPDC 2026) orders the stored bits by how much each point affects the result, and reports reading up to about 80% less than the best earlier methods at the same result error."],
  modules: ["fusion", "nearlossless"],
});

/* ---------- Copying one real observation ---------- */

defineEntry("dct-background", {
  short: ["压缩域背景提取", "DCT backgrounds"],
  parentNotes: {
    dct: ["每块的 DCT 系数包含整块的全部细节，所以可以整块复制，不用先还原成像素。", "A block's DCT coefficients hold all of its detail, so a block can be copied without turning it into pixels."],
    "dc-image": ["论文没有引用它，这是我们的对照：同样只读 DC（块均值）来做判断；不同的是，这里判断完再取回细节，得到全分辨率的背景。", "The paper does not cite it; the comparison is ours. It also decides from the DC, the block mean, alone. The difference is that the detail is then fetched, giving a full-resolution background."],
  },
  tldr: [
    "监控视频里人来车往，怎样得到没有人的背景？常用的做法是对每个像素取多帧的中位数，但要先把视频完整解码。Wang、Chen 和 Yang 在 2005 年直接用压缩数据来做：每个 8×8 块只看它的 DC 系数，也就是块均值。在最近几帧里找出均值居中的那一帧，然后把那一帧的整块系数复制过来当背景。这样每块只求一次中位数，而不是 64 次，也不用反 DCT。论文报告，与先解码再在像素上计算相比，中位数法快约 4.3 倍，三种背景模型平均快约 3.9 倍，看起来一样好。结果不是严格的逐像素中位数：每个颜色分量的整块都来自某一帧，但亮度和两个色度分别选，可能来自不同的帧。按我们的理解，这个思路也适合多日期影像：先用粗略图挑日期，再只读那一天的细节。",
    "People and cars pass through a surveillance video. How do you get the background without them? A common way is the median of each pixel over many frames, but that means decoding the video in full. In 2005 Wang, Chen and Yang worked on the compressed data instead. For each 8×8 block they look only at its DC coefficient, the block's mean. Among recent frames they find the one whose mean is in the middle and copy that frame's whole block of coefficients as the background. Each block takes one median instead of 64, and no inverse DCT. Compared with decoding and then working on pixels, the paper reports about 4.3 times the speed for the median and 3.9 on average over three background models, with results that look as good. The outcome is not a true pixel-by-pixel median: each color component's block comes whole from one frame, but brightness and the two color components are chosen separately and may come from different frames. By our reading, the idea also suits images of many dates: choose the date from a coarse picture, then read only that date's detail.",
  ],
  hook: ["每块只比较均值，选出居中的一帧，整块复制它的系数。", "Compare only block means, pick the middle frame, and copy its whole block of coefficients."],
  problem: ["摄像机整天录像，存的是压缩视频。背景建模的方法大多在像素上计算，每一帧都要先做反 DCT，而这是解码里最费时间的一步。已有的压缩域方法多半只用 DC，结果只能精确到块。",
    "Cameras record all day and store compressed video. Most background methods worked on pixels, so every frame needed an inverse DCT first, the most expensive step of decoding. Earlier compressed-domain methods mostly used the DC alone and were accurate only to a block."],
  idea: () => [`一块里只要有行人经过，<b>块均值</b>就会偏离平常的值。所以比较均值就足以判断哪一帧是干净的，不需要细节。均值居中的那一帧大概率没有被遮挡，直接用它的整块${term("coefficient", "系数")}。`,
    `When someone walks through a block, the <b>block's mean</b> moves away from its usual value. Comparing means is therefore enough to tell which frames are clean; no detail is needed. The frame in the middle is probably unobstructed, so use its whole block of ${term("coefficient", "coefficients")}.`],
  figure: () => figSvg(560, 196,
    [["110", 0], ["181", 1], ["109", 0], ["193", 1], ["111", 2]].map(([v, kind], i) => fig.box(20 + i * 62, 40, 52, 52, v, ["fig-box-blue", "fig-box-muted", "fig-box-accent"][kind])).join("") +
    fig.text(170, 26, L("同一块在五帧里的均值", "one block's mean in five frames"), "fig-small") +
    fig.arrow(294, 96, 294, 130) + fig.text(170, 122, L("居中的是 111", "111 is in the middle"), "fig-small") +
    fig.box(214, 134, 160, 40, L("复制这一帧的整块", "copy this frame's block"), "fig-box-accent") + fig.arrow(378, 154, 420, 154) + fig.box(424, 134, 116, 40, L("背景", "background")),
    L("按块均值选一帧", "Choosing a frame by block mean")),
  caption: ["灰色的两帧有东西经过，均值明显偏高。只有被选中的一帧需要读细节。", "Something passed through the two gray frames, so their means are high. Only the chosen frame's detail is read."],
  how: [
    ["解开熵编码，读出最近几帧中每个块的 DC 系数。", "Undo the entropy coding and read each block's DC coefficient in recent frames."],
    ["对每个块位置和每个颜色分量，找出 DC 居中的那一帧。", "For each block position and color component, find the frame whose DC is the middle one."],
    ["把那一帧的 64 个系数整块复制到背景里。", "Copy that frame's 64 coefficients into the background."],
    ["需要看图时，对背景做一次反 DCT。", "When a picture is needed, apply one inverse DCT to the background."],
  ],
  deep: [fusionSection("dct-background")],
  tradeoff: ["它假设多数帧里这一块是干净的，而且遮挡物总是更亮或总是更暗。下面两点是我们的理解：一块里只有一小部分被遮住时，均值变化不大，可能选错；相邻块来自不同帧，光线变化时可能出现接缝。结果没有逐像素的误差保证。论文的实验只用了 MPEG-2 视频的帧内编码帧（I 帧）。",
    "It assumes the block is clean in most frames and that whatever passes is always brighter or always darker. Two more limits, by our reading: if only a small part is covered the mean barely moves and the choice can be wrong, and neighbouring blocks come from different frames, so changing light can leave seams. There is no error guarantee per pixel. The experiments use only the intra-coded (I) frames of MPEG-2 video."],
  legacy: () => [`论文还给出了滑动平均和高斯混合两种背景模型的压缩域版本，前者是线性的，和<a class="text-link" href="#method/smith-rowe">系数相加</a>同理。遥感里“每个像素选一次真实观测”的做法见 <a class="text-link" href="#method/medoid">medoid 合成</a>。`,
    `The paper also gives compressed-domain versions of two other background models, a running average and a mixture of Gaussians; the first is linear and works like <a class="text-link" href="#method/smith-rowe">adding coefficients</a>. For remote sensing, where each pixel takes one real observation, see <a class="text-link" href="#method/medoid">medoid composites</a>.`],
  modules: ["fusion", "dct"],
});

defineEntry("medoid", {
  short: ["Medoid 合成", "Medoid composite"],
  tldr: [
    "把一季的卫星图合成一张时，如果每个波段分别取中位数，红光可能来自五月，近红外来自七月，拼出一组从未真实出现过的颜色。medoid 的做法是：把一个像素在某个日期的所有波段看成一个点，选出到其他日期总距离最小的那个点。它一定是某一次真实观测，所以波段之间的关系保持不变；少数没被发现的云离得很远，不会被选中。Flood 在 2013 年用它为 Landsat 制作季节合成图，在澳大利亚昆士兰的一景上，它比常用的最大 NDVI 合成更能代表整个季节；作者也承认，这种比较有些循环论证。代价是要看到每个日期的全部波段，还要两两计算距离。这是一种融合规则，不是压缩方法。",
    "When a season of satellite images is merged into one, taking the median of each band separately may combine red from May with near infrared from July, a set of colors that never occurred. The medoid treats all bands of a pixel on one date as a point and picks the point with the smallest total distance to the others. It is always a real observation, so the relation between bands is kept, and a few missed clouds lie far away and are not chosen. Flood used it in 2013 for seasonal Landsat composites and, on one scene in Queensland, Australia, found it more representative of the season than the usual maximum-NDVI composite; the author admits the comparison is somewhat circular. The price is that every band of every date must be available, with distances computed between all pairs. It is a rule for fusion, not a compression method.",
  ],
  hook: ["所有波段一起看，选出最居中的那一天，保证颜色真实出现过。", "Look at all bands together and pick the most central date, so the colors really occurred."],
  problem: ["单张卫星图常有云，要把几个月的图合成一张。常用的最大 NDVI 合成每次都选植被最绿的一天，结果偏向一个极端，不能代表整个季节。",
    "Single satellite images often have clouds, so months of images are merged into one. The common maximum-NDVI composite always takes the greenest day, which leans to one extreme and does not represent the season."],
  idea: ["中位数是“离大家都近”的数。多个波段时，可以保留同样的意思：<b>选总距离最小的那次观测</b>。因为是选，而不是算，结果一定真实存在。",
    "A median is a number close to all the others. With several bands the same idea works: <b>choose the observation with the smallest total distance</b>. Because it is chosen, not computed, the result really exists."],
  figure: () => figSvg(560, 200,
    fig.line(50, 170, 270, 170) + fig.line(50, 170, 50, 20) + fig.text(160, 190, L("红光", "red"), "fig-small") + fig.text(24, 24, L("近红外", "NIR"), "fig-small", "start") +
    [[90, 80], [104, 112], [128, 96], [118, 70], [150, 118]].map(([x, y], i) => (i === 2 ? "" : fig.line(128, 96, x, y)) + fig.circle(x, y, 7, i === 2 ? "fig-box-accent" : "fig-box-blue")).join("") +
    fig.circle(250, 36, 7, "fig-box-muted") + fig.text(250, 62, L("漏掉的云", "missed cloud"), "fig-small") +
    fig.circle(330, 60, 7, "fig-box-accent") + fig.text(346, 65, L("medoid：真实的一天", "medoid: a real date"), "", "start") +
    fig.circle(330, 96, 7, "fig-box-blue") + fig.text(346, 101, L("其他日期", "other dates"), "", "start"),
    L("红光和近红外平面上的六个日期", "Six dates in the red–NIR plane")),
  caption: ["每个点是一个日期。medoid 到其他点的总距离最小，远处的云影响不了它。", "Each point is a date. The medoid has the smallest total distance to the rest, and the distant cloud cannot pull it away."],
  how: [
    ["用云掩码去掉有云、有影、有雪的观测。", "Use a mask to remove observations with cloud, shadow or snow."],
    ["剩下不足三个日期的像素，标为没有数据。", "Mark pixels with fewer than three dates left as having no data."],
    ["对每个日期，算它到其他日期的距离之和，用全部波段。", "For each date add up its distances to all others, using every band."],
    ["选总和最小的日期，复制它的全部波段。", "Take the date with the smallest sum and copy all its bands."],
  ],
  deep: [fusionSection("medoid")],
  tradeoff: ["n 个日期要算约 n² 次距离，而且要有全部波段的像素值，省不了解码。如果至少一半的观测是漏掉的云，它也会选错。相邻像素可能选到不同日期，按我们的理解，画面可能有颗粒感。论文没有和逐波段中位数比较。",
    "With n dates it takes about n² distances and needs the pixels of every band, so it saves no decoding. If half or more of the observations are missed clouds, it fails too. Neighbouring pixels may pick different dates, which by our reading can look grainy. The paper does not compare against a median per band."],
  legacy: () => [`2017 年，Roberts 等人改用<b>几何中位数</b>（geomedian）：找一个总距离最小的位置，但不要求它是真实观测，画面更平滑。2023 年一项研究比较了十种 Landsat 合成方法，没有一种在所有任务上都最好。`,
    `In 2017 Roberts and colleagues used the <b>geometric median</b> (geomedian): the position with the smallest total distance, whether or not it was observed, which looks smoother. A 2023 study compared ten Landsat compositing methods and found none best at everything.`],
  modules: ["fusion"],
});

/* ---------- Working on latents ---------- */

defineEntry("latent-inference", {
  short: ["直接用 latent 推理", "Inference on latents"],
  tldr: [
    "学习型编码器先把图像变成一组较小的数，叫作 latent，再压缩存下来。要识别图里有什么，通常得先用解码器还原图像，再交给另一个网络。Torfason 等人在 2018 年跳过了还原这一步：把识别网络的前几层去掉，直接读 latent。在约 0.6 比特每像素时，前五名正确率是 87.85%，而先解码再识别是 88.34%；在最低的约 0.1 比特每像素时，图像分割反而更准。分类的运算量减少到原来的一半到三分之二。它说明 latent 里已经有任务需要的信息。",
    "A learned codec turns an image into a smaller set of numbers, the latents, and stores those. To recognise what is in the picture you would normally run the decoder and pass the image to another network. In 2018 Torfason and colleagues skipped that step: remove the first layers of the recognition network and feed it the latents. At about 0.6 bits per pixel the right class is in the top five 87.85% of the time, against 88.34% when decoding first; at the lowest rate, about 0.1 bits per pixel, segmentation is even more accurate. The computation for classification drops to between a half and two thirds. It shows that latents already hold what a task needs.",
  ],
  hook: ["不运行解码器，让识别网络直接读压缩后的 latent。", "Skip the decoder and let the recognition network read the compressed latents."],
  problem: ["服务器上的图像多以压缩形式存放，而且很多只给机器看。每次分析都先还原成像素，再由另一个网络重新提取特征，等于把编码器做过的工作拆掉重来。",
    "Images on servers are stored compressed, and many are only ever read by machines. Restoring pixels for each analysis and letting another network extract features again undoes the encoder's work and repeats it."],
  idea: () => [`编码器的输出本来就是一种<b>特征图</b>：长宽是原图的八分之一，每个位置有许多通道。识别网络的前几层也在做类似的事，所以可以去掉它们，从中间接上 ${term("latent", "latent")}。`,
    `The encoder's output already is a <b>feature map</b>: an eighth of the width and height, with many channels at each place. The first layers of a recognition network do something similar, so drop them and plug the ${term("latent", "latents")} in at the middle.`],
  figure: () => figSvg(560, 190,
    fig.box(14, 70, 110, 46, "latent", "fig-box-blue") +
    fig.arrow(128, 82, 174, 50) + fig.box(178, 24, 100, 42, L("解码器", "decoder"), "fig-box-muted") + fig.arrow(282, 45, 318, 45) + fig.box(322, 24, 90, 42, L("像素", "pixels"), "fig-box-muted") + fig.arrow(416, 45, 446, 78) +
    fig.arrow(128, 104, 446, 104, "") + fig.text(286, 126, L("直接读，跳过上面两步", "read directly, skipping both steps"), "fig-small") +
    fig.box(450, 72, 98, 46, L("识别网络", "recognition"), "fig-box-accent"),
    L("跳过解码器的识别", "Recognition without the decoder")),
  caption: ["上面是通常的路线，下面是论文的路线。", "Above, the usual route; below, the paper's."],
  how: [
    ["训练一个学习型编码器，得到量化后的 latent。", "Train a learned codec and take its quantized latents."],
    ["去掉识别网络的前几层，让尺寸和 latent 对上。", "Remove the first layers of the recognition network so the sizes match the latents."],
    ["用 latent 重新训练识别网络，编码器可以保持不变。", "Train the recognition network on latents; the encoder may stay fixed."],
    ["使用时只解开熵编码，不运行图像解码器。", "In use, undo the entropy coding but do not run the image decoder."],
  ],
  deep: [
    {
      id: "architecture",
      title: ["架构：编码器、分类网络和分割网络", "Architecture: encoder, classifier and segmenter"],
      body: () => L(
        "<p><b>压缩网络</b>是一个卷积自编码器。编码器依次是：2 个卷积层（每层把长宽减半）、3 个残差单元、1 个再减半的卷积层。一张 224×224 的图变成 28×28×C 的 latent，每个数单独量化。解码器是它的镜像，用上采样和反卷积。通道数 C 随码率变：0.0983、0.330、0.635 比特每像素分别用 8、16、32 个通道。</p>" +
        "<p><b>分类网络 cResNet</b> 就是把 ResNet-50 的开头剪掉：去掉最前面的卷积和池化，也去掉 56×56 的那组残差块（conv2_x），因为 latent 本来就是 28×28。剩下的层直接接在 latent 上。去掉 11 层后得到 cResNet-39；再在 14×14 那一组里多加几块，让运算量和 ResNet-50 相当，就是 cResNet-51。</p>",
        "<p><b>The compression network</b> is a convolutional autoencoder. Its encoder has 2 convolutional layers that each halve the width and height, 3 residual units, and 1 more halving convolution. A 224×224 image becomes 28×28×C latents, and every number is quantized on its own. The decoder mirrors this with upsampling and deconvolutions. The number of channels C goes with the bitrate: 8, 16 and 32 channels for 0.0983, 0.330 and 0.635 bits per pixel.</p>" +
        "<p><b>The classifier, cResNet,</b> is ResNet-50 with its front cut off. The first convolution and pooling go, and so does the group of residual blocks at 56×56 (conv2_x), because the latents are already 28×28. The remaining layers attach directly to the latents. Removing 11 layers gives cResNet-39; adding blocks to the 14×14 group until the work matches ResNet-50 gives cResNet-51.</p>") +
        table([L("网络", "Network"), L("输入", "Input"), "56×56", "28×28", "14×14", "7×7", L("运算量（10⁹ FLOPs）", "Work (10⁹ FLOPs)")], [
          ["ResNet-50", L("RGB 图像", "RGB image"), 3, 4, 6, 3, "3.86 " + L("+ 解码 2.85", "+ decoding 2.85")],
          ["cResNet-39", "latent", "–", 4, 6, 3, "2.95"],
          ["cResNet-51", "latent", "–", 4, 10, 3, "3.83"],
          ["cResNet-72", "latent", "–", 4, 17, 3, "5.36"],
        ], { prose: true }) +
        L("<p>中间四列是每种尺寸下残差块的个数。从图像出发还要先运行解码器，所以总运算量更大。</p>" +
          "<p><b>分割网络</b>用的是 DeepLab 的做法。先在 ImageNet 上训练好 cResNet，再把一部分卷积换成空洞卷积（卷积核的取样点隔开，看得更广，又不缩小特征图），让输出和 latent 一样大。最后的分类层换成 ASPP：四个并行的空洞卷积分支，间隔分别是 6、12、18、24，给出每个位置属于哪一类。</p>",
          "<p>The middle four columns count the residual blocks at each size. Starting from an image also means running the decoder first, so the total is higher.</p>" +
          "<p><b>The segmenter</b> follows DeepLab. A cResNet trained on ImageNet has some of its convolutions replaced by atrous ones, whose sampling points are spread apart so they see more without shrinking the feature map. The output keeps the latents' size. The final classification layer becomes ASPP: four parallel atrous branches with rates 6, 12, 18 and 24, which give the class at every position.</p>"),
    },
    {
      id: "losses",
      title: ["Loss：先分开训练，再一起微调", "Losses: train apart, then fine-tune together"],
      body: () => {
        const m = (html, label) => '<div class="math"><span class="lbl">' + label + "</span>" + html + "</div>";
        return L(
          `<p><b>第一步，只训练压缩网络。</b>loss 由两部分组成：还原得准不准，以及用了多少比特。</p>`,
          `<p><b>Step 1: train only the compression network.</b> Its loss has two parts: how accurate the restored image is, and how many bits it takes.</p>`) +
          m("L<sub>c</sub> = MSE(x, x̂) + β · max(H(q) − H<sub>t</sub>, 0)", L("压缩的 loss", "Compression loss")) +
          L(`<ul><li><b>MSE(x, x̂)</b>：原图和还原图的${term("mse")}。</li><li><b>H(q)</b>：量化后符号的${term("entropy", "熵")}，用直方图估计，代表平均每个符号要几个比特。</li><li><b>H<sub>t</sub></b>：目标熵。低于目标就不再惩罚，所以码率会停在想要的地方。</li><li><b>β</b>：码率的权重。</li></ul>`,
            `<ul><li><b>MSE(x, x̂)</b>: the ${term("mse")} between original and restored image.</li><li><b>H(q)</b>: the ${term("entropy")} of the quantized symbols, estimated with a histogram; roughly the bits each symbol needs.</li><li><b>H<sub>t</sub></b>: the target entropy. Below it there is no penalty, so the bitrate settles where it is wanted.</li><li><b>β</b>: the weight of the bitrate.</li></ul>`) +
          L(`<p>量化没有可用的梯度。论文把每个数换成一组固定值里最近的一个：前向时真的这样做，反向传播时换成一个平滑的近似。</p><p><b>第二步，固定压缩网络，训练 cResNet。</b>输入是固定编码器给出的 latent，loss 是分类的${term("cross-entropy", "交叉熵")} ℓ<sub>ce</sub>(y, ŷ)。分割网络接着在 PASCAL VOC 2012 上微调，设置照搬 DeepLab；论文没有另外写出分割的 loss 公式。</p><p><b>第三步（可选），一起微调。</b>编码器、解码器和分类网络从前两步的结果出发，同时更新：</p>`,
            `<p>Quantization has no useful gradient. The paper replaces each number by the nearest of a set of fixed values: it really does so in the forward pass and uses a smooth approximation in the backward pass.</p><p><b>Step 2: freeze the compression network and train the cResNet.</b> The input is the frozen encoder's latents, and the loss is the ${term("cross-entropy")} for classification, ℓ<sub>ce</sub>(y, ŷ). The segmenter is then fine-tuned on PASCAL VOC 2012 with DeepLab's settings; the paper does not write out a separate segmentation loss.</p><p><b>Step 3 (optional): fine-tune together.</b> Encoder, decoder and classifier start from the first two steps and are updated at once:</p>`) +
          m("L = γ · [ MSE(x, x̂) + β · max(H(q) − H<sub>t</sub>, 0) ] + ℓ<sub>ce</sub>(y, ŷ)", L("联合训练的 loss", "Joint loss")) +
          L(`<p>γ 调节压缩和分类哪个更重要，论文取 0.001。0.635 比特每像素时 β = 150、H<sub>t</sub> = 1.265；0.0983 时 β = 600、H<sub>t</sub> = 0.8。这样 latent 既要能还原图像，也要方便分类。</p>`,
            `<p>γ balances compression against classification; the paper uses 0.001. At 0.635 bits per pixel β = 150 and H<sub>t</sub> = 1.265; at 0.0983, β = 600 and H<sub>t</sub> = 0.8. The latents must now both restore the image and make classification easy.</p>`);
      },
    },
    {
      id: "results",
      title: ["结果：什么时候直接读 latent 更好", "Results: when reading latents does better"],
      body: () => table([L("比特/像素", "Bits per pixel"), L("网络", "Network"), L("分类前五名正确率", "Top-5 accuracy"), L("分割 mIoU", "Segmentation mIoU")], [
          [L("未压缩", "uncompressed"), L("ResNet-50，原图", "ResNet-50, original"), "89.96%", "65.75%"],
          ["0.635", L("ResNet-50，先解码", "ResNet-50, decoded"), "88.34%", "62.97%"],
          ["0.635", L("cResNet-51，直接读", "cResNet-51, latents"), "87.85%", "62.86%"],
          ["0.330", L("ResNet-50，先解码", "ResNet-50, decoded"), "86.25%", "60.75%"],
          ["0.330", L("cResNet-51，直接读", "cResNet-51, latents"), "85.87%", "61.12%"],
          ["0.0983", L("ResNet-50，先解码", "ResNet-50, decoded"), "78.52%", "52.97%"],
          ["0.0983", L("cResNet-51，直接读", "cResNet-51, latents"), "78.20%", "54.62%"],
        ], { prose: true }) +
        L("<p>mIoU 是预测区域和真实区域的重合程度，对各类取平均。分类时，直接读 latent 一直低 0.3 到 0.5 个百分点左右；分割时，压得越狠，直接读反而越有优势。在 0.0983 比特每像素时，与只微调压缩网络相比，联合微调让分类再提高约 2%，分割提高约 1.7%；还原图像的 SSIM 和 MS-SSIM 略升，PSNR 略降。</p>",
          "<p>mIoU measures how well predicted and true regions overlap, averaged over the classes. For classification, reading latents stays about 0.3 to 0.5 points behind; for segmentation, the stronger the compression, the more it gains. At 0.0983 bits per pixel, joint fine-tuning adds about 2% in classification and 1.7% in segmentation over fine-tuning the compression network alone. SSIM and MS-SSIM of the restored images rise a little, and PSNR falls a little.</p>"),
    },
    fusionSection("latent-inference"),
  ],
  tradeoff: ["网络和编码器绑在一起，换一个编码器就要重新训练。熵解码仍然要做；如果概率由大网络预测，这一步可能才是最慢的。输出没有逐像素的误差保证。",
    "The network is tied to its codec, so a new codec means training again. Entropy decoding is still needed, and when a large network predicts the probabilities that may be the slowest part. The output has no error guarantee per pixel."],
  legacy: () => [`遥感里有相近的做法，但目的不是压缩：2023 年的 U-TILISE 把有云的时间序列编码成 latent，用注意力让各个日期互相参考，再解码成没有缺口的序列。能存储多时相影像的学习型编码器见 <a class="text-link" href="#method/terracodec">TerraCodec</a>。`,
    `Remote sensing has a similar design with a goal other than compression: U-TILISE (2023) encodes a cloudy time series into latents, lets the dates refer to one another through attention, and decodes a series without gaps. For a learned codec that stores images of several dates, see <a class="text-link" href="#method/terracodec">TerraCodec</a>.`],
  modules: ["fusion", "learned"],
});

/* ---------- Added after a wider literature search (December 2026) ---------- */

defineEntry("wavelet-fusion", {
  short: ["小波图像融合", "Wavelet fusion"],
  parentNotes: {
    mallat: ["先用小波把每张图拆成粗略图和各方向的细节，融合时才能分别对待。", "The wavelet first splits each picture into a coarse part and details by direction, so each can be merged in its own way."],
  },
  tldr: [
    "同一场景的两张图各有清楚的部分，怎样合成一张处处清楚的？直接平均会让两边都变模糊。小波融合先把每张图拆成粗略图和细节系数，再逐个位置比较：哪张图的细节更强，就用哪张的系数，最后只做一次逆变换。细节强，通常说明那里更清楚。Li、Manjunath 和 Mitra 在 1995 年发表的方法不看单个系数，而是看一小片邻域，并检查相邻的选择是否一致，避免噪声带来的零星错误。它常用于对焦不同、传感器不同的图像。对有云的时间序列要小心：云的边缘细节很强，“取强的”会把云留下来，所以要先用掩码去掉云。",
    "Two pictures of one scene are each sharp in different places. How do you get one that is sharp everywhere? Averaging blurs both. Wavelet fusion splits each picture into a coarse part and detail coefficients, then compares them place by place. Whichever picture has the stronger detail supplies the coefficients, and a single inverse transform finishes the job. Strong detail usually means that part is in focus. The method Li, Manjunath and Mitra published in 1995 looks at a small neighbourhood instead of single coefficients and checks that neighbouring choices agree, which avoids stray errors from noise. It is often used for pictures with different focus or from different sensors. Take care with cloudy time series: cloud edges have strong detail, so “keep the stronger” would keep the clouds. Mask them first.",
  ],
  hook: ["在小波系数上逐处选细节更强的那张图，最后只逆变换一次。", "Choose the picture with the stronger detail, coefficient by coefficient, then invert once."],
  problem: ["镜头一次只能对焦在一个距离上，不同传感器看到的内容也不一样。把几张图平均，会降低对比度，每张图独有的细节都被冲淡。",
    "A lens focuses at one distance at a time, and different sensors see different things. Averaging the pictures lowers contrast and washes out the detail that only one of them has."],
  idea: () => [`把“整体亮度”和“细节”分开合并。${term("subband", "细节子带")}里绝对值大的系数对应清楚的边缘，所以<b>细节取强的</b>；粗略部分常见的做法是取平均，1995 年的论文怎么处理，我们没有核实到。`,
    `Merge overall brightness and detail separately. A large coefficient in a ${term("subband", "detail subband")} means a clear edge, so <b>keep the stronger detail</b>. The coarse part is commonly averaged; we could not check what the 1995 paper does with it.`],
  figure: () => computeFigure.merge([L("图 A 的系数", "coefficients of A"), L("图 B 的系数", "coefficients of B")], L("选更强的", "keep stronger"), L("按小邻域比较", "compared by neighbourhood"), L("一次逆变换", "one inverse"), L("在小波系数上选择", "Choosing among wavelet coefficients")),
  caption: ["不是相加，而是在每个位置上选一张图。", "Nothing is added: at each place one picture is chosen."],
  how: [
    ["对齐各张图，分别做小波变换。", "Align the pictures and transform each with the wavelet."],
    ["在每个位置，用一小片邻域衡量细节有多强。", "At each place, measure how strong the detail is over a small neighbourhood."],
    ["选更强的那张图的系数，并让孤立的选择服从多数邻居。", "Take the stronger picture's coefficients, and make isolated choices follow the majority of their neighbours."],
    ["粗略部分取平均或另定规则，再做一次逆变换。", "Average the coarse part, or use another rule, and apply one inverse transform."],
  ],
  deep: [fusionSection("wavelet-fusion")],
  tradeoff: ["它是一种融合方法，不是压缩方法；码流里的系数可以直接拿来用，但仍要先解开熵编码。“细节强”不等于“正确”：噪声、云边和对不齐的边缘都会被选中。原始论文和它的摘要页我们都没能打开，方法描述来自检索结果里引用的摘要和后来的文章。",
    "This is a fusion method, not a compression method. Coefficients in a codec's stream could be used directly, but entropy decoding still comes first. Strong detail is not the same as correct detail: noise, cloud edges and misaligned edges get chosen too. We could open neither the original paper nor its abstract page; the description comes from the abstract as quoted in search results and from later articles."],
  legacy: () => [`系数最大的规则和<a class="text-link" href="#method/smith-rowe">系数相加</a>正好相反：一个是选择，一个是平均。遥感里也用类似方法把清晰的全色图和彩色图合在一起。`,
    `Keeping the largest coefficient is the opposite of <a class="text-link" href="#method/smith-rowe">adding coefficients</a>: one chooses, the other averages. Remote sensing uses similar methods to join a sharp panchromatic image with a color one.`],
  modules: ["fusion", "wavelet"],
});

defineEntry("sma", {
  short: ["SMA 分块摘要", "SMA / zone maps"],
  tldr: [
    "想求一个大表里“所有高于 20 的值”的总和，不一定要读完整个表。SMA 把数据按存放顺序切成小桶，每桶另外存几个数：最小值、最大值、总和、个数。回答时先看这几个数：整桶都符合，直接用存好的总和；整桶都不符合，跳过；只有拿不准的桶才真的打开。Moerkotte 在 1998 年报告，这些摘要约占原数据的 4%，一个标准查询（TPC-D 查询 1，1 GB 数据，按日期排好序）从 128 秒降到 4.9 秒，数据已在内存时是 1.9 秒。现在很多数据库都有这种功能，常叫 zone map。前提是相邻的数据彼此接近，打乱后就没有用了。",
    "To sum “all values above 20” in a large table you need not read the whole table. Small materialized aggregates (SMAs) cut the data, in stored order, into buckets and keep a few extra numbers for each: minimum, maximum, sum and count. To answer, look at those first. If a whole bucket qualifies, use its stored sum; if none of it does, skip it; open only the buckets in doubt. In 1998 Moerkotte reported summaries of about 4% of the data size and a standard query (TPC-D Query 1 on 1 GB, sorted by date) falling from 128 seconds to 4.9, or 1.9 with the data already in memory. Many databases now have this, often under the name zone maps. It works only when neighbouring data are similar; shuffle them and it is useless.",
  ],
  hook: ["每个小桶存最小、最大、总和、个数，只打开拿不准的桶。", "Keep each bucket's min, max, sum and count, and open only the buckets in doubt."],
  problem: ["数据仓库的查询常要扫过大部分数据。传统索引在这种情况下反而更慢，因为它让磁盘跳来跳去；预先算好所有组合的结果，又太占空间，也只能回答事先想到的问题。",
    "Data-warehouse queries often touch most of the data. Ordinary indexes then make things slower by sending the disk back and forth, while precomputing every combination takes too much space and answers only the questions foreseen."],
  idea: ["最小值和最大值就能<b>对整桶下结论</b>。按日期存放的数据，相邻的值本来就接近，所以大部分桶不是全符合，就是全不符合，真正要读的只有交界处的几个。",
    "A minimum and a maximum are enough to <b>decide about a whole bucket</b>. When data are stored by date, neighbours are already similar, so most buckets qualify entirely or not at all, and only a few at the boundary must be read."],
  figure: () => figSvg(560, 176,
    [["21–28", L("全部符合", "all qualify"), L("用总和", "use the sum"), "fig-box-blue"], ["17–23", L("拿不准", "in doubt"), L("打开", "open"), "fig-box-accent"], ["9–16", L("都不符合", "none qualify"), L("跳过", "skip"), "fig-box-muted"]]
      .map(([range, a, b, cls], i) => fig.box(20 + i * 182, 40, 156, 46, range, cls) + fig.text(98 + i * 182, 110, a, "fig-small") + fig.text(98 + i * 182, 136, b, "fig-strong")).join("") +
    fig.text(280, 22, L("每桶的最小–最大值；问题：高于 20 的总和", "each bucket's min–max; question: the sum above 20"), "fig-small"),
    L("用最小值和最大值判断整桶", "Deciding about buckets from min and max")),
  caption: ["三个桶里只需要打开一个。", "Only one of the three buckets has to be opened."],
  how: [
    ["按存放顺序把数据切成桶。", "Cut the data into buckets in stored order."],
    ["每桶存最小值、最大值、总和、个数。", "Store each bucket's minimum, maximum, sum and count."],
    ["用最小值和最大值，把桶分成符合、不符合、拿不准三类。", "Use min and max to sort buckets into qualifying, disqualifying and in doubt."],
    ["把符合的桶的总和，加上拿不准的桶里逐个检查的结果。", "Add the stored sums of qualifying buckets to what is found inside the doubtful ones."],
  ],
  deep: [fusionSection("sma")],
  tradeoff: ["论文测得，拿不准的桶超过约四分之一时，就不再划算。存好的总和能直接算均值，但算不出中位数。",
    "In the paper it stops paying off once more than about a quarter of the buckets are in doubt. Stored sums give a mean directly but not a median."],
  legacy: () => [`Parquet 等列式文件给每个数据块存最小值和最大值，用的就是这个办法。`,
    `Columnar files such as Parquet keep a minimum and maximum per chunk for the same purpose.`],
  modules: ["fusion"],
});

defineEntry("ddsketch", {
  short: ["DDSketch", "DDSketch"],
  parentNotes: {
    "q-digest": ["论文没有引用它，这是我们的对照：同样靠“计数可以相加”来合并。q-digest 限制的是名次误差，DDSketch 改为限制数值的相对误差。",
      "The paper does not cite it; the comparison is ours. It also merges because counts can be added. q-digest limits the error in rank; DDSketch limits the relative error of the value instead."],
  },
  tldr: [
    "DDSketch 是一种可以合并的分位数摘要，它保证答案的相对误差，例如不超过 1%。做法是让箱子按比例变宽：每个箱子的上限是下限的固定倍数，所以大数用宽箱，小数用窄箱，箱里的每个数与代表值的相对差距都不超过设定值。每个箱只存一个计数。箱子的边界事先定好，与数据无关，因此两份摘要合并时，把相同箱号的计数相加就行，没有额外误差。Datadog 的三位作者在 2019 年提出它，用来监控网站延迟。",
    "DDSketch is a mergeable summary for quantiles that guarantees the relative error of its answer, for example at most 1%. Its boxes grow in proportion: each box's upper limit is a fixed multiple of its lower one, so large numbers get wide boxes and small numbers narrow ones, and every number in a box is within the chosen relative distance of one shared answer. Each box stores only a count. The limits are fixed in advance and do not depend on the data, so two summaries merge by adding the counts of matching boxes, with no extra error. Three authors at Datadog proposed it in 2019 to monitor website delays.",
  ],
  hook: ["箱子按比例变宽，合并只需相加，任何分位数的相对误差都有上限。", "Boxes grow in proportion; merging is addition, and every quantile has a bounded relative error."],
  problem: ["以前的摘要大多保证的是名次误差，例如“答案的名次最多差 1%”。如果数据里有少量特别大的值，名次只差一点，数值却可能差好几倍。",
    "Most earlier summaries bounded the error in rank: “the answer is at most 1% off in rank”. When a few values are extremely large, a tiny error in rank can mean a value several times too big."],
  idea: () => [`按 log 分箱：箱号 i = ⌈log<sub>γ</sub> x⌉，γ = (1 + α) ÷ (1 − α)。同一箱里最大和最小的数只差 γ 倍，取合适的中间值，误差就不超过 α。这也是一种${term("quantization", "量化")}。`,
    `Bin by logarithm: box i = ⌈log<sub>γ</sub> x⌉ with γ = (1 + α) ÷ (1 − α). The largest and smallest numbers in a box differ by a factor of γ, so a suitable middle value is off by at most α. This is a form of ${term("quantization", "quantization")}.`],
  figure: () => figSvg(560, 170,
    [0, 1, 2, 3, 4, 5].map(i => { const g = 1.5, x = 24 + 24 * (g ** i - 1) / (g - 1) * 1.02, w = 24 * g ** i * 1.02; return fig.box(x, 50, w, 40, i + 1, i === 3 ? "fig-box-accent" : "fig-box-blue"); }).join("") +
    fig.text(280, 32, L("箱子按同样的比例变宽", "each box is wider by the same factor"), "fig-small") +
    fig.arrow(40, 112, 520, 112) + fig.text(280, 136, L("值从小到大", "values, small to large"), "fig-small"),
    L("按比例变宽的箱子", "Boxes that grow in proportion")),
  caption: ["为了看清楚，图里每个箱子比前一个宽 50%；误差 1% 时只宽约 2%。", "For clarity each box here is 50% wider than the last; for a 1% error it is only about 2%."],
  how: [
    ["选相对误差 α，算出 γ，箱子就定了。", "Choose the relative error α and compute γ; that fixes the boxes."],
    ["每来一个数，算出箱号，计数加一。", "For each number, compute its box and add one."],
    ["合并：相同箱号的计数相加。", "To merge, add the counts of matching boxes."],
    ["从小到大累加到要找的名次，返回那一箱的代表值。", "Add up from small to large until the wanted rank, and return that box's value."],
  ],
  deep: [fusionSection("ddsketch")],
  tradeoff: ["接近 0 的数需要无穷多个箱，要另外处理；负数也要单独一组。箱子太多时，会把最小的几箱并在一起，那里就失去保证。",
    "Numbers near 0 would need endless boxes and are handled separately, as are negative ones. If there are too many boxes the smallest are merged, and the guarantee is lost there."],
  legacy: ["它在 Datadog 的监控系统里大规模使用。KLL 和 t-digest 是另外两种常见选择：前者保证名次误差，后者的名次在实际中很准，但没有数学上的误差上限，数值的相对误差仍可能很大。", "Datadog uses it at large scale for monitoring. KLL and t-digest are two other common choices: the first bounds the error in rank, the second is accurate in rank in practice, but has no proven limit and can still be far off in relative value."],
  modules: ["fusion", "quantization"],
});

defineEntry("v2vnet", {
  short: ["V2VNet 特征融合", "V2VNet"],
  parentNotes: {
    hyperprior: ["每辆车发送的特征图，就是用这种带超先验的学习型编码器压缩的。", "Each car's feature map is compressed with this kind of learned codec, hyperprior included."],
  },
  tldr: [
    "几辆车各自看到路口的一部分，怎样合起来看得更全？发原始激光数据太大，只发检测结果又丢了太多信息。V2VNet 在 2020 年选了中间的办法：每辆车先用网络把自己看到的变成特征图，各自用学习型编码器压缩后广播。收到的车解开这些特征，换算到自己的位置，再用一个图网络取平均合并，直接给出周围有什么、会怎么移动。因为合并用的是平均，来几辆车、顺序如何都可以。在模拟数据上，论文的检测精度（AP，重合度 0.7）从单车的 68.5 升到 89.9，这是不压缩特征时的结果；压缩 417 倍后只略微下降。注意：每份特征仍要先做熵解码，再过一个小解码网络。",
    "Several cars each see part of a junction. How can they see more together? Raw lidar data are too large to send, and sending only detections loses too much. V2VNet (2020) takes the middle way. Each car turns what it sees into a feature map with a network, compresses it on its own with a learned codec, and broadcasts it. A receiving car decodes these features, shifts them to its own position, and merges them with a graph network that averages, directly giving what is around and how it will move. Because merging is an average, any number of cars in any order will do. On simulated data, detection accuracy (AP at an overlap of 0.7) rises from 68.5 for a single car to 89.9 with uncompressed features; compressing them 417 times lowers it only slightly. Note that each message still needs entropy decoding and a small decoder network first.",
  ],
  hook: ["每辆车各自压缩特征图，接收方把收到的几份平均成一份。", "Each car compresses its own features, and the receiver averages however many arrive."],
  problem: ["一辆车的传感器会被别的车挡住。车之间可以通信，但带宽有限，而且附近有几辆车、是哪几辆，事先不知道。",
    "One car's sensors are blocked by other vehicles. Cars can talk to each other, but bandwidth is limited, and nobody knows in advance how many cars will be near or which."],
  idea: () => [`在<b>特征</b>这一层合并：它比最终结果保留了更多信息，压缩后又很小。没有压缩时，特征其实比原始激光数据还大（论文里是 10.0 MB 对 3.95 MB），压缩后只有约 0.02 MB。各车的编码器互不依赖，合并时用与顺序无关的平均，所以<b>缺哪一份都能工作</b>。`,
    `Merge at the level of <b>features</b>: richer than final results, and small once compressed. Uncompressed, the features are in fact larger than the raw lidar data (10.0 MB against 3.95 MB in the paper); compressed, they take about 0.02 MB. The encoders do not depend on one another, and merging uses an average that ignores order, so it <b>works whichever messages are missing</b>.`],
  figure: () => computeFigure.merge([L("车 1：压缩特征", "car 1: features"), L("车 2：压缩特征", "car 2: features"), L("车 3：压缩特征", "car 3: features")], L("对齐，取平均", "align, average"), L("几份都可以", "any number"), L("一个结果", "one result"), L("合并各自压缩的特征", "Merging separately compressed features")),
  caption: ["每份特征单独压缩；合并后只运行一次后面的网络。", "Each set of features is compressed on its own; the rest of the network runs once after merging."],
  how: [
    ["每辆车用同样的网络，把传感器数据变成特征图。", "Every car turns its sensor data into a feature map with the same network."],
    ["用带超先验的学习型编码器量化、熵编码，然后广播。", "Quantize and entropy-code it with a learned hyperprior codec, then broadcast."],
    ["接收方解码每份特征，按位置和时间差对齐。", "The receiver decodes each message and aligns it for position and delay."],
    ["用掩码标出看不到的地方，对其余的取平均，再用一个门控网络更新自己的特征；反复几轮后输出结果。", "Mask what a sender could not see, average the rest, and update the car's own features through a gated network. Repeat for a few rounds, then output the result."],
  ],
  deep: [fusionSection("v2vnet")],
  tradeoff: ["平均会受离群值影响，一份错误的特征也会混进结果。对齐不准，精度就会下降。它输出的是检测和预测，不是图像，也没有误差保证。每份都要单独解码，所以车越多，计算越多。",
    "An average is moved by outliers, so one wrong message leaks into the result. Accuracy drops when alignment is off. It outputs detections and predictions, not an image, and gives no error guarantee. Every message is decoded separately, so more cars mean more work."],
  legacy: () => [`2023 年的 LDMIC 让多个视角各自编码，再由一个联合解码器用注意力利用彼此的信息，视角数不限，但它还原的是所有图，不是合成一张。`,
    `LDMIC (2023) encodes several views separately and lets one joint decoder use attention across them, for any number of views, but it restores all the pictures instead of merging them into one.`],
  modules: ["fusion", "learned"],
});

defineEntry("alphaearth", {
  short: ["AlphaEarth 时间汇总", "AlphaEarth"],
  tldr: [
    "AlphaEarth Foundations 把一个地点一段时间里的许多次卫星观测，合成一小段数字，叫作 embedding，每 10 米见方的位置只占 64 字节。做法是用网络先把每次观测变成特征，再让它们沿时间互相参考，最后用注意力汇总：按“想问的时间段”给每次观测打分，再加权合成一个。所以同一批观测，可以问一年，也可以问别的时间段。Google DeepMind 在 2025 年发表了它，并公开了 2017 到 2024 年的全球年度结果。训练时会用解码器重建各种观测，但最终目标是给制图等任务提供特征，不是还原图像。",
    "AlphaEarth Foundations merges many satellite observations of a place over a period into a short run of numbers, an embedding, of only 64 bytes for each 10-metre square. A network turns each observation into features, lets them refer to one another across time, and then summarises with attention: every observation gets a score according to the period being asked about, and the weighted sum becomes one result. The same observations can therefore be asked about a year or another period. Google DeepMind published it in 2025 and released yearly global results for 2017 to 2024. Training does use decoders that rebuild the observations, but the aim is to supply features for mapping and similar tasks, not to restore images.",
  ],
  hook: ["用注意力把一段时间的观测汇总成 64 字节，可以指定时间段。", "Attention sums up a period of observations in 64 bytes, for whichever period you ask about."],
  problem: ["同一地点的影像来自不同卫星，时间不规则，又有云。做地图的人常常先合成一张中位数图，再从中提取特征，季节变化就丢了；每个任务还要重做一遍。",
    "Images of a place come from different satellites, at irregular times, with clouds. Mapmakers often build a median composite first and extract features from it, which loses the seasons, and they repeat this for every task."],
  idea: () => [`注意力就是<b>加权平均</b>，不过权重由网络根据内容和问题算出：按我们的理解，有云的观测可以得到很低的分数，时间段外的也一样。用一个“查询”代表想问的时间段，就能把长短不一的序列变成固定大小的一份。`,
    `Attention is a <b>weighted mean</b> whose weights the network works out from the content and the question. By our reading, a cloudy observation can get a very low score, and so can one outside the period. With one “query” standing for the period, a series of any length becomes a summary of fixed size.`],
  figure: () => figSvg(560, 190,
    [[L("一月", "Jan"), 0.1], [L("四月 ☁", "Apr ☁"), 0.02], [L("六月", "Jun"), 0.42], [L("七月", "Jul"), 0.4], [L("十月", "Oct"), 0.06]].map(([name, w], i) =>
      fig.box(14 + i * 66, 34, 58, 34, name, "fig-box-blue") + '<rect class="fig-box fig-box-accent" x="' + (28 + i * 66) + '" y="' + (132 - w * 110) + '" width="30" height="' + (w * 110) + '"/>').join("") +
    fig.text(172, 152, L("询问夏季时的权重（示意）", "weights when asking about summer (sketch)"), "fig-small") +
    fig.arrow(348, 90, 398, 90) + fig.box(402, 66, 144, 48, L("64 字节", "64 bytes"), "fig-box-accent"),
    L("用注意力汇总时间序列", "Summing up a time series with attention")),
  caption: ["权重由网络学出，这里只是示意。换一个时间段，权重也会跟着变。", "The network learns the weights; these are only a sketch. Ask about another period and they change."],
  how: [
    ["把每次观测连同它的时间，变成特征图。", "Turn each observation, with its time, into a feature map."],
    ["让同一位置的特征沿时间互相参考（时间自注意力）。", "Let features at one place refer to each other over time (temporal self-attention)."],
    ["用代表时间段的查询给各个时间打分，加权合成一个。", "Score each time with a query that stands for the period, and take the weighted sum."],
    ["量化成 64 字节，交给制图、分类等任务。", "Quantize to 64 bytes and pass it on to mapping, classification and other tasks."],
  ],
  deep: [fusionSection("alphaearth")],
  tradeoff: ["需要很大的训练。64 字节装不下所有细节，发布的数据也不是为还原图像准备的。",
    "Training is very large. Sixty-four bytes cannot hold every detail, and the released data are not meant for restoring images."],
  legacy: () => [`Embed2Scale 2025 挑战赛的冠军方案用更简单的办法：大多数模型对四个季节各自算特征，拼接起来，再用两层网络压成 1024 个数，总压缩比 7351:1。<a class="text-link" href="#method/terracodec">TerraCodec</a> 的时间模型则用三个日期里云最少的两个，预测被云遮住的部分。`,
    `The winning entry of the 2025 Embed2Scale challenge takes a simpler route: most of its models compute features for each of four seasons, these are placed side by side, and two network layers squeeze them into 1,024 numbers, 7351:1 overall. The temporal model of <a class="text-link" href="#method/terracodec">TerraCodec</a> instead predicts cloud-covered parts from the two least cloudy of three dates.`],
  modules: ["fusion", "learned"],
});

defineEntry("geondc", {
  short: ["GeoNDC 神经数据立方体", "GeoNDC"],
  parentNotes: {
    "coin-2021": ["同样把数据存成一个小网络的参数，要哪个位置就算哪个位置；这里多了时间这一维。", "It also stores data as the parameters of a network and computes whichever position is asked for, now with time as an extra dimension."],
  },
  tldr: [
    "GeoNDC 不存影像，而是训练一个网络：输入位置和时间，输出那一点的反射率。训练完只保存网络参数，查询哪个像素、哪一天，就算哪一个，不用解压整个档案。因为网络学到的是随时间连续变化的函数，有云的日子也能给出估计，相当于把“压缩”和“融合”一起做了。2026 年的论文把 20 年的 MODIS 档案压到 0.44 GB，约为优化后整数版本的 1/95；在哨兵 2 号影像上模拟 2 公里大小的云，还原的 R² 高于 0.85。代价是所有日期要一起训练；只出现几天的洪水、火灾可能被抹平，给出的也是估计而不是观测。",
    "GeoNDC does not store images. It trains a network that takes a place and a time and returns the reflectance there. Only the network's parameters are kept; to read a pixel on a day, compute just that one, without unpacking the archive. Because the network learns a function that varies smoothly over time, it can also give an estimate for cloudy days, which in effect does compression and fusion together. The 2026 paper reduces a 20-year MODIS archive to 0.44 GB, about 1/95 of an optimized integer version, and with simulated clouds 2 km wide on Sentinel-2 images it recovers values with R² above 0.85. The price is that all dates are trained together. Floods or fires that last a few days may be smoothed away, and the answers are estimates, not observations.",
  ],
  hook: ["把整个影像档案存成一个函数：输入位置和时间，直接算出那一点。", "Store the whole archive as a function: give it a place and a time, and it computes that value."],
  problem: ["影像档案由许多文件组成。只想看一个地点二十年的变化，也要打开大量文件、解压、去云、再拼起来。",
    "Image archives are made of many files. To see twenty years at a single place you open a great many of them, decompress, remove clouds, and piece the series together."],
  idea: () => [`地表大多变化缓慢、有规律，适合用一个<b>连续函数</b>描述。这叫隐式神经表示：参数就是数据，读取就是计算。缺口由函数的连续性填上。`,
    `Most of the land surface changes slowly and regularly, so a <b>continuous function</b> can describe it. This is an implicit neural representation: the parameters are the data, and reading is computing. Gaps are filled by the function's continuity.`],
  figure: () => figSvg(560, 170,
    fig.box(14, 56, 140, 46, L("位置 + 时间", "place + time")) + fig.arrow(158, 79, 204, 79) +
    fig.box(208, 50, 150, 58, L("网络（存档）", "network (the file)"), "fig-box-blue") + fig.arrow(362, 79, 408, 79) +
    fig.box(412, 56, 134, 46, L("反射率", "reflectance"), "fig-box-accent") +
    fig.text(280, 140, L("只计算问到的点；有云的日期也有估计值", "computes only what is asked; cloudy dates get an estimate"), "fig-small"),
    L("查询一个神经数据立方体", "Querying a neural data cube")),
  caption: ["文件里存的是网络参数，不是像素。", "The file holds network parameters, not pixels."],
  how: [
    ["用所有日期的晴空像素，训练一个输入位置和时间的网络。", "Train a network that takes place and time on the clear pixels of all dates."],
    ["保存参数；需要更准时，可以再存一层稀疏残差。", "Keep the parameters; for higher accuracy, a sparse layer of residuals can be added."],
    ["查询时，只在问到的位置和时间上计算。", "To answer a query, compute only at the places and times asked for."],
  ],
  deep: [fusionSection("geondc")],
  tradeoff: ["训练很费计算，论文把动态更新列为以后的工作，按我们的理解，新增一个日期可能要重新训练。不存残差层时，结果没有逐像素的误差上限，对突然、短暂的变化尤其不准。",
    "Training is expensive, and the paper leaves dynamic updating to future work; by our reading, adding a date may mean training again. Without the residual layer there is no error limit per pixel, and sudden brief changes suffer most."],
  legacy: () => [`更早也有人用公式代替影像：Zhu 等人在 2015 年用每个像素的季节曲线合成任意日期的 Landsat 图。区别在于那里每个像素单独拟合一条曲线，这里由一个网络描述所有像素。`,
    `Formulas have stood in for images before: in 2015 Zhu and colleagues used a seasonal curve for each pixel to synthesize Landsat images for any date. There, every pixel has its own curve; here one network describes them all.`],
  modules: ["fusion", "learned"],
});
