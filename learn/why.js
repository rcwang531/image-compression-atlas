"use strict";

defineTerms({
  bit: {
    zh: ["比特 (bit)", "信息的最小单位，取 0 或 1。一个比特可以区分两种等可能的情况。"],
    en: ["Bit", "The smallest unit of information, a 0 or a 1. One bit distinguishes between two equally likely cases."],
  },
  pixel: {
    zh: ["像素", "图像网格中的一个小格子。彩色像素通常存三个 0–255 的数：红、绿、蓝（RGB）。"],
    en: ["Pixel", "One small square in an image's grid. A color pixel usually stores three numbers from 0 to 255: red, green, and blue (RGB)."],
  },
  byte: {
    zh: ["字节 (byte)", "8 个比特（bit），能表示 0–255 之间的一个整数。文件大小通常以字节计。"],
    en: ["Byte", "Eight bits, enough to store one whole number from 0 to 255. File sizes are counted in bytes."],
  },
  "storage-units": {
    zh: ["存储单位", "每级乘 1000：KB（千字节）→ MB（百万）→ GB（十亿）→ TB（万亿）→ PB → EB → ZB（10²¹ 字节）。本站用十进制单位。"],
    en: ["Storage units", "Each step is ×1000: KB (thousand bytes) → MB (million) → GB (billion) → TB (trillion) → PB → EB → ZB (10²¹ bytes). This site uses decimal units.", "storage units"],
  },
  bandwidth: {
    zh: ["带宽（码率）", "每秒能传多少比特，单位 bit/s。Mbit/s 是每秒一百万比特。注意是比特（b）不是字节（B）：1 字节 = 8 比特。"],
    en: ["Bandwidth (bit rate)", "How many bits per second a link carries, in bit/s. Mbit/s means a million bits per second. Note bits (b), not bytes (B): one byte is 8 bits.", "bandwidth"],
  },
});

(() => {
  const PHOTO = { w: 4000, h: 3000 };          // a 12-megapixel phone photo
  const UHD = { w: 3840, h: 2160, fps: 30 };   // a 4K video frame and frame rate
  const STREAM_4K = 15e6;                      // Netflix's recommended speed for 4K, bit/s

  const rawBytes = (w, h) => w * h * 3;        // 3 bytes per RGB pixel

  // Human-readable decimal size: 36000000 -> "36 MB".
  function size(bytes) {
    const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB", "ZB"];
    let i = 0;
    while (bytes >= 1000 && i < units.length - 1) { bytes /= 1000; i++; }
    return (bytes >= 100 ? String(Math.round(bytes)) : bytes.toFixed(1).replace(/\.0$/, "")) + " " + units[i];
  }
  const grouped = n => Math.round(n).toLocaleString(L("zh-CN", "en-US"));

  const kinds = {
    photo: { w: 4000, h: 3000, name: ["手机照片（12 百万像素，4000 × 3000）", "Phone photo (12 megapixels, 4000 × 3000)"] },
    big: { w: 8000, h: 6000, name: ["高像素照片（48 百万像素，8000 × 6000）", "High-res photo (48 megapixels, 8000 × 6000)"] },
    frame: { w: 3840, h: 2160, name: ["4K 视频的一帧（3840 × 2160）", "One 4K video frame (3840 × 2160)"] },
  };
  const counts = [1, 100, 1000, 10000, 100000];
  const ratios = [
    [1, ["不压缩（1:1）", "No compression (1:1)"]],
    [10, ["约 10:1（日常 JPEG 的量级）", "About 10:1 (everyday JPEG territory)"]],
    [400, ["约 400:1（4K 流媒体视频的量级）", "About 400:1 (4K streaming-video territory)"]],
  ];
  const PHONE = 128e9;

  // [zh, en] pairs for the evidence list. Each item: date, claim, source name, url.
  const evidence = [
    {
      head: ["1. 产生的数据远多于存得下的", "1. Far more data is created than is ever stored"],
      items: [
        { date: "2021-03", text: [
          "IDC 统计：2020 年全世界新产生或复制了 64.2 ZB 数据，但不到 2% 被保存到了 2021 年（很多数据本来就是临时的，例如看完即弃的流媒体视频）。当年全球已装机的存储容量只有 6.7 ZB。",
          "IDC: the world created or replicated 64.2 ZB of data in 2020, but less than 2% of it was kept into 2021 (much of it is temporary by nature, such as streamed video). The world's installed storage capacity that year was only 6.7 ZB."],
          src: "IDC press release", url: "https://www.businesswire.com/news/home/20210324005175/en" },
        { date: "2026-11", text: [
          "IDC 估计 2026 年全世界会产生超过 274 ZB 的数据，而全球已装机的存储容量只有约 13 ZB。",
          "IDC estimates that more than 274 ZB of data will be generated worldwide in 2026, while the world's installed storage capacity is only about 13 ZB."],
          src: "IDC blog", url: "https://www.idc.com/resource-center/blog/beyond-the-prompt-the-hidden-data-and-storage-implications-of-generative-ai/" },
      ],
    },
    {
      head: ["2. 用户能感觉到：免费空间收紧", "2. Users feel it: free storage shrinks"],
      items: [
        { date: "2020-11", text: [
          "Google Photos 宣布自 2021 年 6 月 1 日起取消“高质量”（即压缩后）照片的无限免费备份，新上传的照片计入 15 GB 免费空间。当时（2020 年）它存有超过 4 万亿张照片，每周新增 280 亿张照片和视频。",
          "Google Photos announced that from 1 June 2021 free unlimited backup of “High quality” (compressed) photos would end and new uploads would count toward the free 15 GB. At the time (2020) it held more than 4 trillion photos, with 28 billion new photos and videos arriving every week."],
          src: "Google blog", url: "https://blog.google/products/photos/storage-changes/" },
      ],
    },
    {
      head: ["3. 网络带宽：视频占了大头", "3. Bandwidth: video dominates"],
      items: [
        { date: "2026-11", text: [
          "Ericsson 移动报告预计：到 2026 年底，视频将占全球移动数据流量的约 77%，超过四分之三。",
          "Ericsson Mobility Report: video is expected to make up about 77% of all mobile data traffic by the end of 2026, more than three quarters."],
          src: "Ericsson Mobility Report", url: "https://www.ericsson.com/en/reports-and-papers/mobility-report/dataforecasts/mobile-traffic-update" },
        { date: L("查阅于 2026-12", "accessed 2026-12"), text: [
          "Netflix 建议看 4K 视频的网速为 15 Mbit/s 或更高。上面算过：未压缩的 4K 视频需要大约 6000 Mbit/s。",
          "Netflix recommends an internet speed of 15 Mbit/s or higher for 4K video. As computed above, uncompressed 4K video would need about 6,000 Mbit/s."],
          src: "Netflix Help Center", url: "https://help.netflix.com/en/node/306" },
      ],
    },
    {
      head: ["4. 2026 年：AI 推动的数据中心需求订满了硬盘", "4. 2026: data-center demand, driven by AI, books up the drives"],
      items: [
        { date: "2026-01", text: [
          "西部数据（Western Digital）CEO：在 2026 年 1 月的财报电话会（公司向投资者讲季度业绩的会议）上说，硬盘产能“2026 年基本已经卖完”；前五大客户中有三家签了长期合同，两家到 2027 年，一家到 2028 年。",
          "Western Digital's CEO: on the January 2026 earnings call (a company's quarterly results briefing for investors), the company was “pretty much sold out for calendar ’26”. Three of its top five customers have long-term agreements, two running through 2027 and one through 2028."],
          src: "Western Digital earnings call transcript", url: "https://www.fool.com/earnings/call-transcripts/2026/01/30/western-digital-wdc-q2-2026-earnings-transcript/" },
        { date: "2026-07", text: [
          "希捷（Seagate）CEO 在 2026 年 7 月 28 日的财报电话会上说：数据中心已占其硬盘出货容量的约 90%，大容量硬盘的绝大部分产能已经分配到 2028 年。",
          "Seagate's CEO on the 28 July 2026 earnings call: data centers now take about 90% of the storage capacity it ships, and most of its high-capacity data-center drive output is already allocated through 2028."],
          src: "Seagate earnings call transcript", url: "https://s24.q4cdn.com/101481333/files/doc_financials/2026/q4/STX-US-CORRECTED-TRANSCRIPT-Seagate-Technology-Holdings-PlcSTXUS-Q4-2026-Earnings-Call-28-ET-PM-27-07-2026-2026-07-27-0.pdf" },
        { date: "2026-03", text: [
          "TrendForce 在 2026 年 3 月预测：受 AI 服务器需求推动，闪存（固态硬盘 SSD 里的存储芯片）在 2026 年第一季度（1–3 月）的价格将比上一季度上涨 85–90%。",
          "TrendForce, March 2026: driven by AI-server demand, flash-memory prices (the chips inside SSDs, solid-state drives) would rise 85–90% in the first quarter of 2026 (January–March) over the previous quarter."],
          src: "TrendForce", url: "https://www.trendforce.com/presscenter/news/20260303-12943.html" },
        { date: "2026-11", text: [
          "TrendForce 又预计 2027 年闪存供过于求、合同价（大客户与厂商直接谈定的批发价）开始下跌。所以闪存紧缺可能是暂时的；但数据增长不会停，压缩的价值也不会消失。",
          "TrendForce then forecast oversupply and falling flash contract prices (what big buyers negotiate directly with manufacturers) in 2027. So the flash squeeze may be temporary; data growth, and the value of compression, are not."],
          src: "TrendForce", url: "https://www.trendforce.com/presscenter/news/20261119-13314.html" },
      ],
    },
    {
      head: ["5. 科学数据：一台望远镜一年数百 PB", "5. Science: one telescope, hundreds of PB a year"],
      items: [
        { date: L("查阅于 2026-12", "accessed 2026-12"), text: [
          "平方公里阵列射电望远镜（SKA）每年将归档超过 700 PB 的数据，并分发到各成员国的 SKA 区域数据中心，供科学家使用。",
          "The Square Kilometre Array radio telescope will archive more than 700 PB of data a year, distributed to SKA Regional Centres in its member countries for scientists to use."],
          src: "SKA Observatory", url: "https://www.skao.int/en/explore/big-data" },
      ],
    },
  ];

  registerModule({
    id: "why-compress",
    part: "intro",
    order: 1,
    track: "foundation",
    title: ["为什么要压缩？", "Why compress?"],
    summary: [
      "未压缩的图像和视频大得惊人，而数据增长得比硬盘和网络都快。先算几笔账，再看最近的新闻。",
      "Uncompressed images and video are startlingly large, and data grows faster than disks and networks. Do the arithmetic, then look at the recent news.",
    ],

    render() {
      const photo = rawBytes(PHOTO.w, PHOTO.h);
      const frame = rawBytes(UHD.w, UHD.h);
      const videoBits = frame * 8 * UHD.fps;
      return {
        idea: `
          <p>${L(
            `一张数字图像是由${term("pixel")}组成的网格。彩色像素存三个 0–255 的数（红、绿、蓝），每个数正好占一个${term("byte")}，所以每个像素 3 字节。`,
            `A digital image is a grid of ${term("pixel", "pixels")}. A color pixel stores three numbers from 0 to 255 (red, green, blue), and each number fits in exactly one ${term("byte")}, so every pixel costs 3 bytes.`)}</p>
          ${note("example", "<p>" + L(
            `一张 1200 万像素的手机照片是 4000 × 3000 = 12,000,000 个像素，乘 3 字节 = <b>${size(photo)}</b>（${term("storage-units", "存储单位")}见术语表）。一部 128 GB 的手机只能存约 ${grouped(Math.floor(PHONE / photo))} 张这样的原始照片。实际上手机存的是 JPEG（最常见的压缩照片格式），通常只有几 MB，能多存约十倍。`,
            `A 12-megapixel phone photo has 4000 × 3000 = 12,000,000 pixels; times 3 bytes that is <b>${size(photo)}</b> (see ${term("storage-units")} in the glossary). A 128 GB phone could hold only about ${grouped(Math.floor(PHONE / photo))} such raw photos. Phones actually save JPEGs (the most common compressed photo format), usually a few MB each, so they hold roughly ten times as many.`) + "</p>")}
          <p>${L(
            `视频更夸张。4K 视频每帧 3840 × 2160 个像素，即 ${size(frame)}；每秒 30 帧，就是每秒 ${size(frame * UHD.fps)}，相当于 ${grouped(videoBits / 1e6)} Mbit/s 的${term("bandwidth")}。一部两小时的电影不压缩要 ${size(frame * UHD.fps * 7200)}。而 Netflix 建议的 4K 网速只有 15 Mbit/s：视频必须被压到原来的约 1/${grouped(videoBits / STREAM_4K)}。`,
            `Video is worse. A 4K frame is 3840 × 2160 pixels, or ${size(frame)}; at 30 frames a second that is ${size(frame * UHD.fps)} every second, a ${term("bandwidth")} of ${grouped(videoBits / 1e6)} Mbit/s. A two-hour film would take ${size(frame * UHD.fps * 7200)} uncompressed. Netflix recommends only 15 Mbit/s for 4K, so the video has to shrink to about 1/${grouped(videoBits / STREAM_4K)} of its raw size.`)}</p>
          ${note("key", "<p>" + L(
            "压缩要解决的不是“硬盘满了”这么简单，而是一场赛跑：数据增长得比存储容量、网络带宽和预算都快。压缩 10 倍，就等于同样的硬盘多了 10 倍的空间，或者同一条网络在同样时间内能传 10 倍的图像。",
            "Compression is not about one full disk. It is a race: data grows faster than storage capacity, network bandwidth, and budgets. Compressing 10× is like having 10× the disk space, or sending 10× as many images through the same link in the same time.") + "</p>")}
          ${note("warn", "<p>" + L(
            "“世界的存储快满了”是常见的夸张说法。更准确的说法是：绝大多数数据产生后根本没被保存下来，而 2026 年硬盘产能被 AI 推动的数据中心需求订满、闪存大幅涨价。",
            "“The world's storage is almost full” is a common exaggeration. The accurate version: most data is never kept at all, and in 2026 hard-drive capacity was booked up by AI-driven data-center demand while flash prices soared.") + "</p>")}`,

        play: `
          <div class="toy" data-why-toy>
            ${guide({
              shows: L(
                "选一种图像、一个数量和一个压缩比，看总共要多大，一部 128 GB 手机能装多少。",
                "Pick a kind of image, how many, and a compression ratio, and see the total size and how many fit on a 128 GB phone."),
              tries: [
                {
                  do: L("数量选 10,000 张（压缩保持“不压缩”）。", "Set the count to 10,000 (leave compression at No compression)."),
                  set: { target: "[data-why-count]", value: "3" },
                  see: L("一万张原始手机照片要 360 GB，128 GB 的手机装不下。", "Ten thousand raw phone photos take 360 GB: they do not fit on a 128 GB phone."),
                },
                {
                  do: L("压缩改成约 10:1。", "Switch to about 10:1."),
                  set: { target: "[data-why-ratio]", value: "10" },
                  see: L("总量降到 36 GB，手机能装下约 35,500 张。", "The total drops to 36 GB, and the phone now holds about 35,500 photos."),
                },
                {
                  do: L("图像换成“4K 视频的一帧”。", "Change the image to One 4K video frame."),
                  set: { target: "[data-why-kind]", value: "frame" },
                  see: L("每帧原始 24.9 MB；一万帧在 30 帧/秒下只有约 6 分钟视频。", "Each raw frame is 24.9 MB, and 10,000 frames is only about 6 minutes of video at 30 frames a second."),
                },
                {
                  do: L("数量拖到 100,000。", "Drag the count to 100,000."),
                  set: { target: "[data-why-count]", value: "4" },
                  see: L("接着上一步（4K 帧、约 10:1）：不到一小时的 4K 视频仍要 249 GB；不压缩则是 2.5 TB。", "Continuing from the last step (4K frame, about 10:1): under an hour of 4K video still takes 249 GB, and 2.5 TB raw."),
                },
                {
                  do: L("压缩换成约 400:1。", "Switch to about 400:1."),
                  set: { target: "[data-why-ratio]", value: "400" },
                  see: L("降到约 6 GB：这才是流媒体视频实际的量级。", "It drops to about 6 GB: the scale streaming video actually works at."),
                },
              ],
              reassure: L("这里只是乘法：像素数 × 3 字节 × 数量 ÷ 压缩比。", "It's only multiplication: pixels × 3 bytes × count ÷ ratio."),
            })}
            <div class="toy-row">
              <label><span>${L("图像", "Image")}</span><select data-why-kind>
                ${Object.entries(kinds).map(([key, k]) => `<option value="${key}">${pick(k.name)}</option>`).join("")}
              </select></label>
              <label><span>${L("数量", "How many")} <output data-why-count-out></output></span>
                <input type="range" min="0" max="${counts.length - 1}" value="2" step="1" data-why-count></label>
              <label><span>${L("压缩", "Compression")}</span><select data-why-ratio>
                ${ratios.map(([r, name]) => `<option value="${r}">${pick(name)}</option>`).join("")}
              </select></label>
            </div>
            <div class="stat-row" data-why-stats aria-live="polite"></div>
            <p class="toy-hint">${L(
              "压缩比是近似量级：JPEG 的实际比值随画面和质量设置变化，约 10:1 是常见的高质量照片；视频还能利用相邻帧之间的相似性，所以压得更狠。",
              "The ratios are rough orders of magnitude. A JPEG's actual ratio depends on the picture and the quality setting; about 10:1 is typical for a good-quality photo. Video also exploits how similar neighboring frames are, so it compresses much harder.")}</p>
          </div>`,

        buildTitle: L("现实中的压力：数据和新闻", "The pressure in practice: numbers and news"),
        build: `
          <p>${L(
            "上面的乘法解释了单张图像为什么大。下面这些有出处的数据和新闻说明，为什么在整个世界的尺度上，压缩一直是必需的，而且在 2026 年变得更紧迫。",
            "The multiplication above explains why one image is big. The sourced numbers and news below show why, at the scale of the whole world, compression has always been necessary, and why it became more pressing in 2026.")}</p>
          ${evidence.map(group => `
            <h3>${pick(group.head)}</h3>
            <ul class="evidence">${group.items.map(item => `
              <li><time>${item.date}</time><span>${pick(item.text)}
                <a class="text-link" href="${item.url}" target="_blank" rel="noopener">${esc(item.src)}</a></span></li>`).join("")}
            </ul>`).join("")}
          ${note("example", "<p>" + L(
            `把两条数据放在一起：如果 Google Photos 每周 280 亿次上传都是不压缩的 1200 万像素照片，每周就要 ${size(28e9 * photo)}，也就是十亿 GB。这只是一个服务一周的量。`,
            `Put two numbers together: if Google Photos' 28 billion weekly uploads were all uncompressed 12-megapixel photos, they would need ${size(28e9 * photo)} a week, a billion GB, for one service in one week.`) + "</p>")}
          <p>${L(
            "接下来的模块讲压缩器如何做到这一点：先看几乎所有压缩器共用的流水线。",
            "The next modules explain how compressors pull this off, starting with the pipeline that nearly all of them share.")}</p>`,

        remember: [
          L("一个 RGB 像素 3 字节；1200 万像素的照片不压缩是 36 MB。", "An RGB pixel is 3 bytes; a 12-megapixel photo is 36 MB uncompressed."),
          L("4K 视频不压缩约 6000 Mbit/s，Netflix 建议的 4K 网速是 15 Mbit/s：差约 400 倍。", "Uncompressed 4K video is about 6,000 Mbit/s; Netflix recommends 15 Mbit/s for 4K, a gap of roughly 400×."),
          L("产生的数据远多于被保存的：2020 年的新数据只有不到 2% 留到了 2021 年。", "Far more data is created than kept: less than 2% of the data created in 2020 was still stored in 2021."),
          L("2026 年，AI 推动的数据中心需求订满了硬盘产能，闪存价格大涨。", "In 2026, AI-driven data-center demand booked up hard-drive capacity and sent flash prices soaring."),
        ],
        check: [
          {
            q: L("一张 2000 × 1000 的彩色（RGB）图像，不压缩有多大？", "How big is an uncompressed 2000 × 1000 color (RGB) image?"),
            options: [L("2 MB", "2 MB"), L("6 MB", "6 MB"), L("48 MB", "48 MB")],
            answer: 1,
            why: L("2,000,000 个像素 × 3 字节 = 6,000,000 字节 = 6 MB。", "2,000,000 pixels × 3 bytes = 6,000,000 bytes = 6 MB."),
            hint: L("每个像素存红、绿、蓝三个数，每个数 1 字节。", "Each pixel stores red, green and blue, one byte each."),
          },
          {
            q: L("下面哪句话最准确？", "Which statement is most accurate?"),
            options: [
              L("世界上的硬盘已经存满了，所以需要压缩", "The world's disks are full, so we need compression"),
              L("数据增长得比存储和带宽快，压缩让同样的硬盘和网络装下、传送更多", "Data grows faster than storage and bandwidth; compression lets the same disks and links hold and carry more"),
              L("2026 年以后存储会变得免费，压缩就不重要了", "After 2026 storage will be free, so compression won't matter"),
            ],
            answer: 1,
            why: L("大多数数据根本没被保存；存储和带宽始终有成本，压缩直接把这份成本除以压缩比。", "Most data is never kept, and storage and bandwidth always cost something; compression divides that cost by the ratio."),
          },
        ],
      };
    },

    mount(root) {
      const toy = root.querySelector("[data-why-toy]");
      const kind = toy.querySelector("[data-why-kind]");
      const count = toy.querySelector("[data-why-count]");
      const ratio = toy.querySelector("[data-why-ratio]");
      const draw = () => {
        const k = kinds[kind.value];
        const n = counts[Number(count.value)];
        const r = Number(ratio.value);
        const one = rawBytes(k.w, k.h);
        const total = one * n / r;
        const frame = kind.value === "frame";
        toy.querySelector("[data-why-count-out]").textContent = grouped(n);
        const stat = (label, value) => `<div class="stat"><span>${label}</span><b>${value}</b></div>`;
        toy.querySelector("[data-why-stats]").innerHTML =
          stat(frame ? L("每帧原始大小", "One frame, raw") : L("每张原始大小", "One photo, raw"), size(one)) +
          stat(frame ? L("每帧压缩后", "One frame, compressed") : L("每张压缩后", "One photo, compressed"), size(one / r)) +
          stat(r === 1 ? L("总计", "Total") : L("总计（压缩后）", "Total (compressed)"), size(total)) +
          stat(L("128 GB 手机能装", "Fits on a 128 GB phone"), grouped(Math.floor(PHONE / (one / r))) + (kind.value === "frame" ? L(" 帧", " frames") : L(" 张", " photos"))) +
          (kind.value === "frame" ? stat(L("相当于视频时长（30 帧/秒）", "As video at 30 frames/s"), (n < 1800 ? fmt(n / 30, n < 30 ? 2 : 1) + L(" 秒", " s") : Math.round(n / 30 / 60) + L(" 分钟", " min"))) : "");
      };
      [kind, count, ratio].forEach(el => el.addEventListener("input", draw));
      [kind, ratio].forEach(el => el.addEventListener("change", draw));
      draw();
    },
  });
})();
