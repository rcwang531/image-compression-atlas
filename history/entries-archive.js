"use strict";

/*
 * How satellite products are stored and browsed on the ground: HDF5's shuffle filter
 * before gzip, and Cloud Optimized GeoTIFF's tiles and overviews.
 * Facts checked against the HDF5 release history and shuffle report, the OGC standard,
 * the GDAL documentation and Radiant Earth's account in December 2026.
 */

defineEntry("hdf5-shuffle", {
  short: ["HDF5 shuffle + gzip", "HDF5 shuffle + gzip"],
  parentNotes: {
    lz77: [
      "真正省空间的仍是 gzip 里的 LZ77：shuffle 只是先把字节重新排队，让长串的重复出现，LZ77 才找得到。",
      "The saving still comes from the LZ77 inside gzip: shuffle only reorders the bytes first, so that long repeats appear for LZ77 to find.",
    ],
    huffman: [
      "gzip 的第二步是 Huffman 编码。重排后，高位字节里少数几个值占了绝大多数，码字就短。",
      "gzip's second step is Huffman coding. After reordering, a few values dominate the high bytes, so their codewords are short.",
    ],
  },
  tldr: [
    "卫星的地面产品多是浮点数或整数的大数组，常存成 HDF5 文件，按块用 gzip 压缩。直接压效果不好：一个 32 位数占 4 个字节，相邻的数虽然接近，相同的只是高位字节，低位字节像噪声，两者交替出现，gzip 很难找到重复。2003 年 7 月发布的 HDF5 1.6.0 加入了 shuffle 过滤器：先把所有数的第 1 个字节排在一起，再排所有的第 2 个字节，依此类推，然后才交给 gzip。shuffle 本身不减少一个字节，也完全可逆，但高位字节连成了长串，gzip 就压得动了。NISAR 的产品就用 shuffle 加 gzip，并先截短尾数，让低位字节也变得好压。",
    "Satellite products on the ground are mostly big arrays of floating-point or whole numbers, often stored in HDF5 files and compressed with gzip chunk by chunk. Compressing them directly works poorly. A 32-bit number takes 4 bytes, and when neighbouring numbers are close, only their high bytes match while their low bytes look like noise. The two alternate, so gzip finds few repeats. HDF5 1.6.0, released in July 2003, added the shuffle filter: first line up byte 1 of every number, then byte 2 of every number, and so on, and only then run gzip. Shuffle removes no bytes itself and is fully reversible, but the high bytes now form long runs that gzip can shrink. NISAR's products use shuffle plus gzip, and shorten the mantissas first so the low bytes compress well too.",
  ],
  hook: [
    "先把每个数的第 1 个字节排在一起，再排第 2 个……不丢任何数据，却让 gzip 找得到重复。",
    "Line up byte 1 of every number, then byte 2, and so on: nothing is lost, but gzip can now find the repeats.",
  ],
  problem: [
    "科学数据大多是 16、32 或 64 位的数，gzip 却把文件看成一串单独的字节。相邻两个温度 285.13 和 285.17 作为浮点数，前两个字节可能一样，后两个字节却完全不同。相同的字节被不同的字节隔开，gzip 要找的“和前面一样的一段”总是被打断。",
    "Scientific data are mostly 16-, 32- or 64-bit numbers, but gzip sees a file as a string of single bytes. Two neighbouring temperatures, 285.13 and 285.17, may share their first two bytes as floats and differ completely in the last two. The matching bytes are separated by differing ones, so the “same as before” stretches gzip looks for keep getting cut short.",
  ],
  idea: () => [
    `<b>换个顺序，不换内容。</b>把数组想成一张表：每行一个数，每列一个字节。文件本来按行写；shuffle 改成<b>按列写</b>。这样最高位的字节全部挨在一起，几乎都相同，成了长串；杂乱的低位字节也集中到最后，不再打断别人。随后的 ${term("deflate", "DEFLATE")}（gzip 用的算法）不用做任何改动。读取时先解压，再按行排回来，每个比特都和原来一样。`,
    `<b>Change the order, not the content.</b> Picture the array as a table with one number per row and one byte per column. A file is normally written row by row; shuffle writes it <b>column by column</b>. All the highest bytes now sit together, nearly identical, as one long run, and the messy low bytes gather at the end where they interrupt nothing. The ${term("deflate", "DEFLATE")} step that follows (gzip's algorithm) needs no change. To read, decompress and put the bytes back in rows: every bit is as it was.`,
  ],
  figure: () => {
    // The example from the HDF Group's report: 1, 23, 43, 56, 35 as 32-bit big-endian integers.
    const nums = [1, 23, 43, 56, 35], hex = v => v.toString(16).toUpperCase().padStart(2, "0");
    const rows = nums.map(v => ["00", "00", "00", hex(v)]);
    const cls = ["fig-box-blue", "fig-box-blue", "fig-box-blue", "fig-box-accent"];
    const strip = (cells, y) => cells.map(([t, c], i) => fig.box(22 + i * 26, y, 24, 26, t, cls[c])).join("");
    const before = rows.flatMap(r => r.map((t, c) => [t, c]));
    const after = [0, 1, 2, 3].flatMap(c => rows.map(r => [r[c], c]));
    return figSvg(560, 176,
      fig.text(22, 26, L("原来：一个数接一个数（1, 23, 43, 56, 35）", "before: number after number (1, 23, 43, 56, 35)"), "fig-small fig-strong", "start") +
      strip(before, 36) + fig.arrow(282, 68, 282, 92) + fig.text(294, 85, "shuffle", "fig-small", "start") +
      strip(after, 98) +
      fig.text(216, 146, L("15 个 00 连成一串", "15 zero bytes in one run"), "fig-small fig-muted-text") +
      fig.text(476, 146, L("变化的字节在最后", "changing bytes last"), "fig-small fig-accent-text"),
      L("shuffle：按字节位置重新排列", "Shuffle: reorder bytes by their position in the number"));
  },
  caption: [
    "HDF Group 报告里的例子：五个 32 位整数，每个占 4 个字节。原来每隔三个 00 就有一个不同的字节；重排后，15 个 00 连成一串，五个不同的字节排在最后。",
    "The example in the HDF Group's report: five 32-bit integers of 4 bytes each. Before, a different byte follows every three 00s; after, fifteen 00s form one run and the five differing bytes come last.",
  ],
  how: [
    ["把大数组切成块，每块单独压缩，读一小块时不用解压整个文件。", "Cut the array into chunks and compress each on its own, so reading a small part does not unpack the whole file."],
    ["在每块里，先写所有数的第 1 个字节，再写所有数的第 2 个字节，直到最后一个。", "Inside each chunk, write byte 1 of every number, then byte 2 of every number, through the last byte."],
    ["把重排后的字节交给 gzip（DEFLATE）。", "Hand the reordered bytes to gzip (DEFLATE)."],
    ["读取时先解压，再把字节放回原来的数里。", "To read, decompress, then put the bytes back into their numbers."],
  ],
  tradeoff: [
    "效果取决于数据。HDF Group 加入它之前测了 24 个数据集，其中 13 个来自 NASA 地球观测：32 位浮点数压缩后的大小平均再少掉原始大小的 10%，64 位浮点数平均少 5%，而 16 位数据一般没有好处。8 位数据每个数只有一个字节，重排等于什么也没做。低位字节如果真是噪声，排在一起也还是压不动，所以 NISAR 先截短尾数，这一步是有损的。",
    "The gain depends on the data. Before adding it, the HDF Group tested 24 datasets, 13 of them from NASA Earth observation: compressed size fell by a further 10% of the original size on average for 32-bit floats and 5% for 64-bit floats, while 16-bit data generally did not benefit. With 8-bit data each number is one byte, so reordering does nothing. If the low bytes really are noise, gathering them does not help, which is why NISAR shortens the mantissas first, a lossy step.",
  ],
  legacy: [
    "按字节重排再压缩成了科学数据的常规做法：建立在 HDF5 之上的 netCDF-4 也提供它，后来的 Bitshuffle 更进一步，按单个比特重排。NISAR 的单视复数产品开启 shuffle，再用 gzip 压缩，分块是 512×512。",
    "Reordering bytes before compressing became routine for scientific data. netCDF-4, which is built on HDF5, offers it too, and the later Bitshuffle goes further and reorders single bits. NISAR's single-look complex products turn shuffle on before gzip, with 512×512 chunks.",
  ],
  modules: ["lz77", "huffman", "satellite"],
});

defineEntry("cog", {
  short: ["云优化 GeoTIFF", "Cloud Optimized TIFF"],
  parentNotes: {
    lz77: [
      "每个图块单独压缩，无损时可以选 DEFLATE，也就是 LZ77 加 Huffman 码。COG 没有发明新的压缩算法，只规定数据怎样切块和排列。",
      "Each tile is compressed on its own, and one lossless choice is DEFLATE, which is LZ77 plus Huffman codes. COG invents no new compression; it sets how the data are cut up and arranged.",
    ],
    jpeg: [
      "只供浏览的图可以让每个图块用 JPEG 有损压缩，文件小得多，切块和概览图的结构不变。",
      "For pictures meant only for viewing, each tile can be a lossy JPEG instead: a much smaller file with the same tiles and overviews.",
    ],
  },
  tldr: [
    "一景卫星图像往往有几亿像素，而多数人只想先看一眼，或只要其中一小块。云优化 GeoTIFF（COG）让人不下载整个文件就能做到。它仍是普通的 GeoTIFF，只是多了三条安排：图像切成小图块，每块单独压缩；文件里预先存好几级缩小的概览图；目录放在文件开头，写明每个图块在哪些字节。软件先读目录，再用 HTTP 范围请求只取需要的字节：看缩略图就取最小的概览图，放大时才取那几个图块。2015 年 3 月上线的 Landsat on AWS 采用了内部切块，并另附概览图文件，这种做法后来得名 COG，并在 2023 年成为 OGC 标准。代价是概览图让像素总数多出约三分之一。",
    "A satellite scene often has hundreds of millions of pixels, yet most people first want a glance, or only a small part. A Cloud Optimized GeoTIFF (COG) gives them that without downloading the whole file. It is still an ordinary GeoTIFF with three arrangements added. The image is cut into small tiles, each compressed on its own. Several reduced copies, called overviews, are stored in the file. A directory at the start says which bytes hold each tile. Software reads the directory, then uses HTTP range requests to fetch only the bytes it needs: the smallest overview for a thumbnail, and a few tiles when you zoom in. Landsat on AWS, launched in March 2015, used internal tiles, with the overviews in separate files; the approach was later named COG and became an OGC standard in 2023. The price is that overviews add about a third more pixels.",
  ],
  hook: [
    "把图切成单独压缩的小块，再存几级缩小的概览图：看缩略图或一小块时，只下载那几段字节。",
    "Cut the image into separately compressed tiles and store a few reduced copies, so a thumbnail or a small area needs only a few stretches of bytes.",
  ],
  problem: [
    "Landsat 的场景原来打包成吉字节大小的压缩包，里面有 12 个 TIFF 文件，而多数用户只用其中大约 3 个。想看一眼有没有云，也得先下载整包。普通 TIFF 可以按长条存储：要取中间一小块，就得读过许多横跨整幅图的长条；要一张缩略图，就得读完整幅图再缩小。",
    "Landsat scenes used to come as gigabyte-sized archives holding 12 TIFF files, of which most users needed about 3. Even a quick check for clouds meant downloading the lot. An ordinary TIFF may be stored in strips: a small area in the middle needs many strips that run across the whole image, and a thumbnail means reading every pixel and shrinking the result.",
  ],
  idea: () => [
    `<b>让文件的排列方式配合人看图的方式。</b>切块解决“只看一小块”：每个图块（GDAL 默认 512×512）单独压缩，互不依赖。概览图解决“先看全貌”：把图缩小一半、再缩小一半，一直到一个图块装得下，全部存进文件。目录解决“东西在哪”：开头就列出每个图块的位置和长度。${term("browse-image", "缩略图")}因此不用另做一个文件，它就是最小的那张概览图。JPEG 2000 的小波分层也能先取出小图，不过它只存“小图 + 补充细节”，不重复；COG 直接存几份独立的小图，多占一些空间，换来极简单的读取。`,
    `<b>Arrange the file the way people look at images.</b> Tiles handle “show me one small area”: each tile (512×512 by default in GDAL) is compressed on its own and depends on no other. Overviews handle “show me the whole thing first”: the image is halved, and halved again, until it fits in one tile, and every copy is stored. The directory handles “where is it?”: it lists the position and length of every tile up front. A ${term("browse-image", "thumbnail")} then needs no file of its own; it is simply the smallest overview. JPEG 2000's wavelet layers can also give up a small picture first, but they store the small picture plus the missing detail, with nothing repeated. A COG stores separate reduced copies, spending some space to make reading very simple.`,
  ],
  figure: () => {
    const tiles = (x, y, n, s, cls) => Array.from({ length: n * n }, (_, i) => fig.box(x + (i % n) * s, y + Math.floor(i / n) * s, s - 2, s - 2, "", cls)).join("");
    return figSvg(560, 236,
      tiles(24, 34, 4, 28, "") + tiles(170, 62, 2, 28, "fig-box-blue") + tiles(262, 76, 1, 28, "fig-box-accent") +
      fig.text(79, 24, L("原图：16 块", "full image: 16 tiles"), "fig-small fig-strong") +
      fig.text(197, 52, L("½：4 块", "½: 4 tiles"), "fig-small fig-strong") +
      fig.text(275, 66, L("¼：1 块", "¼: 1 tile"), "fig-small fig-strong") +
      fig.arrow(140, 90, 164, 90) + fig.arrow(232, 90, 256, 90) +
      fig.text(330, 82, L("看缩略图：", "for a thumbnail:"), "fig-small fig-strong", "start") +
      fig.text(330, 102, L("只取目录和 ¼ 那 1 块", "fetch the directory and the ¼ tile"), "fig-small", "start") +
      fig.text(24, 172, L("文件里的顺序：", "order inside the file:"), "fig-small fig-strong", "start") +
      fig.box(24, 182, 70, 30, L("目录", "directory"), "fig-box-dark") + fig.box(98, 182, 34, 30, "¼", "fig-box-accent") +
      fig.box(136, 182, 90, 30, "½", "fig-box-blue") + fig.box(230, 182, 306, 30, L("原图的图块", "full-image tiles"), ""),
      L("COG：图块、概览图和文件里的顺序", "COG: tiles, overviews, and their order in the file"));
  },
  caption: [
    "示意：原图切成 16 块，缩小一半的概览图有 4 块，再缩小一半只有 1 块。文件开头是目录，接着从最小的概览图排到原图，所以缩略图就在文件最前面。",
    "Illustration: the full image has 16 tiles, the half-size overview 4, and the quarter-size one just 1. The file starts with the directory, followed by the smallest overview and up to the full image, so the thumbnail sits near the front.",
  ],
  how: [
    ["把图反复缩小一半，直到一个图块装得下，得到几级概览图。", "Halve the image repeatedly until it fits in one tile, giving several overviews."],
    ["把原图和每级概览图都切成图块，每块单独压缩（LZW、DEFLATE、ZSTD、JPEG 等）。", "Cut the image and every overview into tiles and compress each on its own (LZW, DEFLATE, ZSTD, JPEG and others)."],
    ["目录写在文件开头，接着是从小到大的概览图，最后是原图。", "Write the directory first, then the overviews from smallest to largest, and the full image last."],
    ["读取时先取目录，再用 HTTP 范围请求只取需要的图块。", "To read, fetch the directory, then only the tiles you need with HTTP range requests."],
  ],
  tradeoff: [
    "每级概览图的像素是上一级的四分之一，加起来约为原图的三分之一，这部分是重复存储。图块各自压缩，也用不上图块之间的相似。它省的是下载量，不是存储量：如果每次都要整幅图的全部像素，COG 没有好处。是否有损由选用的压缩方式决定，概览图的数值也已经平均或重采样过，不能代替原图做分析。",
    "Each overview has a quarter of the pixels of the one before, which adds up to about a third of the original, and all of it is stored twice. Tiles compressed separately also cannot exploit similarity between tiles. What a COG saves is downloading, not storage: if you always need every pixel, it brings no benefit. Whether it is lossy depends on the compression chosen, and overview values have been averaged or resampled, so they cannot replace the full image for analysis.",
  ],
  legacy: [
    "切块和概览图在 2015 年都不是新东西，GDAL 早就支持；新的是把它们当成在网上发布影像的默认做法。Landsat on AWS 上线时有 8.5 万景 Landsat 8 图像。现在 GDAL 有专门的 COG 输出（3.1 版起），Landsat Collection 2 的 1 级、2 级产品和哨兵 1 号的 GRD 产品都提供 COG，哨兵 1 号那种用 ZSTD 无损压缩。Google Earth Engine 内部也用小块加金字塔，见<a class=\"text-link\" href=\"#learn/satellite/earth-engine\">它怎样存图像</a>。",
    "Neither tiles nor overviews were new in 2015, and GDAL already supported both; what was new was making them the default way to publish imagery online. Landsat on AWS opened with 85,000 Landsat 8 scenes. GDAL now has a dedicated COG output (since version 3.1), and Landsat's Collection 2 Level-1 and Level-2 products and Sentinel-1's GRD products come as COGs, the latter with lossless ZSTD compression. Google Earth Engine also uses tiles and a pyramid inside; see <a class=\"text-link\" href=\"#learn/satellite/earth-engine\">how it stores images</a>.",
  ],
  modules: ["jpeg", "lz77", "satellite"],
});
