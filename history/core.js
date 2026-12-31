"use strict";

/*
 * History framework: the area tree (taxonomy) and rich milestone entries.
 *
 * The milestones themselves (id, year, name, track, lab, papers) live in content.js.
 * history/entries-*.js add the explanatory content with defineEntry(id, {...}).
 * history/views.js draws the family tree over time and entry pages.
 */

// Areas -> branches. Every milestone sits on exactly one branch (entry.branch = "area.branch").
const historyAreas = [
  {
    key: "entropy", track: "entropy",
    name: ["熵编码", "Entropy coding"],
    gist: ["把概率变成比特：常见的符号花得少，罕见的花得多。", "Turning probabilities into bits: common symbols cost little, rare ones cost more."],
    modules: ["entropy", "huffman", "arithmetic", "ans", "lz77"],
    branches: [
      { key: "theory", name: ["理论极限", "The limit"], gist: ["最少要花多少比特？", "How few bits are possible at all?"] },
      { key: "symbol", name: ["逐符号码", "Symbol-by-symbol codes"], gist: ["每个符号一个整数比特长的码字。", "Each symbol gets its own whole-bit codeword."] },
      { key: "stream", name: ["整串编码", "Whole-message coders"], gist: ["把整条消息编成一个数，比特可以是分数。", "Code the whole message as one number, so a symbol can cost a fraction of a bit."] },
      { key: "dictionary", name: ["字典与重复", "Dictionaries and repeats"], gist: ["重复出现的片段写成“回看第几个、复制多长”。", "Write repeated pieces as “go back this far, copy this many”."] },
    ],
  },
  {
    key: "prediction", track: "prediction",
    name: ["空间预测", "Prediction from neighbors"],
    gist: ["用已经解码的邻居猜当前像素，只传猜错的部分。", "Guess each pixel from neighbors already decoded, and send only the miss."],
    modules: ["prediction", "context"],
    branches: [
      { key: "bilevel", name: ["黑白图像", "Black-and-white images"], gist: ["只有黑白两色时，记录边界位置即可。", "With only two colors, record where the edges are."] },
      { key: "fixed", name: ["固定预测器", "Fixed predictors"], gist: ["每行或每图选一个简单的公式来猜。", "Pick one simple formula per row or image to guess with."] },
      { key: "adaptive", name: ["上下文自适应", "Context-adaptive coders"], gist: ["根据局部是平坦还是边缘，换用不同的预测和概率。", "Switch predictions and probabilities depending on whether the area is flat or an edge."] },
      { key: "formats", name: ["现代无损格式", "Modern lossless formats"], gist: ["把多种可逆工具组合进一个网页或通用格式。", "Combine several reversible tools into one web or general-purpose format."] },
    ],
  },
  {
    key: "transform", track: "transform",
    name: ["变换编码", "Transform coding"],
    gist: ["换一组“图样”来描述像素，让信息集中到少数数值上。", "Describe pixels with a different set of patterns, so the information gathers in a few numbers."],
    modules: ["dct", "quantization", "wavelet"],
    branches: [
      { key: "block", name: ["分块余弦变换", "Block cosine transforms"], gist: ["把图切成小块，每块写成余弦图样的加权和。", "Cut the image into small blocks and write each as a weighted sum of cosine patterns."] },
      { key: "wavelet", name: ["小波与多分辨率", "Wavelets and multiresolution"], gist: ["一层层拆成“粗略图 + 细节”，可以从模糊到清晰地传输。", "Split into a coarse picture plus details, level by level, so data can arrive blurry-to-sharp."] },
    ],
  },
  {
    key: "residual", track: "residual",
    name: ["误差可控编码", "Error-bounded coding"],
    gist: ["先传一个近似，再传修正，并保证每个像素的误差不超过上限。", "Send an approximation, then a correction, while guaranteeing a maximum error for every pixel."],
    modules: ["nearlossless", "quantization"],
    branches: [
      { key: "two-stage", name: ["底图 + 残差", "Base image plus residual"], gist: ["有损底图负责大致样子，残差负责把误差压到上限内。", "A lossy base handles the overall look; the residual brings every error within the bound."] },
      { key: "scientific", name: ["科学数据", "Scientific data"], gist: ["模拟和观测得到的浮点数组，按误差上限压缩。", "Floating-point arrays from simulations and observations, compressed within an error bound."] },
    ],
  },
  {
    key: "learned", track: "learned",
    name: ["学习型压缩", "Learned compression"],
    gist: ["让神经网络学习概率模型或变换，代替人工设计的规则。", "Let a neural network learn the probability model or the transform instead of hand-designed rules."],
    modules: ["learned"],
    branches: [
      { key: "autoregressive", name: ["逐像素预测", "Pixel-by-pixel models"], gist: ["按顺序预测每个像素的概率分布。", "Predict a probability distribution for each pixel in turn."] },
      { key: "multiscale", name: ["多尺度模型", "Multiscale models"], gist: ["先传粗略版本，再以它为条件预测细节，可以并行。", "Send a coarse version first, then predict details from it, in parallel."] },
      { key: "vae", name: ["潜变量模型的理论", "Latent-variable theory"], gist: ["用一个隐藏变量 z 解释图像的模型，以及它的训练目标换算成比特是什么意思。", "Models that explain an image through a hidden variable z, and what their training goal means in bits."] },
      { key: "lossy", name: ["学习型有损编码器", "Learned lossy codecs"], gist: ["把整条流水线换成训练出来的网络，直接优化“比特数 + 误差”，一直走到 JPEG AI。", "Replace the whole pipeline with trained networks that optimize bits plus error directly, all the way to JPEG AI."] },
      { key: "generative", name: ["生成式压缩", "Generative compression"], gist: ["码率很低时，让解码器“画”出看起来真实的细节。", "At very low bit rates, let the decoder draw realistic-looking detail."] },
      { key: "latent", name: ["潜变量的比特开销", "Paying for latent variables"], gist: ["潜变量也要传给接收方；bits-back 设法把为它付的比特要回来。", "Latent variables must reach the receiver too; bits-back gets most of the bits paid for them refunded."] },
      { key: "learned-transform", name: ["可学习的可逆变换", "Learned reversible transforms"], gist: ["学习一个能精确逆转的变换。", "Learn a transform that can be undone exactly."] },
      { key: "fitting", name: ["按图拟合与隐式神经表示", "Per-image fitting and INRs"], gist: ["为每张图现场训练一个小模型，把模型本身写进文件。", "Train a small model on each image and put the model itself in the file."] },
    ],
  },
  {
    key: "sensor", track: "sensor",
    name: ["雷达与激光雷达的原始数据", "Raw radar and lidar data"],
    gist: ["雷达回波和光子计时看起来像噪声，没法用邻居预测；省比特靠按块调整量化、在星上先算好再发，或者只发有信号的那一段。", "Echoes and photon timings look like noise, so prediction fails; save bits by fitting the quantizer to each block, or by sending only the result or the signal."],
    modules: ["quantization", "satellite"],
    branches: [
      { key: "sar", name: ["雷达回波的块量化", "Block quantization of radar echoes"], gist: ["每块回波按自己的强弱缩放后再量化，用 2–4 比特代替 8–12 比特。", "Scale each block of echoes to its own strength, then quantize: 2–4 bits instead of 8–12."] },
      { key: "onboard", name: ["星上先算再发", "On-board processing"], gist: ["在星上算出需要的量并求平均，只发结果。", "Compute the quantity needed on board, average it, and send only the result."] },
      { key: "lidar", name: ["激光雷达的星上选取", "On-board selection for lidar"], gist: ["星上先找到地面回波，只发它附近的样本或光子。", "Find the ground return on board and send only the samples or photons around it."] },
    ],
  },
  {
    key: "compute", track: "compute",
    name: ["压缩域计算", "Computing on compressed data"],
    gist: ["不把数据完整解压，直接在压缩后的数上计算：求均值、求中位数、只读需要的部分。", "Compute on the compressed numbers without fully decompressing them: means, medians, and reading only what is needed."],
    modules: ["fusion", "dct", "quantization", "nearlossless"],
    branches: [
      { key: "within", name: ["一张图内的均值", "Mean inside one image"], gist: ["得到一个数，或每个小块一个数。", "The result is one number, or one per block."] },
      { key: "together", name: ["均值图：一起压缩", "Mean image, coded together"], gist: ["编码器看得到所有图，把均值写成单独一层。", "The encoder sees every picture and stores the mean as its own layer."] },
      { key: "apart", name: ["均值图：各自压缩", "Mean image, coded apart"], gist: ["各自压好以后再相加，只解码一次。", "Pictures are compressed separately, added later, and decoded once."] },
      { key: "order", name: ["中位数与分位数", "Medians and quantiles"], gist: ["靠比较和计数，不靠相加。", "Compare and count instead of adding."] },
      { key: "enough", name: ["够准就停", "Stop when sure"], gist: ["先读粗略的值，只继续读还会影响答案的部分。", "Read rough values first, then only what can still change the answer."] },
      { key: "pick", name: ["选一份，不平均", "Pick, don't average"], gist: ["在几份数据里选最合适的一份，直接复制。", "Choose the most suitable of several and copy it."] },
      { key: "latent", name: ["在 latent 上计算", "Working on latents"], gist: ["网络直接读压缩后的特征，不还原图像。", "A network reads the compressed features without restoring the image."] },
      { key: "machine", name: ["给机器看的压缩", "Coding for machines"], gist: ["压缩的结果给算法用，只保留任务需要的信息。", "The result goes to an algorithm, so keep what its task needs."] },
      { key: "joint", name: ["分开编码，一起解码", "Coded apart, decoded together"], gist: ["编码器互相看不到，解码器利用几份数据之间的相似。", "The encoders never meet; the decoder uses what the sources share."] },
    ],
  },
];

/*
 * The map on the home page groups the same milestones by what they are for. Each dimension has its
 * own groups. A group is either an area above (`area`) or a list of milestones (`ids`); a milestone
 * listed by `ids` leaves its area's group on the map, but keeps its area, color and page.
 */
const historyDimensions = [
  {
    key: "image", name: ["图像压缩", "Image compression"],
    gist: ["压缩一张图片的通用方法：从熵编码和预测，到变换、误差控制和神经网络。", "General methods for compressing a picture: entropy coding, prediction, transforms, error bounds and neural networks."],
    groups: ["entropy", "prediction", "transform", "residual", "learned"].map(area => ({ area })),
  },
  {
    key: "remote", name: ["遥感数据压缩", "Remote-sensing data"],
    gist: ["卫星在星上压缩、在地面存档时用的方法，多数由图像压缩改造而来。", "Methods satellites use on board and archives use on the ground, mostly adapted from image compression."],
    groups: [
      { key: "remote-learned", track: "learned", name: ["学习型", "Learned"], gist: ["一个网络同时读入所有波段。", "One network reads every band at once."], ids: ["terracodec", "clear-weighted-2026"] },
      { key: "remote-transform", track: "transform", name: ["小波与余弦变换", "Wavelets and cosines"], gist: ["星上能实时运行的变换编码。", "Transform coding simple enough to run on board in real time."], ids: ["icer", "ccsds-122", "ccsds-122-1", "dove-jpeg", "earthplus-2024"] },
      { key: "remote-predict", track: "prediction", name: ["预测与差值", "Prediction and differences"], gist: ["猜下一个值，只发猜错的部分。", "Guess the next value and send only the miss."], ids: ["rice", "ccsds-123", "kodak-adpcm", "onboard-cnn-2019"] },
      { key: "remote-archive", track: "entropy", name: ["地面存档", "Ground archives"], gist: ["换一种排列方式，让老的压缩方法更好用。", "Rearrange the data so that older compressors work better."], ids: ["hdf5-shuffle", "cog"] },
      { area: "sensor" },
    ],
  },
  {
    key: "compute", name: ["压缩域计算", "Computing on compressed data"],
    gist: ["不把数据完整解压，直接在压缩后的数上计算。", "Compute on the compressed numbers without fully decompressing them."],
    groups: ["within", "together", "apart", "order", "enough", "pick", "latent", "machine", "joint"].map(branch => ({ area: "compute." + branch })),
  },
];

const historyEntries = {};
const historyPlacement = {};

function placeEntries(map) {
  for (const [id, [branch, parents]] of Object.entries(map)) historyPlacement[id] = { branch, parents };
}

/*
 * Placement (history/placement.js) says where each milestone sits and what it builds on:
 *   placeEntries({ id: ["area.branch", [parentId, ...]], ... })
 *
 * defineEntry(id, {
 *   parentNotes: { parentId: [zh, en] }, // what this milestone took from each parent
 *   short: [zh, en],                   // a label of at most ~18 characters for the time graph
 *   hook: [zh, en],                    // one plain line shown on the map
 *   tldr: [zh, en],                    // one-minute paragraph opening the page (history/tldr.js)
 *   problem: [zh, en],                 // what was missing or wrong before
 *   idea: [zh, en],                    // the key insight in plain words (may use term())
 *   figure: () => svg string,          // a small schematic (use figSvg)
 *   caption: [zh, en],
 *   how: [[zh, en], ...],              // 3–5 plain steps
 *   tradeoff: [zh, en],                // what it costs or cannot do
 *   legacy: [zh, en],                  // where the idea lives on
 *   modules: [ids],                    // learning-path modules to read
 * })
 * Values may be functions returning [zh, en] or strings when they call term().
 */
function defineEntry(id, entry) {
  historyEntries[id] = entry;
}

const resolve = value => typeof value === "function" ? value() : value;
const say = value => {
  const v = resolve(value);
  return Array.isArray(v) ? pick(v) : (v ?? "");
};

function areaOf(chapterId) {
  const branchPath = historyPlacement[chapterId]?.branch;
  if (!branchPath) return null;
  const [areaKey, branchKey] = branchPath.split(".");
  const area = historyAreas.find(a => a.key === areaKey);
  return area ? { area, branch: area.branches.find(b => b.key === branchKey) } : null;
}

function parentsOf(chapterId) {
  const notes = historyEntries[chapterId]?.parentNotes ?? {};
  return (historyPlacement[chapterId]?.parents ?? [])
    .filter(id => chapters.some(c => c.id === id))
    .map(id => ({ id, how: notes[id] }));
}

function childrenOf(chapterId) {
  return chapters.filter(c => parentsOf(c.id).some(p => p.id === chapterId))
    .map(c => ({ id: c.id, how: parentsOf(c.id).find(p => p.id === chapterId).how }));
}

// All ancestors / descendants (ids), for highlighting a lineage.
function lineageOf(chapterId) {
  const up = new Set(), down = new Set();
  const climb = id => parentsOf(id).forEach(p => { if (!up.has(p.id)) { up.add(p.id); climb(p.id); } });
  const descend = id => childrenOf(id).forEach(c => { if (!down.has(c.id)) { down.add(c.id); descend(c.id); } });
  climb(chapterId);
  descend(chapterId);
  return { up, down };
}

/* ---------- Figure helpers for entry schematics ---------- */

// figSvg(width, height, body, label): wraps a schematic with shared arrowhead markers.
// Useful classes (style.css): fig-box, fig-box-accent, fig-box-muted, fig-line, fig-arrow,
// fig-text, fig-small, fig-strong, fig-accent-text, fig-muted-text, fig-dash.
function figSvg(width, height, body, label = "") {
  return '<svg class="fig" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="' + esc(label) + '">' +
    '<defs><marker id="fig-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
    '<path d="M0 0 L10 5 L0 10 z" class="fig-head"/></marker></defs>' + body + "</svg>";
}

// Small builders so entry figures stay short and consistent.
const fig = {
  box: (x, y, w, h, text, cls = "") => '<rect class="fig-box ' + cls + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6"/>' +
    (text === undefined || text === "" ? "" : '<text class="fig-text' + (cls.includes("fig-box-dark") ? " fig-light-text" : "") + '" x="' + (x + w / 2) + '" y="' + (y + h / 2 + 4.5) + '" text-anchor="middle">' + text + "</text>"),
  text: (x, y, text, cls = "", anchor = "middle") => '<text class="fig-text ' + cls + '" x="' + x + '" y="' + y + '" text-anchor="' + anchor + '">' + text + "</text>",
  arrow: (x1, y1, x2, y2, cls = "") => '<line class="fig-arrow ' + cls + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" marker-end="url(#fig-head)"/>',
  line: (x1, y1, x2, y2, cls = "") => '<line class="fig-line ' + cls + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>',
  path: (d, cls = "") => '<path class="fig-line ' + cls + '" d="' + d + '"/>',
  curve: (x1, y1, x2, y2, cls = "") => '<path class="fig-arrow ' + cls + '" d="M' + x1 + " " + y1 + " C" + ((x1 + x2) / 2) + " " + y1 + " " + ((x1 + x2) / 2) + " " + y2 + " " + x2 + " " + y2 + '" marker-end="url(#fig-head)"/>',
  circle: (x, y, r, cls = "") => '<circle class="fig-box ' + cls + '" cx="' + x + '" cy="' + y + '" r="' + r + '"/>',
  // A grid of gray pixels: values 0–255, cell size s.
  pixels: (x, y, values, s = 14, cls = "") => values.map((row, j) => row.map((v, i) =>
    '<rect class="' + cls + '" x="' + (x + i * s) + '" y="' + (y + j * s) + '" width="' + s + '" height="' + s + '" fill="rgb(' + v + "," + v + "," + v + ')" stroke="#fcfdfb" stroke-width="1"/>').join("")).join(""),
};
