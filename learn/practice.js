"use strict";

/*
 * Test your learning: a mixed quiz across the lessons, small hand calculations,
 * build-it-yourself projects, and real competitions, benchmarks and open-source
 * projects where a learner can try the ideas on real data.
 * Facts about competitions were checked on their own pages in December 2026.
 */

(() => {
  const ext = (url, label) => '<a class="text-link" href="' + url + '" target="_blank" rel="noopener">' + label + " ↗</a>";

  // A chip that links to a lesson, coloured by its track.
  const lessonChip = id => {
    const m = moduleById(id);
    if (!m) return "";
    return '<a class="pr-lesson" data-track="' + m.track + '" href="#learn/' + id + '">' +
      String(moduleNumber(m)).padStart(2, "0") + " · " + pick(m.title) + "</a>";
  };
  const lessonChips = ids => '<span class="pr-lessons">' + ids.map(lessonChip).join("") + "</span>";

  /* ---------- 1. Mixed quiz ---------- */

  const quiz = [
    {
      lesson: "pipeline",
      q: ["在有损编解码器里，真正丢掉信息的是哪一步？", "In a lossy codec, which step actually throws information away?"],
      options: [["变换（如 DCT）", "The transform (such as the DCT)"], ["量化", "Quantization"], ["熵编码", "Entropy coding"], ["预测", "Prediction"]],
      answer: 1,
      why: ["变换、预测和熵编码都可以完全逆转；只有量化把许多输入值并成一个，丢掉的部分再也找不回来。",
        "The transform, prediction and entropy coding can all be undone exactly. Only quantization merges many input values into one, and what it merges cannot be recovered."],
    },
    {
      lesson: "entropy",
      q: ["一个信源输出 A、B、C、D 的概率分别是 1/2、1/4、1/8、1/8。它的熵是多少？", "A source emits A, B, C, D with probabilities 1/2, 1/4, 1/8, 1/8. What is its entropy?"],
      options: [["1.5 比特/符号", "1.5 bits/symbol"], ["1.75 比特/符号", "1.75 bits/symbol"], ["2 比特/符号", "2 bits/symbol"], ["2.25 比特/符号", "2.25 bits/symbol"]],
      answer: 1,
      why: ["H = ½·1 + ¼·2 + ⅛·3 + ⅛·3 = 1.75。概率越不均匀，熵越低于 log₂4 = 2。",
        "H = ½·1 + ¼·2 + ⅛·3 + ⅛·3 = 1.75. The more uneven the probabilities, the further the entropy falls below log₂4 = 2."],
    },
    {
      lesson: "huffman",
      q: ["如果一个符号出现的概率是 0.99，Huffman 编码最少要给它几比特？", "If one symbol has probability 0.99, how few bits can a Huffman code give it?"],
      options: [["约 0.015 比特", "About 0.015 bits"], ["0 比特", "0 bits"], ["1 比特", "1 bit"], ["要看其他符号", "It depends on the other symbols"]],
      answer: 2,
      why: ["Huffman 给每个符号整数个比特，最短也是 1 比特，而这个符号的信息量只有 −log₂0.99 ≈ 0.015 比特。这正是算术编码和 ANS 要解决的浪费。",
        "Huffman gives every symbol a whole number of bits, so at least 1, though this symbol carries only −log₂0.99 ≈ 0.015 bits. That waste is what arithmetic coding and ANS remove."],
    },
    {
      lesson: "arithmetic",
      q: ["算术编码最后输出的是什么？", "What does an arithmetic coder output in the end?"],
      options: [["每个符号一个码字", "One codeword per symbol"], ["一个落在最终区间里的数", "One number that falls inside the final interval"], ["一张频率表", "A frequency table"], ["一组 (距离, 长度) 对", "A list of (distance, length) pairs"]],
      answer: 1,
      why: ["每个符号把当前区间按它的概率缩小；最后只需写出区间里任意一个数，区间越窄需要的比特越多，总长接近信息量之和。",
        "Each symbol shrinks the current interval by its probability. At the end it writes any number inside the interval: the narrower the interval, the more bits, and the total comes close to the sum of the information."],
    },
    {
      lesson: "ans",
      q: ["ANS 被 zstd 和 JPEG XL 采用，主要是因为：", "zstd and JPEG XL use ANS mainly because:"],
      options: [["它比算术编码压得明显更小", "It compresses much smaller than arithmetic coding"], ["压缩率接近算术编码，但用一个整数状态和查表，速度快得多", "It compresses about as well as arithmetic coding, but with one integer state and table lookups it is much faster"], ["它不需要概率", "It needs no probabilities"], ["它是有损的", "It is lossy"]],
      answer: 1,
      why: ["ANS 把整条消息压进一个整数状态，编解码只需乘、除和查表，压缩率与算术编码相当。",
        "ANS packs the message into one integer state. Coding needs only multiplies, divides and table lookups, and the compression is on par with arithmetic coding."],
    },
    {
      lesson: "lz77",
      q: ["LZ77 用什么代替重复出现的内容？", "What does LZ77 put in place of repeated content?"],
      options: [["一个更短的 Huffman 码", "A shorter Huffman code"], ["指回前文的 (距离, 长度) 对", "A (distance, length) pair that points back into earlier text"], ["重复的次数", "A repeat count"], ["一个哈希值", "A hash"]],
      answer: 1,
      why: ["解码器把距离之前的那段内容照抄长度个字符。长度可以大于距离，所以 \"abcabcabc\" 能写成 abc 加一次 (3, 6)。",
        "The decoder copies length characters starting distance back. The length may exceed the distance, so \"abcabcabc\" becomes abc plus one (3, 6)."],
    },
    {
      lesson: "prediction",
      q: ["一行像素 50, 52, 54, 56 用“左邻”预测，残差是什么？为什么这样有帮助？", "A pixel row 50, 52, 54, 56 is predicted from its left neighbour. What are the residuals, and why does it help?"],
      options: [["50, 2, 2, 2；残差集中在 0 附近，熵更低", "50, 2, 2, 2; the residuals cluster near zero, so their entropy is lower"], ["0, 0, 0, 0；全部被删除", "0, 0, 0, 0; everything is deleted"], ["50, 52, 54, 56；没有变化", "50, 52, 54, 56; nothing changes"], ["2, 2, 2, 2；第一个像素可以丢掉", "2, 2, 2, 2; the first pixel can be dropped"]],
      answer: 0,
      why: ["第一个像素原样发送，之后只发差值。差值小而且重复，熵编码就能用很少的比特。解码器把差值加回去，一点不差。",
        "The first pixel is sent as is, then only differences. Small, repeated differences cost few bits after entropy coding, and the decoder adds them back exactly."],
    },
    {
      lesson: "context",
      q: ["上下文建模为什么能省比特？", "Why does context modelling save bits?"],
      options: [["它丢掉了罕见符号", "It drops rare symbols"], ["下一个符号的概率随周围内容变化，按上下文估计的概率更准", "The next symbol's probability depends on what surrounds it, so probabilities estimated per context are sharper"], ["它把图像缩小了", "It shrinks the image"], ["它让所有符号等概率", "It makes all symbols equally likely"]],
      answer: 1,
      why: ["概率越准，编码越短。英文里 q 后面几乎总是 u；平坦区域里的像素几乎总等于邻居。",
        "Sharper probabilities give shorter codes. In English, q is nearly always followed by u; in a flat area, a pixel nearly always equals its neighbours."],
    },
    {
      lesson: "dct",
      q: ["JPEG 为什么先做 DCT？", "Why does JPEG apply the DCT first?"],
      options: [["DCT 本身就能把文件变小", "The DCT itself makes the file smaller"], ["平滑块的能量集中到少数低频系数，其余系数接近 0，便于量化后丢弃", "A smooth block's energy gathers in a few low-frequency coefficients and the rest are near zero, ready to be quantized away"], ["DCT 能去除噪声", "The DCT removes noise"], ["DCT 把颜色转成灰度", "The DCT turns colour into grey"]],
      answer: 1,
      why: ["DCT 是可逆的，64 个像素变成 64 个系数，数目不变；省空间靠的是之后的量化和熵编码。",
        "The DCT is reversible: 64 pixels become 64 coefficients. The saving comes from the quantization and entropy coding that follow."],
    },
    {
      lesson: "quantization",
      q: ["用步长 Δ = 10 的均匀量化（四舍五入），单个值的最大误差是多少？", "With a uniform quantizer of step Δ = 10 (round to nearest), what is the largest error for one value?"],
      options: [["10", "10"], ["5", "5"], ["1", "1"], ["0", "0"]],
      answer: 1,
      why: ["四舍五入到最近的格点，误差最多半个步长：Δ/2 = 5。步长加倍，比特变少，误差上限也加倍。",
        "Rounding to the nearest level is off by at most half a step: Δ/2 = 5. Doubling the step saves bits and doubles that bound."],
    },
    {
      lesson: "wavelet",
      q: ["用整数 lifting 实现小波变换，最大的好处是什么？", "What is the main gain from doing a wavelet transform with integer lifting?"],
      options: [["变换完全可逆，可以无损压缩", "The transform is exactly reversible, so compression can be lossless"], ["不需要熵编码", "No entropy coding is needed"], ["图像分辨率变高", "The image gets sharper"], ["只能用于有损压缩", "It only works for lossy compression"]],
      answer: 0,
      why: ["每个 lifting 步骤只加减整数取整后的值，解码器按相反顺序减回去即可，这就是 JPEG 2000 无损模式的 5/3 小波。",
        "Each lifting step adds or subtracts a rounded integer, which the decoder subtracts back in reverse order. That is the 5/3 wavelet in JPEG 2000's lossless mode."],
    },
    {
      lesson: "nearlossless",
      q: ["整数像素要求误差不超过 δ = 2，残差量化的步长应取多少？", "For integer pixels with an error bound δ = 2, what step should quantize the residuals?"],
      options: [["2", "2"], ["4", "4"], ["5", "5"], ["8", "8"]],
      answer: 2,
      why: ["步长 2δ + 1 = 5：每个格点覆盖 5 个相邻整数，离格点最远 2。δ = 0 时步长为 1，就是无损。",
        "The step is 2δ + 1 = 5: each level covers 5 neighbouring integers, none more than 2 away. With δ = 0 the step is 1, which is lossless."],
    },
    {
      lesson: "jpeg",
      q: ["日常使用的 .jpg（基线 JPEG）为什么不能一个比特不差地还原？", "Why can an everyday .jpg (baseline JPEG) not restore every bit?"],
      options: [["因为用了 Huffman 编码", "Because it uses Huffman coding"], ["因为 DCT 系数被量化了", "Because the DCT coefficients are quantized"], ["因为分成了 8×8 块", "Because it splits the image into 8×8 blocks"], ["因为文件头很大", "Because the header is large"]],
      answer: 1,
      why: ["量化把系数除以量化表再取整，这一步不可逆。JPEG 家族里 JPEG-LS、JPEG 2000 的 5/3 模式和 JPEG XL 都有真正的无损模式。",
        "Quantization divides coefficients by a table and rounds, which cannot be undone. In the JPEG family, JPEG-LS, JPEG 2000 with the 5/3 wavelet and JPEG XL all have true lossless modes."],
    },
    {
      lesson: "learned",
      q: ["学习型编解码器里，熵模型（如超先验）负责什么？", "In a learned codec, what does the entropy model (such as a hyperprior) do?"],
      options: [["生成更清晰的图像", "Generates a sharper image"], ["预测潜变量的概率分布，让算术编码少花比特", "Predicts the probability distribution of the latents, so the arithmetic coder spends fewer bits"], ["代替量化", "Replaces quantization"], ["存储网络权重", "Stores the network weights"]],
      answer: 1,
      why: ["训练时最小化 R + λD：R 就是熵模型给出的码长，D 是失真。概率预测得越准，R 越小。",
        "Training minimizes R + λD, where R is the code length the entropy model gives and D is the distortion. The better the probabilities, the smaller R."],
    },
    {
      lesson: "trees",
      q: ["决策树在每个节点怎样选择切分？", "How does a decision tree choose the split at each node?"],
      options: [["随机选择", "At random"], ["选让熵下降最多的切分（信息增益最大）", "It picks the split that lowers entropy the most (the largest information gain)"], ["选样本最多的类别", "It picks the most common class"], ["选最短的特征名", "It picks the shortest feature name"]],
      answer: 1,
      why: ["信息增益就是切分前后熵的差。好的切分让每个子节点更“纯”，描述标签所需的比特更少，和压缩是同一回事。",
        "Information gain is the drop in entropy from the split. A good split makes each child purer, so describing the labels takes fewer bits, which is the same idea as compression."],
    },
    {
      lesson: "satellite",
      q: ["卫星为什么要在星上压缩图像？", "Why do satellites compress images on board?"],
      options: [["为了让图像更好看", "To make the images look better"], ["下行链路速度固定，而且只有经过地面站时才能传，传不完就得丢", "The downlink speed is fixed and only works while a ground station is in view, so anything that does not fit is lost"], ["因为地面没有存储", "Because there is no storage on the ground"], ["为了加密", "For encryption"]],
      answer: 1,
      why: ["拍摄的数据量远超每天能传下来的量，所以要在星上压缩：Landsat 8/9 用无损压缩（CCSDS 121 标准），Sentinel-2 用有损的小波压缩。",
        "A satellite collects far more data than it can send down each day, so it compresses on board: Landsat 8 and 9 losslessly (the CCSDS 121 standard), Sentinel-2 with lossy wavelet compression."],
    },
  ];

  function quizSection() {
    return '<div class="pr-quiz" data-pr-quiz>' +
      '<div class="pr-score" aria-live="polite"><span data-pr-score></span><span class="pr-score-bar"><i data-pr-bar></i></span>' +
      '<button type="button" class="pr-reset" data-pr-reset>⟲ ' + L("重来", "Start over") + "</button></div>" +
      quiz.map((q, i) => '<div class="quiz pr-q" data-pr-q="' + i + '" data-track="' + (moduleById(q.lesson)?.track ?? "foundation") + '">' +
        '<p class="quiz-q"><span class="pr-qnum">' + (i + 1) + "</span>" + pick(q.q) + "</p>" +
        '<div class="quiz-options">' + q.options.map((o, oi) => '<button type="button" data-option="' + oi + '">' + pick(o) + "</button>").join("") + "</div>" +
        '<p class="quiz-why" hidden></p>' +
        '<p class="pr-review">' + L("复习：", "Review: ") + lessonChip(q.lesson) + "</p></div>").join("") +
      "</div>";
  }

  /* ---------- 2. Work it out by hand ---------- */

  // answer: a number (checked within tol) or an array of numbers (checked exactly).
  const problems = [
    {
      lesson: ["entropy", "huffman"],
      q: ["消息 AAAAAAAB：7 个 A、1 个 B。按熵计算，整条消息最少需要多少比特？（保留两位小数）",
        "The message AAAAAAAB has 7 A's and 1 B. By its entropy, how many bits does the whole message need at least? (two decimals)"],
      unit: ["比特", "bits"],
      answer: 4.35, tol: 0.02,
      work: ["H = −(⅞·log₂⅞ + ⅛·log₂⅛) ≈ 0.544 比特/符号，乘以 8 个符号 ≈ 4.35 比特。Huffman 每个符号至少 1 比特，要 8 比特；算术编码可以接近 4.35。",
        "H = −(⅞·log₂⅞ + ⅛·log₂⅛) ≈ 0.544 bits per symbol, times 8 symbols ≈ 4.35 bits. Huffman needs at least 1 bit per symbol, so 8 bits; arithmetic coding can get close to 4.35."],
    },
    {
      lesson: ["lz77"],
      q: ["用 LZ77 编码 abcabcabc：先写出字面量 a、b、c，接着一个 (距离 3, 长度 ?) 。长度是多少？",
        "Encode abcabcabc with LZ77: literals a, b, c, then one (distance 3, length ?). What is the length?"],
      unit: ["个字符", "characters"],
      answer: 6, tol: 0,
      work: ["往回 3 个字符开始照抄，一边抄一边读到刚抄出的字符，所以一次可以抄 6 个，即使长度大于距离。",
        "Copying starts 3 characters back and keeps reading characters it has just written, so one copy covers all 6, even though the length is larger than the distance."],
    },
    {
      lesson: ["prediction"],
      q: ["像素行 120, 122, 125, 125, 124，用左邻预测。第一个像素原样发送，之后四个残差是什么？（用逗号分隔）",
        "Pixel row 120, 122, 125, 125, 124, predicted from the left neighbour. The first pixel is sent as is; what are the next four residuals? (comma-separated)"],
      unit: ["", ""],
      answer: [2, 3, 0, -1],
      work: ["122−120 = 2，125−122 = 3，125−125 = 0，124−125 = −1。原值分布在 120–125，残差只在 −1 到 3 之间。",
        "122−120 = 2, 125−122 = 3, 125−125 = 0, 124−125 = −1. The raw values span 120–125; the residuals only −1 to 3."],
    },
    {
      lesson: ["quantization"],
      q: ["值 61 用步长 8 量化（四舍五入到最近的格点），解码后得到多少？",
        "The value 61 is quantized with step 8 (round to the nearest level). What does the decoder get back?"],
      unit: ["", ""],
      answer: 64, tol: 0,
      work: ["索引 = round(61 / 8) = round(7.625) = 8，解码 8 × 8 = 64，误差 3，不超过半步长 4。",
        "Index = round(61 / 8) = round(7.625) = 8; the decoder returns 8 × 8 = 64, an error of 3, within half a step (4)."],
    },
    {
      lesson: ["nearlossless"],
      q: ["近无损压缩要求每个像素误差不超过 3。残差量化步长取多少？",
        "A near-lossless coder must keep every pixel within 3 of the original. What quantizer step should it use on the residuals?"],
      unit: ["", ""],
      answer: 7, tol: 0,
      work: ["步长 = 2δ + 1 = 2 × 3 + 1 = 7。每个格点覆盖 7 个整数，离格点最远 3。",
        "Step = 2δ + 1 = 2 × 3 + 1 = 7. Each level covers 7 integers, none more than 3 away."],
    },
    {
      lesson: ["pipeline"],
      q: ["一张 768 × 512 的图片被压缩到 98,304 字节。平均每个像素用了多少比特（bpp）？",
        "A 768 × 512 image is compressed to 98,304 bytes. How many bits per pixel (bpp) does it use?"],
      unit: ["bpp", "bpp"],
      answer: 2, tol: 0.01,
      work: ["98,304 × 8 = 786,432 比特，除以 393,216 个像素 = 2 bpp。原始 24 位彩色是 24 bpp，所以压缩比是 12:1。",
        "98,304 × 8 = 786,432 bits, divided by 393,216 pixels = 2 bpp. Raw 24-bit colour is 24 bpp, so the ratio is 12:1."],
    },
    {
      lesson: ["context", "arithmetic"],
      q: ["Hutter Prize 奖金 = 500,000 € × (1 − S/L)，L = 100,424,672 字节是当前纪录。如果你的结果 S = 98,000,000 字节，能拿多少欧元？（取整数）",
        "Hutter Prize payout = €500,000 × (1 − S/L), where L = 100,424,672 bytes is the current record. If your result is S = 98,000,000 bytes, how many euros do you win? (whole number)"],
      unit: ["€", "€"],
      answer: 12072, tol: 2,
      work: ["S/L ≈ 0.97586，1 − 0.97586 ≈ 0.02414，乘以 500,000 ≈ 12,072 €。至少要缩小 1% 才能领奖（最少 5,000 €）。",
        "S/L ≈ 0.97586, 1 − 0.97586 ≈ 0.02414, times 500,000 ≈ €12,072. You need at least a 1% gain to claim anything (minimum €5,000)."],
    },
  ];

  function problemSection() {
    return '<ol class="pr-problems">' + problems.map((p, i) =>
      '<li class="pr-problem" data-pr-problem="' + i + '">' +
        "<p>" + pick(p.q) + "</p>" +
        '<div class="pr-answer"><input type="text" inputmode="decimal" aria-label="' + L("你的答案", "Your answer") + '" autocomplete="off">' +
        (pick(p.unit) ? '<span class="pr-unit">' + pick(p.unit) + "</span>" : "") +
        '<button type="button" data-pr-check>' + L("检查", "Check") + "</button>" +
        '<button type="button" class="pr-show" data-pr-show>' + L("看解法", "Show working") + "</button></div>" +
        '<p class="pr-verdict" aria-live="polite"></p>' +
        '<p class="pr-work" hidden>' + pick(p.work) + "</p>" +
        '<p class="pr-review">' + L("相关课程：", "Lessons: ") + p.lesson.map(lessonChip).join("") + "</p>" +
      "</li>").join("") + "</ol>";
  }

  /* ---------- 3. Build it yourself ---------- */

  const levels = {
    starter: ["入门", "Starter"],
    middle: ["进阶", "Intermediate"],
    advanced: ["挑战", "Advanced"],
  };

  const projects = [
    {
      level: "starter", time: ["一个下午", "An afternoon"],
      title: ["给你的照片测熵", "Measure the entropy of your photos"],
      lessons: ["entropy", "prediction"],
      steps: [
        ["把一张照片转成灰度，统计 256 个灰度值的直方图，算出熵（比特/像素）。", "Turn a photo to greyscale, count the 256 grey levels and compute the entropy in bits per pixel."],
        ["再对左邻预测的残差做同样的统计。", "Do the same for the left-neighbour prediction residuals."],
        ["和 PNG 文件的实际 bpp 对比。", "Compare both with the PNG file's actual bpp."],
      ],
      done: ["残差的熵明显低于像素的熵，而且你能解释为什么。", "The residual entropy is clearly below the pixel entropy, and you can say why."],
      data: [["Kodak 24 张无损测试图", "Kodak's 24 lossless test images", "https://r0k.us/graphics/kodak/"]],
    },
    {
      level: "starter", time: ["一两天", "A day or two"],
      title: ["写一个 Huffman 编码器，再写一个算术编码器", "Write a Huffman coder, then an arithmetic coder"],
      lessons: ["huffman", "arithmetic"],
      steps: [
        ["对一段文本建 Huffman 树，编码后再解码，确认一字不差。", "Build a Huffman tree for a text, encode, decode and check every character comes back."],
        ["用同一份频率表写一个（先不考虑速度的）算术编码器。", "Write an arithmetic coder from the same frequency table, ignoring speed for now."],
        ["把两者的大小和熵、gzip 放在一张表里。", "Put both sizes in one table next to the entropy and gzip."],
      ],
      done: ["算术编码比 Huffman 更接近熵；gzip 胜过两者，因为它还利用了重复（LZ77）。", "Arithmetic coding lands closer to the entropy than Huffman; gzip beats both because it also exploits repeats (LZ77)."],
      data: [],
    },
    {
      level: "middle", time: ["一周", "A week"],
      title: ["从零写一个迷你 JPEG", "Build a mini JPEG from scratch"],
      lessons: ["dct", "quantization", "huffman", "jpeg"],
      steps: [
        ["8×8 分块、DCT、用标准量化表量化、zigzag 扫描。", "Split into 8×8 blocks, apply the DCT, quantize with the standard table, scan in zigzag order."],
        ["对量化系数做游程 + Huffman 编码，统计 bpp。", "Run-length and Huffman code the coefficients and count the bpp."],
        ["改变质量因子，画出 PSNR–bpp 曲线，和 Pillow 的 JPEG 对比。", "Vary the quality factor, plot PSNR against bpp, and compare with Pillow's JPEG."],
      ],
      done: ["你的曲线和 Pillow 的相差不大；在低码率时能看到块效应。", "Your curve sits close to Pillow's, and you can see blocking at low rates."],
      data: [["Kodak 测试图", "Kodak test images", "https://r0k.us/graphics/kodak/"]],
    },
    {
      level: "middle", time: ["一周", "A week"],
      title: ["无损小波编码器", "A lossless wavelet coder"],
      lessons: ["wavelet", "context", "arithmetic"],
      steps: [
        ["用整数 lifting 实现 5/3 小波，做三层分解，确认能完全还原。", "Implement the 5/3 wavelet with integer lifting, three levels deep, and check it inverts exactly."],
        ["给每个子带用自适应概率做算术编码。", "Code each subband with an adaptive arithmetic coder."],
        ["和 PNG、JPEG 2000 无损模式比较文件大小。", "Compare file sizes with PNG and lossless JPEG 2000."],
      ],
      done: ["还原图和原图逐比特相同，大小在 PNG 和 JPEG 2000 之间或更好。", "The decoded image matches bit for bit, and the size lands between PNG and JPEG 2000, or better."],
      data: [["Kodak 测试图", "Kodak test images", "https://r0k.us/graphics/kodak/"]],
    },
    {
      level: "middle", time: ["一周", "A week"],
      title: ["给科学数据设误差上限", "Put an error bound on scientific data"],
      lessons: ["nearlossless", "prediction", "satellite"],
      steps: [
        ["下载一个气候模拟场或一景 Sentinel-2 影像的单个波段。", "Download a climate simulation field or one band of a Sentinel-2 scene."],
        ["实现“预测 + 步长 2δ+1 的残差量化 + 熵编码”。", "Implement prediction, residual quantization with step 2δ+1, then entropy coding."],
        ["对多个 δ 画压缩比曲线，并验证最大误差确实不超过 δ。", "Plot the ratio for several δ and verify the largest error never exceeds δ."],
      ],
      done: ["每个 δ 的最大误差都 ≤ δ；δ = 0 时完全无损。", "For every δ the largest error is ≤ δ, and δ = 0 is exactly lossless."],
      data: [["SDRBench 科学数据集", "SDRBench scientific datasets", "https://sdrbench.github.io/"], ["Copernicus 数据空间（Sentinel-2）", "Copernicus Data Space (Sentinel-2)", "https://dataspace.copernicus.eu/"]],
    },
    {
      level: "advanced", time: ["两周以上，需要 GPU", "Two weeks or more, with a GPU"],
      title: ["训练一个学习型图像编解码器", "Train a learned image codec"],
      lessons: ["learned", "bayes", "quantization"],
      steps: [
        ["用 CompressAI 跑通一个带超先验的预训练模型，复现它的码率–失真点。", "Run a pretrained hyperprior model in CompressAI and reproduce its rate–distortion points."],
        ["换几个 λ 从头训练一个小模型。", "Train a small model from scratch for a few values of λ."],
        ["在 Kodak 上和你的迷你 JPEG、JPEG XL 对比。", "Compare it on Kodak with your mini JPEG and with JPEG XL."],
      ],
      done: ["你的模型在中低码率胜过 JPEG，而且你能说清 λ 怎样在码率和失真之间取舍。", "Your model beats JPEG at low and middle rates, and you can explain how λ trades rate against distortion."],
      data: [["CompressAI", "CompressAI", "https://github.com/InterDigitalInc/CompressAI"], ["CLIC 数据集存档", "CLIC dataset archive", "https://archive.compression.cc/datasets/"]],
    },
  ];

  function projectSection() {
    return '<ol class="pr-projects">' + projects.map(p =>
      '<li class="pr-project" data-level="' + p.level + '">' +
        '<div class="pr-project-head"><span class="pr-level">' + pick(levels[p.level]) + "</span><span class=\"pr-time\">" + pick(p.time) + "</span></div>" +
        "<h3>" + pick(p.title) + "</h3>" +
        '<ol class="pr-steps">' + p.steps.map(s => "<li>" + pick(s) + "</li>").join("") + "</ol>" +
        '<p class="pr-done"><strong>' + L("完成标准：", "Done when: ") + "</strong>" + pick(p.done) + "</p>" +
        (p.data.length ? '<p class="pr-data">' + L("数据和工具：", "Data and tools: ") + p.data.map(d => ext(d[2], pick([d[0], d[1]]))).join(" · ") + "</p>" : "") +
        lessonChips(p.lessons) +
      "</li>").join("") + "</ol>";
  }

  /* ---------- 4. Real competitions, benchmarks and projects ---------- */

  const kinds = {
    prize: ["有奖金", "Prize money"],
    board: ["排行榜", "Leaderboards"],
    code: ["开源项目", "Open source"],
    standard: ["标准", "Standards"],
  };
  const statuses = {
    open: ["长期开放", "Open now"],
    soon: ["即将开始", "Announced"],
    past: ["已结束，可练习", "Finished, still good practice"],
  };

  const arenas = [
    {
      kind: "prize", status: "open", level: "advanced",
      name: "Hutter Prize",
      what: ["无损压缩 1 GB 的维基百科文本（enwik9）。限制：单个 CPU 核、约 50 小时、内存小于 10 GB。",
        "Compress 1 GB of Wikipedia text (enwik9) losslessly, on one CPU core, in about 50 hours, with under 10 GB of memory."],
      prize: ["奖金 = 500,000 € × (1 − S/L)，至少缩小 1%（5,000 €）。当前纪录 100,424,672 字节，Vladimir Ivanov 2026 年 7 月，获 37,300 €；同年另有两项获奖，是 20 年来最大的进步。",
        "Payout = €500,000 × (1 − S/L), with at least a 1% gain (€5,000). The record is 100,424,672 bytes, set by Vladimir Ivanov in July 2026 for €37,300; two other entries also won that year, the biggest step in 20 years."],
      lessons: ["context", "arithmetic", "learned"],
      links: [["规则与纪录", "Rules and records", "http://www.hutter1.net/prize/index.htm"]],
    },
    {
      kind: "prize", status: "soon", level: "advanced",
      name: "CLIC · Challenge on Learned Image Compression",
      what: ["最接近本站内容的比赛：图像和视频压缩，按画质和码率排名。第 8 届 CLIC 2027 设四个赛道：图像和视频，各分 CPU 和 GPU 解码。",
        "The contest closest to this site: image and video compression, ranked by quality at a given rate. The 8th edition, CLIC 2027, has four tracks: image and video, each with CPU or GPU decoding."],
      prize: ["2027 年共 7,000 美元：每个赛道第一名 1,000、第二名 500、第三名 250；企业团队可以获奖，但不领奖金；每个赛道解码最慢的 25% 不能获奖。往届数据集可以直接用来练习。",
        "In 2027, $7,000 in total: $1,000, $500 and $250 for the top three in each track. Company teams can win but take no cash, and the slowest 25% of decoders in each track are not eligible. Past datasets are free to practise on."],
      lessons: ["learned", "quantization", "dct"],
      links: [["CLIC 2027", "CLIC 2027", "https://clic2027.compression.cc/"], ["数据集存档", "Dataset archive", "https://archive.compression.cc/datasets/"]],
    },
    {
      kind: "board", status: "open", level: "middle",
      name: "Large Text Compression Benchmark",
      what: ["和 Hutter Prize 同样用 enwik9，但没有硬件限制，任何人都可以提交，2026 年 12 月仍在更新。适合在冲击奖金之前先上榜。",
        "Uses the same enwik9 as the Hutter Prize but with no hardware limits. Anyone can submit, and it was still being updated in December 2026. A good place to get ranked before going for prize money."],
      prize: ["没有奖金，排名按压缩后大小加解压程序大小。", "No prize money; the ranking is by compressed size plus decompressor size."],
      lessons: ["context", "lz77", "ans"],
      links: [["排行榜", "Leaderboard", "http://mattmahoney.net/dc/text.html"]],
    },
    {
      kind: "board", status: "past", level: "middle",
      name: "AIT Data Compression Challenge 2026",
      what: ["16 个不同类型的文件，训练集公开、测试集隐藏。解压程序不超过 1 MB，内存不超过 8 GB。共有 117 个有效压缩器参赛，结果已在 2026 年 6 月发表。",
        "Sixteen mixed files, with a public training set and a hidden test set. The decompressor must be at most 1 MB and use at most 8 GB of memory. 117 valid compressors took part, and the results were published in June 2026."],
      prize: ["没有公布奖金。可以拿它的文件和排行榜检验自己的压缩器。", "No prize was announced. Its files and leaderboard are a good test for your own compressor."],
      lessons: ["context", "arithmetic", "huffman"],
      links: [["排行榜", "Leaderboard", "https://aitdcc.github.io"], ["结果论文", "Results paper", "https://arxiv.org/abs/2606.17712"]],
    },
    {
      kind: "prize", status: "past", level: "middle",
      name: "Global Data Compression Competition 2020",
      what: ["莫斯科国立大学图形与媒体实验室主办、华为赞助，按速度分 12 个类别比赛无损压缩。测试集已在 2020 年 12 月公开。",
        "Run by Moscow State University's Graphics & Media Lab and sponsored by Huawei, with 12 lossless categories split by speed. The test sets were released in December 2020."],
      prize: ["奖金池 50,000 €：每个类别第一名 3,000 €、第二名 1,000 €。", "A €50,000 prize fund: €3,000 for first and €1,000 for second in each category."],
      lessons: ["lz77", "ans", "context"],
      links: [["比赛主页", "Competition site", "https://globalcompetition.compression.ru/"]],
    },
    {
      kind: "board", status: "past", level: "starter",
      name: "Kaggle · NeurIPS 2025 Google Code Golf Championship",
      what: ["Kaggle 上没有专门的图像压缩比赛，但这场比赛比的是谁的程序最短。高分队伍自己写压缩器、改变量名让代码更好压，是体验 deflate 和 LZ77 的有趣方式。",
        "Kaggle has no dedicated image-compression contest, but this one rewarded the shortest programs. Top teams wrote their own compressors and renamed variables to make code compress better, a playful way to meet deflate and LZ77."],
      prize: ["已结束；获奖队伍的解题报告公开。", "Finished; the winning teams' write-ups are public."],
      lessons: ["lz77", "huffman"],
      links: [["比赛页面", "Competition page", "https://www.kaggle.com/competitions/google-code-golf-2025"], ["第 5 名解题报告", "5th-place write-up", "https://www.kaggle.com/competitions/google-code-golf-2025/writeups/himagine-the-future-5th-place-writeup"]],
    },
    {
      kind: "code", status: "open", level: "middle",
      name: "libjxl · JPEG XL",
      what: ["JPEG XL（ISO/IEC 18181，2022 年标准化）的参考实现，用到 DCT、ANS、上下文建模和真正的无损模式。",
        "The reference implementation of JPEG XL (ISO/IEC 18181, standardized in 2022), which uses the DCT, ANS, context modelling and a true lossless mode."],
      prize: ["欢迎提交 PR：需签 Google CLA、PR 要小，AI 辅助的改动必须有人负责。有 “good first issue” 标签。",
        "Pull requests are welcome: sign Google's CLA and keep PRs small, and a human must stand behind any AI-assisted change. Look for the “good first issue” label."],
      lessons: ["jpeg", "ans", "context"],
      links: [["GitHub", "GitHub", "https://github.com/libjxl/libjxl"], ["入门 issue", "Good first issues", "https://github.com/libjxl/libjxl/issues?q=is%3Aopen+label%3A%22good+first+issue%22"]],
    },
    {
      kind: "code", status: "open", level: "middle",
      name: "Zstandard (zstd)",
      what: ["Meta 的通用压缩器，LZ77 加 ANS 系列熵编码，被 Linux 内核、数据库和文件系统广泛使用。",
        "Meta's general-purpose compressor, LZ77 plus ANS-family entropy coding, used widely in the Linux kernel, databases and file systems."],
      prize: ["需签 CLA，遵守 AI 使用政策，PR 提交到 dev 分支；新功能先开 issue 讨论。", "Sign the CLA, follow the AI-use policy and open PRs against the dev branch; discuss new features in an issue first."],
      lessons: ["lz77", "ans", "huffman"],
      links: [["GitHub", "GitHub", "https://github.com/facebook/zstd"]],
    },
    {
      kind: "code", status: "open", level: "advanced",
      name: "CompressAI",
      what: ["InterDigital 的 PyTorch 库，含预训练的学习型图像编解码器和评测脚本，是做学习型压缩研究的常用起点。",
        "InterDigital's PyTorch library with pretrained learned image codecs and evaluation scripts, a common starting point for learned-compression research."],
      prize: ["有贡献指南；可以从复现论文结果、补充模型或修复 issue 开始。", "It has a contributing guide; start by reproducing a paper's results, adding a model or fixing an issue."],
      lessons: ["learned", "bayes"],
      links: [["GitHub", "GitHub", "https://github.com/InterDigitalInc/CompressAI"]],
    },
    {
      kind: "standard", status: "open", level: "advanced",
      name: "JPEG AI",
      what: ["第一个学习型图像编码国际标准，第 1 部分 2025 年发布（ISO/IEC 6048-1 / ITU-T T.840.1）。标准工作通过各国标准机构参加，个人可以先阅读公开文档、复现参考软件。",
        "The first international standard for learned image coding; Part 1 was published in 2025 (ISO/IEC 6048-1 / ITU-T T.840.1). Standards work goes through national bodies; individuals can start by reading the public documents and running the reference software."],
      prize: ["没有奖金；这是看懂一项新标准怎样诞生的机会。", "No prize; a chance to see how a new standard is made."],
      lessons: ["learned", "jpeg"],
      links: [["JPEG AI", "JPEG AI", "https://jpeg.org/jpegai/"]],
    },
  ];

  function arenaSection() {
    const counts = Object.fromEntries(Object.keys(kinds).map(k => [k, arenas.filter(a => a.kind === k).length]));
    return '<div class="pr-arena" data-pr-arena>' +
      '<div class="pr-filter" role="group" aria-label="' + L("按类型筛选", "Filter by type") + '">' +
        '<button type="button" data-pr-kind="all" aria-pressed="true">' + L("全部", "All") + " <small>" + arenas.length + "</small></button>" +
        Object.entries(kinds).map(([k, name]) => '<button type="button" data-pr-kind="' + k + '" aria-pressed="false">' + pick(name) + " <small>" + counts[k] + "</small></button>").join("") +
      "</div>" +
      '<ul class="pr-cards">' + arenas.map(a =>
        '<li class="pr-card" data-kind="' + a.kind + '" data-status="' + a.status + '">' +
          '<div class="pr-card-head"><span class="pr-status">' + pick(statuses[a.status]) + "</span>" +
          '<span class="pr-kind">' + pick(kinds[a.kind]) + "</span>" +
          '<span class="pr-level">' + pick(levels[a.level]) + "</span></div>" +
          "<h3>" + a.name + "</h3>" +
          "<p>" + pick(a.what) + "</p>" +
          '<p class="pr-prize">' + pick(a.prize) + "</p>" +
          '<p class="pr-links">' + a.links.map(l => ext(l[2], pick([l[0], l[1]]))).join(" · ") + "</p>" +
          '<div class="pr-needs"><span>' + L("先学：", "Learn first: ") + "</span>" + lessonChips(a.lessons) + "</div>" +
        "</li>").join("") + "</ul></div>";
  }

  /* ---------- Page ---------- */

  function page() {
    const rung = (n, id, title, text) => '<li><a href="#pr-' + id + '" data-pr-jump="' + id + '"><span class="pr-rung-num">' + n + "</span><strong>" + title + "</strong><span>" + text + "</span></a></li>";
    const head = (n, id, title, lead) => '<section class="lesson-section pr-section" id="pr-' + id + '"><h2><span class="sec-num">' + n + "</span>" + title + "</h2>" +
      '<p class="section-lead">' + lead + "</p>";
    return '<div class="practice" data-practice>' +
      '<ol class="pr-ladder">' +
        rung(1, "quiz", L("自测", "Check"), L(quiz.length + " 道选择题，覆盖各课", quiz.length + " questions across the lessons")) +
        rung(2, "calc", L("手算", "Calculate"), L(problems.length + " 道小计算，填数字检查", problems.length + " small calculations you type in")) +
        rung(3, "build", L("动手做", "Build"), L(projects.length + " 个小项目，从一下午到两周", projects.length + " projects, from an afternoon to two weeks")) +
        rung(4, "join", L("去实战", "Join"), L("真实的比赛、排行榜和开源项目", "Real contests, leaderboards and open-source projects")) +
      "</ol>" +
      head(1, "quiz", L("自测：各课一题", "Check yourself: a question per lesson"),
        L("点一个选项就能看到对错和解释。答错了不要紧，每题下面都链接到对应的课。",
          "Pick an option to see whether it is right and why. Wrong answers are fine: every question links to its lesson.")) +
      quizSection() + "</section>" +
      head(2, "calc", L("手算：拿起纸笔", "Work it out: pencil and paper"),
        L("这些题都能在一两分钟内手算完成。先自己算，再点“检查”；卡住了可以看解法。",
          "Each of these takes a minute or two by hand. Work it out first, then press Check; if you get stuck, look at the working.")) +
      problemSection() + "</section>" +
      head(3, "build", L("动手做：把课里的想法写成代码", "Build it: turn the lessons into code"),
        L("每个项目用到几课的内容，用公开数据，有明确的完成标准。任何语言都行；Python 加 NumPy 最省事。",
          "Each project combines a few lessons, uses public data, and has a clear finish line. Any language works; Python with NumPy is the easiest start.")) +
      projectSection() + "</section>" +
      head(4, "join", L("去实战：比赛、排行榜和开源项目", "Join in: contests, leaderboards and open source"),
        L("这些都是真实的、由社区参与的项目，有的发奖金，有的只排名次，有的欢迎你提交代码。信息核对于 2026 年 12 月；参加前请再看一眼官方页面上的最新规则。",
          "These are real community efforts: some pay prizes, some only rank, some welcome your code. Details were checked in December 2026; read the latest rules on the official page before you enter.")) +
      arenaSection() +
      note("key", L("没有专门的 Kaggle 图像压缩比赛。图像方向最直接的是 CLIC；想拿奖金，最现实的是 Hutter Prize，但它的门槛很高，可以先在 Large Text Compression Benchmark 或 AIT 挑战的文件上练手。",
        "There is no dedicated Kaggle image-compression contest. For images, CLIC is the most direct; for prize money, the Hutter Prize is the real one, but its bar is high, so warm up on the Large Text Compression Benchmark or the AIT challenge's files first.")) +
      "</section></div>";
  }

  registerModule({
    id: "practice",
    part: "practice",
    order: 1,
    track: "foundation",
    title: ["检验所学", "Test your learning"],
    summary: [
      "自测、手算、动手项目，以及可以参加的真实比赛和开源项目。",
      "A quiz, hand calculations, projects, and real contests and open-source projects to join.",
    ],
    tldr: [
      "读懂和会做是两回事。这一页分四级：先用各课一题的选择题检查概念，再用纸笔算几道小题，例如一条消息的熵、近无损的量化步长，然后挑一个小项目把课里的想法写成代码，从给照片测熵到训练学习型编解码器。最后一级是真实世界：Hutter Prize 按压缩幅度发奖金，CLIC 比学习型图像压缩，还有排行榜和欢迎新人提交代码的开源项目。每道题、每个项目和每个比赛都标出了要先读哪几课。",
      "Understanding an idea and using it are different things. This page has four rungs. First, a quiz across the lessons checks the concepts. Then a few pencil-and-paper problems, such as the entropy of a message or the step for a near-lossless quantizer. Next, pick a project that turns the lessons into code, from measuring the entropy of your photos to training a learned codec. The last rung is the real world: the Hutter Prize pays for every percent of compression gained, CLIC ranks learned image codecs, and there are open leaderboards and open-source projects that welcome new contributors. Every question, project and contest names the lessons to read first.",
    ],
    page,

    render() {
      // The smoke test and the glossary scan read this.
      return { idea: page() };
    },

    mount(root) {
      const box = root.querySelector("[data-practice]");

      // Quiz with a running score: an answer counts once, by the first option chosen.
      const first = new Map();
      const scoreEl = box.querySelector("[data-pr-score]");
      const bar = box.querySelector("[data-pr-bar]");
      const showScore = () => {
        const right = [...first.values()].filter(Boolean).length;
        scoreEl.textContent = L("答对 " + right + " / " + quiz.length + "（已答 " + first.size + "）",
          right + " of " + quiz.length + " right first time (" + first.size + " answered)");
        bar.style.width = (right / quiz.length * 100) + "%";
      };
      box.querySelectorAll("[data-pr-q]").forEach(qEl => {
        const q = quiz[Number(qEl.dataset.prQ)];
        qEl.addEventListener("click", event => {
          const button = event.target.closest("[data-option]");
          if (!button) return;
          const chosen = Number(button.dataset.option);
          const ok = chosen === q.answer;
          if (!first.has(qEl.dataset.prQ)) first.set(qEl.dataset.prQ, ok);
          qEl.querySelectorAll("[data-option]").forEach(b => {
            b.classList.toggle("right", Number(b.dataset.option) === q.answer && ok);
            b.classList.toggle("wrong", b === button && !ok);
          });
          const why = qEl.querySelector(".quiz-why");
          why.hidden = false;
          why.textContent = (ok ? "✓ " + L("对。", "Right. ") : "✗ " + L("再想想，或者去复习下面的课。", "Not quite; try again or review the lesson below. ")) + (ok ? pick(q.why) : "");
          qEl.classList.toggle("is-done", ok);
          showScore();
        });
      });
      box.querySelector("[data-pr-reset]").addEventListener("click", () => {
        first.clear();
        box.querySelectorAll("[data-pr-q]").forEach(qEl => {
          qEl.classList.remove("is-done");
          qEl.querySelectorAll("[data-option]").forEach(b => b.classList.remove("right", "wrong"));
          qEl.querySelector(".quiz-why").hidden = true;
        });
        showScore();
      });
      showScore();

      // Hand calculations.
      box.querySelectorAll("[data-pr-problem]").forEach(li => {
        const p = problems[Number(li.dataset.prProblem)];
        const input = li.querySelector("input");
        const verdict = li.querySelector(".pr-verdict");
        const check = () => {
          const raw = input.value.trim();
          if (!raw) { verdict.textContent = L("先填一个答案。", "Type an answer first."); verdict.className = "pr-verdict"; return; }
          let ok;
          if (Array.isArray(p.answer)) {
            const got = raw.replace(/[−–]/g, "-").split(/[,，、;；\s]+/).filter(Boolean).map(Number);
            ok = got.length === p.answer.length && got.every((v, i) => v === p.answer[i]);
          } else {
            const value = Number(raw.replace(/[,，\s€]/g, "").replace(/[−–]/g, "-"));
            ok = Number.isFinite(value) && Math.abs(value - p.answer) <= p.tol;
          }
          verdict.textContent = ok ? "✓ " + L("正确！", "Correct!") : "✗ " + L("还不对，再算一次，或者看解法。", "Not yet. Try again, or look at the working.");
          verdict.className = "pr-verdict " + (ok ? "is-right" : "is-wrong");
          if (ok) li.querySelector(".pr-work").hidden = false;
        };
        li.querySelector("[data-pr-check]").addEventListener("click", check);
        input.addEventListener("keydown", event => { if (event.key === "Enter") check(); });
        li.querySelector("[data-pr-show]").addEventListener("click", () => {
          const work = li.querySelector(".pr-work");
          work.hidden = !work.hidden;
        });
      });

      // Contest filter.
      const arena = box.querySelector("[data-pr-arena]");
      arena.addEventListener("click", event => {
        const button = event.target.closest("[data-pr-kind]");
        if (!button) return;
        const kind = button.dataset.prKind;
        arena.querySelectorAll("[data-pr-kind]").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
        arena.querySelectorAll(".pr-card").forEach(card => { card.hidden = kind !== "all" && card.dataset.kind !== kind; });
      });

      // The ladder scrolls within the page without changing the route.
      box.querySelectorAll("[data-pr-jump]").forEach(link => link.addEventListener("click", event => {
        event.preventDefault();
        box.querySelector("#pr-" + link.dataset.prJump)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }));
    },
  });
})();
