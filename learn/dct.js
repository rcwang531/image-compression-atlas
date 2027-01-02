"use strict";

defineTerms({
  dct: {
    zh: ["离散余弦变换 (DCT)", "Discrete Cosine Transform：把 N 个样本写成 N 个不同频率余弦图样的加权和，并算出这些权重。JPEG 的核心变换。", "DCT"],
    en: ["Discrete cosine transform (DCT)", "A transform that writes N samples as a weighted sum of N cosine patterns of increasing frequency and computes those weights. The core transform of JPEG.", "DCT"],
  },
  "basis-function": {
    zh: ["基函数", "变换使用的一组固定图样。任何输入都可以写成这些图样的加权和；DCT 的基函数是不同频率的余弦。"],
    en: ["Basis function", "One of the fixed patterns a transform uses. Any input can be written as a weighted sum of them; the DCT's basis functions are cosines of different frequencies."],
  },
  coefficient: {
    zh: ["系数", "变换输出的权重：某个基函数在输入中“占多少”。系数 0 对应平均亮度，常叫直流（DC）系数，其余叫交流（AC）系数。"],
    en: ["Coefficient", "A weight produced by a transform: how much of one basis function is present in the input. Coefficient 0 measures the average and is called the DC coefficient; the rest are AC coefficients."],
  },
  "energy-compaction": {
    zh: ["能量集中", "变换后，信号的“能量”（数值平方和）集中在少数几个系数上，其余系数接近 0。这正是变换编码省比特的来源。"],
    en: ["Energy compaction", "After a good transform, the signal's energy (its sum of squares) sits in a few coefficients and the rest are near zero. This is where transform coding gets its savings."],
  },
  "dct-energy-kept": {
    zh: ["保留的能量", "你发送的那几个系数的平方和，占全部系数平方和的百分比。粗略地说：原来这一行的“形状”有多少被保留下来。100% = 完全一样。"],
    en: ["Energy kept", "The sum of squares of the coefficients you sent, as a share of the sum of squares of all of them. Roughly: how much of the row's shape survives. 100% means a perfect copy."],
  },
  orthonormal: {
    zh: ["正交归一", "一组基函数两两垂直且长度为 1。用这样的基换坐标相当于在高维空间里旋转坐标轴：长度（平方和）不变，可以完全逆转。"],
    en: ["Orthonormal", "A set of basis functions that are mutually perpendicular and each of length 1. Changing to such a basis is a rotation of the axes in high-dimensional space: lengths (sums of squares) are kept and it can be undone exactly."],
  },
});

(() => {
  const N = 8;
  const c = k => k === 0 ? Math.sqrt(1 / N) : Math.sqrt(2 / N);
  const cosAt = (t, k) => Math.cos(Math.PI * (2 * t + 1) * k / (2 * N));

  const dct = x => Array.from({ length: N }, (_, k) => c(k) * x.reduce((sum, v, n) => sum + v * cosAt(n, k), 0));
  const idctAt = (X, t, keep = N) => X.reduce((sum, v, k) => k < keep ? sum + c(k) * v * cosAt(t, k) : sum, 0);

  const presets = {
    flat: [["平坦", "Flat"], [160, 160, 160, 160, 160, 160, 160, 160]],
    ramp: [["渐变", "Ramp"], [40, 65, 90, 115, 140, 165, 190, 215]],
    bump: [["小山包", "Smooth bump"], [70, 95, 130, 160, 170, 155, 120, 90]],
    edge: [["边缘", "Edge"], [50, 50, 50, 50, 200, 200, 200, 200]],
    noise: [["噪声", "Noise"], [110, 185, 140, 85, 200, 125, 125, 40]],
  };

  // Eight small stem plots of the DCT basis functions.
  function basisFigure() {
    const plots = Array.from({ length: N }, (_, k) => {
      const w = 120, h = 64, mid = h / 2, amp = 24;
      let marks = '<line class="baseline" x1="4" x2="' + (w - 4) + '" y1="' + mid + '" y2="' + mid + '"/>';
      let curve = "";
      for (let t = -0.5; t <= N - 0.5 + 1e-9; t += 0.1) {
        const x = 8 + (t + 0.5) * (w - 16) / N;
        curve += (curve ? "L" : "M") + x.toFixed(1) + " " + (mid - amp * cosAt(t, k)).toFixed(1);
      }
      marks += '<path d="' + curve + '" fill="none" stroke="#c9d7d0" stroke-width="1.5"/>';
      for (let n = 0; n < N; n++) {
        const x = 8 + (n + 0.5) * (w - 16) / N;
        const y = mid - amp * cosAt(n, k);
        marks += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + mid + '" y2="' + y.toFixed(1) + '" stroke="#265d49" stroke-width="2"/>' +
          '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.6" fill="#265d49"/>';
      }
      return '<div><svg class="chart" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="k=' + k + '">' + marks +
        '</svg><small style="font-family:var(--mono);color:var(--muted)">k = ' + k + (k === 0 ? L("（平均）", " (average)") : "") + "</small></div>";
    }).join("");
    return '<figure class="diagram"><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px 14px">' + plots +
      "</div><figcaption>" + L("8 点 DCT 的 8 个基函数。第 k 个图样在 8 个样本内振荡 k 个半周期：k=0 是平的，k=7 每个样本翻转一次。",
        "The 8 basis functions of the 8-point DCT. Pattern k makes k half-oscillations across the 8 samples: k=0 is flat, k=7 flips sign at every sample.") + "</figcaption></figure>";
  }

  // Samples (draggable dots) plus the reconstruction from the first `keep` coefficients.
  const P = { W: 560, H: 220, left: 46, right: 12, top: 10, bottom: 24 };
  const ERR = "#d0473a";
  function samplePlot(x, X, keep) {
    const { W, H, left, right, top, bottom } = P;
    const dotR = W < 500 ? 9 : 7;
    const px = t => left + (t + 0.5) * (W - left - right) / N;
    const py = v => top + (255 - v) / 255 * (H - top - bottom);
    let svg = '<text class="muted" transform="translate(11 ' + (top + (H - top - bottom) / 2) + ') rotate(-90)" text-anchor="middle">' +
      L("亮度", "brightness") + "</text>";
    for (const v of [0, 64, 128, 192, 255]) {
      svg += '<line class="grid" x1="' + left + '" x2="' + (W - right) + '" y1="' + py(v) + '" y2="' + py(v) + '"/>' +
        '<text class="muted" x="' + (left - 6) + '" y="' + (py(v) + 4) + '" text-anchor="end">' + v + "</text>";
    }
    let curve = "";
    for (let t = -0.5; t <= N - 0.5 + 1e-9; t += 0.05) {
      curve += (curve ? "L" : "M") + px(t).toFixed(1) + " " + py(128 + idctAt(X, t, keep)).toFixed(1);
    }
    svg += '<path class="curve" d="' + curve + '"/>';
    x.forEach((v, n) => {
      const r = 128 + idctAt(X, n, keep);
      svg += '<line x1="' + px(n) + '" x2="' + px(n) + '" y1="' + py(v) + '" y2="' + py(r) + '" stroke="' + ERR + '" stroke-width="2" stroke-dasharray="3 2"/>' +
        '<circle cx="' + px(n) + '" cy="' + py(v) + '" r="' + dotR + '" fill="#17282d" stroke="#fcfdfb" stroke-width="2" style="cursor:ns-resize"/>' +
        '<text class="muted" x="' + px(n) + '" y="' + (H - 6) + '" text-anchor="middle">n=' + n + "</text>";
    });
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' +
      L("样本与重建曲线", "Samples and reconstruction") + '" style="touch-action:none;max-width:none">' + svg + "</svg>";
  }

  // Small inline pictures for legends.
  const swatch = {
    dot: '<svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="#17282d"/></svg>',
    curve: '<svg width="20" height="10" aria-hidden="true"><path d="M1 8 Q10 -4 19 8" fill="none" style="stroke:var(--green)" stroke-width="2"/></svg>',
    err: '<svg width="10" height="14" aria-hidden="true"><line x1="5" x2="5" y1="1" y2="13" stroke="' + ERR + '" stroke-width="2" stroke-dasharray="3 2"/></svg>',
  };

  // "How it works" as a step-through: one row of 8 pixels goes through the DCT and back.
  const dctWalk = (() => {
    const ROW = [70, 95, 130, 160, 170, 155, 120, 90];
    const x = ROW.map(v => v - 128);
    const cosAt = (n, k) => Math.cos(Math.PI * (2 * n + 1) * k / 16);
    const c = k => k ? 0.5 : 1 / Math.sqrt(8);
    const X = Array.from({ length: 8 }, (_, k) => c(k) * x.reduce((s, v, n) => s + v * cosAt(n, k), 0));
    const rebuild = keep => x.map((_, n) => 128 + X.reduce((s, v, k) => k < keep ? s + c(k) * v * cosAt(n, k) : s, 0));
    const num = (v, d = 1) => (v < -0.05 ? "−" : "") + Math.abs(v).toFixed(d);
    const steps = [{ kind: "center" }, ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ kind: "fwd", k })), ...[1, 2, 3, 8].map(keep => ({ kind: "inv", keep }))];

    // Stem plot of pattern k: 8 stems at the pixel positions.
    const stems = k => {
      const w = 320, h = 74, mid = 34, amp = 26, px = n => 20 + n * 40;
      let svg = '<line class="baseline" x1="4" x2="' + (w - 4) + '" y1="' + mid + '" y2="' + mid + '"/>';
      for (let n = 0; n < 8; n++) {
        const v = cosAt(n, k), y = mid - amp * v;
        svg += '<line x1="' + px(n) + '" x2="' + px(n) + '" y1="' + mid + '" y2="' + y.toFixed(1) + '" stroke="#265d49" stroke-width="2.5"/>' +
          '<circle cx="' + px(n) + '" cy="' + y.toFixed(1) + '" r="3" fill="#265d49"/>' +
          '<text class="muted" x="' + px(n) + '" y="' + (h - 2) + '" text-anchor="middle" font-size="11">' + num(v, 2) + "</text>";
      }
      return '<svg class="chart" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + L("图样 ", "pattern ") + k + '">' + svg + "</svg>";
    };
    // Original pixels (dark dots) against the rebuilt ones (green), with red error lines.
    const fit = rec => {
      const w = 320, h = 150, py = v => 10 + (255 - v) / 255 * (h - 30), px = n => 20 + n * 40;
      let svg = [0, 128, 255].map(v => '<line class="grid" x1="4" x2="' + (w - 4) + '" y1="' + py(v) + '" y2="' + py(v) + '"/>').join("");
      svg += '<polyline fill="none" style="stroke:var(--green)" stroke-width="2" points="' + rec.map((v, n) => px(n) + "," + py(v).toFixed(1)).join(" ") + '"/>';
      ROW.forEach((v, n) => {
        svg += '<line x1="' + px(n) + '" x2="' + px(n) + '" y1="' + py(v) + '" y2="' + py(rec[n]).toFixed(1) + '" stroke="#d0473a" stroke-width="2" stroke-dasharray="3 2"/>' +
          '<circle cx="' + px(n) + '" cy="' + py(v) + '" r="5" fill="#17282d"/>' +
          '<circle cx="' + px(n) + '" cy="' + py(rec[n]).toFixed(1) + '" r="3.5" style="fill:var(--green)"/>';
      });
      return '<svg class="chart" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + L("原像素与重建", "original and rebuilt pixels") + '">' + svg + "</svg>";
    };
    const coefBars = (upto, hit) => barChart(X.map((v, k) => k <= upto ? v : 0), {
      labels: X.map((_, k) => "X" + k), highlight: hit, min: -100, max: 20, height: 130, width: 320,
      format: v => v ? num(v) : "", title: L("系数", "coefficients"),
    });

    return {
      html: () => `
        <p>${L("跟着一行 8 个像素走一遍 DCT，再走回来。每按一次“下一步”，右边的伪代码会亮起正在执行的那几行。",
          "Follow one row of 8 pixels through the DCT and back again. Each time you press “Next step”, the lines of pseudocode being run light up on the right.")}</p>
        ${stepperControls("dct-how")}
        <div class="walk">
          <div class="walk-state"><div data-how-body></div><p class="explain" data-how-explain aria-live="polite"></p></div>
          ${pseudo([
            "x[n] ← pixel[n] − 128      // center on 0",
            "for k ← 0 to 7:",
            "  pattern[n] ← cos(π(2n+1)k / 16)",
            "  s ← Σₙ x[n] · pattern[n]  // match",
            "  X[k] ← c(k) · s           // c(0)=0.354, else 0.5",
            "// decoder: add the patterns back",
            "for n ← 0 to 7:",
            "  x̂[n] ← Σₖ c(k)·X[k]·cos(π(2n+1)k / 16)",
            "  pixel[n] ← x̂[n] + 128",
          ], { id: "dct-how" })}
        </div>`,
      mount(root) {
        if (!root) return;
        const body = root.querySelector("[data-how-body]");
        const explain = root.querySelector("[data-how-explain]");
        const pixelRow = cells(ROW, { title: L("一行 8 个像素（0 = 黑，255 = 白）", "A row of 8 pixels (0 = black, 255 = white)"),
          shade: v => grayShade(v) });
        stepper(root, {
          id: "dct-how",
          steps,
          render: step => {
            let html = pixelRow, text, lines;
            if (step.kind === "center") {
              html += cells(x, { title: L("x = 像素 − 128", "x = pixel − 128") });
              lines = [0];
              text = L("先把每个像素减去 128（中灰），让数值围绕 0 上下分布：比中灰暗的是负数，亮的是正数。JPEG 也这样做。接下来逐个计算 8 个系数。",
                "First subtract 128 (mid-gray) from every pixel so the values sit around 0: darker than mid-gray becomes negative, brighter becomes positive. JPEG does the same. Next, the 8 coefficients are computed one at a time.");
            } else if (step.kind === "fwd") {
              const k = step.k;
              const prod = x.map((v, n) => v * cosAt(n, k));
              const sum = prod.reduce((a, b) => a + b, 0);
              html += cells(x, { title: L("x", "x") }) +
                '<p class="cells-title" style="margin:8px 0 2px">' + L("图样 " + k + (k === 0 ? "（一条平线）" : "（在 8 个像素里起伏 " + k + " 个半波）"), "Pattern " + k + (k === 0 ? " (a flat line)" : " (" + k + " half-waves across the 8 pixels)")) + "</p>" + stems(k) +
                cells(prod.map(v => num(v)), { title: L("x × 图样（逐个相乘）", "x × pattern (multiply pixel by pixel)") }) +
                '<p style="margin:6px 0;font-family:var(--mono);font-size:.9rem">s = ' + num(sum) + " · X" + k + " = " + num(c(k), 3) + " × " + num(sum) + " = <b>" + num(X[k]) + "</b></p>" +
                coefBars(k, k);
              lines = [1, 2, 3, 4];
              const size = Math.abs(X[k]) > 20 ? "big" : Math.abs(X[k]) > 5 ? "small" : "zero";
              text = L(
                "第 " + (k + 1) + " 个系数：把 x 和图样 " + k + " 逐个相乘再相加，得到 s = " + num(sum) + "；乘上 c(" + k + ") 就是 X" + k + " = " + num(X[k]) + "。" +
                  (k === 0 ? "图样 0 是平的，所以 X0 只反映平均亮度：负数表示这一行平均比中灰稍暗。"
                    : size === "big" ? "绝对值大，说明这一行很像这个图样（负号表示图样上下翻转）。"
                    : size === "small" ? "比较小：这一行只有一点点像这个图样。" : "几乎是 0：这一行不像这个图样，丢掉它也看不出来。"),
                "Coefficient " + (k + 1) + " of 8: multiply x by pattern " + k + " pixel by pixel and add up, giving s = " + num(sum) + "; times c(" + k + ") gives X" + k + " = " + num(X[k]) + ". " +
                  (k === 0 ? "Pattern 0 is flat, so X0 only measures the average brightness: negative means this row is a little darker than mid-gray on average."
                    : size === "big" ? "A large value: the row looks a lot like this pattern (the minus sign means the pattern is flipped upside down)."
                    : size === "small" ? "Fairly small: the row looks only a little like this pattern." : "Almost 0: the row does not look like this pattern, so dropping it would hardly show."));
              if (k === 7) text += L(" <b>8 个系数算完了。</b>最大的是 X2（" + num(X[2]) + "）和 X1（" + num(X[1]) + "），后面 5 个都不到 10。DCT 本身还没丢任何东西：8 个数进，8 个数出。",
                " <b>All 8 coefficients are done.</b> The big ones are X2 (" + num(X[2]) + ") and X1 (" + num(X[1]) + "); the last five are all under 10. The DCT itself has not lost anything yet: 8 numbers in, 8 numbers out.");
            } else {
              const keep = step.keep;
              const rec = rebuild(keep);
              const err = Math.max(...rec.map((v, n) => Math.abs(v - ROW[n])));
              html += coefBars(7, new Set(Array.from({ length: keep }, (_, k) => k))) +
                '<p class="cells-title" style="margin:8px 0 2px">' + L("黑点 = 原像素，绿 = 用前 " + keep + " 个系数重建，红虚线 = 误差", "dark dots = original pixels, green = rebuilt from the first " + keep + ", red dashes = error") + "</p>" + fit(rec) +
                cells(rec.map(v => Math.round(v)), { title: L("重建的像素（取整）", "Rebuilt pixels (rounded)"), shade: v => grayShade(v) });
              lines = [6, 7, 8];
              text = keep === 1
                ? L("解码：把图样按系数加回去。只用 X0，得到一条平线（平均亮度），最大误差 " + Math.round(err) + "。", "Decoding: add the patterns back, each scaled by its coefficient. With X0 alone you get a flat line at the average brightness; max error " + Math.round(err) + ".")
                : keep === 2
                  ? L("再加上 X1（整体的倾斜）。最大误差 " + Math.round(err) + "。", "Add X1 (the overall tilt). Max error " + Math.round(err) + ".")
                  : keep === 3
                    ? L("再加上 X2（中间鼓起）。只用 3 个数，每个像素的误差已经不超过 " + Math.round(err) + "。这就是压缩的来源：后 5 个系数很小，可以粗略地存，甚至不存。",
                      "Add X2 (the bulge in the middle). With just 3 numbers, every pixel is already within " + Math.round(err) + ". This is where compression comes from: the last 5 coefficients are small, so they can be stored roughly or not at all.")
                    : L("8 个系数全加回去，每个像素都和原来完全一样（误差 " + num(err, 2) + "，只是计算机的舍入）。DCT 是可以完全逆转的；丢信息的是之后的量化，见上面“动手试试”里的 8×8 例子。",
                      "With all 8 added back, every pixel matches exactly (error " + num(err, 2) + ", just computer rounding). The DCT can be undone completely; information is lost only by the quantization that comes after it, as the 8×8 example in “Try it” above shows.");
            }
            body.innerHTML = html;
            explain.innerHTML = text;
            highlightLines(root, lines, "dct-how");
          },
        });
      },
    };
  })();

  registerModule({
    id: "dct",
    part: "lossy",
    order: 1,
    track: "transform",
    title: ["变换编码：DCT", "Transform coding: the DCT"],
    summary: [
      "把一块像素改写成余弦图样的加权和。平滑的块只需要少数几个大权重。",
      "Rewrite a block of pixels as a weighted sum of cosine patterns. A smooth block needs only a few large weights.",
    ],
    tldr: [
      "相邻像素很像，所以照片里的一小块通常就是一种均匀的亮度加上一点缓坡，而一个一个地存像素利用不上这一点。DCT 换一种方式来描述这一块：把它看成几种固定波纹图样的混合，从完全平坦到快速起伏，只记下每种图样各占多少。要算出某种图样占多少，就把像素和图样逐个相乘再相加，结果越大，说明这一块越像这种图样。平滑的块只有前几个数比较大，其余都接近 0。到这里既没有丢什么，也没有省什么：8 个数变成 8 个数，把图样加回去就能还原。但接近 0 的数现在可以取整成 0，压缩就从这里来，而 JPEG 的质量设置控制的正是取整有多粗。DCT 对锐利的边缘和噪声帮助较小，因为它们同时需要很多种图样；丢掉其中一些，就会在边缘旁边留下波纹。",
      "Neighboring pixels are alike, so a small block of a photo is usually an even brightness plus a gentle slope, and storing it pixel by pixel makes no use of that. The DCT describes the block in another way: as a mix of fixed wave patterns, from completely flat to rapidly changing, recording only how much of each pattern it contains. To find that amount, multiply the pixels by the pattern one by one and add up; the larger the result, the more the block looks like that pattern. In a smooth block only the first few amounts are large, and the rest are close to 0. So far nothing is lost and nothing is saved: 8 numbers became 8 numbers, and adding the patterns back restores the pixels. But the amounts near 0 can now be rounded to 0, which is where the compression comes from, and JPEG's quality setting controls how coarse that rounding is. The DCT helps less with sharp edges and noise, because they need many patterns at once, and dropping some of them leaves ripples beside the edge.",
    ],
    needs: ["pipeline"],
    milestones: ["dct", "jpeg", "bindct", "jpeg-xr", "smith-rowe", "dc-image", "pyblaz"],

    render() {
      return {
        idea: `
          <p>${L(
            `任意 8 个数，都可以写成下面 8 个固定图样的加权和。这些图样叫${term("basis-function")}；第 k 个在块内振荡 k 个半周期。每个图样的权重叫${term("coefficient")}，${term("dct")}就是计算这些权重的方法。`,
            `Any 8 numbers can be written as a weighted sum of the 8 fixed patterns below. They are the ${term("basis-function", "basis functions")}; pattern k oscillates k half-periods across the block. The weight of each pattern is its ${term("coefficient")}, and the ${term("dct")} is the recipe that computes those weights.`)}</p>
          ${basisFigure()}
          <p>${L(
            `为什么要换这种描述？自然图像里相邻像素很像，一小块通常是“平的 + 一点缓坡”。这只需要前几个低频图样就能描述，高频图样的权重很小。这叫${term("energy-compaction")}。小权重经过${term("quantization")}后变成 0，几乎不花比特。`,
            `Why bother? In natural images neighboring pixels are alike, so a small block is usually "flat plus a gentle slope". The first few low-frequency patterns describe that; the high-frequency weights come out tiny. This is ${term("energy-compaction")}. After ${term("quantization")} the tiny weights become 0 and cost almost nothing.`)}</p>
          ${note("key", "<p>" + L(
            `DCT 本身不丢任何信息。它的基是${term("orthonormal")}的，换到这组基上相当于在 8 维空间里旋转坐标轴：系数的平方和等于样本的平方和，并且可以精确逆转。省比特要靠后面的量化和${term("entropy-coding")}。`,
            `The DCT itself loses nothing. Its basis is ${term("orthonormal")}, so switching to it is just a rotation of the axes in 8-dimensional space: the sum of squared coefficients equals the sum of squared samples, and the rotation can be undone exactly. The savings come later, from quantization and ${term("entropy-coding")}.`) + "</p>")}
          ${note("warn", "<p>" + L(
            "DCT 对噪声和锐利边缘帮助较小：噪声的能量均匀散到所有系数上；边缘的能量虽然大头在低频，但会拖着一串衰减很慢的高频系数（试试下面的“边缘”预设）。低质量 JPEG 在边缘旁出现“振铃”，就是因为丢掉了描述边缘所需的高频图样。",
            "The DCT helps less on noise and sharp edges. Noise spreads its energy over all coefficients; an edge puts most of it in the low frequencies but drags a slowly shrinking tail of high-frequency coefficients (try the Edge preset below). The \"ringing\" next to edges in low-quality JPEGs comes from discarding the high-frequency patterns that an edge needs.") + "</p>")}`,

        play: `
          <div class="toy" data-dct-toy>
            <h3>${L("一维：8 个样本", "In 1-D: eight samples")}</h3>
            ${guide({
              shows: L(
                "8 个黑点是一行里 8 个像素的亮度。DCT 把它们换成 8 个系数（下方柱子），每个系数说明对应的余弦图样（上面 k0…k7）用了多少。这里只把前 K 个系数“发送”出去，绿色曲线就是接收方用这 K 个数画回来的结果。看看：少发几个数，曲线还能贴住黑点吗？",
                "The 8 black dots are the brightness of 8 pixels in a row. The DCT turns them into 8 coefficients (the bars below): how much of each cosine pattern k0…k7 from above is used. Here only the first K coefficients are \"sent\", and the green curve is what the receiver rebuilds from those K numbers. The question: with fewer numbers, does the curve still hug the dots?"),
              tries: [
                {
                  do: L("把 K 拖到 2", "Drag K down to 2"),
                  see: L(
                    "绿色曲线几乎变平，离黑点很远（红色虚线很长）：保留的能量只有 9.9%，最大误差 48。这个“小山包”的形状主要来自 k2（一个山丘形图样），它的系数 -91.9 是最大的柱子，刚被丢掉了。",
                    "The green curve goes nearly flat and misses the dots (long red dashes): only 9.9% of the energy is kept and the max error is 48. This bump's shape comes mostly from k2 (a hill-shaped pattern); its coefficient, -91.9, is the tallest bar, and you just dropped it."),
                  set: { target: "[data-keep]", value: "2" },
                },
                {
                  do: L("再把 K 调回 3", "Now set K back to 3"),
                  see: L(
                    "曲线又贴住了黑点：保留 99.0% 的能量，最大误差只有 6（满分 255）。只发 3 个数就描述了 8 个像素，后面 5 根柱子几乎是 0，丢了也不心疼。",
                    "The curve hugs the dots again: 99.0% of the energy, max error only 6 (out of 255). Three numbers describe eight pixels, because the last five bars are almost 0 and cost nothing to drop."),
                  set: { target: "[data-keep]", value: "3" },
                },
                {
                  do: L("K 保持 3，点“边缘”预设", "Keep K at 3 and click the Edge preset"),
                  see: L(
                    "曲线变成一条平缓的 S 形，画不出陡峭的台阶：保留 82.1% 的能量，最大误差 56。注意 k2、k4、k6 正好是 0：除了平均值，这个台阶的右半边正好是左半边上下翻转的镜像，只用得上奇数号图样，所以 K 从 2 调到 3 什么也不变。",
                    "The curve becomes a gentle S that cannot make the sharp step: 82.1% of the energy kept, max error 56. Notice k2, k4 and k6 are exactly 0: apart from its average, the right half of this step is the left half mirrored and flipped upside down, so only the odd-numbered patterns are needed, and moving K from 2 to 3 changes nothing."),
                  set: { target: "[data-preset=edge]", value: "click" },
                },
                {
                  do: L("现在把 K 拉到 6", "Now slide K up to 6"),
                  see: L(
                    "台阶出现了，但两侧在“抖动”：左边掉到 50 以下（n=2 约 34），右边冲过 200（n=5 约 216）。保留 96.8%，最大误差 19。这就是 JPEG 边缘旁的振铃：要画出陡峭的边缘，需要很多高频图样，少一个都会留下波纹。",
                    "The step appears, but with wiggles on both sides: it dips below 50 on the left (about 34 at n=2) and overshoots 200 on the right (about 216 at n=5). 96.8% kept, max error 19. That is the ringing you see next to edges in JPEG: a sharp edge needs many high-frequency patterns, and each one missing leaves ripples."),
                  set: { target: "[data-keep]", value: "6" },
                },
                {
                  do: L("点“噪声”预设", "Click the Noise preset"),
                  see: L(
                    "除了 k0，8 根柱子差不多一样高（都在 ±50 左右）。所以每多发一个系数只多保留约 15% 的能量：K = 3 时约 30%，K = 6 时也才 73%，不发满 8 个，曲线就贴不上。没有规律的数据，没有“大头”可以只发一点点。",
                    "Apart from k0, all the bars are about the same size (around ±50). So each extra coefficient adds only about 15% of the energy: about 30% at K = 3 and still only 73% at K = 6, and the curve never fits until all 8 are sent. Irregular data has no few big weights to send instead of the rest."),
                  set: { target: "[data-preset=noise]", value: "click" },
                },
                {
                  do: L("点“平坦”预设", "Click the Flat preset"),
                  see: L(
                    "只有 k0 不为 0（90.5），其他 7 根柱子都是 0。所以不管 K 是几（哪怕 K = 1），曲线都完全穿过每个点：平的一行就是图样 k0。",
                    "Only k0 is nonzero (90.5); the other seven bars are 0. So whatever K is (even K = 1), the curve passes exactly through every dot: a flat row is simply pattern k0."),
                  set: { target: "[data-preset=flat]", value: "click" },
                },
                {
                  do: L("然后把任意一个黑点往下拖很远（在它那一列里按住上下拖）", "Then drag any one dot far down (press anywhere in its column and move up or down)"),
                  see: L(
                    "只改了 1 个像素，8 根柱子全亮了：一个突兀的尖点需要所有图样一起来画，和噪声、边缘一样会把能量散开。点任意预设就能恢复。",
                    "You changed a single pixel and all 8 bars light up: a sudden spike needs every pattern to draw it, just like noise and edges, so its energy spreads out. Click any preset to reset."),
                },
              ],
              reassure: L(
                "不用看懂每个数字。只看两件事：绿线有没有贴住黑点，以及右边的柱子是不是接近 0。按钮“帮我操作”会替你完成每一步。",
                "You don't need to follow every number. Watch two things: does the green curve hug the dots, and are the bars on the right close to 0? The “Do it for me” buttons do each step for you."),
            })}
            <div class="toy-row">
              <div class="seg" role="group" aria-label="${L("预设", "Presets")}">
                ${Object.entries(presets).map(([key, [name]], i) => `<button type="button" data-preset="${key}" aria-pressed="${i === 2}">${pick(name)}</button>`).join("")}
              </div>
              <label><span>${L("只发送前 K 个系数", "Send only the first K coefficients")} <output></output></span><input type="range" min="1" max="8" value="3" data-keep></label>
            </div>
            <p class="muted" data-custom hidden style="margin:4px 0 0;font-size:.88rem">${L(
              "这是你自己拖出来的形状（所以没有预设按钮被选中）。点任意预设即可恢复。",
              "This is your own shape (so no preset is highlighted). Click any preset to reset.")}</p>
            ${legend([
              [swatch.dot, L("原始像素（在它那一列里上下拖动可修改）", "original pixel (drag up or down in its column to change it)")],
              [swatch.curve, L("用前 K 个系数重建", "rebuilt from the first K coefficients")],
              [swatch.err, L("误差：重建偏离原值多少", "error: how far the rebuild misses")],
            ])}
            <div data-plot></div>
            <p class="cells-title">${L(
              "DCT 系数：每根柱子 = 对应图样 k0…k7 的权重。和 JPEG 一样先减去 128，所以 k0 和“这一行平均比中灰（128）亮多少”成正比：k0 ≈ 2.83 × 这个差。例如“平坦”全是 160，比 128 亮 32，k0 = 32 × 2.83 ≈ 90.5。",
              "DCT coefficients: each bar is the weight of pattern k0…k7. As in JPEG, 128 is subtracted first, so k0 is proportional to how much brighter than mid-gray (128) the row is on average: k0 ≈ 2.83 × that difference. For example, Flat is 160 everywhere, 32 above 128, so k0 = 32 × 2.83 ≈ 90.5.")}</p>
            <div data-coef></div>
            ${legend([
              ["var(--green)", L("正权重（保留）", "positive weight (sent)")],
              ["#9c5a2e", L("负权重 = 图样上下翻转（保留）", "negative weight = pattern flipped upside down (sent)")],
              ["#c5d6cd", L("浅色 = 没发送，接收方当作 0", "faded = not sent; the receiver treats it as 0")],
            ])}
            <div class="stat-row" data-stats></div>
            <p class="explain" data-verdict aria-live="polite"></p>
          </div>
          <div class="toy" data-dct-2d-toy>
            <h3>${L("二维：JPEG 的 8×8 块", "In 2-D: JPEG's 8×8 blocks")}</h3>
            ${guide({
              shows: L(
                "JPEG 对 8×8 的像素块做同样的事，用 64 个二维图样。它不是“只发前 K 个”，而是按质量把每个系数除以一个步长再取整，小系数就变成 0（下一个模块细讲）。三个面板：左边是原像素块，中间是取整后的 64 个系数，右边是解码出来的块。",
                "JPEG does the same on 8×8 pixel blocks with 64 two-dimensional patterns. Instead of \"send the first K\", it divides every coefficient by a step set by the quality and rounds, so small ones become 0 (the next module covers this). Three panels: the input block, the 64 rounded coefficients, and the decoded block."),
              tries: [
                {
                  do: L("把 JPEG 质量拖到 95", "Drag JPEG quality up to 95"),
                  see: L(
                    "中间面板几乎全亮：64 个系数里 58 个非零，最大误差只有 4。质量高 = 步长小 = 保留几乎所有细节，但要存的数也多。",
                    "The middle panel lights up almost everywhere: 58 of 64 coefficients are nonzero and the max error is only 4. High quality means small steps, so nearly all detail survives, but there are many numbers to store."),
                  set: { target: "[data-dct-2d] input[type=range]", value: "95" },
                },
                {
                  do: L("把质量拖到 10", "Drag quality down to 10"),
                  see: L(
                    "只剩 8 个非零系数，全挤在左上角；重建图块变得模糊，最大误差 91。斜边需要很多高频图样，被取整成 0 后边缘就糊了。",
                    "Only 8 nonzero coefficients remain, all crowded into the top-left corner; the reconstruction becomes a blurry blob and the max error is 91. The diagonal edge needs many high-frequency patterns, and rounding them to 0 smears it."),
                  set: { target: "[data-dct-2d] input[type=range]", value: "10" },
                },
                {
                  do: L("质量保持 10，把示例换成“渐变”", "Keep quality at 10 and switch the sample to Gradient"),
                  see: L(
                    "只需要 2 个非零系数，最大误差 14，远好于斜边的 91。平滑的块只用左上角几个低频图样就够了，这就是 JPEG 对照片很有效的原因。",
                    "Just 2 nonzero coefficients and a max error of 14, far better than the edge's 91. A smooth block needs only a few low-frequency patterns in the top-left corner, which is why JPEG works so well on photos."),
                  set: { target: "[data-dct-2d] [data-sample]", value: "gradient" },
                },
                {
                  do: L("质量保持 10，把示例换成“细纹”", "Keep quality at 10 and switch the sample to Fine texture"),
                  see: L(
                    "变化很快，却只有 4 个非零系数，都在最上面一行。规则的条纹很接近少数几个余弦图样，所以很省；真正把系数散开的是斜边那种不规则的细节。不过最大误差 33，条纹被削弱了；把质量拉到 40 试试：9 个系数，误差降到 8。",
                    "It changes fast, yet only 4 coefficients are nonzero, all on the top row. Regular stripes closely match a few cosine patterns, so they stay cheap; what spreads coefficients out is irregular detail like the diagonal edge. The max error is still 33 because the stripes get weaker; try quality 40: 9 coefficients and the error drops to 8."),
                  set: { target: "[data-dct-2d] [data-sample]", value: "texture" },
                },
              ],
              reassure: L(
                "不用盯着每个格子。只看中间面板有多少格是亮的（亮 = 要存的数），以及重建图块还像不像原图块。",
                "No need to read every square. Just watch how many squares in the middle panel are lit (lit = a number to store) and whether the Reconstruction still looks like the Input block."),
            })}
            ${legend([
              ["#18292d", L("深色 = 0，几乎不花比特", "dark = 0, costs almost nothing")],
              ["#d3efa8", L("绿 = 正系数", "green = positive")],
              ["#ef9589", L("红 = 负系数", "red = negative")],
              ["<span style=\"display:inline-block;width:12px;height:12px;background:#9fbf86;outline:1px solid #fcfdfb;outline-offset:-1px;margin-right:4px;vertical-align:-1px\"></span>", L("白框 = 非零，要存下来", "white outline = nonzero, must be stored")],
              ["<span></span>", L("越亮 = 绝对值越大。左上角是平均亮度，往右是越来越快的左右变化，往下是越来越快的上下变化。",
                "brighter = larger. Top-left is the average brightness; further right = faster left–right change; further down = faster up–down change.")],
            ])}
            <div data-dct-2d></div>
            <p class="explain" data-verdict-2d aria-live="polite"></p>
          </div>`,

        build: `
          <div data-dct-how>${dctWalk.html()}</div>
          ${pseudo([
            "function DCT_2D(block[8][8]):            // separable: rows, then columns",
            "  for each row r: r ← DCT(r)",
            "  for each column col: col ← DCT(col)",
            "  return block",
          ], { id: "dct-2d" })}
          <p>${L(
            "二维 DCT 是“可分离”的：先对每一行做一维 DCT，再对每一列做一次，就得到 64 个二维系数。直接按二维公式算，每个系数要 N² = 64 次乘法；先行后列只需每个系数约 2N = 16 次。实际编码器还会利用余弦值之间的对称关系，把一次 8 点一维 DCT 的乘法从 64 次降到十来次（快速 DCT）。",
            "The 2-D DCT is separable: a 1-D DCT on every row, then on every column, gives the 64 two-dimensional coefficients. Straight from the 2-D formula each coefficient costs N² = 64 multiplications; rows-then-columns needs only about 2N = 16 per coefficient. Real encoders also exploit symmetries among the cosine values to cut an 8-point 1-D DCT from 64 multiplications to about a dozen (a fast DCT).")}</p>
          ${note("example", "<p>" + L(
            `余弦值是无理数，所以浮点 DCT 后取整就无法精确逆转，不能直接用于${term("lossless")}。binDCT 和 JPEG XR 用${term("integer-lifting")} 步骤近似这类变换，使整数输入精确可逆——lifting 的做法在“小波与 lifting”模块里一步步演示。`,
            `Cosines are irrational, so a floating-point DCT followed by rounding cannot be inverted exactly and is not directly usable for ${term("lossless")}. binDCT and JPEG XR approximate such transforms with ${term("integer-lifting", "integer lifting")} steps that are exactly reversible; the wavelet and lifting module walks through how lifting works.`) + "</p>")}`,

        remember: [
          L("DCT 把样本写成余弦图样的加权和；它是旋转，不丢信息。", "The DCT writes samples as a weighted sum of cosine patterns; it is a rotation and loses nothing."),
          L("平滑数据的能量集中在低频系数上，高频系数很小，量化后多为 0。", "For smooth data the energy sits in the low-frequency coefficients; high-frequency ones are small and mostly quantize to 0."),
          L("边缘和噪声会把能量散开，这时 DCT 的优势变小。", "Edges and noise spread the energy out, and the DCT's advantage shrinks."),
        ],

        check: [
          {
            q: L("一块里 8 个样本全是 100。哪些 DCT 系数不为 0？", "All 8 samples of a block equal 100. Which DCT coefficients are nonzero?"),
            options: [L("只有系数 0", "Only coefficient 0"), L("全部 8 个", "All 8"), L("只有系数 7", "Only coefficient 7")],
            answer: 0,
            why: L("平的一行和图样 k0 一模一样，和任何波浪形图样都毫不相像，所以只有 k0 不为 0。（如果像 JPEG 那样先减去 128，k0 会是负数，因为 100 比 128 暗；但它仍然不为 0。）",
              "A flat row looks exactly like pattern k0 and not at all like any wavy pattern, so only k0 is nonzero. (If 128 is subtracted first, as in JPEG, k0 is negative because 100 is darker than 128, but it is still nonzero.)"),
          },
          {
            q: L("保留全部 8 个系数、不做量化，重建结果和原样本相同吗？", "If we keep all 8 coefficients and do not quantize, is the reconstruction identical to the input?"),
            options: [L("相同（除了浮点舍入）", "Yes, apart from floating-point rounding"), L("不同，DCT 总会丢掉一些细节", "No, the DCT always discards some detail")],
            answer: 0,
            why: L("DCT 是可逆的旋转。丢信息的是之后的量化。", "The DCT is an invertible rotation. Information is lost only by the quantization that follows."),
          },
          {
            q: L("在上面的一维玩具里只保留前 K = 2 个系数，哪个预设保留的能量最多？", "In the 1-D toy above, keeping only the first K = 2 coefficients, which preset keeps the most energy?"),
            options: [L("渐变", "Ramp"), L("边缘", "Edge"), L("噪声", "Noise")],
            answer: 0,
            why: L("渐变几乎就是一个半周期的余弦（k = 1），前 2 个系数保留约 99% 的能量；边缘约 82%，噪声只有约 15%。", "A ramp looks almost exactly like the half-period cosine (k = 1), so 2 coefficients keep about 99% of its energy; the edge keeps about 82%, the noise only about 15%."),
          },
        ],
      };
    },

    mount(root) {
      dctWalk.mount(root.querySelector("[data-dct-how]"));
      const toy = root.querySelector("[data-dct-toy]");
      const keepSlider = toy.querySelector("[data-keep]");
      const plot = toy.querySelector("[data-plot]");
      let x = [...presets.bump[1]];
      let current = "bump"; // null once the learner drags a dot

      const draw = () => {
        const keep = Number(keepSlider.value);
        // Narrow screens: a narrower drawing so labels and dots stay readable.
        const narrow = plot.clientWidth > 0 && plot.clientWidth < 500;
        P.W = narrow ? 380 : 560;
        toy.querySelector("[data-custom]").hidden = current !== null;
        toy.querySelector("output").textContent = keep + " / 8";
        const X = dct(x.map(v => v - 128));
        plot.innerHTML = samplePlot(x, X, keep);
        const span = Math.max(1, ...X.map(Math.abs)) * 1.2; // symmetric axis leaves room for value labels
        toy.querySelector("[data-coef]").innerHTML = barChart(X.map(v => Math.round(v * 10) / 10), {
          min: -span,
          max: span,
          labels: X.map((_, k) => "k" + k),
          highlight: new Set(Array.from({ length: keep }, (_, k) => k)),
          height: 170,
          width: narrow ? 320 : 420,
          title: L("DCT 系数", "DCT coefficients"),
          format: v => fmt(v, 1),
        });
        // Grey out the bars that are dropped.
        toy.querySelectorAll("[data-coef] .bar-mark").forEach((bar, k) => { if (k >= keep) bar.style.opacity = 0.35; });
        const total = X.reduce((s, v) => s + v * v, 0);
        const kept = X.slice(0, keep).reduce((s, v) => s + v * v, 0);
        const recon = x.map((_, n) => clampPixel(128 + idctAt(X, n, keep)));
        const errors = x.map((v, n) => recon[n] - v);
        const maxErr = Math.max(...errors.map(Math.abs));
        const rmse = Math.sqrt(errors.reduce((s, e) => s + e * e, 0) / N);
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        toy.querySelector("[data-stats]").innerHTML =
          stat(term("dct-energy-kept", L("保留的能量", "Energy kept")), (total ? 100 * kept / total : 100).toFixed(1) + "%") +
          stat(L("最大像素误差", "Max pixel error"), maxErr) +
          stat(L("均方根误差 (RMSE)", "Root-mean-square error"), rmse.toFixed(1)) +
          stat(L("需要发送的系数", "Coefficients sent"), keep + " / 8");
        toy.querySelector("[data-verdict]").innerHTML = verdict(X, keep, maxErr);
      };

      // One plain sentence about what the current picture means.
      const verdict = (X, keep, maxErr) => {
        if (keep === N) return L(
          "8 个系数全部发送：曲线穿过每个黑点，误差为 0。DCT 本身不丢信息；只有少发系数才会丢。",
          "All 8 coefficients sent: the curve passes through every dot and the error is 0. The DCT alone loses nothing; loss only comes from sending fewer coefficients.");
        const r1 = v => Math.round(v * 10) / 10;
        const head = L("只发送 " + keep + " / 8 个数。", "Sending " + keep + " of 8 numbers. ");
        if (X.slice(keep).every(v => r1(v) === 0)) {
          let m = 0;
          X.forEach((v, k) => { if (r1(v) !== 0) m = k + 1; });
          m = Math.max(1, m);
          return head + L(
            "其余系数都正好是 0，所以这一行被完整重建，误差为 0。" +
              (m < keep ? (m === 1 ? "其实只有 k0 不为 0" : "其实只有前 " + m + " 个不为 0") + "，K = " + m + " 就已经够了。" : "") + (m === 1 ? "平的一行就是图样 k0。" : ""),
            "All the other coefficients are exactly 0, so the row is rebuilt perfectly." +
              (m < keep ? (m === 1 ? " In fact only k0 is nonzero" : " In fact only the first " + m + " are nonzero") + ", so K = " + m + " would already be enough." : "") +
              (m === 1 ? " A flat row is just pattern k0." : ""));
        }
        let j = keep;
        for (let k = keep; k < N; k++) if (Math.abs(X[k]) > Math.abs(X[j])) j = k;
        const dropped = "k" + j + " = " + fmt(r1(X[j]), 1);
        let text;
        if (maxErr <= 3) text = L(
          "曲线和每个黑点最多差 " + maxErr + " / 255，肉眼看不出：丢掉的系数都很小，最大的也只有 " + dropped + "。",
          "The curve is within " + maxErr + " of 255 of every dot, invisible to the eye: the dropped coefficients are tiny, the largest only " + dropped + ".");
        else if (maxErr <= 12) text = L(
          "很接近：最坏的像素差 " + maxErr + " / 255，在图像里很难看出。丢掉的最大系数是 " + dropped + "。",
          "Close: the worst pixel is off by " + maxErr + " of 255, hard to notice in a picture. The largest dropped coefficient is " + dropped + ".");
        else if (maxErr <= 25) text = L(
          "能看出来但大体没错：整体形状在，最坏的像素差 " + maxErr + " / 255。如果有陡峭的台阶，它旁边会出现上下抖动（振铃）。丢掉的最大系数是 " + dropped + "。",
          "Visible but roughly right: the overall shape is there, but the worst pixel is off by " + maxErr + " of 255. Next to a sharp step this shows up as wiggles (ringing). The largest dropped coefficient is " + dropped + ".");
        else text = L(
          "明显不对：最坏的像素差 " + maxErr + " / 255。丢掉的最大系数是 " + dropped + "，它那个图样的形状在重建里缺失了。把 K 调到 " + (j + 1) + " 就能把它加回来。",
          "Clearly wrong: the worst pixel is off by " + maxErr + " of 255. The largest dropped coefficient is " + dropped + ", so the shape of that pattern is missing. Raise K to " + (j + 1) + " to include it.");
        // Extra notes for the moments that look puzzling.
        const total = X.reduce((s, v) => s + v * v, 0);
        if (keep === 1 && Math.abs(X[0]) < 3 && total > 100) text += L(
          "这里 k0 几乎是 0，因为这一行的平均值几乎正好是中灰 128；它的形状全在后面的图样里，所以“保留的能量”接近 0%。",
          " k0 is almost 0 here because this row averages almost exactly mid-gray (128); all its shape is in the later patterns, which is why the energy kept is near 0%.");
        if (keep > 1 && r1(X[keep - 1]) === 0) text += current === "edge"
          ? L("注意 k" + (keep - 1) + " 是 0，所以 K = " + keep + " 和 K = " + (keep - 1) + " 结果一样：除了平均值，这个台阶的右半边是左半边上下翻转的镜像，所以 k2、k4、k6 都是 0，只有奇数号图样有用。",
            " Note that k" + (keep - 1) + " is 0, so K = " + keep + " gives the same result as K = " + (keep - 1) + ": apart from its average, the right half of this edge is the left half mirrored and flipped upside down, so k2, k4 and k6 are 0 and only the odd-numbered patterns matter.")
          : L("注意 k" + (keep - 1) + " 是 0，所以 K = " + keep + " 和 K = " + (keep - 1) + " 结果一样。",
            " Note that k" + (keep - 1) + " is 0, so K = " + keep + " gives the same result as K = " + (keep - 1) + ".");
        return head + text;
      };

      toy.querySelector(".seg").addEventListener("click", event => {
        const button = event.target.closest("[data-preset]");
        if (!button) return;
        x = [...presets[button.dataset.preset][1]];
        current = button.dataset.preset;
        toy.querySelectorAll("[data-preset]").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
        draw();
      });

      // Drag a sample: the wrapper stays in the DOM while the SVG inside is redrawn.
      let dragging = null;
      const sampleFromEvent = event => {
        const svg = plot.querySelector("svg");
        const box = svg.getBoundingClientRect();
        const vx = (event.clientX - box.left) * P.W / box.width;
        const vy = (event.clientY - box.top) * P.H / box.height;
        const n = Math.max(0, Math.min(N - 1, Math.round((vx - P.left) / ((P.W - P.left - P.right) / N) - 0.5)));
        const value = Math.max(0, Math.min(255, Math.round(255 - (vy - P.top) / (P.H - P.top - P.bottom) * 255)));
        return { n, value };
      };
      plot.addEventListener("pointerdown", event => {
        const { n, value } = sampleFromEvent(event);
        dragging = n;
        plot.setPointerCapture(event.pointerId);
        x[n] = value;
        current = null;
        toy.querySelectorAll("[data-preset]").forEach(b => b.setAttribute("aria-pressed", "false"));
        draw();
      });
      plot.addEventListener("pointermove", event => {
        if (dragging === null) return;
        x[dragging] = sampleFromEvent(event).value;
        draw();
      });
      const stopDrag = () => { dragging = null; };
      plot.addEventListener("pointerup", stopDrag);
      plot.addEventListener("pointercancel", stopDrag);

      keepSlider.addEventListener("input", draw);
      draw();
      // Redraw at the right width after a rotation or resize.
      let lastWidth = plot.clientWidth;
      window.addEventListener("resize", () => {
        if (!plot.isConnected || Math.abs(plot.clientWidth - lastWidth) < 40) return;
        lastWidth = plot.clientWidth;
        draw();
      });
      const lab = root.querySelector("[data-dct-2d]");
      siteLab(lab, "dct");
      // Keep the three panels side by side even on a phone, so Input and Reconstruction can be compared.
      const grid = lab.querySelector(".sample-grid");
      if (grid) grid.style.gridTemplateColumns = "repeat(3, minmax(0, 1fr))";
      const coefCanvas = lab.querySelectorAll(".sample-grid canvas")[1];
      const readout = document.createElement("p");
      readout.className = "muted";
      readout.style.cssText = "margin:6px 0 0;font-size:.88rem;min-height:1.4em";
      const readoutHint = L("把鼠标移到（或点一下）中间面板的某一格，就能看到它的数值。",
        "Point at (or tap) a square in the middle panel to see its value.");
      readout.textContent = readoutHint;
      grid?.after(readout);
      let shown = Array.from({ length: N }, () => Array(N).fill(0));
      // Redraw the coefficient panel larger, with a minimum brightness and an outline, so every nonzero cell is easy to spot and count.
      const drawCoefficients = coefficients => {
        if (!coefCanvas) return;
        const cell = 8, size = N * cell;
        coefCanvas.width = size;
        coefCanvas.height = size;
        const g = coefCanvas.getContext("2d");
        if (!g) return;
        g.fillStyle = "#18292d";
        g.fillRect(0, 0, size, size);
        coefficients.forEach((row, v) => row.forEach((value, u) => {
          const x0 = u * cell, y0 = v * cell;
          if (!value) {
            g.strokeStyle = "#26393d";
            g.lineWidth = 1;
            g.strokeRect(x0 + 0.5, y0 + 0.5, cell - 1, cell - 1);
            return;
          }
          const strength = 0.55 + 0.45 * Math.min(1, Math.log1p(Math.abs(value)) / 5);
          const tint = value < 0 ? [239, 149, 137] : [211, 239, 168];
          const rgb = [24, 41, 45].map((c, k) => Math.round(c + strength * (tint[k] - c)));
          g.fillStyle = "rgb(" + rgb.join(",") + ")";
          g.fillRect(x0, y0, cell, cell);
          g.strokeStyle = "#fcfdfb";
          g.lineWidth = 1;
          g.strokeRect(x0 + 0.5, y0 + 0.5, cell - 1, cell - 1);
        }));
      };
      const showCell = event => {
        const box = coefCanvas.getBoundingClientRect();
        const u = Math.min(N - 1, Math.max(0, Math.floor((event.clientX - box.left) / box.width * N)));
        const v = Math.min(N - 1, Math.max(0, Math.floor((event.clientY - box.top) / box.height * N)));
        const value = shown[v][u];
        const place = u === 0 && v === 0 ? L("（左上角：平均亮度）", " (top-left: the average brightness)") : "";
        const text = L("第 " + v + " 行，第 " + u + " 列" + place + "：取整后的值 = " + value + (value ? "，要存下来。" : "，是 0，几乎不占空间。"),
          "Row " + v + ", column " + u + place + ": rounded value = " + value + (value ? ", so it must be stored." : ", which is 0 and nearly free."));
        readout.textContent = text;
        coefCanvas.title = text;
      };
      if (coefCanvas) {
        coefCanvas.style.cursor = "crosshair";
        coefCanvas.addEventListener("pointermove", showCell);
        coefCanvas.addEventListener("pointerdown", showCell);
        coefCanvas.addEventListener("pointerleave", event => { if (event.pointerType === "mouse") readout.textContent = readoutHint; });
      }
      // Explain the 2-D lab's current state in words (uses the same helpers as the lab).
      const explain2d = () => {
        const out = root.querySelector("[data-verdict-2d]");
        if (typeof jpegBlock !== "function") { out.remove(); return; }
        const quality = Number(lab.querySelector("input[type=range]").value);
        const source = sampleBlock(lab.querySelector("[data-sample]").value);
        const { coefficients, decoded } = jpegBlock(source, quality);
        const kept = coefficients.flat().filter(Boolean).length;
        shown = coefficients;
        drawCoefficients(coefficients);
        const err = maxError(source, decoded);
        const reach = Math.max(0, ...coefficients.flatMap((row, v) => row.map((value, u) => value ? u + v : 0)));
        const sampleName = lab.querySelector("[data-sample]").value;
        const where = reach <= 5
          ? L("它们都挤在左上角（低频）。", "They all sit near the top-left corner (low frequencies). ")
          : sampleName === "texture" ? L("有些在最上面一行的最右边（高频）：那是快速的左右明暗条纹。", "Some sit at the far right of the top row (high frequencies): those are the fast left–right stripes. ")
          : L("有些一直延伸到离左上角很远的地方（高频），因为这块有锐利或细密的变化。", "Some reach far from the top-left corner (high frequencies) because this block has sharp or fine detail. ");
        const look = err <= 4 ? L("几乎看不出差别", "practically invisible")
          : err <= 15 ? L("轻微变化", "a slight change")
          : L("明显可见，对比原图块和重建图块", "clearly visible: compare the input block with the reconstruction");
        const textureNote = sampleName === "texture" ? L(
          "为什么“细纹”这么省？它是很规则的条纹（一列亮一列暗），和少数几个余弦图样（最上面一行和最左边一列）很接近，所以虽然变化很快，也只需要几个系数。真正把能量散开的是不规则的细节，比如斜边和噪声。",
          " Why is Fine texture so cheap? It is a regular stripe pattern (columns alternate bright and dark) that closely matches just a few cosine patterns (along the top row and left column), so it needs only a few coefficients even though it changes fast. What spreads energy out is irregular detail, such as the diagonal edge or noise.") : "";
        out.innerHTML = L(
          "质量 " + quality + "：64 个系数里 " + kept + " 个非零，另外 " + (64 - kept) + " 个取整成 0，几乎不占空间。" + where + "最大像素误差 " + err + " / 255（" + look + "）。" + textureNote,
          "Quality " + quality + ": " + kept + " of 64 coefficients are nonzero; the other " + (64 - kept) + " rounded to 0 and take almost no space. " + where + "Max pixel error " + err + " of 255 (" + look + ")." + textureNote);
      };
      lab.addEventListener("input", explain2d);
      lab.addEventListener("change", explain2d);
      explain2d();
    },
  });
})();
