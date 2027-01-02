"use strict";

defineTerms({
  "overfitted-codec": {
    zh: ["按图拟合的编码器", "为每张图单独训练一个很小的解码网络，再把网络和数据一起写进文件。编码很慢，解码很轻。"],
    en: ["Overfitted codec", "A codec that trains a very small decoder network for each picture and writes the network into the file along with the data. Encoding is slow and decoding is light."],
  },
});

(() => {
  const link = (id, label) => '<a class="text-link" href="#method/' + id + '">' + label + "</a>";

  // A row of 48 pixels, described by a few flat pieces: where each ends, and its gray level.
  const SIGNAL = Array.from({ length: 48 }, (_, i) =>
    i < 5 ? 30 : i < 9 ? 150 + i : i < 22 ? 90 + i % 3 * 3 : i < 26 ? 200 : i < 41 ? 60 + i % 2 * 6 : 170 - (i - 41) * 2);
  const PIECES = 7, STEPS = 12;
  const FILE_BITS = (PIECES - 1) * 6 + PIECES * 8;

  const mean = (a, b) => Math.round(SIGNAL.slice(a, b).reduce((s, v) => s + v, 0) / (b - a));
  const squared = (a, b) => { const m = mean(a, b); return SIGNAL.slice(a, b).reduce((s, v) => s + (v - m) ** 2, 0); };

  // Start with equal pieces; each step moves one border to its best place. work counts pixels visited.
  const HISTORY = (() => {
    const cuts = Array.from({ length: PIECES + 1 }, (_, i) => Math.round(i * SIGNAL.length / PIECES));
    let work = SIGNAL.length;
    const save = () => ({
      cuts: [...cuts], work,
      mse: cuts.slice(1).reduce((s, end, i) => s + squared(cuts[i], end), 0) / SIGNAL.length,
    });
    const states = [save()];
    for (let step = 0; step < STEPS; step++) {
      const j = 1 + step % (PIECES - 1);
      let best = Infinity, place = cuts[j];
      for (let p = cuts[j - 1] + 1; p < cuts[j + 1]; p++) {
        work += cuts[j + 1] - cuts[j - 1];
        const error = squared(cuts[j - 1], p) + squared(p, cuts[j + 1]);
        if (error < best) { best = error; place = p; }
      }
      cuts[j] = place;
      states.push(save());
    }
    return states;
  })();

  function rowChart(state) {
    const w = 560, h = 170, x = i => 8 + i * (w - 16) / SIGNAL.length, y = v => h - 10 - v / 220 * (h - 20);
    const bars = SIGNAL.map((v, i) => `<rect x="${(x(i) + 1).toFixed(1)}" y="${y(v).toFixed(1)}" width="${((w - 16) / SIGNAL.length - 2).toFixed(1)}" height="${(h - 10 - y(v)).toFixed(1)}" fill="#c9d8cf"/>`).join("");
    const steps = state.cuts.slice(1).map((end, i) => { const v = y(mean(state.cuts[i], end)).toFixed(1); return `${i ? "L" : "M"}${x(state.cuts[i]).toFixed(1)} ${v}L${x(end).toFixed(1)} ${v}`; }).join("");
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${L("原来的一行像素，和用几段平线画出的近似", "The original row of pixels and its approximation by flat pieces")}">${bars}<path d="${steps}" fill="none" stroke="#b0482f" stroke-width="3" stroke-linejoin="round"/></svg>`;
  }

  registerModule({
    id: "asymmetric",
    part: "learned",
    order: 3,
    track: "learned",
    title: ["让哪一端多干活", "Which side does the work"],
    summary: [
      "编码和解码不必一样重。压一次、看很多次，就让编码端辛苦；发送端很弱，就把活留给接收端。",
      "Encoding and decoding need not weigh the same. If data is viewed often, let the encoder work hard; if the sender is weak, leave the work to the receiver.",
    ],
    tldr: [
      "一份文件只编码一次，却可能被打开几百万次；卫星则相反，拍摄端算力很小，地面却有大机房。所以计算量放在哪一端，是可以设计的。让编码端多干活，就为每张图反复试，找出最合适的小模型写进文件，解码只要照着画。COOL-CHIC 为每张图训练一个只有 629 个参数的网络，解码很轻，编码却要约 10 分钟。让解码端多干活，发送端就只做简单的步骤，画质由地面的网络来补，星上取整加地面修正就是这样。总的计算量没有消失，只是搬了家；如果两端都弱，或者数据常常更新，这个办法就不合适。",
      "A file is encoded once but may be opened millions of times. A satellite is the opposite: little computing power where the picture is taken, and large computers on the ground. So where the work goes is a design choice. To load the encoder, search for the best small model for each picture and write it into the file; the decoder just follows it. COOL-CHIC trains a network of only 629 parameters per picture: decoding is light, but encoding takes about 10 minutes. To load the decoder, let the sender do simple steps only and let a network on the ground restore quality, as in rounding on board with correction on the ground. The work has not vanished, only moved. If both sides are weak, or the data changes often, this does not fit.",
    ],
    needs: ["learned", "quantization"],
    milestones: ["wyner-ziv", "onboard-cnn-2019", "siren-2020", "coin-2021", "cool-chic-2023", "c3-2024", "gaussianimage-2024", "fitted", "geondc", "perlic-2026"],

    render() {
      return {
        idea: `
          <p>${L(
            "写一份好用的说明书要花很久，照着做却很快。压缩也一样：编码器可以慢慢找最省事的描述，解码器只需照着还原。反过来也行：匆匆记下几笔，让有经验的读者自己补全。",
            "A good manual takes long to write and is quick to follow. Compression is similar: the encoder can search slowly for the easiest description, and the decoder just follows it. The reverse works too: jot down a few notes and let an experienced reader fill in the rest.")}</p>
          ${table([L("场合", "Situation"), L("哪端弱", "Weak side"), L("怎么分工", "How to divide the work")], [
            [L("网页图片：压一次，看很多次", "Web pictures: encoded once, viewed often"), L("手机，也就是解码端", "the phone, which decodes"), L("编码端为每张图慢慢搜索", "the encoder searches slowly for each picture")],
            [L("卫星、传感器：不停地拍", "Satellites and sensors: always recording"), L("拍摄端，也就是编码端", "the camera side, which encodes"), L("只做简单步骤，地面来修", "simple steps only, repaired on the ground")],
          ], { prose: true })}
          <p>${L(
            `普通的<a class="text-link" href="#learn/learned">学习型编码器</a>两端都重：一个大网络压所有图，解码时也要跑同样大的网络。${term("overfitted-codec")}换了一种分工：网络只服务一张图，所以可以非常小。`,
            `An ordinary <a class="text-link" href="#learn/learned">learned codec</a> is heavy on both sides: one large network serves every picture, and decoding runs an equally large one. An ${term("overfitted-codec")} divides the work differently: its network serves a single picture, so it can be very small.`)}</p>`,

        play: `
          <p>${L(
            `一行 48 个像素，用 ${PIECES} 段平线来描述。文件里只有每段的边界和灰度，永远是 ${FILE_BITS} 比特；解码只要照着画 48 个像素。编码端却可以慢慢挪动边界，找更好的位置。`,
            `A row of 48 pixels is described by ${PIECES} flat pieces. The file holds only the borders and gray levels, always ${FILE_BITS} bits, and decoding just paints 48 pixels. The encoder, however, can keep moving the borders to better places.`)}</p>
          <div class="toy" data-asym>
            ${guide({
              shows: L("编码端多花力气，画质变好，文件大小和解码却不变。", "More effort in the encoder improves quality while the file size and the decoding stay the same."),
              tries: [
                { do: L("把“编码端的努力”从 0 慢慢拖到 6", "Drag “Encoder effort” slowly from 0 to 6"), set: { target: "[data-effort]", value: "6" }, see: L("红线越来越贴合，误差大幅下降。文件大小和解码计算量一直没变。", "The red line fits better and the error falls sharply. The file size and decoding work never change.") },
                { do: L("继续拖到 12", "Go on to 12"), set: { target: "[data-effort]", value: "12" }, see: L("计算量还在涨，画质几乎不再变好。所以努力要适可而止。", "The work keeps growing, but quality hardly improves. So it pays to stop in time.") },
                { do: L("把观看次数加大", "Raise the number of views"), set: { target: "[data-views]", value: "4" }, see: L("平均到每次观看，编码的计算量几乎可以忽略。看得越多，越值得慢慢编码。", "Spread over all views, the encoding work almost disappears. The more views, the more a slow encoder pays off.") },
              ],
            })}
            <div class="toy-row">
              <label><span>${L("编码端的努力", "Encoder effort")} <output></output></span><input type="range" min="0" max="${STEPS}" value="0" data-effort></label>
              <label><span>${L("观看次数", "Views")} <output></output></span><input type="range" min="0" max="5" value="0" data-views></label>
            </div>
            <div data-asym-out aria-live="polite"></div>
          </div>`,

        build: `
          <h3>${L("方向一：编码端多干活", "Direction 1: the encoder works harder")}</h3>
          ${pseudo([
            "function encode(image):",
            "    data, tiny_net = small random values",
            "    repeat many times:                    // " + L("只针对这一张图", "for this picture only"),
            "        guess = tiny_net(round(data))",
            "        loss = error(guess, image) + λ · bits(data)",
            "        change data and tiny_net to lower loss",
            "    output data, tiny_net                 // " + L("网络也写进文件", "the network goes in the file too"),
            "",
            "function decode(data, tiny_net):",
            "    return tiny_net(data)                 // " + L("只算一遍", "a single pass"),
          ], { title: L("为一张图拟合一个小解码器", "Fitting a small decoder to one picture") })}
          <p>${L("论文里的数字（测试的硬件不同，只适合看量级）：", "Numbers from the papers (measured on different hardware, so compare only the orders of magnitude):")}</p>
          ${table([L("方法", "Method"), L("解码", "Decoding"), L("编码一张图", "Encoding one picture")], [
            [link("coin-2021", "COIN"), L("整个小网络就是文件，0.3 比特/像素时约 14 kB", "the small network is the file, about 14 kB at 0.3 bits per pixel"), L("训练 5 万步", "50,000 training steps")],
            [link("cool-chic-2023", "COOL-CHIC"), L("629 个参数，每像素约 680 次乘法", "629 parameters, about 680 multiplications per pixel"), L("约 10 分钟", "about 10 minutes")],
            [link("c3-2024", "C3"), L("每像素不到 3000 次乘加", "under 3,000 multiply-adds per pixel"), L("跑满步数，粗算小图约 7–13 分钟，最大的测试图约 40–90 分钟", "at the full number of steps, roughly 7–13 minutes for a small photo and 40–90 for the largest test image")],
            [link("perlic-2026", "PerLIC") + L("（无损，预印本）", " (lossless, preprint)"), L("只用整数，最小的版本在 8 个处理器核心上约 56 毫秒", "integers only; the smallest version takes about 56 ms on 8 CPU cores"), L("显卡上约 2 秒", "about 2 seconds on a GPU")],
          ], { prose: true })}
          <h3>${L("方向二：解码端多干活", "Direction 2: the decoder works harder")}</h3>
          <p>${L(
            `${link("onboard-cnn-2019", "星上先取整，地面再修")}：卫星把每个像素取整再无损压缩，这些步骤简单、不用排队。地面的卷积网络再猜出取整丢掉的部分。网络的修正量被限制在 ±Δ 以内，所以误差仍有上限，只是变成原来的两倍。`,
            `${link("onboard-cnn-2019", "Round on board, repair on the ground")}: the satellite rounds each pixel and compresses the result losslessly, which is simple and needs no waiting. A network on the ground then estimates what rounding removed. Its correction is limited to ±Δ, so the error still has a limit, but twice the original one.`)}</p>
          <p>${L(
            `另一个例子在<a class="text-link" href="#learn/reference">参考那一课</a>：编码器看不到参考图，把比较的工作留给解码器。那个例子是无损的，理论依据是 Slepian 和 Wolf 1973 年的定理；允许误差的情况见 ${link("wyner-ziv", "Wyner–Ziv")}。`,
            `Another example is in the <a class="text-link" href="#learn/reference">lesson on references</a>: the encoder cannot see the reference and leaves the comparing to the decoder. That example is lossless, and its theory is the 1973 theorem of Slepian and Wolf; for the case where some error is allowed, see ${link("wyner-ziv", "Wyner–Ziv")}.`)}</p>
          ${note("warn", "<p>" + L(
            "别只看一端的速度。说一个编码器“快”，要问清是编码快还是解码快、在什么硬件上。为单张图拟合的网络也占比特，文件很小时，这部分会变得显眼。",
            "Do not judge by one side's speed. When a codec is called fast, ask whether that means encoding or decoding, and on what hardware. A network fitted to one picture also takes bits, which shows when the file is very small.") + "</p>")}`,

        remember: [
          L("计算量可以在两端之间搬动，不必平分。", "Work can be moved between the two sides; it need not be shared equally."),
          L("压一次、看很多次：编码端慢慢找，解码端很轻。", "Encoded once and viewed often: search slowly when encoding, keep decoding light."),
          L("发送端很弱：只做简单步骤，让接收端来补。", "A weak sender: do only simple steps and let the receiver make up for it."),
          L("两端都弱，或者数据常常更新，就不适合逐份训练。", "If both sides are weak or the data changes often, training per item does not fit."),
        ],
        check: [
          {
            q: L("一张图编码要 600 秒，解码要 0.01 秒，会被看 100 万次。平均每次观看，编码摊到多少时间？", "A picture takes 600 seconds to encode and 0.01 to decode, and is viewed a million times. How much encoding time falls on each view?"),
            options: [L("0.0006 秒", "0.0006 s"), L("0.6 秒", "0.6 s"), L("600 秒", "600 s")],
            answer: 0,
            why: L("600 ÷ 1000000 = 0.0006 秒，比解码的时间还短。", "600 ÷ 1,000,000 = 0.0006 seconds, less than the decoding itself."),
          },
          {
            q: L("为什么为一张图拟合的解码网络可以很小？", "Why can a decoder fitted to one picture be so small?"),
            options: [L("它不需要算乘法", "It needs no multiplication"), L("它只需要会还原这一张图", "It only has to restore this one picture"), L("它的参数不用写进文件", "Its parameters are not in the file")],
            answer: 1,
            why: L("它不必懂得所有图像。参数要写进文件，所以小也是必须的。", "It need not know about all images. Its parameters do go in the file, so it also has to be small."),
          },
          {
            q: L("哪种场合最不适合为每份数据训练一个小网络？", "Where does training a small network per item fit worst?"),
            options: [L("网站首页的大图", "The large picture on a home page"), L("卫星在星上实时压缩", "Real-time compression on a satellite"), L("要存很多年、常被打开的档案", "An archive kept for years and opened often")],
            answer: 1,
            why: L("卫星算力小，数据又不停地来，没有时间逐张训练。", "A satellite has little computing power and data keeps arriving, so there is no time to train for each picture."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-asym]");
      const out = toy.querySelector("[data-asym-out]");
      const effort = toy.querySelector("[data-effort]"), views = toy.querySelector("[data-views]");
      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      const draw = () => {
        const state = HISTORY[Number(effort.value)], n = 10 ** Number(views.value);
        effort.closest("label").querySelector("output").textContent = effort.value + " / " + STEPS;
        views.closest("label").querySelector("output").textContent = n.toLocaleString("en");
        const share = state.work / n;
        out.innerHTML = rowChart(state) +
          '<div class="stat-row">' + stat(L("文件大小", "File size"), FILE_BITS + L(" 比特", " bits")) + stat(L("均方误差", "Mean squared error"), fmt(state.mse, 1)) +
          stat(L("编码计算量", "Encoding work"), state.work) + stat(L("解码计算量", "Decoding work"), SIGNAL.length) + "</div>" +
          '<p class="explain">' + L(
            "计算量按“处理了几个像素”来数。看 " + n.toLocaleString("en") + " 次，平均每次观看：编码摊到 " + fmt(share, share < 1 ? 3 : 1) + "，解码 " + SIGNAL.length + "。",
            "Work is counted in pixels visited. With " + n.toLocaleString("en") + (n === 1 ? " view" : " views") + ", each view carries " + fmt(share, share < 1 ? 3 : 1) + " of encoding and " + SIGNAL.length + " of decoding.") + "</p>";
      };
      effort.addEventListener("input", draw);
      views.addEventListener("input", draw);
      draw();
    },
  });
})();
