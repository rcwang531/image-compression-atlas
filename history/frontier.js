"use strict";

/*
 * The research page (#frontier): recent and influential papers, grouped into directions.
 *
 * Each direction lists its core papers (milestones with their own page and a place on the map) and the
 * older milestones it grew from. "problems" are keys from history/overview.js. history/papers-*.js adds, per direction, how the line of work
 * developed, its core papers as milestones, and the related papers of each core paper:
 *   definePapers(key, { milestones: [{ id, year, track, zh, en, papers }], story: [zh, en], refs: [{ of, role, authors, year, title, venue, url, note: [zh, en] }] })
 *   of = core paper id; role = "before" (it builds on this), "beside" (similar, same time), "after" (newer)
 */
const frontierDirections = [
  {
    key: "machines", problems: ["discard", "unknown-task"], track: "compute", name: ["给机器看的压缩", "Compression for machines"],
    question: ["如果看图的是算法，压缩时该保留什么？", "If an algorithm is the one looking, what should compression keep?"],
    core: ["vcm-2020", "scalable-hm-2021", "invariant-2021", "coviar-2017", "feature-coding-2024"],
    roots: ["dc-image", "hyperprior", "latent-inference"],
  },
  {
    key: "apart", problems: ["similar", "which-operations"], track: "compute", name: ["分开编码，合起来用", "Coded apart, used together"],
    question: ["几份数据各自压缩、互相看不到，接收方怎样利用它们的相似？", "Several sources are compressed without seeing each other. How can the receiver use what they share?"],
    core: ["wyner-ziv", "where2comm-2022", "ldmic-2023", "ndpca-2023", "latent-ops-2025"],
    roots: ["korner-marton", "v2vnet", "latent-inference"],
  },
  {
    key: "science", problems: ["guarantee", "one-file", "error-to-answer"], track: "residual", name: ["科学数据的误差有界压缩", "Error-bounded scientific data"],
    question: ["怎样大幅压缩浮点数据，又保证每个值、甚至算出来的结果都够准？", "How can floating-point data shrink a lot while every value, or even every result, stays accurate enough?"],
    core: ["sz3-2021", "bitinfo-2021", "ipcomp-2025", "hsz-2026"],
    roots: ["szops", "hzccl", "pyblaz", "qoi-retrieval"],
  },
  {
    key: "enough", problems: ["how-much"], track: "compute", name: ["只读到够回答为止", "Read only enough to answer"],
    question: ["要多少数据，才足以确定一个答案？", "How much data is enough to be sure of an answer?"],
    core: ["threshold-algorithm", "selection-queries", "bitweaving-2013", "seacow-2022", "certify-topk-2026"],
    roots: ["bit-median", "sma", "median-uncertainty", "qoi-retrieval"],
  },
  {
    key: "earth", problems: ["weak-sender", "similar"], track: "sensor", name: ["遥感影像", "Satellite imagery"],
    question: ["卫星影像有许多波段、反复拍同一个地方、还常常有云，这些特点怎样利用？", "Satellites record many bands, revisit the same place and often see clouds. How can compression use that?"],
    core: ["onboard-cnn-2019", "earthplus-2024", "tessera-2025", "clear-weighted-2026"],
    roots: ["ccsds-123", "terracodec", "alphaearth", "geondc"],
  },
  {
    key: "codec", problems: ["speed", "one-file"], track: "learned", name: ["更快、可逐步解码的学习型编码器", "Faster, progressive learned codecs"],
    question: ["神经网络压得更小，怎样让它解码也快，还能先出粗略图？", "Neural networks compress better. How can they also decode fast, and show a rough picture first?"],
    core: ["checkerboard-2021", "dpict-2021", "fmt-2026", "perlic-2026"],
    roots: ["minnen-2018", "l3c", "elic-2022", "jpeg-ai"],
  },
];

const directionPapers = {};

function definePapers(key, { milestones, ...data }) {
  directionPapers[key] = data;
  for (const { zh, en, id, year, track, papers } of milestones) {
    chapters.push(chapter(id, year, zh.name, track, zh.lead, zh.context, zh.steps, null, papers));
    englishChapters[id] = [en.name, en.lead, en.context, en.steps];
  }
}

const directionOf = id => frontierDirections.find(d => d.core.includes(id));
const paperRoles = [["before", ["它的基础", "What it builds on"]], ["beside", ["同类做法", "Similar work"]], ["after", ["后续与前沿", "Later and newest"]]];

const paperItem = ref => '<li><a href="' + ref.url + '" target="_blank" rel="noopener noreferrer">' + esc(ref.title) + "</a><small>" +
  esc(ref.authors) + " · " + esc(ref.venue) + (String(ref.venue).includes(ref.year) ? "" : " · " + ref.year) + "</small><p>" + pick(ref.note) + "</p></li>";

// The related papers of one core paper, split into what came before, beside and after it.
function relatedPapersMarkup(id, heading = "h3") {
  const refs = directionPapers[directionOf(id)?.key]?.refs.filter(r => r.of === id) ?? [];
  return paperRoles.map(([role, name]) => {
    const list = refs.filter(r => r.role === role).sort((a, b) => a.year - b.year);
    return list.length ? "<" + heading + ">" + pick(name) + "</" + heading + '><ul class="paper-list">' + list.map(paperItem).join("") + "</ul>" : "";
  }).join("");
}

function showFrontier() {
  document.title = L("研究前沿", "Research") + " · " + brand();
  const count = frontierDirections.reduce((n, d) => n + d.core.length, 0);
  const total = new Set(Object.values(directionPapers).flatMap(d => d.refs.map(r => r.url))).size;
  const direction = (d, n) => {
    const papers = directionPapers[d.key], core = [...d.core].sort((a, b) => chapterById(a).year - chapterById(b).year);
    return `<section class="direction" id="direction-${d.key}" data-track="${d.track}">
      <h2><span class="path-num">${n + 1}</span>${pick(d.name)}</h2>
      <p class="direction-question">${pick(d.question)}</p>
      <p>${papers ? pick(papers.story) : ""}</p>
      <ol class="core-papers">${core.map(id => `<li data-track="${chapterById(id).track}"><a href="${methodLink(id)}"><time>${chapterById(id).year}</time><b>${named(id).name}</b></a><p>${hookOf(id)}</p></li>`).join("")}</ol>
      ${directionProblemsMarkup(d)}
      <p class="direction-roots">${L("图谱里的相关里程碑：", "Related milestones in the atlas: ")}${d.roots.map(id => '<a class="text-link" href="' + methodLink(id) + '">' + named(id).name + "</a>").join(L("、", ", "))}</p>
      <details><summary>${L(`相关文献（${papers?.refs.length ?? 0} 篇）`, `Related papers (${papers?.refs.length ?? 0})`)}</summary>
        ${core.map(id => "<h3>" + L("围绕", "Around ") + '<a href="' + methodLink(id) + '">' + named(id).name + "</a></h3>" + relatedPapersMarkup(id, "h4")).join("")}
      </details>
    </section>`;
  };
  main.innerHTML = `<article class="chapter frontier-page">
    <h1>${L("研究前沿", "Research directions")}</h1>
    <p class="lead">${L(
      `${count} 篇重要论文，分成 ${frontierDirections.length} 个方向。每篇有一页讲解，也标在历史图谱上。`,
      `${count} important papers in ${frontierDirections.length} directions. Each has a page that explains it and a place on the history map.`)}</p>
    <p>${L(
      `核心论文的讲解根据论文全文写成。另外 ${total} 篇相关文献只列出处和一句话介绍，依据主要是摘要。标着“预印本”的还没有经过同行评审，结论可能会改。`,
      `The pages on core papers were written from the full texts. A further ${total} related papers are listed with their source and one sentence, based mainly on their abstracts. Papers marked as preprints have not been peer reviewed, so their findings may change.`)}</p>
    <nav class="direction-nav" aria-label="${L("研究方向", "Directions")}">${frontierDirections.map((d, n) => `<a href="#frontier/${d.key}" data-track="${d.track}"><span class="path-num">${n + 1}</span>${pick(d.name)}</a>`).join("")}</nav>
    ${frontierDirections.map(direction).join("")}
  </article>`;
}
