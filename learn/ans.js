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
    tldr: [
      "算术编码已经很接近熵，但每个符号都要更新区间的两个端点，速度慢。ANS（非对称数字系统）只用一个整数，就能压得差不多一样好。在一个十进制数后面添一位，不管添的是几，数都变成大约 10 倍；ANS 让增长的倍数取决于符号：概率为 p 的符号，让这个整数变成大约 1/p 倍。于是常见的符号只让它的长度增加零点几个比特，罕见的增加好几个比特，最后这个整数的长度就是整条消息的信息量。每一步都能精确撤销，不过像一摞盘子一样，最后放上去的最先取下来，所以编码器通常倒着处理消息。每个符号只需要几次简单运算，因此 Zstandard 和 JPEG XL 都在用它。",
      "Arithmetic coding gets very close to the entropy, but it has to update both ends of an interval for every symbol, which is slow. ANS (asymmetric numeral systems) compresses about as well using a single whole number. Adding a digit to the end of a decimal number makes it about 10 times larger, whichever digit it is. ANS lets the growth depend on the symbol: one with probability p makes the number about 1/p times larger. So a common symbol adds only a fraction of a bit to its length, a rare one adds several, and the length of the final number is the information in the whole message. Every step can be undone exactly, but as with a stack of plates, the last one put on is the first to come off, so encoders usually work through the message backwards. Each symbol takes only a few simple operations, which is why Zstandard and JPEG XL use it.",
    ],
    needs: ["arithmetic"],
    milestones: ["ans", "bits-back", "local-bits-back", "hilloc", "mcbits"],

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
            ${guide({
              shows: L(
                "编码一个符号，就是把状态 x 移到一个更大的整数上。下面的网格告诉你移到哪里：占列少的（罕见）符号会把 x 推得更远，而 x 变大的倍数就是这个符号花掉的比特。",
                "Encoding a symbol moves the state x to a bigger integer. The grid shows where it lands: a symbol that owns few columns (a rare one) pushes x much further, and how many times larger x gets is what the symbol costs in bits."),
              tries: [
                { do: L("先看默认画面：x = 5，选中“编码 B”。找到加粗描边的格子。", "Look at the default first: x = 5 with “Encode B” selected. Find the cell with the thick outline."),
                  set: { target: '[data-play-preset="B"]', value: "click" },
                  see: L("注意：x 不是网格里的某个格子，它是一个<b>计数</b>：“取 B 的第几个格子”。B 只占每行 8 列中的 2 列（第 5、6 列）。把 B 的格子按 #0、#1、#2…数到 #x = #5，那一格是 22，所以新状态是 22。虚线框是旧值 5 所在的位置，只是让你比较大小：x 从 5 变成 22，约 4.4 倍，约 2 比特（B 的概率是 2/8 = 1/4）。",
                    "Note: x is not a cell here; it is a <b>count</b> that says which of B's cells to take. B owns only 2 of the 8 columns in each row (columns 5 and 6). Count B's cells #0, #1, #2, … up to #x = #5: that cell is 22, so the new state is 22. The dashed box only marks where the old value 5 sits, so you can compare sizes: x went from 5 to 22, 4.4× larger, about 2 bits (B's probability is 2/8 = 1/4).") },
                { do: L("点“编码 A”。", "Click “Encode A”."), set: { target: '[data-play-preset="A"]', value: "click" },
                  see: L("A 占 5 列，它的格子很密，#5 就是 8。x 只从 5 变成 8（1.6 倍，约 0.68 比特）：常见符号很便宜。",
                    "A owns 5 columns, so its cells are packed close together and #5 is just 8. x only goes from 5 to 8 (1.6×, about 0.68 bits): a common symbol is cheap.") },
                { do: L("点“编码 C”。", "Click “Encode C”."), set: { target: '[data-play-preset="C"]', value: "click" },
                  see: L("C 每行只有 1 列，#5 远在第 5 行：47。x 变大 9.4 倍，约 3 比特：罕见符号很贵。",
                    "C owns just 1 column per row, so #5 is far down in row 5: 47. x grows 9.4×, about 3 bits: a rare symbol is expensive.") },
                { do: L("保持“编码 C”，把 f[C] 拖到 6。", "Keep “Encode C” and drag f[C] up to 6."), set: { target: '[data-play-preset="C6"]', value: "click" },
                  see: L("网格变宽了：每行现在有 M = 5+2+6 = 13 列，C 占了其中最多的 6 列（6/13），成了最常见的符号。C 的 #5 一下子变成 12，x 只变大 2.4 倍。给符号更多列（更高的概率）就让它更便宜。",
                    "The grid gets wider: each row now has M = 5+2+6 = 13 columns, and C owns the most of them (6/13), so it is now the most common symbol. C's #5 is only 12, and x grows just 2.4×. Giving a symbol more columns (a higher probability) makes it cheaper.") },
              ],
              reassure: L("公式不用全看懂。只要盯住加粗的格子跳得多远：跳得越远，花的比特越多。",
                "You don't need to follow the formula. Just watch how far the outlined cell jumps: the further it goes, the more bits the symbol costs."),
            })}
            <p class="toy-hint">${L(
              `把整数 0、1、2… 排成每行 M 个（M = 三个滑块之和）。每一列分给一个符号，A 占 f[A] 列，B 占 f[B] 列……（这就是${term("symbol-frequency")}）。编码 s 的规则是：<b>新状态 = 第 x 个属于 s 的格子</b>（从 0 数起）。注意 x 是“第几个”，不是网格里的位置。符号占的列越少，第 x 个格子就越远，状态涨得越快。`,
              `Lay the integers 0, 1, 2, … out in rows of M (M = the three sliders added up). Each column belongs to one symbol: A gets f[A] columns, B gets f[B], and so on (the ${term("symbol-frequency", "quantized frequencies")}). The rule for encoding s: <b>the new state is the x-th cell that belongs to s</b> (counting from 0). So x is a count, not a position on the grid. The fewer columns a symbol owns, the further away its x-th cell, and the faster the state grows.`)}</p>
            <div class="toy-row">
              ${symbols.map((s, i) => `<label><span>${L(s + " 占的列数", "Columns for " + s)} f[${s}] = <output data-fout="${s}"></output></span><input type="range" min="1" max="6" value="${[5, 2, 1][i]}" data-f="${s}"></label>`).join("")}
            </div>
            <p class="toy-hint" data-mout></p>
            <div class="toy-row">
              <label><span>${L("编码前的状态 x", "State x before encoding")} = <output data-xout></output></span><input type="range" min="1" max="11" value="5" data-x></label>
              <div class="seg" role="group" aria-label="${L("要编码的符号", "Symbol to encode")}">
                ${symbols.map((s, i) => `<button type="button" data-sym="${s}" aria-pressed="${i === 1}">${L("编码 ", "Encode ")}${s}</button>`).join("")}
              </div>
              <button type="button" data-play-preset="B">↺ ${L("恢复默认", "Restore defaults")}</button>
              ${["A", "C", "C6"].map(k => `<button type="button" hidden data-play-preset="${k}"></button>`).join("")}
            </div>
            ${legend([
              [colors.A, L("A 的列", "A's columns")], [colors.B, L("B 的列", "B's columns")], [colors.C, L("C 的列", "C's columns")],
              ['<i style="background:#fff;border:2.5px solid #16282d"></i>', L("加粗描边 = 新状态 x′", "thick outline = the new state x′")],
              ['<i style="background:#fff;border:2px dashed #16282d"></i>', L("虚线框 = 旧值 x 所在的位置（只用来比较大小）", "dashed box = where the old value x sits (just to compare sizes)")],
              ["<i style=\"background:#ddd;opacity:.4\"></i>", L("很淡 = 其他符号的格子（这次用不上）", "very pale = other symbols' cells (not used this time)")],
              ['<span style="white-space:nowrap"><small>#k</small> ' + L("= 选中符号的第 k 个格子（从 #0 数起）", "= the chosen symbol's k-th cell, from #0") + "</span>", ""],
            ])}
            <div data-ans-grid></div>
            <p class="readout" data-ans-readout aria-live="polite"></p>
          </div>`,

        build: `
          <p>${L(
            "“第 x 个属于 s 的格子”可以直接算出来：x 除以 f[s] 得到行号，余数决定落在 s 的哪一列；c[s] 是 s 的第一列（排在 s 前面的符号的频数之和）。解码反过来：x mod M 是列号，告诉你符号；再把行号和列号换回旧的 x。下面用上面设置的频数编码一条消息，然后再把它解码出来。",
            "“The x-th cell belonging to s” can be computed directly: x divided by f[s] gives the row, and the remainder picks which of s's columns; c[s] is s's first column (the sum of the frequencies of the symbols before s). Decoding runs it backwards: x mod M is the column, which names the symbol; the row and column then give back the old x. Below, a message is encoded with the frequencies set above and then decoded again.")}</p>
          <div class="toy" data-ans-walk>
            ${guide({
              shows: L(
                "把一整条消息编码进一个整数，再把它解码回来。上半程看 x 一步步变大，下半程看符号按<b>相反顺序</b>被取出、x 一步步变回原样。这里使用上面玩具里的 f[A]、f[B]、f[C]（默认 5、2、1）。",
                "Encode a whole message into one integer, then decode it back. In the first half x grows step by step; in the second half the symbols come out in <b>reverse order</b> and x shrinks back. It uses the f[A], f[B], f[C] sliders from the toy above (5, 2, 1 by default)."),
              tries: [
                { do: L("从头开始，按 5 次“下一步”，编完整条消息 ABAAC。（“帮我操作”会先把上面的滑块恢复成 5、2、1。）", "From the start, press “Next step” 5 times to encode the whole message ABAAC. (“Do it for me” first puts the sliders above back to 5, 2, 1.)"), set: { target: '[data-walk-preset="1"]', value: "click" },
                  see: L("x 依次变成 25、102、162、258、2071。每个 A 只让柱子长一点（约 0.7 比特），B 长约 2 比特，C 长约 3 比特。总共约 7.02 比特，几乎等于理想值 7.03。",
                    "x becomes 25, 102, 162, 258, then 2071. Each A raises the bar a little (about 0.7 bits), B about 2 bits, C about 3 bits. The total is about 7.02 bits, almost exactly the ideal 7.03.") },
                { do: L("编码完成后，再按 1 次“下一步”（第 7 步），开始解码。", "After encoding, press “Next step” once more (step 7) to start decoding."), set: { target: '[data-walk-preset="2"]', value: "click" },
                  see: L("第一个出来的是 <b>C</b>，消息里最后编码的那个，而不是开头的 A：这就是后进先出。x 退回到 258，正是编码 C 之前的值。",
                    "The first symbol out is <b>C</b>, the last one encoded, not the A at the start: last in, first out. x drops back to 258, exactly its value before C was encoded.") },
                { do: L("把消息改成 CCCC。", "Change the message to CCCC."), set: { target: '[data-walk-preset="3"]', value: "click" },
                  see: L("（步骤回到开头，再按几次“下一步”。）每个 C 约花 3 比特，4 个共约 12 比特；换成 AAAA 只要约 2.6 比特。罕见符号贵，常见符号便宜。",
                    "(The steps restart; press “Next step” a few times.) Each C costs about 3 bits, about 12 bits for four; AAAA would cost only about 2.6. Rare symbols are expensive, common ones cheap.") },
              ],
              reassure: L("不必跟着算每个数。只看两件事：柱子（比特数）编码时升、解码时原路降回；解码输出的顺序是反的。",
                "You don't need to check every number. Watch two things: the bars (bits) rise while encoding and fall back the same way while decoding, and the decoder's output comes out in reverse."),
            })}
            <div class="toy-row">
              <label>${L("消息（只用 A/B/C，最多 12 个，其他字符会被忽略）", "Message (A/B/C only, up to 12; other characters are ignored)")}<input type="text" value="ABAAC" maxlength="12" data-msg spellcheck="false"></label>
              ${[1, 2, 3].map(k => `<button type="button" hidden data-walk-preset="${k}"></button>`).join("")}
            </div>
            <p class="toy-hint" data-msg-note aria-live="polite" hidden></p>
            ${stepperControls()}
            <p class="toy-hint" data-walk-fnote hidden></p>
            <div class="walk">
              <div class="walk-state">
                <div class="stat-row" data-ans-state></div>
                <div data-ans-stack></div>
                <div data-ans-chart></div>
                ${legend([
                  ['<span class="cell dim" style="display:inline-block;padding:0 4px"><b>A</b></span>', L("变淡 = 已经被解码取走", "faded = already decoded (taken off the stack)")],
                  ["var(--green)", L("深色的柱 = 当前这一步；浅色的柱 = 之前各步", "dark bar = the current step; light bars = earlier steps")],
                  ['<span style="white-space:nowrap">↕</span>', L("柱高 = 到这一步为止 x 里一共多了多少比特；比前一根柱高出的部分就是这个符号花的比特",
                    "bar height = total bits added to x so far; how much it rises over the previous bar is what that symbol cost")],
                ])}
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
      const DEFAULT_F = { A: 5, B: 2, C: 1 };
      const setFreq = f => freqInputs.forEach(input => { input.value = f[input.dataset.f]; });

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
        play.querySelector("[data-mout]").innerHTML = L(
          "每行的列数 <b>M = f[A] + f[B] + f[C] = " + freq.A + " + " + freq.B + " + " + freq.C + " = " + M + "</b>。改动任何一个滑块，网格的宽度和所有编号都会跟着变。",
          "Columns per row: <b>M = f[A] + f[B] + f[C] = " + freq.A + " + " + freq.B + " + " + freq.C + " = " + M + "</b>. Moving any slider changes the grid's width and renumbers every cell.");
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
            const isOld = n === x && !isTarget;
            const px = left + col * cellW, py = 20 + row * cellH;
            svg += '<rect x="' + (px + 1) + '" y="' + (py + 1) + '" width="' + (cellW - 2) + '" height="' + (cellH - 2) + '" rx="3" fill="' + colors[s] + '" opacity="' +
              (isTarget ? 1 : mine ? (passed ? 0.75 : 0.45) : 0.14) + '"' + (isTarget ? ' stroke="#16282d" stroke-width="2.5"' : isOld ? ' stroke="#16282d" stroke-width="1.6" stroke-dasharray="4 3"' : "") + "/>";
            svg += '<text x="' + (px + cellW / 2) + '" y="' + (py + 14) + '" text-anchor="middle" font-size="11"' + (isTarget ? ' font-weight="700"' : "") + ">" + n + "</text>";
            if (mine && index <= x) svg += '<text class="muted" x="' + (px + cellW / 2) + '" y="' + (py + 25) + '" text-anchor="middle" font-size="9">#' + index + "</text>";
          }
        }
        const H = 24 + rows * cellH;
        const vbW = left + M * cellW + 4;
        play.querySelector("[data-ans-grid]").innerHTML = '<svg class="chart" style="max-width:' + Math.round(vbW * 1.1) + 'px" viewBox="0 0 ' + vbW + " " + H + '" role="img" aria-label="' +
          L("按每行 M 个排列的整数，颜色表示所属符号", "Integers in rows of M, colored by the symbol that owns each column") + '">' + svg + "</svg>";
        const p = freq[chosen] / M;
        const grew = (target / x).toFixed(2), grewBits = Math.log2(target / x).toFixed(2);
        const ideal = (M / freq[chosen]).toFixed(2), idealBits = (-Math.log2(p)).toFixed(2);
        const off = Math.abs((target / x) / (M / freq[chosen]) - 1);
        const verdict = target === x
          ? L("<br><b>这里 x 没有变大</b>：x 比 f[" + chosen + "] = " + freq[chosen] + " 还小，所以落回原地，看起来像“不花比特”。实际的 ANS 总让 x 保持得很大（至少 M），所以不会出现这种情况。把 x 拖大一点试试。",
              "<br><b>Here x does not grow</b>: x is smaller than f[" + chosen + "] = " + freq[chosen] + ", so it lands where it started and the symbol seems free. Real ANS keeps x large (at least M), so this never happens. Drag x a bit higher.")
          : off <= 0.05 ? L("正好是理想值。", "exactly the ideal.")
          : L("x 很小时只是大致吻合；实际的 ANS 让 x 保持得很大，那时就非常接近理想值。", "with a small x the match is only rough; real ANS keeps x large, where it gets very close to the ideal.");
        play.querySelector("[data-ans-readout]").innerHTML = L(
          "新状态 x′ = <b>" + target + "</b>，也就是 " + chosen + " 的第 #" + x + " 个格子（加粗描边）。" + chosen + " 占每行 " + M + " 列中的 " + freq[chosen] + " 列（p = " + freq[chosen] + "/" + M + "），" +
          "理想情况下 x 应变大约 " + M + "/" + freq[chosen] + " = " + ideal + " 倍，花 " + idealBits + " 比特。实际从 " + x + " 到 " + target + "，变大 " + grew + " 倍（" + grewBits + " 比特）" + (target === x ? "。" : "：") + verdict +
          '<br><small class="muted">' + "公式：⌊" + x + "/" + freq[chosen] + "⌋·" + M + " + " + c[chosen] + " + (" + x + " mod " + freq[chosen] + ") = " + target + "（行号 × 每行列数 + " + chosen + " 的第一列 + 在 " + chosen + " 的列里往右数几格）</small>",
          "New state x′ = <b>" + target + "</b>: " + chosen + "'s cell #" + x + " (thick outline). " + chosen + " owns " + freq[chosen] + " of the " + M + " columns in each row (p = " + freq[chosen] + "/" + M + "), " +
          "so ideally x grows about " + M + "/" + freq[chosen] + " = " + ideal + "×, costing " + idealBits + " bits. Here it went " + x + " → " + target + ", " + grew + "× (" + grewBits + " bits)" + (target === x ? "." : ": ") + verdict +
          '<br><small class="muted">' + "Formula: ⌊" + x + "/" + freq[chosen] + "⌋·" + M + " + " + c[chosen] + " + (" + x + " mod " + freq[chosen] + ") = " + target + " (row × columns per row + " + chosen + "'s first column + how far along " + chosen + "'s columns)</small>");
      };

      play.addEventListener("click", event => {
        const preset = event.target.closest("[data-play-preset]");
        if (preset) {
          const key = preset.dataset.playPreset;
          setFreq(key === "C6" ? { A: 5, B: 2, C: 6 } : DEFAULT_F);
          xInput.value = 5;
          chosen = key.charAt(0);
          onFreq();
          play.querySelector("[data-ans-grid]").scrollIntoView({ block: "nearest", behavior: "smooth" });
          return;
        }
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
        const cleaned = msgInput.value.toUpperCase().replace(/[^ABC]/g, "");
        const message = cleaned.slice(0, 12) || "A";
        const msgNote = walk.querySelector("[data-msg-note]");
        const dropped = msgInput.value.replace(/\s/g, "").length > cleaned.length;
        msgNote.hidden = !(cleaned.length === 0 || cleaned.length > 12 || dropped);
        msgNote.innerHTML = cleaned.length === 0
          ? L("⚠ 没有找到 A、B、C 字母，暂时用消息 “A” 演示。请输入只含 A、B、C 的消息，例如 ABAAC。", "⚠ No A/B/C letters found, so the message “A” is used for now. Type a message made of A, B and C, such as ABAAC.")
          : L("ℹ 实际编码的消息是 <b>" + message + "</b>" + (cleaned.length > 12 ? "（只用前 12 个字母）" : "") + (dropped ? "；A、B、C 以外的字符已忽略" : "") + "。",
              "ℹ The message actually encoded is <b>" + message + "</b>" + (cleaned.length > 12 ? " (only the first 12 letters are used)" : "") + (dropped ? "; characters other than A, B, C are ignored" : "") + ".");
        const fNote = walk.querySelector("[data-walk-fnote]");
        const isDefault = symbols.every(s => freq[s] === DEFAULT_F[s]);
        fNote.hidden = isDefault;
        fNote.innerHTML = isDefault ? "" : L("⚠ 正在使用上面玩具里的 f = " + symbols.map(s => freq[s]).join("、") + "（下面“怎么玩”里的数字按 5、2、1 计算）。",
          "⚠ Using f = " + symbols.map(s => freq[s]).join(", ") + " from the toy above (the notes in “How to use this” assume 5, 2, 1). ") +
          ' <button type="button" data-restore-f>↺ ' + L("恢复 5、2、1", "Restore defaults") + "</button>";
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
            stat('<span title="' + L("x 从 16 开始只是为了让数字不太小；这里只统计消息带来的比特（log₂x − log₂16）。", "x starts at 16 just so the numbers are not tiny; we only count what the message adds (log₂x − log₂16).") + '">' +
              L("到目前为止多出的比特", "Bits added so far") + "</span>", bits.toFixed(2));
          const stackSymbols = [...message].slice(0, step.pushed);
          const topIndex = step.kind === "decode" ? n - step.popped - 1 : step.pushed - 1;
          walk.querySelector("[data-ans-stack]").innerHTML =
            cells(stackSymbols.length ? stackSymbols : ["·"], {
              title: L("已编码（栈，右端是栈顶）", "Encoded (a stack; the top is on the right)"),
              classes: stackSymbols.map((_, k) => k >= n - step.popped ? "dim" : ""),
              labels: stackSymbols.map((_, k) => k === topIndex ? L("栈顶", "top") : ""),
            }).replace('class="cells-row"', 'class="cells-row" style="flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px"') +
            (step.kind === "decode" ? cells([...message].slice(n - step.popped).reverse(), {
              title: L("解码输出（按取出顺序）", "Decoder output, in the order it comes out"), classes: Array(step.popped).fill("hit"),
            }) : "");
          const stackRow = walk.querySelector("[data-ans-stack] .cells-row");
          stackRow.scrollLeft = stackRow.scrollWidth; // keep the top of the stack in view
          const upto = step.kind === "decode" ? n - step.popped : step.pushed;
          const shownBits = xs.slice(0, upto + 1).map(x => Math.log2(x) - Math.log2(START));
          walk.querySelector("[data-ans-chart]").innerHTML = barChart(shownBits, {
            labels: shownBits.map((_, k) => k === 0 ? "x₀" : message[k - 1]),
            max: Math.max(1, Math.log2(xs[n]) - Math.log2(START)), height: 130, highlight: upto,
            format: v => v.toFixed(1), title: L("每一步后状态的比特数", "Bits in the state after each step"),
          });
          let text, lines;
          const name = sym => sym + L("（占 " + M + " 列中的 " + freq[sym] + " 列）", " (owns " + freq[sym] + " of " + M + " columns)");
          if (step.kind === "init") {
            lines = [1];
            text = L("开始：状态 x = 16，还没编码任何符号。x 从 16 开始只是为了让数字不太小，这些起始比特不算成本，我们只统计消息带来的比特。按“下一步”编码第一个符号 " + message[0] + "。（M = " + M + "，频数 " + symbols.map(s => s + "=" + freq[s]).join("、") + "）",
              "Start: the state is x = 16 and nothing is encoded yet. x starts at 16 just so the numbers are not tiny; those starting bits are not counted, only what the message adds. Press “Next step” to encode the first symbol, " + message[0] + ". (M = " + M + ", frequencies " + symbols.map(s => s + "=" + freq[s]).join(", ") + ")");
          } else if (step.kind === "encode") {
            const s = message[step.pushed - 1];
            const prev = xs[step.pushed - 1];
            const grow = Math.log2(step.x / prev), want = -Math.log2(freq[s] / M);
            lines = [2, 3];
            text = L("编码 " + name(s) + "：x 从 " + prev + " 跳到 " + s + " 的第 #" + prev + " 个格子 " + step.x + "，多花了 " + grow.toFixed(2) + " 比特（理想值 " + want.toFixed(2) + "）。" +
              (want > 1.5 ? s + " 罕见，所以跳得远。" : s + " 常见，所以只跳一点。") +
              '<br><small class="muted">⌊' + prev + "/" + freq[s] + "⌋·" + M + " + " + c[s] + " + " + (prev % freq[s]) + " = " + step.x + "</small>",
              "Encode " + name(s) + ": x jumps from " + prev + " to " + s + "'s cell #" + prev + ", which is " + step.x + ", spending " + grow.toFixed(2) + " more bits (ideal " + want.toFixed(2) + "). " +
              (want > 1.5 ? s + " is rare, so the jump is big." : s + " is common, so the jump is small.") +
              '<br><small class="muted">⌊' + prev + "/" + freq[s] + "⌋·" + M + " + " + c[s] + " + " + (prev % freq[s]) + " = " + step.x + "</small>");
            if (step.pushed === n) {
              lines = [4];
              text += L("<br><b>编码完成</b>：整条消息就是这一个整数 " + step.x + "，共约 " + bits.toFixed(2) + " 比特，理想总和 " + ideal[n].toFixed(2) + " 比特。下一步开始解码。",
                "<br><b>Encoding done</b>: the whole message is now this one integer, " + step.x + ", about " + bits.toFixed(2) + " bits against an ideal " + ideal[n].toFixed(2) + ". Next, decoding starts.");
            }
          } else {
            const before = xs[n - step.popped + 1];
            const r = before % M;
            const { s } = decodeOne(before, freq, M, c);
            lines = [7, 8, 9, 10];
            text = L("解码：看 x = " + before + " 落在哪一列，" + before + " mod " + M + " = " + r + "，第 " + r + " 列属于 " + s + "，所以输出 " + s + "。然后撤销这一步，x 回到 " + step.x + "，正是编码这个 " + s + " 之前的值。" +
              (step.popped === n ? "<br><b>解码完成</b>：消息原样取回，x 回到起点 16。注意输出顺序与消息相反：从右往左读输出就是 " + [...message].join(" ") + "，正是原来的消息。所以实际编码器会把消息倒着编码。" : ""),
              "Decode: which column is x = " + before + " in? " + before + " mod " + M + " = " + r + ", and column " + r + " belongs to " + s + ", so output " + s + ". Then undo the step: x goes back to " + step.x + ", exactly its value before this " + s + " was encoded." +
              (step.popped === n ? "<br><b>Decoding done</b>: the message is fully recovered and x is back at 16. The output came out in reverse: read it right to left and you get " + [...message].join(" ") + ", the original message. That is why real encoders process the message backwards." : ""));
          }
          highlightLines(walk, lines);
          walk.querySelector(".explain").innerHTML = text;
        };
        controller.refresh(steps);
      };

      const onFreq = () => { drawPlay(); buildWalk(); };
      freqInputs.forEach(input => input.addEventListener("input", onFreq));
      msgInput.addEventListener("input", buildWalk);
      walk.addEventListener("click", event => {
        if (event.target.closest("[data-restore-f]")) {
          setFreq(DEFAULT_F);
          onFreq();
          return;
        }
        const preset = event.target.closest("[data-walk-preset]");
        if (!preset) return;
        const k = preset.dataset.walkPreset;
        setFreq(DEFAULT_F);
        msgInput.value = k === "3" ? "CCCC" : "ABAAC";
        onFreq();
        if (k === "1") controller.go(5);
        if (k === "2") controller.go(6);
        walk.querySelector(".walk").scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
      drawPlay();
      buildWalk();
    },
  });
})();
