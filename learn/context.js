"use strict";

defineTerms({
  "context-model": {
    zh: ["上下文建模", "根据当前位置周围已解码的数据（“上下文”，例如邻域是平坦还是有边缘）选用不同的概率表，而不是全图共用一张。"],
    en: ["Context modeling", "Choosing a different probability table depending on already-decoded data around the current position (the context, such as whether the neighborhood is flat or busy), instead of one table for the whole image."],
  },
  "adaptive-model": {
    zh: ["自适应模型", "边编码边更新的概率模型：每编码一个符号就把它的计数加一。解码器做完全相同的更新，所以不需要传概率表。"],
    en: ["Adaptive model", "A probability model that updates as it codes: after each symbol, that symbol's count goes up by one. The decoder makes the identical update, so no probability table has to be sent."],
  },
  "context-dilution": {
    zh: ["上下文稀释", "上下文分得太细时，每个上下文里见到的样本太少，概率估计不准，学习成本反而超过了区分上下文带来的好处。"],
    en: ["Context dilution", "When contexts are split too finely, each one sees too few samples to estimate its probabilities well, and the cost of learning outweighs the benefit of telling situations apart."],
  },
  "local-activity": {
    zh: ["局部活跃度", "衡量邻域有多“忙”的一个数，这里用 |W−NW| + |N−NW|（W、N、NW 分别是左、上、左上的已解码邻居）：平坦区域接近 0，边缘和纹理处很大。"],
    en: ["Local activity", "A number measuring how busy the neighborhood is; here |W−NW| + |N−NW|, where W, N, NW are the decoded left, upper, and upper-left neighbors. It is near 0 in flat areas and large at edges and texture."],
  },
});

(() => {
  const S = 24, LIM = 16, K = 2 * LIM + 1;
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  const noise = (x, y, a) => ((Math.imul(x + 3, 73856093) ^ Math.imul(y + 11, 19349663)) >>> 0) % (2 * a + 1) - a;
  const img = Array.from({ length: S }, (_, y) => Array.from({ length: S }, (_, x) => {
    if (Math.abs(x - y - 2) <= 1 && x >= 12) return 235;
    if (x >= 13) return clamp(150 + noise(x, y, 10));
    if (y < 12) return 70;
    return 40 + 4 * x + 3 * y;
  }));
  const med = (W, N, NW) => NW >= Math.max(W, N) ? Math.min(W, N) : NW <= Math.min(W, N) ? Math.max(W, N) : W + N - NW;

  // Residuals (MED, clipped to ±16 for a small alphabet) and local activity per pixel.
  const residuals = [], activity = [], preds = [];
  img.forEach((row, y) => row.forEach((v, x) => {
    let p, a = 0;
    if (!x && !y) p = 128;
    else if (!y) { p = row[x - 1]; a = x > 1 ? 2 * Math.abs(row[x - 1] - row[x - 2]) : 0; }
    else if (!x) { p = img[y - 1][x]; a = y > 1 ? 2 * Math.abs(img[y - 1][0] - img[y - 2][0]) : 0; }
    else {
      p = med(row[x - 1], img[y - 1][x], img[y - 1][x - 1]);
      a = Math.abs(row[x - 1] - img[y - 1][x - 1]) + Math.abs(img[y - 1][x] - img[y - 1][x - 1]);
    }
    residuals.push(Math.max(-LIM, Math.min(LIM, v - p)));
    activity.push(a);
    preds.push(p);
  }));
  const bin3 = a => a <= 2 ? 0 : a <= 12 ? 1 : 2;
  const maxA = Math.max(...activity);
  const ks = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96];
  const binK = k => a => Math.min(k - 1, Math.floor(k * Math.log2(1 + a) / Math.log2(2 + maxA)));

  // Per-symbol costs (bits) for an adaptive model with one table per context.
  function adaptiveCosts(bin) {
    const tables = {};
    return residuals.map((s, i) => {
      const t = tables[bin(activity[i])] ??= Array(K).fill(1);
      const total = t.reduce((x, y) => x + y, 0);
      const cost = -Math.log2(t[s + LIM] / total);
      t[s + LIM]++;
      return cost;
    });
  }
  function staticCosts() {
    const c = counts(residuals);
    return residuals.map(s => -Math.log2(c.get(s) / residuals.length));
  }

  const colors = { fixed: "#b9832f", static: "#8a979e", adaptive: "#4670a7", context: "#265d49" };
  const dashes = { fixed: "2 4", static: "7 5" };

  // series: per-pixel costs for each model; fixed: bits per pixel of the fixed-length code (drawn as a straight dotted line).
  function cumulativeChart(series, fixed) {
    const w = 620, h = 210, pad = { l: 56, r: 12, t: 10, b: 26 };
    const n = residuals.length;
    const totals = Object.values(series).map(c => c.reduce((a, b) => a + b, 0)).concat(fixed * n);
    const max = Math.ceil(Math.max(...totals) / 500) * 500;
    const x = i => pad.l + i / (n - 1) * (w - pad.l - pad.r);
    const y = v => pad.t + (1 - v / max) * (h - pad.t - pad.b);
    let grid = "";
    for (let v = 0; v <= max; v += 500) grid += `<line class="grid" x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text class="muted" x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    grid += `<text class="muted" transform="translate(12 ${(pad.t + h - pad.b) / 2}) rotate(-90)" text-anchor="middle">${L("累计比特", "total bits")}</text>`;
    grid += `<text class="muted" x="${x(n / 2)}" y="${h - 6}" text-anchor="middle">${L("已编码的像素（光栅顺序）→", "pixels coded so far (raster order) →")}</text>`;
    const lines = Object.entries(series).map(([key, costs]) => {
      let acc = 0;
      const pts = costs.map((c, i) => (acc += c, x(i).toFixed(1) + "," + y(acc).toFixed(1))).join(" ");
      return `<polyline fill="none" stroke="${colors[key]}" stroke-width="2"${dashes[key] ? ` stroke-dasharray="${dashes[key]}"` : ""} points="${pts}"/>`;
    }).join("") + `<line stroke="${colors.fixed}" stroke-width="2" stroke-dasharray="${dashes.fixed}" x1="${x(0)}" y1="${y(fixed)}" x2="${x(n - 1)}" y2="${y(fixed * n)}"/>`;
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${L("累计比特数", "Cumulative bits")}">${grid}${lines}</svg>`;
  }

  // Bars of extra bits per k; the selected bar is dark and outlined, the best bar gets a ★ and a minimum height.
  function dilutionChart(extras, j, bestIndex) {
    const w = 400, h = 190, pad = { l: 6, r: 6, t: 20, b: 40 };
    const n = extras.length, slot = (w - pad.l - pad.r) / n, barW = slot * 0.72;
    const max = Math.max(...extras) || 1;
    const base = h - pad.b;
    let marks = `<line class="baseline" x1="${pad.l}" x2="${w - pad.r}" y1="${base}" y2="${base}"/>`;
    extras.forEach((v, i) => {
      const x = pad.l + i * slot + (slot - barW) / 2, cx = (x + barW / 2).toFixed(1);
      const bh = Math.max(3, v / max * (base - pad.t)), sel = i === j;
      marks += `<rect x="${x.toFixed(1)}" y="${(base - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${sel ? "var(--green)" : "#a9c6b6"}"${sel ? ' stroke="#d2232a" stroke-width="2"' : ""}><title>k=${ks[i]}: +${v}</title></rect>`;
      marks += `<text x="${cx}" y="${(base - bh - 4).toFixed(1)}" text-anchor="middle" style="font:${sel ? "700 " : ""}11px var(--mono);fill:var(--ink)">${i === bestIndex ? "★0" : "+" + v}</text>`;
      marks += `<text x="${cx}" y="${base + 16}" text-anchor="middle" style="font:${sel ? "700 " : ""}14px var(--mono);fill:${sel ? "var(--ink)" : "var(--muted)"}">${ks[i]}</text>`;
    });
    marks += `<text x="${w / 2}" y="${h - 4}" text-anchor="middle" style="font:12px var(--sans, sans-serif);fill:var(--muted)">${L("上下文个数 k →", "number of contexts k →")}</text>`;
    return `<svg class="chart" style="max-width:560px" viewBox="0 0 ${w} ${h}" role="img" aria-label="${L("比最佳 k 多花的比特", "Extra bits vs the best k")}">${marks}</svg>`;
  }

  const ctxColors = [[214, 236, 205], [127, 168, 148], [38, 93, 73]];
  const rgb = c => "rgb(" + c.join(",") + ")";
  const Z = 10; // canvas pixels per image pixel, so the selected pixel can be outlined

  // Draw the image and the context map; outline the selected pixel (index sel) in both.
  function paintMaps(toy, sel) {
    const [a, b] = toy.querySelectorAll("[data-map]");
    [[a, v => [v, v, v]], [b, (_, i) => ctxColors[bin3(activity[i])]]].forEach(([canvas, color]) => {
      canvas.width = S * Z; canvas.height = S * Z;
      const g = canvas.getContext("2d");
      if (!g) return;
      img.flat().forEach((v, i) => {
        g.fillStyle = rgb(color(v, i));
        g.fillRect((i % S) * Z, Math.floor(i / S) * Z, Z, Z);
      });
      const sx = sel % S, sy = Math.floor(sel / S);
      if (sx && sy) { // shade the three neighbors the context looks at
        g.strokeStyle = "#e0a100"; g.lineWidth = 2;
        [[sx - 1, sy], [sx, sy - 1], [sx - 1, sy - 1]].forEach(([x, y]) => g.strokeRect(x * Z + 1, y * Z + 1, Z - 2, Z - 2));
      }
      g.strokeStyle = "#d2232a"; g.lineWidth = 3;
      g.strokeRect(sx * Z + 1.5, sy * Z + 1.5, Z - 3, Z - 3);
    });
  }

  // Tiny step-through example: alphabet −2..2, two contexts.
  const walkSymbols = [0, 0, 0, -1, 0, 2, -2, 1, -2, 0, 0, 1, 0, 2, -1, -2];
  const walkContexts = ["F", "F", "F", "F", "F", "B", "B", "B", "B", "F", "F", "F", "F", "B", "B", "B"];
  const alphabet = [-2, -1, 0, 1, 2];
  function walkSteps() {
    const tables = { F: [1, 1, 1, 1, 1], B: [1, 1, 1, 1, 1] };
    const shared = [1, 1, 1, 1, 1];
    let bits = 0, sharedBits = 0;
    const snap = extra => ({ tables: { F: [...tables.F], B: [...tables.B] }, bits, sharedBits, ...extra });
    const steps = [snap({ i: -1, phase: "init" })];
    walkSymbols.forEach((s, i) => {
      const c = walkContexts[i], t = tables[c], k = alphabet.indexOf(s);
      const total = t.reduce((a, b) => a + b, 0);
      const p = t[k] / total;
      const sharedP = shared[k] / shared.reduce((a, b) => a + b, 0);
      bits += -Math.log2(p);
      sharedBits += -Math.log2(sharedP);
      steps.push(snap({ i, phase: "code", c, s, k, count: t[k], total, p, sharedP }));
      t[k]++;
      shared[k]++;
      steps.push(snap({ i, phase: "update", c, s, k }));
    });
    return steps;
  }

  registerModule({
    id: "context",
    part: "lossless",
    order: 2,
    track: "prediction",
    title: ["上下文与自适应概率", "Context and adaptive probabilities"],
    summary: [
      "残差的概率取决于局部情况：平坦处几乎总是 0，边缘处则很分散。按情况分开统计，并边编码边学习。",
      "How likely each residual is depends on the local situation: almost always 0 in flat areas, widely spread at edges. Keep separate statistics per situation, and learn them while coding.",
    ],
    tldr: [
      "预测之后，差值大多接近 0，但有多接近取决于位置：平坦的天空里几乎总是 0，树叶里则可能是 ±10 以内的任何数。只用一套概率，两种地方都不合适，而概率不准就要多花比特。所以编码器先看看当前像素周围已经解码的像素，判断这里属于哪一类（平坦、中等还是杂乱），再给每一类分别统计。这些统计不用传送：两边都从相同的计数开始，每处理完一个符号就加一，所以编码器和解码器手里的表始终一样，而且越用越准。代价是每张表都要先从例子里学习，如果分类太多，每一类见到的像素太少，学习的成本就会吃掉省下的比特。",
      "After prediction most differences are close to 0, but how close depends on the place: in a flat sky they are almost always exactly 0, while among leaves they can be anything within ±10. One shared set of probabilities suits neither, and inaccurate probabilities cost extra bits. So the codec first looks at the already decoded pixels around the current one, decides what kind of place this is (flat, medium or busy), and keeps separate statistics for each kind. These statistics never have to be sent. Both sides start from the same counts and add one after every symbol, so the encoder and decoder always hold identical tables, and the tables get more accurate as they go. The catch is that each table has to learn from examples first. With too many kinds of place, each one sees too few pixels, and the cost of learning eats up the savings.",
    ],
    needs: ["prediction"],
    milestones: ["calic", "jpeg-ls", "pixelcnn"],

    render() {
      return {
        idea: `
          <p>${L(
            `${term("entropy")}告诉我们：平均码长取决于${term("probability-model")}有多准。预测之后，最简单的模型是全图共用一张${term("residual", "残差")}${term("histogram")}。但这张表把两种很不同的地方混在了一起：在平坦的天空里，残差几乎总是 0；在树叶纹理里，残差在 ±10 之间到处都是。混在一起的表对两边都不准。`,
            `${term("entropy", "Entropy")} tells us that the average code length depends on how accurate the ${term("probability-model")} is. After prediction, the simplest model is one ${term("residual")} ${term("histogram")} shared by the whole image. But that table mixes two very different places: in a flat sky the residual is almost always 0, while in foliage it lands anywhere within ±10. A blended table is wrong for both.`)}</p>
          <p>${L(
            `${term("context-model")}的办法是：先用已解码的邻居（${term("causal-neighborhood")}）判断“现在是哪种情况”，再查这种情况专属的概率表。这里用${term("local-activity")} |W−NW| + |N−NW| 把每个像素归为平坦、中等或繁忙三类。`,
            `${term("context-model", "Context modeling")} fixes this: first use the decoded neighbors (the ${term("causal-neighborhood")}) to decide what kind of place this is, then look up the probability table for that kind of place. Here ${term("local-activity")} |W−NW| + |N−NW| sorts each pixel into flat, medium, or busy.`)}</p>
          <p>${L(
            `概率表从哪来？${term("adaptive-model")}的回答是：边编码边数。每个计数从 1 开始（这样没见过的值也有非零概率），每编码一个符号就把它的计数加一。解码器解出同一个符号后做同样的更新，所以两边的表始终一致，一个字节的表也不用传。`,
            `Where do the tables come from? An ${term("adaptive-model")} answers: count as you go. Every count starts at 1 (so unseen values still get a nonzero probability), and after coding a symbol its count goes up by one. After decoding that same symbol, the decoder makes the same update, so both sides always hold identical tables and none has to be transmitted.`)}</p>
          ${note("key", "<p>" + L(
            "上下文必须只用已解码的数据来计算，否则解码器选不出同一张表。这和预测的“因果”规则是同一条规则。",
            "The context must be computed from already-decoded data only, or the decoder could not pick the same table. It is the same causality rule as for prediction.") + "</p>")}`,

        play: `
          <div class="toy" data-ctx-toy>
            ${guide({
              shows: L("同一个残差值，在平坦处便宜、在繁忙处昂贵。给每种“情况”（上下文）一张自己的概率表，总比特数会明显下降。",
                "The same residual value is cheap in flat places and expensive in busy ones. Giving each kind of place (each context) its own probability table cuts the total bits noticeably."),
              tries: [
                { do: L("点“平坦处的像素”，读下面的说明框。", "Click “A flat pixel” and read the box below the pictures."),
                  see: L("红框是这个像素，橙框是它的三个邻居，全都是 70。活跃度 = 0，归为“平坦”。残差是 0，用平坦专属的表只要 0.36 比特，一张共享表要 0.95 比特：平坦表“确信”这里是 0。",
                    "The red square is the pixel and the orange squares are its three neighbors, all 70. Activity is 0, so it counts as flat. The residual is 0 and costs only 0.36 bits with the flat table versus 0.95 bits with one shared table: the flat table is confident a 0 is coming."),
                  set: { target: '[data-pick="flat"]', value: "click" } },
                { do: L("再点“繁忙处的 0”。", "Now click “A 0 in a busy spot”."),
                  see: L("残差是 0，但它在繁忙处（活跃度 29），繁忙表觉得 0 不太可能，要花 5.39 比特，反而比共享表（1.02）贵。上下文是一种“押注”：偶尔押错，但全图加起来赢得多（见下面的总数）。",
                    "The residual is 0, but it sits in a busy spot (activity 29). The busy table thinks 0 is unlikely and pays 5.39 bits, more than the shared table's 1.02. A context is a bet: it loses now and then, but over the whole image it wins by a lot (see the totals below)."),
                  set: { target: '[data-pick="busyzero"]', value: "click" } },
                { do: L("在任一张图上随便点一个像素。", "Click any pixel in either picture."),
                  see: L("说明框会更新：邻居、活跃度、属于哪个上下文、残差，以及两种模型各花多少比特。左边平坦和渐变区大多不到 1 比特，右边纹理区要好几比特。越靠下的像素往往越便宜一点，因为那时表已经学到更多。纹理里那条亮线的中心会显示为“平坦”：它的三个邻居也都在亮线上（都是 235），所以局部看确实是平的。",
                    "The box updates with the neighbors, the activity, which context it falls in, the residual, and what each model pays. Most of the flat and gradient left side costs under 1 bit; the textured right side costs several bits. Pixels further down tend to be a little cheaper, because the tables have learned more by then. The middle of the bright line in the texture shows as flat: its three neighbors are on the line too (all 235), so locally it really is flat.") },
                { do: L("往下看四个总数和累计曲线。", "Scroll down to the four totals and the cumulative curves."),
                  see: L("定长 2906 → 一张自适应表 2140 → 加 3 个上下文 1690 比特。深绿线（分上下文）一直在最下面。灰色虚线（静态表 2050）比一张自适应表略好，只是因为它“作弊”：事先知道最终计数，而且没算传表的成本。",
                    "Fixed length 2906 → one adaptive table 2140 → with 3 contexts 1690 bits. The dark green line (per-context) stays lowest the whole way. The gray dashed line (static table, 2050) is a bit better than one adaptive table only because it cheats: it knows the final counts in advance and does not pay to send them."),
                },
              ],
              reassure: L("不需要看懂每个数字。只要记住：先看邻居判断“这是哪种地方”，再用那种地方的统计。", "You don't need to follow every number. The one idea: look at the neighbors to decide what kind of place this is, then use that kind of place's statistics."),
            })}
            <p class="toy-hint">${L(
              `一张 24×24 的小图：左上平坦，左下渐变，右边是噪声纹理和一条亮线。残差由${term("med-predictor")}算出，并截到 ±16（33 个符号；真实编码器会对更大的值另发“转义码”）。`,
              `A 24×24 image: flat at top left, a gradient at bottom left, and noisy texture with a bright line on the right. Residuals come from the ${term("med-predictor")}, clipped to ±16 (33 symbols; a real coder would send larger values with an escape code).`)}</p>
            <div class="seg" role="group" aria-label="${L("选一个像素", "Pick a pixel")}">${[
              ["flat", L("平坦处的像素", "A flat pixel")],
              ["gradient", L("渐变处的像素", "A gradient pixel")],
              ["busy", L("繁忙处的像素", "A busy pixel")],
              ["busyzero", L("繁忙处的 0", "A 0 in a busy spot")],
            ].map(([k, t]) => `<button type="button" data-pick="${k}">${t}</button>`).join("")}</div>
            <div class="sample-grid" style="max-width:420px;margin-top:10px">
              <figure><canvas data-map role="img" aria-label="${L("图像", "Image")}" style="cursor:crosshair"></canvas><figcaption>${L("图像（点一个像素）", "Image (click a pixel)")}</figcaption></figure>
              <figure><canvas data-map role="img" aria-label="${L("上下文图", "Context map")}" style="cursor:crosshair"></canvas><figcaption>${L("每个像素属于哪个上下文", "Which context each pixel is in")}</figcaption></figure>
            </div>
            ${legend([
              [rgb(ctxColors[0]), L("平坦（活跃度 0–2）", "Flat (activity 0–2)")],
              [rgb(ctxColors[1]), L("中等（3–12）", "Medium (3–12)")],
              [rgb(ctxColors[2]), L("繁忙（13 以上）", "Busy (13 or more)")],
              ['<i style="background:transparent;border:2px solid #d2232a"></i>', L("选中的像素", "Selected pixel")],
              ['<i style="background:transparent;border:2px solid #e0a100"></i>', L("它的邻居 W、N、NW", "Its neighbors W, N, NW")],
            ])}
            <p class="readout" data-pixel aria-live="polite"></p>
            <h3>${L("累计比特数", "Cumulative bits")}</h3>
            <p class="toy-hint">${L("比较三种模型编码全部 576 个残差所需的比特数。线越低越好。", "Compare how many bits three models need for all 576 residuals. Lower is better.")}</p>
            ${legend([
              [`<i style="background:transparent;border-top:3px dotted ${colors.fixed};height:0;align-self:center"></i>`, L("定长码（参考直线）", "Fixed-length code (straight reference)")],
              [`<i style="background:transparent;border-top:3px dashed ${colors.static};height:0;align-self:center"></i>`, L("静态全局表（事后统计，且没算传表的成本）", "Static global table (counted in hindsight, table cost ignored)")],
              [colors.adaptive, L("自适应，一张表", "Adaptive, one table")],
              [colors.context, L("自适应，每个上下文一张表", "Adaptive, one table per context")],
            ])}
            <div data-cum></div>
            <p class="toy-hint">${L(
              "曲线越陡，那段像素越贵。每一行先经过左边平坦或渐变的部分（残差非常好猜：平坦区是 0，渐变区一直是 3，所以曲线变平），再经过右边的噪声纹理（曲线变陡），所以每一行在曲线上留下一个小台阶。",
              "The steeper a curve, the more those pixels cost. Each row first crosses the flat or gradient part on the left (very predictable residuals: 0 in the flat area, a steady 3 in the gradient, so the curve flattens) and then the noisy texture on the right (the curve steepens), so each row leaves a small step in the curve.")}</p>
            <div class="stat-row" data-totals></div>
            <p class="toy-hint">${L(
              "为什么“静态全局表”比“自适应，一张表”还好一点？因为它作弊了：它事先知道整张图的最终计数，而且没算把表发给解码器的成本。自适应表从零学起，什么都不用发。真要比的是：同样从零学起，分上下文（1690）比一张表（2140）省了约 450 比特。",
              "Why does the static global table beat “Adaptive, one table” a little? Because it cheats: it knows the final counts for the whole image in advance and does not pay to send its table to the decoder. The adaptive table learns from scratch and sends nothing. The fair comparison: both learning from scratch, per-context tables (1690) save about 450 bits over one table (2140).")}</p>
            <div data-breakdown></div>
          </div>
          <h3>${L("上下文是不是越多越好？", "Are more contexts always better?")}</h3>
          <div class="toy" data-dilution-toy>
            ${guide({
              shows: L("上下文太少，不同的地方被混在一起；太多，每张表又分不到足够的样本去学习。中间某处最好。",
                "Too few contexts lump different places together; too many leave each table with too few samples to learn from. The best is somewhere in between."),
              tries: [
                { do: L("把滑块拖到最左（k = 1）。", "Drag the slider all the way left (k = 1)."),
                  see: L("只有一张表，就是上面的“自适应，一张表”：2140 比特，比最佳多 560。", "One table only, the same as “Adaptive, one table” above: 2140 bits, 560 more than the best."),
                  set: { target: "[data-k]", value: "0" } },
                { do: L("拖到 k = 12。", "Drag it to k = 12."),
                  see: L("这是最低点（标着 ★ 的柱子，多花 0 比特，所以几乎没有高度）：1580 比特，平均每个上下文还有 48 个像素可以学习。", "This is the lowest point (the bar marked ★: 0 extra bits, so it is almost flat): 1580 bits, with about 48 pixels per context to learn from."),
                  set: { target: "[data-k]", value: "6" } },
                { do: L("拖到最右（k = 96）。", "Drag it all the way right (k = 96)."),
                  see: L("总数从 1580 回升到 1619 比特：46 张表分 576 个像素，平均每张只有约 13 个，还没学会就用完了。这里“太多”只多花 39 比特，远少于“太少”（k = 1 多花 560），因为这张图很小；但方向是清楚的：分得越细，又开始变贵。", "The total climbs back from 1580 to 1619 bits: 46 tables share 576 pixels, about 13 each, so each table is used up before it has learned much. Here too many costs only 39 extra bits, far less than too few (560 at k = 1), because this image is tiny; but the direction is clear: past the best point, finer splits get more expensive again."),
                  set: { target: "[data-k]", value: String(12) } },
              ],
              reassure: L("柱子有小起伏是正常的：这张图只有 576 个像素，看整体趋势就好：左边下降很快，过了 ★ 之后慢慢回升。", "Small ups and downs in the bars are normal with only 576 pixels; just watch the overall trend: a steep drop on the left, then a slow climb back after the ★."),
            })}
            <p class="toy-hint">${L(
              "把活跃度（按对数刻度）自动切成 k 个区间，每个区间一张自适应表；没有像素落入的区间不占表。柱子显示比最佳 k 多花的比特（★ = 最佳，多花 0）。",
              "Activity is cut automatically (on a log scale) into k ranges with one adaptive table each; ranges no pixel falls into cost nothing. Bars show the extra bits compared with the best k (★ = the best, 0 extra).")}</p>
            <p class="toy-hint">${L(
              "注意：这里的区间是自动切的，所以 k = 3（1780 比特）和上面手工挑的平坦/中等/繁忙三档（1690 比特）不是同一种切法。阈值选得好也很重要。",
              "Note: these ranges are cut automatically, so k = 3 here (1780 bits) is not the same split as the hand-picked flat/medium/busy thresholds above (1690 bits). Good thresholds matter too.")}</p>
            <div class="toy-row">
              <label><span>${L("上下文个数 k", "Number of contexts k")} = <output data-k-out></output></span><input type="range" min="0" max="12" step="1" value="2" data-k></label>
            </div>
            ${legend([['<i style="background:var(--green);border:2px solid #d2232a"></i>', L("你选的 k", "Your k")], ["#a9c6b6", L("其他 k", "Other k")], ['<b style="margin-right:4px">★</b>', L("最佳 k（多花 0，所以柱子几乎是平的）", "Best k (0 extra, so its bar is almost flat)")]])}
            <div data-dilution></div>
            <p class="readout" data-dilution-note aria-live="polite"></p>
          </div>`,

        build: `
          <p>${L(
            "下面逐个符号走一遍：字母表只有 −2…2，上下文只有平坦 (F) 和繁忙 (B) 两种。注意每个符号编码<b>之后</b>才更新计数——解码器也是先解出符号，再更新。所以每个符号占两步：先编码，再把计数加一。",
            "Walk through it symbol by symbol, with a tiny alphabet −2…2 and just two contexts, flat (F) and busy (B). Notice that counts are updated only <b>after</b> a symbol is coded; the decoder likewise decodes the symbol first and then updates. So each symbol takes two steps: first it is coded, then its count goes up.")}</p>
          <div class="toy" data-walk>
            ${guide({
              shows: L("自适应模型怎样边编码边学习，以及为什么两张分开的表比一张共享表省比特。",
                "How an adaptive model learns while it codes, and why two separate tables save bits compared with one shared table."),
              tries: [
                { do: L("按一次“下一步”。", "Press “Next step” once."),
                  see: L("第一个符号 0 在平坦 (F) 处。表里 5 个计数都是 1，所以 p = 1/5，花 2.32 比特：还什么都没学到。",
                    "The first symbol, 0, is in a flat (F) spot. All 5 counts are 1, so p = 1/5 and it costs 2.32 bits: nothing has been learned yet."),
                  set: { target: "[data-walk-goto]", value: "2" } },
                { do: L("再按两次：看计数加一，下一个 0 变便宜。", "Press it twice more: watch a count go up and the next 0 get cheaper."),
                  see: L("编码后 F 表里 0 的计数从 1 变成 2；第二个 0 的概率变成 2/6，只花 1.58 比特。",
                    "After coding, the count of 0 in the F table goes from 1 to 2; the second 0 now has p = 2/6 and costs only 1.58 bits."),
                  set: { target: "[data-walk-goto]", value: "4" } },
                { do: L("跳到第 20 步（第 10 个符号，正在编码）。", "Jump to step 20 (symbol 10 of 16, being coded)."),
                  see: L("又回到平坦处编码 0：F 表只花 1.00 比特，而共享表要 1.49 比特，因为共享表的计数被繁忙处的 ±2 “冲淡”了。",
                    "Back in a flat spot coding a 0: the F table pays 1.00 bit while a shared table would pay 1.49, because the busy spots' ±2 values have diluted the shared counts."),
                  set: { target: "[data-walk-goto]", value: "20" } },
                { do: L("按“自动播放”看完全部，或直接到最后一步。", "Press Play to watch the rest, or go to the last step."),
                  see: L("16 个符号编完：分上下文 32.73 比特，一张共享表 38.61 比特。", "All 16 symbols coded: 32.73 bits with per-context tables versus 38.61 with one shared table."),
                  set: { target: "[data-walk-goto]", value: "33" } },
              ],
              reassure: L("不用自己算对数。只看两件事：被选中的计数怎样变大，以及下方两个比特总数怎样拉开差距。", "No need to compute the logs yourself. Watch two things: how the highlighted count grows, and how the two bit totals drift apart."),
            })}
            ${stepperControls()}
            <input type="hidden" data-walk-goto>
            <div class="walk">
              <div class="walk-state">
                <div data-walk-seq></div>
                <div data-walk-tables></div>
                <div class="stat-row" data-walk-stats></div>
                <p class="explain" data-walk-explain></p>
              </div>
              ${pseudo([
                "counts[c][s] ← 1 for all c, s",
                "for each residual s, in raster order:",
                "  c ← CONTEXT(neighbors)  // F or B",
                "  p ← counts[c] / Σ counts[c]",
                "  emit CODE(s, p)   // −log₂ p[s] bits",
                "  counts[c][s] += 1  // decoder too",
              ])}
            </div>
          </div>
          ${note("warn", "<p>" + L(
            `上下文越细，每张表见到的样本越少。33 个符号的表要先见过几十个样本才估得准，在此之前每个上下文都在交“学费”。这就是${term("context-dilution")}。所以实际编码器把邻域压缩成少量精心设计的上下文，而不是直接拿邻居的原始值当上下文：JPEG-LS 用 365 个，CALIC 的熵编码只用 8 个。`,
            `The finer the contexts, the fewer samples each table sees. A 33-symbol table needs a few dozen samples before its estimates are good, and until then every context pays a learning cost. This is ${term("context-dilution")}. So practical coders boil the neighborhood down to a small set of carefully designed contexts instead of using raw neighbor values: JPEG-LS uses 365, and CALIC's entropy coder only 8.`) + "</p>")}
          <p>${L(
            "实际编码器还有两个常见技巧：计数到一定大小就全部减半，让模型更重视最近的数据；以及在每个上下文里记录平均误差，用来修正预测的系统偏差（CALIC、JPEG-LS 的“偏差校正”）。",
            "Practical coders add two common tricks: halve all counts once they grow large, so the model favors recent data; and track the average error in each context to correct systematic prediction bias (the bias correction in CALIC and JPEG-LS).")}</p>`,

        remember: [
          L("同一个残差在不同局部情况下概率不同；按上下文分开统计能让模型更准、码更短。",
            "The same residual has different probabilities in different local situations; separate statistics per context make the model sharper and the code shorter."),
          L("自适应模型边编码边更新计数，解码器同步更新，因此不必传输概率表。",
            "An adaptive model updates its counts while coding and the decoder mirrors the updates, so no probability table is transmitted."),
          L("上下文太多会稀释统计：每个上下文样本太少，学习成本吃掉收益。",
            "Too many contexts dilute the statistics: each sees too few samples and the learning cost eats the gain."),
        ],

        check: [
          {
            q: L("为什么解码器能得到和编码器一模一样的计数表？", "Why does the decoder end up with exactly the same count tables as the encoder?"),
            options: [
              L("编码器把计数表写进了码流", "The encoder writes the tables into the bitstream"),
              L("两边从同样的初值出发，用同样的上下文规则，在同一时刻对同一个符号做同样的更新", "Both start from the same initial counts, use the same context rule, and make the same update for the same symbol at the same moment"),
              L("计数表是固定的，从不变化", "The tables are fixed and never change"),
            ],
            answer: 1,
            why: L("解码器每解出一个符号，就知道编码器刚才做了哪个更新，于是照做。", "Each time the decoder decodes a symbol, it knows which update the encoder just made, and makes it too."),
          },
          {
            q: L("在上面的实验里，把活跃度从 12 个区间细分到 96 个，总比特数反而上升。原因是？", "In the experiment above, splitting activity into 96 ranges instead of 12 makes the total bit count go up. Why?"),
            options: [
              L("上下文越多，预测越差", "More contexts make prediction worse"),
              L("每个上下文分到的样本太少，概率估计不准（上下文稀释）", "Each context gets too few samples to estimate its probabilities well (context dilution)"),
              L("上下文编号本身要传输", "The context numbers themselves must be transmitted"),
            ],
            answer: 1,
            why: L("上下文编号由解码器自己算，不用传。代价在于每张表都要从均匀分布重新学起。", "The decoder computes the context itself, so nothing is sent for it. The cost is that every table must learn from a uniform start."),
          },
        ],
      };
    },

    mount(root) {
      const series = { static: staticCosts(), adaptive: adaptiveCosts(() => 0), context: adaptiveCosts(bin3) };
      const sum = c => c.reduce((a, b) => a + b, 0);
      const toy = root.querySelector("[data-ctx-toy]");
      const names = [L("平坦", "Flat"), L("中等", "Medium"), L("繁忙", "Busy")];

      // Pixel inspector: click a pixel (or a preset button) to see how its context and cost come about.
      const picks = { flat: 10 * S + 10, gradient: 20 * S + 10, busy: 8 * S + 21, busyzero: 7 * S + 16 };
      const showPixel = i => {
        paintMaps(toy, i);
        const x = i % S, y = Math.floor(i / S), r = residuals[i], b = bin3(activity[i]);
        toy.querySelectorAll("[data-pick]").forEach(btn => btn.setAttribute("aria-pressed", String(picks[btn.dataset.pick] === i)));
        const where = x && y
          ? L(`邻居 W = ${img[y][x - 1]}，N = ${img[y - 1][x]}，NW = ${img[y - 1][x - 1]}，所以活跃度 = |W−NW| + |N−NW| = ${Math.abs(img[y][x - 1] - img[y - 1][x - 1])} + ${Math.abs(img[y - 1][x] - img[y - 1][x - 1])} = <b>${activity[i]}</b>`,
              `Neighbors W = ${img[y][x - 1]}, N = ${img[y - 1][x]}, NW = ${img[y - 1][x - 1]}, so activity = |W−NW| + |N−NW| = ${Math.abs(img[y][x - 1] - img[y - 1][x - 1])} + ${Math.abs(img[y - 1][x] - img[y - 1][x - 1])} = <b>${activity[i]}</b>`)
          : L(`这是图像边缘的像素，邻居不全，用简化规则得到活跃度 <b>${activity[i]}</b>`, `This pixel is on the image border, where some neighbors are missing, so a simpler rule gives activity <b>${activity[i]}</b>`);
        const err = img[y][x] - preds[i];
        const clipped = Math.abs(err) > LIM ? L(`（真实误差 ${err}，截到 ±16）`, ` (true error ${err}, clipped to ±16)`) : "";
        const predNote = !x && !y
          ? L("（左上角没有任何邻居，预测器就猜中间灰度 128）", " (the top-left pixel has no neighbors at all, so the predictor guesses middle gray 128)")
          : !x || !y ? L("（边缘像素只有一个邻居，直接用它当预测）", " (a border pixel has only one neighbor, so that neighbor is the prediction)") : "";
        let extra = "";
        if (i === picks.gradient) extra = L(
          "<br>MED 在这段平滑斜坡上总是差一个固定的 3。正因为一直是 3，中等表很快学会了它，所以只花不到 1 比特。",
          "<br>MED misses this smooth slope by a steady 3. Because it is always 3, the medium table learns it quickly and it costs under 1 bit.");
        else if (b === 0 && img[y][x] === 235) extra = L(
          "<br>这是亮线上的像素：它的三个邻居也都在亮线上，所以局部看是平的，被归为“平坦”。",
          "<br>This pixel is on the bright line: its three neighbors are on the line too, so locally it is flat and counts as flat.");
        const own = series.context[i], shared = series.adaptive[i];
        toy.querySelector("[data-pixel]").innerHTML = L(
          `像素（第 ${x} 列，第 ${y} 行，从 0 数起），值 ${img[y][x]}。${where} → 上下文：<b>${names[b]}</b>。预测 ${preds[i]}${predNote}，残差 <b>${r}</b>${clipped}。<br>编码这个残差：用${names[b]}专属表 <b>${own.toFixed(2)}</b> 比特，用一张共享表 <b>${shared.toFixed(2)}</b> 比特。${extra}`,
          `Pixel at column x = ${x}, row y = ${y} (counting from 0), value ${img[y][x]}. ${where} → context: <b>${names[b]}</b>. Predicted ${preds[i]}${predNote}, residual <b>${r}</b>${clipped}.<br>Coding this residual costs <b>${own.toFixed(2)}</b> bits with the ${names[b].toLowerCase()} table versus <b>${shared.toFixed(2)}</b> bits with one shared table.${extra}`);
      };
      toy.querySelectorAll("[data-pick]").forEach(btn => btn.addEventListener("click", () => showPixel(picks[btn.dataset.pick])));
      toy.querySelectorAll("[data-map]").forEach(canvas => canvas.addEventListener("click", event => {
        const box = canvas.getBoundingClientRect();
        const x = Math.min(S - 1, Math.floor((event.clientX - box.left) / box.width * S));
        const y = Math.min(S - 1, Math.floor((event.clientY - box.top) / box.height * S));
        showPixel(y * S + x);
      }));
      showPixel(picks.flat);

      const raw = residuals.length * Math.log2(K);
      toy.querySelector("[data-cum]").innerHTML = cumulativeChart(series, Math.log2(K));
      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      toy.querySelector("[data-totals]").innerHTML =
        stat(L("定长（每个 log₂33 比特）", "Fixed length (log₂33 bits each)"), Math.round(raw)) +
        stat(L("静态全局表", "Static global table"), Math.round(sum(series.static))) +
        stat(L("自适应，一张表", "Adaptive, one table"), Math.round(sum(series.adaptive))) +
        stat(L("自适应 + 3 个上下文", "Adaptive + 3 contexts"), Math.round(sum(series.context)));

      const groups = [0, 1, 2].map(b => residuals.map((_, i) => i).filter(i => bin3(activity[i]) === b));
      const avg = (costs, idx) => (idx.reduce((a, i) => a + costs[i], 0) / idx.length).toFixed(2);
      toy.querySelector("[data-breakdown]").innerHTML =
        '<p class="cells-title">' + L("平均每像素比特，按上下文分组：", "Average bits per pixel, grouped by context:") + "</p>" +
        table([L("上下文", "Context"), L("像素数", "Pixels"), L("自适应，一张表", "Adaptive, one table"), L("自适应，各自一张表", "Adaptive, own table")],
          groups.map((idx, b) => [names[b], idx.length, avg(series.adaptive, idx), avg(series.context, idx)]), { compact: true }) +
        '<p class="toy-hint">' + L("每一组都变便宜了：共享表要把概率分给“别处才会出现”的值，专属表不必。繁忙组依然最贵，因为噪声本身就不可预测。平坦组仍超过 1 比特，是因为每张表都从“一无所知”（33 个计数都是 1）开始，而这张图只有 576 个像素——学习本身有成本。",
          "Every group gets cheaper: a shared table must spend probability on values that only occur elsewhere, and a dedicated table does not. Busy pixels stay the most expensive because noise is inherently unpredictable. Flat pixels still cost over 1 bit because every table starts knowing nothing (all 33 counts are 1) and this image has only 576 pixels: learning itself has a cost.") + "</p>";

      const totals = ks.map(k => sum(adaptiveCosts(binK(k))));
      const best = Math.min(...totals);
      const bestIndex = totals.indexOf(best);
      const dtoy = root.querySelector("[data-dilution-toy]");
      const slider = dtoy.querySelector("[data-k]");
      const showK = () => {
        const j = Number(slider.value), k = ks[j], extra = Math.round(totals[j] - best);
        const used = new Set(activity.map(binK(k))).size;
        dtoy.querySelector("[data-k-out]").textContent = k;
        dtoy.querySelector("[data-dilution]").innerHTML = dilutionChart(totals.map(t => Math.round(t - best)), j, bestIndex);
        const verdict = j < bestIndex
          ? L("上下文太少：不同的地方还混在同一张表里。", "Too few contexts: different kinds of places still share a table.")
          : j > bestIndex
            ? L(`上下文太多：每张表分到的像素太少，还没学好就用完了（上下文稀释）。这张图很小，所以“太多”的代价比“太少”小，但总数确实从 ${Math.round(best)} 回升了。`,
              `Too many contexts: each table gets too few pixels and is used up before it learns well (context dilution). This image is tiny, so too many costs less than too few, but the total does climb back up from ${Math.round(best)}.`)
            : L("这就是最佳点（★）。", "This is the sweet spot (★).");
        const sameName = k === 3 ? L("（它和上面“自适应 + 3 个上下文”的 1690 不同，因为这里的 3 个区间是自动切的，不是手工挑的阈值。）", " (This differs from the 1690 of “Adaptive + 3 contexts” above because these 3 ranges are cut automatically, not with the hand-picked thresholds.)") : "";
        dtoy.querySelector("[data-dilution-note]").innerHTML = L(
          `k = ${k}：共 <b>${Math.round(totals[j])}</b> 比特，比最佳（k = ${ks[bestIndex]}，${Math.round(best)} 比特）多 <b>${extra}</b>。实际用到 ${used} 张表，平均每张 ${Math.round(residuals.length / used)} 个像素。${verdict}${sameName}`,
          `k = ${k}: <b>${Math.round(totals[j])}</b> bits in total, <b>${extra}</b> more than the best (k = ${ks[bestIndex]}, ${Math.round(best)} bits). ${used} ${used === 1 ? "table is" : "tables are"} actually used, on average ${Math.round(residuals.length / used)} pixels per table. ${verdict}${sameName}`);
      };
      slider.addEventListener("input", showK);
      showK();

      const box = root.querySelector("[data-walk]");
      const steps = walkSteps();
      box.querySelector("[data-walk-goto]").addEventListener("change", event => {
        const n = Math.max(1, Math.min(steps.length, Number(event.target.value) || 1));
        box.querySelector('[data-step="reset"]').click();
        for (let i = 1; i < n; i++) box.querySelector('[data-step="next"]').click();
      });
      stepper(box, {
        steps,
        render(step) {
          box.querySelector("[data-walk-seq]").innerHTML = cells(walkSymbols, {
            title: L("残差序列（下方：上下文）", "Residual sequence (below: context)"),
            labels: walkContexts,
            classes: walkSymbols.map((_, i) => i === step.i ? "hit" : i > step.i ? "dim" : ""),
          });
          box.querySelector("[data-walk-tables]").innerHTML = ["F", "B"].map(c => cells(step.tables[c], {
            title: (c === "F" ? L("平坦 F 的计数", "Counts for flat F") : L("繁忙 B 的计数", "Counts for busy B")) + L("（合计 ", " (total ") + step.tables[c].reduce((a, b) => a + b, 0) + L("）", ")") +
              L("：大数字 = 计数，下面的小数字 = 残差值", ": big number = count, small number below = residual value"),
            labels: alphabet.map(String),
            classes: alphabet.map((_, k) => step.c === c && step.k === k ? "hit" : step.c && step.c !== c ? "dim" : ""),
          })).join("");
          const counter = box.querySelector(".step-count");
          if (step.phase !== "init") counter.textContent += L(` · 第 ${step.i + 1} / ${walkSymbols.length} 个符号 · ${step.phase === "code" ? "编码" : "更新计数"}`,
            ` · symbol ${step.i + 1} of ${walkSymbols.length} · ${step.phase === "code" ? "coding" : "updating"}`);
          box.querySelector("[data-walk-stats]").innerHTML =
            stat(L("目前总计：按上下文分表", "Total so far: per-context tables"), step.bits.toFixed(2) + " b") +
            stat(L("对比：一张共享表", "Compare: one shared table"), step.sharedBits.toFixed(2) + " b");
          const ctxName = step.c === "F" ? L("平坦", "flat") : L("繁忙", "busy");
          let text, lines;
          if (step.phase === "init") {
            text = L("开始前，两张表的每个计数都是 1：所有值等可能，编码器什么都还不知道。按“下一步”编码第一个符号。", "Before anything is coded, every count in both tables is 1: all values are equally likely and the coder knows nothing yet. Press “Next step” to code the first symbol.");
            lines = [0];
          } else if (step.phase === "code") {
            const own = -Math.log2(step.p), sh = -Math.log2(step.sharedP);
            const sharedNote = Math.abs(own - sh) < 0.005
              ? L("一张共享表此时也花这么多（还没见过另一种地方的数据）。", " One shared table would pay the same here (it has not yet seen data from the other kind of place).")
              : own < sh
                ? L(`一张共享表要花 ${sh.toFixed(2)} 比特：它的计数混进了另一种地方的值，所以更贵。`, ` One shared table would pay ${sh.toFixed(2)} bits: its counts are mixed with values from the other kind of place, so it is more expensive.`)
                : L(`这次共享表反而便宜（${sh.toFixed(2)} 比特）：这个值在另一种地方见过，偶尔会这样，但总数上分表仍然更省。`, ` This time the shared table is cheaper (${sh.toFixed(2)} bits) because it saw this value in the other kind of place; that happens now and then, but separate tables still win overall.`);
            text = L(`上下文是${ctxName}。查这张表：值 ${step.s} 的计数是 ${step.count}，合计 ${step.total}，所以 p = ${step.count}/${step.total} = ${step.p.toFixed(2)}，花 −log₂ p = <b>${(-Math.log2(step.p)).toFixed(2)}</b> 比特。${sharedNote}`,
              `The context is ${ctxName}. In its table, value ${step.s} has count ${step.count} out of ${step.total}, so p = ${step.count}/${step.total} = ${step.p.toFixed(2)} and it costs −log₂ p = <b>${(-Math.log2(step.p)).toFixed(2)}</b> bits.${sharedNote}`);
            lines = [2, 3, 4];
          } else {
            text = L(`把${ctxName}表里值 ${step.s} 的计数加一。下次在${ctxName}处遇到 ${step.s} 会更便宜；另一张表不受影响。`,
              `Add one to the count of ${step.s} in the ${ctxName} table. Next time ${step.s} shows up in a ${ctxName} spot it will be cheaper; the other table is untouched.`);
            lines = [5];
            if (step.i === walkSymbols.length - 1) text += L(
              `<br>全部 ${walkSymbols.length} 个符号编完：分上下文共 ${step.bits.toFixed(2)} 比特，一张共享表 ${step.sharedBits.toFixed(2)} 比特。`,
              `<br>All ${walkSymbols.length} symbols coded: ${step.bits.toFixed(2)} bits with per-context tables versus ${step.sharedBits.toFixed(2)} with one shared table.`);
          }
          box.querySelector("[data-walk-explain]").innerHTML = text;
          highlightLines(box, lines);
        },
      });
    },
  });
})();
