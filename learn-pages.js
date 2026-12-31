"use strict";

/* Pages for the learning path: module pages, the path overview, and the glossary. */

function learnLink(id) {
  return "#learn/" + id;
}

// The grouped list of modules, used on the home page.
function learnPathMarkup() {
  const list = orderedModules();
  return Object.entries(parts).map(([key, name]) => {
    const inPart = list.filter(module => module.part === key);
    if (!inPart.length) return "";
    return '<div class="path-part"><h3>' + pick(name) + '</h3><ol class="path-cards">' +
      inPart.map(module => '<li data-track="' + module.track + '"><a href="' + learnLink(module.id) + '">' +
        '<span class="path-num">' + String(moduleNumber(module)).padStart(2, "0") + "</span>" +
        "<strong>" + pick(module.title) + "</strong><span>" + pick(module.summary) + "</span>" +
        (lessonInsights[module.id] ? '<span class="path-insight">' + L("洞见：", "Insight: ") + pick(insightByKey(lessonInsights[module.id][0]).name) + "</span>" : "") + "</a></li>").join("") +
      "</ol></div>";
  }).join("");
}

// On a timeline chapter: which modules explain the ideas it uses.
function buildingBlocks(chapterId) {
  const related = orderedModules().filter(module => module.milestones?.includes(chapterId));
  if (!related.length) return "";
  return '<section class="blocks"><h2>' + L("先学这些基础模块", "Learn the building blocks first") + "</h2>" +
    '<p class="lab-intro">' + L("这个里程碑用到的核心思想，在学习路径里有直观解释、交互示例和伪代码。",
      "The core ideas behind this milestone are explained in the learning path with intuition, a toy example, and pseudocode.") + "</p>" +
    '<ul class="module-links">' + related.map(module =>
      '<li data-track="' + module.track + '"><a href="' + learnLink(module.id) + '"><span class="path-num">' +
      String(moduleNumber(module)).padStart(2, "0") + "</span>" + pick(module.title) + "</a></li>").join("") + "</ul></section>";
}

// The one-minute paragraph that opens a lesson. Falls back to the one-line summary.
function tldrMarkup(module) {
  if (!module.tldr) return '<p class="lead">' + pick(module.summary) + "</p>";
  return '<section class="tldr" aria-label="' + L("一分钟读完", "One-minute summary") + '"><strong>' + L("一分钟读完", "TL;DR") + "</strong><p>" +
    linkLessons(pick(module.tldr), module.id) + "</p></section>";
}

function showModule(module) {
  const list = orderedModules();
  const index = list.indexOf(module);
  const previous = list[index - 1];
  const next = list[index + 1];
  document.title = pick(module.title) + " · " + brand();
  const pagerFor = (neighbor, label) => neighbor
    ? "<div><span>" + label + '</span><a class="text-link" href="' + learnLink(neighbor.id) + '">' + pick(neighbor.title) + "</a></div>"
    : "<div></div>";
  // A module with its own page layout (the introduction's monitor) skips the lesson sections.
  if (module.page) {
    main.innerHTML = `
      <article class="lesson lesson-wide" data-track="${module.track}">
        <a class="text-link" href="#learn">${L("返回学习路径", "Back to the learning path")}</a>
        <div class="chapter-meta">
          <span class="path-num">${L("模块", "Module")} ${String(moduleNumber(module)).padStart(2, "0")}</span>
          <span class="chip">${pick(parts[module.part])}</span>
        </div>
        <h1>${pick(module.title)}</h1>
        ${tldrMarkup(module)}
        ${codeLabJump(module.id, learnLink(module.id) + "/code")}
        ${module.page()}
        ${hasPython(module.id) ? '<section class="lesson-section" id="lesson-code"><h2>' + pythonTitle() + "</h2>" + codeLabMarkup(module.id) + "</section>" : ""}
        <nav class="chapter-nav" aria-label="${L("相邻模块", "Adjacent modules")}">
          ${pagerFor(previous, L("上一个模块", "Previous module"))}
          ${pagerFor(next, L("下一个模块", "Next module"))}
        </nav>
      </article>`;
    module.mount?.(main.querySelector(".lesson"));
    mountCodeLab(main);
    return;
  }
  const content = module.render();
  // Each section links its own first mention of every other lesson's topic.
  for (const key of ["idea", "play", "build"]) content[key] = linkLessons(content[key], module.id);
  if (content.remember) content.remember = content.remember.map(point => linkLessons(point, module.id));
  if (content.check) content.check = content.check.map(q => ({ ...q, why: linkLessons(q.why, module.id), hint: q.hint && linkLessons(q.hint, module.id) }));

  const needs = (module.needs ?? []).map(moduleById).filter(Boolean);
  const milestones = (module.milestones ?? []).filter(id => id !== module.id).map(id => chapters.find(chapter => chapter.id === id)).filter(Boolean);
  const section = (n, title, body, id) => body ? '<section class="lesson-section"' + (id ? ' id="lesson-' + id + '"' : "") + '><h2><span class="sec-num">' + n + "</span>" + title + "</h2>" + body + "</section>" : "";
  // A method that is also a milestone keeps its history here, on its one page.
  const ownChapter = chapters.find(chapter => chapter.id === module.id);
  let n = 0;
  const num = () => ++n;

  const insights = (lessonInsights[module.id] ?? []).map(insightByKey);
  const remember = (content.remember?.length ? '<ul class="remember">' + content.remember.map(point => "<li>" + point + "</li>").join("") + "</ul>" : "") +
    (insights.length ? "<h3>" + L("这些洞见何时成立", "When these insights hold") + "</h3>" + insightConditions(insights) : "") +
    (content.check?.length ? "<h3>" + L("自测一下", "Check yourself") + "</h3>" + quizMarkup(content.check) : "");
  const pager = (neighbor, label) => neighbor
    ? "<div><span>" + label + '</span><a class="text-link" href="' + learnLink(neighbor.id) + '">' + pick(neighbor.title) + "</a></div>"
    : "<div></div>";

  main.innerHTML = `
    <article class="lesson" data-track="${module.track}">
      <a class="text-link" href="#learn">${L("返回学习路径", "Back to the learning path")}</a>
      <div class="chapter-meta">
        <span class="path-num">${L("模块", "Module")} ${String(moduleNumber(module)).padStart(2, "0")}</span>
        <span class="chip">${pick(parts[module.part])}</span>
      </div>
      <h1>${pick(module.title)}</h1>
      ${tldrMarkup(module)}
      ${insightLine(insights)}
      ${needs.length ? '<p class="needs">' + L("建议先读：", "Read first: ") + needs.map(m =>
        '<a class="text-link" href="' + learnLink(m.id) + '">' + String(moduleNumber(m)).padStart(2, "0") + " · " + pick(m.title) + "</a>").join(L("、", ", ")) + "</p>" : ""}
      ${codeLabJump(module.id, learnLink(module.id) + "/code")}
      ${section(num(), L("直觉", "Intuition"), content.idea, "idea")}
      ${section(content.play ? num() : 0, L("动手试试", "Try it"), content.play, "try")}
      ${section(content.build ? num() : 0, content.buildTitle ?? L("它是怎么构建的", "How it is built"), content.build, "build")}
      ${hasPython(module.id) ? section(num(), pythonTitle(), codeLabMarkup(module.id), "code") : ""}
      ${section(num(), L("记住这些", "What to remember"), remember, "remember")}
      ${ownChapter ? section(num(), L("历史", "History"), entryHistoryMarkup(ownChapter), "history") : ""}
      ${milestones.length ? section(num(), ownChapter ? L("它还出现在哪些里程碑里", "Other milestones that use it") : L("在历史上出现在哪里", "Where it appears in history"),
        '<ul class="module-links">' + milestones.map(item => {
          const chapter = chapterForLanguage(item);
          return '<li data-track="' + chapter.track + '"><a href="' + methodLink(chapter.id) + '"><time>' + chapter.year + "</time>" + chapter.name + "</a></li>";
        }).join("") + "</ul>") : ""}
      <nav class="chapter-nav" aria-label="${L("相邻模块", "Adjacent modules")}">
        ${pager(previous, L("上一个模块", "Previous module"))}
        ${pager(next, L("下一个模块", "Next module"))}
      </nav>
    </article>`;
  const article = main.querySelector(".lesson");
  if (content.check?.length) mountQuiz(article, content.check);
  if (ownChapter) mountEntryFamily(article, ownChapter);
  module.mount?.(article);
  mountCodeLab(article);
}

function showGlossary() {
  document.title = L("术语表", "Glossary") + " · " + brand();
  const entries = Object.keys(glossary)
    .map(key => ({ key, name: termName(key), definition: termDefinition(key) }))
    .sort((a, b) => a.name.localeCompare(b.name, L("zh-CN", "en")));
  // Find which modules use each term by scanning their rendered text.
  const termsByModule = new Map(orderedModules().map(module => {
    const html = JSON.stringify(module.render());
    return [module, new Set([...html.matchAll(/data-term=\\?"([\w-]+)/g)].map(match => match[1]))];
  }));
  const usedIn = key => orderedModules().filter(module => termsByModule.get(module).has(key));
  main.innerHTML = `
    <article class="lesson glossary">
      <a class="text-link" href="#learn">${L("返回学习路径", "Back to the learning path")}</a>
      <h1>${L("术语表", "Glossary")}</h1>
      <p class="lead">${L("本站用到的每个术语都在这里有一句话的定义。正文中带下划虚线的词，悬停或点击即可看到同样的定义。",
        "Every technical term on this site has a one-sentence definition here. In the lessons, dotted-underlined words show the same definition when you hover or tap them.")}</p>
      <dl class="glossary-list">${entries.map(entry => {
        const modulesUsing = usedIn(entry.key);
        return '<div id="term-' + entry.key + '"><dt>' + entry.name + "</dt><dd>" + entry.definition +
          (modulesUsing.length ? '<span class="used-in">' + L("见：", "See: ") + modulesUsing.map(m =>
            '<a href="' + learnLink(m.id) + '">' + pick(m.title) + "</a>").join(" · ") + "</span>" : "") + "</dd></div>";
      }).join("")}</dl>
    </article>`;
}
