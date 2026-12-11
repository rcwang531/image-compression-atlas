"use strict";

defineTerms({
  "arithmetic-coding": {
    zh: ["算术编码", "把整条消息表示成 [0, 1) 里的一个小区间，再写出能落在该区间里的一个二进制小数。概率越大的消息，区间越宽，需要的比特越少。"],
    en: ["Arithmetic coding", "Represents a whole message as a small interval inside [0, 1), then writes out a binary fraction that lies in it. More probable messages leave wider intervals and need fewer bits.", "arithmetic coding"],
  },
  interval: {
    zh: ["区间", "两个数之间的一段，例如 [0.2, 0.5) 表示所有满足 0.2 ≤ v < 0.5 的数。它的宽度是 0.5 − 0.2 = 0.3。"],
    en: ["Interval", "The stretch of numbers between two endpoints. [0.2, 0.5) means every v with 0.2 ≤ v < 0.5; its width is 0.5 − 0.2 = 0.3."],
  },
  "cumulative-probability": {
    zh: ["累积概率", "排在某个符号之前的所有符号的概率之和，记作 C[s]。它决定该符号的子区间从哪里开始。"],
    en: ["Cumulative probability", "The sum of the probabilities of all symbols listed before symbol s, written C[s]. It tells where that symbol's sub-interval starts."],
  },
  "binary-fraction": {
    zh: ["二进制小数", "用 0/1 写的小数：0.101₂ = 1/2 + 0/4 + 1/8 = 0.625。写出 k 位就能指定一个宽度为 2⁻ᵏ 的位置。"],
    en: ["Binary fraction", "A fraction written in 0s and 1s: 0.101₂ = 1/2 + 0/4 + 1/8 = 0.625. Writing k digits pins down a position to within 2⁻ᵏ."],
  },
  renormalization: {
    zh: ["重归一化", "实际编码器只用有限位整数，所以要不时把已经确定的比特写出去、把工作数值缩放回固定范围，使精度不会耗尽。算术编码里是输出区间已确定的高位并放大区间；rANS 里是状态太大时输出它的低位。"],
    en: ["Renormalization", "Real coders use fixed-size integers, so from time to time they write out bits that are already settled and rescale their working number back into a fixed range, so precision never runs out. Arithmetic coding outputs the settled leading bits of the interval and widens it; rANS outputs the low bits of its state when the state grows too large."],
  },
});

(() => {
  const symbols = ["A", "B", "C"];
  const colors = { A: "#7fa894", B: "#8ea3cf", C: "#d6a879" };

  function model(weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    const P = {}, C = {};
    let running = 0;
    symbols.forEach((s, i) => {
      P[s] = weights[i] / total;
      C[s] = running;
      running += P[s];
    });
    return { P, C };
  }

  // Huffman code lengths for a 3-symbol alphabet: the most probable symbol gets 1 bit, the other two get 2.
  function huffmanLengths(P) {
    const sorted = [...symbols].sort((a, b) => P[b] - P[a]);
    return { [sorted[0]]: 1, [sorted[1]]: 2, [sorted[2]]: 2 };
  }

  function encodeSteps(message, P, C) {
    const levels = [{ low: 0, high: 1 }];
    for (const s of message) {
      const { low, high } = levels[levels.length - 1];
      const width = high - low;
      levels.push({ low: low + width * C[s], high: low + width * (C[s] + P[s]) });
    }
    return levels;
  }

  // The shortest binary fraction m / 2^k inside [low, high).
  function shortestFraction(low, high) {
    for (let k = 1; k < 60; k++) {
      const m = Math.ceil(low * 2 ** k);
      if (m / 2 ** k < high) return { k, value: m / 2 ** k, digits: m.toString(2).padStart(k, "0") };
    }
    return null;
  }

  const digitsFor = width => Math.min(12, Math.max(3, Math.ceil(-Math.log10(width)) + 2));

  function funnel(levels, message, P, C, shown, finalFraction) {
    const W = 360, barH = 24, gap = 26, left = 10, right = W - 10;
    const span = right - left;
    const H = shown * (barH + gap) + barH + 26;
    let svg = "";
    for (let i = 0; i <= shown; i++) {
      const y = 8 + i * (barH + gap);
      const { low, high } = levels[i];
      const width = high - low;
      const d = digitsFor(width);
      const last = i === shown;
      const isFinal = i === message.length;
      if (isFinal) {
        svg += '<rect x="' + left + '" y="' + y + '" width="' + span + '" height="' + barH + '" rx="3" fill="#e9eff7" stroke="#294d77"/>';
        svg += '<text x="' + (left + 6) + '" y="' + (y + 16) + '" font-size="11">' + L("最终区间", "final interval") + "</text>";
        if (finalFraction) {
          const x = left + (finalFraction.value - low) / width * span;
          svg += '<line x1="' + x + '" x2="' + x + '" y1="' + (y - 4) + '" y2="' + (y + barH + 4) + '" stroke="#16282d" stroke-width="2"/>';
          svg += '<circle class="dot-mark" cx="' + x + '" cy="' + (y + barH / 2) + '" r="5"/>';
        }
      } else {
        symbols.forEach(s => {
          const x = left + C[s] * span, w = P[s] * span;
          const chosen = !last && message[i] === s;
          const faded = !last && !chosen;
          svg += '<rect x="' + (x + 1) + '" y="' + y + '" width="' + Math.max(1, w - 2) + '" height="' + barH + '" rx="3" fill="' + colors[s] + '"' +
            (faded ? ' opacity="0.3"' : "") + (chosen ? ' stroke="#16282d" stroke-width="2"' : "") + "/>";
          if (w > 12) svg += '<text x="' + (x + w / 2) + '" y="' + (y + 16) + '" text-anchor="middle" font-size="12" font-weight="700"' + (faded ? ' opacity="0.45"' : "") + ">" + s + "</text>";
        });
        if (!last) {
          const s = message[i];
          const x1 = left + C[s] * span, x2 = left + (C[s] + P[s]) * span;
          const yb = y + barH, yn = y + barH + gap;
          svg += '<polygon points="' + x1 + "," + yb + " " + x2 + "," + yb + " " + right + "," + yn + " " + left + "," + yn + '" fill="' + colors[s] + '" opacity="0.18"/>';
        }
      }
      svg += '<text class="muted" x="' + left + '" y="' + (y + barH + 12) + '">' + low.toFixed(d) + "</text>";
      svg += '<text class="muted" x="' + right + '" y="' + (y + barH + 12) + '" text-anchor="end">' + high.toFixed(d) + "</text>";
    }
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' +
      L("区间逐步缩小，每一层都是上一层所选部分放大后的样子", "The interval narrowing; each row is the chosen part of the row above, zoomed in") + '">' + svg + "</svg>";
  }

  registerModule({
    id: "arithmetic",
    part: "foundations",
    order: 4,
    track: "entropy",
    title: ["算术编码", "Arithmetic coding"],
    summary: [
      "把整条消息变成 [0, 1) 中的一个区间：每个符号按概率把区间切小，最后只需写出区间里的一个数。",
      "Turn a whole message into one interval inside [0, 1): each symbol shrinks the interval by its probability, and you only write down one number inside it.",
    ],
    needs: ["entropy", "huffman"],
    milestones: ["arithmetic"],

    render() {
      return {
        idea: `
          <p>${L(
            `Huffman 给每个${term("symbol")}一个整数位长的码字，所以一个概率 0.9 的符号也至少花 1 比特，而它的${term("information-content")}只有 −log₂ 0.9 ≈ 0.15 比特。符号越“可预测”，这种浪费越大。`,
            `Huffman gives every ${term("symbol")} a codeword with a whole number of bits, so even a symbol with probability 0.9 costs at least 1 bit, although its ${term("information-content")} is only −log₂ 0.9 ≈ 0.15 bits. The more predictable the data, the bigger the waste.`)}</p>
          <p>${L(
            `${term("arithmetic-coding")}不给单个符号分配码字，而是给<b>整条消息</b>分配一个${term("interval")}。从 [0, 1) 出发，把它按各符号的概率切成几段，保留当前符号那一段；下一个符号再在这一段里继续切。`,
            `${term("arithmetic-coding", "Arithmetic coding")} does not hand out codewords per symbol. It assigns one ${term("interval")} to the <b>whole message</b>. Start from [0, 1), cut it into pieces sized by each symbol's probability, keep the piece of the current symbol, and cut that piece again for the next symbol.`)}</p>
          ${(() => {
            const { P, C } = model([6, 3, 1]);
            return '<figure class="diagram">' + funnel(encodeSteps("AB", P, C), "AB", P, C, 2, null) + "<figcaption>" + L(
              "P(A)=0.6、P(B)=0.3、P(C)=0.1 时编码 “AB”：先保留 A 段 [0, 0.6)，再在其中保留 B 段，得到 [0.36, 0.54)。宽度 0.18 = 0.6 × 0.3。",
              "Encoding “AB” with P(A)=0.6, P(B)=0.3, P(C)=0.1: keep A's piece [0, 0.6), then B's piece inside it, giving [0.36, 0.54). Its width 0.18 = 0.6 × 0.3.") + "</figcaption></figure>";
          })()}
          ${note("key", "<p>" + L(
            `最后的区间宽度正好等于整条消息的概率 p(消息) = p₁·p₂·…·pₙ。要指出一个宽度为 w 的区间里的某个数，最多需要 ⌈−log₂ w⌉ 位${term("binary-fraction")}。所以总比特 ≈ −log₂ p(消息) = 每个符号的信息量之和——位数可以是“分数”地分摊到每个符号上。`,
            `The final width equals the probability of the whole message, p(message) = p₁·p₂·…·pₙ. Pointing at a number inside an interval of width w takes at most ⌈−log₂ w⌉ digits of a ${term("binary-fraction")}. So the total is ≈ −log₂ p(message), the sum of each symbol's information: bits are shared out to symbols in fractions.`) + "</p>")}
          <p>${L(
            "解码器拿到这个数后，重复同样的切分：看它落在哪一段，就知道第一个符号；再放大那一段，看下一个符号……只要编码器和解码器使用相同的概率，它们就会走完全相同的路径。",
            "The decoder takes that number and repeats the same cuts: whichever piece it falls in names the first symbol; zoom into that piece to find the next, and so on. As long as both sides use the same probabilities, they walk exactly the same path.")}</p>`,

        play: `
          <div class="toy" data-ac-play>
            <p class="toy-hint">${L(
              "只有两个符号：常见的 a 和罕见的 b。拖动 a 的概率，比较编码 100 个符号时 Huffman 和算术编码各需要多少比特。",
              "Only two symbols: a common one, a, and a rare one, b. Drag the probability of a and compare how many bits Huffman and arithmetic coding need for 100 symbols.")}</p>
            <div class="toy-row">
              <label><span>${L("a 的概率", "Probability of a")} <output></output></span><input type="range" min="50" max="99" value="90" data-p></label>
            </div>
            <div data-ac-bars></div>
            <div class="stat-row" data-ac-stats></div>
          </div>`,

        build: `
          <p>${L(
            `编码器只维护两个数 low 和 high。每个符号把区间缩到它那一段：起点加上 ${term("cumulative-probability")} C[s] 乘宽度，长度变为原宽度乘 P[s]。输入一条只含 A、B、C 的消息，逐步观察区间怎样一层层放大。`,
            `The encoder keeps just two numbers, low and high. Each symbol shrinks the interval to its own piece: the start moves by the ${term("cumulative-probability")} C[s] times the width, and the width is multiplied by P[s]. Type a message of A, B, and C and step through how each row zooms into the one above.`)}</p>
          <div class="toy" data-ac-walk>
            <div class="toy-row">
              <label>${L("消息（A/B/C，最多 10 个）", "Message (A/B/C, up to 10)")}<input type="text" value="AAABAAAA" maxlength="10" data-msg spellcheck="false"></label>
              ${symbols.map((s, i) => `<label><span>${L("权重 ", "Weight ")}${s} <output data-wout="${s}"></output></span><input type="range" min="1" max="9" value="${[6, 3, 1][i]}" data-w="${s}"></label>`).join("")}
            </div>
            ${stepperControls()}
            <div class="walk">
              <div class="walk-state">
                <div data-ac-funnel></div>
                <div data-ac-table></div>
                <p class="explain" aria-live="polite"></p>
              </div>
              ${pseudo([
                "function ENCODE(message, P, C):",
                "  low ← 0;  high ← 1",
                "  for each s in message:",
                "    width ← high − low",
                "    high ← low + width · (C[s] + P[s])",
                "    low  ← low + width · C[s]",
                "  return shortest binary fraction in [low, high)",
              ], { title: L("编码器", "Encoder") })}
            </div>
            <div class="stat-row" data-ac-stats2></div>
          </div>
          ${pseudo([
            "function DECODE(v, n, P, C):",
            "  low ← 0;  high ← 1",
            "  repeat n times:",
            "    t ← (v − low) / (high − low)      // where v sits, from 0 to 1",
            "    s ← the symbol with C[s] ≤ t < C[s] + P[s]",
            "    output s",
            "    width ← high − low",
            "    high ← low + width · (C[s] + P[s])",
            "    low  ← low + width · C[s]",
          ], { title: L("解码器：重复同样的切分", "Decoder: repeat the same cuts"), id: "decode" })}
          ${note("warn", "<p>" + L(
            `上面用的是实数，消息一长，区间宽度很快小于计算机浮点数的精度。实际的算术编码器用固定位数的整数，并做${term("renormalization")}：一旦 low 和 high 的最高位相同，这一位就已确定，立即输出并把区间放大 2 倍（区间卡在 1/2 两侧迟迟不分时还需额外处理，即“进位/下溢”问题）。另外，解码器需要知道何时停止（消息长度或专门的结束符号）。`,
            `The version above uses real numbers; for a long message the width quickly drops below floating-point precision. Real arithmetic coders use fixed-size integers and ${term("renormalization")}: as soon as low and high share their leading bit, that bit is settled, so it is written out and the interval is doubled (an interval stuck straddling 1/2 needs extra care, the “carry/underflow” problem). The decoder also needs to know when to stop (a message length or an end-of-message symbol).`) + "</p>")}`,

        remember: [
          L("算术编码给整条消息一个区间，宽度 = 消息的概率；所需比特 ≈ −log₂(宽度)。", "Arithmetic coding gives the whole message one interval whose width equals its probability; it costs about −log₂(width) bits."),
          L("它让每个符号花“分数个比特”，在概率很偏时远胜 Huffman，平均码长可以非常接近熵。", "It lets symbols cost fractional bits, so it beats Huffman when probabilities are skewed and gets very close to the entropy."),
          L("模型和编码器彻底分开：任何能给出概率的模型（包括自适应模型、神经网络）都能直接接上。", "It separates model from coder completely: any model that outputs probabilities, adaptive or neural, plugs straight in."),
        ],

        check: [
          {
            q: L("P(A)=0.5、P(B)=0.25、P(C)=0.25，编码消息 “AB” 后区间宽度是多少？", "With P(A)=0.5, P(B)=0.25, P(C)=0.25, what is the interval width after encoding “AB”?"),
            options: ["0.75", "0.125", "0.25"],
            answer: 1,
            why: L("宽度每步乘以当前符号的概率：1 × 0.5 × 0.25 = 0.125，需要约 −log₂ 0.125 = 3 比特。", "The width is multiplied by each symbol's probability: 1 × 0.5 × 0.25 = 0.125, so about −log₂ 0.125 = 3 bits."),
          },
          {
            q: L("为什么一个概率 0.99 的二元信源用算术编码比 Huffman 好得多？", "Why does arithmetic coding do far better than Huffman on a binary source with probability 0.99?"),
            options: [
              L("Huffman 每个符号至少 1 比特，算术编码可以平均只花约 0.08 比特", "Huffman needs at least 1 bit per symbol; arithmetic coding can average about 0.08 bits"),
              L("算术编码用了更准的概率", "Arithmetic coding uses better probabilities"),
              L("Huffman 不能处理二元字母表", "Huffman cannot handle a binary alphabet"),
            ],
            answer: 0,
            why: L("两者用同样的概率；差别在于 Huffman 的码长只能是整数，而熵 H(0.99) ≈ 0.08 比特。", "Both use the same probabilities; the difference is that Huffman lengths must be whole numbers, while H(0.99) ≈ 0.08 bits."),
          },
        ],
      };
    },

    mount(root) {
      // Two-symbol comparison.
      const play = root.querySelector("[data-ac-play]");
      const slider = play.querySelector("[data-p]");
      const drawPlay = () => {
        const p = Number(slider.value) / 100;
        const h = -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
        play.querySelector("output").textContent = p.toFixed(2);
        const huff = 100, arith = 100 * h;
        play.querySelector("[data-ac-bars]").innerHTML = barChart([huff, arith], {
          labels: ["Huffman", L("算术编码", "Arithmetic")], height: 140, width: 360, max: 100,
          format: v => v.toFixed(0) + " b", highlight: 1, title: L("100 个符号的比特数", "Bits for 100 symbols"),
        });
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        play.querySelector("[data-ac-stats]").innerHTML =
          stat(L("a 的信息量 −log₂ p", "Information in a, −log₂ p"), (-Math.log2(p)).toFixed(3) + " b") +
          stat(L("Huffman 每符号", "Huffman per symbol"), "1 b") +
          stat(L("算术编码每符号 ≈ 熵", "Arithmetic per symbol ≈ entropy"), h.toFixed(3) + " b");
      };
      slider.addEventListener("input", drawPlay);
      drawPlay();

      // Step-through encoder.
      const walk = root.querySelector("[data-ac-walk]");
      const msgInput = walk.querySelector("[data-msg]");
      const weightInputs = [...walk.querySelectorAll("[data-w]")];

      const build = () => {
        const message = (msgInput.value.toUpperCase().replace(/[^ABC]/g, "").slice(0, 10)) || "A";
        const weights = weightInputs.map(input => Number(input.value));
        weightInputs.forEach(input => { walk.querySelector('[data-wout="' + input.dataset.w + '"]').textContent = input.value; });
        const { P, C } = model(weights);
        const levels = encodeSteps(message, P, C);
        const final = levels[message.length];
        const fraction = shortestFraction(final.low, final.high);
        const lengths = huffmanLengths(P);
        const huffBits = [...message].reduce((sum, s) => sum + lengths[s], 0);
        const steps = [{ kind: "init", i: 0 }];
        for (let i = 1; i <= message.length; i++) steps.push({ kind: "symbol", i });
        steps.push({ kind: "emit", i: message.length });

        const render = step => {
          const shown = step.i;
          walk.querySelector("[data-ac-funnel]").innerHTML = funnel(levels, message, P, C, shown, step.kind === "emit" ? fraction : null);
          const { low, high } = levels[shown];
          const width = high - low;
          const d = digitsFor(width);
          walk.querySelector("[data-ac-table]").innerHTML = cells([...message], {
            classes: [...message].map((_, j) => j < shown ? "hit" : "dim"),
            title: L("消息", "Message"),
          }) + table(["low", "high", L("宽度", "width"), "−log₂ " + L("宽度", "width")],
            [[low.toFixed(d), high.toFixed(d), width.toPrecision(3), (-Math.log2(width)).toFixed(2)]], { compact: true });
          let text, lines;
          if (step.kind === "init") {
            lines = [1];
            text = L("开始时区间是整个 [0, 1)。它按概率切成 A、B、C 三段：", "We start with all of [0, 1). It is cut into pieces for A, B, and C by probability: ") +
              symbols.map(s => s + " = " + P[s].toFixed(2)).join(", ") + L("。", ".");
          } else if (step.kind === "symbol") {
            const s = message[step.i - 1];
            lines = [2, 3, 4, 5];
            text = L("符号 " + s + "：保留它那一段（宽度 × " + P[s].toFixed(2) + "），并把这一段放大成下一行。",
              "Symbol " + s + ": keep its piece (width × " + P[s].toFixed(2) + ") and stretch it into the next row.") +
              (P[s] < 0.2 ? L(" 罕见符号让区间缩得很厉害，会多花比特。", " A rare symbol shrinks the interval a lot, which costs bits.") : "");
          } else {
            lines = [6];
            text = fraction
              ? L("区间里最短的二进制小数是 0." + fraction.digits + "₂（黑点）。写出这 " + fraction.k + " 位（再加上消息长度），解码器就能还原整条消息。",
                "The shortest binary fraction inside the interval is 0." + fraction.digits + "₂ (black dot). Writing these " + fraction.k + " digits (plus the message length) is enough for the decoder to recover the whole message.")
              : "";
            if (fraction && fraction.k > huffBits) text += L(
              " 这里 Huffman 反而更短：单条短消息有运气成分，它可能恰好适合 Huffman 的码长，而算术编码结尾凑整数位还要多花最多 1 比特。消息变长、权重更悬殊时，平均而言算术编码领先。",
              " Here Huffman is shorter: one short message involves luck. It may happen to suit Huffman's code lengths, and arithmetic coding pays up to 1 extra bit to end on whole digits. With longer messages and more lopsided weights, arithmetic coding wins on average.");
            else if (fraction && fraction.k < -Math.log2(width)) text += L(
              " 这次碰巧有一个很短的小数落在区间里，所以比理想值还少；平均而言做不到这一点。",
              " This time a short fraction happens to land inside, so it beats the ideal count; on average that cannot happen.");
          }
          highlightLines(walk, lines);
          walk.querySelector(".explain").innerHTML = text;
          const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
          walk.querySelector("[data-ac-stats2]").innerHTML =
            stat(L("理想比特 −log₂(最终宽度)", "Ideal bits −log₂(final width)"), (-Math.log2(final.high - final.low)).toFixed(2)) +
            stat(L("算术编码实际写出", "Arithmetic coding writes"), (fraction ? fraction.k : "–") + " bits") +
            stat(L("Huffman（码长 A/B/C = ", "Huffman (lengths A/B/C = ") + symbols.map(s => lengths[s]).join("/") + ")", huffBits + " bits");
        };
        currentRender = render;
        controller.refresh(steps);
      };

      // The stepper always calls the latest render, so inputs can rebuild the steps.
      let currentRender = () => {};
      const controller = stepper(walk, { steps: [{ kind: "init", i: 0 }], render: (step, i) => currentRender(step, i) });
      msgInput.addEventListener("input", build);
      weightInputs.forEach(input => input.addEventListener("input", build));
      build();
    },
  });
})();
