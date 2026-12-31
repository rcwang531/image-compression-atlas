"use strict";

const main = document.querySelector("main");
const timelineSections = new Set(["problems", "learn", "timeline", "labs", "references", "main"]);
let activePage;

// A method that has both a lesson and a milestone has one page: the lesson, whose History
// section holds the milestone. Other milestones keep their own page.
function mergedLesson(id) {
  return chapters.some(chapter => chapter.id === id) && moduleById(id) ? id : null;
}

function methodLink(id) {
  return mergedLesson(id) ? "#learn/" + id + "/history" : "#method/" + id;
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
    overview: localized("全貌", "Big picture"),
    learn: localized("学习路径", "Learn"),
    frontier: localized("研究前沿", "Research"),
    glossary: localized("术语表", "Glossary"),
    timeline: localized("历史图谱", "History"),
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
          <a class="text-link" href="#overview">${localized("先看全貌", "See the big picture")}</a>
          <a class="text-link" href="#timeline">${localized("浏览历史图谱", "Browse the history map")}</a></div>
      </div>
      <figure class="hero-figure">
        <figcaption class="hero-caption">
          <a href="#learn/dct/try">${localized("试一下 DCT 量化", "Try DCT quantization")}</a><span>8 × 8</span>
        </figcaption>
        <div data-hero-lab></div>
      </figure>
    </section>
    <section class="shell learn-path" id="problems" aria-labelledby="problems-title">
      <h2 class="section-heading" id="problems-title">${localized("先看难题", "Start from the problems")}</h2>
      <p class="section-lead">${localized(
        "整个网站按专家整理领域的方式组织：从难题出发，用洞见回答，用里程碑作依据。下面是三个领域的 " + overviewProblems.length + " 个难题。",
        "This site is organized the way experts organize a field: start from problems, answer them with insights, and support those with milestones. Here are the " + overviewProblems.length + " problems in three fields.")}</p>
      ${homeProblemsMarkup()}
      <p class="ov-routes">${localized(
        '<a class="text-link" href="#overview">全貌</a>讲难题与洞见的关系，<a class="text-link" href="#learn">学习路径</a>教洞见，<a class="text-link" href="#timeline">历史图谱</a>是依据，<a class="text-link" href="#frontier">研究前沿</a>讲仍然难的部分。',
        'The <a class="text-link" href="#overview">big picture</a> connects problems and insights, the <a class="text-link" href="#learn">learning path</a> teaches the insights, the <a class="text-link" href="#timeline">history map</a> is the evidence, and <a class="text-link" href="#frontier">research</a> covers what is still hard.')}</p>
    </section>
    <section class="shell learn-path" id="learn" aria-labelledby="learn-title">
      <h2 class="section-heading" id="learn-title">${localized("学习路径", "Learning path")}</h2>
      <p class="section-lead">${localized(
        "按顺序读最轻松：每个模块只依赖前面的模块。每页的结构相同：先是一分钟读完的概括，然后是直觉、动手试试、它是怎么构建的、可以运行的 Python 代码、记住这些。",
        "Reading in order is easiest: each module only relies on earlier ones. Every page has the same shape: a one-minute TL;DR, then intuition, try it, how it is built, runnable Python code, what to remember."
      )}</p>
      ${learnPathMarkup()}
    </section>
    <div class="band">
      <section class="shell timeline" id="timeline" aria-labelledby="timeline-title">
        ${historySectionMarkup()}
      </section>
    </div>
    <section class="shell resource" id="labs">
      <h2 class="section-heading">${localized("交互实验", "Interactive labs")}</h2>
      ${listMarkup(Object.entries(labs).map(([key, lab]) => {
        const { title, method, note } = labForLanguage(key, lab);
        return { title, url: mergedLesson(method) ? "#learn/" + method + "/try" : methodLink(method) + "/lab", note };
      }))}
    </section>
    <section class="shell resource" id="references">
      <h2 class="section-heading">${localized("参考案例", "Examples from other sites")}</h2>
      ${listMarkup(references.map(referenceEntry))}
    </section>`;
  siteLab(main.querySelector("[data-hero-lab]"), "dct", true);
  mountHistory(main.querySelector("#timeline"));
}

function route({ preservePosition = false } = {}) {
  const hash = location.hash.slice(1);
  const [section, method, anchor] = hash.split("/");
  // Old milestone links for a merged method go to its lesson ("…/lab" to its Try it section).
  if (section === "method" && mergedLesson(method)) {
    location.replace("#learn/" + method + "/" + (anchor === "lab" ? "try" : anchor === "code" ? "code" : "history"));
    return;
  }
  const item = section === "method" && chapters.find(chapter => chapter.id === method);
  const lesson = section === "learn" && moduleById(method);
  const glossaryPage = section === "glossary", frontierPage = section === "frontier", overviewPage = section === "overview";
  const page = item ? item.id : lesson ? "learn/" + lesson.id : glossaryPage ? "glossary" : frontierPage ? "frontier" : overviewPage ? "overview" : "home";
  const changed = page !== activePage;
  if (changed) {
    if (item) showEntry(item);
    else if (lesson) showModule(lesson);
    else if (glossaryPage) showGlossary();
    else if (frontierPage) showFrontier();
    else if (overviewPage) showOverview();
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
  if (overviewPage && document.getElementById("overview-" + method)) {
    const target = document.getElementById("overview-" + method);
    target.scrollIntoView();
    target.focus({ preventScroll: true });
    return;
  }
  if (frontierPage && document.getElementById("direction-" + method)) {
    document.getElementById("direction-" + method).scrollIntoView();
  } else if (lesson && anchor && document.getElementById("lesson-" + anchor)) {
    document.getElementById("lesson-" + anchor).scrollIntoView();
  } else if (lesson || glossaryPage || frontierPage || overviewPage) {
    window.scrollTo(0, 0);
  } else if (item && anchor && document.getElementById("chapter-" + anchor)) {
    document.getElementById("chapter-" + anchor).scrollIntoView();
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

  // Keep what the reader set in the page's controls across the redraw. Only controls
  // that differ from the freshly drawn page are restored; hidden inputs (which pages
  // use to receive "Do it for me" presets) are skipped.
  const controls = () => [...main.querySelectorAll("input, select")];
  const isToggle = control => control.type === "checkbox" || control.type === "radio";
  const saved = controls().map(control => isToggle(control) ? control.checked : control.value);
  setLanguagePreference(button.dataset.lang);
  updateNavigation();
  activePage = undefined;
  route({ preservePosition: true });
  controls().forEach((control, index) => {
    if (saved[index] === undefined || control.type === "hidden") return;
    if (isToggle(control)) {
      if (control.checked === saved[index]) return;
      control.checked = saved[index];
      control.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      if (control.value === saved[index]) return;
      control.value = saved[index];
    }
    control.dispatchEvent(new Event("input", { bubbles: true }));
  });
});

window.addEventListener("hashchange", () => route());
updateNavigation();
route();
