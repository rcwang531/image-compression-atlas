"use strict";

defineTerms({
  ycbcr: {
    zh: ["YCbCr 颜色", "把 RGB 改写成一个亮度 Y 和两个色差 Cb（偏蓝）、Cr（偏红）。人眼对亮度细节敏感、对颜色细节迟钝，所以 JPEG 先做这一步，再把颜色存得粗一些。换算系数是小数，存回整数时要取整。"],
    en: ["YCbCr color", "RGB rewritten as one brightness channel Y and two color-difference channels, Cb (blue-ish) and Cr (red-ish). Eyes see fine detail in brightness but not in color, so JPEG converts first and then stores color more coarsely. The conversion factors are fractions, so storing the result as integers means rounding.", "YCbCr"],
  },
  "chroma-subsampling": {
    zh: ["色度抽样（4:2:0）", "只为每 2×2 个像素存一组颜色（Cb、Cr），亮度仍逐像素保存。颜色数据少了 3/4，但颜色边界会变模糊。"],
    en: ["Chroma subsampling (4:2:0)", "Store one color pair (Cb, Cr) per 2×2 pixels while keeping brightness for every pixel. Three quarters of the color data disappear, but color edges get blurred.", "chroma subsampling"],
  },
  "golomb-rice": {
    zh: ["Golomb–Rice 码", "给非负整数 m 编码：先用一元码写 m 除以 2ᵏ 的商，再用 k 位写余数。k 取得和数值的典型大小相当时，这种码几乎和 Huffman 一样省，而且不需要码表。"],
    en: ["Golomb–Rice code", "A code for a nonnegative integer m: write m ÷ 2ᵏ in unary, then the remainder in k bits. With k matched to the typical size of the values it is nearly as compact as Huffman coding and needs no code table.", "Golomb–Rice code"],
  },
  "visually-lossless": {
    zh: ["视觉无损", "解码图和原图在数值上不同，但在规定的观看条件下，观察者分辨不出来。它不是数学意义上的无损。"],
    en: ["Visually lossless", "The decoded image differs numerically from the original, but viewers cannot tell them apart under stated viewing conditions. It is not lossless in the mathematical sense.", "visually lossless"],
  },
  "trellis-quantization": {
    zh: ["网格量化（trellis quantization）", "编码器不再把每个系数机械地四舍五入，而是在“向上取整”和“向下取整”等候选里，挑出“省下的比特 − λ×增加的误差”最划算的组合。解码器完全不变。"],
    en: ["Trellis quantization", "Instead of rounding every coefficient to the nearest step, the encoder tries alternatives (round up, round down, zero) and keeps the combination with the best trade of bits saved against error added. Decoders are unchanged.", "trellis quantization"],
  },
  transcoding: {
    zh: ["转码", "把已经压缩好的文件换一种格式重新编码。无损转码只改变“怎么写”，不改变内容，可以逐字节还原原文件。"],
    en: ["Transcoding", "Re-encoding an already compressed file into another format. Lossless transcoding changes only how the content is written, not the content itself, so the original file can be rebuilt byte for byte.", "transcoding"],
  },
});

(() => {
  /* ---------- Milestones ---------- */
  // lane: org (people, software), lossy, lossless, both (a standard that does both), encoder (same decoder, smarter encoder)
  const T81 = ["ITU-T T.81 · JPEG", "https://www.itu.int/rec/T-REC-T.81"];
  const WALLACE = ["Wallace · The JPEG Still Picture Compression Standard", "https://www.comp.nus.edu.sg/~cs5342/readings/wallace.pdf"];
  const MILESTONES = [
    { year: 1974, lane: "org", name: ["DCT 诞生", "The DCT is born"], std: "Ahmed, Natarajan & Rao",
      problem: ["怎样描述一块像素，才能让大多数数字都很小？", "How can a block of pixels be described so that most of the numbers are tiny?"],
      idea: ["把 N 个样本写成 N 个余弦图样的加权和。平滑的画面，能量几乎都落在前几个低频图样上。", "Write N samples as a weighted sum of N cosine patterns. For smooth pictures almost all the energy lands on the first few, low-frequency patterns."],
      result: ["18 年后 JPEG 用的就是它。", "Eighteen years later this is the transform JPEG is built on."],
      src: [["Ahmed, Natarajan & Rao · Discrete Cosine Transform (1974)", "https://doi.org/10.1109/T-C.1974.223784"]] },
    { year: 1986, lane: "org", name: ["JPEG 委员会成立", "The JPEG committee forms"], std: "ISO + CCITT (ITU-T)",
      problem: ["各厂商的压缩照片互不相通：一家的文件，别家打不开。", "Every vendor compressed photos its own way, so one company's files could not be opened by another's software."],
      idea: ["ISO 和 CCITT（今天的 ITU-T）把各自的照片专家组合并成一个“联合图像专家组”：Joint Photographic Experts Group。", "ISO and CCITT (today's ITU-T) merged their photo expert groups into one Joint Photographic Experts Group."],
      result: ["委员会的名字后来成了文件的名字。", "The committee's name became the name of the file format."],
      src: [["ITU Journal 2020 · JPEG-1 history", "https://www.itu.int/dms_pub/itu-s/opb/journal/S-JOURNAL-ICTS.V3I1-2020-13-PDF-E.pdf"]] },
    { year: 1988, lane: "org", name: ["盲测选出自适应 DCT", "A blind test picks the adaptive DCT"], std: "Copenhagen, 1987–88",
      problem: ["十几种方法，标准该用哪一种？", "A dozen candidate methods: which one should become the standard?"],
      idea: ["让人看图打分。1987 年 6 月从 12 个提案中留下 3 个，1988 年 1 月选中基于 8×8 DCT 的 ADCT。", "Let people look and score. In June 1987 viewing tests cut 12 proposals to 3; in January 1988 the 8×8 DCT-based ADCT won."],
      result: ["胜出靠的是人眼的评分，而不只是误差数字。", "The winner was chosen by human viewers' scores, not by error numbers alone."],
      src: [WALLACE] },
    { year: 1991, lane: "org", name: ["IJG 免费代码", "Free code from the IJG"], std: "Independent JPEG Group",
      problem: ["没人能实现的标准等于没有标准。", "A standard nobody can implement is no standard at all."],
      idea: ["1991 年 10 月 7 日，独立 JPEG 小组（IJG）公开发布免费、可移植的 C 代码。", "On 7 October 1991 the Independent JPEG Group released free, portable C code."],
      result: ["任何程序都能读写 JPEG。它的后代（libjpeg-turbo、mozjpeg）至今仍是最常用的 JPEG 库。", "Any program could read and write JPEG. Its descendants (libjpeg-turbo, mozjpeg) are still the most widely used JPEG libraries."],
      src: [["IJG · jpeg-1 README (7 Oct 1991)", "https://fuchsia.googlesource.com/third_party/libjpeg-turbo/+/refs/tags/jpeg-1/README"]] },
    { year: 1992, lane: "both", key: true, name: ["JPEG（ITU-T T.81）", "JPEG (ITU-T T.81)"], std: "T.81 (Sep 1992) · ISO/IEC 10918-1 (1994)",
      problem: ["一张 24 位彩色照片每像素要 24 比特；当年的磁盘和调制解调器装不下、传不动。", "A 24-bit color photo costs 24 bits per pixel; the disks and modems of the day could neither hold nor send many of them."],
      idea: ["转成 YCbCr，颜色存粗一点；每个 8×8 块做 DCT；细碎的高频除以大步长（人眼看不出），取整；最后用 Huffman 码写出。", "Convert to YCbCr and store color coarsely; DCT each 8×8 block; divide fine ripples by big steps (eyes don't notice) and round; Huffman-code the result."],
      result: ["Wallace 的经验值：0.25–0.5 bpp 中等到良好，0.75–1.5 优秀，1.5–2 通常看不出差别（原图 24 bpp）。四种模式：顺序、渐进（先糊后清）、分层、无损。", "Wallace's rule of thumb: 0.25–0.5 bpp moderate to good, 0.75–1.5 excellent, 1.5–2 usually indistinguishable (the original is 24 bpp). Four modes: sequential, progressive (blurry first, sharper later), hierarchical, and lossless."],
      lossless: ["能，但走的是一条完全不用 DCT 的路：用左、上、左上邻居和 7 个公式之一预测每个像素，再用 Huffman 或算术码写残差。彩色照片约 2:1。分层模式还能在 DCT 层后面加一层无损差值。", "Yes, but by a separate route that uses no DCT at all: predict each pixel from its left, upper and upper-left neighbors with one of 7 formulas, then code the residual with Huffman or arithmetic coding. About 2:1 on color photos. Hierarchical mode can also end its DCT layers with a final lossless difference layer."],
      src: [T81, WALLACE] },
    { year: 1992, lane: "org", name: ["JFIF 与 Exif：.jpg 文件", "JFIF and Exif: the .jpg file"], std: "JFIF 1.02 (1992) · Exif (1995) · T.871 (2011)",
      problem: ["T.81 只规定码流，没说用什么颜色空间、像素多宽多高。", "T.81 defines the bitstream but not the color space or the pixel shape."],
      idea: ["C-Cube 的 Eric Hamilton 写了 JFIF：规定 YCbCr、分辨率和缩略图。相机后来用 Exif（1995，JEIDA），再加上拍摄信息。", "Eric Hamilton of C-Cube wrote JFIF: it fixes YCbCr, resolution and a thumbnail. Cameras later used Exif (1995, JEIDA), which adds shooting data."],
      result: ["我们见到的 .jpg 几乎都是 JFIF 或 Exif 文件。", "Almost every .jpg you meet is a JFIF or Exif file."],
      src: [["Library of Congress · JFIF", "https://loc.gov/preservation/digital/formats/fdd/fdd000018.shtml"]] },
    { year: 1998, lane: "lossless", key: true, name: ["JPEG-LS（LOCO-I）", "JPEG-LS (LOCO-I)"], std: "T.87 (Jun 1998) · ISO/IEC 14495-1 (1999)",
      problem: ["1992 年的 7 个固定预测公式看不见边缘，而且整张图共用一张 Huffman 表。", "The 1992 mode's 7 fixed formulas are blind to edges, and one Huffman table serves the whole image."],
      idea: ["HP 实验室的 LOCO-I：① MED 预测器在边缘处自动选左或上；② 按局部梯度分成 365 个上下文，各自统计、各自学习并抵消偏差；③ 用简单的 Golomb–Rice 码；④ 平坦区域进入游程模式。", "LOCO-I from HP Labs: (1) the MED predictor picks the left or upper neighbor at an edge; (2) 365 contexts from local gradients, each with its own statistics and its own learned bias correction; (3) cheap Golomb–Rice codes; (4) a run mode for flat areas."],
      result: ["在 17 张标准测试图上：3.19 比特/样本，而 1992 无损 JPEG（Huffman）是 4.08，小了约 22%；和慢得多的 CALIC（3.06）只差 4%。", "On the 17-image JPEG-LS benchmark: 3.19 bits/sample versus 4.08 for 1992 lossless JPEG (Huffman), about 22% smaller, and within 4% of the much slower CALIC (3.06)."],
      lossless: ["能，这就是它的主要用途。NEAR > 0 时还能做近无损：每个像素误差保证不超过 NEAR。", "Yes, that is its main purpose. With NEAR > 0 it is near-lossless: every pixel's error is guaranteed to be at most NEAR."],
      src: [["Weinberger, Seroussi & Sapiro · LOCO-I (2000), Table II", "https://www.sfu.ca/~jiel/courses/861/ref/LOCOI.pdf"], ["ITU-T T.87", "https://www.itu.int/rec/T-REC-T.87-199806-I/en"]] },
    { year: 2000, lane: "both", key: true, name: ["JPEG 2000", "JPEG 2000"], std: "ISO/IEC 15444-1 (Dec 2000) · T.800 (2002)",
      problem: ["低码率下 8×8 方块很明显；有损和无损要用不同的模式、不同的文件。", "At low bit rates the 8×8 blocks show; lossy and lossless need different modes and different files."],
      idea: ["用小波代替方块：图像拆成一张模糊的小缩略图加上一层层细节。可逆的 5/3 小波用整数 lifting，拆开后能精确合回去。再按重要性从高到低写出各个位平面（EBCOT）。", "Wavelets instead of blocks: split the image into a small blurry thumbnail plus layers of detail. The reversible 5/3 wavelet uses integer lifting, so the split can be undone exactly. Then write bit planes most important first (EBCOT)."],
      result: ["同一个文件可以在任意位置截断：读一点得到预览，读到底得到原图。用于数字影院（DCI，2005）、医学影像（DICOM，2002）和档案馆；浏览器基本不支持。", "One file can be cut short anywhere: read a little for a preview, read to the end for the exact original. Used in digital cinema (DCI, 2005), medical imaging (DICOM, 2002) and archives; browsers mostly never adopted it."],
      lossless: ["能，而且和有损在同一条码流里：5/3 路径无损，9/7 路径用于有损。", "Yes, inside the same codestream as lossy: the 5/3 path is lossless, the 9/7 path is for lossy coding."],
      src: [["ITU-T T.800", "https://www.itu.int/ITU-T/recommendations/rec.aspx?id=5281"], ["Taubman · EBCOT", "https://www.ee.nthu.edu.tw/~cwlin/courses/multimedia/notes/EBCOT.pdf"]] },
    { year: 2009, lane: "encoder", name: ["libjpeg 7：算术编码", "libjpeg 7: arithmetic coding"], std: "IJG libjpeg 7 (27 Jun 2009)",
      problem: ["1992 标准就有算术编码，比 Huffman 省 5–10%，但受 IBM、AT&T、三菱的专利约束，几乎没人用。", "The 1992 standard already allowed arithmetic coding, 5–10% smaller than Huffman, but patents held by IBM, AT&T and Mitsubishi kept almost everyone away."],
      idea: ["一般认为相关专利到期后，IJG 在版本 7 里加入了算术编码。", "Once the patents were generally believed to have expired, IJG added arithmetic coding in version 7."],
      result: ["格式本身没变，只是一项早就有的功能终于能用了；但很多看图软件仍不支持它。", "Nothing in the format changed; a feature that had been there all along became usable. Many viewers still do not support it."],
      src: [WALLACE] },
    { year: 2009, lane: "both", name: ["JPEG XR", "JPEG XR"], std: "T.832 (Mar 2009) · ISO/IEC 29199-2",
      problem: ["JPEG 2000 计算量大；相机和 HDR 需要像 JPEG 一样轻、又支持高位深和无损的格式。", "JPEG 2000 is heavy to compute; cameras and HDR wanted something as light as JPEG but with high bit depth and lossless coding."],
      idea: ["保留小块，但换成整数、可逆的块变换（PCT），再加一个可选的重叠滤波（POT）抹平块边界；支持 16 位整数和浮点 HDR。", "Keep small blocks but use an integer, exactly reversible block transform (PCT), plus an optional overlap filter (POT) that smooths block seams; supports 16-bit and floating-point HDR."],
      result: ["一个编解码器、低复杂度，有损无损都能做。源自微软 HD Photo；Windows 之外用得很少。", "One low-complexity codec for both lossy and lossless. It came from Microsoft HD Photo and saw little use outside Windows."],
      lossless: ["能：整数变换可以精确逆转。", "Yes: the integer transform inverts exactly."],
      src: [["ITU-T T.832", "https://www.itu.int/ITU-T/recommendations/rec.aspx?rec=9721"]] },
    { year: 2014, lane: "encoder", name: ["mozjpeg", "mozjpeg"], std: "Mozilla (Mar 2014; 2.0 Jul 2014)",
      problem: ["全世界几十亿个解码器改不动。老格式还能更小吗？", "Billions of decoders cannot be changed. Can the old format still get smaller?"],
      idea: ["标准只规定解码器，编码器怎么选是自由的。1.0 搜索最省的渐进扫描方式；2.0 加入网格量化：挑“省比特最多、加误差最少”的取整方式。", "The standard fixes only the decoder; the encoder is free to choose. Version 1.0 searches for the cheapest progressive-scan setup; 2.0 adds trellis quantization, choosing the rounding that saves the most bits for the least added error."],
      result: ["1.0 在 1500 张维基媒体 JPEG 上平均小约 10%；2.0 比 libjpeg-turbo 再小约 5%。所有旧解码器都能读。", "1.0: about 10% smaller on average over 1,500 Wikimedia JPEGs; 2.0: about 5% smaller than libjpeg-turbo. Every existing decoder reads the output."],
      src: [["Mozilla Research · Introducing mozjpeg", "https://research.mozilla.org/2014/03/05/introducing-the-mozjpeg-project/"], ["Mozilla Research · mozjpeg 2.0", "https://research.mozilla.org/2014/07/15/mozilla-advances-jpeg-encoding-with-mozjpeg-2-0/"]] },
    { year: 2016, lane: "both", name: ["JPEG XT", "JPEG XT"], std: "ISO/IEC 18477 (Part 8: 2016)",
      problem: ["新格式会让旧软件打不开。能不能给 JPEG 加上 HDR 和无损，却不让任何一个旧看图软件出错？", "New formats break old software. Could JPEG gain HDR and lossless coding without breaking a single old viewer?"],
      idea: ["把额外的层藏在普通 JPEG 文件里（APP11 盒子）。旧解码器照常显示 8 位底图；新解码器再加上残差层，得到 HDR、透明通道或精确原图。", "Hide extra layers inside an ordinary JPEG file (APP11 boxes). Old decoders show the normal 8-bit base image; new decoders add a residual layer to get HDR, alpha, or the exact original."],
      result: ["天生向后兼容。Part 8 提供从有损到无损的可伸缩编码，支持 8–16 位整数和浮点。实际采用有限。", "Backward compatible by construction. Part 8 gives scalable lossy-to-lossless coding for 8–16-bit integer and floating-point samples. Adoption has been limited."],
      lossless: ["能：底图 JPEG + 残差 = 原图。", "Yes: base JPEG + residual = original."],
      src: [["JPEG · JPEG XT", "https://jpeg.org/jpegxt/"]] },
    { year: 2017, lane: "encoder", name: ["Guetzli", "Guetzli"], std: "Google (Mar 2017)",
      problem: ["很多比特花在了人眼看不出的差别上。", "Many bits are spent on differences nobody can see."],
      idea: ["搜索大量候选 JPEG，用人眼模型 Butteraugli 给每个打分，留下“看起来一样”里最小的那个。", "Search many candidate JPEGs, score each with a model of human vision (Butteraugli), and keep the smallest that still looks the same."],
      result: ["Google 称高质量下文件小约 35%；但每百万像素约需 1 分钟 CPU、300 MB 内存。", "Google reports files about 35% smaller at high quality, but at about 1 minute of CPU and 300 MB of memory per megapixel."],
      src: [["Google Research · Announcing Guetzli", "https://research.google/blog/announcing-guetzli-a-new-open-source-jpeg-encoder/"]] },
    { year: 2019, lane: "lossy", name: ["JPEG XS", "JPEG XS"], std: "ISO/IEC 21122-1 (2019; 2022; 2024)",
      problem: ["直播和演播室的视频链路要的不是最小文件，而是微秒级延迟和很小的芯片。", "Live video links in broadcast and studios need microsecond latency and tiny chips, not the smallest files."],
      idea: ["轻量小波加简单编码，每次只处理几行像素；目标是视觉无损，压缩比约 2:1 到 18:1。", "A light wavelet plus simple coding, a few lines of pixels at a time; the aim is visually lossless quality at roughly 2:1 to 18:1."],
      result: ["用于广播和专业音视频链路。", "Used on broadcast and pro-AV links."],
      lossless: ["第一版没有。2022 年第二版加入数学无损档，2024 年第三版支持到每样本 16 位。", "Not in the first edition. The 2022 second edition added a mathematically lossless profile, and the 2024 third edition extends it to 16 bits per sample."],
      src: [["ISO/IEC 21122-1:2024", "https://www.iso.org/standard/86420.html"], ["JPEG · JPEG XS", "https://jpeg.org/jpegxs/"]] },
    { year: 2022, lane: "both", key: true, name: ["JPEG XL", "JPEG XL"], std: "ISO/IEC 18181-1 (Mar 2022)",
      problem: ["格式太多，各擅一项；而网上已经有几十亿张旧 JPEG。", "Too many formats, each good at one thing, and billions of old JPEGs already online."],
      idea: ["VarDCT：块大小可变，平坦的天空用大块，边缘用小块。Modular 模式做无损：一棵小决策树（MA 树）按邻域把像素分组，每组选自己的预测器和统计；其中的自校正预测器会更相信附近猜得准的那个。还能直接复用旧 JPEG 的 DCT 系数，换更好的熵编码重写。", "VarDCT: variable block sizes, big blocks for flat sky and small ones at edges. Modular mode for lossless: a small decision tree (an MA tree) sorts pixels by neighborhood, and each group gets its own predictor and statistics; its self-correcting predictor trusts whichever guess was right nearby. It can also take an old JPEG's DCT coefficients as they are and rewrite them with better entropy coding."],
      result: ["旧 JPEG 无损转码后小约 20%，并能逐字节还原原文件。Safari 17（2023）起支持。", "Old JPEGs shrink by about 20% when transcoded and can be rebuilt byte for byte. Supported in Safari since version 17 (2023)."],
      lossless: ["能，而且有两种：像素无损（Modular）和 JPEG 文件无损（转码）。", "Yes, in two senses: pixel-exact (Modular mode) and file-exact (JPEG transcoding)."],
      src: [["JPEG · JPEG XL", "https://jpeg.org/jpegxl/"], ["Alakuijala et al. · The JPEG XL Image Coding System", "https://arxiv.org/abs/2506.05987"]] },
    { year: 2023, lane: "lossless", name: ["libjpeg-turbo 3.0：无损模式进入主流库", "libjpeg-turbo 3.0: the lossless mode goes mainstream"], std: "libjpeg-turbo 3.0.0 (3 Jul 2023)",
      problem: ["1992 年的无损模式存在了 31 年，但最常用的库一直没实现它，所以它只活在小众领域：DNG 相机原始文件、DICOM 医学影像。", "The 1992 lossless mode existed for 31 years, but the most common library never implemented it, so it lived only in niches: DNG camera raw files and DICOM medical images."],
      idea: ["libjpeg-turbo 3.0 加入 T.81 无损流程，支持 8、12、16 位（例如 cjpeg -lossless）。", "libjpeg-turbo 3.0 added the T.81 lossless process for 8-, 12- and 16-bit samples (for example cjpeg -lossless)."],
      result: ["主流工具终于能读写 1992 年的无损 JPEG；在网页上仍然少见。", "Mainstream tools can finally read and write 1992 lossless JPEG; on the web it remains rare."],
      lossless: ["这里的无损就是 1992 年的预测模式，没有新算法。", "This is the 1992 predictive mode itself; no new algorithm."],
      src: [["libjpeg-turbo 3.0.0 release notes", "https://github.com/libjpeg-turbo/libjpeg-turbo/releases/tag/3.0.0"]] },
    { year: 2024, lane: "encoder", name: ["jpegli", "jpegli"], std: "Google (Apr 2024)",
      problem: ["还能从同一个旧格式里再挤出多少？", "How much more can be squeezed out of the same old format?"],
      idea: ["自适应量化（人眼敏感处步长更细）、内部用更高精度计算、调过的量化表；输出仍是普通 JPEG。", "Adaptive quantization (finer steps where eyes notice), higher internal precision and retuned tables; the output is still an ordinary JPEG."],
      result: ["Google 称高质量设置下压缩率比传统编码器好约 35%，速度和 libjpeg-turbo 相当。", "Google reports about 35% better compression than traditional encoders at high quality, at a speed comparable to libjpeg-turbo."],
      src: [["Google Open Source Blog · Introducing Jpegli", "https://opensource.googleblog.com/2024/04/introducing-jpegli-new-jpeg-coding-library.html"]] },
    { year: 2025, lane: "lossy", name: ["JPEG AI", "JPEG AI"], std: "ISO/IEC 6048-1 · T.840.1 (2025)",
      problem: ["人工设计的变换已经很难再进步。", "Hand-designed transforms have little room left to improve."],
      idea: ["用神经网络编码器把图像变成紧凑的潜在表示，再用神经网络解码器重建。训练好的解码器权重写进标准，所以每个解码器的结果都相同。", "A neural network encoder turns the image into a compact latent representation and a neural decoder rebuilds it. The trained decoder weights are part of the standard, so every decoder gives the same result."],
      result: ["委员会称在相同主观质量下比最好的传统标准少约 30% 的比特。第一版只做有损。", "The committee reports about 30% fewer bits than the best conventional standards at the same subjective quality. Version 1 is lossy only."],
      lossless: ["不能（第一版）。", "No (version 1)."],
      src: [["JPEG · JPEG AI", "https://jpeg.org/jpegai/"], ["ISO/IEC 6048-1:2025", "https://www.iso.org/standard/88911.html"]] },
  ];

  const LANES = {
    org: { color: "#8a949a", name: ["人与软件", "People and software"] },
    lossy: { color: "#257de0", name: ["有损标准", "Lossy standards"] },
    lossless: { color: "#008a17", name: ["无损标准", "Lossless standards"] },
    encoder: { color: "#f2a600", name: ["更好的编码器（旧解码器照样能读）", "Better encoders (old decoders still read them)"] },
  };
  const inLane = (m, lane) => m.lane === lane || (m.lane === "both" && (lane === "lossy" || lane === "lossless"));

  // <core> pure computations, also loaded by tools in node
  const clamp8 = v => Math.max(0, Math.min(255, Math.round(v)));
  const cat = v => (v === 0 ? 0 : 32 - Math.clz32(Math.abs(v)));
  function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  function gauss(rand) { const u = Math.max(rand(), 1e-9), v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  // Three 128×128 grayscale test images.
  const SIZE = 128;
  function makeImage(kind) {
    const rand = lcg(kind === "photo" ? 11 : kind === "graphic" ? 23 : 37);
    const img = [];
    for (let y = 0; y < SIZE; y++) {
      const row = [];
      for (let x = 0; x < SIZE; x++) {
        let v;
        if (kind === "graphic") {
          v = y < 40 ? 235 : x < 60 ? 70 : 180;
          if (x > 72 && x < 116 && y > 60 && y < 112) v = 40;
          if (y > 68 && y < 104 && x > 80 && x < 108 && ((x - 80) % 10 < 4 || (y - 68) % 12 < 4)) v = 250;
          if (y >= 8 && y < 28 && x >= 12 && x < 116 && ((x * 3 + y) % 22 < 6)) v = 20;
        } else {
          const X = x / 2, Y = y / 2;
          v = 200 - Y * 1.2 + 6 * Math.sin(X / 9);
          const hill = 38 + 8 * Math.sin(X / 11);
          if (Y > hill) v = 95 + 18 * Math.sin(X / 3.1) * Math.sin(Y / 2.7) + (Y - hill) * 0.6;
          const d = Math.hypot(X - 44, Y - 22);
          if (d < 9) v = 240 - d * 6;
          v += gauss(rand) * (kind === "noisy" ? 9 : 1.5);
        }
        row.push(clamp8(v));
      }
      img.push(row);
    }
    return img;
  }

  function huffLengths(hist) {
    const nodes = Object.entries(hist).filter(([, c]) => c > 0).map(([s, c]) => ({ c, syms: [s] }));
    const len = {};
    nodes.forEach(n => (len[n.syms[0]] = 0));
    if (nodes.length === 1) { len[nodes[0].syms[0]] = 1; return len; }
    while (nodes.length > 1) {
      nodes.sort((a, b) => a.c - b.c);
      const a = nodes.shift(), b = nodes.shift();
      [...a.syms, ...b.syms].forEach(s => len[s]++);
      nodes.push({ c: a.c + b.c, syms: [...a.syms, ...b.syms] });
    }
    return len;
  }
  // An adaptive model: the ideal cost −log2 p of each symbol, counts starting at 1.
  function adaptive(n) { const c = new Array(n).fill(1); let t = n; return s => { const bits = -Math.log2(c[s] / t); c[s]++; t++; return bits; }; }

  // 1992 lossless JPEG: one of 7 predictors, residual = Huffman-coded size class + raw extra bits.
  const PRED92 = {
    1: (a, b, c) => a, 2: (a, b, c) => b, 3: (a, b, c) => c, 4: (a, b, c) => a + b - c,
    5: (a, b, c) => a + ((b - c) >> 1), 6: (a, b, c) => b + ((a - c) >> 1), 7: (a, b, c) => (a + b) >> 1,
  };
  function residuals92(img, p) {
    return img.map((row, y) => row.map((v, x) => {
      const pred = x === 0 && y === 0 ? 128 : y === 0 ? row[x - 1] : x === 0 ? img[y - 1][x] : PRED92[p](row[x - 1], img[y - 1][x], img[y - 1][x - 1]);
      return v - pred;
    }));
  }
  function jpeg92(img, p) {
    const hist = {}; let extra = 0;
    residuals92(img, p).flat().forEach(r => { const s = cat(r); hist[s] = (hist[s] || 0) + 1; extra += s; });
    const len = huffLengths(hist);
    const huff = Object.entries(hist).reduce((t, [s, c]) => t + c * len[s], 0);
    const tableBits = (16 + Object.keys(hist).length) * 8;
    return (huff + extra + tableBits) / (SIZE * SIZE);
  }

  // 1998 JPEG-LS, simplified: MED + 365 gradient contexts + bias correction + Golomb–Rice;
  // the run mode is reduced to an adaptive "same as left?" flag.
  function jpegls(img) {
    const W = img[0].length;
    const get = (y, x) => (y < 0 ? 0 : x < 0 ? (y > 0 ? img[y - 1][0] : 0) : x >= W ? img[y][W - 1] : img[y][x]);
    const q = d => (d <= -21 ? -4 : d <= -7 ? -3 : d <= -3 ? -2 : d < 0 ? -1 : d === 0 ? 0 : d < 3 ? 1 : d < 7 ? 2 : d < 21 ? 3 : 4);
    const A = new Array(729).fill(4), B = new Array(729).fill(0), C = new Array(729).fill(0), N = new Array(729).fill(1);
    const runFlag = adaptive(2);
    let bits = 0;
    for (let y = 0; y < img.length; y++) for (let x = 0; x < W; x++) {
      const a = get(y, x - 1), b = get(y - 1, x), c = get(y - 1, x - 1), d = get(y - 1, x + 1), v = img[y][x];
      let q1 = q(d - b), q2 = q(b - c), q3 = q(c - a);
      if (q1 === 0 && q2 === 0 && q3 === 0) {
        if (v === a) { bits += runFlag(1); continue; }
        bits += runFlag(0);
      }
      let sign = 1;
      if (q1 < 0 || (q1 === 0 && q2 < 0) || (q1 === 0 && q2 === 0 && q3 < 0)) { sign = -1; q1 = -q1; q2 = -q2; q3 = -q3; }
      const ctx = (q1 + 4) * 81 + (q2 + 4) * 9 + (q3 + 4);
      let pred = c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c;
      pred = Math.max(0, Math.min(255, pred + sign * C[ctx]));
      let e = sign * (v - pred);
      if (e < -128) e += 256; if (e >= 128) e -= 256;
      let k = 0; while ((N[ctx] << k) < A[ctx]) k++;
      const m = e >= 0 ? 2 * e : -2 * e - 1;
      bits += Math.min((m >> k) + 1 + k, 32);
      A[ctx] += Math.abs(e); B[ctx] += e; N[ctx]++;
      if (N[ctx] === 64) { A[ctx] >>= 1; B[ctx] >>= 1; N[ctx] >>= 1; }
      if (B[ctx] <= -N[ctx]) { C[ctx]--; B[ctx] += N[ctx]; if (B[ctx] <= -N[ctx]) B[ctx] = -N[ctx] + 1; }
      else if (B[ctx] > 0) { C[ctx]++; B[ctx] -= N[ctx]; if (B[ctx] > 0) B[ctx] = 0; }
    }
    return bits / (SIZE * SIZE);
  }

  // 2000 JPEG 2000 reversible path: integer 5/3 lifting, 3 levels; each subband coded with an
  // adaptive size-class model whose context is the size of already-coded neighbors.
  function lift53(v) {
    const n = v.length, s = [], d = [];
    const at = i => v[i < 0 ? -i : i >= n ? 2 * n - 2 - i : i];
    for (let i = 0; 2 * i + 1 < n; i++) d.push(at(2 * i + 1) - Math.floor((at(2 * i) + at(2 * i + 2)) / 2));
    const dd = i => d[Math.max(0, Math.min(d.length - 1, i))];
    for (let i = 0; 2 * i < n; i++) s.push(at(2 * i) + Math.floor((dd(i - 1) + dd(i) + 2) / 4));
    return [s, d];
  }
  function jp2k(img, levels = 3) {
    let ll = img.map(r => r.slice());
    const bands = [];
    const cols = m => {
      const out = [[], []];
      for (let x = 0; x < m[0].length; x++) {
        const [s, d] = lift53(m.map(r => r[x]));
        s.forEach((v, y) => ((out[0][y] = out[0][y] || [])[x] = v));
        d.forEach((v, y) => ((out[1][y] = out[1][y] || [])[x] = v));
      }
      return out;
    };
    for (let l = 0; l < levels; l++) {
      const rows = ll.map(lift53);
      const [LL, LH] = cols(rows.map(r => r[0])), [HL, HH] = cols(rows.map(r => r[1]));
      bands.push([LH, 1], [HL, 2], [HH, 3]);
      ll = LL;
    }
    bands.push([ll, 0]);
    let bits = 0;
    for (const [band, orient] of bands) {
      const models = [adaptive(20), adaptive(20), adaptive(20)];
      for (let y = 0; y < band.length; y++) for (let x = 0; x < band[0].length; x++) {
        let v = band[y][x];
        if (orient === 0) v -= x > 0 ? band[y][x - 1] : y > 0 ? band[y - 1][x] : 128;
        const nb = (x > 0 ? cat(band[y][x - 1]) : 0) + (y > 0 ? cat(band[y - 1][x]) : 0);
        const s = cat(v);
        bits += models[orient === 0 ? 0 : nb <= 1 ? 0 : nb <= 4 ? 1 : 2](s) + Math.max(0, s - 1) + (s ? 1 : 0);
      }
    }
    return bits / (SIZE * SIZE);
  }

  // 2022 JPEG XL Modular, simplified: 21 neighborhood groups (a flat stand-in for the MA tree),
  // each picking the best of 5 predictors, one of them self-correcting; adaptive coding per group.
  function jxl(img) {
    const H = img.length, W = img[0].length;
    const nb = (y, x) => {
      const a = x > 0 ? img[y][x - 1] : y > 0 ? img[y - 1][x] : 128;
      const b = y > 0 ? img[y - 1][x] : a;
      const c = y > 0 && x > 0 ? img[y - 1][x - 1] : b;
      const d = y > 0 && x + 1 < W ? img[y - 1][x + 1] : b;
      return [a, b, c, d];
    };
    const SUB = [n => n[0], n => n[1], n => (n[1] + n[3]) / 2, n => n[0] + n[3] - n[1]];
    const errs = SUB.map(() => Array.from({ length: H }, () => new Float64Array(W)));
    const weighted = (y, x, n) => {
      let num = 0, den = 0;
      SUB.forEach((P, i) => {
        const e = (x > 0 ? errs[i][y][x - 1] : 0) + (y > 0 ? errs[i][y - 1][x] : 0) +
          (y > 0 && x > 0 ? errs[i][y - 1][x - 1] : 0) + (y > 0 && x + 1 < W ? errs[i][y - 1][x + 1] : 0);
        const w = 1 / (1 + e) ** 2; num += w * P(n); den += w;
      });
      return Math.round(num / den);
    };
    const PRED = [n => n[0], n => n[1], n => (n[0] + n[1]) >> 1,
      ([a, b, c]) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), a + b - c)), null];
    const group = ([a, b, c, d]) => {
      const act = Math.abs(a - c) + Math.abs(b - c) + Math.abs(d - b);
      const lvl = act === 0 ? 0 : act < 3 ? 1 : act < 6 ? 2 : act < 12 ? 3 : act < 24 ? 4 : act < 48 ? 5 : 6;
      const dir = Math.abs(a - c) > 2 * Math.abs(b - c) ? 1 : Math.abs(b - c) > 2 * Math.abs(a - c) ? 2 : 0;
      return lvl * 3 + dir;
    };
    const G = 21, cand = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = nb(y, x), wp = weighted(y, x, n);
      SUB.forEach((P, i) => (errs[i][y][x] = Math.abs(img[y][x] - P(n))));
      cand.push([group(n), PRED.map(P => (P ? P(n) : wp)), img[y][x]]);
    }
    const cost = Array.from({ length: G }, () => new Array(PRED.length).fill(0));
    cand.forEach(([g, preds, v]) => preds.forEach((p, k) => (cost[g][k] += cat(v - p))));
    const choice = cost.map(e => e.indexOf(Math.min(...e)));
    const models = Array.from({ length: G }, () => adaptive(20)), sgn = Array.from({ length: G }, () => adaptive(2));
    let bits = G * 3;
    cand.forEach(([g, preds, v], i) => {
      const r = v - (i === 0 ? 128 : preds[choice[g]]), s = cat(r);
      bits += models[g](s) + Math.max(0, s - 1) + (s ? sgn[g](r < 0 ? 1 : 0) : 0);
    });
    return bits / (SIZE * SIZE);
  }

  // Quality-100 experiment on a 16×16 color patch.
  const LUMA = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
    18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
  const CHROMA = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99]
    .concat(new Array(32).fill(99));
  const scaledTable = (base, quality) => {
    const s = quality < 50 ? 5000 / quality : 200 - 2 * quality;
    return base.map(v => Math.max(1, Math.min(255, Math.floor((v * s + 50) / 100))));
  };
  const COS = Array.from({ length: 8 }, (_, u) => Array.from({ length: 8 }, (_, x) => Math.cos((2 * x + 1) * u * Math.PI / 16)));
  const CU = u => (u === 0 ? Math.SQRT1_2 : 1);
  function dctRoundTrip(block, table) {
    const out = Array.from({ length: 8 }, () => new Array(8).fill(0));
    const co = [];
    for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) {
      let s = 0;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) s += (block[y][x] - 128) * COS[u][y] * COS[v][x];
      const q = table[u * 8 + v];
      co.push(Math.round(s * CU(u) * CU(v) / 4 / q) * q);
    }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      let s = 0;
      for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) s += CU(u) * CU(v) * co[u * 8 + v] * COS[u][y] * COS[v][x];
      out[y][x] = clamp8(s / 4 + 128);
    }
    return out;
  }
  function makePatch() {
    const rand = lcg(5), patch = [];
    for (let y = 0; y < 16; y++) {
      const row = [];
      for (let x = 0; x < 16; x++) {
        const inBall = Math.hypot(x - 10.5, y - 9.5) < 5.2;
        const n = () => gauss(rand) * 2;
        row.push(inBall ? [clamp8(214 + n() - y), clamp8(52 + n()), clamp8(46 + n())] : [clamp8(96 + 2 * y + n()), clamp8(150 + 2 * y + n()), clamp8(222 + n())]);
      }
      patch.push(row);
    }
    return patch;
  }
  // Runs the steps that are switched on and returns the decoded patch.
  function roundTrip(patch, { color, subsample, dct, quality }) {
    let planes;
    if (color) {
      const Y = [], Cb = [], Cr = [];
      patch.forEach((row, y) => row.forEach(([r, g, b], x) => {
        (Y[y] = Y[y] || [])[x] = clamp8(0.299 * r + 0.587 * g + 0.114 * b);
        (Cb[y] = Cb[y] || [])[x] = clamp8(128 - 0.168736 * r - 0.331264 * g + 0.5 * b);
        (Cr[y] = Cr[y] || [])[x] = clamp8(128 + 0.5 * r - 0.418688 * g - 0.081312 * b);
      }));
      planes = [Y, Cb, Cr];
    } else {
      planes = [0, 1, 2].map(k => patch.map(row => row.map(p => p[k])));
    }
    const chroma = k => color && k > 0;
    if (subsample && color) {
      for (const k of [1, 2]) {
        const small = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) =>
          clamp8((planes[k][2 * y][2 * x] + planes[k][2 * y][2 * x + 1] + planes[k][2 * y + 1][2 * x] + planes[k][2 * y + 1][2 * x + 1]) / 4)));
        planes[k] = small;
      }
    }
    if (dct) {
      planes = planes.map((plane, k) => {
        const table = scaledTable(chroma(k) ? CHROMA : LUMA, quality);
        const n = plane.length, out = plane.map(r => r.slice());
        for (let by = 0; by < n; by += 8) for (let bx = 0; bx < n; bx += 8) {
          const rt = dctRoundTrip(plane.slice(by, by + 8).map(r => r.slice(bx, bx + 8)), table);
          rt.forEach((r, y) => r.forEach((v, x) => (out[by + y][bx + x] = v)));
        }
        return out;
      });
    }
    if (subsample && color) {
      for (const k of [1, 2]) planes[k] = Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => planes[k][y >> 1][x >> 1]));
    }
    return patch.map((row, y) => row.map((_, x) => {
      if (!color) return [planes[0][y][x], planes[1][y][x], planes[2][y][x]];
      const Yv = planes[0][y][x], cb = planes[1][y][x] - 128, cr = planes[2][y][x] - 128;
      return [clamp8(Yv + 1.402 * cr), clamp8(Yv - 0.344136 * cb - 0.714136 * cr), clamp8(Yv + 1.772 * cb)];
    }));
  }
  function patchError(patch, decoded) {
    const err = patch.map((row, y) => row.map((p, x) => Math.max(...p.map((v, k) => Math.abs(v - decoded[y][x][k])))));
    const flat = err.flat();
    return { err, changed: flat.filter(Boolean).length, max: Math.max(...flat), mean: flat.reduce((a, b) => a + b, 0) / flat.length };
  }
  // </core>

  const IMAGES = { photo: makeImage("photo"), graphic: makeImage("graphic"), noisy: makeImage("noisy") };
  const PATCH = makePatch();
  const scoreCache = {};
  function scores(kind) {
    if (!scoreCache[kind]) {
      const img = IMAGES[kind];
      const p92 = {};
      for (let p = 1; p <= 7; p++) p92[p] = jpeg92(img, p);
      scoreCache[kind] = { p92, ls: jpegls(img), j2k: jp2k(img), xl: jxl(img) };
    }
    return scoreCache[kind];
  }

  const card = m => {
    const lane = LANES[m.lane === "both" ? "lossy" : m.lane];
    const badges = m.lane === "both"
      ? '<span class="jh-badge" style="--c:' + LANES.lossy.color + '">' + L("有损", "Lossy") + '</span><span class="jh-badge" style="--c:' + LANES.lossless.color + '">' + L("无损", "Lossless") + "</span>"
      : '<span class="jh-badge" style="--c:' + lane.color + '">' + pick(lane.name).split("（")[0].split(" (")[0] + "</span>";
    const row = (label, text) => text ? "<dt>" + label + "</dt><dd>" + pick(text) + "</dd>" : "";
    return '<article class="jh-card' + (m.key ? " key" : "") + '" data-lane="' + m.lane + '" data-year="' + m.year + '" id="jh-' + m.year + "-" + m.name[1].replace(/[^A-Za-z0-9]+/g, "-").toLowerCase() + '">' +
      '<header><span class="jh-year">' + m.year + "</span><h4>" + pick(m.name) + "</h4>" + badges + "</header>" +
      '<p class="jh-std">' + m.std + "</p><dl>" +
      row(L("难题", "Problem"), m.problem) + row(L("思路", "Idea"), m.idea) + row(L("成果", "Achieved"), m.result) +
      row(L("无损？", "Lossless?"), m.lossless) + "</dl>" +
      '<p class="jh-src">' + m.src.map(([t, u]) => '<a href="' + u + '" target="_blank" rel="noopener">' + esc(t) + "</a>").join(" · ") + "</p></article>";
  };

  // Overview strip: one row per lane, dots placed by year (1974 sits before an axis break).
  function strip() {
    const W = 760, left = 150, right = 14, x0 = left + 34, laneH = 30, top = 22;
    const lanes = ["org", "lossy", "lossless", "encoder"];
    const yearX = y => (y < 1980 ? left + 12 : x0 + (y - 1984) / (2026 - 1984) * (W - right - x0));
    const H = top + lanes.length * laneH + 24;
    let s = '<svg class="jh-strip" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + L("JPEG 里程碑时间轴", "JPEG milestone timeline") + '">';
    lanes.forEach((lane, i) => {
      const cy = top + i * laneH + laneH / 2;
      s += '<line x1="' + left + '" x2="' + (W - right) + '" y1="' + cy + '" y2="' + cy + '" stroke="#e3e8e6"/>';
      s += '<text class="jh-lane-label" x="' + (left - 8) + '" y="' + (cy + 4) + '" text-anchor="end">' + pick(LANES[lane].name).split("（")[0].split(" (")[0] + "</text>";
    });
    [1990, 2000, 2010, 2020].forEach(y => {
      s += '<line x1="' + yearX(y) + '" x2="' + yearX(y) + '" y1="' + top + '" y2="' + (top + lanes.length * laneH) + '" stroke="#eef1ef"/>' +
        '<text class="jh-tick" x="' + yearX(y) + '" y="' + (H - 6) + '" text-anchor="middle">' + y + "</text>";
    });
    s += '<text class="jh-tick" x="' + (left + 12) + '" y="' + (H - 6) + '" text-anchor="middle">1974</text>' +
      '<text class="jh-tick" x="' + (left + 25) + '" y="' + (top + lanes.length * laneH / 2 + 4) + '" text-anchor="middle">⋯</text>';
    const seen = {};
    MILESTONES.forEach((m, i) => {
      const where = lanes.filter(l => inLane(m, l));
      const key = m.year + "|" + where.join();
      const nudge = (seen[key] = (seen[key] || 0) + 1) - 1;
      const cx = yearX(m.year) + nudge * 9;
      const ys = where.map(l => top + lanes.indexOf(l) * laneH + laneH / 2);
      if (ys.length > 1) s += '<line x1="' + cx + '" x2="' + cx + '" y1="' + ys[0] + '" y2="' + ys[ys.length - 1] + '" stroke="#16282d" stroke-width="1.5"/>';
      if (m.key) s += '<text class="jh-dot-label" x="' + cx.toFixed(1) + '" y="' + (m.lane === "lossless" ? ys[0] + 20 : ys[0] - 10) + '" text-anchor="middle">' + esc(m.name[1].replace(/ \(.*\)/, "")) + "</text>";
      ys.forEach((cy, k) => {
        s += '<circle class="jh-dot" data-jh-dot="' + i + '" cx="' + cx.toFixed(1) + '" cy="' + cy + '" r="' + (m.key ? 7 : 5.5) +
          '" fill="' + LANES[where[k]].color + '" stroke="#fcfdfb" stroke-width="2"><title>' + m.year + " · " + esc(pick(m.name)) + "</title></circle>";
      });
    });
    return s + "</svg>";
  }

  const STYLE = `<style>
    .jh-strip { width: 100%; height: auto; display: block; margin: 6px 0 4px; }
    .jh-lane-label, .jh-tick { font-size: 11px; fill: var(--muted); }
    .jh-dot { cursor: pointer; }
    .jh-dot-label { font-size: 11px; font-weight: 700; fill: var(--ink); paint-order: stroke; stroke: #fcfdfb; stroke-width: 4px; stroke-linejoin: round; pointer-events: none; }
    .jh-dot:hover, .jh-dot.on { stroke: #16282d; }
    .jh-filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }
    .jh-filters button { border: 1px solid var(--line); background: var(--white); border-radius: 999px; padding: 4px 12px; font: inherit; font-size: 13px; cursor: pointer; }
    .jh-filters button[aria-pressed="true"] { background: var(--dark); color: #fff; border-color: var(--dark); }
    .jh-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
    .jh-card { border: 1px solid var(--line); border-radius: 10px; background: var(--white); padding: 12px 14px; scroll-margin-top: 80px; transition: box-shadow .2s; }
    .jh-card.key { border-color: #9fb3aa; }
    .jh-card.flash { box-shadow: 0 0 0 3px rgba(38,93,73,.35); }
    .jh-card[hidden] { display: none; }
    .jh-card header { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 8px; }
    .jh-card h4 { margin: 0; font-size: 16px; flex: 1 1 auto; }
    .jh-year { font: 700 13px var(--mono); color: var(--muted); }
    .jh-badge { font-size: 11px; border-radius: 999px; padding: 1px 8px; color: var(--ink); background: color-mix(in srgb, var(--c) 18%, white); border: 1px solid var(--c); }
    .jh-std { margin: 2px 0 6px; font-size: 12px; color: var(--muted); }
    .jh-card dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; font-size: 14px; line-height: 1.45; }
    .jh-card dt { font-weight: 700; color: var(--muted); white-space: nowrap; }
    .jh-card dd { margin: 0; }
    .jh-src { margin: 8px 0 0; font-size: 12px; }
    .jh-yes { color: #006b14; font-weight: 700; }
    .jh-no { color: #b13c1a; font-weight: 700; }
    .jh-canvases { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start; }
    .jh-canvases figure { margin: 0; }
    .jh-canvases canvas { image-rendering: pixelated; border: 1px solid var(--line); border-radius: 4px; display: block; width: 160px; height: 160px; }
    .jh-canvases figcaption { font-size: 12px; color: var(--muted); margin-top: 3px; max-width: 160px; }
    .jh-board { margin: 8px 0; font-size: 14px; }
    .jh-board .jh-row { display: grid; grid-template-columns: 170px minmax(0, 1fr) 76px; gap: 10px; align-items: center; margin: 6px 0; }
    .jh-board .jh-track { min-width: 0; }
    .jh-board .bar { height: 16px; border-radius: 0 4px 4px 0; background: #9fb3aa; min-width: 2px; }
    .jh-board .bar.best { background: var(--green); }
    .jh-board .jh-val { font-family: var(--mono); font-size: 13px; font-weight: 700; white-space: nowrap; }
    .jh-board small { display: block; color: var(--muted); font-size: 12px; }
    .jh-switches { display: flex; flex-wrap: wrap; gap: 6px 14px; }
    .jh-switches label { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; }
    @media (max-width: 560px) {
      .jh-cards { grid-template-columns: 1fr; }
      .jh-card dl { grid-template-columns: 1fr; }
      .jh-canvases canvas { width: 140px; height: 140px; }
      .jh-board .jh-row { grid-template-columns: 116px minmax(0, 1fr) 64px; gap: 6px; }
      .jh-canvases canvas { width: 120px; height: 120px; }
      .jh-canvases figcaption { max-width: 120px; }
    }
  </style>`;

  const yes = t => '<span class="jh-yes">' + t + "</span>", no = t => '<span class="jh-no">' + t + "</span>";

  registerModule({
    id: "jpeg",
    part: "lossy",
    order: 5,
    track: "transform",
    title: ["JPEG 的历史，以及它何时能无损", "JPEG through history, and when it can be lossless"],
    summary: [
      "从 1974 年的 DCT 到 2025 年的 JPEG AI：每一代解决了上一代的什么问题，以及 JPEG 家族里哪些成员、用什么办法做到逐像素无损。",
      "From the 1974 DCT to 2025's JPEG AI: what each generation fixed in the one before, and which members of the JPEG family are exactly lossless, and how.",
    ],
    needs: ["quantization", "prediction", "wavelet", "nearlossless"],
    milestones: ["dct", "jpeg", "jpeg-ls", "jpeg-2000", "jpeg-xr", "jpeg-xl", "jpeg-ai"],

    render() {
      const filters = [
        ["all", L("全部", "All")], ["lossless", L("无损这条线", "The lossless thread")],
        ["lossy", L("有损标准", "Lossy standards")], ["encoder", L("更好的编码器", "Better encoders")], ["org", L("人与软件", "People and software")],
      ];
      return {
        idea: `${STYLE}
          <p>${L(
            "“JPEG” 其实是一个委员会的名字：联合图像专家组。我们每天用的 .jpg 只是它 1992 年的第一个标准。之后它又发布了 JPEG-LS、JPEG 2000、JPEG XR、JPEG XT、JPEG XS、JPEG XL、JPEG AI。每一代都在补上一代的某个短板。",
            "“JPEG” is really the name of a committee, the Joint Photographic Experts Group. The everyday .jpg is just its first standard, from 1992. Since then it has published JPEG-LS, JPEG 2000, JPEG XR, JPEG XT, JPEG XS, JPEG XL and JPEG AI, each one patching a weak spot of an earlier one.")}</p>
          ${strip()}
          ${legend(Object.values(LANES).map(l => ['<i style="background:' + l.color + ';border-radius:50%"></i>', pick(l.name)]).concat([[
            '<i style="background:none;border:0;border-left:2px solid #16282d;width:0;border-radius:0"></i>', L("竖线连起来 = 同一个标准有损和无损都能做；大圆点 = 关键一步", "a vertical line = one standard doing both lossy and lossless; big dot = a key step")]]))}
          <p class="toy-hint">${L("点任意圆点，跳到下面对应的卡片。", "Click any dot to jump to its card below.")}</p>
          <div class="jh-filters" role="group" aria-label="${L("筛选", "Filter")}">
            ${filters.map(([k, label], i) => '<button type="button" data-jh-filter="' + k + '" aria-pressed="' + (i === 0) + '">' + label + "</button>").join("")}
          </div>
          <div class="jh-cards">${MILESTONES.map(card).join("")}</div>

          <h3>${L("JPEG 什么时候能无损？", "When can JPEG be lossless?")}</h3>
          <p>${L(
            `${term("lossless", "无损")}指解码出来的每个像素都和原图一模一样。一句话答案：<b>你平时见到的 .jpg 从来不是无损的，质量调到 100 也不是</b>；从 1992 年起，标准里一直另有无损的路，只是走的不是 DCT。`,
            `${term("lossless", "Lossless")} means every decoded pixel equals the original exactly. The short answer: <b>the everyday .jpg is never lossless, not even at quality 100</b>; but since 1992 the standards have always offered a separate lossless route, one that does not go through the DCT.`)}</p>
          ${table([L("年份", "Year"), L("标准 / 模式", "Standard / mode"), L("无损？", "Lossless?"), L("靠什么", "How")], [
            ["1992", L("JPEG 的 DCT 模式（常见 .jpg）", "JPEG DCT modes (the everyday .jpg)"), no(L("否", "No")), L(`${term("ycbcr")}换算、DCT 系数、反变换输出都要取整；通常还有${term("chroma-subsampling")}`, `rounding in the ${term("ycbcr")} conversion, the DCT coefficients and the inverse transform output; usually ${term("chroma-subsampling")} too`)],
            ["1992", L("JPEG 无损模式", "JPEG lossless mode"), yes(L("是", "Yes")), L("用邻居预测 + 对整数残差做 Huffman 或算术编码", "neighbor prediction + Huffman or arithmetic coding of integer residuals")],
            ["1992", L("JPEG 分层模式", "JPEG hierarchical mode"), yes(L("可选", "Optional")), L("DCT 层之后再加一层无损差值", "DCT layers followed by a final lossless difference layer")],
            ["1998", "JPEG-LS", yes(L("是（也可近无损）", "Yes (or near-lossless)")), L(`MED 预测 + 365 个上下文 + ${term("golomb-rice")}`, `MED prediction + 365 contexts + ${term("golomb-rice", "Golomb–Rice codes")}`)],
            ["2000", "JPEG 2000", yes(L("是", "Yes")), L(`可逆整数 5/3 小波（${term("integer-lifting")}）`, `reversible integer 5/3 wavelet (${term("integer-lifting")})`)],
            ["2009", "JPEG XR", yes(L("是", "Yes")), L("可逆整数块变换", "reversible integer block transform")],
            ["2016", "JPEG XT", yes(L("是", "Yes")), L("旧 JPEG 底图 + 残差层", "legacy JPEG base + residual layer")],
            ["2019 / 2022", "JPEG XS", L("2019 版" + term("visually-lossless", "视觉无损") + "；2022 版起" + yes("是"), "2019: " + term("visually-lossless") + "; 2022 on: " + yes("yes")), L("后续版本加入无损档", "a lossless profile added in later editions")],
            ["2022", "JPEG XL", yes(L("是，两种", "Yes, two kinds")), L(`Modular 模式像素无损；旧 JPEG 无损${term("transcoding", "转码")}`, `Modular mode (pixel-exact); lossless ${term("transcoding")} of old JPEGs (file-exact)`)],
            ["2025", "JPEG AI", no(L("否", "No")), L("只做有损的学习型编码", "learned coding, lossy only")],
          ])}
          ${note("key", "<p>" + L(
            "无损的关键是：<b>每一步都只在整数上做、并且可以精确撤销</b>。预测（1992、1998）天然满足：解码器算出同样的预测，加上整数残差就回来了。变换要满足它，必须改成整数 lifting（2000、2009）。分层/残差层（1992、2016）则是先给一张有损图，再把差值一个不落地补上。",
            "The key to lossless coding is that <b>every step works on integers and can be undone exactly</b>. Prediction (1992, 1998) gets this for free: the decoder computes the same prediction and adds back the integer residual. A transform only gets it after being rebuilt from integer lifting steps (2000, 2009). Layered or residual coding (1992, 2016) first sends a lossy image, then sends the difference in full.") + "</p>")}`,

        play: `
          <div class="toy" data-jh-q100>
            <h3>${L("实验 1：质量 100 是无损吗？", "Experiment 1: is quality 100 lossless?")}</h3>
            ${guide({
              shows: L(
                "一块 16×16 的彩色图（蓝天前一个红球），走一遍常见 JPEG 的流程，再解码回来。三个开关分别控制三个会丢信息的步骤。看右边的误差图：只要有一个格子不是黑的，就不是无损。",
                "A 16×16 color patch (a red ball against blue sky) goes through the everyday JPEG pipeline and back. The three switches control the three steps that can lose information. Watch the error map on the right: if any cell is not black, it is not lossless."),
              tries: [
                { do: L("先看默认：质量 100，三个步骤全开（这就是“最高质量”保存的 .jpg）。", "Start with the default: quality 100, all three steps on (this is a .jpg saved at “maximum quality”)."),
                  see: L("256 个像素里 254 个变了，球的边缘最多差 118：颜色只按 2×2 存了一份，红和蓝在边界处被平均成了别的颜色。", "254 of the 256 pixels change, by up to 118 along the ball's edge: color was stored once per 2×2, so red and blue get averaged into some other color at the boundary.") },
                { do: L("关掉“色度抽样”。", "Turn off “Chroma subsampling”."),
                  see: L("最大误差降到 3，但仍有 207 个像素变了：剩下的是取整误差。", "The max error drops to 3, yet 207 pixels still change: what remains is rounding error."),
                  set: { target: "[data-jh-sub]", value: "click" } },
                { do: L("再关掉“DCT + 量化”。", "Now also turn off “DCT + quantization”."),
                  see: L("只剩 RGB↔YCbCr 来回换算，仍有 195 个像素差 1：换算系数是小数，存成整数就得取整。", "Only the RGB↔YCbCr round trip is left, and 195 pixels are still off by 1: the conversion factors are fractions, and storing integers means rounding."),
                  set: { target: "[data-jh-dct]", value: "click" } },
                { do: L("最后关掉“颜色换算”，并打开“DCT + 量化”（直接对 R、G、B 做 DCT）。", "Finally turn off “Color conversion” and turn “DCT + quantization” back on (DCT straight on R, G, B)."),
                  see: L("仍有 64 个像素差 1：即使所有步长都是 1，DCT 系数是无理数，取整后再反变换回不到原来的整数。", "64 pixels are still off by 1: even with every step equal to 1, DCT coefficients are irrational numbers, and after rounding, the inverse transform cannot land back on the original integers.") },
              ],
              reassure: L("只看两件事：误差图是不是全黑，以及“变动的像素”是不是 0。", "Watch just two things: is the error map all black, and is “pixels changed” 0?"),
            })}
            <div class="toy-row">
              <label><span>${L("JPEG 质量", "JPEG quality")} <output></output></span><input type="range" min="50" max="100" value="100" data-jh-quality></label>
            </div>
            <div class="jh-switches">
              <label><input type="checkbox" checked data-jh-color> ${L("颜色换算 RGB→YCbCr", "Color conversion RGB→YCbCr")}</label>
              <label><input type="checkbox" checked data-jh-sub> ${L("色度抽样 4:2:0", "Chroma subsampling 4:2:0")}</label>
              <label><input type="checkbox" checked data-jh-dct> ${L("DCT + 量化", "DCT + quantization")}</label>
            </div>
            <div class="jh-canvases">
              <figure><canvas width="16" height="16" data-jh-orig></canvas><figcaption>${L("原图", "Original")}</figcaption></figure>
              <figure><canvas width="16" height="16" data-jh-dec></canvas><figcaption>${L("解码后", "Decoded")}</figcaption></figure>
              <figure><canvas width="16" height="16" data-jh-err></canvas><figcaption>${L("误差（黑 = 完全相同，越亮差得越多）", "Error (black = identical; brighter = further off)")}</figcaption></figure>
            </div>
            <div class="stat-row" data-jh-q100-stats></div>
            <p class="explain" data-jh-q100-explain></p>
          </div>

          <div class="toy" data-jh-board>
            <h3>${L("实验 2：同一张图，四代无损方法", "Experiment 2: one image, four generations of lossless coding")}</h3>
            ${guide({
              shows: L(
                "对同一张 128×128 灰度图，分别用每一代无损方法的核心思想压缩，比较每像素要多少比特（原图 8 比特）。这些是本页自己写的简化实现，用来看趋势，不是真实编解码器的成绩。",
                "The same 128×128 grayscale image is compressed with the core idea of each generation's lossless method, and we compare bits per pixel (the raw image is 8). These are simplified re-implementations written for this page, meant to show trends, not to benchmark the real codecs."),
              tries: [
                { do: L("先看“照片”。", "Start with “Photo”."),
                  see: L("从 8 降到约 3.5：最大的一步发生在 1992 年，只靠“用邻居猜”。1998 年的上下文再省约 6%。2000 年没有更小（3.44 对 3.28），它换来的是同一个文件可以截断成预览。2022 年和 1998 年差不多：照片里的传感器噪声猜不出来，谁都省不掉。", "From 8 down to about 3.5: the biggest step was in 1992, just from guessing with neighbors. 1998's contexts save about 6% more. 2000 is not smaller (3.44 against 3.28); what it bought was a file that can be cut short into a preview. 2022 is about level with 1998: the sensor noise in a photo cannot be predicted, so no method can remove it.") },
                { do: L("换成“图形”（平坦色块和文字）。", "Switch to “Graphic” (flat panels and text)."),
                  see: L("差距一下拉开：1998 年的游程模式和上下文把平坦区域压到几乎不花比特，比 1992 年小一半多，2022 年再小一半；2000 年的小波反而最差，因为锐利边缘会在每层细节里都留下系数。", "Now the gap opens: 1998's run mode and contexts make flat areas nearly free, less than half of 1992's cost, and 2022 halves that again; 2000's wavelet is worst here, because sharp edges leave coefficients in every detail layer."),
                  set: { target: "[data-jh-img]", value: "graphic" } },
                { do: L("换成“噪声”。", "Switch to “Noisy”."),
                  see: L("所有方法都挤在 5.6–5.8 左右：噪声没有规律可猜，这是熵定下的底线，哪一代都突破不了。", "Every method lands around 5.6–5.8: noise has no pattern to guess, so entropy sets a floor that no generation can break."),
                  set: { target: "[data-jh-img]", value: "noisy" } },
                { do: L("回到“照片”，拖动 1992 年的预测器编号 1–7。", "Go back to “Photo” and drag the 1992 predictor number from 1 to 7."),
                  see: L("不同公式差到 0.5 比特左右；这张图上 7 最好，4（A+B−C）最差。1992 年的编码器得替整张图挑一个，挑错了就吃亏。1998 年改成逐像素自动选。", "The formulas differ by up to about 0.5 bits; on this image 7 is best and 4 (A+B−C) is worst. A 1992 encoder must pick one for the whole image and pays when it picks badly. 1998 made the choice automatic, pixel by pixel."),
                  set: { target: "[data-jh-img]", value: "photo" } },
              ],
              reassure: L("只看柱子的长短：越短越省。中间那张“残差”图越暗，说明猜得越准。", "Just compare bar lengths: shorter is cheaper. The darker the residual image in the middle, the better the guesses."),
            })}
            <div class="toy-row">
              <label><span>${L("测试图", "Test image")}</span>
                <select data-jh-img>
                  <option value="photo">${L("照片（平滑 + 轻微噪声）", "Photo (smooth + light noise)")}</option>
                  <option value="graphic">${L("图形（色块 + 文字）", "Graphic (flat panels + text)")}</option>
                  <option value="noisy">${L("噪声（强噪声照片）", "Noisy (photo with heavy noise)")}</option>
                </select></label>
              <label><span>${L("1992 年预测器", "1992 predictor")} <output></output></span><input type="range" min="1" max="7" value="7" data-jh-pred></label>
            </div>
            <div class="jh-canvases">
              <figure><canvas width="128" height="128" data-jh-board-img></canvas><figcaption>${L("测试图", "Test image")}</figcaption></figure>
              <figure><canvas width="128" height="128" data-jh-board-res></canvas><figcaption data-jh-res-cap></figcaption></figure>
            </div>
            <div class="jh-board" data-jh-bars></div>
            <p class="explain" data-jh-board-explain></p>
            ${note("example", "<p>" + L(
              "真实成绩（Weinberger 等，2000，17 张测试图）：1992 无损 JPEG（Huffman）4.08 比特/样本，算术编码版 3.40，JPEG-LS 3.19，CALIC 3.06。和这里的趋势一致：1992 → 1998 是最大的一跳，之后每一步只多省几个百分点。",
              "Published numbers (Weinberger et al., 2000, 17 test images): 1992 lossless JPEG with Huffman coding 4.08 bits/sample, with arithmetic coding 3.40, JPEG-LS 3.19, CALIC 3.06. The same trend as here: 1992 → 1998 is the big jump, and later steps save a few percent each.") + "</p>")}
          </div>`,

        buildTitle: L("代码：两代无损 JPEG 的核心循环", "Code: the core loops of two generations of lossless JPEG"),
        build: `
          <p>${L(
            "1992 年的无损模式：每个像素先猜，再把“猜错了多少”分成“大小类别 SSSS”加“具体位”两部分。类别用 Huffman 码，具体位原样写。解码器按同样顺序做同样的预测，再加回残差。",
            "The 1992 lossless mode: guess each pixel, then split “how wrong the guess was” into a size class SSSS plus that many raw bits. The class is Huffman-coded and the bits are written as they are. The decoder makes the same prediction in the same order and adds the residual back.")}</p>
          ${pseudo([
            "for each pixel x in raster order:          // A = left, B = up, C = up-left",
            "  P = predictor[k](A, B, C)                // k = 1..7, one choice per image",
            "  r = x − P                                // an integer: nothing rounded",
            "  SSSS = number of bits in |r|             // size class 0..16",
            "  emit huffman[SSSS]                       // one table for the whole image",
            "  emit the low SSSS bits of r              // negative r: of r − 1",
          ], { title: L("1992 · 无损 JPEG", "1992 · lossless JPEG") })}
          <p>${L(
            "1998 年的 JPEG-LS 改了三处：预测器自己会看边缘；统计按邻域分开；每个邻域会记住自己平均猜偏了多少，并在下一次扣掉。",
            "1998's JPEG-LS changed three things: the predictor looks at edges by itself, the statistics are kept per neighborhood, and each neighborhood remembers how far off it has been on average and subtracts that next time.")}</p>
          ${pseudo([
            "for each pixel x:",
            "  ctx = quantize(D−B, B−C, C−A)             // 365 neighborhood types",
            "  if ctx is flat: code the run length; continue",
            "  P = MED(A, B, C) + bias[ctx]              // min/max at an edge, A+B−C otherwise",
            "  e = x − P",
            "  k = smallest k with N[ctx]·2^k ≥ A[ctx]   // the typical |e| in this context",
            "  emit golomb_rice(map(e), k)",
            "  A[ctx] += |e|;  N[ctx] += 1;  update bias[ctx]",
          ], { title: L("1998 · JPEG-LS（核心）", "1998 · JPEG-LS (core)") })}
          <p>${L(
            "JPEG XL 的“旧 JPEG 无损转码”不碰像素：它把旧文件里已经取整好的整数 DCT 系数原样取出，用更好的上下文模型和熵编码重新写，同时记下重建原文件所需的少量信息。省下的约 20% 全部来自“写法”。",
            "JPEG XL's lossless JPEG transcoding never touches pixels: it takes the old file's already-rounded integer DCT coefficients as they are, rewrites them with better context modeling and entropy coding, and keeps the few extra facts needed to rebuild the original file. The roughly 20% saving comes entirely from how the numbers are written.")}</p>`,

        remember: [
          L("JPEG 是委员会；1992 年的 .jpg 只是第一个标准。", "JPEG is a committee; the 1992 .jpg is only its first standard."),
          L("DCT 版 JPEG 即使质量 100 也不是无损：颜色换算、DCT 系数和反变换都要取整，通常还有色度抽样。", "DCT-based JPEG is not lossless even at quality 100: color conversion, DCT coefficients and the inverse transform all round, and chroma is usually subsampled."),
          L("无损需要整数上可精确撤销的步骤：预测（1992、1998）、整数小波 / 整数块变换（2000、2009）、或底图 + 残差（1992 分层、2016 XT）。", "Lossless needs steps that undo exactly on integers: prediction (1992, 1998), integer wavelets or block transforms (2000, 2009), or base image + residual (1992 hierarchical, 2016 XT)."),
          L("1992 → 1998 是无损上最大的一跳（4.08 → 3.19 比特/样本）；之后的进步更多体现在功能上：可截断、HDR、向后兼容、旧 JPEG 转码。", "1992 → 1998 was the biggest lossless jump (4.08 → 3.19 bits/sample); later progress shows more as features: truncatable streams, HDR, backward compatibility, transcoding of old JPEGs."),
          L("标准只规定解码器；mozjpeg、Guetzli、jpegli 在不改格式的前提下让旧 JPEG 更小。", "Standards fix only the decoder; mozjpeg, Guetzli and jpegli made the old format smaller without changing it."),
        ],
        check: [
          {
            q: L("用看图软件把照片存成质量 100 的 JPEG，它是无损的吗？", "You save a photo as a quality-100 JPEG in an image editor. Is it lossless?"),
            options: [L("是，质量 100 就是无损", "Yes, quality 100 means lossless"), L("否，取整和色度抽样仍会改变像素", "No, rounding and chroma subsampling still change pixels"), L("取决于图片大小", "It depends on the image size")],
            answer: 1,
            why: L("质量 100 只让量化步长都变成 1。颜色换算、DCT 系数、反变换输出仍要取整，多数软件还默认 4:2:0 色度抽样。", "Quality 100 only makes every quantization step 1. The color conversion, the DCT coefficients and the inverse transform output are still rounded, and most software also subsamples chroma 4:2:0 by default."),
          },
          {
            q: L("1992 年的 JPEG 标准用什么做无损？", "What does the 1992 JPEG standard use for lossless coding?"),
            options: [L("步长全为 1 的 DCT", "A DCT with all steps equal to 1"), L("用左、上、左上邻居预测，再编码整数残差", "Prediction from the left, upper and upper-left neighbors, then coding the integer residual"), L("小波变换", "A wavelet transform")],
            answer: 1,
            why: L("无损模式完全不用 DCT：7 个预测公式选一个，残差用 Huffman 或算术编码。", "The lossless mode uses no DCT at all: one of 7 predictors, with the residual coded by Huffman or arithmetic coding."),
          },
          {
            q: L("小波里有除法，JPEG 2000 为什么还能无损？", "Wavelets involve division, so how can JPEG 2000 be lossless?"),
            options: [L("它用浮点数存所有系数", "It stores all coefficients as floating-point numbers"), L("5/3 小波由整数 lifting 步骤组成，正反向用同样的取整规则，可以精确撤销", "The 5/3 wavelet is built from integer lifting steps that round the same way forward and backward, so they undo exactly"), L("它只对小图无损", "It is only lossless for small images")],
            answer: 1,
            why: L("每个 lifting 步骤都是“加上一个由别的样本算出的取整值”，逆过程减去同一个值即可。", "Each lifting step adds a rounded value computed from other samples; the inverse just subtracts the same value."),
          },
          {
            q: L("把一张旧 .jpg 无损转码成 JPEG XL，再转回来，得到的是什么？", "You losslessly transcode an old .jpg to JPEG XL and back. What do you get?"),
            options: [L("相机拍下的原始像素", "The camera's original pixels"), L("和原来那个 .jpg 一字节不差的文件", "A file identical, byte for byte, to the original .jpg"), L("一张质量略低的 JPEG", "A slightly lower-quality JPEG")],
            answer: 1,
            why: L("转码保留的是旧 JPEG 的整数系数，所以能还原那个文件；当初 JPEG 有损压缩丢掉的信息早就没了。", "Transcoding keeps the old JPEG's integer coefficients, so it can rebuild that file; whatever the original lossy JPEG threw away is long gone."),
          },
          {
            q: L("实验 2 里，为什么“噪声”图上四代方法几乎一样？", "In Experiment 2, why do all four generations score about the same on the “Noisy” image?"),
            options: [L("代码有错", "A bug"), L("噪声无法从邻居猜出，它的熵是谁都省不掉的底线", "Noise cannot be guessed from neighbors; its entropy is a floor no method can get under"), L("噪声图更小", "The noisy image is smaller")],
            answer: 1,
            why: L("预测和上下文只能去掉可预测的部分；随机噪声的信息量必须原样付费。", "Prediction and contexts can only remove what is predictable; the information in random noise has to be paid for in full."),
          },
        ],
      };
    },

    mount(root) {
      // Timeline: filters and dot → card jumps.
      const cards = [...root.querySelectorAll(".jh-card")];
      const filterBar = root.querySelector(".jh-filters");
      filterBar.addEventListener("click", event => {
        const button = event.target.closest("[data-jh-filter]");
        if (!button) return;
        filterBar.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
        const lane = button.dataset.jhFilter;
        cards.forEach((c, i) => (c.hidden = lane !== "all" && !inLane(MILESTONES[i], lane)));
      });
      root.querySelector(".jh-strip").addEventListener("click", event => {
        const dot = event.target.closest("[data-jh-dot]");
        if (!dot) return;
        const target = cards[Number(dot.dataset.jhDot)];
        if (target.hidden) filterBar.querySelector('[data-jh-filter="all"]').click();
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.classList.add("flash");
        setTimeout(() => target.classList.remove("flash"), 1600);
      });

      const paint = (canvas, w, h, rgbAt) => {
        const context = canvas.getContext("2d");
        const frame = context.createImageData(w, h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) frame.data.set([...rgbAt(y, x), 255], (y * w + x) * 4);
        context.putImageData(frame, 0, 0);
      };
      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";

      // Experiment 1.
      const q = root.querySelector("[data-jh-q100]");
      const quality = q.querySelector("[data-jh-quality]");
      const color = q.querySelector("[data-jh-color]"), sub = q.querySelector("[data-jh-sub]"), dctBox = q.querySelector("[data-jh-dct]");
      paint(q.querySelector("[data-jh-orig]"), 16, 16, (y, x) => PATCH[y][x]);
      const drawQ = () => {
        sub.disabled = !color.checked;
        const opts = { color: color.checked, subsample: color.checked && sub.checked, dct: dctBox.checked, quality: Number(quality.value) };
        quality.closest("label").querySelector("output").textContent = quality.value;
        const decoded = roundTrip(PATCH, opts), e = patchError(PATCH, decoded);
        paint(q.querySelector("[data-jh-dec]"), 16, 16, (y, x) => decoded[y][x]);
        paint(q.querySelector("[data-jh-err]"), 16, 16, (y, x) => {
          const v = e.err[y][x];
          if (!v) return [24, 41, 45];
          const t = Math.min(1, 0.35 + Math.log2(1 + v) / 6);
          return [Math.round(24 + t * (242 - 24)), Math.round(41 + t * (166 - 41)), Math.round(45 + t * (0 - 45))];
        });
        q.querySelector("[data-jh-q100-stats]").innerHTML =
          stat(L("变动的像素", "Pixels changed"), e.changed + " / 256") +
          stat(L("最大误差", "Max error"), e.max) +
          stat(L("平均误差", "Mean error"), fmt(e.mean, 2));
        const on = [opts.color && L("颜色换算", "color conversion"), opts.subsample && L("色度抽样", "chroma subsampling"), opts.dct && L("DCT + 量化", "DCT + quantization")].filter(Boolean);
        q.querySelector("[data-jh-q100-explain]").textContent = !on.length
          ? L("什么都没做，输出就是输入：0 个像素变化。一旦打开任何一步，就会有取整。真正的无损 JPEG 绕开了这三步：它直接在整数像素上预测。", "Nothing was done, so the output is the input: 0 pixels changed. Turn on any step and rounding appears. Real lossless JPEG avoids all three: it predicts directly on integer pixels.")
          : e.changed === 0
            ? L("这次碰巧没有像素变化。换一个设置试试；在一般图像上，这一步通常会改变一些像素。", "This time no pixel happened to change. Try another setting; on typical images this step usually changes some pixels.")
            : L("开着的步骤：" + on.join("、") + "。" + e.changed + " 个像素变了，最多差 " + e.max + "。" + (opts.dct && Number(quality.value) === 100 ? "质量 100 时所有量化步长都是 1，但取整仍在。" : ""),
              "Steps on: " + on.join(", ") + ". " + e.changed + " pixels changed, by up to " + e.max + "." + (opts.dct && Number(quality.value) === 100 ? " At quality 100 every quantization step is 1, but the rounding is still there." : ""));
      };
      [quality, color, sub, dctBox].forEach(el => el.addEventListener("input", drawQ));
      [color, sub, dctBox].forEach(el => el.addEventListener("change", drawQ));
      drawQ();

      // Experiment 2.
      const b = root.querySelector("[data-jh-board]");
      const imgSel = b.querySelector("[data-jh-img]"), pred = b.querySelector("[data-jh-pred]");
      const NAMES92 = ["", "A", "B", "C", "A+B−C", "A+(B−C)/2", "B+(A−C)/2", "(A+B)/2"];
      const drawB = () => {
        const kind = imgSel.value, p = Number(pred.value), img = IMAGES[kind], s = scores(kind);
        pred.closest("label").querySelector("output").textContent = p + " · " + NAMES92[p];
        paint(b.querySelector("[data-jh-board-img]"), SIZE, SIZE, (y, x) => [img[y][x], img[y][x], img[y][x]]);
        const res = residuals92(img, p);
        paint(b.querySelector("[data-jh-board-res]"), SIZE, SIZE, (y, x) => { const v = Math.min(255, Math.abs(res[y][x]) * 12); return [v, v, v]; });
        b.querySelector("[data-jh-res-cap]").textContent = L("1992 残差 |x − P|（放大 12 倍；黑 = 猜中）", "1992 residual |x − P| (×12; black = guessed right)");
        const rows = [
          ["raw", L("原图", "Raw"), "", 8],
          ["1992", L("1992 无损 JPEG", "1992 lossless JPEG"), L("预测器 " + p + " + Huffman", "predictor " + p + " + Huffman"), s.p92[p]],
          ["1998", "1998 JPEG-LS", L("MED + 上下文 + 偏差修正", "MED + contexts + bias correction"), s.ls],
          ["2000", "2000 JPEG 2000", L("整数 5/3 小波", "integer 5/3 wavelet"), s.j2k],
          ["2022", "2022 JPEG XL", L("分组选预测器 + 自校正预测", "per-group predictors + self-correcting"), s.xl],
        ];
        const best = Math.min(...rows.slice(1).map(r => r[3]));
        b.querySelector("[data-jh-bars]").innerHTML = rows.map(([, name, how, v]) =>
          '<div class="jh-row"><span>' + name + (how ? "<small>" + how + "</small>" : "") + '</span><div class="jh-track"><div class="bar' + (v === best ? " best" : "") + '" style="width:' + (v / 8 * 100).toFixed(1) + '%"></div></div><span class="jh-val">' + v.toFixed(2) + " bpp<small>" + (8 / v).toFixed(1) + ":1</small></span></div>").join("");
        const bestP = Object.entries(s.p92).sort((x, y) => x[1] - y[1])[0][0];
        const gain = Math.round((1 - s.ls / s.p92[bestP]) * 100);
        b.querySelector("[data-jh-board-explain]").textContent = L(
          "1992 年对这张图最好的预测器是 " + bestP + "（" + s.p92[bestP].toFixed(2) + " bpp），你选的是 " + p + "。" +
            (gain > 0 ? "1998 年比 1992 年的最佳选择再省 " + gain + "%。" : "这里 1998 年并不比 1992 年的最佳选择更省：噪声里没有上下文能利用的规律。"),
          "For this image the best 1992 predictor is " + bestP + " (" + s.p92[bestP].toFixed(2) + " bpp); you picked " + p + ". " +
            (gain > 0 ? "1998 saves another " + gain + "% over the best 1992 choice." : "Here 1998 is no cheaper than the best 1992 choice: noise has no structure for contexts to use."));
      };
      imgSel.addEventListener("change", drawB);
      imgSel.addEventListener("input", drawB);
      pred.addEventListener("input", drawB);
      drawB();
    },
  });
})();
