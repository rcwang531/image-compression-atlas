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
    `${term("latent", "潜变量")}模型（如 VAE）用一个隐藏变量 z 描述图像，再在 z 条件下预测像素，常常比直接预测像素准。但要做${term("lossless")}压缩，解码器得先知道 z，于是 z 也要传，而且一张图对应的合理 z 往往很多，任选一个再付全价就是浪费。bits-back 的想法 1990 年代就有（Wallace；Hinton 与 van Camp），Frey 与 Hinton（1996）和 Frey（1997）用算术编码实现过，但算术编码先进先出，“先借后还”的顺序很别扭，只在很小的二值图像上演示过。`,
    `${term("latent", "Latent")}-variable models such as VAEs describe an image with a hidden z and predict pixels given z, often better than predicting pixels directly. But for ${term("lossless")} compression the decoder needs z first, so z must be sent too, and many different z explain the same image reasonably well; picking one and paying full price for it is wasteful. The bits-back idea dates from the 1990s (Wallace; Hinton and van Camp), and Frey and Hinton (1996) and Frey (1997) implemented it with arithmetic coding, but arithmetic coding is first-in-first-out, which makes borrow-then-return awkward; it was only demonstrated on tiny binary images.`,
  ],
  idea: () => [
    `既然很多 z 都说得通，“选哪一个”本身就能携带信息。编码器不是自己挑 z，而是<b>用码流里已有的比特，按${term("posterior")} q(z|x) 去“解码”出一个 z</b>——这一步把那些比特取了出来。解码器最后能重算 q(z|x)，再把 z 按它“编码”回去，那些比特就原样恢复。所以 z 的净开销少了 −log₂q(z|x) 比特，平均下来正好是 VAE 的训练目标（负 ELBO）。下面三节依次讲：为什么 VAE 能做无损压缩、ELBO 和率失真理论的数学联系、以及 Bit-Swap 怎样处理多层潜变量。ANS 后进先出的特点让这个“先借后还”的顺序天然成立：这就是 BB-ANS。`,
    `Since many z fit, the choice of which one can itself carry information. The encoder does not pick z on its own; it <b>“decodes” a z from bits already in the stream, using the ${term("posterior")} q(z|x)</b>, which takes those bits out. At the end the decoder can recompute q(z|x) and “encode” z back with it, restoring those bits exactly. The net cost of z drops by −log₂ q(z|x) bits, and on average the total equals the VAE's training objective (the negative ELBO). The three sections below cover why a VAE can compress losslessly at all, the mathematical link between the ELBO and rate–distortion theory, and how Bit-Swap handles several layers of latents. ANS's last-in-first-out order makes this borrow-then-return sequence work naturally: that is BB-ANS.`,
  ],
  figure: () => {
    const states = [2071, 1553, 2070, 4142, 2070, 1553, 2071];
    const bits = [0, -0.42, 0, 1, 0, -0.42, 0];
    const ops = [
      [L("开始", "start"), L("旧数据的比特", "earlier bits")],
      [L("① 取 z（借）", "① pop z (borrow)"), L("用 q(z|x)", "with q(z|x)")],
      [L("② 放 x", "② push x"), L("用 p(x|z)", "with p(x|z)")],
      [L("③ 放 z", "③ push z"), L("用 p(z)", "with p(z)")],
      [L("④ 取 z", "④ pop z"), L("用 p(z)", "with p(z)")],
      [L("⑤ 取 x", "⑤ pop x"), L("用 p(x|z)", "with p(x|z)")],
      [L("⑥ 放回 z（还）", "⑥ push z (repay)"), L("用 q(z|x)", "with q(z|x)")],
    ];
    const cx = i => 58 + i * 88, base = 162, unit = 60;
    let body = fig.text(8, 16, L("ANS 状态（一个整数）在每一步的值；柱 = 相对开始多出的比特", "The ANS state (one integer) after each step; bars = bits relative to the start"), "fig-small fig-muted-text", "start") +
      fig.text(cx(1.5), 38, L("编码器", "Encoder"), "fig-strong") + fig.text(cx(5), 38, L("解码器", "Decoder"), "fig-strong") +
      fig.line(cx(3.5), 28, cx(3.5), 236, "fig-dashed") + fig.line(16, base, 630, base);
    states.forEach((v, i) => {
      const b = bits[i], x = cx(i);
      body += fig.box(x - 34, 50, 68, 26, String(v), i === 3 ? "fig-box-accent" : i === 0 || i === 6 ? "fig-box-blue" : "");
      if (b > 0) body += fig.box(x - 16, base - b * unit, 32, b * unit, "", "fig-box-accent") + fig.text(x, base - b * unit - 6, "+1.00", "fig-small fig-accent-text");
      if (b < 0) body += fig.box(x - 16, base, 32, -b * unit, "", "fig-box-warn") + fig.text(x + 20, base + 17, "−0.42", "fig-small", "start");
      if (b === 0) body += fig.text(x, base - 6, "0", "fig-small fig-muted-text");
      body += fig.text(x, 218, ops[i][0], "fig-small fig-strong") + fig.text(x, 232, ops[i][1], "fig-small fig-muted-text");
    });
    body += fig.text(cx(1), 105, L("借走 0.42", "0.42 borrowed"), "fig-small") +
      fig.text(cx(6), 105, L("原样还回", "returned exactly"), "fig-small") +
      fig.text(cx(0) - 34, 258, L("发出 4142 = 2 × 2071：多 1 比特 = −log₂ p(x)", "sends 4142 = 2 × 2071: +1 bit = −log₂ p(x)"), "fig-small fig-accent-text", "start") +
      fig.text(cx(4) - 34, 258, L("回到 2071：借的比特还上了", "back at 2071: borrowed bits repaid"), "fig-small fig-accent-text", "start");
    return figSvg(640, 268, body, L("BB-ANS 编码和解码一个符号时 ANS 状态的变化（真实整数）", "The ANS state while BB-ANS encodes and decodes one symbol (real integers)"));
  },
  caption: [
    "真实的 rANS 整数（每行 8 格，规则同 ANS 一节）。栈里原有 2071（更早数据的编码），要发送 x = B；z 有两个取值，q(z|B) 给 z=1 的概率是 6/8。① 编码器用 q(z|x) 对状态做一次<b>解码</b>：2071 落在属于 z=1 的列里，于是“抽”出 z=1，状态降到 1553，借走 0.42 比特。②③ 照常编码 x 和 z，得到 4142，正好比开始多 1 比特 = −log₂ p(B)；不借的话要多 1.42 比特。解码器按相反顺序 ④⑤ 取出 z 和 x；⑥ 此时它已知道 x，就能用同一张 q(z|x) 把 z 编码回去，状态恢复成 2071，旧数据可以接着解码。下方“动手试试”可以逐步走一遍并换不同的起始比特。",
    "Real rANS integers (rows of 8 cells, the same rule as the ANS lesson). The stack already holds 2071 (the code of earlier data), and we send x = B; z has two values, and q(z|B) gives z=1 probability 6/8. ① The encoder <b>decodes</b> the state with q(z|x): 2071 sits in a column owned by z=1, so it “draws” z=1 and the state drops to 1553, borrowing 0.42 bits. ②③ encode x and z as usual, giving 4142: exactly 1 bit more than the start, = −log₂ p(B); without borrowing it would be 1.42 bits. The decoder runs backwards: ④⑤ pop z and x; ⑥ now that it knows x, it uses the same q(z|x) to encode z back, the state is 2071 again, and the earlier data can be decoded next. The “Try it” section below steps through this and lets you change the starting bits.",
  ],
  how: [
    ["训练一个潜变量模型：编码网络给出 q(z|x)，解码网络给出 p(x|z)，再加上 z 的先验 p(z)；z 和 x 都离散化成整数格点。", "Train a latent-variable model: an encoder network gives q(z|x), a decoder network gives p(x|z), plus a prior p(z); z and x are discretized onto integer grids."],
    ["编码一张图：用 ANS 按 q(z|x) 从栈顶“解码”出一个 z（借走比特），再按 p(x|z) 编码 x，按 p(z) 编码 z。", "To code an image: use ANS to “decode” a z off the top of the stack with q(z|x) (borrowing bits), then encode x with p(x|z) and z with p(z)."],
    ["解码时反着来：按 p(z) 取出 z，按 p(x|z) 取出 x，再按 q(z|x) 把 z 编码回去，借的比特就还上了。", "Decoding runs backwards: pop z with p(z), pop x with p(x|z), then encode z back with q(z|x), which returns the borrowed bits."],
    ["一张接一张地编码：上一张图留下的比特正好给下一张“抽签”用。最开始没东西可借，要先垫一些随机比特。", "Code images one after another: the bits left by the previous image fund the next draw. At the very start there is nothing to borrow, so some random bits must be seeded."],
    ["Bit-Swap（Kingma 等，2019）用多层潜变量，并把每层的“借”和“还”交错进行：抽一层就立刻放回下面一层。码长不变，但需要预先垫上的比特从“每层之和”降到接近“第一层”（见下文）。", "Bit-Swap (Kingma et al., 2019) uses several layers of latents and interleaves each layer's borrowing and returning: draw a layer, then immediately push the one below. The code length is unchanged, but the bits that must be seeded first drop from the sum over all layers to roughly the first layer's (see below)."],
  ],
  deep: [
    {
      id: "why-vae",
      title: ["为什么 VAE 能做无损压缩", "Why a VAE can compress losslessly"],
      body: () => {
        const m = (html, lbl) => '<div class="math">' + (lbl ? '<span class="lbl">' + lbl + "</span>" : "") + html + "</div>";
        return [
          `<p>无损压缩对模型只有一个要求：对每一张<b>精确的</b>图像 x 给出一个概率 p(x)，并且解码器能算出同一个数。然后 ANS 花约 −log₂ p(x) 比特，解码器逐比特还原 x。“无损”是编码方式的性质，不是模型画得准不准：VAE 的重建图可能是模糊的，但它从来不是输出，它只用来决定概率。</p>
          <p>VAE 正好有这些零件：隐藏代码 z 的${term("distribution", "先验")} p(z)，以及一个解码网络：给定 z，它对每个像素的 256 种可能值各给一个概率 p(x|z)。所以只要知道 z，x 本身就能被精确编码。模型给这张图的概率要把所有 z 都加起来：</p>
          ${m("p(x) = Σ<sub>z</sub> p(z) · p(x|z)", "模型对图像 x 的概率")}
          <p>这个和有天文数字那么多项，没人能算出 p(x) 交给编码器。能算的只是<b>某一个</b> z 的代价。最直接的两段式编码“先发 z，再按 z 发 x”要花 −log₂ p(z) − log₂ p(x|z)，不会少于 −log₂ p(x)，通常还更多：很多个 z 都能解释同一张图，两段式编码却像是必须告诉解码器“是哪一个”，而其实哪个都行。</p>
          <p>bits-back 把这个被浪费的“选择”变成一条免费的信道：编码器让栈上已有的比特来选 z（按编码网络给出的${term("posterior")} q(z|x) 抽样），解码器最后把这些比特还原。平均下来：</p>
          ${m('期望码长 = 𝔼<sub>z∼q(z|x)</sub>[ <span class="d">−log₂ p(x|z)</span> + <span class="r">−log₂ p(z)</span> + <span class="k">log₂ q(z|x)</span> ] = −ELBO(x)<br>= −log₂ p(x) + KL( q(z|x) ‖ p(z|x) ) ≥ −log₂ p(x)',
            '<span class="d">付 x</span> · <span class="r">付 z</span> · <span class="k">退回抽签用的比特</span>')}
          <p>比理想值多出的，恰好是 VAE 训练本来就在缩小的那个 ${term("kl-divergence", "KL")} 差距：<b>最大化 ELBO 就是最小化文件大小</b>。一个实际细节：z 是连续的，BB-ANS 把它切成很细的小格。先验的编码和后验的退款都会多出同一个“格宽”项，在净码长里互相抵消；格子切得越细，只是开头需要预先垫的比特更多。</p>`,
          `<p>Lossless compression asks only one thing of a model: a probability p(x) for every <b>exact</b> image x, which the decoder can recompute. Then ANS spends about −log₂ p(x) bits and the decoder rebuilds x bit for bit. “Lossless” is a property of the coding, not of how good the model's pictures look: a VAE's reconstructions may be blurry, but they are never the output. They only shape the probabilities.</p>
          <p>A VAE has the parts: a prior ${term("distribution")} p(z) over a hidden code z, and a decoder network that, given z, gives a probability p(x|z) to each of the 256 possible values of every pixel. So once z is known, x itself can be coded exactly. The model's probability of the image sums over every possible z:</p>
          ${m("p(x) = Σ<sub>z</sub> p(z) · p(x|z)", "the model's probability of image x")}
          <p>That sum has astronomically many terms, so nobody can compute p(x) and hand it to the coder. What we can compute is the cost for <b>one</b> particular z. The obvious two-part code, “send z, then send x given z”, costs −log₂ p(z) − log₂ p(x|z), which is never less than −log₂ p(x) and usually more: many z explain the same image, yet the two-part code pays as if the decoder had to be told which one, when any of them would do.</p>
          <p>Bits-back turns that wasted choice into a free channel. The encoder lets bits already on the stack choose z, by sampling from the encoder network's ${term("posterior")} q(z|x), and the decoder recovers those bits at the end. On average:</p>
          ${m('expected length = 𝔼<sub>z∼q(z|x)</sub>[ <span class="d">−log₂ p(x|z)</span> + <span class="r">−log₂ p(z)</span> + <span class="k">log₂ q(z|x)</span> ] = −ELBO(x)<br>= −log₂ p(x) + KL( q(z|x) ‖ p(z|x) ) ≥ −log₂ p(x)',
            '<span class="d">pay for x</span> · <span class="r">pay for z</span> · <span class="k">get back the bits used to choose z</span>')}
          <p>The overhead above the ideal is exactly the ${term("kl-divergence", "KL")} gap that VAE training already shrinks: <b>maximizing the ELBO is minimizing the file size</b>. One practical detail: z is continuous, so BB-ANS chops it into fine buckets. The prior code and the posterior refund both pick up the same bucket-width term, which cancels in the net length; finer buckets only raise the bits needed at the very start.</p>`,
        ];
      },
    },
    {
      id: "elbo-rd",
      title: ["数学桥梁：ELBO 与率失真理论", "The math bridge: the ELBO and rate–distortion theory"],
      body: () => {
        const m = (html, lbl) => '<div class="math">' + (lbl ? '<span class="lbl">' + lbl + "</span>" : "") + html + "</div>";
        return [
          `<p>把同样三项换一种分组：</p>
          ${m('−ELBO(x) = <span class="d">𝔼<sub>q</sub>[ −log₂ p(x|z) ]</span> + <span class="r">KL( q(z|x) ‖ p(z) )</span> = <span class="d">D</span> + <span class="r">R</span>', '<span class="d">D：失真（以比特计）</span> · <span class="r">R：码率</span>')}
          <p><b class="r">码率 R</b> 是 z 在退款之后的净价：KL(q‖p) = 𝔼<sub>q</sub>[−log₂ p(z)] − H(q) = “付 z” − “退回的比特”。bits-back 正是让 KL 项<b>真的变成码长</b>的机制。<b class="d">失真 D</b> 是知道 z 以后还要多少比特才能把 x 精确定下来，也就是“x 离 z 预测的样子有多远”，用比特来量。若解码器是均值为 μ(z)、方差为 σ² 的高斯分布：</p>
          ${m('−log₂ p(x|z) = ‖x − μ(z)‖² / (2σ² ln 2) + 常数', "所以 D 就是换了单位的均方误差（MSE）")}
          <p>于是两类压缩其实是<b>同一个目标的两种读法</b>：</p>
          <ul>
            <li><b>无损（BB-ANS）</b>：R 的比特和 D 的比特都发。解码器得到精确的 x，文件大小 = R + D = −ELBO。</li>
            <li><b>有损（Ballé 等 2017；超先验 2018）</b>：只发 R 的比特，D 的比特不发，解码器直接输出 μ(z)，接受误差。它们的损失 R + λ·MSE 正是一个 −ELBO（差一个常数）：高斯的方差由 λ 决定（σ² = 1/(2λ)），而量化（训练时用加均匀噪声近似）让 q(z|x) 成为一个宽度为 1 的“方盒”。宽度为 1 的均匀分布（微分）熵为 0，没有可退的比特，码率就只剩 −log₂ p(ỹ)。这就是超先验这类编码器从 bits-back 里拿不到好处的原因。</li>
          </ul>
          <div class="table-wrap"><table><thead><tr><th>方法</th><th class="r">码率项</th><th class="d">失真项</th><th>权重</th><th>发什么</th></tr></thead><tbody>
            <tr><td>VAE 训练（−ELBO）</td><td>KL(q‖p(z))</td><td>𝔼[−log p(x|z)]</td><td>1 : 1</td><td>——（只是训练）</td></tr>
            <tr><td>β-VAE</td><td>β · KL</td><td>𝔼[−log p(x|z)]</td><td>β : 1</td><td>——</td></tr>
            <tr><td>Ballé 有损编码器</td><td>𝔼[−log₂ p(ỹ)]（q 为方盒，无退款）</td><td>λ · MSE</td><td>1 : λ</td><td>只发 R</td></tr>
            <tr><td>BB-ANS 无损</td><td>KL（付 z − 退款）</td><td>𝔼[−log₂ p(x|z)]，真的付出去</td><td>1 : 1</td><td>R 和 D 都发</td></tr>
          </tbody></table></div>
          <p>${term("rate-distortion", "率失真理论")}给出极限。Shannon 的 R(D) 是“平均失真不超过 D 时，每张图最少要多少比特”：R(D) = min I(X;Z)，在所有满足 𝔼[d] ≤ D 的编码方式中取最小。对数据取平均后，VAE 的码率项是互信息 I(X;Z) 的上界（先验等于所有后验的平均时取等号）。当 D 按上面那样用比特来量时，Alemi 等（2018）证明：</p>
          ${m("H − D ≤ I(X;Z) ≤ R", "H：数据本身的熵")}
          <p>移项得 D + R ≥ H：−ELBO 永远不可能低于数据的真实熵，这正是无损压缩的极限。给两项不同的权重（β-VAE 的 D + β·R，有损编码器的 R + λ·D），模型就沿着一条率失真曲线滑动；β = 1 是唯一一个让目标<b>恰好等于无损文件大小</b>的权重。</p>`,
          `<p>Group the same three terms differently:</p>
          ${m('−ELBO(x) = <span class="d">𝔼<sub>q</sub>[ −log₂ p(x|z) ]</span> + <span class="r">KL( q(z|x) ‖ p(z) )</span> = <span class="d">D</span> + <span class="r">R</span>', '<span class="d">D: distortion (in bits)</span> · <span class="r">R: rate</span>')}
          <p><b class="r">Rate R</b> is what z costs after the refund: KL(q‖p) = 𝔼<sub>q</sub>[−log₂ p(z)] − H(q) = “pay for z” − “bits back”. Bits-back is the mechanism that makes the KL term <b>an actual code length</b>. <b class="d">Distortion D</b> is how many more bits are needed, once z is known, to pin down the exact x: how far x is from what z predicts, measured in bits. If the decoder is a Gaussian with mean μ(z) and variance σ²:</p>
          ${m('−log₂ p(x|z) = ‖x − μ(z)‖² / (2σ² ln 2) + const', "so D is mean squared error (MSE) in different units")}
          <p>So the two kinds of compression are <b>one objective read two ways</b>:</p>
          <ul>
            <li><b>Lossless (BB-ANS)</b>: send both the R bits and the D bits. The decoder gets x exactly, and the file size is R + D = −ELBO.</li>
            <li><b>Lossy (Ballé et al. 2017; hyperprior 2018)</b>: send only the R bits and skip the D bits; the decoder outputs μ(z) and accepts the error. Their loss R + λ·MSE is a −ELBO up to a constant: the Gaussian's variance is set by λ (σ² = 1/(2λ)), and quantization (approximated in training by adding uniform noise) makes q(z|x) a box of width 1. A width-1 uniform distribution has zero (differential) entropy, so there are no bits to refund and the rate is just −log₂ p(ỹ). That is why hyperprior-style codecs gain nothing from bits-back.</li>
          </ul>
          <div class="table-wrap"><table><thead><tr><th>Method</th><th class="r">Rate term</th><th class="d">Distortion term</th><th>Weights</th><th>What is sent</th></tr></thead><tbody>
            <tr><td>VAE training (−ELBO)</td><td>KL(q‖p(z))</td><td>𝔼[−log p(x|z)]</td><td>1 : 1</td><td>nothing (training only)</td></tr>
            <tr><td>β-VAE</td><td>β · KL</td><td>𝔼[−log p(x|z)]</td><td>β : 1</td><td>nothing</td></tr>
            <tr><td>Ballé lossy codec</td><td>𝔼[−log₂ p(ỹ)] (box-shaped q, no refund)</td><td>λ · MSE</td><td>1 : λ</td><td>R only</td></tr>
            <tr><td>BB-ANS lossless</td><td>KL (pay for z − refund)</td><td>𝔼[−log₂ p(x|z)], actually paid</td><td>1 : 1</td><td>R and D</td></tr>
          </tbody></table></div>
          <p>${term("rate-distortion", "Rate–distortion theory")} supplies the limit. Shannon's R(D) is the fewest bits per image for an average distortion of at most D: R(D) = min I(X;Z), over all encoders with 𝔼[d] ≤ D. Averaged over the data, the VAE's rate term is an upper bound on the mutual information I(X;Z), with equality when the prior equals the average of all the posteriors. With D measured in bits as above, Alemi et al. (2018) show:</p>
          ${m("H − D ≤ I(X;Z) ≤ R", "H: the entropy of the data itself")}
          <p>Rearranged, D + R ≥ H: the −ELBO can never go below the true entropy of the data, which is exactly the lossless limit. Weighting the two terms differently (β-VAE's D + β·R, a lossy codec's R + λ·D) slides the model along a rate–distortion curve; β = 1 is the one weighting whose objective <b>equals the lossless file size</b>.</p>`,
        ];
      },
      figure: () => figSvg(640, 232,
        fig.text(320, 20, L("同一个 −ELBO，两种用法", "One −ELBO, two uses"), "fig-strong") +
        fig.box(150, 34, 130, 36, "R = KL(q‖p(z))", "fig-box-blue") +
        fig.box(280, 34, 210, 36, "D = 𝔼[−log₂ p(x|z)]", "fig-box-warn") +
        fig.text(495, 57, "= −ELBO", "fig-small", "start") +
        fig.arrow(240, 74, 170, 124) + fig.arrow(400, 74, 470, 124) +
        fig.box(30, 128, 270, 86, "") + fig.box(340, 128, 270, 86, "", "fig-box-muted") +
        fig.text(165, 152, L("无损（BB-ANS）", "Lossless (BB-ANS)"), "fig-strong") +
        fig.text(165, 176, L("发 R + D 比特", "send R + D bits"), "fig-small") +
        fig.text(165, 198, L("解码器得到精确的 x", "decoder gets exactly x"), "fig-small fig-accent-text") +
        fig.text(475, 152, L("有损（Ballé 等）", "Lossy (Ballé et al.)"), "fig-strong") +
        fig.text(475, 176, L("只发 R 比特，D 不发", "send R bits, drop D"), "fig-small") +
        fig.text(475, 198, L("解码器输出 x̂ ≈ x，λ 调节取舍", "decoder outputs x̂ ≈ x; λ sets the trade-off"), "fig-small fig-muted-text"),
        L("ELBO 的两项在无损和有损压缩中的角色", "The roles of the ELBO's two terms in lossless and lossy compression")),
      caption: [
        "蓝色的 R 是潜变量 z 的净成本，橙色的 D 是“知道 z 以后，精确描述 x 还要多少比特”。无损压缩两部分都付；有损压缩只付 R，把 D 换成看得见的误差。",
        "Blue R is the net cost of the latent z; orange D is how many more bits it takes to describe x exactly once z is known. Lossless compression pays both; lossy compression pays only R and turns D into visible error.",
      ],
    },
    {
      id: "bit-swap",
      title: ["Bit-Swap：一层一层地借和还", "Bit-Swap: borrow and repay layer by layer"],
      body: () => {
        const m = (html, lbl) => '<div class="math">' + (lbl ? '<span class="lbl">' + lbl + "</span>" : "") + html + "</div>";
        return [
          `<p>能把图像建模得好的 VAE 通常有好几层潜变量：x ← z₁ ← z₂ ← … ← z<sub>L</sub>，每一层只由上面一层生成（马尔可夫链）。BB-ANS 把它们当成一个大 z：先把所有层都按后验抽出来，再依次放回 x 和各层。每次抽都从栈上拿走比特，所以在放回任何东西之前，栈上必须已经有：</p>
          ${m("N<sub>init</sub>(BB-ANS) = Σ<sub>i</sub> −log₂ q(z<sub>i+1</sub> | z<sub>i</sub>)，其中 z₀ = x", "每一层抽签的比特都要预先垫上")}
          <p>Bit-Swap（Kingma、Abbeel 与 Ho，2019）注意到：因为是链式结构，只要 z<sub>i+1</sub> 抽出来了，z<sub>i</sub> 就可以立刻放回。顺序变成：按 q(z₁|x) 抽 z₁，按 p(x|z₁) 放 x；按 q(z₂|z₁) 抽 z₂，按 p(z₁|z₂) 放 z₁；……最后按 p(z<sub>L</sub>) 放 z<sub>L</sub>。每次“放”都在下一次“抽”之前把栈补上。论文证明它需要的初始比特<b>永远不超过 BB-ANS</b>，上界是第一层抽签的比特，再加上那些“抽的比特多于前一步刚放入的比特”的层的差额；在实际模型里，这接近只有第一层。</p>
          <p>净码长不变（仍是 −ELBO），省下的只是开头那笔“押金”。压一长串图像时押金只付一次，影响不大；压单张图时它就是纯开销，层数越多 Bit-Swap 省得越多。下面的“动手试试”可以直接看栈的高度怎么变化。</p>`,
          `<p>VAEs that model images well usually stack several layers of latents: x ← z₁ ← z₂ ← … ← z<sub>L</sub>, each layer generated only from the one above (a Markov chain). BB-ANS treats them as one big z: it draws every layer from the posterior first, and only then pushes x and the layers back. Every draw takes bits off the stack, so before anything is pushed the stack must already hold</p>
          ${m("N<sub>init</sub>(BB-ANS) = Σ<sub>i</sub> −log₂ q(z<sub>i+1</sub> | z<sub>i</sub>),  with z₀ = x", "every layer's draw has to be covered up front")}
          <p>Bit-Swap (Kingma, Abbeel and Ho, 2019) notices that, thanks to the chain structure, z<sub>i</sub> can be pushed as soon as z<sub>i+1</sub> has been drawn. The order becomes: draw z₁ with q(z₁|x), push x with p(x|z₁); draw z₂ with q(z₂|z₁), push z₁ with p(z₁|z₂); …; finally push z<sub>L</sub> with p(z<sub>L</sub>). Each push refills the stack before the next draw empties it. The paper proves the initial bits are <b>never more than BB-ANS's</b>, bounded by the first layer's draw plus, for any later layer, how much its draw exceeds what was pushed just before it; in practical models that is close to the first layer alone.</p>
          <p>The net length is unchanged (still the −ELBO); what shrinks is the up-front “deposit”. For a long sequence of images the deposit is paid once and hardly matters; for a single image it is pure overhead, and the more layers, the more Bit-Swap saves. The “Try it” section below shows the stack height directly.</p>`,
        ];
      },
    },
  ],
  tradeoff: [
    "只有压一串数据时才划算：第一张图没有“存款”可借，需要额外的初始比特，单独压一张小图时这笔开销很明显。平均退回的比特等于 q(z|x) 的不确定性（熵），若 z 由 x 唯一决定（比如超先验里的 z），就退不回任何比特。BB-ANS 只在 28×28 的 MNIST 手写数字上做了实验；Bit-Swap 扩展到 CIFAR-10 和 32×32 的 ImageNet，全尺寸图像要切成 32×32 的小块来压；直到 HiLLoC（2020，BB-ANS 的全卷积扩展）才直接处理任意尺寸的图像；每张图还要跑多次神经网络，速度远慢于 PNG 这类编码器。",
    "It only pays off when compressing a sequence: the first image has nothing to borrow from, so extra initial bits are needed, which hurts when compressing a single small image. On average the refund equals the uncertainty (entropy) of q(z|x); if z is fully determined by x (like the hyperprior's z), nothing comes back. BB-ANS was only tested on 28×28 MNIST digits; Bit-Swap reached CIFAR-10 and 32×32 ImageNet and coded full-size images by cutting them into 32×32 blocks; only HiLLoC (2020, a fully convolutional extension of BB-ANS) coded images of any size directly; each image needs several neural-network passes, far slower than coders like PNG.",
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
