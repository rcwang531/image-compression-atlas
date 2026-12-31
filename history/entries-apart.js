"use strict";

/*
 * Coded apart, used together: sources compressed without seeing each other, then decoded or merged jointly.
 * Facts checked in December 2026 against the full papers (PELC: arXiv v1 text; Where2comm: arXiv v1).
 */

(() => {
const formula = (label, html) => '<div class="math"><span class="lbl">' + label + "</span>" + html + "</div>";

defineEntry("wyner-ziv", {
  short: ["Wyner–Ziv 编码", "Wyner–Ziv coding"],
  parentNotes: {
    shannon: [
      "沿用 Shannon 的熵和率失真函数（给定误差下最少的比特数），再加一个条件：解码器手里另有一份相关的数据。",
      "It keeps Shannon's entropy and rate-distortion function (the fewest bits for a given error) and adds one condition: the decoder also holds a related piece of data.",
    ],
  },
  tldr: [
    "两台相机拍同一处，画面很像，但彼此不能通信。编码时看不到对方，还能省下重复的部分吗？Slepian 和 Wolf 在 1973 年证明，无损时可以：只要两份数据一起解码，总比特数就能接近“放在一起压缩”。Wyner 和 Ziv 在 1976 年研究有损的情况：解码器已经有一份相关数据 Y，编码器却看不到 Y，压缩 X 最少要多少比特？他们给出了准确的公式，并指出看不到 Y 通常要多花一些比特；但 X 是高斯信号、Y 是加了高斯噪声的 X、用平方误差衡量时，一点也不多花。这是理论极限，要求数据很长、统计规律已知，论文没有给出实用的编码器。",
    "Two cameras photograph the same place. The pictures are alike, but the cameras cannot talk. If neither encoder sees the other picture, can the repeated part still be saved? In 1973 Slepian and Wolf proved that for lossless coding it can: as long as both are decoded together, the total number of bits can come close to compressing them together. In 1976 Wyner and Ziv studied the lossy case. The decoder already has related data Y, the encoder cannot see Y, and the question is how few bits X needs. They gave the exact formula and showed that not seeing Y usually costs some extra bits. But when X is Gaussian, Y is X plus Gaussian noise, and error is squared error, it costs nothing extra. These are theoretical limits for very long data with known statistics; the paper gives no practical codec.",
  ],
  hook: [
    "编码器看不到解码器手里的参考数据，也能利用它省比特；论文算出了最少要多少。",
    "An encoder can save bits thanks to reference data only the decoder has; the paper works out how few bits are enough.",
  ],
  problem: [
    "通常的预测编码要求两边都有参考：编码器减去参考，只发差值。如果参考只在解码器手里，编码器就算不出差值。1973 年 Slepian 和 Wolf 解决了无损的情况；允许误差时最少要多少比特，还没有正确的答案。",
    "Ordinary predictive coding needs the reference on both sides: the encoder subtracts it and sends the difference. If only the decoder has the reference, the encoder cannot compute a difference. Slepian and Wolf settled the lossless case in 1973; how few bits are enough when some error is allowed still had no correct answer.",
  ],
  idea: [
    "编码器不必说出“X 是哪一个”，只要说出<b>“X 在哪一组”</b>。每一组里的候选值彼此差得很远，解码器用手里的 Y 一比，就知道是组里的哪一个。Y 与 X 越像，一组里能放的候选越多，要发的比特就越少。有损时先把 X 变成一个粗略的描述 Z，再用同样的办法发送 Z。",
    "The encoder need not say which value X is, only <b>which group X belongs to</b>. The candidates within a group are far apart, so the decoder compares them with its Y and sees which one is meant. The closer Y is to X, the more candidates fit in a group and the fewer bits are sent. In the lossy case, X is first turned into a rough description Z, and Z is sent in the same way.",
  ],
  figure: () => figSvg(560, 190,
    fig.box(14, 34, 70, 42, "X", "fig-box-blue") + fig.arrow(88, 55, 128, 55) +
    fig.box(132, 34, 110, 42, L("编码器", "encoder")) + fig.arrow(246, 55, 330, 55) + fig.text(288, 44, L("组号", "group no."), "fig-small") +
    fig.box(334, 34, 110, 42, L("解码器", "decoder")) + fig.arrow(448, 55, 484, 55) + fig.box(488, 34, 58, 42, "X̂", "fig-box-accent") +
    fig.box(334, 128, 110, 40, L("相关数据 Y", "related Y"), "fig-box-muted") + fig.arrow(389, 126, 389, 80) +
    fig.path("M330 148 H187 V80", "fig-dash") + fig.text(250, 140, L("编码器看不到 Y", "encoder can't see Y"), "fig-small fig-muted-text"),
    L("只有解码器知道 Y", "Only the decoder knows Y")),
  caption: [
    "虚线表示不存在的连接。论文回答的是：少了这条线，要多花多少比特。",
    "The dashed line is a connection that does not exist. The paper answers how many extra bits its absence costs.",
  ],
  how: [
    ["事先约定怎样分组，组内的候选彼此差得很远。", "Agree in advance on groups whose members are far apart."],
    ["有损时，先为 X 选一个粗略的描述 Z；无损时 Z 就是 X。", "For lossy coding, first choose a rough description Z of X; for lossless coding Z is X itself."],
    ["编码器只发 Z 所在的组号。", "The encoder sends only the number of the group containing Z."],
    ["解码器用 Y 在组内找出最相配的 Z，再由 Y 和 Z 一起算出 X̂。", "The decoder uses Y to find the best-matching Z in the group, then computes X̂ from Y and Z together."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍：3 比特只发 2 比特", "A small worked example: 3 bits sent as 2"],
      body: () => L(
        "<p>这是我们用来说明的小例子，数字不出自论文。X 是 3 个比特，8 种取值机会相同。解码器手里的 Y 与 X <b>最多差一位</b>，而且“完全相同”和“某一位不同”这四种情况机会相同。</p>" +
        "<p>把 8 个取值分成 4 组，每组两个正好全部相反。组号用两个比特表示：第 1、2 位是否不同，第 1、3 位是否不同。</p>",
        "<p>This is our own illustration; the numbers are not from the paper. X has 3 bits, and its 8 values are equally likely. The decoder's Y differs from X in <b>at most one bit</b>, and the four cases (no difference, or a difference in one of the three bits) are equally likely.</p>" +
        "<p>Split the 8 values into 4 groups of two exact opposites. Two bits name the group: whether bits 1 and 2 differ, and whether bits 1 and 3 differ.</p>") +
        table([L("组号", "Group"), L("组内的两个候选", "The two candidates")], [["00", "000, 111"], ["01", "001, 110"], ["10", "010, 101"], ["11", "011, 100"]]) +
        L(
          "<p>设 X = 011，Y = 010。编码器看不到 Y，只发组号 11。解码器拿到两个候选：011 与 Y 差 1 位，100 与 Y 差 2 位，所以选 011，正确。组内两个值相差 3 位，而 Y 最多偏 1 位，所以永远不会选错。</p>" +
          "<p>3 比特变成 2 比特。如果编码器也看得到 Y，它要说明四种情况中的哪一种，同样需要 2 比特：看不到 Y 并没有吃亏。</p>",
          "<p>Let X = 011 and Y = 010. The encoder cannot see Y and sends only the group, 11. The decoder has two candidates: 011 differs from Y in 1 bit and 100 in 2 bits, so it picks 011, which is right. The two values in a group differ in 3 bits while Y is off by at most 1, so the choice is never wrong.</p>" +
          "<p>Three bits became two. An encoder that could see Y would have to say which of the four cases holds, which also takes 2 bits: not seeing Y cost nothing.</p>"),
    },
    {
      id: "guarantee",
      title: ["定理和它的条件", "The theorems and their conditions"],
      body: () => L(
        `<p><b>共同的条件。</b>数据是一长串成对的 (X, Y)，各对之间互相独立，规律相同，而且联合概率已知。结论说的是：串足够长时，能任意接近这个比特数。</p>
        <p><b>Slepian–Wolf（1973，无损）。</b>X 和 Y 各自编码、一起解码。只要每个符号的比特数 R<sub>X</sub>、R<sub>Y</sub> 满足下面三条，出错的概率就能任意小；低于它们则做不到。</p>`,
        `<p><b>Shared conditions.</b> The data are a long run of pairs (X, Y), independent from pair to pair, all following the same known joint probabilities. The results say what can be approached as closely as you like when the run is long enough.</p>
        <p><b>Slepian–Wolf (1973, lossless).</b> X and Y are encoded separately and decoded together. If the bits per symbol R<sub>X</sub> and R<sub>Y</sub> meet the three conditions below, the chance of an error can be made as small as you like; below them it cannot.</p>`) +
        formula(L("可行的比特数", "Achievable rates"), "R<sub>X</sub> ≥ H(X|Y),  R<sub>Y</sub> ≥ H(Y|X),  R<sub>X</sub> + R<sub>Y</sub> ≥ H(X,Y)") +
        L(
          `<p>H(X|Y) 是${term("conditional-entropy", "条件熵")}：知道 Y 以后，X 还剩多少比特的不确定。H(X,Y) 是两者放在一起的${term("entropy", "熵")}，也就是一起压缩时的极限。所以分开编码的<b>总量</b>没有损失。</p>
          <p><b>Wyner–Ziv（1976，有损）。</b>Y 只有解码器知道，X 的平均误差不超过 d。最少的比特数是：</p>`,
          `<p>H(X|Y) is the ${term("conditional-entropy", "conditional entropy")}: how many bits of doubt about X remain once Y is known. H(X,Y) is the ${term("entropy", "entropy")} of the two taken together, the limit for compressing them jointly. So coding apart loses nothing <b>in total</b>.</p>
          <p><b>Wyner–Ziv (1976, lossy).</b> Only the decoder knows Y, and the average error of X must not exceed d. The fewest bits are:</p>`) +
        formula(L("最少的比特数", "Fewest bits per symbol"), "R*(d) = min [ I(X;Z) − I(Y;Z) ]") +
        L(
          `<ul><li><b>Z</b>：编码器对 X 的粗略描述。它只能由 X 产生，不能参考 Y（给定 X 时，Z 与 Y 独立）。</li><li><b>I(·;·)</b>：${term("mutual-information", "互信息")}，一个量透露了另一个量多少比特。I(X;Z) 是描述 X 的花费，I(Y;Z) 是解码器靠 Y 已经知道的部分，不用再发。</li><li><b>min</b>：在所有满足误差要求的 Z 中取最小；解码器可以用 Y 和 Z 一起算出 X̂。</li></ul>
          <p>论文在 X、Y 取有限个值时证明了这个公式。它同时指出，编码器看不到 Y，所需比特数不会更少，而且 d &gt; 0 时几乎总是更多。</p>
          <p><b>一个例外。</b>X 是高斯信号，Y = X + 独立的高斯噪声，误差用平方误差：两种情况的比特数完全相同。1976 年的论文只陈述了这个结论，说证明另行发表；Wyner 在 1978 年的续篇里处理了一般信源。</p>`,
          `<ul><li><b>Z</b>: the encoder's rough description of X. It may depend on X only, never on Y (given X, Z and Y are independent).</li><li><b>I(·;·)</b>: ${term("mutual-information", "mutual information")}, how many bits one quantity reveals about another. I(X;Z) is the cost of describing X; I(Y;Z) is the part the decoder already knows from Y, which need not be sent.</li><li><b>min</b>: the smallest value over all Z that meet the error limit; the decoder may use Y and Z together to compute X̂.</li></ul>
          <p>The paper proves this for X and Y with finitely many values. It also shows that an encoder that cannot see Y never needs fewer bits, and for d &gt; 0 almost always needs more.</p>
          <p><b>One exception.</b> When X is Gaussian, Y = X + independent Gaussian noise, and error is squared error, the two cases need exactly the same number of bits. The 1976 paper only states this and says the proof appears elsewhere; Wyner's 1978 sequel treats general sources.</p>`),
    },
    {
      id: "results",
      title: ["论文算出了什么：一个 0/1 的例子", "What the paper worked out: a 0/1 source"],
      body: () => L(
        `<p>这是理论论文，没有实验数据。它完整算出了一个例子：X 是等概率的 0 或 1，Y 以概率 p₀ 与 X 不同，误差是解错的比例 d。下表是我们把 p₀ = 0.1 代入论文公式得到的，单位是每个符号的比特数。</p>`,
        `<p>This is a theory paper with no experiments. It works out one example in full: X is 0 or 1 with equal chance, Y differs from X with probability p₀, and the error d is the share of wrong symbols. The table is our own calculation, putting p₀ = 0.1 into the paper's formulas, in bits per symbol.</p>`) +
        table([L("允许的错误比例 d", "Allowed error d"), L("两边都有 Y", "Both sides have Y"), L("只有解码器有 Y（Wyner–Ziv）", "Only the decoder has Y (Wyner–Ziv)")], [
          [L("0（无损）", "0 (lossless)"), "0.469", "0.469"],
          ["0.02", "0.328", "0.367"],
          ["0.05", "0.183", "0.229"],
          ["0.10", "0", "0"],
        ]) +
        L(
          "<p>无损时没有差别，正是 Slepian–Wolf 的结论；允许误差后，看不到 Y 就要多花一些。到 d = 0.10 时直接拿 Y 当答案就够了，一个比特也不用发。</p><p><b>这些数字不能说明：</b>某个实际编码器能做到多少。它们是极限，不是测量结果。</p>",
          "<p>With no loss allowed there is no difference, which is Slepian and Wolf's result. Once errors are allowed, not seeing Y costs a little more. At d = 0.10 the decoder can simply use Y as the answer, and nothing is sent.</p><p><b>What these numbers do not show:</b> what any real codec achieves. They are limits, not measurements.</p>"),
    },
  ],
  tradeoff: [
    "论文自己的限制：证明用的是很长的数据块和随机构造的码，数据逐对独立，X、Y 取有限个值。我们的理解：真实图像的联合概率并不知道，相关程度还会变；如果 Y 比预想的更不像 X，解码器就可能在组内选错，得到完全错误的值。",
    "Limits set by the paper itself: the proofs use very long blocks and randomly built codes, pairs that are independent of each other, and finitely many values. Our reading: for real images the joint probabilities are unknown and the similarity varies, and if Y is less like X than expected, the decoder may pick the wrong member of a group and get an entirely wrong value.",
  ],
  legacy: () => [
    `2003 年的 DISCUS 用纠错码做出了可以实际运行的分组方法；2005 年的一篇综述介绍了把计算量从编码器移到解码器的视频编码。近年的神经网络版本从数据里学习：2023 年起的一组实验发现，网络会自己学出分组。多个视角的图像见 <a class="text-link" href="#method/ldmic-2023">LDMIC</a>；如果接收方只要两份数据的“和”，见 <a class="text-link" href="#method/korner-marton">Körner–Marton</a>。另外注意：学习型编码器里说的${term("side-information", "边信息")}是要花比特发送的，而这里的 Y 是解码器本来就有的。`,
    `DISCUS (2003) used error-correcting codes to build groups that can actually be computed, and a 2005 review covers video coding that moves the work from encoder to decoder. Recent neural versions learn from data: experiments from 2023 on found that a network discovers grouping by itself. For pictures from several views, see <a class="text-link" href="#method/ldmic-2023">LDMIC</a>; for a receiver that wants only the sum of two sources, see <a class="text-link" href="#method/korner-marton">Körner–Marton</a>. One caution: in learned codecs, ${term("side-information", "side information")} is sent and costs bits, while the Y here is something the decoder already has.`,
  ],
  modules: ["entropy", "quantization"],
});

defineEntry("ldmic-2023", {
  short: ["LDMIC 多视角", "LDMIC"],
  parentNotes: {
    "wyner-ziv": [
      "论文引用的依据是这一页介绍的 Slepian–Wolf 定理，以及它在有损情形的推广（Berger–Tung 界）：分别编码、一起解码，也能利用数据之间的重复。",
      "The basis the paper cites is the Slepian–Wolf theorem covered on that page, and its lossy extension (the Berger–Tung bounds): coding apart and decoding together can still exploit what the sources share.",
    ],
    hyperprior: [
      "每个视角的码流用超先验估计概率：另发一小份数据，给出每个潜变量的均值和标准差。",
      "Each view's bitstream gets its probabilities from a hyperprior: a small extra message that gives the mean and standard deviation of every latent.",
    ],
  },
  tldr: [
    "几台相机拍同一场景，画面有很多重复。常见的做法是让编码器同时看到几张图，用一张预测另一张，但这要求相机之间先传数据。LDMIC（香港科技大学，ICLR 2023）让每台相机用同样的网络单独压缩自己的图，把“互相参考”全部放到解码器里：先平均其他视角的特征，再用注意力挑出对当前视角有用的部分。论文以 BPG 为基准，在三个数据集上，同样 PSNR 时平均少用约 31% 到 42% 的比特，而且编码器互不通信。局限是解码很慢，视角从 2 个加到 7 个也只再省约 1.5%。它还原的是每一张图，不是把它们合成一张。",
    "Several cameras film the same scene, so their pictures repeat a lot. The usual approach lets one encoder see several pictures and predict one from another, which means the cameras must first exchange data. LDMIC (HKUST, ICLR 2023) has every camera compress its own picture alone with the same network, and moves all the cross-referencing into the decoder. The decoder averages the features of the other views, then uses attention to pick out what helps the current one. Measured against BPG on three datasets, it uses about 31% to 42% fewer bits on average at the same PSNR, with encoders that never communicate. The limits: decoding is slow, and going from 2 views to 7 saves only about 1.5% more. It restores every picture; it does not merge them into one.",
  ],
  hook: [
    "每台相机单独压缩，解码器把所有视角放在一起还原。",
    "Every camera compresses alone; one decoder restores all the views together.",
  ],
  problem: [
    "多视角编码通常在编码器里做预测：先压一张，再用它预测另一张。这要求相机互相传数据，很多方法还要知道相机的位置和朝向。对分散安装、画面重叠不规则的相机，这两点都难做到。",
    "Multi-view coding usually predicts inside the encoder: compress one picture, then predict the next from it. The cameras must exchange data, and many methods also need to know where each camera is and which way it points. For scattered cameras with irregular overlap, both are hard.",
  ],
  idea: [
    "把所有跨视角的计算<b>从编码器搬到解码器</b>。编码器和解码器一起训练，所以编码器虽然从不看别的视角，也会学着少写那些“解码器能从别处补回来”的内容。解码器用注意力在整张特征图里找对应，不需要相机参数。",
    "Move all cross-view computation <b>from the encoder to the decoder</b>. The two are trained together, so an encoder that never sees another view still learns to write less of what the decoder can recover elsewhere. The decoder uses attention to find matches across the whole feature map and needs no camera parameters.",
  ],
  figure: () => figSvg(560, 200,
    [0, 1, 2].map(i => {
      const y = 18 + i * 58;
      return fig.box(10, y, 70, 38, L("视角 ", "view ") + (i + 1), "fig-box-blue") + fig.arrow(83, y + 19, 108, y + 19) +
        fig.box(112, y, 78, 38, L("编码器", "encoder")) + fig.arrow(193, y + 19, 226, y + 19) +
        fig.box(230, y, 58, 38, L("比特", "bits"), "fig-box-muted") + fig.arrow(291, y + 19, 326, y + 19) +
        fig.arrow(446, y + 19, 474, y + 19) + fig.box(478, y, 72, 38, L("图 ", "image ") + (i + 1), "fig-box-accent");
    }).join("") + '<rect class="fig-box" x="330" y="18" width="112" height="154" rx="6"/>' +
    fig.text(386, 88, L("联合解码器", "joint decoder"), "fig-strong") + fig.text(386, 110, L("互相参考", "views share"), "fig-small"),
    L("各自编码，联合解码", "Separate encoders, joint decoder")),
  caption: [
    "三个编码器的参数相同，但互不通信。重复的内容在解码器里才被利用。",
    "The three encoders have the same weights but never communicate. What the views share is used only in the decoder.",
  ],
  how: [
    ["每台相机用同一个编码网络，把自己的图变成潜变量并取整。", "Each camera turns its picture into latents with the same encoder network and rounds them."],
    ["每个视角各自做熵编码，得到独立的码流。", "Each view is entropy-coded on its own into a separate bitstream."],
    ["解码器收齐后，对每个视角先平均其他视角的特征。", "With all streams in, the decoder averages the other views' features for each view."],
    ["再用注意力从平均结果里取出有用的部分，加回当前视角。", "Attention then takes what is useful from that average and adds it to the current view."],
    ["继续放大，还原出每个视角的图。", "Upsampling continues until every view's picture is restored."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍：先平均，再修正", "A small worked example: average, then refine"],
      body: () => L(
        "<p>这是我们自己的示意，数字不出自论文。三个视角在同一处的特征值，解码后分别是 4、6、8。每个视角的“参考”是另外两个的平均：</p>",
        "<p>This is our own illustration; the numbers are not from the paper. After decoding, three views have the feature values 4, 6 and 8 at one place. Each view's reference is the average of the other two:</p>") +
        table([L("视角", "View"), L("自己的值", "Own value"), L("其他视角的平均", "Average of the others"), L("修正后（假设补上差距的 1/5）", "Refined (if 1/5 of the gap is closed)")], [
          ["1", "4", "(6 + 8) / 2 = 7", "4 + 0.2 × 3 = 4.6"],
          ["2", "6", "(4 + 8) / 2 = 6", "6 + 0.2 × 0 = 6"],
          ["3", "8", "(4 + 6) / 2 = 5", "8 − 0.2 × 3 = 7.4"],
        ]) +
        L("<p>真正的网络不用固定的 1/5。注意力和后面的卷积层决定取什么、加多少，每个位置、每个通道都不同。因为第一步是平均，视角有几个都能算；代价是平均以后，已经分不清哪个视角更可靠。</p>",
          "<p>The real network does not use a fixed 1/5. Attention and the convolutions after it decide what to take and how much to add, differently at every place and channel. Because the first step is an average, any number of views will do; the price is that after averaging, it is no longer visible which view was more reliable.</p>"),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => L(
        `<p><b>编码器</b>是 4 个 5×5 卷积层，每层把长宽减半、输出 192 个通道，所以潜变量的长宽是原图的 1/16。所有视角共用一套参数。</p>
        <p><b>熵模型</b>逐视角工作：把每个潜变量看成高斯分布，均值和标准差由${term("hyperprior", "超先验")}和已经解出的邻近潜变量给出。标准版按顺序逐个解码；快速版改用棋盘格的两步顺序，可以并行。</p>
        <p><b>联合解码器</b>是 4 个反卷积层，在第 1 和第 3 个之前各插入一个 JCT 模块（联合上下文传递）。JCT 对每个视角做三件事：两个残差块提取特征；平均其他视角的特征，再做交叉注意力（用当前视角提问，从平均特征里取答案）；把取到的内容和本视角的特征拼在一起，经过两个残差块，再加回本视角的特征。</p>`,
        `<p><b>The encoder</b> has 4 convolutions of size 5×5. Each halves the width and height and outputs 192 channels, so the latents are 1/16 of the picture's width and height. All views share one set of weights.</p>
        <p><b>The entropy model</b> works view by view. Each latent is treated as Gaussian, with a mean and standard deviation given by the ${term("hyperprior", "hyperprior")} and by neighboring latents already decoded. The standard version decodes one after another; the fast version uses a two-step checkerboard order that can run in parallel.</p>
        <p><b>The joint decoder</b> has 4 deconvolutions, with a JCT (joint context transfer) module before the first and the third. For each view, JCT does three things: two residual blocks extract features; the other views' features are averaged and passed through cross-attention, where the current view asks and the average supplies the answer; the result is joined with the view's own features, passes through two residual blocks and is added back to them.</p>`) +
        formula(L("训练目标", "Training objective"), "L = λ · Σ<sub>k</sub> d(x<sub>k</sub>, x̂<sub>k</sub>) + Σ<sub>k</sub> [ R(ŷ<sub>k</sub>) + R(ẑ<sub>k</sub>) ]") +
        L(
          `<ul><li><b>x<sub>k</sub>、x̂<sub>k</sub></b>：第 k 个视角的原图和还原图。</li><li><b>d</b>：误差，用${term("mse", "均方误差")}或 MS-SSIM。</li><li><b>R(ŷ<sub>k</sub>)、R(ẑ<sub>k</sub>)</b>：潜变量和超先验数据估计要用的比特数。</li><li><b>λ</b>：画质的权重，越大画质越好、文件越大。</li></ul>`,
          `<ul><li><b>x<sub>k</sub>, x̂<sub>k</sub></b>: the original and restored picture of view k.</li><li><b>d</b>: the error, either ${term("mse", "mean squared error")} or MS-SSIM.</li><li><b>R(ŷ<sub>k</sub>), R(ẑ<sub>k</sub>)</b>: the estimated bits for the latents and for the hyperprior data.</li><li><b>λ</b>: the weight of quality; larger means better pictures and bigger files.</li></ul>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        "<p>三个数据集：InStereo2K（室内双目，50 对测试图）、Cityscapes（街景双目）和 WildTrack（7 台监控相机，表中用其中 2 台）。表中是同样 PSNR 时，与 BPG 相比平均多用或少用的比特，负数表示更省。</p>",
        "<p>Three datasets: InStereo2K (indoor stereo, 50 test pairs), Cityscapes (street stereo) and WildTrack (7 surveillance cameras, 2 of them used here). The table shows the average change in bits against BPG at the same PSNR; negative means fewer bits.</p>") +
        table([L("方法", "Method"), L("编码器能看到其他视角？", "Encoder sees other views?"), "InStereo2K", "Cityscapes", "WildTrack"], [
          ["Cheng 2020", L("否，单张编码", "no, single image"), "−19.71%", "−27.86%", "−19.23%"],
          [L("VVC（当作视频）", "VVC (as video)"), L("是", "yes"), "−30.54%", "−52.85%", "−4.18%"],
          ["NDIC", L("否，一张作参考", "no, one view as reference"), "+13.98%", "+7.36%", "+3.94%"],
          [L("LDMIC 快速版", "LDMIC, fast"), L("否", "no"), "−29.68%", "−28.30%", "−26.69%"],
          ["LDMIC", L("否", "no"), "−41.69%", "−40.14%", "−31.21%"],
        ], { prose: true }) +
        L(
          "<p>在 Cityscapes 上，VVC 的 PSNR 结果更好，但它的编码器要同时看到两张图。在 InStereo2K 上的消融实验里，去掉解码器的跨视角模块，PSNR 下降约 0.73 dB；编码器也加上这种模块，只再提高约 0.16 dB。</p><p>视角变多时好处有限：以 2 个视角为基准，用上 7 个只再省 1.50%。作者认为原因是合并只用了简单的平均。</p><p>速度（832×1024 的一对图，单个 CPU 核心）：标准版编码 9.44 秒、解码 47.87 秒；快速版 2.37 秒和 11.48 秒。编码时间按两张图各自同时编码、取较慢的一张计算。</p><p><b>这些数字不能说明：</b>训练时没见过的相机布置会怎样；也没有逐像素的误差保证。</p>",
          "<p>On Cityscapes VVC does better on PSNR, but its encoder has to see both pictures. In the ablation on InStereo2K, removing the cross-view modules from the decoder lowers PSNR by about 0.73 dB; adding such modules to the encoder as well gains only about 0.16 dB.</p><p>More views help little: compared with 2 views, using 7 saves only 1.50% more. The authors put this down to merging by a simple average.</p><p>Speed, for one 832×1024 pair on a single CPU core: the standard version encodes in 9.44 s and decodes in 47.87 s; the fast one takes 2.37 s and 11.48 s. Encoding time assumes the two pictures are encoded at the same time, and counts the slower one.</p><p><b>What the numbers do not show:</b> how it behaves with camera layouts unlike those in training. There is also no error guarantee per pixel.</p>"),
    },
  ],
  tradeoff: [
    "论文说明：解码计算量大，适合“拍摄端省电、接收端有强算力”的场合；合并方式简单，多视角的额外收益很小。我们的理解：每个视角的熵解码只用自己的数据，跨视角的信息在熵解码之后才起作用，所以省下的比特来自编码器学会少写，而不是概率猜得更准。",
    "Stated by the paper: decoding is heavy, so it suits low-power cameras with a powerful receiver, and the simple merging gives little extra from many views. Our reading: each view's entropy decoding uses only its own data, and other views come in after that step. The saving therefore comes from encoders learning to write less, not from better probability estimates.",
  ],
  legacy: () => [
    `ParaHydra（CVPR 2026）针对的正是“对所有视角一视同仁”：它按视角之间的相关程度来取用信息，并把跨视角信息也用进熵模型。如果目标不是还原图像，而是完成一个任务，见 <a class="text-link" href="#method/ndpca-2023">NDPCA</a>。`,
    `ParaHydra (CVPR 2026) addresses exactly the equal treatment of all views: it draws on each view according to how strongly it is related, and uses cross-view information in the entropy model too. When the goal is a task and not the pictures, see <a class="text-link" href="#method/ndpca-2023">NDPCA</a>.`,
  ],
  modules: ["learned", "fusion"],
});

defineEntry("ndpca-2023", {
  short: ["NDPCA 按任务分配", "NDPCA"],
  parentNotes: {
    "wyner-ziv": [
      "沿用这一页介绍的“各自编码、一起解码”（论文引用的是 Slepian–Wolf），但把目标从还原数据改成完成任务。",
      "It keeps the “encode apart, decode together” setting covered on that page (the paper cites Slepian–Wolf) but changes the goal from restoring the data to doing a task.",
    ],
  },
  tldr: [
    "几个传感器各自压缩数据，发给一个中心去完成任务，比如在卫星图上找飞机。总带宽有限，而且时大时小，该给每个传感器多少？平均分并不好，因为有的传感器看到的更有用。NDPCA（NeurIPS 2023）让每个传感器先用网络算出一组特征，再像主成分分析那样按重要性排序；带宽是多少，就从所有传感器里一起挑最重要的那些。所以一个模型能适应各种带宽，不用重新训练。与平均分配相比，论文报告找飞机的精度最多提高 14%，机械臂抓取的成功率提高 9%。局限是模型和任务绑在一起，而且论文里的“带宽”是特征的个数，不是比特数。",
    "Several sensors compress their data separately and send it to a center that performs a task, such as finding aircraft in satellite pictures. The total bandwidth is limited and keeps changing. How much should each sensor get? An equal split is poor, because some sensors see more that matters. In NDPCA (NeurIPS 2023), each sensor first computes features with a network, then ranks them by importance in the manner of principal component analysis. Whatever the bandwidth, the most important ones are picked across all sensors. One model therefore serves many bandwidths without retraining. Compared with an equal split, the paper reports up to 14% better aircraft detection and a 9% higher success rate for a robot arm. The limits: the model is tied to its task, and “bandwidth” in the paper means the number of features, not bits.",
  ],
  hook: [
    "把所有传感器的特征放在一起按重要性排队，带宽有多少就取前多少个。",
    "Rank the features of all sensors together by importance, and send as many as the bandwidth allows.",
  ],
  problem: [
    "以前的分布式压缩多以还原图像为目标；面向任务的压缩只考虑一个来源；而且一个模型只能对应一种压缩程度。带宽一变，就得换模型。",
    "Earlier distributed compression mostly aimed at restoring images, task-oriented compression looked at a single source, and one model handled one level of compression. When the bandwidth changed, so did the model.",
  ],
  idea: [
    "主成分分析（PCA）能找出数据变化最大的几个方向，并给每个方向一个分数。NDPCA 让每个来源各做一次，再把<b>所有来源的分数放在一起排序</b>。总共只能发 m 个数时，就取前 m 名。某个来源入选几个，自然就是它分到的带宽。",
    "Principal component analysis (PCA) finds the directions in which data vary most and gives each a score. NDPCA does this for each source, then <b>ranks the scores of all sources together</b>. If only m numbers can be sent, take the top m. How many a source has among them is the bandwidth it receives.",
  ],
  figure: () => {
    const bar = (x, y, h, on) => '<rect class="fig-box ' + (on ? "fig-box-accent" : "fig-box-muted") + '" x="' + x + '" y="' + (y - h) + '" width="22" height="' + h + '"/>';
    return figSvg(560, 200,
      fig.box(10, 34, 84, 40, L("来源 1", "source 1"), "fig-box-blue") + fig.box(10, 124, 84, 40, L("来源 2", "source 2"), "fig-box-blue") +
      fig.arrow(97, 54, 128, 54) + fig.arrow(97, 144, 128, 144) +
      bar(136, 82, 54, true) + bar(164, 82, 36, true) + bar(192, 82, 24, true) +
      bar(136, 164, 18, true) + bar(164, 164, 6, false) + bar(192, 164, 3, false) +
      fig.text(174, 186, L("彩色：入选的方向", "colored: chosen"), "fig-small") +
      fig.arrow(222, 60, 290, 90) + fig.arrow(222, 150, 290, 112) +
      fig.box(294, 80, 110, 42, L("联合解码器", "joint decoder")) + fig.arrow(407, 101, 440, 101) +
      fig.box(444, 80, 104, 42, L("任务网络", "task network"), "fig-box-accent"),
      L("按重要性在来源之间分配带宽", "Bandwidth shared by importance"));
  },
  caption: [
    "柱子的高度是每个方向的重要性。这里总共发 4 个数：来源 1 占 3 个，来源 2 占 1 个。",
    "Bar height is the importance of each direction. Four numbers are sent in all: three from source 1 and one from source 2.",
  ],
  how: [
    ["每个来源用自己的网络，把数据变成固定长度的特征。", "Each source turns its data into features of fixed length with its own network."],
    ["用训练数据对每个来源做奇异值分解，得到方向和分数。", "On training data, a singular value decomposition per source gives directions and scores."],
    ["把所有来源的方向按分数排在一起，保存这个顺序。", "Rank the directions of all sources together and store that order."],
    ["使用时带宽是 m，就只发排在前 m 的那些。", "In use, with bandwidth m, send only the top m."],
    ["中心先恢复特征，再由联合解码器还原，交给固定不变的任务网络。", "The center recovers the features, the joint decoder rebuilds the inputs, and a frozen task network does the job."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍：4 个名额怎么分", "A small worked example: sharing 4 places"],
      body: () => L(
        "<p>这是我们自己的示意，数字不出自论文。来源 1 三个方向的分数是 9、6、4，来源 2 是 3、1、0.5。一个方向能保留多少信息，用分数的平方衡量，全部加起来是 143.25。</p>",
        "<p>This is our own illustration; the numbers are not from the paper. Source 1 has directions with scores 9, 6 and 4; source 2 has 3, 1 and 0.5. The squared score measures how much a direction keeps, and all of them add up to 143.25.</p>") +
        table([L("总名额 m", "Places m"), L("按分数取（来源 1 : 来源 2）", "By score (source 1 : source 2)"), L("保留", "Kept"), L("平均分", "Equal split"), L("保留", "Kept")], [
          ["2", "9, 6 (2 : 0)", "117 / 143.25 = 81.7%", "9 | 3 (1 : 1)", "90 / 143.25 = 62.8%"],
          ["4", "9, 6, 4 | 3 (3 : 1)", "142 / 143.25 = 99.1%", "9, 6 | 3, 1 (2 : 2)", "127 / 143.25 = 88.7%"],
        ], { prose: true }) +
        L("<p>名额从 2 加到 4，前 2 个不变，只是再添 2 个，所以不需要另一个模型。注意：这个算法假设两个来源的特征互不相关；如果它们重复，就可能把同样的内容发两遍。</p>",
          "<p>Going from 2 places to 4 keeps the first two and adds two more, so no second model is needed. Note that this assumes the two sources' features are uncorrelated; if they overlap, the same content may be sent twice.</p>"),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => L(
        `<p><b>两级编码。</b>每个来源有自己的编码网络（卷积层、残差块和 3 个全连接层），输出一个固定长度的向量 Z。接着是线性的 DPCA（分布式主成分分析）：减去均值，乘一个矩阵，只留下入选的几个数。接收方乘回转置矩阵、加回均值，再由一个联合解码网络还原各来源的输入，最后交给任务网络。</p>
        <p><b>训练时随机改变带宽。</b>每一批数据都随机选一个 m，只保留前 m 个方向再往下算。这样网络学会把重要的内容集中到少数方向上。任务网络事先训练好，全程不变。</p>`,
        `<p><b>Two encoding stages.</b> Each source has its own network (convolutions, residual blocks and 3 fully connected layers) that outputs a vector Z of fixed length. Then comes the linear DPCA (distributed principal component analysis): subtract the mean, multiply by a matrix, keep only the chosen numbers. The receiver multiplies by the transposed matrix, adds the mean back, and one joint decoder network rebuilds every source's input for the task network.</p>
        <p><b>Random bandwidth in training.</b> For every batch a random m is drawn and only the top m directions are passed on. The networks learn to gather what matters into few directions. The task network is trained beforehand and stays frozen.</p>`) +
        formula(L("训练目标", "Training objective"), "L = λ<sub>task</sub> · ‖Ŷ − Y‖² + λ<sub>rec</sub> · Σ<sub>k</sub> ‖X̂<sub>k</sub> − X<sub>k</sub>‖²") +
        L(
          `<ul><li><b>Y、Ŷ</b>：任务网络读原始输入和读还原输入时的输出。</li><li><b>X<sub>k</sub>、X̂<sub>k</sub></b>：第 k 个来源的原始输入和还原输入。</li><li><b>λ<sub>task</sub>、λ<sub>rec</sub></b>：两项的权重。论文主要用 λ<sub>rec</sub> = 0，只管任务，不管图像像不像。</li></ul>
          <p><b>有保证的部分。</b>论文只对最简单的线性还原情形给出上界：DPCA 不会比“所有来源放在一起做 PCA”更好，来源之间的相关越小，差距越接近 0。这个推导用了一阶近似，要求相关部分较小。对完整的神经网络没有这样的保证。</p>`,
          `<ul><li><b>Y, Ŷ</b>: the task network's output on the original and on the rebuilt inputs.</li><li><b>X<sub>k</sub>, X̂<sub>k</sub></b>: the original and rebuilt input of source k.</li><li><b>λ<sub>task</sub>, λ<sub>rec</sub></b>: the weights. The paper mainly uses λ<sub>rec</sub> = 0: only the task counts, not whether the pictures look right.</li></ul>
          <p><b>What is proved.</b> Only the simplest linear reconstruction case has a bound: DPCA is never better than PCA on all sources together, and the gap approaches 0 as the correlation between sources shrinks. The derivation uses a first-order approximation and needs the correlated part to be small. The full neural system has no such guarantee.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        "<p>三个实验，主要都是两个来源。基线 DAE 也是各自编码、联合解码，但带宽平均分，而且每种带宽要一个单独的模型。</p>",
        "<p>Three experiments, mainly with two sources. The baseline, DAE, also encodes apart and decodes jointly, but splits the bandwidth equally and needs a separate model for each bandwidth.</p>") +
        table([L("任务", "Task"), L("两个来源", "The two sources"), L("比 DAE 高多少", "Gain over DAE"), L("重复次数", "Random seeds")], [
          [L("CIFAR-10 去噪", "CIFAR-10 denoising"), L("同一张图，噪声一弱一强", "one image, weak and strong noise"), L("PSNR +1.2 dB（m = 64）", "PSNR +1.2 dB (m = 64)"), "4"],
          [L("机械臂抓取（模拟）", "Robot arm (simulated)"), L("手臂相机和侧面相机", "arm camera and side camera"), L("成功率 +9%（m = 24）", "success rate +9% (m = 24)"), "5"],
          [L("卫星图找飞机", "Aircraft in satellite images"), L("同一图块的上下两部分，有重叠", "upper and lower part of a tile, overlapping"), L("mAP50 最多 +14%", "mAP50 up to +14%"), "2"],
        ], { prose: true }) +
        L(
          "<p>只按还原图像训练的版本，在找飞机的例子里什么也没检测到，尽管人眼看它还原的图更清楚。面向任务的版本正好相反：人看不懂，检测网络却能用。</p><p>一个模型的代价：找飞机时 NDPCA 占 33.0 MB；DAE 每个模型 22.5 MB，四种带宽就要四个。</p><p><b>这些数字不能说明：</b>比特数上的收益，因为 m 是特征的个数，论文没有做量化和熵编码的比较。作者也说明，由于问题设定新，没有与已有方法直接比较，主要是与自己的变体对比。</p>",
          "<p>The version trained only to restore pictures detected nothing in the paper's aircraft example, although its pictures look clearer to people. The task-trained version is the reverse: unreadable to people, usable by the detector.</p><p>The cost of one model: for aircraft, NDPCA takes 33.0 MB, while each DAE model takes 22.5 MB and four bandwidths need four of them.</p><p><b>What the numbers do not show:</b> savings in bits, because m counts features and the paper does not compare quantized, entropy-coded sizes. The authors also say that, the setting being new, they do not compare with existing methods directly and mainly compare variants of their own.</p>"),
    },
  ],
  tradeoff: [
    "作者列出的局限：测试数据与训练数据差别大时性能会下降；训练批次太小时，奇异值分解不稳定；任务网络一换，性能预计会明显下降。我们的理解：分配比例是在训练数据上定好的，每张图都一样，不会因为这一次哪个传感器被挡住而改变。",
    "Limits listed by the authors: performance drops when test data differ from training data; the singular value decomposition is unstable with small batches; and changing the task network is expected to hurt a lot. Our reading: the split is fixed from the training data and is the same for every input. It does not change when a sensor happens to be blocked this time.",
  ],
  legacy: () => [
    `它把“按任务分配带宽”放进了各自编码的场景。在车与车的协作里，<a class="text-link" href="#method/where2comm-2022">Where2comm</a> 用另一种办法省带宽：每一次都按画面内容决定发哪些位置。可学习的 Gray–Wyner 网络（ICLR 2026）则研究同一数据供多个任务使用时，怎样把共同的信息和各任务专用的信息分开。`,
    `It brought “spend by task” to the coded-apart setting. Among cooperating vehicles, <a class="text-link" href="#method/where2comm-2022">Where2comm</a> saves bandwidth another way: each time, the content of the scene decides which places are sent. A learnable Gray–Wyner network (ICLR 2026) studies the case of several tasks, separating the information they share from what each needs alone.`,
  ],
  modules: ["fusion", "learned"],
});

defineEntry("where2comm-2022", {
  short: ["Where2comm 选位置", "Where2comm"],
  parentNotes: {
    v2vnet: [
      "同样是各车交换特征图、由接收方合并。V2VNet 发送整张特征图；这里只发有把握、有用的位置，并把平均换成逐位置的注意力。",
      "Vehicles again exchange feature maps and the receiver merges them. V2VNet sends the whole map; here only confident, useful places are sent, and the average is replaced by attention at each place.",
    ],
  },
  tldr: [
    "几辆车或几架无人机互相分享看到的东西，就能发现被挡住的物体，但带宽很有限。以前的方法把整张特征图都发出去，其中大部分是空路面。Where2comm（NeurIPS 2022）让每一方先画一张“信心图”，标出哪里很可能有物体，只发这些位置的特征；同时告诉别人自己哪里没把握，请对方多发那里。一个模型就能适应不同带宽。在 OPV2V 模拟数据上，它用不到十万分之一的通信量，按较宽松的标准（AP@0.50）仍略高于 V2X-ViT。局限是比较时都没有再做压缩，数据多为模拟；如果发送方自己漏看了某个物体，这个位置就可能不会被发出去。",
    "Vehicles or drones that share what they see can find hidden objects, but bandwidth is scarce. Earlier methods sent the whole feature map, most of it empty road. In Where2comm (NeurIPS 2022) each agent first draws a confidence map of where objects are likely, and sends features for those places only. It also tells the others where it is unsure, asking for more there. One model adapts to different bandwidths. On the simulated OPV2V data it uses less than one hundred-thousandth of the communication and is still slightly ahead of V2X-ViT by the looser measure (AP@0.50). The limits: no method in the comparison was compressed further, most data are simulated, and if the sender itself misses an object, that place may never be sent.",
  ],
  hook: [
    "先判断哪些位置值得说，再只发那些位置的特征。",
    "Decide first which places are worth mentioning, then send features for those only.",
  ],
  problem: [
    "协作感知的方法虽然压缩了特征，却默认每个位置同样重要，整张图都发。可是要找的物体只占很小一部分，其余是背景。",
    "Cooperative perception already compressed features, but treated every place as equally important and sent the whole map. The objects to be found cover only a small part of it; the rest is background.",
  ],
  idea: [
    "检测网络本来就会给每个位置打分，说明那里有物体的把握有多大。把这个分数<b>当作发送的优先级</b>：我有把握、而你没把握的地方，最值得我发给你。",
    "A detection network already scores every place by how sure it is that an object is there. Use that score <b>as the priority for sending</b>: the places most worth sending are those where I am sure and you are not.",
  ],
  figure: () => {
    const cell = (x, y, on) => '<rect class="fig-box ' + (on ? "fig-box-accent" : "fig-box-muted") + '" x="' + x + '" y="' + y + '" width="22" height="22" rx="2"/>';
    const grid = (x, y, chosen) => [0, 1, 2].map(r => [0, 1, 2, 3].map(c => cell(x + c * 24, y + r * 24, chosen.includes(r * 4 + c))).join("")).join("");
    return figSvg(560, 190,
      grid(20, 40, [1, 6, 7]) + fig.text(67, 28, L("我有把握的位置", "where I am sure"), "fig-small") +
      fig.text(135, 80, "×", "fig-strong") +
      grid(152, 40, [2, 5, 6, 8, 9]) + fig.text(199, 28, L("你没把握的位置", "where you are unsure"), "fig-small") +
      fig.arrow(254, 76, 288, 76) + grid(294, 40, [6]) + fig.text(341, 28, L("只发这里", "send only this"), "fig-small") +
      fig.arrow(396, 76, 430, 76) + fig.box(434, 54, 116, 44, L("注意力合并", "attention merge"), "fig-box-blue") +
      fig.text(280, 160, L("俯视图被分成小格，每格有一组特征", "The bird's-eye view is a grid with features in each cell"), "fig-small fig-muted-text"),
      L("只发送有用的位置", "Sending only useful places"));
  },
  caption: [
    "示意图。实际的把握是 0 到 1 之间的数，两张图逐格相乘，取最大的几格。第一轮还没有收到对方的请求，只按自己的信心挑。",
    "A sketch. Real confidence is a number from 0 to 1; the two maps are multiplied cell by cell and the largest are kept. In the first round no request has arrived yet, so only the sender's own confidence is used.",
  ],
  how: [
    ["每一方把传感器数据变成俯视的特征图，坐标系相同。", "Each agent turns its sensor data into a bird's-eye feature map in shared coordinates."],
    ["用检测网络给每个位置打分，得到信心图；用 1 减去它，就是请求图。", "The detection network scores each place, giving a confidence map; 1 minus it is the request map."],
    ["第一轮按自己的信心挑位置，广播特征和请求图。", "In round one, pick places by own confidence and broadcast features plus the request map."],
    ["之后的轮次用“我的信心 × 你的请求”挑位置；没有可发的就不联系。", "In later rounds, pick by “my confidence × your request”; if nothing is selected, do not connect."],
    ["接收方在每个位置用注意力合并收到的特征，再输出检测结果。", "The receiver merges the features at each place with attention and outputs detections."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍：只能发一格", "A small worked example: room for one cell"],
      body: () => L(
        "<p>这是我们自己的示意，数字不出自论文。地面分成 6 格，这一轮只能发 1 格。</p>",
        "<p>This is our own illustration; the numbers are not from the paper. The ground has 6 cells and there is room to send 1.</p>") +
        table([L("格子", "Cell"), "1", "2", "3", "4", "5", "6"], [
          [L("发送方的信心", "Sender's confidence"), "0.90", "0.10", "0.05", "0.80", "0.20", "0.10"],
          [L("接收方的信心", "Receiver's confidence"), "0.95", "0.30", "0.10", "0.20", "0.10", "0.90"],
          [L("接收方的请求（1 − 信心）", "Receiver's request (1 − confidence)"), "0.05", "0.70", "0.90", "0.80", "0.90", "0.10"],
          [L("信心 × 请求", "Confidence × request"), "0.045", "0.070", "0.045", "<b>0.640</b>", "0.180", "0.010"],
        ]) +
        L("<p>只看自己的信心，会发第 1 格，可是接收方早就看清了那里。乘上请求以后选中第 4 格：发送方看得清，接收方看不清。如果每格有 64 个 4 字节的数，发 1 格是 256 字节，发 6 格是 1536 字节。</p>",
          "<p>By its own confidence alone the sender would send cell 1, which the receiver already sees well. Multiplying by the request picks cell 4: clear to the sender, unclear to the receiver. If each cell holds 64 numbers of 4 bytes, one cell is 256 bytes and all six are 1,536.</p>"),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => L(
        `<p><b>编码网络</b>输出 H×W×D 的俯视特征图：H、W 是格子数，D 是每格的通道数。输入可以是相机图像或激光点云。</p>
        <p><b>信心图</b>由检测头产生，和最后的检测共用参数，每格一个 0 到 1 的数。选位置时按分数从高到低取，取到带宽用完为止；也可以先用高斯滤波把分数抹平一点，减少孤立的误选。</p>
        <p><b>合并网络</b>在每一格单独做多头注意力，权重还参考各方的信心，以及该格离传感器有多远。输出再经过一个前馈网络，进入下一轮或检测头。</p>`,
        `<p><b>The encoder</b> outputs a bird's-eye feature map of H×W×D: H and W count the cells and D the channels per cell. The input can be camera images or lidar points.</p>
        <p><b>The confidence map</b> comes from the detection head and shares its weights with the final detector, one number from 0 to 1 per cell. Cells are taken from the highest score down until the bandwidth is used up; a Gaussian filter can smooth the scores first to avoid stray picks.</p>
        <p><b>The merging network</b> runs multi-head attention separately in each cell, with weights that also consider each agent's confidence and the cell's distance from the sensor. A feed-forward network follows, leading to the next round or the detection head.</p>`) +
        formula(L("训练目标", "Training objective"), "L = Σ<sub>k=0…K</sub> Σ<sub>i</sub> L<sub>det</sub>( Ô<sub>i</sub><sup>(k)</sup>, O<sub>i</sub> )") +
        L(
          `<ul><li><b>i</b>：第几个参与者；<b>k</b>：第几轮通信，k = 0 是还没有通信。</li><li><b>Ô<sub>i</sub><sup>(k)</sup></b>：第 k 轮后的检测结果；<b>O<sub>i</sub></b>：真实的物体。</li><li><b>L<sub>det</sub></b>：检测的误差。</li></ul>
          <p>带宽不出现在公式里。训练时先逐步增加带宽和轮数，再随机抽取，所以一个模型能在各种带宽下使用。</p>`,
          `<ul><li><b>i</b> is the agent; <b>k</b> is the communication round, with k = 0 before any exchange.</li><li><b>Ô<sub>i</sub><sup>(k)</sup></b>: detections after round k; <b>O<sub>i</sub></b>: the true objects.</li><li><b>L<sub>det</sub></b>: the detection error.</li></ul>
          <p>Bandwidth does not appear in the formula. Training first raises bandwidth and rounds step by step, then draws them at random, so that one model works across bandwidths.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        "<p>论文用了四个数据集，这里列两个：OPV2V（模拟，相机）和 DAIR-V2X（真实道路，激光雷达）。AP 是检测的平均精度，越高越好；@0.50 要求检测框与真实框的重叠部分至少占两者合起来的一半，@0.70 更严。论文用字节数的 log₂ 表示通信量，我们换算成了约数。</p>",
        "<p>The paper uses four datasets; two are shown: OPV2V (simulated, cameras) and DAIR-V2X (real roads, lidar). AP is average detection precision, higher is better; @0.50 asks that the overlap of the detected and true boxes be at least half of their combined area, @0.70 is stricter. The paper gives communication as log₂ of bytes; we converted it to approximate sizes.</p>") +
        table([L("数据", "Data"), L("方法", "Method"), L("通信量", "Sent"), "AP@0.50", "AP@0.70"], [
          ["OPV2V", L("不协作", "no cooperation"), "0", "22.65", "9.09"],
          ["OPV2V", "V2X-ViT", "2^22.28 ≈ 5.1 MB", "39.82", "16.43"],
          ["OPV2V", L("Where2comm，最省", "Where2comm, smallest"), L("2^5.67 ≈ 51 字节", "2^5.67 ≈ 51 bytes"), "40.11", "15.36"],
          ["OPV2V", L("Where2comm，最多", "Where2comm, largest"), "2^22.71 ≈ 6.9 MB", "47.14", "19.07"],
          ["DAIR-V2X", L("不协作", "no cooperation"), "0", "50.03", "43.57"],
          ["DAIR-V2X", "V2VNet", "2^24.21 ≈ 19 MB", "56.01", "42.25"],
          ["DAIR-V2X", "Where2comm", "2^17.53 ≈ 190 KB", "55.84", "42.44"],
          ["DAIR-V2X", "Where2comm", "2^20.56 ≈ 1.5 MB", "63.54", "48.78"],
        ], { prose: true }) +
        L(
          "<p>“超过十万倍”来自 OPV2V 的第 2、3 行，按 AP@0.50 成立；按更严的 AP@0.70，V2X-ViT 反而高一点。在真实道路数据上，精度相近时大约省 100 倍。论文还显示，定位误差越大，协作的效果越差，但在无人机数据上，它在测试的误差范围内一直好于不协作。</p><p><b>这些数字不能说明：</b>实际发送的文件大小。通信量按“选中的格数 × 通道数 × 4 字节”计算，各方法都没有再压缩；公式里也没有计入格子的位置和请求图。</p>",
          "<p>“More than 100,000 times” comes from the second and third OPV2V rows and holds for AP@0.50; by the stricter AP@0.70, V2X-ViT is slightly ahead. On the real-road data the saving at similar precision is about 100 times. The paper also shows cooperation working less well as position errors grow, though on the drone data it stayed better than no cooperation over the errors tested.</p><p><b>What the numbers do not show:</b> the size of a real transmission. Communication is counted as chosen cells × channels × 4 bytes, and no method was compressed further. The formula also leaves out the cells' positions and the request map.</p>"),
    },
  ],
  tradeoff: [
    "论文说明：目前只选位置，还没有选时间；延迟和不同步只作了讨论，没有解决。我们的理解：信心来自发送方自己的检测。它没认出来的物体分数低，可能不会被发送，接收方也就不知道漏了什么。各方还要能对齐到同一坐标系。",
    "Stated by the paper: it chooses places but not yet times, and delay and lack of synchronization are discussed, not solved. Our reading: confidence comes from the sender's own detector. An object it fails to recognize scores low and may not be sent, and the receiver will not know what was left out. The agents must also be aligned in shared coordinates.",
  ],
  legacy: () => [
    `后来的工作接着压缩被选中的内容：CodeFilling（CVPR 2024）改发码本里的编号，并避免几方重复发送同样的信息。V2X-DSC（2026 年预印本，尚未同行评审）又回到 <a class="text-link" href="#method/wyner-ziv">Wyner–Ziv</a> 的想法：接收方自己的特征与对方很像，所以解码时拿它作参考，论文报告每条链路只需约 10 到 27 KB。`,
    `Later work compresses what has been selected. CodeFilling (CVPR 2024) sends index numbers from a codebook and avoids several agents sending the same information. V2X-DSC (2026 preprint, not peer reviewed) returns to the <a class="text-link" href="#method/wyner-ziv">Wyner–Ziv</a> idea: the receiver's own features resemble the sender's, so they serve as a reference in decoding, and the paper reports about 10 to 27 KB per link.`,
  ],
  modules: ["fusion", "learned"],
});

defineEntry("latent-ops-2025", {
  short: ["与像素等价的操作", "Pixel-true latents"],
  parentNotes: {
    vae: [
      "它操作的 latent 来自一个训练好的 VAE（Flux 的自编码器）。编码器和解码器都固定不变，只训练 latent 上的小网络。",
      "The latents come from a trained VAE (the autoencoder of Flux). Its encoder and decoder stay frozen; only a small network acting on the latents is trained.",
    ],
  },
  tldr: [
    "很多图像生成系统不直接处理像素，而是处理压缩后的 latent。要把两张图按遮罩拼起来，常见做法是把 latent 也按遮罩加权平均。这篇论文（CVPR 2026）指出这样不对：解码网络不是线性的，而且一个 latent 会影响很大一片像素，结果是接缝处出现光晕，连远处的颜色也会变。作者提出一个明确的标准：在 latent 上操作再解码，应当等于先解码再在像素上操作。他们为此训练了一个 770 万参数的小网络 DecFormer，在 1024 像素的图上，软边遮罩的 PSNR 从 32.9 升到 41.3 dB。局限是只在一种自编码器上验证，等价也只是近似，没有误差保证。",
    "Many image generators work on compressed latents instead of pixels. To join two pictures along a mask, the usual trick is to average their latents with the same mask. This paper (CVPR 2026) shows why that is wrong: the decoder is not linear, and one latent affects a large area of pixels, so halos appear at the seam and colors shift even far away. The authors set a clear standard: operating on latents and then decoding should equal decoding first and operating on pixels. They train a small network of 7.7 million parameters, DecFormer, to meet it. On 1024-pixel images with soft masks, PSNR rises from 32.9 to 41.3 dB. The limits: it was tested on one autoencoder only, and the match is approximate, with no error guarantee.",
  ],
  hook: [
    "在 latent 上做的操作，解码后应当和直接在像素上做一样；直接平均 latent 做不到。",
    "An operation on latents should decode to the same result as doing it on pixels; plain averaging of latents does not.",
  ],
  problem: [
    "编辑图像时，常要保留一部分、替换另一部分。在 latent 上直接按遮罩混合很省事，但遮罩要先缩小到 1/8，细节丢了；混合出来的 latent 也往往不对应任何正确的图。每一步都解码、拼好再编码，又太费计算，还会积累误差。",
    "Editing often keeps one part of a picture and replaces another. Blending latents with the mask is convenient, but the mask must first shrink to 1/8 size and loses detail, and the blended latents often match no correct picture. Decoding, joining and encoding again at each step is expensive, and errors build up.",
  ],
  idea: [
    "先定标准，再让网络去学。标准是<b>解码(在 latent 上操作) = 在像素上操作(解码)</b>。正确答案很容易得到：在像素上拼好，再编码一次。网络预测两样东西：每个通道各自的混合比例，以及一个<b>修正量</b>，用来补上任何混合比例都达不到的部分。",
    "Fix the standard first, then let a network learn it: <b>decode(operate on latents) = operate on pixels(decode)</b>. The right answer is easy to make: join the pixels, then encode once. The network predicts two things: a blending weight for each channel, and a <b>correction</b> for whatever no blending weight can reach.",
  ],
  figure: () => figSvg(560, 200,
    fig.box(10, 78, 92, 44, L("两份 latent", "two latents"), "fig-box-blue") +
    fig.arrow(105, 90, 146, 52) + fig.box(150, 28, 118, 42, L("latent 上操作", "act on latents"), "fig-box-accent") + fig.arrow(271, 49, 318, 49) + fig.box(322, 28, 84, 42, L("解码", "decode")) + fig.arrow(409, 49, 450, 78) +
    fig.arrow(105, 110, 146, 148) + fig.box(150, 130, 118, 42, L("解码", "decode")) + fig.arrow(271, 151, 318, 151) + fig.box(322, 130, 84, 42, L("像素操作", "on pixels"), "fig-box-muted") + fig.arrow(409, 151, 450, 122) +
    fig.box(454, 78, 96, 44, L("应当相同", "should match")),
    L("两条路线应当得到同一张图", "Two routes should give the same picture")),
  caption: [
    "上面的路线省去了对两张图分别解码；论文训练的就是其中的彩色小网络。",
    "The upper route avoids decoding both pictures; the colored box is the small network the paper trains.",
  ],
  how: [
    ["取两张图和一个遮罩，在像素上拼好，得到标准答案。", "Take two pictures and a mask, and join them in pixels to get the right answer."],
    ["用固定的编码器把两张图和标准答案都变成 latent。", "Encode both pictures and the answer into latents with the frozen encoder."],
    ["小网络读两份 latent 和遮罩，输出混合比例 α 与修正量 s。", "The small network reads both latents and the mask, and outputs weights α and a correction s."],
    ["让结果的 latent 和解码后的图都接近标准答案，遮罩边缘附近的误差算得更重。", "Train so that both the latents and the decoded picture match the answer, weighting errors near the mask edge more."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍：为什么不能直接平均", "A small worked example: why averaging fails"],
      body: () => L(
        "<p>这是我们自己的示意，数字不出自论文。假设解码器只是把 latent 平方：像素 = z²。两张图的 latent 是 1 和 3，像素就是 1 和 9。各取一半，像素上的正确答案是 5。</p>",
        "<p>This is our own illustration; the numbers are not from the paper. Suppose the decoder merely squares the latent: pixel = z². The two pictures have latents 1 and 3, so pixels 1 and 9. Taking half of each, the right pixel is 5.</p>") +
        table([L("做法", "Method"), "latent", L("解码后", "Decoded")], [
          [L("直接平均", "Plain average"), "(1 + 3) / 2 = 2", L("4，偏暗", "4, too dark")],
          [L("改用比例 α = 0.618", "Weight α = 0.618"), "0.382 × 1 + 0.618 × 3 ≈ 2.236", "≈ 5"],
        ]) +
        L("<p>这里换一个比例就够了。可是真实的解码器会把许多通道混在一起。假如另一个通道在两张图里都是 2，而正确答案需要 2.3，那么怎么混合都只能得到 2，必须再加上修正量 s = 0.3。论文统计，超过一半的 latent 数值要用 0 到 1 以外的比例才能得到正确结果，也就是说，普通的混合达不到。</p>",
          "<p>Here a different weight is enough. A real decoder, though, mixes many channels together. Suppose another channel is 2 in both pictures while the right answer needs 2.3. Any blend gives 2, so a correction s = 0.3 must be added. The paper finds that more than half of the latent values would need a weight outside 0 to 1 to come out right, which means ordinary blending cannot reach them.</p>"),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => formula(L("网络的输出", "The network's output"), "ẑ = (1 − α) · z<sub>A</sub> + α · z<sub>B</sub> + s") +
        L(
          `<ul><li><b>z<sub>A</sub>、z<sub>B</sub></b>：两张图的 latent，长宽是图像的 1/8。</li><li><b>α</b>：每个位置、每个通道各有一个，限制在 0 到 1 之间。</li><li><b>s</b>：修正量，形状与 latent 相同。</li></ul>
          <p>DecFormer 是一个小型 Transformer，约 770 万参数。前几个模块把 latent 分成大块，先看整体；最后的模块逐个位置处理，并用注意力读取遮罩的细节。遮罩由一个单独的小卷积网络按原分辨率读入，每个遮罩只算一次。</p>`,
          `<ul><li><b>z<sub>A</sub>, z<sub>B</sub></b>: the latents of the two pictures, at 1/8 of their width and height.</li><li><b>α</b>: one weight per place and channel, kept between 0 and 1.</li><li><b>s</b>: the correction, the same shape as the latents.</li></ul>
          <p>DecFormer is a small Transformer with about 7.7 million parameters. Its first blocks cut the latents into large patches to see the whole; its last blocks work place by place and use attention to read the mask's detail. A separate small convolutional network reads the mask at full resolution, once per mask.</p>`) +
        formula(L("训练目标", "Training objective"), "L = λ<sub>E</sub> · ‖ẑ − z<sub>T</sub>‖² + LPIPS(x̂, x<sub>T</sub>) + λ<sub>H</sub> · HaloL1(x̂, x<sub>T</sub>)") +
        L(
          `<ul><li><b>z<sub>T</sub></b>：在像素上拼好、再编码得到的 latent；<b>x<sub>T</sub></b>：它解码后的图；<b>x̂</b>：ẑ 解码后的图。</li><li><b>LPIPS</b>：用神经网络衡量两张图看起来有多不同。</li><li><b>HaloL1</b>：绝对误差，遮罩边缘附近权重更大。</li><li><b>λ<sub>E</sub>、λ<sub>H</sub></b>：各项的权重。</li></ul>
          <p>目标图也经过一次编码和解码，这样自编码器本身的误差两边都有，不会算到小网络头上。训练分阶段：先只学 α，稳定后再放开 s。</p>`,
          `<ul><li><b>z<sub>T</sub></b>: latents of the picture joined in pixels and then encoded; <b>x<sub>T</sub></b>: that decoded; <b>x̂</b>: ẑ decoded.</li><li><b>LPIPS</b>: a neural measure of how different two pictures look.</li><li><b>HaloL1</b>: absolute error, weighted more near the mask edge.</li><li><b>λ<sub>E</sub>, λ<sub>H</sub></b>: weights of the terms.</li></ul>
          <p>The target picture also goes through encoding and decoding, so the autoencoder's own errors appear on both sides and are not blamed on the small network. Training is staged: α alone first, then s once α has settled.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        "<p>拼接测试用 COCO 2017 的图片和 Compositions-1k 的遮罩，1024 像素，每种 50 个样本。对照是常用的“缩小遮罩、加权平均”。表中是 PSNR，越高越好。</p>",
        "<p>The joining test uses COCO 2017 images and Compositions-1k masks at 1024 pixels, 50 samples each. The baseline is the common method: shrink the mask and average. The table shows PSNR; higher is better.</p>") +
        table([L("遮罩", "Mask"), L("直接加权平均", "Plain weighted average"), "DecFormer"], [
          [L("软边", "Soft edges"), "32.9 dB", "41.3 dB"],
          [L("只有 0 和 1", "0 or 1 only"), "28.4 dB", "35.7 dB"],
          [L("原始遮罩", "Original masks"), "31.1 dB", "38.6 dB"],
          [L("细线", "Thin lines"), "27.3 dB", "34.7 dB"],
        ]) +
        L(
          "<p>同样的办法也用来学一种调色（伽马、对比度、亮度）：1024 张图上，PSNR 从 18.16 升到 27.28 dB。去掉修正量 s、同时不再限制 α 范围的版本，各项指标都变差。</p><p>计算开销：用在 FLUX.1 的 28 步生成里，论文报告约增加 3.5%。放进局部重画任务后，各项指标都比直接平均好；但即使再加上微调，PSNR 也只有 14.23 dB，低于专门的模型 FLUX.1-Fill（16.75 dB）；衡量观感的 LPIPS 和 FID 则与它相当。</p><p><b>这些数字不能说明：</b>其他自编码器会怎样，也没有涉及文件大小：论文处理的是生成模型里的 latent，没有量化和熵编码。以上是 arXiv 第 1 版的数字。</p>",
          "<p>The same recipe also learned a color adjustment (gamma, contrast, brightness): over 1,024 images PSNR rose from 18.16 to 27.28 dB. A version without the correction s, and with α no longer limited to 0–1, got worse on every measure.</p><p>Cost: in a 28-step FLUX.1 generation the paper reports about 3.5% more computation. In inpainting (redrawing part of a picture), it beats plain averaging on every measure. Even with extra fine-tuning, though, its PSNR is 14.23 dB, below the dedicated model FLUX.1-Fill at 16.75 dB; on LPIPS and FID, which measure how pictures look, the two are comparable.</p><p><b>What the numbers do not show:</b> how other autoencoders behave, or anything about file size. The paper works on latents inside a generator, without quantization or entropy coding. These figures are from arXiv version 1.</p>"),
    },
  ],
  tradeoff: [
    "作者说明：它只负责拼接，不负责想象缺失的内容；还需要在更多自编码器上验证。我们的理解：小网络是针对一个编码器、一种操作训练的，换一个就要重新训练；它靠训练接近等价，没有对单个像素的保证。",
    "Stated by the authors: it handles joining, not inventing missing content, and needs validation on more autoencoders. Our reading: the small network is trained for one codec and one operation, so changing either means training again. It approaches equality through training and guarantees nothing about any single pixel.",
  ],
  legacy: () => [
    `它与<a class="text-link" href="#method/latent-inference">直接在 latent 上推理</a>互补：那里网络读 latent，给出类别；这里网络读 latent，给出新的 latent。另一条路是改造自编码器本身，让简单的操作直接成立，例如 2025 年有工作把音频自编码器训练得接近线性。2026 年的“Latent-Frequency Validity”（预印本，尚未同行评审）为视频 latent 学习频率调整。`,
    `It complements <a class="text-link" href="#method/latent-inference">inference on latents</a>: there a network reads latents and returns a class; here it reads latents and returns new latents. The other route is to change the autoencoder so that simple operations work directly, as in a 2025 audio autoencoder trained to be nearly linear. “Latent-Frequency Validity” (2026 preprint, not peer reviewed) learns frequency adjustments for video latents.`,
  ],
  modules: ["fusion", "learned"],
});
})();
