"use strict";

/* Prediction from neighbors: fax, PNG, CALIC, JPEG-LS, WebP Lossless, JPEG XL. */

defineTerms({
  "run-length": {
    zh: ["游程编码", "把一串连续相同的值写成“什么值、连续几个”，例如“白 20 个、黑 5 个”，而不是逐个写出。"],
    en: ["Run-length coding", "Writing a stretch of identical values as “which value, how many in a row”, such as “20 white, 5 black”, instead of listing each one."],
  },
  "bias-cancellation": {
    zh: ["偏差修正", "预测器在某类局部情况下可能总是猜高或猜低。编码器记下这一类情况过去误差的平均值，并把它加回预测。解码器做同样的统计，所以不需要额外传输。"],
    en: ["Bias cancellation", "A predictor may keep guessing too high or too low in a certain kind of neighborhood. The coder tracks the average past error for that kind of neighborhood and adds it back to the prediction. The decoder keeps the same statistics, so nothing extra is sent."],
  },
  "golomb-rice-code": {
    zh: ["Golomb-Rice 码", "给非负整数 n 编码的简单规则：先写 n 右移 k 位后的商 q（q 个 0 再加一个 1），再原样写出 n 的最低 k 位。只用移位和计数，k 要随数据的典型大小调整。"],
    en: ["Golomb-Rice code", "A simple code for a non-negative integer n: write the quotient q = n shifted right by k bits (q zeros, then a 1), then write the lowest k bits of n as they are. It needs only shifts and counting; k is tuned to the typical size of the numbers.", "Golomb-Rice code"],
  },
  palette: {
    zh: ["调色板（索引色）", "颜色不多时，先列出图中用到的颜色，每个像素只存它在这张表里的编号。"],
    en: ["Palette (indexed color)", "When an image uses few colors, list those colors once and store each pixel as its index in that list.", "palette"],
  },
  "ma-tree": {
    zh: ["MA 树", "JPEG XL 的“元自适应”（meta-adaptive）决策树：每个节点比较已解码邻居的某个值或差值，叶子指定用哪种预测器和哪张概率表。编码器为每张图学出这棵树，并把它写进文件。"],
    en: ["MA tree", "JPEG XL's meta-adaptive decision tree: each node compares some value or difference of already-decoded neighbors, and each leaf names a predictor and a probability table. The encoder learns the tree for each image and stores it in the file.", "MA tree"],
  },
});

defineEntry("png", {
  short: ["PNG", "PNG"],
  parentNotes: {
    lz77: ["压缩部分直接用 DEFLATE，它的第一步就是 LZ77 的“回看并复制”。", "Its compression stage is DEFLATE, whose first step is LZ77's “go back and copy”."],
    huffman: ["DEFLATE 的第二步用 Huffman 码写出字面值、长度和距离。", "DEFLATE's second step writes literals, lengths, and distances with Huffman codes."],
  },
  hook: [
    "先把每一行像素改写成“和邻居差多少”，再交给通用压缩器 DEFLATE。",
    "Rewrite each row of pixels as “how far from the neighbor”, then hand it to the general-purpose compressor DEFLATE.",
  ],
  problem: () => [
    `1990 年代中期，网页上的无损图像主要是 GIF。GIF 最多 256 色，而且它用的 LZW 算法有专利纠纷。网页需要一个免费、支持真彩色和透明度、并且${term("lossless")}的格式。`,
    `In the mid-1990s, lossless images on the web were mostly GIF. GIF allows at most 256 colors, and its LZW algorithm was tied up in a patent dispute. The web needed a free, ${term("lossless")} format with full color and transparency.`,
  ],
  idea: () => [
    `通用压缩器擅长找“完全重复”的字节串，但照片里相邻像素只是<b>相近</b>，很少完全相同。PNG 的想法是先做一步${term("prediction")}：把每个字节换成它与左边、上边等邻居的差。平滑区域的差几乎都是 0 或很小的数，于是出现了大量重复，DEFLATE 就能压得动了。`,
    `A general-purpose compressor is good at finding byte strings that repeat exactly, but neighboring pixels in a photo are only <b>close</b>, rarely identical. PNG's idea is to add a ${term("prediction")} step first: replace each byte by its difference from a neighbor, such as the one to the left or above. In smooth areas those differences are almost all 0 or small, so repeats appear everywhere and DEFLATE has something to work with.`,
  ],
  figure: () => {
    const row = [100, 102, 104, 104, 106, 140, 142];
    const res = row.map((v, i) => i ? v - row[i - 1] : v);
    const cell = (x, y, v, cls) => fig.box(x, y, 44, 30, v, cls);
    return figSvg(620, 210,
      fig.text(8, 22, L("原始一行", "Original row"), "fig-small fig-muted-text", "start") +
      row.map((v, i) => cell(8 + i * 50, 30, v)).join("") +
      fig.arrow(180, 66, 180, 96) +
      fig.text(190, 86, L("Sub 滤波：减去左邻居", "Sub filter: subtract the left neighbor"), "fig-small fig-accent-text", "start") +
      fig.text(8, 116, L("滤波后（残差）", "After filtering (residuals)"), "fig-small fig-muted-text", "start") +
      res.map((v, i) => cell(8 + i * 50, 124, v, i && Math.abs(v) <= 2 ? "fig-box-accent" : "")).join("") +
      fig.arrow(362, 139, 410, 139) +
      fig.box(414, 118, 110, 42, "DEFLATE", "fig-box-dark") +
      fig.text(469, 178, "LZ77 + Huffman", "fig-small fig-muted-text") +
      fig.arrow(524, 139, 580, 139) +
      fig.text(586, 143, L("比特", "bits"), "fig-small", "start"),
      L("PNG 的两步：先滤波，再 DEFLATE", "PNG's two steps: filter, then DEFLATE"));
  },
  caption: [
    "平滑的渐变（100, 102, 104…）变成一串小数（2, 2, 0, 2…），重复多了，DEFLATE 才压得动。只有边缘处（106→140）留下大的数。",
    "A smooth ramp (100, 102, 104, …) becomes a run of small numbers (2, 2, 0, 2, …). More repeats give DEFLATE something to compress. Only the edge (106→140) leaves a large number.",
  ],
  how: [
    ["对每一行，编码器从 5 种滤波器中挑一种：None（不变）、Sub（减左边）、Up（减上边）、Average（减左与上的平均）、Paeth（先算 左+上−左上，再从左、上、左上三个邻居里挑最接近这个值的一个，减去它）。", "For each row, the encoder picks one of five filters: None (unchanged), Sub (minus left), Up (minus above), Average (minus the mean of left and above), or Paeth (compute left + above − upper-left, then subtract whichever of those three neighbors is closest to it)."],
    ["每个字节减去预测值，结果按 256 取模，所以仍是一个字节。每行开头记下用了哪种滤波器。", "Each byte has the prediction subtracted, modulo 256, so the result is still one byte. The start of each row records which filter was used."],
    ["所有滤波后的行连起来，交给 DEFLATE：先用 LZ77 把重复串换成“距离、长度”，再用 Huffman 码写出。", "The filtered rows are joined and passed to DEFLATE: LZ77 first replaces repeats with (distance, length) pairs, then Huffman codes write everything out."],
    ["解码器反过来：DEFLATE 解压，然后按同样的顺序算出同样的预测，把残差加回去。", "The decoder runs backwards: inflate with DEFLATE, then compute the same predictions in the same order and add the residuals back."],
  ],
  tradeoff: () => [
    `DEFLATE 并不“懂”图像：它只看字节，不知道残差一般在 0 附近；它的 Huffman 码表最多每个数据块（通常几万字节）换一次，不会按每个像素周围的情况调整概率。所以 PNG 在照片上明显不如专门的图像编码器（如 JPEG-LS、WebP Lossless），每行选哪种滤波器也只能靠经验规则来猜。`,
    `DEFLATE does not “understand” images: it only sees bytes, does not know that residuals usually sit near 0, and changes its Huffman tables at most once per block (typically tens of kilobytes), never according to each pixel's surroundings. On photographs PNG is clearly beaten by dedicated image coders such as JPEG-LS and WebP Lossless, and choosing a filter per row comes down to rules of thumb.`,
  ],
  legacy: [
    "PNG 至今是网页上最常见的无损格式，截图、图标和带透明度的图片尤其如此。它“先预测、再交给通用压缩器”的结构被 WebP Lossless 和 JPEG XL 继承并改进：后者换上了更聪明的预测和真正为图像设计的概率模型。",
    "PNG is still the most common lossless format on the web, especially for screenshots, icons, and images with transparency. Its “predict, then compress” structure was inherited and improved by WebP Lossless and JPEG XL, which use smarter predictors and probability models designed for images.",
  ],
  modules: ["prediction", "lz77", "huffman"],
});

defineEntry("fax", {
  short: ["G4 传真", "Group 4 fax"],
  parentNotes: {
    huffman: ["遇到新出现的边缘时，它用 Group 3 传真沿用下来的 Modified Huffman 码表写游程长度：常见的长度码字短，少见的码字长。码表事先按典型文件统计好，固定不变。", "When a brand-new edge appears, it writes run lengths with the Modified Huffman tables inherited from Group 3 fax: common lengths get short codewords, rare ones long. The tables were fixed in advance from statistics of typical documents."],
  },
  hook: [
    "黑白文档里的边缘在相邻两行几乎对齐，所以只记“这条边比上一行挪了几格”。",
    "Edges in a black-and-white page line up from one row to the next, so record only how far each edge moved since the row above.",
  ],
  problem: () => [
    `传真把纸面扫描成只有黑、白两色的像素。一页 A4 在精细分辨率下约 1728 × 2300，也就是 400 万个像素；用 9600 比特/秒的电话线原样发送，要将近 7 分钟。最基本的压缩办法是逐行做${term("run-length")}（Group 3 的一维模式），但每一行各压各的，没有用上“这一行和上一行几乎一样”这个事实。Group 3 已有一个可选的二维模式，但每隔几行就要插回一行一维编码，以便出错后重新同步。`,
    `Fax scans a page into pixels that are only black or white. An A4 page at fine resolution is about 1728 × 2300, roughly 4 million pixels; sent raw over a 9600 bit/s phone line it would take almost 7 minutes. The basic fix is ${term("run-length")} for each row (Group 3's one-dimensional mode), but every row is coded on its own, ignoring the fact that a row looks almost the same as the one above it. Group 3 had an optional two-dimensional mode, but it had to insert a one-dimensional row every few rows so the receiver could resynchronize after errors.`,
  ],
  idea: () => [
    `文字和线条的轮廓是连续的：一条笔画的左边缘，在下一行通常还在同一列，或只偏 1–2 格。所以 T.6 <b>每一行都把上一行当作这一行的${term("prediction", "预测")}</b>：对每个黑白交界（边缘），只说它比上一行对应的边缘挪了几格。没挪只要 1 个比特。这就像描图时只记“这一笔比上一行往右偏了一点”。只有上一行找不到对应的边缘时，才退回去写游程长度。`,
    `The outlines of letters and lines are continuous: the left edge of a stroke is usually in the same column on the next row, or off by just 1–2 pixels. So T.6 <b>uses the row above as a ${term("prediction")} of every row</b>: for each black/white boundary (edge), it only says how far that edge moved from the matching edge above. No movement costs a single bit. It is like tracing a drawing and noting only “this stroke shifts one step to the right”. Only when no matching edge exists above does it fall back to writing run lengths.`,
  ],
  figure: () => {
    const s = 22, x0 = 120, X = i => x0 + i * s;
    const row = (a, b) => [...Array(20)].map((_, i) => i >= a && i <= b ? 40 : 236);
    const frame = y => fig.path("M" + x0 + " " + y + " h" + 20 * s + " v" + s + " h" + (-20 * s) + " z");
    return figSvg(600, 226,
      fig.text(x0 - 10, 55, L("上一行", "Row above"), "fig-small fig-muted-text", "end") +
      fig.pixels(x0, 40, [row(6, 12)], s) + frame(40) +
      fig.text(x0 - 10, 105, L("当前行", "This row"), "fig-small fig-strong", "end") +
      fig.pixels(x0, 90, [row(7, 12)], s) + frame(90) +
      fig.text(X(6), 33, "b₁", "fig-small fig-muted-text") + fig.text(X(13), 33, "b₂", "fig-small fig-muted-text") +
      fig.arrow(X(6), 64, X(7) - 1, 88) + fig.line(X(13), 64, X(13), 88, "fig-dash") +
      fig.text(X(7), 127, "a₁", "fig-small fig-strong") + fig.text(X(13), 127, "a₂", "fig-small fig-strong") +
      fig.box(X(7) - 55, 136, 110, 28, L("右移 1 → 011", "+1 → 011"), "fig-box-accent") +
      fig.box(X(13) - 55, 136, 110, 28, L("对齐 0 → 1", "0 → 1"), "fig-box-accent") +
      fig.text(300, 190, L("两个边缘共 4 个比特；逐像素发送要 20 个比特", "Two edges cost 4 bits; sending every pixel would cost 20"), "fig-small") +
      fig.text(300, 212, L("偏移码：0 → 1 · ±1 → 3 位 · ±2 → 6 位 · ±3 → 7 位 · 新边缘：001 + 两段游程长度", "Offset codes: 0 → 1 bit · ±1 → 3 · ±2 → 6 · ±3 → 7 · new edge: 001 + two run lengths"), "fig-small fig-muted-text"),
      L("Group 4 传真：用上一行的边缘位置预测这一行", "Group 4 fax: predict this row's edges from the row above"));
  },
  caption: [
    "上一行的黑色笔画从第 6 格开始，这一行从第 7 格开始：右移 1 格，记为 011；笔画右端两行对齐，只记 1 个比特。逐像素发送这 20 个像素要 20 比特，而这两个边缘只花 4 比特。",
    "The black stroke starts at pixel 6 on the row above and at pixel 7 on this row: one step right, written 011. Its right end lines up on both rows, so it costs 1 bit. Sending these 20 pixels one by one would take 20 bits; the two edges take 4.",
  ],
  how: [
    ["上一行作为参考行（第一行的参考行假想为全白）。编码器沿当前行从左往右找下一个颜色切换点 a₁，并在参考行上找与它对应的切换点 b₁。", "The row above is the reference line (for the first row, an imaginary all-white line). Moving left to right, the encoder finds the next color change a₁ on the current row and the matching change b₁ on the reference line."],
    ["先看参考行：如果上面的一段笔画在到达 a₁ 之前就结束了（它的终点 b₂ 在 a₁ 左边），用通过模式（0001）跳过这段笔画。", "Check the reference line first: if a stroke there ends before reaching a₁ (its end b₂ lies left of a₁), pass mode (0001) skips over that stroke."],
    ["否则，如果 a₁ 离 b₁ 不超过 3 格，用垂直模式：只写偏移量。偏移 0 用 1 比特，±1 用 3 比特，±2、±3 用 6–7 比特。", "Otherwise, if a₁ is within 3 pixels of b₁, use vertical mode and write only the offset: 1 bit for 0, 3 bits for ±1, 6–7 bits for ±2 or ±3."],
    ["两种都不符合，说明这里出现了新的边缘，用水平模式：先写 001，再用 Modified Huffman 码写出两段游程的长度。", "If neither applies, a new edge has appeared, so use horizontal mode: write 001, then the lengths of the next two runs with Modified Huffman codes."],
    ["解码器手里有同一条参考行，按相同规则找到 b₁，加上偏移就得到边缘位置，一行一行重建整页。", "The decoder has the same reference line, finds b₁ by the same rule, adds the offset to get each edge, and rebuilds the page row by row."],
  ],
  tradeoff: [
    "它只处理黑白两色，灰度和彩色图像用不上；码表是固定的，不会随文件调整。每一行都依赖上一行：Group 4 是为不出错的数字网络设计的，去掉了 Group 3 用来重新同步的行结束码，一个比特出错就可能让后面整页错位。抖动打印出的“灰度”（满是细碎的黑白点）边缘对不上，压缩效果很差。",
    "It handles only black and white, so it is no use for grayscale or color, and its code tables are fixed rather than adapted to each file. Every row depends on the row above: Group 4 was designed for error-free digital networks and dropped Group 3's end-of-line codes used for resynchronizing, so a single bit error can shift everything below it. Dithered “gray” areas (fields of tiny black and white dots) have edges that do not line up, and they compress poorly.",
  ],
  legacy: [
    "“用上一行预测这一行”是空间预测在标准里大规模落地的早期例子（电视信号的差分预测编码 DPCM 在 1950 年代就有了）：PNG 的 Up 滤波、JPEG-LS 用到的上邻居，都是同一个思路在灰度和彩色上的版本。T.6 的编码（常称 MMR）至今仍用于 TIFF 文件、扫描文档和 PDF 中的黑白图像；它的后继 JBIG 和 JBIG2 改用上下文自适应的算术编码，对抖动图也有效。",
    "“Predict this row from the row above” was an early mass-deployed case of spatial prediction in a standard (differential prediction, DPCM, had been used for TV signals since the 1950s): PNG's Up filter and the upper neighbor used by JPEG-LS are the same thought for gray and color. T.6 coding (often called MMR) is still used for black-and-white images in TIFF files, scanned documents, and PDF; its successors JBIG and JBIG2 switched to context-adaptive arithmetic coding, which also handles dithered images.",
  ],
  modules: ["prediction", "huffman"],
});

defineEntry("calic", {
  short: ["CALIC", "CALIC"],
  parentNotes: {
    jpeg: ["它是为接替无损 JPEG 而提出的。无损 JPEG 也是“用邻居预测、只编码残差”，但整幅图只能选一个固定公式；CALIC 让预测随局部结构切换。", "It was proposed to replace lossless JPEG. Lossless JPEG also predicts from neighbors and codes only the residual, but it uses one fixed formula for the whole image; CALIC switches its prediction with the local structure."],
    arithmetic: ["残差用自适应算术编码写出。每类上下文有自己的概率表，而且一个符号可以只花零点几个比特，细致的建模才真正换成了更少的比特。", "Residuals are written with adaptive arithmetic coding. Each context has its own probability table, and a symbol can cost a fraction of a bit, so finer modeling actually turns into fewer bits."],
  },
  hook: [
    "先看邻居的梯度，判断这里是平地还是边缘、边缘朝哪个方向，再决定怎么猜、用哪张概率表。",
    "Read the neighbors' gradients first to tell flat areas from edges and see which way an edge runs, then decide how to guess and which probability table to use.",
  ],
  problem: () => [
    `无损 JPEG 在一幅图里只用一个固定公式猜像素，例如“等于左边”或“左和上的平均”。可图像里既有平坦的天空，也有横的、竖的边缘：在竖直边缘旁边取左右平均，一下就差几十级灰度。所有${term("residual", "残差")}还共用一套概率，平坦处和纹理处的统计混在一起。1994 年 JPEG 委员会征集新的无损标准，1995 年评测各家提案，CALIC 的压缩率最好。`,
    `Lossless JPEG guesses pixels with one fixed formula per image, such as “equal to the left neighbor” or “average of left and above”. But images contain flat skies as well as horizontal and vertical edges: averaging across a vertical edge misses by dozens of gray levels. And all ${term("residual", "residuals")} share one set of probabilities, mixing the statistics of flat and textured areas. When the JPEG committee called for a new lossless standard in 1994, CALIC compressed best among the proposals evaluated in 1995.`,
  ],
  idea: () => [
    `<b>先读懂邻域，再做预测。</b>CALIC 分别测量水平方向和竖直方向的变化量（梯度）。横向变化大，说明有一条竖直的边缘，应该顺着边缘往上看，照抄上方像素；竖向变化大，就照抄左边；两者差不多，就把几个邻居混合起来。预测之后还有两步：记住在同一类局部情况下过去总是猜高还是猜低，把这个系统偏差补回去（${term("bias-cancellation")}）；再按“附近最近错得有多厉害”给残差选一张概率表（${term("context-model")}）。`,
    `<b>Read the neighborhood first, then predict.</b> CALIC measures how much the image changes horizontally and vertically (the gradients). Strong horizontal change means a vertical edge, so look along the edge and copy the pixel above; strong vertical change means copy the left pixel; when the two are similar, blend several neighbors. After predicting, it does two more things: it remembers whether past guesses in the same kind of neighborhood ran high or low and adds that systematic error back (${term("bias-cancellation")}), and it picks a probability table for the residual according to how badly the coder has recently been missing nearby (${term("context-model")}).`,
  ],
  figure: () => {
    const s = 44, h = 40, x0 = 16, y0 = 34;
    const cell = (c, r, name, v) => {
      const x = x0 + c * s, y = y0 + r * h, dark = v < 128;
      return '<rect x="' + x + '" y="' + y + '" width="' + s + '" height="' + h + '" fill="rgb(' + v + "," + v + "," + v + ')" stroke="#9fb0a8"/>' +
        fig.text(x + s / 2, y + 15, name, "fig-small " + (dark ? "fig-light-text" : "fig-muted-text")) +
        fig.text(x + s / 2, y + 32, v, dark ? "fig-light-text" : "fig-strong");
    };
    return figSvg(640, 222,
      fig.text(x0, 22, L("已解码的邻居", "Decoded neighbors"), "fig-small fig-muted-text", "start") +
      cell(2, 0, "NN", 200) + cell(3, 0, "NNE", 200) +
      cell(1, 1, "NW", 50) + cell(2, 1, "N", 200) + cell(3, 1, "NE", 200) +
      cell(0, 2, "WW", 50) + cell(1, 2, "W", 50) +
      fig.box(x0 + 2 * s, y0 + 2 * h, s, h, "?", "fig-box-accent") +
      fig.text(x0 + 2 * s, 176, L("暗 | 亮：一条竖直边缘", "dark | bright: a vertical edge"), "fig-small fig-muted-text") +
      fig.text(214, 50, "dh = |W−WW| + |N−NW| + |N−NE|", "fig-small", "start") +
      fig.text(214, 66, "    = 0 + 150 + 0 = 150", "fig-small fig-strong", "start") +
      fig.text(214, 90, "dv = |W−NW| + |N−NN| + |NE−NNE|", "fig-small", "start") +
      fig.text(214, 106, "    = 0 + 0 + 0 = 0", "fig-small fig-strong", "start") +
      fig.text(214, 130, "dh − dv = 150 > 80 → " + L("取 N", "use N"), "fig-small fig-accent-text", "start") +
      fig.box(214, 142, 214, 28, L("GAP 预测 200，误差 0", "GAP predicts 200: error 0"), "fig-box-accent") +
      fig.box(214, 180, 214, 28, L("平均 (W+N)/2 = 125，差 75", "(W+N)/2 = 125: off by 75"), "fig-box-warn") +
      fig.curve(430, 156, 454, 49) +
      fig.box(456, 34, 170, 30, L("GAP 预测", "GAP prediction")) +
      fig.arrow(541, 64, 541, 84) +
      fig.box(456, 84, 170, 30, L("+ 偏差修正", "+ bias correction"), "fig-box-blue") +
      fig.arrow(541, 114, 541, 134) +
      fig.box(456, 134, 170, 30, L("残差 → 算术编码", "Arithmetic coder"), "fig-box-dark") +
      fig.text(541, 184, L("共 8 张概率表，", "8 probability tables,"), "fig-small fig-muted-text") +
      fig.text(541, 200, L("按“预计会错多少”挑一张", "picked by expected error size"), "fig-small fig-muted-text"),
      L("CALIC：用梯度判断边缘方向，再预测和编码", "CALIC: read the edge direction from gradients, then predict and code"));
  },
  caption: [
    "左边两列暗（50），右边两列亮（200），待猜的像素在亮的一侧。横向梯度 dh = 150，竖向 dv = 0，说明这是一条竖直边缘，GAP 直接取上方的 N = 200，正好猜中；简单取左与上的平均会得到 125，差 75。",
    "The two left columns are dark (50), the two right columns bright (200), and the pixel to guess is on the bright side. The horizontal gradient dh = 150 and the vertical dv = 0 signal a vertical edge, so GAP copies the pixel above, N = 200, and hits it exactly; a plain average of left and above gives 125, off by 75.",
  ],
  how: [
    ["测梯度：dh = |W−WW| + |N−NW| + |N−NE| 衡量横向变化，dv = |W−NW| + |N−NN| + |NE−NNE| 衡量竖向变化，用到的都是已解码的邻居。", "Measure gradients: dh = |W−WW| + |N−NW| + |N−NE| for horizontal change and dv = |W−NW| + |N−NN| + |NE−NNE| for vertical change, all from decoded neighbors."],
    ["梯度调整预测（GAP）：dv − dh > 80 时取 W，dh − dv > 80 时取 N；其他情况从 (W+N)/2 + (NE−NW)/4 出发，差值越大，越往 W 或 N 靠。", "Gradient-adjusted prediction (GAP): if dv − dh > 80 use W, if dh − dv > 80 use N; otherwise start from (W+N)/2 + (NE−NW)/4 and lean toward W or N the larger the difference."],
    ["按邻居的纹理图样和“预计会错多少”（由梯度和左边像素的误差估出，见下一步），把当前位置归入一类上下文，加上这类上下文过去误差的平均值，消掉系统偏差。", "Put the position into a context class from the neighbors' texture pattern and the expected error size (estimated from the gradients and the left pixel's error, see the next step), and add that class's average past error to cancel systematic bias."],
    ["用 dh + dv 加上左边像素误差大小的 2 倍，估计这里“预计会错多少”，分成 8 档；每档一张自适应概率表，用算术编码写出残差。", "Estimate how big the error is likely to be from dh + dv plus twice the size of the left pixel's error, split it into 8 levels, and code the residual by arithmetic coding with that level's adaptive probability table."],
    ["解码器从同样的邻居算出同样的预测和上下文，读出残差加回去。（遇到只有两种灰度值的区域，CALIC 还会切换到专门的二值模式。）", "The decoder computes the same prediction and context from the same neighbors, reads the residual, and adds it back. (In areas with only two gray values, CALIC switches to a special binary mode.)"],
  ],
  tradeoff: [
    "它比同期方案复杂得多：每个像素要算几组梯度、查找和更新几百类上下文的统计，再做算术编码，在 1990 年代的硬件上偏慢，算术编码当时还受专利限制。JPEG 委员会最后选了压缩率略低、但简单得多的 LOCO-I（即 JPEG-LS）。80、32、8 这些阈值也是凭经验定的，不会针对每幅图调整。",
    "It is far more complex than its rivals: each pixel needs several gradients, lookups and updates over hundreds of context statistics, and arithmetic coding, which was slow on 1990s hardware and also encumbered by patents. The JPEG committee finally chose LOCO-I (JPEG-LS), which compresses slightly worse but is much simpler. Thresholds such as 80, 32, and 8 were set by experience and are not tuned per image.",
  ],
  legacy: [
    "很长一段时间里，CALIC 是手工设计的无损编码器的标杆，新方法常拿它比较。它的配方——用梯度判断局部结构、按上下文修正偏差、按上下文选概率表——在并行开发的 LOCO-I 里有一个简单得多的版本，后者成了 JPEG-LS 标准；PixelCNN 等神经网络模型则可以看作把“由邻居推出概率分布”这件事交给了学习。",
    "For years CALIC was the benchmark for hand-designed lossless coders. Its recipe — read local structure from gradients, correct bias per context, pick probability tables per context — has a much simpler counterpart in LOCO-I, developed in parallel, which became the JPEG-LS standard, and neural models such as PixelCNN can be seen as handing “from neighbors to a probability distribution” over to learning.",
  ],
  modules: ["prediction", "context", "arithmetic"],
});

defineEntry("jpeg-ls", {
  short: ["JPEG-LS", "JPEG-LS"],
  parentNotes: {
    calic: ["LOCO-I 与 CALIC 是同一次征集里并行开发的对手，LOCO-I 的论文把 CALIC 当作实际可得的最好压缩率来对照。两者思路相近——用局部梯度分上下文、在每类上下文里修正预测偏差——但 LOCO-I 每一步都选更便宜的做法：用 W、N、W+N−NW 三者的中值代替 GAP，用 Golomb-Rice 码代替算术编码。", "LOCO-I was developed in parallel with CALIC for the same call, and the LOCO-I paper uses CALIC as the best compression available in practice. The ideas are similar — contexts from local gradients, bias correction inside each context — but LOCO-I takes the cheaper option at every step: the median of W, N, and W+N−NW instead of GAP, Golomb-Rice codes instead of arithmetic coding."],
    jpeg: ["它取代了原 JPEG 标准里的无损模式：那个模式也用左、上、左上邻居预测，但整幅图只用一个固定公式，也没有上下文建模。", "It replaced the lossless mode of the original JPEG standard, which predicted from the same left, upper, and upper-left neighbors but with one fixed formula per image and no context modeling."],
  },
  hook: [
    "和 CALIC 思路相近，也是按上下文预测和修正，但运算简单得多，成为 JPEG 的无损标准。",
    "Context-based prediction and correction, similar in spirit to CALIC but with far simpler arithmetic, became JPEG's lossless standard.",
  ],
  problem: [
    "1995 年的评测表明，上下文建模能明显提高无损压缩率，最好的 CALIC 却运算多，还要用算术编码，芯片和嵌入式设备很难负担。医学影像、卫星、扫描仪这些场合需要的是：压缩率接近 CALIC，同时简单到能做进硬件。",
    "The 1995 evaluation showed that context modeling clearly improves lossless compression, but the best entry, CALIC, was computation-heavy and needed arithmetic coding, which chips and embedded devices could hardly afford. Medical imaging, satellites, and scanners needed compression close to CALIC's while being simple enough to build into hardware.",
  ],
  idea: () => [
    `<b>每个环节只保留最划算的部分。</b>预测用${term("med-predictor")}：只看左、上、左上三个邻居，察觉到边缘时直接取 W 或 N，否则用${term("plane-prediction")}。残差不用算术编码，而用${term("golomb-rice-code")}：只需移位和计数，参数 k 由该上下文过去的平均误差决定，误差大的地方码字自动变长。在完全平坦的区域，它切换到“游程模式”，一次记下“同样的值连续出现了几个”，避免每个像素至少花 1 比特。`,
    `<b>Keep only the most cost-effective part of each step.</b> Prediction uses the ${term("med-predictor")}: it looks at just the left, upper, and upper-left neighbors, takes W or N directly when it senses an edge, and otherwise uses ${term("plane-prediction")}. Residuals are written not with arithmetic coding but with a ${term("golomb-rice-code")}, which needs only shifts and counting; its parameter k comes from the context's average past error, so codewords grow automatically where errors are large. In perfectly flat areas it switches to “run mode” and records in one go how many identical values follow, avoiding the at-least-1-bit-per-pixel floor.`,
  ],
  figure: () => {
    const s = 40, h = 40;
    const cell = (x, y, name, v) => {
      const dark = v < 128;
      return '<rect x="' + x + '" y="' + y + '" width="' + s + '" height="' + h + '" fill="rgb(' + v + "," + v + "," + v + ')" stroke="#9fb0a8"/>' +
        fig.text(x + s / 2, y + 15, name, "fig-small " + (dark ? "fig-light-text" : "fig-muted-text")) +
        fig.text(x + s / 2, y + 32, v, dark ? "fig-light-text" : "fig-strong");
    };
    const mini = (x, nw, n, w, p, label, rule, result) =>
      cell(x, 30, "NW", nw) + cell(x + s, 30, "N", n) + cell(x, 30 + h, "W", w) + fig.box(x + s, 30 + h, s, h, p, "fig-box-accent") +
      fig.text(x + 90, 56, label, "fig-small fig-strong", "start") +
      fig.text(x + 90, 76, rule, "fig-small fig-muted-text", "start") +
      fig.text(x + 90, 96, result, "fig-small fig-accent-text", "start");
    return figSvg(640, 226,
      fig.text(16, 20, L("MED 预测：只看三个邻居", "MED prediction from three neighbors"), "fig-small fig-muted-text", "start") +
      mini(16, 102, 104, 100, 102, L("平滑", "Smooth"), "W + N − NW", "= 102") +
      mini(222, 50, 200, 50, 200, L("竖直边缘", "Vertical edge"), L("NW ≤ 两者 → 取大者", "NW ≤ both: max"), "= N = 200") +
      mini(428, 200, 200, 50, 50, L("水平边缘", "Horizontal edge"), L("NW ≥ 两者 → 取小者", "NW ≥ both: min"), "= W = 50") +
      fig.box(16, 142, 110, 32, L("残差 −2", "Residual −2")) +
      fig.arrow(126, 158, 148, 158) +
      fig.box(150, 142, 130, 32, L("交错编号 → 3", "Zigzag → 3")) +
      fig.arrow(280, 158, 302, 158) +
      fig.box(304, 142, 160, 32, "Golomb-Rice, k = 1", "fig-box-blue") +
      fig.arrow(464, 158, 486, 158) +
      fig.box(488, 142, 120, 32, "01 | 1", "fig-box-accent") +
      fig.text(384, 192, L("商 1 → 01，最低 1 位 → 1", "quotient 1 → 01, low bit → 1"), "fig-small fig-muted-text") +
      fig.text(320, 216, L("完全平坦的区域：切换到游程模式，只记“同样的值连续几个”", "Perfectly flat areas: switch to run mode and just count the repeats"), "fig-small"),
      L("JPEG-LS：MED 预测加 Golomb-Rice 码", "JPEG-LS: MED prediction plus Golomb-Rice codes"));
  },
  caption: [
    "上排：MED 只看三个邻居。平滑处用平面估计 W+N−NW；左列都暗而 N 亮，说明有竖直边缘，取 N；上排都亮而 W 暗，说明有水平边缘，取 W。下排：残差 −2 先按正负交错编号为 3，再用 k = 1 的 Golomb-Rice 码写成 3 个比特。",
    "Top: MED looks at three neighbors only. In a smooth area it uses the plane estimate W+N−NW; when the left column is dark but N is bright there is a vertical edge, so it takes N; when the top row is bright but W is dark there is a horizontal edge, so it takes W. Bottom: the residual −2 is renumbered 3 by zigzag mapping, then written in 3 bits with a k = 1 Golomb-Rice code.",
  ],
  how: [
    ["由三个局部差值 NE−N、N−NW、NW−W 判断情况：每个差值分成 9 档，再按正负对称合并，共 365 类上下文。三个差值都为 0（完全平坦）时进入游程模式。", "Classify the situation from three local differences NE−N, N−NW, NW−W: each is split into 9 levels, and merging sign-symmetric cases gives 365 contexts. If all three are 0 (perfectly flat), enter run mode."],
    ["用 MED 预测，再加上这类上下文记录的偏差修正值。", "Predict with MED, then add the bias correction stored for this context."],
    ["残差按正负交错编号，用 Golomb-Rice 码写出，k 由这类上下文累计的平均误差大小决定；随后更新该上下文的统计。", "Renumber the residual by zigzag mapping and write it with a Golomb-Rice code whose k comes from the context's running average error size; then update that context's statistics."],
    ["游程模式下，只写出与左边相同的像素连续有多少个，遇到不同的值时，用专门的上下文编码这个打断游程的像素，再回到普通模式。", "In run mode, write only how many pixels in a row equal the left neighbor, code the first different pixel with its own special contexts, then return to normal mode."],
    () => [`设 NEAR > 0 就变成${term("near-lossless")}：残差按 2·NEAR+1 的步长量化，编码器用重建值而不是原值做后续预测，和解码器保持同步。`, `Setting NEAR > 0 turns it into ${term("near-lossless")}: residuals are quantized with step 2·NEAR+1, and the encoder predicts from reconstructed rather than original values to stay in sync with the decoder.`],
  ],
  tradeoff: [
    "简单是有代价的：它的压缩率比 CALIC 略低。Golomb-Rice 码只适合“越小越常见”的单峰分布，对其他形状的分布会浪费比特；它只看紧挨着的几个邻居，截图里重复出现的图案、文字它都认不出来。像素必须一个接一个按顺序处理，很难并行。",
    "Simplicity has a price: it compresses slightly worse than CALIC. Golomb-Rice codes fit only single-peaked “smaller is more common” distributions and waste bits on other shapes; it looks only at the immediate neighbors, so it cannot spot repeated patterns or text in screenshots. Pixels must be processed strictly one after another, which is hard to parallelize.",
  ],
  legacy: [
    "JPEG-LS 在 1998–1999 年成为标准（ITU-T T.87 / ISO/IEC 14495-1），至今用于 DICOM 医学影像等场合。FFV1、FLIF 和 JPEG XL（其中叫 Gradient）也用同样的预测器。它的 NEAR 参数是“逐像素误差有上限”的近无损压缩的经典参照，后来的两阶段近无损方法常拿它作对比或组件。",
    "JPEG-LS became a standard in 1998–1999 (ITU-T T.87 / ISO/IEC 14495-1) and is still used in places such as DICOM medical imaging. FFV1, FLIF, and JPEG XL (where it is called Gradient) use the same predictor. Its NEAR parameter is the classic reference for near-lossless coding with a per-pixel error bound, and later two-stage near-lossless methods use it as a baseline or a building block.",
  ],
  modules: ["prediction", "context", "nearlossless"],
});

defineEntry("webp", {
  short: ["WebP 无损", "WebP Lossless"],
  parentNotes: {
    png: ["整体配方来自 PNG：先做可逆的预测，再交给 LZ77 + Huffman。但 PNG 每行选一种滤波器，WebP 改为每个小块选一种，还借用了类似 Paeth 的“Select”预测器。", "The overall recipe comes from PNG: a reversible prediction, then LZ77 plus Huffman. But where PNG picks one filter per row, WebP picks one per small block, and it borrows a Paeth-like “Select” predictor."],
    lz77: ["把 LZ77 的“回看并复制”从字节改成整个像素，并把距离写成二维偏移：“正上方”“左上一格”这类近邻只需要很短的码。", "It applies LZ77's “go back and copy” to whole pixels instead of bytes, and writes distances as 2-D offsets, so nearby spots such as “straight above” or “up and to the left” need only very short codes."],
  },
  hook: [
    "沿用 PNG“先预测、再找重复”的配方，但每一步都按像素和颜色来思考，而不是按字节。",
    "PNG's “predict, then find repeats” recipe, with every step rethought in terms of pixels and colors instead of bytes.",
  ],
  problem: [
    "PNG 把图像当作一串字节交给 DEFLATE：它不知道一个像素由红、绿、蓝几个字节组成，也不知道“正上方的像素”在字节流里隔着一整行。滤波器整行只能选一种，颜色通道之间的相关性完全没用上。到了 2010 年代，网页上 PNG 的流量很大，值得专门设计一个更好的无损格式。",
    "PNG hands the image to DEFLATE as a plain string of bytes: it does not know that a pixel consists of red, green, and blue bytes, or that “the pixel straight above” is a whole row away in the byte stream. Each row gets only one filter, and the correlation between color channels goes unused. By the 2010s PNG made up a lot of web traffic, so a better lossless format was worth designing.",
  ],
  idea: () => [
    `<b>让每个工具看到的是“像素”而不是“字节”。</b>图像先分成小块，每块从 14 种预测器里选最合适的一种；红、绿、蓝往往一起变亮变暗，所以先从红和蓝里减去绿，剩下的差值很小；LZ77 以整个像素为单位复制，距离写成二维偏移，于是截图里极常见的“和上一行一样”只花很少的比特。最近出现过的颜色放在一个小“颜色缓存”里，再出现时只写编号；颜色很少时整张图改用${term("palette", "调色板")}编号。Google 报告的结果是平均比 PNG 小约 26%。`,
    `<b>Let every tool see pixels, not bytes.</b> The image is split into small blocks, and each block picks the best of 14 predictors; red, green, and blue tend to brighten and darken together, so green is subtracted from red and blue, leaving small differences; LZ77 copies whole pixels and writes distances as 2-D offsets, so “same as the row above”, extremely common in screenshots, costs very few bits. Recently seen colors sit in a small “color cache” and are sent as an index when they recur, and images with few colors switch to a ${term("palette")}. Google reported files about 26% smaller than PNG on average.`,
  ],
  figure: () => {
    const names = ["L", "T", "Avg", "Sel", "T", "L", "TL", "Sel", "Avg"];
    const pattern = [40, 40, 220, 220, 40, 220, 40, 40];
    return figSvg(640, 230,
      fig.text(16, 20, L("① 每块选一种预测器", "① A predictor per block"), "fig-small fig-strong", "start") +
      names.map((n, i) => fig.box(16 + (i % 3) * 58, 32 + Math.floor(i / 3) * 40, 58, 40, n, i === 4 ? "fig-box-accent" : "")).join("") +
      fig.text(103, 172, L("共 14 种可选", "14 to choose from"), "fig-small fig-muted-text") +
      fig.text(232, 20, L("② 减去绿色", "② Subtract green"), "fig-small fig-strong", "start") +
      fig.box(232, 36, 58, 30, "R 200", "fig-box-warn") + fig.box(296, 36, 58, 30, "G 190", "fig-box-accent") + fig.box(360, 36, 58, 30, "B 180", "fig-box-blue") +
      fig.arrow(325, 70, 325, 102) + fig.text(335, 90, "R−G, B−G", "fig-small fig-muted-text", "start") +
      fig.box(232, 106, 58, 30, "10", "fig-box-warn") + fig.box(296, 106, 58, 30, "190", "fig-box-accent") + fig.box(360, 106, 58, 30, "−10", "fig-box-blue") +
      fig.text(325, 160, L("三个通道一起变亮变暗，", "Channels rise and fall together,"), "fig-small fig-muted-text") +
      fig.text(325, 176, L("相减后只剩小数", "so the differences are small"), "fig-small fig-muted-text") +
      fig.text(448, 20, L("③ 二维回引用", "③ 2-D back-references"), "fig-small fig-strong", "start") +
      fig.text(448, 38, L("上一行", "Row above"), "fig-small fig-muted-text", "start") +
      fig.pixels(448, 44, [pattern], 22) +
      fig.arrow(536, 70, 536, 98) + fig.text(546, 88, L("上移 1 行", "1 row up"), "fig-small fig-accent-text", "start") +
      fig.text(448, 116, L("这一行", "This row"), "fig-small fig-muted-text", "start") +
      fig.pixels(448, 122, [pattern], 22) + fig.path("M448 122 h176 v22 h-176 z", "") +
      fig.text(536, 164, L("“从正上方复制 8 个像素”", "“copy 8 pixels from straight above”"), "fig-small") +
      fig.text(536, 180, L("二维距离只需一个短码", "the 2-D distance is one short code"), "fig-small fig-muted-text") +
      fig.text(320, 216, L("另有颜色缓存（最近出现的颜色只写编号）；最后全部用 Huffman 码写出", "Plus a color cache (recent colors sent as an index); finally everything is written with Huffman codes"), "fig-small"),
      L("WebP Lossless 的三个像素级工具", "Three pixel-aware tools of WebP Lossless"));
  },
  caption: [
    "① 每个小块各选一种预测器（L 左、T 上、TL 左上、Avg 平均、Sel 即 Select）。② 一个像素的红绿蓝是 200、190、180，减去绿后红和蓝只剩 10 和 −10。③ 这一行重复了上一行的图案，只需写“从正上方复制 8 个像素”。",
    "① Each small block picks its own predictor (L left, T top, TL top-left, Avg average, Sel = Select). ② A pixel with red, green, blue 200, 190, 180 becomes 10 and −10 for red and blue after subtracting green. ③ This row repeats the row above, so it is written as “copy 8 pixels from straight above”.",
  ],
  how: [
    ["按需做几种可逆变换：颜色少时换成调色板编号；减去绿色；按块的跨颜色变换（用绿预测红，用绿和红预测蓝）；按块选择的空间预测。", "Apply any of several reversible transforms: a palette when colors are few; subtract green; a per-block cross-color transform that predicts red from green, and blue from green and red; per-block spatial prediction."],
    ["把变换后的像素按扫描顺序排开，先找重复：以整个像素为单位的 LZ77 回引用，常见的近距离用 120 个二维近邻码表示；没有重复就查颜色缓存；都不行才写出像素值本身。", "Lay out the transformed pixels in scan order and look for repeats first: LZ77 back-references over whole pixels, with 120 special codes for nearby 2-D offsets; if there is no repeat, try the color cache; only then write the pixel value itself."],
    ["用 Huffman 码写出所有符号；图像的不同区域可以用不同的几组码表，适应各自的统计。", "Write all symbols with Huffman codes; different regions of the image may use different sets of code tables to fit their own statistics."],
    ["解码器先读出码表和各变换的参数，解出像素，再按相反顺序撤销各个变换。", "The decoder reads the code tables and transform parameters, decodes the pixels, and undoes the transforms in reverse order."],
  ],
  tradeoff: [
    "熵编码仍是按区域固定的 Huffman 码，不像 CALIC、JPEG-LS 那样逐像素按上下文调整概率，所以在照片上优势有限，主要强在截图、图标和图形。编码器要尝试很多组合（预测器、变换、回引用），最高压缩档位很慢。格式只支持每通道 8 位，宽高不超过 16383 像素，不适合高位深的专业图像。",
    "Its entropy coding is still Huffman codes fixed per region, not per-pixel context-adapted probabilities as in CALIC or JPEG-LS, so its edge on photographs is limited; it shines on screenshots, icons, and graphics. The encoder must try many combinations of predictors, transforms, and back-references, so the highest effort levels are slow. The format supports only 8 bits per channel and at most 16383 pixels per side, so it does not suit high-bit-depth professional images.",
  ],
  legacy: [
    "WebP 现在被所有主流浏览器支持，是网页上 PNG 的常见替代。它的主要设计者 Jyrki Alakuijala 随后参与设计了 JPEG XL：Select 预测器、调色板、LZ77 回引用和“按区域换概率表”这些经验，都进入了 JPEG XL 的 Modular 模式。",
    "WebP is now supported by all major browsers and is a common replacement for PNG on the web. Its main designer, Jyrki Alakuijala, went on to co-design JPEG XL, and lessons such as the Select predictor, palettes, LZ77 back-references, and switching probability tables by region all carried into JPEG XL's Modular mode.",
  ],
  modules: ["prediction", "lz77", "huffman"],
});

defineEntry("jpeg-xl", {
  short: ["JPEG XL", "JPEG XL"],
  parentNotes: {
    jpeg: ["它能把已有的 JPEG 文件无损转码：直接重新编码 JPEG 内部的 DCT 系数，文件约小 20%，需要时还能逐字节还原原文件。它的有损模式 VarDCT 也是 JPEG 分块 DCT 的后代。", "It can transcode existing JPEG files losslessly: it recodes the JPEG's own DCT coefficients, saving about 20%, and can restore the original file byte for byte. Its lossy mode, VarDCT, is also a descendant of JPEG's block DCT."],
    webp: ["无损部分吸收了 WebP Lossless 的经验（Jyrki Alakuijala 两者都参与设计）：Select 预测器、减绿一类的颜色变换、LZ77 回引用，以及让图像不同部分使用不同的码表。", "Its lossless side absorbs the lessons of WebP Lossless (Jyrki Alakuijala helped design both): the Select predictor, color transforms like subtract-green, LZ77 back-references, and letting different parts of the image use different code tables."],
    ans: ["熵编码默认用 ANS：和算术编码一样，一个符号可以只花零点几个比特，但解码更快，适合在许多张按上下文切换的概率表之间来回切换。", "Its entropy coder is ANS by default: like arithmetic coding, a symbol can cost a fraction of a bit, yet decoding is faster, which suits hopping between many context-specific probability tables."],
    "jpeg-ls": ["它的 Gradient 预测器就是 JPEG-LS 的 MED；MA 树则把 JPEG-LS 写死的、按梯度划分的上下文，变成编码器为每张图学出的规则。", "Its Gradient predictor is JPEG-LS's MED unchanged, and its MA tree turns JPEG-LS's fixed gradient-based contexts into rules the encoder learns per image."],
  },
  hook: [
    "让编码器为每张图量身学一棵“决策树”，决定每个像素用哪种预测、哪张概率表，并把树写进文件。",
    "The encoder learns a decision tree for each image that says which prediction and which probability table each pixel should use, and stores the tree in the file.",
  ],
  problem: [
    "到 2010 年代末，无损格式各有所长却互不通用：PNG 普及但压缩率一般；WebP 只支持 8 位、尺寸有限；CALIC、JPEG-LS 的上下文规则是写死在标准里的，不会随图像改变。网上还有海量已有的 JPEG 照片，新格式绕不开它们：转成新格式，要么再损失一次画质，要么文件反而变大。",
    "By the late 2010s, lossless formats each had strengths but none covered everything: PNG was everywhere but compressed only moderately; WebP supported only 8 bits and limited sizes; CALIC and JPEG-LS had context rules fixed in the standard that never adapt to the image. And the web held a vast number of existing JPEG photos that any new format had to deal with: converting them either lost quality again or made files bigger.",
  ],
  idea: () => [
    `<b>不把“什么情况用什么预测和概率表”写死在标准里，而是让编码器为每张图学出规则，写进文件。</b>这套规则是一棵${term("ma-tree")}：每个节点问一个关于已解码邻居的问题（例如“上方和左上差多少？”），叶子说明用哪种预测器、哪张概率表。这种树来自 Jon Sneyers 等人的 FLIF/FUIF 格式。CALIC 和 JPEG-LS 的固定${term("context-model", "上下文")}在这里变成了随图而变、可以学习的。对已有的 JPEG，它则不经过像素，直接重编码 JPEG 内部的数据。`,
    `<b>Instead of fixing “which prediction and probability table for which situation” in the standard, let the encoder learn the rules for each image and store them in the file.</b> The rules form an ${term("ma-tree")}: each node asks a question about decoded neighbors (for example, “how different are the pixels above and upper-left?”), and each leaf names a predictor and a probability table. The tree came from Jon Sneyers' FLIF/FUIF formats. The fixed ${term("context-model", "contexts")} of CALIC and JPEG-LS become learnable and specific to each image. For existing JPEGs it skips pixels entirely and recodes the data inside the JPEG.`,
  ],
  figure: () => {
    const leaf = (x, y, w, a, b) => fig.box(x, y, w, 40, "", "fig-box-accent") +
      fig.text(x + w / 2, y + 17, a, "fig-small fig-strong") + fig.text(x + w / 2, y + 32, b, "fig-small fig-muted-text");
    return figSvg(640, 248,
      fig.text(20, 18, L("示意：一棵小 MA 树", "Illustration: a small MA tree"), "fig-small fig-muted-text", "start") +
      fig.box(130, 28, 180, 32, "|N − NW| > 8 ?", "fig-box-blue") +
      fig.arrow(200, 60, 112, 98) + fig.text(148, 76, L("否", "no"), "fig-small fig-muted-text", "end") +
      fig.arrow(240, 60, 318, 98) + fig.text(290, 76, L("是", "yes"), "fig-small fig-muted-text", "start") +
      leaf(20, 100, 150, L("Gradient 预测", "Gradient"), L("概率表 0（平坦处）", "table 0 (flat)")) +
      fig.box(250, 100, 160, 32, "W − NW > 0 ?", "fig-box-blue") +
      fig.arrow(315, 132, 262, 174) + fig.text(280, 156, L("否", "no"), "fig-small fig-muted-text", "end") +
      fig.arrow(345, 132, 370, 174) + fig.text(364, 152, L("是", "yes"), "fig-small fig-muted-text", "start") +
      leaf(200, 176, 110, L("预测 N", "predict N"), L("概率表 1", "table 1")) +
      leaf(320, 176, 110, L("加权预测", "weighted"), L("概率表 2", "table 2")) +
      fig.text(225, 238, L("编码器为每张图学出这样一棵树，写进文件", "The encoder learns such a tree per image and stores it"), "fig-small") +
      fig.line(452, 16, 452, 238, "fig-dash") +
      fig.text(550, 18, L("已有的 JPEG", "An existing JPEG"), "fig-small fig-muted-text") +
      fig.box(475, 30, 150, 32, "JPEG · 100 KB") +
      fig.arrow(550, 62, 550, 92) +
      fig.box(475, 94, 150, 32, "JPEG XL · ≈ 80 KB", "fig-box-dark") +
      fig.arrow(550, 126, 550, 156) +
      fig.box(475, 158, 150, 32, "JPEG · 100 KB") +
      fig.text(550, 208, L("与原文件逐字节相同", "byte-for-byte identical"), "fig-small fig-accent-text") +
      fig.text(550, 224, L("全程不解码成像素", "never decoded to pixels"), "fig-small fig-muted-text"),
      L("JPEG XL：按图学习的上下文树，以及 JPEG 无损转码", "JPEG XL: a per-image context tree, and lossless JPEG transcoding"));
  },
  caption: [
    "左：一棵虚构的小树。平坦处用 Gradient 预测器（也就是 JPEG-LS 的 MED）和概率表 0；有变化的地方再按方向细分，各用自己的预测器和概率表。真实编码器会为每张图搜索更大的树。右：已有的 JPEG 转码后约小 20%，还能还原出逐字节相同的原文件。",
    "Left: a made-up small tree. Flat areas use the Gradient predictor (JPEG-LS's MED) with table 0; busier areas are split further by direction, each with its own predictor and table. Real encoders search a larger tree for every image. Right: an existing JPEG shrinks by about 20% and can be restored to the identical original file.",
  ],
  how: [
    ["选择路径：普通像素走 Modular 模式；已有的 JPEG 文件走转码路径，直接重编码其中的 DCT 系数，并保存还原原文件所需的少量信息。", "Choose a path: ordinary pixels go through Modular mode; existing JPEG files are transcoded by recoding their DCT coefficients directly and keeping the small amount of data needed to rebuild the original file."],
    ["Modular 先做可逆变换：可逆颜色变换（如 YCoCg-R）、颜色少时用调色板、需要渐进显示时用 Squeeze（把图像可逆地拆成“粗略图 + 细节”）。", "Modular first applies reversible transforms: a reversible color transform (such as YCoCg-R), a palette when colors are few, and Squeeze for progressive display (a reversible split into a coarse image plus details)."],
    ["编码器为图像搜索一棵 MA 树，写进码流；每个像素沿树走到一个叶子，用叶子指定的预测器（如 W、N、Gradient，或按最近误差给几个预测加权的“自校正”预测器）算出残差。", "The encoder searches for an MA tree and writes it into the bitstream; each pixel walks down the tree to a leaf and uses that leaf's predictor (such as W, N, Gradient, or a self-correcting predictor that weights several guesses by their recent errors) to get its residual."],
    ["残差按叶子指定的概率表，用 ANS（或前缀码）编码；还可以加上 LZ77 回引用处理重复内容。", "Residuals are coded with ANS (or prefix codes) using the leaf's probability table; LZ77 back-references can be added for repeated content."],
    ["解码器读出这棵树，对每个像素走同一条路径，得到同样的预测和概率表，读回残差并还原像素。", "The decoder reads the tree, walks the same path for every pixel, gets the same prediction and table, reads the residual, and restores the pixel."],
  ],
  tradeoff: [
    "灵活的代价主要在编码端：编码器要搜索树结构和变换组合，最高压缩档位非常慢，快速档位用简单的树，压缩率也随之下降。每个分组（128×128 到 1024×1024）内部的逐像素预测仍是串行的，不同分组可以并行解码。最大的障碍曾是普及：Chrome 在 2023 年移除了实验性支持，直到 2026 年（Chrome 155）才正式支持解码，所以它在网页上长期不像 PNG、WebP 那样随处可用。",
    "Flexibility costs mostly on the encoding side: the encoder must search tree structures and transform combinations, so the top effort levels are very slow, and fast levels use simple trees and compress less. Per-pixel prediction is still sequential inside each group (128×128 to 1024×1024), though groups can be decoded in parallel. The biggest obstacle was adoption: Chrome removed its experimental support in 2023 and only shipped decoding in 2026 (Chrome 155), so for years it was far less usable on the web than PNG or WebP.",
  ],
  legacy: [
    "JPEG XL 在 2022 年成为 ISO/IEC 18181 标准，Safari（自 2023 年的 Safari 17）、苹果系统和许多图像软件已经支持；2026 年 10 月，Chrome 155 用纯 Rust 写的解码器 jxl-rs 提供了解码支持，Firefox 158 也默认开启，三大浏览器引擎从此都能解码 JPEG XL。DNG 1.7 也可以用它压缩相机原始数据。“由编码器学出上下文规则、随文件一起传”这一思路，介于手工规则（CALIC、JPEG-LS）和神经网络概率模型（PixelCNN 之后的学习型压缩）之间。",
    "JPEG XL became the ISO/IEC 18181 standard in 2022 and is supported by Safari (since Safari 17 in 2023), Apple's systems and many imaging tools; in October 2026 Chrome 155 shipped decoding support using jxl-rs, a decoder written in pure Rust, and Firefox 158 turned it on by default, so all three major browser engines can now decode JPEG XL. DNG 1.7 can also use it for camera raw data. Its approach — the encoder learns the context rules and ships them with the file — sits between hand-written rules (CALIC, JPEG-LS) and neural probability models (learned compression from PixelCNN on).",
  ],
  modules: ["prediction", "context", "ans", "lz77"],
});
