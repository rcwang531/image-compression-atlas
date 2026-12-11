"use strict";

/* Learned compression: hidden variables / side information (hyperprior, bits-back)
   and learned reversible transforms (integer discrete flows, iWave++). */

defineTerms({
  posterior: {
    zh: ["后验分布", "看到数据 x 之后，对隐藏变量 z 可能取什么值的概率分布，记作 q(z|x)。它往往不止一个可能值，而是一片“都说得通”的范围。"],
    en: ["Posterior", "After seeing the data x, the probability distribution over what the hidden variable z could be, written q(z|x). Usually it is not one value but a range of values that all explain x reasonably well.", "posterior"],
  },
  "bits-back-coding": {
    zh: ["bits-back 编码", "用已有的比特“抽签”选出隐藏变量，解码时再把这些比特原样还回来。隐藏变量的实际开销因此减去了抽签用掉的那部分。"],
    en: ["Bits-back coding", "Choose the hidden variable by “drawing lots” with bits that are already there, and hand those bits back at decoding time. The real cost of the hidden variable drops by the bits used for the draw.", "bits-back coding"],
  },
  "coupling-layer": {
    zh: ["耦合层", "把数据分成两半：一半原样通过，另一半根据前一半算出的量做修改。因为前一半没变，逆过程总能重算同一个量把修改撤销。"],
    en: ["Coupling layer", "Split the data in two halves: one passes through unchanged, the other is modified by an amount computed from the first. Because the first half is untouched, the inverse can always recompute that amount and undo the change.", "coupling layer"],
  },
});

defineEntry("hyperprior", {
  short: ["超先验", "Hyperprior"],
  parentNotes: {
    jpeg: ["沿用 JPEG 的“变换 → 量化 → 熵编码”三段式，只是变换和概率模型都换成了训练出来的神经网络。", "It keeps JPEG's transform → quantize → entropy-code pipeline, but the transform and the probability model are both trained neural networks."],
    arithmetic: ["算术编码（实际用的是区间编码器）能按任意小数概率编码，所以网络给出的每个位置不同的概率可以直接用上。", "Arithmetic coding (in practice a range coder) can code with any fractional probability, so the per-position probabilities the network produces can be used directly."],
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
    "z 本身要花比特，只有它带来的节省大于它的开销才划算；而且 z 是完全由 y 算出来的，这部分比特是实打实付的（bits-back 正是想把这笔钱要回来）。σ 只描述宽度、均值固定为 0，也没利用相邻潜变量之间的关系，后续工作才补上。这篇的完整系统是有损的，取整后的 y 回不到原像素。",
    "z itself costs bits, so it only pays off when the savings exceed its cost; and because z is computed deterministically from y, those bits are paid in full (bits-back is about getting such bits refunded). σ only describes width with the mean fixed at 0, and the model ignores relations between neighboring latents; later work added both. The complete system here is lossy: rounded latents cannot give back the exact pixels.",
  ],
  legacy: [
    "“主码流 + 学习出的边信息”成了学习型图像压缩的标准骨架：之后的工作加上均值预测和逐位置的自回归上下文（Minnen 等，2018），此后大多数学习型有损编码器都以它为基础。在无损方向，L3C 用类似的分层辅助特征做多尺度概率模型；iWave++ 沿用了同样的端到端“码率 + 失真”训练方式；BB-ANS 则把 VAE 式潜变量模型带进无损压缩，并说明若潜变量是随机选取的，它的一部分开销可以退回。",
    "“Main stream plus learned side information” became the standard skeleton of learned image compression: later work added mean prediction and per-position autoregressive context (Minnen et al., 2018), and most learned lossy codecs since build on it. On the lossless side, L3C uses similar layered auxiliary features for its multiscale model; iWave++ adopts the same end-to-end rate + distortion training; BB-ANS brought VAE-style latent models into lossless compression and showed that when latents are chosen at random, part of their cost can be refunded.",
  ],
  modules: ["learned", "quantization", "arithmetic", "entropy"],
});

defineEntry("bits-back", {
  short: ["Bits-back", "Bits-back"],
  parentNotes: {
    ans: () => [`ANS 是一摞${term("lifo", "后进先出")}的比特：可以先“取”再“放”，并且解码顺序正好相反。这让抽签借来的比特在解码末尾自然还回去。`, `ANS is a ${term("lifo", "last-in-first-out")} stack of bits: you can pop before you push, and decoding runs in exactly the reverse order. That lets bits borrowed for the draw be returned naturally at the end of decoding.`],
  },
  hook: [
    "用已有的比特“抽签”选出隐藏变量，解码时再把这些比特还回来，于是隐藏变量几乎是“借”来的。",
    "Pick the hidden variable by “drawing lots” with bits already in the stream, and give those bits back at decoding: the hidden variable is mostly borrowed.",
  ],
  problem: () => [
    `${term("latent", "潜变量")}模型（如 VAE）用一个隐藏变量 z 描述图像，再在 z 条件下预测像素，常常比直接预测像素准。但要做${term("lossless")}压缩，解码器得先知道 z，于是 z 也要传，而且一张图对应的合理 z 往往很多，任选一个再付全价就是浪费。bits-back 的想法 1990 年代就有（Wallace；Hinton 与 van Camp），Frey 也用算术编码实现过，但算术编码先进先出，“先借后还”的顺序很别扭，只用在了受限的小模型上。`,
    `${term("latent", "Latent")}-variable models such as VAEs describe an image with a hidden z and predict pixels given z, often better than predicting pixels directly. But for ${term("lossless")} compression the decoder needs z first, so z must be sent too, and many different z explain the same image reasonably well; picking one and paying full price for it is wasteful. The bits-back idea dates from the 1990s (Wallace; Hinton and van Camp), and Frey implemented it with arithmetic coding, but arithmetic coding is first-in-first-out, which makes borrow-then-return awkward; it stayed limited to small, restricted models.`,
  ],
  idea: () => [
    `既然很多 z 都说得通，“选哪一个”本身就能携带信息。编码器不是自己挑 z，而是<b>用码流里已有的比特，按${term("posterior")} q(z|x) 去“解码”出一个 z</b>——这一步把那些比特取了出来。解码器最后能重算 q(z|x)，再把 z 按它“编码”回去，那些比特就原样恢复。所以 z 的净开销少了 −log₂q(z|x) 比特，平均下来正好是 VAE 的训练目标（负 ELBO）。ANS 后进先出的特点让这个“先借后还”的顺序天然成立：这就是 BB-ANS。`,
    `Since many z fit, the choice of which one can itself carry information. The encoder does not pick z on its own; it <b>“decodes” a z from bits already in the stream, using the ${term("posterior")} q(z|x)</b>, which takes those bits out. At the end the decoder can recompute q(z|x) and “encode” z back with it, restoring those bits exactly. The net cost of z drops by −log₂ q(z|x) bits, and on average the total equals the VAE's training objective (the negative ELBO). ANS's last-in-first-out order makes this borrow-then-return sequence work naturally: that is BB-ANS.`,
  ],
  figure: () => {
    const base = 210, u = 6, w = 70, xs = [30, 180, 330, 480];
    const seg = (x, top, bits, cls, label) => fig.box(x, base - top - bits * u, w, bits * u, label, cls);
    return figSvg(640, 262,
      fig.text(8, 18, L("ANS 状态 = 一摞比特（每格高度 ∝ 比特数）", "ANS state = a stack of bits (height ∝ bits)"), "fig-small fig-muted-text", "start") +
      fig.text(632, 18, L("净增 = x 10 + z 4 − 借走 3 = 11 比特（不是 14）", "net = x 10 + z 4 − 3 borrowed = 11 bits (not 14)"), "fig-small fig-accent-text", "end") +
      seg(xs[0], 0, 8, "", L("已有比特", "earlier bits")) +
      seg(xs[1], 0, 5, "", "") +
      fig.box(xs[1], base - 48, w, 18, "−3", "fig-box-muted") +
      seg(xs[2], 0, 5, "", "") + seg(xs[2], 30, 10, "fig-box-warn", "x: +10") +
      seg(xs[3], 0, 5, "", "") + seg(xs[3], 30, 10, "fig-box-warn", "x: +10") + seg(xs[3], 90, 4, "fig-box-blue", "z: +4") +
      [0, 1, 2].map(i => fig.arrow(xs[i] + w + 10, 180, xs[i + 1] - 10, 180)).join("") +
      fig.line(16, base, 566, base) +
      fig.text(xs[0] + w / 2, 230, L("开始", "start"), "fig-small") +
      fig.text(xs[1] + w / 2, 230, L("① 按 q(z|x) 取出 z", "① pop z with q(z|x)"), "fig-small fig-strong") +
      fig.text(xs[1] + w / 2, 246, L("借走 3 比特", "borrows 3 bits"), "fig-small fig-muted-text") +
      fig.text(xs[2] + w / 2, 230, L("② 按 p(x|z) 放入 x", "② push x with p(x|z)"), "fig-small fig-strong") +
      fig.text(xs[2] + w / 2, 246, L("10 比特", "10 bits"), "fig-small fig-muted-text") +
      fig.text(xs[3] + w / 2, 230, L("③ 按 p(z) 放入 z", "③ push z with p(z)"), "fig-small fig-strong") +
      fig.text(xs[3] + w / 2, 246, L("4 比特", "4 bits"), "fig-small fig-muted-text"),
      L("BB-ANS 编码一张图时比特栈的变化", "How the bit stack changes when BB-ANS codes one image"));
  },
  caption: [
    "数字是示意：选 z 时借走 3 比特（−log₂q(z|x)），编码 x 花 10 比特，编码 z 花 4 比特。直接付费要 14 比特，借来的 3 比特解码时会还回去，所以净增 11。解码按 ③②① 的逆序进行，最后一步把 z 按 q(z|x) 放回，借走的比特原样复原。",
    "Illustrative numbers: choosing z borrows 3 bits (−log₂ q(z|x)), coding x costs 10 bits, coding z costs 4. Paying outright would cost 14; the 3 borrowed bits are returned during decoding, so the net growth is 11. Decoding runs ③②① in reverse, and its last step pushes z back with q(z|x), restoring the borrowed bits exactly.",
  ],
  how: [
    ["训练一个潜变量模型：编码网络给出 q(z|x)，解码网络给出 p(x|z)，再加上 z 的先验 p(z)；z 和 x 都离散化成整数格点。", "Train a latent-variable model: an encoder network gives q(z|x), a decoder network gives p(x|z), plus a prior p(z); z and x are discretized onto integer grids."],
    ["编码一张图：用 ANS 按 q(z|x) 从栈顶“解码”出一个 z（借走比特），再按 p(x|z) 编码 x，按 p(z) 编码 z。", "To code an image: use ANS to “decode” a z off the top of the stack with q(z|x) (borrowing bits), then encode x with p(x|z) and z with p(z)."],
    ["解码时反着来：按 p(z) 取出 z，按 p(x|z) 取出 x，再按 q(z|x) 把 z 编码回去，借的比特就还上了。", "Decoding runs backwards: pop z with p(z), pop x with p(x|z), then encode z back with q(z|x), which returns the borrowed bits."],
    ["一张接一张地编码：上一张图留下的比特正好给下一张“抽签”用。最开始没东西可借，要先垫一些随机比特。", "Code images one after another: the bits left by the previous image fund the next draw. At the very start there is nothing to borrow, so some random bits must be seeded."],
    ["Bit-Swap（Kingma 等，2019）用多层潜变量，并把每层的“借”和“还”交错进行，大大减少了需要预先垫上的比特。", "Bit-Swap (Kingma et al., 2019) uses several layers of latents and interleaves each layer's borrowing and returning, which greatly reduces the bits that must be seeded first."],
  ],
  tradeoff: [
    "只有压一串数据时才划算：第一张图没有“存款”可借，需要额外的初始比特，单独压一张小图时这笔开销很明显。平均退回的比特等于 q(z|x) 的不确定性（熵），若 z 由 x 唯一决定（比如超先验里的 z），就退不回任何比特。BB-ANS 只在 28×28 的 MNIST 手写数字上做了实验；Bit-Swap 扩展到 32×32、64×64 的 ImageNet，大图要切成小块，直到 HiLLoC 才直接处理全尺寸图像；每张图还要跑多次神经网络，速度远慢于 PNG 这类编码器。",
    "It only pays off when compressing a sequence: the first image has nothing to borrow from, so extra initial bits are needed, which hurts when compressing a single small image. On average the refund equals the uncertainty (entropy) of q(z|x); if z is fully determined by x (like the hyperprior's z), nothing comes back. BB-ANS was only tested on 28×28 MNIST digits; Bit-Swap reached 32×32 and 64×64 ImageNet and cut large images into patches, and only HiLLoC handled full-size images directly; each image needs several neural-network passes, far slower than coders like PNG.",
  ],
  legacy: [
    "BB-ANS 把一个近 30 年前的理论变成了能跑的无损编码器，从此“任何 VAE 类模型都能拿来做无损压缩”成为现实。后续有 Bit-Swap、HiLLoC（全尺寸图像）以及把扩散模型用于无损压缩的工作，它们都依赖 ANS 的后进先出特性。另一条路线（L3C 等）选择让辅助变量确定、直接付费，换取简单和速度。",
    "BB-ANS turned a nearly 30-year-old theory into a working lossless coder, making “any VAE-style model can be used for lossless compression” a reality. Follow-ups include Bit-Swap, HiLLoC (full-size images), and work using diffusion models for lossless compression, all relying on ANS's last-in-first-out order. Another line (L3C and others) keeps auxiliary variables deterministic and simply pays for them, trading compression for simplicity and speed.",
  ],
  modules: ["ans", "learned", "entropy"],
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
    "加性耦合只能“平移”不能“缩放”，取整又让训练的梯度有偏差：论文发现层数多到一定程度后再加层反而变差，只能靠加大每层的网络来弥补。所以压缩率不如同时期最好的自回归模型。实验在 32×32、64×64 的小图（CIFAR-10、ImageNet 缩小版）上，那里它胜过 PNG、JPEG 2000、FLIF 和 Bit-Swap，但模型大、需要 GPU。",
    "Additive coupling can only shift, not scale, and rounding biases the training gradients: the paper found that past some depth, adding layers hurts, so it used bigger networks per layer instead. It compresses worse than the best autoregressive models of the time. Experiments were on 32×32 and 64×64 images (CIFAR-10, downscaled ImageNet), where it beat PNG, JPEG 2000, FLIF, and Bit-Swap, but the model is large and needs a GPU.",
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
    ["把图像（按行、按列）拆成偶数位和奇数位，用卷积网络做“预测”与“更新”两步 lifting，得到低频和高频子带；对低频子带重复几层。", "Split the image (along rows, then columns) into even and odd samples, run the two lifting steps, predict and update, with convolutional networks, and get low- and high-frequency subbands; repeat on the low band for several levels."],
    ["无损模式：每步取整、量化步长为 1，系数全是整数，逆变换精确还原像素。", "Lossless mode: round at each step and use quantization step 1; every coefficient is an integer and the inverse transform restores the pixels exactly."],
    ["有损模式：系数除以可调的量化步长再取整，解码端用学到的反量化和后处理网络改善画质；调步长即可调码率。", "Lossy mode: divide the coefficients by an adjustable step and round; at the decoder, learned dequantization and post-processing networks improve quality. Changing the step changes the rate."],
    () => [`子带从粗到细逐个编码：每个系数的概率由${term("context-model", "上下文模型")}给出，它看同一子带里已编码的邻居（类似 PixelCNN），以及由 LSTM 汇总的、先前已编码的子带，输出概率分布，再交给算术编码。`, `Subbands are coded one by one, coarse to fine: a ${term("context-model")} gives each coefficient's probability from already-coded neighbors in the same subband (PixelCNN-style) and from earlier subbands summarized by an LSTM, and that distribution drives an arithmetic coder.`],
  ],
  tradeoff: [
    "网络让变换和熵模型都更准，但计算量远大于 JPEG 2000，自回归上下文也让解码难以并行，在普通 CPU 上很慢。lifting 结构对网络的形状有约束，不如任意神经网络灵活。论文报告：有损模式在 Kodak 上比 BPG 省约 17% 码率；无损模式与 FLIF 相当或略好，并没有大幅领先最好的学习型无损方法。",
    "The networks make both the transform and the entropy model more accurate, but the computation dwarfs JPEG 2000, and the autoregressive context makes decoding hard to parallelize, so it is slow on an ordinary CPU. The lifting structure constrains the network's shape, making it less flexible than an arbitrary neural network. The paper reports about 17% bit savings over BPG on Kodak in lossy mode, and lossless results comparable to or slightly better than FLIF, not a large lead over the best learned lossless methods.",
  ],
  legacy: [
    "它的前身 iWave（2019）只让网络做预测，熵编码沿用 JPEG 2000；iWave++ 把更新也交给网络，并换上学习型上下文模型。它展示了“经典结构 + 学习组件”的路线：保住小波的可逆、多分辨率和渐进传输，又获得学习带来的准确度。后续的 iWaveV3 加入仿射（可缩放）的 lifting，成为 IEEE 1857.11 神经网络图像编码标准的候选方案。",
    "Its predecessor iWave (2019) used a network only for prediction and kept JPEG 2000's entropy coding; iWave++ gave the update step to a network too and added a learned context model. It demonstrated the “classical structure + learned components” route: keep the wavelet's reversibility, multiresolution, and progressive transmission while gaining learned accuracy. Its successor iWaveV3 adds affine (scaling) lifting and became a candidate scheme for the IEEE 1857.11 neural-network image coding standard.",
  ],
  modules: ["wavelet", "learned", "context", "quantization"],
});
