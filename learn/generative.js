"use strict";

defineTerms({
  gan: {
    zh: ["生成对抗网络", "两个网络一起训练：一个画图，另一个判断是真图还是画的。画图的一方为了骗过对方，学会画出逼真的细节。", "GAN"],
    en: ["Generative adversarial network", "Two networks trained together: one draws pictures and the other judges whether a picture is real or drawn. To fool the judge, the first learns to draw realistic detail.", "GAN"],
  },
  "diffusion-model": {
    zh: ["扩散模型", "从一张噪声图出发，一步步去掉噪声，最后得到一张像真图的画面。每一步都由训练好的网络来做。"],
    en: ["Diffusion model", "A model that starts from a picture of noise and removes the noise step by step until a realistic picture appears. A trained network does each step."],
  },
  "perceptual-quality": {
    zh: ["感知质量", "一张图看起来有多自然、多像真照片。它不等于和原图有多接近。"],
    en: ["Perceptual quality", "How natural a picture looks, and how much like a real photo. This is not the same as how close it is to the original."],
  },
});

(() => {
  const link = (id, label) => '<a class="text-link" href="#method/' + id + '">' + label + "</a>";

  // 5x7 letters. Several letters use exactly the same number of dark dots.
  const LETTERS = {
    C: "01110 10001 10000 10000 10000 10001 01110", E: "11111 10000 10000 11110 10000 10000 11111",
    F: "11111 10000 10000 11110 10000 10000 10000", H: "10001 10001 10001 11111 10001 10001 10001",
    K: "10001 10010 10100 11000 10100 10010 10001", L: "10000 10000 10000 10000 10000 10000 11111",
    M: "10001 11011 10101 10101 10001 10001 10001", N: "10001 11001 10101 10011 10001 10001 10001",
    P: "11110 10001 10001 11110 10000 10000 10000", S: "01111 10000 10000 01110 00001 00001 11110",
    T: "11111 00100 00100 00100 00100 00100 00100", U: "10001 10001 10001 10001 10001 10001 01110",
    X: "10001 10001 01010 00100 01010 10001 10001", Z: "11111 00001 00010 00100 01000 10000 11111",
  };
  const ink = letter => [...LETTERS[letter]].filter(c => c === "1").length;
  const sameInk = letter => Object.keys(LETTERS).filter(other => ink(other) === ink(letter));
  const WIDTH = 32, HEIGHT = 16, BLOCK = 8, WORDS = ["LUCK", "HENS"], PAPER = 235, DARK = 35, GRAIN = 26;

  // A repeatable random number generator, so every reader sees the same pictures.
  function randomFrom(seed) {
    let state = seed * 7919 + 17;
    const uniform = () => { state = (state * 48271) % 2147483647; return state / 2147483647; };
    for (let i = 0; i < 5; i++) uniform();
    return { uniform, normal: () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform()) };
  }

  const makeImage = pixel => Array.from({ length: WIDTH * HEIGHT }, (_, i) => pixel(i % WIDTH, Math.floor(i / WIDTH)));
  const letterPixel = (letter, x, y) => (x >= 1 && x <= 5 && y < 7 && LETTERS[letter].split(" ")[y][x - 1] === "1") ? DARK : PAPER;
  const letterImage = words => makeImage((x, y) => letterPixel(words[Math.floor(y / BLOCK)][Math.floor(x / BLOCK)], x % BLOCK, y % BLOCK));

  // Each block has one stored average, which the grass is adjusted to match exactly.
  const blockTone = (x, y) => 120 + 10 * Math.floor(x / BLOCK) - 24 * Math.floor(y / BLOCK);
  function grass(seed) {
    const random = randomFrom(seed), noise = makeImage(() => random.normal() * GRAIN);
    const mean = {};
    noise.forEach((v, i) => { const key = Math.floor(i % WIDTH / BLOCK) + "," + Math.floor(i / WIDTH / BLOCK); mean[key] = (mean[key] ?? 0) + v / BLOCK ** 2; });
    return noise.map((v, i) => v - mean[Math.floor(i % WIDTH / BLOCK) + "," + Math.floor(i / WIDTH / BLOCK)]);
  }

  const SCENES = {
    grass: {
      name: ["草地", "Grass"],
      original: (() => { const g = grass(1); return makeImage((x, y) => blockTone(x, y) + g[y * WIDTH + x]); })(),
      safe: makeImage(blockTone),
      drawn: seed => { const g = grass(seed + 1); return { image: makeImage((x, y) => blockTone(x, y) + g[y * WIDTH + x]) }; },
    },
    letters: {
      name: ["小字", "Small text"],
      original: letterImage(WORDS),
      // The average of every letter that fits the stored amount of ink.
      safe: makeImage((x, y) => {
        const options = sameInk(WORDS[Math.floor(y / BLOCK)][Math.floor(x / BLOCK)]);
        return options.reduce((sum, letter) => sum + letterPixel(letter, x % BLOCK, y % BLOCK), 0) / options.length;
      }),
      drawn: seed => {
        const random = randomFrom(seed);
        const words = WORDS.map(word => [...word].map(letter => { const options = sameInk(letter); return options[Math.floor(random.uniform() * options.length)]; }).join(""));
        return { image: letterImage(words), words };
      },
    },
  };

  const meanSquare = (a, b) => a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0) / a.length;
  // How strongly neighboring pixels differ: a rough measure of visible detail.
  const detail = image => image.reduce((sum, v, i) => i % WIDTH ? sum + Math.abs(v - image[i - 1]) : sum, 0) / (HEIGHT * (WIDTH - 1));

  function paint(canvas, image) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext("2d"), data = context.createImageData(WIDTH, HEIGHT);
    image.forEach((v, i) => { data.data.set([v, v, v, 255], i * 4); });
    context.putImageData(data, 0, 0);
  }

  registerModule({
    id: "generative",
    part: "learned",
    order: 4,
    track: "learned",
    title: ["让解码器画出细节", "Letting the decoder draw detail"],
    summary: [
      "比特太少时，解码器可以自己补上逼真的纹理。看着真，却不一定和原图一样。",
      "When bits are too few, the decoder can add realistic texture itself. It looks real, but may not match the original.",
    ],
    tldr: [
      "码率很低时，文件装不下所有细节，同一份文件可以对应许多张清晰的图。如果只要求误差最小，最稳妥的答案是这些图的平均，而平均出来的就是一片模糊。生成式压缩换了一个目标：从这些可能的图里画出一张，让它看着像真的。HiFiC 用对抗训练学会这件事，CDC 用扩散模型，PerCo 甚至只传一张极小的布局码和一句文字说明。代价有两样：逐像素的误差会变大，画出来的细节也可能是错的，例如字变成了另一个字，人脸不像本人。所以风景、装饰图可以这样压，文字、医学和取证图像就不行。",
      "At very low rates the file cannot hold every detail, so many sharp pictures fit the same file. If only the smallest error counts, the safest answer is the average of those pictures, and an average is a blur. Generative compression changes the goal: draw one of the possible pictures and make it look real. HiFiC learns this with adversarial training, CDC uses a diffusion model, and PerCo sends only a tiny layout code and a sentence of text. There are two costs. The error per pixel grows, and drawn details can be wrong: a letter becomes another letter, or a face no longer looks like the person. So this suits scenery and decoration, but not text, medical images or evidence.",
    ],
    needs: ["learned", "quantization"],
    milestones: ["hific", "cdc-2023", "perco-2024"],

    render() {
      return {
        idea: `
          <p>${L(
            "请朋友在电话里描述一片草地：“绿色，中等亮度，草很密。”你能画出一片很像的草地，但每根草的位置都和原来的不同。没有人会在意。可如果他描述的是一块路牌，只说“白底，有四个字”，你画得再逼真也没有用。",
            "A friend describes a lawn over the phone: “green, medium bright, dense grass.” You can draw a very similar lawn, though every blade is in a different place, and nobody minds. But if the friend describes a road sign as “white, with four letters”, however real your drawing looks, it is useless.")}</p>
          <h3>${L("为什么误差最小的图反而模糊", "Why the smallest error gives a blur")}</h3>
          <p>${L(
            "文件里没写的细节，解码器只能猜。假设某个像素可能是 0，也可能是 200，机会各半。猜 100，平方误差总是 10000；随便猜一头，一半时候是 0，一半时候是 40000，平均 20000。所以只看均方误差，就该猜中间值。每个像素都猜中间值，画面就糊了。",
            "Detail that is not in the file has to be guessed. Suppose a pixel is 0 or 200 with equal chance. Guess 100, and the squared error is always 10,000. Guess either end, and it is 0 half the time and 40,000 the other half, 20,000 on average. So if only mean squared error counts, the middle is the best guess. When every pixel is a middle value, the picture is blurry.")}</p>
          ${note("key", "<p>" + L(
            `“和原图接近”与“看着像真的”是两个不同的目标。前者叫低失真，后者叫高${term("perceptual-quality")}。比特不够时，两者不能同时做到最好。`,
            `“Close to the original” and “looks real” are two different goals. The first is low distortion, the second high ${term("perceptual-quality")}. When bits are too few, both cannot be at their best.`) + "</p>")}`,

        play: `
          <p>${L(
            "文件里只存了每个 8×8 小块的平均亮度，别的都没有。左边是原图，中间是最稳妥的解码，右边可以由你决定画上多少细节。",
            "The file stores only the average brightness of each 8×8 block and nothing else. On the left is the original, in the middle the safest decoding, and on the right you decide how much detail is drawn.")}</p>
          <div class="toy" data-generative>
            ${guide({
              shows: L("画上细节，看着更真，误差却更大；而且画错时看不出来。", "Drawn detail looks more real but adds error, and nothing shows when it is wrong."),
              tries: [
                { do: L("场景选“草地”，把细节拖到 100%", "Choose “Grass” and drag the detail to 100%"), set: { target: "[data-amount]", value: "100" }, see: L("右图的草看着和原图一样自然，但均方误差大约是模糊图的两倍。", "The grass on the right looks as natural as the original, yet its mean squared error is about twice that of the blur.") },
                { do: L("换成“小字”", "Switch to “Small text”"), set: { target: '[data-scene="letters"]', value: "click" }, see: L("字很清楚，却不是原来的字。笔画用墨一样多的字母，平均亮度也一样，解码器分不出来。", "The letters are crisp but not the original ones. Letters with the same amount of ink have the same average, so the decoder cannot tell them apart.") },
                { do: L("多按几次“重新画一张”", "Press “Draw again” a few times"), set: { target: "[data-again]", value: "click" }, see: L("每次都不同，每次都清晰，都符合同一份文件。", "Each one is different, each is sharp, and all fit the same file.") },
              ],
            })}
            <div class="toy-row">
              <div class="seg" role="group" aria-label="${L("场景", "Scene")}">${Object.entries(SCENES).map(([k, s]) => '<button type="button" data-scene="' + k + '">' + pick(s.name) + "</button>").join("")}</div>
              <label><span>${L("画上多少细节", "Detail drawn")} <output></output></span><input type="range" min="0" max="100" step="10" value="50" data-amount></label>
              <button type="button" class="gen-again" data-again>${L("重新画一张", "Draw again")}</button>
            </div>
            <div class="gen-pictures">
              <figure><canvas data-picture="original" role="img" aria-label="${L("原图", "Original")}"></canvas><figcaption>${L("原图", "Original")}</figcaption></figure>
              <figure><canvas data-picture="safe" role="img" aria-label="${L("最稳妥的解码", "Safest decoding")}"></canvas><figcaption>${L("最稳妥的解码（平均）", "Safest decoding (average)")}</figcaption></figure>
              <figure><canvas data-picture="drawn" role="img" aria-label="${L("画上细节的解码", "Decoding with drawn detail")}"></canvas><figcaption>${L("画上细节", "With drawn detail")}</figcaption></figure>
            </div>
            <div data-generative-out aria-live="polite"></div>
          </div>`,

        build: `
          <p>${L(
            `普通的学习型编码器按“比特数 + 误差”来训练。生成式编码器多加一项：“像不像真的”。`,
            `An ordinary learned codec is trained on “bits + error”. A generative codec adds one more term: “does it look real?”`)}</p>
          ${pseudo([
            "for each training image x:",
            "    y = round(encoder(x))",
            "    x2 = generator(y)",
            "    fake = how sure the judge is that x2 is not real",
            "    lower  a · bits(y) + error(x, x2) + b · fake   // " + L("训练编码器和生成器", "train encoder and generator"),
            "    teach the judge to tell (x, y) from (x2, y)    // " + L("裁判也在进步", "the judge improves too"),
          ], { title: L("HiFiC 式的对抗训练（简化）", "Adversarial training as in HiFiC (simplified)") })}
          <p>${L(
            `裁判也能看到码流 y，所以画出来的图不仅要像真的，还要和这份文件相配。这样的一对网络叫${term("gan")}。`,
            `The judge also sees the bitstream y, so the drawing must not only look real but also fit this file. Such a pair of networks is a ${term("gan")}.`)}</p>
          <h3>${L("三种做法", "Three approaches")}</h3>
          ${table([L("方法", "Method"), L("文件里有什么", "What the file holds"), L("怎么画细节", "How detail is drawn"), L("论文说明的代价", "Costs stated in the paper")], [
            [link("hific", "HiFiC"), L("学出来的潜变量", "learned latents"), L("对抗训练的生成器", "a generator trained against a judge"), L("很小的文字和人脸可能出错", "very small text and faces can go wrong")],
            [link("cdc-2023", "CDC"), L("图像的主要内容", "the main content of the image"), L(`${term("diffusion-model")}逐步去噪`, `a ${term("diffusion-model")} removes noise step by step`), L("17 步约 1.04 秒，HiFiC 约 5 毫秒", "17 steps take about 1.04 s; HiFiC takes about 5 ms")],
            [link("perco-2024", "PerCo"), L("极小的布局码和一句话", "a tiny layout code and a sentence"), L("预训练的文生图扩散模型", "a pretrained text-to-image diffusion model"), L("会补出原图没有的内容；换掉说明文字，画面也会跟着变", "adds content that was not there; changing the caption changes the picture")],
          ], { prose: true })}
          <p>${L(
            "CDC 有一个旋钮，可以在“忠实”和“逼真”之间调。HiFiC 除了用多种指标评测，还请人来比较，因为没有一个指标能完全猜中人的排序：受试者更喜欢 HiFiC，而不是用了约两倍比特的 BPG。",
            "CDC has a dial between “faithful” and “realistic”. HiFiC was measured with several metrics and also judged by people, because no metric fully predicted how people ranked the methods: viewers preferred it to BPG at about twice the bits.")}</p>
          ${note("warn", "<p>" + L(
            "清晰不等于正确。模糊至少告诉你“这里看不清”；画出来的细节错了，图上却没有任何提示。",
            "Sharp does not mean correct. A blur at least tells you that something is unclear. When a drawn detail is wrong, nothing in the picture says so.") + "</p>")}`,

        remember: [
          L("比特太少时，许多清晰的图都符合同一份文件。", "When bits are too few, many sharp pictures fit the same file."),
          L("误差最小的解码是它们的平均，所以模糊。", "The decoding with the smallest error is their average, so it is blurry."),
          L("生成式解码器画出其中一张：看着真，误差更大。", "A generative decoder draws one of them: it looks real but has a larger error."),
          L("细节必须正确的图，例如文字、医学和取证图像，不要这样压。", "Do not use it where detail must be right, as in text, medical images or evidence."),
        ],
        check: [
          {
            q: L("一个像素可能是 50，也可能是 150，机会各半。只看均方误差，该猜多少？", "A pixel is 50 or 150 with equal chance. If only mean squared error counts, what should you guess?"),
            options: ["50", "100", "150"],
            answer: 1,
            why: L("猜 100，误差总是 50² = 2500。猜 50 或 150，平均是 100² ÷ 2 = 5000。", "Guessing 100 always gives 50² = 2,500. Guessing 50 or 150 gives 100² ÷ 2 = 5,000 on average."),
          },
          {
            q: L("生成式解码的图，均方误差比模糊的图更大。这说明什么？", "A generative decoding has a larger mean squared error than the blurry one. What does that show?"),
            options: [L("训练失败了", "Training failed"), L("它追求的是像真的，不是误差最小", "It aims to look real, not for the smallest error"), L("文件更大", "The file is larger")],
            answer: 1,
            why: L("画出来的纹理和真实的位置对不上，误差自然更大，但人看着更自然。", "Drawn texture does not line up with the real one, so the error grows, but it looks more natural to people."),
          },
          {
            q: L("下面哪张图最适合用生成式压缩？", "Which picture suits generative compression best?"),
            options: [L("合同扫描件", "A scanned contract"), L("网页背景里的森林", "A forest in a web page background"), L("X 光片", "An X-ray")],
            answer: 1,
            why: L("没有人会核对每片树叶。合同和 X 光片里，一个画错的细节就可能造成后果。", "Nobody checks every leaf. In a contract or an X-ray, one wrong detail can have consequences."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-generative]");
      const out = toy.querySelector("[data-generative-out]");
      const slider = toy.querySelector("[data-amount]");
      let scene = "grass", seed = 1;
      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      const draw = () => {
        const { original, safe, drawn } = SCENES[scene], amount = Number(slider.value) / 100;
        const { image, words } = drawn(seed);
        const mixed = safe.map((v, i) => v + amount * (image[i] - v));
        slider.closest("label").querySelector("output").textContent = slider.value + "%";
        for (const b of toy.querySelectorAll("[data-scene]")) b.setAttribute("aria-pressed", String(b.dataset.scene === scene));
        for (const [name, picture] of Object.entries({ original, safe, drawn: mixed })) paint(toy.querySelector('[data-picture="' + name + '"]'), picture);
        const wrong = words ? words.join("").split("").filter((c, i) => c !== WORDS.join("")[i]).length : 0;
        out.innerHTML = '<div class="stat-row">' + stat(L("均方误差：平均图", "Mean squared error: average"), fmt(meanSquare(original, safe), 0)) +
          stat(L("均方误差：画上细节", "Mean squared error: drawn"), fmt(meanSquare(original, mixed), 0)) +
          stat(L("细节强度（原图 ", "Detail (original ") + fmt(detail(original), 0) + L("）", ")"), fmt(detail(mixed), 0)) + "</div>" +
          '<p class="explain">' + (words && amount >= 0.5
            ? L("原来写的是 " + WORDS.join(" ") + "，这次画成了 " + words.join(" ") + "：8 个字母里错了 " + wrong + " 个。", "The original says " + WORDS.join(" ") + "; this drawing says " + words.join(" ") + ": " + wrong + " of 8 letters are wrong.")
            : amount === 0 ? L("没有画细节，两张解码图一样：误差最小，但是模糊。", "No detail is drawn, so both decodings are the same: smallest error, but blurry.")
            : L("细节越多，越像真的，离原图也越远。", "The more detail, the more real it looks and the further it is from the original.")) + "</p>";
      };
      toy.addEventListener("click", event => {
        const button = event.target.closest("button");
        if (button?.dataset.scene) scene = button.dataset.scene;
        else if (button?.matches("[data-again]")) seed += 1;
        else return;
        draw();
      });
      slider.addEventListener("input", draw);
      draw();
    },
  });
})();
