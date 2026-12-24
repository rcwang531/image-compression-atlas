"use strict";

defineTerms({
  posterior: {
    zh: ["后验分布", "看到数据 x 之后，对潜变量 z 可能取什么值的概率分布，精确的后验记作 p(z|x)。它往往不止一个可能值，而是一片“都说得通”的范围。VAE 的编码网络给出它的一个近似，记作 q(z|x)。"],
    en: ["Posterior", "After seeing the data x, the probability distribution over what the latent variable z could be; the exact posterior is written p(z|x). Usually it is not one value but a range of values that all explain x reasonably well. A VAE's encoder network gives an approximation of it, written q(z|x).", "posterior"],
  },
  prior: {
    zh: ["先验", "还没看到数据时，对一个看不见的量（比如潜变量 z）各取值的概率估计，记作 p(z)。它不依赖于看到的数据。"],
    en: ["Prior", "The probability of each value of an unseen quantity (such as a latent variable z) before looking at any data, written p(z). It does not depend on the data.", "prior"],
  },
  likelihood: {
    zh: ["似然", "假设看不见的量取某个值 z 时，看到这份数据 x 的概率，记作 p(x|z)。它说的是“z 对 x 解释得多好”，对 z 求和并不等于 1。"],
    en: ["Likelihood", "The probability of seeing the data x if the unseen quantity has the value z, written p(x|z). It says how well z explains x; summed over z it does not have to give 1.", "likelihood"],
  },
  "bayes-rule": {
    zh: ["贝叶斯公式", "p(z|x) = p(z)·p(x|z) / p(x)：先验乘似然，再除以对所有 z 求和得到的 p(x)，就得到后验。"],
    en: ["Bayes' rule", "p(z|x) = p(z)·p(x|z) / p(x): multiply the prior by the likelihood, then divide by p(x), the sum over all z, to get the posterior.", "Bayes' rule"],
  },
});

(() => {
  const PX = { 0: { A: 11, B: 2, C: 3 }, 1: { A: 9, B: 6, C: 1 } };   // p(x | z), counts out of 16 (the BB-ANS page's two styles)
  const zColor = { 0: "#e2c26a", 1: "#a89bd6" };
  const xs = ["A", "B", "C"];

  // Tickets: style z gets prior[z] × 16 tickets (prior in eighths, 128 tickets in all); symbol x appears prior[z] × PX[z][x] times.
  function tally(c1, seen) {
    const prior = { 0: 8 - c1, 1: c1 };
    const rows = [0, 1].map(z => {
      const total = prior[z] * 16;
      const kept = seen ? prior[z] * PX[z][seen] : total;
      return { z, prior: prior[z], total, kept, like: seen ? PX[z][seen] : null };
    });
    const keptAll = rows[0].kept + rows[1].kept;
    return { rows, keptAll, prior };
  }

  function ticketsSvg(c1, seen) {
    const { prior } = tally(c1, seen);
    const size = 15, gap = 2, cols = 16, blockW = cols * (size + gap), left = [8, 8 + blockW + 30];
    const maxRows = Math.max(2, prior[0], prior[1]);
    let svg = "";
    [0, 1].forEach(z => {
      svg += `<text x="${left[z] + blockW / 2}" y="14" text-anchor="middle" class="bay-head">${L("风格 z=" + z, "style z=" + z)} · ${prior[z] * 16} ${L("张", "tickets")}</text>`;
      let i = 0;
      xs.forEach(x => {
        for (let k = 0; k < prior[z] * PX[z][x]; k++, i++) {
          const cx = left[z] + (i % cols) * (size + gap), cy = 22 + Math.floor(i / cols) * (size + gap);
          const on = !seen || seen === x;
          svg += `<rect x="${cx}" y="${cy}" width="${size}" height="${size}" rx="3" fill="${zColor[z]}" opacity="${on ? 1 : 0.13}"${seen && on ? ' stroke="#16282d" stroke-width="1.6"' : ""}/>` +
            `<text x="${cx + size / 2}" y="${cy + 11.5}" text-anchor="middle" class="bay-x" opacity="${on ? 1 : 0.3}">${x}</text>`;
        }
      });
      if (!prior[z]) svg += `<text x="${left[z] + blockW / 2}" y="60" text-anchor="middle" class="bay-x" opacity=".6">${L("（没有票）", "(no tickets)")}</text>`;
    });
    const H = 22 + maxRows * (size + gap) + 4;
    return `<svg viewBox="0 0 ${left[1] + blockW + 8} ${H}" role="img" aria-label="${esc(L("两种风格的票", "Tickets of the two styles"))}">${svg}</svg>`;
  }

  registerModule({
    id: "bayes",
    part: "learned",
    order: 0,
    track: "learned",
    title: ["先验、似然与后验", "Prior, likelihood and posterior"],
    summary: [
      "对一个看不见的量 z，看到数据之前它取各个值的概率叫先验，看到之后叫后验；从先验到后验只需要“数票”：先验乘似然，再归一化。",
      "For a hidden quantity z, how probable each of its values is before seeing the data is the prior; after seeing it, the posterior. Getting from one to the other is just counting tickets: prior times likelihood, then normalize.",
    ],
    tldr: [
      "有些压缩模型用一个看不见的东西来解释图像，比如它是用两种画风中的哪一种画的。我们看不到画风，但可以判断每种画风有多大可能。看图之前的判断叫先验，看图之后的判断叫后验，连接两者的是似然：如果是某种画风，画出这张图的可能性有多大。更新判断就像数彩票：先按先验给每种画风发彩票，再按似然在彩票上写图像，然后把和眼前这张图不符的彩票全部扔掉，剩下的彩票里每种画风占的比例就是后验。剩下的彩票占全部彩票的比例也有用，它就是这张图本身的概率，决定了存它要花多少比特。真实图像背后的可能性多得数不完，所以 VAE 这类神经网络模型会学着去猜后验，猜得越不准，多花的比特就越多。",
      "Some compression models explain an image through something hidden, such as which of two styles it was drawn in. You cannot see the style, but you can judge how probable each one is. The judgement before you look at the image is called the prior and the one after is called the posterior. What connects them is the likelihood: how probable this image would be if the style were known. Updating works like counting lottery tickets. Give each style tickets according to its prior, write images on them according to its likelihood, and throw away every ticket that does not match the image in front of you; each style's share of what is left is its posterior. The share of all tickets that survive is useful as well, because it is the probability of the image itself, which decides how many bits it takes to store. Real images have far too many hidden possibilities to count, so neural models such as VAEs learn to guess the posterior, and the worse the guess, the more bits are wasted.",
    ],
    needs: ["entropy"],
    milestones: ["vae", "elbo-rd", "bits-back", "local-bits-back", "hilloc", "mcbits"],

    render() {
      return {
        idea: `
          <p>${L(
            `学习型压缩里常有一个<b>看不见的量</b> z（${term("latent", "潜变量")}）：比如一张图是按哪种“风格”画的。我们看得见图 x，看不见 z。关于 z 有两种概率判断（每一种都是“z 取每个值各有多大可能”的一组概率，不是单个猜测值），区别只在于<b>看没看到 x</b>：`,
            `Learned compression often involves an <b>unseen quantity</b> z (a ${term("latent", "latent variable")}): say, which “style” an image was drawn in. We can see the image x but not z. There are two probability judgements about z (each is a set of probabilities, one for every possible value of z, not a single guessed value), and the only difference is <b>whether we have looked at x yet</b>:`)}</p>
          <ul>
            <li>${L(`<b>${term("prior", "先验")} p(z)</b>：还没看 x 时，z 取各个值的概率。比如“两种风格一样常见”，p(z=0) = p(z=1) = ½。`,
              `<b>The ${term("prior")} p(z)</b>: the probabilities of the possible values of z before looking at x. For example “both styles are equally common”, p(z=0) = p(z=1) = ½.`)}</li>
            <li>${L(`<b>${term("posterior", "后验")} p(z|x)</b>：看到 x 之后，z 取各个值的概率。读作“已知 x 时 z 的概率”。`,
              `<b>The ${term("posterior")} p(z|x)</b>: the probabilities of the possible values of z after seeing x. Read it as “the probability of z, given x”.`)}</li>
          </ul>
          <p>${L(
            `连接两者的是<b>${term("likelihood", "似然")} p(x|z)</b>：假如风格是 z，画出这个 x 的概率，也就是“z 对 x 解释得多好”。从先验到后验的规则叫${term("bayes-rule", "贝叶斯公式")}，但用“数票”来想最直观：`,
            `What connects them is the <b>${term("likelihood")} p(x|z)</b>: if the style were z, the probability of drawing this x; that is, how well z explains x. The rule that turns the prior into the posterior is ${term("bayes-rule")}, but it is easiest to think of it as counting tickets:`)}</p>
          <ol>
            <li>${L("按先验给每种风格分票：先验越大的风格，分到的票越多。", "Give each style tickets in proportion to its prior: a more likely style gets more tickets.")}</li>
            <li>${L("每张票上按似然写一个符号：风格 z 的票里，写 x 的比例就是 p(x|z)。", "Write a symbol on each ticket according to the likelihood: among style z's tickets, the share showing x is p(x|z).")}</li>
            <li>${L("看到 x 之后，把写着别的符号的票全扔掉。剩下的票里各风格占的比例，就是后验 p(z|x)。", "Once you see x, throw away every ticket showing a different symbol. The share of each style among the tickets left is the posterior p(z|x).")}</li>
          </ol>
          ${note("key", "<p>" + L(
            "剩下的票占全部票的比例，就是模型给 x 的概率 p(x)；熵编码器正是按它花 −log₂ p(x) 比特。所以“数票”同时给出两样压缩要用的东西：p(x)（决定码长）和后验（告诉我们哪些 z 能解释 x；BB-ANS 一页讲的 bits-back 技巧就想按后验来挑 z，实际模型里只能按后验的近似 q(z|x) 来挑，见下面第 3 节）。",
            "The share of all tickets that survive is the model's probability of x, p(x), which is exactly what an entropy coder spends −log₂ p(x) bits on. So counting tickets gives both things compression needs: p(x) (the code length) and the posterior (which z could explain x; the bits-back trick on the BB-ANS page wants to pick z by the posterior, and in real models it can only use an approximation to it, q(z|x), introduced in section 3).") + "</p>")}
          ${note("warn", "<p>" + L(
            "三个容易混的地方：① 先验 p(z) 不看 x，所以对每张图都一样；后验 p(z|x) 每张图都不同。② 似然 p(x|z) 不是 z 的概率分布：固定 x、把各个 z 的似然加起来，不一定等于 1。用下面玩具里的数字：看到 A 时，11/16 + 9/16 = 20/16，比 1 还大；看到 B 时，2/16 与 6/16 加起来又不到 1。③ “似然大”不等于“后验大”：一个风格很罕见时，即使它最能解释 x，后验也可能偏向另一个风格。",
            "Three easy mix-ups: ① The prior p(z) never looks at x, so it is the same for every image; the posterior p(z|x) differs from image to image. ② The likelihood p(x|z) is not a probability distribution over z: fix x and sum over z and you need not get 1. With the toy's numbers below, A's likelihoods add up to 11/16 + 9/16 = 20/16, more than 1, while B's, 2/16 and 6/16, add up to less than 1. ③ A larger likelihood does not mean a larger posterior: if a style is rare, the posterior can still favour the other style even when the rare one explains x best.") + "</p>")}`,

        play: `
          <div class="toy" data-bayes>
            ${guide({
              shows: L(
                "一共 128 张票。左边是风格 0 的票，右边是风格 1 的票，票数由先验决定；每张票上的字母按似然 p(x|z) 分配。风格 0 每 16 张里 11 张 A、2 张 B、3 张 C；风格 1 每 16 张里 9 张 A、6 张 B、1 张 C。先验各 ½ 时，128 张票上 A、B、C 的比例是 5 : 2 : 1，正是 ANS 模块用的那张表。选一个“看到的符号”，不符合的票会变淡，剩下的票里两种颜色的比例就是后验。",
                "There are 128 tickets. Style 0's tickets are on the left and style 1's on the right; how many each style gets is set by the prior. The letter on each ticket follows the likelihood p(x|z): per 16 tickets, style 0 has 11 A, 2 B and 3 C, and style 1 has 9 A, 6 B and 1 C. With prior ½ each, the 128 tickets show A, B and C in the ratio 5 : 2 : 1, exactly the table of the ANS module. Pick the symbol you see: tickets that do not match fade out, and the share of each colour among the tickets left is the posterior."),
              tries: [
                { do: L("先验各 ½，看到 B。", "Prior ½ each, and you see B."), set: { target: '[data-bay-preset="B"]', value: "click" },
                  see: L("风格 0 剩 8 张 B，风格 1 剩 24 张 B，比例 8 : 24。所以后验 p(z=0|B) = 8 ÷ (8 + 24) = 4/16，p(z=1|B) = 24 ÷ (8 + 24) = 12/16。注意后验的分母是“留下的票一共多少”（8 + 24 = 32），不是“这种风格自己有多少票”。剩下 32 张占 128 张的 2/8，所以 p(B) = 2/8，压缩 B 要花 −log₂(2/8) = 2 比特，和 ANS 模块里 B 的价钱一样。BB-ANS 一页用的正是这个模型：它把两种风格画成两条各 16 格（这 128 张票就是那 32 格各复制 4 份，所以那里是 2 个对 6 个 B 格），后验 4/16、12/16 记作 q(z|B)（为什么换成 q，见下面第 3 节）。",
                    "Style 0 keeps 8 B tickets and style 1 keeps 24, a ratio of 8 : 24. So the posterior is p(z=0|B) = 8 ÷ (8 + 24) = 4/16 and p(z=1|B) = 24 ÷ (8 + 24) = 12/16. Note that the posterior divides by all tickets kept (8 + 24 = 32), not by the style's own tickets. The 32 tickets left are 2/8 of 128, so p(B) = 2/8, and compressing B costs −log₂(2/8) = 2 bits, the same price B had in the ANS module. The BB-ANS page uses exactly this model: it draws the two styles as two strips of 16 cells (these 128 tickets are those 32 cells copied 4 times, so there it is 2 against 6 B cells), and writes the posterior 4/16, 12/16 as q(z|B) (section 3 explains why it gets the letter q).") },
                { do: L("换成看到 A。", "Now you see A instead."), set: { target: '[data-bay-preset="A"]', value: "click" },
                  see: L("风格 0 剩 44 张 A，风格 1 剩 36 张：后验 p(z=0|A) = 44/80 = 0.55。同样的先验，看到的东西不同，后验就不同。",
                    "Style 0 keeps 44 A tickets, style 1 keeps 36: the posterior is p(z=0|A) = 44/80 = 0.55. Same prior, different observation, different posterior.") },
                { do: L("看到 C。", "You see C."), set: { target: '[data-bay-preset="C"]', value: "click" },
                  see: L("风格 0 写 C 的比例（3/16）是风格 1（1/16）的 3 倍，所以 C 指向风格 0：剩 12 张对 4 张，后验 p(z=0|C) = 12 ÷ (12 + 4) = 0.75（正好是看到 B 时 8 : 24 的反向）。",
                    "Style 0 shows C three times as often as style 1 (3/16 against 1/16), so C points to style 0: 12 tickets against 4 are kept, and the posterior is p(z=0|C) = 12 ÷ (12 + 4) = 0.75 (the mirror image of B's 8 : 24).") },
                { do: L("把风格 1 的先验降到 2/16，仍然看到 B。", "Lower style 1's prior to 2/16, still seeing B."), set: { target: '[data-bay-preset="rare"]', value: "click" },
                  see: L("风格 1 只有 16 张票，其中 6 张 B；风格 0 有 112 张票，其中 14 张 B。虽然风格 1 最能解释 B（似然 6/16 对 2/16），后验却是 p(z=1|B) = 6/20 = 0.3：先验太小，证据不够翻盘。",
                    "Style 1 now has only 16 tickets, 6 of them B; style 0 has 112, of which 14 are B. Style 1 explains B best (likelihood 6/16 against 2/16), yet the posterior is p(z=1|B) = 6/20 = 0.3: its prior is so small that the evidence cannot overturn it.") },
              ],
              reassure: L("不需要记公式。只要会数：剩下的票里，各种颜色各占多少。",
                "No formula to memorize. Just count: among the tickets left, how much of each colour is there?"),
            })}
            <div class="toy-row">
              <label><span>${L("风格 1 的先验 p(z=1)", "Style 1's prior p(z=1)")} = <output data-bay-out></output></span>
                <input type="range" min="0" max="8" value="4" data-bay-prior></label>
              <div class="seg" role="group" aria-label="${L("看到的符号", "Symbol seen")}">
                <button type="button" data-bay-x="" aria-pressed="true">${L("还没看到", "Not looked yet")}</button>
                ${xs.map(x => `<button type="button" data-bay-x="${x}" aria-pressed="false">${L("看到 ", "See ")}${x}</button>`).join("")}
              </div>
              ${["A", "B", "C", "rare"].map(k => `<button type="button" hidden data-bay-preset="${k}"></button>`).join("")}
            </div>
            ${legend([[zColor[0], L("风格 z=0 的票", "style z=0 tickets")], [zColor[1], L("风格 z=1 的票", "style z=1 tickets")],
              ['<i style="background:#fff;border:1.6px solid #16282d"></i>', L("描边 = 和看到的符号一致，留下", "outlined = matches what you saw; kept")],
              ['<i style="background:#ddd;opacity:.3"></i>', L("变淡 = 扔掉", "faded = thrown away")]])}
            <div class="bay-wrap"><div data-bay-tickets></div><div data-bay-table></div></div>
            <p class="readout" data-bay-readout aria-live="polite"></p>
          </div>`,

        build: `
          <p>${L(
            "把“数票”写成公式就是贝叶斯公式。分子是“这种风格、又写着 x 的票占全部票的比例”（先验 × 似然），分母是“写着 x 的票占全部票的比例”（对所有 z 加起来），也就是 p(x)：",
            "Written as a formula, ticket counting is Bayes' rule. The numerator is the share of all tickets that are of this style and show x (prior × likelihood); the denominator is the share of all tickets that show x (summed over every z), which is p(x):")}</p>
          <span class="math-block">p(z|x) = p(z) · p(x|z) / p(x),  p(x) = Σ<sub>z</sub> p(z) · p(x|z)</span>
          ${pseudo([
            "function POSTERIOR(x, prior, likelihood):",
            "  for each z:  w[z] ← prior[z] · likelihood[z][x]   // " + L("留下的票（占全部的比例）", "share of tickets kept"),
            "  px ← Σ w[z]                                        // " + L("就是 p(x)", "= p(x)"),
            "  for each z:  post[z] ← w[z] / px",
            "  return post, px",
          ])}
          <p>${L(
            `这里 z 只有两个取值，数票很容易。真实的 VAE（变分自编码器，一种用神经网络做的潜变量模型）里 z 是一串几百个实数，取值多得数不完，p(x) 和后验都算不出来。所以 VAE 让一个“编码网络”看着 x 直接<b>猜</b>后验，记作 q(z|x)；猜得离精确后验 p(z|x) 越远，压缩平均多付的比特就越多：平均多付的正好是 ${term("kl-divergence", "KL 散度")} KL(q(z|x) ‖ p(z|x))，即真实分布是 p(z|x)、却按 q 来做时平均多付的比特。详见 <a class="text-link" href="#method/vae">VAE 与 ELBO</a> 一页；bits-back 怎样按 q(z|x) 抽 z，见 <a class="text-link" href="#method/bits-back">BB-ANS</a> 一页。`,
            `Here z has only two values, so counting is easy. In a real VAE (variational autoencoder, a latent-variable model built from neural networks), z is a vector of hundreds of real numbers, with far too many values to count, so neither p(x) nor the posterior can be computed. Instead, a VAE has an “encoder network” look at x and <b>guess</b> the posterior; the guess is written q(z|x). The further the guess is from the exact posterior p(z|x), the more bits compression wastes on average: exactly the ${term("kl-divergence")} KL(q(z|x) ‖ p(z|x)), the average extra bits for working with q when the truth is p(z|x). See the <a class="text-link" href="#method/vae">VAE and the ELBO</a> page; for how bits-back draws z with q(z|x), see the <a class="text-link" href="#method/bits-back">BB-ANS</a> page.`)}</p>`,

        remember: [
          L("先验 p(z)：没看 x 时 z 取各个值的概率；后验 p(z|x)：看到 x 之后 z 取各个值的概率。", "Prior p(z): the probabilities of the values of z before seeing x; posterior p(z|x): the same after seeing x."),
          L("似然 p(x|z)：z 对 x 解释得多好。后验 = 先验 × 似然 ÷ p(x)：先乘，再除以总和归一化。", "Likelihood p(x|z): how well z explains x. Posterior = prior × likelihood ÷ p(x): multiply, then divide by the total to normalize."),
          L("p(x) = Σ p(z)p(x|z) 是模型给数据的概率，压缩要花 −log₂ p(x) 比特。", "p(x) = Σ p(z)p(x|z) is the model's probability of the data, and compression spends −log₂ p(x) bits on it."),
          L("真实模型里后验算不出来，VAE 用编码网络的猜测 q(z|x) 近似它。", "In real models the posterior cannot be computed, so a VAE approximates it with the encoder network's guess q(z|x)."),
        ],

        check: [
          {
            q: L("先验 p(z=0) = 7/8，p(z=1) = 1/8。风格 0 画出 B 的概率（似然 p(B|z=0)）是 2/16，风格 1 是 6/16。看到 B 后，p(z=1|B) 是多少？", "Prior p(z=0) = 7/8, p(z=1) = 1/8. Style 0 draws B with probability 2/16 (the likelihood p(B|z=0)), style 1 with 6/16. After seeing B, what is p(z=1|B)?"),
            options: ["6/16 ≈ 0.38", "6/20 = 0.3", "1/8 × 6/16 ≈ 0.05"],
            answer: 1,
            why: L("先验 × 似然：风格 1 是 1/8 × 6/16 = 6/128，风格 0 是 7/8 × 2/16 = 14/128；归一化后 6/(6 + 14) = 0.3。0.38 是把似然当成了后验；0.05 只是分子，还没除以 p(B) = 20/128。", "Prior × likelihood: style 1 gives 1/8 × 6/16 = 6/128, style 0 gives 7/8 × 2/16 = 14/128; normalized, 6/(6 + 14) = 0.3. 0.38 mistakes the likelihood for the posterior; 0.05 is only the numerator before dividing by p(B) = 20/128."),
          },
          {
            q: L("哪个量不依赖于看到的数据 x？", "Which quantity does not depend on the observed data x?"),
            options: [L("后验 p(z|x)", "The posterior p(z|x)"), L("先验 p(z)", "The prior p(z)"), L("编码网络的猜测 q(z|x)", "The encoder network's guess q(z|x)")],
            answer: 1,
            why: L("先验是在看数据之前定下的；后验和它的近似 q(z|x) 都要看了 x 才能算。", "The prior is fixed before looking at the data; the posterior and its approximation q(z|x) both need x."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-bayes]");
      const priorIn = toy.querySelector("[data-bay-prior]");
      let seen = "";
      const frac = (n, d, a, b) => d ? `${n}/(${a} + ${b})` + ` ≈ ${(n / d).toFixed(2)}` : "—";
      const draw = () => {
        const c1 = Number(priorIn.value);
        toy.querySelector("[data-bay-out]").textContent = 2 * c1 + "/16";
        toy.querySelectorAll("[data-bay-x]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.bayX === seen)));
        toy.querySelector("[data-bay-tickets]").innerHTML = ticketsSvg(c1, seen);
        const t = tally(c1, seen);
        const cell = (z, v) => `<td style="background:${zColor[z]}33">${v}</td>`;
        toy.querySelector("[data-bay-table]").innerHTML = `<div class="table-wrap"><table class="bay-table"><thead><tr><th></th><th>z = 0</th><th>z = 1</th></tr></thead><tbody>
          <tr><th>${L("先验 p(z)", "prior p(z)")}</th>${t.rows.map(r => cell(r.z, 2 * r.prior + "/16")).join("")}</tr>
          <tr><th>${seen ? L("似然 p(" + seen + "|z)", "likelihood p(" + seen + "|z)") : L("似然 p(x|z)", "likelihood p(x|z)")}</th>${t.rows.map(r => cell(r.z, seen ? r.like + "/16" : L("先选一个符号", "pick a symbol"))).join("")}</tr>
          <tr><th>${L("留下 / 该风格共有", "kept / this style’s total")}</th>${t.rows.map(r => cell(r.z, r.kept + " / " + r.total)).join("")}</tr>
          <tr><th>${seen ? L("后验 p(z|" + seen + ")", "posterior p(z|" + seen + ")") : L("后验", "posterior")}</th>${t.rows.map(r => cell(r.z, seen ? "<b>" + frac(r.kept, t.keptAll, t.rows[0].kept, t.rows[1].kept) + "</b>" : "—")).join("")}</tr>
          </tbody></table></div>`;
        const px = t.keptAll / 128;
        toy.querySelector("[data-bay-readout]").innerHTML = !seen
          ? L("还没看到 x，所以 z 的概率就是先验：" + 2 * (8 - c1) + "/16 对 " + 2 * c1 + "/16。选一个“看到的符号”。", "No x seen yet, so the probabilities of z are just the prior: " + 2 * (8 - c1) + "/16 against " + 2 * c1 + "/16. Pick a symbol you see.")
          : L(`看到 ${seen}：留下 ${t.rows[0].kept} + ${t.rows[1].kept} = ${t.keptAll} 张票。后验 = 各颜色在留下的票里的比例。留下的票占全部 128 张的 ${t.keptAll}/128，所以 p(${seen}) = ${px.toFixed(3)}，压缩它要花 −log₂ p(${seen}) = ${(-Math.log2(px)).toFixed(2)} 比特。`,
              `You see ${seen}: ${t.rows[0].kept} + ${t.rows[1].kept} = ${t.keptAll} tickets are kept. The posterior is each colour's share of the kept tickets. The kept tickets are ${t.keptAll}/128 of all 128, so p(${seen}) = ${px.toFixed(3)}, and compressing it costs −log₂ p(${seen}) = ${(-Math.log2(px)).toFixed(2)} bits.`);
      };
      toy.addEventListener("click", event => {
        const preset = event.target.closest("[data-bay-preset]");
        if (preset) {
          const k = preset.dataset.bayPreset;
          priorIn.value = k === "rare" ? 1 : 4;
          seen = k === "rare" ? "B" : k;
          draw();
          toy.querySelector("[data-bay-tickets]").scrollIntoView({ block: "nearest", behavior: "smooth" });
          return;
        }
        const b = event.target.closest("[data-bay-x]");
        if (!b) return;
        seen = b.dataset.bayX;
        draw();
      });
      priorIn.addEventListener("input", draw);
      draw();
    },
  });
})();
