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
    { year: 1974, lane: "org", std: "Ahmed, Natarajan & Rao",
      name: ["DCT 诞生：把像素改写成余弦图样的配方", "The DCT: rewriting pixels as a recipe of cosine waves"],
      problem: ["照片里相邻像素的值几乎一样，逐个存像素，等于把邻居已经说过的话再说一遍。需要一种改写方法，让这部分重复集中到少数几个数里。", "Neighboring pixels in a photo are almost equal, so storing every pixel repeats what the neighbors already said. What was needed was a way to rewrite a block so that this repetition collapses into a few numbers."],
      steps: [
        { do: ["取一行 8 个像素，把它写成 8 个固定余弦图样的加权和：第 0 个图样是一条平线，越往后起伏越快，第 7 个几乎每个像素都上下翻一次。存下 8 个权重（叫“系数”），代替 8 个像素值。", "Take a row of 8 pixels and write it as a weighted sum of 8 fixed cosine patterns: pattern 0 is flat, later ones wiggle faster, and pattern 7 flips up and down at almost every pixel. Store the 8 weights (called coefficients) instead of the 8 pixel values."],
          why: ["这只是换一种说法，就像把一段声音写成“弹了哪几个音、各多响”。数的个数不变，反变换能把像素原样算回来，所以这一步本身不丢信息；好处要到下一步才显出来。", "This is only a change of description, like writing a sound as which notes are played and how loud. The count of numbers stays the same and the inverse transform gives the pixels back exactly, so this step loses nothing by itself; the payoff shows in the next step."] },
        { do: ["举个例子：一段平缓渐变 100, 102, 104, …, 114。变换后只有两个明显的数，302.6 和 −12.9；其余 6 个的绝对值都不超过 1.4，其中 3 个正好是 0。", "An example: a gentle ramp 100, 102, 104, …, 114. After the transform only two numbers are sizable, 302.6 and −12.9; the other six are at most 1.4 in size, and three of them are exactly 0."],
          why: ["在 8 个像素这么小的范围里，真实照片大多是平滑的：平均亮度和整体坡度这两个慢图样就能解释几乎全部内容，快图样的权重接近 0。原本 8 个都得认真存的数，变成 2 个大数加一串近乎为零的小数，而近乎为零的数正是后面量化（除以步长再取整）和熵编码最容易压得很小的东西。", "Over a span as short as 8 pixels, real photos are mostly smooth: two slow patterns, average brightness and overall slope, explain nearly everything, and the fast patterns get weights near zero. Eight numbers that all needed care become two large ones plus near-zeros, and near-zeros are exactly what the later quantization (divide by a step, round) and entropy coding shrink most cheaply."] },
        { do: ["余弦图样暗含一个做法：把这 8 个像素在两端“照镜子”延伸（100…114 114…100），而不是首尾相接地重复。", "The cosine patterns implicitly extend the 8 pixels by mirroring them at the ends (100…114 114…100) instead of repeating them end to end."],
          why: ["普通的傅里叶变换相当于首尾相接，114 后面紧跟 100，凭空多出一个跳变，要用很多快图样才能描述。镜像延伸没有跳变，能量就老老实实留在慢图样里。", "The ordinary Fourier transform effectively repeats end to end, putting 100 right after 114: a fake jump that takes many fast patterns to describe. Mirroring has no jump, so the energy stays in the slow patterns."] },
        { do: ["1974 年，Nasir Ahmed、T. Natarajan 和 K. R. Rao 三位研究者在《IEEE 计算机汇刊》上发表了这个变换，并把它和理论上最优的变换做了比较。", "In 1974 three researchers, Nasir Ahmed, T. Natarajan and K. R. Rao, published the transform in the journal IEEE Transactions on Computers and compared it with the theoretically best transform."],
          why: ["理论最优的那种变换（Karhunen-Loève 变换）要根据每类图像的统计规律单独算出一套图样，解码端也得拿到这套图样才能还原。DCT 的图样是固定的，效果却和最优者非常接近，所以编码器和解码器可以直接内置，不必额外传任何东西。", "The theoretically best transform (the Karhunen-Loève transform) derives its own set of patterns from the statistics of each kind of image, and the decoder needs that set too. The DCT's patterns are fixed yet perform very close to the best, so encoder and decoder simply build them in and nothing extra has to be sent."] },
      ],
      result: ["把同样的做法先用在行上、再用在列上，就得到 8×8 块的 64 个二维图样。18 年后，1992 年的 JPEG 标准就以 8×8 DCT 为核心。", "Applying the same idea along rows and then columns gives 64 two-dimensional patterns for an 8×8 block. Eighteen years later, the 1992 JPEG standard was built around the 8×8 DCT."],
      src: [["Ahmed, Natarajan & Rao · Discrete Cosine Transform (1974)","https://doi.org/10.1109/T-C.1974.223784"]] },
    { year: 1986, lane: "org", std: "ISO + CCITT (ITU-T)",
      name: ["JPEG 委员会成立", "The JPEG committee forms"],
      problem: ["没有共同的照片压缩方法时，每种应用各压各的，图片没法在不同系统之间交换；做压缩芯片的厂商也只能为单一用途小批量生产，成本降不下来。", "Without a shared compression method, each application squeezed photos its own way, so pictures could not move between systems, and makers of compression chips could only build small runs for single uses, which kept costs high."],
      steps: [
        { do: ["1986 年，两个国际标准组织把各自的照片专家组合并成一个：ISO（国际标准化组织，为计算机和工业产品定标准）和 CCITT（国际电信标准组织，今天叫 ITU-T）。合并后的小组叫“联合图像专家组”，英文 Joint Photographic Experts Group，缩写就是 JPEG。", "In 1986 two international standards bodies merged their photo expert groups into one: ISO (the International Organization for Standardization, which sets standards for computers and industrial products) and CCITT (the international telecom standards body, today called ITU-T). The joint group was named the Joint Photographic Experts Group: JPEG."],
          why: ["如果两家各出一个标准，“互不相通”的问题只是换了个地方重演。只有一个联合标准，电脑软件和电信设备才会读写同样的比特。", "If each body published its own standard, the incompatibility would simply move elsewhere. One joint standard means computer software and telecom equipment read and write the same bits."] },
        { do: ["先定目标，再挑方法：压缩效果接近当时最好水平，尤其是在“很好”到“极好”的画质区间；用户能自己在画质和文件大小之间取舍；适用于任意尺寸、任意颜色表示的照片；计算量要小，既能在普通处理器上用软件跑，也能做成便宜的芯片。", "Set goals before choosing a method: compression near the best of its day, especially at \"very good\" to \"excellent\" quality; a user-adjustable trade-off between quality and file size; work for photos of any size and any color representation; and computation light enough to run in software on ordinary processors and to build into cheap chips."],
          why: ["目标先写下来，候选方法才能按同一把尺子比较。“计算量小”这一条，会淘汰那些很巧妙、但在 1980 年代的硬件上太慢太贵的方案。", "Writing the goals down first means every candidate is measured with the same ruler. The light-computation rule rules out methods that are clever but too slow or too costly for 1980s hardware."] },
      ],
      result: ["委员会的名字后来成了文件的名字：今天的 .jpg。", "The committee's name became the name of the file: today's .jpg."],
      src: [["ITU Journal 2020 · JPEG-1 history","https://www.itu.int/dms_pub/itu-s/opb/journal/S-JOURNAL-ICTS.V3I1-2020-13-PDF-E.pdf"]] },
    { year: 1988, lane: "org", std: "Copenhagen, 1987–88",
      name: ["让人眼投票：盲测选出 8×8 DCT", "Letting eyes vote: a blind test picks the 8×8 DCT"],
      problem: ["委员会收到 12 种候选压缩方法，提出者都说自己最好，而标准只能选一种。该用什么定输赢？", "The committee received 12 candidate compression methods, each claimed by its proposers to be the best, and the standard could adopt only one. How should the winner be decided?"],
      steps: [
        { do: ["1987 年 6 月在哥本哈根，用 12 种方法压缩同一批测试照片，请观看者在不知道哪张出自哪种方法的情况下给画质打分（所谓“盲测”）。12 种被筛到 3 种。", "In June 1987 in Copenhagen, the same test photos were compressed by all 12 methods, and viewers scored picture quality without knowing which method made which picture (a \"blind\" test). The 12 were cut to 3."],
          why: ["简单的误差数字常和人眼感受对不上：整张图亮度都偏一点，平均误差很大，人却看不出；脸上冒出一小块斑，平均误差很小，人一眼就看到。不告诉评委出处，也能防止他们偏向自家方法。", "Simple error numbers often disagree with what eyes see: brightening the whole picture slightly gives a large average error nobody notices, while a small blotch on a face gives a tiny average error everyone notices. Hiding which method made which picture also keeps judges from favoring their own."] },
        { do: ["三个工作小组分别改进剩下的 3 种方法，1988 年 1 月再做一轮更严格的测试。胜出的是 ADCT（“自适应 DCT”）：把图像切成 8×8 小块，每块做 DCT。", "Three working groups refined the remaining 3, and in January 1988 a second, stricter test was run. The winner was ADCT (\"adaptive DCT\"): cut the image into 8×8 blocks and apply the DCT to each."],
          why: ["DCT 把一块像素拆成从慢到快的图样，而人眼对很细、很快的明暗起伏不敏感。编码器于是可以把快图样的系数取整得很粗，把慢图样留得很准；省下的比特都来自人眼本来就看不清的部分，所以同样大小的文件，看上去画质最好。", "The DCT splits a block into patterns from slow to fast, and eyes are not very sensitive to fine, fast ripples. So the encoder can round fast-pattern coefficients coarsely and keep slow ones accurate; the bits it saves come from detail eyes barely see, which is why it looked best at the same file size."] },
      ],
      result: ["赢家由观看者的评分决定，而不只看误差数字。1988 到 1990 年，委员会又把方法的每个细节逐一定义、模拟和验证，好让不同公司各自写的程序能读懂彼此的文件。", "The winner was decided by viewers' scores, not by error numbers alone. From 1988 to 1990 the committee then defined, simulated and checked every detail, so that programs written independently by different companies could read each other's files."],
      src: [WALLACE] },
    { year: 1991, lane: "org", std: "Independent JPEG Group",
      name: ["人人可用的免费 JPEG 代码", "Free JPEG code anyone could use"],
      problem: ["标准是一份很长的技术文件。让每家公司各自照着写编解码程序，又慢又贵，还容易写出细节不一致、互相读不懂的版本；小开发者更是负担不起。", "A standard is a long technical document. Having every company write its own encoder and decoder from it is slow and costly, easily yields versions that differ in details and cannot read each other's files, and is out of reach for small developers."],
      steps: [
        { do: ["1991 年 10 月 7 日，一群自称“独立 JPEG 小组”的程序员（Tom Lane、Philip Gladstone、Luis Ortiz 等人）公开发布了免费的 C 语言源代码，比标准正式批准早了将近一年。代码允许任何用途，还明确鼓励拿去做商业产品，不收版税。", "On 7 October 1991 a group of programmers calling themselves the Independent JPEG Group (Tom Lane, Philip Gladstone, Luis Ortiz and others) released free C source code, almost a year before the standard was formally approved. It allowed any use and explicitly encouraged royalty-free commercial products."],
          why: ["任何程序只要把这份代码编译进去，就能读写 JPEG，不用自己啃完整份标准。门槛从“组个团队写编解码器”降到“下载、编译”。", "Any program could read and write JPEG by compiling this code in, without working through the whole standard. The barrier dropped from \"staff a team to write a codec\" to \"download and compile\"."] },
        { do: ["代码把可移植放在第一位，能在各种计算机上编译。第一版只实现了最常用的顺序模式（从上到下一次解码完），没做渐进模式（先糊后清）和无损模式；算术编码因为可能涉及 IBM 等公司的专利，被整个删掉。", "The code put portability first, so it compiled on many kinds of computers. The first release covered only the common sequential modes (decoded top to bottom in one pass), not the progressive (blurry first, sharper later) or lossless modes; arithmetic coding was removed entirely because it might be covered by patents held by IBM and others."],
          why: ["文件格式要靠所有读者解出一样的结果才算数。大家用同一份代码，同一个 .jpg 在不同软件里看起来就一样。反过来，这份最常用的代码不支持算术编码，再加上专利顾虑，几乎所有 JPEG 文件都只用哈夫曼编码，尽管算术编码能再小约 5% 到 10%。", "A file format only works if every reader decodes it the same way; with everyone using the same code, a .jpg looks the same in every program. The flip side: since the most widely used code lacked arithmetic coding, and patents loomed, nearly all JPEG files used Huffman coding only, even though arithmetic coding makes files about 5 to 10% smaller."] },
      ],
      result: ["这份代码成了事实上通用的 JPEG 引擎。它的后代至今仍被大量使用，比如更快的 libjpeg-turbo，以及在其基础上把文件压得更小的 mozjpeg。", "The code became the de facto common JPEG engine. Its descendants are still widely used, such as the faster libjpeg-turbo and mozjpeg, which builds on it to make smaller files."],
      src: [["IJG · jpeg-1 README (7 Oct 1991)","https://fuchsia.googlesource.com/third_party/libjpeg-turbo/+/refs/tags/jpeg-1/README"]] },
    { year: 1992, lane: "both", key: true, short: "JPEG", std: "T.81 (Sep 1992) · ISO/IEC 10918-1 (1994)",
      name: ["JPEG：让照片小几十倍的第一套通用方法", "JPEG: the first common recipe for making photos dozens of times smaller"],
      problem: ["不压缩时，彩色照片每个像素要 24 比特（红、绿、蓝各 8 比特），一幅 640×480 的屏幕图就约 0.9 MB。对上世纪九十年代初的硬盘和电话线调制解调器来说，这样的照片既占地方又传得慢。", "Uncompressed, a color photo takes 24 bits per pixel (8 each for red, green and blue), so even a 640x480 screen image is about 0.9 MB. For early-1990s hard disks and phone-line modems, such photos were costly to store and slow to send."],
      steps: [
        { do: ["把每个像素的红、绿、蓝换算成一个亮度值和两个色差值，再让每 2×2 个像素共用一组色差值。", "Convert each pixel's red, green and blue into one brightness value and two color-difference values, then let each 2x2 block of pixels share one pair of color values."],
          why: ["人眼看细节几乎全靠明暗，对颜色的分辨要粗得多：在一张清晰的黑白照片上叠一层略模糊的颜色，看上去仍然清晰。所以亮度保留全部细节、颜色只留四分之一，画面几乎没变，数字却少了一半：三个全尺寸通道变成一个全尺寸加两个四分之一，合计 1.5 个。", "We see fine detail almost entirely through brightness and resolve color much more coarsely: lay slightly blurred color over a sharp black-and-white photo and it still looks sharp. So keeping full brightness detail and only a quarter of the color detail barely changes the picture, yet half of all the numbers are gone: 3 full channels become 1 full plus 2 quarter channels, 1.5 in total."] },
        { do: ["把图切成 8×8 的小块，对每块做 DCT：把这 64 个像素改写成 64 种余弦花纹的加权和，花纹从完全平坦一直到最细的棋盘格。", "Cut the image into 8x8 blocks and apply the DCT to each: rewrite the 64 pixels as a weighted sum of 64 cosine patterns, from a perfectly flat tile up to the finest checkerboard."],
          why: ["照片在 8 个像素的范围内通常变化很慢，所以一块的内容几乎都落在平坦和缓变的几种花纹上，细花纹的权重接近 0。比如一小块天空，几乎就是“浅蓝，下方略深”：两个大权重，加上 62 个很小的数。", "Over a span of 8 pixels a photo usually changes slowly, so almost all of a block's content lands on the flat and gently varying patterns, and the fine patterns get weights near zero. A patch of sky is nearly just \"light blue, a bit darker at the bottom\": two large weights and 62 tiny ones."] },
        { do: ["把 64 个权重各自除以量化表里的步长再取整；花纹越细，步长越大。常见软件里的“质量”滑块，通常就是把这些步长整体调大或调小。", "Divide each of the 64 weights by a step size from a quantization table and round to an integer, using bigger steps for finer patterns. The \"quality\" slider in common software usually just makes all the steps larger or smaller."],
          why: ["人眼不擅长察觉淡而细的波纹，那里的误差看不出来；而小权重除以大步长，取整后就成了 0。这一步之后，典型的一块只剩几个非零数。除了第一步丢掉的颜色细节，整个流程主要就是在这里丢信息。", "Our eyes are poor at noticing faint, fine ripples, so errors there go unseen; and a small weight divided by a large step rounds to 0. After this step a typical block keeps only a handful of nonzero numbers. Apart from the color detail dropped in step 1, this rounding is where the pipeline throws information away."] },
        { do: ["按“之”字形从粗花纹到细花纹读出 64 个数，让 0 都挤到末尾；每个非零数和它前面连续 0 的个数配成一对来写，末尾的一串 0 只用一个“本块结束”记号代替；最常见的配对给最短的 Huffman 码。", "Read the 64 numbers in a zigzag from coarse to fine patterns so the zeros pile up at the end; write each nonzero number paired with how many zeros came before it, replace the trailing zeros with a single \"end of block\" mark, and give the most common pairs the shortest Huffman codes."],
          why: ["这样就不必为五十多个 0 一个个花比特，一块平滑区域可能只要几个短码，而不是 64 个数。", "No bits are spent on fifty-odd zeros one by one: a smooth block may need only a few short codes instead of 64 numbers."] },
      ],
      result: ["标准于 1992 年 9 月批准。为它写 1992 年综述论文的 Gregory Wallace 按“每像素平均花多少比特”（不压缩是 24 比特）给出经验：对一般场景的彩色照片，0.25 到 0.5 比特就有中等到良好的画质，一张 1200 万像素照片只需 0.4 到 0.75 MB，是原始 36 MB 的 1/100 到 1/50；0.75 到 1.5 比特为优秀（1.1 到 2.3 MB）；1.5 到 2 比特通常与原图看不出差别（2.3 到 3 MB，约原始的 1/16 到 1/12）。除了常用的自上而下逐行模式，标准还提供渐进模式（先出整张模糊图，每一轮更清晰）、分层模式（先小图，再逐级放大）和无损模式。", "The standard was approved in September 1992. Gregory Wallace, who wrote its 1992 overview paper, gave a guide in bits per pixel, the average number of bits the file spends per pixel (24 when uncompressed): for color photos of ordinary scenes, 0.25 to 0.5 bits already looks moderate to good, so a 12-megapixel photo fits in 0.4 to 0.75 MB, 1/100 to 1/50 of its raw 36 MB; 0.75 to 1.5 bits looks excellent (1.1 to 2.3 MB); and 1.5 to 2 bits is usually indistinguishable from the original (2.3 to 3 MB, about 1/16 to 1/12 of raw). Besides the usual top-to-bottom mode, the standard offered a progressive mode (the whole picture blurry first, sharper with each pass), a hierarchical mode (a small version first, then larger ones) and a lossless mode."],
      lossless: ["常规路线不是无损的：颜色换算、颜色共用和取整都会改动像素，即使质量设为 100，本页的 16×16 测试色块仍有 254/256 个像素被改动。标准另有一条完全不用 DCT 的无损路线：用左、上、左上三个邻居按 7 个公式之一预测每个像素（整张图选定一个，例如“左 + 上 − 左上”，即假设明暗按固定坡度变化），只存预测误差，再用 Huffman 或算术编码写出；一般彩色照片通常只能压到约一半。", "The normal route is not lossless: color conversion, color sharing and rounding all alter pixels, and even at quality 100 our 16x16 test patch still had 254 of 256 pixels changed. The standard has a separate lossless route with no DCT: predict each pixel from its left, upper and upper-left neighbors with one of 7 formulas chosen once per image (for example left + above - upper-left, which assumes brightness changes at a steady slope), store only the prediction error, and code it with Huffman or arithmetic coding; ordinary color photos typically shrink only to about half."],
      src: [T81, WALLACE] },
    { year: 1992, lane: "org", std: "JFIF 1.02 (1992) · Exif (1995) · T.871 (2011)",
      name: ["JFIF 与 Exif：让压缩数据变成谁都能打开的 .jpg 文件", "JFIF and Exif: turning compressed data into a .jpg file anyone can open"],
      problem: ["1992 年的标准只规定压缩后的数字怎么写，有意不规定三个颜色通道各代表什么、像素是不是正方形。两个程序读同一个文件，可能显示出完全不同的颜色。", "The 1992 standard specifies how the compressed numbers are written, but deliberately not what the three color channels mean or whether pixels are square. Two programs reading the same file could show completely different colors."],
      steps: [
        { do: ["1992 年 9 月，C-Cube Microsystems 公司的 Eric Hamilton 写出 JFIF（JPEG 文件交换格式）1.02 版。它规定：一个通道就是灰度图；三个通道就是 Y（亮度）加 Cb、Cr（两个色差），按电视行业的标准公式定义，并给出与 RGB 互相换算的精确公式。", "In September 1992 Eric Hamilton of C-Cube Microsystems wrote JFIF (the JPEG File Interchange Format), version 1.02. It says: one channel means grayscale; three channels mean Y (brightness) plus Cb and Cr (two color differences), defined by the TV industry's standard formula, with exact formulas for converting to and from RGB."],
          why: ["核心标准不限定颜色表示，是为了服务各种应用；代价是文件里的一组数，比如 (120, 90, 200)，既可能是红绿蓝，也可能是亮度加色差，两种读法得到的颜色天差地别。JFIF 把含义定死，任何看图软件都显示出同样的颜色。", "The core standard left color open so it could serve any application; the price is that a triple like (120, 90, 200) could mean red-green-blue or brightness-plus-color, and the two readings give wildly different colors. JFIF fixes one meaning, so every viewer shows the same colors."] },
        { do: ["在文件开头加一小段固定格式的说明：版本号、像素密度（每英寸或每厘米多少点，横竖两个方向分别给出，由此也知道像素的宽高比），还可以附一张小缩略图。", "Put a small fixed-format header at the start of the file: a version number, pixel density (dots per inch or per centimeter, given separately for width and height, which also gives the pixel's shape), and an optional small thumbnail."],
          why: ["知道密度，打印时才知道该印多大；像素不是正方形时，显示出来也不会被拉歪。缩略图让文件浏览器不必解码整张大图就能显示预览。", "Density tells a printer how large to print, and keeps non-square pixels from being displayed stretched. The thumbnail lets a file browser show a preview without decoding the full image."] },
        { do: ["1995 年 10 月，日本电子工业振兴协会（JEIDA）为数码相机发布 Exif 1.0：图像部分仍是普通的 JPEG 压缩数据，只是在旁边插入额外的数据段，记录相机设置等拍摄信息。", "In October 1995 the Japan Electronic Industries Development Association (JEIDA) released Exif 1.0 for digital cameras: the picture is still ordinary JPEG compressed data, with extra data sections inserted beside it that record camera settings and other shooting information."],
          why: ["图像部分没动，任何能解 JPEG 的软件照样能显示照片；懂 Exif 的相册软件则能额外读出拍摄信息。新功能加在旁边而不是改图像本身，旧软件就不会因此失灵。", "The picture part is untouched, so any JPEG decoder still shows the photo, while photo software that understands Exif also reads the shooting data. Adding features beside the image instead of changing it means old software keeps working."] },
      ],
      result: ["JFIF 很快成了事实标准，很晚才正式写进国际标准（2011 年 ITU-T，2013 年 ISO）。Exif 则几乎被所有数码相机采用，所以你手机里的照片通常就是带 Exif 的 JPEG。", "JFIF quickly became the de facto standard and was formally standardized only much later (ITU-T in 2011, ISO in 2013). Exif is supported by almost all digital cameras, so a camera photo is usually a JPEG carrying Exif data."],
      src: [["Library of Congress · JFIF","https://loc.gov/preservation/digital/formats/fdd/fdd000018.shtml"]] },
    { year: 1998, lane: "lossless", key: true, short: "JPEG-LS", std: "T.87 (Jun 1998) · ISO/IEC 14495-1 (1999)",
      name: ["JPEG-LS：逐像素看邻居的无损编码", "JPEG-LS: lossless coding that reads the neighborhood pixel by pixel"],
      problem: ["1992 年 JPEG 的无损模式给整张图只选一个预测公式，比如“取左边邻居”，那么每遇到一条竖向边缘（如电线杆的轮廓）都会猜错；平坦的天空和杂乱的草地又共用一张编码表，平坦处白白多花比特。", "The 1992 JPEG lossless mode picks one prediction formula for the whole image, say “copy the left neighbor”, so it guesses wrong at every vertical edge, such as the outline of a pole; and flat sky and busy grass share one code table, so flat areas waste bits."],
      steps: [
        { do: ["每个像素看三个已解码的邻居：左 a、上 b、左上 c。若 c 比 a、b 都亮，就预测 a、b 中较暗的那个；若 c 比两者都暗，就预测较亮的那个；否则预测 a+b−c（假设亮度是平缓的斜坡）。这条规则叫“中值边缘检测”（MED），结果恰好是 a、b、a+b−c 三者的中位数。", "For each pixel, look at three already-decoded neighbors: left a, above b, upper-left c. If c is brighter than both a and b, predict the darker of the two; if c is darker than both, predict the brighter; otherwise predict a+b−c, which assumes brightness is a smooth slope. This rule is called the median edge detector (MED); its answer is exactly the median of a, b and a+b−c."],
          why: ["左上角的邻居能透露边缘横在哪里。例如上方一排是亮的天空（b=c=200），左边已是暗的屋顶（a=50）：c 和上方一样亮，说明亮暗交界横在本行与上一行之间，当前像素多半和左边一样暗，MED 预测 50，猜中；若整图固定“取上方”，会猜 200，差 150。规则逐像素自动切换，不必为整张图押一个公式。", "The upper-left neighbor reveals where an edge runs. Say the row above is bright sky (b=c=200) and the pixel to the left is already dark roof (a=50). Since c is as bright as the row above, the boundary runs between this row and the one above, so the current pixel is probably as dark as its left neighbor: MED predicts 50 and is right, while a fixed “copy above” rule would predict 200 and miss by 150. The choice switches per pixel, with no single bet for the whole image."] },
        { do: ["再量三个局部差值（右上减上、上减左上、左上减左），每个粗分成 9 档，共 9×9×9=729 种组合；把正负完全相反的两种组合（比如“由亮变暗”和“由暗变亮”）合并，剩 365 类。每一类叫一个“上下文”，各自记录最近的误差有多大。", "Measure three local differences (upper-right minus above, above minus upper-left, upper-left minus left) and sort each into 9 coarse levels: 9×9×9 = 729 combinations. Merge each pair that is an exact sign flip of the other (say “bright to dark” versus “dark to bright”), leaving 365 classes. Each class is called a context and keeps its own record of how big recent errors were."],
          why: ["误差大小取决于周围有多“忙”：平坦天空里误差多是 ±1，纹理里可能到 ±30。分开记账，平坦处就能用很短的码，纹理处用较长的码，而不是全图用一个折中长度。正负翻转的邻域误差规律相同，合并后每类攒到的样本翻倍，统计学得更快。", "How large an error is depends on how busy the surroundings are: in flat sky errors are mostly ±1, in texture they may reach ±30. Separate books let flat areas use very short codes and textured areas longer ones, instead of one compromise length everywhere. A neighborhood and its sign flip produce the same error pattern, so merging them doubles the examples each class learns from."] },
        { do: ["每个上下文还记录误差平均偏正还是偏负，并据此把下一次预测往回挪一点（偏差校正）。", "Each context also tracks whether its errors lean positive or negative on average, and shifts its next prediction back by that amount (bias correction)."],
          why: ["固定规则在某类邻域里常常总往同一边错，比如在缓慢变亮的渐变上总猜得偏暗一点。把这种系统性偏差学出来抵消，误差重新集中在 0 附近，而越接近 0 的数码越短。", "A fixed rule often misses in the same direction in a given kind of neighborhood, for example always a little too dark on a slowly brightening gradient. Learning and cancelling that lean recentres errors around 0, and numbers near 0 get the shortest codes."] },
        { do: ["先把误差折成非负数（0、−1、1、−2、2… 依次变成 0、1、2、3、4…），再用 Golomb–Rice 码写出：除以 2 的 k 次方，商写成“若干个 1 加一个 0”，余数直接写 k 位。k 按该上下文的平均误差选，误差大的上下文 k 也大；单个码的长度设了上限。", "Fold each error into a non-negative number (0, −1, 1, −2, 2 … become 0, 1, 2, 3, 4 …), then write it with a Golomb–Rice code: divide by 2 to the power k, write the quotient as a row of 1s ending in a 0, and the remainder as k plain bits. k is picked from the context's average error, larger for busier contexts, and any single code has a maximum length."],
          why: ["预测误差的分布是“0 最常见，往两边按固定比例递减”，这种码对这种分布几乎最优。例如 k=2 时，12 写成商 3（1110）加余数 0（00），共 6 位；而且不用存码表，只需移位和计数，软件快，芯片也便宜。", "Prediction errors are most often 0 and become rarer by a steady ratio on both sides; this code is nearly optimal for that shape. With k=2, for example, 12 becomes quotient 3 (1110) plus remainder 0 (00), 6 bits in all. It needs no stored table, only shifts and counting, so it is fast in software and cheap in chips."] },
        { do: ["当三个局部差值都为 0（周围完全平坦），切换到“游程模式”：不再逐个编码，而是记下“接下来有多少个像素和左边一样”。", "When all three local differences are zero (the neighborhood is perfectly flat), switch to run mode: instead of coding pixels one by one, record how many of the following pixels equal the left one."],
          why: ["上一步的码每个像素至少 1 位。扫描文档的白底上，一行 500 个相同像素逐个编码至少 500 位，记成一个数“500”只需几个到十几个位。", "The code above spends at least 1 bit per pixel. On the white background of a scanned page, 500 identical pixels would cost at least 500 bits one by one, but the single number “500” takes only a handful of bits."] },
      ],
      result: ["1998 年批准，源自惠普实验室的 LOCO-I 算法。在 17 张 8 位测试图上（未压缩时每个样本 8 位，“样本”指一个像素在一个颜色通道里的值），JPEG-LS 平均 3.19 位/样本，约为原始大小的 40%；1992 年无损 JPEG 用 Huffman 编码是 4.08（约 51%），PNG 是 3.46（约 43%）。它比当时最强的学术编码器 CALIC（3.06）只大约 4%，速度却快约 8 倍。", "Approved in 1998, based on the LOCO-I algorithm from Hewlett-Packard's research labs. On 17 standard 8-bit test images (uncompressed, each sample takes 8 bits; a sample is one pixel's value in one color channel), JPEG-LS averaged 3.19 bits per sample, about 40% of the raw size, versus 4.08 (about 51%) for 1992 lossless JPEG with Huffman coding and 3.46 (about 43%) for PNG. It came within about 4% of CALIC (3.06), the strongest academic coder of the time, while running about 8 times faster."],
      lossless: ["能，这正是它的主要用途。把参数 NEAR 设为大于 0 就成了近无损：误差先按 2×NEAR+1 的步长取整再编码，于是每个像素与原图之差保证不超过 NEAR，比如 NEAR=2 时最多差 2。", "Yes, that is its main purpose. Setting the parameter NEAR above 0 makes it near-lossless: each error is rounded to steps of 2×NEAR+1 before coding, so every pixel is guaranteed to be within NEAR of the original, for example within 2 when NEAR=2."],
      src: [["Weinberger, Seroussi & Sapiro · LOCO-I (2000), Table II","https://www.sfu.ca/~jiel/courses/861/ref/LOCOI.pdf"], ["ITU-T T.87","https://www.itu.int/rec/T-REC-T.87-199806-I/en"]] },
    { year: 2000, lane: "both", key: true, short: "JPEG 2000", std: "ISO/IEC 15444-1 (Dec 2000) · T.800 (2002)",
      name: ["JPEG 2000：小波与可随时截断的文件", "JPEG 2000: wavelets and a file you can cut short anywhere"],
      problem: ["JPEG 压得很狠时 8×8 方块会显形：未压缩的彩色照片每像素 24 位，1200 万像素就是 36 MB；压到每像素 0.25 位，只剩约 0.4 MB（约原始的 1/100），JPEG 标准 1992 年的概述论文（作者 Gregory Wallace）对 0.25 到 0.5 位这一档的评价也只是“中等到良好”。而要无损保存得换另一种模式另存一份，实际中缩略图也要另存一份。", "Squeeze a JPEG hard and its 8×8 squares show. An uncompressed color photo takes 24 bits per pixel, so 12 megapixels is 36 MB; at 0.25 bits per pixel it is about 0.4 MB (about 1/100 of raw), and the standard's 1992 overview paper, by Gregory Wallace, rates 0.25 to 0.5 bits per pixel only “moderate to good”. An exact copy needs a different mode and a separate file, and in practice a thumbnail is stored separately too."],
      steps: [
        { do: ["不切 8×8 方块，而对整张图（或很大的分块）做小波变换：每一级把图拆成一张长宽各减半的模糊图，加三张“细节图”（横向、纵向、斜向的变化），再对模糊图重复几次。", "Instead of 8×8 squares, apply a wavelet transform to the whole image (or large tiles): each level splits the picture into a blurry copy at half the width and height plus three detail images (horizontal, vertical and diagonal changes), then repeats on the blurry copy several times."],
          why: ["照片大部分区域平滑，细节图里绝大多数数接近 0，量化后多半变成 0，很好压。压狠时，丢掉的是细节图里的小数值，损失表现为整体略微变软，像对焦稍有偏差；JPEG 则是每个方块各自出错，形成一张规则的网格，人眼一眼就能看出来。", "Most of a photo is smooth, so most numbers in the detail images are near 0 and quantize to 0, which compresses well. Squeezed hard, what gets dropped is small detail values, so the damage looks like gentle overall softening, like slightly missed focus; JPEG instead errs block by block, leaving a regular grid the eye spots at once."] },
        { do: ["提供两种小波：一种叫 5/3，全用整数“提升”步骤实现，每步只是“加上一个取整后的预测值”，解码时原样减回去；另一种叫 9/7，用小数计算，用于有损压缩。", "Two wavelets are offered. One, called 5/3, is built entirely from integer lifting steps, each of which just adds a rounded prediction that the decoder subtracts back. The other, called 9/7, uses fractional arithmetic and is meant for lossy coding."],
          why: ["编码端和解码端做完全相同的整数取整，减回去分毫不差，所以 5/3 能逐位还原原图；9/7 的结果取决于解码端的计算精度，不能精确还原，但能把图像能量更集中到少数系数上，允许损失时同样大小画质更高。", "Encoder and decoder do the identical integer rounding, so subtracting it back is exact and 5/3 restores the original bit for bit. 9/7's result depends on the decoder's arithmetic precision, so it cannot be undone exactly, but it packs the image's energy into fewer coefficients, giving better quality at the same size when some loss is allowed."] },
        { do: ["把每张小波图切成小“码块”，每块按位平面编码：先写所有系数的最高位，再写次高位，依此类推（位平面就是所有数同一位组成的一层）。每个比特交给算术编码器，概率根据邻近系数已写出的比特来估计。", "Cut each wavelet image into small code blocks and code each block bit plane by bit plane: first the top bit of every coefficient, then the next bit, and so on (a bit plane is the layer formed by the same bit position of every number). Each bit goes to an arithmetic coder whose probabilities come from the already-written bits of nearby coefficients."],
          why: ["高位决定大局，就像先说“约 4000”，再说“4200”，再说“4180”。每多写一层图像就更接近原图，所以在任何位置停下，拿到的都是这个大小下尽量好的图。邻居的高位已经知道，当前比特也就能猜得较准，算术编码因此省位。", "Top bits carry the big picture, like saying “about 4,000”, then “4,200”, then “4,180”. Each extra layer brings the image closer to the original, so stopping anywhere still gives a good image for that size. Since the neighbors' top bits are already known, the current bit can be guessed fairly well, which the arithmetic coder turns into savings."] },
        { do: ["编码器量出每个码块每一遍编码“多花一个字节能减少多少误差”，按性价比把各块的片段排成若干质量层，同时按分辨率级别排列。这套做法叫 EBCOT，意思是“带最优截断的嵌入式分块编码”。", "The encoder measures, for every coding pass of every block, how much error each extra byte removes, and orders the pieces into quality layers by value for money, also grouped by resolution level. The scheme is called EBCOT, short for “embedded block coding with optimized truncation”."],
          why: ["于是一个文件能服务多种用途：只读前几层得到低质量预览，跳过高分辨率的细节图得到缩略图，读到底得到全质量甚至原图，不用为每种用途另存文件。", "So one file serves many uses: read only the first layers for a low-quality preview, skip the high-resolution detail images for a thumbnail, read to the end for full quality or the exact original, with no separate file for each use."] },
      ],
      result: ["同一个文件可在任意位置截断使用。2002 年，医院存储和交换医学影像的 DICOM 标准收录了它；2005 年，好莱坞几大电影公司组成的数字影院联盟（DCI）把它定为影院放映格式。但它的计算量比 JPEG 大得多，网页上基本没用起来：Safari 从第 5 版起支持，到第 18 版又去掉了。", "One file can be cut short anywhere and still used. In 2002 DICOM, the standard hospitals use to store and exchange medical images, added it; in 2005 Digital Cinema Initiatives (DCI), the major Hollywood studios' joint body, made it the cinema projection format. But it needs much more computation than JPEG and never caught on for web pages: Safari supported it from version 5, then dropped it in version 18."],
      lossless: ["能，而且和有损用同一种文件格式：走整数可逆的 5/3 小波就能逐位还原。这样的无损文件截短后，还能直接当作较小的有损版本来用。", "Yes, in the same file format as lossy: the integer, reversible 5/3 wavelet restores the image bit for bit. Such a lossless file can also be cut short and used directly as a smaller lossy version."],
      src: [["ITU-T T.800","https://www.itu.int/ITU-T/recommendations/rec.aspx?id=5281"], ["Taubman · EBCOT","https://www.ee.nthu.edu.tw/~cwlin/courses/multimedia/notes/EBCOT.pdf"]] },
    { year: 2009, lane: "encoder", std: "IJG libjpeg 7 (27 Jun 2009)",
      name: ["免费参考库终于启用算术编码", "The free reference library finally switches on arithmetic coding"],
      problem: ["1992 年的标准就允许用算术编码代替 Huffman，为标准写综述论文的 Gregory Wallace 估计文件能再小 5% 到 10%；但 IBM、AT&T 和三菱握有相关专利，用了就有授权风险，于是几乎所有软件都只用 Huffman。", "The 1992 standard already allowed arithmetic coding in place of Huffman, which Gregory Wallace, author of the standard's overview paper, estimated makes files another 5 to 10% smaller; but IBM, AT&T and Mitsubishi held patents on it, so almost all software stuck with Huffman to avoid licensing trouble."],
      steps: [
        { do: ["把最后一步的 Huffman 码表换成算术编码器：它边读图边更新各种符号的概率估计，按概率分配比特，不再受“每个符号至少一整比特”的限制。", "Replace the Huffman code table in the last step with an arithmetic coder, which updates its probability estimates as it reads the image and spends bits according to those probabilities, free of the \"at least one whole bit per symbol\" limit."],
          why: ["量化之后，“这里是 0”“本块结束”这类符号极其常见。某个符号若有 90% 的把握出现，Huffman 仍至少要给它 1 比特，理论上却只需约 0.15 比特；算术编码能逼近这个值，成千上万个块累积下来，就是那 5% 到 10% 的来源。另外，概率随图像实时更新，也比整张图用一张固定码表更贴合内容。", "After quantization, symbols like \"zero here\" or \"end of block\" are extremely common. If a symbol is 90% likely, Huffman must still spend at least 1 bit on it, while the ideal cost is about 0.15 bits; arithmetic coding gets close to that, and over thousands of blocks this is where the 5 to 10% comes from. Probabilities that adapt as the image is read also fit the content better than one fixed table for the whole image."] },
        { do: ["相关专利被普遍认为已过期后，独立 JPEG 小组（发布免费 libjpeg 代码的志愿团体）在 2009 年 6 月的第 7 版里加入了算术编码，附带的转换工具还能把已有 JPEG 直接改用算术编码重新打包。", "Once the patents were generally believed to have expired, the Independent JPEG Group (the volunteers who publish the free libjpeg code) added arithmetic coding in version 7, June 2009; its bundled conversion tool can also repack an existing JPEG with arithmetic coding."],
          why: ["大量软件直接建立在这份免费代码上，它支持了，这项功能才算真正可用。而且换的只是最后的打包方式，量化后的数字一个不变，所以重新打包得到的文件更小，解码出的像素却完全相同。", "Much software builds directly on this free code, so a feature becomes usable only once it is there. And since only the final packing changes while the quantized numbers stay identical, a repacked file is smaller yet decodes to exactly the same pixels."] },
      ],
      result: ["格式本身没变，一项 1992 年就有的功能终于能用了，文件可再小 5% 到 10%。但该库自己的文档也提醒，很多解码器根本打不开算术编码的 JPEG，所以它在实际中依然少见。", "Nothing in the format changed; a feature present since 1992 finally became usable, making files 5 to 10% smaller. But as the library's own documentation warns, many decoders cannot open arithmetic-coded JPEGs at all, so in practice they remain rare."],
      src: [WALLACE] },
    { year: 2009, lane: "both", std: "T.832 (Mar 2009) · ISO/IEC 29199-2",
      name: ["JPEG XR：可精确逆转的整数小块变换", "JPEG XR: a small-block transform that undoes exactly"],
      problem: ["JPEG 2000 画质好，但计算量比 JPEG 大得多；而 JPEG 每个颜色通道最多 8 位（扩展模式 12 位），装不下相机传感器的全部精度，也装不下高动态范围画面（HDR，亮暗跨度极大的场景，比如阳光照进的窗户和昏暗室内同框）。", "JPEG 2000 looks good but needs much more computation than JPEG; and JPEG holds at most 8 bits per color channel (12 in its extended mode), too few for a camera sensor's full precision or for high dynamic range (HDR) scenes, where bright and dark span a huge range, like a sunlit window in a dim room."],
      steps: [
        { do: ["仍用小块，但换成 4×4 的整数变换，叫“照片核心变换”（PCT），形状类似 DCT，却完全由整数提升步骤构成。一个 16×16 的宏块含 16 个小块，把它们的 16 个平均值排成 4×4，再做一次同样的变换。", "Keep small blocks, but use a 4×4 integer transform called the photo core transform (PCT): it behaves like a DCT yet is built entirely from integer lifting steps. A 16×16 macroblock holds 16 such blocks; their 16 averages form a 4×4 grid, which gets the same transform again."],
          why: ["整数提升只用加法和移位，编解码都便宜，而且解码能分毫不差地逆转，同一套变换因此既能做有损也能做无损。第二级把大片平滑区域的平均值也压缩掉，起到一点小波“由粗到细”的效果。", "Integer lifting uses only additions and shifts, so both ends are cheap and the decoder reverses it exactly, letting one transform serve lossy and lossless coding. The second stage also compresses the averages of large smooth areas, giving some of a wavelet's coarse-to-fine benefit."] },
        { do: ["可选地在核心变换之前加一道重叠滤波，叫“照片重叠变换”（POT）：它作用在与核心小块错开 2 个像素的 4×4 块上，也就是正好跨在块边界上，先把边界两侧的像素混合一下。", "Optionally run an overlap filter, the photo overlap transform (POT), before the core transform: it works on 4×4 blocks shifted 2 pixels from the core blocks, so each one straddles a block border, and blends the pixels on both sides first."],
          why: ["JPEG 的方块感来自每块各自量化、各自出错，误差在块边界突然断开。先跨边界混合，误差就平滑过渡，低码率时方块痕迹明显减轻；它同样由整数提升构成，不影响无损。高码率时方块本来就不明显，可以关掉省时间。", "JPEG's blockiness comes from each block being quantized and erring on its own, so the error jumps at block borders. Blending across the border first makes errors fade smoothly, clearly reducing block marks at low bit rates; it is also integer lifting, so lossless still works. At high bit rates blocks barely show, so it can be switched off to save time."] },
        { do: ["像素值可以是 8 位或 16 位整数，也可以是 16 位或 32 位浮点数。", "Pixel values can be 8-bit or 16-bit integers, or 16-bit or 32-bit floating-point numbers."],
          why: ["8 位只有 256 级亮度，16 位有 65536 级，才装得下传感器的精度。浮点数像科学计数法，存的是“几位有效数字乘以多少倍”，暗处和亮处都能保持相近的相对精度，正适合 HDR。", "8 bits give only 256 brightness levels; 16 bits give 65,536, enough for sensor precision. Floating point works like scientific notation, storing a few significant digits times a scale, so shadows and highlights keep similar relative precision, which suits HDR."] },
      ],
      result: ["2009 年 3 月批准，源自微软的 HD Photo，目标是画质接近 JPEG 2000、计算和内存开销接近 JPEG。Windows Vista 及之后的系统原生支持，Internet Explorer 9 到 11 能显示它。", "Approved in March 2009, derived from Microsoft's HD Photo, aiming at quality close to JPEG 2000 with computing and memory costs close to JPEG. Windows Vista and later support it natively, Internet Explorer 9 to 11 could display it."],
      lossless: ["能：核心变换和重叠滤波都由整数提升构成，量化步长取 1 时解码可逐个像素精确还原。", "Yes: the core transform and the overlap filter are both integer lifting, so with a quantization step of 1 the decoder restores every pixel exactly."],
      src: [["ITU-T T.832","https://www.itu.int/ITU-T/recommendations/rec.aspx?rec=9721"]] },
    { year: 2014, lane: "encoder", std: "Mozilla (Mar 2014; 2.0 Jul 2014)",
      name: ["mozjpeg：解码器不动，只把编码器做聪明", "mozjpeg: same decoders, smarter encoder"],
      problem: ["到 2014 年，几十亿台手机、浏览器和相机里都装着 JPEG 解码器，不可能一起升级；换成新格式，很多人就打不开图。可网站仍然希望每张图更小、加载更快。", "By 2014, billions of phones, browsers and cameras had JPEG decoders built in that could never all be upgraded, so a new format meant many people could not open the pictures. Websites still wanted every image smaller and faster to load."],
      steps: [
        { do: ["利用标准留下的空间：标准只规定解码器怎样把文件还原成图像，并不规定编码器该怎样做选择。只要写出来的文件合规，怎么选都行。", "Use the room the standard leaves: it only fixes how a decoder turns a file back into an image, not how the encoder makes its choices. Any choice is allowed as long as the file is legal."],
          why: ["同一张图可以写成许多种合法的 JPEG 文件，大小各不相同，而旧解码器读哪一种都没问题。所以只要在编码端多下功夫，全世界现有的设备不用改一行代码就能受益。", "One picture can be written as many legal JPEG files of different sizes, and an old decoder reads any of them. So extra effort on the encoder side helps every existing device without changing a line of their code."] },
        { do: ["1.0 版：针对“渐进式”JPEG（先显示整张模糊的图，再一遍遍变清晰），试遍多种分遍方案，也就是哪些频率、哪些比特放进哪一遍，最后留下总字节数最少的那种。", "Version 1.0: for progressive JPEG (the whole picture appears blurry first, then sharpens pass by pass), try many ways of splitting the data into passes, that is, which frequencies and which bits go into which pass, and keep the split with the fewest total bytes."],
          why: ["分遍只是换了数据的排列顺序，一个像素都不会变。但排列不同，霍夫曼编码碰到的连续零的长度和数值分布也不同，压出来的大小就不同。这部分节省完全不损画质。", "Splitting only reorders the data; not one pixel changes. But a different order gives the Huffman coder different runs of zeros and different value statistics, so the compressed size differs. This saving costs no quality at all."] },
        { do: ["2.0 版加入“网格量化”（trellis quantization）：量化时不再一律四舍五入，而是对每个 8x8 块比较多种取整组合，比如把 0.6 舍成 0 而不是进成 1，从中挑出“省的比特最多、多出的误差最少”的一组。", "Version 2.0 adds trellis quantization: instead of always rounding to the nearest value, it compares several rounding combinations for each 8x8 block, for example rounding 0.6 down to 0 instead of up to 1, and picks the set that saves the most bits for the least added error."],
          why: ["JPEG 记录一长串零非常便宜，可一个孤零零的小 1 会把这串零截断，要多花好几个比特。把它改成 0，画面几乎看不出差别，文件却明显变小。", "JPEG records a long run of zeros very cheaply, but one stray small 1 breaks the run and costs several extra bits. Turning it into 0 barely changes the picture yet clearly shrinks the file."] },
      ],
      result: ["1.0 版把 1500 张来自维基媒体（维基百科背后的图片库）的 JPEG 重新排列，平均小了约 10%，画面不变；2.0 版生成的文件比常用的免费编码库 libjpeg-turbo 平均再小约 5%。输出都是普通 JPEG，现有解码器都能读。", "Version 1.0 reordered 1,500 JPEGs from Wikimedia (the media library behind Wikipedia) and made them about 10% smaller on average with no change to the picture; version 2.0 made files about 5% smaller on average than libjpeg-turbo, a widely used free JPEG encoder. The output is ordinary JPEG that every existing decoder reads."],
      src: [["Mozilla Research · Introducing mozjpeg","https://research.mozilla.org/2014/03/05/introducing-the-mozjpeg-project/"], ["Mozilla Research · mozjpeg 2.0","https://research.mozilla.org/2014/07/15/mozilla-advances-jpeg-encoding-with-mozjpeg-2-0/"]] },
    { year: 2016, lane: "both", std: "ISO/IEC 18477 (Part 8: 2016)",
      name: ["JPEG XT：把新能力藏进老 JPEG 文件里", "JPEG XT: new abilities hidden inside an old JPEG file"],
      problem: ["普通 JPEG 每个颜色值只有 8 位，也就是 256 级，装不下烈日和深影同框的亮度范围；它也没有透明度，还做不到无损。可要是换新格式，数不清的旧看图软件就打不开了。", "Ordinary JPEG stores each color value in 8 bits, only 256 levels, which cannot hold a scene with both bright sun and deep shadow; it also has no transparency and cannot be lossless. Yet a new format would leave countless old viewers unable to open the file."],
      steps: [
        { do: ["文件的主体仍然是一张完全普通的 8 位 JPEG，作为“底图”。", "The body of the file is still a completely ordinary 8-bit JPEG, used as the base image."],
          why: ["任何旧软件打开它，都只会看到一张正常的照片，不会报错。兼容靠的是文件结构本身，而不是指望大家都去升级。", "Any old program that opens it sees a normal photo and raises no error. Compatibility comes from the file's structure, not from hoping everyone upgrades."] },
        { do: ["额外的数据放进 JPEG 的 APP11 段。APP 段是 JPEG 从一开始就预留给应用程序自用的数据区，解码器遇到看不懂的这类段会直接跳过。", "Put the extra data in APP11 segments. APP segments are slots JPEG has always reserved for applications' own data, and a decoder simply skips any such segment it does not understand."],
          why: ["这就像在书里夹一张便签：旧读者翻过去不受影响，新读者把它抽出来就能用。", "It is like a note tucked into a book: old readers flip past it unharmed, new readers pull it out and use it."] },
        { do: ["新解码器先解出底图，再读出藏起来的附加层，和底图合起来。无损用途时，附加层存的是原图减底图的逐像素差值（残差）；扩大亮度范围时，附加层补上底图装不下的亮度信息；透明度则作为一张额外的灰度图存着，记录每个像素有多透明。", "A new decoder first decodes the base, then reads the hidden extra layer and combines the two. For lossless use the layer stores the per-pixel difference between the original and the base (the residual); for a wider brightness range it adds the brightness information the base could not hold; transparency is stored as an extra grayscale image saying how see-through each pixel is."],
          why: ["底图已经很接近原图，所以差值大多是很小的数，按“预测加残差”的思路，小残差编码起来很便宜。附加层不必把整张图再存一遍。", "The base is already close to the original, so the difference is mostly small numbers, and as with prediction plus residual, small residuals are cheap to code. The extra layer does not have to store the whole picture again."] },
      ],
      result: ["它从结构上保证了向后兼容。2016 年加入的部分支持从有损一直到无损的分层编码，样本最高可达 16 位整数（65,536 级）或浮点数（像 3.2×10⁵ 这样带指数的数，能表示极亮的场景）。不过实际采用很有限。", "It is backward compatible by construction. A part added in 2016 provides layered coding from lossy all the way to lossless, with samples of up to 16-bit integers (65,536 levels) or floating-point numbers (numbers with an exponent, like 3.2×10⁵, which can express extremely bright scenes). Real-world adoption has been limited."],
      lossless: ["能。底图是普通的有损 JPEG，附加层记录底图与原图的逐像素差值，新解码器把两者相加，就得到与原图一模一样的图像；旧解码器仍然只看到底图。", "Yes. The base is an ordinary lossy JPEG, the extra layer stores the per-pixel difference from the original, and a new decoder adds the two to get an image identical to the original; old decoders still see just the base."],
      src: [["JPEG · JPEG XT","https://jpeg.org/jpegxt/"]] },
    { year: 2017, lane: "encoder", std: "Google (Mar 2017)",
      name: ["Guetzli：让人眼模型来打分的编码器", "Guetzli: an encoder graded by a model of the eye"],
      problem: ["普通 JPEG 编码器按固定规则量化，不知道哪些误差人眼看得出、哪些看不出，所以在高画质下，大量比特花在了没人察觉的细节上。", "An ordinary JPEG encoder quantizes by fixed rules and does not know which errors people can see, so at high quality many bits are spent on differences nobody notices."],
      steps: [
        { do: ["用 Butteraugli 给结果打分。Butteraugli 是 Google 做的人眼感知模型：输入两张图，输出“人看起来差多少”。", "Score each result with Butteraugli, Google's model of human vision: give it two images and it says how different they look to a person."],
          why: ["同样大小的误差，落在光滑的天空里非常扎眼，藏进草地、树叶这类杂乱纹理里却几乎看不见。只按像素算差值的办法分不出这两种情况，感知模型能分出来。", "The same amount of error is glaring in a smooth sky but nearly invisible inside busy texture like grass or leaves. Simply adding up pixel differences cannot tell these apart; a perception model can."] },
        { do: ["反复试探：调整全图共用的量化表（每种频率用多大的步长），再微调每个 8x8 块里的系数，每改一次就解码出来让 Butteraugli 打分。", "Search by trial: adjust the quantization tables shared by the whole image (the step size for each frequency) and nudge coefficient values inside each 8x8 block, decoding and scoring every candidate with Butteraugli."],
          why: ["这样比特就从“错了也看不出”的地方挪走，只留给“一错就看得出”的地方。代价是要试很多遍，每一遍都要完整解码再比较。", "Bits move away from places where errors would go unseen and stay where errors would show. The price is many trials, each needing a full decode and comparison."] },
        { do: ["在评分仍然“看起来和原图一样”的候选里，留下最小的文件，按标准 JPEG 输出。", "Among candidates whose score still means \"looks the same as the original\", keep the smallest file and write it as standard JPEG."],
          why: ["所有的聪明都花在编码端，解码端一点不用改，所以任何旧浏览器、旧相册都能直接显示。", "All the cleverness is on the encoder side and nothing changes for decoders, so any old browser or photo viewer can show the result."] },
      ],
      result: ["Google 称在高画质下文件约小 35%；论文的说法是：在 Butteraugli 判定差别相同的前提下，比他们试过的其他编码器小 29% 到 45%。但它很慢：每百万像素约需 1 分钟计算和 300 MB 内存，一张 1200 万像素的照片约要 12 分钟、3.6 GB，所以只适合“编码一次、被下载无数次”的网站图片。", "Google reports files about 35% smaller at high quality; the paper says 29% to 45% smaller than the other encoders they tried, at the same Butteraugli difference. But it is slow: about 1 minute of computing and 300 MB of memory per megapixel, so a 12-megapixel photo takes about 12 minutes and 3.6 GB. It suits website images that are encoded once and downloaded countless times."],
      src: [["Google Research · Announcing Guetzli","https://research.google/blog/announcing-guetzli-a-new-open-source-jpeg-encoder/"]] },
    { year: 2019, lane: "lossy", std: "ISO/IEC 21122-1 (2019; 2022; 2024)",
      name: ["JPEG XS：给直播视频线路用的轻量压缩", "JPEG XS: light compression for live video links"],
      problem: ["演播室和直播现场要在设备之间实时传视频。一路 4K、每秒 60 帧、每个颜色值 10 位（1024 级）的未压缩视频，每秒约 100 亿比特，很快就把昂贵的线缆和网络占满；而普通压缩要先攒下一整帧甚至好几帧，延迟太大，芯片也太复杂。", "Studios and live events must pass video between devices in real time. One uncompressed 4K stream at 60 frames per second, with 10 bits (1,024 levels) per color value, needs about 10 billion bits per second, quickly filling expensive cables and networks; ordinary compression first collects a whole frame or more, which adds too much delay and needs complex chips."],
      steps: [
        { do: ["用简单的 5/3 小波分解图像：水平方向最多分 5 层，竖直方向只分 0 到 2 层。", "Split the image with the simple 5/3 wavelet: up to 5 levels horizontally but only 0 to 2 levels vertically."],
          why: ["视频是一行一行到达的。竖直方向每多分一层，就得多等下面几行到齐才能计算；水平方向的数据同一行里就全有，不用等。所以编码只比原始信号晚 1 到 32 行。4K 每秒 60 帧时一行约 7.7 微秒，32 行也才约 0.25 毫秒，而一整帧要 16.7 毫秒。", "Video arrives line by line. Each extra vertical level means waiting for more lines below; horizontal data is all there within the current line. So the codec runs only 1 to 32 lines behind the signal. At 4K and 60 frames per second a line lasts about 7.7 microseconds, so 32 lines is about 0.25 ms, against 16.7 ms for a whole frame."] },
        { do: ["系数编码故意做得很简单：每 4 个系数一组，只记下这组里最大的数需要几个比特（用一种简单的变长码），然后把这些比特原样写出，不用算术编码这类复杂工具。", "Keep coefficient coding deliberately simple: for each group of 4 coefficients, record how many bits the largest one needs (with a simple variable-length code), then write those bits as they are, with no heavy tool like arithmetic coding."],
          why: ["小波分解后大多数系数都很小，只要记下“需要几位”，大部分前导零就省掉了。剩下的都是固定、可并行的操作，能做成不需要外接内存的小芯片，跟得上线路速度。代价是压缩率低一些。", "After the wavelet most coefficients are small, so just recording how many bits are needed already removes most leading zeros. Everything else is fixed, parallel work that fits on a small chip with no external memory and keeps up with the line speed. The cost is a lower compression ratio."] },
        { do: ["编码器时刻盯着已经发出的比特数，随时调整量化步长，让码率保持恒定。", "The encoder constantly tracks how many bits it has sent and adjusts the quantization step so the bit rate stays constant."],
          why: ["线路的容量是固定的，就像一根定粗的水管：数据既不能溢出，也不能断流，否则画面就会卡顿或出错。", "A link has fixed capacity, like a pipe of fixed width: data must never overflow it or run dry, or the picture stutters or breaks."] },
      ],
      result: ["目标是“视觉无损”（肉眼看不出差别），压缩比约 2:1 到 18:1；比如压到 4:1，每秒约 100 亿比特的 4K 信号就降到约 25 亿比特。它用在演播室的专用视频线缆（SDI）上，也用在走普通计算机网络的广播和专业音视频传输中。", "It aims for visually lossless quality (no difference the eye can see) at ratios of about 2:1 to 18:1; at 4:1, for example, a 4K signal of about 10 billion bits per second drops to about 2.5 billion. It is used on studio video cables (SDI) and over ordinary computer networks for broadcast and professional audio-video transport."],
      lossless: ["2019 年的第一版不能。2022 年第二版加入了数学无损模式（每个颜色值最高 12 位），2024 年第三版扩展到 16 位。5/3 小波可以用整数“提升”步骤计算并精确逆转，只要一个比特都不丢，解码器就能还原出每一个原始值。", "Not in the 2019 first edition. The 2022 second edition added a mathematically lossless mode (up to 12 bits per color value), and the 2024 third edition extends it to 16 bits. The 5/3 wavelet can be computed with integer lifting steps that undo exactly, so if no bits are discarded the decoder restores every original value."],
      src: [["ISO/IEC 21122-1:2024","https://www.iso.org/standard/86420.html"], ["JPEG · JPEG XS","https://jpeg.org/jpegxs/"]] },
    { year: 2022, lane: "both", key: true, short: "JPEG XL", std: "ISO/IEC 18181-1 (Mar 2022)",
      name: ["JPEG XL：有损、无损、旧 JPEG，一个格式全包", "JPEG XL: one format for lossy, lossless and old JPEGs"],
      problem: ["网页图片长期分成两摊：照片用 JPEG，要求一个像素都不能错的图用 PNG。更麻烦的是网上已有几十亿张旧 JPEG，新格式若对它们无能为力，换格式就省不下多少流量。", "Web images were split in two: JPEG for photos, PNG when not a single pixel may change. Worse, billions of JPEGs were already online, and a new format that could do nothing for them would save little traffic."],
      steps: [
        { do: ["有损模式（叫 VarDCT，意思是“块大小可变的 DCT”）：不再一律切成 8×8 块，而是按内容选块大小，从很小一直到 256×256。平坦的天空用大块，物体边缘和细纹理用小块。", "Lossy mode (called VarDCT, meaning “DCT with variable block sizes”): instead of always cutting 8x8 blocks, the encoder chooses a block size for each region, from small up to 256x256. Flat sky gets big blocks; edges and fine texture get small ones."],
          why: ["一大片几乎均匀的天空，一个大块用寥寥几个低频系数就能说清；切成几百个 8×8 块，每块都得重复记一遍自己的平均亮度，白白浪费。反过来在边缘处用小块，量化带来的误差只在小范围里晃动，不会把边缘两侧的颜色抹开一大片。", "A large, nearly uniform patch of sky is described by a handful of low-frequency coefficients in one big block; cut into hundreds of 8x8 blocks, each block must restate its own average brightness, which is wasted bits. At edges the opposite holds: small blocks keep quantization errors confined, so they do not smear color across a wide band on both sides of the edge."] },
        { do: ["无损模式（叫 Modular）先给每个像素量几项“周边特征”，比如附近明暗变化有多陡、属于哪个颜色通道、在图中的位置。再用一棵决策树按这些特征把像素分组，每组有自己的预测公式和概率表。这棵树由编码器专门为这张图搭建，存进文件里。", "Lossless mode (called Modular) first measures a few properties around each pixel, such as how steeply brightness changes nearby, which color channel it belongs to, and where it sits in the image. A decision tree then sorts pixels into groups by these properties, and each group has its own prediction formula and its own probability table. The encoder builds this tree for this specific image and stores it in the file."],
          why: ["同一张图里，平坦背景、锐利文字和噪点纹理，最好的猜法不同，猜错的幅度分布也不同，一套规则管全图必然浪费比特。前面讲过的 JPEG-LS 用的是事先定死的 365 个分组；这里让编码器看着这张图自己决定怎么分，代价只是在文件里多存一棵树。", "Within one image, flat background, sharp text and noisy texture each want a different guess and produce differently sized errors, so one rule for the whole picture wastes bits. JPEG-LS, from an earlier lesson, used a fixed set of 365 groups decided in advance; here the encoder decides the grouping by looking at this image, at the cost of storing one tree in the file."] },
        { do: ["树的某组可以用“自校正”预测器：几个简单预测公式同时猜，结果按权重平均；谁在附近刚解码出的像素上猜得准，谁的权重就大。", "A group can use a “self-correcting” predictor: several simple prediction formulas guess at once and their guesses are averaged with weights; whichever formula was accurate on the nearby, already-decoded pixels gets more weight."],
          why: ["图像的局部规律一直在变，这里是横条纹，那里是缓坡。按最近的战绩投票，就能自动跟上变化。而且解码器手里有同样的已解码像素，能自己算出一模一样的权重，所以权重不用存，一个比特都不花。", "Local structure keeps changing: horizontal stripes here, a gentle slope there. Voting by recent track record follows these changes automatically. And since the decoder has the same already-decoded pixels, it computes identical weights itself, so the weights are never stored and cost zero bits."] },
        { do: ["旧 JPEG 无损转码：不把旧 JPEG 解成像素再重压，而是直接取出它里面已经量化好的 DCT 系数，一个不改，只换一套更好的预测和概率建模（按相邻系数的情况挑概率表）重新做熵编码，再附上少量信息，需要时能拼回原文件。", "Lossless JPEG transcoding: rather than decoding an old JPEG to pixels and compressing again, it takes out the already-quantized DCT coefficients, changes none of them, and re-does only the entropy coding with better prediction and probability modeling (choosing probability tables according to neighboring coefficients), plus a little extra data so the original file can be rebuilt on demand."],
          why: ["旧 JPEG 的损失在当年量化那一步就已经定了；解成像素再压一遍，会在旧误差上再叠一层新误差。系数原封不动，画质就分毫不变。能省下的，是原来 Huffman 编码没榨干的冗余：它用的是固定码表，也看不到相邻系数之间的关联。", "The old JPEG’s loss was fixed back when it was quantized; decoding to pixels and compressing again would stack new errors on top of the old ones. With the coefficients untouched, quality does not change at all. The savings come from redundancy the original Huffman coding left behind: it used fixed code tables and ignored how neighboring coefficients relate."] },
      ],
      result: ["旧 JPEG 转码后平均小约 20%（相对原 JPEG 文件），还能逐字节还原出原文件，只认 JPEG 的老软件照样能用。苹果 Safari 从 17 版（2023 年 9 月）起能显示 JPEG XL。", "Old JPEGs become about 20% smaller than the original JPEG file when transcoded, and the original can be rebuilt byte for byte, so software that only reads JPEG still works. Apple’s Safari has displayed JPEG XL since version 17 (September 2023)."],
      lossless: ["能，而且有两层意思：Modular 模式是像素级无损，每个像素原样还原；JPEG 转码是文件级无损，还原出的旧 JPEG 文件一个字节都不差。", "Yes, in two senses: Modular mode is pixel-exact, returning every pixel unchanged; JPEG transcoding is file-exact, returning the original JPEG file down to the last byte."],
      src: [["JPEG · JPEG XL","https://jpeg.org/jpegxl/"], ["Alakuijala et al. · The JPEG XL Image Coding System","https://arxiv.org/abs/2506.05987"]] },
    { year: 2023, lane: "lossless", std: "libjpeg-turbo 3.0.0 (3 Jul 2023)",
      name: ["主流 JPEG 库补上 1992 年的无损模式", "A mainstream JPEG library finally adds the 1992 lossless mode"],
      problem: ["无损模式 1992 年就写进了标准，但最常用的免费库 libjpeg 从未实现它，普通软件打不开这种文件。31 年里它只活在自带解码器的小圈子里：Adobe 的相机原始照片格式 DNG，以及医院存放 CT、核磁等影像的标准文件格式 DICOM。", "The lossless mode has been in the standard since 1992, but the most common free library, libjpeg, never implemented it, so ordinary software could not open such files. For 31 years it lived only in niches with their own decoders: DNG (Adobe's file format for camera raw photos) and DICOM (the standard file format hospitals use for images such as CT and MRI scans)."],
      steps: [
        { do: ["libjpeg-turbo（libjpeg 的一个被广泛使用的提速版）在 2023 年 7 月的 3.0.0 版中加入标准的无损流程，能写也能读，每个采样值可以是 8、12 或 16 位。", "libjpeg-turbo, a widely used faster offshoot of libjpeg, added the standard's lossless process in version 3.0.0 (July 2023), for both writing and reading, with each sample value 8, 12 or 16 bits."],
          why: ["12 位和 16 位很关键：8 位只能分出 256 级明暗，12 位有 4096 级，16 位有 65536 级。相机传感器和医学扫描仪记录的层级远多于 256 级，普通 8 位 JPEG 会把它们抹掉，这里则原样保存。", "The 12- and 16-bit support matters: 8 bits give only 256 brightness levels, 12 bits give 4,096 and 16 bits 65,536. Camera sensors and medical scanners record far more than 256 levels, which an ordinary 8-bit JPEG would flatten; here they are kept exactly."] },
        { do: ["算法就是 1992 年那套：用左、上、左上三个邻居按 7 个公式之一预测每个像素，只把预测误差用 Huffman 码写出。", "The algorithm is the 1992 one: predict each pixel from its left, upper and upper-left neighbors with one of 7 formulas, and Huffman-code only the prediction error."],
          why: ["平滑区域里邻居很像，误差集中在 0 附近，短码就够。但公式整张图只选一次，遇到边缘也不会换，所以不如后来的方法：在一组 17 张 8 位灰度图的测试中，它平均每个像素要 4.08 比特（原始是 8 比特，约压到一半），而 1998 年会按局部边缘调整预测的 JPEG-LS 只要 3.19 比特，文件小约 22%。", "In smooth areas neighbors are alike, so errors cluster near 0 and short codes suffice. But the formula is chosen once per image and never switches at edges, so it trails later methods: on a 17-image test set of 8-bit grayscale images it averaged 4.08 bits per pixel (raw is 8, so about half), while JPEG-LS, a 1998 standard that adapts its prediction to local edges, needed 3.19, files about 22% smaller."] },
      ],
      result: ["主流工具终于能读写 1992 年的无损 JPEG，处理相机原始文件和医学影像的软件可以直接用这个通用库，不必各自维护解码器。不过在网页上它依然少见。", "Mainstream tools can finally read and write 1992 lossless JPEG, so software handling camera raw files and medical images can rely on this common library instead of maintaining its own decoder. On the web, however, it remains rare."],
      lossless: ["是，逐位无损：解码出的像素与原图完全相同，因为存下的是精确的预测误差，解码时用同样的邻居、同样的公式算出预测，再加回误差即可。没有新算法。", "Yes, exactly: the decoded pixels are identical to the original, because the exact prediction errors are stored and the decoder recomputes the same prediction from the same neighbors and adds the error back. No new algorithm is involved."],
      src: [["libjpeg-turbo 3.0.0 release notes","https://github.com/libjpeg-turbo/libjpeg-turbo/releases/tag/3.0.0"]] },
    { year: 2024, lane: "encoder", std: "Google (Apr 2024)",
      name: ["jpegli：老格式，更聪明的编码器", "jpegli: a smarter encoder for the same old format"],
      problem: ["全世界的手机、浏览器和看图软件都只认老 JPEG，解码这一端改不动；想让文件再小，只能在编码端下功夫。问题是同一个格式里还剩多少可挖。", "Every phone, browser and image viewer reads plain JPEG, so the decoding side cannot change; any saving must come from the encoder alone. The question was how much the same format still had left to give."],
      steps: [
        { do: ["自适应量化：量化时，很接近 0 的系数会被直接舍成 0，这段“归零区”有多宽，jpegli 按一个人眼视觉模型逐块调整：在草地、头发这类杂乱纹理里放宽，在天空、皮肤这类平滑区域收窄。", "Adaptive quantization: during quantization, coefficients close to zero are rounded straight to 0, and jpegli sets how wide this “dead zone” is block by block, using a model of human vision: wider in busy textures like grass or hair, narrower in smooth areas like sky or skin."],
          why: ["杂乱纹理会掩盖小误差，少了一点细节人眼看不出；同样的误差放在平滑区域，就会显成色斑或台阶。多出来的 0 在之字形排列里连成一串，用“若干个 0”一条记录就能存下，很便宜。关键在于解码器完全不必知情：它照常乘以同一张量化表，所以老解码器照读不误。", "Busy texture hides small errors, so the eye does not notice a little lost detail there, while the same error in a smooth area shows up as blotches or steps. The extra zeros line up in the zigzag order and are stored cheaply as a single “this many zeros” entry. Crucially, the decoder need not know: it multiplies by the same quantization table as always, so old decoders read the file normally."] },
        { do: ["更高的内部精度：颜色转换、DCT 这些中间步骤不再每一步都舍入成 8 位整数，相当于每个颜色分量保留 10 位以上的精度，输出仍是普通的 8 位 JPEG；量化表也按感知画质指标重新调过。", "Higher internal precision: intermediate steps such as color conversion and the DCT are no longer rounded to 8-bit integers at each stage, keeping the equivalent of 10 or more bits per color component while the output is still an ordinary 8-bit JPEG; the quantization tables were also retuned against measures of perceived quality."],
          why: ["每一步都舍入一次，小误差就一层层累积。在缓慢变化的天空里，这些误差会把平滑过渡变成一级一级看得见的色带。少舍入几次，同样的比特数就能换来更干净的渐变。", "Rounding at every stage lets small errors pile up, and in a slowly changing sky they turn a smooth gradient into visible bands. Rounding less often buys cleaner gradients for the same number of bits."] },
      ],
      result: ["Google 的观众评分实验里，jpegli 用每像素 2.8 比特得到的评分，高于 libjpeg-turbo（最常用的开源 JPEG 编码库）用每像素 3.7 比特的结果。换算到一张 1200 万像素照片：未压缩（每像素 24 比特）是 36 MB，jpegli 约 4.2 MB，libjpeg-turbo 约 5.6 MB。Google 称在高画质设置下比传统 JPEG 编码器多压约 35%，速度相当，输出就是普通 JPEG。", "In a viewer-rating study run by Google, jpegli at 2.8 bits per pixel scored higher than libjpeg-turbo (the most widely used open-source JPEG encoder) at 3.7 bits per pixel. For a 12-megapixel photo, uncompressed at 24 bits per pixel is 36 MB; jpegli is about 4.2 MB and libjpeg-turbo about 5.6 MB. Google says jpegli compresses high-quality images about 35% more than traditional JPEG encoders, at comparable speed, and its output is an ordinary JPEG."],
      src: [["Google Open Source Blog · Introducing Jpegli","https://opensource.googleblog.com/2024/04/introducing-jpegli-new-jpeg-coding-library.html"]] },
    { year: 2025, lane: "lossy", std: "ISO/IEC 6048-1 · T.840.1 (2025)",
      name: ["JPEG AI：让神经网络自己学会压缩", "JPEG AI: compression learned by neural networks"],
      problem: ["从余弦块、小波到可变块大小，变换都是人设计的固定公式；而一个固定公式很难同时贴合天空、毛发、文字和人脸这些截然不同的内容。", "From cosine blocks to wavelets to variable block sizes, the transforms were fixed formulas designed by people, and one fixed formula struggles to fit content as different as sky, fur, text and faces all at once."],
      steps: [
        { do: ["编码端用一个神经网络把图像变成一组“潜在表示”：不是像素，而是一张比原图小得多、但有很多层（通道）的数字网格，概括了图里的形状和纹理。这些数字再取整，然后熵编码。", "On the encoding side, a neural network turns the image into a “latent representation”: not pixels, but a grid of numbers much smaller than the image, with many layers (channels), summarizing its shapes and textures. These numbers are rounded and then entropy-coded."],
          why: ["DCT 只能拿固定的余弦图案去拼图像，一根斜线或一缕头发就得用上很多个系数。神经网络在大量照片上训练过，学到的“积木”更接近真实照片里常见的结构，于是同样的内容用更少、更好预测的数字就能说清。", "The DCT can only build images from fixed cosine patterns, so a diagonal line or a strand of hair needs many coefficients. A network trained on large photo collections learns building blocks closer to the structures real photos contain, so the same content is described by fewer, more predictable numbers."] },
        { do: ["训练时，编码网络和解码网络一起调，目标同时惩罚两件事：文件有多大，以及还原出的图和原图看起来差多少。", "During training, the encoder and decoder networks are tuned together, with a goal that penalizes two things at once: how big the file is, and how different the rebuilt image looks from the original."],
          why: ["传统编码器里“哪些细节可以丢”是工程师一点点手调出来的；这里让机器自己摸索这笔账：人眼不在意的细节就撤走信息，会被看出来的就留足比特。", "In traditional codecs, engineers hand-tuned which details could be dropped; here the machine works out that trade itself: information is pulled from details the eye does not miss, and bits are kept for the ones it would notice."] },
        { do: ["标准规定的是解码：训练好的解码网络权重本身就写进了标准。另外给出三档大小不同的解码网络，让手机这类弱设备和高性能设备在画质与计算量之间各取所需。", "The standard fixes the decoding side: the trained decoder network’s weights are themselves part of the standard. It also defines three decoder networks of different sizes, so weak devices like phones and powerful machines can each trade quality against computation."],
          why: ["传统 JPEG 必须规定反 DCT 怎么算，否则不同设备会解出不同的图；神经网络解码器同理，权重得定死，大家从同一个文件才能得到同一张图。编码器则可以继续改进，只要输出这个解码器读得懂。", "Classic JPEG must pin down how the inverse DCT is computed, or different devices would show different images; a neural decoder likewise needs fixed weights so everyone gets the same picture from the same file. The encoder stays free to improve, as long as its output is something this decoder can read."] },
      ],
      result: ["2025 年 9 月发布，是第一个基于机器学习的图像编码标准。委员会称，在观众主观打分相同的前提下，它比目前最好的传统标准少用约 30% 的比特，比如原本要 3 MB 的照片约 2.1 MB 就够。", "Published in September 2025, it is the first image coding standard based on machine learning. The committee reports about 30% fewer bits than the best conventional standards at the same viewer-judged quality: a photo that needed 3 MB would need about 2.1 MB."],
      lossless: ["不能。第一版只做有损：潜在表示的数字被取整过，解码网络只能还原出一张看起来很像的图，不能保证每个像素分毫不差。", "No. Version 1 is lossy only: the latent numbers are rounded, so the decoder network rebuilds an image that looks very close but cannot guarantee every pixel is exact."],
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
    const section = (label, html) => html ? '<div class="jh-sec"><h5>' + label + "</h5>" + html + "</div>" : "";
    const para = text => text && pick(text) ? "<p>" + pick(text) + "</p>" : "";
    const steps = m.steps && m.steps.length ? '<ol class="jh-steps">' + m.steps.map(st =>
      "<li><p>" + pick(st.do) + '</p><p class="jh-why"><b>' + L("为什么：", "Why: ") + "</b>" + pick(st.why) + "</p></li>").join("") + "</ol>" : "";
    return '<article class="jh-card' + (m.key ? " key" : "") + '" data-lane="' + m.lane + '" data-year="' + m.year + '" id="jh-' + m.year + "-" + m.name[1].replace(/[^A-Za-z0-9]+/g, "-").toLowerCase() + '">' +
      '<header><span class="jh-year">' + m.year + "</span><h4>" + pick(m.name) + "</h4>" + badges + "</header>" +
      section(L("难题", "The problem"), para(m.problem)) +
      section(L("怎么做的", "How it works"), steps) +
      section(L("成果", "What it achieved"), para(m.result)) +
      section(L("能无损吗？", "Lossless?"), para(m.lossless)) +
      '<p class="jh-src"><span>' + m.std + "</span> · " + m.src.map(([t, u]) => '<a href="' + u + '" target="_blank" rel="noopener">' + esc(t) + "</a>").join(" · ") + "</p></article>";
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
      if (m.key) s += '<text class="jh-dot-label" x="' + cx.toFixed(1) + '" y="' + (m.lane === "lossless" ? ys[0] + 20 : ys[0] - 10) + '" text-anchor="middle">' + esc(m.short || m.name[1]) + "</text>";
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
    .jh-cards { display: grid; grid-template-columns: 1fr; gap: 14px; max-width: 860px; }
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
    .jh-sec { margin-top: 8px; font-size: 14px; line-height: 1.5; }
    .jh-sec h5 { margin: 0 0 2px; font-size: 12px; letter-spacing: .03em; text-transform: uppercase; color: var(--muted); }
    .jh-sec p { margin: 0; }
    .jh-steps { margin: 2px 0 0; padding-left: 20px; }
    .jh-steps li { margin: 0 0 6px; }
    .jh-steps li::marker { font-weight: 700; color: var(--green); }
    .jh-why { color: #3c4d54; background: #f1f5ef; border-radius: 6px; padding: 3px 8px; margin-top: 2px !important; }
    .jh-why b { color: var(--green); }
    .jh-src { margin: 10px 0 0; font-size: 12px; color: var(--muted); }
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
            "“JPEG” 其实是一个委员会的名字：联合图像专家组，1986 年由两大国际标准组织联合成立，目的是让照片有一种通用的交换格式。我们每天用的 .jpg 只是它 1992 年的第一个标准。之后的每个标准都在补前一代的某个短板：更省、更快的精确（无损）存储（JPEG-LS）；一个文件同时就是自己的低分辨率预览（JPEG 2000）；超过 8 比特的亮度范围（JPEG XR、JPEG XT）；几乎零延迟的视频线路（JPEG XS）；更小的文件，以及把旧 .jpg 重新打包（JPEG XL）；用训练好的神经网络来编码（JPEG AI）。",
            "“JPEG” is really the name of a committee, the Joint Photographic Experts Group, set up in 1986 by the two big international standards bodies so that photos could be exchanged in one common format. The everyday .jpg is just its first standard, from 1992. Each later standard patches a weak spot of an earlier one: exact (lossless) storage that is smaller and faster (JPEG-LS), one file that also serves as its own low-resolution preview (JPEG 2000), brighter-than-8-bit images (JPEG XR, JPEG XT), near-zero-delay video links (JPEG XS), smaller files plus repacking of old .jpg files (JPEG XL), and coding by a trained neural network (JPEG AI).")}</p>
          <div class="jh-numbers"><h4>${L("怎么读这些数字", "How to read the numbers")}</h4>
            <p>${L(
              "<b>每像素比特数</b>：文件大小除以像素个数，即平均每个像素花了多少比特。不压缩的彩色照片是 24（红、绿、蓝各 8 比特），灰度图是 8。一张 1200 万像素的彩色照片不压缩是 36 MB；每像素 0.5 比特就是约 0.75 MB，约为原来的 1/50。",
              "<b>Bits per pixel</b>: file size divided by the number of pixels, the average number of bits spent on each pixel. An uncompressed color photo uses 24 (8 each for red, green and blue); a grayscale image uses 8. A 12-megapixel color photo is 36 MB uncompressed; at 0.5 bits per pixel it is about 0.75 MB, about 1/50 of that.")}</p>
            <p>${L(
              "<b>谁在定标准</b>：ISO（国际标准化组织）和 ITU-T（国际电信联盟的标准部门）。同一个标准往往有两个编号，比如 1992 年的 JPEG 就是 ITU-T T.81 和 ISO/IEC 10918-1。卡片底部的灰色小字就是这些编号和出处。",
              "<b>Who sets the standards</b>: ISO (the International Organization for Standardization) and ITU-T (the standards arm of the International Telecommunication Union). One standard often has two numbers; 1992 JPEG is both ITU-T T.81 and ISO/IEC 10918-1. The small gray text at the bottom of each card gives these numbers and the sources.")}</p>
          </div>
          ${strip()}
          ${legend(Object.values(LANES).map(l => ['<i style="background:' + l.color + ';border-radius:50%"></i>', pick(l.name)]).concat([[
            '<i style="background:none;border:0;border-left:2px solid #16282d;width:0;border-radius:0"></i>', L("竖线连起来 = 同一个标准既能有损也能无损；大圆点 = 本页重点讲的里程碑（它改变的是压缩方法本身，而不只是文件格式）", "a vertical line = one standard that does both lossy and lossless; big dot = a milestone this page explains in detail (it changed how images are compressed, not just the file format)")]]))}
          <p class="toy-hint">${L("点任意圆点，跳到下面对应的卡片。", "Click any dot to jump to its card below.")}</p>
          <div class="jh-filters" role="group" aria-label="${L("筛选", "Filter")}">
            ${filters.map(([k, label], i) => '<button type="button" data-jh-filter="' + k + '" aria-pressed="' + (i === 0) + '">' + label + "</button>").join("")}
          </div>
          <div class="jh-cards">${MILESTONES.map(card).join("")}</div>

          <h3>${L("JPEG 什么时候能无损？", "When can JPEG be lossless?")}</h3>
          <p>${L(
            `${term("lossless", "无损")}指解码出来的每个像素都和原图一模一样。一句话答案：<b>你平时见到的 .jpg 从来不是无损的，质量调到 100 也不是</b>；不过从 1992 年起，标准里一直另有一条无损的路。它绕开了 DCT：DCT 会把整数像素变成小数，小数存成整数就得取整，而取整无法精确撤销。`,
            `${term("lossless", "Lossless")} means every decoded pixel equals the original exactly. The short answer: <b>the everyday .jpg is never lossless, not even at quality 100</b>; but since 1992 the standards have always offered a separate lossless route. It avoids the DCT, because the DCT turns integer pixels into fractions, and storing fractions as integers means rounding, which cannot be undone exactly.`)}</p>
          ${table([L("年份", "Year"), L("标准 / 模式", "Standard / mode"), L("无损？", "Lossless?"), L("靠什么", "How")], [
            ["1992", L("JPEG 的 DCT 模式（常见 .jpg）", "JPEG DCT modes (the everyday .jpg)"), no(L("否", "No")), L(`三处都要取整：${term("ycbcr")}换算（把 RGB 改写成亮度加两个颜色通道）、DCT 系数、反变换出来的像素；通常还有${term("chroma-subsampling")}：每 2×2 个像素只存一份颜色，因为人眼几乎看不出颜色细节`, `rounding in three places: the ${term("ycbcr")} conversion (RGB rewritten as brightness + two color channels), the DCT coefficients, and the pixels coming back out; usually also ${term("chroma-subsampling")}, keeping one color value per 2×2 pixels because eyes barely see color detail`)],
            ["1992", L("JPEG 无损模式", "JPEG lossless mode"), yes(L("是", "Yes")), L("用左、上、左上三个邻居猜每个像素；相邻像素通常很像，所以整数的“猜错量”多半很小，用 Huffman 或算术编码就能写得很短", "guess each pixel from its left, upper and upper-left neighbors; neighbors are usually similar, so the integer guess error is usually small and gets a short Huffman or arithmetic code")],
            ["1992", L("JPEG 分层模式", "JPEG hierarchical mode"), yes(L("可选", "Optional")), L("先发几层用 DCT 压的小图、粗图（适合快速预览），最后再发一层：它和原图之间的精确整数差值", "send small, lossy DCT versions first (good for quick previews), then one last layer holding the exact integer difference between that picture and the original")],
            ["1998", "JPEG-LS", yes(L("是（也可近无损）", "Yes (or near-lossless)")), L(`会看边缘的猜测（MED：取左、上、左+上−左上三者的中位数，遇到边缘时自动取同一侧的邻居）；把邻域分成 365 种（平坦、缓坡、边缘……），每种各记各的误差统计；再用${term("golomb-rice")}，它不需要存码表`, `an edge-aware guess (MED: take the median of left, above, and left + above − upper-left, which picks the neighbor on the same side of an edge); 365 neighborhood types (flat, gentle slope, edge...), each keeping its own error statistics; ${term("golomb-rice", "Golomb–Rice codes")}, which need no stored code table`)],
            ["2000", "JPEG 2000", yes(L("是", "Yes")), L(`一种小波，两个滤波器分别长 5 个和 3 个样本（所以叫“5/3”），用${term("integer-lifting")}算：每一步只加一个取整后的整数，解码时减去同一个整数，就精确回到原值`, `a wavelet whose two filters are 5 and 3 samples long (the “5/3” wavelet), computed as ${term("integer-lifting")} steps that each add a rounded integer, so the decoder subtracts the same integer and lands exactly on the original`)],
            ["2009", "JPEG XR", yes(L("是", "Yes")), L("一种类似 DCT 的小块变换，但改用整数步骤（和 lifting 一样）搭成，每一步都能精确撤销", "a DCT-like transform on small blocks, rebuilt from integer steps (like lifting) so every step can be undone exactly")],
            ["2016", "JPEG XT", yes(L("是", "Yes")), L("一张任何旧看图软件都能打开的普通 .jpg，外加一层隐藏数据；新解码器读到它，就把和原图的精确差值补回来", "an ordinary .jpg that any old viewer can open, plus a hidden extra layer that newer decoders read to add back the exact difference to the original")],
            ["2019 / 2022", "JPEG XS", L("2019 版" + term("visually-lossless", "视觉无损") + "；2022 版起" + yes("是"), "2019: " + term("visually-lossless") + "; 2022 on: " + yes("yes")), L("2022 版加入无损设置（每个样本最多 12 比特），2024 版扩展到 16 比特", "a lossless setting added in the 2022 edition (up to 12 bits per sample) and extended to 16 bits in 2024")],
            ["2022", "JPEG XL", yes(L("是，两种", "Yes, two kinds")), L(`无损模式（叫 Modular）用一棵小决策树，按邻域的样子挑猜测公式，结果逐像素精确；它还能把旧 .jpg 无损${term("transcoding", "转码")}，小约 20%，还能原样还原那个文件`, `its lossless mode (“Modular”) uses a small decision tree to pick a guessing rule for each kind of neighborhood, giving pixel-exact results; it can also ${term("transcoding", "repack")} an old .jpg about 20% smaller and give back the identical file`)],
            ["2025", "JPEG AI", no(L("否", "No")), L("编码器和解码器都是用大量图片训练出来的神经网络；第 1 版只做有损", "encoder and decoder are neural networks trained on many images; version 1 is lossy only")],
          ])}
          ${note("key", "<p>" + L(
            "无损的关键是：<b>每一步都只在整数上做、并且可以精确撤销</b>。预测（1992、1998）天然满足：解码器算出同样的预测，加上整数残差就回来了。变换要满足它，必须改成整数 lifting（2000、2009）。分层/残差层（1992、2016）则是先给一张有损图，再把差值一个不落地补上。",
            "The key to lossless coding is that <b>every step works on integers and can be undone exactly</b>. Prediction (1992, 1998) gets this for free: the decoder computes the same prediction and adds back the integer residual. A transform only gets it after being rebuilt from integer lifting steps (2000, 2009). Layered or residual coding (1992, 2016) first sends a lossy image, then sends the difference in full.") + "</p>")}`,

        play: `
          <div class="toy" data-jh-q100>
            <h3>${L("实验 1：质量 100 是无损吗？", "Experiment 1: is quality 100 lossless?")}</h3>
            ${guide({
              shows: L(
                "一块 16×16 的彩色图（蓝天前一个红球），走一遍常见 JPEG 的流程，再解码回来。质量滑块决定量化步长（步长越大，数字存得越粗）；质量 100 时所有步长都是 1，是 JPEG 能做到的最细。三个开关分别控制三个会丢信息的步骤。看右边的误差图：只要有一个格子不是黑的，就不是无损。",
                "A 16×16 color patch (a red ball against blue sky) goes through the everyday JPEG pipeline and back. The quality slider sets the quantization step sizes (bigger step = coarser numbers); at 100 every step is 1, the finest JPEG allows. The three switches control the three steps that can lose information. Watch the error map on the right: if any cell is not black, it is not lossless."),
              tries: [
                { do: L("先看默认：质量 100，三个步骤全开（这就是“最高质量”保存的 .jpg）。", "Start with the default: quality 100, all three steps on (this is a .jpg saved at “maximum quality”)."),
                  see: L("256 个像素里 254 个变了，球的边缘最多差 118。JPEG 亮度逐像素保存，颜色却每 2×2 个像素只存一份：人眼分辨亮度细节的能力远强于分辨颜色，这样做数据量减半，普通照片上看不出来。但在红蓝分明的边界上，2×2 的平均色是两边都没有的颜色。", "254 of the 256 pixels change, by up to 118 along the ball's edge. JPEG keeps full detail for brightness but only one color value per 2×2 pixels, because our eyes resolve brightness far more finely than color; that halves the numbers to store and is invisible in normal photos. At a sharp red/blue edge, though, the 2×2 average is a color that was in neither.") },
                { do: L("关掉“色度抽样”。", "Turn off “Chroma subsampling”."),
                  see: L("最大误差降到 3，但仍有 207 个像素变了：剩下的是取整误差。", "The max error drops to 3, yet 207 pixels still change: what remains is rounding error."),
                  set: { target: "[data-jh-sub]", value: "click" } },
                { do: L("再关掉“DCT + 量化”。", "Now also turn off “DCT + quantization”."),
                  see: L("只剩 RGB↔YCbCr 来回换算，仍有 195 个像素差 1：换算系数是小数，存成整数就得取整。", "Only the RGB↔YCbCr round trip is left, and 195 pixels are still off by 1: the conversion factors are fractions, and storing integers means rounding."),
                  set: { target: "[data-jh-dct]", value: "click" } },
                { do: L("最后关掉“颜色换算”，并打开“DCT + 量化”（直接对 R、G、B 做 DCT）。", "Finally turn off “Color conversion” and turn “DCT + quantization” back on (DCT straight on R, G, B)."),
                  see: L("仍有 64 个像素差 1。即使所有步长都是 1，DCT 也要把像素乘上 cos(π/16) ≈ 0.98 这样的余弦值，系数会算出 37.42 这样的数，存成 37。这些零头被反变换摊回 64 个像素，就有像素差了 1。", "64 pixels are still off by 1. Even with every step equal to 1, the DCT multiplies pixels by cosines such as cos(π/16) ≈ 0.98, so a coefficient comes out like 37.42 and is stored as 37. Those small cuts, spread back over 64 pixels by the inverse transform, push some pixels off by 1.") },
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
                "对同一张 128×128 灰度图，分别用每一代无损方法的核心思想压缩，比较每像素要多少比特。原图每像素 8 比特（256 级灰度），所以 4 比特就是原来的一半大小。滑块上的 A、B、C 分别是左、上、左上三个邻居。这些是本页自己写的简化实现，用来看趋势，不是真实编解码器的成绩。",
                "The same 128×128 grayscale image is compressed with the core idea of each generation's lossless method, and we compare bits per pixel. The raw image uses 8 (256 gray levels per pixel), so 4 bits per pixel means half the size. A, B and C on the slider are the left, upper and upper-left neighbors. These are simplified re-implementations written for this page, meant to show trends, not to benchmark the real codecs."),
              tries: [
                { do: L("先看“照片”。", "Start with “Photo”."),
                  see: L("从 8 降到约 3.5：最大的一步发生在 1992 年，只靠“用邻居猜”。1998 年再省约 6%：它按邻域的样子（平坦、斜坡、边缘）把像素分类，每类各记各的误差统计，平静的区域就能用更短的码。2000 年没有更小（每像素 3.44 比特，1998 年是 3.28），它换来的是：只读文件的前一段，就已经能解出一张模糊的预览。2022 年和 1998 年差不多：照片里的传感器噪声猜不出来，谁都省不掉。", "From 8 down to about 3.5: the biggest step was in 1992, just from guessing with neighbors. 1998 saves about 6% more by sorting pixels by what their neighborhood looks like (flat, slope, edge) and keeping separate error statistics for each kind, so quiet areas get shorter codes than busy ones. 2000 is not smaller (3.44 bits per pixel against 1998's 3.28); what it bought was a file whose first part alone already decodes as a blurry preview. 2022 is about level with 1998: the sensor noise in a photo cannot be predicted, so no method can remove it.") },
                { do: L("换成“图形”（平坦色块和文字）。", "Switch to “Graphic” (flat panels and text)."),
                  see: L("差距一下拉开。1998 年发现周围邻居完全相同时，就不再逐个编码，只写“后面还有多少个一样的像素”（游程模式），一整块平坦色块只花几个比特，总成本比 1992 年少一半多。2022 年再少一半，因为它对文字、边缘、平坦区各挑各的猜测公式。2000 年的小波反而最差：小波每一层存的是相邻两种分辨率之间的细节，锐利边缘在每一层都会留下大数。", "Now the gap opens. When all neighbors are equal, 1998 stops coding pixels one by one and just writes how many identical pixels follow (“run mode”), so a flat panel costs a few bits instead of one code per pixel: less than half of 1992's cost. 2022 halves that again, because it picks a different guessing rule for text, edges and flat areas. 2000's wavelet is worst here: each wavelet level stores the detail between one resolution and the next, and a sharp edge leaves large numbers at every level."),
                  set: { target: "[data-jh-img]", value: "graphic" } },
                { do: L("换成“噪声”。", "Switch to “Noisy”."),
                  see: L("所有方法都挤在 5.6–5.8 左右：噪声没有规律可猜，这是熵定下的底线，哪一代都突破不了。", "Every method lands around 5.6–5.8: noise has no pattern to guess, so entropy sets a floor that no generation can break."),
                  set: { target: "[data-jh-img]", value: "noisy" } },
                { do: L("回到“照片”，拖动 1992 年的预测器编号 1–7。", "Go back to “Photo” and drag the 1992 predictor number from 1 to 7."),
                  see: L("不同公式差到 0.5 比特左右；这张图上 7（(A+B)/2）最好，4（A+B−C）最差：两个邻居取平均能抵掉一部分噪声，A+B−C 却把三份噪声叠在一起。1992 年的编码器得替整张图只挑一个公式，挑错了就吃亏。1998 年逐像素自动选，而且不用额外写任何数据：MED 在平滑斜坡上用 A+B−C，看到边缘就改用 A 或 B；解码器看到的是同样的邻居，所以会做出同样的选择。", "The formulas differ by up to about 0.5 bits; on this image 7 ((A+B)/2) is best and 4 (A+B−C) is worst: averaging two neighbors cancels some noise, while A+B−C adds three noisy values. A 1992 encoder must pick one formula for the whole image and pays when it picks badly. 1998 chooses pixel by pixel with no extra data: its MED rule uses A+B−C on smooth slopes but switches to A or B when it sees an edge, and the decoder sees the same neighbors so it makes the same choice."),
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
              "真实成绩，来自 JPEG-LS 的设计者、惠普实验室的 Weinberger、Seroussi 和 Sapiro 2000 年的论文，测试集是 17 张标准测试图，每个样本 8 比特（一个样本就是存下的一个数：灰度图的一个像素，或彩色像素的一个通道）。平均每样本比特数，原图 = 8：1992 无损 JPEG 用 Huffman 4.08（约 2:1），用算术编码 3.40；网上常用的无损格式 PNG 3.46；JPEG-LS 3.19；CALIC（一个更慢、上下文建模更重的研究型编码器）3.06。也就是说，JPEG-LS 比 1992 年的 Huffman 版小约 22%，只比 CALIC 大约 4%，速度却快约 8 倍。和这里的趋势一致：1992 → 1998 是最大的一跳，之后每一步只多省几个百分点。",
              "Published numbers, from the 2000 paper by Weinberger, Seroussi and Sapiro, the HP Labs researchers who designed JPEG-LS, on a standard set of 17 test images with 8 bits per sample (a sample is one stored number: one gray pixel, or one color channel of a pixel). Average bits per sample, raw = 8: 1992 lossless JPEG with Huffman coding 4.08 (about 2:1), with arithmetic coding 3.40; PNG, the web's everyday lossless format, 3.46; JPEG-LS 3.19; CALIC, a slower research coder with heavier context modeling, 3.06. So JPEG-LS was about 22% smaller than 1992 Huffman, only about 4% behind CALIC, and roughly 8 times faster. The same trend as here: 1992 → 1998 is the big jump, and later steps save a few percent each.") + "</p>")}
          </div>`,

        buildTitle: L("代码：两代无损 JPEG 的核心循环", "Code: the core loops of two generations of lossless JPEG"),
        build: `
          <p>${L(
            "1992 年的无损模式：每个像素先猜，再把“猜错了多少”拆成两部分：大小类别（写下这个误差要几位：猜中为 0，±1 为 1，±2 到 ±3 为 2，±4 到 ±7 为 3……），然后用这么多位原样写出具体是哪个值。为什么要拆？小误差远比大误差常见，所以类别值得用 Huffman 编码（小类别码短）；同一类别里各个值出现的机会差不多，直接写原始位已经接近最优，Huffman 码表也很小（17 个类别，而不是 65536 种可能的误差）。标准里把这个类别叫 SSSS。解码器按同样顺序做同样的预测，再加回残差。",
            "The 1992 lossless mode: guess each pixel, then split “how wrong the guess was” into two parts: a size class (how many bits the error needs: 0 for an exact guess, 1 for ±1, 2 for ±2 to ±3, 3 for ±4 to ±7...) and then that many raw bits saying which value it is. Why split? Small errors are far more common than large ones, so the class is worth a Huffman code (short codes for small classes); within one class the values are roughly equally likely, so plain bits are already near optimal, and the Huffman table stays tiny (17 classes instead of 65,536 possible errors). The standard calls the class SSSS. The decoder makes the same prediction in the same order and adds the residual back.")}</p>
          ${pseudo([
            "for each pixel x, row by row, left to right: // A = left, B = up, C = up-left",
            "  P = predictor[k](A, B, C)                // k = 1..7, one choice per image",
            "  r = x − P                                // an integer: nothing rounded",
            "  SSSS = number of bits in |r|             // size class 0..16",
            "  emit huffman[SSSS]                       // one code table per image: short codes for small classes",
            "  emit the low SSSS bits of r              // negative r: write r − 1, so a leading 0 bit means “negative”",
          ], { title: L("1992 · 无损 JPEG", "1992 · lossless JPEG") })}
          <p>${L(
            "1998 年的 JPEG-LS 改了四处，每一处都针对真实图像的某个特点。（1）预测器会看边缘：跨着边缘取平均，等于把两块不相干的表面混在一起，所以遇到边缘就取同一侧的邻居。（2）统计按邻域类型分开：平坦处误差很小，边缘附近误差很大，分开记账，每类才能用长短合适的码。（3）每类邻域记住自己平均猜偏多少，下次先扣掉：固定公式在某类邻域里往往系统性地偏高或偏低。（4）遇到完全平坦的一段就只数有多少个相同像素，因为逐个编码每个至少也要花 1 比特。",
            "1998's JPEG-LS changed four things, each aimed at a property of real images. (1) The predictor looks at edges: averaging across an edge mixes two unrelated surfaces, so at an edge it takes the neighbor on the same side. (2) Statistics are kept per neighborhood type: errors are tiny in flat areas and large near edges, so separate tallies let each type use a code of the right length. (3) Each type remembers how far off it has been on average and subtracts that next time, because a fixed formula is often consistently a bit low or high in a given kind of neighborhood. (4) In a perfectly flat stretch it just counts identical pixels, since coding them one by one would still cost at least one bit each.")}</p>
          ${pseudo([
            "for each pixel x:",
            "  ctx = quantize(D−B, B−C, C−A)             // D = up-right; 3 local slopes, each sorted into a few bins → 365 neighborhood types",
            "  if all 3 slopes are 0: count how many identical pixels follow, code that count; continue",
            "  P = MED(A, B, C) + bias[ctx]              // min/max at an edge, A+B−C otherwise",
            "  e = x − P",
            "  k = smallest k with N[ctx]·2^k ≥ A[ctx]   // 2^k ≈ average |e| for this neighborhood type: big errors get longer codes",
            "  emit golomb_rice(map(e), k)",
            "  A[ctx] += |e|;  N[ctx] += 1;  update bias[ctx]",
          ], { title: L("1998 · JPEG-LS（核心）", "1998 · JPEG-LS (core)") })}
          <p>${L(
            "JPEG XL 的“旧 JPEG 无损转码”不碰像素：它把旧文件里已经取整好的整数 DCT 系数原样取出，用更好的上下文模型和熵编码重新写（旧 JPEG 整张图只用几张固定的 Huffman 码表，不看相邻块长什么样；JPEG XL 会根据邻居估计每个系数大概多大），同时记下重建原文件所需的少量信息。省下的约 20% 全部来自“写法”。",
            "JPEG XL's lossless JPEG transcoding never touches pixels: it takes the old file's already-rounded integer DCT coefficients as they are, rewrites them with better context modeling and entropy coding (old JPEG writes every block with a few fixed Huffman tables for the whole image and ignores what neighboring blocks look like; JPEG XL predicts each coefficient's likely size from its neighbors), and keeps the few extra facts needed to rebuild the original file. The roughly 20% saving comes entirely from how the numbers are written.")}</p>`,

        remember: [
          L("JPEG 是委员会；1992 年的 .jpg 只是第一个标准。", "JPEG is a committee; the 1992 .jpg is only its first standard."),
          L("DCT 版 JPEG 即使质量 100 也不是无损：颜色换算、DCT 系数和反变换都要取整，通常还有色度抽样。", "DCT-based JPEG is not lossless even at quality 100: color conversion, DCT coefficients and the inverse transform all round, and chroma is usually subsampled."),
          L("无损需要整数上可精确撤销的步骤：预测（1992、1998）、整数小波 / 整数块变换（2000、2009）、或底图 + 残差（1992 分层、2016 XT）。", "Lossless needs steps that undo exactly on integers: prediction (1992, 1998), integer wavelets or block transforms (2000, 2009), or base image + residual (1992 hierarchical, 2016 XT)."),
          L("1992 → 1998 是无损上最大的一跳（平均每像素从 4.08 比特降到 3.19，原图 8 比特，小了约 22%）；之后的进步更多体现在功能上：一个文件同时就是自己的预览、超过 8 比特的亮度范围、旧看图软件仍能打开、把旧 .jpg 重新打包。", "1992 → 1998 was the biggest lossless jump (from 4.08 to 3.19 bits per pixel on average, raw = 8, about 22% smaller); later progress shows more as features: one file that doubles as its own preview, images brighter than 8 bits allow, files old viewers can still open, and repacking old .jpg files."),
          L("标准只规定文件怎么读；编码器写什么数字是自由的，只要解码出来好看。所以 Mozilla 的 mozjpeg（2014）、Google 的 Guetzli（2017）和 jpegli（2024）靠更聪明地挑数字让 .jpg 变小，现有的看图软件照样都能打开。", "A standard only says how to read a file; the encoder is free to choose any numbers that decode well. So Mozilla's mozjpeg (2014) and Google's Guetzli (2017) and jpegli (2024) made .jpg files smaller by choosing the numbers more cleverly, and every existing viewer still opens them."),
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
