"use strict";

const main = document.querySelector("main");
const timelineSections = new Set(["timeline", "labs", "references", "main"]);
let activePage;
let filter = "all";

function methodLink(id) {
  return "#method/" + id;
}

function brand() {
  return localized("图像压缩图谱", "Image Compression Atlas");
}

function updateNavigation() {
  document.documentElement.lang = localized("zh-CN", "en");
  document.querySelector('meta[name="description"]').content = localized(
    "沿时间轴学习图像的无损与近无损压缩，在交互实验中观察 DCT、小波和残差。",
    "Explore lossless and near-lossless image compression through a timeline and interactive DCT, wavelet, and residual labs."
  );
  document.querySelector(".skip").textContent = localized("跳至正文", "Skip to content");
  const nav = document.querySelector(".top nav");
  nav.setAttribute("aria-label", localized("网站导航", "Site navigation"));
  document.querySelector(".language-switch").setAttribute("aria-label", localized("语言", "Language"));
  for (const button of nav.querySelectorAll("[data-lang]")) {
    button.setAttribute("aria-pressed", String(button.dataset.lang === language));
  }
  for (const element of document.querySelectorAll("[data-brand]")) {
    element.textContent = brand();
  }
  const labels = {
    timeline: localized("时间轴", "Timeline"),
    labs: localized("交互实验", "Labs"),
    references: localized("参考案例", "Examples"),
  };
  for (const link of document.querySelectorAll("[data-nav]")) {
    link.textContent = labels[link.dataset.nav];
  }
}

function listMarkup(items) {
  return '<ul class="link-list">' + items.map(item =>
    '<li><a href="' + item.url + '"' + (item.url.startsWith("https://") ? ' target="_blank" rel="noopener noreferrer"' : '') +
    '>' + item.title + '</a>' + (item.note ? '<p>' + item.note + '</p>' : '') + '</li>'
  ).join("") + '</ul>';
}

function referenceEntry(item, index) {
  return { title: item.publisher + " · " + item.title, url: item.url, note: localized(item.note, englishReferenceNotes[index]) };
}

function renderTimeline() {
  const visible = filter === "all" ? chapters : chapters.filter(item => item.track === filter);
  const tracks = activeTracks();
  main.querySelector("[data-count]").textContent = localized(
    visible.length + " 个里程碑",
    visible.length + " milestones"
  );
  main.querySelector(".entries").innerHTML = visible.map(chapterForLanguage).map(item => `
    <li class="entry" data-track="${item.track}">
      <time datetime="${item.year}">${item.year}</time>
      <span class="track" aria-hidden="true"><i class="dot"></i></span>
      <a href="${methodLink(item.id)}">
        <div><h3>${item.name}</h3><p>${item.lead}</p></div>
        <span class="chip">${tracks[item.track]}</span>
      </a>
    </li>`).join("");
}

function showHome() {
  document.title = brand();
  main.innerHTML = `
    <section class="shell hero">
      <div>
        <h1>${localized("图像压缩<br>是怎么演进的？", "How image compression evolved")}</h1>
        <p class="lead">${localized(
          "从 JPEG 到神经压缩，沿时间轴读原论文，动手看像素、系数和残差怎么变。",
          "From JPEG to neural codecs, follow the original papers and see how pixels, coefficients, and residuals change."
        )}</p>
        <div class="hero-actions"><a class="primary" href="#timeline">${localized("浏览时间轴", "Browse the timeline")}</a>
          <a class="text-link" href="#references">${localized("参考案例", "Explore examples")}</a></div>
      </div>
      <figure class="hero-figure">
        <figcaption class="hero-caption">
          <a href="#method/jpeg">${localized("试一下 DCT 量化", "Try DCT quantization")}</a><span>8 × 8</span>
        </figcaption>
        <div data-hero-lab></div>
      </figure>
    </section>
    <div class="band">
      <section class="shell timeline" id="timeline" aria-labelledby="timeline-title">
        <div class="timeline-head">
          <h2 class="section-heading" id="timeline-title">${localized("技术时间轴", "Timeline")}</h2>
          <p aria-live="polite" data-count></p>
        </div>
        <div class="filters" role="group" aria-label="${localized("按技术路线筛选", "Filter by technique")}">
          ${Object.entries({ all: localized("全部", "All"), ...activeTracks() }).map(([key, name]) =>
            '<button type="button" data-filter="' + key + '" aria-pressed="' + (key === filter) + '">' + name + '</button>'
          ).join("")}
        </div>
        <ol class="entries"></ol>
      </section>
    </div>
    <section class="shell resource" id="labs">
      <h2 class="section-heading">${localized("交互实验", "Interactive labs")}</h2>
      ${listMarkup(Object.entries(labs).map(([key, lab]) => {
        const { title, method, note } = labForLanguage(key, lab);
        return { title, url: methodLink(method) + "/lab", note };
      }))}
    </section>
    <section class="shell resource" id="references">
      <h2 class="section-heading">${localized("参考案例", "Examples from other sites")}</h2>
      ${listMarkup(references.map(referenceEntry))}
    </section>`;
  siteLab(main.querySelector("[data-hero-lab]"), "dct", true);
  renderTimeline();
  main.querySelector(".filters").addEventListener("click", event => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    filter = button.dataset.filter;
    for (const element of main.querySelectorAll("[data-filter]")) {
      element.setAttribute("aria-pressed", String(element === button));
    }
    renderTimeline();
  });
}

function showChapter(chapter) {
  const index = chapters.indexOf(chapter);
  const item = chapterForLanguage(chapter);
  const previous = chapterForLanguage(chapters[index - 1]);
  const next = chapterForLanguage(chapters[index + 1]);
  document.title = item.name + " · " + brand();
  const linkedExample = item.example === undefined ? [] : [referenceEntry(references[item.example], item.example)];
  const demo = item.lab ? labForLanguage(item.lab, labs[item.lab]) : null;
  const predictionLink = item.id === "jpeg" ? `
    <a class="text-link" href="#method/png/lab">${localized(
      "用邻居预测实验理解无损路径", "Try the prediction lab to explore the lossless path"
    )}</a>` : "";
  const pagination = (neighbor, label) => neighbor
    ? '<div><span>' + label + '</span><a class="text-link" href="' + methodLink(neighbor.id) + '">' + neighbor.name + '</a></div>'
    : '<div></div>';
  main.innerHTML = `
    <article class="chapter">
      <a class="text-link" href="#timeline">${localized("返回时间轴", "Back to timeline")}</a>
      <div class="chapter-meta" data-track="${item.track}">
        <time datetime="${item.year}">${item.year}</time><span class="chip">${activeTracks()[item.track]}</span>
      </div>
      <h1>${item.name}</h1>
      <p class="lead">${item.lead}</p>
      <section>
        <h2>${localized("为什么这样设计", "Why it works this way")}</h2>
        <p>${item.context}</p>
        <ol class="flow" aria-label="${localized("处理流程", "Processing steps")}">${item.steps.map(step => '<li>' + step + '</li>').join("")}</ol>
      </section>
      <section class="lab" id="chapter-lab">
        <h2>${demo ? demo.title : localized("交互示例", "Interactive example")}</h2>
        <div data-lab></div>
        ${predictionLink}
        ${linkedExample.length ? listMarkup(linkedExample) : ""}
      </section>
      <section>
        <h2>${localized("原论文与标准", "Original papers and standards")}</h2>
        ${listMarkup(item.papers.map(([title, url]) => ({ title, url })))}
      </section>
      <nav class="chapter-nav" aria-label="${localized("相邻里程碑", "Adjacent milestones")}">
        ${pagination(previous, localized("上一篇", "Previous"))}
        ${pagination(next, localized("下一篇", "Next"))}
      </nav>
    </article>`;
  if (demo) siteLab(main.querySelector("[data-lab]"), item.lab);
}

function route({ preservePosition = false } = {}) {
  const hash = location.hash.slice(1);
  const [section, method, anchor] = hash.split("/");
  const item = section === "method" && chapters.find(chapter => chapter.id === method);
  const page = item ? item.id : "home";
  const changed = page !== activePage;
  if (changed) {
    if (item) showChapter(item);
    else showHome();
    activePage = page;
  }

  if (preservePosition) return;
  if (item && anchor === "lab") {
    document.querySelector("#chapter-lab").scrollIntoView();
  } else if (item || !hash || !timelineSections.has(hash)) {
    window.scrollTo(0, 0);
  } else {
    document.getElementById(hash).scrollIntoView();
  }
  if (changed && document.activeElement !== document.body) main.focus({ preventScroll: true });
}

document.querySelector(".language-switch").addEventListener("click", event => {
  const button = event.target.closest("[data-lang]");
  if (!button || button.dataset.lang === language) return;

  const labValues = [...main.querySelectorAll("input, select")].map(control => control.value);
  setLanguagePreference(button.dataset.lang);
  updateNavigation();
  activePage = undefined;
  route({ preservePosition: true });
  main.querySelectorAll("input, select").forEach((control, index) => {
    if (labValues[index] === undefined) return;
    control.value = labValues[index];
    control.dispatchEvent(new Event("input"));
  });
});

window.addEventListener("hashchange", () => route());
updateNavigation();
route();
