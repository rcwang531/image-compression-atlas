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
        title: names[level++] + L("：", ": ") + n / 2 + L(" 个平均（蓝）+ ", " averages (blue) + ") + n / 2 + L(" 个细节（绿）", " details (green)"),
        classes,
      });
    }
    return '<figure class="diagram">' + rows + "<figcaption>" + L(
      "每一层只拆上一层的“平均”部分（蓝色）。细节（绿色）一旦算出就留在原处。最后剩 1 个总平均和 7 个细节。",
      "Each level splits only the averages from the level before (blue). Details (green) stay where they are once computed. In the end there is 1 overall average and 7 details.") + "</figcaption></figure>";
  }

  // All the states of the step-through walk.
  function walkSteps() {
    const steps = [];
    const original = [...stepRow];
    steps.push({
      lines: [0, 1],
      rows: cells(original, { title: "x", shade: grayShade }),
      explain: L("从 8 个整数样本开始，n = 8。", "Start with 8 integer samples; n = 8."),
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
        explain: L("第 " + level + " 层：把前 " + n + " 个数按位置分成偶数位和奇数位。", "Level " + level + ": split the first " + n + " values into even and odd positions."),
      });
      steps.push({
        lines: [4],
        rows: cells(r.even, { title: "even", classes: r.even.map(() => "ref") }) + cells(r.odd, { title: "odd" }) +
          cells(r.d, { title: "d = odd − even", classes: r.d.map(() => "zero"), labels: r.d.map((_, i) => r.odd[i] + "−" + r.even[i]) }),
        explain: L("预测：用左边的偶数位去猜奇数位，只保存猜错了多少 d。邻居相似，所以 d 很小。",
          "Predict: guess each odd value by its even neighbor and keep only the miss, d. Neighbors are similar, so d is small."),
      });
      steps.push({
        lines: [5],
        rows: cells(r.even, { title: "even", classes: r.even.map(() => "ref") }) +
          cells(r.d, { title: "d", classes: r.d.map(() => "zero") }) +
          cells(r.s, { title: "s = even + floor(d/2)", classes: r.s.map(() => "hit"), labels: r.s.map((_, i) => r.even[i] + "+" + floorHalf(r.d[i])) }),
        explain: L("更新：把偶数位修正为这一对的平均值（向下取整）。s 就是信号的半分辨率版本。",
          "Update: correct each even value into the pair's average (rounded down). The s values are a half-resolution copy of the signal."),
      });
      c = r.out;
      steps.push({
        lines: [6, 7],
        rows: cells(c, { title: L("第 " + level + " 层之后", "After level " + level), classes: c.map((_, i) => i < n / 2 ? "ref" : i < n ? "zero" : "dim") }),
        explain: n > 2
          ? L("平均放前面、细节放后面。下一层只处理前 " + n / 2 + " 个平均。", "Averages go first and details after. The next level works only on the first " + n / 2 + " averages.")
          : L("只剩 1 个平均，循环结束。", "Only one average is left, so the loop ends."),
      });
    }
    const labels = coefLabels(8);
    steps.push({
      lines: [8],
      rows: cells(c, { title: L("小波系数", "Wavelet coefficients"), labels, classes: c.map((_, i) => i === 0 ? "ref" : "zero") }),
      explain: L("结果：1 个总平均 s3 和 7 个细节。细节都是小整数，后面的熵编码只需很少的比特。注意没有任何小数。",
        "Result: one overall average s3 and seven details. The details are small integers, which the later entropy coder stores in few bits. Note that no fractions appear anywhere."),
    });
    for (let n = 2; n <= 8; n *= 2) {
      const r = inverseLevel(c, n);
      steps.push({
        lines: [12, 13, 14],
        rows: cells(r.s, { title: "s", classes: r.s.map(() => "ref") }) + cells(r.d, { title: "d", classes: r.d.map(() => "zero") }) +
          cells(r.even, { title: "even = s − floor(d/2)", classes: r.even.map(() => "hit"), labels: r.even.map((_, i) => r.s[i] + "−" + floorHalf(r.d[i])) }),
        explain: L("逆变换（n = " + n + "）：解码器手里有精确的 d，所以能算出和编码器完全相同的 floor(d/2)，把它减掉就撤销了更新。",
          "Inverse (n = " + n + "): the decoder has d exactly, so it computes the very same floor(d/2) as the encoder and subtracts it, undoing the update."),
      });
      c = r.out;
      steps.push({
        lines: [15, 16, 17],
        rows: cells(r.even, { title: "even", classes: r.even.map(() => "ref") }) +
          cells(r.odd, { title: "odd = d + even", classes: r.odd.map(() => "hit") }) +
          cells(c, { title: L("交错放回", "Interleaved back") }),
        explain: L("再撤销预测：odd = d + even。把偶数位和奇数位交错放回。", "Then undo the prediction, odd = d + even, and interleave the evens and odds back."),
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

  function levelPlot(original, recon) {
    const W = 600, H = 200, left = 34, right = 10, top = 10, bottom = 22;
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
    svg += '<path class="curve" d="' + path + '"/>';
    original.forEach((v, i) => { svg += '<circle cx="' + px(i).toFixed(1) + '" cy="' + py(v).toFixed(1) + '" r="4.5" fill="#17282d" stroke="#fcfdfb" stroke-width="1.5"/>'; });
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + L("原始样本与重建", "Original samples and reconstruction") + '" style="max-width:none">' + svg + "</svg>";
  }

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
    needs: ["dct", "prediction"],
    milestones: ["mallat", "ezw", "lifting", "jpeg-2000", "idf", "iwave"],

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
            `取整为什么不破坏可逆性？因为解码器拿到的 d 是精确的，它能算出和编码器一模一样的 floor(d/2)。所以${term("integer-lifting")} 把整数一一对应地变成整数，一点信息也不丢，可以用于${term("lossless")}。JPEG 2000 无损模式用的 5/3 小波（两个滤波器分别跨 5 个和 3 个样本）也是这样构造的，只是预测用左右两个偶数邻居的平均，更新也用左右两个细节。`,
            `Why does rounding not break reversibility? The decoder receives d exactly, so it computes exactly the same floor(d/2) as the encoder did. So ${term("integer-lifting")} maps integers to integers one-to-one, losing nothing, which makes it usable for ${term("lossless")}. JPEG 2000's lossless 5/3 wavelet (its two filters span 5 and 3 samples) is built the same way, except that it predicts from the average of the left and right even neighbors and updates from the two neighboring details.`) + "</p>")}
          ${note("warn", "<p>" + L(
            "“取整一定会丢信息”？不对。对 Haar 来说，存下取整后的平均和完整的差就能还原，因为 a+b 是奇是偶，和差 b−a 是奇是偶完全一样，丢掉的那半个单位能从差里找回。真正无法逆转的是：先用浮点小波（如 JPEG 2000 有损模式的 9/7）算出带小数的系数，再对结果取整，舍掉的小数就找不回了。lifting 的办法是把取整放进每一步内部。",
            "\"Rounding always loses information\"? Not so. For Haar, a rounded average plus the full difference is enough, because a+b is odd exactly when the difference b−a is odd, so the lost half unit can be recovered from the difference. What truly cannot be undone is computing a floating-point wavelet (like the 9/7 of lossy JPEG 2000) and then rounding its fractional outputs: the dropped fractions are gone. Lifting instead puts the rounding inside each step.") + "</p>")}`,

        play: `
          <div class="toy" data-wave-toy>
            <h3>${L("一维：保留几层细节？", "In 1-D: how many detail levels to keep?")}</h3>
            <p class="toy-hint">${L(
              "16 个样本做 4 层整数 Haar 变换。滑块为 0 时只用总平均重建；每加一层，细节就回来一些。保留全部 4 层时重建与原图完全一致。",
              "Sixteen samples, four levels of integer Haar. At 0 the reconstruction uses only the overall average; each added level brings back more detail. Keeping all four levels reproduces the original exactly.")}</p>
            <div class="toy-row">
              <label><span>${L("保留的细节层数", "Detail levels kept")} <output></output></span><input type="range" min="0" max="4" value="2" data-levels></label>
            </div>
            <div data-plot></div>
            <div data-coefs></div>
            <div class="stat-row" data-stats></div>
          </div>
          <div class="toy">
            <h3>${L("二维：8×8 图块", "In 2-D: an 8×8 block")}</h3>
            <p class="toy-hint">${L(
              "图像上先对每行、再对每列做同样的拆分，每层得到 4 个子带。下面的实验对 8×8 块做三层。",
              "For images, the same split runs along every row and then every column, giving four subbands per level. The lab below applies three levels to an 8×8 block.")}</p>
            <div data-wave-2d></div>
          </div>`,

        build: `
          <p>${L(
            "按“下一步”逐行走一遍整数 Haar lifting：先正变换三层，再逆变换回来。右边高亮的是当前执行的伪代码行。",
            "Press Next step to walk through integer Haar lifting line by line: three forward levels, then the inverse. The highlighted pseudocode line is the one being executed.")}</p>
          ${stepperControls()}
          <div class="walk">
            <div class="walk-state"><div data-walk-rows></div><p class="explain" data-walk-explain></p></div>
            ${pseudo(pseudoLines)}
          </div>`,

        remember: [
          L("小波 = 反复把“平均”拆成更粗的平均和细节；细节小而且局部。", "A wavelet transform repeatedly splits the averages into coarser averages and details; the details are small and local."),
          L("先传粗层再传细层，就能先显示预览再逐步变清晰。", "Sending coarse levels first allows a preview that sharpens progressively."),
          L("Lifting（预测 + 更新）即使在每步取整也能精确逆转，所以小波可以做无损压缩。", "Lifting (predict, then update) inverts exactly even with rounding in every step, which lets wavelets do lossless coding."),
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
        ],
      };
    },

    mount(root) {
      // Play: keep a number of detail levels.
      const toy = root.querySelector("[data-wave-toy]");
      const slider = toy.querySelector("[data-levels]");
      const coefs = forward(playRow);
      const labels = coefLabels(playRow.length);
      const draw = () => {
        const keep = Number(slider.value);
        toy.querySelector("output").textContent = keep + " / 4";
        // Coarsest level is 4; keeping `keep` levels keeps d4 … d(5−keep).
        const kept = coefs.map((v, i) => i === 0 || Number(labels[i].slice(1)) > 4 - keep ? v : 0);
        const recon = inverse(kept);
        toy.querySelector("[data-plot]").innerHTML = levelPlot(playRow, recon);
        toy.querySelector("[data-coefs]").innerHTML = cells(kept, {
          title: L("小波系数（灰色 = 丢弃，置 0）", "Wavelet coefficients (gray = dropped, set to 0)"),
          labels,
          classes: kept.map((v, i) => i === 0 ? "ref" : kept[i] === coefs[i] && Number(labels[i].slice(1)) > 4 - keep ? "zero" : "dim"),
        });
        const maxErr = Math.max(...recon.map((v, i) => Math.abs(v - playRow[i])));
        const sent = 1 + labels.filter((l, i) => i > 0 && Number(l.slice(1)) > 4 - keep).length;
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        toy.querySelector("[data-stats]").innerHTML =
          stat(L("发送的系数", "Coefficients sent"), sent + " / 16") +
          stat(L("分辨率", "Resolution"), L(2 ** keep + " 段", 2 ** keep + (keep ? " segments" : " segment"))) +
          stat(L("最大像素误差", "Max pixel error"), maxErr);
      };
      slider.addEventListener("input", draw);
      draw();
      siteLab(root.querySelector("[data-wave-2d]"), "wave");

      // Build: step-through walk with highlighted pseudocode.
      const rows = root.querySelector("[data-walk-rows]");
      const explain = root.querySelector("[data-walk-explain]");
      stepper(root, {
        steps: walkSteps(),
        render(step) {
          rows.innerHTML = step.rows;
          explain.textContent = step.explain;
          highlightLines(root, step.lines);
        },
      });
    },
  });
})();
