"use strict";

/* Transform coding, wavelets and multiresolution: Mallat, EZW/SPIHT, lifting, JPEG 2000. */

defineTerms({
  "bit-plane": {
    zh: ["位平面", "把每个数写成二进制后，所有数的同一位（例如都取最高位）组成的一“层”。按位平面从高到低发送，就是先给出大致大小，再逐位补精度。"],
    en: ["Bit-plane", "Write every number in binary and take the same bit position (say, the top bit) from all of them: that layer is a bit-plane. Sending bit-planes from top to bottom gives rough sizes first, then one more bit of precision at a time."],
  },
  "embedded-code": {
    zh: ["嵌入式码流", "一种排列好顺序的码流：在任何位置截断，前面那一段本身就是一个完整的、更低码率的压缩结果。", "嵌入式码流"],
    en: ["Embedded bitstream", "A bitstream ordered so that cutting it at any point leaves a complete, lower-rate compressed file: every prefix is itself a valid encoding.", "embedded bitstream"],
  },
});

(() => {
  // A small rounded-corner cell, for grids where fig.box's rx is too round.
  // A thick dark line for subband borders (inline style, so it beats .fig-line).
  const thickPath = d => '<path d="' + d + '" fill="none" style="stroke:#16282d;stroke-width:2"/>';
  const cell = (x, y, w, h, cls = "") => '<rect class="fig-box ' + cls + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2"/>';

  /* ---------------- Mallat 1989 ---------------- */

  defineEntry("mallat", {
    short: ["Mallat 小波", "Mallat wavelets"],
    parentNotes: {},
    hook: [
      "反复把图像拆成“缩略图 + 三张细节图”，从粗到细地描述一张图。",
      "Split an image into a thumbnail plus three detail images, again and again, to describe it from coarse to fine.",
    ],
    problem: () => [
      `DCT 只在一个尺度上看图：每个 8×8 块各算各的，大块的平缓渐变和细小的边缘被同一种方式处理。当时已有的多尺度做法（如 Burt 和 Adelson 的拉普拉斯金字塔）能给出“缩略图 + 细节”，但存下的数比像素多约 1/3，各层之间也有重复。工程上也已经在用“子带滤波器组”把图像切成不同频段，但没人说清：反复切分低频，和“在不同尺度上描述图像”是什么关系，什么样的滤波器能给出有意义的粗细层次。`,
      `The DCT looks at an image at one scale only: each 8×8 block is handled on its own, and broad gentle ramps are treated the same way as tiny edges. Existing multiscale schemes, such as Burt and Adelson's Laplacian pyramid, did give “thumbnail plus details”, but stored about a third more numbers than there are pixels, with overlap between levels. Engineers were also splitting images into frequency bands with “subband filter banks”, but it was unclear how repeatedly splitting the low band relates to describing an image at different scales, or which filters give a meaningful coarse-to-fine picture.`,
    ],
    idea: () => [
      `Mallat 证明了：${term("wavelet")}分解可以由滤波器组（一对把信号分成低频和高频两半的滤波器）一层层精确算出来，从而得到一个快速算法：用一对滤波器，一个求“平均”（留下平缓的部分），一个求“差”（留下变化），先沿行、再沿列各做一次，每隔一个样本保留一个，就得到四张四分之一大小的图：一张缩略图和三张分别记录竖边、横边、斜向细节的图。<b>只对缩略图重复这一步，就得到整个${term("multiresolution")}表示：数值总数恰好等于像素数，计算量和像素数成正比。</b>好比先画一张模糊的小草图，再一层层写下“把它放大一倍需要补哪些细节”。`,
      `Mallat showed that a ${term("wavelet")} decomposition can be computed exactly, level by level, by a filter bank (a pair of filters that split a signal into a low-frequency and a high-frequency half). That gives a fast algorithm: take a pair of filters, one that averages (keeping the smooth part) and one that differences (keeping the changes), run them along the rows and then the columns, and keep every second sample. You get four quarter-size images: a thumbnail and three detail images for vertical edges, horizontal edges, and diagonal detail. <b>Repeat on the thumbnail only and you get the whole ${term("multiresolution")} description, with exactly as many numbers as pixels and work proportional to the number of pixels.</b> It is like drawing a small blurry sketch, then writing down, level by level, which details to add to double its size.`,
    ],
    figure: () => {
      // 8×8 image: dark background with a bright square that straddles the 2×2 grid.
      const img = Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => r >= 3 && r <= 6 && c >= 3 && c <= 6 ? 210 : 40));
      const haar = m => {
        const n = m.length / 2, z = () => Array.from({ length: n }, () => Array(n).fill(0));
        const LL = z(), HL = z(), LH = z(), HH = z();
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const a = m[2 * r][2 * c], b = m[2 * r][2 * c + 1], d0 = m[2 * r + 1][2 * c], d = m[2 * r + 1][2 * c + 1];
          LL[r][c] = (a + b + d0 + d) / 4;
          HL[r][c] = (a + d0 - b - d) / 2; // left minus right: vertical edges
          LH[r][c] = (a + b - d0 - d) / 2; // top minus bottom: horizontal edges
          HH[r][c] = (a - b - d0 + d) / 2; // diagonal
        }
        return { LL, HL, LH, HH };
      };
      const show = m => m.map(row => row.map(v => Math.round(Math.max(0, Math.min(255, 128 + v * 0.7)))));
      const one = haar(img), two = haar(one.LL);
      const s = 16;
      const label = (x, y, t) => fig.text(x, y, t, "fig-small fig-mono fig-muted-text");
      const meaning = (x, y, t) => fig.text(x, y, t, "fig-small fig-muted-text");
      return figSvg(600, 262,
        // original
        fig.pixels(20, 44, img, s) +
        fig.text(84, 196, L("原图 8×8", "Image, 8×8"), "fig-small") +
        fig.arrow(160, 110, 202, 110) +
        // one level
        fig.pixels(210, 44, one.LL.map(r => r.map(Math.round)), s) + fig.pixels(278, 44, show(one.HL), s) +
        fig.pixels(210, 112, show(one.LH), s) + fig.pixels(278, 112, show(one.HH), s) +
        label(242, 38, "LL") + label(310, 24, "HL") + meaning(310, 37, L("竖边", "vertical")) +
        label(242, 190, "LH") + meaning(242, 203, L("横边", "horizontal")) + label(310, 190, "HH") + meaning(310, 203, L("斜向", "diagonal")) +
        fig.text(276, 224, L("一层：缩略图 + 3 张细节", "1 level: thumbnail + 3 details"), "fig-small") +
        fig.arrow(358, 110, 410, 110) +
        fig.text(384, 100, L("再拆 LL", "split LL"), "fig-small fig-accent-text") +
        // two levels: LL is split again
        fig.pixels(418, 44, two.LL.map(r => r.map(Math.round)), s) + fig.pixels(452, 44, show(two.HL), s) +
        fig.pixels(418, 78, show(two.LH), s) + fig.pixels(452, 78, show(two.HH), s) +
        fig.pixels(490, 44, show(one.HL), s) + fig.pixels(418, 116, show(one.LH), s) + fig.pixels(490, 116, show(one.HH), s) +
        label(435, 38, "LL2") +
        fig.text(487, 224, L("两层：更小的缩略图", "2 levels: a smaller thumbnail"), "fig-small") +
        fig.text(300, 252, L("64 个像素 → 仍是 64 个数，一个也没多", "64 pixels → still 64 numbers, none added"), "fig-small fig-accent-text"),
        L("一层和两层的 Haar 小波分解", "One and two levels of a Haar wavelet split"));
    },
    caption: [
      "这里用最简单的 Haar 小波（2×2 求平均和差）。缩略图 LL 像原图的缩小版；三张细节图大多是中灰（≈0），只在方块的边上亮或暗，而且竖边只出现在 HL、横边只出现在 LH。第二层只拆左上角的缩略图。",
      "This uses the simplest wavelet, Haar (averages and differences over 2×2). The thumbnail LL looks like a shrunken copy; the three detail images are mostly mid-gray (≈0) and light up only along the square's edges, with vertical edges only in HL and horizontal ones only in LH. The second level splits just the top-left thumbnail.",
    ],
    how: [
      ["沿每一行用“平均”和“差”两个短滤波器处理，各保留一半样本：左半是平滑部分，右半是变化部分。", "Run the averaging and differencing filters along every row and keep half the samples of each: the left half holds the smooth part, the right half the changes."],
      () => [`对结果的每一列再做同样的事，得到 LL（缩略图）、HL、LH、HH 四个四分之一大小的${term("subband", "子带")}。`, `Do the same down every column, giving four quarter-size ${term("subband", "subbands")}: LL (the thumbnail), HL, LH, and HH.`],
      ["只对 LL 重复以上两步，通常做 3–6 层，得到从粗到细的金字塔。", "Repeat both steps on LL only, usually 3 to 6 times, to build a coarse-to-fine pyramid."],
      ["重建时从最小的缩略图开始，每次用一层细节把它放大一倍，直到回到原尺寸。", "To reconstruct, start from the smallest thumbnail and use one level of details at a time to double its size, until the full image is back."],
    ],
    tradeoff: () => [
      `变换本身不压缩任何东西：数值个数没变，只是大部分细节变得接近 0，真正省比特还要靠后面的${term("quantization")}和${term("entropy-coding")}。小波滤波器的系数一般不是整数（后来 JPEG 2000 用的 9/7 甚至是无理数），输出是小数，直接取整就无法精确还原，所以还不能直接用于${term("lossless")}。行、列分开处理也只擅长横、竖、斜三个方向，对其它角度的边缘表达得不够紧凑。`,
      `The transform compresses nothing by itself: the count of numbers is the same, only most details become close to 0. The savings come later, from ${term("quantization")} and ${term("entropy-coding")}. Wavelet filters generally have non-integer coefficients (the 9/7 later used in JPEG 2000 even has irrational ones) and produce fractional outputs, and rounding them breaks exact inversion, so this alone is not yet usable for ${term("lossless")} coding. Processing rows and columns separately also favors horizontal, vertical, and diagonal edges, and represents edges at other angles less compactly.`,
    ],
    legacy: [
      "这套“缩略图 + 各层细节”的结构成了小波压缩的共同底座：EZW 和 SPIHT 利用各层之间的关系来编码；lifting 把同样的变换改写成可以整数精确还原的形式；JPEG 2000 把两者写进了标准。后来学习型压缩里“先传粗图、再预测细节”的多尺度模型，也是同一个思路。",
      "This “thumbnail plus levels of detail” structure became the common foundation of wavelet compression: EZW and SPIHT code by exploiting relations across levels; lifting rewrote the same transform so integers come back exactly; JPEG 2000 put both into a standard. Later learned multiscale models that “send a coarse image, then predict the details” follow the same thinking.",
    ],
    modules: ["wavelet", "dct", "pipeline"],
  });

  /* ---------------- EZW 1993 / SPIHT 1996 ---------------- */

  // An 8×8 three-level wavelet layout in the style of Shapiro's example.
  const ezwGrid = [
    [63, -34, 49, 10, 7, 13, -12, 7],
    [-31, 23, 14, -13, 3, 4, 6, -1],
    [15, 14, 3, -12, 5, -7, 3, 9],
    [-9, -7, -14, 8, 4, -2, 3, 2],
    [-5, 9, -1, 47, 4, 6, -2, 2],
    [3, 0, -3, 2, 3, -2, 0, 4],
    [2, -3, 6, -4, 3, 6, 3, 6],
    [5, 11, 5, 6, 0, 3, -4, 4],
  ];

  // Who covers what: one picture under a 1×1, a 2×2 and a 4×4 grid, then the same numbers packed into the 8×8 table.
  // A family has a direction (v, h or d); its numbers for an n×n grid start at this corner of the table.
  const ezwCorner = { v: n => [n, 0], h: n => [0, n], d: n => [n, n] };
  const ezwLevels = [1, 2, 4];

  // The picture these 64 numbers describe: undo three Haar levels (averages and half differences).
  function ezwPicture() {
    let a = [[ezwGrid[0][0]]];
    for (let n = 1; n < 8; n *= 2) {
      const next = Array.from({ length: 2 * n }, () => []);
      a.forEach((row, r) => row.forEach((s, c) => {
        const h = ezwGrid[r][c + n], v = ezwGrid[r + n][c], d = ezwGrid[r + n][c + n];
        next[2 * r].push(s + h + v + d, s - h + v - d);
        next[2 * r + 1].push(s + h - v - d, s - h - v + d);
      }));
      a = next;
    }
    return '<svg viewBox="0 0 8 8" aria-hidden="true" shape-rendering="crispEdges">' + a.map((row, y) => row.map((v, x) =>
      '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02" fill="' + grayShade(v + 50) + '"/>').join("")).join("") + "</svg>";
  }

  function ezwZoom() {
    const panel = (title, body, k) => '<div class="zoom-panel"><b>' + title + '</b><div class="zoom-view">' + ezwPicture() + body + '</div><p' + (k === undefined ? "" : ' data-zoom-says="' + k + '"') + ">" +
      (k === undefined ? L("8×8 个像素", "8×8 pixels") : "") + "</p></div>";
    const grid = n => '<div class="zoom-grid" style="--n:' + n + '" data-zoom-grid="' + n + '"></div>';
    return `
      <div class="toy" data-ezw-zoom>
        <h3>${L("同一张图，格子一步步变细", "One picture, finer and finer grids")}</h3>
        <p>${L("四幅画的都是<b>同一张图</b>。每个数管一格：格子越细，管的地方越小。比如 47 很大，因为右上角那一小格上面亮、下面暗。点任何一个数，看它的上一辈和后代在哪里。",
          "All four show <b>the same picture</b>. Each number looks after one cell: the finer the grid, the smaller its area. For example, 47 is large because that small cell at the top right is light above and dark below. Click any number to see its parent and its descendants.")}</p>
        <div class="zoom-row">
          ${panel(L("总图", "The picture"), "")}
          ${panel(L("粗：1×1", "Coarse: 1×1"), grid(1), 0)}
          ${panel(L("中：2×2", "Middle: 2×2"), grid(2), 1)}
          ${panel(L("细：4×4", "Fine: 4×4"), grid(4), 2)}
        </div>
        <p class="readout" data-zoom-readout aria-live="polite"></p>
        <div class="zoom-packed">
          <div class="zoom-table" data-zoom-table></div>
          <div><h3>${L("为什么在表里离得那么远？", "Why are they so far apart in the table?")}</h3>
            <p>${L("保存时，这些小格子被拼进一张 8×8 的表：粗的放左上角，细的放外面。所以<b>表里的远近不算数</b>，在图上谁包含谁才算数。同样的颜色，就是上面同一个数。",
              "For storage these small grids are packed into one 8×8 table, the coarse ones at the top left and the fine ones farther out. So <b>distance in the table means nothing</b>; what counts is who contains whom in the picture. The same color marks the same number as above.")}</p>
            <p>${L("表里有三个这样的家族，各看一种变化：左下是上下的明暗差，右上是左右的，右下是斜向的。点表里的数，可以换一个家族。",
              "The table holds three such families, each looking at one kind of change: bottom left for top against bottom, top right for left against right, bottom right for diagonals. Click a number in the table to switch family.")}</p></div>
        </div>
        ${legend([["#f3c78b", L("粗", "coarse")], ["#a9c4ea", L("中", "middle")], ["#b9de86", L("细", "fine")]])}
      </div>`;
  }

  function mountEzwZoom(root) {
    const box = root.querySelector("[data-ezw-zoom]"), table = box.querySelector("[data-zoom-table]");
    const num = v => String(v).replace("-", "−");
    let picked = { dir: "v", level: 2, r: 0, c: 3 }; // the 47
    const value = (dir, k, r, c) => { const [y, x] = ezwCorner[dir](ezwLevels[k]); return ezwGrid[y + r][x + c]; };
    // Same family line: one of the two cells contains the other in the picture.
    const related = (k, r, c) => {
      const up = Math.min(k, picked.level), a = k - up, b = picked.level - up;
      return r >> a === picked.r >> b && c >> a === picked.c >> b;
    };
    const button = (dir, k, r, c, on) => '<button type="button" data-cell="' + [dir, k, r, c] + '" class="' + (on ? "on lv" + k : "") +
      (on && k === picked.level ? " picked" : "") + '"><span>' + num(value(dir, k, r, c)) + "</span></button>";
    const quarter = (r, c) => L((c ? "右" : "左") + (r ? "下" : "上") + "四分之一", "the " + (r ? "bottom" : "top") + " " + (c ? "right" : "left") + " quarter");

    const draw = () => {
      const { dir, level, r, c } = picked;
      const says = [], line = [];
      ezwLevels.forEach((n, k) => {
        let html = "", kin = 0;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const on = related(k, y, x);
          kin += on;
          html += button(dir, k, y, x, on);
        }
        box.querySelector('[data-zoom-grid="' + n + '"]').innerHTML = html;
        if (k <= level) {
          const y = r >> level - k, x = c >> level - k, v = num(value(dir, k, y, x));
          line.push("<b>" + v + "</b>");
          says.push(v + L("：管", ": covers ") + [L("整张图", "the whole picture"), quarter(y, x), L(" 2×2 个像素", "2×2 pixels")][k]);
        } else says.push(level === k - 1 ? L(kin + " 个孩子", kin + " children") : L(kin + " 个孙子", kin + " grandchildren"));
      });
      box.querySelectorAll("[data-zoom-says]").forEach((p, k) => { p.textContent = says[k]; });
      const me = line[level];
      box.querySelector("[data-zoom-readout]").innerHTML = level === 2
        ? L(me + " 那一小格，在 " + line[1] + " 的四分之一里面；" + line[1] + " 又在 " + line[0] + " 的整张图里面。所以 " + line[0] + " → " + line[1] + " → " + me + " 是祖孙三代。",
          "The small cell of " + me + " lies inside the quarter of " + line[1] + ", which lies inside the whole picture of " + line[0] + ". So " + line.join(" → ") + " are three generations.")
        : level === 1
          ? L(me + " 管四分之一张图，它的上一辈是 " + line[0] + "。把它那一块横竖各分一半，得到 4 小格，就是它的 4 个孩子。",
            me + " covers a quarter of the picture, and its parent is " + line[0] + ". Halving its area both ways gives 4 small cells: its 4 children.")
          : L(me + " 管整张图。分一次得到 4 个孩子，再分一次得到 16 个孙子，一共 20 个后代。",
            me + " covers the whole picture. Splitting once gives 4 children, splitting again 16 grandchildren: 20 descendants in all.");
      let cells8 = "";
      ezwGrid.forEach((row, y) => row.forEach((v, x) => {
        const n = [4, 2, 1].find(m => y >= m || x >= m);
        if (!n) { cells8 += '<span title="' + L("整张图的平均", "average of the whole picture") + '">' + num(v) + "</span>"; return; }
        const d = y >= n ? (x >= n ? "d" : "v") : "h", [cy, cx] = ezwCorner[d](n), k = ezwLevels.indexOf(n);
        cells8 += button(d, k, y - cy, x - cx, d === dir && related(k, y - cy, x - cx));
      }));
      table.innerHTML = cells8;
    };
    box.addEventListener("click", event => {
      const cell = event.target.closest("[data-cell]");
      if (!cell) return;
      const [dir, level, r, c] = cell.dataset.cell.split(","), inTable = table.contains(cell);
      picked = { dir, level: Number(level), r: Number(r), c: Number(c) };
      draw();
      (inTable ? table : box.querySelector(".zoom-row")).querySelector('[data-cell="' + cell.dataset.cell + '"]').focus({ preventScroll: true });
    });
    draw();
  }

  defineEntry("ezw", {
    short: ["EZW / SPIHT", "EZW / SPIHT"],
    parentNotes: {
      mallat: ["直接用 Mallat 的多层小波分解，并利用它的结构：除最细一层外，每个细节系数在下一层（更细）同一位置、同一方向上恰好对应 4 个“子系数”。", "It codes Mallat's multilevel wavelet split and uses its structure: each detail coefficient, except at the finest level, has exactly 4 “children” at the same place and orientation one level finer."],
      arithmetic: ["零树等显著性符号和细化位都交给自适应算术编码器写出，进一步挤掉剩余的冗余。", "Its significance and refinement symbols are written with an adaptive arithmetic coder, which squeezes out what the zerotree symbols leave."],
    },
    hook: [
      "先发每个小波系数的最高位，再逐位补精度：码流在哪里截断，都能得到当时最好的图。",
      "Send the top bits of every wavelet coefficient first, then refine bit by bit: wherever the stream is cut, you get the best image so far.",
    ],
    problem: () => [
      `小波分解后，绝大多数系数接近 0，只有边缘和纹理处有少数大值。难点在于用很少的比特说清“哪些位置是大值”：逐个标记会把大部分比特花在说“这里是 0”上。另外，常用的 JPEG 之类编码器在编码时就定死了质量，想要更小的文件只能整个重新编码。`,
      `After a wavelet split, most coefficients are near 0 and only a few, at edges and textures, are large. The hard part is saying “where the large ones are” in very few bits: marking each position spends most of the bits saying “this one is zero”. Also, coders like baseline JPEG fix the quality at encoding time; to get a smaller file you must encode again from scratch.`,
    ],
    idea: () => [
      `小波把图拆成许多数：粗的数管一大片，细的数管一小块（见下面第一幅图）。EZW 用两个办法把它们写短。<b>第一，一片都小，就一句话带过。</b>平坦的地方，粗看平，细看通常也平，所以一个数小，它管的那块地方里更细的数（它的“后代”）多半也小。整片都小时，只写一个符号，叫“零树”。<b>第二，先说大概，再说细节。</b>先问谁的大小达到 32，再问 16、8……每一轮先找出新达到门槛的数（叫“显著”），再把到目前为止找到的数都猜得更准一点。这就是按${term("bit-plane", "位平面")}从高到低发送，得到的是${term("embedded-code")}：先到的比特总是最重要的，随时可以停。`,
      `A wavelet turns the picture into many numbers: a coarse one looks after a large area, a fine one after a small patch (see the first picture below). EZW writes them briefly in two ways. <b>First, when a whole area is small, say so once.</b> A place that looks flat from afar is usually flat up close, so when a number is small, the finer numbers inside its area (its “descendants”) are mostly small too. If all of them are, a single symbol covers them: a “zerotree”. <b>Second, say roughly first and exactly later.</b> Ask whose size reaches 32, then 16, then 8. Each pass first finds the numbers that newly reach the threshold (they become “significant”), then narrows down all those found so far. That is sending ${term("bit-plane", "bit-planes")} from the top down, and it gives an ${term("embedded-code")}: the bits that arrive first always matter most, and you can stop anywhere.`,
    ],
    example: ezwZoom,
    mount: mountEzwZoom,
    figure: () => {
      const s = 30, x0 = 20, y0 = 34;
      const inTree = (r, c) => (r === 1 && c === 1) || (r >= 2 && r <= 3 && c >= 2 && c <= 3) || (r >= 4 && c >= 4);
      const kind = (r, c, v) => Math.abs(v) >= 32 ? "fig-box-accent" : r === 1 && c === 0 ? "fig-box-warn" : inTree(r, c) ? "fig-box-blue" : "";
      let grid = "";
      ezwGrid.forEach((row, r) => row.forEach((v, c) => {
        grid += cell(x0 + c * s, y0 + r * s, s, s, kind(r, c, v)) +
          fig.text(x0 + c * s + s / 2, y0 + r * s + 19, String(v).replace("-", "−"), "fig-small fig-mono");
      }));
      // Subband borders (levels 3, 2, 1).
      const border = n => thickPath("M" + (x0 + n * s) + " " + y0 + " V" + (y0 + 2 * n * s) + " M" + x0 + " " + (y0 + n * s) + " H" + (x0 + 2 * n * s));
      const thick = border(1) + border(2) + border(4);
      const tx = 290, sw = (y, cls) => cell(tx, y - 11, 14, 14, cls);
      const line = (y, t, cls = "fig-small") => fig.text(tx + 22, y, t, cls, "start");
      return figSvg(640, 302,
        grid + thick +
        fig.text(x0 + 4 * s, y0 + 8 * s + 20, L("3 层小波系数（左上最粗）", "3-level wavelet coefficients (coarsest top-left)"), "fig-small fig-muted-text") +
        fig.text(tx, 40, L("第 1 轮：阈值 T = 32", "Pass 1: threshold T = 32"), "fig-strong", "start") +
        sw(70, "fig-box-accent") + line(70, L("大小达到 32（“显著”）：发送正负号", "size reaches 32 (“significant”): send its sign")) +
        sw(102, "fig-box-warn") + line(102, L("−31 不到 32，但它下面藏着 47：", "−31 is under 32, but hides 47 below:")) +
        line(118, L("自己先当作 0，继续往下看（“孤立零”）", "call it 0 for now, keep looking (“isolated zero”)"), "fig-small fig-muted-text") +
        sw(150, "fig-box-blue") + line(150, L("23 和它的 20 个后代都不到 32：", "23 and its 20 descendants are under 32:")) +
        line(166, L("一个“零树”符号顶 21 个数", "one “zerotree” symbol covers 21 numbers"), "fig-small fig-accent-text") +
        fig.text(tx, 210, L("之后：T = 16, 8, 4 …", "Then: T = 16, 8, 4, …"), "fig-strong", "start") +
        fig.text(tx, 232, L("每轮给显著系数再补一位精度；", "each pass adds one more bit to significant ones;"), "fig-small", "start") +
        fig.text(tx, 250, L("在任意处截断 → 当前最好的图", "cut the stream anywhere → best image so far"), "fig-small", "start"),
        L("零树编码示例", "Zerotree coding example"));
    },
    caption: [
      "还是上面那张表，现在做第一轮。粗线分出粗、中、细三层。蓝色是一棵完整的“零树”：HH 方向最粗层的 23，它在下一层的 4 个子系数和再下一层的 16 个孙系数，全部小于 32，第一轮只花一个符号。−31 不能这样省，因为它的后代里藏着一个 47。",
      "The same table as above, now in its first pass. Thick lines mark the coarse, middle and fine levels. Blue is one complete zerotree: the coarsest diagonal (HH) coefficient 23, its 4 children one level down, and its 16 grandchildren below that are all under 32, so the first pass spends just one symbol on them. −31 cannot be skipped this way because a 47 hides among its descendants.",
    ],
    how: [
      ["做多层小波变换，把阈值 T 设为不超过最大系数绝对值的 2 的幂（这里是 32）。", "Do a multilevel wavelet transform and set the threshold T to the largest power of 2 not above the biggest magnitude (here 32)."],
      ["从粗到细扫描尚未显著的系数，每个标成四种之一：正显著、负显著、零树根（整棵树都小）、孤立零（自己小但后代里有大的）。零树里的系数不再单独扫描。", "Scan the not-yet-significant coefficients from coarse to fine and label each as positive significant, negative significant, zerotree root (the whole tree is small), or isolated zero (small itself, but something below is large). Coefficients inside a zerotree are not scanned on their own."],
      ["对已经显著的系数各补一位，让它们的取值区间缩小一半。", "Add one more bit to every coefficient already found significant, halving the uncertainty about its value."],
      () => [`把 T 减半，重复以上两步，直到码率用完。EZW 用自适应${term("arithmetic-coding", "算术编码")}写出这些符号；SPIHT（1996）用更巧妙的集合划分来组织同样的测试，即使不用算术编码也比 EZW 更好。`, `Halve T and repeat both steps until the bit budget runs out. EZW writes the symbols with adaptive ${term("arithmetic-coding")}; SPIHT (1996) organizes the same tests with a cleverer set partitioning and beats EZW even without arithmetic coding.`],
    ],
    tradeoff: [
      "整幅图的系数互相牵连：解码必须从头按顺序进行，不能只解图像的一角，也很难并行；码流中间一个比特出错，后面的内容全都对不上。零树假设在纹理丰富的区域经常不成立，这时省不了多少。它原本针对浮点小波和有损压缩，要做到无损还需要整数变换配合。",
      "Everything in the image is tied together: decoding must run in order from the start, you cannot decode just one corner, and it is hard to parallelize; one wrong bit mid-stream throws off everything after it. The zerotree assumption often fails in heavily textured areas, where it saves little. It was designed for floating-point wavelets and lossy coding; lossless coding needs an integer transform as well.",
    ],
    legacy: [
      "“按位平面从高到低、码流可随处截断”的思想被 JPEG 2000 继承，但 JPEG 2000 把跨层的零树换成了各自独立编码的小码块，以换取随机访问和并行。SPIHT 长期是小波编码的性能标杆，也被用作两阶段近无损编码里的有损底图。",
      "The idea of “bit-planes from the top, a stream you can cut anywhere” passed to JPEG 2000, which however replaced cross-level zerotrees with small code blocks coded independently, to gain random access and parallelism. SPIHT long served as the benchmark for wavelet coding and was used as the lossy base layer in two-stage near-lossless coding.",
    ],
    modules: ["wavelet", "quantization", "arithmetic", "context"],
  });

  /* ---------------- Lifting / integer wavelets 1998 ---------------- */

  defineEntry("lifting", {
    short: ["整数小波 lifting", "Integer lifting"],
    parentNotes: {
      mallat: ["沿用 Mallat 的结构（拆成平均和细节，再对平均部分递归），但把其中的滤波计算改写成一串可以逐步撤销的小步骤。", "It keeps Mallat's structure (split into averages and details, then recurse on the averages) but rewrites the filtering as a chain of small steps, each of which can be undone."],
    },
    hook: [
      "把小波拆成“预测”和“更新”两个小步骤，每步都能原样撤销，于是整数进、整数出，还能一点不差地还原。",
      "Build a wavelet from small predict and update steps that can each be undone, so integers go in, integers come out, and the original returns exactly.",
    ],
    problem: () => [
      `经典小波用卷积滤波器计算，好用的滤波器（如 9/7）系数是无理数，输出全是小数。要${term("lossless")}就得存整数，可把小数取整后，逆变换就回不到原来的像素了。另外，滤波器组的逆变换要另外设计一组滤波器，计算也比必要的多。`,
      `Classical wavelets are computed with convolution filters, and the good ones (such as the 9/7) have irrational coefficients, so every output is a fraction. ${term("lossless", "Lossless")} coding needs integers, but once the fractions are rounded, the inverse transform no longer lands back on the original pixels. The inverse also needs its own matching filters, and the computation does more work than necessary.`,
    ],
    idea: () => [
      `Sweldens 提出的${term("lifting")}把变换拆成两种轮流进行的小步骤：<b>预测</b>：用偶数位置的样本猜奇数位置，只留下猜错的量 d；<b>更新</b>：用 d 修正偶数位置，让它变成平均值 s。关键在于<b>每一步只用“另一半”的数据去加或减“这一半”</b>，所以逆变换只要把同样的量减回去。Daubechies 和 Sweldens 证明，只要滤波器长度有限，任何小波都能这样分解。整数版的 Haar（S 变换）早就有了；Calderbank、Daubechies、Sweldens、Yeo（1998）在每一步里取整，把它推广到所有这类小波：解码器拿到的 d 是精确的，能算出完全相同的取整结果，于是${term("integer-lifting")}整数进、整数出，仍然精确可逆。`,
      `Sweldens's ${term("lifting")} breaks a transform into two kinds of small, alternating steps. <b>Predict</b>: guess each odd-position sample from the even ones and keep only the miss, d. <b>Update</b>: use d to correct the even samples into averages, s. The key is that <b>each step only adds to or subtracts from one half something computed from the other half</b>, so the inverse just subtracts the same thing back. Daubechies and Sweldens showed that every wavelet with finite filters can be factored this way. An integer version of Haar (the S-transform) had long been known; Calderbank, Daubechies, Sweldens, and Yeo (1998) rounded inside each step and so extended it to all these wavelets. The decoder has d exactly, so it computes the very same rounded value, and ${term("integer-lifting")} maps integers to integers while staying exactly invertible.`,
    ],
    figure: () => {
      const yT = 70, yB = 170;
      const node = (x, y, sign) => fig.circle(x, y, 13) + fig.text(x, y + 5, sign, "fig-strong");
      const val = (x, y, v, cls = "") => fig.box(x, y - 15, 50, 30, v, cls);
      return figSvg(600, 236,
        fig.text(150, 20, L("正变换：先预测，再更新", "Forward: predict, then update"), "fig-strong") +
        fig.text(450, 20, L("逆变换：同样两步，倒着做", "Inverse: same steps, backwards"), "fig-strong") +
        // lanes
        fig.line(70, yT, 520, yT) + fig.line(70, yB, 520, yB) +
        // forward predict: d = odd − even
        fig.line(110, yT, 110, 100) + fig.box(90, 100, 40, 26, "P") + fig.arrow(110, 126, 110, 156) + node(110, yB, "−") +
        // forward update: s = even + floor(d/2)
        fig.line(180, yB, 180, 140) + fig.box(160, 114, 40, 26, "U") + fig.arrow(180, 114, 180, 84) + node(180, yT, "+") +
        // inverse update: even = s − floor(d/2)
        fig.line(380, yB, 380, 140) + fig.box(360, 114, 40, 26, "U") + fig.arrow(380, 114, 380, 84) + node(380, yT, "−") +
        // inverse predict: odd = d + even
        fig.line(450, yT, 450, 100) + fig.box(430, 100, 40, 26, "P") + fig.arrow(450, 126, 450, 156) + node(450, yB, "+") +
        // values
        val(20, yT, "101") + val(20, yB, "104") +
        fig.text(45, 48, L("偶数位", "even"), "fig-small fig-muted-text") + fig.text(45, 146, L("奇数位", "odd"), "fig-small fig-muted-text") +
        val(270, yT, "102", "fig-box-dark") + val(270, yB, "3", "fig-box-dark") +
        fig.text(295, 124, L("存下 s, d", "stored: s, d"), "fig-small fig-muted-text") +
        val(530, yT, "101", "fig-box-accent") + val(530, yB, "104", "fig-box-accent") +
        fig.text(555, 204, L("精确还原", "exact"), "fig-small fig-accent-text") +
        // arithmetic
        fig.text(175, 48, "s = 101 + ⌊3/2⌋ = 102", "fig-small fig-mono") +
        fig.text(110, 204, "d = 104 − 101 = 3", "fig-small fig-mono") +
        fig.text(390, 48, "102 − ⌊3/2⌋ = 101", "fig-small fig-mono") +
        fig.text(450, 204, "3 + 101 = 104", "fig-small fig-mono") +
        fig.text(300, 228, L("P = 用偶数位猜奇数位（这里直接照抄）；U = 加上 d 的一半（向下取整）", "P = guess odd from even (here: copy it); U = add half of d, rounded down"), "fig-small fig-muted-text"),
        L("一对样本的整数 lifting", "Integer lifting on one pair of samples"));
    },
    caption: [
      "一对相邻像素 (101, 104) 变成平均 102 和差 3，全是整数。取整丢掉的半个单位并没有真正丢失：解码器先用同一个 d 算出同一个 ⌊3/2⌋ = 1，减回去得到 101，再加回 d 得到 104。这里的 P 和 U 是最简单的 Haar；JPEG 2000 的 5/3 小波只是 P 改用左右两个偶数邻居的平均，U 也看左右两个差。 <a class=\"text-link\" href=\"#learn/wavelet/filters\">动手比较 Haar、5/3 和 9/7 →</a>",
      "A pair of neighboring pixels (101, 104) becomes an average 102 and a difference 3, all integers. The half unit dropped by rounding is not really lost: the decoder uses the same d to compute the same ⌊3/2⌋ = 1, subtracts it to get 101, then adds d back to get 104. These P and U are the simplest, Haar; JPEG 2000's 5/3 wavelet only changes P to the mean of the two neighboring even samples and lets U look at the two neighboring differences. <a class=\"text-link\" href=\"#learn/wavelet/filters\">Compare Haar, the 5/3 and the 9/7 hands-on →</a>",
    ],
    how: [
      ["把一行样本按位置分成偶数位和奇数位两半。", "Split a row of samples into the even positions and the odd positions."],
      () => [`预测：用附近的偶数位样本猜每个奇数位样本，存下差 d（${term("residual", "残差")}）。平滑区域里 d 接近 0。`, `Predict: guess each odd sample from nearby even samples and store the difference d (a ${term("residual")}). In smooth areas d is close to 0.`],
      ["更新：给每个偶数位加上由附近 d 算出、并取整的修正量，使它成为局部平均 s，作为下一层的“缩略图”。", "Update: add to each even sample a rounded correction computed from nearby d values, making it a local average s, the “thumbnail” for the next level."],
      ["对 s 重复，得到多层小波；二维图像则先对行、再对列做。", "Repeat on s for more levels; for a 2-D image, do the rows and then the columns."],
      ["逆变换把步骤倒过来做，加变减、减变加，用同样的取整规则。", "The inverse runs the steps in reverse order, turning additions into subtractions and vice versa, with the same rounding rule."],
    ],
    tradeoff: [
      "每一步的取整让整数小波只是原来浮点小波的近似，用于有损压缩时效果略差；可逆的 5/3 在有损压缩上也不如不可逆的 9/7。为了保持整数，lifting 末尾那一步“乘一个常数做归一化”通常被省掉（也可以换成三个额外的 lifting 步骤），这样各子带的增益就不同，同样大小的误差在不同子带里对画面的影响也不同，码率分配需要另外加权。每做一层，系数的取值范围还会变大一点，需要多留几位来存。",
      "Rounding in every step makes an integer wavelet only an approximation of its floating-point original, so it is slightly worse for lossy coding; the reversible 5/3 is also less efficient for lossy coding than the irreversible 9/7. To stay integer, the final step that scales each half by a constant is usually dropped (three extra lifting steps can replace it), which leaves the subbands with different gains: an error of the same size matters differently in different subbands, and bit allocation needs extra weighting. Each level also widens the range of values a little, so a few extra bits are needed to store them.",
    ],
    legacy: [
      "JPEG 2000 的无损路径（可逆 5/3）直接建立在整数 lifting 上，9/7 通常也用 lifting 实现。同样的“拆成可撤销的小步骤”被用来做整数版的 DCT（binDCT，以及 JPEG XR 的变换）。学习型压缩中，iWave 把 lifting 的预测和更新换成神经网络，整数离散流（IDF）里的耦合层本质上也是“一半修改另一半、取整后仍可逆”。",
      "JPEG 2000's lossless path (the reversible 5/3) is built directly on integer lifting, and the 9/7 is usually implemented with lifting too. The same “small steps that can be undone” trick gave integer versions of the DCT (binDCT and JPEG XR's transform). In learned compression, iWave replaces the predict and update steps with neural networks, and the coupling layers of Integer Discrete Flows are essentially “one half changes the other, rounded, still invertible”.",
    ],
    modules: ["wavelet", "prediction"],
  });

  /* ---------------- JPEG 2000 / EBCOT 2000 ---------------- */

  defineEntry("jpeg-2000", {
    short: ["JPEG 2000", "JPEG 2000"],
    parentNotes: {
      lifting: ["无损路径用可逆的整数 5/3 小波，靠的就是整数 lifting；有损路径的 9/7 一般也用 lifting 实现。", "Its lossless path uses the reversible integer 5/3 wavelet, which rests on integer lifting; the 9/7 of the lossy path is usually implemented with lifting too."],
      ezw: ["继承了“按位平面从高到低、码流可以截断”的思想，但不再用跨层零树，改为每个小码块独立编码。", "It inherited “bit-planes from the top, a stream that can be cut”, but dropped cross-level zerotrees in favor of small code blocks coded independently."],
      arithmetic: ["每个比特都用 MQ 编码器写出：一种按上下文自适应的二进制算术编码器，是 JBIG 和 JPEG 算术编码选项里 QM 编码器的近亲。", "Every bit is written with the MQ coder, a context-adaptive binary arithmetic coder and a close relative of the QM coder in JBIG and JPEG's arithmetic option."],
      jpeg: ["由同一个委员会作为 JPEG 的后继设计，针对 JPEG 的 8×8 方块效应和有损、无损两套方法互不相干的问题；它的 MQ 编码器也源自 JPEG 算术编码选项里的 QM 编码器。", "Designed by the same committee as JPEG's successor, to fix its 8×8 blocking and its unrelated lossy and lossless modes; its MQ coder descends from the QM coder in JPEG's arithmetic option."],
    },
    hook: [
      "一个文件，多种用法：截取前面一段就是预览或低码率版本，读完全部就是无损原图。",
      "One file, many uses: a leading slice gives a preview or a low-rate version, and reading all of it gives the exact original.",
    ],
    problem: () => [
      `JPEG 在低码率下会出现明显的 8×8 方块；它的无损模式和有损模式是两套互不相干的方法；实际使用中，想要不同质量或分辨率的版本，就得分别编码、分别保存。EZW 和 SPIHT 证明了小波加${term("embedded-code")}可以做得更好，但它们要求从头顺序解码，不能只取图像的一部分，也难以并行。`,
      `JPEG shows clear 8×8 blocks at low rates; its lossless and lossy modes are two unrelated methods; and in practice every quality or resolution you need is encoded and stored separately. EZW and SPIHT showed that wavelets with an ${term("embedded-code")} can do better, but they decode strictly from the start, cannot pull out just part of the image, and are hard to parallelize.`,
    ],
    idea: () => [
      `核心是 Taubman 的 EBCOT（带优化截断的嵌入式块编码）：<b>把每个${term("subband")}切成小码块（常用 64×64），每块独立地按${term("bit-plane")}编成一条可截断的码流；编码完再为每块挑选截断点，把各块的片段按“每个比特买到多少画质”拼成若干质量层。</b>好比把一本书的每一章都写成“先摘要、再细节”，然后装订出“精简版”“标准版”“完整版”三种厚度，每一版都从各章里挑最值得读的部分。`,
      `The core is Taubman's EBCOT (Embedded Block Coding with Optimized Truncation): <b>cut each ${term("subband")} into small code blocks (commonly 64×64), code each block independently, ${term("bit-plane")} by bit-plane, into its own truncatable stream; after coding, choose cut points for every block and assemble the pieces into quality layers by how much picture quality each bit buys.</b> It is like writing every chapter of a book as “summary first, then details”, then binding a short, a standard, and a full edition, each taking the most worthwhile parts of every chapter.`,
    ],
    figure: () => {
      const x0 = 20, y0 = 40, b = 48;
      // 4×4 grid of code blocks over a two-level split; dashed lines inside level-1 subbands.
      let grid = cell(x0, y0, 4 * b, 4 * b) +
        cell(x0, y0, b, b, "fig-box-dark") + cell(x0 + 3 * b, y0, b, b, "fig-box-accent") + cell(x0 + 3 * b, y0 + 3 * b, b, b, "fig-box-blue");
      grid += fig.line(x0 + 3 * b, y0, x0 + 3 * b, y0 + 2 * b, "fig-dash") + fig.line(x0 + 2 * b, y0 + b, x0 + 4 * b, y0 + b, "fig-dash") +
        fig.line(x0 + b, y0 + 2 * b, x0 + b, y0 + 4 * b, "fig-dash") + fig.line(x0, y0 + 3 * b, x0 + 2 * b, y0 + 3 * b, "fig-dash") +
        fig.line(x0 + 3 * b, y0 + 2 * b, x0 + 3 * b, y0 + 4 * b, "fig-dash") + fig.line(x0 + 2 * b, y0 + 3 * b, x0 + 4 * b, y0 + 3 * b, "fig-dash");
      const solid = thickPath("M" + (x0 + 2 * b) + " " + y0 + " V" + (y0 + 4 * b) + " M" + x0 + " " + (y0 + 2 * b) + " H" + (x0 + 4 * b) +
        " M" + (x0 + b) + " " + y0 + " V" + (y0 + 2 * b) + " M" + x0 + " " + (y0 + b) + " H" + (x0 + 2 * b));
      const tag = (i, j, t, cls = "fig-small fig-mono fig-muted-text") => fig.text(x0 + i * b + b / 2, y0 + j * b + b / 2 + 4, t, cls);
      const labels = tag(0, 0, "A·LL2", "fig-small fig-strong fig-light-text") + tag(1, 0, "HL2") + tag(0, 1, "LH2") + tag(1, 1, "HH2") +
        tag(2, 0, "HL1") + tag(3, 0, "B", "fig-strong") + tag(0, 2, "LH1") + tag(2, 2, "HH1") + tag(3, 3, "C", "fig-strong");
      // Each block's stream: [layer1, layer2, layer3, rest] widths.
      const streams = [["A", [150, 70, 60, 40]], ["B", [40, 60, 70, 90]], ["C", [0, 20, 50, 120]]];
      const colors = ["fig-box-dark", "fig-box-accent", "fig-box-blue", "fig-box-muted"];
      let bars = "";
      streams.forEach(([name, widths], k) => {
        const y = 66 + k * 50;
        bars += fig.text(262, y + 18, name, "fig-strong");
        let x = 280;
        widths.forEach((w, i) => { if (w) bars += cell(x, y, w, 26, colors[i]); x += w; });
      });
      const key = (x, y, cls, t) => cell(x, y - 11, 14, 14, cls) + fig.text(x + 20, y, t, "fig-small", "start");
      return figSvg(620, 280,
        grid + solid + labels +
        fig.text(x0 + 2 * b, y0 + 4 * b + 20, L("两层小波，切成码块", "Two wavelet levels, cut into code blocks"), "fig-small fig-muted-text") +
        fig.text(280, 50, L("每个码块的码流：高位平面在左 →", "Each block's stream: top bit-planes on the left →"), "fig-small fig-muted-text", "start") +
        bars +
        key(262, 236, "fig-box-dark", L("第 1 层：预览", "Layer 1: preview")) + key(430, 236, "fig-box-accent", L("+ 第 2 层", "+ Layer 2")) +
        key(262, 262, "fig-box-blue", L("+ 第 3 层", "+ Layer 3")) + key(430, 262, "fig-box-muted", L("其余：直到无损", "the rest: up to lossless")),
        L("JPEG 2000 的码块与质量层", "JPEG 2000 code blocks and quality layers"));
    },
    caption: [
      "每个码块各有一条码流，左边是最重要的高位。质量层不是在同一位置一刀切：缩略图块 A 在第 1 层就给了很多比特，细节块 C 在第 1 层一个比特也没有；细节块的系数大多接近 0，整条码流也更短。只读第 1 层得到预览，读得越多越清晰，读完全部（用 5/3 小波时）就是无损原图。",
      "Each code block has its own stream, with the most important top bits on the left. Quality layers do not cut every block at the same place: the thumbnail block A gets many bits already in layer 1, while the fine-detail block C gets none; detail blocks, whose coefficients are mostly near 0, also have shorter streams overall. Reading layer 1 alone gives a preview, reading more sharpens it, and reading everything (with the 5/3 wavelet) gives the exact original.",
    ],
    how: [
      ["（可选）把图像切成大的图块，并把 RGB 转成亮度加两个色差分量；无损时用可逆的整数版本。", "(Optional) cut the image into large tiles and convert RGB to brightness plus two color-difference channels, using a reversible integer version for lossless coding."],
      () => [`做多层小波变换：无损用整数 5/3，有损用 9/7 并对系数做带${term("dead-zone", "死区")}的${term("quantization", "量化")}。<a class="text-link" href="#learn/wavelet/filters">为什么两种都要 →</a>`, `Apply a multilevel wavelet transform: the integer 5/3 for lossless, or the 9/7 followed by ${term("quantization")} with a ${term("dead-zone")} for lossy. <a class="text-link" href="#learn/wavelet/filters">Why it needs both →</a>`],
      () => [`把每个子带切成码块，每块从最高位平面开始，每个位平面分三遍扫描，每个比特都根据邻居是否已显著选一个${term("context-model", "上下文")}，交给 MQ 算术编码器。`, `Cut each subband into code blocks. Each block is coded from its top bit-plane down, in three scans per bit-plane; every bit gets a ${term("context-model", "context")} based on whether its neighbors are already significant and goes to the MQ arithmetic coder.`],
      () => [`编码完成后，记录每块在每个截断点的码长和误差，按${term("rate-distortion", "率失真")}最优为每块选截断点，组装成若干质量层。`, `After coding, record each block's length and error at every possible cut, choose the cuts that are optimal for ${term("rate-distortion")}, and assemble several quality layers.`],
      ["把各块的片段装进码流，可以按质量、分辨率、位置或颜色分量排列顺序；解码器只读需要的部分。", "Pack the pieces into the stream ordered by quality, resolution, position, or color component; a decoder reads only what it needs."],
    ],
    tradeoff: [
      "逐个比特做上下文建模和算术编码，编解码比 JPEG 慢得多，实现也复杂得多。在有损方面它在低码率下明显好于 JPEG，码率越高优势越小：2001 年的一篇综述里，同等画质的文件在每像素 0.25 比特时平均小 53%，1 比特时只小 11%。失真也从方块变成了模糊和边缘振铃。同一篇综述里，它的无损压缩率在自然图像上与 JPEG-LS 相当，在图文混排的图上不如 JPEG-LS，复杂度却高得多。因为复杂、生态支持弱，它在网页和相机上从未取代 JPEG。",
      "Context modeling and arithmetic coding of every single bit make it far slower than JPEG and much harder to implement. For lossy coding it clearly beats JPEG at low rates, and the gain shrinks as the rate rises: a 2001 survey reports files 53% smaller on average at 0.25 bits per pixel but only 11% smaller at 1 bit per pixel. The artifacts turn from blocks into blur and ringing near edges. In the same survey its lossless ratios match JPEG-LS on natural images and fall behind on an image mixing text and pictures, with much higher complexity. Because of its complexity and thin ecosystem support, it never replaced JPEG on the web or in cameras.",
    ],
    legacy: [
      "JPEG 2000 在需要“一份文件多种用途”的领域扎下根来：数字影院的发行格式、医学影像（DICOM）、档案馆与图书馆的数字化、遥感影像，以及可按需取出局部和缩略图的大图服务。它也是后来近无损编码和学习型小波编码（如 iWave）最常比较的基准。",
      "JPEG 2000 took root where “one file, many uses” matters: digital cinema distribution, medical imaging (DICOM), archive and library digitization, remote sensing, and servers for huge images that send just a region or a thumbnail on demand. It is also the standard baseline that later near-lossless and learned wavelet coders such as iWave compare against.",
    ],
    modules: ["wavelet", "quantization", "arithmetic", "context", "pipeline"],
  });
})();
