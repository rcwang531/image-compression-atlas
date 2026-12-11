"use strict";

defineTerms({
  ans: {
    zh: ["非对称数制 (ANS)", "Asymmetric Numeral Systems：把整条消息编码进一个整数状态的熵编码方法。压缩率接近算术编码，但运算更简单、更快。"],
    en: ["Asymmetric numeral systems (ANS)", "An entropy coder that packs the whole message into a single integer state. It compresses about as well as arithmetic coding but with simpler, faster arithmetic.", "ANS"],
  },
  "coding-state": {
    zh: ["编码状态", "编码器在符号之间携带的信息。在 ANS 中它就是一个整数 x，x 的二进制位数约等于到目前为止花掉的比特数。"],
    en: ["Coding state", "What the coder carries from one symbol to the next. In ANS it is a single integer x, and the number of binary digits of x is roughly the bits spent so far."],
  },
  lifo: {
    zh: ["后进先出 (LIFO)", "像一摞盘子：最后放上去的最先取下来。ANS 的解码顺序与编码顺序相反。"],
    en: ["Last in, first out (LIFO)", "Like a stack of plates: the last one put on is the first one taken off. ANS decodes symbols in the reverse of the order they were encoded.", "last in, first out (LIFO)"],
  },
  "symbol-frequency": {
    zh: ["量化频数", "把概率近似成整数：P(s) ≈ f[s] / M，其中 M 是所有 f[s] 之和。ANS 和实际的算术编码器都使用这种整数频数表。"],
    en: ["Quantized frequency", "A probability approximated by an integer: P(s) ≈ f[s] / M, where M is the sum of all f[s]. ANS and practical arithmetic coders both use such integer tables.", "quantized frequency"],
  },
});

(() => {
  const symbols = ["A", "B", "C"];
  const colors = { A: "#7fa894", B: "#8ea3cf", C: "#d6a879" };
  const START = 16;

  function tables(freq) {
    const M = symbols.reduce((sum, s) => sum + freq[s], 0);
    const c = {};
    let running = 0;
    for (const s of symbols) { c[s] = running; running += freq[s]; }
    return { M, c };
  }

  const encodeOne = (x, s, freq, M, c) => Math.floor(x / freq[s]) * M + c[s] + (x % freq[s]);

  function decodeOne(x, freq, M, c) {
    const r = x % M;
    const s = symbols.find(t => c[t] <= r && r < c[t] + freq[t]);
    return { s, r, x: freq[s] * Math.floor(x / M) + r - c[s] };
  }

  const slotSymbol = (column, freq, c) => symbols.find(s => c[s] <= column && column < c[s] + freq[s]);

  registerModule({
    id: "ans",
    part: "foundations",
    order: 5,
    track: "entropy",
    title: ["非对称数制 (ANS)", "Asymmetric numeral systems (ANS)"],
    summary: [
      "把整条消息装进一个整数：每编码一个概率为 p 的符号，整数约变大 1/p 倍；解码时按相反顺序取出。",
      "Pack the whole message into one integer: each symbol of probability p makes it about 1/p times larger, and decoding takes symbols back out in reverse.",
    ],
    needs: ["arithmetic"],
    milestones: ["ans", "bits-back"],

    render() {
      return {
        idea: `
          <p>${L(
            `算术编码每个符号都要更新区间的两端 low 和 high，还要处理进位，运算较多。${term("ans")}换了一个更简单的“容器”：一个整数${term("coding-state")} x。`,
            `Arithmetic coding updates both ends of an interval, low and high, for every symbol and must handle carries, which costs time. ${term("ans")} uses a simpler container: a single integer ${term("coding-state")}, x.`)}</p>
          <p>${L(
            "先看一个熟悉的特例：把十进制数字 d 追加到 x 后面，就是 x ← 10·x + d。x 变大 10 倍，多了 log₂ 10 ≈ 3.3 比特，因为每个数字的概率都是 1/10。ANS 把“10 倍”换成“1/p 倍”：常见符号只让 x 稍稍变大，罕见符号让 x 变大很多。",
            "Start with a familiar special case: appending a decimal digit d to x is x ← 10·x + d. x grows 10×, gaining log₂ 10 ≈ 3.3 bits, because every digit has probability 1/10. ANS replaces “10×” with “1/p ×”: a common symbol makes x a little larger, a rare one makes it much larger.")}</p>
          ${note("key", "<p>" + L(
            `log₂ x 约等于 x 的二进制位数。每编码一个概率为 p 的符号，log₂ x 约增加 −log₂ p，正好是它的${term("information-content")}。所以 x 的二进制位数 ≈ 整条消息的信息量，和算术编码一样接近熵。`,
            `log₂ x is roughly the number of binary digits of x. Each symbol of probability p adds about −log₂ p to log₂ x, exactly its ${term("information-content")}. So the number of binary digits in x ≈ the information in the whole message, as close to the entropy as arithmetic coding.`) + "</p>")}
          ${note("warn", "<p>" + L(
            `ANS 是${term("lifo")}的：解码时先取出的是<b>最后</b>编码的符号。实际系统因此把消息倒着编码，让解码按正序进行。这种“栈”性质也让 bits-back 编码（BB-ANS）成为可能：它先从状态里“借”出一些比特拿来用，解码时再原样还回去（见学习型压缩一节）。`,
            `ANS is ${term("lifo")}: decoding pops the <b>last</b> encoded symbol first. Real systems therefore encode the message backwards so that decoding runs forwards. This stack behaviour also makes bits-back coding (BB-ANS) possible: it “borrows” some bits out of the state to use, and decoding gives them back exactly (see the learned-compression module).`) + "</p>")}`,

        play: `
          <div class="toy" data-ans-play>
            <p class="toy-hint">${L(
              `把整数排成每行 M 个。每一列分给一个符号，A 占 f[A] 列，B 占 f[B] 列……（这就是${term("symbol-frequency")}）。编码 s 的规则是：<b>新状态 = 第 x 个属于 s 的格子</b>（从 0 数起）。符号占的列越少，第 x 个格子就越远，状态涨得越快。`,
              `Lay the integers out in rows of M. Each column belongs to one symbol: A gets f[A] columns, B gets f[B], and so on (the ${term("symbol-frequency", "quantized frequencies")}). The rule for encoding s: <b>the new state is the x-th cell that belongs to s</b> (counting from 0). The fewer columns a symbol owns, the further away its x-th cell, and the faster the state grows.`)}</p>
            <div class="toy-row">
              ${symbols.map((s, i) => `<label><span>f[${s}] <output data-fout="${s}"></output></span><input type="range" min="1" max="6" value="${[5, 2, 1][i]}" data-f="${s}"></label>`).join("")}
            </div>
            <div class="toy-row">
              <label><span>${L("当前状态 x", "Current state x")} <output data-xout></output></span><input type="range" min="1" max="11" value="5" data-x></label>
              <div class="seg" role="group" aria-label="${L("要编码的符号", "Symbol to encode")}">
                ${symbols.map((s, i) => `<button type="button" data-sym="${s}" aria-pressed="${i === 1}">${L("编码 ", "Encode ")}${s}</button>`).join("")}
              </div>
            </div>
            <div data-ans-grid></div>
            <p class="readout" data-ans-readout aria-live="polite"></p>
          </div>`,

        build: `
          <p>${L(
            "“第 x 个属于 s 的格子”可以直接算出来：x 除以 f[s] 得到行号，余数决定落在 s 的哪一列；c[s] 是 s 的第一列（排在 s 前面的符号的频数之和）。解码反过来：x mod M 是列号，告诉你符号；再把行号和列号换回旧的 x。下面用上面设置的频数编码一条消息，然后再把它解码出来。",
            "“The x-th cell belonging to s” can be computed directly: x divided by f[s] gives the row, and the remainder picks which of s's columns; c[s] is s's first column (the sum of the frequencies of the symbols before s). Decoding runs it backwards: x mod M is the column, which names the symbol; the row and column then give back the old x. Below, a message is encoded with the frequencies set above and then decoded again.")}</p>
          <div class="toy" data-ans-walk>
            <div class="toy-row">
              <label>${L("消息（A/B/C，最多 12 个）", "Message (A/B/C, up to 12)")}<input type="text" value="ABAACA" maxlength="12" data-msg spellcheck="false"></label>
            </div>
            ${stepperControls()}
            <div class="walk">
              <div class="walk-state">
                <div class="stat-row" data-ans-state></div>
                <div data-ans-stack></div>
                <div data-ans-chart></div>
                <p class="explain" aria-live="polite"></p>
              </div>
              ${pseudo([
                "function ENCODE(message):   // M = sum of f; c[s] = first column of s",
                "  x ← 16",
                "  for each s in message:",
                "    x ← ⌊x / f[s]⌋·M + c[s] + (x mod f[s])",
                "  return x",
                "function DECODE(x, n):",
                "  repeat n times:",
                "    r ← x mod M             // the column",
                "    s ← symbol owning column r",
                "    x ← f[s]·⌊x / M⌋ + r − c[s]",
                "    output s                // reverse order",
              ])}
            </div>
          </div>
          ${note("warn", "<p>" + L(
            `这里为了看清楚，让 x 无限增长（消息很短，普通整数就够）。实际的 rANS（这里演示的就是这种“范围”变体）把 x 限制在固定范围内（例如 32 位）：x 太大时先把低位比特写到码流里再编码，解码时再读回来。这一步就是${term("renormalization")}，不改变上面的核心公式。`,
            `To keep things visible, x is allowed to grow without limit here (the message is short, so ordinary integers suffice). Real rANS (the “range” variant shown here) keeps x within a fixed range, say 32 bits: when x gets too big, its low bits are written to the stream before encoding, and read back during decoding. This is ${term("renormalization")}, and it does not change the core formula above.`) + "</p>")}`,

        remember: [
          L("ANS 用一个整数 x 作状态；编码概率为 p 的符号让 log₂ x 约增加 −log₂ p 比特。", "ANS keeps one integer x as its state; encoding a symbol of probability p adds about −log₂ p bits to log₂ x."),
          L("它是后进先出的：解码顺序和编码顺序相反，所以编码器通常倒着处理消息。", "It is last in, first out: symbols decode in reverse order, so encoders usually process the message backwards."),
          L("压缩率接近算术编码，但每个符号只需更新一个整数、做几次乘除，速度快；Zstandard、JPEG XL 等都用它的变体。", "It compresses about as well as arithmetic coding but updates just one integer with a few multiplications and divisions per symbol, so variants of it run inside Zstandard and JPEG XL."),
        ],

        check: [
          {
            q: L("M = 8，f[A] = 4。在一个很大的状态 x 上编码 A，x 大约变成多少？", "M = 8 and f[A] = 4. Encoding A on a large state x makes x about how big?"),
            options: ["x + 4", "2x", "8x"],
            answer: 1,
            why: L("x 约乘以 M / f[A] = 8/4 = 2，也就是多 1 比特，正好等于 −log₂(4/8)。", "x is multiplied by about M / f[A] = 8/4 = 2, one extra bit, exactly −log₂(4/8)."),
          },
          {
            q: L("按 A、B、C 的顺序编码后，解码器最先输出哪个符号？", "After encoding A, B, then C, which symbol does the decoder output first?"),
            options: ["A", "B", "C"],
            answer: 2,
            why: L("ANS 像栈一样后进先出，最后编码的 C 最先被取出。", "ANS behaves like a stack: C, encoded last, comes out first."),
          },
        ],
      };
    },

    mount(root) {
      const play = root.querySelector("[data-ans-play]");
      const walk = root.querySelector("[data-ans-walk]");
      const freqInputs = [...play.querySelectorAll("[data-f]")];
      const xInput = play.querySelector("[data-x]");
      let chosen = "B";

      const readFreq = () => {
        const freq = {};
        freqInputs.forEach(input => {
          freq[input.dataset.f] = Number(input.value);
          play.querySelector('[data-fout="' + input.dataset.f + '"]').textContent = input.value;
        });
        return freq;
      };

      const drawPlay = () => {
        const freq = readFreq();
        const { M, c } = tables(freq);
        const x = Number(xInput.value);
        play.querySelector("[data-xout]").textContent = x;
        play.querySelectorAll("[data-sym]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sym === chosen)));
        const target = encodeOne(x, chosen, freq, M, c);
        const rows = Math.max(4, Math.floor(target / M) + 2);
        // Index each cell among the cells of the chosen symbol.
        let count = 0;
        const W = 560, cellW = Math.min(46, (W - 40) / M), cellH = 30, left = 36;
        let svg = "";
        symbols.forEach(s => {
          const x0 = left + c[s] * cellW;
          svg += '<text x="' + (x0 + freq[s] * cellW / 2) + '" y="12" text-anchor="middle" font-size="12" font-weight="700">' + s + "</text>";
        });
        for (let row = 0; row < rows; row++) {
          svg += '<text class="muted" x="' + (left - 8) + '" y="' + (22 + row * cellH + 20) + '" text-anchor="end">' + L("行", "row") + " " + row + "</text>";
          for (let col = 0; col < M; col++) {
            const n = row * M + col;
            const s = slotSymbol(col, freq, c);
            const mine = s === chosen;
            const index = mine ? count++ : -1;
            const passed = mine && index < x;
            const isTarget = n === target;
            const px = left + col * cellW, py = 20 + row * cellH;
            svg += '<rect x="' + (px + 1) + '" y="' + (py + 1) + '" width="' + (cellW - 2) + '" height="' + (cellH - 2) + '" rx="3" fill="' + colors[s] + '" opacity="' +
              (isTarget ? 1 : mine ? (passed ? 0.75 : 0.45) : 0.14) + '"' + (isTarget ? ' stroke="#16282d" stroke-width="2.5"' : "") + "/>";
            svg += '<text x="' + (px + cellW / 2) + '" y="' + (py + 14) + '" text-anchor="middle" font-size="11"' + (isTarget ? ' font-weight="700"' : "") + ">" + n + "</text>";
            if (mine && index <= x) svg += '<text class="muted" x="' + (px + cellW / 2) + '" y="' + (py + 25) + '" text-anchor="middle" font-size="9">#' + index + "</text>";
          }
        }
        const H = 24 + rows * cellH;
        const vbW = left + M * cellW + 4;
        play.querySelector("[data-ans-grid]").innerHTML = '<svg class="chart" style="max-width:' + Math.round(vbW * 1.1) + 'px" viewBox="0 0 ' + vbW + " " + H + '" role="img" aria-label="' +
          L("按每行 M 个排列的整数，颜色表示所属符号", "Integers in rows of M, colored by the symbol that owns each column") + '">' + svg + "</svg>";
        const p = freq[chosen] / M;
        play.querySelector("[data-ans-readout]").innerHTML = L(
          "编码 " + chosen + "：x′ = ⌊" + x + "/" + freq[chosen] + "⌋·" + M + " + " + c[chosen] + " + (" + x + " mod " + freq[chosen] + ") = <b>" + target + "</b>。" +
          "x 变大了 " + (target / x).toFixed(2) + " 倍；M/f = " + (M / freq[chosen]).toFixed(2) + "，即 −log₂ p = " + (-Math.log2(p)).toFixed(2) + " 比特。",
          "Encode " + chosen + ": x′ = ⌊" + x + "/" + freq[chosen] + "⌋·" + M + " + " + c[chosen] + " + (" + x + " mod " + freq[chosen] + ") = <b>" + target + "</b>. " +
          "x grew " + (target / x).toFixed(2) + "×; M/f = " + (M / freq[chosen]).toFixed(2) + ", i.e. −log₂ p = " + (-Math.log2(p)).toFixed(2) + " bits.");
      };

      play.addEventListener("click", event => {
        const button = event.target.closest("[data-sym]");
        if (!button) return;
        chosen = button.dataset.sym;
        drawPlay();
      });
      xInput.addEventListener("input", drawPlay);

      // Step-through encode then decode.
      const msgInput = walk.querySelector("[data-msg]");
      let currentRender = () => {};
      const controller = stepper(walk, { steps: [{ kind: "init" }], render: (step, i) => currentRender(step, i) });

      const buildWalk = () => {
        const freq = readFreq();
        const { M, c } = tables(freq);
        const message = msgInput.value.toUpperCase().replace(/[^ABC]/g, "").slice(0, 12) || "A";
        const n = message.length;
        const xs = [START];
        for (const s of message) xs.push(encodeOne(xs[xs.length - 1], s, freq, M, c));
        const ideal = [0];
        for (const s of message) ideal.push(ideal[ideal.length - 1] - Math.log2(freq[s] / M));
        const steps = [{ kind: "init", x: START, pushed: 0, popped: 0 }];
        for (let i = 1; i <= n; i++) steps.push({ kind: "encode", x: xs[i], pushed: i, popped: 0 });
        for (let j = 1; j <= n; j++) steps.push({ kind: "decode", x: xs[n - j], pushed: n, popped: j });

        currentRender = step => {
          const bits = Math.log2(step.x) - Math.log2(START);
          const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
          walk.querySelector("[data-ans-state]").innerHTML =
            stat(L("状态 x", "State x"), step.x) +
            stat(L("二进制", "Binary"), '<span style="font-size:.8em;word-break:break-all">' + step.x.toString(2) + "</span>") +
            stat(L("已用比特 log₂x − log₂16", "Bits used, log₂x − log₂16"), bits.toFixed(2));
          const stackSymbols = [...message].slice(0, step.pushed);
          walk.querySelector("[data-ans-stack]").innerHTML =
            cells(stackSymbols.length ? stackSymbols : ["·"], {
              title: L("已编码（栈，右端是栈顶）", "Encoded (a stack; the top is on the right)"),
              classes: stackSymbols.map((_, k) => k >= n - step.popped ? "dim" : ""),
            }) +
            (step.kind === "decode" ? cells([...message].slice(n - step.popped).reverse(), {
              title: L("解码输出（按取出顺序）", "Decoder output, in the order it comes out"), classes: Array(step.popped).fill("hit"),
            }) : "");
          const upto = step.kind === "decode" ? n - step.popped : step.pushed;
          const shownBits = xs.slice(0, upto + 1).map(x => Math.log2(x) - Math.log2(START));
          walk.querySelector("[data-ans-chart]").innerHTML = barChart(shownBits, {
            labels: shownBits.map((_, k) => k === 0 ? "x₀" : message[k - 1]),
            max: Math.max(1, Math.log2(xs[n]) - Math.log2(START)), height: 130, highlight: upto,
            format: v => v.toFixed(1), title: L("每一步后状态的比特数", "Bits in the state after each step"),
          });
          let text, lines;
          if (step.kind === "init") {
            lines = [1];
            text = L("从 x = 16 开始（起始位不计入成本）。M = " + M + "，频数 " + symbols.map(s => s + "=" + freq[s]).join("、") + "。",
              "Start at x = 16 (the starting bits are not counted). M = " + M + ", frequencies " + symbols.map(s => s + "=" + freq[s]).join(", ") + ".");
          } else if (step.kind === "encode") {
            const s = message[step.pushed - 1];
            const prev = xs[step.pushed - 1];
            lines = [2, 3];
            text = L("编码 " + s + "：⌊" + prev + "/" + freq[s] + "⌋·" + M + " + " + c[s] + " + " + (prev % freq[s]) + " = " + step.x +
              "。比特数增加 " + (Math.log2(step.x / prev)).toFixed(2) + "，理想值 −log₂(" + freq[s] + "/" + M + ") = " + (-Math.log2(freq[s] / M)).toFixed(2) + "。",
              "Encode " + s + ": ⌊" + prev + "/" + freq[s] + "⌋·" + M + " + " + c[s] + " + " + (prev % freq[s]) + " = " + step.x +
              ". Bits grow by " + (Math.log2(step.x / prev)).toFixed(2) + "; the ideal is −log₂(" + freq[s] + "/" + M + ") = " + (-Math.log2(freq[s] / M)).toFixed(2) + ".");
            if (step.pushed === n) {
              lines = [4];
              text += L(" 编码完成：总共约 " + bits.toFixed(2) + " 比特，理想总和 " + ideal[n].toFixed(2) + " 比特。",
                " Encoding done: about " + bits.toFixed(2) + " bits in total, against an ideal sum of " + ideal[n].toFixed(2) + ".");
            }
          } else {
            const before = xs[n - step.popped + 1];
            const r = before % M;
            const { s } = decodeOne(before, freq, M, c);
            lines = [7, 8, 9, 10];
            text = L(before + " mod " + M + " = " + r + "，落在 " + s + " 的列里，所以输出 " + s + "。撤销编码后状态回到 " + step.x + "，正是编码 " + s + " 之前的值。",
              before + " mod " + M + " = " + r + ", which is one of " + s + "'s columns, so output " + s + ". Undoing the step brings the state back to " + step.x + ", exactly its value before " + s + " was encoded.");
          }
          highlightLines(walk, lines);
          walk.querySelector(".explain").innerHTML = text;
        };
        controller.refresh(steps);
      };

      const onFreq = () => { drawPlay(); buildWalk(); };
      freqInputs.forEach(input => input.addEventListener("input", onFreq));
      msgInput.addEventListener("input", buildWalk);
      drawPlay();
      buildWalk();
    },
  });
})();
