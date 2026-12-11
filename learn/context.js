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
  const residuals = [], activity = [];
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
  }));
  const bin3 = a => a <= 2 ? 0 : a <= 12 ? 1 : 2;
  const maxA = Math.max(...activity);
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

  const colors = { static: "#8a979e", adaptive: "#4670a7", context: "#265d49" };

  function cumulativeChart(series) {
    const w = 620, h = 210, pad = { l: 46, r: 12, t: 10, b: 26 };
    const n = residuals.length;
    const totals = Object.values(series).map(c => c.reduce((a, b) => a + b, 0));
    const max = Math.ceil(Math.max(...totals) / 500) * 500;
    const x = i => pad.l + i / (n - 1) * (w - pad.l - pad.r);
    const y = v => pad.t + (1 - v / max) * (h - pad.t - pad.b);
    let grid = "";
    for (let v = 0; v <= max; v += 500) grid += `<line class="grid" x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text class="muted" x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    grid += `<text class="muted" x="${x(n / 2)}" y="${h - 6}" text-anchor="middle">${L("已编码的像素（光栅顺序）→", "pixels coded so far (raster order) →")}</text>`;
    const lines = Object.entries(series).map(([key, costs]) => {
      let acc = 0;
      const pts = costs.map((c, i) => (acc += c, x(i).toFixed(1) + "," + y(acc).toFixed(1))).join(" ");
      return `<polyline fill="none" stroke="${colors[key]}" stroke-width="2" points="${pts}"/>`;
    }).join("");
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${L("累计比特数", "Cumulative bits")}">${grid}${lines}</svg>`;
  }

  function paintMaps(root) {
    const [a, b] = root.querySelectorAll("[data-ctx-toy] canvas");
    const ctxColors = [[244, 246, 243], [127, 168, 148], [38, 93, 73]];
    [[a, (v) => [v, v, v]], [b, (_, i) => ctxColors[bin3(activity[i])]]].forEach(([canvas, color]) => {
      canvas.width = S; canvas.height = S;
      const g = canvas.getContext("2d");
      if (!g) return;
      const frame = g.createImageData(S, S);
      img.flat().forEach((v, i) => frame.data.set([...color(v, i), 255], i * 4));
      g.putImageData(frame, 0, 0);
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
      steps.push(snap({ i, phase: "code", c, s, k, count: t[k], total, p }));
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
            <p class="toy-hint">${L(
              `一张 24×24 的小图：左上平坦，左下渐变，右边是噪声纹理和一条亮线。残差由${term("med-predictor")}算出，并截到 ±16（33 个符号；真实编码器会对更大的值另发“转义码”）。比较三种模型编码全部 576 个残差所需的比特数。`,
              `A 24×24 image: flat at top left, a gradient at bottom left, and noisy texture with a bright line on the right. Residuals come from the ${term("med-predictor")}, clipped to ±16 (33 symbols; a real coder would send larger values with an escape code). Compare how many bits three models need for all 576 residuals.`)}</p>
            <div class="sample-grid" style="max-width:420px">
              <figure><canvas role="img" aria-label="${L("图像", "Image")}"></canvas><figcaption>${L("图像", "Image")}</figcaption></figure>
              <figure><canvas role="img" aria-label="${L("上下文图", "Context map")}"></canvas><figcaption>${L("上下文：浅 = 平坦，中 = 中等，深 = 繁忙", "Context: pale = flat, mid = medium, dark = busy")}</figcaption></figure>
            </div>
            <h3>${L("累计比特数", "Cumulative bits")}</h3>
            <p style="display:flex;flex-wrap:wrap;gap:4px 18px;font-size:.88rem;color:var(--muted)">${[
              ["static", L("静态全局表（事后统计，且没算传表的成本）", "Static global table (counted in hindsight, table cost ignored)")],
              ["adaptive", L("自适应，一张表", "Adaptive, one table")],
              ["context", L("自适应，每个上下文一张表", "Adaptive, one table per context")],
            ].map(([k, t]) => `<span><i style="display:inline-block;width:16px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle;background:${colors[k]}"></i>${t}</span>`).join("")}</p>
            <div data-cum></div>
            <p class="toy-hint">${L(
              "曲线越陡，那段像素越贵。每一行先经过左边平坦或渐变的部分（残差几乎都是 0，曲线变平），再经过右边的噪声纹理（曲线变陡），所以每一行在曲线上留下一个小台阶。",
              "The steeper a curve, the more those pixels cost. Each row first crosses the flat or gradient part on the left (residuals almost all 0, so the curve flattens) and then the noisy texture on the right (the curve steepens), so each row leaves a small step in the curve.")}</p>
            <div class="stat-row" data-totals></div>
            <div data-breakdown></div>
            <h3>${L("上下文是不是越多越好？", "Are more contexts always better?")}</h3>
            <p class="toy-hint">${L(
              "把活跃度（按对数刻度）切成 k 个区间，每个区间一张自适应表；没有像素落入的区间不占表。柱子显示比最佳 k 多花的比特。",
              "Split activity (on a log scale) into k ranges with one adaptive table each; ranges no pixel falls into cost nothing. Bars show the extra bits compared with the best k.")}</p>
            <div data-dilution></div>
            <p class="readout" data-dilution-note></p>
          </div>`,

        build: `
          <p>${L(
            "下面逐个符号走一遍：字母表只有 −2…2，上下文只有平坦 (F) 和繁忙 (B) 两种。注意每个符号编码<b>之后</b>才更新计数——解码器也是先解出符号，再更新。",
            "Walk through it symbol by symbol, with a tiny alphabet −2…2 and just two contexts, flat (F) and busy (B). Notice that counts are updated only <b>after</b> a symbol is coded; the decoder likewise decodes the symbol first and then updates.")}</p>
          <div class="toy" data-walk>
            ${stepperControls()}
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
      paintMaps(root);
      const series = { static: staticCosts(), adaptive: adaptiveCosts(() => 0), context: adaptiveCosts(bin3) };
      const sum = c => c.reduce((a, b) => a + b, 0);
      const toy = root.querySelector("[data-ctx-toy]");
      toy.querySelector("[data-cum]").innerHTML = cumulativeChart(series);
      const raw = residuals.length * Math.log2(K);
      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      toy.querySelector("[data-totals]").innerHTML =
        stat(L("定长（每个 log₂33 比特）", "Fixed length (log₂33 bits each)"), Math.round(raw)) +
        stat(L("静态全局表", "Static global table"), Math.round(sum(series.static))) +
        stat(L("自适应，一张表", "Adaptive, one table"), Math.round(sum(series.adaptive))) +
        stat(L("自适应 + 3 个上下文", "Adaptive + 3 contexts"), Math.round(sum(series.context)));

      const names = [L("平坦", "Flat"), L("中等", "Medium"), L("繁忙", "Busy")];
      const groups = [0, 1, 2].map(b => residuals.map((_, i) => i).filter(i => bin3(activity[i]) === b));
      const avg = (costs, idx) => (idx.reduce((a, i) => a + costs[i], 0) / idx.length).toFixed(2);
      toy.querySelector("[data-breakdown]").innerHTML =
        '<p class="cells-title">' + L("平均每像素比特，按上下文分组：", "Average bits per pixel, grouped by context:") + "</p>" +
        table([L("上下文", "Context"), L("像素数", "Pixels"), L("一张共享表", "One shared table"), L("各自一张表", "Own table")],
          groups.map((idx, b) => [names[b], idx.length, avg(series.adaptive, idx), avg(series.context, idx)]), { compact: true }) +
        '<p class="toy-hint">' + L("每一组都变便宜了：共享表要把概率分给“别处才会出现”的值，专属表不必。繁忙组依然最贵，因为噪声本身就不可预测。平坦组仍超过 1 比特，是因为每张表都从“一无所知”（33 个计数都是 1）开始，而这张图只有 576 个像素——学习本身有成本。",
          "Every group gets cheaper: a shared table must spend probability on values that only occur elsewhere, and a dedicated table does not. Busy pixels stay the most expensive because noise is inherently unpredictable. Flat pixels still cost over 1 bit because every table starts knowing nothing (all 33 counts are 1) and this image has only 576 pixels: learning itself has a cost.") + "</p>";

      const ks = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96];
      const totals = ks.map(k => sum(adaptiveCosts(binK(k))));
      const best = Math.min(...totals);
      const bestIndex = totals.indexOf(best);
      toy.querySelector("[data-dilution]").innerHTML = barChart(totals.map(t => Math.round(t - best)), {
        labels: ks.map(k => "k=" + k), height: 150, highlight: bestIndex, title: L("比最佳多花的比特", "Extra bits vs the best k"),
      });
      toy.querySelector("[data-dilution-note]").innerHTML = L(
        `最佳是 k = ${ks[bestIndex]}，共 ${Math.round(best)} 比特。往左：不同情况被混在一起，代价很大；往右：再细分已没有多少新信息，每个上下文的样本却越来越少，总比特数总体回升（有小幅起伏，因为样本只有 576 个）。`,
        `The best is k = ${ks[bestIndex]}, at ${Math.round(best)} bits. To the left, different situations are lumped together, which is costly. To the right, finer splits add little new information while each context gets fewer samples, so the total drifts back up (with small wiggles, since there are only 576 samples).`);

      const box = root.querySelector("[data-walk]");
      stepper(box, {
        steps: walkSteps(),
        render(step) {
          box.querySelector("[data-walk-seq]").innerHTML = cells(walkSymbols, {
            title: L("残差序列（下方：上下文）", "Residual sequence (below: context)"),
            labels: walkContexts,
            classes: walkSymbols.map((_, i) => i === step.i ? "hit" : i > step.i ? "dim" : ""),
          });
          box.querySelector("[data-walk-tables]").innerHTML = ["F", "B"].map(c => cells(step.tables[c], {
            title: (c === "F" ? L("平坦 F 的计数", "Counts for flat F") : L("繁忙 B 的计数", "Counts for busy B")) + "  (" + L("合计 ", "total ") + step.tables[c].reduce((a, b) => a + b, 0) + ")",
            labels: alphabet.map(String),
            classes: alphabet.map((_, k) => step.c === c && step.k === k ? "hit" : step.c && step.c !== c ? "dim" : ""),
          })).join("");
          box.querySelector("[data-walk-stats]").innerHTML =
            stat(L("按上下文分表", "Per-context tables"), step.bits.toFixed(2) + " b") +
            stat(L("对比：一张共享表", "Compare: one shared table"), step.sharedBits.toFixed(2) + " b");
          const ctxName = step.c === "F" ? L("平坦", "flat") : L("繁忙", "busy");
          let text, lines;
          if (step.phase === "init") {
            text = L("开始前，两张表的每个计数都是 1：所有值等可能。", "Before anything is coded, every count in both tables is 1: all values are equally likely.");
            lines = [0];
          } else if (step.phase === "code") {
            text = L(`上下文是${ctxName}。查这张表：值 ${step.s} 的计数是 ${step.count}，合计 ${step.total}，所以 p = ${step.count}/${step.total} = ${step.p.toFixed(2)}，花 −log₂ p = <b>${(-Math.log2(step.p)).toFixed(2)}</b> 比特。`,
              `The context is ${ctxName}. In its table, value ${step.s} has count ${step.count} out of ${step.total}, so p = ${step.count}/${step.total} = ${step.p.toFixed(2)} and it costs −log₂ p = <b>${(-Math.log2(step.p)).toFixed(2)}</b> bits.`);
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
