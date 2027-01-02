"use strict";

/*
 * Many-band and commercial optical imagery: Kodak's ADPCM on IKONOS, the gamma + JPEG chain
 * on Planet's early Doves, the CCSDS 122.1 spectral transform, and the TerraCodec learned codecs.
 * Facts checked against eoPortal, Planet's June 2015 ground-systems specification, the CCSDS
 * 122.1-B-1 text and the TerraCodec paper (v3) in December 2026.
 */

defineEntry("kodak-adpcm", {
  short: ["Kodak ADPCM", "Kodak ADPCM"],
  parentNotes: {},
  tldr: [
    "IKONOS 1999 年 9 月发射，是第一颗公开出售约 1 米分辨率影像的商业卫星。它的每个样本有 11 比特，而无线电每秒只能发 320 兆比特，所以星上的 Kodak 压缩器把数据压到约 1/4.25，合每个样本约 2.6 比特。用的方法叫自适应 DPCM（ADPCM）：先根据已经编码的值猜下一个值，再把猜错的部分粗略取整后发出去。取整的步长跟着景物变：平坦处细，杂乱处粗。它比小波简单，适合当时的星上硬件；代价是有损，而且不能随意调节到任何码率。QuickBird 和 WorldView-1 也用 Kodak 的 ADPCM。我们没有找到公开的完整算法，所以这一页讲的是 ADPCM 的一般原理，不是它的具体参数。",
    "IKONOS, launched in September 1999, was the first commercial satellite to sell images at about 1-metre resolution. Each sample had 11 bits, but the radio could send only 320 megabits per second, so a Kodak compressor on board shrank the data about 4.25 to 1, or about 2.6 bits per sample. The method is adaptive DPCM (ADPCM): guess the next value from values already coded, then send the miss, coarsely rounded. The rounding step follows the scene, fine where it is flat and coarse where it is busy. This is simpler than wavelets and suited the on-board hardware of the day. The price is that it is lossy and cannot be tuned freely to any rate. QuickBird and WorldView-1 used Kodak's ADPCM too. We found no published description of the full algorithm, so this page explains how ADPCM works in general, not Kodak's exact settings.",
  ],
  hook: [
    "猜下一个值，只发粗略取整的误差；取整的步长随景物变化。IKONOS 用它把 11 比特压到约 2.6 比特。",
    "Guess the next value, send only the coarsely rounded miss, and let the rounding step follow the scene. IKONOS used it to cut 11 bits to about 2.6.",
  ],
  problem: () => [
    `IKONOS 同时拍全色和四个多光谱波段，每个样本 11 比特。${term("downlink", "下行链路")}每秒 320 兆比特，星上存储只有 64 吉比特，不压缩就既存不下多少，也发不快。无损压缩通常只能省下不到一半，远远不够；而 1990 年代的星上硬件又要一边拍一边压，没有余力做复杂的变换。`,
    `IKONOS records a panchromatic and four multispectral bands, 11 bits per sample. Its ${term("downlink", "downlink")} carried 320 megabits per second and its memory held only 64 gigabits, so uncompressed it could neither store much nor send it quickly. Lossless compression usually saves less than half, far too little, and 1990s on-board hardware had to compress while the camera was scanning, with no room for an elaborate transform.`,
  ],
  idea: () => [
    `相邻的地面样本很像，所以先用已经编码的值<b>猜</b>下一个，再对猜错的部分做${term("quantization", "量化")}。关键是<b>自适应</b>：最近的误差大，说明进入了城镇之类的杂乱区域，就把步长放大；误差小，就把步长缩小。解码器看得到同样的误差，能算出同样的步长，所以不用另外发送。编码器还必须用解码器将得到的重建值来猜（${term("closed-loop", "闭环")}），否则取整误差会一路累积。`,
    `Neighboring ground samples are alike, so <b>guess</b> the next one from values already coded and apply ${term("quantization", "quantization")} to the miss. The key is that it is <b>adaptive</b>: large recent misses mean a busy area such as a town, so the step grows; small ones let it shrink. The decoder sees the same misses and works out the same step, so nothing extra is sent. The encoder must also guess from the rebuilt values the decoder will have (a ${term("closed-loop", "closed loop")}); otherwise rounding errors would pile up along the line.`,
  ],
  figure: () => figSvg(560, 190,
    fig.box(14, 60, 88, 38, L("11 比特样本", "11-bit sample")) + fig.arrow(104, 79, 136, 79) +
    fig.box(140, 60, 92, 38, L("减去猜测", "minus guess"), "fig-box-blue") + fig.arrow(234, 79, 266, 79) +
    fig.box(270, 60, 110, 38, L("按步长取整", "round to a step"), "fig-box-blue") + fig.arrow(382, 79, 426, 79) +
    fig.box(430, 60, 116, 38, L("约 2.6 比特", "about 2.6 bits"), "fig-box-accent") +
    fig.path("M325 100 V146 H186") + fig.arrow(186, 146, 186, 102) +
    fig.text(258, 164, L("用重建值猜下一个", "guess the next from the rebuilt value"), "fig-small") +
    fig.path("M488 58 V44 H325") + fig.arrow(325, 44, 325, 57) + fig.text(406, 34, L("误差大 → 步长变粗", "big misses → coarser step"), "fig-small fig-accent-text"),
    L("自适应 DPCM 的流程", "The adaptive DPCM loop")),
  caption: [
    "ADPCM 的一般流程。Kodak 的预测公式、步长规则和最后的编码方式，我们没有找到公开资料。",
    "ADPCM in general. We found no public source for Kodak's prediction formula, step rule or final coding stage.",
  ],
  how: [
    ["用已经重建的相邻样本猜当前样本。", "Guess the current sample from neighbors already rebuilt."],
    ["用真实值减去猜测，得到误差。", "Subtract the guess from the true value to get the miss."],
    ["按当前步长把误差取整成少数几个等级之一，发出它的编号。", "Round the miss to one of a few levels at the current step and send its number."],
    ["重建这个样本，再按误差的大小调整步长。解码器做同样的事。", "Rebuild the sample, then adjust the step by the size of the miss. The decoder does the same."],
  ],
  tradeoff: [
    "它快而简单，但有损。景物突然变亮时，步长来不及放大，边缘会短暂模糊。每个样本都依赖前一个，传输中错一个比特，后面会跟着错，所以必须定期重新开始。小波编码可以在任意字节处截断，来精确控制大小，这种逐样本的方法做不到。",
    "It is fast and simple, but lossy. When the scene suddenly brightens the step lags behind, so edges blur briefly. Every sample depends on the one before, so one wrong bit in transmission spoils what follows, and the coder has to restart regularly. A wavelet coder can cut its stream at any byte to hit an exact size; this sample-by-sample method cannot.",
  ],
  legacy: [
    "资料能确认的是：IKONOS 的压缩比为 4.25:1（约合每样本 2.6 比特），QuickBird（2001）和 WorldView-1（2007）用 Kodak 提供的 ADPCM。这几颗卫星后来都归入 DigitalGlobe，即今天的 Vantor（原 Maxar）。WorldView-2 的资料列出每样本 2.4 到 4.3 比特的几档，没写算法名；WorldView-3 和 GeoEye-1 的资料里没有写压缩方法。",
    "What the sources confirm: IKONOS at 4.25 to 1 (about 2.6 bits per sample), and Kodak-supplied ADPCM on QuickBird (2001) and WorldView-1 (2007). These satellites all ended up with DigitalGlobe, today's Vantor (formerly Maxar). For WorldView-2 the source lists settings from 2.4 to 4.3 bits per sample but names no algorithm; for WorldView-3 and GeoEye-1 it states no compression method.",
  ],
  modules: ["prediction", "quantization", "satellite"],
});

defineEntry("dove-jpeg", {
  short: ["Planet Dove：JPEG", "Planet Dove: JPEG"],
  parentNotes: {
    jpeg: [
      "直接使用 JPEG：四个颜色分量各压一份。前面多了两步，先用伽马曲线把 12 比特变成 8 比特，再把绿色分量缩小。",
      "It uses JPEG directly, one file per color component for four components. Two steps come first: a gamma curve turns 12 bits into 8, and the green data are shrunk.",
    ],
  },
  tldr: [
    "Planet 的 Dove 是鞋盒大小的卫星，靠数量每天拍遍全球陆地，所以每颗的星上处理必须便宜。Planet 2015 年 6 月的地面系统说明写明了当时的做法：相机拍 12 比特；用伽马编码变成 8 比特，把更多等级留给暗处；绿色通道做 2×2 降采样；四个颜色分量各自用普通 JPEG 压缩。这几步都用手机和相机里的成熟技术，和航天机构的专用标准走的是两条路。代价是双重损失：先丢亮度等级，再丢细节。这份说明讲的是早期三个颜色的 Dove。后来的八波段 SuperDove 用什么压缩，Planet 没有公开；产品说明只写了影像以 12 比特拍摄、星上最多存 12 比特。",
    "Planet's Doves are shoebox-sized satellites that cover the world's land every day by sheer numbers, so the processing on each one has to be cheap. Planet's ground-systems specification of June 2015 states what they did then. The camera records 12 bits; gamma encoding turns them into 8, keeping more levels for dark areas; the green channel is downsampled 2×2; and each of four color components is compressed with ordinary JPEG. These are the proven tools of phones and cameras, a different path from the space agencies' own standards. The price is a double loss: brightness levels first, then detail. The document covers the early three-color Doves. Planet has not published how the later eight-band SuperDoves compress; its product specification says only that images are taken at 12 bits and stored on board at up to 12.",
  ],
  hook: [
    "早期 Dove 小卫星的做法：伽马曲线把 12 比特变成 8 比特，绿色降采样，四个颜色分量各压一份 JPEG。",
    "How the early Dove satellites did it: a gamma curve turns 12 bits into 8, green is downsampled, and each of four color components becomes its own JPEG.",
  ],
  problem: () => [
    `一颗 Dove 只有 10×10×30 厘米，电力和天线都很小，却要在飞过有阳光的陆地时一直拍。相机每个样本 12 比特，而常见的 JPEG 芯片和软件只收 8 比特。直接丢掉最低的 4 位，亮处看不出差别，暗处的森林和水面却会出现明显的台阶。`,
    `A Dove measures just 10×10×30 cm, with little power and a small antenna, yet it images continuously over sunlit land. Its camera gives 12 bits per sample, while common JPEG chips and software take 8. Simply dropping the lowest 4 bits would hardly show in bright areas, but dark forest and water would break into visible steps.`,
  ],
  idea: () => [
    `<b>先换刻度，再用现成的 JPEG。</b>伽马曲线是一条先陡后缓的曲线：暗处相邻的等级靠得近，亮处离得远。4096 级变成 256 级时，暗处因此保住了细微差别，而亮处本来噪声就大，步长粗一点影响不大。接下来，每个颜色分量当作一张灰度图，用 ${term("dct", "DCT")} 和${term("quantization", "量化")}压缩，也就是普通的 JPEG。`,
    `<b>Change the scale first, then use off-the-shelf JPEG.</b> A gamma curve rises steeply and then flattens, so its levels sit close together in the dark and far apart in the light. Going from 4,096 levels to 256, dark areas keep their fine differences, while bright areas, which are noisier anyway, can stand coarser steps. Each color component is then treated as a grayscale picture and compressed with the ${term("dct", "DCT")} and ${term("quantization", "quantization")}: ordinary JPEG.`,
  ],
  figure: () => {
    const x0 = 40, y0 = 160, w = 170, h = 130;
    let curve = "M" + x0 + " " + y0, ticks = "";
    for (let i = 1; i <= 40; i++) curve += " L" + (x0 + w * i / 40).toFixed(1) + " " + (y0 - h * Math.sqrt(i / 40)).toFixed(1);
    for (let i = 1; i <= 8; i++) {
      const x = x0 + w * (i / 8) ** 2, y = y0 - h * i / 8;
      ticks += fig.line(x.toFixed(1), y0, x.toFixed(1), y.toFixed(1), "fig-dashed");
    }
    return figSvg(600, 200,
      fig.line(x0, y0, x0 + w, y0) + fig.line(x0, y0, x0, y0 - h) + ticks + fig.path(curve) +
      fig.text(x0 + w / 2, 178, L("12 比特：暗 → 亮", "12 bits: dark → light"), "fig-small") + fig.text(x0, 20, L("8 比特等级", "8-bit levels"), "fig-small", "start") +
      fig.arrow(226, 95, 256, 95) +
      [["R", "fig-box-warn"], ["G", "fig-box-accent"], ["G", "fig-box-accent"], ["B", "fig-box-blue"]].map(([t, c], i) =>
        fig.box(262, 22 + i * 38, 40, 30, t, c) + fig.arrow(306, 37 + i * 38, 346, 37 + i * 38) + fig.box(350, 22 + i * 38, 84, 30, "JPEG") + fig.arrow(438, 37 + i * 38, 478, 95)).join("") +
      fig.box(482, 77, 100, 36, L("下传", "downlink"), "fig-box-accent") +
      fig.text(348, 190, L("四个颜色分量，各压一份", "four color components, one JPEG each"), "fig-small fig-muted-text"),
      L("伽马曲线把 12 比特变成 8 比特，然后四个颜色分量各自做 JPEG", "A gamma curve turns 12 bits into 8, then each of four color components gets its own JPEG"));
  },
  caption: [
    "左：伽马曲线示意，虚线是等间隔的 8 比特等级，在暗处更密。右：说明只写了“四个颜色分量”；把它们画成红、两个绿、蓝，是我们根据拜耳滤镜的推测。绿色降采样没有画出。",
    "Left: a sketch of a gamma curve; the dashed lines are evenly spaced 8-bit levels, closer together in the dark. Right: the document says only “four color component images”; drawing them as red, two greens and blue is our reading, based on the camera's Bayer filter. Green downsampling is not drawn.",
  ],
  how: [
    ["相机透过拜耳滤镜拍摄，每个样本 12 比特。", "The camera records 12 bits per sample through a Bayer color filter."],
    ["用伽马曲线把每个样本变成 8 比特。", "A gamma curve turns every sample into 8 bits."],
    ["绿色通道做 2×2 降采样。", "The green channel is downsampled 2×2."],
    ["四个颜色分量各自用 JPEG 压缩，再经 X 波段下传。", "Each of the four color components is compressed with JPEG and sent down by X-band."],
  ],
  tradeoff: [
    "它便宜、现成，但没有利用颜色分量之间的相似，也没有误差上限。JPEG 的 8×8 块会留下痕迹，伽马加取整使亮处的数值变粗，这些都会带进后来的植被指数等计算。说明没有给出 JPEG 的质量设置或压缩比，所以无法说出它损失了多少。",
    "It is cheap and ready-made, but it ignores the likeness between color components and sets no error limit. JPEG's 8×8 blocks leave traces, and gamma plus rounding coarsens bright values, both of which carry into later calculations such as vegetation indices. The document gives no JPEG quality setting or compression ratio, so how much was lost cannot be stated.",
  ],
  legacy: [
    "Planet 的另一个卫星群 SkySat 用的是 JPEG 2000，压缩后存在星上或直接下传。SuperDove 从 2020 年 3 月起供图，有八个波段，星上压缩没有公开。所以用 PlanetScope 数据做研究时，不能假设它是无损的，也不能照搬 2015 年的做法来推断。",
    "Planet's other fleet, SkySat, used JPEG 2000 before storing images on board or sending them down. SuperDove images, available since March 2020, have eight bands, and their on-board compression is not public. So in research with PlanetScope data, do not assume it is lossless, and do not assume the 2015 recipe still applies.",
  ],
  modules: ["dct", "quantization", "jpeg", "satellite"],
});

defineEntry("ccsds-122-1", {
  short: ["CCSDS 122.1 谱间变换", "CCSDS 122.1"],
  parentNotes: {
    "ccsds-122": [
      "先做一次跨波段的变换，再把得到的每个新波段交给 CCSDS 122 的小波编码器，后者基本照旧。",
      "It transforms across the bands first, then hands each new band to CCSDS 122's wavelet coder, which works much as before.",
    ],
    lifting: [
      "跨波段的整数小波就是 5/3 提升小波，只是方向从图像内换到了波段之间。成对旋转（POT）也拆成提升步骤，所以取整后仍能精确还原。",
      "Its integer wavelet across bands is the 5/3 lifting wavelet, turned from the image plane to the band direction. The pairwise rotations (POT) are also split into lifting steps, so they can be undone exactly despite rounding.",
    ],
  },
  tldr: [
    "多光谱相机把同一片地面拍成许多波段，各波段看上去很像。CCSDS 122 把每个波段当成单独的图来压，浪费了这种相似。2017 年 9 月的标准 122.1 在前面加了一步：先在每个像素上把各波段的值重新混合，让大部分信息集中到少数几个新波段，其余的接近零，再把每个新波段交给小波编码器。理论上最好的混合方式叫 KLT（也就是主成分分析），但计算量大。标准提供了几种选择：便宜的整数小波；成对变换 POT，它每次只处理两个波段，以小得多的计算量接近 KLT；以及用户自定的矩阵，可以用来做真正的 KLT。前两种可以精确还原，所以能做无损压缩；自定矩阵不保证无损。",
    "A multispectral camera records the same ground in many bands, and the bands look alike. CCSDS 122 compresses each band as a separate picture and wastes that likeness. The 122.1 standard of September 2017 adds a step in front. At every pixel it remixes the band values so that most of the information gathers in a few new bands and the rest are near zero, then gives each new band to the wavelet coder. The best mix in theory is the KLT, the same thing as principal component analysis, but it takes heavy computation. The standard offers choices: a cheap integer wavelet; the pairwise transform POT, which handles two bands at a time and approaches the KLT at a fraction of the work; and a matrix supplied by the user, which can hold a true KLT. The first two can be undone exactly, so they allow lossless compression; a custom matrix does not guarantee it.",
  ],
  hook: [
    "压缩之前先把相似的波段混合，让信息集中到少数几个新波段，再逐个用小波压缩。",
    "Before compressing, remix the similar bands so the information gathers in a few new ones, then compress each with wavelets.",
  ],
  problem: () => [
    `多光谱和${term("hyperspectral", "高光谱")}图像的波段之间高度相似：同一条田埂在每个波段里都出现一次。CCSDS 122 只看一张图之内，于是同一条田埂要付很多次比特。理论上最好的办法是 KLT：从数据算出一组最合适的混合比例。可是它要统计每一对波段的关系，再求解一个大矩阵，还要把矩阵发给解码器；波段一多，星上就算不动。`,
    `The bands of a multispectral or ${term("hyperspectral", "hyperspectral")} image are very alike: the same field edge appears in every one. CCSDS 122 looks only within one picture, so it pays for that edge many times. The best remedy in theory is the KLT, which works out the ideal mix from the data. But it must measure how every pair of bands is related, solve a large matrix problem, and send the matrix to the decoder. With many bands that is too much to do on board.`,
  ],
  idea: () => [
    `<b>一次只混合两个波段。</b>把两个相似的波段画成散点图，点会落在一条斜线附近。转动坐标轴，让一根轴沿着斜线，几乎所有变化就集中到这根轴上，另一根轴上只剩很小的数，这就是${term("energy-compaction", "能量集中")}。POT 把波段两两配对，各做一次旋转，只把“强”的那个输出传到下一层，再两两配对。N 个波段只要 N−1 次旋转，远少于完整的 KLT，而每次旋转只需告诉解码器几个数。`,
    `<b>Mix only two bands at a time.</b> Plot two similar bands against each other and the points fall near a slanted line. Turn the axes so that one runs along the line, and nearly all the variation lands on it while the other holds only small numbers: ${term("energy-compaction", "energy compaction")}. The POT pairs up the bands, rotates each pair, passes only the “strong” output to the next level, and pairs again. N bands take only N−1 rotations, far fewer steps than a full KLT, and each rotation costs the decoder just a few numbers.`,
  ],
  figure: () => {
    const y = i => 26 + i * 34;
    let out = "";
    for (let i = 0; i < 4; i++) out += fig.box(14, y(i), 74, 26, L("波段 ", "band ") + (i + 1));
    [0, 2].forEach((i, k) => {
      const cy = y(i) + 30;
      out += fig.arrow(90, y(i) + 13, 126, cy - 5) + fig.arrow(90, y(i + 1) + 13, 126, cy + 5) +
        fig.box(130, cy - 15, 66, 30, L("旋转", "rotate"), "fig-box-blue") +
        fig.arrow(198, cy, 246, k ? 101 : 81);
    });
    out += fig.box(250, 76, 66, 30, L("旋转", "rotate"), "fig-box-blue");
    out += fig.arrow(318, 86, 356, 46) + fig.box(360, 22, 92, 34, L("强：大部分", "strong: most"), "fig-box-accent");
    out += fig.arrow(318, 96, 356, 96) + fig.box(360, 80, 92, 34, L("弱：接近 0", "weak: near 0"), "fig-box-muted");
    out += fig.path("M197 66 H214 V176 H356", "fig-dashed") + fig.path("M163 141 V176 H214", "fig-dashed") + fig.box(360, 140, 92, 50, L("弱 × 2", "weak × 2"), "fig-box-muted");
    [39, 97, 165].forEach(v => { out += fig.arrow(454, v, 490, v); });
    out += fig.box(494, 22, 96, 168, L("CCSDS 122", "CCSDS 122"), "fig-box-blue") + fig.text(542, 128, L("逐个压缩", "one by one"), "fig-small");
    return figSvg(604, 212, out, L("四个波段经过三次成对旋转，再逐个用 CCSDS 122 压缩", "Four bands pass through three pairwise rotations, then each output is compressed by CCSDS 122"));
  },
  caption: [
    "POT 处理四个波段：三次旋转，得到一个强输出和三个弱输出（虚线是第一层的两个弱输出）。",
    "The POT on four bands: three rotations give one strong output and three weak ones (the dashed line carries the two weak outputs of the first level).",
  ],
  how: [
    ["把输入的位深向上移，为计算留出精度。", "Shift the input up to leave precision for the arithmetic."],
    ["选一种变换：不变换、5/3 整数小波（固定五层）、POT，或自定的矩阵。", "Choose a transform: none, the 5/3 integer wavelet (always five levels), the POT, or a custom matrix."],
    ["在每个像素上沿波段方向做变换。", "Apply it at every pixel, along the band direction."],
    ["把结果移回编码器支持的位深，每个新波段用 CCSDS 122 压缩。", "Shift back to a depth the coder supports, and compress each new band with CCSDS 122."],
    ["把变换参数作为边信息一起发送，解码器据此逆转。", "Send the transform's parameters as side information so the decoder can reverse it."],
  ],
  tradeoff: [
    "标准自己的评价是：整数小波计算量低，比不变换有明显改善；POT 通常更好，但要更多计算，实现也更复杂。新波段混合了所有原波段，所以想单独看近红外，也得解码好几个。它控制的是整体误差，不像 CCSDS 123 能给每个值设上限。波段少而且差别大时（例如植被上的红光和近红外），能省的就少。",
    "The standard's own verdict: the integer wavelet is cheap and clearly better than no transform; the POT is generally better still, but needs more computation and is harder to build. Every new band mixes all the original ones, so viewing only the near-infrared means decoding several. It controls overall error and, unlike CCSDS 123, cannot cap the error of each value. With few, dissimilar bands, such as red and near-infrared over vegetation, there is less to save.",
  ],
  legacy: [
    "POT 由巴塞罗那自治大学的 Blanes 和 Serra-Sagristà 在 2011 年的论文里提出。在地面上，同样的思路更早就常见：先做主成分分析，再把每个主成分交给 JPEG 2000。它也是学习型方法的参照：如果网络赢不了“主成分分析加小波”，就说明它没有真正学到波段之间的关系。",
    "The POT comes from a 2011 paper by Blanes and Serra-Sagristà of the Universitat Autònoma de Barcelona. On the ground the same idea was common earlier: run principal component analysis, then give each component to JPEG 2000. It is also a yardstick for learned codecs: a network that cannot beat “PCA plus wavelets” has not really learned how the bands relate.",
  ],
  modules: ["wavelet", "satellite"],
});

defineEntry("terracodec", {
  short: ["TerraCodec 多光谱", "TerraCodec"],
  parentNotes: {
    "balle-2017": [
      "最小的版本 TEC-FP 就是 Ballé 2017 的结构：四层卷积，每个潜变量通道一个固定的概率分布。改动在输入：从 3 个颜色变成 12 个波段。",
      "The smallest version, TEC-FP, is Ballé 2017's design: four convolution layers and one fixed probability model per latent channel. What changes is the input, from 3 colors to 12 bands.",
    ],
    "elic-2022": [
      "TEC-ELIC 用 ELIC 的通道分组和空间上下文来预测潜变量；时序版 TEC-TT 也沿用它的编码和解码网络。",
      "TEC-ELIC predicts its latents with ELIC's channel groups and spatial context; the temporal version, TEC-TT, reuses its encoder and decoder networks.",
    ],
  },
  tldr: [
    "普通的学习型编码器用三个颜色、8 比特的照片训练，不适合卫星数据。TerraCodec（IBM 与苏黎世联邦理工，2025）直接用哨兵 2 号的 12 个波段、16 比特数据训练，让一个网络同时看所有波段，自己学出它们的关系。训练前先把每个波段调到同样的尺度，否则数值大的波段会主导误差。它有几个单张图像的版本，还有一个时序版本：同一地点拍过多次时，用前两次的潜变量预测这一次的，地面大多没变，所以要发的更少。论文报告，在同等质量下，文件比传统编码器小 3 到 10 倍。但传统编码器是逐波段压缩的，没有与“先做谱间变换”的方法比较。目前它是研究代码，只适用于哨兵 2 号的地面产品。",
    "Ordinary learned codecs are trained on 8-bit photos with three colors, a poor match for satellite data. TerraCodec (IBM and ETH Zurich, 2025) trains directly on Sentinel-2: 12 bands of 16-bit data, with one network that sees every band at once and learns how they relate. Each band is first put on the same scale, or the bands with large numbers would dominate the error. There are several single-image versions and a temporal one. When a place has been imaged several times, it predicts this date's latents from the previous two, and since the ground has mostly not changed, less needs sending. The paper reports files 3 to 10 times smaller than classical codecs at equal quality. But those codecs compressed each band separately, and no method with a spectral transform is among the reported baselines. For now it is research code, for Sentinel-2 ground products only.",
  ],
  hook: [
    "让一个网络同时看 12 个波段，自己学出波段之间的关系；时序版还用前两次拍摄来预测这一次。",
    "One network sees all 12 bands at once and learns how they relate; a temporal version also predicts each date from the two before.",
  ],
  problem: () => [
    `学习型编码器在照片上已经超过传统标准，但直接拿来压卫星图像有三个障碍：通道数不对（12 个而不是 3 个），位深不对（16 比特而不是 8 比特），而且各波段的数值范围差很多。视频编码器也帮不上多少，因为它们靠运动来预测，而地面基本不动，变的是作物、光照和云。`,
    `Learned codecs already beat the classical standards on photos, but three things block using them on satellite images: the wrong number of channels (12, not 3), the wrong depth (16 bits, not 8), and bands whose values span very different ranges. Video codecs help little either. They predict by motion, but the ground stays put; what changes is crops, light and cloud.`,
  ],
  idea: () => [
    `<b>让第一层网络就读入所有波段。</b>编码网络把 12 个波段的一小片地面一起变成一组${term("latent", "潜变量")}，波段之间重复的内容在这一步就合并了，相当于一个学出来的谱间变换。误差在每个波段都标准化之后再计算，使各波段的份量相同。时序版 TEC-TT 再加一步：每张图仍然单独编码成潜变量，但一个 Transformer 先读前两个日期的潜变量，给出当前潜变量的概率。猜得越准，写成的比特越少，而潜变量本身不变。`,
    `<b>Let the very first layer read every band.</b> The encoder turns a small patch of ground, all 12 bands together, into one set of ${term("latent", "latents")}, so content repeated across bands is merged there, much like a learned spectral transform. Error is measured after every band has been standardized, so that each counts equally. The temporal version, TEC-TT, adds a step. Each image is still encoded into latents on its own, but a Transformer first reads the latents of the two previous dates and gives probabilities for the current ones. The better the guess, the fewer bits are written, while the latents themselves do not change.`,
  ],
  figure: () => {
    let out = "";
    [0, 1, 2].forEach(k => {
      const y = 22 + k * 58, now = k === 2;
      for (let b = 3; b >= 0; b--) out += '<rect class="fig-box ' + (now ? "fig-box-blue" : "fig-box-muted") + '" x="' + (74 + b * 5) + '" y="' + (y + 4 - b * 3) + '" width="38" height="32"/>';
      out += fig.text(64, y + 22, now ? L("现在", "now") : L("前 ", "t−") + (2 - k) + L(" 次", ""), "fig-small", "end") +
        fig.arrow(134, y + 18, 164, y + 18) + fig.box(168, y + 2, 74, 32, L("编码网络", "encoder")) + fig.arrow(244, y + 18, 272, y + 18) +
        fig.box(276, y + 2, 40, 32, "z", now ? "fig-box-accent" : "fig-box-muted");
    });
    out += fig.arrow(318, 40, 366, 62) + fig.arrow(318, 98, 366, 80) + fig.box(370, 52, 96, 38, "Transformer", "fig-box-blue") +
      fig.arrow(418, 92, 418, 134) + fig.text(426, 116, L("z 的概率", "probabilities of z"), "fig-small", "start") +
      fig.arrow(318, 156, 362, 156) + fig.box(366, 138, 108, 36, L("算术编码", "arithmetic coder")) + fig.arrow(476, 156, 500, 156) +
      fig.box(504, 138, 74, 36, L("比特", "bits"), "fig-box-accent") +
      fig.text(92, 194, L("12 个波段", "12 bands"), "fig-small fig-muted-text");
    return figSvg(596, 204, out, L("TEC-TT：用前两个日期的潜变量预测当前潜变量的概率", "TEC-TT: latents of two earlier dates predict the probabilities of the current ones"));
  },
  caption: [
    "时序版 TEC-TT，已简化。单张图像的版本没有上面两行，概率来自固定的分布或 ELIC 式的上下文。",
    "The temporal version, TEC-TT, simplified. The single-image versions drop the top two rows and take their probabilities from fixed distributions or ELIC-style context.",
  ],
  how: [
    ["把 20 米和 60 米的波段放大到 10 米网格，再把每个波段标准化。", "Upsample the 20 m and 60 m bands to the 10 m grid and standardize every band."],
    ["编码网络把 12 个波段一起变成潜变量，宽和高各缩小到 1/16，再取整。", "The encoder turns the 12 bands together into latents at 1/16 of the width and height, then rounds them."],
    ["概率模型给每个潜变量估计概率；时序版会读前两个日期。", "A probability model rates each latent; the temporal version reads the two previous dates."],
    ["算术编码写出比特；解码网络从潜变量还原出 12 个波段。", "Arithmetic coding writes the bits; the decoder rebuilds the 12 bands from the latents."],
  ],
  tradeoff: [
    () => `读结果时要看清比较对象。JPEG 2000、WebP 和 HEVC 都是把每个波段当灰度图单独压的，所以差距里有一部分只是因为网络能看到所有波段。PSNR 上 JPEG 2000 的差距也较小，约 3 倍。时间上的收益另有测量：在一个设置下，看前两个日期比不看少用约 17% 的比特。作者列出的局限是：只适用于哨兵 2 号的地表反射率产品，换传感器要重新训练；时序版要按顺序解码，解某一天之前得先解出前两天。`,
    () => `Read the results with the comparison in mind. JPEG 2000, WebP and HEVC compressed each band separately as a grayscale image, so part of the gap comes simply from the network seeing every band. On PSNR, JPEG 2000 was also closer, about 3 times behind. The gain from time was measured separately: in one setting, reading the two previous dates saved about 17% of the bits. The authors' stated limits: it covers only Sentinel-2 surface reflectance, and another sensor needs retraining. The temporal version also decodes in order, so one date needs the two before it.`,
  ],
  legacy: [
    "它压的是地面产品，不是在星上运行。星上的学习型压缩是另一条线：Alves de Oliveira 等 2021 年把 Ballé 的网络精简到约四分之一的计算量，在模拟的 12 比特 Pléiades 全色图像上明显优于 CCSDS 122，但计算量仍高出至少两个数量级。对时间序列来说，TerraCodec 说明了一件事：不改潜变量、只改进概率，就能去掉各次拍摄之间的重复。",
    "It compresses ground products and does not run on a satellite. Learned compression on board is a separate line: in 2021 Alves de Oliveira and colleagues cut Ballé's network to about a quarter of the computation and clearly beat CCSDS 122 on simulated 12-bit Pléiades panchromatic images, though still at least two orders of magnitude more work. For time series, TerraCodec makes one point clear: repetition between dates can be removed by improving the probabilities alone, without changing the latents.",
  ],
  modules: ["learned", "entropy", "arithmetic", "satellite"],
});
