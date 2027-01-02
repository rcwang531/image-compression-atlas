"use strict";

/* What came after BB-ANS: bits-back for flows (local bits-back), for full-size images
   (HiLLoC), and with a tighter bound (Monte Carlo bits-back). Bit-Swap is on the BB-ANS page. */

defineTerms({
  "normalizing-flow": {
    zh: ["标准化流", "一种可逆的神经网络：把数据 x 一对一地变成服从简单分布（如钟形曲线）的 z，因此能精确算出 p(x)。"],
    en: ["Normalizing flow", "A reversible neural network that maps data x one-to-one to a z with a simple distribution (such as a bell curve), so p(x) can be computed exactly.", "normalizing flow"],
  },
  "jacobian": {
    zh: ["雅可比矩阵", "多维函数的“斜率”：一张表，写着每个输入稍微变一点时，每个输出变多少。"],
    en: ["Jacobian", "The “slope” of a function with many inputs and outputs: a table of how much each output changes when each input changes a little.", "Jacobian"],
  },
  "initial-bits": {
    zh: ["初始比特", "bits-back 编码第一个数据之前，栈上必须先有的比特，供第一次“借”使用。"],
    en: ["Initial bits", "The bits that must already be on the stack before bits-back codes its first item, so that there is something to borrow.", "initial bits"],
  },
});

defineEntry("local-bits-back", {
  short: ["Local Bits-Back", "Local bits-back"],
  parentNotes: {
    "bits-back": ["沿用 BB-ANS 的三步：借比特抽出 z，编码 x，再编码 z。不同的是 q(z|x) 不用另外训练，而是由流模型在 x 附近的斜率直接算出来。", "It keeps BB-ANS's three steps: borrow bits to draw z, encode x, encode z. The difference is that q(z|x) is not a trained network: it is computed from the slope of the flow near x."],
  },
  hook: [
    "让连续的流模型也能做无损压缩：不直接传取整后的 f(x)，而是在它附近借比特抽一个 z，多付的精度再还回来。",
    "Lets continuous flow models compress losslessly: instead of sending a rounded f(x), borrow bits to draw a z near it, and get the extra precision refunded.",
  ],
  problem: () => [
    `${term("normalizing-flow", "标准化流")}用可逆网络 f 把图像 x 变成 z = f(x)，能精确算出 p(x)，看上去是理想的压缩模型。但 z 是实数，写进文件前必须取整，而取整后的 z 经过 f 的逆往往回不到原来的 x。把 z 存得很细虽然可以保证还原，却要为每个数多付许多比特。<a class="text-link" href="#method/idf">整数离散流</a>的办法是让每一层都把整数一对一地变成整数；Ho、Lohn 与 Abbeel（2019）则想直接使用已经训练好的连续流。`,
    `A ${term("normalizing-flow")} turns an image x into z = f(x) with a reversible network and gives p(x) exactly, which looks ideal for compression. But z is a real number and must be rounded before it goes into a file, and the inverse of f then often fails to land on the original x. Storing z very finely fixes that, at the price of many extra bits per number. <a class="text-link" href="#method/idf">Integer discrete flows</a> make every layer map integers one-to-one to integers; Ho, Lohn and Abbeel (2019) wanted to use continuous flows that were already trained.`,
  ],
  idea: () => [
    `在很小的范围内，任何光滑函数都近似一条直线。所以在 x 周围放一小团噪声，经过 f 之后就是 f(x) 周围一团被拉伸的噪声，拉伸多少由 f 的斜率（多维时是${term("jacobian", "雅可比矩阵")} J）决定。把这团噪声当作 q(z|x)，就能套用 bits-back：z 存得再细，多出的精度也只是“借来的”比特，解码时会还回去。噪声足够小时，净码长就等于流模型给出的理想值 −log₂ p(x)（x 按网格精度计）。`,
    `Over a tiny range, every smooth function is almost a straight line. So a small cloud of noise around x becomes, after f, a stretched cloud around f(x), and the stretch is given by the slope of f (with many dimensions, its ${term("jacobian")} J). Use that cloud as q(z|x) and bits-back applies: however finely z is stored, the extra precision is only borrowed, and decoding returns it. When the noise is small enough, the net length equals the flow's ideal −log₂ p(x) (with x counted at its grid precision).`,
  ],
  figure: () => {
    const bell = (cx, base, w, h) => { let d = ""; for (let i = -30; i <= 30; i++) d += (i === -30 ? "M" : " L") + (cx + i / 10 * w).toFixed(1) + " " + (base - h * Math.exp(-((i / 10) ** 2) / 2)).toFixed(1); return d; };
    let body = fig.text(130, 22, L("数据 x", "data x"), "fig-strong") + fig.text(490, 22, L("隐藏的 z", "hidden z"), "fig-strong") +
      fig.line(30, 110, 230, 110) + fig.path(bell(130, 110, 12, 62)) + fig.text(130, 128, "x", "fig-small") +
      fig.line(380, 110, 600, 110) + fig.path(bell(490, 110, 28, 27)) + fig.text(490, 128, "f(x)", "fig-small") +
      fig.arrow(245, 80, 365, 80) + fig.text(305, 70, "f", "fig-strong") + fig.text(305, 98, L("按斜率拉伸", "stretched by the slope"), "fig-small fig-muted-text") +
      fig.text(130, 144, L("宽度 σ", "width σ"), "fig-small fig-muted-text") + fig.text(490, 144, L("宽度 σ × 斜率", "width σ × slope"), "fig-small fig-muted-text");
    const rows = [[L("借 z", "borrow z"), -5.55, "fig-box-warn"], [L("按 z 付 x", "pay x given z"), 6.51, "fig-box-blue"], [L("付 z", "pay z"), 13.37, "fig-box-blue"], [L("净 = 理想值", "net = ideal"), 14.33, "fig-box-accent"]];
    rows.forEach(([name, v, cls], i) => {
      const y = 166 + i * 24, w = Math.abs(v) * 22;
      body += fig.text(180, y + 13, name, "fig-small", "end") + fig.box(v < 0 ? 322 - w : 322, y, w, 17, "", cls) +
        fig.text(v < 0 ? 330 : 330 + w, y + 13, (v < 0 ? "−" : "") + Math.abs(v).toFixed(2), "fig-small", "start");
    });
    body += fig.line(322, 160, 322, 262);
    return figSvg(680, 270, body, L("x 附近的小噪声经过 f 变成 f(x) 附近被拉伸的噪声，下方是比特账单", "Small noise around x becomes stretched noise around f(x); the bill in bits is below"));
  },
  caption: [
    "上：x 附近宽度为 σ 的噪声，经过 f 后变成 f(x) 附近的噪声，宽度乘上 f 在 x 处的斜率。下：本页 Python 示例里 x = 1 的账单（单位：比特）。借走 5.55，按 z 付 x 花 6.51，付 z 花 13.37，净 14.33，和流模型的理想值一致。",
    "Top: noise of width σ around x becomes noise around f(x), with its width multiplied by the slope of f at x. Bottom: the bill for x = 1 in this page's Python example, in bits. Borrow 5.55, pay 6.51 for x given z, pay 13.37 for z: 14.33 net, the same as the flow's ideal.",
  ],
  how: [
    ["拿一个训练好的流模型 f，不需要重新训练。论文用的是 Flow++。", "Take a trained flow f; no retraining is needed. The paper uses Flow++."],
    ["用 ANS 从栈上借比特，在 f(x) 附近抽一个 z，噪声的协方差是 σ²JJᵀ。", "Use ANS to borrow bits from the stack and draw a z near f(x), with noise covariance σ²JJᵀ."],
    ["在 f⁻¹(z) 附近用宽度为 σ 的钟形曲线编码 x，再用先验编码 z。", "Encode x with a bell curve of width σ around f⁻¹(z), then encode z with the prior."],
    ["直接处理 J 太慢（时间按维数的三次方增长）。流模型由许多简单的层组成，所以逐层借还；对 RealNVP 这类耦合层，时间只按维数线性增长，编码和解码都能并行。", "Handling J directly is too slow (time grows with the cube of the dimension). Flows are built from many simple layers, so borrow and repay layer by layer; for coupling layers of the RealNVP kind the time grows only linearly, and both directions run in parallel."],
    ["图像是整数，而流处理的是实数，所以再加一次 bits-back，用来选出整数后面的小数部分。", "Images are integers but flows work on real numbers, so one more bits-back step picks the fractional part to add to each integer."],
  ],
  tradeoff: [
    "起步很贵。为了让“直线近似”足够准，噪声要很窄，网格要更细，借的比特也就更多：论文在 32×32 的 ImageNet 上每个维度约需 40 比特的初始比特，而 Bit-Swap 约 2.5。这些比特虽然会还回来，却必须先有，所以只压几张图时不划算。论文报告的净码长不包含它们。",
    "Starting is expensive. The straight-line approximation needs narrow noise, narrow noise needs a finer grid, and a finer grid means borrowing more: about 40 initial bits per dimension on 32×32 ImageNet, against about 2.5 for Bit-Swap. They are returned, but they have to exist first, so coding only a few images does not pay. The net lengths the paper reports do not include them.",
  ],
  legacy: () => [
    `论文报告的净码长几乎等于 Flow++ 的理论值：CIFAR-10 为 3.118 比特/维（理论 3.116），32×32 ImageNet 为 3.875（理论 3.871）。在 <a class="text-link" href="#method/hilloc">HiLLoC</a> 论文的对比表里，它在三个小图数据集上的数字是最低的。它说明“模型是连续的”并不妨碍精确还原。`,
    `The net lengths reported are almost exactly Flow++'s theoretical ones: 3.118 bits per dimension on CIFAR-10 (theory 3.116) and 3.875 on 32×32 ImageNet (theory 3.871). In the comparison table of the <a class="text-link" href="#method/hilloc">HiLLoC</a> paper it has the lowest numbers on all three small-image datasets. It showed that a continuous model is no obstacle to exact reconstruction.`,
  ],
  modules: ["ans", "bayes", "learned"],
});

defineEntry("hilloc", {
  short: ["HiLLoC", "HiLLoC"],
  parentNotes: {
    "bits-back": ["直接沿用 BB-ANS 的借还顺序，再解决把它用到大图上的三个障碍：图像尺寸、多层潜变量的取整，以及初始比特。", "It uses BB-ANS's borrow-and-repay order as is, and removes three obstacles to using it on large images: image size, rounding many layers of latents, and the initial bits."],
    vae: ["模型是一个有 24 层潜变量的卷积 VAE（ResNet VAE），训练目标仍以 −ELBO 为主（各层 KL 设了下限，即 free bits），而 −ELBO 就是最后的平均文件大小。", "The model is a convolutional VAE with 24 layers of latents (a ResNet VAE), still trained essentially on the −ELBO (with a floor on each KL term, known as free bits), and the −ELBO is the average file size in the end."],
  },
  hook: [
    "把 BB-ANS 用到任意尺寸的真实照片上：只用卷积的 VAE 只在 32×32 小图上训练，却能直接压缩整张大图。",
    "Takes BB-ANS to real photos of any size: a VAE made only of convolutions is trained on 32×32 thumbnails, yet compresses whole large images directly.",
  ],
  problem: () => [
    `<a class="text-link" href="#method/bits-back">BB-ANS</a> 只在 28×28 的手写数字上试过，Bit-Swap 也要把大图切成 32×32 的小块，块与块之间的联系就用不上了。要直接压缩大图，有三个障碍：网络通常只接受固定尺寸；潜变量是实数，层数一多，很难事先为每一层定好取整的格子；第一张图需要大量${term("initial-bits", "初始比特")}，图越大越多。`,
    `<a class="text-link" href="#method/bits-back">BB-ANS</a> had only been tried on 28×28 digits, and Bit-Swap cut large images into 32×32 blocks, losing whatever the blocks have in common. Three things stood in the way of coding large images directly: networks usually accept one fixed size; latents are real numbers, and with many layers it is hard to fix good rounding buckets for each in advance; and the first image needs many ${term("initial-bits")}, more for a larger image.`,
  ],
  idea: () => [
    `<b>尺寸：</b>网络只用卷积，也就是同一条小规则在图上滑动，所以图多大都能算。<b>取整：</b>编码到某一层时，上面各层已经知道，于是当场算出这一层的${term("prior", "先验")}，把它切成概率相等的小格，格子会自动跟着先验移动和伸缩（论文称为动态离散化）。<b>起步：</b>先用普通编码器 FLIF 压最前面的几张图，得到的文件就是可以借的比特，不需要随机填充。`,
    `<b>Size:</b> the network uses only convolutions, one small rule slid across the image, so it works at any size. <b>Rounding:</b> when a layer is coded, the layers above it are already known, so its ${term("prior")} is computed on the spot and cut into buckets of equal probability, which move and stretch along with the prior (the paper calls this dynamic discretization). <b>Starting:</b> the first few images are coded with an ordinary codec, FLIF, and that file supplies the bits to borrow, so no random filler is needed.`,
  ],
  figure: () => {
    const steps = [[26, "FLIF", L("前 5 张图", "first 5 images"), "fig-box-blue"], [26, "32", "32×32", "fig-box-accent"], [44, "64", "64×64", "fig-box-accent"], [70, "128", "128×128", "fig-box-accent"], [112, L("整张图", "whole image"), L("任意尺寸", "any size"), "fig-box-accent"]];
    const xs = [60, 175, 285, 410, 560], base = 158;
    let body = fig.text(60, 22, L("普通编码器", "ordinary codec"), "fig-strong") + fig.text(370, 22, L("bits-back，图块越来越大", "bits-back, with growing patches"), "fig-strong") + fig.line(118, 12, 118, 214, "fig-dashed");
    steps.forEach(([s, name, sub, cls], i) => {
      const w = i === 0 ? 56 : i === 4 ? 140 : s;
      body += fig.box(xs[i] - w / 2, base - s, w, s, name, cls) + fig.text(xs[i], base + 18, sub, "fig-small fig-muted-text");
      if (i < 4) { const nw = i === 3 ? 140 : steps[i + 1][0]; body += fig.arrow(xs[i] + w / 2 + 6, base - 13, xs[i + 1] - nw / 2 - 6, base - 13); }
    });
    body += fig.text(320, 206, L("前面写下的比特，供后面更大的图块借用", "bits already written are what the next, larger patch borrows"), "fig-small fig-accent-text");
    return figSvg(650, 220, body, L("HiLLoC 的起步过程：先用 FLIF，再用越来越大的图块做 bits-back", "How HiLLoC starts: FLIF first, then bits-back on growing patches"));
  },
  caption: [
    "HiLLoC 的起步过程。一次为整张图抽出所有潜变量才能并行，但也就要一次借很多比特。所以先用 FLIF 压 5 张图，再依次对 32×32、64×64、128×128 的图块做 bits-back，等栈里的比特够多了，再直接处理整张图。",
    "How HiLLoC starts. Drawing all of an image's latents at once is what allows parallel work, but it borrows many bits at once. So 5 images are coded with FLIF, then bits-back runs on 32×32, 64×64 and 128×128 patches, and once the stack holds enough bits, on whole images.",
  ],
  how: [
    ["在 32×32 的 ImageNet 小图上训练一个有 24 层潜变量的卷积 VAE。", "Train a convolutional VAE with 24 layers of latents on 32×32 ImageNet images."],
    ["遇到新图时，按它的实际尺寸运行同一个网络，得到各层潜变量的分布。", "For a new image, run the same network at the image's own size to get the distributions of every latent layer."],
    ["从最上层往下，每层先算出先验，切成等概率小格，再用 q 从栈上借比特抽出潜变量。", "From the top layer down, compute each layer's prior, cut it into equally likely buckets, and draw the latents with q by borrowing bits from the stack."],
    ["写入像素，再写入潜变量。论文把 ANS 改成一次处理一大批数的向量化版本，比逐个处理快近三个数量级。", "Write the pixels, then the latents. The paper uses a vectorized ANS that handles a large batch of numbers at once, nearly a thousand times faster than one at a time."],
  ],
  tradeoff: [
    "仍然很慢：论文在一块 GTX 1060 显卡上，一张 500×374 左右的图约需 29 秒。模型本身也要先装在接收方。动态离散化要求从上往下推断，因此不能和 Bit-Swap 省初始比特的顺序同时使用。在小图上，它的比特数高于 Local Bits-Back。",
    "It is still slow: about 29 seconds for an image of roughly 500×374 on a GTX 1060 graphics card. The receiver must also have the model already. Dynamic discretization needs top-down inference, so it cannot be combined with Bit-Swap's order, which saves initial bits. On small images it uses more bits than local bits-back.",
  ],
  legacy: () => [
    `在 2000 张全尺寸 ImageNet 测试图上，HiLLoC 平均 3.15 比特/维，低于 FLIF 的 3.37、WebP 的 3.66 和 PNG 的 4.71，而模型从没见过这么大的图。它表明用小图训练的潜变量模型可以直接压缩大图。后来的 <a class="text-link" href="#method/mcbits">Monte Carlo bits-back</a> 从另一个方向改进：不换模型，而是减少猜测不准造成的浪费。`,
    `On 2000 full-size ImageNet test images HiLLoC averages 3.15 bits per dimension, below FLIF's 3.37, WebP's 3.66 and PNG's 4.71, although the model never saw images that large in training. It showed that a latent-variable model trained on thumbnails can compress large images directly. The later <a class="text-link" href="#method/mcbits">Monte Carlo bits-back</a> improves a different part: it keeps the model and cuts the waste caused by an inaccurate guess.`,
  ],
  modules: ["ans", "bayes", "learned"],
});

defineEntry("mcbits", {
  short: ["McBits", "McBits"],
  parentNotes: {
    "bits-back": ["把 BB-ANS 的一次抽签换成 N 次。N = 1 时，它就是 BB-ANS。", "It replaces BB-ANS's single draw with N draws. With N = 1 it is BB-ANS."],
  },
  hook: [
    "BB-ANS 会因为 q(z|x) 猜得不准而多付比特。多抽几个候选再挑一个，这笔浪费就能逐渐降到零。",
    "BB-ANS pays extra bits when its guess q(z|x) is off. Draw several candidates and choose among them, and that waste can shrink towards zero.",
  ],
  problem: () => [
    `<a class="text-link" href="#method/bits-back">BB-ANS</a> 的平均文件大小是 −ELBO，比理想值 −log₂ p(x) 多出一段 ${term("kl-divergence", "KL 散度")}：猜测 q(z|x) 离真正的${term("posterior", "后验")}有多远，就多付多少。q 是一个网络给出的简单分布，很难完全准确；遇到和训练数据不同的图，还会更不准。换更大的网络能缓解，但能不能用同一个模型，只靠多算一些来减少浪费？`,
    `<a class="text-link" href="#method/bits-back">BB-ANS</a>'s average file size is the −ELBO, which exceeds the ideal −log₂ p(x) by a ${term("kl-divergence")}: the further the guess q(z|x) is from the true ${term("posterior")}, the more is paid. q is a simple distribution produced by a network, so it is rarely exact, and it gets worse on images unlike the training data. A bigger network helps, but could the same model waste less just by computing more?`,
  ],
  idea: () => [
    `统计里早有办法：从 q 抽 N 个候选，给每个算一个权重 w = p(x, z) / q(z|x)，它们的平均值就是对 p(x) 的估计，N 越大越准（重要性采样）。Ruan 等（2021）发现，这种估计可以直接变成 bits-back 编码器：借比特抽 N 个候选，再借比特按权重选一个来编码 x，其余的都还回去。平均代价变成 −log₂(权重的平均值)，它不会比 −ELBO 差，而且随 N 增大趋近 −log₂ p(x)。`,
    `Statistics has long had a tool for this: draw N candidates from q, give each a weight w = p(x, z) / q(z|x), and their average estimates p(x), more accurately as N grows (importance sampling). Ruan et al. (2021) found that such an estimate can be turned directly into a bits-back coder: borrow bits to draw N candidates, borrow a few more to choose one by weight, use it to encode x, and give all the others back. The average cost becomes −log₂(average weight), which is never worse than the −ELBO and approaches −log₂ p(x) as N grows.`,
  ],
  figure: () => {
    // The toy model of python/mcbits.py: exact average cost with N draws and a 50/50 guess.
    const lik = [[12, 2, 1, 1], [1, 1, 6, 8]], px = [0, 1, 2, 3].map(x => (lik[0][x] + lik[1][x]) / 32);
    const choose = (n, k) => { let c = 1; for (let i = 1; i <= k; i++) c = c * (n - k + i) / i; return c; };
    const cost = n => px.reduce((sum, p, x) => { for (let k = 0; k <= n; k++) sum -= p * choose(n, k) / 2 ** n * Math.log2(((n - k) * lik[0][x] + k * lik[1][x]) / 16 / n); return sum; }, 0);
    const limit = -px.reduce((s, p) => s + p * Math.log2(p), 0), base = 200, unit = 58, y = v => base - v * unit;
    let body = fig.text(16, 20, L("每个 x 的平均比特", "average bits per x"), "fig-small fig-muted-text", "start") + fig.line(40, base, 520, base);
    [1, 2, 4, 8, 16].forEach((n, i) => {
      const v = cost(n), x = 90 + i * 92;
      body += fig.box(x - 24, y(limit), 48, limit * unit, "", "fig-box-blue") + fig.box(x - 24, y(v), 48, (v - limit) * unit, "", "fig-box-warn") +
        fig.text(x, y(v) - 7, v.toFixed(2), "fig-small fig-strong") + fig.text(x, base + 18, "N = " + n, "fig-small");
    });
    body += fig.line(40, y(limit), 520, y(limit), "fig-dashed") + fig.text(530, y(limit) + 4, L("极限 ", "limit ") + limit.toFixed(2), "fig-small fig-accent-text", "start") +
      fig.text(90, base + 34, L("（即 BB-ANS）", "(BB-ANS)"), "fig-small fig-muted-text");
    return figSvg(620, 242, body, L("抽签次数 N 越多，平均代价越接近极限", "The more draws N, the closer the average cost gets to the limit"));
  },
  caption: [
    "一个小例子的精确计算（和本页 Python 示例相同）：z 有两种取值，猜测 q 永远说一半一半。橙色是猜得不准造成的浪费。N 从 1 增加到 16，代价从 2.52 比特降到 1.87，极限是 1.84。",
    "An exact calculation for a toy case (the one in this page's Python example): z has two values and the guess q always says 50/50. Orange is the waste caused by the poor guess. As N goes from 1 to 16 the cost falls from 2.52 bits to 1.87; the limit is 1.84.",
  ],
  how: [
    ["用 q(z|x) 从栈上借比特，抽出 N 个候选 z。", "Borrow bits from the stack to draw N candidates z with q(z|x)."],
    ["计算每个候选的权重，再借比特按权重选出其中一个，编号为 j。", "Compute each candidate's weight, then borrow bits to choose one of them by weight; call its number j."],
    ["把没选中的候选写回栈上，再写入 x、选中的 z 和编号 j。", "Write the candidates that were not chosen back onto the stack, then write x, the chosen z, and the number j."],
    ["解码时反着做：读出 j、z、x，再读出其余候选。这时权重能重新算出，借的比特全部还上。", "Decode in reverse: read j, z and x, then the other candidates. The weights can now be recomputed, and every borrowed bit is returned."],
    ["N 个候选分开抽，初始比特会随 N 成倍增加。耦合版本（BB-CIS）只抽一个随机数，其余候选由它平移得到，初始比特只随 log N 增长。", "Drawing N candidates separately multiplies the initial bits by N. The coupled version (BB-CIS) draws one random number and shifts it to get the others, so the initial bits grow only with log N."],
  ],
  tradeoff: [
    "每个数据都要算 N 个候选，计算量更大，不过候选之间可以并行。能省多少取决于原来的 q 有多差：论文中，用常规目标训练的模型在 CIFAR-10 上（N = 10）只省 0.8%；用手写数字训练、却拿去压缩字母时，N = 50 能省 9.7%。候选平移的方式选得不好，码长也可能不收敛到极限。",
    "Every item needs N candidates, so there is more to compute, although they can run in parallel. The gain depends on how poor q was: in the paper, a model trained in the usual way saves only 0.8% on CIFAR-10 (N = 10), while a model trained on handwritten digits and used on letters saves 9.7% with N = 50. If the shifts between candidates are badly chosen, the length may not converge to the limit.",
  ],
  legacy: [
    "论文给出的是一套通用做法：不只重要性采样，退火重要性采样（AIS）和序贯蒙特卡洛（SMC）也能变成编码器，其中 SMC 适合音乐这类序列数据。论文报告总体可省 2% 到 19%。它把两个领域连了起来：统计学里对 p(x) 更准的估计，往往就对应一个更省比特的编码器。",
    "The paper gives a general recipe: not only importance sampling, but also annealed importance sampling (AIS) and sequential Monte Carlo (SMC) can be turned into coders, with SMC suited to sequences such as music. It reports savings of 2% to 19% overall. It connects two fields: a more accurate estimate of p(x) in statistics often corresponds to a coder that uses fewer bits.",
  ],
  modules: ["ans", "bayes", "learned"],
});
