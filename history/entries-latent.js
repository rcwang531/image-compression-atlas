"use strict";

/* Learned compression: hidden variables / side information (hyperprior, bits-back)
   and learned reversible transforms (integer discrete flows, iWave++). */

defineTerms({
  "bits-back-coding": {
    zh: ["bits-back 编码", "用已有的比特“抽签”选出潜变量，解码时再把这些比特原样还回来。潜变量的实际开销因此减去了抽签用掉的那部分。"],
    en: ["Bits-back coding", "Choose the latent variable by “drawing lots” with bits that are already there, and hand those bits back at decoding time. The real cost of the latent variable drops by the bits used for the draw.", "bits-back coding"],
  },
  "coupling-layer": {
    zh: ["耦合层", "把数据分成两半：一半原样通过，另一半根据前一半算出的量做修改。因为前一半没变，逆过程总能重算同一个量把修改撤销。"],
    en: ["Coupling layer", "Split the data in two halves: one passes through unchanged, the other is modified by an amount computed from the first. Because the first half is untouched, the inverse can always recompute that amount and undo the change.", "coupling layer"],
  },
});

defineEntry("hyperprior", {
  short: ["超先验", "Hyperprior"],
  parentNotes: {
    "balle-2017": ["沿用 Ballé 等 2017 年的整套做法：分析与合成变换、训练时用均匀噪声代替取整、按“码率 + λ × 失真”端到端训练。新增的是那条传尺度的边码流，它让概率模型能随图像的每个位置变化。", "It keeps the whole recipe of Ballé et al. (2017): analysis and synthesis transforms, uniform noise in place of rounding during training, and end-to-end training on rate + λ × distortion. What it adds is the side stream of scales, which lets the probability model change from place to place in each image."],
    jpeg: ["沿用 JPEG 的“变换 → 量化 → 熵编码”三段式，只是变换和概率模型都换成了训练出来的神经网络。", "It keeps JPEG's transform → quantize → entropy-code pipeline, but the transform and the probability model are both trained neural networks."],
    vae: [`整套方法写成一个 VAE：分析变换是编码网络，合成变换是解码网络，训练目标就是一个 −ELBO（码率加失真）。`, `The whole method is written as a VAE: the analysis transform is the encoder network, the synthesis transform the decoder network, and the training objective is a −ELBO (rate plus distortion).`],
    arithmetic: ["算术编码（论文用的是一个简单的非自适应二进制算术编码器）能按任意小数概率编码，所以网络给出的每个位置不同的概率可以直接用上。", "Arithmetic coding (the paper uses a simple non-adaptive binary arithmetic coder) can code with any fractional probability, so the per-position probabilities the network produces can be used directly."],
  },
  hook: [
    "先花几个比特告诉解码器“哪里平坦、哪里复杂”，主数据就能用更准的概率来编码。",
    "Spend a few bits telling the decoder where the image is flat and where it is busy, so the main data can be coded with sharper probabilities.",
  ],
  problem: () => [
    `Ballé 等人 2017 年的学习型编码器把图像变成${term("latent", "潜变量")}再量化编码，但给潜变量用的是一个<b>固定的</b>${term("probability-model")}：所有图、所有位置共用同一组分布。可同一张图里，天空处的潜变量几乎全是 0，草地处却忽大忽小。用一个“平均宽度”的分布去编码两者，平坦处浪费比特，复杂处也编得不准。`,
    `Ballé et al.'s 2017 learned codec turned the image into ${term("latent", "latents")}, quantized them, and coded them, but with one <b>fixed</b> ${term("probability-model")}: the same distributions for every image and every position. Yet within one image, latents over the sky are almost all 0, while latents over grass swing widely. A single distribution of “average width” wastes bits on the flat parts and fits the busy parts badly.`,
  ],
  idea: () => [
    `把“这里有多复杂”本身当作要传的信息。再训练一个小网络，从潜变量 y 中提炼出一张很小的摘要 z，作为${term("side-information")}先传过去；解码器由 z 算出每个位置的尺度 σ（分布有多宽）。<b>花少量比特传“地图”，换来每个位置都量身定做的概率。</b>经典编码器也常给每块附带少量参数（如模式、步长），这里的“参数”则也是学出来的。名字里的“超”是指：z 是“关于先验分布的先验”。`,
    `Treat “how busy is this area” as information worth sending. A second small network distills the latents y into a tiny summary z, sent first as ${term("side-information")}; from z the decoder computes a scale σ (how wide the distribution is) for every position. <b>A few bits for the “map” buy a tailor-made probability at every position.</b> Classical coders also attach a few parameters to each block (a mode, a step size); here even those parameters are learned. “Hyper” means z is a prior on the parameters of the prior.`,
  ],
  figure: () => {
    const sky = [0, 0, 1, 0], grass = [5, -3, 4, -6];
    const cell = (x, y, v, cls) => fig.box(x, y, 26, 20, v, cls + " fig-mono");
    return figSvg(640, 262,
      fig.box(8, 24, 64, 42, L("图像 x", "image x")) +
      fig.arrow(72, 45, 92, 45) +
      fig.box(94, 24, 84, 42, L("编码网络", "encoder"), "fig-box-dark") +
      fig.arrow(178, 45, 198, 45) +
      fig.text(252, 16, L("潜变量 y（已取整）", "latents y (rounded)"), "fig-small fig-muted-text") +
      sky.map((v, i) => cell(200 + i * 26, 25, v, "fig-box-blue")).join("") +
      grass.map((v, i) => cell(200 + i * 26, 45, v, "fig-box-warn")).join("") +
      fig.arrow(306, 45, 350, 45) +
      fig.box(352, 24, 96, 42, L("熵编码", "entropy coder"), "fig-box-dark") +
      fig.arrow(448, 45, 486, 45) +
      fig.text(492, 49, L("主码流", "main bits"), "fig-small fig-strong", "start") +
      fig.arrow(252, 66, 252, 100) +
      fig.box(200, 100, 104, 28, L("超编码器", "hyper-encoder")) +
      fig.arrow(252, 128, 252, 158) +
      fig.box(200, 158, 104, 28, L("z：很小的摘要", "z: tiny summary"), "fig-box-accent") +
      fig.arrow(200, 172, 150, 172) +
      fig.text(146, 176, L("边码流（少量）", "side bits (few)"), "fig-small fig-strong", "end") +
      fig.arrow(304, 172, 340, 172) +
      fig.box(342, 158, 112, 28, L("超解码器", "hyper-decoder")) +
      fig.arrow(398, 158, 398, 138) +
      [0.5, 0.5, 0.5, 0.5].map((v, i) => cell(352 + i * 26, 98, v, "fig-box-blue")).join("") +
      [4, 4, 4, 4].map((v, i) => cell(352 + i * 26, 118, v, "fig-box-warn")).join("") +
      fig.arrow(400, 96, 400, 68) +
      fig.text(462, 110, L("σ：每个位置", "σ: how wide the"), "fig-small fig-accent-text", "start") +
      fig.text(462, 127, L("分布有多宽", "distribution is, per spot"), "fig-small fig-accent-text", "start") +
      fig.text(8, 220, L("天空（蓝）的 y = 0：所有位置共用 σ = 2 要 2.34 比特；按位置给 σ = 0.5 只要 0.55 比特",
        "Sky (blue), y = 0: one shared σ = 2 costs 2.34 bits; a local σ = 0.5 costs only 0.55 bits"), "fig-small", "start") +
      fig.text(8, 240, L("草地（橙）的 y = 5：共用 σ = 2 要 6.76 比特；按位置给 σ = 4 只要 4.45 比特",
        "Grass (orange), y = 5: one shared σ = 2 costs 6.76 bits; a local σ = 4 costs only 4.45 bits"), "fig-small", "start"),
      L("超先验：先传尺度摘要 z，再用它给出的 σ 编码潜变量", "Hyperprior: send a scale summary z first, then code the latents with the σ it gives"));
  },
  caption: [
    "上半部分是两条码流：主码流装潜变量 y，边码流装摘要 z。解码器先解出 z，算出每个位置的 σ（蓝色平坦、橙色复杂），再用它解主码流。下方两行是零均值高斯分布下的实际比特数：平坦处和复杂处都比“一个 σ 用到底”便宜。",
    "The top shows two bitstreams: the main one carries the latents y, the side one the summary z. The decoder reads z first, computes σ for every position (blue flat, orange busy), and then decodes the main stream. The bottom lines give actual bit costs under a zero-mean Gaussian: both flat and busy spots get cheaper than with one σ for everything.",
  ],
  how: [
    ["编码网络把图像变成潜变量 y，取整后成为要传的整数。", "The encoder network turns the image into latents y, which are rounded to the integers to be sent."],
    ["超编码器把 y 压成很小的 z，z 也取整，用一个固定的学习型分布编码，作为边码流。", "A hyper-encoder squeezes y into a much smaller z; z is rounded too and coded with a fixed learned distribution as the side stream."],
    ["超解码器从 z 算出每个 y 的尺度 σ；编码器和解码器都能算出同样的 σ。", "A hyper-decoder computes a scale σ for every y from z; encoder and decoder both get the same σ."],
    ["每个 y 按“均值 0、宽度 σ”的高斯分布用熵编码器编码；解码后，解码网络把 y 变回图像。", "Each y is entropy-coded with a Gaussian of mean 0 and width σ; after decoding, the decoder network turns y back into an image."],
    () => [`训练时同时最小化“两条码流的总比特 + λ×失真”（即${term("rate-distortion")}），取整用加均匀噪声来近似，好让梯度能传过去。`, `Training minimizes “bits of both streams + λ × distortion” (the ${term("rate-distortion")} trade-off), with rounding approximated by adding uniform noise so gradients can flow.`],
  ],
  tradeoff: [
    "z 本身要花比特，只有它带来的节省大于它的开销才划算；而且 z 是完全由 y 算出来的，这部分比特是实打实付的（bits-back 正是想把这笔钱要回来）。σ 只描述宽度、均值固定为 0；σ 能反映相邻潜变量“一起变大、一起变小”，但编码每个潜变量时并不参考已解码邻居的具体数值。这两点后续工作才补上。这篇的完整系统是有损的，取整后的 y 回不到原像素。",
    "z itself costs bits, so it only pays off when the savings exceed its cost; and because z is computed deterministically from y, those bits are paid in full (bits-back is about getting such bits refunded). σ only describes width, with the mean fixed at 0. It does capture that neighboring latents tend to be large or small together, but coding a latent never uses the actual values of neighbors already decoded. Later work added both. The complete system here is lossy: rounded latents cannot give back the exact pixels.",
  ],
  legacy: [
    "“主码流 + 学习出的边信息”成了学习型图像压缩的标准骨架：之后的工作加上均值预测和逐位置的自回归上下文（Minnen 等，2018），此后大多数学习型有损编码器都以它为基础。在无损方向，L3C 用类似的分层辅助特征做多尺度概率模型；iWave++ 沿用了同样的端到端“码率 + 失真”训练方式；BB-ANS 则把 VAE 式潜变量模型带进无损压缩，用 ANS 让 1990 年代的 bits-back 想法变得实用：若潜变量是随机选取的，它的一部分开销可以退回。",
    "“Main stream plus learned side information” became the standard skeleton of learned image compression: later work added mean prediction and per-position autoregressive context (Minnen et al., 2018), and most learned lossy codecs since build on it. On the lossless side, L3C uses similar layered auxiliary features for its multiscale model; iWave++ adopts the same end-to-end rate + distortion training; BB-ANS brought VAE-style latent models into lossless compression, using ANS to make practical the 1990s bits-back idea that when latents are chosen at random, part of their cost can be refunded.",
  ],
  modules: ["learned", "quantization", "arithmetic", "entropy"],
});

defineEntry("bits-back", {
  short: ["Bits-back", "Bits-back"],
  parentNotes: {
    ans: () => [`ANS 是一摞${term("lifo", "后进先出")}的比特：可以先解码（从栈里拿走比特）再编码（放上比特），而且解码顺序正好和编码相反。这让抽签借走的比特在解码的最后一步自然还回去。`, `ANS is a ${term("lifo", "last-in-first-out")} stack of bits: you can decode (take bits off) before you encode (put bits on), and decoding runs in exactly the reverse order of encoding. That lets the bits borrowed for the draw be returned naturally at the very end of decoding.`],
    vae: () => [`VAE 提供了要用的三个概率分布：先验 p(z)、解码网络 p(x|z) 和编码网络的猜测 q(z|x)（下面的例子会把这三样都讲清楚）。它的训练目标 −ELBO（除了一点取整带来的小开销）就是 BB-ANS 的平均文件大小（见例子之后的“平均下来”一节）。`, `The VAE supplies the three probability distributions needed: the prior p(z), the decoder network's p(x|z), and the encoder network's guess q(z|x) (the example below explains all three). Its training objective, the −ELBO, is (up to small rounding overheads) BB-ANS's average file size (see “On average” after the example).`],
  },
  hook: [
    "发送方用 ANS 里已有的比特来选出潜变量 z（相当于先借走这些比特），接收方解码时再原样还回去，所以 z 只需付净代价。",
    "The sender picks the latent variable z using bits already in the ANS coder (in effect, borrowing them), and the receiver gives those exact bits back while decoding, so z costs only its net price.",
  ],
  problem: () => [
    `${term("latent", "潜变量")}模型（如<a class="text-link" href="#method/vae">变分自编码器 VAE</a>）用一个潜变量 z（数据里没有、由模型自己设想的“原因”，如风格、光照）描述图像，再在 z 条件下预测像素，常常比直接预测像素准。但要做${term("lossless")}，接收方得先知道 z，于是 z 也要传；而一张图对应的合理 z 往往很多，任选一个，再按${term("prior", "先验")} p(z)（模型在看到图之前给 z 各取值的概率）付全部比特 −log₂ p(z)，就是浪费，因为“选了哪一个”本身不是数据。把这部分比特要回来的想法叫 bits-back（下一节讲），1990 年代就有（Wallace；Hinton 与 van Camp）。Frey 与 Hinton（1996）和 Frey（1997）用算术编码实现过，但算术编码先进先出，和 bits-back 需要的顺序（下文解释）相反，只在很小的二值图像上演示过。（ANS，非对称数制，是另一种熵编码器，压缩结果是一个整数；它像一摞盘子，最后放上的比特最先被取出，即后进先出。）`,
    `${term("latent", "Latent")}-variable models such as <a class="text-link" href="#method/vae">VAEs (variational autoencoders)</a> describe an image with a latent variable z (a hidden “cause” such as style or lighting that the model makes up; it is not in the data) and predict pixels given z, often better than predicting pixels directly. But for ${term("lossless")} the receiver needs z first, so z must be sent too; and many different z explain the same image reasonably well, so picking one and paying its full price under the ${term("prior")} p(z) (the probabilities the model gives each value of z before seeing the image), −log₂ p(z) bits, is wasteful, because which one was picked is not part of the data. The idea of getting those bits back is called bits-back (explained in the next section) and dates from the 1990s (Wallace; Hinton and van Camp). Frey and Hinton (1996) and Frey (1997) implemented it with arithmetic coding, but arithmetic coding is first-in-first-out, the opposite of the order bits-back needs (explained below), and it was only demonstrated on tiny binary images. (ANS, asymmetric numeral systems, is another entropy coder; it stores the compressed result as one integer and behaves like a stack of plates: the last bits put on are the first taken off.)`,
  ],
  idea: () => [
    `既然很多 z 都说得通，“选哪一个”本身就能携带信息。ANS 的栈里通常已经有更早压缩的数据。发送方<b>不自己挑 z</b>，而是拿栈里这些已有的比特做一次 <b>ANS 解码</b>，用的表是 q(z|x)：已知 x 时 z 取各个值的概率，也就是${term("posterior", "后验")}（下面的例子会把它数出来）。ANS 解码对任何整数都有结果，所以这一步总能得到一个 z，同时从栈里拿走一些比特：这些比特是“借”来的。接着发送方按抽到的 z 对应的表 p(x|z) 编码 x（下面的例子里 z 是一种“风格”，每种风格有自己的表），再按${term("prior", "先验")} p(z) 编码 z。接收方按相反顺序撤销这几步；拿到 x 之后，它能算出同一张 q(z|x)，把 z <b>编码</b>回去，借走的比特就原样回到栈里。所以 z 只付净代价。之所以行得通，是因为 ANS ${term("lifo", "后进先出")}：发送方最先做的“借”，正好是接收方最后做的“还”。这就是 BB-ANS（bits-back with ANS，Townsend、Bird 与 Barber，2019）。下面的例子把每个数都算出来；平均要花多少比特、它和 VAE 的 −ELBO 是什么关系，放在例子之后讲。`,
    `Since many z fit, which one gets used can itself carry information. The ANS stack usually already holds bits from earlier data. The sender <b>does not pick z itself</b>: it runs one <b>ANS decode</b> on those existing bits, using as its table q(z|x), the probabilities of each value of z given x, that is, the ${term("posterior")} (the example below counts it out). An ANS decode gives an answer for any number, so this always produces a z, and it takes some bits off the stack: they are borrowed. The sender then encodes x with the table p(x|z) for the z it got (in the example below z is a “style”, and each style has its own table), and then z with the ${term("prior")} p(z). The receiver undoes these steps in reverse order; once it has x, it can build the same q(z|x) and <b>encode</b> z back, which puts the borrowed bits back exactly. So z costs only its net price. This works because ANS is ${term("lifo", "last-in-first-out")}: the sender's first step (borrow) is the receiver's last step (give back). That is BB-ANS (bits-back with ANS; Townsend, Bird and Barber, 2019). The example below makes every number concrete; the average cost and how it relates to a VAE's −ELBO come right after it.`,
  ],
  figure: () => {
    const states = [2071, 1551, 4140, 8284, 4140, 1551, 2071];
    const bits = states.map(v => Math.log2(v / 2071));
    const ops = [
      [L("开始", "start"), L("旧数据的比特", "earlier bits")],
      [L("① 借 z", "① borrow z"), L("用 q(z|B) 解码", "decode with q(z|B)")],
      [L("② 编码 x", "② encode x"), L("用 p(x|z=1)", "with p(x|z=1)")],
      [L("③ 编码 z", "③ encode z"), L("用 p(z)", "with p(z)")],
      [L("④ 解码 z", "④ decode z"), L("用 p(z)", "with p(z)")],
      [L("⑤ 解码 x", "⑤ decode x"), L("用 p(x|z=1)", "with p(x|z=1)")],
      [L("⑥ 还 z", "⑥ give z back"), L("用 q(z|B) 编码", "encode with q(z|B)")],
    ];
    const cx = i => 58 + i * 88, base = 172, unit = 38;
    let body = fig.text(8, 16, L("方框 = 每一步之后的 ANS 状态（一个整数）；柱高 = log₂(状态 / 2071)，即比开始多出（或少了）的比特", "Box = the ANS state (one integer) after each step; bar = log₂(state / 2071), the bits gained (or lost) since the start"), "fig-small fig-muted-text", "start") +
      fig.text(cx(1.5), 38, L("发送方（编码）", "Sender (encodes)"), "fig-strong") + fig.text(cx(5), 38, L("接收方（解码）", "Receiver (decodes)"), "fig-strong") +
      fig.line(cx(3.5), 28, cx(3.5), 236, "fig-dashed") + fig.line(16, base, 630, base);
    states.forEach((v, i) => {
      const b = bits[i], x = cx(i);
      body += fig.box(x - 34, 50, 68, 26, String(v), i === 3 ? "fig-box-accent" : i === 0 || i === 6 ? "fig-box-blue" : "");
      if (b > 0.005) body += fig.box(x - 16, base - b * unit, 32, b * unit, "", "fig-box-accent") + fig.text(x, base - b * unit - 6, "+" + b.toFixed(2), "fig-small fig-accent-text");
      if (b < -0.005) body += fig.box(x - 16, base, 32, -b * unit, "", "fig-box-warn") + fig.text(x + 20, base + 17, "−" + (-b).toFixed(2), "fig-small", "start");
      if (Math.abs(b) <= 0.005) body += fig.text(x, base - 6, "0", "fig-small fig-muted-text");
      body += fig.text(x, 218, ops[i][0], "fig-small fig-strong") + fig.text(x, 232, ops[i][1], "fig-small fig-muted-text");
    });
    body += fig.text(cx(1), 150, L("借走 0.42", "0.42 borrowed"), "fig-small") +
      fig.text(cx(6), 150, L("原样还回", "returned exactly"), "fig-small") +
      fig.text(cx(0) - 34, 258, L("发出 8284：约多 2 比特 = −log₂ p(B)（普通 ANS：8286）", "sends 8284: about +2 bits = −log₂ p(B) (plain ANS: 8286)"), "fig-small fig-accent-text", "start") +
      fig.text(cx(4) - 34, 258, L("回到 2071：借的比特还上了", "back at 2071: borrowed bits repaid"), "fig-small fig-accent-text", "start");
    return figSvg(640, 268, body, L("BB-ANS 编码和解码一个符号时 ANS 状态的变化（真实整数）", "The ANS state while BB-ANS encodes and decodes one symbol (real integers)"));
  },
  example: () => bbwSetupHtml("figure"),
  caption: [
    `每一步都用 <a class="text-link" href="#learn/ans">ANS 模块</a>的规则，只是每行 16 格：编码让状态变大，解码让状态变小。用哪张表写在方框下面，所有的表都从上面例子里那张“两种风格”的图读出来。<br>① 发送方<b>不自己挑</b> z，而是用表 q(z|B) 对状态 2071 做一次 ANS <b>解码</b>：2071 mod 16 = 7，落在第 7 列；q(z|B) 把第 4–15 列给 z=1、第 0–3 列给 z=0，所以得到 z=1。状态从 2071 变成 1551：约 −0.42 比特（理想值 log₂(12/16) = −0.415）。换一个起始状态，16 次里有 4 次会落在第 0–3 列，得到 z=0。<br>② 用风格 1 的表 p(x|z=1) 编码 B：B 在这一条的 16 格里占 6 格，花 log₂(16/6) ≈ 1.415 比特，状态变成 4140。<br>③ 按 p(z) 编码 z=1（16 格里占 8 格）：花 1 比特，得到 8284，比 2071 约多 2 比特，就是理想值 −log₂ p(B) = 2，也几乎就是普通 ANS 用表 A5 B2 C1 得到的 8286。z 放在最后编码，接收方才能最先解出它。如果不借（发送方自己选 z=1，直接在 2071 上编码 B 和 z），会得到 11066，约 2.42 比特；省下的约 0.42 比特就是第 ① 步借走的。<br>④ ⑤ 接收方按相反顺序先用 p(z) 解出 z，再用 p(x|z=1) 解出 x。<br>⑥ 这时它已经知道 x = B，就能数出同一张 q(z|B)，把 z=1 编码回去，状态恢复成 2071，旧数据 ABAAC 完好。<br>下方“动手试试”的第一部分会一格一格地走一遍。`,
    `Every step uses the rule of <a class="text-link" href="#learn/ans">the ANS module</a>, only with 16 cells per row: encoding makes the state bigger, decoding makes it smaller. The table used is named under each box; every table is read off the “two styles” picture in the example above.<br>① The sender <b>does not pick</b> z itself: it runs an ANS <b>decode</b> on the state 2071 with the table q(z|B). 2071 mod 16 = 7, so 2071 is in column 7; q(z|B) gives columns 4–15 to z=1 and columns 0–3 to z=0, so the result is z=1. The state drops from 2071 to 1551: about −0.42 bits (ideal log₂(12/16) = −0.415). From other starting states, 4 in 16 would land in columns 0–3 and give z=0.<br>② Encode B with style 1's table p(x|z=1): B owns 6 of that strip's 16 cells, so it costs log₂(16/6) ≈ 1.415 bits, and the state becomes 4140.<br>③ Encode z=1 with p(z) (8 of 16 cells): 1 bit, reaching 8284, about 2 bits above 2071. That is the ideal −log₂ p(B) = 2, and almost the integer plain ANS reaches with the table A5 B2 C1 (8286). z is encoded last so that the receiver gets it out first. Without borrowing (the sender picks z=1 itself and encodes B and z straight on top of 2071) the result would be 11066, about 2.42 bits; the roughly 0.42 bits saved are what step ① borrowed.<br>④ ⑤ The receiver works backwards: first z (with p(z)), then x (with p(x|z=1)).<br>⑥ Now that it knows x = B, it can count out the same table q(z|B) and encode z=1 back, which restores 2071, so the earlier data ABAAC is intact.<br>Part 1 of the “Try it” section below goes through every cell.`,
  ],
  how: [
    ["训练一个潜变量模型（例如 <a class=\"text-link\" href=\"#method/vae\">VAE</a>）：编码网络给出 q(z|x)，解码网络给出 p(x|z)，再加上 z 的先验 p(z)。这两个网络都是模型的一部分，不是发送方和接收方：发送方和接收方各有一份这两个网络。真实 VAE 的 z 是一串实数，ANS 只能数整格，所以要把 z 切成很细的小格（例子里 z 只有 0、1 两个值；细节见 VAE 一页）。", "Train a latent-variable model (for example a <a class=\"text-link\" href=\"#method/vae\">VAE</a>): an encoder network gives q(z|x), a decoder network gives p(x|z), plus a prior p(z). Both networks are part of the model; they are not the sender and the receiver. The sender and the receiver each hold a copy of both networks. In a real VAE z is a vector of real numbers, but ANS can only count whole cells, so z is cut into fine buckets (the example used just z = 0 or 1; details on the VAE page)."],
    ["编码一张图：用 ANS 按 q(z|x) 从栈顶“解码”出一个 z（借走比特），再按 p(x|z) 编码 x，按 p(z) 编码 z。", "To code an image: use ANS to “decode” a z off the top of the stack with q(z|x) (borrowing bits), then encode x with p(x|z) and z with p(z)."],
    ["解码时反着来：按 p(z) 解码出 z，按 p(x|z) 解码出 x，再按 q(z|x) 把 z 编码回去，借的比特就还上了。", "Decoding runs backwards: decode z with p(z), decode x with p(x|z), then encode z back with q(z|x), which returns the borrowed bits."],
    ["一张接一张地编码：上一张图留下的比特正好给下一张“抽签”用。最开始栈里什么都没有，要先放一些随机比特，叫作初始比特。", "Code images one after another: the bits left by the previous image fund the next draw. At the very start the stack is empty, so some random bits, called the initial bits, must be put there first."],
    ["Bit-Swap（Kingma 等，2019）处理多层潜变量（x ← z₁ ← z₂ ← …），把每一层的“借”和“还”交错进行。码长不变，但开头需要的初始比特少得多（见下一节）。", "Bit-Swap (Kingma et al., 2019) handles several layers of latents (x ← z₁ ← z₂ ← …) and interleaves each layer's borrowing and returning. The code length is unchanged, but far fewer initial bits are needed (next section)."],
  ],
  deep: [
    {
      id: "average",
      title: ["平均下来：文件大小就是 −ELBO", "On average: the file size is the −ELBO"],
      body: () => [
        `<p>上面的例子只看了一次抽签。按 q(z|x) 抽中各个 z 的次数取平均，文件平均增长 𝔼<sub>q</sub>[ −log₂ p(x|z) − log₂ p(z) + log₂ q(z|x) ] 比特，其中 𝔼<sub>q</sub> 表示“对按 q(z|x) 抽出的 z 取平均”。换成大白话：付 x 的比特，加上付 z 的比特，减去借走后又还回的比特。例子里：16 次抽签有 4 次得到 z=0、12 次得到 z=1，所以付 x 平均 4/16 × log₂(16/2) + 12/16 × log₂(16/6) = 1.811 比特，付 z log₂(16/8) = 1 比特，退回平均 4/16 × log₂(16/4) + 12/16 × log₂(16/12) = 0.811 比特（这就是 q 的熵），合计 1.811 + 1 − 0.811 = <b>2 比特</b>。（付 x 和退回正好差 1 比特，只是因为这个例子里先验各 8/16、p(B) = 2/8。）</p>
        <p>这个平均值叫 −ELBO，正是 VAE 训练时要尽量压小的量（见 <a class="text-link" href="#method/vae">VAE 与 ELBO</a>）。它总是等于 −log₂ p(x) + ${term("kl-divergence", "KL")}(q(z|x) ‖ p(z|x))，其中 KL(a‖b) = Σ a·log₂(a/b) ≥ 0，是真实分布为 a、却按 b 来做时平均多付的比特。所以文件比理想的 −log₂ p(x) 多出的部分，正好是猜测 q 离精确后验有多远。例子里 q 就是精确后验，KL 为 0，文件正好是理想的 2 比特；如果猜测总说 z = 1，就一个比特也退不回来，要付 2.415 比特。下面“动手试试”的第二部分可以拖动 q 亲眼看这一点。同一个 −ELBO 怎样读成“码率 + 失真”，见 <a class="text-link" href="#method/elbo-rd">ELBO 与率失真理论</a>。</p>`,
        `<p>The example followed a single draw. Averaged over how often q(z|x) draws each z, the file grows by 𝔼<sub>q</sub>[ −log₂ p(x|z) − log₂ p(z) + log₂ q(z|x) ] bits, where 𝔼<sub>q</sub> means “average over the z drawn with q(z|x)”. In plain words: pay for x, plus pay for z, minus the bits borrowed and given back. In the example, 4 draws in 16 give z=0 and 12 give z=1, so x costs 4/16 × log₂(16/2) + 12/16 × log₂(16/6) = 1.811 bits on average, z costs log₂(16/8) = 1 bit, and the average refund is 4/16 × log₂(16/4) + 12/16 × log₂(16/12) = 0.811 bits (the entropy of q): 1.811 + 1 − 0.811 = <b>2 bits</b> in all. (x and the refund differ by exactly 1 bit only because, in this example, the prior is 8/16 each and p(B) = 2/8.)</p>
        <p>This average is called the −ELBO, the very quantity a VAE is trained to make small (see <a class="text-link" href="#method/vae">VAE and the ELBO</a>). It always equals −log₂ p(x) + ${term("kl-divergence", "KL")}(q(z|x) ‖ p(z|x)), where KL(a‖b) = Σ a·log₂(a/b) ≥ 0 is the extra bits paid on average for working with b when the truth is a. So the file exceeds the ideal −log₂ p(x) by exactly how far the guess q is from the exact posterior. In the example q is the exact posterior, the KL is 0 and the file is the ideal 2 bits; a guess that always says z = 1 gets no refund and pays 2.415 bits. Part 2 of the “Try it” section below lets you drag q and watch this happen. How the same −ELBO reads as “rate + distortion” is on <a class="text-link" href="#method/elbo-rd">The ELBO and rate–distortion theory</a>.</p>`,
      ],
    },
    {
      id: "bit-swap",
      title: ["Bit-Swap：一层一层地借和还", "Bit-Swap: borrow and repay layer by layer"],
      body: () => {
        const m = (html, lbl) => '<div class="math">' + (lbl ? '<span class="lbl">' + lbl + "</span>" : "") + html + "</div>";
        return [
          `<p>能把图像建模得好的 VAE 通常有好几层潜变量：x ← z₁ ← z₂ ← … ← z<sub>L</sub>，每一层只由上面一层生成（马尔可夫链）。BB-ANS 把它们当成一个大 z：先把所有层都按猜测 q 抽出来，再依次放回 x 和各层。这里“抽”就是用 q 做一次 ANS 解码（从栈上拿走比特），“放”就是做一次 ANS 编码（放上比特）。每次抽都从栈上拿走比特，所以在放回任何东西之前，栈上必须已经有这么多初始比特：</p>
          ${m("N<sub>init</sub>(BB-ANS) = Σ<sub>i=0</sub><sup>L−1</sup> −log₂ q(z<sub>i+1</sub> | z<sub>i</sub>)，其中 z₀ = x，L 是潜变量的层数", "每一层抽签的比特都要事先放好")}
          <p>Bit-Swap（Kingma、Abbeel 与 Ho，2019）注意到：因为是链式结构，只要 z<sub>i+1</sub> 抽出来了，z<sub>i</sub> 就可以立刻放回。顺序变成：按 q(z₁|x) 抽 z₁，按 p(x|z₁) 放 x；按 q(z₂|z₁) 抽 z₂，按 p(z₁|z₂) 放 z₁；……最后按 p(z<sub>L</sub>) 放 z<sub>L</sub>。每次“放”都在下一次“抽”之前把栈补上。论文证明它需要的初始比特<b>永远不超过 BB-ANS</b>。它的上界是：第一层抽 z₁ 用的比特，加上各层的差额。差额的算法是：如果某一层抽走的比特比上一步刚放进去的多，多出来的部分就要事先放好。在实际模型里，这接近只有第一层。</p>
          <p>净码长不变（仍是 −ELBO），省下的只是开头要放好的初始比特。压一长串图像时初始比特只需要一次，影响不大；压单张图时它们就是纯开销：接收方最后虽然能拿回这些比特，但它们只是随机填充，不携带任何数据；层数越多 Bit-Swap 省得越多。下面的“动手试试”可以直接看栈的高度怎么变化。</p>`,
          `<p>VAEs that model images well usually stack several layers of latents: x ← z₁ ← z₂ ← … ← z<sub>L</sub>, each layer generated only from the one above (a Markov chain). BB-ANS treats them as one big z: it first draws every layer with the guesses q, and only then pushes x and the layers back. Here a “draw” is an ANS decode with q (it takes bits off the stack) and a “push” is an ANS encode (it puts bits on). Every draw takes bits off the stack, so before anything is pushed the stack must already hold this many initial bits:</p>
          ${m("N<sub>init</sub>(BB-ANS) = Σ<sub>i=0</sub><sup>L−1</sup> −log₂ q(z<sub>i+1</sub> | z<sub>i</sub>),  with z₀ = x and L = the number of latent layers", "every layer's draw has to be covered up front")}
          <p>Bit-Swap (Kingma, Abbeel and Ho, 2019) notices that, thanks to the chain structure, z<sub>i</sub> can be pushed as soon as z<sub>i+1</sub> has been drawn. The order becomes: draw z₁ with q(z₁|x), push x with p(x|z₁); draw z₂ with q(z₂|z₁), push z₁ with p(z₁|z₂); …; finally push z<sub>L</sub> with p(z<sub>L</sub>). Each push refills the stack before the next draw empties it. The paper proves the initial bits are <b>never more than BB-ANS's</b>. They are at most: the bits for drawing z₁, plus, for each later layer, any amount by which that layer's draw takes more bits than the push just before it put on. In practical models that is close to the first layer alone.</p>
          <p>The net length is unchanged (still the −ELBO); what shrinks is the number of initial bits needed up front. For a long sequence of images they are needed only once and hardly matter; for a single image they are pure overhead: the receiver does get them back at the end, but they are only random filler and carry no data; and the more layers, the more Bit-Swap saves. The “Try it” section below shows the stack height directly.</p>`,
        ];
      },
    },
  ],
  tradeoff: [
    "只有压一串数据时才划算：第一张图之前栈里没有比特可借，需要额外的初始比特，单独压一张小图时这笔开销很明显。平均还回来的比特等于 q(z|x) 的不确定性（熵）；若 z 由 x 唯一决定（比如 Ballé 等的超先验编码器：它的 z 由图像直接算出并取整），就一个比特也还不回来。BB-ANS 只在 28×28 的 MNIST 手写数字上做了实验。Bit-Swap 扩展到 CIFAR-10 和 32×32 的 ImageNet，全尺寸图像要切成 32×32 的小块来压。直到 HiLLoC（2020，BB-ANS 的全卷积扩展）才直接处理任意尺寸的图像。这些方法每张图都要跑多次神经网络，速度远慢于 PNG 这类编码器。",
    "It only pays off when compressing a sequence: before the first image there are no bits on the stack to borrow, so extra initial bits are needed, which hurts when compressing a single small image. On average the bits given back equal the uncertainty (entropy) of q(z|x); if z is fully determined by x (as in Ballé et al.'s hyperprior codec, whose z is computed from the image and rounded), nothing comes back. BB-ANS was only tested on 28×28 MNIST digits. Bit-Swap reached CIFAR-10 and 32×32 ImageNet, and coded full-size images by cutting them into 32×32 blocks. Only HiLLoC (2020, a fully convolutional extension of BB-ANS) coded images of any size directly. All of these need several neural-network passes per image, far slower than coders like PNG.",
  ],
  legacy: [
    "BB-ANS 把一个近 30 年前的理论变成了能跑的无损编码器，从此“任何 VAE 类模型都能拿来做无损压缩”成为现实。后续有 Bit-Swap（见上文）、<a class=\"text-link\" href=\"#method/local-bits-back\">Local bits-back</a>（用于流模型）、<a class=\"text-link\" href=\"#method/hilloc\">HiLLoC</a>（全尺寸图像）、<a class=\"text-link\" href=\"#method/mcbits\">Monte Carlo bits-back</a>（减少猜测不准的浪费），以及把扩散模型用于无损压缩的工作，它们都依赖 ANS 的后进先出特性。另一条路线（L3C 等）让额外的潜变量由图像直接算出、直接为它们付费，换取简单和速度。",
    "BB-ANS turned a nearly 30-year-old theory into a working lossless coder, making “any VAE-style model can be used for lossless compression” a reality. Follow-ups include Bit-Swap (above), <a class=\"text-link\" href=\"#method/local-bits-back\">local bits-back</a> (for flow models), <a class=\"text-link\" href=\"#method/hilloc\">HiLLoC</a> (full-size images), <a class=\"text-link\" href=\"#method/mcbits\">Monte Carlo bits-back</a> (less waste from an inaccurate guess), and work using diffusion models for lossless compression, all relying on ANS's last-in-first-out order. Another line (L3C and others) computes its extra latent variables deterministically from the image and simply pays for them, trading compression for simplicity and speed.",
  ],
  modules: ["ans", "bayes", "learned", "entropy"],
});

defineEntry("idf", {
  short: ["IDF", "IDF"],
  parentNotes: {
    lifting: () => [`IDF 的核心积木“整数加性${term("coupling-layer")}”与${term("integer-lifting")}的一步完全同构：一半不动，另一半减去由前一半算出、再取整的量。区别只是“预测”由神经网络来做。IDF 论文也提到 JPEG 2000 的可逆整数小波，认为这类手工设计的变换难以适应真实数据。`, `IDF's building block, the integer additive ${term("coupling-layer")}, has exactly the shape of an ${term("integer-lifting")} step: one half stays put, the other has a rounded amount computed from the first half subtracted. The only difference is that a neural network does the predicting. The IDF paper cites JPEG 2000's reversible integer wavelet as a hand-designed transform that is hard to tune to real data.`],
    pixelcnn: ["目标与 PixelCNN 相同：用神经网络估计概率、驱动熵编码做无损压缩。但它不逐像素串行预测，而是先变换、再用简单的分布编码，所以解码可以并行。", "It shares PixelCNN's goal, neural probabilities driving an entropy coder for lossless compression, but instead of predicting pixel by pixel in sequence it transforms first and codes with a simple distribution, so decoding can run in parallel."],
  },
  hook: [
    "让神经网络学一个整数到整数、能精确逆转的变换，把像素变成容易编码的小数字。",
    "Let a neural network learn an integer-to-integer transform that can be undone exactly, turning pixels into small, easy-to-code numbers.",
  ],
  problem: () => [
    `“流”（flow）模型用一串可逆变换把图像变成简单分布，概率算得很准，但它们工作在实数上：变换后的值是任意小数，无法直接熵编码，量化又会丢信息。另一方面，${term("autoregressive-model", "自回归模型")}（如 PixelCNN）虽然准，解码却要一个像素一个像素地串行进行，很慢。`,
    `“Flow” models turn an image into a simple distribution with a chain of invertible transforms and give accurate probabilities, but they work on real numbers: the outputs are arbitrary decimals that cannot be entropy-coded directly, and quantizing them loses information. Meanwhile ${term("autoregressive-model", "autoregressive models")} such as PixelCNN are accurate but decode one pixel at a time, which is slow.`,
  ],
  idea: () => [
    `一个${term("coupling-layer")}只让一半数据被修改，修改量由另一半算出。<b>只要把修改量取整，整数进就整数出，而且依然能精确撤销</b>：逆过程用同一个网络重算同一个整数，加回去即可，网络本身多复杂、算得准不准都无所谓。这和${term("integer-lifting")}是同一个道理。把许多这样的层叠起来，就得到一个“学出来的整数可逆变换”，输出是一堆集中在 0 附近、很好编码的整数。`,
    `A ${term("coupling-layer")} modifies only half the data, by an amount computed from the other half. <b>Round that amount, and integers go in and integers come out, still exactly undoable</b>: the inverse recomputes the same integer with the same network and adds it back, however complex or inaccurate the network is. It is the same trick as ${term("integer-lifting")}. Stack many such layers and you get a learned integer-to-integer reversible transform whose outputs are integers clustered near 0, cheap to code.`,
  ],
  figure: () => {
    const cell = (x, y, v, cls = "") => fig.box(x, y, 44, 30, v, cls + " fig-mono");
    return figSvg(640, 240,
      fig.text(20, 22, L("x_a：原样通过", "x_a: passes unchanged"), "fig-small fig-muted-text", "start") +
      cell(20, 30, 100, "fig-box-blue") + cell(70, 30, 104, "fig-box-blue") +
      fig.arrow(118, 45, 470, 45) +
      cell(476, 30, 100, "fig-box-blue") + cell(526, 30, 104, "fig-box-blue") +
      fig.text(20, 142, L("x_b：被修改", "x_b: gets modified"), "fig-small fig-muted-text", "start") +
      cell(20, 150, 101) + cell(70, 150, 105) +
      fig.curve(92, 62, 150, 99) +
      fig.box(152, 84, 110, 30, L("神经网络 t", "neural net t"), "fig-box-dark") +
      fig.text(207, 130, "t = 100.6, 104.4", "fig-small fig-mono fig-muted-text") +
      fig.arrow(262, 99, 290, 99) +
      fig.box(292, 84, 108, 30, "⌊t⌉ = 101, 104", "fig-box-accent fig-mono") +
      fig.arrow(346, 114, 346, 152) +
      fig.circle(346, 165, 12) + fig.text(346, 170, "−", "fig-strong") +
      fig.arrow(118, 165, 333, 165) +
      fig.arrow(359, 165, 470, 165) +
      cell(476, 150, 0, "fig-box-accent") + cell(526, 150, 1, "fig-box-accent") +
      fig.text(548, 22, L("输出", "output"), "fig-small fig-muted-text") +
      fig.text(548, 198, L("小整数 → 便宜", "small integers → cheap"), "fig-small fig-accent-text") +
      fig.text(20, 228, L("逆过程：x_b = y_b + ⌊t(x_a)⌉。x_a 没变，同一个网络算出同一个整数，精确还原。",
        "Inverse: x_b = y_b + ⌊t(x_a)⌉. x_a is unchanged, so the same net gives the same integer: exact recovery."), "fig-small", "start"),
      L("整数耦合层：一半不动，另一半减去取整后的网络输出", "Integer coupling layer: one half stays, the other has a rounded network output subtracted"));
  },
  caption: [
    "网络的输出 100.6、104.4 不必准确，只要取整，编码器和解码器得到的都是同一个 101、104。x_b 减去它们后变成 0、1 这样的小整数。论文写的是“加上”取整量，网络学出负号即可，两种写法等价。",
    "The network's outputs 100.6 and 104.4 need not be accurate: once rounded, encoder and decoder both get the same 101 and 104. Subtracting them turns x_b into small integers like 0 and 1. The paper writes the shift as an addition; the network can simply learn a negative sign, so the two are equivalent.",
  ],
  how: [
    ["把像素（整数）按通道分成两部分 x_a、x_b（IDF 用 75% / 25%，这样要取整的数更少）。", "Split the (integer) pixels by channel into two parts x_a and x_b (IDF uses 75% / 25%, so fewer values need rounding)."],
    ["x_a 不变；x_b 平移一个整数量 ⌊t(x_a)⌉，t 是神经网络。训练时取整的梯度用“直通”近似（当作没取整）。", "Keep x_a; shift x_b by the integer ⌊t(x_a)⌉, where t is a neural network. During training the gradient through rounding is approximated by “straight-through” (pretending there was no rounding)."],
    ["叠很多层，每层换一种分法，并采用多尺度结构，让所有数值都被反复处理。", "Stack many layers, changing the split each time, in a multiscale arrangement so every value is processed repeatedly."],
    ["最终的整数用一个学到的简单分布（离散化 logistic）估概率，交给熵编码器。", "Give the final integers probabilities from a simple learned distribution (discretized logistic) and pass them to an entropy coder."],
    ["解码：熵解码出整数，再按相反顺序逐层撤销平移，得到原始像素。", "To decode: entropy-decode the integers, then undo the shifts layer by layer in reverse order to get the original pixels."],
  ],
  tradeoff: [
    "加性耦合只能“平移”不能“缩放”，取整又让训练的梯度有偏差：论文发现层数多到一定程度后再加层反而变差，于是改为加大每层的网络（后来的 IDF++ 发现，这种变差很大程度上取决于每层网络的结构）。压缩率不如同时期最好的自回归模型。主要实验在 32×32、64×64 的小图（CIFAR-10、ImageNet 缩小版）上，那里它胜过 PNG、JPEG 2000 和 FLIF，也胜过 Bit-Swap（只在 32×32 上比较）；另外还测试了 2000×2000 的病理切片图像，但要切成 80×80 的小块来压。论文的实验用了 4 块 GPU。",
    "Additive coupling can only shift, not scale, and rounding biases the training gradients: the paper found that past some depth, adding layers hurts, so it used bigger networks per layer instead (the later IDF++ found that this decline depends heavily on the design of those networks). It compresses worse than the best autoregressive models of the time. The main experiments were on 32×32 and 64×64 images (CIFAR-10, downscaled ImageNet), where it beat PNG, JPEG 2000, and FLIF, and also Bit-Swap (compared at 32×32 only). It was also tested on 2000×2000 histology images, but these had to be cut into 80×80 patches. The paper's experiments ran on 4 GPUs.",
  ],
  legacy: [
    "IDF 证明了“学出来的整数可逆变换”可以直接用于无损压缩，后续的 IDF++、iVPF、iFlow 等改进了训练和表达力。从小波一侧，iWave 系列（2019 起）几乎同时走到了同一个想法：用网络做 lifting 的预测（iWave++ 又加上了更新）。两条路线殊途同归，都依赖“一半改另一半、取整后仍可逆”。",
    "IDF showed that learned integer reversible transforms can be used directly for lossless compression; follow-ups such as IDF++, iVPF, and iFlow improved training and expressiveness. From the wavelet side, the iWave line (from 2019) reached the same idea at about the same time: let a network do the lifting prediction (iWave++ later added the update step). Both rest on “one half modifies the other, and rounding keeps it invertible”.",
  ],
  modules: ["learned", "wavelet", "ans"],
});

defineEntry("iwave", {
  short: ["iWave++", "iWave++"],
  parentNotes: {
    lifting: () => [`变换就是 ${term("lifting")} 结构：拆成偶数、奇数两半，交替“预测”和“更新”。只是这两步的滤波器换成了卷积网络，并在每步取整以支持无损。`, `The transform is a ${term("lifting")} structure: split into even and odd halves, then alternate predict and update. The two filters are replaced by convolutional networks, with rounding at each step to support lossless coding.`],
    pixelcnn: ["熵模型沿用 PixelCNN 的做法：用掩码卷积看同一子带里已编码的邻居，再加上先编好的子带，给出每个系数的分布。", "Its entropy model is PixelCNN-style: each coefficient's distribution comes from masked convolutions over already-coded neighbors in the same subband, plus subbands coded earlier."],
    "jpeg-2000": ["直接针对 JPEG 2000：保留它的小波 lifting 框架和多分辨率结构，把固定的 5/3、9/7 滤波器换成训练出来的网络。", "It targets JPEG 2000 directly: it keeps the wavelet lifting framework and multiresolution structure, but replaces the fixed 5/3 and 9/7 filters with trained networks."],
  },
  hook: [
    "保留小波 lifting 的骨架，把“预测”和“更新”交给神经网络学习，一个模型同时做无损和有损。",
    "Keep the wavelet lifting skeleton but let neural networks learn the predict and update steps: one model for both lossless and lossy coding.",
  ],
  problem: () => [
    `JPEG 2000 的小波滤波器（如 5/3）是人工设计的固定公式，对所有图像一视同仁，遇到边缘、纹理时预测不准，留下很多大的${term("subband", "高频系数")}。另一方面，大多数学习型编码器（如超先验）的变换是普通的神经网络，不能精确逆转，只能做有损；无损和有损要两套系统。`,
    `JPEG 2000's wavelet filters (such as 5/3) are fixed hand-designed formulas applied to every image alike; near edges and textures they predict poorly and leave many large ${term("subband", "high-frequency coefficients")}. Meanwhile, most learned codecs (such as the hyperprior) use ordinary neural networks as transforms, which cannot be inverted exactly, so they are lossy only; lossless and lossy need two separate systems.`,
  ],
  idea: () => [
    `${term("lifting")} 的可逆性<b>不依赖</b>预测和更新用的是什么函数：只要每步都“一半改另一半”，就能原样撤销。所以可以<b>把固定滤波器换成卷积网络</b>，可逆性白送，网络只负责把预测做得更准。每步加上取整，就是整数到整数的变换，可以直接做无损；在系数上再加量化，同一个模型又能做有损。`,
    `The reversibility of ${term("lifting")} does <b>not depend</b> on what functions do the predicting and updating: as long as each step changes one half using the other, it can be undone exactly. So the <b>fixed filters can be swapped for convolutional networks</b>: reversibility comes for free, and the networks only have to predict better. Add rounding at each step and the transform is integer-to-integer, ready for lossless coding; add quantization on the coefficients and the same model does lossy coding.`,
  ],
  figure: () => {
    const bx = (x, y, w, h, t, cls) => fig.box(x, y, w, h, t, cls);
    return figSvg(640, 262,
      fig.text(8, 20, L("一行像素：100 102 104 106 140 142（106 后面是一条边）", "A row of pixels: 100 102 104 106 140 142 (an edge after 106)"), "fig-small fig-muted-text", "start") +
      bx(8, 66, 136, 28, "e = 100 104 140", "fig-box-blue fig-mono") +
      bx(8, 156, 136, 28, "o = 102 106 142", "fig-mono") +
      fig.arrow(144, 80, 342, 80) +
      fig.circle(356, 80, 12) + fig.text(356, 85, "+", "fig-strong") +
      fig.arrow(368, 80, 448, 80) +
      fig.arrow(206, 80, 206, 110) +
      bx(170, 112, 72, 24, L("预测 P", "predict P"), "fig-box-dark") +
      fig.text(166, 128, L("CNN, 取整", "CNN, round"), "fig-small fig-muted-text", "end") +
      fig.arrow(206, 136, 206, 156) +
      fig.arrow(144, 170, 192, 170) +
      fig.circle(206, 170, 12) + fig.text(206, 175, "−", "fig-strong") +
      fig.arrow(218, 170, 448, 170) +
      fig.arrow(356, 170, 356, 138) +
      bx(320, 112, 72, 24, L("更新 U", "update U"), "fig-box-dark") +
      fig.text(316, 128, L("CNN, 取整", "CNN, round"), "fig-small fig-muted-text", "end") +
      fig.arrow(356, 112, 356, 94) +
      bx(450, 66, 96, 28, L("低频 L", "low band L"), "fig-box-blue") +
      bx(450, 156, 96, 28, L("高频 H", "high band H"), "fig-box-accent") +
      fig.text(498, 118, L("L 再拆下一层", "split L again"), "fig-small fig-muted-text") +
      fig.text(498, 134, L("→ 上下文模型编码", "→ context-coded"), "fig-small fig-muted-text") +
      fig.text(8, 214, L("o 中的 106 夹在 104 和 140 之间：", "The 106 in o sits between 104 and 140:"), "fig-small", "start") +
      fig.text(8, 232, L("固定 5/3 预测 ⌊(104+140)/2⌋ = 122 → 高频系数 −16", "fixed 5/3 predicts ⌊(104+140)/2⌋ = 122 → coefficient −16"), "fig-small fig-muted-text", "start") +
      fig.text(8, 250, L("学到的 P 看得更远，认出边缘，可预测约 106 → 系数约 0", "a learned P sees wider context and the edge, and can predict ≈106 → coefficient ≈0"), "fig-small fig-accent-text", "start"),
      L("iWave++ 的一层 lifting：预测和更新由卷积网络完成", "One lifting level in iWave++: predict and update done by CNNs"));
  },
  caption: [
    "结构和整数 5/3 小波一样：奇数位减去由偶数位得到的预测（得到高频 H），偶数位再加上由 H 得到的更新（得到低频 L）。每一步都只用“另一半”，所以解码器按相反顺序重算 P、U 就能精确撤销。下方的数字是示意：网络能预测得更准，高频系数就更接近 0、更便宜。",
    "The structure is that of the integer 5/3 wavelet: the odd samples have a prediction from the even ones subtracted (giving the high band H), then the even samples get an update from H added (giving the low band L). Each step uses only the other half, so the decoder recomputes P and U in reverse order and undoes them exactly. The numbers below are illustrative: a better prediction leaves high-band coefficients closer to 0, and cheaper.",
  ],
  how: [
    ["把图像（按行、按列）拆成偶数位和奇数位，用卷积网络做“预测”与“更新”两步 lifting，得到低频和高频子带；对低频子带重复几层。作者公开的代码里，每一步是可训练的 9/7 滤波器再加上一个小卷积网络的修正。", "Split the image (along rows, then columns) into even and odd samples, run the two lifting steps, predict and update, with convolutional networks, and get low- and high-frequency subbands; repeat on the low band for several levels. In the authors' released code, each step is a trainable 9/7 filter plus a correction from a small convolutional network."],
    ["无损模式：每步取整、量化步长为 1，系数全是整数，逆变换精确还原像素。", "Lossless mode: round at each step and use quantization step 1; every coefficient is an integer and the inverse transform restores the pixels exactly."],
    ["有损模式：系数除以可调的量化步长再取整，解码端用学到的反量化和后处理网络改善画质；调步长即可调码率。", "Lossy mode: divide the coefficients by an adjustable step and round; at the decoder, learned dequantization and post-processing networks improve quality. Changing the step changes the rate."],
    () => [`子带从粗到细逐个编码：每个系数的概率由${term("context-model", "上下文模型")}给出，它看同一子带里已编码的邻居（类似 PixelCNN），以及由 LSTM 汇总的、先前已编码的子带，输出概率分布，再交给算术编码。`, `Subbands are coded one by one, coarse to fine: a ${term("context-model")} gives each coefficient's probability from already-coded neighbors in the same subband (PixelCNN-style) and from earlier subbands summarized by an LSTM, and that distribution drives an arithmetic coder.`],
  ],
  tradeoff: [
    "网络让变换和熵模型都更准，但计算量远大于 JPEG 2000，自回归上下文也让解码难以并行，在普通 CPU 上很慢。lifting 结构对网络的形状有约束，不如任意神经网络灵活。论文报告：有损模式在 Kodak 上比 BPG 省约 17% 码率；无损模式与 FLIF 相当或更好。不过同一团队后来的 iWaveV3 论文在 Kodak 上测得 iWave++ 无损为每像素 8.97 比特，略差于 FLIF 的 8.68。iWave++ 的期刊正文需要付费，我们只读到摘要，做法细节是对照作者公开的代码和后续论文写的。",
    "The networks make both the transform and the entropy model more accurate, but the computation dwarfs JPEG 2000, and the autoregressive context makes decoding hard to parallelize, so it is slow on an ordinary CPU. The lifting structure constrains the network's shape, making it less flexible than an arbitrary neural network. The paper reports about 17% bit savings over BPG on Kodak in lossy mode, and lossless results comparable to or better than FLIF. The same team's later iWaveV3 paper, however, measured lossless iWave++ at 8.97 bits per pixel on Kodak, slightly worse than FLIF's 8.68. The iWave++ journal text is paywalled: we read only its abstract, and checked the details against the authors' public code and later papers.",
  ],
  legacy: [
    "它的前身 iWave（2019）只让网络做预测，更新只是简单的求平均；iWave++ 把更新也交给网络，并换上学习型上下文模型。它展示了“经典结构 + 学习组件”的路线：保住小波的可逆、多分辨率和渐进传输，又获得学习带来的准确度。据作者的代码仓库，iWave++ 在 2022 年被接受为 IEEE 1857.11 神经网络图像编码标准的三个参考软件之一；后续的 iWaveV3 加入仿射（可缩放）的 lifting，也成为该标准的候选方案。",
    "Its predecessor iWave (2019) used a network only for prediction, with simple averaging as the update; iWave++ gave the update step to a network too and added a learned context model. It demonstrated the “classical structure + learned components” route: keep the wavelet's reversibility, multiresolution, and progressive transmission while gaining learned accuracy. According to the authors' code repository, iWave++ was accepted in 2022 as one of three reference software packages for the IEEE 1857.11 neural-network image coding standard; its successor iWaveV3, which adds affine (scaling) lifting, also became a candidate scheme for that standard.",
  ],
  modules: ["wavelet", "learned", "context", "quantization"],
});
