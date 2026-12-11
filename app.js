"use strict";

const main = document.querySelector("main");
const timelineSections = new Set(["timeline", "labs", "references", "main"]);
let activePage;
let filter = "all";

function methodLink(id) {
  return "#method/" + id;
}

function listMarkup(items) {
  return '<ul class="link-list">' + items.map(item =>
    '<li><a href="' + item.url + '"' + (item.url.startsWith("https://") ? ' target="_blank" rel="noopener noreferrer"' : '') +
    '>' + item.title + '</a>' + (item.note ? '<p>' + item.note + '</p>' : '') + '</li>'
  ).join("") + '</ul>';
}

function referenceEntry(item) {
  return { title: item.publisher + " · " + item.title, url: item.url, note: item.note };
}

function renderTimeline() {
  const visible = filter === "all" ? chapters : chapters.filter(item => item.track === filter);
  main.querySelector("[data-count]").textContent = visible.length + " 个里程碑";
  main.querySelector(".entries").innerHTML = visible.map(item => `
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
  document.title = "图像压缩图谱";
  main.innerHTML = `
    <section class="shell hero">
      <div>
        <h1>图像压缩<br>是怎么演进的？</h1>
        <p class="lead">从 JPEG 到神经压缩，沿时间轴读原论文，动手看像素、系数和残差怎么变。</p>
        <div class="hero-actions"><a class="primary" href="#timeline">浏览时间轴</a>
          <a class="text-link" href="#references">参考案例</a></div>
      </div>
      <figure class="hero-figure">
        <figcaption class="hero-caption">
          <a href="#method/jpeg">试一下 DCT 量化</a><span>8 × 8</span>
        </figcaption>
        <div data-hero-lab></div>
      </figure>
    </section>
    <div class="band">
      <section class="shell timeline" id="timeline" aria-labelledby="timeline-title">
        <div class="timeline-head">
          <h2 class="section-heading" id="timeline-title">技术时间轴</h2>
          <p aria-live="polite" data-count></p>
        </div>
        <div class="filters" role="group" aria-label="按技术路线筛选">
          ${Object.entries({ all: "全部", ...tracks }).map(([key, name]) =>
            '<button type="button" data-filter="' + key + '" aria-pressed="' + (key === filter) + '">' + name + '</button>'
          ).join("")}
        </div>
        <ol class="entries"></ol>
      </section>
    </div>
    <section class="shell resource" id="labs">
      <h2 class="section-heading">交互实验</h2>
      ${listMarkup(Object.values(labs).map(item => ({ title: item.title, url: methodLink(item.method) + "/lab", note: item.note })))}
    </section>
    <section class="shell resource" id="references">
      <h2 class="section-heading">参考案例</h2>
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

function showChapter(item) {
  const index = chapters.indexOf(item);
  const previous = chapters[index - 1];
  const next = chapters[index + 1];
  document.title = item.name + " · 图像压缩图谱";
  const linkedExample = item.example === undefined ? [] : [referenceEntry(references[item.example])];
  const demo = item.lab ? labs[item.lab] : null;
  const pagination = (chapter, label) => chapter
    ? '<div><span>' + label + '</span><a class="text-link" href="' + methodLink(chapter.id) + '">' + chapter.name + '</a></div>'
    : '<div></div>';
  main.innerHTML = `
    <article class="chapter">
      <a class="text-link" href="#timeline">返回时间轴</a>
      <div class="chapter-meta" data-track="${item.track}">
        <time datetime="${item.year}">${item.year}</time><span class="chip">${tracks[item.track]}</span>
      </div>
      <h1>${item.name}</h1>
      <p class="lead">${item.lead}</p>
      <section>
        <h2>为什么这样设计</h2>
        <p>${item.context}</p>
        <ol class="flow" aria-label="处理流程">${item.steps.map(step => '<li>' + step + '</li>').join("")}</ol>
      </section>
      <section class="lab" id="chapter-lab">
        <h2>${demo ? demo.title : "交互示例"}</h2>
        <div data-lab></div>
        ${item.id === "jpeg" ? '<a class="text-link" href="#method/png/lab">用邻居预测实验理解无损路径</a>' : ""}
        ${linkedExample.length ? listMarkup(linkedExample) : ""}
      </section>
      <section>
        <h2>原论文与标准</h2>
        ${listMarkup(item.papers.map(([title, url]) => ({ title, url })))}
      </section>
      <nav class="chapter-nav" aria-label="相邻里程碑">
        ${pagination(previous, "上一篇")}
        ${pagination(next, "下一篇")}
      </nav>
    </article>`;
  if (demo) siteLab(main.querySelector("[data-lab]"), item.lab);
}

function route() {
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

  if (item && anchor === "lab") {
    document.querySelector("#chapter-lab").scrollIntoView();
  } else if (item || !hash || !timelineSections.has(hash)) {
    window.scrollTo(0, 0);
  } else {
    document.getElementById(hash).scrollIntoView();
  }
  if (changed && document.activeElement !== document.body) main.focus({ preventScroll: true });
}

window.addEventListener("hashchange", route);
route();
