"use strict";

defineTerms({
  "reference-image": {
    zh: ["参考图", "一张已经有的、和当前图相似的图，例如同一地点更早的照片。编码时只需说明两者的差别。"],
    en: ["Reference image", "A picture that is already available and similar to the current one, such as an earlier photo of the same place. Only the difference then needs to be described."],
  },
  "distributed-coding": {
    zh: ["分布式编码", "几份相关的数据各自压缩、互相看不到，由同一个解码器利用它们的相似来还原。"],
    en: ["Distributed coding", "Related sources are compressed separately, without seeing each other, and one decoder uses their similarity to restore them."],
  },
});

(() => {
  const link = (id, label) => '<a class="text-link" href="#method/' + id + '">' + label + "</a>";

  // Twelve pixels of a place seen earlier, and three versions of today's picture.
  const OLD = [52, 55, 61, 60, 118, 122, 120, 64, 60, 58, 140, 143];
  const CHANGE = [1, -2, 0, 3, -1, 2, -3, 1, 0, -2, 2, -1];
  const CLOUD = { 4: 231, 5: 236, 6: 228, 7: 233 };
  const SCENES = {
    alike: { name: ["几乎没变", "Almost unchanged"], values: OLD.map((y, i) => y + CHANGE[i]) },
    light: { name: ["光线变亮", "Brighter light"], values: OLD.map((y, i) => y + 14 + CHANGE[i]) },
    cloud: { name: ["飘来一片云", "A cloud moved in"], values: OLD.map((y, i) => CLOUD[i] ?? y + CHANGE[i]) },
  };
  const METHODS = {
    alone: ["不用参考", "No reference"],
    both: ["两端都有参考", "Both sides have it"],
    decoder: ["只有解码端有", "Only the decoder has it"],
  };

  // Bits of a Rice code with the best k, plus 3 bits to say which k was used.
  function riceBits(values) {
    const folded = values.map(v => v >= 0 ? 2 * v : -2 * v - 1);
    return 3 + Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map(k => folded.reduce((sum, z) => sum + (z >> k) + 1 + k, 0)));
  }

  // The value with the given remainder (mod groups) that lies closest to the reference.
  function closest(remainder, groups, reference) {
    const up = ((remainder - reference) % groups + groups) % groups;
    return reference + (up > groups / 2 ? up - groups : up);
  }

  registerModule({
    id: "reference",
    part: "lossless",
    order: 4,
    track: "prediction",
    title: ["参考：只传差别", "References: send only the difference"],
    summary: [
      "手边已有一张相似的图时，只需说明哪里不同。参考可以在两端，也可以只在解码端。",
      "When a similar picture is at hand, describe only what differs. The reference may be on both sides, or only at the decoder.",
    ],
    tldr: [
      "预测课里，像素靠旁边的邻居来猜。如果手边还有一张相似的图，比如同一地点前几天的照片，就能猜得更准：大部分内容没变，只需写下差别。最直接的做法是两端都有这张参考图，编码器减、解码器加。更令人意外的是，编码器看不到参考也能省：它只说“我的数在第几组”，解码器再用自己的参考，从组里挑出最接近的那个。两种做法都靠相似。两张图没有对齐，或者飘来一片云，差别就会变大：前一种会多花比特，后一种会解出错误的值。参考还带来依赖：想读这一张，得先有那一张。",
      "In the prediction lesson, a pixel is guessed from its neighbors. A similar picture, such as a photo of the same place from a few days ago, allows better guesses: most of it has not changed, so only the difference is written. The direct way is for both sides to hold this reference: the encoder subtracts it and the decoder adds it back. More surprisingly, bits can be saved even if the encoder cannot see the reference. It only says which group its number is in, and the decoder uses its own reference to pick the closest member of that group. Both ways rely on similarity. If the pictures are not aligned, or a cloud moves in, the difference grows: the first way spends more bits, and the second decodes wrong values. A reference also creates dependence: to read this picture, you need the other one first.",
    ],
    needs: ["prediction", "entropy"],
    milestones: ["wyner-ziv", "mctf", "centroid", "ldmic-2023", "earthplus-2024", "terracodec"],

    render() {
      return {
        idea: `
          <p>${L(
            `你每周给同一块农田拍一张照片。这周的照片和上周的几乎一样，只有几处变了。与其重新描述整块田，不如说“和上周一样，除了这里和这里”。上周那张就是${term("reference-image")}。`,
            `You photograph the same field every week. This week's picture is almost the same as last week's. Rather than describe the whole field again, say “as last week, except here and here”. Last week's picture is the ${term("reference-image")}.`)}</p>
          <p>${L(
            `这和<a class="text-link" href="#learn/prediction">用邻居预测</a>是同一个道理：解码器已经有的，不用再发。区别只在猜测的来源，从同一张图里的邻居，换成了另一张图里的同一个位置。`,
            `It is the same principle as <a class="text-link" href="#learn/prediction">predicting from neighbors</a>: never resend what the decoder has. Only the source of the guess changes, from a neighbor in this picture to the same position in another one.`)}</p>
          <h3>${L("参考在谁手里？", "Who holds the reference?")}</h3>
          ${table([L("谁有参考", "Who has it"), L("编码器怎么做", "What the encoder does"), L("不相似时", "If they are not alike")], [
            [L("两端都有", "Both sides"), L("减去参考，只写差值", "subtracts it and writes the difference"), L("仍然正确，但比特变多", "still correct, but costs more bits")],
            [L("只有解码端有", "Only the decoder"), L("只写“在第几组”", "writes only “which group”"), L("比特数不变，但会解错", "same number of bits, but wrong values")],
          ], { prose: true })}
          <p>${L(
            `第二种情况叫${term("distributed-coding")}。例如几台相机拍同一处，彼此不能通信，画面却送到同一个接收端。`,
            `The second case is ${term("distributed-coding")}. An example is several cameras that watch one scene and cannot talk to each other, while all their pictures go to one receiver.`)}</p>
          ${note("example", "<p>" + L(
            "把所有整数按除以 8 的余数分成 8 组。你的数是 53，53 除以 8 余 5，所以只发“5”，用 3 个比特。余 5 的数有 45、53、61……，它们彼此隔着 8。解码器的参考是 52，离它最近的是 53，于是还原正确。",
            "Sort all whole numbers into 8 groups by their remainder after dividing by 8. Your number is 53, with remainder 5, so you send only “5”, in 3 bits. The numbers with remainder 5 are 45, 53, 61 and so on, 8 apart. The decoder's reference is 52, the closest member is 53, and the value is right.") + "</p>")}`,

        play: `
          <p>${L(
            "下面是一行 12 个像素，原始大小是 96 比特。换不同的场景和做法，看看要花多少比特，又有没有解错。",
            "Here is a row of 12 pixels, 96 bits in raw form. Change the scene and the method, and see how many bits it takes and whether anything is decoded wrongly.")}</p>
          <div class="toy" data-reference>
            ${guide({
              shows: L("参考越像，花得越少；不像时，两种做法各有各的坏法。", "The more alike the reference, the fewer bits. When it is not alike, each method fails in its own way."),
              tries: [
                { do: L("选“两端都有参考”", "Choose “Both sides have it”"), set: { target: '[data-method="both"]', value: "click" }, see: L("场景是“几乎没变”时，比特数从 88 降到 40，结果全部正确。", "In the scene “Almost unchanged”, the bits drop from 88 to 40, and everything is correct.") },
                { do: L("换成“只有解码端有”，组数保持 8", "Switch to “Only the decoder has it” and keep 8 groups"), set: { target: '[data-method="decoder"]', value: "click" }, see: L("36 比特，全部正确。编码器从没看过参考图。", "36 bits, all correct, and the encoder never saw the reference.") },
                { do: L("把组数减到 4", "Lower the groups to 4"), set: { target: "[data-groups]", value: "2" }, see: L("更省，但同组的数只隔 4，变化稍大就挑错了。", "Cheaper, but members of a group are only 4 apart, so slightly larger changes pick the wrong one.") },
                { do: L("换成“飘来一片云”，再把组数一路加大", "Switch to “A cloud moved in” and keep raising the groups"), set: { target: '[data-scene="cloud"]', value: "click" }, see: L("加到 64 组，云下的 4 个像素还是错的，因为参考在那里没有用。", "Even with 64 groups the four pixels under the cloud stay wrong, because the reference is no help there.") },
                { do: L("云还在，换回“两端都有参考”", "Keep the cloud and go back to “Both sides have it”"), set: { target: '[data-method="both"]', value: "click" }, see: L("要 101 比特，比原始的 96 还多，但全部正确。", "It takes 101 bits, more than the raw 96, but everything is correct.") },
              ],
            })}
            <div class="toy-row">
              <div class="seg" role="group" aria-label="${L("场景", "Scene")}">${Object.entries(SCENES).map(([k, s]) => '<button type="button" data-scene="' + k + '">' + pick(s.name) + "</button>").join("")}</div>
              <div class="seg" role="group" aria-label="${L("做法", "Method")}">${Object.entries(METHODS).map(([k, name]) => '<button type="button" data-method="' + k + '">' + pick(name) + "</button>").join("")}</div>
              <label><span>${L("组数", "Groups")} <output></output></span><input type="range" min="2" max="6" value="3" data-groups></label>
            </div>
            <div data-reference-out aria-live="polite"></div>
          </div>`,

        build: `
          <p>${L("编码器看不到参考时，整个办法只有几行：", "When the encoder cannot see the reference, the whole method is a few lines:")}</p>
          ${pseudo([
            "function encode(x, groups):",
            "    output x mod groups                 // " + L("只说在第几组", "only which group"),
            "",
            "function decode(r, groups, y):          // " + L("y 是解码端自己的参考", "y is the decoder's own reference"),
            "    candidates = all v with v mod groups = r",
            "    return the candidate closest to y",
          ], { title: L("分组编码", "Coding by groups") })}
          <p>${L(
            "只要 x 和 y 的差小于组数的一半，就一定挑对。所以组数要<b>事先</b>按“最多会差多少”来定。实际系统用的分组更巧妙，但道理一样。",
            "If x and y differ by less than half the number of groups, the choice is always right. So the number of groups must be fixed <b>in advance</b>, from how large the difference can get. Real systems use cleverer groups, but the principle is the same.")}</p>
          <h3>${L("文献里的几种用法", "How it is used in the literature")}</h3>
          ${table([L("方法", "Method"), L("参考是什么", "What the reference is"), L("要付的代价", "The price")], [
            [link("centroid", "Centroid"), L("一组图的平均图", "the average of a group of pictures"), L("增删一张图，平均图就变了", "adding or removing a picture changes the average")],
            [link("mctf", L("时间小波", "Temporal wavelet")), L("相邻两张的平均，一层层往上", "averages of neighboring pictures, level by level"), L("编码时要拿到整组图", "the whole group is needed to encode")],
            [link("terracodec", "TerraCodec"), L("前两个日期，用来估计概率", "the two dates before, used to estimate probabilities"), L("要按顺序解码", "dates must be decoded in order")],
            [link("earthplus-2024", "Earth+"), L("整个星座里最新的无云图，可以来自别的卫星", "the newest cloud-free picture from the whole constellation, possibly from another satellite"), L("要占用上行，把参考传给卫星", "the reference must be sent up to the satellite")],
            [link("wyner-ziv", "Wyner–Ziv"), L("只有解码端有的相关数据", "related data that only the decoder has"), L("要事先知道两份数据有多像", "how alike the two are must be known beforehand")],
            [link("ldmic-2023", "LDMIC"), L("其他相机的画面，只在解码端用", "views from other cameras, used only at the decoder"), L("解码很重，在处理器上很慢", "decoding is heavy, and slow on a CPU")],
          ], { prose: true })}
          <p>${L(
            "用之前常要先对齐：位置要对上，光线也要调到一致。Earth+ 就先用一次线性拟合对齐光照，再比较。",
            "Pictures usually need aligning first, in position and in brightness. Earth+, for example, matches the lighting with one linear fit before it compares.")}</p>
          ${note("warn", "<p>" + L(
            "参考不是越多越好。每多依赖一张图，读取时就要多准备一张；参考出了错，后面的图也跟着错。Earth+ 因此会隔一段时间重新下载整幅参考图。",
            "More references are not always better. Each one must be ready before you can read, and an error in it spreads to the pictures after it. That is why Earth+ downloads a full reference again from time to time.") + "</p>")}`,

        remember: [
          L("有相似的参考，就只写差别；差别越小越省。", "With a similar reference, write only the difference; the smaller it is, the fewer bits."),
          L("只有解码端有参考也能省：编码器发组号，解码器挑出最接近的数。", "Savings are possible even if only the decoder has it: send the group, and let the decoder pick the closest member."),
          L("两端都有参考时，不相似只会多花比特；只有解码端有时，不相似会解错。", "With the reference on both sides, poor similarity only costs bits. With it only at the decoder, it gives wrong values."),
          L("参考让图与图互相依赖，单独读一张会变麻烦。", "References tie pictures together, so reading one alone becomes harder."),
        ],
        check: [
          {
            q: L("分成 16 组，解码端的参考是 100，收到的组号是 3。还原出的数是多少？", "There are 16 groups, the decoder's reference is 100, and the group received is 3. Which value is restored?"),
            options: ["99", "103", "115"],
            answer: 0,
            why: L("除以 16 余 3 的数有 83、99、115……，离 100 最近的是 99。", "Numbers with remainder 3 after dividing by 16 are 83, 99, 115 and so on. The closest to 100 is 99."),
            hint: L("先列出除以 16 余 3 的数，再找离 100 最近的。", "List the numbers with remainder 3 after dividing by 16, then find the closest to 100."),
          },
          {
            q: L("两端都有参考图，但今天飘来一大片云。会怎样？", "Both sides have the reference, but today there is a large cloud. What happens?"),
            options: [L("解码出错误的像素", "Wrong pixels are decoded"), L("结果正确，但比特变多", "The result is right, but it takes more bits"), L("和没有云时一样", "The same as without the cloud")],
            answer: 1,
            why: L("差值写得完整，加回去总是对的，只是差值变大了。", "The difference is written in full, so adding it back is always right. It is just larger."),
          },
          {
            q: L("Centroid 存平均图和差图。要删掉其中一张图，麻烦在哪里？", "Centroid stores an average and differences. What is awkward about removing one picture?"),
            options: [L("差图没法解码了", "The differences can no longer be decoded"), L("平均图不再是剩下几张的准确均值", "The average is no longer the exact mean of the rest"), L("文件会变大", "The file grows")],
            answer: 1,
            why: L("剩下的图仍能还原，但要让平均图重新准确，就得重算所有差图。", "The rest can still be restored, but making the average exact again means recomputing every difference."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-reference]");
      const out = toy.querySelector("[data-reference-out]");
      const slider = toy.querySelector("[data-groups]");
      let scene = "alike", method = "alone";
      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      const draw = () => {
        const x = SCENES[scene].values, groups = 2 ** Number(slider.value);
        slider.closest("label").querySelector("output").textContent = groups;
        slider.disabled = method !== "decoder";
        for (const b of toy.querySelectorAll("[data-scene]")) b.setAttribute("aria-pressed", String(b.dataset.scene === scene));
        for (const b of toy.querySelectorAll(".seg [data-method]")) b.setAttribute("aria-pressed", String(b.dataset.method === method));
        const sent = method === "alone" ? x.map((v, i) => i ? v - x[i - 1] : v) : method === "both" ? x.map((v, i) => v - OLD[i]) : x.map(v => v % groups);
        const bits = method === "alone" ? 8 + riceBits(sent.slice(1)) : method === "both" ? riceBits(sent) : x.length * Math.log2(groups);
        const decoded = method === "decoder" ? sent.map((r, i) => closest(r, groups, OLD[i])) : x;
        const wrong = decoded.filter((v, i) => v !== x[i]).length;
        const sentTitle = { alone: L("发送：和左边邻居的差（第一个原样发）", "Sent: difference from the left neighbor (the first as it is)"), both: L("发送：和参考的差", "Sent: difference from the reference"), decoder: L("发送：组号（除以 " + groups + " 的余数）", "Sent: the group (remainder after dividing by " + groups + ")") }[method];
        out.innerHTML =
          (method === "alone" ? "" : cells(OLD, { shade: grayShade, title: method === "both" ? L("参考（两端都有）", "Reference (both sides)") : L("参考（只有解码端有）", "Reference (decoder only)") })) +
          cells(x, { shade: grayShade, title: L("今天的像素", "Today's pixels") }) +
          cells(sent, { title: sentTitle }) +
          cells(decoded, { shade: grayShade, title: L("解码结果", "Decoded"), classes: decoded.map((v, i) => v === x[i] ? "" : "bad") }) +
          '<div class="stat-row">' + stat(L("比特数（原始 96）", "Bits (raw: 96)"), bits) + stat(L("解错的像素", "Wrong pixels"), wrong + " / " + x.length) + "</div>" +
          '<p class="explain">' + (wrong
            ? L("有 " + wrong + " 个像素和参考差得太多，解码器在组里挑错了。它自己并不知道。", wrong + " pixels differ too much from the reference, so the decoder picked the wrong member. It cannot tell.")
            : method === "both" && bits > 96 ? L("结果正确，但差值太大，比直接存原始像素还费。", "The result is right, but the differences are so large that storing raw pixels would be cheaper.")
            : L("全部正确。" + (method === "decoder" ? "编码器没有看过参考。" : ""), "All correct." + (method === "decoder" ? " The encoder never saw the reference." : ""))) + "</p>";
      };
      toy.addEventListener("click", event => {
        const button = event.target.closest(".seg button");
        if (!button) return;
        if (button.dataset.scene) scene = button.dataset.scene;
        if (button.dataset.method) method = button.dataset.method;
        draw();
      });
      slider.addEventListener("input", draw);
      draw();
    },
  });
})();
