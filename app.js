"use strict";

const main = document.querySelector("main");
const timelineSections = new Set(["learn", "timeline", "labs", "references", "main"]);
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
    "从基础模块学习图像压缩：直觉、交互小例子和伪代码，再沿时间轴看它们出现在哪些编码器里。",
    "Learn image compression from its building blocks: intuition, interactive toy examples, and pseudocode, then see where each idea appears in the history of codecs."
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
    learn: localized("学习路径", "Learn"),
    glossary: localized("术语表", "Glossary"),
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
        <h1>${localized("从积木开始<br>理解图像压缩", "Image compression, from the building blocks up")}</h1>
        <p class="lead">${localized(
          "每个压缩器都由几块相同的积木搭成：预测或变换、量化、概率建模和熵编码。先建立直觉，再动手玩小例子，最后读懂伪代码。",
          "Every image codec is built from the same few blocks: prediction or transforms, quantization, probability modeling, and entropy coding. Build the intuition, play with a toy example, then read the pseudocode."
        )}</p>
        <div class="hero-actions"><a class="primary" href="#learn">${localized("开始学习", "Start learning")}</a>
          <a class="text-link" href="#timeline">${localized("浏览历史时间轴", "Browse the history")}</a></div>
      </div>
      <figure class="hero-figure">
        <figcaption class="hero-caption">
          <a href="#method/jpeg">${localized("试一下 DCT 量化", "Try DCT quantization")}</a><span>8 × 8</span>
        </figcaption>
        <div data-hero-lab></div>
      </figure>
    </section>
    <section class="shell learn-path" id="learn" aria-labelledby="learn-title">
      <h2 class="section-heading" id="learn-title">${localized("学习路径", "Learning path")}</h2>
      <p class="section-lead">${localized(
        "按顺序读最轻松：每个模块只依赖前面的模块。每页的结构相同——直觉、动手试试、它是怎么构建的、记住这些。",
        "Reading in order is easiest: each module only relies on earlier ones. Every page has the same shape: intuition, try it, how it is built, what to remember."
      )}</p>
      ${learnPathMarkup()}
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
      ${buildingBlocks(item.id)}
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
  const lesson = section === "learn" && moduleById(method);
  const glossaryPage = section === "glossary";
  const page = item ? item.id : lesson ? "learn/" + lesson.id : glossaryPage ? "glossary" : "home";
  const changed = page !== activePage;
  if (changed) {
    if (item) showChapter(item);
    else if (lesson) showModule(lesson);
    else if (glossaryPage) showGlossary();
    else showHome();
    activePage = page;
  }

  if (preservePosition) return;
  if (glossaryPage && method) {
    const target = document.getElementById("term-" + method);
    if (target) {
      main.querySelectorAll(".flash").forEach(element => element.classList.remove("flash"));
      target.scrollIntoView({ block: "center" });
      target.classList.add("flash");
      return;
    }
  }
  if (lesson || glossaryPage) {
    window.scrollTo(0, 0);
  } else if (item && anchor === "lab") {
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
