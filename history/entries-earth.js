"use strict";

/*
 * Satellite imagery: four milestones after the classical on-board standards.
 * Facts checked in December 2026 against the full papers (Earth+ against its ASPLOS 2025 version).
 */

defineEntry("onboard-cnn-2019", {
  short: ["先取整，地面再修", "Round first, CNN fix"],
  parentNotes: {
    "ccsds-123": [
      "星上部分用的就是 CCSDS 123 第二版的无损模式，只在它前面加了一步取整；对照组是同一标准的有损模式。",
      "The on-board part is the lossless mode of CCSDS 123 issue 2, with one rounding step placed in front. The comparison is the same standard's lossy mode.",
    ],
  },
  tldr: [
    "高光谱相机的数据太多，卫星传不完。CCSDS 123 标准的有损模式压得好，却很难跑快：每个像素要等左边的像素处理完才能开始。Valsesia 和 Magli 在 2019 年换了分工：星上先把像素取整，再做无损压缩，这样没有等待；取整多出来的误差，留给地面上的卷积网络去修。在 AVIRIS 测试图上，码率不低于每像素 2 比特时，结果与标准的有损模式相当；1.5 比特时仍差约 1 分贝。网络的修正量有上限，所以每个像素的误差仍有保证，但上限变成原来的两倍。论文没有制作硬件，速度优势是根据已有的芯片实现推断的。",
    "Hyperspectral cameras produce more data than a satellite can send. The lossy mode of the CCSDS 123 standard compresses well but is hard to run fast, because each pixel must wait until the one on its left is finished. In 2019 Valsesia and Magli split the work differently. On board, round the pixels first and then compress them losslessly, so nothing waits. The extra error from this simpler order is left to a convolutional network on the ground. On AVIRIS test images, from 2 bits per pixel upward, the result matches the standard's lossy mode; at 1.5 bits it is still about 1 dB behind. The network's corrections are capped, so every pixel still has an error limit, but that limit is twice the original one. The paper builds no hardware; the speed advantage is inferred from earlier chip implementations.",
  ],
  hook: [
    "星上只做简单、能并行的步骤，把画质的损失留给地面的网络去补。",
    "Keep the on-board steps simple and parallel, and let a network on the ground win back the quality.",
  ],
  problem: () => [
    `${term("near-lossless", "近无损压缩")}通常把取整放在预测环里：编码器要先还原出解码器会看到的值，再拿它预测下一个像素，这叫${term("closed-loop", "闭环预测")}。它的压缩效果好，但常用的扫描顺序里，左边的像素刚好是上一个处理的，必须等它还原完。论文引用的航天级 FPGA（可编程芯片）实现中，无损版每秒能处理超过 1 亿个样本，有损版只有 2000 万。标准也有一个去掉这种等待的“窄”模式，代价是压缩效果变差。`,
    `${term("near-lossless", "Near-lossless compression")} usually rounds inside the prediction loop: the encoder first rebuilds the value the decoder will see and predicts the next pixel from it (${term("closed-loop")}). This compresses well. But in the usual scan orders the pixel on the left is the one processed just before, so everything waits for it to be rebuilt. In the space-grade FPGA (programmable chip) designs the paper cites, the lossless version handles over 100 million samples a second and the lossy one only 20 million. The standard also has a “narrow” mode that removes this wait, at the cost of weaker compression.`,
  ],
  idea: () => [
    `<b>把取整移到预测之前。</b>像素先取整，后面全是无损步骤，编码器手里的值就是解码器将得到的值，不必还原，也不必等。大家早就知道这样做压缩效果差一些。论文的想法是：地面有充足的算力，可以让一个见过大量图像的网络猜出取整前更可能的值，把差距补回来。`,
    `<b>Move the rounding in front of the prediction.</b> Once pixels are rounded, every later step is lossless. The encoder already holds the values the decoder will get, so nothing has to be rebuilt or waited for. This order was long known to compress less well. The paper's idea is that the ground has plenty of computing power: a network that has seen many images can guess the likelier value before rounding and make up the gap.`,
  ],
  figure: () => figSvg(560, 178,
    fig.text(154, 20, L("星上", "on board"), "fig-small fig-strong") + fig.text(450, 20, L("地面", "on the ground"), "fig-small fig-strong") +
    fig.box(10, 40, 66, 42, L("原图", "image")) + fig.arrow(78, 61, 98, 61) +
    fig.box(102, 40, 72, 42, L("先取整", "round"), "fig-box-accent") + fig.arrow(176, 61, 196, 61) +
    fig.box(200, 40, 108, 42, L("无损预测编码", "lossless 123")) +
    fig.line(327, 12, 327, 126, "fig-dashed") + fig.arrow(310, 61, 344, 61) +
    fig.box(348, 40, 66, 42, L("解码", "decode")) + fig.arrow(416, 61, 436, 61) +
    fig.box(440, 40, 110, 42, L("CNN + 限幅", "CNN + clip"), "fig-box-blue") +
    fig.text(381, 104, L("误差 ≤ Δ", "error ≤ Δ"), "fig-small") + fig.text(495, 104, L("误差 ≤ 2Δ", "error ≤ 2Δ"), "fig-small") +
    fig.text(495, 120, L("平均误差更小", "smaller on average"), "fig-small fig-muted-text") +
    fig.text(280, 160, L("标准的有损模式在预测环里取整，每个像素要等左边的像素", "Standard lossy mode rounds inside the loop: each pixel waits for its left one"), "fig-small fig-muted-text"),
    L("星上先取整再无损压缩，地面用网络修正", "Round and compress losslessly on board, correct with a network on the ground")),
  caption: [
    "Δ 是取整允许的最大误差。网络通常让误差变小，但能保证的上限变成 2Δ。",
    "Δ is the largest error the rounding allows. The network usually makes errors smaller, but the limit that can be guaranteed becomes 2Δ.",
  ],
  how: [
    ["星上按步长 Q = 2Δ + 1 把每个像素取整，误差最多是 Δ。", "On board, round every pixel with step Q = 2Δ + 1, so the error is at most Δ."],
    ["用 CCSDS 123 的无损模式压缩取整后的值，下传。", "Compress the rounded values with CCSDS 123's lossless mode and send them down."],
    ["地面解码后，每次取 8 个相邻波段送进卷积网络，网络给出每个像素的修正量。", "On the ground, decode and feed 8 neighboring bands at a time to a convolutional network, which outputs a correction for each pixel."],
    ["把修正量限制在 ±Δ 以内再加上去；窗口沿波段逐个滑动，重叠部分取平均。", "Cap the correction to ±Δ and add it. Slide the window along the bands one at a time and average the overlaps."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>下面的数字是我们自己编的，只用来说明步骤。取 Δ = 2，所以步长 Q = 5，每个值变成最近的 5 的倍数。</p>`,
        `<p>These numbers are our own illustration, not from the paper. Take Δ = 2, so the step is Q = 5 and every value goes to the nearest multiple of 5.</p>`) +
        table([L("原值", "Original"), L("取整后", "Rounded"), L("取整误差", "Rounding error"), L("网络的修正", "Network's correction"), L("限幅后", "After the cap"), L("结果", "Result"), L("最终误差", "Final error")], [
          [101, 100, "1", "+0.8", "+0.8", "100.8", "0.2"],
          [103, 105, "−2", "−1.5", "−1.5", "103.5", "−0.5"],
          [106, 105, "1", "+0.9", "+0.9", "105.9", "0.1"],
          [112, 110, "2", "+2.6", "+2", "112", "0"],
        ]) +
        L(`<p>星上只传 20、21、21、22 这几个整数（取整后的值除以 5），它们很接近，容易预测。网络修正后，误差都变小了。最后一行里，网络想加 2.6，被限制为 2。</p><p>再看最坏的情况：原值 103 取整成 105，已经偏高 2。如果网络猜错方向，又加上 2，结果是 107，误差是 4，也就是 2Δ。所以限幅能保证的上限是 2Δ，而不是 Δ。</p>`,
          `<p>Only the integers 20, 21, 21, 22 (the rounded values divided by 5) are coded. They are close together and easy to predict. After the correction every error is smaller. In the last row the network wanted to add 2.6 and was capped at 2.</p><p>Now the worst case. The original 103 is rounded to 105, already 2 too high. If the network guesses the wrong direction and adds another 2, the result is 107 and the error is 4, which is 2Δ. So the cap guarantees 2Δ, not Δ.</p>`),
    },
    {
      id: "architecture",
      title: ["网络结构、训练目标与误差保证", "The network, its training goal and the error guarantee"],
      body: () => L(
        `<p><b>输入和输出</b>都是行数 × 列数 × 8 个波段。第一层有 64 个 3×3×8 的卷积核，一次读入全部 8 个波段；之后是两个残差块（输出 = 输入 + 修正），由卷积、实例归一化（把每张图的特征调到同样的均值和幅度）和 leaky ReLU 组成。作者选二维卷积，因为三维卷积占内存太多，减小规模后训练又不稳定。</p>`,
        `<p><b>Input and output</b> are both lines × columns × 8 bands. The first layer has 64 filters of size 3×3×8 and reads all 8 bands at once. Two residual blocks follow (output = input + a correction), made of convolutions, instance normalization (which brings the features of each image to the same mean and spread) and leaky ReLU. The authors use 2D convolutions because 3D ones needed too much memory, and once reduced in size they trained unstably.</p>`) +
        '<div class="math"><span class="lbl">' + L("输出", "Output") + "</span>I<sup>DQ</sup> = I<sup>Q</sup> + clip(E, −Δ, +Δ)</div>" +
        '<div class="math"><span class="lbl">' + L("训练目标：均方误差", "Training goal: mean squared error") + "</span>min  mean (I<sup>DQ</sup> − I)²</div>" +
        L(`<ul><li><b>I</b>：原图；<b>I<sup>Q</sup></b>：解码得到的取整图；<b>I<sup>DQ</sup></b>：最终结果。</li><li><b>E</b>：网络给出的修正量；<b>clip</b>：超出 ±Δ 的部分截掉。</li></ul><p>每个步长、每种压缩方法各训练一个网络。训练用 7 万个 32×32×8 的小块，取自 AVIRIS 的三个场景，测试用另外五个场景。</p><p><b>误差保证</b>只有两步：取整保证 |I − I<sup>Q</sup>| ≤ Δ，限幅保证修正不超过 Δ，相加得到 |I − I<sup>DQ</sup>| ≤ 2Δ。它不依赖网络猜得准不准。重叠窗口取平均也不影响：每个修正都不超过 Δ，平均后仍不超过 Δ。给标准的有损模式加上同样的网络，上限也会从 Δ 变成 2Δ。</p><p>论文也做了<b>相对误差</b>版本：数值越大，取整的格子越宽，使误差占原值的比例不超过 R。放在预测之前时，这个比例有严格保证；标准的有损模式只能按“预测值”选步长，因此偶尔会超出。经过网络之后，上限同样约为两倍。</p>`,
          `<ul><li><b>I</b>: the original image; <b>I<sup>Q</sup></b>: the decoded, rounded image; <b>I<sup>DQ</sup></b>: the final result.</li><li><b>E</b>: the network's correction; <b>clip</b>: anything beyond ±Δ is cut off.</li></ul><p>A separate network is trained for every step size and every compression method. Training uses 70,000 patches of 32×32×8 from three AVIRIS scenes; testing uses five other scenes.</p><p><b>The guarantee</b> takes two steps. Rounding ensures |I − I<sup>Q</sup>| ≤ Δ, and the cap keeps the correction within Δ, so |I − I<sup>DQ</sup>| ≤ 2Δ. It holds however well or badly the network guesses. Averaging overlapping windows does not change it: corrections that are each within Δ still average to within Δ. Adding the same network to the standard's lossy mode also moves its limit from Δ to 2Δ.</p><p>There is also a <b>relative-error</b> version: the larger the value, the wider the rounding interval, so that the error stays below a fraction R of the original value. Placed before the prediction, this limit is strict. The standard's lossy mode has to choose its step from the predicted value and so exceeds the limit on rare occasions. After the network, the limit again becomes about twice as large.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        `<p>五个 AVIRIS Yellowstone 场景的平均信噪比（SNR，信号能量与误差能量之比，单位分贝，越高越好）：</p>`,
        `<p>Average signal-to-noise ratio over five AVIRIS Yellowstone scenes (SNR, signal energy over error energy, in dB; higher is better):</p>`) +
        table([L("方法", "Method"), L("1.5 比特/像素", "1.5 bits per pixel"), "2.0", "3.0", "4.0"], [
          [L("CCSDS 123 有损（全模式）", "CCSDS 123 lossy (full mode)"), "52.23", "57.60", "64.88", "71.57"],
          [L("同上 + CNN", "same + CNN"), "53.38", "58.19", "64.93", "71.55"],
          [L("先取整 + 无损", "round first + lossless"), "49.58", "57.15", "64.80", "71.53"],
          [L("先取整 + 无损 + CNN", "round first + lossless + CNN"), "51.10", "57.65", "64.92", "71.56"],
          [L("CCSDS 123 有损（窄模式，较快）", "CCSDS 123 lossy (narrow, faster)"), "50.85", "56.36", "63.81", "70.49"],
          [L("CCSDS 122 + 谱间变换", "CCSDS 122 + spectral transform"), "53.13", "55.53", "60.09", "65.33"],
        ], { prose: true }) +
        L(`<p>从 2 比特起，“先取整 + CNN”追平了不带 CNN 的全模式。但把 CNN 也加到全模式上，2 比特时仍高约 0.5 分贝。码率越高，网络的帮助越小，3 比特以上几乎没有。1.5 比特时，不带网络的“先取整”还不如窄模式。</p><p>相对误差的实验里，作者认为网络的收益很有限：2 比特时平均相对误差从 0.153% 降到 0.145%，没有追上全模式的 0.138%。1.5 比特时降得多一些，从 0.348% 到 0.284%，全模式是 0.258%。</p><p><b>这些数字没有说明的：</b>测试主要来自一种机载传感器，另外只试了 AIRS 仪器的一个场景。论文没有测量“先取整”在芯片上的实际速度。</p>`,
          `<p>From 2 bits upward, “round first + CNN” catches up with the full mode without a CNN. Give the full mode a CNN too, and at 2 bits it is still about 0.5 dB ahead. The higher the rate, the less the network helps; from 3 bits there is almost nothing left to gain. At 1.5 bits, rounding first without the network is worse than the narrow mode.</p><p>For relative error the authors call the network's gain quite limited. At 2 bits the mean relative error falls from 0.153% to 0.145% and does not catch up with the full mode's 0.138%. At 1.5 bits it falls further, from 0.348% to 0.284%, against 0.258%.</p><p><b>What the numbers do not show:</b> tests come mainly from one airborne sensor, plus a single scene from the AIRS instrument. The speed of rounding first on an actual chip was not measured.</p>`),
    },
  ],
  tradeoff: [
    "作者说明的代价：误差上限翻倍；每种压缩方法和质量档都要单独训练一个网络，最好还用同一传感器的图来训练（AVIRIS 上训练的网络直接用到 AIRS 的一个场景，仍然有效）；刚发射时没有训练数据，得先无损下传几景。还原一景 512×680×224 的图，在一块 GTX 1080 Ti 上要 64 秒。我们的解读：如果任务看重的是每个像素的最大误差，而不是平均误差，不用网络反而有更紧的保证。",
    "Costs the authors state: the error limit doubles, and a separate network is trained for each compression method and quality level, ideally on images from the same sensor (networks trained on AVIRIS still helped on one AIRS scene without retraining). Right after launch there are no training data, so a few scenes must first be sent losslessly. Restoring one 512×680×224 scene takes 64 seconds on a GTX 1080 Ti. Our reading: when a task cares about the largest error at any pixel rather than the average, leaving the network out gives the tighter guarantee.",
  ],
  legacy: () => [
    `同一团队后来把网络搬到星上：LineRWKV（2024）一行一行地预测像素，再编码猜错的部分；据其摘要，这是第一个在无损和近无损压缩上都超过 CCSDS 123 的深度学习方法。标准本身也在继续使用：Landsat Next 任务选了 <a class="text-link" href="#method/ccsds-123">CCSDS 123</a> 的第二版，用来把压缩误差控制在仪器噪声以内；2026 年该任务改组为 Landsat 10，是否沿用还没有核实到。`,
    `The same group later moved the network on board. LineRWKV (2024) predicts pixels line by line and codes the misses; its abstract calls it the first deep-learning method to beat CCSDS 123 at both lossless and near-lossless compression. The standard itself is still in use: the Landsat Next mission chose issue 2 of <a class="text-link" href="#method/ccsds-123">CCSDS 123</a> to keep compression error within the instrument's noise. In 2026 that mission was reorganized as Landsat 10, and we have not confirmed that it keeps the choice.`,
  ],
  modules: ["prediction", "nearlossless", "satellite"],
});

defineEntry("earthplus-2024", {
  short: ["Earth+ 只传变化", "Earth+: send changes"],
  parentNotes: {
    "jpeg-2000": [
      "变化的图块用现成的 JPEG 2000 编码器压缩：把它们标为“感兴趣区域”，比特只花在那里。下行带宽不足时，再利用它的分层码流少传几层。",
      "Changed tiles are compressed with an off-the-shelf JPEG 2000 encoder: they are marked as the region of interest, and the bits go there. When the downlink is short, its layered bitstream lets the satellite send fewer layers.",
    ],
  },
  tldr: [
    "卫星拍的图远多于能传回地面的图，而同一个地方几天内大多没变。如果星上有一张最近的参考图，只传变化的部分就够了。难点是参考图要新，还不能有云：一颗卫星自己拍到的最近一张无云图，平均已经是 51 天前的。Earth+ 让整个星座共享：地面从所有卫星传回的图里挑出最新的无云图，缩小后再上传给下一颗要经过的卫星，参考图的平均年龄降到 4.2 天。论文报告，在画质不降的条件下，下行用量是对比方法的 1/1.3 到 1/3.3。积雪地区几乎没有收益，而且结果来自地面模拟，没有在卫星上运行。",
    "Satellites take far more images than they can send down, yet most places hardly change within days. With a recent reference image on board, sending only the changes would be enough. The hard part is that the reference must be fresh and free of clouds: the latest cloud-free image a single satellite took itself is 51 days old on average. Earth+ lets the whole constellation share. The ground picks the newest cloud-free image from everything the satellites have sent down, shrinks it, and uploads it to the next satellite to pass over. The average age of the reference drops to 4.2 days. The paper reports 1.3 to 3.3 times less downlink use than the compared methods, without losing image quality. Snowy places gain almost nothing, and the results come from simulation on the ground, not from a satellite in orbit.",
  ],
  hook: [
    "地面把别的卫星刚拍到的无云图传上去当参考，卫星只传回变化的图块。",
    "The ground uploads a fresh cloud-free image taken by another satellite; the satellite sends back only the tiles that changed.",
  ],
  problem: () => [
    `${term("downlink", "下行链路")}是瓶颈：论文引用的估计说，卫星拍到的数据只有约 2% 能传回地面。以往的办法有两类。一类单独压缩每张图，或者丢掉有云的部分（如 Kodan），没有利用“地面大多没变”这一点。另一类拿新图和星上的参考图比较（如 SatRoI），但参考图固定不变，越放越旧，最后几乎处处都算“变了”。`,
    `The ${term("downlink")} is the bottleneck: by an estimate the paper cites, only about 2% of what a satellite observes reaches the ground. Earlier methods were of two kinds. Some compressed each image on its own, or dropped the cloudy parts (Kodan), and made no use of the fact that the ground mostly stays the same. Others compared a new image with a reference on board (SatRoI), but that reference was fixed. As it aged, almost everything came to count as changed.`,
  ],
  idea: () => [
    `<b>参考图不必是自己拍的。</b>一颗卫星十天左右才回到同一地点，还常碰上云；几十颗卫星合起来，每隔几天就有一张无云图。卫星之间没有可用的直连链路，所以让地面当中转站。上行带宽很小（论文按每秒 250 千比特计算），但判断“哪一块变了”用不着清晰的图，缩得很小的参考图就够。`,
    `<b>The reference need not be the satellite's own.</b> One satellite returns to a place only every ten days or so and often meets clouds. Dozens of satellites together see it cloud-free every few days. The satellites have no usable direct links to one another, so the ground acts as the relay. The uplink is tiny (the paper assumes 250 kilobits per second), but deciding which tiles changed does not need a sharp picture. A very small reference will do.`,
  ],
  figure: () => {
    let grid = "";
    const changed = [[1, 1], [1, 2], [2, 2]];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++)
      grid += '<rect class="fig-box ' + (changed.some(p => p[0] === r && p[1] === c) ? "fig-box-accent" : "fig-box-muted") + '" x="' + (428 + c * 14) + '" y="' + (18 + r * 14) + '" width="14" height="14"/>';
    return figSvg(560, 200,
      fig.box(20, 26, 112, 40, L("卫星 A", "satellite A")) + fig.arrow(76, 68, 76, 146) + fig.text(84, 110, L("整幅无云图", "full clear image"), "fig-small", "start") +
      fig.box(240, 26, 112, 40, L("卫星 B", "satellite B"), "fig-box-blue") + fig.arrow(296, 146, 296, 70) + fig.text(304, 110, L("缩小的参考图", "small reference"), "fig-small", "start") +
      fig.arrow(354, 46, 422, 46) + fig.text(388, 38, L("比较", "compare"), "fig-small") + grid +
      fig.arrow(456, 78, 456, 146) + fig.text(464, 110, L("只传变化的块", "changed tiles"), "fig-small", "start") +
      fig.box(20, 150, 520, 38, L("地面：保存所有卫星传回的图，挑出最新的无云图", "ground: keeps every satellite's images, picks the newest clear one"), "fig-box-muted"),
      L("Earth+：地面中转参考图，卫星只传变化", "Earth+: the ground relays references, satellites send changes"));
  },
  caption: [
    "卫星 A 传回的无云图，经过地面，成了卫星 B 的参考图。绿色是变化的图块。",
    "A clear image from satellite A becomes, by way of the ground, satellite B's reference. Green marks the changed tiles.",
  ],
  how: [
    ["地面检查传回的图，挑出每个地点最新的无云图，缩小；只上传与星上旧参考图不同的部分。", "The ground checks the images it has received, takes the newest cloud-free one for each place and shrinks it. It uploads only what differs from the old reference on board."],
    ["卫星拍摄后，用简单的检测器去掉明显的云；去掉的面积超过一半，就丢弃整张图。", "After taking an image, the satellite removes obvious clouds with a simple detector. If more than half the area goes, it drops the whole image."],
    ["用一次线性拟合对齐两张图的光照，再在低分辨率下逐块比较。", "It aligns the lighting of the two images with a linear fit, then compares them tile by tile at low resolution."],
    ["平均差值超过阈值的 64×64 图块，用 JPEG 2000 压缩后下传；每个波段分开判断。", "64×64 tiles whose average difference exceeds a threshold are compressed with JPEG 2000 and sent. Each band is judged separately."],
    ["某地点的整幅参考图至少隔一个月才重新下载一次，避免拼补的误差越积越多。", "A full image of a place is downloaded again as reference only after at least a month, which avoids the errors that would pile up from patching."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>下面的数字是我们自己编的。一张图只有 4 个图块，数值是每块的平均亮度，范围 0 到 1。拟合得到的光照关系是：新图 ≈ 1.1 × 参考图 + 0.02。阈值取 0.01。</p>`,
        `<p>These numbers are our own illustration. An image has only 4 tiles; the values are each tile's average brightness, from 0 to 1. The fitted lighting relation is: new ≈ 1.1 × reference + 0.02. The threshold is 0.01.</p>`) +
        table([L("图块", "Tile"), L("参考图", "Reference"), L("对齐光照后", "After aligning"), L("新图", "New image"), L("差值", "Difference"), L("判断", "Decision")], [
          ["1", "0.20", "0.24", "0.240", "0", L("不传", "skip")],
          ["2", "0.30", "0.35", "0.352", "0.002", L("不传", "skip")],
          ["3", "0.40", "0.46", "0.520", "0.060", L("传", "send")],
          ["4", "0.50", "0.57", "0.570", "0", L("不传", "skip")],
        ], { prose: true }) +
        L(`<p>4 块里只传 1 块。如果每个传送的像素花 1 比特，整张图平均只要 0.25 比特/像素。</p><p>如果不对齐光照，四块的差值是 0.04、0.052、0.12、0.07，全都超过阈值，整张图都得传。所以光照对齐这一步不能省。</p>`,
          `<p>Only 1 tile of 4 is sent. At 1 bit for each pixel sent, the whole image averages 0.25 bits per pixel.</p><p>Without aligning the lighting, the four differences would be 0.04, 0.052, 0.12 and 0.07. All exceed the threshold, and the whole image would have to go. That is why the alignment step matters.</p>`),
    },
    {
      id: "guarantee",
      title: ["算法的规则，以及它不保证什么", "The rules, and what they do not guarantee"],
      body: () => L(
        `<p>判断规则：图块内（低分辨率）像素差值的平均大于 θ，就算变化。传送的图块按原来的像素值编码，而不是编码差值，因为参考图太模糊，编码差值省不了多少比特。每个图块分到的比特数相同，由参数 γ 决定；整张图的码率 = γ × 变化图块的比例。</p><p><b>上行怎么装得下：</b>缩小使参考图的数据量变为 1/2601（相当于长和宽各缩小到 1/51）。再加上只更新变化的部分，总共超过 10000 倍，满足每秒 250 千比特的上行。</p><p><b>缩小会漏掉一些变化：</b>一块里有明有暗的变化，平均后可能互相抵消。作者把 θ 调低来补救。在 Planet 数据上，缩小 2601 倍时，约有 1.7% 的图块变了却没被发现。</p><p><b>没有逐像素的误差上限。</b>θ 限制的是一块的平均差值，漏检的图块也没有上限。θ 由一个地点前一年的数据选定，再用于所有地点。传送的图块本身也是有损的。</p>`,
        `<p>The rule: if the average pixel difference in a tile, at low resolution, exceeds θ, the tile counts as changed. Tiles are coded as plain pixel values rather than differences, because the blurry reference would save few bits. Every tile gets the same number of bits, set by a parameter γ, so the rate of the whole image is γ × the share of changed tiles.</p><p><b>How it fits the uplink:</b> shrinking cuts the reference to 1/2601 of its data (as if width and height each became 1/51). Updating only the changed parts brings the total beyond 10,000 times, enough for an uplink of 250 kilobits per second.</p><p><b>Shrinking misses some changes:</b> brighter and darker changes inside one tile can cancel out in the average. The authors lower θ to compensate. On the Planet data, at 2601 times, about 1.7% of the tiles had changed without being detected.</p><p><b>There is no error limit per pixel.</b> θ limits the average difference of a tile, and a missed tile has no limit at all. θ is chosen from one location's data of the previous year and used everywhere. The tiles that are sent are themselves coded with loss.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        `<p>以相同或更高的画质（PSNR）为条件，和表现最好的对比方法比下行用量：</p>`,
        `<p>Downlink use compared with the strongest baseline, at equal or better image quality (PSNR):</p>`) +
        table([L("数据", "Data"), L("卫星数", "Satellites"), L("范围", "Coverage"), L("下行用量缩小的倍数", "Downlink cut by a factor of")], [
          [L("哨兵 2 号，一年，13 个波段", "Sentinel-2, one year, 13 bands"), "2", L("华盛顿州 11 处", "11 places in Washington State"), "1.3–2.0×"],
          [L("Planet，三个月，4 个波段，云量低于 5%", "Planet, three months, 4 bands, cloud below 5%"), "48", L("美国 1 处", "1 place in the U.S."), "2.8–3.3×"],
        ], { prose: true }) +
        L(`<p>哨兵 2 号的一处森林还测了植被识别（用红光和近红外算出植被指数，再按阈值划分）：</p>`,
          `<p>For one Sentinel-2 forest the paper also measured vegetation mapping (a vegetation index from the red and near-infrared bands, then a threshold):</p>`) +
        table([L("方法", "Method"), L("下行（Mbps）", "Downlink (Mbps)"), "PSNR (dB)", L("植被识别正确率", "Vegetation accuracy")], [
          ["Earth+", "29.84", "34.73", "91.0%"],
          ["SatRoI", "40.25", "33.55", "89.9%"],
          ["Kodan", "39.68", "33.04", "89.5%"],
        ]) +
        L(`<p>11 处里有 10 处变好。唯一没有收益的一处和另一处收益很小的，冬春两季都有大量积雪：雪的亮度一直在变，几乎每次都被判为变化。</p><p>另有一个按“变化面积”粗略估算的模拟：1 颗卫星时约 3 倍，16 颗时约 7.3 倍。</p><p><b>这些数字没有说明的：</b>Planet 的 3.3 倍只来自一个地点，而且已经挑过低云量的图。哨兵 2 号的图在实验前先把长和宽各缩小到 1/4。用的是地面处理好的公开图像，原始数据里的噪声和错位没有测试。运行时间是在服务器处理器上测的。</p>`,
          `<p>Ten of the 11 places improved. The one that did not, and another that barely did, have much snow in winter and spring: its brightness keeps changing, so it is flagged as changed nearly every time.</p><p>A separate simulation estimates the ratio roughly from the changed area: about 3 times with 1 satellite and 7.3 times with 16.</p><p><b>What the numbers do not show:</b> the 3.3 on Planet comes from a single place, with images already chosen for low cloud. The Sentinel-2 images were first shrunk 4 times in width and height. All images are public products processed on the ground, so noise and misalignment in raw data were not tested. Run times were measured on a server processor.</p>`),
    },
  ],
  tradeoff: [
    "作者列出的局限：压缩是有损的；占用了留给控制指令的上行；需要更新星上软件，地面站之间也要高效地共享图像，系统更复杂；结论只在特定的卫星参数和数据上验证过。他们在预印本里还指出，云层很厚的图会被整张丢弃，所以不太适合气象预报等关心云的应用。我们的解读：一幅图的完整内容要靠地面的旧图拼出来，所以解读时要知道每一块是哪天拍的。",
    "Limits the authors list: the compression is lossy; it uses uplink capacity reserved for control messages; it needs new software on the satellites and efficient image sharing among ground stations, so the system is more complex; and it was tested only on particular satellite specifications and data. Their preprint adds that images under heavy cloud are dropped entirely, which makes it less suitable for uses such as weather forecasting, where the clouds matter. Our reading: a complete picture has to be pieced together from older images on the ground, so a user needs to know the date of each tile.",
  ],
  legacy: () => [
    `预印本在 2024 年 3 月公开，论文发表在 ASPLOS 2025。同一问题后来有了别的做法。2026 年 Dordoni 等人让卫星完全独立地编码，由地面的网络在解码时参考旧图，这样就不必上传参考图。<a class="text-link" href="#method/clear-weighted-2026">晴空加权编码</a>则把 Earth+ 的“云量超过 50% 就丢弃整张”当作对照规则。`,
    `The preprint appeared in March 2024 and the paper at ASPLOS 2025. Other routes to the same goal followed. In 2026 Dordoni and colleagues let the satellite encode entirely on its own, while a network on the ground consults old images when decoding, so no reference has to be uploaded. <a class="text-link" href="#method/clear-weighted-2026">Clear-weighted coding</a> uses Earth+'s rule “drop the whole image above 50% cloud” as one of its comparisons.`,
  ],
  modules: ["satellite", "wavelet"],
});

defineEntry("tessera-2025", {
  short: ["TESSERA 像素年表", "TESSERA"],
  tldr: [
    "卫星一年里多次拍到同一个地点，但日期不规则，还常被云挡住。常见做法是合成一张无云图，这会丢掉作物生长的季节变化。TESSERA 换了一种存法：把每个 10 米像素一年的光学和雷达观测，变成 128 个数，每个数 1 字节。训练时不需要标签：从同一像素的观测里随机抽两组日期，要求网络给出相同的结果，于是它学会了不受“哪天有云”的影响。论文在作物、树种、生物量和树高等任务上，多数结果好于对比模型，标签很少时优势最大。它保存的是供分析用的特征，论文没有提供还原图像的方法；一年里晴天太少时，精度也会明显下降。",
    "Satellites image a place many times a year, but at irregular dates and often through cloud. The usual remedy, one cloud-free composite, loses the seasonal course of growing crops. TESSERA stores something else: for every 10-metre pixel, a year of optical and radar observations becomes 128 numbers of one byte each. Training needs no labels. Two random sets of dates are drawn from the same pixel, and the network must give the same result for both, so it learns not to depend on which days were cloudy. On crop, tree-species, biomass and canopy-height tasks it beats the compared models in most cases, by the widest margin when labels are few. What it keeps are features for analysis; the paper offers no way to restore the images. Accuracy also drops clearly when a year has too few clear days.",
  ],
  hook: [
    "随机抽两组日期，要求结果相同：网络由此学会用 128 字节概括一个像素的一年。",
    "Draw two random sets of dates and demand the same answer: that is how a network learns to sum up a pixel's year in 128 bytes.",
  ],
  problem: () => [
    `做作物图或森林图的人，通常先做一张${term("composite", "合成图")}，再训练自己的模型。合成图没有云，但也抹平了季节变化，而不同作物的差别往往就在什么时候变绿、什么时候收割。许多遥感预训练模型也用经过去云或平均的图像，而且每个任务都要重新微调大网络，普通用户很难负担。`,
    `People who map crops or forests usually build a ${term("composite")} first and then train a model of their own. A composite has no clouds, but it also flattens the seasons, and crops often differ precisely in when they turn green and when they are harvested. Many pretrained remote-sensing models also take cloud-filtered or averaged images, and need a large network to be fine-tuned for each task, which is hard for ordinary users.`,
  ],
  idea: () => [
    `<b>把“缺了哪些日期”当成训练手段。</b>同一块地，无论恰好拍到的是 3 月 5 日还是 3 月 12 日，它种的作物都一样。所以从一年的晴空观测里随机抽两次，两次的结果应该相同。但只有这个要求还不够：网络可以对所有地点都输出同一组数来应付。因此再加一条：128 个数要各说各的，不能重复。这套训练方法叫 Barlow Twins，原本用于普通照片；同一团队的 Lisaius 等人先把它用到了哨兵 2 号的时间序列上。`,
    `<b>Turn missing dates into a training tool.</b> A field grows the same crop whether the satellite happened to catch 5 March or 12 March. So two random draws from a year of clear observations should give the same result. That demand alone is not enough, since a network could satisfy it by giving the same numbers for every place. A second demand is therefore added: the numbers must each say something different. This training method is called Barlow Twins and was made for ordinary photos; Lisaius and others from the same team first applied it to Sentinel-2 time series.`,
  ],
  figure: () => {
    const clear = [1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1], A = [0, 3, 6, 10], B = [2, 6, 8, 11];
    const row = (y, f) => clear.map((c, i) => fig.circle(24 + i * 20, y, 7, f(c, i))).join("");
    const branch = (y, set, name) => fig.text(16, y - 14, name, "fig-small", "start") +
      row(y, (c, i) => set.includes(i) ? "fig-box-accent" : "fig-box-muted") +
      fig.arrow(260, y, 288, y) + fig.box(292, y - 19, 92, 38, L("同一个网络", "same network"), "fig-box-blue") + fig.arrow(386, y, 412, y) +
      fig.box(416, y - 19, 96, 38, L("128 个数", "128 numbers"), "fig-box-accent");
    return figSvg(560, 194,
      fig.text(16, 16, L("一个像素的一年（蓝 = 晴，灰 = 有云）", "one pixel, one year (blue = clear, gray = cloudy)"), "fig-small", "start") +
      row(34, c => c ? "fig-box-blue" : "fig-box-muted") +
      branch(90, A, L("随机抽样 A", "random draw A")) + branch(158, B, L("随机抽样 B", "random draw B")) +
      fig.line(464, 111, 464, 137, "fig-dashed") + fig.text(474, 128, L("应当相同", "should agree"), "fig-small", "start"),
      L("TESSERA：两次随机抽样应得到相同的 128 个数", "TESSERA: two random draws should give the same 128 numbers"));
  },
  caption: [
    "示意图。实际每次抽 40 个日期，光学和雷达各抽一组；晴天不足 40 次时允许重复抽取。",
    "A sketch. In reality each draw takes 40 dates, separately for optical and radar data; with fewer than 40 clear dates, some are drawn more than once.",
  ],
  how: [
    ["对每个像素，取一年里哨兵 2 号的 10 个波段和哨兵 1 号雷达的 2 种极化（两种方向的回波），去掉有云的日期。", "For each pixel, take a year of 10 Sentinel-2 bands and 2 Sentinel-1 radar polarizations (echoes of two orientations), and remove cloudy dates."],
    ["各随机抽 40 个日期，连同“一年中的第几天”送进两个小 Transformer，一个读光学，一个读雷达。", "Draw 40 random dates from each and feed them, with the day of the year, to two small Transformers, one for optical and one for radar data."],
    ["合并两路结果，得到 128 个数，取整成 8 比特整数。", "Merge the two results into 128 numbers and round them to 8-bit integers."],
    ["训练好后固定网络，逐年算出全球陆地的结果并公开；用户只需在上面训练一个小模型。", "After training, freeze the network, compute the results for the world's land year by year and publish them. Users only train a small model on top."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>下面的数字是我们自己编的。假设只有 4 个像素，每个像素只用 2 个数概括，而且这些数已经标准化。抽样 A 和抽样 B 各算一次，然后求“A 的第 i 个数”和“B 的第 j 个数”在 4 个像素上乘积的平均，记作 C<sub>ij</sub>。</p>`,
        `<p>These numbers are our own illustration. Take only 4 pixels, each summed up in just 2 numbers that are already standardized. Compute them once for draw A and once for draw B. Then multiply number i from A by number j from B, average over the 4 pixels, and call the result C<sub>ij</sub>.</p>`) +
        table([L("情况", "Case"), L("第 1 个数（A；B）", "Number 1 (A; B)"), L("第 2 个数（A；B）", "Number 2 (A; B)"), "C₁₁, C₂₂", "C₁₂, C₂₁", "Loss"], [
          [L("理想", "ideal"), "1,1,−1,−1 ; 1,1,−1,−1", "1,−1,1,−1 ; 1,−1,1,−1", "1, 1", "0, 0", "0"],
          [L("受日期影响", "depends on dates"), "1,1,−1,−1 ; 1,−1,−1,1", "1,−1,1,−1 ; 1,−1,1,−1", "0, 1", "0, 0", "1"],
          [L("两个数重复", "numbers repeat"), "1,1,−1,−1 ; 1,1,−1,−1", "1,1,−1,−1 ; 1,1,−1,−1", "1, 1", "1, 1", "0.01"],
        ]) +
        L(`<p>loss 是 (1 − C₁₁)² + (1 − C₂₂)² + 0.005 × (C₁₂² + C₂₁²)。第二行里，换一组日期，第 1 个数就变了，所以受罚最重。第三行里，两个数说的是同一件事，也要受罚，只是权重小。</p><p>再算存储：1 平方公里有 100 × 100 = 10000 个 10 米像素，每个 128 字节，一年约 1.28 MB。</p>`,
          `<p>The loss is (1 − C₁₁)² + (1 − C₂₂)² + 0.005 × (C₁₂² + C₂₁²). In the second row, number 1 changes when the dates change, which costs the most. In the third row the two numbers say the same thing; that is penalized too, with a small weight.</p><p>Storage: one square kilometre has 100 × 100 = 10,000 pixels of 10 metres, at 128 bytes each, so one year takes about 1.28 MB.</p>`),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => table([L("部件", "Part"), L("做什么", "What it does"), L("大小", "Size")], [
          [L("光学编码器", "Optical encoder"), L("40 个日期 × 10 个波段，4 层 Transformer", "40 dates × 10 bands, 4 Transformer layers"), L("约 2285 万参数", "about 22.85 million parameters")],
          [L("雷达编码器", "Radar encoder"), L("40 个日期 × 2 种极化，结构相同", "40 dates × 2 polarizations, same design"), L("约 2285 万参数", "about 22.85 million parameters")],
          [L("合并网络", "Fusion network"), L("把两路结果变成 128 个数", "turns the two results into 128 numbers"), L("约 13 万参数", "about 0.13 million parameters")],
          [L("投影网络（只在训练时用）", "Projector (training only)"), L("把 128 个数扩展到 16384 个，再算 loss", "expands 128 numbers to 16,384 before the loss"), L("约 13.4 亿参数", "about 1.34 billion parameters")],
        ], { prose: true }) +
        '<div class="math"><span class="lbl">' + L("主要的 loss（Barlow Twins）", "Main loss (Barlow Twins)") + "</span>L<sub>BT</sub> = Σ<sub>i</sub> (1 − C<sub>ii</sub>)² + λ<sub>BT</sub> · Σ<sub>i</sub> Σ<sub>j≠i</sub> C<sub>ij</sub>²</div>" +
        '<div class="math"><span class="lbl">' + L("总的 loss", "Total loss") + "</span>L<sub>total</sub> = L<sub>BT</sub> + λ<sub>mix</sub> · L<sub>MIX</sub></div>" +
        L(`<ul><li><b>C<sub>ij</sub></b>：抽样 A 的第 i 个输出和抽样 B 的第 j 个输出，在一批像素上的相关程度。</li><li><b>第一项</b>让两次抽样的结果一致；<b>第二项</b>让不同的输出互不重复。</li><li><b>λ<sub>BT</sub></b> = 0.005；<b>λ<sub>mix</sub></b> = 1。</li><li><b>L<sub>MIX</sub></b>：把两个像素的输入按比例混合，要求输出的相关关系也按同样的比例混合。它用来防止过拟合（死记训练数据）。</li></ul><p>训练用了约 8 亿个像素年，取自全球 3012 个图幅、2017 到 2024 年，只过一遍，约 6200 个 GPU 小时。训练前把全部像素打乱，否则同一批里多是相邻地点的像素，彼此很像，网络容易偏向个别地区。</p><p>论文正文说时间维用 GRU（一种循环网络）汇总，补充材料说用注意力汇总，两处写法不同，这里照实记录。</p>`,
          `<ul><li><b>C<sub>ij</sub></b>: how strongly output i from draw A and output j from draw B are correlated over a batch of pixels.</li><li><b>The first term</b> makes the two draws agree; <b>the second</b> keeps different outputs from repeating each other.</li><li><b>λ<sub>BT</sub></b> = 0.005; <b>λ<sub>mix</sub></b> = 1.</li><li><b>L<sub>MIX</sub></b>: mix the inputs of two pixels in some proportion and require the correlations of the outputs to mix in the same proportion. It guards against overfitting (memorizing the training data).</li></ul><p>Training used about 800 million pixel-years from 3,012 map tiles around the world, 2017 to 2024, in a single pass of about 6,200 GPU hours. All pixels are shuffled first; otherwise a batch would hold mostly similar pixels from nearby places and bias the network toward particular regions.</p><p>The main text says the time dimension is summed up by a GRU (a recurrent network), the supplement says by attention. The two passages differ, and we simply note it.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        `<p>各模型的特征都固定不动，上面只训练一个小模型。AlphaEarth 是 Google 的同类产品。“1% 标签”指只用 1% 的训练标签。</p>`,
        `<p>Features are kept fixed for both models here and only a small model is trained on top. AlphaEarth is Google's product of the same kind. “1% labels” means using only 1% of the training labels.</p>`) +
        table([L("任务（指标）", "Task (measure)"), L("标签", "Labels"), "TESSERA", "AlphaEarth"], [
          [L("德国树种分类（F1，高为好）", "Tree species, Germany (F1, higher is better)"), "1%", "60.58", "52.79"],
          ["", L("全部", "all"), "77.96", "76.90"],
          [L("奥地利作物分类（F1，高为好）", "Crop types, Austria (F1, higher is better)"), "1%", "66.15", "37.22"],
          ["", "30%", "82.09", "56.36"],
          [L("法国地块分割（mIoU，高为好）", "Field parcels, France (mIoU, higher is better)"), "1%", "27.54", "27.12"],
          ["", L("全部", "all"), "50.68", "51.08"],
          [L("芬兰森林生物量（误差 t/ha，低为好）", "Forest biomass, Finland (error in t/ha, lower is better)"), L("全部", "all"), "27.43", "29.59"],
          [L("婆罗洲树冠高度（误差 m，低为好）", "Canopy height, Borneo (error in m, lower is better)"), L("全部", "all"), "12.21", "16.11"],
        ], { prose: true }) +
        L(`<p>F1 综合了“找得全”和“找得准”；mIoU 是预测区域和真实区域的重合程度。法国地块这一项，用 30% 或全部标签时，AlphaEarth 略好。</p><p><b>在奥地利作物上去掉部件：</b>不打乱数据，F1 从 77.3 降到 68.1；去掉混合两个像素的 L<sub>MIX</sub>，降到 66.2；去掉雷达，降到 74.2；不取整成 8 比特，只升到 77.9。所以把存储减到约四分之一，几乎没有损失。</p><p><b>云的影响：</b>一年里有效的光学观测太少时，精度明显下降。正文说 10 次以下，图注说约 20 次以下。</p><p><b>这些数字没有说明的：</b>比较由作者自己完成。奥地利作物和婆罗洲树高这两个基准也由他们整理发布，优势最大的几项就在其中。部件实验只在奥地利作物上做过。</p>`,
          `<p>F1 combines how many are found with how many are right; mIoU measures the overlap of predicted and true areas. On the French parcels, AlphaEarth is slightly better with 30% or all of the labels.</p><p><b>Removing parts, on Austrian crops:</b> without shuffling, F1 falls from 77.3 to 68.1; without L<sub>MIX</sub>, the mixing of two pixels, to 66.2; without radar, to 74.2; without rounding to 8 bits it only rises to 77.9. Cutting storage to about a quarter therefore costs almost nothing.</p><p><b>Clouds:</b> accuracy falls clearly when a year has too few valid optical observations. The text says 10 or fewer, a figure caption says below about 20.</p><p><b>What the numbers do not show:</b> the authors ran the comparison themselves. They also prepared and released two of the benchmarks, Austrian crops and Borneo canopy height, which include the largest gains. The tests of single parts were done only on Austrian crops.</p>`),
    },
  ],
  tradeoff: [
    "作者说明的取舍：每个像素单独处理，不看邻居，空间关系要由用户的小模型来补；精度还会随投影网络和计算量继续上升，所以当前版本是折中。我们的解读：时间窗默认是一年，成品按年发布，要别的时段就得取原始数据重新运行网络。128 字节是 AlphaEarth（64 字节）的两倍。它也没有给出逐像素的误差范围。",
    "Trade-offs the authors state: every pixel is handled alone, without its neighbors, so the user's small model must supply spatial context. Accuracy still rises with a larger projector and more computation, so this version is a compromise. Our reading: the default window is a year and the published product is annual, so another period means fetching raw data and running the network again. At 128 bytes it is twice the size of AlphaEarth (64 bytes). It gives no error range per pixel.",
  ],
  legacy: () => [
    `TESSERA 的第一版预印本（2025 年 6 月）比 <a class="text-link" href="#method/alphaearth">AlphaEarth</a> 的早约一个月，论文发表在 CVPR 2026。2026 年 7 月的 TESSERA v2（预印本，尚未同行评审）比较了 395 次训练，并让前 16 个数也能单独使用：据摘要，只占八分之一的存储，保留完整 128 维约 92% 的表现。`,
    `TESSERA's first preprint (June 2025) came about a month before <a class="text-link" href="#method/alphaearth">AlphaEarth</a>'s, and the paper appeared at CVPR 2026. TESSERA v2 of July 2026 (a preprint, not peer reviewed) compares 395 training runs and makes the first 16 numbers usable on their own: by its abstract they keep about 92% of the full 128-number performance at one eighth of the storage.`,
  ],
  modules: ["fusion", "learned"],
});

defineEntry("clear-weighted-2026", {
  short: ["晴空加权编码", "Clear-weighted"],
  parentNotes: {
    hyperprior: () => [
      `骨架是${term("hyperprior", "超先验")}编码器：先传一小段边信息，由它估计每个潜变量的概率。训练目标也是“码率 + λ × 失真”，只是失真按晴空概率加权。`,
      `The backbone is a ${term("hyperprior")} codec: a short piece of side information goes first and gives the probability of each latent. The training goal is also rate + λ × distortion, except that distortion is weighted by the probability of clear sky.`,
    ],
    "checkerboard-2021": [
      "用棋盘格上下文分两遍编码潜变量。第一遍的一半正好当作先发的基础层，第二遍当作细化层。",
      "Latents are coded in two checkerboard passes. The half coded first doubles as the base layer that is sent early, and the second half as the refinement layer.",
    ],
  },
  tldr: [
    "云会占掉卫星宝贵的下行带宽。常见做法是先检测云，云太多就丢掉整张图；可是检测会出错，云缝里的地面也一起没了。这篇 2026 年的论文把判断移到训练阶段：训练编码网络时，云区的误差几乎不计，晴空的误差照算。网络因此学会把比特留给地面，上天后不需要云检测器，也不用传云图。在哨兵 2 号的三色图上，晴空画质相同时，比同一网络的普通训练版少用 39.0% 的字节，比 ELIC 少 47.8%。代价是云区画质明显变差；晴朗的图反而会多用一些字节。这是预印本，尚未同行评审。",
    "Clouds use up a satellite's scarce downlink. The usual remedy is to detect clouds and drop the whole image when there are too many. But detectors make mistakes, and ground seen between clouds is lost too. This 2026 paper moves the judgement into training. While the coding network is trained, errors under cloud hardly count and errors on clear ground count in full. The network learns to save its bits for the ground, and in orbit needs no cloud detector and sends no cloud map. On three-color Sentinel-2 images, at equal quality on clear ground, it uses 39.0% fewer bytes than the same network trained normally and 47.8% fewer than ELIC. The price is clearly worse quality under clouds, and mostly clear images can take somewhat more bytes. It is a preprint, not peer reviewed.",
  ],
  hook: [
    "不丢弃有云的图，而是在训练时教会编码器少给云花比特。",
    "Instead of throwing cloudy images away, teach the codec during training to spend few bits on cloud.",
  ],
  problem: () => [
    `星上系统常用一条简单规则：估计的云量超过某个比例，就丢掉整张图。论文检查了两条这样的规则，只借用原系统的门槛，云检测器是论文自己的。在专家标注的 CloudSEN12+ 数据上，门槛 70%（来自 CloudScout）会丢掉 21.19% 的晴空像素，门槛 50%（来自 Earth+）会丢掉 28.74%；在检测器训练所用的 AllClear 数据上低得多，是 5.36% 和 9.76%。在 CloudSEN12+ 上，主要原因是检测器高估了云量。即使判断正确，被丢掉的图里也可能有一小片晴空。另一头，普通编码器不认识云，会把比特花在云的纹理上。`,
    `On-board systems often follow a simple rule: if the estimated cloud share passes a limit, drop the image. The paper tested two such rules, borrowing only the limits of the original systems and using its own cloud detector. On CloudSEN12+, whose clouds were labeled by experts, a limit of 70% (from CloudScout) loses 21.19% of the clear pixels, and a limit of 50% (from Earth+) loses 28.74%. On AllClear, the dataset the detector was trained on, the losses are much lower: 5.36% and 9.76%. On CloudSEN12+ the main cause is the detector overestimating cloud. Even when it is right, a dropped image can hold a small clear patch. Ordinary codecs have the opposite trouble: they do not know what a cloud is and spend bits on its texture.`,
  ],
  idea: () => [
    `<b>不做“留或丢”的决定，改成“重视多少”。</b>训练时，由一个固定的云检测网络给出每个像素是云的概率 q，把该像素的误差乘以 1 − q。云区还原得再差，几乎也不受罚，所以网络会主动把比特移到晴空。学完之后，这种偏好已经在编码网络里，使用时只要输入图像本身。`,
    `<b>Replace “keep or drop” with “how much does it matter”.</b> During training, a fixed cloud-detection network gives each pixel a probability q of being cloud, and that pixel's error is multiplied by 1 − q. Poor quality under cloud costs almost nothing, so the network shifts bits to clear ground by itself. After training, the preference sits inside the coding network, and only the image is needed as input.`,
  ],
  figure: () => {
    const q = [[1, 1, 0.9, 0], [1, 0.9, 0, 0], [0.9, 0, 0, 0], [0, 0, 0, 0]];
    let img = "", w = "";
    q.forEach((r, j) => r.forEach((v, i) => {
      const g = v === 1 ? 245 : v ? 205 : [96, 112, 88, 104][(i + 2 * j) % 4];
      img += '<rect x="' + (14 + i * 22) + '" y="' + (34 + j * 22) + '" width="22" height="22" fill="rgb(' + g + "," + g + "," + g + ')" stroke="#8a948d" stroke-width="0.6"/>';
      w += '<rect class="fig-box ' + (v === 0 ? "fig-box-accent" : "fig-box-muted") + '" x="' + (142 + i * 26) + '" y="' + (26 + j * 26) + '" width="26" height="26"/>' +
        fig.text(155 + i * 26, 43 + j * 26, v === 1 ? "0" : v ? "0.1" : "1", "fig-small");
    }));
    return figSvg(560, 176, img + fig.text(58, 150, L("图像（白 = 云）", "image (white = cloud)"), "fig-small") +
      fig.arrow(106, 78, 136, 78) + w + fig.text(200, 150, L("误差的权重 1 − q", "error weight 1 − q"), "fig-small") +
      fig.text(200, 166, L("只在训练时用", "used only in training"), "fig-small fig-muted-text") +
      fig.arrow(250, 78, 278, 78) + fig.box(282, 57, 92, 42, L("编码网络", "encoder"), "fig-box-blue") +
      fig.arrow(376, 70, 400, 52) + fig.arrow(376, 88, 400, 108) +
      fig.box(404, 30, 146, 38, L("基础层：先发", "base: sent first"), "fig-box-accent") +
      fig.box(404, 90, 146, 38, L("细化层：后发", "refinement: later")),
      L("按晴空概率给误差加权，训练后的网络把比特留给地面", "Errors weighted by clear probability teach the network to save bits for the ground"));
  },
  caption: [
    "云越确定，误差的权重越小。训练完成后不再需要这张权重图。",
    "The surer the cloud, the smaller the weight of its error. Once training is done, this map is no longer needed.",
  ],
  how: [
    ["先训练一个云检测网络，然后固定它；它只在训练编码器时使用。", "First train a cloud detector and freeze it; it is used only while training the codec."],
    ["按“码率 + λ × 加权误差”训练编码网络，权重是 1 − 云的概率。", "Train the codec on rate + λ × weighted error, where the weight is 1 − the probability of cloud."],
    ["在星上，每个 256×256 的小图只编码一次，输出两层：基础层能单独还原出可用的图，细化层补足画质。", "On board, encode each 256×256 tile once into two layers. The base alone gives a usable image; the refinement completes the quality."],
    ["用编码时已经算出的特征，顺便估计这张图有多少晴空像素。", "From features already computed while coding, estimate how many clear pixels the tile has."],
    ["每次过境时，按晴空量、剩余字节数和期限给各层排队；传到一半中断了，下次接着传。", "At each ground contact, queue the layers by clear pixels, bytes left and deadline. A transfer cut off halfway resumes at the next contact."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>下面的数字是我们自己编的。一张图只有 4 个像素，云的概率 q 分别是 0、0.1、0.9、1。编码方案甲把前两个像素还原得准，方案乙把后两个还原得准。</p>`,
        `<p>These numbers are our own illustration. An image has only 4 pixels, with cloud probabilities q of 0, 0.1, 0.9 and 1. Plan A restores the first two pixels well; plan B restores the last two well.</p>`) +
        table([L("像素", "Pixel"), "1", "2", "3", "4", L("普通平均", "Plain average"), L("加权平均", "Weighted average")], [
          [L("权重 1 − q", "weight 1 − q"), "1", "0.9", "0.1", "0", "", ""],
          [L("甲的误差", "error of plan A"), "0.01", "0.01", "0.04", "0.04", "0.025", "0.0115"],
          [L("乙的误差", "error of plan B"), "0.04", "0.04", "0.01", "0.01", "0.025", "0.0385"],
        ], { prose: true }) +
        L(`<p>甲的加权平均 = (0.01×1 + 0.01×0.9 + 0.04×0.1 + 0.04×0) ÷ (1 + 0.9 + 0.1 + 0) = 0.023 ÷ 2 = 0.0115。按普通平均，两个方案一样好；按加权平均，甲明显更好。训练会把网络推向甲。</p>`,
          `<p>Plan A's weighted average is (0.01×1 + 0.01×0.9 + 0.04×0.1 + 0.04×0) ÷ (1 + 0.9 + 0.1 + 0) = 0.023 ÷ 2 = 0.0115. By the plain average both plans are equally good; by the weighted one, A is clearly better. Training pushes the network toward A.</p>`),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => '<div class="math"><span class="lbl">' + L("加权失真", "Weighted distortion") + "</span>D<sub>w</sub> = Σ<sub>i</sub> w<sub>i</sub> e<sub>i</sub> / (Σ<sub>i</sub> w<sub>i</sub> + ε),  w<sub>i</sub> = 1 − q<sub>i</sub></div>" +
        '<div class="math"><span class="lbl">' + L("训练目标", "Training goal") + "</span>L = R + λ · D<sub>w</sub></div>" +
        L(`<ul><li><b>e<sub>i</sub></b>：第 i 个像素在红、绿、蓝三色上的平均平方误差。</li><li><b>q<sub>i</sub></b>：检测网络认为它是云的概率；<b>ε</b> = 10⁻⁸，防止除以零。</li><li><b>R</b>：每像素比特数的估计，包括${term("latent", "潜变量")}和${term("side-information", "边信息")}两部分。</li><li><b>λ</b>：画质的权重，越大画质越好、字节越多。</li></ul><p><b>网络。</b>编码和解码网络用 Cheng 等人 2020 年那种残差块。概率模型是超先验加棋盘格：先编码一半位置（锚点），再借助它们编码另一半。云检测网络是四级的 U-Net，读四个波段；编码器只读三个颜色。</p><p><b>两层码流。</b>基础层 = 边信息 + 锚点。只收到它时，缺的一半用预测的平均值填上，也能还原整张图。细化层 = 另一半。</p><p><b>为什么比特会移动。</b>论文用一个理想化的模型说明：如果某个潜变量的有效权重是平均值的 w̃ 倍，它的码率大约变化 ½·log₂ w̃ 比特。权重是 4 倍就多 1 比特，是四分之一就少 1 比特。实际网络的各部分互相牵连，所以作者只用它预测方向，不当作精确的规律。</p>`,
          `<ul><li><b>e<sub>i</sub></b>: the mean squared error of pixel i over red, green and blue.</li><li><b>q<sub>i</sub></b>: the detector's probability that it is cloud; <b>ε</b> = 10⁻⁸ prevents division by zero.</li><li><b>R</b>: the estimated bits per pixel, for both the ${term("latent", "latents")} and the ${term("side-information")}.</li><li><b>λ</b>: the weight of quality; a larger one means better quality and more bytes.</li></ul><p><b>The network.</b> Encoder and decoder use residual blocks in the style of Cheng et al. (2020). The probability model is a hyperprior plus a checkerboard: half of the positions (the anchors) are coded first and help to code the other half. The cloud detector is a four-level U-Net that reads four bands; the codec reads only the three colors.</p><p><b>Two layers.</b> Base = side information + anchors. If only this arrives, the missing half is filled with its predicted average and the whole image can still be restored. Refinement = the other half.</p><p><b>Why the bits move.</b> The paper explains it with an idealized model: if a latent's effective weight is w̃ times the average, its rate changes by about ½·log₂ w̃ bits. Four times the weight gives 1 more bit, a quarter gives 1 fewer. In a real network everything is coupled, so the authors use this only to predict the direction, not as an exact law.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        `<p>数据是 AllClear 的哨兵 2 号三色图（256×256）。下表是<b>晴空部分</b> PSNR 相同时的平均字节变化（BD-rate），按实际写出的字节计算；± 是四次训练得到的 95% 置信区间。</p>`,
        `<p>The data are three-color Sentinel-2 images (256×256) from AllClear. The table gives the average change in bytes at equal PSNR <b>on clear ground</b> (BD-rate), counted from real coded bytes; ± is the 95% interval over four training runs.</p>`) +
        table([L("晴空加权，相对于", "Clear-weighted, relative to"), L("字节变化", "Change in bytes")], [
          [L("同一网络，普通训练", "the same network, trained normally"), "−39.0% ± 7.4"],
          ["Minnen 2018", "−42.0% ± 6.4"],
          ["ELIC", "−47.8% ± 7.4"],
          ["JPEG 2000", "−62.2% ± 4.7"],
        ], { prose: true }) +
        L(`<p>ELIC 和 Minnen 2018 都在同样的数据上重新训练过。第一行最能说明加权本身的作用，因为其他条件都相同。</p><ul><li><b>换数据：</b>不重新训练，直接用到 CloudSEN12+ 上，相对普通训练版少 26.4%（同样口径下，AllClear 上是 37.6%）。</li><li><b>云区变差：</b>0.0164 比特/像素时，晴空 PSNR 高 1.5 分贝，云区低 6.7 分贝。</li><li><b>因图而异：</b>λ = 300 时，多云的图字节数中位数少 77.7%，但其中晴空部分的 PSNR 中位数也低 0.86 分贝；大体晴朗的图反而多 18.2%，晴空 PSNR 只升 0.25 分贝。</li><li><b>速度：</b>在 Jetson Orin Nano 上，编码一张小图约 19.6 毫秒，而对比规则所用的云检测器要 36.9 毫秒。</li></ul><p><b>传输的模拟：</b>在过境常被打断的模拟中，论文的排队方法让 83.5% 的晴空内容按期完整送达，固定的“先基础层、后细化层”只有 38.1%。不过两种更简单的排法在这一项上还高约 2 个百分点，只是基础层按期送达的比例较低。</p><p><b>这些数字没有说明的：</b>没有测试三色以外的波段，也没有测试作物分类之类的后续任务。过境和到达顺序都是模拟的。</p>`,
          `<p>ELIC and Minnen 2018 were retrained on the same data. The first row says most about the weighting itself, because everything else is equal.</p><ul><li><b>Other data:</b> applied to CloudSEN12+ without retraining, it uses 26.4% fewer bytes than the normally trained version (37.6% on AllClear measured the same way).</li><li><b>Worse clouds:</b> at 0.0164 bits per pixel, PSNR is 1.5 dB higher on clear ground and 6.7 dB lower under cloud.</li><li><b>It depends on the image:</b> at λ = 300, mostly cloudy images take 77.7% fewer bytes at the median, but the PSNR of their clear parts also drops by a median 0.86 dB. Mostly clear ones take 18.2% more, for only 0.25 dB more PSNR on clear ground.</li><li><b>Speed:</b> on a Jetson Orin Nano, coding one tile takes about 19.6 ms, while the cloud detector used by the dropping rules takes 36.9 ms.</li></ul><p><b>Simulated delivery:</b> with ground contacts that are often interrupted, the paper's queue delivers 83.5% of the clear content complete and on time, against 38.1% for a fixed “base first, refinement after”. Two simpler orderings do about 2 points better on this measure, though they deliver fewer base layers on time.</p><p><b>What the numbers do not show:</b> bands beyond the three colors were not tested, nor later tasks such as crop classification. Contacts and arrivals were simulated.</p>`),
    },
  ],
  tradeoff: [
    "论文自己测到的代价：云区画质下降；在高画质档（λ = 3000），大体晴朗的图多用 11.5% 的字节，晴空 PSNR 的中位数反而低 0.17 分贝。作者还说明，排队公式里的“总体压力”因子在事后检验中没有带来改善。我们的解读：加权是软性的，晴空像素没有误差上限；训练时检测器认错的地方，编码器也会跟着看轻。",
    "Costs the paper measures itself: quality falls under cloud, and at the high-quality setting (λ = 3000) mostly clear images take 11.5% more bytes while their median PSNR on clear ground drops by 0.17 dB. The authors also report that the “overall pressure” factors in the queueing formula brought no improvement in later checks. Our reading: the weighting is soft, so clear pixels have no error limit, and whatever the detector misjudges in training the codec learns to undervalue too.",
  ],
  legacy: () => [
    `论文于 2026 年 8 月公开，是预印本，尚未同行评审。它和另外两条路线可以对照着看：<a class="text-link" href="#method/earthplus-2024">Earth+</a> 在编码之前决定传哪些图块；<a class="text-link" href="#method/terracodec">TerraCodec</a> 用一个网络读 12 个波段，但在地面运行，也不按云来分配比特。作者说接下来想让方法在不知道具体任务时，也能保住后续任务的表现。`,
    `The paper came out in August 2026 and is a preprint, not peer reviewed. Two other routes make useful comparisons. <a class="text-link" href="#method/earthplus-2024">Earth+</a> decides which tiles to send before any coding. <a class="text-link" href="#method/terracodec">TerraCodec</a> reads 12 bands with one network, but runs on the ground and does not allocate bits by cloud. The authors say they next want to preserve the performance of later tasks without knowing those tasks in advance.`,
  ],
  modules: ["learned", "satellite"],
});
