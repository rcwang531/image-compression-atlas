"use strict";

/*
 * CCSDS 122 (the wavelet standard for spacecraft images), and how radar and lidar
 * missions cut their raw data before it reaches the ground: BAQ, Sentinel-1's FDBAQ,
 * NISAR's block floating point, SWOT's on-board interferograms, and on-board signal selection on ICESat-2 and GEDI.
 * Facts checked against the standards, mission documents and papers in December 2026.
 */

// Who flies which on-board image codec. Shown on the CCSDS 122 page.
const onboardCodecsSection = {
  id: "who-flies-what",
  title: ["谁在用 CCSDS 122？星上只有 CCSDS 吗？", "Who uses CCSDS 122, and is CCSDS the only choice on board?"],
  body: () => {
    const a = (url, text) => '<a class="text-link" href="' + url + '" target="_blank" rel="noopener">' + text + "</a>";
    const rows = en => [
      [a("https://arxiv.org/pdf/1903.11061", en ? "Solar Orbiter · PHI (2020)" : "太阳轨道器 · PHI（2020）"), "CCSDS 122", en ? "lossy, about 3–4 : 1, on an FPGA" : "有损，约 3–4 : 1，FPGA 实现"],
      [a("https://elib.dlr.de/226174/1/s11214-025-01158-6.pdf", en ? "JUICE · JANUS camera (2023)" : "JUICE · JANUS 相机（2023）"), "CCSDS 122", en ? "lossless (1.5–2.5 : 1) up to 32 : 1, on a rad-hard FPGA" : "无损（1.5–2.5 : 1）到 32 : 1，抗辐射 FPGA"],
      [a("https://sentiwiki.copernicus.eu/__attachments/a_0455de9e335377a49716b1835b3fd49fcdd3a2e130fb33b12ac09d605653aeef/S2-PDGS-MPC-ATBD-L1%20-%20Sentinel-2%20Level%201%20Algorithm%20Theoretical%20Bases%20Document%202023%20-%201.1.pdf", en ? "Sentinel-2 · MSI (2015)" : "哨兵 2 号 · MSI（2015）"), en ? "WICOM wavelet, “close to JPEG 2000”" : "WICOM 小波，“接近 JPEG 2000”", en ? "lossy, about 2.9 : 1 overall (1.3 Gbit/s to 450 Mbit/s), tuned per band" : "有损，总体约 2.9 : 1（1.3 Gbit/s 压到 450 Mbit/s），每个波段单独调"],
      [a("https://isprs-archives.copernicus.org/articles/XXXIX-B1/555/2012/isprsarchives-XXXIX-B1-555-2012.pdf", en ? "Pléiades-HR (2011)" : "Pléiades-HR（2011）"), en ? "3-level 9/7 wavelet + bit-plane coder" : "三层 9/7 小波 + 位平面编码", en ? "lossy, 2.86 (multispectral) and 3.33 (panchromatic) bits per 12-bit pixel" : "有损，每个 12 比特像素：多光谱 2.86、全色 3.33 比特"],
      [a("https://ntrs.nasa.gov/api/citations/20250008078/downloads/LandIS_compression_final.pdf", en ? "Landsat 8 / 9 · OLI" : "Landsat 8 / 9 · OLI"), '<a class="text-link" href="' + methodLink("rice") + '">CCSDS 121</a>', en ? "lossless, about 1.5 : 1" : "无损，约 1.5 : 1"],
      [a("https://ntrs.nasa.gov/api/citations/20180006784/downloads/20180006784.pdf", en ? "ECOSTRESS (2018), EMIT (2022)" : "ECOSTRESS（2018）、EMIT（2022）"), '<a class="text-link" href="' + methodLink("ccsds-123") + '">' + (en ? "FLEX, the basis of CCSDS 123 Issue 2" : "FLEX，CCSDS 123 第二版的原型") + "</a>", en ? "lossless (ECOSTRESS 2.3 : 1)" : "无损（ECOSTRESS 2.3 : 1）"],
      [a("https://pmc.ncbi.nlm.nih.gov/articles/PMC7686239/", en ? "Mars rovers" : "火星车"), '<a class="text-link" href="' + methodLink("icer") + '">ICER</a>, LOCO, JPEG', en ? "both" : "两者都有"],
      [a("https://hirise.lpl.arizona.edu/pdf/HiRISE_EDR_SIS.pdf", en ? "MRO · HiRISE (2005)" : "MRO · HiRISE（2005）"), en ? "14 → 8-bit lookup table, then FELICS" : "14 → 8 比特查表，再用 FELICS", en ? "table lossy, FELICS lossless (about 1.7–2 : 1)" : "查表有损，FELICS 无损（约 1.7–2 : 1）"],
      [a("https://pds-rings.seti.org/cassini/iss/COISS_0011_DOCUMENT/report/iss/5.0/5.5/5.5.1_lossy_com.pdf", en ? "Cassini · ISS (1997)" : "卡西尼 · ISS（1997）"), en ? "hardware DCT (JPEG-like), or Huffman lossless" : "硬件 DCT（类似 JPEG），或 Huffman 无损", en ? "both" : "两者都有"],
    ];
    const head = en => en ? ["Mission", "Codec", "Mode"] : ["任务", "编解码器", "方式"];
    return [
      `<p>CCSDS 122 真正上天的例子不多，确认过的有太阳轨道器的偏振与日震成像仪（PHI）和 JUICE 木星探测器的 JANUS 相机，彗星拦截器（约 2029 年）也计划使用。CCSDS 只是标准之一：许多任务用机构或承包商自己做的压缩器，其中高分辨率对地观测卫星大多用“小波 + 按位平面编码”，和 122 是同一个思路。</p>
        ${table(head(0), rows(0))}
        <p>常有人以为哨兵 2 号用的是 CCSDS 122，其实不是：它用的是 WICOM 小波模块，ESA 说它“接近 JPEG 2000”。Pléiades 用的也是三层 9/7 小波加位平面编码，但它是否就是 CCSDS 122，我们查到的资料说法不一，所以没有把它算作确认的用户。所以 122 作为标准用得不多，但它代表的方法（星上小波加位平面编码）是光学卫星的主流。多光谱和高光谱方向则越来越统一到 CCSDS 123。</p>`,
      `<p>Few missions have flown CCSDS 122 itself. Confirmed users are the Polarimetric and Helioseismic Imager (PHI) on Solar Orbiter and the JANUS camera on ESA's JUICE mission to Jupiter, and Comet Interceptor (around 2029) plans to use it. CCSDS is only one source of codecs: many missions use compressors built by their agency or contractor, and high-resolution Earth-observation satellites mostly use “wavelets plus bit-plane coding”, the same design as 122.</p>
        ${table(head(1), rows(1))}
        <p>Sentinel-2 is often said to use CCSDS 122, but it does not: it uses the WICOM wavelet module, which ESA calls “close to JPEG 2000”. Pléiades also uses a three-level 9/7 wavelet with bit-plane coding, but the sources we found disagree on whether it is CCSDS 122 itself, so we do not count it as a confirmed user. So 122 as a standard is used by only a few missions, but its method, on-board wavelets plus bit-plane coding, is the mainstream for optical satellites. For multispectral and hyperspectral imagers, missions are increasingly converging on CCSDS 123.</p>`,
    ];
  },
};

defineEntry("ccsds-122", {
  short: ["CCSDS 122", "CCSDS 122"],
  parentNotes: {
    ezw: [
      "按位平面发送小波系数、最重要的位先发，以及按“父子孙”树组织系数，都来自 EZW 和 SPIHT 这一路零树编码。",
      "Sending wavelet coefficients bit-plane by bit-plane, most significant first, and grouping them as parent, children and grandchildren come from the zerotree line of EZW and SPIHT.",
    ],
    lifting: [
      "无损模式用的整数 9/7 小波是一种只用整数、能精确撤销的近似，靠的就是 lifting 的思路。",
      "The lossless mode uses an integer 9/7 wavelet, an approximation that uses only whole numbers and undoes exactly, which is what lifting makes possible.",
    ],
    "jpeg-2000": [
      "用的是和 JPEG 2000 有损模式同一种 9/7 小波，但砍掉了 JPEG 2000 大部分选项和复杂的 EBCOT 编码，换来能装进低功耗星上硬件的简单编码器。",
      "It uses the same 9/7 wavelet as JPEG 2000's lossy mode, but drops most of JPEG 2000's options and its elaborate EBCOT coder, for a simple coder that fits low-power on-board hardware.",
    ],
  },
  tldr: [
    "CCSDS 122 是航天机构为单波段图像定的星上压缩标准，2005 年发布，2017 年出第二版。它先用三层 9/7 小波把图拆成一张小的模糊图和几层细节，再把系数按 64 个一组、按位平面发送，最重要的位先发，所以码流在任何地方都能截断。图被分成互不依赖的段，每段可以设一个字节上限或质量上限；用整数小波时可以完全无损。它比 JPEG 2000 简单得多，适合抗辐射的 FPGA。真正用上它的任务不多，太阳轨道器和 JUICE 的相机是两个例子；哨兵 2 号和 Pléiades 用的是思路相近的小波压缩器。",
    "CCSDS 122 is the space agencies' standard for compressing single-band images on board, published in 2005 with a second issue in 2017. A three-level 9/7 wavelet first splits the image into a small blurry copy plus layers of detail. The coefficients are then sent in groups of 64, bit-plane by bit-plane, most significant first, so the stream can be cut anywhere. The image is split into independent segments, each with its own byte limit or quality limit, and with the integer wavelet it can be exactly lossless. It is far simpler than JPEG 2000, which suits radiation-hardened FPGAs. Few missions fly the standard itself; Solar Orbiter and JUICE's camera are two. Sentinel-2 and Pléiades use wavelet compressors built on a similar idea.",
  ],
  hook: [
    "为星上硬件简化的小波压缩：三层 9/7 小波，再按位平面发送，每段可以单独设大小上限。",
    "Wavelet compression slimmed down for spacecraft hardware: three levels of 9/7 wavelets, then bit-plane coding, with a size limit for each segment.",
  ],
  problem: [
    "2000 年前后，JPEG 2000 已经证明“小波 + 按位平面编码”在中等压缩比下画质很好，但它选项太多、编码器太复杂，很难做进功耗只有几瓦、还要抗辐射的星上芯片。推扫式相机一行一行地出图，星上也没有内存存下整幅图。各机构各做各的压缩器，地面站之间又难以互通。",
    "Around 2000, JPEG 2000 had shown that wavelets plus bit-plane coding give good pictures at moderate compression, but it had too many options and too complex a coder to fit into on-board chips that run on a few watts and must survive radiation. Push-broom cameras deliver an image line by line, and there is no memory on board to hold a whole frame. Each agency built its own compressor, and ground stations could not easily share them.",
  ],
  idea: () => [
    `CCSDS 把“小波 + 位平面”缩减到最少的部件。先用三层二维 9/7 ${term("wavelet", "小波")}：浮点版有损效果更好，整数版可以完全无损。然后把系数按 64 个一组：1 个最粗一层的直流系数，加上三族“父 1 个、子 4 个、孙 16 个”的细节系数，它们对应原图里同一块地方。编码器一层层地发这些系数的位平面，最重要的先发：大多数细节系数很小，前几个位平面里它们都是 0，整族一句话就能说完。若干组组成一个<b>段</b>，每段单独编码，到了字节上限或质量上限就停，所以码率可以精确控制，传输错误也只坏到段尾。它可以按条带输入，不需要整幅图的缓存。`,
    `CCSDS cut wavelets plus bit planes down to the fewest parts. First, a three-level two-dimensional 9/7 ${term("wavelet")}: the floating-point version is better for lossy coding, the integer version can be exactly lossless. The coefficients are then grouped 64 at a time: one DC coefficient from the coarsest level, plus three families of detail coefficients, one parent, four children and sixteen grandchildren, all covering the same patch of the image. The coder sends their bit planes, most significant first. Most detail coefficients are small, so in the first planes they are all zero and a whole family can be dismissed in a few bits. Groups are gathered into <b>segments</b>, each coded on its own and stopped at a byte limit or a quality limit, so the rate is exactly controlled and a transmission error spoils only the rest of its segment. Input can arrive as a strip, without a buffer for the whole image.`,
  ],
  figure: () => {
    const x0 = 24, y0 = 40, s = 144;
    // Three-level wavelet layout: each level halves the low-pass corner.
    let pyramid = '<rect class="fig-box" x="' + x0 + '" y="' + y0 + '" width="' + s + '" height="' + s + '" rx="2"/>';
    let size = s;
    for (let level = 0; level < 3; level++) {
      size /= 2;
      pyramid += fig.line(x0 + size, y0, x0 + size, y0 + size * 2) + fig.line(x0, y0 + size, x0 + size * 2, y0 + size);
    }
    pyramid += '<rect class="fig-box fig-box-accent" x="' + x0 + '" y="' + y0 + '" width="' + size + '" height="' + size + '" rx="1"/>' +
      fig.text(x0 + s / 2, y0 + s + 18, L("三层 9/7 小波", "three-level 9/7 wavelet"), "fig-small");
    // One block: 1 DC + parent, 4 children, 16 grandchildren (one of three families shown).
    const bx = 214;
    const block = fig.box(bx, y0, 40, 26, "DC", "fig-box-accent") +
      fig.box(bx, y0 + 46, 40, 26, L("父", "1"), "fig-box-blue") +
      [0, 1, 2, 3].map(i => fig.box(bx + 56 + i * 24, y0 + 46, 20, 26, "", "fig-box-blue")).join("") +
      fig.text(bx + 56 + 46, y0 + 40, L("子 ×4", "children ×4"), "fig-small") +
      Array.from({ length: 16 }, (_, i) => '<rect class="fig-box fig-box-muted" x="' + (bx + i * 12) + '" y="' + (y0 + 100) + '" width="10" height="20" rx="1"/>').join("") +
      fig.text(bx + 96, y0 + 136, L("孙 ×16", "grandchildren ×16"), "fig-small") +
      fig.text(bx + 96, y0 + 152, L("（一组 64 个系数含三族）", "(a block of 64 holds three families)"), "fig-small fig-muted-text") +
      fig.text(bx + 20, y0 + 92, L("同一块地方", "same patch"), "fig-small fig-muted-text", "start");
    // Segment with a byte limit.
    const sx = 462;
    const planes = [L("位平面 1", "plane 1"), L("位平面 2", "plane 2"), L("位平面 3", "plane 3"), L("……", "…")];
    const seg = planes.map((p, i) => fig.box(sx, y0 + i * 30, 120, 24, p, i === 0 ? "fig-box-accent" : i === 3 ? "fig-box-muted" : "")).join("") +
      fig.line(sx - 8, y0 + 81, sx + 128, y0 + 81, "fig-dash") +
      fig.text(sx + 60, y0 + 140, L("到字节或质量上限就停", "stop at the byte or quality limit"), "fig-small fig-accent-text");
    return figSvg(610, 214,
      fig.text(x0, 22, L("① 变换", "① transform"), "fig-small fig-strong", "start") + pyramid +
      fig.text(bx, 22, L("② 按 64 个一组", "② blocks of 64"), "fig-small fig-strong", "start") + block +
      fig.text(sx, 22, L("③ 每段按位平面", "③ bit planes per segment"), "fig-small fig-strong", "start") + seg,
      L("CCSDS 122：小波、64 个一组的系数、按位平面截断", "CCSDS 122: wavelet, blocks of 64 coefficients, bit planes cut at a limit"));
  },
  caption: [
    "左：三层小波后，左上角（绿色）是最粗的小图，其余是各层细节。中：一组 64 个系数，由 1 个直流系数和三族父、子、孙组成，都对应原图同一块地方。右：每段的位平面重要的先发，到了上限就截断。",
    "Left: after three wavelet levels, the top-left corner (green) is the coarsest small picture and the rest are layers of detail. Middle: a block of 64 coefficients, one DC plus three families of parent, children and grandchildren, all from the same patch. Right: each segment sends its most important bit planes first and is cut at its limit.",
  ],
  how: [
    ["用三层二维 9/7 小波变换图像；要无损就用整数版。", "Transform the image with a three-level 2-D 9/7 wavelet; use the integer version for lossless."],
    ["把系数分成 64 个一组：1 个直流系数加三族父、子、孙。", "Group the coefficients 64 at a time: one DC coefficient plus three families of parent, children and grandchildren."],
    ["若干组组成一段；每段从最重要的位平面开始编码。", "Gather blocks into segments; code each segment from its most significant bit plane down."],
    ["每段到了字节上限或质量上限就停，码流可以随时截断。", "Stop each segment at its byte limit or quality limit; the stream can be cut at any point."],
  ],
  tradeoff: [
    "简单是有代价的：同样的码率下，它的画质略低于完整的 JPEG 2000，而且只有很少的选项。一个比特出错会损坏这一段剩下的部分，所以段不能太长。它处理的是单波段图像；多波段要先做 2017 年配套标准 122.1 里的谱间变换，或者干脆改用 CCSDS 123。",
    "Simplicity has a price: at the same rate its pictures are slightly worse than full JPEG 2000, and it has very few options. One bit error spoils the rest of its segment, so segments cannot be too long. It handles single-band images; several bands need the spectral transform of its 2017 companion standard, 122.1, first, or CCSDS 123 instead.",
  ],
  legacy: [
    "现行版本是 2017 年的 122.0-B-2，它支持更高的位深，并配套了多光谱谱间变换标准 122.1；2024 年只做了编辑性修订。ESA 资助了实现它的专用芯片，太阳轨道器 PHI 和 JUICE JANUS 在用，彗星拦截器计划使用。",
    "The current issue is 122.0-B-2 from 2017, which supports higher bit depths and comes with 122.1, a spectral transform for multispectral data; a 2024 revision was editorial only. ESA funded a dedicated chip for it, Solar Orbiter's PHI and JUICE's JANUS fly it, and Comet Interceptor plans to.",
  ],
  modules: ["wavelet", "satellite"],
  deep: [onboardCodecsSection, ccsdsSection],
});

/* ---------- Radar: why raw SAR data is quantized, not predicted ---------- */

const sarWhySection = {
  id: "why-sar",
  title: ["为什么雷达原始数据不能像照片那样压缩？", "Why can't raw radar data be compressed like a photo?"],
  body: () => [
    `<p>${term("sar", "合成孔径雷达")}卫星记录的不是图像，而是回波：每个时刻收到的电压，是地面上成千上万个散射点的回声叠在一起。叠加的结果像随机噪声，相邻样本之间几乎没有可预测的规律，所以 PNG 或 CCSDS 123 那样的预测、JPEG 那样的变换都派不上用场。图像要到地面上“聚焦”处理之后才出现，而聚焦需要卫星飞过几公里所收集的全部回波，星上做不了。</p>
      <p>能利用的只有一点：回波的<b>强弱</b>变化得很慢。一小段时间里，样本大致服从同一个钟形分布，只是不同地方的宽度不同（海面暗、城市亮）。所以办法是按块估计这个宽度，把样本按它缩放，再用为钟形分布设计的少数几个量化级。这就是 BAQ 一家的共同思路。</p>`,
    `<p>A ${term("sar", "synthetic aperture radar")} satellite does not record a picture but echoes: each instant's voltage is the sum of echoes from thousands of scatterers on the ground. The sum looks like random noise, and neighbouring samples have almost nothing predictable between them, so the prediction of PNG or CCSDS 123 and the transforms of JPEG are of no use. The image appears only after “focusing” on the ground, which needs all the echoes gathered while the satellite flies several kilometres, far too much to do on board.</p>
      <p>One thing can be used: the <b>strength</b> of the echoes changes slowly. Over a short stretch, the samples follow roughly the same bell-shaped distribution, only wider in some places than others (dark sea, bright cities). So the method is to estimate that width block by block, scale the samples by it, and quantize them with a few levels designed for a bell curve. That is the idea shared by the whole BAQ family.</p>`,
  ],
};

defineEntry("baq", {
  short: ["BAQ 块自适应量化", "BAQ"],
  tldr: [
    "合成孔径雷达的原始回波看起来像噪声：相邻样本无法互相预测，图像要到地面聚焦之后才出现。但回波的强弱变化很慢，所以 JPL 为 1989 年发射的麦哲伦号金星雷达设计了块自适应量化（BAQ）：把回波分成小块，估计每块的强度，把样本按它缩放，再只用几个比特量化，并把每块的强度另外发下去。地面先按强度还原，再聚焦成图。这是有损的，但损失像一点额外的噪声，对聚焦后的图像影响很小。之后许多雷达卫星沿用了它，例如 Envisat 和 TerraSAR-X，常见设置是每个样本 2 到 4 比特。",
    "Raw echoes from a synthetic aperture radar look like noise: neighbouring samples cannot predict each other, and the image appears only after focusing on the ground. But the strength of the echoes changes slowly, so JPL designed block adaptive quantization (BAQ) for Magellan, the Venus radar launched in 1989. Cut the echoes into small blocks, estimate each block's strength, scale the samples by it, quantize them with only a few bits, and send each block's strength alongside. On the ground the samples are scaled back and then focused. It is lossy, but the loss behaves like a little extra noise and hardly affects the focused image. Many later radar satellites have used it, Envisat and TerraSAR-X among them, typically at 2 to 4 bits per sample.",
  ],
  hook: [
    "雷达回波像噪声，无法预测；但强弱变化很慢。按块估计强度、缩放后再用几个比特量化。",
    "Radar echoes look like noise and cannot be predicted, but their strength changes slowly. Estimate it block by block, scale, then quantize with a few bits.",
  ],
  problem: [
    "麦哲伦号要在绕金星的每一圈里拍下一条长长的雷达图像带，再趁地球可见时发回。它的模数转换器每个样本给出 8 比特，数据率远超链路能承受的量。照片那样的压缩在这里没用：原始回波像噪声，几乎没有可以预测的冗余。可是简单地丢掉低位也不行：回波强弱随地形变化很大，固定的量化要么在暗处只剩 0，要么在亮处饱和。",
    "Magellan had to record a long strip of radar image on each orbit of Venus and send it home while Earth was in view. Its converter produced 8 bits per sample, far more than the link could carry. Photo-style compression was useless: raw echoes look like noise, with almost no redundancy to predict. Simply dropping low bits did not work either: echo strength varies strongly with the terrain, so a fixed quantizer either rounds dark areas to zero or saturates on bright ones.",
  ],
  idea: () => [
    `Kwok 和 Johnson 抓住了一点：一小块回波里的样本，大致服从同一个钟形（高斯）分布，变的只是它的宽度，也就是强度。所以对每一块，先估计它的强度，把样本除以它，于是每块都变成“标准宽度”；然后用一个为标准钟形分布预先设计好的${term("quantization", "量化器")}，只用几个比特表示每个样本。每块的强度用几个比特单独发送。地面先查表还原近似值，乘回强度，再做聚焦。${term("step-size", "量化级")}的位置是按钟形分布优化的：靠近 0 的样本最多，级就密一些。`,
    `Kwok and Johnson used one observation: within a short block, the samples follow roughly the same bell-shaped (Gaussian) distribution, and only its width, the strength, changes. So for each block, estimate the strength and divide the samples by it, which gives every block a “standard width”; then a ${term("quantization", "quantizer")} designed in advance for the standard bell curve represents each sample with a few bits. The block's strength is sent separately in a few bits. On the ground, a table turns codes back into approximate values, they are multiplied by the strength, and focusing follows. The ${term("step-size", "levels")} are placed for a bell curve: values near zero are the most common, so the levels are closer together there.`,
  ],
  figure: () => {
    // Two blocks of echoes, weak and strong, each with quantizer levels scaled to its strength.
    const y0 = 110, w = 230;
    const echo = (x, amp, seed) => {
      let d = "M" + x + " " + y0;
      for (let i = 1; i <= 46; i++) {
        const v = Math.sin(i * 1.7 + seed) * 0.6 + Math.sin(i * 3.1 + seed * 2) * 0.4;
        d += " L" + (x + i * 5) + " " + (y0 - v * amp).toFixed(1);
      }
      return fig.path(d, "fig-accent-line");
    };
    const levels = (x, amp) => [-1, -0.45, 0.45, 1].map(f => fig.line(x - 4, y0 - f * amp, x + w, y0 - f * amp, "fig-dash")).join("");
    return figSvg(560, 214,
      fig.text(30, 24, L("弱回波的一块（海面）", "a weak block (sea)"), "fig-small fig-strong", "start") +
      levels(30, 26) + echo(30, 24, 0.3) +
      fig.text(30 + w / 2, 196, L("强度 σ 小 → 量化级挤在一起", "small strength σ → levels close together"), "fig-small") +
      fig.text(300, 24, L("强回波的一块（城市）", "a strong block (city)"), "fig-small fig-strong", "start") +
      levels(300, 74) + echo(300, 70, 1.9) +
      fig.text(300 + w / 2, 196, L("强度 σ 大 → 同样 2 比特，量化级拉开", "large σ → the same 2 bits, levels spread out"), "fig-small"),
      L("BAQ：每块按自己的强度缩放量化级", "BAQ: each block scales its quantizer levels to its own strength"));
  },
  caption: [
    "两块回波都用 2 比特（4 个量化级，虚线）表示，但级的间距按每块的强度缩放：弱回波的块级很密，强回波的块级很疏。每块的强度另外发下去，地面用它还原。",
    "Both blocks are represented with 2 bits (4 quantizer levels, dashed), but the spacing of the levels is scaled to each block's strength: dense for the weak block, wide for the strong one. Each block's strength is sent separately so the ground can scale back.",
  ],
  how: [
    ["把回波样本（实部和虚部）分成小块，例如每块 128 个。", "Cut the echo samples (real and imaginary parts) into small blocks, for example 128 each."],
    ["估计每块的强度（标准差），用几个比特发出去。", "Estimate each block's strength (standard deviation) and send it in a few bits."],
    ["把样本除以强度，用为钟形分布设计的 2–4 比特量化器量化。", "Divide the samples by the strength and quantize them with a 2–4-bit quantizer designed for a bell curve."],
    ["地面查表、乘回强度，再把回波聚焦成图像。", "On the ground, look up the codes, multiply by the strength, and focus the echoes into an image."],
  ],
  tradeoff: [
    "它是有损的，误差表现为额外的噪声，降低图像的信噪比；比特越少噪声越大。每个样本的比特数是固定的，所以不管这块是平静的海面还是复杂的城市，花的比特都一样，这就是后来可变码率方法要改进的地方。回波极强时还可能饱和。",
    "It is lossy, and its error behaves as extra noise that lowers the image's signal-to-noise ratio; fewer bits mean more noise. The bits per sample are fixed, so a calm sea and a complex city cost the same, which is what later variable-rate methods set out to fix. Very strong echoes can also saturate.",
  ],
  legacy: [
    "BAQ 成了雷达卫星的标准做法。Envisat 的 ASAR（2002）用它的灵活版 FBAQ，成像模式每个样本 4 比特；TerraSAR-X 和 TanDEM-X 以 128 个样本为一块，可选 8 比特压到 2、3、4 或 6 比特；哨兵 1 号的噪声测量脉冲仍用固定的 5 比特 BAQ。之后的 FDBAQ 和块浮点量化都是它的变体。",
    "BAQ became standard practice for radar satellites. Envisat's ASAR (2002) used its flexible form, FBAQ, at 4 bits per sample in image mode; TerraSAR-X and TanDEM-X use 128-sample blocks and can cut 8 bits to 2, 3, 4 or 6; Sentinel-1 still uses fixed 5-bit BAQ for its noise measurements. FDBAQ and block floating point quantization that followed are both variants of it.",
  ],
  modules: ["quantization", "satellite"],
  deep: [sarWhySection],
});

defineEntry("fdbaq", {
  short: ["哨兵 1 号 FDBAQ", "Sentinel-1 FDBAQ"],
  parentNotes: {
    baq: [
      "仍然按块估计强度、缩放、量化，块的大小也一样是 128 个样本；不同的是每块的比特数不再固定，而是按信号比噪声强多少来选。",
      "It still estimates each block's strength, scales and quantizes, with the same 128-sample blocks; the difference is that the bits per block are no longer fixed but chosen by how far the signal stands above the noise.",
    ],
    huffman: [
      "量化后的幅度用 Huffman 码写出：最常见的小幅度用最短的码，所以平均比特数低于每个样本的固定位数。",
      "The quantized magnitudes are written with Huffman codes: the most common small magnitudes get the shortest codes, so the average drops below the fixed bits per sample.",
    ],
  },
  tldr: [
    "哨兵 1 号雷达卫星从 2014 年起用 FDBAQ 压缩原始回波。它沿用 BAQ 的做法，每 128 个样本一块，按强度缩放后量化，但每块的比特数可变：卫星估计这块信号比热噪声强多少，信号越强，就从五个量化器里选越精细的一个（每个幅度 4 到 16 级），弱到接近噪声的块花的比特最少。量化后的幅度再用 Huffman 码写出。实测每个样本平均约 2.5 到 4.2 比特，原始是 10 比特；数据率和固定 3 比特 BAQ 相当，辐射质量却明显更好。ESA 把它称为有损压缩，并在 2026 年公开了一批关闭 FDBAQ 采集的数据，供研究比较。",
    "Since 2014 the Sentinel-1 radar satellites have compressed their raw echoes with FDBAQ. It keeps BAQ's approach, 128-sample blocks scaled by their strength and then quantized, but the bits per block vary: the satellite estimates how far each block's signal stands above the thermal noise, and the stronger it is, the finer the quantizer it picks from five (4 to 16 levels per magnitude), while blocks barely above the noise spend the fewest bits. The quantized magnitudes are then Huffman coded. In practice it averages about 2.5 to 4.2 bits per sample, down from 10: a data rate similar to fixed 3-bit BAQ, with clearly better radiometric quality. ESA calls it lossy, and in 2026 it released a set of data taken with FDBAQ switched off, for comparison.",
  ],
  hook: [
    "BAQ 加上可变码率：信号比噪声强的块用更精细的量化，再用 Huffman 码写出，平均每个样本约 3 比特。",
    "BAQ with a variable rate: blocks well above the noise get a finer quantizer, then Huffman codes, averaging about 3 bits per sample.",
  ],
  problem: [
    "固定比特数的 BAQ 在每块上花同样多的比特。可是很多块里，回波只比接收机自己的热噪声强一点，例如平静的海面或雷达阴影：在这里花很多比特，只是把噪声记得更准。另一方面，亮的地物又需要更多比特才能保住细节。哨兵 1 号每天要覆盖全球陆地和海冰，链路和存储都很紧，需要把比特花在有用的地方。",
    "Fixed-rate BAQ spends the same bits on every block. Yet in many blocks the echo is barely stronger than the receiver's own thermal noise, as over calm sea or in radar shadow, and spending many bits there only records the noise more precisely. Bright targets, meanwhile, need more bits to keep their detail. Sentinel-1 covers the world's land and sea ice continuously, with tight link and memory budgets, so the bits had to go where they matter.",
  ],
  idea: () => [
    `每块 128 个样本，先像 BAQ 一样估计强度、缩放；然后估计这块的<b>信号比热噪声</b>强多少，按一张阈值表从五个量化器里选一个：最粗的每个幅度只有 4 级，最细的有 16 级，并把选择（码率码，0–4）随块发下去。符号位单独写，幅度用为每个量化器准备的 ${term("huffman-code", "Huffman 码")}写出，所以每块的长度不可预知。这样，接近噪声的块花的比特很少，亮的块花得多，整体平均约 3 比特：数据率和固定 3 比特 BAQ 相当，辐射质量却明显更好。`,
    `Each block of 128 samples is first scaled by its strength, as in BAQ. Then the coder estimates how far the block's <b>signal stands above the thermal noise</b> and, using a table of thresholds, picks one of five quantizers: the coarsest has 4 levels per magnitude, the finest 16, and the choice (a bit-rate code, 0–4) travels with the block. The sign is written separately and the magnitude with a ${term("huffman-code", "Huffman code")} prepared for each quantizer, so a block's length cannot be known in advance. Blocks near the noise thus cost few bits and bright blocks more, for an average of about 3 bits: a data rate similar to fixed 3-bit BAQ, with clearly better radiometric quality.`,
  ],
  figure: () => {
    // A strip of blocks shaded by signal-to-noise, each labelled with the quantizer it picks.
    const snr = [0.15, 0.3, 0.9, 0.7, 0.45, 0.2, 0.95, 0.6, 0.35, 0.1];
    const levels = [4, 5, 7, 10, 16];
    const pickLevel = v => levels[Math.min(4, Math.floor(v * 5))];
    const x0 = 30, bw = 50, y0 = 50;
    const barH = v => 8 + Math.log2(pickLevel(v)) * 10;
    const blocks = snr.map((v, i) => {
      const shade = Math.round(250 - v * 190);
      return '<rect x="' + (x0 + i * bw) + '" y="' + y0 + '" width="' + (bw - 4) + '" height="54" rx="3" fill="rgb(' + shade + "," + shade + "," + shade + ')" stroke="#9aa8a0"/>' +
        fig.text(x0 + i * bw + (bw - 4) / 2, y0 + 78, pickLevel(v), "fig-small fig-strong") +
        '<rect class="fig-box fig-box-accent" x="' + (x0 + i * bw + 8) + '" y="' + (y0 + 140 - barH(v)).toFixed(0) + '" width="' + (bw - 20) + '" height="' + barH(v).toFixed(0) + '" rx="2"/>';
    }).join("");
    return figSvg(560, 214,
      fig.text(x0, 30, L("每块的信号比噪声（越亮越强）", "each block's signal above noise (brighter = stronger)"), "fig-small fig-strong", "start") + blocks +
      fig.text(x0 - 6, y0 + 82, L("级", "levels"), "fig-small fig-muted-text", "end") +
      fig.text(x0 - 6, y0 + 124, L("比特", "bits"), "fig-small fig-muted-text", "end"),
      L("FDBAQ：按信号比噪声为每块选量化器", "FDBAQ: picking a quantizer for each block by signal above noise"));
  },
  caption: [
    "每个方块是 128 个样本的一块，越亮表示信号比热噪声强得越多。每块据此从 4、5、7、10、16 级的五个量化器里选一个；绿色柱表示它花的比特。再加上 Huffman 码，平均每个样本约 3 比特。",
    "Each square is a block of 128 samples; brighter means the signal stands further above the thermal noise. Each block picks one of five quantizers with 4, 5, 7, 10 or 16 levels accordingly; the green bars show the bits it spends. With Huffman coding on top, the average is about 3 bits per sample.",
  ],
  how: [
    ["把 10 比特的回波样本分成每块 128 个，估计强度并缩放。", "Cut the 10-bit echo samples into blocks of 128, estimate the strength and scale."],
    ["估计这块信号比热噪声强多少，查表选出五个量化器之一。", "Estimate how far the signal stands above the thermal noise and pick one of five quantizers from a table."],
    ["量化，符号位原样写，幅度用这个量化器的 Huffman 码写。", "Quantize; write the sign as is and the magnitude with that quantizer's Huffman code."],
    ["把强度和选择随块发下；地面按它们解码、还原，再聚焦。", "Send the strength and the choice with each block; the ground decodes, scales back and focuses."],
  ],
  tradeoff: [
    "仍然有损，量化噪声大约每多 1 比特降低 6 dB。数据长度随场景变化，星上存储和下行计划要按平均值估算。2026 年的一项分析发现，它在非常暗的海面上反而分配了偏多的比特（在一景马六甲海峡的数据里约 3.1 比特，陆地约 2.5），哨兵 1C 和 1D 正在考虑改用调整过的阈值表；论文作者认为这没有降低用户的数据质量。",
    "It is still lossy; quantization noise drops by about 6 dB for each extra bit. Data length varies with the scene, so on-board memory and downlink plans work from averages. A 2026 analysis found that it gives very dark sea slightly too many bits (about 3.1 against 2.5 over land in one scene of the Strait of Malacca), and a modified threshold table is under consideration for Sentinel-1C and 1D; the authors conclude that the effect has not degraded data quality for users.",
  ],
  legacy: [
    "哨兵 1A（2014）、1B、1C（2024）和 1D（2025）都用它压缩回波；校准脉冲不压缩，噪声脉冲用固定 5 比特 BAQ。地面上，单视复数（SLC）产品的 GeoTIFF 不压缩；欧盟哥白尼数据空间从 2022 年起把地距（GRD）产品转成用 ZSTD 无损压缩的云优化 GeoTIFF，文件约小 15%。德国宇航中心等正在研究按产品质量要求分配码率、甚至用深度学习选码率的后继方法，面向未来的 ROSE-L 和 Harmony 等任务。",
    "Sentinel-1A (2014), 1B, 1C (2024) and 1D (2025) all compress their echoes with it; calibration pulses are not compressed and noise pulses use fixed 5-bit BAQ. On the ground, single-look complex (SLC) GeoTIFFs are uncompressed, while since 2022 the Copernicus Data Space has converted ground-range (GRD) products into Cloud Optimized GeoTIFFs with lossless ZSTD compression, about 15% smaller. DLR and others are studying successors that allocate bits by product-quality requirements, or even with deep learning, for future missions such as ROSE-L and Harmony.",
  ],
  modules: ["quantization", "huffman", "satellite"],
});

defineEntry("bfpq", {
  short: ["NISAR 块浮点量化", "NISAR BFPQ"],
  parentNotes: {
    baq: [
      "同样按块适应信号的强弱：BAQ 发送每块的强度并缩放量化级，块浮点让一块样本共用一个指数，每个样本只保留几位尾数。",
      "It adapts to signal strength block by block in the same way: BAQ sends each block's strength and scales its levels, while block floating point lets a block of samples share one exponent and keeps only a few mantissa bits per sample.",
    ],
  },
  tldr: [
    "NISAR 是 NASA 和 ISRO 合作的雷达卫星，2025 年 7 月发射，带 L 波段和 S 波段两部雷达，每天产生约 35 太比特的 L 波段原始数据，外加 4 到 6 太比特的 S 波段数据。雷达在星上用块浮点量化（BFPQ）压缩回波：一小块样本共用一个指数，表示这块的大小，每个样本只保留几位尾数。这和 BAQ 是同一个思路，按块适应强弱，只是用二进制指数来表示。地面上，NISAR 把码值转成查表的索引，存进 HDF5；它的单视复数产品把每个浮点数的尾数截到 10 位，再用 shuffle 和 gzip 压缩，这一步是有损的，但相对误差只有约千分之一。",
    "NISAR, the NASA–ISRO radar satellite launched in July 2025, carries an L-band and an S-band radar and produces about 35 terabits of raw L-band data a day, plus 4 to 6 terabits of S-band. On board, the radar compresses its echoes with block floating point quantization (BFPQ): a small block of samples shares one exponent that says how big the block is, and each sample keeps only a few mantissa bits. It is the same idea as BAQ, adapting to strength block by block, expressed with a binary exponent. On the ground, NISAR turns the codes into indexes into a lookup table stored in HDF5. Its single-look complex products cut each float's mantissa to 10 bits and then compress with shuffle and gzip; that step is lossy, but the relative error is only about one part in a thousand.",
  ],
  hook: [
    "一块样本共用一个指数，每个样本只留几位尾数：雷达版的“科学计数法”，按块适应强弱。",
    "A block of samples shares one exponent and each keeps a few mantissa bits: scientific notation for radar, adapting to strength block by block.",
  ],
  problem: [
    "NISAR 要每 12 天把全球陆地和冰盖扫一遍，L 波段雷达在最宽带宽的模式下每秒产生超过 1.5 吉比特的数据。这些原始回波和别的雷达一样像噪声，无法预测，只能在量化上省比特；同时，数据要保留足够的动态范围，因为同一条带里既有暗的水面，也有亮的城市和冰。",
    "NISAR maps the world's land and ice every 12 days, and its L-band radar produces more than 1.5 gigabits per second in its widest-bandwidth mode. Like any radar's, its raw echoes look like noise and cannot be predicted, so bits can be saved only in quantization, while keeping enough dynamic range for dark water and bright cities and ice in the same swath.",
  ],
  idea: () => [
    `块浮点的想法很像科学计数法。一小块样本里最大的值决定一个共同的<b>指数</b>（大约是 2 的几次方）；每个样本除以 2<sup>指数</sup> 后只剩几位<b>尾数</b>。整块只发一个指数，每个样本只发几位尾数，所以平均比特数很低；强的块指数大，弱的块指数小，动态范围由指数负责。NISAR 的地面系统把星上码值转换成一张非线性查找表（BFPQLUT）的索引：每个复数样本存为实部和虚部两个 16 位索引，解码时查表就得到浮点值。`,
    `Block floating point works like scientific notation. The largest value in a small block sets a shared <b>exponent</b> (roughly a power of two); each sample divided by 2<sup>exponent</sup> leaves only a few <b>mantissa</b> bits. The block sends one exponent and each sample a few mantissa bits, so the average is low; strong blocks get a large exponent and weak ones a small one, and the exponent carries the dynamic range. NISAR's ground system converts the on-board codes into indexes into a non-linear lookup table (BFPQLUT): each complex sample is stored as two 16-bit indexes, real and imaginary, and decoding is a table lookup.`,
  ],
  figure: () => {
    const vals = [1530, -870, 1790, 410];
    const exp = 8;
    const x0 = 30, y0 = 56;
    const rows = vals.map((v, i) => {
      const m = Math.round(v / 2 ** exp);
      return fig.box(x0, y0 + i * 32, 90, 24, String(v), "") +
        fig.arrow(x0 + 98, y0 + i * 32 + 12, x0 + 168, y0 + i * 32 + 12) +
        fig.box(x0 + 176, y0 + i * 32, 60, 24, String(m), "fig-box-accent") +
        fig.text(x0 + 250, y0 + i * 32 + 16, "× 2⁸ = " + m * 2 ** exp, "fig-small", "start");
    }).join("");
    return figSvg(560, 214,
      fig.text(x0, 28, L("一块原始样本", "a block of raw samples"), "fig-small fig-strong", "start") +
      fig.text(x0 + 176, 28, L("尾数（4 比特）", "mantissas (4 bits)"), "fig-small fig-strong", "start") +
      fig.box(400, y0 + 40, 130, 34, L("共用指数 8", "shared exponent 8"), "fig-box-blue") +
      fig.text(465, y0 + 96, L("整块只发一次", "sent once per block"), "fig-small fig-muted-text") + rows,
      L("块浮点：一块共用指数，每个样本几位尾数", "Block floating point: one shared exponent, a few mantissa bits per sample"));
  },
  caption: [
    "示意（数字是虚构的）：这块最大的值约 1790，取共用指数 8（2⁸ = 256），最大值除以 256 正好装进 4 比特带符号的范围（−8 到 7）。每个样本除以 256 取整，只剩 4 比特的尾数；还原时乘回 256，误差最多半个 256。指数整块只发一次。",
    "Illustration (made-up numbers): the largest value in the block is about 1790, so the shared exponent is 8 (2⁸ = 256), which makes the largest value fit a signed 4-bit range (−8 to 7). Each sample divided by 256 and rounded leaves a 4-bit mantissa; multiplying back by 256 restores it to within half of 256. The exponent is sent once for the whole block.",
  ],
  how: [
    ["把回波样本分成小块，找出每块的大小，定一个共用指数。", "Cut the echo samples into small blocks, find each block's size, and set a shared exponent."],
    ["每个样本按指数缩放，只保留几位尾数；整块只发一次指数。", "Scale each sample by the exponent and keep only a few mantissa bits; send the exponent once per block."],
    ["地面把码值转成查找表的索引，存入 Level-0B 的 HDF5 文件。", "On the ground, turn the codes into lookup-table indexes stored in the Level-0B HDF5 file."],
    ["聚焦后的复数图像把尾数截到 10 位，再做 shuffle 和 gzip。", "After focusing, cut each complex image value's mantissa to 10 bits, then apply shuffle and gzip."],
  ],
  tradeoff: [
    "星上量化是有损的，和 BAQ 一样表现为额外的噪声；NISAR 公开文件没有写明星上每个样本保留几比特。地面产品的尾数截断也是有损的：把 float32 的 23 位尾数清掉低 13 位，相对误差约 2⁻¹⁰，即千分之一左右，但这让 gzip 能压得多。ISCE3 的默认配置在 GCOV 产品上不做截断。",
    "On-board quantization is lossy and, like BAQ, behaves as extra noise; NISAR's public documents do not state how many bits each sample keeps on board. The mantissa cut in the ground products is lossy too: clearing the low 13 of a float32's 23 mantissa bits leaves a relative error of about 2⁻¹⁰, roughly one part in a thousand, but lets gzip compress much better. ISCE3's default settings do not truncate the GCOV product.",
  ],
  legacy: [
    "NISAR 的数据在 NASA 地球数据云上免费开放。它的处理软件 ISCE3 是开源的，可以直接看到产品怎样压缩：RSLC 用 gzip 4 级、GSLC 用 gzip 1 级，都开启 shuffle、512×512 分块、尾数保留 10 位。这种“先截尾数再无损压缩”的做法在气候数据里也很常见，例如为哥白尼大气数据提出的比特舍入。",
    "NISAR data are free on NASA's Earthdata cloud. Its processing software, ISCE3, is open source, so you can see exactly how products are compressed: RSLC with gzip level 4 and GSLC with gzip level 1, both with shuffle, 512×512 chunks and 10 mantissa bits kept. Cutting mantissas before lossless compression is common in climate data too, as in the bit rounding proposed for Copernicus atmosphere data.",
  ],
  modules: ["quantization", "satellite"],
});

/* ---------- SWOT: compute on board, send the averaged result ---------- */

defineEntry("swot-obp", {
  short: ["SWOT 星上干涉平均", "SWOT on-board avg."],
  parentNotes: {
    baq: [
      "SWOT 有两路数据。陆地用的高分辨率那一路仍发原始回波，沿用 BAQ 的思路：一块样本按共同的倍数缩放，每个实数样本只留 3 位尾数。海洋这一路则走得更远，在星上先算出结果再发。",
      "SWOT sends two streams. The high-resolution one for land still sends raw echoes and follows BAQ's idea: a block of samples is scaled by a common factor and each real sample keeps a 3-bit mantissa. The ocean stream goes further and computes the result on board before sending.",
    ],
  },
  tldr: [
    "SWOT 卫星 2022 年 12 月发射，用两副天线同时接收雷达回波，靠两路信号的相位差测水面高度。原始数据太多，发不下来。海洋很平缓，不需要几米的细节，所以星上处理器直接把前几步算完：把回波合成九个波束的粗图像，将两副天线的信号相乘得到干涉图，再在空间上平均，每 250 米发一个点，分辨率约 500 米。早期的样机文章说，这能把数据率降低约三个数量级。关键在顺序：单路回波像噪声，直接平均会抵消为零；先相乘再平均，噪声变小，相位差却留了下来。陆地上的河流湖泊需要细节，SWOT 就改发量化后的原始回波，但只在选定的地区发。",
    "SWOT, launched in December 2022, receives its radar echoes with two antennas at once and measures water height from the phase difference between them. The raw data are far too many to send down. The ocean is smooth and does not need detail of a few metres, so the on-board processor does the first steps itself: it forms coarse images in nine beams, multiplies the two antennas' signals to make an interferogram, and averages it over the surface, sending one point every 250 metres at about 500-metre resolution. An early article on the prototype put the saving at about three orders of magnitude. The order matters. One antenna's echo looks like noise and averages to nothing, but multiply first and then average, and the noise shrinks while the phase difference stays. Rivers and lakes need detail, so over chosen land areas SWOT sends quantized raw echoes instead.",
  ],
  hook: [
    "不发原始回波，而是在星上把两副天线的信号相乘、平均，只发海面需要的结果，每 250 米一个点。",
    "Do not send the raw echoes; multiply the two antennas' signals and average on board, then send only the result the ocean needs, one point every 250 m.",
  ],
  problem: [
    `SWOT 的 ${term("sar", "合成孔径雷达")}向左右两侧各每秒发射约 4400 个脉冲，要同时记录两副天线的回波，斜距分辨率约 0.75 米。任务手册说，这些数字化后的数据多到无法全部${term("downlink", "下传")}。通常的压缩也帮不上忙，因为单副天线的回波在统计上很像白噪声，有用的信息要等两副天线的信号互相比较之后才出现。`,
    `SWOT's ${term("sar", "synthetic aperture radar")} sends about 4,400 pulses a second to each side of its track and records echoes at two antennas at once, with a slant-range resolution of about 0.75 m. The mission handbook says the digitized data are too voluminous to ${term("downlink", "downlink")}. Ordinary compression does not help either: one antenna's echoes behave statistically much like white noise, and the useful information appears only once the two antennas' signals are compared.`,
  ],
  idea: () => [
    `<b>先算出要的量，再平均，最后才发。</b>雷达的每个复数样本有大小和相位，单看一副天线，相位是随机的，所以把许多样本直接加起来会互相抵消。把一副天线的样本乘以另一副的共轭，随机的部分就抵消了，只剩两条路径的<b>相位差</b>，它由水面高度决定，邻近各点几乎相同。这时再对一大片求平均，噪声越来越小，信号却不变。海面高度变化平缓，平均到约 500 米不会丢掉任务要看的东西。这和${term("quantization", "量化")}不同：省下的不是每个样本的比特数，而是样本的个数。`,
    `<b>Compute the quantity you need, average it, and only then send it.</b> Each radar sample is a complex number with a size and a phase. At one antenna the phase is random, so adding many samples makes them cancel. Multiply one antenna's sample by the conjugate of the other's and the random part drops out, leaving the <b>phase difference</b> between the two paths, which is set by the water height and is nearly the same at neighbouring points. Now averaging over a large patch shrinks the noise and keeps the signal. Sea height changes gently, so averaging to about 500 m loses nothing the mission is after. This differs from ${term("quantization", "quantization")}: it saves on the number of samples, not on the bits per sample.`,
  ],
  figure: () => figSvg(560, 200,
    fig.box(14, 30, 112, 36, L("天线 1 的回波", "antenna 1 echoes"), "") + fig.box(14, 110, 112, 36, L("天线 2 的回波", "antenna 2 echoes"), "") +
    fig.text(70, 92, L("各自看都像噪声", "each looks like noise"), "fig-small fig-muted-text") +
    fig.arrow(130, 48, 176, 78) + fig.arrow(130, 128, 176, 98) +
    fig.box(180, 68, 100, 40, L("相乘（共轭）", "multiply (conj.)"), "fig-box-blue") + fig.text(230, 128, L("相位差出现", "phase difference"), "fig-small") +
    fig.arrow(284, 88, 316, 88) + fig.box(320, 68, 96, 40, L("空间平均", "average"), "fig-box-blue") + fig.text(368, 128, L("噪声变小", "noise shrinks"), "fig-small") +
    fig.arrow(420, 88, 452, 88) + fig.box(456, 68, 90, 40, L("每 250 米 1 点", "1 per 250 m"), "fig-box-accent") + fig.text(501, 128, L("下传", "downlink"), "fig-small fig-accent-text") +
    fig.line(436, 20, 436, 160, "fig-dash") + fig.text(428, 178, L("← 在卫星上完成", "← done on the satellite"), "fig-small fig-muted-text", "end"),
    L("SWOT 海洋数据：先相乘，再平均，再下传", "SWOT ocean data: multiply, average, then downlink")),
  caption: [
    "海洋（低速率）数据的星上流程，已简化。真正的处理还包括距离压缩、两路对齐、形成九个波束，以及减去假定的平地相位。",
    "The on-board path for ocean (low-rate) data, simplified. The real processing also compresses in range, aligns the two channels, forms nine beams, and removes the phase expected for an assumed smooth Earth.",
  ],
  how: [
    ["压缩每个脉冲的回波，并把两副天线的数据对齐。", "Compress each pulse's echo and line up the two antennas' data."],
    ["每 9 个连续脉冲做一次变换，形成九个指向略有不同的波束。", "Transform every nine consecutive pulses to form nine beams that point in slightly different directions."],
    ["每个波束里，把一副天线的信号乘以另一副的共轭，得到干涉图，并减去平地的相位。", "In each beam, multiply one antenna's signal by the conjugate of the other's to get an interferogram, and remove the smooth-Earth phase."],
    ["在两个方向上平均到约 500 米分辨率，每约 250 米取一个点下传。", "Average in both directions to about 500 m resolution and send one point about every 250 m."],
    ["地面再修正星上近似带来的相位偏差，然后算出海面高度。", "On the ground, correct the phase biases the on-board shortcuts introduce, then work out sea height."],
  ],
  tradeoff: [
    "平均不可逆：下传的海洋数据再也看不到比约 500 米更细的东西，陆地上的窄河和小湖因此不能用这一路。星上算法还必须简化，会引入缓慢变化的相位偏差，地面要专门修正；星上假定的地面高度错得太多时，数据通常救不回来。所以 SWOT 另设高分辨率的一路，发 3 位尾数的原始回波，但数据量大，只能在选定地区发。",
    "Averaging cannot be undone: the ocean data sent down never show anything finer than about 500 m, so narrow rivers and small lakes need something else. The on-board algorithms must also be simplified, which adds slowly varying phase biases that the ground has to correct, and where the ground height assumed on board was too far off, the data usually cannot be recovered. SWOT therefore has a second, high-resolution stream of raw echoes with 3-bit mantissas, but it is so large that it is sent only over chosen areas.",
  ],
  legacy: [
    "SWOT 把同一部雷达的数据按用途分成两路：海洋要的是低噪声，就在星上平均；河湖要的是细节，就发量化后的原始回波。星上没有做的事也值得注意：它不计算高度，也不定位，这些依赖精确轨道的步骤留给地面，以后可以重算。",
    "SWOT splits one radar's data by purpose: the ocean needs low noise, so it is averaged on board; rivers and lakes need detail, so quantized raw echoes are sent. What it leaves out on board matters too. It computes no heights and no positions; those steps depend on the precise orbit, so they stay on the ground, where they can be redone.",
  ],
  modules: ["quantization", "satellite"],
});

/* ---------- Lidar: send only the part with the signal ---------- */

defineEntry("lidar-window", {
  short: ["激光雷达星上选窗", "Lidar signal windows"],
  tldr: [
    "星载激光雷达的数据大部分是噪声：ICESat-2 白天每秒会收到约一千万个背景光子，真正的地面回波每次激光脉冲只有 0 到 20 个。它们不靠压缩，而是在星上判断信号在哪里，只发那一段。ICESat-2（2018）用星上的地形图和直方图找到地面，只下传它附近一条窄带里的光子，把每天的数据控制在 577 吉比特以内。同年上天的 GEDI 记录完整的回波波形，但星上先粗搜再细搜找到回波，只下传回波附近的一段样本，每天约 85 吉比特。这是有损的数据选择，丢掉的主要是噪声；落在窗外的真实信号就找不回来了。",
    "Most of a spaceborne lidar's data is noise: in daylight ICESat-2 receives about ten million background photons a second, while the real ground return is 0 to 20 photons per laser shot. Instead of compressing, these instruments decide on board where the signal is and send only that stretch. ICESat-2 (2018) uses an on-board terrain map and histograms to find the surface and downlinks only the photons in a narrow band around it, keeping its data under 577 gigabits a day. GEDI, launched the same year, records whole return waveforms, but finds the return on board with a coarse and then a fine search and downlinks only the samples around it, about 85 gigabits a day. This is lossy data selection that mostly throws away noise, but a real signal that falls outside the window cannot be recovered.",
  ],
  hook: [
    "不压缩，而是在星上找到信号，只发它附近的样本或光子：丢掉的大部分是噪声。",
    "Do not compress; find the signal on board and send only the samples or photons around it, so most of what is dropped is noise.",
  ],
  problem: [
    `${term("lidar", "激光雷达")}测距要在很宽的时间范围里等待回波，因为地面可能高几千米、低几百米。ICESat-2 数的是单个光子：白天的太阳背景光每秒超过一千万个，而每次激光脉冲（每秒一万次）从地面回来的只有 0 到 20 个。即使只在可能的距离范围里记录，背景光子也有每秒约一百万个，是任务能承受的十倍；不知道地面在哪里的话还要再多十倍。这些都是随机到达的时间戳，压缩不了多少。`,
    `A ${term("lidar")} must wait for its echo over a wide window of time, because the ground may be kilometres higher or hundreds of metres lower. ICESat-2 counts single photons: daytime sunlight brings more than ten million background photons a second, while each laser shot (ten thousand a second) brings back 0 to 20 from the ground. Even recording only within the plausible range, background would be about a million photons a second, ten times what the mission can sustain, and ten times more again without knowing where the ground is. These are randomly arriving time stamps, which barely compress.`,
  ],
  idea: () => [
    `既然噪声压不动，就别把它发下来。ICESat-2 的星上软件每秒从航天器拿到位置和姿态，用星上的数字高程模型、地形起伏和地表类型图定出一个最多约 6 千米的距离窗；硬件把光子按 20 纳秒（约 3 米）一格做直方图，软件在里面找到信号峰，只把峰附近一条窄“遥测带”里的光子时间下传，遇到第二个强峰时可以再加一条。GEDI 记录的是完整的回波电压曲线：星上先粗搜、再细搜，连续两个样本超过阈值就算找到回波，只下传回波附近一段（两边按指令补几个样本），所以每条波形的长度都不一样。`,
    `If the noise cannot be compressed, do not send it down. Each second, ICESat-2's on-board software gets the spacecraft's position and attitude, and uses an on-board elevation model plus maps of relief and surface type to set a range window of up to about 6 km. The hardware builds a histogram of photons in 20-nanosecond (about 3 m) bins, the software finds the signal peak in it, and only the photon times inside a narrow “telemetry band” around the peak are downlinked, with a second band when there is a second strong peak. GEDI records the whole echo voltage curve: on board it runs a coarse and then a fine search, counts a return as found when two consecutive samples cross a threshold, and downlinks only a section around it, padded by a commanded number of samples, so every waveform has a different length.`,
  ],
  figure: () => {
    // Photons over a 6 km range window: noise everywhere, a dense cluster at the ground, one telemetry band kept.
    const x0 = 30, y0 = 40, w = 500, h = 130;
    let dots = "";
    for (let i = 0; i < 130; i++) {
      const x = x0 + ((i * 37) % w), y = y0 + ((i * 53) % h);
      dots += '<circle cx="' + x + '" cy="' + y + '" r="1.6" class="fig-dot-muted" fill="#9aa8a0"/>';
    }
    const ground = i => y0 + 84 + Math.sin(i / 60) * 10;
    for (let i = 0; i < 90; i++) {
      const x = x0 + i * 5.5;
      dots += '<circle cx="' + x.toFixed(1) + '" cy="' + (ground(x) + ((i * 7) % 5) - 2).toFixed(1) + '" r="2" fill="#c2410c"/>';
    }
    const band = '<path d="M' + x0 + " " + (ground(x0) - 14) + " " + Array.from({ length: 51 }, (_, i) => "L" + (x0 + i * 10) + " " + (ground(x0 + i * 10) - 14).toFixed(1)).join(" ") +
      " L" + (x0 + w) + " " + (ground(x0 + w) + 14).toFixed(1) + " " + Array.from({ length: 51 }, (_, i) => "L" + (x0 + w - i * 10) + " " + (ground(x0 + w - i * 10) + 14).toFixed(1)).join(" ") + ' Z" fill="rgb(194 65 12 / .10)" stroke="#c2410c" stroke-dasharray="4 3"/>';
    return figSvg(560, 214,
      '<rect class="fig-box fig-box-muted" x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + h + '" rx="4" fill-opacity=".25"/>' +
      fig.text(x0, 28, L("距离窗（最多约 6 千米）：灰点是背景光子", "range window (up to about 6 km): grey dots are background photons"), "fig-small fig-strong", "start") +
      band + dots +
      fig.text(x0 + w / 2, y0 + h + 22, L("只下传虚线带里的光子：地面回波和少量噪声", "only photons inside the dashed band are sent down: the ground return and a little noise"), "fig-small fig-accent-text"),
      L("ICESat-2：只下传地面附近遥测带里的光子", "ICESat-2: only photons in the telemetry band around the ground are sent down"));
  },
  caption: [
    "示意：一次过境的光子随距离（纵向）和沿轨位置（横向）分布。灰点是到处都有的太阳背景光子，橙点是从地面回来的光子。星上软件用直方图找到地面，只下传虚线带里的光子。",
    "Illustration: photons from one pass, by range (vertical) and position along track (horizontal). Grey dots are solar background photons, everywhere; orange dots are photons returned from the ground. The on-board software finds the ground with a histogram and downlinks only the photons inside the dashed band.",
  ],
  how: [
    ["用位置、姿态和星上地形图，定出地面可能所在的距离窗。", "Use position, attitude and an on-board terrain map to set the range window where the ground may be."],
    ["把窗里的光子或波形样本做直方图，或按阈值搜索，找到回波。", "Histogram the photons or waveform samples in the window, or search with a threshold, to find the return."],
    ["只保留回波附近一条窄带里的光子，或一段波形样本。", "Keep only the photons in a narrow band around the return, or a section of waveform samples."],
    ["下传这些数据；地面产品再用 HDF5 的 gzip 分块压缩存档。", "Downlink them; on the ground, products are archived in HDF5 with chunked gzip compression."],
  ],
  tradeoff: [
    "这是有损的选择：如果星上判断错了，例如云顶被当成地面，或者地形图过时，落在窗外的真实回波就永远丢了。窗太窄会漏信号，太宽又超出数据预算；ICESat-2 在 2019 年更新了星上参数，数据量从每天约 440 吉比特升到约 530 吉比特，换来更多的信号。",
    "This is lossy selection: if the on-board decision is wrong, say a cloud top is taken for the ground or the terrain map is out of date, real returns outside the window are lost for good. Too narrow a window misses signal; too wide breaks the data budget. ICESat-2 updated its on-board parameters in 2019, raising its volume from about 440 to about 530 gigabits a day in exchange for more signal.",
  ],
  legacy: [
    "两个任务的地面产品都是 HDF5 文件，按块用 zlib（gzip、deflate）压缩，这也是 NASA 卫星数据最常用的方式；ICESat-2 的 ATL03 正在改成更适合云端读取的分块方式。“先在星上判断信号在哪里，只发那一段”的思路也出现在雷达上：SWOT 卫星在海洋上空先在星上生成干涉图并求平均，每约 250 米只发一个点。",
    "Both missions' ground products are HDF5 files compressed chunk by chunk with zlib (gzip, deflate), the most common choice for NASA satellite data; ICESat-2's ATL03 is moving to chunk layouts better suited to reading from the cloud. The idea of deciding on board where the signal is and sending only that also appears in radar: over the ocean, the SWOT satellite forms interferograms on board, averages them, and sends only one point about every 250 m.",
  ],
  modules: ["satellite", "entropy"],
});
