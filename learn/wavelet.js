"use strict";

defineTerms({
  wavelet: {
    zh: ["小波变换", "反复把信号拆成“粗略的平均”和“局部的细节”的变换。和 DCT 不同，小波细节同时带有位置和尺度信息。"],
    en: ["Wavelet transform", "A transform that repeatedly splits a signal into a coarse average and local details. Unlike the DCT, each wavelet detail carries both position and scale."],
  },
  subband: {
    zh: ["子带", "变换结果中属于同一尺度、同一类型的一组系数，例如“第 1 层细节”。二维小波每层产生 LL、HL、LH、HH 四个子带（L = 平均，H = 细节；第一个字母指水平方向，第二个指垂直方向）。"],
    en: ["Subband", "A group of transform coefficients of the same scale and type, such as \"level-1 details\". A 2-D wavelet produces four subbands per level: LL, HL, LH, HH (L = average, H = detail; the first letter is the horizontal direction, the second the vertical)."],
  },
  multiresolution: {
    zh: ["多分辨率", "同时用多个分辨率描述图像：最粗的缩略图加上一层层越来越细的细节。只解前几层就能得到预览。"],
    en: ["Multiresolution", "Describing an image at several resolutions at once: a coarsest thumbnail plus layers of ever finer detail. Decoding only the first layers gives a preview."],
  },
  lifting: {
    zh: ["Lifting 提升结构", "把变换拆成交替的“预测”和“更新”步骤，每步只用一半数据去修改另一半，所以每一步都能原样撤销。", "lifting"],
    en: ["Lifting", "Building a transform from alternating predict and update steps. Each step changes one half of the data using only the other half, so each step can be undone exactly.", "lifting"],
  },
  "integer-lifting": {
    zh: ["整数 lifting", "在 lifting 的每一步中取整（如 floor），使整数输入映射到整数输出且仍能精确逆转。JPEG 2000 无损模式的 5/3 小波就是这样实现的。"],
    en: ["Integer lifting", "Lifting with rounding (such as floor) inside each step, so integers map to integers and the map can still be inverted exactly. JPEG 2000's lossless 5/3 wavelet works this way."],
  },
});

(() => {
  const floorHalf = v => Math.floor(v / 2);
  // A number as it appears after a + or − sign: negatives in parentheses.
  const signed = v => v < 0 ? "(−" + -v + ")" : String(v);
  const minus = v => v < 0 ? "−" + -v : String(v);
  // The first pair whose d is negative and odd, where floor(d/2) surprises people.
  const negativeOdd = d => d.findIndex(v => v < 0 && v % 2 !== 0);

  // One level of integer Haar lifting on the first n entries.
  function forwardLevel(x, n) {
    const even = [], odd = [];
    for (let i = 0; i < n; i += 2) { even.push(x[i]); odd.push(x[i + 1]); }
    const d = odd.map((o, i) => o - even[i]);
    const s = even.map((e, i) => e + floorHalf(d[i]));
    return { even, odd, d, s, out: [...s, ...d, ...x.slice(n)] };
  }

  function inverseLevel(c, n) {
    const s = c.slice(0, n / 2), d = c.slice(n / 2, n);
    const even = s.map((v, i) => v - floorHalf(d[i]));
    const odd = d.map((v, i) => v + even[i]);
    const inter = [];
    even.forEach((e, i) => inter.push(e, odd[i]));
    return { s, d, even, odd, out: [...inter, ...c.slice(n)] };
  }

  function forward(x) {
    let c = [...x];
    for (let n = c.length; n > 1; n /= 2) c = forwardLevel(c, n).out;
    return c;
  }

  function inverse(c) {
    let x = [...c];
    for (let n = 2; n <= x.length; n *= 2) x = inverseLevel(x, n).out;
    return x;
  }

  // Label each coefficient position: s_L, d_L … d_1.
  function coefLabels(length) {
    const labels = [];
    const levels = Math.log2(length);
    labels.push("s" + levels);
    for (let level = levels; level >= 1; level--) {
      const count = length >> level;
      for (let i = 0; i < count; i++) labels.push("d" + level);
    }
    return labels;
  }

  const stepRow = [52, 55, 61, 66, 70, 61, 64, 73];
  const playRow = [52, 55, 61, 66, 70, 61, 64, 73, 120, 124, 127, 125, 126, 128, 131, 130];

  // Pyramid figure for the intuition section.
  function pyramid() {
    let c = [...stepRow];
    let rows = cells(c, { title: L("原始 8 个样本", "The 8 original samples"), shade: grayShade });
    const names = [L("第 1 层", "Level 1"), L("第 2 层", "Level 2"), L("第 3 层", "Level 3")];
    let level = 0;
    for (let n = 8; n > 1; n /= 2) {
      c = forwardLevel(c, n).out;
      const classes = c.map((_, i) => i < n / 2 ? "ref" : i < n ? "zero" : "dim");
      rows += cells(c, {
        title: names[level++] + L("：", ": ") + n / 2 + L(" 个平均（蓝框）+ ", n / 2 === 1 ? " average (blue outline) + " : " averages (blue outline) + ") +
          n / 2 + L(" 个细节（浅绿）", n / 2 === 1 ? " detail (light green)" : " details (light green)"),
        classes,
      });
    }
    return '<figure class="diagram">' + rows + "<figcaption>" + L(
      "每一层只拆上一层的“平均”部分（蓝框）。细节（浅绿）一旦算出就留在原处（淡色表示这一层没动它们）。最后剩 1 个总平均和 7 个细节。注意细节都比原始值小得多。",
      "Each level splits only the averages from the level before (blue outline). Details (light green) stay where they are once computed (faded = not touched at this level). In the end there is 1 overall average and 7 details. Notice how much smaller the details are than the original values.") + "</figcaption></figure>";
  }

  // All the states of the step-through walk.
  function walkSteps() {
    const steps = [];
    const original = [...stepRow];
    steps.push({
      lines: [0, 1],
      rows: cells(original, { title: "x", shade: grayShade }),
      explain: L("起点：8 个整数亮度值，n = 8。目标是把它们变成 1 个平均 + 7 个小细节，再原样变回来。",
        "Start: 8 integer brightness values, n = 8. The goal is to turn them into 1 average + 7 small details, then get them back exactly."),
    });
    let c = [...original];
    let level = 1;
    for (let n = 8; n > 1; n /= 2, level++) {
      const r = forwardLevel(c, n);
      const tail = c.slice(n);
      const tailRow = tail.length ? cells(tail, { title: L("之前算好的细节（不动）", "Details from earlier levels (untouched)"), classes: tail.map(() => "dim") }) : "";
      steps.push({
        lines: [2, 3],
        rows: cells(r.even, { title: "even", classes: r.even.map(() => "ref") }) + cells(r.odd, { title: "odd" }) + tailRow,
        explain: L("第 " + level + " 层：把前 " + n + " 个数分成两行：偶数位（第 0、2、4… 个）和奇数位（第 1、3、5… 个）。上下对齐的两个数就是一对邻居，比如 (" + r.even[0] + ", " + r.odd[0] + ")。",
          "Level " + level + ": deal the first " + n + " values into two rows: even positions (0, 2, 4, …) and odd positions (1, 3, 5, …). Each column is one pair of neighbors, e.g. (" + r.even[0] + ", " + r.odd[0] + ")."),
      });
      steps.push({
        lines: [4],
        rows: cells(r.even, { title: "even", classes: r.even.map(() => "ref") }) + cells(r.odd, { title: "odd" }) +
          cells(r.d, { title: "d = odd − even", classes: r.d.map(() => "zero"), labels: r.d.map((_, i) => r.odd[i] + "−" + r.even[i]) }),
        explain: L("预测：猜每个奇数位等于它左边的偶数位，只保存猜错了多少：d = " + r.odd[0] + " − " + r.even[0] + " = " + r.d[0] + "。邻居相似，所以 d 通常很小。",
          "Predict: guess that each odd value equals its even neighbor, and store only the miss: d = " + r.odd[0] + " − " + r.even[0] + " = " + r.d[0] + ". Neighbors are similar, so d is usually small."),
      });
      steps.push({
        lines: [5],
        rows: cells(r.even, { title: "even", classes: r.even.map(() => "ref") }) +
          cells(r.d, { title: "d", classes: r.d.map(() => "zero") }) +
          cells(r.s, { title: "s = even + floor(d/2)", classes: r.s.map(() => "hit"), labels: r.s.map((_, i) => r.even[i] + " + " + signed(floorHalf(r.d[i]))) }),
        explain: L("更新：把偶数位改成这一对的平均（向下取整）：" + r.even[0] + " + floor(" + r.d[0] + "/2) = " + r.s[0] + "，真平均是 " + (r.even[0] + r.odd[0]) / 2 + "。s 就是信号缩小一半的模糊版本；有了 s 和 d，原来的一对就可以算回来。",
          "Update: turn each even value into the pair's average, rounded down: " + r.even[0] + " + floor(" + r.d[0] + "/2) = " + r.s[0] + " (the true average is " + (r.even[0] + r.odd[0]) / 2 + "). The s values are a half-size, blurrier copy of the signal; from s and d the original pair can be recovered.") +
          (k => k < 0 ? "" : L(
            "注意 floor 永远向下取整，负数也一样：floor(" + minus(r.d[k]) + "/2) = floor(" + minus(r.d[k] / 2) + ") = " + minus(floorHalf(r.d[k])) + "，所以 s = " + r.even[k] + " + " + signed(floorHalf(r.d[k])) + " = " + r.s[k] + "（真平均 " + (r.even[k] + r.odd[k]) / 2 + "）。",
            " Note that floor always rounds down, even for negatives: floor(" + minus(r.d[k]) + "/2) = floor(" + minus(r.d[k] / 2) + ") = " + minus(floorHalf(r.d[k])) + ", so s = " + r.even[k] + " + " + signed(floorHalf(r.d[k])) + " = " + r.s[k] + " (true average " + (r.even[k] + r.odd[k]) / 2 + ")."))(negativeOdd(r.d)),
      });
      c = r.out;
      steps.push({
        lines: [6, 7],
        rows: cells(c, { title: L("第 " + level + " 层之后", "After level " + level), classes: c.map((_, i) => i < n / 2 ? "ref" : i < n ? "zero" : "dim") }),
        explain: n > 2
          ? L("打包：" + n / 2 + " 个平均放前面（蓝框），" + n / 2 + " 个细节放后面（浅绿）。下一层只对这 " + n / 2 + " 个平均重复同样的操作，细节不再动。",
            "Pack: the " + n / 2 + " averages go first (blue), the " + n / 2 + " details after (green). The next level repeats the same thing on just these " + n / 2 + " averages; the details stay put.")
          : L("只剩 1 个平均，循环结束。", "Only one average is left, so the loop ends."),
      });
    }
    const labels = coefLabels(8);
    steps.push({
      lines: [8],
      rows: cells(c, { title: L("小波系数", "Wavelet coefficients"), labels, classes: c.map((_, i) => i === 0 ? "ref" : "zero") }),
      explain: L("结果：1 个总平均 s3 和 7 个细节。细节都是小整数，下一步的" + term("entropy-coding") + "（把数字变成比特的那一步）只需很少的比特就能存下。注意没有任何小数。",
        "Result: one overall average s3 and seven details. The details are small integers, which the next stage, " + term("entropy-coding") + " (turning numbers into bits), can store in very few bits. Note that no fractions appear anywhere."),
    });
    for (let n = 2; n <= 8; n *= 2) {
      const r = inverseLevel(c, n);
      const invLevel = Math.log2(16 / n);
      steps.push({
        lines: [12, 13, 14],
        rows: cells(r.s, { title: "s", classes: r.s.map(() => "ref") }) + cells(r.d, { title: "d", classes: r.d.map(() => "zero") }) +
          cells(r.even, { title: "even = s − floor(d/2)", classes: r.even.map(() => "hit"), labels: r.even.map((_, i) => r.s[i] + " − " + signed(floorHalf(r.d[i]))) }),
        explain: L("逆变换，第 " + invLevel + " 层（" + (invLevel === 3 ? "最粗的一层，" : "") + n + " 个数）" + "：撤销更新，even = s − floor(d/2)，如 " + r.s[0] + " − " + signed(floorHalf(r.d[0])) + " = " + r.even[0] + "。解码器手里有精确的 d，能算出和编码器完全相同的 floor(d/2)，减掉它就回到了原来的偶数位。",
          "Inverse, level " + invLevel + " (" + (invLevel === 3 ? "the coarsest, " : "") + n + " values): undo the update, even = s − floor(d/2), e.g. " + r.s[0] + " − " + signed(floorHalf(r.d[0])) + " = " + r.even[0] + ". The decoder has d exactly, so it computes the very same floor(d/2) the encoder added and subtracts it, recovering the even values.") +
          (k => k < 0 ? "" : L(
            "负数也一样：floor(" + minus(r.d[k]) + "/2) = " + minus(floorHalf(r.d[k])) + "，所以 " + r.s[k] + " − " + signed(floorHalf(r.d[k])) + " = " + r.even[k] + "。",
            " Same for negatives: floor(" + minus(r.d[k]) + "/2) = " + minus(floorHalf(r.d[k])) + ", so " + r.s[k] + " − " + signed(floorHalf(r.d[k])) + " = " + r.even[k] + "."))(negativeOdd(r.d)),
      });
      c = r.out;
      steps.push({
        lines: [15, 16, 17],
        rows: cells(r.even, { title: "even", classes: r.even.map(() => "ref") }) +
          cells(r.odd, { title: "odd = d + even", classes: r.odd.map(() => "hit") }) +
          cells(c, { title: L("交错放回", "Interleaved back") }),
        explain: L("再撤销预测：odd = d + even，如 " + r.d[0] + " + " + r.even[0] + " = " + r.odd[0] + "。把偶数位和奇数位交错放回，就得到这一层之前的 " + n + " 个数。",
          "Then undo the prediction: odd = d + even, e.g. " + r.d[0] + " + " + r.even[0] + " = " + r.odd[0] + ". Interleave the evens and odds back and the " + n + " values from before this level are restored."),
      });
    }
    steps.push({
      lines: [18],
      rows: cells(c, { title: L("重建", "Reconstruction"), shade: grayShade }) +
        cells(c.map((v, i) => v - original[i]), { title: L("重建 − 原始", "Reconstruction − original"), classes: c.map(() => "zero") }),
      explain: L("每个样本都完全相同：尽管每步都取整了，整数 lifting 依然是精确可逆的。这就是无损 JPEG 2000 能使用小波的原因。",
        "Every sample matches exactly: even with rounding in every step, integer lifting is perfectly reversible. This is why lossless JPEG 2000 can use wavelets."),
    });
    return steps;
  }

  // W follows the space available, so the 11px labels stay readable on phones.
  function levelPlot(original, recon, W = 600) {
    const H = 200, left = 34, right = 10, top = 10, bottom = 22;
    const n = original.length;
    const px = t => left + (t + 0.5) * (W - left - right) / n;
    const py = v => top + (255 - v) / 255 * (H - top - bottom);
    let svg = "";
    for (const v of [0, 64, 128, 192, 255]) {
      svg += '<line class="grid" x1="' + left + '" x2="' + (W - right) + '" y1="' + py(v) + '" y2="' + py(v) + '"/>' +
        '<text class="muted" x="' + (left - 6) + '" y="' + (py(v) + 4) + '" text-anchor="end">' + v + "</text>";
    }
    const half = (W - left - right) / n / 2;
    let path = "";
    recon.forEach((v, i) => {
      path += (i ? "L" : "M") + (px(i) - half).toFixed(1) + " " + py(v).toFixed(1) + "L" + (px(i) + half).toFixed(1) + " " + py(v).toFixed(1);
    });
    svg += '<path class="curve" d="' + path + '"/>' +
      '<text class="muted" x="' + left + '" y="' + (H - 6) + '">' + L("← 样本位置（共 " + n + " 个）→", "← sample position (" + n + " samples) →") + "</text>" +
      '<text class="muted" x="' + (left + 4) + '" y="' + (top + 12) + '">' + L("亮度", "brightness") + "</text>";
    original.forEach((v, i) => { svg += '<circle cx="' + px(i).toFixed(1) + '" cy="' + py(v).toFixed(1) + '" r="4.5" fill="#17282d" stroke="#fcfdfb" stroke-width="1.5"/>'; });
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + L("原始样本与重建", "Original samples and reconstruction") + '" style="max-width:none">' + svg + "</svg>";
  }

  // Three wavelets on one row, each a list of lifting steps [first index, what to add from the two neighbors].
  // Odd samples end up as details, even samples as averages. `scale` gives all three the same gains, so
  // their details can be compared (JPEG 2000's convention for the 9/7).
  const WAVELETS = {
    haar: { scale: 1, steps: [[1, a => -a], [0, (a, b) => Math.floor(b / 2)]] },
    w53: { scale: 1, steps: [[1, (a, b) => -Math.floor((a + b) / 2)], [0, (a, b) => Math.floor((a + b + 2) / 4)]] },
    w97: { scale: 1.230174105, steps: [-1.586134342, -0.05298011854, 0.8829110762, 0.4435068522].map((c, i) => [1 - i % 2, (a, b) => c * (a + b)]) },
  };
  function liftRow(row, steps, sign) {
    const x = [...row], at = i => x[i < 0 ? -i : i >= x.length ? 2 * x.length - 2 - i : i]; // mirror at the edges
    for (const [first, amount] of sign > 0 ? steps : [...steps].reverse()) {
      for (let i = first; i < x.length; i += 2) x[i] += sign * amount(at(i - 1), at(i + 1));
    }
    return x;
  }
  // Transform, round (averages to whole numbers, details to multiples of `step`), and go back.
  function compareWavelet(row, { scale, steps }, step) {
    const c = liftRow(row, steps, 1).map((v, i) => i % 2 ? v * scale : v / scale);
    const stored = c.map((v, i) => i % 2 ? Math.sign(v) * Math.round(Math.abs(v) / step) * step : Math.round(v));
    const back = liftRow(stored.map((v, i) => i % 2 ? v / scale : v * scale), steps, -1).map(Math.round);
    const odd = (_, i) => i % 2;
    return { details: c.filter(odd), kept: stored.filter(odd).filter(Boolean).length, error: Math.max(...back.map((v, i) => Math.abs(v - row[i]))) };
  }
  const compareRows = {
    curve: [64, 69, 80, 97, 120, 148, 173, 188, 188, 173, 148, 120, 97, 80, 69, 64],
    line: Array.from({ length: 16 }, (_, i) => 40 + 10 * i),
    edge: Array.from({ length: 16 }, (_, i) => i < 7 ? 60 : 180),
    noise: [90, 131, 84, 120, 101, 143, 96, 88, 137, 79, 115, 126, 82, 140, 93, 118],
  };

  const pseudoLines = [
    "function FORWARD(x):      // length 2^L",
    "  n ← length(x)",
    "  while n > 1:",
    "    split x[0..n−1] into even, odd",
    "    d ← odd − even        // predict",
    "    s ← even + floor(d/2) // update",
    "    x[0..n−1] ← s, then d",
    "    n ← n / 2             // recurse",
    "  return x",
    "",
    "function INVERSE(c):",
    "  n ← 2",
    "  while n ≤ length(c):",
    "    s ← c[0..n/2−1]; d ← c[n/2..n−1]",
    "    even ← s − floor(d/2) // undo update",
    "    odd ← d + even        // undo predict",
    "    c[0..n−1] ← interleave(even, odd)",
    "    n ← 2 · n",
    "  return c",
  ];

  // Haar, 5/3 and 9/7 side by side: the part of the lesson linked as #learn/wavelet/filters.
  function filtersSection() {
    return `
          <h3 class="toy-title" id="lesson-filters">${L("从 Haar 到 5/3 和 9/7", "From Haar to the 5/3 and the 9/7")}</h3>
          <p>${L(
            "上面的 Haar 猜得最简单：奇数位等于它左边的偶数位。JPEG 2000 用的两种小波步骤一样，还是预测和更新，只是<b>猜得更聪明</b>。",
            "The Haar wavelet above makes the simplest guess: an odd sample equals the even one on its left. The two wavelets in JPEG 2000 take the same predict and update steps, but <b>guess better</b>.")}</p>
          ${table(
            ["", L("怎样猜奇数位", "How it guesses an odd sample"), L("猜得准的形状（d = 0）", "Shapes it guesses exactly (d = 0)"), L("lifting 步数", "Lifting steps"), L("算出来是", "Results are"), L("JPEG 2000 用它做", "JPEG 2000 uses it for")],
            [
              ["<b>Haar</b>", L("照抄左边的邻居", "copy the left neighbor"), L("平的", "flat"), "2", L("整数", "whole numbers"), L("基本标准（第 1 部分）不用", "not in the core standard (Part 1)")],
              ["<b>5/3</b>", L("左右两个邻居的平均", "mean of the left and right neighbors"), L("斜的直线", "straight slopes"), "2", L("整数", "whole numbers"), L("无损（也可有损）", "lossless (lossy too)")],
              ["<b>9/7</b>", L("猜两轮、修正两轮，用到更远的邻居", "two rounds of guess and correct, reaching farther neighbors"), L("平缓的曲线（三次以内）", "gentle curves (up to cubic)"), L("4，再乘缩放系数", "4, then a scale factor"), L("小数", "fractions"), L("有损", "lossy")],
            ])}
          <p>${L(
            "名字说的是算出一个数要看几个像素：5/3 算一个平均看 5 个、算一个细节看 3 个；9/7 则是 9 个和 7 个。两步 5/3 写出来就是：",
            "The names count the pixels behind each result: the 5/3 looks at 5 pixels for an average and 3 for a detail, the 9/7 at 9 and 7. Written out, the two steps of the 5/3 are:")}</p>
          ${pseudo([
            "d[i] ← odd[i] − floor((even[i] + even[i+1]) / 2)      // predict",
            "s[i] ← even[i] + floor((d[i−1] + d[i] + 2) / 4)       // update",
          ], { id: "filters" })}
          <p>${L(
            "例如 10、12、14：用 10 和 14 猜中间是 12，猜中了，d = 0。Haar 会猜 10，留下 d = 2。",
            "Take 10, 12, 14: from 10 and 14 the 5/3 guesses 12, exactly right, so d = 0. Haar guesses 10 and is left with d = 2.")}</p>
          <div class="toy" data-three>
            <h3>${L("同一行像素，三种小波", "One row of pixels, three wavelets")}</h3>
            ${guide({
              shows: L(
                "上面是 16 个像素，可以上下拖动。下面是三种小波各做一层得到的 8 个细节 d：柱子越短，越省比特。三者已调成同样的比例，可以直接比。",
                "At the top are 16 pixels you can drag up and down. Below are the 8 details d that each wavelet gets from one level: shorter bars cost fewer bits. All three use the same scale, so they can be compared."),
              tries: [
                { do: L("先看“平滑曲线”", "Start with the smooth curve"), set: { target: "[data-three-preset]", value: "curve:1" },
                  see: L("细节大小之和：Haar 130，5/3 是 31，9/7 只有 9.1。画面越平滑，9/7 越占便宜。",
                    "The detail sizes add up to 130 for Haar, 31 for the 5/3 and only 9.1 for the 9/7. The smoother the picture, the more the 9/7 gains.") },
                { do: L("换成“斜坡”", "Switch to the slope"), set: { target: "[data-three-preset]", value: "line:1" },
                  see: L("Haar 每个细节都是 10。5/3 除了最右端全是 0：右边没有邻居了，只好把左边的镜像过来用。9/7 也只在两端有值。再看“还原后最大误差”：9/7 是 1，因为它的小数被取整了；另外两个是 0。",
                    "Every Haar detail is 10. The 5/3 has only zeros except at the right end, where there is no neighbor left and it mirrors the one on the left. The 9/7 is nonzero only near the ends. Now look at the max error after undoing: 1 for the 9/7, whose fractions were rounded, and 0 for the other two.") },
                { do: L("换成“边缘”", "Switch to the edge"), set: { target: "[data-three-preset]", value: "edge:1" },
                  see: L("5/3 只有一个大细节（60）。9/7 有三个：它看得更远，边缘会牵连旁边的细节。压得狠时，这就是边缘旁出现波纹的原因。",
                    "The 5/3 has a single large detail (60). The 9/7 has three: it looks farther, so the edge spills into nearby details. Under strong compression this is what causes ripples beside edges.") },
                { do: L("换成“噪声”", "Switch to noise"), set: { target: "[data-three-preset]", value: "noise:1" },
                  see: L("三者差不多，9/7 甚至最大（323，Haar 是 279）。噪声没有规律，再聪明的猜法也没用。",
                    "All three are about the same, and the 9/7 is even the largest (323, against 279 for Haar). Noise has no pattern, so a better guess does not help.") },
                { do: L("回到“平滑曲线”，细节取整到 8 的倍数", "Back to the smooth curve, with details rounded to multiples of 8"), set: { target: "[data-three-preset]", value: "curve:8" },
                  see: L("这就是有损压缩。9/7 的细节全变成 0，不用存，还原后最大误差也只有 1。5/3 要存 3 个，误差 3；Haar 要存 8 个，误差 2。",
                    "This is lossy coding. All of the 9/7's details become 0, so none need storing, and the max error is still only 1. The 5/3 stores 3 with error 3, Haar 8 with error 2.") },
              ],
              reassure: L("只看两件事：柱子有多短，还原后误差是不是 0。", "Watch just two things: how short the bars are, and whether the error after undoing is 0."),
            })}
            <input type="hidden" data-three-preset>
            <div class="toy-row">
              <label><span>${L("像素", "Pixels")}</span><select data-three-row>
                <option value="curve">${L("平滑曲线", "Smooth curve")}</option><option value="line">${L("斜坡", "Slope")}</option>
                <option value="edge">${L("边缘", "Edge")}</option><option value="noise">${L("噪声", "Noise")}</option>
                <option value="own" hidden>${L("你改过的", "Your own")}</option></select></label>
              <label><span>${L("细节 d 取整到", "Round details d to")}</span><select data-three-step>
                <option value="1">${L("整数", "whole numbers")}</option><option value="8">${L("8 的倍数", "multiples of 8")}</option>
                <option value="24">${L("24 的倍数", "multiples of 24")}</option></select></label>
            </div>
            <div class="tw-pixels" data-three-pixels>${compareRows.curve.map((_, i) =>
              '<div role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="255" aria-label="' + L("第 " + (i + 1) + " 个像素", "Pixel " + (i + 1)) + '"><i></i><small></small></div>').join("")}</div>
            <div data-three-out></div>
            <p class="toy-hint">${L("平均 s 总是取整到整数。这里只做一层，真正的编码器会对平均再做几层。", "Averages s are always rounded to whole numbers. This shows one level; a real coder repeats it on the averages.")}</p>
          </div>
          ${note("key", "<p>" + L(
            "<b>为什么 5/3 无损、9/7 有损？</b>5/3 的每一步都算出整数，存下来什么也没丢。9/7 的系数是无理数（如 −1.586134…），结果是小数，存之前必须取整，还原时就可能差一点。有的行碰巧也能还原（比如“平滑曲线”取整到整数时），但没有保证。丢信息的是<b>取整保存</b>这一步，不是 9/7 本身：不取整的话，它在数学上也能完全还原。反过来，5/3 的细节如果取整到 8 的倍数，也会变成有损。",
            "<b>Why is the 5/3 lossless and the 9/7 lossy?</b> Every step of the 5/3 gives whole numbers, so storing them loses nothing. The 9/7 has irrational coefficients (such as −1.586134…) and gives fractions, which must be rounded before they are stored, so undoing it can be slightly off. Some rows happen to survive (the smooth curve with whole-number rounding does), but nothing guarantees it. What loses information is <b>rounding for storage</b>, not the 9/7 itself, which in exact math inverts perfectly. And the 5/3 becomes lossy too once its details are rounded to multiples of 8.") + "</p>")}
          <p>${L(
            "JPEG 2000 两种都带上，就能用同一套流程兼顾两头：要一点不差选 5/3，要更小的文件选 9/7。",
            "JPEG 2000 carries both, so one design covers both needs: the 5/3 when nothing may change, the 9/7 when the file should be smaller.")}
            <a class="text-link" href="#method/jpeg-2000">${L("看 JPEG 2000 怎样用它们 →", "See how JPEG 2000 uses them →")}</a></p>`;
  }

  registerModule({
    id: "wavelet",
    part: "lossy",
    order: 3,
    track: "transform",
    title: ["小波与 lifting", "Wavelets and lifting"],
    summary: [
      "反复把信号拆成“平均”和“细节”，得到从粗到细的层级；用 lifting 实现时，整数也能精确还原。",
      "Repeatedly split a signal into averages and details to get a coarse-to-fine hierarchy; built with lifting, it maps integers to integers and inverts exactly.",
    ],
    tldr: [
      "一幅画面里既有大的形状，也有小的细节，小波把两者分开。把相邻的像素两两配对，每一对换成它们的平均和差：所有的平均合起来是一张一半大小的图，差就是还原时需要的细节。相邻像素很像，所以差很小，存起来便宜。对平均再做同样的事，一遍又一遍，最后得到一张很小的图，加上从粗到细的几层细节，于是文件可以先显示模糊的预览，再随着数据到来逐渐变清晰。在 DCT 里，一条边缘会影响整个方块；在这里，它只改变旁边的几个细节。如果用一种叫 lifting 的小步骤来计算，每一步只加上解码器也能算出来的数，反过来减掉就行，所以全程只用整数，并且能精确还原。因此同一个想法既能做有损，也能做无损，JPEG 2000 就是这样。",
      "A picture has large shapes and small details, and wavelets separate the two. Take neighboring pixels in pairs and replace each pair with its average and its difference. The averages together form a half-size copy of the picture, and the differences are the details needed to get the original back. Neighbors are alike, so the differences are small and cheap to store. Do the same to the averages, again and again, and you end up with a tiny picture plus layers of detail from coarse to fine, so a file can show a blurry preview first and sharpen it as more data arrives. In the DCT an edge affects a whole block; here it changes only the few details next to it. When the work is done in small steps called lifting, each step adds something the decoder can also compute and subtract again, so it needs only whole numbers and can be undone exactly. The same idea therefore serves both lossy and lossless coding, as in JPEG 2000.",
    ],
    needs: ["dct", "prediction"],
    milestones: ["mallat", "ezw", "lifting", "jpeg-2000", "idf", "iwave", "mctf"],

    render() {
      return {
        idea: `
          <p>${L(
            `把相邻样本两两配对，每对 (a, b) 换成“平均”和“差”。所有平均合起来是信号的半分辨率版本；所有差是还原原信号所需的细节。相邻样本相似，所以差很小。再对平均重复这一操作，就得到从粗到细的层级，这叫${term("multiresolution")}；这种反复拆分就是${term("wavelet")}，而“两两求平均和差”是最简单的一种，叫 Haar 小波。同一尺度的一组系数叫一个${term("subband")}。`,
            `Pair up neighboring samples and replace each pair (a, b) with an average and a difference. The averages together form a half-resolution copy of the signal; the differences are the details needed to get the original back. Neighbors are similar, so the differences are small. Repeat on the averages and you get a coarse-to-fine hierarchy, a ${term("multiresolution")} description; this repeated splitting is the ${term("wavelet")}, and the plain pair average and difference used here is the simplest one, the Haar wavelet. A group of coefficients at one scale is a ${term("subband")}.`)}</p>
          ${pyramid()}
          <p>${L(
            "和 DCT 比，小波的细节系数是“局部”的：一条边只改变它附近的少数几个细节，而在 DCT 里，同一条边会同时改变整块的许多系数。此外，先发送粗层、后发送细层，接收方可以先看到模糊预览，再逐步变清晰。",
            "Compared with the DCT, wavelet details are local: an edge changes only the few details near it, whereas in the DCT the same edge changes many of the block's coefficients at once. And by sending coarse levels first, a receiver can show a blurry preview that sharpens as more arrives.")}</p>
          <p>${L(
            `${term("lifting")}用两个可以撤销的小步骤计算每一对：<b>预测</b> d = odd − even（用偶数位猜奇数位，只存猜错的量），<b>更新</b> s = even + floor(d/2)（把偶数位修正成这一对的平均）。每一步只用“另一半”的数据去加或减，所以逆变换把同样的量减回去即可。`,
            `${term("lifting", "Lifting")} computes each pair in two small steps that can each be undone: <b>predict</b> d = odd − even (guess the odd sample from the even one and store only the miss), then <b>update</b> s = even + floor(d/2) (correct the even sample into the pair's average). Each step only adds something computed from the other half, so the inverse simply subtracts the same thing.`)}</p>
          ${note("key", "<p>" + L(
            `取整为什么不破坏可逆性？因为解码器拿到的 d 是精确的，它能算出和编码器一模一样的 floor(d/2)。所以${term("integer-lifting")} 把整数一一对应地变成整数，一点信息也不丢，可以用于${term("lossless")}。JPEG 2000 无损模式用的 5/3 小波（两个滤波器分别跨 5 个和 3 个样本）也是这样构造的，只是预测用左右两个偶数邻居的平均，更新也用左右两个细节。<br><i>5/3 的细节不用记：同样是“预测 + 更新”，只是猜得更聪明。</i>`,
            `Why does rounding not break reversibility? The decoder receives d exactly, so it computes exactly the same floor(d/2) as the encoder did. So ${term("integer-lifting")} maps integers to integers one-to-one, losing nothing, which makes it usable for ${term("lossless")}. JPEG 2000's lossless 5/3 wavelet (its two filters span 5 and 3 samples) is built the same way, except that it predicts from the average of the left and right even neighbors and updates from the two neighboring details.<br><i>You don't need the 5/3 details: it is the same predict/update idea, just with smarter guesses.</i>`) + "</p>")}
          ${note("warn", "<p>" + L(
            "“取整一定会丢信息”？不对。对 Haar 来说，存下取整后的平均和完整的差就能还原，因为 a+b 是奇是偶，和差 b−a 是奇是偶完全一样，丢掉的那半个单位能从差里找回。真正无法逆转的是：先用带小数的浮点小波（例如 JPEG 2000 有损模式用的那种，叫 9/7）算出带小数的系数，再对结果取整，舍掉的小数就找不回了。lifting 的办法是把取整放进每一步内部。",
            "\"Rounding always loses information\"? Not so. For Haar, a rounded average plus the full difference is enough, because a+b is odd exactly when the difference b−a is odd, so the lost half unit can be recovered from the difference. What truly cannot be undone is computing a wavelet with fractions (such as the one lossy JPEG 2000 uses, called 9/7) and then rounding its fractional outputs: the dropped fractions are gone. Lifting instead puts the rounding inside each step.") + "</p>")}`,

        play: `
          <div class="toy" data-wave-toy>
            <h3>${L("一维：保留几层细节？", "In 1-D: how many detail levels to keep?")}</h3>
            ${guide({
              shows: L(
                "一行 16 个亮度值（左半暗、右半亮）做了 4 层整数 Haar 变换，得到 1 个总平均 + 15 个细节。滑块决定解码器收到几层细节，其余细节当作 0。看看只用很少几个数，重建能有多像原来。",
                "A row of 16 brightness values (dark left half, bright right half) goes through 4 levels of integer Haar, giving 1 overall average + 15 details. The slider sets how many detail levels the decoder receives; the rest are treated as 0. See how close the rebuild gets from only a few numbers."),
              tries: [
                { do: L("把滑块拖到 0", "Drag the slider to 0"), set: { target: "[data-levels]", value: "0" },
                  see: L("只发送 1 个数：总平均 94。绿线是一条 94 的水平线，夹在暗的一半和亮的一半中间，最大误差 42。",
                    "Only 1 number is sent: the overall average, 94. The green line is flat at 94, halfway between the dark and bright halves; max error 42.") },
                { do: L("拖回 1（开始时的位置）", "Drag it back to 1 (where it started)"), set: { target: "[data-levels]", value: "1" },
                  see: L("只多发 1 个数 d4 = 64（两半之间的落差），绿线就分成 62 和 126 两段。只用 16 个系数中的 2 个，最大误差就从 42 降到 11。",
                    "Just one more number, d4 = 64 (the jump between the halves), splits the line into 62 and 126. With 2 of 16 coefficients, the max error drops from 42 to 11.") },
                { do: L("拖到 3", "Drag it to 3"), set: { target: "[data-levels]", value: "3" },
                  see: L("绿线变成 8 级台阶，每级 2 个样本宽，基本贴着圆点。发送 8 / 16 个数，最大误差 5。",
                    "The green line now has 8 steps, each 2 samples wide, and hugs the dots. 8 of 16 numbers sent, max error 5.") },
                { do: L("拖到 4", "Drag it to 4"), set: { target: "[data-levels]", value: "4" },
                  see: L("绿线正好穿过每个圆点，误差为 0：16 个数全发送，所有细节都在，就是无损。",
                    "The green line passes through every dot, error 0: all 16 numbers are sent, every detail is back, so it is lossless.") },
              ],
              reassure: L("不用逐个看系数数字。只看绿色台阶和黑色圆点有多接近，以及下面“发送的系数”有多少。",
                "No need to read every coefficient. Just watch how close the green steps get to the black dots, and how many coefficients were sent."),
            })}
            <div class="toy-row">
              <label><span>${L("保留的细节层数", "Detail levels kept")} <output></output></span><input type="range" min="0" max="4" value="1" data-levels></label>
            </div>
            <div data-plot></div>
            ${legend([
              ['<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="#17282d"/></svg>', L("圆点：原始的 16 个样本", "dots: the 16 original samples")],
              ['<svg width="20" height="10" aria-hidden="true"><path d="M1 8 H8 V2 H19" fill="none" style="stroke:var(--green)" stroke-width="2"/></svg>', L("绿色台阶：只用保留的系数重建", "green steps: rebuilt from the kept coefficients only")],
            ])}
            <p class="readout" data-wave-readout></p>
            <div data-coefs></div>
            ${legend([
              ["#c4ccef", L("s4：总平均（总是发送）", "s4: overall average (always sent)")],
              ["#edf6e5", L("保留的细节", "detail kept")],
              ['<i style="background:#fff;opacity:.4"></i>', L("淡色：丢弃的细节（置 0）", "faded: detail dropped (set to 0)")],
            ])}
            <p class="toy-hint">${L("d4 是最粗的细节（1 个，描述两半之间的落差），d1 是最细的细节（8 个，描述相邻两个样本的差）。滑块从最粗的开始往回加。",
              "d4 is the coarsest detail (1 number, the jump between the two halves); d1 are the finest (8 numbers, the differences between neighboring samples). The slider adds levels back starting from the coarsest.")}</p>
            <div class="stat-row" data-stats></div>
          </div>
          <div class="toy">
            <h3>${L("二维：8×8 图块", "In 2-D: an 8×8 block")}</h3>
            ${guide({
              shows: L(
                "同样的拆分用在图像上：先对每行、再对每列做，每层得到 4 个子带。左：原图块；中：保留下来的小波系数（左上角最粗，越往右下越细）；右：只用这些系数重建的图块。",
                "The same split applied to a picture: along every row, then every column, giving four subbands per level. Left: the original block. Middle: the wavelet coefficients kept (coarsest in the top-left corner, finer toward the right and bottom). Right: the block rebuilt from only those."),
              tries: [
                { do: L("先看默认状态：“渐变”，保留 1 层", "Look at the default first: Gradient, 1 level kept"),
                  see: L("中间图里黄色虚线框住左上角 2×2 = 4 个系数，框外的斜线区域被丢弃（置 0）。右边的重建由 4 块 4×4 的大方格组成，平均误差 18.6。",
                    "In the middle, the dashed yellow box marks the 2×2 = 4 coefficients kept in the top-left; the hatched area outside it is dropped (set to 0). The rebuild on the right is 4 big 4×4 tiles; average error 18.6.") },
                { do: L("把“保留的细节层”拖到 0", "Drag “Detail levels retained” to 0"), set: { target: "[data-wave-2d] input[type=range]", value: "0" },
                  see: L("框缩小到只剩左上角 1 个系数（整块的平均），右边重建成一块均匀的灰色，平均误差升到 37.7。",
                    "The box shrinks to just the top-left coefficient (the block's average), and the rebuild is one flat gray square; average error rises to 37.7.") },
                { do: L("拖到 2", "Drag it to 2"), set: { target: "[data-wave-2d] input[type=range]", value: "2" },
                  see: L("框变成 4×4；重建变成 16 块 2×2 的小方格，像一张更清楚的低分辨率预览。平均误差降到 8.5（1 层时是 18.6），最大误差 14。",
                    "The box grows to 4×4; the rebuild becomes 16 small 2×2 tiles, like a sharper low-resolution preview. Average error falls to 8.5 (it was 18.6 at level 1), max error 14.") },
                { do: L("拖到 3", "Drag it to 3"), set: { target: "[data-wave-2d] input[type=range]", value: "3" },
                  see: L("框盖住整张图：64 个系数全部保留，重建与原图完全相同，误差 0。", "The box covers everything: all 64 coefficients are kept, so the rebuild equals the original, error 0.") },
                { do: L("换成“细纹”（我们同时把层数设为 2）", "Switch to “Fine texture” (we also set the level to 2)"), set: { target: "[data-wave-2d-preset]", value: "texture:2" },
                  see: L("重建是平滑的灰色，1 像素宽的细条纹完全不见了：平均误差 41.5，和 1 层时一样，一点没改善。条纹的信息全在框外右上、左下的斜线区域里（最细的那层细节），被丢掉了。",
                    "The rebuild is smooth gray and the 1-pixel stripes are gone: average error 41.5, exactly the same as at level 1, no improvement at all. The stripes live entirely in the hatched top-right and bottom-left areas outside the box (the finest details), which were dropped.") },
                { do: L("再拖到 3", "Now drag it to 3"), set: { target: "[data-wave-2d] input[type=range]", value: "3" },
                  see: L("中间图右上、左下出现两大块绿色（右上更亮）：那就是条纹的系数，现在被保留了。重建立刻和原图一样，误差 0。",
                    "Two large green patches appear at the top-right (brighter) and bottom-left of the middle panel: those are the stripes' coefficients, now kept. The rebuild instantly matches the original, error 0.") },
              ],
              reassure: L("不用看懂每个格子的数值。只看黄色虚线框有多大，和右边的重建有多像左边。",
                "No need to decode every square. Just watch how big the dashed yellow box is, and how much the right block looks like the left one."),
            })}
            <input type="hidden" data-wave-2d-preset>
            <div data-wave-2d></div>
            ${legend([
              ['<i style="background:transparent;border:2px dashed #f2c94c"></i>', L("黄色虚线框内：保留的系数", "inside the dashed yellow box: kept")],
              ['<i style="background:repeating-linear-gradient(45deg,#18292d 0 3px,#8a9a95 3px 4.5px)"></i>', L("斜线：丢弃的系数（置 0）", "hatched: dropped (set to 0)")],
              ["#18292d", L("黑：系数为 0", "black: coefficient is 0")],
              ["#d3efa8", L("绿：正值", "green: positive")],
              ["#ef9589", L("红：负值；越亮绝对值越大", "red: negative; brighter = larger size")],
            ], L("中间图怎么读：", "Reading the middle panel: "))}
            <p class="readout" data-wave-2d-readout aria-live="polite"></p>
          </div>`,

        build: `
          ${guide({
            shows: L(
              "一步一步看整数 Haar lifting 怎样把 8 个数变成 1 个平均 + 7 个细节（第 1–14 步），再原样变回来（第 15–21 步）。高亮的伪代码行（宽屏在右边，手机上在下方）是当前执行的那一行，黄框用一句话说明这一步改了什么。",
              "Watch integer Haar lifting turn 8 numbers into 1 average + 7 details (steps 1–14), then turn them back exactly (steps 15–21). The highlighted pseudocode line (on the right, or below on phones) is the one running; the yellow box says in one sentence what that step changed."),
            tries: [
              { do: L("跳到第 4 步：第一层的预测和更新做完", "Jump to step 4: level 1's predict and update are done"), set: { target: "[data-walk-goto]", value: "4" },
                see: L("每一对（如 52, 55）变成了一个差 d 和一个平均 s。d = 3, 5, −9, 9 都很小；s = 53, 63, 65, 68 是每对的平均（向下取整）。",
                  "Each pair (like 52, 55) became a difference d and an average s. d = 3, 5, −9, 9 are all small; s = 53, 63, 65, 68 are the pair averages, rounded down.") },
              { do: L("跳到第 14 步：正变换的结果", "Jump to step 14: the forward result"), set: { target: "[data-walk-goto]", value: "14" },
                see: L("8 个数变成 62 | 8 | 10, 3 | 3, 5, −9, 9：1 个总平均加 7 个细节，细节大多是个位数，而且没有任何小数。",
                  "The 8 values became 62 | 8 | 10, 3 | 3, 5, −9, 9: one overall average plus seven details, mostly single digits, and no fractions at all.") },
              { do: L("跳到最后一步", "Jump to the last step"), set: { target: "[data-walk-goto]", value: "21" },
                see: L("逆变换得到的 8 个数和原来一模一样，“重建 − 原始”一行全是 0。每一步都取整了，却一点没丢。",
                  "The inverse gives back exactly the original 8 values; the “reconstruction − original” row is all 0. Every step rounded, yet nothing was lost.") },
            ],
            reassure: L("可以直接按“自动播放”看一遍。不用记住每个数字，抓住一件事：每一步加上的量，逆变换时都能原样算出来再减掉。",
              "You can just press Play and watch. No need to track every number; hold on to one idea: whatever a step adds, the inverse can recompute exactly and subtract."),
          })}
          ${stepperControls()}
          <input type="hidden" data-walk-goto>
          <div class="walk">
            <div class="walk-state"><div data-walk-rows></div>
              ${legend([
                ["#c4ccef", L("蓝框：平均 / 被用来计算的一半", "blue outline: averages / the half being used")],
                ["#edf6e5", L("浅绿：细节 d", "light green: details d")],
                ["#a9d38a", L("绿框：这一步刚算出来的数", "green outline: just computed in this step")],
                ['<i style="background:#fff;opacity:.4"></i>', L("淡色：本步不动", "faded: untouched this step")],
              ])}
              <p class="explain" data-walk-explain></p></div>
            ${pseudo(pseudoLines)}
          </div>
          ${filtersSection()}`,

        remember: [
          L("小波 = 反复把“平均”拆成更粗的平均和细节；细节小而且局部。", "A wavelet transform repeatedly splits the averages into coarser averages and details; the details are small and local."),
          L("先传粗层再传细层，就能先显示预览再逐步变清晰。", "Sending coarse levels first allows a preview that sharpens progressively."),
          L("Lifting（预测 + 更新）即使在每步取整也能精确逆转，所以小波可以做无损压缩。", "Lifting (predict, then update) inverts exactly even with rounding in every step, which lets wavelets do lossless coding."),
          L("5/3 用左右邻居的平均来猜，结果是整数，用于无损；9/7 对平滑画面猜得更准，但结果是小数，用于有损。", "The 5/3 guesses from the mean of both neighbors and gives whole numbers, for lossless coding; the 9/7 guesses smooth pictures better but gives fractions, for lossy coding."),
        ],

        check: [
          {
            q: L("对一对样本 (10, 15) 做一次整数 Haar lifting，d 和 s 是多少？", "Apply one integer Haar lifting step to the pair (10, 15). What are d and s?"),
            options: ["d = 5, s = 12", "d = 5, s = 12.5", "d = −5, s = 13"],
            answer: 0,
            why: L("d = 15 − 10 = 5；s = 10 + floor(5/2) = 12。全是整数。", "d = 15 − 10 = 5; s = 10 + floor(5/2) = 12. Integers throughout."),
          },
          {
            q: L("每一步都向下取整，为什么逆变换仍然精确？", "Every step rounds down. Why is the inverse still exact?"),
            options: [
              L("解码器有精确的 d，能重算出同一个 floor(d/2) 并减掉", "The decoder has d exactly, so it recomputes the same floor(d/2) and subtracts it"),
              L("取整误差最多 0.5，小到可以忽略", "The rounding error is at most 0.5, small enough to ignore"),
            ],
            answer: 0,
            why: L("可逆性来自“只用另一半数据修改这一半”：被加上的量在逆变换时可以原样重算。", "Reversibility comes from changing one half using only the other half: whatever was added can be recomputed exactly and removed."),
          },
          {
            q: L("用 9/7 小波时，信息主要丢在哪一步？", "With the 9/7 wavelet, where is information mainly lost?"),
            options: [
              L("小波变换本身", "In the wavelet transform itself"),
              L("把小数系数取整保存的时候", "When the fractional coefficients are rounded for storage"),
            ],
            answer: 1,
            why: L("9/7 的每个 lifting 步骤都能撤销。丢信息的是把小数取整（量化）；取整得越粗，丢得越多。", "Every lifting step of the 9/7 can be undone. Rounding its fractions (quantization) is what loses information, and coarser rounding loses more."),
          },
        ],
      };
    },

    mount(root) {
      // Play: keep a number of detail levels.
      const toy = root.querySelector("[data-wave-toy]");
      const slider = toy.querySelector("[data-levels]");
      const plotBox = toy.querySelector("[data-plot]");
      const plotWidth = () => Math.round(Math.min(600, Math.max(320, plotBox.clientWidth || 600)));
      const coefs = forward(playRow);
      const labels = coefLabels(playRow.length);
      const draw = () => {
        const keep = Number(slider.value);
        toy.querySelector("output").textContent = keep + " / 4";
        // Coarsest level is 4; keeping `keep` levels keeps d4 … d(5−keep).
        const kept = coefs.map((v, i) => i === 0 || Number(labels[i].slice(1)) > 4 - keep ? v : 0);
        const recon = inverse(kept);
        plotBox.innerHTML = levelPlot(playRow, recon, plotWidth());
        // One row per level, coarse to fine, so the hierarchy survives line wrapping.
        const classes = kept.map((v, i) => i === 0 ? "ref" : Number(labels[i].slice(1)) > 4 - keep ? "zero" : "dim");
        const groups = [[0, 2, L("第 4 层（最粗）：s4 + d4", "Level 4 (coarsest): s4 + d4")], [2, 4, L("第 3 层：d3（2 个）", "Level 3: d3 (2 numbers)")],
          [4, 8, L("第 2 层：d2（4 个）", "Level 2: d2 (4 numbers)")], [8, 16, L("第 1 层（最细）：d1（8 个）", "Level 1 (finest): d1 (8 numbers)")]];
        toy.querySelector("[data-coefs]").innerHTML =
          '<p class="cells-title" style="margin:10px 0 0">' + L("小波系数，从粗到细（淡色 = 丢弃，置 0）", "Wavelet coefficients, coarse to fine (faded = dropped, set to 0)") + "</p>" +
          groups.map(([a, b, title]) => cells(kept.slice(a, b), { title, labels: labels.slice(a, b), classes: classes.slice(a, b) })).join("");
        const maxErr = Math.max(...recon.map((v, i) => Math.abs(v - playRow[i])));
        const sent = 1 + labels.filter((l, i) => i > 0 && Number(l.slice(1)) > 4 - keep).length;
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        toy.querySelector("[data-stats]").innerHTML =
          stat(L("发送的系数", "Coefficients sent"), sent + " / 16") +
          stat(L("分辨率", "Resolution"), L(2 ** keep + " 段", 2 ** keep + (keep ? " segments" : " segment"))) +
          stat(L("最大像素误差", "Max pixel error"), maxErr);
        const parts = 2 ** keep, width = playRow.length / parts;
        toy.querySelector("[data-wave-readout]").innerHTML = keep === 0
          ? L("只发送了总平均 <b>" + coefs[0] + "</b>，所以重建是一条水平线：暗的一半和亮的一半都被拉到中间，最大误差 <b>" + maxErr + "</b>。",
            "Only the overall average <b>" + coefs[0] + "</b> was sent, so the rebuild is one flat line: both the dark and the bright half are pulled to the middle; max error <b>" + maxErr + "</b>.")
          : keep < 4
            ? L("发送了 <b>" + sent + "</b> / 16 个数，重建分成 " + parts + " 段，每段 " + width + " 个样本取同一个值。最大误差 <b>" + maxErr + "</b>" + (keep === 1 ? "：仅仅加上 d4 = " + coefs[1] + "（两半之间的落差），误差就大幅下降。" : "。每多一层，台阶就窄一半，更贴近圆点。"),
              "<b>" + sent + "</b> of 16 numbers sent; the rebuild has " + parts + " steps, each " + width + " samples wide at one value. Max error <b>" + maxErr + "</b>" + (keep === 1 ? ": adding just d4 = " + coefs[1] + " (the jump between the halves) cuts the error sharply." : ". Each extra level halves the step width, so the line hugs the dots more closely."))
            : L("16 个数全部发送，重建与原始完全一致，误差 <b>0</b>。这就是无损。", "All 16 numbers sent: the rebuild matches the original exactly, error <b>0</b>. That is lossless.");
      };
      slider.addEventListener("input", draw);
      draw();
      let lastWidth = plotWidth();
      if (window.ResizeObserver) new ResizeObserver(() => {
        if (plotWidth() !== lastWidth) { lastWidth = plotWidth(); draw(); }
      }).observe(plotBox);
      const lab = root.querySelector("[data-wave-2d]");
      siteLab(lab, "wave");
      // Start on the gradient at one level, where every slider step visibly helps.
      const labRange = lab.querySelector("input[type=range]");
      const labSample = lab.querySelector("[data-sample]");
      const labReadout = root.querySelector("[data-wave-2d-readout]");
      const errorsAt = (source, levels) => {
        const limit = 2 ** levels;
        const kept = haarBlock(source).map((row, y) => row.map((v, x) => x < limit && y < limit ? v : 0));
        const errors = haarBlock(kept, true).flatMap((row, y) => row.map((v, x) => Math.abs(clampPixel(v) - source[y][x])));
        return { mean: errors.reduce((a, b) => a + b, 0) / errors.length, max: Math.max(...errors) };
      };
      const explainLab = () => {
        const levels = Number(labRange.value);
        const source = sampleBlock(labSample.value);
        const now = errorsAt(source, levels);
        const tile = 8 >> levels;
        const kept = 4 ** levels;
        let text = levels === 0
          ? L("保留 <b>1</b> / 64 个系数（黄框里的那 1 个：整块的平均），其余 63 个丢弃（斜线）。重建是一块均匀的颜色。",
            "<b>1</b> of 64 coefficients kept (the one in the yellow box: the block's average); the other 63 are dropped (hatched). The rebuild is one flat square.")
          : levels < 3
            ? L("保留 <b>" + kept + "</b> / 64 个系数（黄框里左上角 " + 2 ** levels + "×" + 2 ** levels + " 的区域），其余 " + (64 - kept) + " 个丢弃（斜线，置 0）。重建由 " + kept + " 块 " + tile + "×" + tile + " 像素的方格组成，像一张低分辨率预览。",
              "<b>" + kept + "</b> of 64 coefficients kept (the " + 2 ** levels + "×" + 2 ** levels + " top-left corner inside the yellow box); the other " + (64 - kept) + " are dropped (hatched, set to 0). The rebuild is made of " + kept + " tiles of " + tile + "×" + tile + " pixels, like a low-resolution preview.")
            : L("64 个系数全部保留：重建与原图完全相同。", "All 64 coefficients kept: the rebuild equals the original exactly.");
        text += L("平均误差 <b>" + now.mean.toFixed(1) + "</b>（每个像素平均差多少，亮度范围 0–255），最差的像素差 <b>" + now.max + "</b>。",
          " Average error <b>" + now.mean.toFixed(1) + "</b> (how far off a pixel is on average, on the 0–255 brightness scale); the worst pixel is off by <b>" + now.max + "</b>.");
        if (levels > 0 && now.max > errorsAt(source, levels - 1).max) {
          text += L("最差像素反而变差了：某个方格正好跨在边缘上，只能取一个中间色；但平均误差仍在下降。",
            " The worst pixel got worse: a tile straddling the edge can only take one in-between shade, but the average error still went down.");
        }
        labReadout.innerHTML = text;
        // Outline the kept top-left corner; hatch the dropped area so it differs from true zeros.
        const share = 2 ** levels / 8 * 100;
        keptBox.style.width = keptBox.style.height = share + "%";
        dropRight.style.cssText = hatch + "left:" + share + "%;top:0;right:0;height:" + share + "%";
        dropBottom.style.cssText = hatch + "left:0;right:0;top:" + share + "%;bottom:0";
      };
      // The lab prints its own one-line summary; the readout below says the same in words, so show only one.
      lab.querySelector(".result")?.style.setProperty("display", "none");
      const middle = lab.querySelectorAll(".sample-grid canvas")[1];
      const frame = document.createElement("span");
      frame.style.cssText = "position:relative;display:block";
      middle.replaceWith(frame);
      frame.append(middle);
      const hatch = "position:absolute;pointer-events:none;border-radius:2px;background:repeating-linear-gradient(45deg,transparent 0 5px,rgba(220,232,226,.55) 5px 7px);";
      const [dropRight, dropBottom, keptBox] = [0, 1, 2].map(() => frame.appendChild(document.createElement("span")));
      keptBox.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;box-sizing:border-box;border:2px dashed #f2c94c;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.35)";
      labSample.value = "gradient";
      labRange.value = "1";
      labRange.dispatchEvent(new Event("input"));
      labRange.addEventListener("input", explainLab);
      labSample.addEventListener("input", explainLab);
      labSample.addEventListener("change", explainLab);
      explainLab();
      // "Do it for me" presets that need two controls at once, e.g. "texture:2".
      root.querySelector("[data-wave-2d-preset]").addEventListener("change", event => {
        const [sample, levels] = event.target.value.split(":");
        labSample.value = sample;
        labSample.dispatchEvent(new Event("change"));
        labRange.value = levels;
        labRange.dispatchEvent(new Event("input"));
      });

      // Build: Haar, 5/3 and 9/7 on the same row.
      const three = root.querySelector("[data-three]"), threeRow = three.querySelector("[data-three-row]"), threeStep = three.querySelector("[data-three-step]");
      const pixels = three.querySelector("[data-three-pixels]");
      let row = [...compareRows.curve];
      const drawThree = () => {
        row.forEach((v, i) => {
          pixels.children[i].setAttribute("aria-valuenow", v);
          pixels.children[i].querySelector("i").style.height = v / 255 * 100 + "%";
          pixels.children[i].querySelector("small").textContent = v;
        });
        const results = [["Haar", WAVELETS.haar], ["5/3", WAVELETS.w53], ["9/7", WAVELETS.w97]].map(([name, w]) => ({ name, ...compareWavelet(row, w, Number(threeStep.value)) }));
        const top = Math.max(20, ...results.flatMap(r => r.details.map(Math.abs)));
        three.querySelector("[data-three-out]").innerHTML = results.map(r => {
          const sum = r.details.reduce((t, v) => t + Math.abs(v), 0);
          return '<div class="tw-row"><b>' + r.name + '</b><div class="tw-details">' + r.details.map(v => {
            const shown = Math.abs(v) < 0.05 ? "0" : fmt(v, 1).replace("-", "−"), size = Math.abs(v) / top * 50;
            return '<span><i class="' + (v < 0 ? "neg" : "") + '" style="height:' + size + "%;" + (v < 0 ? "top" : "bottom") + ':50%"></i><small>' + shown + "</small></span>";
          }).join("") + '</div><p>' + L("细节大小之和 ", "Detail sizes add up to ") + "<b>" + fmt(sum, sum < 100 ? 1 : 0) + "</b><br>" +
            L("取整后要存的非零细节 ", "Nonzero details left to store: ") + "<b>" + r.kept + "</b><br>" +
            L("还原后最大误差 ", "Max error after undoing: ") + '<b class="' + (r.error ? "tw-off" : "tw-exact") + '">' + r.error + "</b></p></div>";
        }).join("");
      };
      const setPixel = (i, v) => { row[i] = Math.max(0, Math.min(255, Math.round(v))); threeRow.value = "own"; drawThree(); };
      const dragPixel = event => {
        const box = pixels.getBoundingClientRect();
        const i = Math.max(0, Math.min(15, Math.floor((event.clientX - box.left) / box.width * 16)));
        setPixel(i, (1 - (event.clientY - box.top) / box.height) * 255);
      };
      pixels.addEventListener("pointerdown", event => { pixels.setPointerCapture(event.pointerId); dragPixel(event); });
      pixels.addEventListener("pointermove", event => { if (event.buttons) dragPixel(event); });
      pixels.addEventListener("keydown", event => {
        const i = [...pixels.children].indexOf(event.target), by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[event.key];
        if (i < 0 || !by) return;
        event.preventDefault();
        setPixel(i, row[i] + by);
      });
      threeRow.addEventListener("change", () => { row = [...compareRows[threeRow.value]]; drawThree(); });
      threeStep.addEventListener("change", drawThree);
      three.querySelector("[data-three-preset]").addEventListener("change", event => {
        [threeRow.value, threeStep.value] = event.target.value.split(":");
        row = [...compareRows[threeRow.value]];
        drawThree();
      });
      drawThree();

      // Build: step-through walk with highlighted pseudocode.
      const rows = root.querySelector("[data-walk-rows]");
      root.querySelector("[data-walk-goto]").addEventListener("change", event => {
        const n = Math.max(1, Number(event.target.value) || 1);
        root.querySelector('[data-step="reset"]').click();
        for (let i = 1; i < n; i++) root.querySelector('[data-step="next"]').click();
      });
      const explain = root.querySelector("[data-walk-explain]");
      stepper(root, {
        steps: walkSteps(),
        render(step) {
          rows.innerHTML = step.rows;
          explain.innerHTML = step.explain;
          highlightLines(root, step.lines);
        },
      });
    },
  });
})();
