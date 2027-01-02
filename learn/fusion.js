"use strict";

defineTerms({
  composite: {
    zh: ["合成图", "用同一地点的许多张图做成的一张图，每个像素的值由各个日期共同决定，例如取中位数。常用来得到没有云的画面。"],
    en: ["Composite", "One picture made from many pictures of the same place, where each pixel's value is decided by all the dates together, for example as their median. Often used to get a view without clouds."],
  },
  "cloud-mask": {
    zh: ["云掩码", "和图像一样大的一张标记图，说明每个像素是地面，还是云或云影。"],
    en: ["Cloud mask", "A map the size of the image that marks each pixel as ground, or as cloud or cloud shadow."],
  },
  median: {
    zh: ["中位数", "把一组数从小到大排好，正中间的那个。少数特别大或特别小的数几乎不影响它。"],
    en: ["Median", "The middle value when numbers are sorted. A few very large or very small values hardly move it."],
  },
  medoid: {
    zh: ["代表观测（medoid）", "一组观测里，到其他所有观测的总距离最小的那一个。它是真实发生过的一次观测，不是算出来的混合值。", "medoid"],
    en: ["Medoid", "The member of a group whose total distance to all the others is smallest. It is an observation that really happened, not a computed mixture.", "medoid"],
  },
});

(() => {
  // Nine readings of one place, as 6-bit numbers. null is a cloudy date.
  const SCENES = {
    differ: { name: ["各个日期差别大", "Dates differ a lot"], values: [14, 25, null, 38, 60, 31, 8, 45, 22] },
    alike: { name: ["各个日期很接近", "Dates are alike"], values: [24, 25, null, 25, 60, 24, 8, 26, 25] },
  };
  const BITS = 6;

  // The bitwise median (see the milestone bit-median): settle one bit per round and drop the
  // candidates that disagree. left[i] is the round in which a value dropped out, or null.
  function bitMedian(values, rounds) {
    const left = values.map(() => null);
    let active = values.map((v, i) => i).filter(i => values[i] !== null);
    let k = Math.floor((active.length + 1) / 2); // the lower median when the count is even
    const bits = [];
    for (let r = 1; r <= rounds; r++) {
      const bit = i => values[i] >> (BITS - r) & 1;
      const zeros = active.filter(i => !bit(i)).length;
      const chosen = k <= zeros ? 0 : 1;
      if (chosen) k -= zeros;
      active.forEach(i => { if (bit(i) !== chosen) left[i] = r; });
      active = active.filter(i => bit(i) === chosen);
      bits.push({ chosen, zeros });
    }
    return { left, active, bits };
  }

  const link = (id, label) => '<a class="text-link" href="#method/' + id + '">' + label + "</a>";

  registerModule({
    id: "fusion",
    part: "cases",
    order: 2,
    track: "compute",
    title: ["把多张图合成一张", "Many pictures into one"],
    summary: [
      "同一地点的许多张图，怎样变成一张均值图、中位数图或代表图，以及文献里在压缩数据上做这件事的方法。",
      "How many pictures of one place become a mean, a median or a representative picture, and what the literature offers for doing it on compressed data.",
    ],
    tldr: [
      "同一块地有许多张卫星图，你往往只想要一张没有云的结果。融合就是把每个像素的许多值变成一个值。均值靠相加，所以能直接用压缩后的系数算，但漏掉的云会混进去。中位数靠比较，不怕少数坏值，却不能由各组的中位数合出来，要用计数或可合并的摘要。代表图在真实的观测里选一个，波段之间的关系不会被破坏。神经网络则可以在特征上合并，输出分类、检测或一小段特征。这一课把这些方法放在一起比较，每一种都链接到讲它的里程碑。",
      "You may have many satellite pictures of one field and want a single result without clouds. Fusion turns the many values of each pixel into one. A mean is made by adding, so it can be computed from compressed coefficients, but a missed cloud leaks into it. A median is made by comparing. It shrugs off a few bad values, but it cannot be built from the medians of groups; it takes counting, or summaries that can be merged. A representative picture chooses one real observation, so the relation between bands stays intact. Neural networks can merge at the level of features and output classes, detections or a short run of features. This lesson compares these methods side by side, and each one links to the milestone that explains it.",
    ],
    needs: ["quantization", "wavelet"],
    milestones: ["smith-rowe", "bit-median", "q-digest", "ddsketch", "range-quantile", "median-uncertainty", "sma", "qoi-retrieval", "wavelet-fusion", "medoid", "v2vnet", "alphaearth", "geondc"],

    render() {
      return {
        idea: `
          <p>${L(
            `一块农田一年有许多张图，有些有云。常见的做法是用${term("cloud-mask")}去掉云，再把每个像素的许多值合成一个，得到一张${term("composite")}。合的方法不同，结果的性质也不同。`,
            `A field has many pictures a year, some with clouds. The usual approach removes clouds with a ${term("cloud-mask")} and merges each pixel's many values into one, giving a ${term("composite")}. How they are merged decides what the result is like.`)}</p>
          <p>${L(
            `大致有三类：<b>相加</b>（均值）、<b>比较</b>（${term("median")}）和<b>挑选</b>（${term("medoid")}）。`,
            `There are roughly three kinds: <b>adding</b> (a mean), <b>comparing</b> (a ${term("median")}) and <b>choosing</b> (a ${term("medoid")}).`)}</p>
          ${table([L("想要的结果", "Result"), L("怎么得到", "How it is made"), L("特点", "What it is like")], [
            [L("均值", "Mean"), L("相加，再除以个数", "add, then divide by the count"), L("压低噪声，但漏掉的云会混进来", "lowers noise, but a missed cloud leaks in")],
            [L("中位数", "Median"), L("排序取中间", "sort and take the middle"), L("不怕少数坏值；各波段可能来自不同日期", "ignores a few bad values; bands may come from different dates")],
            [L("代表观测", "Medoid"), L("选离其他日期最近的一天", "choose the date closest to the others") + " (" + link("medoid", "medoid") + ")", L("一定是真实观测", "always a real observation")],
            [L("最大植被指数", "Highest vegetation index"), L("选最绿的一天", "choose the greenest date"), L("偏向一个极端", "leans to one extreme")],
            [L("季节曲线", "Seasonal curve"), L("给每个像素拟合一条曲线", "fit a curve to each pixel"), L("能估计任意日期", "gives an estimate for any date")],
            [L("网络融合", "Learned fusion"), L("网络学出怎样合并", "a network learns how to merge") + " (" + link("alphaearth", "AlphaEarth") + ")", L("灵活；需要训练，结果是估计", "flexible; needs training, and the result is an estimate")],
          ], { prose: true })}
          ${note("warn", L(
            "先去云，再相加。一片云会影响它周围的许多系数，不能事后再从系数的和里减掉。",
            "Remove clouds before adding. A cloud affects many coefficients around it and cannot be subtracted from their sum afterwards."))}`,

        play: `
          <p>${L(
            `下面用${link("bit-median", "按位求中位数")}的方法，找出一个地点 9 次读数的中位数。每个读数有 6 个比特。每一轮只看一位，数出候选里有几个 0，就能定出中位数的这一位；不同的候选退出。`,
            `Here the ${link("bit-median", "bitwise median")} finds the median of nine readings of one place. Each has 6 bits. A round looks at one bit: counting the zeros among the candidates settles that bit of the median, and candidates that disagree drop out.`)}</p>
          <div class="toy" data-fusion>
            ${guide({
              shows: L("不用排序，只靠数 0 和 1，六轮就能找到中位数。", "No sorting: counting zeros and ones finds the median in six rounds."),
              tries: [
                { do: L("把轮数从 0 慢慢拖到 6", "Drag the rounds slowly from 0 to 6"), set: { target: "[data-rounds]", value: "6" }, see: L("每一轮定下中位数的一位。和它不同的候选退出，但仍算在名次里。", "Each round fixes one bit of the median. Candidates that disagree drop out but still count in the ranking.") },
                { do: L("换成“各个日期很接近”", "Switch to “Dates are alike”"), set: { target: '[data-scene="alike"]', value: "click" }, see: L("前几位都一样，候选到最后几轮才分得开。", "The first bits are the same, so candidates separate only in the last rounds.") },
              ],
            })}
            <div class="toy-row">
              <div class="seg">${Object.entries(SCENES).map(([k, s]) => '<button type="button" data-scene="' + k + '">' + pick(s.name) + "</button>").join("")}</div>
              <label><span>${L("轮数", "Rounds")} <output></output></span><input type="range" min="0" max="${BITS}" value="2" data-rounds></label>
            </div>
            <div data-fusion-out aria-live="polite"></div>
          </div>`,

        buildTitle: L("它是怎么构建的：文献里的方法", "How it is built: methods from the literature"),
        build: `
          <h3>${L("均值：在系数上相加", "Mean: add the coefficients")}</h3>
          <p>${L(
            `DCT 和小波都是线性的，所以把各张图的系数相加再除以张数，逆变换一次，就得到均值图。${link("smith-rowe", "Smith 和 Rowe")} 在 JPEG 上用这个办法混合两张图，后来的 ${link("hzccl", "hZCCL")} 等方法不必完全解压，就能把压缩块相加。`,
            `The DCT and wavelets are linear, so adding the coefficients of all pictures, dividing by their number and inverting once gives the mean picture. ${link("smith-rowe", "Smith and Rowe")} blended two JPEG pictures this way, and later methods such as ${link("hzccl", "hZCCL")} add compressed blocks without fully decompressing them.`)}</p>
          ${pseudo([
            "function MEAN_PICTURE(pictures):",
            "  total ← 0",
            "  for each picture:",
            "    c ← entropy-decode its coefficients, times its step size",
            "    total ← total + c",
            "  return INVERSE_TRANSFORM(total / number of pictures)   // once",
          ], { title: L("在系数上求均值图", "A mean picture from coefficients") })}

          <h3>${L("中位数和分位数", "Medians and quantiles")}</h3>
          ${table([L("方法", "Method"), L("思路", "Idea"), L("限制", "Limit")], [
            [link("bit-median", L("按位求中位数", "Bitwise median")), L("从最高位起，每轮定一位", "settle one bit per round, from the top"), L("轮数等于位数", "as many rounds as bits")],
            [link("binmedian", "binmedian"), L("分箱计数，再放大中间一箱", "count in bins, then zoom into the middle one"), L("要看到每个数，而且要扫几遍", "looks at every number, in several passes")],
            [link("q-digest", "q-digest"), L("可以合并的计数摘要", "a summary of counts that can be merged"), L("名次有误差", "an error in rank")],
            [link("ddsketch", "DDSketch"), L("按比例变宽的箱子", "bins that widen in proportion"), L("数值有相对误差", "a relative error in value")],
            [link("range-quantile", L("区间分位数", "Range quantiles")), L("用小波树回答任意一段", "a wavelet tree answers for any stretch"), L("只能是连续的一段", "unbroken stretches only")],
            [link("median-uncertainty", L("不确定数据的中位数", "Median of uncertain data")), L("只查准会影响答案的数", "look up only numbers that can change the answer"), L("每个数要先有范围", "every number needs a range first")],
          ], { prose: true })}

          <h3>${L("按需要读取", "Reading what a query needs")}</h3>
          ${table([L("方法", "Method"), L("思路", "Idea")], [
            [link("sma", "SMA"), L("数据库里，每个小桶存最小值、最大值和总和，查询时跳过无关的桶", "in databases, keep each bucket's minimum, maximum and sum, and skip buckets that do not matter")],
            [link("qoi-retrieval", "QoI"), L("科学数据分层存放，读到结果的误差够小就停", "store scientific data in layers and stop once the result's error is small enough")],
          ], { prose: true })}

          <h3>${L("选一份，或在特征上合并", "Choose one, or merge features")}</h3>
          ${table([L("方法", "Method"), L("合并什么", "What is merged"), L("输出", "Output")], [
            [link("wavelet-fusion", L("小波融合", "Wavelet fusion")), L("每处选细节更强的系数", "the stronger detail at each place"), L("一张处处清楚的图", "a picture sharp everywhere")],
            [link("dct-background", L("压缩域背景提取", "Compressed-domain background")), L("按块均值选一帧，复制整块系数", "choose a frame by block mean and copy its coefficients"), L("视频的背景", "a video's background")],
            [link("v2vnet", "V2VNet"), L("各车的特征，解码后取平均", "features from several cars, decoded and averaged"), L("检测和预测", "detections and predictions")],
            [link("alphaearth", "AlphaEarth"), L("一段时间的观测，用注意力加权", "observations over a period, weighted by attention"), L("64 字节的特征", "64 bytes of features")],
            [link("geondc", "GeoNDC"), L("所有日期一起训练成一个网络", "all dates, trained into one network"), L("任意位置和时间的估计值", "an estimate for any place and time")],
          ], { prose: true })}`,

        remember: [
          L("均值靠相加，中位数靠比较，代表图靠挑选，三者的性质不同。", "A mean adds, a median compares, a representative picture chooses, and each behaves differently."),
          L("线性变换让均值可以直接在系数上算；中位数不行。", "Linear transforms let a mean be computed on coefficients; a median cannot be."),
          L("中位数不能由各组的中位数合出来，但计数和摘要可以合并。", "Medians of groups do not combine into the overall median, but counts and summaries can be merged."),
        ],
        check: [
          {
            q: L("为什么中位数不能像均值那样，把压缩后的系数相加得到？", "Why can't a median be made by adding compressed coefficients, as a mean can?"),
            options: [L("因为中位数看的是大小顺序，相加会丢掉顺序", "A median depends on order, and adding loses the order"), L("因为系数是负数", "Because coefficients are negative"), L("因为中位数总是比均值大", "Because a median is always larger than a mean")],
            answer: 0,
            why: L("一个和里看不出谁大谁小。中位数要靠比较或计数。", "A sum does not show which value was larger. A median needs comparing or counting."),
          },
          {
            q: L("掩码漏掉了一片云。哪种结果受影响最大？", "The mask missed one cloud. Which result suffers most?"),
            options: [L("均值", "The mean"), L("中位数", "The median"), L("代表观测", "The medoid")],
            answer: 0,
            why: L("均值把每个值都算进去。中位数和代表观测不受少数很远的值影响。", "A mean includes every value. A median and a medoid ignore a few that lie far away."),
          },
          {
            q: L("两组数的中位数分别是 3 和 9。合起来的中位数是多少？", "Two groups have medians 3 and 9. What is the median of all of them together?"),
            options: ["6", L("只凭这两个数无法确定", "These two numbers are not enough to tell"), "9"],
            answer: 1,
            why: L("还要知道每组有多少个数、怎样分布。可以合并的是计数。", "You also need to know how many numbers each group has and how they are spread. Counts are what can be merged."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-fusion]");
      const out = toy.querySelector("[data-fusion-out]");
      const slider = toy.querySelector("[data-rounds]");
      let scene = "differ";
      const stat = (label, value) => '<div class="stat"><span>' + label + "</span><b>" + value + "</b></div>";
      const draw = () => {
        const rounds = Number(slider.value), values = SCENES[scene].values;
        slider.closest("label").querySelector("output").textContent = rounds + " / " + BITS;
        for (const button of toy.querySelectorAll(".seg button")) button.setAttribute("aria-pressed", String(button.dataset.scene === scene));
        const { left, active, bits } = bitMedian(values, rounds);
        const rows = values.map((v, d) => {
          const shown = v === null ? "—" : [...v.toString(2).padStart(BITS, "0")].map((b, i) =>
            '<i class="' + (i < (left[d] ?? rounds) ? "on" : "") + '">' + b + "</i>").join("");
          const why = v === null ? L("有云，不参加", "cloudy, left out") : left[d] ? L("第 " + left[d] + " 轮退出", "out in round " + left[d]) : L("还是候选", "still a candidate");
          return '<div class="fusion-row' + (v === null || left[d] ? " off" : "") + '"><span>' + L("第 " + (d + 1) + " 天", "Day " + (d + 1)) + '</span><span class="fusion-bits">' + shown + "</span><span>" + why + "</span></div>";
        }).join("");
        const found = bits.map(b => b.chosen).join("").padEnd(BITS, "?"), last = bits[bits.length - 1];
        out.innerHTML = '<div class="fusion-rows">' + rows + "</div>" +
          '<div class="stat-row">' + stat(L("中位数的比特", "Bits of the median"), found) + stat(L("剩下的候选", "Candidates left"), active.length) +
          stat(L("中位数", "Median"), rounds === BITS ? parseInt(found, 2) : "?") + "</div>" +
          '<p class="explain">' + (last
            ? L("第 " + rounds + " 轮：候选里有 " + last.zeros + " 个 0，要找的名次" + (last.chosen ? "不在其中，所以这一位是 1。" : "在其中，所以这一位是 0。"),
                "Round " + rounds + ": " + last.zeros + " candidates have a 0, and the rank we want is " + (last.chosen ? "not among them, so this bit is 1." : "among them, so this bit is 0."))
            : L("还没开始。清楚的读数有 8 个，这里取第 4 小的作为中位数。", "Not started. There are 8 clear readings; the 4th smallest is used as the median.")) + "</p>";
      };
      toy.addEventListener("click", event => {
        const button = event.target.closest(".seg button");
        if (!button) return;
        scene = button.dataset.scene;
        draw();
      });
      slider.addEventListener("input", draw);
      draw();
    },
  });
})();
