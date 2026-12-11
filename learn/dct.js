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
    bump: [["缓坡", "Smooth bump"], [70, 95, 130, 160, 170, 155, 120, 90]],
    edge: [["边缘", "Edge"], [50, 50, 50, 50, 200, 200, 200, 200]],
    noise: [["噪声", "Noise"], [120, 200, 60, 180, 90, 220, 40, 150]],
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
  function samplePlot(x, X, keep) {
    const W = 560, H = 220, left = 34, right = 12, top = 10, bottom = 24;
    const px = t => left + (t + 0.5) * (W - left - right) / N;
    const py = v => top + (255 - v) / 255 * (H - top - bottom);
    let svg = "";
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
      svg += '<line x1="' + px(n) + '" x2="' + px(n) + '" y1="' + py(v) + '" y2="' + py(r) + '" stroke="#c9906f" stroke-width="1.5" stroke-dasharray="3 2"/>' +
        '<circle cx="' + px(n) + '" cy="' + py(v) + '" r="7" fill="#17282d" stroke="#fcfdfb" stroke-width="2" style="cursor:ns-resize"/>' +
        '<text class="muted" x="' + px(n) + '" y="' + (H - 6) + '" text-anchor="middle">n=' + n + "</text>";
    });
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' +
      L("样本与重建曲线", "Samples and reconstruction") + '" style="touch-action:none;max-width:none">' + svg + "</svg>";
  }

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
    needs: ["pipeline"],
    milestones: ["dct", "jpeg", "bindct", "jpeg-xr"],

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
            <p class="toy-hint">${L(
              "上下拖动黑点来改变样本，或选一个预设。绿色曲线是只用前 K 个系数重建的结果。和 JPEG 一样，先把样本减去 128，所以系数 0 表示“比中灰亮多少”。",
              "Drag the black dots up or down, or pick a preset. The green curve is the reconstruction from only the first K coefficients. As in JPEG, 128 is subtracted first, so coefficient 0 measures brightness relative to mid-gray.")}</p>
            <div class="toy-row">
              <div class="seg" role="group" aria-label="${L("预设", "Presets")}">
                ${Object.entries(presets).map(([key, [name]], i) => `<button type="button" data-preset="${key}" aria-pressed="${i === 2}">${pick(name)}</button>`).join("")}
              </div>
              <label><span>${L("保留前 K 个系数", "Keep the first K coefficients")} <output></output></span><input type="range" min="1" max="8" value="3" data-keep></label>
            </div>
            <div data-plot></div>
            <p class="cells-title">${L("DCT 系数（深色 = 保留）", "DCT coefficients (dark = kept)")}</p>
            <div data-coef></div>
            <div class="stat-row" data-stats></div>
          </div>
          <div class="toy">
            <h3>${L("二维：JPEG 的 8×8 块", "In 2-D: JPEG's 8×8 blocks")}</h3>
            <p class="toy-hint">${L(
              "JPEG 对 8×8 的块做同样的事，用 64 个二维图样。它不直接“保留前 K 个”，而是用质量参数决定每个系数的量化步长（见下一个模块）。",
              "JPEG does the same on 8×8 blocks with 64 two-dimensional patterns. Instead of \"keep the first K\", a quality setting decides the quantization step for every coefficient (see the next module).")}</p>
            <div data-dct-2d></div>
          </div>`,

        build: `
          <p>${L(
            "系数 X[k] 就是输入和第 k 个基函数的“相似度”（内积）：逐点相乘再求和。因子 c(k) 让每个基函数的长度为 1，这样逆变换就是同一组图样的加权和。k = 0 时余弦恒为 1，所以 X[0] = √N × 平均值（N = 8 时约为 2.83 × 平均值）。",
            "Coefficient X[k] is the similarity (inner product) between the input and basis function k: multiply point by point and add up. The factor c(k) gives every basis function length 1, so the inverse is simply the weighted sum of the same patterns. For k = 0 the cosine is always 1, so X[0] = √N × the average (about 2.83 × the average when N = 8).")}</p>
          ${pseudo([
            "c(k) = √(1/N) if k = 0 else √(2/N)        // normalization → orthonormal",
            "",
            "function DCT(x[0..N−1]):                  // N = 8 in JPEG",
            "  for k ← 0 to N−1:",
            "    X[k] ← c(k) · Σₙ x[n] · cos(π·(2n+1)·k / 2N)",
            "  return X",
            "",
            "function IDCT(X[0..N−1]):",
            "  for n ← 0 to N−1:",
            "    x[n] ← Σₖ c(k) · X[k] · cos(π·(2n+1)·k / 2N)",
            "  return x",
            "",
            "function DCT_2D(block[8][8]):            // separable: rows, then columns",
            "  for each row r: r ← DCT(r)",
            "  for each column col: col ← DCT(col)",
            "  return block",
          ])}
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
            why: L("平的信号就是基函数 0 的倍数，和其他振荡图样的内积都是 0。", "A flat signal is a multiple of basis function 0; its inner product with every oscillating pattern is 0."),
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
            why: L("渐变几乎就是一个半周期的余弦（k = 1），前 2 个系数保留约 99% 的能量；边缘约 82%，噪声不到 2%。", "A ramp looks almost exactly like the half-period cosine (k = 1), so 2 coefficients keep about 99% of its energy; the edge keeps about 82%, the noise under 2%."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-dct-toy]");
      const keepSlider = toy.querySelector("[data-keep]");
      const plot = toy.querySelector("[data-plot]");
      let x = [...presets.bump[1]];

      const draw = () => {
        const keep = Number(keepSlider.value);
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
          stat(L("保留的能量", "Energy kept"), (total ? 100 * kept / total : 100).toFixed(1) + "%") +
          stat(L("最大像素误差", "Max pixel error"), maxErr) +
          stat(L("均方根误差 (RMSE)", "Root-mean-square error"), rmse.toFixed(1)) +
          stat(L("需要发送的系数", "Coefficients sent"), keep + " / 8");
      };

      toy.querySelector(".seg").addEventListener("click", event => {
        const button = event.target.closest("[data-preset]");
        if (!button) return;
        x = [...presets[button.dataset.preset][1]];
        toy.querySelectorAll("[data-preset]").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
        draw();
      });

      // Drag a sample: the wrapper stays in the DOM while the SVG inside is redrawn.
      let dragging = null;
      const sampleFromEvent = event => {
        const svg = plot.querySelector("svg");
        const box = svg.getBoundingClientRect();
        const vx = (event.clientX - box.left) * 560 / box.width;
        const vy = (event.clientY - box.top) * 220 / box.height;
        const n = Math.max(0, Math.min(N - 1, Math.round((vx - 34) / ((560 - 46) / N) - 0.5)));
        const value = Math.max(0, Math.min(255, Math.round(255 - (vy - 10) / (220 - 34) * 255)));
        return { n, value };
      };
      plot.addEventListener("pointerdown", event => {
        const { n, value } = sampleFromEvent(event);
        dragging = n;
        plot.setPointerCapture(event.pointerId);
        x[n] = value;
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
      siteLab(root.querySelector("[data-dct-2d]"), "dct");
    },
  });
})();
