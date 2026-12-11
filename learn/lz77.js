"use strict";

defineTerms({
  "sliding-window": {
    zh: ["滑动窗口", "LZ77 只在最近处理过的 W 个字符里找重复，这段区域随编码位置向前滑动。窗口越大，找到匹配的机会越多，但距离要用更多比特表示。"],
    en: ["Sliding window", "The last W characters already processed, which is where LZ77 looks for repeats; it slides forward as encoding advances. A bigger window finds more matches but needs more bits to write each distance."],
  },
  "back-reference": {
    zh: ["回引用", "LZ77 的一个记号 ⟨距离, 长度⟩，意思是“回到 距离 个字符之前，复制 长度 个字符”。"],
    en: ["Back-reference", "An LZ77 token ⟨distance, length⟩ meaning \"go back distance characters and copy length characters\"."],
  },
  literal: {
    zh: ["字面量", "没有找到值得引用的重复时，原样输出的单个字符。"],
    en: ["Literal", "A single character written out as-is when no repeat is worth referencing."],
  },
  deflate: {
    zh: ["DEFLATE", "zip、gzip 和 PNG 使用的压缩格式：先用 LZ77 把数据变成字面量和回引用，再用 Huffman 码给这些记号编码。"],
    en: ["DEFLATE", "The format used by zip, gzip, and PNG: LZ77 first turns the data into literals and back-references, then Huffman codes encode those tokens.", "DEFLATE"],
  },
});

(() => {
  const MIN = 3, MAX = 15;
  const presets = {
    abra: ["abracadabra abracadabra", ["重复的短语", "A repeated phrase"]],
    run: ["aaaaaaaaaaaaaaaa", ["一长串相同字符", "One long run"]],
    screen: ["■■■■□□■■■■□□■■■■□□", ["截图式的重复图案", "Screenshot-like pattern"]],
    noise: ["q7xk2mz9wp4jv8", ["随机字符（类似照片噪声）", "Random characters (like photo noise)"]],
  };

  function parse(text, W) {
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      let best = { len: 0, dist: 0 };
      for (let j = i - 1; j >= Math.max(0, i - W); j--) {
        let len = 0;
        while (len < MAX && i + len < text.length && text[j + len] === text[i + len]) len++;
        if (len > best.len) best = { len, dist: i - j };
      }
      if (best.len >= MIN) tokens.push({ i, dist: best.dist, len: best.len, foundLen: best.len });
      else tokens.push({ i, char: text[i], len: 1, foundLen: best.len, dist: best.dist });
      i += tokens[tokens.length - 1].len;
    }
    return tokens;
  }

  const show = c => c === " " ? "␣" : esc(c);
  const tokenText = t => t.char !== undefined ? "'" + show(t.char) + "'" : "⟨" + t.dist + "," + t.len + "⟩";
  const distBits = W => Math.ceil(Math.log2(W));
  const tokenBits = (t, W) => t.char !== undefined ? 1 + 8 : 1 + distBits(W) + 4;

  function steps(text, W) {
    const tokens = parse(text, W);
    const out = [];
    tokens.forEach((t, k) => {
      out.push({ phase: "search", t, k, tokens });
      out.push({ phase: "emit", t, k, tokens });
    });
    out.push({ phase: "done", k: tokens.length, tokens });
    return out;
  }

  registerModule({
    id: "lz77",
    part: "lossless",
    order: 3,
    track: "entropy",
    title: ["字典编码 LZ77", "Dictionary coding: LZ77"],
    summary: [
      "数据里出现过的片段，再出现时只写“回到多远、复制多长”。",
      "When a piece of data has appeared before, write only how far back it was and how long it is.",
    ],
    needs: ["entropy", "huffman", "prediction"],
    milestones: ["lz77", "png", "webp"],

    render() {
      return {
        idea: `
          <p>${L(
            `前面的${term("entropy-coding")}一次只看一个${term("symbol")}。但很多数据里整段整段地重复：网页里的标签、截图里的按钮、图标里相同的像素行。与其给每个字符单独编码，不如说“这一段和前面某处一样”。`,
            `The ${term("entropy-coding")} so far looks at one ${term("symbol")} at a time. But a lot of data repeats in whole chunks: tags in a web page, buttons in a screenshot, identical pixel rows in an icon. Instead of coding each character separately, you can say "this chunk is the same as one earlier on".`)}</p>
          <p>${L(
            `LZ77（Lempel 和 Ziv，1977）就是这么做的。编码器在${term("sliding-window")}里寻找和当前位置开头最长的匹配。找到足够长的就输出${term("back-reference")} ⟨距离, 长度⟩，否则输出一个${term("literal")}。解码器只需照着做：遇到字面量就写下，遇到回引用就从自己已经写出的内容里复制。`,
            `LZ77 (Lempel and Ziv, 1977) does exactly that. The encoder searches the ${term("sliding-window")} for the longest match starting at the current position. If it is long enough it outputs a ${term("back-reference")} ⟨distance, length⟩, otherwise a ${term("literal")}. The decoder just follows along: it writes literals down and copies back-references from what it has already written.`)}</p>
          <figure class="diagram">
            ${cells([..."abracadabra abracadabra"].map(show), {
              labels: [..."abracadabra abracadabra"].map((_, k) => k),
              classes: [..."abracadabra abracadabra"].map((_, k) => k <= 10 ? "ref" : k >= 12 ? "hit" : ""),
            })}
            ${cells(["a", "b", "r", "a", "c", "a", "d", "⟨7,4⟩", "␣", "⟨12,11⟩"], { classes: ["", "", "", "", "", "", "", "", "", "hit"] })}
            <figcaption>${L(
              "23 个字符变成 10 个记号。第二个 abracadabra（绿）整段写成 ⟨12, 11⟩：“回到 12 个字符之前（蓝），复制 11 个”。⟨7, 4⟩ 同理复制前面的 abra。",
              "23 characters become 10 tokens. The second abracadabra (green) is written as one ⟨12, 11⟩: \"go back 12 characters (blue) and copy 11\". ⟨7, 4⟩ likewise copies the earlier abra.")}</figcaption>
          </figure>
          ${note("key", "<p>" + L(
            "“字典”不需要传输：它就是已经解码出来的数据本身。这又是同步规则——解码器只引用它已经拥有的东西。",
            "The dictionary is never transmitted: it is simply the data already decoded. The synchronization rule again: the decoder only refers to what it already has.") + "</p>")}
          <p>${L(
            `LZ77 的输出仍是一串记号，它们的出现频率并不均匀，所以还可以再做熵编码。${term("deflate")}（zip、gzip、PNG）正是 LZ77 + ${term("huffman-code")}。`,
            `LZ77's output is still a stream of tokens, and they are not equally frequent, so they can be entropy-coded further. ${term("deflate")} (zip, gzip, PNG) is exactly LZ77 followed by a ${term("huffman-code")}.`)}</p>`,

        play: `
          <div class="toy" data-lz-toy>
            <p class="toy-hint">${L(
              "选一个例子或输入自己的文字，然后一步步看编码器如何解析。蓝框 = 窗口中找到的匹配来源，绿框 = 当前要编码的部分，淡色 = 窗口之外或尚未处理。",
              "Pick an example or type your own text, then step through the parser. Blue = the match source found in the window, green = what is being encoded now, faded = outside the window or not yet reached.")}</p>
            <div class="toy-row">
              <label>${L("例子", "Example")}<select data-preset>${Object.entries(presets).map(([k, v]) => `<option value="${k}">${pick(v[1])}</option>`).join("")}</select></label>
              <label>${L("文本（最多 40 字符）", "Text (up to 40 characters)")}<input type="text" maxlength="40" data-text value="${presets.abra[0]}"></label>
              <label><span>${L("窗口大小 W", "Window size W")} <output></output></span><input type="range" min="2" max="5" value="4" data-window></label>
            </div>
            ${stepperControls()}
            <div class="walk">
              <div class="walk-state">
                <div data-lz-text></div>
                <div data-lz-tokens></div>
                <p class="explain" data-lz-explain></p>
                <div class="stat-row" data-lz-stats></div>
              </div>
              ${pseudo([
                "function LZ77_ENCODE(text, W):",
                "  i ← 0",
                "  while i < length(text):",
                "    (d, len) ← LONGEST_MATCH(i, W)  // last W chars, len ≤ 15",
                "    if len ≥ 3:         // worth it",
                "      emit ⟨d, len⟩",
                "      i ← i + len",
                "    else:",
                "      emit literal text[i]",
                "      i ← i + 1",
                "",
                "function LZ77_DECODE(tokens):",
                "  for each token:",
                "    if literal c: append c to out",
                "    else ⟨d, len⟩: repeat len times:",
                "      append out[len(out) − d]",
              ])}
            </div>
          </div>`,

        build: `
          <p>${L(
            "为什么要求长度 ≥ 3？上面的统计用一本粗账：字面量 = 1 个标记位 + 8 比特；回引用 = 1 个标记位 + log₂W 比特的距离 + 4 比特的长度（所以长度最多 15）。W = 16 时回引用是 1 + 4 + 4 = 9 比特，和一个字面量一样贵，所以长度 1 的引用毫无意义。按这本粗账长度 2 就已经划算；但真实编码器的窗口大得多（DEFLATE 为 32768，距离要十几比特），而熵编码后的字面量往往只要 5–6 比特，所以 DEFLATE 规定匹配至少 3 个字符。玩具沿用这条规则。",
            "Why require length ≥ 3? The statistics above use rough bookkeeping: a literal = a 1-bit flag + 8 bits; a back-reference = a 1-bit flag + log₂W bits of distance + 4 bits of length (so at most 15). With W = 16 a reference costs 1 + 4 + 4 = 9 bits, as much as one literal, so a length-1 reference is pointless. By this rough count length 2 already pays; but real encoders use far larger windows (32768 in DEFLATE, so a distance takes a dozen or more bits) and entropy-coded literals often cost only 5–6 bits, so DEFLATE requires a match of at least 3 characters. The toy follows the same rule.")}</p>
          <p>${L(
            "窗口大小是一个权衡。把 W 调到 4，第二个 abracadabra 看不到 12 个字符之前的第一个，全部只能写成字面量；W = 16 时一个 ⟨12, 11⟩ 就够了；W = 32 找到的东西一样，但每个距离多花 1 比特。",
            "The window size is a trade-off. Set W to 4 and the second abracadabra cannot see the first one 12 characters back, so everything becomes literals; at W = 16 one ⟨12, 11⟩ does it; W = 32 finds nothing more, but every distance costs one extra bit.")}</p>
          <p>${L(
            "注意解码器第 15–16 行是一个字符一个字符地复制。所以长度可以大于距离：在 'a' 之后的 ⟨1, 15⟩ 会不断复制刚刚写出的 'a'，得到 16 个 'a'。可见“同一个值连续重复”（游程）只是 LZ77 的一个特例。",
            "Note that the decoder (lines 15–16) copies one character at a time. That is why the length may exceed the distance: ⟨1, 15⟩ after an 'a' keeps copying the 'a' it just wrote, giving 16 a's. Runs of a repeated value are a special case of LZ77.")}</p>
          ${note("warn", "<p>" + L(
            "LZ77 只认<b>完全相同</b>的重复。照片里有噪声，像素值很少长段完全重复，所以 LZ77 直接压照片效果很差（试试“随机字符”）。PNG 先做" + term("prediction", "预测") + "滤波：平滑渐变变成一串相同的" + term("residual") + "（如 9 9 9 9），然后 DEFLATE 才找得到重复。截图、图标和文字恰好相反，满是精确重复，所以 PNG 和 WebP 无损在这类图上很强。",
            "LZ77 only recognizes <b>exact</b> repeats. Photographs are noisy and their pixel values rarely repeat exactly over long stretches, so LZ77 alone does poorly on them (try the random characters). PNG applies " + term("prediction") + " filters first: a smooth gradient turns into a run of identical " + term("residual", "residuals") + " (like 9 9 9 9), and then DEFLATE can find repeats. Screenshots, icons, and text are the opposite case, full of exact repeats, which is why PNG and WebP Lossless shine on them.") + "</p>")}`,

        remember: [
          L("LZ77 用 ⟨距离, 长度⟩ 引用窗口中已出现的数据；字典就是已解码的数据，不需传输。",
            "LZ77 refers to earlier data in the window with ⟨distance, length⟩; the dictionary is the decoded data itself and is never sent."),
          L("它利用的是精确重复的长片段，而不是单个符号的频率；所以常与熵编码串联（DEFLATE = LZ77 + Huffman）。",
            "It exploits long exact repeats rather than single-symbol frequencies, so it is usually chained with entropy coding (DEFLATE = LZ77 + Huffman)."),
          L("对照片噪声无能为力，对截图和图形非常有效；先预测再 LZ77 能把渐变变成重复。",
            "It is powerless against photo noise but very effective on screenshots and graphics; predicting first can turn gradients into repeats."),
        ],

        check: [
          {
            q: L("解码器已经写出了 \"ab\"，接着收到 ⟨2, 5⟩。输出变成什么？", "The decoder has written \"ab\" and then receives ⟨2, 5⟩. What is the output now?"),
            options: ["abab", "ababab", "abababa"],
            answer: 2,
            why: L("逐字符复制两位之前的字符 5 次：a, b, a, b, a，所以得到 ab + ababa = abababa。", "Copy the character two back, one at a time, five times: a, b, a, b, a. So ab + ababa = abababa."),
            hint: L("长度可以大于距离：一个字符一个字符地复制，新写出的字符也能被再次复制。", "The length may exceed the distance: copy one character at a time, and freshly written characters can be copied again."),
          },
          {
            q: L("为什么 PNG 在 DEFLATE 之前先做预测滤波？", "Why does PNG apply prediction filters before DEFLATE?"),
            options: [
              L("滤波能把渐变等平滑区域变成重复的小残差，让 LZ77 和 Huffman 更有效", "Filtering turns gradients and other smooth areas into repeated small residuals, which LZ77 and Huffman handle much better"),
              L("DEFLATE 只能处理负数", "DEFLATE only works on negative numbers"),
              L("滤波本身就能减少一半字节", "Filtering by itself removes half of the bytes"),
            ],
            answer: 0,
            why: L("滤波是可逆的，本身并不减少字节（每行还多 1 个字节记录用了哪种滤波）；但它让数据更“重复”、更集中，后面的 LZ77 与 Huffman 才能省下比特。", "Filtering is reversible and by itself does not shrink the data (each row even gains one byte naming its filter); it makes the data more repetitive and concentrated, which is what lets LZ77 and Huffman save bits."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-lz-toy]");
      const input = toy.querySelector("[data-text]");
      const winInput = toy.querySelector("[data-window]");
      const preset = toy.querySelector("[data-preset]");
      const W = () => 2 ** Number(winInput.value);
      let text = [...input.value];

      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      const render = step => {
        const w = W();
        const t = step.t;
        const i = t ? t.i : text.length;
        const isRef = t && t.char === undefined;
        const showMatch = t && t.foundLen > 0 && (step.phase === "search" || isRef);
        const src = showMatch ? i - t.dist : -1;
        const matchLen = t ? (isRef ? t.len : t.foundLen) : 0;
        const classes = [...text].map((_, k) => {
          if (t && k >= i && k < i + (isRef ? t.len : 1)) return "hit";
          if (showMatch && k >= src && k < src + matchLen) return "ref";
          if (k >= i || k < i - w) return "dim";
          return "";
        });
        toy.querySelector("[data-lz-text]").innerHTML = cells([...text].map(show), {
          title: L(`文本（窗口 = 当前位置之前的 ${w} 个字符）`, `Text (window = the ${w} characters before the current position)`),
          labels: [...text].map((_, k) => k), classes,
        });
        const emitted = step.phase === "search" ? step.k : step.k + 1;
        const tokens = step.tokens.slice(0, emitted);
        toy.querySelector("[data-lz-tokens]").innerHTML = tokens.length
          ? cells(tokens.map(tokenText), { title: L("已输出的记号", "Tokens emitted"), classes: tokens.map((_, k) => step.phase === "emit" && k === step.k ? "hit" : "") })
          : '<p class="cells-title">' + L("还没有输出记号", "No tokens emitted yet") + "</p>";

        let explain, lines;
        if (step.phase === "search") {
          lines = [2, 3];
          explain = t.foundLen === 0
            ? L(`位置 ${i}：在窗口里找不到以 “${show(text[i])}” 开头的匹配。`, `Position ${i}: nothing in the window starts with "${show(text[i])}".`)
            : L(`位置 ${i}：最长匹配在 ${t.dist} 个字符之前（蓝框），长度 ${t.foundLen}。${t.dist < t.foundLen ? "匹配和当前部分重叠——没关系，解码器会逐字符复制。" : ""}`,
              `Position ${i}: the longest match starts ${t.dist} characters back (blue), length ${t.foundLen}.${t.dist < t.foundLen ? " It overlaps the current part, which is fine: the decoder copies one character at a time." : ""}`);
        } else if (step.phase === "emit") {
          if (isRef) {
            lines = [4, 5, 6];
            explain = L(`长度 ${t.len} ≥ 3，输出回引用 <b>⟨${t.dist}, ${t.len}⟩</b>（约 ${tokenBits(t, w)} 比特，替代了 ${t.len * 8} 比特的原文），向前跳 ${t.len} 个字符。`,
              `Length ${t.len} ≥ 3, so emit the back-reference <b>⟨${t.dist}, ${t.len}⟩</b> (about ${tokenBits(t, w)} bits instead of ${t.len * 8} bits of raw text) and jump ahead ${t.len} characters.`);
          } else {
            lines = [7, 8, 9];
            explain = t.foundLen > 0
              ? L(`匹配只有 ${t.foundLen} 个字符，不值得引用。输出字面量 <b>'${show(t.char)}'</b>。`, `The match is only ${t.foundLen} long, not worth a reference. Emit the literal <b>'${show(t.char)}'</b>.`)
              : L(`输出字面量 <b>'${show(t.char)}'</b>，前进一个字符。`, `Emit the literal <b>'${show(t.char)}'</b> and advance one character.`);
          }
        } else {
          lines = [];
          const refs = step.tokens.filter(x => x.char === undefined).length;
          explain = L(`完成：${text.length} 个字符变成 ${step.tokens.length} 个记号，其中 ${refs} 个回引用。`,
            `Done: ${text.length} characters became ${step.tokens.length} tokens, ${refs} of them back-references.`);
        }
        toy.querySelector("[data-lz-explain]").innerHTML = explain;
        highlightLines(toy, lines);
        const bits = tokens.reduce((s, x) => s + tokenBits(x, w), 0);
        const covered = tokens.reduce((s, x) => s + x.len, 0);
        toy.querySelector("[data-lz-stats]").innerHTML =
          stat(L("已覆盖的原文", "Raw text covered"), covered * 8 + " b") +
          stat(L("记号花费（估计）", "Token cost (estimate)"), bits + " b");
      };

      const controller = stepper(toy, { steps: steps(text, W()), render });
      const rebuild = () => {
        text = [...(input.value || " ")];
        toy.querySelector("output").textContent = W();
        controller.refresh(steps(text, W()));
      };
      preset.addEventListener("input", () => { input.value = presets[preset.value][0]; rebuild(); });
      input.addEventListener("input", rebuild);
      winInput.addEventListener("input", rebuild);
      toy.querySelector("output").textContent = W();
    },
  });
})();
