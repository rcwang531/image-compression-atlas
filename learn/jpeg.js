"use strict";

defineTerms({
  ycbcr: {
    zh: ["YCbCr 颜色", "把 RGB 改写成一个亮度 Y 和两个色差 Cb（偏蓝）、Cr（偏红）。人眼对亮度细节敏感、对颜色细节迟钝，所以 .jpg 通常先做这一步，再把颜色存得粗一些。换算系数是小数，存回整数时要取整。"],
    en: ["YCbCr color", "RGB rewritten as one brightness channel Y and two color-difference channels, Cb (blue-ish) and Cr (red-ish). Eyes see fine detail in brightness but not in color, so a .jpg normally converts first and then stores color more coarsely. The conversion factors are fractions, so storing the result as integers means rounding.", "YCbCr"],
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
    { year: 1974, lane: "org", std: "Ahmed, Natarajan & Rao",
      name: ["DCT：用波纹图样描述像素块", "The DCT: describing pixels with wave patterns"],
      before: ["相邻的数值很像，已有几种变换能利用这一点。其中最好的一种（KLT）取决于数据的统计规律，又没有通用的快速算法。", "Neighboring values are alike, and several transforms could already use that. The best one (the KLT) depends on the statistics of the data and has no general fast algorithm."],
      idea: ["用一组固定的余弦波纹图样，从完全平坦到很细的条纹，而且可以快速计算。在相邻数值相关的统计模型上，效果几乎和 KLT 一样好。论文面向的是模式识别和滤波，不是照片压缩。", "Use one fixed set of cosine wave patterns, from perfectly flat to fine stripes, that can be computed fast. On a statistical model of correlated neighbors it does almost as well as the KLT. The paper was aimed at pattern recognition and filtering, not photo compression."],
      result: ["18 年后成为 JPEG 的核心。", "Eighteen years later it became the heart of JPEG."],
      src: [["Ahmed, Natarajan & Rao · Discrete Cosine Transform (1974)","https://doi.org/10.1109/T-C.1974.223784"]] },
    { year: 1986, lane: "org", std: "ISO + CCITT (ITU-T)",
      name: ["JPEG 委员会成立", "The JPEG committee forms"],
      before: ["各家公司各压各的，一家的照片文件，别家打不开。", "Every company compressed photos its own way, so one company's files would not open elsewhere."],
      idea: ["两大国际标准组织（ISO 和电信标准组织，今天的 ITU-T）合组一个“联合图像专家组”，为所有设备定一种照片格式。", "The two big international standards bodies (ISO, and the telecom body now called ITU-T) formed one Joint Photographic Experts Group to define a single photo format for every device."],
      result: ["委员会的名字后来成了文件的名字。", "The committee's name became the file's name."],
      src: [["ITU Journal 2020 · JPEG-1 history","https://www.itu.int/dms_pub/itu-s/opb/journal/S-JOURNAL-ICTS.V3I1-2020-13-PDF-E.pdf"]] },
    { year: 1988, lane: "org", std: "Copenhagen, 1987–88",
      name: ["用眼睛选方法", "Choosing the method by eye"],
      before: ["有 12 种候选方法，而误差数字和人眼的感受常常对不上。", "There were 12 candidate methods, and error numbers often disagree with what people actually see."],
      idea: ["盲测：观看者在不知道出自哪种方法的情况下给压缩图打分。基于 8×8 块 DCT 的方法胜出。", "A blind test: viewers scored compressed pictures without knowing which method made them. The method based on the DCT of 8×8 blocks won."],
      result: ["JPEG 从一开始就按“人看不看得出”来设计，而不是按数学误差。", "From the start, JPEG was designed around what people notice, not a math score."],
      src: [WALLACE] },
    { year: 1991, lane: "org", std: "Independent JPEG Group",
      name: ["免费代码", "Free code"],
      before: ["标准写在纸上没用，得有软件实现它。", "A standard on paper does nothing until software implements it."],
      idea: ["独立 JPEG 小组（IJG）免费发布了能在各种电脑上运行的代码。", "The Independent JPEG Group gave away code that ran on almost any computer."],
      result: ["任何程序都能读写 JPEG，这是它普及的一大原因。", "Any program could read and write JPEG, a big reason it spread everywhere."],
      src: [["IJG · jpeg-1 README (7 Oct 1991)","https://github.com/libjpeg-turbo/libjpeg-turbo/blob/jpeg-1/README"]] },
    { year: 1992, lane: "both", key: true, short: "JPEG", std: "T.81 (Sep 1992) · ISO/IEC 10918-1 (1994)",
      name: ["JPEG：丢掉眼睛不在乎的部分", "JPEG: throw away what the eye won't miss"],
      before: ["不压缩的彩色照片每像素 24 比特，一张 640×480 的图约 0.9 MB，对当年的硬盘和调制解调器太大。", "An uncompressed color photo takes 24 bits per pixel; a 640×480 image is about 0.9 MB, too big for the disks and modems of the day."],
      idea: ["三步丢掉看不出的信息：① 颜色通常只存亮度四分之一的细节，因为人眼主要靠明暗看细节；② 把每个 8×8 块改写成波纹图样（DCT）；③ 细条纹的权重粗略取整，因为微弱的细纹人眼很难察觉。大多数权重变成 0，写起来很省。", "Three moves that drop what you can't see: (1) usually keep color at a quarter of the detail of brightness, because eyes see detail mostly through light and dark; (2) rewrite each 8×8 block as wave patterns (the DCT); (3) round the fine-stripe weights coarsely, because faint fine ripples are hard to see. Most weights become 0, which are cheap to write."],
      result: ["每像素 1.5–2 比特通常和原图看不出差别：一张 1200 万像素的照片从 36 MB 变成 2–3 MB，约 1/16 到 1/12。", "At 1.5–2 bits per pixel the result usually looks identical to the original: a 12-megapixel photo drops from 36 MB to 2–3 MB, about 1/16 to 1/12."],
      lossless: ["这条路不行：取整是内置的，质量 100 也一样。但同一个标准另有无损模式：用左边和上方的邻居猜每个像素，只存猜错的那一点。约压到一半。", "Not this way: rounding is built in, even at quality 100. But the same standard has a separate lossless mode: guess each pixel from its left and upper neighbors and store only the small guessing error. Files shrink to about half."],
      src: [T81, WALLACE] },
    { year: 1992, lane: "org", std: "JFIF 1.02 (1992) · Exif (1995) · T.871 (2011)",
      name: ["JFIF 与 Exif：.jpg 文件", "JFIF and Exif: the .jpg file"],
      before: ["1992 标准只规定了压缩数据，没规定一个完整的文件该怎么写。", "The 1992 standard defined the compressed data, not a complete file."],
      idea: ["JFIF（1992）和相机用的 Exif（1995）给压缩数据套上外壳，写明颜色和尺寸；Exif 还记下拍摄参数。", "JFIF (1992) and, for cameras, Exif (1995) wrap the data in a file that states colors and size; Exif also records camera settings."],
      result: ["我们平时用的 .jpg 就是这种文件。", "These are the .jpg files we use every day."],
      src: [["Library of Congress · JFIF","https://loc.gov/preservation/digital/formats/fdd/fdd000018.shtml"]] },
    { year: 1998, lane: "lossless", key: true, short: "JPEG-LS", std: "T.87 (Jun 1998) · ISO/IEC 14495-1 (1999)",
      name: ["JPEG-LS：更会猜的无损压缩", "JPEG-LS: lossless coding that guesses better"],
      before: ["1992 年的无损模式整张图只用一个猜法，遇到边缘就猜错；平坦的天空和杂乱的草地也用同一套码长。", "The 1992 lossless mode used one guessing rule for the whole picture, so it guessed badly at edges, and it gave flat sky and busy grass the same code lengths."],
      idea: ["两个想法：① 会看边缘的猜法：周围像素显示有边缘时，照抄边缘同一侧的邻居，而不是跨边缘取平均；② 按邻域的“忙碌”程度给像素分类，每类单独统计，平静的区域就能用更短的码。", "Two ideas: (1) a guess that notices edges: when the nearby pixels show an edge, copy the neighbor on the same side instead of averaging across it; (2) sort pixels by how busy their neighborhood is and keep separate statistics for each kind, so calm areas get shorter codes."],
      result: ["在 17 张测试图上平均每个值 3.19 比特；1992 无损模式用常见的 Huffman 版本是 4.08，小了约 22%，用算术编码版本是 3.40，小了约 6%。而且速度快。还能做近无损：保证每个像素的误差不超过设定值。", "On 17 test images it averaged 3.19 bits per value, versus 4.08 for the 1992 mode in its common Huffman version (about 22% smaller) and 3.40 in its arithmetic-coded version (about 6% smaller). It is also fast. It can also be near-lossless: every pixel is guaranteed to stay within a set error."],
      lossless: ["能，这是它的主要用途。", "Yes, that is its main purpose."],
      src: [["Weinberger, Seroussi & Sapiro · LOCO-I (2000), Table II","https://www.sfu.ca/~jiel/courses/861/ref/LOCOI.pdf"], ["ITU-T T.87","https://www.itu.int/rec/T-REC-T.87-199806-I/en"]] },
    { year: 2000, lane: "both", key: true, short: "JPEG 2000", std: "ISO/IEC 15444-1 (Dec 2000) · T.800 (2002)",
      name: ["JPEG 2000：一个文件，任意质量", "JPEG 2000: one file, any quality"],
      before: ["JPEG 压得太狠会出现 8×8 方块；有损、无损和缩略图还得各存一个文件。", "Squeeze JPEG too hard and 8×8 squares appear, and lossy, lossless and thumbnail versions each need their own file."],
      idea: ["不再切方块，改用小波：把整张图拆成一张模糊的小图加上一层层细节，并按重要性从高到低写进文件。只读开头就得到预览，读完就是全质量。", "No more blocks: wavelets split the whole image into a small blurry version plus layers of detail, written into the file most important first. Read only the start for a preview; read it all for full quality."],
      result: ["压狠了只是变柔和，不会碎成方块；一个文件满足各种大小和质量。用于数字影院和医学影像；计算量大，网页上很少用。", "Heavy compression just softens the image instead of breaking it into squares, and one file serves every size and quality. Used in digital cinema and medical imaging; too heavy to catch on for the web."],
      lossless: ["能：它有一种小波只用整数运算，每一步都能精确撤销。", "Yes: one of its wavelets uses only whole-number steps, each of which undoes exactly."],
      src: [["ITU-T T.800","https://www.itu.int/ITU-T/recommendations/rec.aspx?id=5281"], ["Taubman · EBCOT","https://www.ee.nthu.edu.tw/~cwlin/courses/multimedia/notes/EBCOT.pdf"]] },
    { year: 2009, lane: "encoder", std: "IJG libjpeg 7 (27 Jun 2009)",
      name: ["算术编码终于能用了", "Arithmetic coding becomes usable"],
      before: ["1992 标准里就有更省的最后一步编码（算术编码，文件小 5–10%），但受专利限制，几乎没人用；IJG 写好了代码，又在 1991 年首次发布前拿掉了。", "The 1992 standard already included a better final coding step (arithmetic coding, 5–10% smaller files), but patents kept almost everyone away; the IJG had written the code and took it out before its first release in 1991."],
      idea: ["专利到期后，免费的 IJG 代码把它加了回来。", "Once the patents expired, the free IJG code put it back."],
      result: ["格式没变，只是一个老功能能用了；但很多看图软件仍不支持，所以依然少见。", "Nothing in the format changed; an old feature became usable. Many viewers still don't support it, so it remains rare."],
      src: [WALLACE] },
    { year: 2009, lane: "both", std: "T.832 (Mar 2009) · ISO/IEC 29199-2",
      name: ["JPEG XR：轻量、高精度", "JPEG XR: light and high-precision"],
      before: ["JPEG 2000 计算量大；常用的 JPEG 每种颜色最多 256 级（8 比特），存不下强光和暗部同时都有的高反差场景。", "JPEG 2000 is heavy to compute, and everyday JPEG stores at most 256 levels (8 bits) per color, too few for high-contrast scenes with bright lights and deep shadows."],
      idea: ["像 JPEG 一样用小方块，但变换全用整数、可以精确撤销；再在方块边界做一点平滑，并支持 16 位和浮点像素。", "Small blocks like JPEG, but a transform made only of whole-number steps that undo exactly, light smoothing across block borders, and support for 16-bit and floating-point pixels."],
      result: ["一个轻量编解码器同时做有损和无损；Windows 之外很少用。", "One light codec does both lossy and lossless; little used outside Windows."],
      lossless: ["能：整数变换可以精确撤销。", "Yes: the whole-number transform undoes exactly."],
      src: [["ITU-T T.832","https://www.itu.int/ITU-T/recommendations/rec.aspx?rec=9721"]] },
    { year: 2014, lane: "encoder", std: "Mozilla (Mar 2014; 2.0 Jul 2014)",
      name: ["mozjpeg：只改编码器", "mozjpeg: change only the encoder"],
      before: ["几十亿台设备里的 JPEG 解码器改不动，格式就不能变。", "Billions of devices decode JPEG, so the format cannot change."],
      idea: ["标准只规定怎么读文件，怎么写有自由。mozjpeg 挑更省比特的取整方式和文件排列，所有解码器照样能读。", "A standard only says how to read a file; writing it is up to the encoder. mozjpeg picks roundings and layouts that save bits, and every decoder still reads them."],
      result: ["文件小约 5–10%。", "Files about 5–10% smaller."],
      src: [["Mozilla Research · Introducing mozjpeg","https://research.mozilla.org/2014/03/05/introducing-the-mozjpeg-project/"], ["Mozilla Research · mozjpeg 2.0","https://research.mozilla.org/2014/07/15/mozilla-advances-jpeg-encoding-with-mozjpeg-2-0/"]] },
    { year: 2016, lane: "both", std: "ISO/IEC 18477 (Part 8: 2016)",
      name: ["JPEG XT：藏在旧文件里的新功能", "JPEG XT: new features hidden in an old file"],
      before: ["新格式会让旧软件打不开。", "New formats break old software."],
      idea: ["在普通 JPEG 里藏一层额外数据。旧软件照常显示普通图片；新软件读出这一层，得到高反差细节、透明背景或精确原图。", "Hide an extra layer inside a normal JPEG. Old viewers show the normal picture; new ones add the hidden layer for extra brightness range, transparency, or the exact original."],
      result: ["完全兼容旧软件；采用很少。", "Fully compatible with old software; rarely adopted."],
      lossless: ["能：普通 JPEG + 隐藏的差值 = 原图。", "Yes: normal JPEG + hidden difference = original."],
      src: [["JPEG · JPEG XT","https://jpeg.org/jpegxt/"]] },
    { year: 2017, lane: "encoder", std: "Google (Mar 2017)",
      name: ["Guetzli：让人眼模型当裁判", "Guetzli: a model of the eye as judge"],
      before: ["很多比特花在了人看不出的差别上。", "Many bits are spent on differences nobody can see."],
      idea: ["试很多个版本，用一个模拟人眼的程序打分，留下看起来一样里最小的那个。", "Try many versions, score each with a program that imitates human vision, and keep the smallest one that looks the same."],
      result: ["Google 的公告称文件小 35%，代码说明里写的是通常小 20–30%；每百万像素要算约 1 分钟。", "Google's announcement says 35% smaller files, its code page says typically 20–30%, and it takes about a minute per megapixel."],
      src: [["Google Research · Announcing Guetzli","https://research.google/blog/announcing-guetzli-a-new-open-source-jpeg-encoder/"]] },
    { year: 2019, lane: "lossy", std: "ISO/IEC 21122-1 (2019; 2022; 2024)",
      name: ["JPEG XS：为直播视频而生", "JPEG XS: built for live video"],
      before: ["电视台在设备之间传的是不压缩视频，线缆很贵；普通压缩要等一整帧，延迟太大。", "TV studios send uncompressed video between devices over expensive links, and ordinary compression waits for a whole frame, adding too much delay."],
      idea: ["每次只处理几行像素，步骤极简单，只求人眼看不出差别，不求文件最小。", "Compress a few lines at a time with very simple steps, aiming for no visible difference rather than the smallest file."],
      result: ["延迟不到一毫秒，小芯片就能做；用于广播。", "Delay under a millisecond, small enough for tiny chips; used in broadcasting."],
      lossless: ["第一版不能；2022 和 2024 年的新版加入了真正的无损。", "Not at first; the 2022 and 2024 editions added true lossless coding."],
      src: [["ISO/IEC 21122-1:2024","https://www.iso.org/standard/85247.html"], ["JPEG · JPEG XS","https://jpeg.org/jpegxs/"]] },
    { year: 2022, lane: "both", key: true, short: "JPEG XL", std: "ISO/IEC 18181-1 (Mar 2022)",
      name: ["JPEG XL：一个格式做所有事", "JPEG XL: one format for everything"],
      before: ["照片用 JPEG，要求一个像素都不能变的用 PNG；网上几十亿张旧 JPEG 想再压小，就得再损失一次画质。", "Photos used JPEG, exact images used PNG, and the billions of old JPEGs online could not be made smaller without losing more quality."],
      idea: ["三件事：① 方块大小可变，平坦的天空用大块，边缘用小块；② 无损模式会针对这张图，学出每种邻域用哪种猜法最好；③ 把旧 JPEG 里的数字原样取出，换更好的方式重新写，画面一点不动。", "Three things: (1) blocks of any size, big for flat sky and small at edges; (2) a lossless mode that learns, for this image, which guess works best in each kind of neighborhood; (3) take an old JPEG's numbers as they are and rewrite them more compactly, without touching the picture."],
      result: ["旧 JPEG 小约 20%，还能变回一模一样的原文件。Safari 从 2023 年起支持。", "Old JPEGs shrink about 20% and can be turned back into the identical file. Safari has supported it since 2023."],
      lossless: ["能，像素无损和文件无损都行。", "Yes, both pixel-exact and file-exact."],
      src: [["JPEG · JPEG XL","https://jpeg.org/jpegxl/"], ["Alakuijala et al. · The JPEG XL Image Coding System","https://arxiv.org/abs/2506.05987"]] },
    { year: 2023, lane: "lossless", std: "libjpeg-turbo 3.0.0 (3 Jul 2023)",
      name: ["1992 的无损模式进入主流", "The 1992 lossless mode goes mainstream"],
      before: ["最常用的 JPEG 代码库一直没实现 1992 年的无损模式，它只活在相机原始文件和医院影像里。", "The most widely used JPEG code never implemented the 1992 lossless mode, so it lived only in camera raw files and hospital imaging."],
      idea: ["主流开源库 libjpeg-turbo 3.0 加入了它，晚了 31 年。", "The mainstream open-source library libjpeg-turbo 3.0 added it, 31 years late."],
      result: ["常用工具终于能读写无损 JPEG；网页上仍然少见。", "Everyday tools can finally read and write lossless JPEG; on the web it is still rare."],
      src: [["libjpeg-turbo 3.0.0 release notes","https://github.com/libjpeg-turbo/libjpeg-turbo/releases/tag/3.0.0"]] },
    { year: 2024, lane: "encoder", std: "Google (Apr 2024)",
      name: ["jpegli：旧格式再省一截", "jpegli: more savings from the old format"],
      before: ["JPEG 格式不能改，还能更小吗？", "The JPEG format can't change; can files still get smaller?"],
      idea: ["又一个更聪明的编码器：人眼敏感的地方取整更细，不敏感的地方更粗，内部计算也更精确。", "Another smarter encoder: finer rounding where eyes notice, coarser where they don't, and more precise math inside."],
      result: ["Google 称高质量下小约 35%；所有 JPEG 软件照样能读。", "Google reports about 35% smaller files at high quality; every JPEG viewer still reads them."],
      src: [["Google Open Source Blog · Introducing Jpegli","https://opensource.googleblog.com/2024/04/introducing-jpegli-new-jpeg-coding-library.html"]] },
    { year: 2025, lane: "lossy", std: "ISO/IEC 6048-1 · T.840.1 (2025)",
      name: ["JPEG AI：让神经网络学会压缩", "JPEG AI: compression learned by neural networks"],
      before: ["人设计的图样（波纹、小波）很难同时适合天空、毛发、文字和人脸。", "Hand-designed patterns (waves, wavelets) can't fit sky, fur, text and faces equally well."],
      idea: ["用大量照片训练神经网络，让它自己学出描述图像的紧凑方式。解码网络写进标准，有轻重不同的三个，设备按能力选用，所以画质会略有差别。", "Neural networks trained on many photos learn their own compact way to describe an image. The decoding networks are fixed by the standard: three of them, from light to heavy, so a device can pick what it can run, with slightly different quality."],
      result: ["委员会称同样观感下比最好的传统标准少约 30% 比特。", "The committee reports about 30% fewer bits than the best older standards at the same visual quality."],
      lossless: ["不能，第一版只做有损。", "No, version 1 is lossy only."],
      src: [["JPEG · JPEG AI","https://jpeg.org/jpegai/"], ["ISO/IEC 6048-1:2025","https://www.iso.org/standard/88911.html"]] },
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

  /* ---------- The main line: one picture, described three ways ---------- */
  // Each way rewrites the image as SIZE × SIZE weights of unit-length patterns, keeps only the
  // largest few (the same number for all three) and rebuilds the picture from those.
  const cosTable = n => Array.from({ length: n }, (_, k) => Array.from({ length: n }, (_, t) =>
    Math.sqrt((k ? 2 : 1) / n) * Math.cos(Math.PI * (2 * t + 1) * k / (2 * n))));
  const COS_BY_SIZE = Object.fromEntries([4, 8, 16, 32, 64].map(n => [n, cosTable(n)]));
  // 2-D DCT of the n×n block at (y0, x0), read from src and written to dst; inverse = true undoes it.
  function blockDct(src, dst, y0, x0, n, inverse) {
    const C = COS_BY_SIZE[n], tmp = Array.from({ length: n }, () => new Float64Array(n));
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      let s = 0;
      for (let t = 0; t < n; t++) s += (inverse ? C[t][b] : C[b][t]) * src[y0 + a][x0 + t];
      tmp[a][b] = s;
    }
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      let s = 0;
      for (let t = 0; t < n; t++) s += (inverse ? C[t][a] : C[a][t]) * tmp[t][b];
      dst[y0 + a][x0 + b] = s;
    }
  }
  const plane = () => Array.from({ length: SIZE }, () => new Float64Array(SIZE));
  // JPEG 2000's lossy wavelet (called 9/7), one row or column: four lifting steps, then scaling.
  const LIFT = [-1.586134342, -0.05298011854, 0.8829110762, 0.4435068522], LIFT_K = 1.149604398;
  function wave1(v, inverse) {
    const n = v.length, h = n / 2, x = new Float64Array(n);
    const at = i => x[i < 0 ? -i : i >= n ? 2 * n - 2 - i : i]; // mirror at the edges
    const step = (odd, c) => { for (let i = odd; i < n; i += 2) x[i] += c * (at(i - 1) + at(i + 1)); };
    if (inverse) {
      for (let i = 0; i < h; i++) { x[2 * i] = v[i] / LIFT_K; x[2 * i + 1] = v[h + i] * LIFT_K; }
      for (let s = 3; s >= 0; s--) step(1 - s % 2, -LIFT[s]);
      return x;
    }
    x.set(v);
    for (let s = 0; s < 4; s++) step(1 - s % 2, LIFT[s]);
    const out = new Float64Array(n);
    for (let i = 0; i < h; i++) { out[i] = x[2 * i] * LIFT_K; out[h + i] = x[2 * i + 1] / LIFT_K; }
    return out;
  }
  function wave2(p, inverse) {
    const q = p.map(r => Float64Array.from(r)), sizes = [128, 64, 32, 16];
    const rows = n => { for (let y = 0; y < n; y++) q[y].set(wave1(q[y].slice(0, n), inverse)); };
    const cols = n => { for (let x = 0; x < n; x++) wave1(Float64Array.from({ length: n }, (_, y) => q[y][x]), inverse).forEach((v, y) => (q[y][x] = v)); };
    (inverse ? sizes.reverse() : sizes).forEach(n => inverse ? (cols(n), rows(n)) : (rows(n), cols(n)));
    return q;
  }
  // Keep the `count` largest weights, set the rest to 0.
  function keepLargest(w, count) {
    const out = plane();
    w.flatMap((r, y) => Array.from(r, (v, x) => [Math.abs(v), y, x])).sort((a, b) => b[0] - a[0]).slice(0, count)
      .forEach(([, y, x]) => (out[y][x] = w[y][x]));
    return out;
  }
  function threeWays(img, count) {
    const src = img.map(r => Float64Array.from(r, v => v - 128));
    const finish = (w, undo, blocks) => {
      const back = undo(keepLargest(w, count)).map(r => Array.from(r, v => clamp8(v + 128)));
      const error = back.reduce((s, r, y) => s + r.reduce((t, v, x) => t + (v - img[y][x]) ** 2, 0), 0) / SIZE ** 2;
      return { back, error: Math.sqrt(error), blocks };
    };
    const tiles = n => Array.from({ length: (SIZE / n) ** 2 }, (_, i) => [Math.floor(i / (SIZE / n)) * n, i % (SIZE / n) * n, n]);
    const forward = blocks => { const w = plane(); blocks.forEach(([y, x, n]) => blockDct(src, w, y, x, n)); return w; };
    const undoBlocks = blocks => w => { const p = plane(); blocks.forEach(([y, x, n]) => blockDct(w, p, y, x, n, true)); return p; };

    // Variable blocks: split a block in four whenever that describes it better for the same budget.
    // A weight costs min(v², t²): either its own loss if dropped, or a fixed price t² if kept.
    const bySize = Object.fromEntries([4, 8, 16, 32, 64].map(n => [n, forward(tiles(n))]));
    const choose = t2 => {
      const split = (y, x, n) => {
        let own = t2, kept = 0;
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const e = bySize[n][y + a][x + b] ** 2; if (e > t2) { own += t2; kept++; } else own += e; }
        if (n === 4) return { cost: own, kept, blocks: [[y, x, n]] };
        const h = n / 2, parts = [[0, 0], [0, h], [h, 0], [h, h]].map(([a, b]) => split(y + a, x + b, h));
        const cost = parts.reduce((s, p) => s + p.cost, 0);
        return cost < own ? { cost, kept: parts.reduce((s, p) => s + p.kept, 0), blocks: parts.flatMap(p => p.blocks) } : { cost: own, kept, blocks: [[y, x, n]] };
      };
      const all = tiles(64).map(([y, x, n]) => split(y, x, n));
      return { kept: all.reduce((s, p) => s + p.kept, 0), blocks: all.flatMap(p => p.blocks) };
    };
    let low = 0.1, high = 4000, best = null;
    for (let i = 0; i < 18; i++) {
      const t = Math.sqrt(low * high), got = choose(t * t);
      if (got.kept > count) low = t; else { high = t; best = got; }
    }
    const fixed = tiles(8), fit = (best ?? choose(high ** 2)).blocks;
    return {
      jpeg: finish(forward(fixed), undoBlocks(fixed), fixed),
      j2k: finish(wave2(src), w => wave2(w, true), []),
      xl: finish(forward(fit), undoBlocks(fit), fit),
    };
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

  // Lessons that explain each card's method, keyed by "year title-before-the-colon".
  // Lessons named in a card's title (e.g. "The DCT") are added automatically.
  const CARD_LESSONS = {
    "1988 Choosing the method by eye": ["dct"],
    "1992 JPEG": ["dct", "quantization", "huffman", "prediction"],
    "1998 JPEG-LS": ["prediction", "context"],
    "2000 JPEG 2000": ["wavelet"],
    "2009 Arithmetic coding becomes usable": ["arithmetic"],
    "2014 mozjpeg": ["quantization"],
    "2017 Guetzli": ["quantization"],
    "2022 JPEG XL": ["dct", "prediction", "context"],
    "2023 The 1992 lossless mode goes mainstream": ["prediction"],
    "2024 jpegli": ["quantization"],
    "2025 JPEG AI": ["learned"],
  };
  const card = m => {
    const lane = LANES[m.lane === "both" ? "lossy" : m.lane];
    const badges = m.lane === "both"
      ? '<span class="jh-badge" style="--c:' + LANES.lossy.color + '">' + L("有损", "Lossy") + '</span><span class="jh-badge" style="--c:' + LANES.lossless.color + '">' + L("无损", "Lossless") + "</span>"
      : '<span class="jh-badge" style="--c:' + lane.color + '">' + pick(lane.name).split("（")[0].split(" (")[0] + "</span>";
    // Each card links its own first mention of a topic that has a lesson (the DCT, wavelets, ...),
    // and ends with the lessons that explain its method: those named in its title plus CARD_LESSONS.
    const row = (label, text) => text ? '<p class="jh-line"><b>' + label + "</b>" + pick(text) + "</p>" : "";
    const lessons = [...new Set([...Object.keys(lessonTopics).filter(id => lessonTopics[id].en.test(m.name[1])),
      ...(CARD_LESSONS[m.year + " " + m.name[1].split(/[:：]/)[0]] ?? [])])].map(moduleById).filter(Boolean);
    const learn = lessons.length ? '<p class="jh-learn"><b>' + L("相关课程", "Learn the method") + "</b>" +
      lessons.map(x => '<a class="text-link" href="#learn/' + x.id + '">' + pick(x.title) + "</a>").join(L("、", " · ")) + "</p>" : "";
    return '<article class="jh-card' + (m.key ? " key" : "") + '" data-lane="' + m.lane + '" data-year="' + m.year + '" id="jh-' + m.year + "-" + m.name[1].replace(/[^A-Za-z0-9]+/g, "-").toLowerCase() + '">' +
      '<header><span class="jh-year">' + m.year + "</span><h4>" + pick(m.name) + "</h4>" + badges + "</header>" +
      linkLessons(row(L("之前的难处", "Before"), m.before) + row(L("新在哪里", "What's new"), m.idea) +
        row(L("结果", "Result"), m.result) + row(L("能无损吗？", "Lossless?"), m.lossless), "jpeg") + learn +
      '<p class="jh-src"><span>' + m.std + "</span> · " + m.src.map(([t, u]) => '<a href="' + u + '" target="_blank" rel="noopener">' + esc(t) + "</a>").join(" · ") + "</p></article>";
  };

  /* ---------- The main line and the side branches ---------- */
  // A hill under a sun, cut up the way each standard does it.
  function storyPicture(kind) {
    const hill = "M0 74 Q30 56 60 68 T120 62 V120 H0 Z";
    const scene = '<rect width="120" height="120" fill="#d5e6f3"/><circle cx="84" cy="34" r="15" fill="#f3cf63"/><path d="' + hill + '" fill="#7fa98c"/>';
    const squares = list => list.map(([x, y, n]) => '<rect x="' + x + '" y="' + y + '" width="' + n + '" height="' + n + '" fill="none" stroke="#17282d" stroke-width=".9" opacity=".75"/>').join("");
    const edges = (x, y, n) => '<g transform="translate(' + x + " " + y + ") scale(" + n / 120 + ')"><rect width="120" height="120" fill="#17282d"/><circle cx="84" cy="34" r="15" fill="none" stroke="#d3efa8" stroke-width="' + 180 / n + '"/><path d="M0 74 Q30 56 60 68 T120 62" fill="none" stroke="#d3efa8" stroke-width="' + 180 / n + '"/></g>';
    let body = scene;
    if (kind === "jpeg") body += squares(Array.from({ length: 64 }, (_, i) => [i % 8 * 15, Math.floor(i / 8) * 15, 15]));
    if (kind === "j2k") body = '<g transform="scale(.25)">' + scene + "</g>" + [[30, 0, 30], [0, 30, 30], [30, 30, 30], [60, 0, 60], [0, 60, 60], [60, 60, 60]].map(a => edges(...a)).join("") +
      squares([[0, 0, 30], [30, 0, 30], [0, 30, 30], [30, 30, 30], [60, 0, 60], [0, 60, 60], [60, 60, 60]]).replace(/#17282d/g, "#fcfdfb");
    if (kind === "xl") body += squares([[0, 0, 60], [60, 0, 15], [75, 0, 15], [90, 0, 15], [105, 0, 15], [60, 15, 15], [75, 15, 15], [90, 15, 15], [105, 15, 15], [60, 30, 15], [75, 30, 15], [90, 30, 15], [105, 30, 15], [60, 45, 15], [75, 45, 15], [90, 45, 15], [105, 45, 15],
      ...[0, 15, 30, 45, 60, 75, 90, 105].map(x => [x, 60, 15]), [0, 75, 15], [15, 75, 15], [30, 75, 15], [45, 75, 15], [60, 75, 15], [75, 75, 15], [90, 75, 15], [105, 75, 15], [0, 90, 30], [30, 90, 30], [60, 90, 30], [90, 90, 30]]);
    return '<svg viewBox="0 0 120 120" aria-hidden="true">' + body + "</svg>";
  }
  const STORY = [
    { kind: "jpeg", year: 1992, name: "JPEG", how: ["固定的小方块", "Fixed small squares"], lesson: "dct",
      text: ["人眼不容易看出细小的波纹，所以波纹越细，取整越粗；颜色通常也只保留亮度四分之一的细节。", "Eyes miss faint, fine ripples, so the finer the wave, the more coarsely its weight is rounded. Color usually keeps only a quarter of the detail of brightness."],
      more: ["大多数权重变成 0，一长串 0 几乎不占空间。一张 36 MB 的照片变成 2–3 MB，通常看不出差别。", "Most weights become 0, and a long run of zeros takes almost no space. A 36 MB photo becomes 2–3 MB and usually looks the same."] },
    { kind: "j2k", year: 2000, name: "JPEG 2000", how: ["整张图，一层层拆", "The whole picture, layer by layer"], lesson: "wavelet",
      text: ["小波把图拆成一张模糊的小图，加上几层细节。文件里先写最重要的部分，所以只读开头就是预览，一个文件能满足各种大小和质量。", "Wavelets split the picture into a small blurry copy plus layers of detail. The most important parts are written first, so the start of the file is already a preview, and one file serves every size and quality."],
      more: ["另有一种只用整数的小波，可以做到无损。它主要用在数字影院和医学影像里。", "A second wavelet uses only whole numbers, which makes it lossless. The format is used mainly in digital cinema and medical imaging."] },
    { kind: "xl", year: 2022, name: "JPEG XL", how: ["大小合适的方块 + 预测", "Squares that fit, plus prediction"], lesson: "prediction",
      text: ["平坦的天空用大块（最大 256×256），边缘用小块。预测用在两处：方块的平均亮度，以及无损模式下的每个像素；猜的规则是针对每张图学出来的。", "Flat sky gets large squares (up to 256×256), edges get small ones. Prediction is used in two places: for the average brightness of the squares, and for every pixel in lossless mode, with guessing rules learned for each picture."],
      more: ["它还能把旧 .jpg 重写得小约 20%，并能原样还原。小波只是其中一个可选工具（叫 Squeeze），用来做渐进预览和辅助有损压缩。", "It can also rewrite an old .jpg about 20% smaller and restore it exactly. Wavelets remain only as an optional tool (called Squeeze), for progressive previews and to help lossy coding."] },
  ];
  const storyCards = () => '<ol class="jh-story">' + STORY.map(m => '<li>' + storyPicture(m.kind) +
    '<div><p class="jh-year">' + m.year + "</p><h3>" + m.name + '</h3><p class="jh-how">' + pick(m.how) + "</p><p>" + pick(m.text) + "</p><p>" + pick(m.more) + "</p>" +
    '<a class="text-link" href="#learn/' + m.lesson + '">' + pick(moduleById(m.lesson).title) + " →</a></div></li>").join("") + "</ol>";
  const BRANCHES = [
    [["一个像素都不能变，还要快", "Never change a pixel, and be fast"], "JPEG-LS · 1998", ["不做变换，直接用邻居猜每个像素", "No transform: guess each pixel from its neighbors"]],
    [["保留强光和暗部的细节，计算又要轻", "Keep detail in bright light and deep shadow, cheaply"], "JPEG XR · 2009", ["小方块变换，每个像素可以存更多级亮度", "A small-block transform that stores many more brightness levels"]],
    [["加新功能，旧软件照样能打开", "Add features, yet still open in old software"], "JPEG XT · 2016", ["在普通 JPEG 里藏一层额外数据", "Hide an extra layer inside a normal JPEG"]],
    [["直播视频，几乎零延迟", "Live video with almost no delay"], "JPEG XS · 2019", ["很简单的小波，每次只处理几行", "A very simple wavelet, a few lines at a time"]],
    [["让 .jpg 更小，但格式不变", "Smaller .jpg files, same format"], "mozjpeg · Guetzli · jpegli", ["只让编码器更聪明，解码器不用改", "Only the encoder gets smarter; decoders stay the same"]],
    [["不再靠人来设计图样", "Stop designing the patterns by hand"], "JPEG AI · 2025", ["神经网络从大量照片里学出变换", "Neural networks learn the transform from many photos"]],
  ];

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
      if (m.key) s += '<text class="jh-dot-label" x="' + cx.toFixed(1) + '" y="' + (m.lane === "lossless" ? ys[0] + 20 : ys[0] - 10) + '" text-anchor="middle">' + esc(m.short || m.name[1]) + "</text>";
      ys.forEach((cy, k) => {
        s += '<circle class="jh-dot" data-jh-dot="' + i + '" cx="' + cx.toFixed(1) + '" cy="' + cy + '" r="' + (m.key ? 7 : 5.5) +
          '" fill="' + LANES[where[k]].color + '" stroke="#fcfdfb" stroke-width="2"><title>' + m.year + " · " + esc(pick(m.name)) + "</title></circle>";
      });
    });
    return s + "</svg>";
  }

  const STYLE = `<style>
    .jh-story { list-style: none; margin: 14px 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 26px; }
    .jh-branches td { font-family: inherit; font-size: 14.5px; }
    .lesson .jh-story li, .lesson .jh-story li + li { margin: 0; }
    .jh-story li { position: relative; border: 1px solid var(--line); border-radius: 10px; background: var(--white); padding: 12px; font-size: 14.5px; line-height: 1.5; }
    .jh-story li + li::before { content: "→"; position: absolute; left: -22px; top: 80px; font-size: 18px; color: var(--muted); }
    .jh-story svg { display: block; width: 100%; max-width: 190px; margin: 0 auto 10px; border-radius: 6px; }
    .jh-story h3 { margin: 0; font-size: 18px; }
    .jh-story p { margin: 6px 0 0; } .jh-story .jh-year { margin: 0; }
    .jh-story .jh-how { font-weight: 700; color: var(--green); margin-top: 2px; }
    .jh-story li > div > .text-link { display: inline-block; margin-top: 8px; }
    .jh-more { margin: 14px 0; border: 1px solid var(--line); border-radius: 9px; background: var(--white); padding: 0 14px; }
    .jh-more > summary { cursor: pointer; padding: 11px 0; font-weight: 700; color: var(--green); }
    .jh-more[open] { padding-bottom: 14px; }
    .jh-strip { width: 100%; height: auto; display: block; margin: 6px 0 4px; }
    .jh-lane-label, .jh-tick { font-size: 11px; fill: var(--muted); }
    .jh-dot { cursor: pointer; }
    .jh-dot-label { font-size: 11px; font-weight: 700; fill: var(--ink); paint-order: stroke; stroke: #fcfdfb; stroke-width: 4px; stroke-linejoin: round; pointer-events: none; }
    .jh-dot:hover, .jh-dot.on { stroke: #16282d; }
    .jh-filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }
    .jh-filters button { border: 1px solid var(--line); background: var(--white); border-radius: 999px; padding: 4px 12px; font: inherit; font-size: 13px; cursor: pointer; }
    .jh-filters button[aria-pressed="true"] { background: var(--dark); color: #fff; border-color: var(--dark); }
    .jh-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px; }
    .jh-line { margin: 6px 0 0; font-size: 14px; line-height: 1.5; }
    .jh-line b { display: block; font-size: 12px; color: var(--muted); }
    .jh-learn { margin: 8px 0 0; font-size: 14px; } .jh-learn b { display: block; font-size: 12px; color: var(--muted); font-weight: 600; }
    .jh-numbers { border: 1px solid var(--line); border-left: 4px solid var(--green); border-radius: 8px; background: var(--white); padding: 10px 14px; margin: 12px 0; font-size: 14px; line-height: 1.5; }
    .jh-numbers h4 { margin: 0 0 4px; font-size: 14px; }
    .jh-numbers p { margin: 4px 0 0; }
    .jh-card { border: 1px solid var(--line); border-radius: 10px; background: var(--white); padding: 12px 14px; scroll-margin-top: 80px; transition: box-shadow .2s; }
    .jh-card.key { border-color: #9fb3aa; }
    .jh-card.flash { box-shadow: 0 0 0 3px rgba(38,93,73,.35); }
    .jh-card[hidden] { display: none; }
    .jh-card header { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 8px; }
    .jh-card h4 { margin: 0; font-size: 16px; flex: 1 1 auto; }
    .jh-year { font: 700 13px var(--mono); color: var(--muted); }
    .jh-badge { font-size: 11px; border-radius: 999px; padding: 1px 8px; color: var(--ink); background: color-mix(in srgb, var(--c) 18%, white); border: 1px solid var(--c); }
    .jh-src { margin: 10px 0 0; font-size: 12px; color: var(--muted); }
    .jh-yes { color: #006b14; font-weight: 700; }
    .jh-no { color: #b13c1a; font-weight: 700; }
    .jh-canvases { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start; }
    .jh-canvases figure { margin: 0; }
    .jh-canvases canvas { image-rendering: pixelated; border: 1px solid var(--line); border-radius: 4px; display: block; width: 160px; height: 160px; }
        .jh-canvases figcaption { font-size: 12px; color: var(--muted); margin-top: 3px; max-width: 160px; }
    .jh-canvases.jh-wide { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .jh-canvases.jh-wide canvas { width: 100%; height: auto; }
    .jh-canvases.jh-wide figcaption { font-size: 13px; color: var(--ink); max-width: none; }
    .jh-board { margin: 8px 0; font-size: 14px; }
    .jh-board .jh-row { display: grid; grid-template-columns: 170px minmax(0, 1fr) 76px; gap: 10px; align-items: center; margin: 6px 0; }
    .jh-board .jh-track { min-width: 0; }
    .jh-board .bar { height: 16px; border-radius: 0 4px 4px 0; background: #9fb3aa; min-width: 2px; }
    .jh-board .bar.best { background: var(--green); }
    .jh-board .jh-val { font-family: var(--mono); font-size: 13px; font-weight: 700; white-space: nowrap; }
    .jh-board small { display: block; color: var(--muted); font-size: 12px; }
    .jh-switches { display: flex; flex-wrap: wrap; gap: 6px 14px; }
    .jh-switches label { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; }
    @media (max-width: 760px) {
      .jh-story { grid-template-columns: 1fr; }
      .jh-story li { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px; align-items: start; }
      .jh-story li + li::before { content: "↓"; left: 50%; top: -24px; }
    }
    @media (max-width: 560px) {
      .jh-cards { grid-template-columns: 1fr; }
      .jh-canvases canvas { width: 140px; height: 140px; }
      .jh-board .jh-row { grid-template-columns: 116px minmax(0, 1fr) 64px; gap: 6px; }
      .jh-canvases canvas { width: 120px; height: 120px; }
      .jh-canvases figcaption { max-width: 120px; }
      .jh-canvases.jh-wide { grid-template-columns: 1fr 1fr; }
    }
  </style>`;

  const yes = t => '<span class="jh-yes">' + t + "</span>", no = t => '<span class="jh-no">' + t + "</span>";

  registerModule({
    id: "jpeg",
    part: "lossy",
    order: 5,
    track: "transform",
    title: ["JPEG 家族：一条主线和几条支线", "The JPEG family: one main line and its branches"],
    summary: [
      "JPEG → JPEG 2000 → JPEG XL：三种描述画面空间结构的办法。其他成员目标不同，所以走了别的路。",
      "JPEG → JPEG 2000 → JPEG XL: three ways to describe the structure of a picture. The other members had different goals, so they took different routes.",
    ],
    tldr: [
      "照片大部分是平滑的区域，加上少量边缘，所以只要图样选得合适，大多数数字都会接近 0，可以丢掉。图样越贴合画面，文件就越小；JPEG 家族的主线，就是在找更贴合的图样。<b>JPEG</b>（1992）把图切成固定的 8×8 方块，每块写成几种波纹的混合（DCT），速度快；但每块只管自己，压得狠时方块的边界就会露出来。<b>JPEG 2000</b> 因此把 DCT 换成小波（DWT），一次描述整张图，从大的形状到细小的边缘；但它计算更重，没能在网页上取代 JPEG。<b>JPEG XL</b>（2022）又回到 DCT，这次让方块大小跟着内容变化，并先用邻居猜一部分数值，只存猜错的部分。其余成员目标不同，所以走了别的路：JPEG-LS 保证一个像素都不变，JPEG XS 让直播视频几乎没有延迟，JPEG AI 从大量照片里学出图样。",
      "A photo is mostly smooth areas with a few edges, so if you describe it with the right patterns, most of the numbers come out near 0 and can be dropped. The better the patterns fit, the smaller the file, and the main line of the JPEG family is a search for a better fit. <b>JPEG</b> (1992) cuts the picture into fixed 8×8 squares and writes each one as a mix of waves (the DCT). This is fast, but each square stands alone, so the borders show when you compress hard. <b>JPEG 2000</b> therefore replaces the DCT with wavelets (the DWT), which describe the whole picture at once, from large shapes to fine edges, but it was heavier to compute and never replaced JPEG on the web. <b>JPEG XL</b> (2022) returns to the DCT, now with squares that change size to fit the content, and guesses some values from their neighbors so that only the misses are stored. The other members had different goals, so they took different routes: JPEG-LS keeps every pixel exact, JPEG XS adds almost no delay to live video, and JPEG AI learns its patterns from photos.",
    ],
    needs: ["dct", "quantization", "prediction", "wavelet", "nearlossless"],
    milestones: ["dct", "jpeg", "jpeg-ls", "jpeg-2000", "jpeg-xr", "jpeg-xl", "jpeg-ai"],

    render() {
      const filters = [
        ["all", L("全部", "All")], ["lossless", L("无损这条线", "The lossless thread")],
        ["lossy", L("有损标准", "Lossy standards")], ["encoder", L("更好的编码器", "Better encoders")], ["org", L("人与软件", "People and software")],
      ];
      return {
        idea: `${STYLE}
          <p>${L("主线的三步。绿字是关键变化，下面是必要的细节。", "The three steps on the main line. The green line is the key change; the details follow.")}</p>
          ${storyCards()}

          <h3>${L("支线：目标不同，做法就不同", "Side branches: different goals, different methods")}</h3>
          <div class="jh-branches">${table([L("想做到什么", "The goal"), L("标准", "Standard"), L("做法", "The approach")], BRANCHES.map(([goal, name, how]) => [pick(goal), "<b>" + name + "</b>", pick(how)]))}</div>

          <h3>${L("JPEG 什么时候能无损？", "When can JPEG be lossless?")}</h3>
          <p>${L(
            `${term("lossless", "无损")}指每个像素都原样还原。简短回答：<b>平时的 .jpg 从来不是无损的，质量 100 也不是</b>，因为过程中有取整。但从 1992 年起，标准里一直另有一条无损的路。`,
            `${term("lossless", "Lossless")} means every pixel comes back exactly. Short answer: <b>the everyday .jpg never is, not even at quality 100</b>, because the process rounds numbers. But since 1992 there has always been a separate lossless route.`)}</p>
          ${note("key", "<p>" + L(
            "无损的条件只有一个：<b>每一步都能精确撤销</b>。用邻居猜像素（1992、1998）可以：解码器做同样的猜测，再加回存下的误差。变换只用整数运算时也可以（2000、2009）。或者先发有损图，再补上精确差值（1992 分层、2016）。",
            "Lossless needs just one thing: <b>every step can be undone exactly</b>. Guessing pixels from neighbors (1992, 1998) qualifies: the decoder makes the same guess and adds back the stored error. So do transforms built from whole-number steps (2000, 2009). Or send a lossy image plus the exact difference (1992 hierarchical, 2016).") + "</p>")}
          <details class="jh-more"><summary>${L("细节：每个标准能不能无损", "Details: which standards can be lossless")}</summary>
          ${table([L("年份", "Year"), L("标准 / 模式", "Standard / mode"), L("无损？", "Lossless?"), L("怎么做到（或为什么不行）", "How (or why not)")], [
            ["1992", L("JPEG 常规模式（平时的 .jpg）", "JPEG, normal mode (the everyday .jpg)"), no(L("否", "No")), L("颜色换算、波纹权重、还原像素都要取整，取整无法撤销", "colors, wave weights and pixels all get rounded, and rounding can't be undone")],
            ["1992", L("JPEG 无损模式", "JPEG lossless mode"), yes(L("是", "Yes")), L("用邻居猜每个像素，存下精确的猜错量", "guess each pixel from its neighbors, store the exact error")],
            ["1992", L("JPEG 分层模式", "JPEG hierarchical mode"), yes(L("可选", "Optional")), L("先发有损的图，最后补上和原图的精确差值", "send a lossy image, then the exact difference")],
            ["1998", "JPEG-LS", yes(L("是", "Yes")), L("更会猜：看边缘，并按邻域类型分别统计", "better guesses: edge-aware, with statistics per kind of neighborhood")],
            ["2000", "JPEG 2000", yes(L("是", "Yes")), L("只用整数运算的小波，每一步都能精确撤销", "a wavelet built from whole-number steps that undo exactly")],
            ["2009", "JPEG XR", yes(L("是", "Yes")), L("只用整数运算的块变换", "a block transform built from whole-number steps")],
            ["2016", "JPEG XT", yes(L("是", "Yes")), L("普通 JPEG + 藏起来的精确差值", "normal JPEG + a hidden exact difference")],
            ["2019 / 2022", "JPEG XS", L("2019 版否，2022 版起" + yes("是"), "2019: no; from 2022: " + yes("yes")), L("新版加入无损设置", "later editions added a lossless setting")],
            ["2022", "JPEG XL", yes(L("是", "Yes")), L("按图学出的猜法；还能把旧 JPEG 无损重写", "guesses learned for each image; can also repack old JPEGs exactly")],
            ["2025", "JPEG AI", no(L("否", "No")), L("神经网络只做有损", "neural networks, lossy only")],
          ])}
          </details>
          <details class="jh-more"><summary>${L(`细节：完整时间线，${MILESTONES.length} 个里程碑`, `Details: the full timeline, ${MILESTONES.length} milestones`)}</summary>
          <div class="jh-numbers"><h4>${L("怎么读这些数字", "How to read the numbers")}</h4>
            <p>${L(
            "<b>每像素比特数</b> = 文件大小 ÷ 像素个数。不压缩的彩色照片是 24，一张 1200 万像素的照片就是 36 MB；压到每像素 2 比特，就只有 3 MB。",
            "<b>Bits per pixel</b> = file size ÷ number of pixels. Uncompressed color is 24, so a 12-megapixel photo is 36 MB; at 2 bits per pixel it is 3 MB.")}</p>
            <p>${L(
            "标准由 ISO 和 ITU-T 两个国际标准组织发布。卡片底部的灰色小字是正式编号和出处。",
            "The standards come from ISO and ITU-T, two international standards bodies. The small gray text on each card gives official numbers and sources.")}</p>
          </div>
          ${strip()}
          ${legend(Object.values(LANES).map(l => ['<i style="background:' + l.color + ';border-radius:50%"></i>', pick(l.name)]).concat([[
            '<i style="background:none;border:0;border-left:2px solid #16282d;width:0;border-radius:0"></i>', L(
            "竖线 = 同一个标准有损无损都能做；大圆点 = 四个关键标准",
            "vertical line = one standard does both lossy and lossless; big dot = the four key standards")]]))}
          <p class="toy-hint">${L("点任意圆点，跳到下面对应的卡片。", "Click any dot to jump to its card below.")}</p>
          <div class="jh-filters" role="group" aria-label="${L("筛选", "Filter")}">
            ${filters.map(([k, label], i) => '<button type="button" data-jh-filter="' + k + '" aria-pressed="' + (i === 0) + '">' + label + "</button>").join("")}
          </div>
          <div class="jh-cards">${MILESTONES.map(card).join("")}</div>
          </details>`,

        play: `
          <div class="toy" data-jh-main>
            <h3>${L("实验 1：同样的预算，三种描述", "Experiment 1: same budget, three descriptions")}</h3>
            ${guide({
              shows: L("同一张图用三代各自的变换改写，只留下最大的那几个数字（三种方法留的一样多），再画回来。细线是方块的边界。",
                "One picture is rewritten with each generation's transform. Only the largest few numbers are kept, equally many for all three, and the picture is rebuilt from them. Thin lines show the squares."),
              tries: [
                { do: L("先看默认：只留 2% 的数字。", "Start with the default: keep only 2% of the numbers."),
                  see: L("JPEG 露出方块，平均误差 5.0。JPEG 2000 没有方块，误差 2.8。JPEG XL 在天空用大块、在边缘用小块，误差 2.9：方块大小合适，就能追上小波。",
                    "JPEG shows its squares, with a typical error of 5.0. JPEG 2000 has no squares: 2.8. JPEG XL uses large squares in the sky and small ones at edges: 2.9. Once the squares fit, they catch up with wavelets.") },
                { do: L("换成“图形”。", "Switch to “Graphic”."), set: { target: "[data-jh-main-img]", value: "graphic" },
                  see: L("锐利的边缘对谁都难，但 JPEG XL 领先最多：它把小方块都放到了文字和边框上。", "Sharp edges are hard for everyone, but JPEG XL is clearly ahead: it puts its small squares right on the text and borders.") },
                { do: L("把数字加到 10%。", "Raise the budget to 10%."), set: { target: "[data-jh-main-keep]", value: "10" },
                  see: L("现在小波反而最差：8.5，JPEG 是 6.9，JPEG XL 是 2.7。小波适合平滑的照片，不适合文字和图形。没有哪种变换永远最好。",
                    "Now wavelets do worst: 8.5, against 6.9 for JPEG and 2.7 for JPEG XL. Wavelets suit smooth photos, not text and graphics. No transform is always best.") },
              ],
              reassure: L("这里只比较变换，是为本页写的简化版，没有包括预测和最后的写文件步骤。", "This compares only the transforms, in simplified versions written for this page. Prediction and the final file-writing steps are left out."),
            })}
            <div class="toy-row">
              <label><span>${L("测试图", "Test image")}</span><select data-jh-main-img>
                <option value="photo">${L("照片", "Photo")}</option><option value="graphic">${L("图形", "Graphic")}</option></select></label>
              <label><span>${L("保留多少数字", "Numbers kept")} <output></output></span><input type="range" min="1" max="10" value="2" data-jh-main-keep></label>
              <label><input type="checkbox" checked data-jh-main-grid> ${L("显示方块", "Show the squares")}</label>
            </div>
            <div class="jh-canvases jh-wide" data-jh-main-out>
              <figure><canvas width="128" height="128"></canvas><figcaption>${L("原图", "Original")}</figcaption></figure>
              ${STORY.map(m => '<figure><canvas width="384" height="384" data-way="' + m.kind + '"></canvas><figcaption></figcaption></figure>').join("")}
            </div>
            <p class="explain" data-jh-main-explain aria-live="polite"></p>
          </div>

          <div class="toy" data-jh-q100>
            <h3>${L("实验 2：质量 100 是无损吗？", "Experiment 2: is quality 100 lossless?")}</h3>
            ${guide({
              shows: L(
            "一小块彩色图（蓝天前的红球）走一遍 JPEG 再解码回来。滑块控制取整有多粗（100 最细）；三个开关分别控制三个会丢信息的步骤。误差图里只要有一格不是黑的，就不是无损。",
            "A small color picture (a red ball against blue sky) goes through JPEG and back. The slider sets how coarsely numbers are rounded (100 = finest); the three switches turn the three lossy steps on or off. Any non-black cell in the error map means it is not lossless."),
              tries: [
                { do: L("先看默认：质量 100，三个步骤全开（这就是“最高质量”保存的 .jpg）。", "Start with the default: quality 100, all three steps on (this is a .jpg saved at “maximum quality”)."),
                  see: L(
            "256 个像素变了 254 个，球的边缘最多差 118：每 2×2 个像素只存一份颜色，红和蓝在边缘被混在一起。",
            "254 of 256 pixels change, by up to 118 at the ball's edge: one color per 2×2 pixels mixes red and blue there.") },
                { do: L("关掉“色度抽样”。", "Turn off “Chroma subsampling”."),
                  see: L("最大误差降到 3，但仍有 207 个像素变了：剩下的是取整误差。", "The max error drops to 3, yet 207 pixels still change: what remains is rounding error."),
                  set: { target: "[data-jh-sub]", value: "click" } },
                { do: L("再关掉“DCT + 量化”。", "Now also turn off “DCT + quantization”."),
                  see: L("只剩 RGB↔YCbCr 来回换算，仍有 195 个像素差 1：换算系数是小数，存成整数就得取整。", "Only the RGB↔YCbCr round trip is left, and 195 pixels are still off by 1: the conversion factors are fractions, and storing integers means rounding."),
                  set: { target: "[data-jh-dct]", value: "click" } },
                { do: L("最后关掉“颜色换算”，并打开“DCT + 量化”（直接对 R、G、B 做 DCT）。", "Finally turn off “Color conversion” and turn “DCT + quantization” back on (DCT straight on R, G, B)."),
                  see: L(
            "仍有 64 个像素差 1：波纹权重是小数，取整成整数后就回不去了。",
            "64 pixels are still off by 1: the wave weights are fractions, and rounding them to whole numbers can't be undone exactly.") },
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

          <details class="jh-more"><summary>${L("细节：四代无损方法的比较和代码", "Details: four generations of lossless coding, compared, with code")}</summary>
          <div class="toy" data-jh-board>
            <h3>${L("同一张图，四代无损方法", "One image, four generations of lossless coding")}</h3>
            ${guide({
              shows: L(
            "同一张 128×128 灰度图，用每一代无损方法的核心想法来压。柱子越短越省（原图每像素 8 比特）。这些是本页写的简化版，只看趋势。",
            "One 128×128 gray image, compressed with the core idea of each generation's lossless method. Shorter bar = fewer bits per pixel (raw = 8). These are simplified versions written for this page, to show the trend."),
              tries: [
                { do: L("先看“照片”。", "Start with “Photo”."),
                  see: L(
            "从 8 降到约 3.5，大头来自 1992 年的“用邻居猜”。1998 年再省约 6%。2000 年没有更小，它的长处是文件可以截短当预览。2022 年和 1998 年持平：相机噪声谁也猜不出来。",
            "From 8 to about 3.5, mostly thanks to 1992's guessing from neighbors. 1998 saves about 6% more. 2000 is not smaller; its strength is a file you can cut short for a preview. 2022 ties 1998: nobody can guess camera noise.") },
                { do: L("换成“图形”（平坦色块和文字）。", "Switch to “Graphic” (flat panels and text)."),
                  see: L(
            "1998 和 2022 一下领先很多：平坦区域只要说“和前面一样”，几乎不花比特。小波（2000）在锐利边缘上最吃亏。",
            "Now 1998 and 2022 pull far ahead: flat areas cost almost nothing once you can say “same as before”. The wavelet (2000) does worst on sharp edges."),
                  set: { target: "[data-jh-img]", value: "graphic" } },
                { do: L("换成“噪声”。", "Switch to “Noisy”."),
                  see: L("所有方法都挤在 5.6–5.8 左右：噪声没有规律可猜，这是熵定下的底线，哪一代都突破不了。", "Every method lands around 5.6–5.8: noise has no pattern to guess, so entropy sets a floor that no generation can break."),
                  set: { target: "[data-jh-img]", value: "noisy" } },
                { do: L("回到“照片”，拖动 1992 年的预测器编号 1–7。", "Go back to “Photo” and drag the 1992 predictor number from 1 to 7."),
                  see: L(
            "7 个公式最多差 0.5 比特左右，这张图上 7（左和上的平均）最好。1992 年整张图只能选一个公式，1998 年改成逐个像素自动选。",
            "The 7 formulas differ by up to about 0.5 bits; here 7 (average of left and above) is best. 1992 must pick one formula for the whole image; 1998 picks automatically for each pixel."),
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
            "真实成绩（JPEG-LS 设计者 2000 年的论文，17 张标准测试图，原图每个值 8 比特）：1992 无损模式 4.08 比特（Huffman 版；算术编码版 3.40），JPEG-LS 3.19 比特。和这里的趋势一样：最大的一跳在最前面。",
            "Real results (the JPEG-LS designers' 2000 paper, 17 standard test images, raw = 8 bits per value): 1992 lossless mode 4.08 bits (Huffman version; 3.40 with arithmetic coding), JPEG-LS 3.19. Same trend as here: the biggest jump came first.") + "</p>")}
          </div>
          <p>${L(
            "1992 无损模式：用邻居猜每个像素，只存猜错量。小的猜错量最常见，所以给它们最短的码。",
            "The 1992 lossless mode: guess each pixel from its neighbors and store only the error. Small errors are the most common, so they get the shortest codes.")}</p>
          ${pseudo([
            "for each pixel x, row by row, left to right: // A = left, B = up, C = up-left",
            "  P = predictor[k](A, B, C)                // k = 1..7, one choice per image",
            "  r = x − P                                // an integer: nothing rounded",
            "  size = number of bits in |r|             // 0 for an exact guess, 1 for ±1, 2 for ±2..3, …",
            "  write code[size]                         // short codes for small (common) sizes",
            "  write r itself in size bits               // which value of that size it is",
          ], { title: L("1992 · 无损 JPEG", "1992 · lossless JPEG") })}
          <p>${L(
            "1998 年的 JPEG-LS 加了几样：会看边缘的猜法；按邻域类型分别统计；如果某类邻域总是猜偏同一个方向，就自动扣掉；遇到一串相同像素时只记个数。",
            "1998's JPEG-LS adds: an edge-aware guess; separate statistics for each kind of neighborhood; an automatic correction when a kind of neighborhood keeps guessing off in the same direction; and, for a run of identical pixels, just the count.")}</p>
          ${pseudo([
            "for each pixel x:",
            "  kind = classify(neighbors)                // flat, gentle slope, edge, … (365 kinds)",
            "  if kind is perfectly flat: write how many identical pixels follow; continue",
            "  P = edge_aware_guess(A, B, C) + drift[kind]  // at an edge, copy the same-side neighbor",
            "  e = x − P",
            "  write e with a code sized for this kind's typical |e|  // calm kinds get short codes",
            "  update this kind's typical |e| and drift[kind]",
          ], { title: L("1998 · JPEG-LS（核心）", "1998 · JPEG-LS (core)") })}
          <p>${L(
            "JPEG XL 重写旧 JPEG 时不碰画面：把文件里存的数字原样取出，换更紧凑的写法，小约 20%，还能还原出原文件。",
            "JPEG XL's repacking of old JPEGs never touches the picture: it takes the stored numbers as they are and writes them more compactly, about 20% smaller, and can rebuild the original file.")}</p>
          </details>`,

        remember: [
          L("主线看最上面那一段就够了：固定的方块 → 整张图 → 大小合适的方块，再加预测。", "For the main line, reread the TL;DR at the top: fixed squares → the whole picture → squares that fit, plus prediction."),
          L("没有哪种变换永远最好：小波适合平滑的照片，大小合适的 DCT 方块更适合文字和图形。", "No transform is always best: wavelets suit smooth photos, while DCT squares that fit do better on text and graphics."),
          L("平时的 .jpg 即使质量 100 也不是无损：过程中有取整。无损需要每一步都能精确撤销。", "The everyday .jpg is not lossless even at quality 100, because numbers get rounded on the way. Lossless needs every step to undo exactly."),
        ],
        check: [
          {
            q: L("JPEG XL 的有损模式主要用哪种变换？", "Which transform does JPEG XL's lossy mode mainly use?"),
            options: [L("和 JPEG 2000 一样的小波", "Wavelets, like JPEG 2000"), L("DCT，但方块大小可变", "The DCT, with squares of varying size"), L("固定 8×8 的 DCT", "The DCT on fixed 8×8 squares")],
            answer: 1,
            why: L("它回到了 DCT，方块跟着内容变大变小。小波在它里面只是可选工具。", "It went back to the DCT, with squares that grow or shrink to fit the content. Wavelets are only an optional tool in it."),
          },
          {
            q: L("用看图软件把照片存成质量 100 的 JPEG，它是无损的吗？", "You save a photo as a quality-100 JPEG in an image editor. Is it lossless?"),
            options: [L("是，质量 100 就是无损", "Yes, quality 100 means lossless"), L("否，取整和色度抽样仍会改变像素", "No, rounding and chroma subsampling still change pixels"), L("取决于图片大小", "It depends on the image size")],
            answer: 1,
            why: L("质量 100 只让量化步长都变成 1。颜色换算、DCT 系数、反变换输出仍要取整，不少软件还默认 4:2:0 色度抽样。", "Quality 100 only makes every quantization step 1. The color conversion, the DCT coefficients and the inverse transform output are still rounded, and many programs also subsample chroma 4:2:0 by default."),
          },
          {
            q: L("1992 年的 JPEG 标准用什么做无损？", "What does the 1992 JPEG standard use for lossless coding?"),
            options: [L("步长全为 1 的 DCT", "A DCT with all steps equal to 1"), L("用左、上、左上邻居预测，再编码整数残差", "Prediction from the left, upper and upper-left neighbors, then coding the integer residual"), L("小波变换", "A wavelet transform")],
            answer: 1,
            why: L("无损模式完全不用 DCT：7 个预测公式选一个，残差用 Huffman 或算术编码。", "The lossless mode uses no DCT at all: one of 7 predictors, with the residual coded by Huffman or arithmetic coding."),
          },
          {
            q: L("小波里有除法，JPEG 2000 为什么还能无损？", "Wavelets involve division, so how can JPEG 2000 be lossless?"),
            options: [L("它用浮点数存所有系数", "It stores all coefficients as floating-point numbers"), L("它的无损小波由整数 lifting 步骤组成，正反向用同样的取整规则，可以精确撤销", "Its lossless wavelet is built from integer lifting steps that round the same way forward and backward, so they undo exactly"), L("它只对小图无损", "It is only lossless for small images")],
            answer: 1,
            why: L("每个 lifting 步骤都是“加上一个由别的样本算出的取整值”，逆过程减去同一个值即可。", "Each lifting step adds a rounded value computed from other samples; the inverse just subtracts the same value."),
          },
          {
            q: L("把一张旧 .jpg 无损转码成 JPEG XL，再转回来，得到的是什么？", "You losslessly transcode an old .jpg to JPEG XL and back. What do you get?"),
            options: [L("相机拍下的原始像素", "The camera's original pixels"), L("和原来那个 .jpg 一字节不差的文件", "A file identical, byte for byte, to the original .jpg"), L("一张质量略低的 JPEG", "A slightly lower-quality JPEG")],
            answer: 1,
            why: L("转码保留的是旧 JPEG 的整数系数，所以能还原那个文件；当初 JPEG 有损压缩丢掉的信息早就没了。", "Transcoding keeps the old JPEG's integer coefficients, so it can rebuild that file; whatever the original lossy JPEG threw away is long gone."),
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

      // The main line: same budget, three transforms.
      const main3 = root.querySelector("[data-jh-main]");
      const img3 = main3.querySelector("[data-jh-main-img]"), keep3 = main3.querySelector("[data-jh-main-keep]"), grid3 = main3.querySelector("[data-jh-main-grid]");
      const drawMain = () => {
        const img = IMAGES[img3.value], percent = Number(keep3.value), count = Math.round(SIZE * SIZE * percent / 100);
        const ways = threeWays(img, count);
        keep3.closest("label").querySelector("output").textContent = percent + "%";
        paint(main3.querySelector("canvas"), SIZE, SIZE, (y, x) => [img[y][x], img[y][x], img[y][x]]);
        STORY.forEach(m => {
          const canvas = main3.querySelector('[data-way="' + m.kind + '"]'), way = ways[m.kind];
          paint(canvas, SIZE * 3, SIZE * 3, (y, x) => { const v = way.back[Math.floor(y / 3)][Math.floor(x / 3)]; return [v, v, v]; });
          if (grid3.checked) {
            const context = canvas.getContext("2d");
            context.strokeStyle = "rgba(70,190,120,.55)";
            way.blocks.forEach(([y, x, n]) => context.strokeRect(x * 3 + .5, y * 3 + .5, n * 3, n * 3));
          }
          canvas.nextElementSibling.innerHTML = "<b>" + m.name + "</b><br>" + pick(m.how).split(/ \+|, plus/)[0] + "<br>" + L("平均误差 ", "typical error ") + way.error.toFixed(1);
        });
        main3.querySelector("[data-jh-main-explain]").textContent = L(
          "每种方法都只留 " + SIZE * SIZE + " 个数字里的 " + count + " 个。平均误差按 0–255 的亮度算，越小越像原图。",
          "Each method keeps " + count + " of " + (SIZE * SIZE).toLocaleString("en") + " numbers. The typical error is on the 0–255 brightness scale; smaller means closer to the original.");
      };
      [img3, keep3, grid3].forEach(el => el.addEventListener("input", drawMain));
      img3.addEventListener("change", drawMain);
      drawMain();

      // Is quality 100 lossless?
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

      // Four generations of lossless coding.
      const b = root.querySelector("[data-jh-board]");
      const imgSel = b.querySelector("[data-jh-img]"), pred = b.querySelector("[data-jh-pred]");
      const NAMES92 = ["", "A", "B", "C", "A+B−C", "A+(B−C)/2", "B+(A−C)/2", "(A+B)/2"];
      const drawB = () => {
        const kind = imgSel.value, p = Number(pred.value), img = IMAGES[kind], s = scores(kind);
        pred.closest("label").querySelector("output").textContent = p + " · " + NAMES92[p];
        paint(b.querySelector("[data-jh-board-img]"), SIZE, SIZE, (y, x) => [img[y][x], img[y][x], img[y][x]]);
        const res = residuals92(img, p);
        paint(b.querySelector("[data-jh-board-res]"), SIZE, SIZE, (y, x) => { const v = Math.min(255, Math.abs(res[y][x]) * 12); return [v, v, v]; });
        b.querySelector("[data-jh-res-cap]").textContent = L("1992 猜错量 |x − P|，即像素减预测值（亮度放大 12 倍；黑 = 猜得正好）", "1992 guess error |x − P|, pixel minus prediction (brightened 12×; black = exact guess)");
        const rows = [
          ["raw", L("原图", "Raw"), "", 8],
          ["1992", L("1992 无损 JPEG", "1992 lossless JPEG"), L("预测器 " + p + " + Huffman", "predictor " + p + " + Huffman"), s.p92[p]],
          ["1998", "1998 JPEG-LS", L("看边缘的猜测 + 按邻域分统计 + 纠偏", "edge-aware guess + per-neighborhood stats + drift correction"), s.ls],
          ["2000", "2000 JPEG 2000", L("整数小波（lifting）", "integer wavelet (lifting)"), s.j2k],
          ["2022", "2022 JPEG XL", L("按区域挑猜测公式 + 按最近的误差自我修正", "guessing rule picked per region + learns from its recent errors"), s.xl],
        ];
        const best = Math.min(...rows.slice(1).map(r => r[3]));
        b.querySelector("[data-jh-bars]").innerHTML = rows.map(([, name, how, v]) =>
          '<div class="jh-row"><span>' + name + (how ? "<small>" + how + "</small>" : "") + '</span><div class="jh-track"><div class="bar' + (v === best ? " best" : "") + '" style="width:' + (v / 8 * 100).toFixed(1) + '%"></div></div><span class="jh-val">' + v.toFixed(2) + L(" 比特/像素", " bits/px") + "<small>" + (8 / v).toFixed(1) + ":1</small></span></div>").join("");
        const bestP = Object.entries(s.p92).sort((x, y) => x[1] - y[1])[0][0];
        const gain = Math.round((1 - s.ls / s.p92[bestP]) * 100);
        b.querySelector("[data-jh-board-explain]").textContent = L(
          "1992 年对这张图最好的预测器是 " + bestP + "（" + s.p92[bestP].toFixed(2) + " 比特/像素），你选的是 " + p + "。" +
            (gain > 0 ? "1998 年比 1992 年的最佳选择再省 " + gain + "%。" : "这里 1998 年并不比 1992 年的最佳选择更省：噪声里没有上下文能利用的规律。"),
          "For this image the best 1992 predictor is " + bestP + " (" + s.p92[bestP].toFixed(2) + " bits per pixel); you picked " + p + ". " +
            (gain > 0 ? "1998 saves another " + gain + "% over the best 1992 choice." : "Here 1998 is no cheaper than the best 1992 choice: noise has no structure for contexts to use."));
      };
      imgSel.addEventListener("change", drawB);
      imgSel.addEventListener("input", drawB);
      pred.addEventListener("input", drawB);
      drawB();
    },
  });
})();
