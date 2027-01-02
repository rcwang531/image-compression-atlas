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

  function longest(text, i, W) {
    let best = { len: 0, dist: 0 };
    for (let j = i - 1; j >= Math.max(0, i - W); j--) {
      let len = 0;
      while (len < MAX && i + len < text.length && text[j + len] === text[i + len]) len++;
      if (len > best.len) best = { len, dist: i - j };
    }
    return best;
  }

  function parse(text, W) {
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      const best = longest(text, i, W);
      if (best.len >= MIN) tokens.push({ i, dist: best.dist, len: best.len, foundLen: best.len });
      else {
        // A match that exists but lies beyond the window, to explain why a small W misses it.
        const far = longest(text, i, Infinity);
        tokens.push({ i, char: text[i], len: 1, foundLen: best.len, dist: best.dist, farDist: far.len >= MIN ? far.dist : 0, farLen: far.len });
      }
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
    tldr: [
      "Huffman 这类编码能省下常见符号的比特，却看不到另一种浪费：整段整段重复的数据，比如网页里的标签，或者截图里一模一样的行。LZ77 的办法是往回指。如果接下来的内容最近出现过，就只写“往回多少、复制多长”；否则就写出这个字符本身。字典不需要传送，因为它就是解码器已经还原出来的内容。允许往回看得越远，找到的重复越多，但每个距离也要花更多比特，所以窗口大小是一种折中。这样得到的输出里仍然有常见和罕见的数值，所以 zip 和 PNG 会再用 Huffman 编码压一遍。它对文字和图形很有效，对照片却帮助不大，因为噪声让几乎没有哪一段能一模一样地重复。",
      "Codes like Huffman's save bits on common symbols, but they miss another kind of waste: whole pieces of data that appear again, such as tags in a web page or identical rows in a screenshot. LZ77 handles these by pointing back. If the next characters have appeared recently, it writes only “go back this far and copy this many”; otherwise it writes the character itself. No dictionary needs to be sent, because the dictionary is simply what the decoder has already rebuilt. The further back it may look, the more repeats it finds, but the more bits each distance takes, so the size of this window is a compromise. The output still contains common and rare values, which is why zip and PNG run Huffman coding over it as a second step. LZ77 works very well on text and graphics but does little for photos, where noise means that hardly any piece repeats exactly.",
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
            `这就是 LZ77（Lempel 和 Ziv，1977）的想法。编码器在${term("sliding-window")}里寻找和当前位置开头最长的匹配。找到足够长的就输出${term("back-reference")} ⟨距离, 长度⟩，否则输出一个${term("literal")}。解码器只需照着做：遇到字面量就写下，遇到回引用就从自己已经写出的内容里复制。这种“二选一”是 DEFLATE 等后来格式的写法；1977 年的原版每一步都写三样东西：位置、长度，以及匹配后面的下一个字符。`,
            `This is the idea of LZ77 (Lempel and Ziv, 1977). The encoder searches the ${term("sliding-window")} for the longest match starting at the current position. If it is long enough it outputs a ${term("back-reference")} ⟨distance, length⟩, otherwise a ${term("literal")}. The decoder just follows along: it writes literals down and copies back-references from what it has already written. This either-or form is the one used by later formats such as DEFLATE; the 1977 original writes three things at every step: a position, a length, and the next character after the match.`)}</p>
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
            <style>
              [data-lz-toy] .cells-row { padding-top: 14px; }
              [data-lz-toy] .cell.lz-win { background: #e8eef8; }
              [data-lz-toy] .cell.lz-future { border-style: dashed; background: transparent; }
              [data-lz-toy] .cell.lz-future b { color: var(--muted); font-weight: 500; }
              [data-lz-toy] .cell.lz-now::before { content: "▼"; position: absolute; top: -15px; left: 0; right: 0; text-align: center; font-size: .7rem; color: var(--green); }
              [data-lz-toy] .lz-sw-win { background: #e8eef8 !important; }
              [data-lz-toy] .lz-sw-future { background: transparent !important; border: 1px dashed var(--muted) !important; }
              [data-lz-toy] .lz-skip-row { margin: -6px 0 10px; }
              [data-lz-toy] .lz-behind { margin: 4px 0 0; font-size: .88rem; color: var(--muted); }
            </style>
            ${guide({
              shows: L(
                "LZ77 编码器从左到右读文字：遇到前面出现过的片段，就写一个短小的“回到多远、复制多长”，而不是把字符再写一遍。下面一步一步演示，并统计省了多少比特。",
                "The LZ77 encoder reads the text left to right. When a piece has appeared before, it writes a short \"go back this far, copy this many\" instead of writing the characters again. Below you can watch it step by step and see how many bits that saves."),
              tries: [
                {
                  do: L("点“跳到下一个匹配”，跳过开头那些普通字符。", "Press \"Skip to the next match\" to jump past the plain characters at the start."),
                  see: L(
                    "停在位置 7（▼ 标出当前位置）：绿框是要编码的 abra，蓝框是 7 个字符之前的 abra。再点一次“下一步”，它被写成一个记号 ⟨7, 4⟩：回到 7 个字符之前，复制 4 个。此时 LZ77 的计数（63 比特）还比原文（56 比特）多——每个字面量要 9 比特，比原字符多 1 个标记位；⟨7, 4⟩ 一下子就把差距补回来了（72 对 88 比特）。",
                    "It stops at position 7 (▼ marks the current position): the green boxes are the abra being encoded, the blue boxes are the abra 7 characters back. Press Next step once more and it becomes the single token ⟨7, 4⟩: go back 7, copy 4. Until now the LZ77 counter (63 bits) was above the original (56 bits), because each literal costs 9 bits, one marker bit more than the plain character; ⟨7, 4⟩ wins it all back at once (72 vs 88 bits)."),
                  set: { target: "[data-lz-demo=first]", value: "click" },
                },
                {
                  do: L("继续点“跳到下一个匹配”，直到计数显示“完成”。", "Keep pressing \"Skip to the next match\" until the counter says Done."),
                  see: L(
                    "途中它停在位置 12：整个第二个 abracadabra（11 个字符）和 12 个字符之前的第一个一样，于是写成一个记号 ⟨12, 11⟩。到最后：原文 184 比特，10 个记号只要 90 比特，差不多省了一半。",
                    "On the way it stops at position 12: the whole second abracadabra (11 characters) is the same as the first one 12 characters back, so it becomes the single token ⟨12, 11⟩. At the end: 184 bits of original text, only 90 bits for the 10 tokens, roughly half."),
                  set: { target: "[data-lz-demo=end]", value: "click" },
                },
                {
                  do: L("把窗口大小 W 调到最小（4）。", "Drag the window size W down to its smallest value, 4."),
                  see: L(
                    "编码器只能往回看 4 个字符（浅蓝底色的格子），看不到 7 个和 12 个字符之前的 abra，所以一个回引用都没有：23 个字面量，207 比特，比原文 184 比特还多。“跳到下一个匹配”只停一次（位置 7），说明那个匹配为什么被错过，再点就直接到结尾。想看中间情况：W = 8 能找到近处的 abra，却找不到远处的整段（123 比特）；W = 32 找到的和 16 一样，但每个距离多 1 比特（92 比特）。",
                    "The encoder can now look back only 4 characters (the light-blue boxes), so it cannot see the abra 7 or 12 characters back. No back-references at all: 23 literals, 207 bits, more than the original 184. \"Skip to the next match\" stops once (position 7) to explain the match it missed; press it again and it jumps to the end. For the middle cases: W = 8 finds the nearby abra but not the far whole phrase (123 bits); W = 32 finds the same as 16, but each distance costs one extra bit (92 bits)."),
                  set: { target: "[data-lz-demo=w4]", value: "click" },
                },
                {
                  do: L("把例子换成“一长串相同字符”。", "Switch the example to \"One long run\"."),
                  see: L(
                    "16 个 a 只要 'a' 加一个 ⟨1, 15⟩：18 比特，原文 128 比特。距离 1 比长度 15 还短：它一直复制刚刚写出的 a。",
                    "Sixteen a's become just 'a' plus ⟨1, 15⟩: 18 bits instead of 128. The distance 1 is shorter than the length 15, so it keeps copying the a it has just written."),
                  set: { target: "[data-lz-demo=run]", value: "click" },
                },
                {
                  do: L("把例子换成“随机字符”。", "Switch the example to \"Random characters\"."),
                  see: L(
                    "没有任何重复，所以全是字面量，记号反而比原文更贵：126 对 112 比特。这就是 LZ77 直接压有噪声的照片效果很差的原因。",
                    "There are no repeats, so everything is a literal and the tokens cost more than the original: 126 vs 112 bits. This is why LZ77 alone does poorly on noisy photos."),
                  set: { target: "[data-lz-demo=noise]", value: "click" },
                },
                {
                  do: L("（可选）换成“截图式的重复图案”。", "(Optional) Pick \"Screenshot-like pattern\"."),
                  see: L(
                    "把每个 ■/□ 想成一个像素：■■■■□□ 是一行像素，后面两行和它完全一样。三个字面量加一个 ⟨1, 3⟩ 写完第一行，之后两行只用一个 ⟨6, 12⟩：144 比特变成 45 比特。截图和图标就是这样被压小的。",
                    "Think of each ■/□ as one pixel: ■■■■□□ is a row of pixels, and the next two rows are exactly the same. Three literals and one ⟨1, 3⟩ write the first row, then a single ⟨6, 12⟩ copies the other two: 144 bits become 45. That is how screenshots and icons get small."),
                  set: { target: "[data-lz-demo=screen]", value: "click" },
                },
              ],
              reassure: L(
                "不用读懂右边的伪代码，也不用核对每个比特数；看蓝框、绿框和“整段结果”那一行就够了。也可以在文本框里输入你自己的文字（试试把一个词重复几遍）。",
                "You don't need to read the pseudocode or check every bit count; watching the blue and green boxes and the \"Whole text\" line is enough. You can also type your own text in the box (try repeating a word a few times)."),
            })}
            <div class="toy-row">
              <label>${L("例子", "Example")}<select data-preset>${Object.entries(presets).map(([k, v]) => `<option value="${k}">${pick(v[1])}</option>`).join("")}<option value="own">${L("你自己的文字", "Your own text")}</option></select></label>
              <label>${L("文本（最多 40 字符）", "Text (up to 40 characters)")}<input type="text" maxlength="40" data-text value="${presets.abra[0]}"></label>
              <label><span>${L("窗口大小 W", "Window size W")} <output></output></span><input type="range" min="2" max="5" value="4" data-window></label>
            </div>
            <p class="toy-hint">${L(
              "为简单起见，每个字符（包括汉字和表情）都按 8 比特计。W 是编码器最多能往回看几个字符。",
              "For simplicity every character (even a Chinese character or an emoji) counts as 8 bits. W is how many characters back the encoder may look.")}</p>
            <p class="explain" data-lz-summary></p>
            ${legend([
              ['<i style="background:var(--paper);border:2px solid var(--green)"></i>', L("绿框（▼ 标出）：正在编码的字符", "Green (▼ marks it): the characters being encoded now")],
              ['<i style="background:var(--paper);border:2px solid #5a6db0"></i>', L("蓝框：前面找到的相同片段（复制来源）", "Blue: the earlier identical piece (where to copy from)")],
              ['<i class="lz-sw-win"></i>', L("浅蓝底：窗口，即编码器能搜索的最近 W 个字符", "Light-blue fill: the window, the last W characters the encoder can search")],
              ['<i style="background:var(--paper);opacity:.4"></i>', L("淡色：太远，在窗口外", "Faded: too far back, outside the window")],
              ['<i class="lz-sw-future"></i>', L("虚线框：还没读到", "Dashed: not read yet")],
            ])}
            <p class="toy-hint">${L(
              "格子下方的小数字是位置。记号里 'a' 是字面量（原样写下这个字符），⟨距离, 长度⟩ 是回引用（回到“距离”个字符之前，复制“长度”个字符）。",
              "The small numbers under the boxes are positions. In the tokens, 'a' is a literal (write this character as-is) and ⟨distance, length⟩ is a back-reference (go back distance characters, copy length characters).")}</p>
            <div class="walk">
              <div class="walk-state">
                ${stepperControls()}
                <p class="lz-skip-row"><button type="button" data-lz-skip>⏭ ${L("跳到下一个匹配", "Skip to the next match")}</button>
                  ${["first", "end", "w4", "run", "noise", "screen"].map(d => `<button type="button" hidden data-lz-demo="${d}"></button>`).join("")}</p>
                <div data-lz-text></div>
                <div data-lz-tokens></div>
                <p class="explain" data-lz-explain></p>
                <div class="stat-row" data-lz-stats></div>
                <p class="lz-behind" data-lz-behind></p>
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
            "为什么要求长度 ≥ 3？上面的统计用一本粗账：字面量 = 1 个标记位 + 8 比特；回引用 = 1 个标记位 + log₂W 比特的距离 + 4 比特的长度（所以长度最多 15）。W = 16 时回引用是 1 + 4 + 4 = 9 比特，和一个字面量一样贵，所以长度 1 的引用毫无意义。按这本粗账长度 2 就已经划算；但真实编码器的窗口大得多（DEFLATE 为 32768，远的距离要十几比特），而熵编码后的字面量会比 8 比特便宜，长度 2 的引用就常常不划算。DEFLATE 规定匹配至少 3 个字符（标准没有写原因，这是我们的理解），玩具沿用这条规则。",
            "Why require length ≥ 3? The statistics above use rough bookkeeping: a literal = 1 marker bit (\"literal or copy?\") + 8 bits; a back-reference = 1 marker bit + log₂W bits of distance + 4 bits of length (so at most 15). With W = 16 a reference costs 1 + 4 + 4 = 9 bits, as much as one literal, so a length-1 reference is pointless. By this rough count length 2 already pays; but real encoders use far larger windows (32768 in DEFLATE, so a far distance takes a dozen or more bits) and entropy-coded literals cost less than 8 bits, so a length-2 reference often does not pay. DEFLATE requires a match of at least 3 characters (the standard gives no reason; this is our reading), and the toy follows the same rule.")}</p>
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
            hint: L("长度可以大于距离：一个字符一个字符地复制，新写出的字符也能被再次复制。照着做一遍：每次复制“2 个字符之前”的那个字符，共 5 次——a, b, a, b, a，所以 ab + ababa = abababa。", "The length may exceed the distance: copy one character at a time, and freshly written characters can be copied again. Walk through it: five times, copy the character 2 back: a, b, a, b, a. So ab + ababa = abababa."),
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
      const skipButton = toy.querySelector("[data-lz-skip]");
      const W = () => 2 ** Number(winInput.value);
      const s = n => n === 1 ? "" : "s";
      let text = [...input.value];
      let jumpedToEnd = false;

      // Where "Skip to the next match" stops: every back-reference, plus the first missed one (a repeat outside the window).
      const stopsOf = list => {
        const firstMiss = list.findIndex(x => x.phase === "search" && x.t.char !== undefined && x.t.farDist > 0);
        return list.map((x, k) => x.phase === "search" && (x.t.char === undefined || k === firstMiss) ? k : -1).filter(k => k >= 0);
      };

      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      const render = (step, index) => {
        current = index;
        const w = W();
        const t = step.t;
        const i = t ? t.i : text.length;
        const isRef = t && t.char === undefined;
        const showMatch = t && t.foundLen > 0 && (step.phase === "search" || isRef);
        const src = showMatch ? i - t.dist : -1;
        const matchLen = t ? (isRef ? t.len : t.foundLen) : 0;
        const classes = [...text].map((_, k) => {
          const now = k === i ? " lz-now" : "";
          if (t && k >= i && k < i + (isRef ? t.len : 1)) return "hit" + now;
          if (showMatch && k >= src && k < src + matchLen) return "ref lz-win";
          if (k >= i) return "lz-future";
          if (k < i - w) return "dim";
          return "lz-win";
        });

        // The step counter counts look/write sub-steps; also show the text position, which is what the explanation talks about.
        const counter = toy.querySelector(".step-count");
        if (text.length) counter.textContent += step.phase === "done"
          ? L("（完成）", " (Done)")
          : L(`（位置 ${i}，共 ${text.length} 个字符）`, ` (position ${i} of ${text.length})`);
        const atEnd = index === allSteps.length - 1;
        const more = stopsOf(allSteps).some(k => k > index);
        skipButton.disabled = atEnd;
        skipButton.textContent = !text.length ? "⏭ " + L("跳到下一个匹配", "Skip to the next match")
          : atEnd ? "✓ " + L("已到结尾（点“重来”从头开始）", "At the end (press Reset to start over)")
          : more ? "⏭ " + L("跳到下一个匹配", "Skip to the next match")
          : "⏭ " + L("后面没有匹配了：跳到结尾", "No more matches: jump to the end");

        if (!text.length) {
          toy.querySelector("[data-lz-text]").innerHTML = "";
          toy.querySelector("[data-lz-tokens]").innerHTML = "";
          toy.querySelector("[data-lz-explain]").innerHTML = L("文本框是空的。输入一些文字（试试把一个词重复几遍），看看 LZ77 怎么处理。", "The text box is empty. Type some text (try repeating a word a few times) to see LZ77 work.");
          toy.querySelector("[data-lz-stats]").innerHTML = "";
          toy.querySelector("[data-lz-behind]").innerHTML = "";
          highlightLines(toy, []);
          return;
        }

        toy.querySelector("[data-lz-text]").innerHTML = cells([...text].map(show), {
          title: L(`文本（▼ = 当前位置；浅蓝底 = 窗口，即它之前的 ${w} 个字符）`, `Text (▼ = current position; light-blue = the window, the ${w} characters before it)`),
          labels: [...text].map((_, k) => k), classes,
        });
        const emitted = step.phase === "search" ? step.k : step.k + 1;
        const tokens = step.tokens.slice(0, emitted);
        toy.querySelector("[data-lz-tokens]").innerHTML = tokens.length
          ? cells(tokens.map(tokenText), { title: L("已输出的记号", "Tokens emitted"), classes: tokens.map((_, k) => step.phase === "emit" && k === step.k ? "hit" : "") })
          : '<p class="cells-title">' + L("还没有输出记号", "No tokens emitted yet") + "</p>";

        const look = "<b>" + L("看：", "Look: ") + "</b>";
        const write = "<b>" + L("写：", "Write: ") + "</b>";
        const litCost = L("约 9 比特：1 个标记位（说明“这是字面量还是复制？”）+ 8 比特字符", "9 bits: 1 marker bit saying \"literal or copy?\" + 8 bits for the character");
        let explain, lines;
        if (step.phase === "search") {
          lines = [2, 3];
          const far = t.farDist
            ? L(`其实 ${t.farDist} 个字符之前有连续 ${t.farLen} 个相同的字符，但那里在窗口之外（编码器只往回看 ${w} 个字符），所以用不上。`,
              ` A matching piece of ${t.farLen} characters does exist ${t.farDist} characters back, but that is outside the window (the encoder only looks at the last ${w} characters), so it cannot be used.`)
            : "";
          explain = look + (i === 0
            ? L(`位置 0：还什么都没读过，窗口是空的，没有可以复制的东西。`, `Position 0: nothing has been read yet, so the window is empty and there is nothing to copy from.`)
            : t.foundLen === 0
            ? L(`位置 ${i}：窗口里没有以 “${show(text[i])}” 开头的片段，只能原样写下这个字符。`, `Position ${i}: nothing in the window starts with "${show(text[i])}", so this character must be written as-is.`) + far
            : t.foundLen < MIN
            ? L(`位置 ${i}：蓝框处有相同的字符，但只连续相同 ${t.foundLen} 个，太短（至少要 ${MIN} 个才值得引用）。`, `Position ${i}: the blue box matches, but only ${t.foundLen} character${s(t.foundLen)} in a row, too short (a reference needs at least ${MIN}).`) + far
            : L(`位置 ${i}：找到了！${t.dist} 个字符之前（蓝框）有连续 ${t.foundLen} 个相同字符（绿框）。${t.dist < t.foundLen ? "蓝框和绿框重叠了——没关系，解码器逐字符复制，刚复制出的字符可以接着被复制。" : ""}点“下一步”看它被写成什么。`,
              `Position ${i}: found one! ${t.dist} character${s(t.dist)} back (blue) the same ${t.foundLen} characters appear (green).${t.dist < t.foundLen ? " Blue and green overlap, which is fine: the decoder copies one character at a time, so characters it has just copied can be copied again." : ""} Press Next step to see what gets written.`));
        } else if (step.phase === "emit") {
          if (isRef) {
            lines = [4, 5, 6];
            const db = distBits(w);
            explain = write + L(`长度 ${t.len} ≥ ${MIN}，于是写下回引用 <b>⟨${t.dist}, ${t.len}⟩</b>，意思是“回到 ${t.dist} 个字符之前，复制 ${t.len} 个”。它只要 ${tokenBits(t, w)} 比特（1 个标记位 + ${db} 比特距离 + 4 比特长度；窗口 W 越大，距离要的比特越多），不管复制几个字符都一样；而这 ${t.len} 个字符原样写要 ${t.len * 8} 比特。然后一下跳过这 ${t.len} 个字符。`,
              `Length ${t.len} ≥ ${MIN}, so write the back-reference <b>⟨${t.dist}, ${t.len}⟩</b>, meaning "go back ${t.dist}, copy ${t.len}". It costs only ${tokenBits(t, w)} bits (1 marker bit + ${db} bits for the distance + 4 bits for the length; a bigger window W needs more distance bits), however many characters it copies, while writing these ${t.len} characters as-is would cost ${t.len * 8}. Then jump past all ${t.len} characters at once.`);
          } else {
            lines = [7, 8, 9];
            explain = write + (t.foundLen > 0
              ? L(`匹配太短，不值得引用，所以写下字面量 <b>'${show(t.char)}'</b>（${litCost}），前进一个字符。`, `The match is too short to be worth a reference, so write the literal <b>'${show(t.char)}'</b> (${litCost}) and move on one character.`)
              : L(`写下字面量 <b>'${show(t.char)}'</b>（${litCost}），前进一个字符。`, `Write the literal <b>'${show(t.char)}'</b> (${litCost}) and move on one character.`));
          }
        } else {
          lines = [];
          const refs = step.tokens.filter(x => x.char === undefined).length;
          const missed = [...new Set(step.tokens.filter(x => x.farDist).map(x => x.farDist))].sort((a, b) => a - b);
          const missedText = missed.length
            ? L(`窗口 W = ${w} 太小：有些重复在 ${missed.join("、")} 个字符之前，超出了窗口，没能用上。`, ` With W = ${w} some repeats were missed: they are ${missed.join(" and ")} characters back, outside the ${w}-character window.`)
            : "";
          const bits = step.tokens.reduce((sum, x) => sum + tokenBits(x, w), 0);
          explain = (jumpedToEnd ? L("后面没有可复制的匹配了，所以直接跳到了结尾（上面的记号行就是全部结果）。", "Nothing more to copy after this point, so it jumped straight to the end (the token row above shows the full result). ") : "") +
            L(`完成：${text.length} 个字符（${text.length * 8} 比特）变成 ${step.tokens.length} 个记号（${refs} 个回引用），共 ${bits} 比特。` + (refs ? "" : "没有找到可复制的重复，所以记号比原文还贵。") + missedText + "换一个例子或窗口大小再试试。",
              `Done: ${text.length} character${s(text.length)} (${text.length * 8} bits) became ${step.tokens.length} token${s(step.tokens.length)} (${refs} back-reference${s(refs)}), ${bits} bits in all.` + (refs ? "" : " No repeats were found to copy, so the tokens cost more than the original.") + missedText + " Try another example or window size.");
        }
        jumpedToEnd = false;
        toy.querySelector("[data-lz-explain]").innerHTML = explain;
        highlightLines(toy, lines);
        const bits = tokens.reduce((sum, x) => sum + tokenBits(x, w), 0);
        const covered = tokens.reduce((sum, x) => sum + x.len, 0);
        toy.querySelector("[data-lz-stats]").innerHTML =
          stat(L("到目前为止：原文（每字符 8 比特）", "So far: original text (8 bits per character)"), covered * 8 + " b") +
          stat(L("到目前为止：LZ77 记号", "So far: LZ77 tokens"), bits + " b");
        toy.querySelector("[data-lz-behind]").innerHTML = !tokens.length ? ""
          : bits > covered * 8
          ? L("LZ77 暂时落后：每个字面量要 9 比特，比原字符多 1 个标记位。只要出现一个回引用，就能一下子赶回来。",
            "LZ77 is behind for now: each literal costs 9 bits, one marker bit more than the plain character. A single back-reference wins it back.")
          : bits < covered * 8
          ? L(`LZ77 领先 ${covered * 8 - bits} 比特：回引用用很少的比特复制了一整段。`, `LZ77 is ahead by ${covered * 8 - bits} bits: back-references copied whole pieces for a few bits each.`)
          : "";
      };

      const summarize = () => {
        const w = W();
        const box = toy.querySelector("[data-lz-summary]");
        if (!text.length) {
          box.innerHTML = L("<b>整段结果：</b>请先输入一些文字（试试把一个词重复几遍）。", "<b>Whole text:</b> type some text first (try repeating a word a few times).");
          return;
        }
        const tokens = parse(text, w);
        const refs = tokens.filter(x => x.char === undefined).length;
        const bits = tokens.reduce((sum, x) => sum + tokenBits(x, w), 0);
        const raw = text.length * 8;
        const verdict = bits < raw
          ? L(`省了约 ${Math.round(100 * (1 - bits / raw))}%`, `about ${Math.round(100 * (1 - bits / raw))}% smaller`)
          : L("反而比原文更大", "even bigger than the original");
        box.innerHTML = L(
          `<b>整段结果（W = ${w}）：</b>${text.length} 个字符（${raw} 比特）→ ${tokens.length} 个记号（${refs} 个回引用），共 ${bits} 比特，${verdict}。改动例子、文字或 W，这一行会立刻更新；下方的分步演示会从头开始。`,
          `<b>Whole text (W = ${w}):</b> ${text.length} character${s(text.length)} (${raw} bits) → ${tokens.length} token${s(tokens.length)} (${refs} back-reference${s(refs)}), ${bits} bits, ${verdict}. Change the example, text or W and this line updates at once; the step-by-step below starts over.`);
      };

      let current = 0;
      let allSteps = steps(text, W());
      const controller = stepper(toy, { steps: allSteps, render });
      summarize();
      const rebuild = () => {
        text = [...input.value];
        toy.querySelector("output").textContent = W();
        allSteps = steps(text, W());
        summarize();
        controller.refresh(allSteps);
      };
      const skip = () => {
        const next = stopsOf(allSteps).find(k => k > current);
        if (next === undefined) jumpedToEnd = true;
        controller.go(next ?? allSteps.length - 1);
      };
      skipButton.addEventListener("click", skip);
      preset.addEventListener("input", () => {
        if (preset.value !== "own") input.value = presets[preset.value][0];
        rebuild();
      });
      input.addEventListener("input", () => {
        const match = Object.keys(presets).find(k => presets[k][0] === input.value);
        preset.value = match ?? "own";
        rebuild();
      });
      winInput.addEventListener("input", rebuild);

      // "Do it for me" buttons: set up a known state, then bring the boxes and the explanation into view.
      const usePreset = (name, logW = 4) => {
        preset.value = name;
        input.value = presets[name][0];
        winInput.value = String(logW);
        rebuild();
      };
      const demos = {
        first: () => { usePreset("abra"); skip(); },
        end: () => { usePreset("abra"); controller.go(allSteps.length - 1); },
        w4: () => { usePreset("abra", 2); skip(); },
        run: () => { usePreset("run"); controller.go(allSteps.length - 1); },
        noise: () => { usePreset("noise"); controller.go(allSteps.length - 1); },
        screen: () => { usePreset("screen"); controller.go(allSteps.length - 1); },
      };
      toy.querySelectorAll("[data-lz-demo]").forEach(button => button.addEventListener("click", () => {
        demos[button.dataset.lzDemo]();
        setTimeout(() => toy.querySelector('[data-stepper="main"]').scrollIntoView({ block: "start", behavior: "smooth" }), 30);
      }));
      toy.querySelector("output").textContent = W();
    },
  });
})();
