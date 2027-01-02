"use strict";

/* Learned compression: VAEs and the ELBO (vae), and the ELBO read as rate + distortion (elbo-rd).
 * Both pages reuse the hand-checkable "two styles" toy of the BB-ANS page:
 * z ∈ {0, 1} with p(z) = 8/16 each; p(x|z=0) = A 11/16, B 2/16, C 3/16; p(x|z=1) = A 9/16, B 6/16, C 1/16; x = B.
 * Posterior p(z|B) = 4/16, 12/16. No M=16 table repeats another's count; forced coincidences remain (q(z=0|B) = 4/16
 * equals p(B) = 2/8), so the text writes q in sixteenths and shows the formula behind each number.
 * Overall p(x) = A 5/8, B 2/8, C 1/8: the ANS module's table. */

// A labelled formula box, as on the BB-ANS page.
const vaeMath = (html, lbl) => '<div class="math">' + (lbl ? '<span class="lbl">' + lbl + "</span>" : "") + html + "</div>";

// The toy model, stated from scratch so this page does not depend on any other.
function vaeToyHtml() {
  const t = (name, rows) => `<div class="bbw-tbl"><b>${name}</b>${rows.map(([lab, v, color]) => `<span><i style="background:${color}"></i>${lab}: ${v}</span>`).join("")}</div>`;
  const zc = { 0: "#e2c26a", 1: "#a89bd6" }, xc = { A: "#7fa894", B: "#8ea3cf", C: "#d6a879" };
  return `<div class="bbw-setup">
    <p class="bbw-setup-title">${L("一个能手算的小 VAE（下文都用它）", "A tiny VAE you can check by hand (used throughout this page)")}</p>
    <ol>
      <li><b>${L("数据 x：", "The data, x:")}</b> ${L("“图像”小到只有一个符号，取 A、B、C 之一。我们要讨论的那张图是 <b>x = B</b>。",
        "The “image” is shrunk to a single symbol: A, B or C. The image we care about is <b>x = B</b>.")}</li>
      <li><b>${L("潜变量 z：", "The latent variable, z:")}</b> ${L("模型假设每张图都是按两种隐藏“风格”之一画出来的：z = 0 或 z = 1。z 不在数据里，是模型自己设想的。",
        "The model assumes each image was drawn in one of two hidden “styles”: z = 0 or z = 1. z is not in the data; the model makes it up.")}</li>
      <li><b>${L("先验 p(z) 和解码网络给出的似然 p(x | z)：", "The prior p(z) and the likelihood p(x | z) given by the decoder network:")}</b> ${L("先验是“还没看到图时，z 取各个值的概率”；解码网络说“已知风格时，每个 x 有多大概率”。",
        "The prior gives the probability of each value of z before seeing any image; the decoder network says how likely each x is once the style is known.")}</li>
    </ol>
    <div class="bbw-tables">
      ${t(L("先验 p(z)", "prior p(z)"), [["z=0", "½", zc[0]], ["z=1", "½", zc[1]]])}
      ${t("p(x | z=0)", [["A", "11/16", xc.A], ["B", "2/16", xc.B], ["C", "3/16", xc.C]])}
      ${t("p(x | z=1)", [["A", "9/16", xc.A], ["B", "6/16", xc.B], ["C", "1/16", xc.C]])}
    </div>
    <p>${L("这个模型给 B 的概率要把两种风格都算上：p(B) = ½ × 2/16 + ½ × 6/16 = 2/8，所以 −log₂ p(B) = <b>2 比特</b>。（同样算 A 和 C，总体概率是 A 5/8、B 2/8、C 1/8，正是 <a class='text-link' href='#learn/ans'>ANS 模块</a>用的那张表；<a class='text-link' href='#method/bits-back'>BB-ANS</a> 一页把它画成两条各 16 格的格子。）看到 B 之后，风格 0 和风格 1 的可能性之比是 (½ × 2/16) : (½ × 6/16) = 2 : 6，也就是精确后验 p(z=0|B) = 4/16，p(z=1|B) = 12/16。",
      "The model's probability of B adds up both styles: p(B) = ½ × 2/16 + ½ × 6/16 = 2/8, so −log₂ p(B) = <b>2 bits</b>. (Doing the same for A and C gives overall probabilities A 5/8, B 2/8, C 1/8: exactly the table of the <a class='text-link' href='#learn/ans'>ANS module</a>; the <a class='text-link' href='#method/bits-back'>BB-ANS</a> page draws it as two strips of 16 cells.) Having seen B, the odds of style 0 against style 1 are (½ × 2/16) : (½ × 6/16) = 2 : 6, so the exact posterior is p(z=0|B) = 4/16, p(z=1|B) = 12/16.")}</p>
  </div>`;
}

defineEntry("vae", {
  short: ["VAE 与 ELBO", "VAE and ELBO"],
  hook: [
    "用一个潜变量 z 来描述图像；训练时最大化 ELBO：它是 log₂ p(x) 的一个下界，而且能直接算出来。",
    "Describe an image through a latent variable z, and train by maximizing the ELBO: a lower bound on log₂ p(x) that can actually be computed.",
  ],
  problem: () => [
    `做${term("lossless")}，模型必须给每一张精确的图像 x 一个${term("probability", "概率")} p(x)，熵编码器再花约 −log₂ p(x) 比特。直接写出图像的 p(x) 很难；更自然的想法是设一个看不见的“原因”z（风格、姿态、光照……），先有 z 再按 z 生成 x，这就是${term("latent", "潜变量")}模型。潜变量 z 不在数据里，是模型自己设想出来的。麻烦在于：模型给 x 的概率要把所有可能的 z 都加起来，p(x) = Σ<sub>z</sub> p(z) p(x|z)；当 z 是一串实数、p(x|z) 是神经网络时，这个和（积分）算不出来，“看到 x 之后 z 可能是什么”（${term("posterior", "后验")} p(z|x)）也算不出来。（先验、似然、后验这三个词，可以在<a class="text-link" href="#learn/bayes">先验、似然与后验</a>模块里用数票的方法弄清楚。）更早的 Helmholtz 机（Dayan、Hinton 等，1995）也用两个网络，一个从 z 生成 x，另一个看着 x 猜 z，也以 log p(x) 的下界为目标。但训练这类模型的 wake-sleep 算法（Hinton 等，1995）里，两个网络优化的不是同一个目标（猜 z 的网络是在模型自己“梦”出的样本上训练的），所以不能保证每一步都改进这个下界。`,
    `For ${term("lossless")}, a model must give every exact image x a ${term("probability")} p(x), and an entropy coder then spends about −log₂ p(x) bits. Writing down p(x) for images directly is hard; a more natural idea is to posit an unseen “cause” z (a style, a pose, the lighting, …) and generate x from z: a ${term("latent")}-variable model. The latent variable z is not in the data; the model makes it up. The catch: the model's probability of x adds up every possible z, p(x) = Σ<sub>z</sub> p(z) p(x|z), and when z is a vector of real numbers and p(x|z) is a neural network, that sum (an integral) cannot be computed; nor can “what z probably was, given x” (the ${term("posterior")} p(z|x)). (The words prior, likelihood and posterior are explained by counting tickets in the <a class="text-link" href="#learn/bayes">Prior, likelihood and posterior</a> module.) The earlier Helmholtz machine (Dayan, Hinton and others, 1995) also used two networks, one generating x from z and one guessing z from x, and it too aimed at a lower bound on log p(x). But in the wake-sleep algorithm for training such models (Hinton and others, 1995) the two networks do not optimize one shared objective (the guessing network is trained on the model’s own made-up samples), so a step is not guaranteed to improve that bound.`,
  ],
  idea: () => [
    `${term("vae", "变分自编码器（VAE）")}由 Kingma 与 Welling（2013）以及 Rezende、Mohamed 与 Wierstra（2014）各自独立提出。它同时训练两个网络。<b>编码网络</b>看着 x 给出一个猜测 q(z|x)：“这张图大概是哪个 z 画的”。<b>解码网络</b>给出 p(x|z)：“已知 z，每个 x 有多大概率”。再配一个固定的${term("prior", "先验")} p(z)：还没看到图时，z 取各个值的概率。训练目标是 ${term("elbo", "ELBO")}（evidence lower bound，证据下界）：`,
    `The ${term("vae", "variational autoencoder (VAE)")} (Kingma and Welling, 2013; proposed independently by Rezende, Mohamed and Wierstra, 2014) trains two networks together. The <b>encoder network</b> looks at x and gives a guess q(z|x): “which z probably drew this image”. The <b>decoder network</b> gives p(x|z): “given z, how likely is each x”. A fixed ${term("prior")} p(z), the probability the model gives each value of z before seeing any image, completes the model. The training objective is the ${term("elbo", "ELBO")} (evidence lower bound):`,
  ],
  example: () => {
    const zh = vaeMath('ELBO(x) = 𝔼<sub>z∼q(z|x)</sub>[ log₂ p(x|z) ] − KL( q(z|x) ‖ p(z) ) = log₂ p(x) − KL( q(z|x) ‖ p(z|x) ) ≤ log₂ p(x)',
      "两种写法相等；KL 项（下面定义）永远不为负，所以 ELBO 不会超过 log₂ p(x)");
    const en = vaeMath('ELBO(x) = 𝔼<sub>z∼q(z|x)</sub>[ log₂ p(x|z) ] − KL( q(z|x) ‖ p(z) ) = log₂ p(x) − KL( q(z|x) ‖ p(z|x) ) ≤ log₂ p(x)',
      "the two forms are equal; the KL term (defined just below) is never negative, so the ELBO never exceeds log₂ p(x)");
    return L(zh, en) + "<p>" + L(
      `𝔼<sub>z∼q(z|x)</sub>[…] 表示按 q(z|x) 抽出 z，再对括号里的量取平均。${term("kl-divergence", "KL(a‖b)")} = Σ<sub>z</sub> a(z)·log₂(a(z)/b(z))：真实分布是 a、却按 b 来编码时平均多付的比特，永远 ≥ 0，只有 a = b 时为 0。p(z|x) 是精确后验：按贝叶斯公式算出的、看到 x 之后 z 各取值的概率。第一种写法能算：从 q 里抽几个 z，看解码网络把 x 解释得多好，再减去 q 离先验有多远。第二种写法说明它的意义：ELBO 比真正的 log₂ p(x) 低的部分，恰好是猜测 q(z|x) 离精确后验 p(z|x) 的距离。所以把 ELBO 推高，<b>同时</b>做了两件事：让模型给数据更高的概率，让编码网络猜得更准。`,
      `𝔼<sub>z∼q(z|x)</sub>[…] means: draw z from q(z|x) and average what is in the brackets. ${term("kl-divergence", "KL(a‖b)")} = Σ<sub>z</sub> a(z)·log₂(a(z)/b(z)): the extra bits paid on average for coding with b when the truth is a; it is never negative, and 0 only when a = b. p(z|x) is the exact posterior: by Bayes’ rule, the true probability of z after seeing x. The first form can be computed: draw a few z from q, see how well the decoder network explains x, and subtract how far q is from the prior. The second form says what it means: the amount by which the ELBO falls short of the true log₂ p(x) is exactly how far the guess q(z|x) is from the exact posterior p(z|x). So pushing the ELBO up does two things <b>at once</b>: it makes the model give the data higher probability, and it makes the encoder network guess better.`) + "</p>" + vaeToyHtml();
  },
  figure: () => figSvg(640, 250,
    fig.box(10, 98, 64, 44, "x") + fig.text(42, 160, L("图像", "image"), "fig-small fig-muted-text") +
    fig.arrow(78, 120, 100, 120) +
    fig.box(104, 90, 128, 60, L("编码网络", "encoder network"), "fig-box-blue") + fig.text(168, 168, "q(z | x)", "fig-small fig-strong") +
    fig.text(168, 184, L("猜 z", "guesses z"), "fig-small fig-muted-text") +
    fig.arrow(236, 120, 262, 120) +
    fig.box(266, 98, 56, 44, "z", "fig-box-accent") +
    fig.box(234, 20, 120, 30, L("先验 p(z)", "prior p(z)")) + fig.arrow(294, 54, 294, 94, "") +
    fig.arrow(326, 120, 352, 120) +
    fig.box(356, 90, 128, 60, L("解码网络", "decoder network"), "fig-box-warn") + fig.text(420, 168, "p(x | z)", "fig-small fig-strong") +
    fig.text(420, 184, L("给每个 x 一个概率", "a probability for each x"), "fig-small fig-muted-text") +
    fig.arrow(488, 120, 512, 120) +
    fig.box(516, 90, 116, 60, "") + fig.text(574, 114, L("B 的概率", "probability of B"), "fig-small") + fig.text(574, 134, "p(B | z)", "fig-small fig-strong") +
    fig.text(320, 216, L("ELBO = 𝔼[log₂ p(x|z)]（解码网络把 x 解释得多好） − KL(q ‖ p(z))（猜测离先验多远）", "ELBO = 𝔼[log₂ p(x|z)] (how well the decoder explains x) − KL(q ‖ p(z)) (how far the guess is from the prior)"), "fig-small fig-strong") +
    fig.text(320, 238, L("训练时把两个网络一起调，让 ELBO 尽量大", "Training tunes both networks together to make the ELBO as large as possible"), "fig-small fig-muted-text"),
    L("VAE 的结构：编码网络猜 z，解码网络从 z 给出 x 的概率", "The VAE: the encoder network guesses z, the decoder network turns z into probabilities for x")),
  caption: [
    "编码网络和解码网络都是模型的一部分（压缩时发送方和接收方各有一份），和压缩程序里的“编码器”“解码器”不是一回事。VAE 的“重建图”只是解码网络按 z 画出的近似图；做无损压缩时它从来不是输出，只用来给出概率。",
    "Both networks are part of the model (when compressing, sender and receiver each have a copy); they are not the “encoder” and “decoder” of a compression program. A VAE's “reconstruction” is only the decoder network's approximate picture for a given z; in lossless compression it is never the output, it only supplies probabilities.",
  ],
  how: [
    ["编码网络读入 x，输出 q(z|x) 的参数，通常是每一维的均值 μ 和标准差 σ（分布有多宽）。先验 p(z) 通常取标准正态分布，所以 q(z|x) 和 p(z) 都是正态分布。", "The encoder network reads x and outputs the parameters of q(z|x), usually a mean μ and a standard deviation σ (how spread out the guess is) for each dimension. The prior p(z) is usually a standard normal, so q(z|x) and p(z) are both normal distributions."],
    ["抽一个 z = μ + σ·ε（ε 是标准正态随机数）。这个“重参数化”写法让梯度能穿过抽样传回编码网络。", "Draw z = μ + σ·ε, with ε a standard normal random number. This “reparameterization” lets gradients flow back through the sampling into the encoder network."],
    ["解码网络读入 z，给出 p(x|z)，算出 log₂ p(x|z)：x 被解释得有多好。", "The decoder network reads z and gives p(x|z); compute log₂ p(x|z): how well x is explained."],
    ["减去 KL(q(z|x) ‖ p(z))（两个正态分布之间的 KL 有现成公式），得到 ELBO；用梯度下降同时调整两个网络，让 −ELBO 尽量小（也就是让 ELBO 尽量大）。", "Subtract KL(q(z|x) ‖ p(z)) (the KL between two normal distributions has a closed formula) to get the ELBO, and adjust both networks by gradient descent on the −ELBO (that is, push the ELBO as high as possible)."],
    ["训练好以后，−ELBO 可以直接当作码长来用：无损用 bits-back（BB-ANS），有损则把它读成“码率 + 失真”。", "Once trained, the −ELBO can be used directly as a code length: losslessly through bits-back (BB-ANS), or, for lossy coding, read as “rate + distortion”."],
  ],
  deep: [
    {
      id: "toy-elbo",
      title: ["在小例子上算 ELBO", "Computing the ELBO on the tiny example"],
      body: () => [
        `<p>用上面的小 VAE 和 x = B，比较编码网络的两种猜测。<b>猜测甲</b>就是精确后验：q(z=0|B) = 4/16，q(z=1|B) = 12/16。<b>猜测乙</b>过分自信：总说 z = 1。</p>
        <div class="table-wrap"><table><thead><tr><th></th><th>𝔼<sub>q</sub>[log₂ p(B|z)]</th><th>KL(q ‖ p(z))</th><th>ELBO</th><th>log₂ p(B) − ELBO</th></tr></thead><tbody>
          <tr><td>${L("猜测甲（精确）：4/16、12/16", "guess 1 (exact): 4/16, 12/16")}</td><td>4/16·log₂(2/16) + 12/16·log₂(6/16) = −1.811</td><td>4/16·log₂(4/8) + 12/16·log₂(12/8) = 0.189</td><td><b>−2.000</b></td><td>0</td></tr>
          <tr><td>${L("猜测乙（过分自信）：总说 z=1", "guess 2 (overconfident): always z=1")}</td><td>log₂(6/16) = −1.415</td><td>log₂(16/8) = 1</td><td><b>−2.415</b></td><td>0.415 = KL(q ‖ p(z|B))</td></tr>
        </tbody></table></div>
        <p>猜测甲的 ELBO 正好等于 log₂ p(B) = −2：猜得完全准时，下界是紧的。猜测乙看起来更“果断”，解码那一项也更好看（−1.415 比 −1.811 大），但它为此付出的 KL 更多，ELBO 反而低了 0.415 比特，这正是它离精确后验的距离 log₂(16/12)，也就是精确后验抽到 z=1 时本可以退回的比特。训练会把猜测乙推向猜测甲。</p>
        <p>从压缩的角度看，−ELBO 就是用这个模型、配合 bits-back 编码（下一节讲）压缩 x 平均需要的比特数。猜测甲对应 2 比特，等于理想值 −log₂ p(B)；猜测乙对应 2.415 比特。<a class="text-link" href="#method/bits-back">BB-ANS</a> 一页用的是同一个例子：在那里，用 ANS 熵编码器（它把压缩结果存成一个整数）真的去压 B，文件约多出 2 比特，和普通 ANS 用表 A5 B2 C1 的结果几乎一样。</p>`,
        `<p>Take the tiny VAE above and x = B, and compare two guesses the encoder network could make. <b>Guess 1</b> is the exact posterior: q(z=0|B) = 4/16, q(z=1|B) = 12/16. <b>Guess 2</b> is overconfident: it always says z = 1.</p>
        <div class="table-wrap"><table><thead><tr><th></th><th>𝔼<sub>q</sub>[log₂ p(B|z)]</th><th>KL(q ‖ p(z))</th><th>ELBO</th><th>log₂ p(B) − ELBO</th></tr></thead><tbody>
          <tr><td>guess 1 (exact): 4/16, 12/16</td><td>4/16·log₂(2/16) + 12/16·log₂(6/16) = −1.811</td><td>4/16·log₂(4/8) + 12/16·log₂(12/8) = 0.189</td><td><b>−2.000</b></td><td>0</td></tr>
          <tr><td>guess 2 (overconfident): always z=1</td><td>log₂(6/16) = −1.415</td><td>log₂(16/8) = 1</td><td><b>−2.415</b></td><td>0.415 = KL(q ‖ p(z|B))</td></tr>
        </tbody></table></div>
        <p>Guess 1's ELBO equals log₂ p(B) = −2 exactly: when the guess is perfect, the bound is tight. Guess 2 looks more decisive and even scores better on the decoder term (−1.415 beats −1.811), but it pays more KL for it, and its ELBO is 0.415 bits lower: exactly its distance from the exact posterior, log₂(16/12), the refund the exact posterior would have earned on a z=1 draw. Training pushes guess 2 towards guess 1.</p>
        <p>In compression terms, the −ELBO is the average number of bits needed to compress x with this model when bits-back coding is used (explained in the next section). Guess 1 means 2 bits, the ideal −log₂ p(B); guess 2 means 2.415 bits. The <a class="text-link" href="#method/bits-back">BB-ANS</a> page uses this same example: there an ANS entropy coder (which stores everything compressed as one integer) actually compresses B, and the file grows by about 2 bits, almost exactly what plain ANS gets with the table A5 B2 C1.</p>`,
      ],
    },
    {
      id: "why-vae",
      title: ["为什么 VAE 能用来做无损压缩", "Why a VAE can be used for lossless compression"],
      body: () => [
        `<p>无损压缩对模型只有一个要求：对每一张具体的图像 x（逐像素一模一样的那张）给出一个概率，并且解码器能算出同一个数。“无损”是编码方式的性质，不是模型画得准不准：VAE 按 z 画出的近似图可能是模糊的，但它从来不是输出，只用来决定概率。</p>
        <p>VAE 的零件够用：只要知道 z，解码网络就对每个像素的 256 种可能值各给一个概率 p(x|z)，x 本身就能被精确编码。难点在 z。最直接的<b>两段式编码</b>“先按 p(z) 发 z，再按 p(x|z) 发 x”要花 −log₂ p(z) − log₂ p(x|z) 比特，平均来说不会少于 −log₂ p(x)，通常更多：很多个 z 都能解释同一张图，两段式编码却要多花比特告诉解码器“是哪一个”，而其实哪个都行。小例子里，选 z = 1 再两段式编码要 1 + 1.415 = 2.415 比特，比理想的 2 比特多 0.415 比特。</p>
        <p><b>bits-back 编码</b>把这笔浪费要回来。发送方（压缩的一方）不自己挑 z，而是用熵编码器里已经存着的比特（通常是之前压好的数据，最开始则是一些随机比特，叫初始比特），以 q(z|x) 为表做一次<b>解码</b>。解码总能得到一个 z，同时拿走约 −log₂ q(z|x) 比特。最后，已经知道 x 的接收方（解压的一方）算出同一个 q(z|x)，把 z <b>编码</b>回去，正好还回这些比特。平均下来，文件大小是</p>
        ${vaeMath('𝔼<sub>q</sub>[ −log₂ p(x|z) − log₂ p(z) + log₂ q(z|x) ] = −ELBO(x) = −log₂ p(x) + KL( q(z|x) ‖ p(z|x) )', "付 x · 付 z · 拿回抽 z 用的比特")}
        <p>比理想值多出来的，恰好是 VAE 训练本来就在缩小的那个 KL：<b>最大化 ELBO 就是最小化文件大小</b>。发送方最先做的“抽”要由接收方最后做的“还”来抵消，所以熵编码器必须后进先出（最后放进去的比特最先被取出）。ANS（非对称数制，一种把压缩结果存成一个整数的熵编码器）正好如此，于是有了 <a class="text-link" href="#method/bits-back">BB-ANS</a>（2019）。</p>
        <p>一个实际细节：真实 VAE 的 z 是连续的，而 ANS 只能处理有限个离散取值，所以要把 z 切成宽度为 δ 的小格。一个小格的概率约等于“密度 × δ”，所以按先验付 z 的代价和按 q 拿回的比特里，都多出同一项 −log₂ δ，一付一拿正好抵消；格子切得越细，开头需要预先放进熵编码器、供第一次“抽”用的初始比特就越多。</p>`,
        `<p>Lossless compression asks only one thing of a model: a probability for every <b>exact</b> image x, which the decoder can recompute. “Lossless” is a property of the coding, not of how good the model's pictures look: the approximate picture a VAE draws from z may be blurry, but it is never the output; it only shapes the probabilities.</p>
        <p>A VAE has the parts needed: once z is known, the decoder network gives a probability p(x|z) to each of the 256 possible values of every pixel, so x itself can be coded exactly. The difficulty is z. The obvious <b>two-part code</b>, “send z with p(z), then x with p(x|z)”, costs −log₂ p(z) − log₂ p(x|z) bits, which on average is never less than −log₂ p(x) and usually more: many z explain the same image, yet the two-part code pays to tell the decoder which one, when any of them would do. In the tiny example, choosing z = 1 and using the two-part code costs 1 + 1.415 = 2.415 bits, 0.415 more than the ideal 2 bits.</p>
        <p><b>Bits-back coding</b> gets that waste back. The sender (the side that compresses) does not pick z itself. It takes bits already stored in the entropy coder (normally earlier compressed data; at the very start, some random bits called the initial bits) and runs a <b>decode</b> step on them with q(z|x) as the table. A decode always yields some z, and it removes about −log₂ q(z|x) bits. At the end the receiver (the side that decompresses), which by then knows x, recomputes q(z|x) and <b>encodes</b> z back, which restores exactly those bits. On average the file size is</p>
        ${vaeMath('𝔼<sub>q</sub>[ −log₂ p(x|z) − log₂ p(z) + log₂ q(z|x) ] = −ELBO(x) = −log₂ p(x) + KL( q(z|x) ‖ p(z|x) )', "pay for x · pay for z · get back the bits used to draw z")}
        <p>The overhead above the ideal is exactly the KL that VAE training already shrinks: <b>maximizing the ELBO is minimizing the file size</b>. The sender’s first step (the draw) is undone by the receiver’s last step (the return), so the entropy coder must be last-in-first-out: the last bits put in come out first. ANS (asymmetric numeral systems, an entropy coder that stores its output as one integer) is exactly that; the result is <a class="text-link" href="#method/bits-back">BB-ANS</a> (2019).</p>
        <p>One practical detail: a real VAE's z is continuous, but ANS can only handle a finite set of separate values, so z is cut into small buckets of width δ. A bucket's probability is about density × δ, so the cost of z under the prior and the bits taken back with q both contain the same extra term −log₂ δ, and the two cancel; finer buckets only mean that more initial bits are needed at the very start (bits that must already sit in the coder before the first draw can borrow from them).</p>`,
      ],
    },
  ],
  tradeoff: [
    "ELBO 只是下界：编码网络猜得不准时，KL(q‖p(z|x)) 这一项就白白浪费，变成多出来的码长。解码网络太强时会出现“后验坍缩”：编码网络的猜测 q(z|x) 对每张图都退回成先验 p(z)（看不看 x 都一样），KL 项变成 0，z 不再携带关于 x 的信息。按 z 画出的近似图常常偏模糊。连续的 z 要切成小格才能接上熵编码器。",
    "The ELBO is only a bound: when the encoder network guesses poorly, the gap KL(q‖p(z|x)) is wasted and turns into extra code length. With a very strong decoder network the model can suffer “posterior collapse”: the encoder network’s guess q(z|x) becomes the same as the prior p(z) for every image, so the KL term goes to 0 and z carries no information about x. The pictures drawn from z tend to be blurry. A continuous z must be cut into buckets before an entropy coder can use it.",
  ],
  legacy: [
    "VAE 是学习型压缩两条路线的共同起点。无损一支用 bits-back 把 −ELBO 变成真实码长（BB-ANS、Bit-Swap、HiLLoC）；有损一支把同一个目标读成“码率 + 失真”，Ballé 等的编码器（包括超先验：再加一层潜变量来预测下面那层潜变量的分布）本身就写成 VAE 的形式。层级 VAE（Ladder VAE 2016、NVAE 2020）也用 ELBO 训练；扩散模型的训练目标由 ELBO 推导而来，实际常用它的简化版。",
    "The VAE is the common starting point of two branches of learned compression. The lossless branch uses bits-back to turn the −ELBO into a real code length (BB-ANS, Bit-Swap, HiLLoC); the lossy branch reads the same objective as “rate + distortion”, and Ballé et al.'s codecs (including the hyperprior, which adds a second latent to predict the first latent's distribution) are written as VAEs. Hierarchical VAEs (Ladder VAE 2016, NVAE 2020) are also trained with an ELBO; the training objective of diffusion models is derived from one, usually in a simplified form.",
  ],
  modules: ["bayes", "learned", "entropy"],
});

defineEntry("elbo-rd", {
  short: ["ELBO 与率失真", "ELBO and R–D"],
  parentNotes: {
    vae: () => [`把 VAE 的 −ELBO 拆成两项：解码网络那一项是失真 D，KL 那一项是码率 R。`, `Split the VAE's −ELBO into two terms: the decoder term is the distortion D, the KL term is the rate R.`],
    shannon: () => [`率失真理论是 Shannon 信息论的另一半：允许一定失真时，最少要多少比特。`, `Rate–distortion theory is the other half of Shannon's information theory: the fewest bits needed when some distortion is allowed.`],
  },
  hook: [
    "把 VAE 的训练目标 −ELBO 拆成“码率 R + 失真 D”：无损压缩两项都付，有损压缩只付码率。同一个目标，两种用法。",
    "Split the VAE's training objective, the −ELBO, into “rate R + distortion D”: lossless compression pays both, lossy compression pays only the rate. One objective, two uses.",
  ],
  problem: () => [
    `${term("rate-distortion", "率失真理论")}（Shannon，1959）回答“平均失真不超过 D 时，每张图最少要多少比特”，但它要用到数据的真实分布，没法直接造出编码器。另一边，VAE 的 ELBO 看起来只是 log₂ p(x) 的一个下界，没有调节压缩程度的旋钮；β-VAE（Higgins 等，2017）给 KL 项乘了一个权重 β，目的是学更好的表示，而不是压缩。Ballé 等（2017）用“码率 + λ × 均方误差”训练有损编码器，并证明了它的松弛版（用均匀噪声代替取整）等价于一个 VAE 的目标。还缺一个把这些放在一起的一般框架。`,
    `${term("rate-distortion", "Rate–distortion theory")} (Shannon, 1959) answers “what is the fewest bits per image for an average distortion of at most D?”, but it needs the true data distribution and does not hand you a coder. Meanwhile the VAE's ELBO looked like just a bound on log₂ p(x), with no knob for how hard to compress; β-VAE (Higgins et al., 2017) multiplied the KL term by a weight β to learn better representations, not to compress. Ballé et al. (2017) trained lossy codecs on “rate + λ × mean squared error” and showed that its relaxed version (uniform noise in place of rounding) is equivalent to a VAE objective. What was missing was a general framework covering all of these.`,
  ],
  idea: () => [
    `<div class="bbw-setup"><p class="bbw-setup-title">快速回顾：VAE 和 ELBO（详见 <a class="text-link" href="#method/vae">VAE 与 ELBO</a> 一页）</p><p>VAE 用一个潜变量 z 描述图像 x；z 不在数据里，是模型自己设想出来的。它有三部分：<b>先验 p(z)</b>，还没看到图时 z 取各个值的概率（先验与后验见<a class="text-link" href="#learn/bayes">先验、似然与后验</a>模块）；<b>解码网络 p(x|z)</b>，已知 z 时每个 x 的概率；<b>编码网络 q(z|x)</b>，看到 x 之后对 z 的猜测。𝔼<sub>q</sub>[…] 表示按 q(z|x) 抽 z，再对括号里的量取平均。KL(a‖b) = Σ a·log₂(a/b)，是真实分布为 a、却按 b 编码时平均多付的比特，永远 ≥ 0。训练 VAE 就是让 ELBO = 𝔼<sub>q</sub>[log₂ p(x|z)] − KL(q(z|x)‖p(z)) 尽量大；ELBO 是 log₂ p(x) 的下界，p(x) 是模型给这张图的概率（ELBO 名字里的“证据”就是指它；注意它不是先验、似然与后验模块里的似然 p(x|z)）。</p></div><p>把 −ELBO 的两项分开看（Alemi 等，2018，“Fixing a Broken ELBO”）：<b>失真 D</b> = 𝔼<sub>q</sub>[−log₂ p(x|z)]，知道 z 以后还要多少比特才能把 x 精确定下来；<b>码率 R</b> = KL(q(z|x) ‖ p(z))，z 的净代价（付出的比特减去拿回的比特，下文解释）。于是 −ELBO = D + R。</p><p>这两项有一个下限。对数据取平均以后，R 不小于${term("mutual-information", "互信息")} I(X;Z)（z 平均能告诉我们多少比特关于 x 的信息），而 I(X;Z) 又不小于 H(X) − D，其中 H(X) 是数据本身的熵。合起来：<b>平均而言 D + R ≥ H(X)</b>，−ELBO 低不过无损压缩的极限。（对单张图 x，下限是模型自己的理想码长 −log₂ p(x)，容易的图可以低于 H(X)。）</p><p>给两项不同的权重，就是在率失真平面上选一个点：无损压缩两项都付；有损压缩只付 R，D 变成看得见的误差。`,
    `<div class="bbw-setup"><p class="bbw-setup-title">Quick recap: VAEs and the ELBO (details on the <a class="text-link" href="#method/vae">VAE and the ELBO</a> page)</p><p>A VAE describes an image x through a latent variable z, something the model makes up that is not in the data. It has three parts: a <b>prior p(z)</b>, the probability of each value of z before any image is seen (prior and posterior are explained in the <a class="text-link" href="#learn/bayes">Prior, likelihood and posterior</a> module); a <b>decoder network p(x|z)</b>, the probability of each x once z is known; and an <b>encoder network q(z|x)</b>, its guess of z after seeing x. 𝔼<sub>q</sub>[…] means: draw z from q(z|x) and average what is in the brackets. KL(a‖b) = Σ a·log₂(a/b) is the extra bits paid on average for coding with b when the truth is a; it is never negative. A VAE is trained to make the ELBO = 𝔼<sub>q</sub>[log₂ p(x|z)] − KL(q(z|x)‖p(z)) as large as possible; the ELBO is a lower bound on log₂ p(x), the log of the probability the model gives the image (the “evidence” in the ELBO’s name; not to be confused with the likelihood p(x|z) of the Prior, likelihood and posterior module).</p></div><p>Look at the two terms of the −ELBO separately (Alemi et al., 2018, “Fixing a Broken ELBO”): the <b>distortion D</b> = 𝔼<sub>q</sub>[−log₂ p(x|z)], the bits still needed to pin down the exact x once z is known; and the <b>rate R</b> = KL(q(z|x) ‖ p(z)), the net cost of z (the bits paid for it minus the bits taken back, explained below). Then −ELBO = D + R.</p><p>These two terms have a floor. Averaged over the data, R is at least the ${term("mutual-information")} I(X;Z), which is how many bits z tells about x on average, and I(X;Z) is at least H(X) − D, where H(X) is the entropy of the data itself. Together: <b>on average D + R ≥ H(X)</b>, so the −ELBO cannot beat the lossless limit. (For a single image x the floor is the model's own ideal code length −log₂ p(x), which can be below H(X) for an easy image.)</p><p>Weighting the two terms differently picks a point on the rate–distortion plane: lossless compression pays both, while lossy compression pays only R and D becomes visible error.`,
  ],
  example: () => '<p>' + L(`一个能手算的小模型：x 只取 A、B、C 之一；z 取 0 或 1，先验各 ½；p(B|z=0) = 2/16，p(B|z=1) = 6/16，所以 p(B) = 2/8，−log₂ p(B) = 2 比特。若编码网络猜 q(z=0|B) = 4/16、q(z=1|B) = 12/16（即精确后验），则 D = 4/16·log₂(16/2) + 12/16·log₂(16/6) = 1.811 比特，R = 4/16·log₂(4/8) + 12/16·log₂(12/8) = 0.189 比特，D + R = 2 比特。总说 z = 1 的猜测则是 D = log₂(16/6) = 1.415，R = log₂(16/8) = 1，共 2.415 比特：同样的模型，两项分配不同，总和也不同。（<a class="text-link" href="#method/vae">VAE 与 ELBO</a> 一页对同一个例子讲得更细。）`,
    `A tiny model you can check by hand: x is one of A, B, C; z is 0 or 1, with prior ½ each; p(B|z=0) = 2/16 and p(B|z=1) = 6/16, so p(B) = 2/8 and −log₂ p(B) = 2 bits. If the encoder network guesses q(z=0|B) = 4/16, q(z=1|B) = 12/16 (the exact posterior): D = 4/16·log₂(16/2) + 12/16·log₂(16/6) = 1.811 bits and R = 4/16·log₂(4/8) + 12/16·log₂(12/8) = 0.189 bits, so D + R = 2 bits. A guess that always says z = 1 has D = log₂(16/6) = 1.415 and R = log₂(16/8) = 1, totalling 2.415 bits: the same model, split differently between the two terms, with a different total. (The <a class="text-link" href="#method/vae">VAE and the ELBO</a> page goes through the same example in more detail.)`) + '</p>',
  figure: () => figSvg(640, 232,
    fig.text(320, 20, L("同一个 −ELBO，两种用法", "One −ELBO, two uses"), "fig-strong") +
    fig.box(150, 34, 130, 36, "R = KL(q‖p(z))", "fig-box-blue") +
    fig.box(280, 34, 210, 36, "D = 𝔼[−log₂ p(x|z)]", "fig-box-warn") +
    fig.text(495, 57, "= −ELBO", "fig-small", "start") +
    fig.arrow(240, 74, 170, 124) + fig.arrow(400, 74, 470, 124) +
    fig.box(30, 128, 270, 86, "") + fig.box(340, 128, 270, 86, "", "fig-box-muted") +
    fig.text(165, 152, L("无损（如 BB-ANS）", "Lossless (e.g. BB-ANS)"), "fig-strong") +
    fig.text(165, 176, L("发 R + D 比特", "send R + D bits"), "fig-small") +
    fig.text(165, 198, L("接收方得到精确的 x", "receiver gets exactly x"), "fig-small fig-accent-text") +
    fig.text(475, 152, L("有损（如 Ballé 等）", "Lossy (e.g. Ballé et al.)"), "fig-strong") +
    fig.text(475, 176, L("只发 R 比特，D 不发", "send R bits, drop D"), "fig-small") +
    fig.text(475, 198, L("接收方输出近似图，λ 调节取舍", "receiver outputs an approximation; λ sets the trade-off"), "fig-small fig-muted-text"),
    L("ELBO 的两项在无损和有损压缩中的角色", "The roles of the ELBO's two terms in lossless and lossy compression")),
  caption: [
    "蓝色的 R 是潜变量 z 的净代价，橙色的 D 是“知道 z 以后，精确描述 x 还要多少比特”。无损压缩两部分都付；有损压缩只付 R，解码器直接输出解码网络按 z 画出的近似图，把 D 换成看得见的误差。",
    "Blue R is the net cost of the latent variable z; orange D is how many more bits it takes to describe x exactly once z is known. Lossless compression pays both; lossy compression pays only R, and the decoder simply outputs the decoder network's approximate picture for z, turning D into visible error.",
  ],
  how: [
    ["写出 −ELBO = D + R：D = 𝔼[−log₂ p(x|z)]，R = KL(q(z|x) ‖ p(z))。", "Write −ELBO = D + R, with D = 𝔼[−log₂ p(x|z)] and R = KL(q(z|x) ‖ p(z))."],
    ["若解码网络给每个整数像素值一个正态形状的概率（均值 x̂(z)、标准差 σ<sub>dec</sub>），D 就是均方误差（MSE）换了单位，再加一个常数。", "If the decoder network gives each integer pixel value a normal-shaped probability (mean x̂(z), standard deviation σ<sub>dec</sub>), D is the mean squared error (MSE) in different units, plus a constant."],
    ["对数据取平均：R ≥ I(X;Z) ≥ H(X) − D，所以平均而言 D + R ≥ H(X)。", "Average over the data: R ≥ I(X;Z) ≥ H(X) − D, so on average D + R ≥ H(X)."],
    ["给两项加权（β-VAE 的 D + β·R，有损编码器的 R + λ·MSE），就沿着率失真曲线移动。", "Weight the two terms (β-VAE's D + β·R, a lossy codec's R + λ·MSE) to move along a rate–distortion curve."],
    ["权重 1 : 1 时，目标就是无损文件大小（用 bits-back 实现）；只发 R，就是有损压缩。", "With weights 1 : 1 the objective is the lossless file size (achieved with bits-back); send only R and it is lossy compression."],
  ],
  deep: [
    {
      id: "rd-terms",
      title: ["码率 R 和失真 D 各是什么", "What the rate R and the distortion D are"],
      body: () => [
        `<p><b class="r">码率 R</b> 是 z 的净代价。展开 KL：</p>
        ${vaeMath('R = KL( q(z|x) ‖ p(z) ) = 𝔼<sub>q</sub>[ −log₂ p(z) ] − H(q)', "“按先验付 z” − “拿回来的比特”")}
        <p>其中 H(q) = 𝔼<sub>q</sub>[−log₂ q(z|x)] 是猜测 q 的熵，也就是 bits-back 平均能拿回来的比特。bits-back 用两句话说：发送方不自己挑 z，而是拿熵编码器里已有的比特（之前压好的数据），以 q(z|x) 为表做一次 ANS 解码。这一步总能得到一个 z，同时拿走约 −log₂ q(z|x) 比特；接收方还原出 x 后算出同一个 q(z|x)，再把 z 编码回去，那些比特就原样回来了。所以 z 的净代价是 −log₂ p(z) + log₂ q(z|x)，平均正好是 R。<a class="text-link" href="#method/bits-back">BB-ANS</a> 就是用 ANS 熵编码器实现的这套做法（一页有手算例子）。</p>
        <p><b class="d">失真 D</b> 是知道 z 以后还要多少比特才能把 x 精确定下来，也就是“x 离 z 预测的样子有多远”，用比特来量。若解码网络对每个整数像素值给出一个正态形状的概率，均值为 x̂(z)、标准差为 σ<sub>dec</sub>（“离散化正态”：某个值的概率约等于该处密度 × 1）：</p>
        ${vaeMath('−log₂ p(x|z) ≈ ‖x − x̂(z)‖² / (2σ<sub>dec</sub>² ln 2) + 常数', "所以 D 就是换了单位的均方误差（MSE）")}
        <p>（x̂、σ<sub>dec</sub> 属于解码网络，不是 VAE 一页里编码网络的 μ、σ。连续密度本身不是比特数，要先变成整数像素值的概率才行。）</p>
        <p>于是两类压缩是<b>同一个目标的两种读法</b>：</p>
        <ul>
          <li><b>无损</b>：R 的比特和 D 的比特都发，接收方得到精确的 x，文件大小 = R + D = −ELBO。</li>
          <li><b>有损（Ballé 等，2017；及其超先验版本，2018。超先验就是再加一层潜变量，专门预测下面那层潜变量的分布）</b>：只发 R 的比特，不发 D 的比特，接收方直接输出 x̂(z)，接受这点误差。它们的损失 R + λ·MSE 和 R + D 只差一个常数，λ 决定 σ<sub>dec</sub>：λ 越大，σ<sub>dec</sub> 越小，误差的代价越高。</li>
          <li>另一点不同：这些编码器会把潜变量取整。训练时用“加上 −½ 到 ½ 的均匀噪声”来模拟取整，相当于 q 是宽度为 1 的均匀分布。取整以后，这个宽 1 的范围正好覆盖一个取整格，q 把全部概率放在一个值上：z 完全由 x 决定，−log₂ q = 0，一个比特也拿不回来。码率就只剩 𝔼[−log₂ p(z)]，所以取整后的潜变量用不上 bits-back。</li>
        </ul>
        <div class="table-wrap"><table><thead><tr><th>方法</th><th class="r">码率项</th><th class="d">失真项</th><th>权重（码率 : 失真）</th><th>发什么</th></tr></thead><tbody>
          <tr><td>VAE 训练（−ELBO）</td><td>KL(q‖p(z))</td><td>𝔼[−log₂ p(x|z)]</td><td>1 : 1</td><td>——（只是训练）</td></tr>
          <tr><td>β-VAE（KL 项乘以 β 的 VAE）</td><td>β · KL</td><td>𝔼[−log₂ p(x|z)]</td><td>β : 1</td><td>——</td></tr>
          <tr><td>Ballé 有损编码器</td><td>𝔼[−log₂ p(z)]（q 为宽 1 的均匀分布，没有拿回）</td><td>λ · MSE</td><td>1 : λ</td><td>只发 R</td></tr>
          <tr><td>BB-ANS 无损</td><td>KL（付 z − 拿回）</td><td>𝔼[−log₂ p(x|z)]，真的付出去</td><td>1 : 1</td><td>R 和 D 都发</td></tr>
        </tbody></table></div>`,
        `<p>The <b class="r">rate R</b> is the net cost of z. Expanding the KL:</p>
        ${vaeMath('R = KL( q(z|x) ‖ p(z) ) = 𝔼<sub>q</sub>[ −log₂ p(z) ] − H(q)', "“pay for z under the prior” − “bits taken back”")}
        <p>Here H(q) = 𝔼<sub>q</sub>[−log₂ q(z|x)] is the entropy of the guess q: the bits that bits-back can take back on average. Bits-back in two sentences: the sender does not pick z itself, but runs one ANS decode, with q(z|x) as the table, on bits already in the coder (earlier compressed data); this always yields some z and removes about −log₂ q(z|x) bits. Once the receiver has recovered x, it computes the same q(z|x) and encodes z back, which restores those bits. So z’s net cost is −log₂ p(z) + log₂ q(z|x), which on average is exactly R. <a class="text-link" href="#method/bits-back">BB-ANS</a> is this scheme built on the ANS entropy coder (that page has a worked example).</p>
        <p>The <b class="d">distortion D</b> is how many more bits are needed, once z is known, to pin down the exact x: how far x is from what z predicts, measured in bits. If the decoder network gives each integer pixel value a probability shaped like a normal distribution with mean x̂(z) and standard deviation σ<sub>dec</sub> (a “discretized normal”: the probability of a value is about the density there × 1):</p>
        ${vaeMath('−log₂ p(x|z) ≈ ‖x − x̂(z)‖² / (2σ<sub>dec</sub>² ln 2) + const', "so D is mean squared error (MSE) in different units")}
        <p>(x̂ and σ<sub>dec</sub> belong to the decoder network; they are not the encoder’s μ, σ from the VAE page. A plain continuous density does not give bit counts until it is turned into probabilities of whole pixel values.)</p>
        <p>So the two kinds of compression are <b>one objective read two ways</b>:</p>
        <ul>
          <li><b>Lossless</b>: send both the R bits and the D bits; the receiver gets x exactly, and the file size is R + D = −ELBO.</li>
          <li><b>Lossy (Ballé et al., 2017; and its hyperprior version, 2018, which adds a second latent that predicts the first latent's distribution)</b>: send only the R bits and skip the D bits; the receiver outputs x̂(z) and accepts the error. Their loss, R + λ·MSE, equals R + D up to a constant, with σ<sub>dec</sub> set by λ: the larger λ, the smaller σ<sub>dec</sub> and the more expensive errors become.</li>
          <li>One more difference: these codecs round the latents. Training imitates rounding by adding uniform noise between −½ and ½, so q is a uniform distribution of width 1. After rounding, that width-1 range covers exactly one rounding bucket, so q puts all its probability on one value: z is fully determined by x, −log₂ q = 0, and no bits come back. The rate is just 𝔼[−log₂ p(z)], which is why bits-back has nothing to recover from the rounded latents.</li>
        </ul>
        <div class="table-wrap"><table><thead><tr><th>Method</th><th class="r">Rate term</th><th class="d">Distortion term</th><th>Weights (rate : distortion)</th><th>What is sent</th></tr></thead><tbody>
          <tr><td>VAE training (−ELBO)</td><td>KL(q‖p(z))</td><td>𝔼[−log₂ p(x|z)]</td><td>1 : 1</td><td>nothing (training only)</td></tr>
          <tr><td>β-VAE (a VAE whose KL term is multiplied by β)</td><td>β · KL</td><td>𝔼[−log₂ p(x|z)]</td><td>β : 1</td><td>nothing</td></tr>
          <tr><td>Ballé lossy codec</td><td>𝔼[−log₂ p(z)] (q uniform of width 1, nothing taken back)</td><td>λ · MSE</td><td>1 : λ</td><td>R only</td></tr>
          <tr><td>BB-ANS lossless</td><td>KL (pay for z − take back)</td><td>𝔼[−log₂ p(x|z)], actually paid</td><td>1 : 1</td><td>R and D</td></tr>
        </tbody></table></div>`,
      ],
    },
    {
      id: "rd-limit",
      title: ["极限：D + R ≥ H(X)", "The limit: D + R ≥ H(X)"],
      body: () => [
        `<p>Shannon 的率失真函数（这里写作 R*(D)，以区别于 VAE 的码率 R）是“平均失真不超过 D 时，每张图最少要多少比特”。它等于：在所有平均失真不超过 D 的编码方式 q(z|x) 中，${term("mutual-information", "互信息")} I(X;Z)（z 平均能告诉我们多少比特关于 x 的信息）能做到的最小值。对数据取平均以后，VAE 的码率 R 是 I(X;Z) 的上界（先验等于所有 q 的平均时取等号）。当失真 D 像上面那样用比特来量时，Alemi 等（2018）证明：</p>
        ${vaeMath("H(X) − D ≤ I(X;Z) ≤ R", "H(X)：数据本身的熵")}
        <p>移项得 D + R ≥ H(X)：对数据取平均后，−ELBO 永远低不过数据的真实熵，这正是无损压缩的极限。下图里，斜线 R + D = H(X) 左下方的三角形是不可能达到的区域；每个模型都落在斜线上或它的右上方。给两项不同的权重，模型就沿着一条率失真曲线滑动；权重 1 : 1 是唯一一个让目标<b>恰好等于无损文件大小</b>的选择。</p>
        <p>想亲手拖一拖：<a class="text-link" href="#learn/learned">学习型压缩</a>模块里的“玩具 2”在一个 8 比特像素上画出了这张平面，可以改码率和 σ，看点落在哪里。</p>`,
        `<p>Shannon's rate–distortion function, written R*(D) here to keep it apart from the VAE's rate R, is the fewest bits per image for an average distortion of at most D. It equals the smallest ${term("mutual-information")} I(X;Z) (how many bits z tells about x on average) achievable by any way of choosing z from x, q(z|x), whose average distortion is at most D. Averaged over the data, the VAE's rate R is an upper bound on I(X;Z) (with equality when the prior equals the average of all the guesses q). With the distortion D measured in bits as above, Alemi et al. (2018) show:</p>
        ${vaeMath("H(X) − D ≤ I(X;Z) ≤ R", "H(X): the entropy of the data itself")}
        <p>Rearranged, D + R ≥ H(X): averaged over the data, the −ELBO can never go below the true entropy of the data, which is exactly the lossless limit. In the figure below, the triangle below the diagonal R + D = H(X) cannot be reached; every model lands on the diagonal or above and to the right of it. Weighting the two terms differently slides the model along a rate–distortion curve; weights 1 : 1 are the one choice whose objective <b>equals the lossless file size</b>.</p>
        <p>To try it yourself, “Toy 2” in the <a class="text-link" href="#learn/learned">Learned compression</a> module draws this plane for one 8-bit pixel; change the rate and σ and see where the point lands.</p>`,
      ],
      figure: () => {
        const ox = 80, oy = 210, X = d => ox + d * 110, Y = r => oy - r * 38;
        return figSvg(640, 250,
          `<polygon points="${ox},${oy} ${X(0)},${Y(4)} ${X(4)},${oy}" fill="#f6ecdd"/>` +
          fig.line(ox, oy, 620, oy) + fig.line(ox, oy, ox, 20) +
          fig.line(X(0), Y(4), X(4), oy, "fig-dashed") +
          fig.text(350, 240, L("失真 D（比特）", "distortion D (bits)"), "fig-small") +
          fig.text(40, 110, L("码率 R（比特）", "rate R (bits)"), "fig-small", "middle") +
          fig.text(X(4), oy + 16, "H(X)", "fig-small") + fig.text(ox - 6, Y(4) + 4, "H(X)", "fig-small", "end") +
          fig.text(X(0.15), Y(0.5), L("不可能：R + D < H(X)", "impossible: R + D < H(X)"), "fig-small fig-muted-text", "start") +
          fig.text(X(0.15), Y(2.3), L("斜线：R + D = H(X)", "diagonal: R + D = H(X)"), "fig-small", "start") +
          fig.circle(X(0.4), Y(4.6), 6, "fig-box-blue") + fig.text(X(0.4) + 12, Y(4.6) + 4, L("λ 大：码率高、误差小", "large λ: high rate, small error"), "fig-small", "start") +
          fig.circle(X(1.9), Y(2.9), 6, "fig-box-accent") + fig.text(X(1.9) + 12, Y(2.9) + 4, L("权重 1 : 1：R + D 就是无损文件大小", "weights 1 : 1: R + D is the lossless file size"), "fig-small", "start") +
          fig.circle(X(3.5), Y(1.4), 6, "fig-box-warn") + fig.text(X(3.5) + 12, Y(1.4) - 2, L("λ 小：码率低、", "small λ: low rate,"), "fig-small", "start") + fig.text(X(3.5) + 12, Y(1.4) + 12, L("误差大", "large error"), "fig-small", "start"),
          L("率失真平面：所有模型都在斜线 R + D = H(X) 上或其右上方", "The rate–distortion plane: every model lies on or above the diagonal R + D = H(X)"));
      },
      caption: [
        "示意图（不是真实数据）。横轴是失真 D，纵轴是码率 R，都以比特计。有损编码器用 λ 在曲线上选点；无损压缩付的是 R + D 的总和。",
        "A sketch, not measured data. Distortion D runs across and rate R up, both in bits. Lossy codecs use λ to pick a point on the curve; lossless compression pays the total R + D.",
      ],
    },
  ],
  tradeoff: [
    "这个读法要求失真用比特来量，也就是解码网络得是一个真正的概率分布；“MSE 对应正态分布”只是一种选择，人眼觉得好看的度量（感知质量）放不进这个框架。H(X) 在实际中不知道，所以这条极限只能用来理解，不能直接告诉你离最优还差多少。它给出的是界限，不是一个现成的编码器。",
    "This reading needs the distortion measured in bits, which means the decoder network must be a genuine probability distribution; “MSE corresponds to a normal distribution” is only one choice, and measures of what looks good to people (perceptual quality) do not fit the framework. H(X) is unknown in practice, so the limit is for understanding, not for telling you how far you are from optimal. It gives bounds, not a ready-made codec.",
  ],
  legacy: [
    "端到端编码器的“码率 + λ × 失真”目标等价于 VAE 的目标，这一点 Ballé 等（2017）已经证明。Alemi 等把它放进更一般的框架：给两项不同的权重，就是在率失真曲线上选不同的点，λ 和 β 都是这样的权重。另外，Blau 与 Michaeli（2019）在经典率失真理论上加入了第三个维度“感知质量”（率–失真–感知权衡）。在无损这一边，它说明 bits-back 编码器的文件大小是 D + R，对数据取平均后永远低不过 H(X)。",
    "Ballé et al. (2017) had already shown that the “rate + λ × distortion” objective of end-to-end codecs is equivalent to a VAE objective. Alemi et al. put this in a more general framework: weighting the two terms differently picks different points on the rate–distortion curve, and λ and β are both such weights. Separately, Blau and Michaeli (2019) extended classical rate–distortion theory with a third axis, perceptual quality (the rate–distortion–perception trade-off). On the lossless side, it says a bits-back coder's file size is D + R and, averaged over the data, can never go below H(X).",
  ],
  modules: ["bayes", "learned", "entropy", "quantization"],
});
