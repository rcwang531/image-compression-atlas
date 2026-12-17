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

  // Zoom factor 1/width as a readable number.
  const zoomText = width => {
    const z = 1 / width;
    return "×" + (z < 10 ? z.toFixed(1) : Math.round(z).toLocaleString("en-US"));
  };

  // decodeValue: when given, a small dot on every row shows where that number sits in the row (decoding).
  function funnel(levels, message, P, C, shown, finalFraction, decodeValue) {
    const W = 460, barH = 24, gap = 26, left = 10, right = 340, top = 22;
    const span = right - left;
    const rx0 = 356, rx1 = W - 8, rspan = rx1 - rx0;
    const H = top + shown * (barH + gap) + barH + 26;
    let svg = '<text class="muted" x="' + rx0 + '" y="12" font-size="10">' + L("在 [0, 1) 中的位置", "where in [0, 1)") + "</text>";
    for (let i = 0; i <= shown; i++) {
      const y = top + i * (barH + gap);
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
          svg += '<circle cx="' + x + '" cy="' + (y + barH / 2) + '" r="5" style="fill:#16282d;stroke:#fff;stroke-width:2"/>';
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
        if (decodeValue !== undefined && i < message.length) {
          const x = left + (decodeValue - low) / width * span;
          svg += '<circle cx="' + x + '" cy="' + (y + barH - 5) + '" r="3.5" style="fill:#16282d;stroke:#fff;stroke-width:1.5"/>';
        }
      }
      // Mini ruler: the whole [0, 1) line with this row's interval marked at its true position and size.
      const sx = rx0 + low * rspan, sw = Math.max(2, width * rspan);
      svg += '<rect x="' + rx0 + '" y="' + (y + 4) + '" width="' + rspan + '" height="6" rx="2" fill="#e3e8e6"/>';
      svg += '<rect x="' + Math.min(sx, rx1 - 2) + '" y="' + (y + 2) + '" width="' + sw + '" height="10" rx="2" fill="#294d77"/>';
      svg += '<text x="' + rx0 + '" y="' + (y + 24) + '" font-size="10.5">' + (i === 0 ? L("整条线", "whole line") : L("放大 ", "zoom ") + zoomText(width)) + "</text>";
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
    tldr: [
      "Huffman 编码给每个符号至少花 1 比特，哪怕这个符号有 90% 的把握出现，只值 0.15 比特。算术编码不再给单个符号分配码字，而是把整条消息变成一个数。从 0 到 1 的区间开始，按概率把它分给各个符号，留下第一个符号的那一段，再用同样的比例切分这一段，留下第二个符号的那一份，如此继续。常见的符号只让区间缩小一点，罕见的让它缩小很多，所以最后的宽度正好等于整条消息的概率，而指出区间里一个数所需的比特，几乎正好等于消息的信息量。解码器做同样的切分，看这个数落在哪一段，就知道是哪个符号。因为编码器只需要概率，所以概率可以来自任何模型，包括神经网络，而且每个符号都可以换一套。",
      "Huffman coding spends at least 1 bit on every symbol, even on one that is 90% certain and worth only 0.15 bits. Arithmetic coding gives no symbol a codeword of its own; instead it turns the whole message into a single number. Start with the interval from 0 to 1 and divide it among the symbols according to their probabilities. Keep the part that belongs to the first symbol, divide that part in the same proportions, keep the part for the second symbol, and so on. Likely symbols shrink the interval a little and unlikely ones shrink it a lot, so its final width equals the probability of the whole message, and the bits needed to point at a number inside it almost exactly match the information in the message. The decoder makes the same cuts and reads off each symbol from where the number falls. Since the coder only needs probabilities, they can come from any model, even a neural network, and can change with every symbol.",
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
            ${guide({
              shows: L(
                "一条消息只有两种符号：常见的 a 和罕见的 b。Huffman 每个符号至少花 1 比特；算术编码可以花“零点几比特”。滑块控制 a 有多常见，柱子是编码 100 个符号的总比特数。",
                "A message with only two symbols: a common one, a, and a rare one, b. Huffman must spend at least 1 bit per symbol; arithmetic coding can spend a fraction of a bit. The slider sets how common a is; the bars are the total bits for 100 symbols."),
              tries: [
                { do: L("把 a 的概率拖到 0.99。", "Drag the probability of a to 0.99."), set: { target: "[data-p]", value: "99" },
                  see: L("Huffman 仍是 100 比特（每个符号 1 比特），算术编码只要约 8 比特：几乎全是 a 时，每个 a 几乎不带信息。",
                    "Huffman stays at 100 bits (1 bit per symbol), while arithmetic coding needs only about 8 bits: when almost everything is a, each a carries almost no information.") },
                { do: L("把它拖到 0.50。", "Drag it to 0.50."), set: { target: "[data-p]", value: "50" },
                  see: L("两根柱子一样高，都是 100 比特。a 和 b 一样常见时，每个符号本来就值 1 比特，算术编码没有可省的。",
                    "Both bars are equal at 100 bits. When a and b are equally likely, each symbol really is worth 1 bit, so there is nothing to save.") },
                { do: L("在两者之间慢慢拖，看下方的一句话。", "Drag slowly in between and read the sentence below the bars."),
                  see: L("a 越常见，差距越大。比如 0.75 时算术编码约 81 比特，0.90 时约 47 比特，而 Huffman 一直是 100。",
                    "The more common a is, the bigger the gap. At 0.75 arithmetic coding needs about 81 bits, at 0.90 about 47, while Huffman stays at 100.") },
              ],
              reassure: L("不用记公式，只看两根柱子的差距怎样随滑块变化。", "No need to remember the formula; just watch how the gap between the two bars changes with the slider."),
            })}
            <div class="toy-row">
              <label><span>${L("a 的概率", "Probability of a")} <output></output></span><input type="range" min="50" max="99" value="90" data-p></label>
            </div>
            <div data-ac-bars></div>
            <p class="explain" data-ac-say aria-live="polite"></p>
            <div class="stat-row" data-ac-stats></div>
            <p class="toy-hint" data-ac-avg></p>
          </div>`,

        build: `
          <p>${L(
            `编码器只维护两个数 low 和 high。每个符号把区间缩到它那一段：起点加上 ${term("cumulative-probability")} C[s] 乘宽度，长度变为原宽度乘 P[s]。输入一条只含 A、B、C 的消息，逐步观察区间怎样一层层放大。`,
            `The encoder keeps just two numbers, low and high. Each symbol shrinks the interval to its own piece: the start moves by the ${term("cumulative-probability")} C[s] times the width, and the width is multiplied by P[s]. Type a message of A, B, and C and step through how each row zooms into the one above.`)}</p>
          <div class="toy" data-ac-walk>
            ${guide({
              shows: L(
                "编码器怎样把消息 AAABAAAA 变成一个越来越窄的区间，最后只写出区间里的一个短二进制数。默认 P(A)=0.6、P(B)=0.3、P(C)=0.1。",
                "How the encoder turns the message AAABAAAA into a narrower and narrower interval, then writes just one short binary number inside it. By default P(A)=0.6, P(B)=0.3, P(C)=0.1."),
              tries: [
                { do: L("按一次“下一步”。", "Press “Next step” once."), set: { target: '[data-step="next"]', value: "next:1" },
                  see: L("出现第二行：第一行里 A 那一段 [0, 0.6) 被拉伸成整行宽，再按同样比例切成 A、B、C。区间宽度从 1 变成 0.6，目前约花 0.74 比特。",
                    "A second row appears: A's piece [0, 0.6) of the first row is stretched to full width and cut again in the same proportions. The width goes from 1 to 0.6, about 0.74 bits so far.") },
                { do: L("再按 3 次，直到计数显示“第 5 / 10”（第 4 个符号 B）。", "Press it 3 more times, until the counter says “Step 5 / 10” (the 4th symbol, B)."), set: { target: '[data-step="next"]', value: "next:3" },
                  see: L("区间从 [0, 0.216) 缩到 [0.1296, 0.1944)，宽度乘以 0.3。比特数从 2.21 跳到 3.95：一个较少见的 B 多花约 1.74 比特，而每个 A 只花约 0.74 比特。",
                    "The interval shrinks from [0, 0.216) to [0.1296, 0.1944): the width is multiplied by 0.3. Bits jump from 2.21 to 3.95: the less common B adds about 1.74 bits, while each A adds only about 0.74.") },
                { do: L("一直按到最后一步。", "Keep pressing to the last step."), set: { target: '[data-step="next"]', value: "next:20" },
                  see: L("最后一行的黑点是区间里最短的二进制小数 0.0010001₂，共 7 位。理想值是 6.90 比特，Huffman 要 9 比特。",
                    "The black dot in the last row is the shortest binary fraction inside the interval, 0.0010001₂: 7 digits. The ideal is 6.90 bits; Huffman needs 9.") },
                { do: L("把 A 的权重拖到 9（A 更常见）。", "Drag the weight of A to 9 (A becomes more common)."), set: { target: '[data-w="A"]', value: "9" },
                  see: L("演示回到第 1 步。看最下方：算术编码降到 6 比特（理想 5.83），Huffman 仍是 9 比特：它的码长只能是整数 1/2/2，跟不上概率的变化。",
                    "The walk-through restarts at step 1. Look at the bottom: arithmetic coding drops to 6 bits (ideal 5.83), while Huffman stays at 9: its lengths can only be whole numbers 1/2/2, so it cannot follow the change.") },
              ],
              reassure: L("不用细看每个小数。只需看两件事：每一行比上一行更“放大”，以及比特数随着区间变窄而增加。",
                "You don't need to read every decimal. Watch just two things: each row zooms into the row above, and the bit count grows as the interval gets narrower."),
            })}
            <div class="toy-row">
              <label>${L("消息（A/B/C，最多 10 个；其他字母会被忽略）", "Message (A/B/C, up to 10; other letters are ignored)")}<input type="text" value="AAABAAAA" maxlength="10" data-msg spellcheck="false"></label>
              ${symbols.map((s, i) => `<label><span>${L("权重 ", "Weight ")}${s} <output data-wout="${s}"></output></span><input type="range" min="1" max="9" value="${[6, 3, 1][i]}" data-w="${s}"></label>`).join("")}
            </div>
            <p class="toy-hint" data-msg-note></p>
            <p class="toy-hint">${L("权重是相对的出现次数，换算成概率 P 显示在旁边。改动消息或权重后，演示会回到第 1 步。",
              "Weights are relative counts; the probability P they give is shown next to each. Changing the message or a weight restarts the walk-through at step 1.")}</p>
            ${stepperControls()}
            <p class="explain" aria-live="polite"></p>
            <div data-ac-table></div>
            ${legend([
              [colors.A, L("A 的一段", "A's piece")], [colors.B, L("B 的一段", "B's piece")], [colors.C, L("C 的一段", "C's piece")],
              ['<i style="background:#fff;border:2px solid #16282d"></i>', L("黑框 = 这一步编码的符号", "dark outline = the symbol encoded at this step")],
              ['<i style="background:' + colors.A + ';opacity:.3"></i>', L("浅色阴影 = 被放大成下一行的部分", "pale wedge = the part stretched into the next row")],
              ['<i style="background:#294d77"></i>', L("右侧蓝条 = 当前区间在 [0, 1) 中的真实位置和大小", "blue bar on the right = where the interval really is in [0, 1), and how big")],
              ['<i style="background:#16282d;border-radius:50%"></i>', L("黑点 = 最后写出的数", "black dot = the number finally written")],
            ])}
            <p class="toy-hint">${L("从上到下每一行是一步，每一行都是把上一行的黑框部分放大到整行宽。每行下方左右两个数是该行的 low 和 high；右边的“放大 ×”表示已经放大了多少倍。图太长时会自动滚到最新一行。",
              "Each row, top to bottom, is one step: the outlined piece of the row above, stretched to full width. The two numbers under a row are its low and high ends; “zoom ×” on the right says how much we have magnified so far. The picture scrolls itself to the newest row.")}</p>
            <div class="walk">
              <div class="walk-state">
                <div data-ac-funnel style="max-height:320px;overflow-y:auto;border:1px solid #e3e8e6;border-radius:7px;padding:4px"></div>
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
            <div data-ac-summary>
              <p class="toy-hint" style="margin:12px 0 0"><b>${L("整条消息的结果（演示走到最后一步时的数）：", "For the whole message (the numbers you reach at the last step):")}</b></p>
              <div class="stat-row" data-ac-stats2></div>
            </div>
          </div>
          <p>${L("解码就是把同样的切分再走一遍。走到演示的最后一步，每一行上都会出现一个小黑点：它标出最终那个数在该行的位置。它总是落在黑框那一段里，所以解码器从上往下读出的正是 A、A、A、B……",
            "Decoding walks the same cuts again. At the last step of the walk-through, a small black dot appears on every row, marking where the final number sits in that row. It always lands in the outlined piece, so reading the rows top to bottom gives back the message: A, A, A, B …")}</p>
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
            `<i>选读细节，可以跳过：</i>上面用的是实数，消息一长，区间宽度很快小于计算机浮点数的精度。实际的算术编码器用固定位数的整数，并做${term("renormalization")}：一旦 low 和 high 的最高位相同，这一位就已确定，立即输出并把区间放大 2 倍（区间卡在 1/2 两侧迟迟不分时还需额外处理，即“进位/下溢”问题）。另外，解码器需要知道何时停止（消息长度或专门的结束符号）。`,
            `<i>Optional detail, fine to skip:</i> the version above uses real numbers; for a long message the width quickly drops below floating-point precision. Real arithmetic coders use fixed-size integers and ${term("renormalization")}: as soon as low and high share their leading bit, that bit is settled, so it is written out and the interval is doubled (an interval stuck straddling 1/2 needs extra care, the “carry/underflow” problem). The decoder also needs to know when to stop (a message length or an end-of-message symbol).`) + "</p>")}`,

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
        play.querySelector("output").textContent = p.toFixed(2) + L("（b 的概率 ", " (b: ") + (1 - p).toFixed(2) + L("）", ")");
        const huff = 100, arith = 100 * h;
        play.querySelector("[data-ac-bars]").innerHTML = barChart([huff, arith], {
          labels: ["Huffman", L("算术编码", "Arithmetic")], height: 140, width: 360, max: 100,
          format: v => v.toFixed(0) + L(" 比特", " bits"), highlight: 1, title: L("编码 100 个符号的总比特数", "Total bits for 100 symbols"),
        });
        const saved = Math.round(huff - arith);
        play.querySelector("[data-ac-say]").innerHTML = saved < 1
          ? L("a 和 b 一样常见：每个符号本来就值 1 比特，Huffman 已经是最优，两者都是 100 比特。",
            "a and b are equally likely: each symbol really is worth 1 bit, so Huffman is already optimal and both need 100 bits.")
          : L("Huffman 给 a 和 b 各 1 比特，总是 100 比特。算术编码按真实信息量付费，约 " + arith.toFixed(0) + " 比特，省下约 " + saved + "%。",
            "Huffman gives a and b 1 bit each, so it always needs 100 bits. Arithmetic coding pays for the real information, about " + arith.toFixed(0) + " bits, saving about " + saved + "%.");
        const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
        const ia = -Math.log2(p), ib = -Math.log2(1 - p);
        play.querySelector("[data-ac-stats]").innerHTML =
          stat(L("一个 a 真正携带的信息 −log₂ p", "Information one a really carries, −log₂ p"), ia.toFixed(3) + L(" 比特", " bits")) +
          stat(L("一个 b 真正携带的信息 −log₂(1−p)", "Information one b carries, −log₂(1−p)"), ib.toFixed(2) + L(" 比特", " bits")) +
          stat(L("Huffman 每符号", "Huffman per symbol"), L("1 比特", "1 bit")) +
          stat(L("算术编码平均每符号（= 熵）", "Arithmetic, average per symbol (= entropy)"), h.toFixed(3) + L(" 比特", " bits"));
        play.querySelector("[data-ac-avg]").innerHTML = L(
          "平均值 = " + p.toFixed(2) + " × " + ia.toFixed(3) + " + " + (1 - p).toFixed(2) + " × " + ib.toFixed(2) + " ≈ " + h.toFixed(3) + " 比特：很多便宜的 a 加上少数昂贵的 b。这个平均值就叫" + term("entropy") + "，是任何编码平均能达到的下限。",
          "Average = " + p.toFixed(2) + " × " + ia.toFixed(3) + " + " + (1 - p).toFixed(2) + " × " + ib.toFixed(2) + " ≈ " + h.toFixed(3) + " bits: many cheap a's plus a few expensive b's. This average is called the " + term("entropy") + ", the lowest average any code can reach.");
      };
      slider.addEventListener("input", drawPlay);
      drawPlay();

      // Step-through encoder.
      const walk = root.querySelector("[data-ac-walk]");
      const msgInput = walk.querySelector("[data-msg]");
      const weightInputs = [...walk.querySelectorAll("[data-w]")];

      const build = () => {
        const raw = msgInput.value;
        const cleaned = raw.toUpperCase().replace(/[^ABC]/g, "").slice(0, 10);
        const message = cleaned || "A";
        const msgNote = walk.querySelector("[data-msg-note]");
        if (!cleaned) msgNote.innerHTML = "<b>" + L("没有找到 A/B/C 字母，所以这里用一个 A 来演示。", "No A/B/C letters found, so a single A is used.") + "</b>";
        else if (cleaned !== raw) msgNote.innerHTML = L("实际编码的消息：", "Message actually encoded: ") + "<b>" + cleaned + "</b>" + L("（其他字符已忽略，小写字母按大写处理）", " (other characters are ignored; lowercase counts as uppercase)");
        else msgNote.innerHTML = "";
        msgNote.hidden = !msgNote.innerHTML;
        const weights = weightInputs.map(input => Number(input.value));
        const { P, C } = model(weights);
        weightInputs.forEach(input => { walk.querySelector('[data-wout="' + input.dataset.w + '"]').textContent = input.value + " (P " + P[input.dataset.w].toFixed(2) + ")"; });
        const levels = encodeSteps(message, P, C);
        const final = levels[message.length];
        const finalWidth = final.high - final.low;
        const ideal = -Math.log2(finalWidth);
        const fraction = shortestFraction(final.low, final.high);
        const lengths = huffmanLengths(P);
        const huffBits = [...message].reduce((sum, s) => sum + lengths[s], 0);
        const bitsWord = n => L(" 比特", n === 1 ? " bit" : " bits");
        const steps = [{ kind: "init", i: 0 }];
        for (let i = 1; i <= message.length; i++) steps.push({ kind: "symbol", i });
        steps.push({ kind: "emit", i: message.length });

        // The symbol whose share in the message most exceeds its probability (for the "model mismatch" explanation).
        const counts = Object.fromEntries(symbols.map(s => [s, [...message].filter(x => x === s).length]));
        const overused = symbols.filter(s => counts[s] > 0).sort((a, b) => counts[b] / P[b] - counts[a] / P[a])[0];

        const render = step => {
          const shown = step.i;
          const isEmit = step.kind === "emit";
          const funnelBox = walk.querySelector("[data-ac-funnel]");
          funnelBox.innerHTML = funnel(levels, message, P, C, shown, isEmit ? fraction : null, isEmit && fraction ? fraction.value : undefined);
          funnelBox.scrollTop = funnelBox.scrollHeight;
          const { low, high } = levels[shown];
          const width = high - low;
          const d = digitsFor(width);
          walk.querySelector("[data-ac-table]").innerHTML = cells([...message], {
            classes: [...message].map((_, j) => j < shown ? "hit" : "dim"),
            title: L("消息（亮色 = 已编码）", "Message (bright = already encoded)"),
          }) + table(["low", "high", L("宽度", "width"), L("累计比特 −log₂ 宽度", "bits so far, −log₂ width")],
            [[low.toFixed(d), high.toFixed(d), width.toPrecision(3), (-Math.log2(width)).toFixed(2)]], { compact: true });
          let text, lines;
          const bitsNow = (-Math.log2(width)).toFixed(2);
          if (step.kind === "init") {
            lines = [1];
            text = L("开始时区间是整个 [0, 1)，还没花任何比特。它按概率切成三段：", "We start with all of [0, 1) and have spent no bits yet. It is cut into three pieces by probability: ") +
              symbols.map(s => s + " = " + P[s].toFixed(2)).join(", ") + L("。按“下一步”编码第一个符号 ", ". Press “Next step” to encode the first symbol, ") + message[0] + L("。", ".");
          } else if (step.kind === "symbol") {
            const s = message[step.i - 1];
            const prev = levels[step.i - 1];
            const pd = digitsFor(width);
            const added = (-Math.log2(P[s])).toFixed(2);
            lines = [2, 3, 4, 5];
            text = L("第 " + step.i + " 个符号 " + s + "：在上一行里只保留 " + s + " 那一段（黑框），把它拉伸成新的一行。区间从 [" + prev.low.toFixed(pd) + ", " + prev.high.toFixed(pd) + ") 变成 [" + low.toFixed(pd) + ", " + high.toFixed(pd) + ")，宽度乘以 P(" + s + ") = " + P[s].toFixed(2) + "（右边的蓝条也随之变短）。这一步多花 −log₂ " + P[s].toFixed(2) + " ≈ " + added + " 比特，累计 " + bitsNow + " 比特。",
              "Symbol " + step.i + ", " + s + ": in the row above, keep only " + s + "'s piece (dark outline) and stretch it into a new row. The interval goes from [" + prev.low.toFixed(pd) + ", " + prev.high.toFixed(pd) + ") to [" + low.toFixed(pd) + ", " + high.toFixed(pd) + "); the width is multiplied by P(" + s + ") = " + P[s].toFixed(2) + " (the blue bar on the right shrinks too). This step adds −log₂ " + P[s].toFixed(2) + " ≈ " + added + " bits, " + bitsNow + " bits so far.") +
              (P[s] < 0.2 ? L(" 罕见符号让区间缩得很厉害，所以多花比特。", " A rare symbol shrinks the interval a lot, so it costs more bits.") : "");
          } else {
            lines = [6];
            text = "";
            if (fraction) {
              const ones = [...fraction.digits].map((b, j) => b === "1" ? "1/" + 2 ** (j + 1) : null).filter(Boolean);
              const sum = ones.length === 0 ? "0" : ones.length <= 4 ? ones.join(" + ") + " = " + fraction.value.toFixed(d) : fraction.value.toFixed(d);
              const decimal = L("换成普通小数：0." + fraction.digits + "₂ = " + sum + "，正好在 low " + final.low.toFixed(d) + " 和 high " + final.high.toFixed(d) + " 之间（不熟悉" + term("binary-fraction") + "？点它看怎么读）。",
                "In ordinary decimals, 0." + fraction.digits + "₂ = " + sum + ", which lies between low " + final.low.toFixed(d) + " and high " + final.high.toFixed(d) + " (see " + term("binary-fraction") + " for how to read it).");
              text = L("区间里任何一个数都能代表整条消息，编码器挑二进制位数最少的那个：0." + fraction.digits + "₂（黑点）。" + decimal + "写出这 " + fraction.k + " 位（再加上消息长度）就够了。",
                "Any number inside the final interval identifies the whole message, so the encoder picks the one with the fewest binary digits: 0." + fraction.digits + "₂ (black dot). " + decimal + " Writing " + (fraction.k === 1 ? "this 1 digit" : "these " + fraction.k + " digits") + " (plus the message length) is enough.") +
                L(" <b>解码</b>：每一行上的小黑点是这个数在该行的位置，它总是落在黑框那一段里，所以解码器能逐行读回 " + message + "。",
                  " <b>Decoding</b>: the small dot on each row shows where this number sits in that row. It always lands in the outlined piece, so the decoder reads back " + message + " row by row.");
              if (fraction.k > huffBits && ideal > huffBits + 1) {
                const s = overused;
                text += L(
                  " <b>为什么这里 Huffman 更短？</b>你的消息里 " + s + " 出现了 " + counts[s] + " / " + message.length + " 次，比概率说的 P(" + s + ") = " + P[s].toFixed(2) + " 多得多。算术编码完全按概率收费：每个 " + s + " 要 −log₂ " + P[s].toFixed(2) + " ≈ " + (-Math.log2(P[s])).toFixed(2) + " 比特；而 Huffman 给 " + s + " 的码字只有 " + lengths[s] + " 比特。算术编码只有在概率符合数据时才占优：试着把 " + s + " 的权重调高。",
                  " <b>Why is Huffman shorter here?</b> Your message uses " + s + " " + counts[s] + " times out of " + message.length + ", much more often than the probabilities say (P(" + s + ") = " + P[s].toFixed(2) + "). Arithmetic coding charges exactly what the probabilities say, so each " + s + " costs −log₂ " + P[s].toFixed(2) + " ≈ " + (-Math.log2(P[s])).toFixed(2) + " bits, while Huffman's code for " + s + " is only " + lengths[s] + (lengths[s] === 1 ? " bit" : " bits") + ". Arithmetic coding wins when the probabilities match the data: try raising the weight of " + s + ".");
              } else if (fraction.k > huffBits) text += L(
                " 这里 Huffman 稍短一点：算术编码结尾要凑成整数位，最多多花 1 比特左右；单条短消息也可能恰好适合 Huffman 的码长。消息更长、权重更悬殊时，算术编码平均会领先。",
                " Here Huffman is slightly shorter: arithmetic coding may pay up to about 1 extra bit to end on whole digits, and one short message can happen to suit Huffman's code lengths. With longer messages and more lopsided weights, arithmetic coding wins on average.");
              else if (fraction.k < ideal) text += L(
                " 这次碰巧有一个位数很少的二进制小数落在区间里，所以比理想比特数还少；这是运气，平均而言做不到。",
                " This time a binary fraction with very few digits happens to fall inside, so it even beats the ideal bit count; that is luck, and on average it cannot happen.");
            }
          }
          highlightLines(walk, lines);
          walk.querySelector(".explain").innerHTML = text;
          const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
          const summary = walk.querySelector("[data-ac-summary]");
          summary.style.opacity = isEmit ? "1" : "0.55";
          walk.querySelector("[data-ac-stats2]").innerHTML =
            stat(L("理想比特 −log₂(最终宽度)", "Ideal bits −log₂(final width)"), ideal.toFixed(2)) +
            stat(L("算术编码实际写出", "Arithmetic coding writes"), fraction ? fraction.k + bitsWord(fraction.k) : "–") +
            stat(L("Huffman（码长 A/B/C = ", "Huffman (lengths A/B/C = ") + symbols.map(s => lengths[s]).join("/") + L("）", ")"), huffBits + bitsWord(huffBits));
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
