// Usage: node tools/smoke-test.js [learn/foo.js ...]
// Loads the learning-path modules without a browser, renders each in both
// languages, and reports glossary terms that are used but never defined.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const files = process.argv.slice(2).length ? process.argv.slice(2)
  : fs.readFileSync(path.join(root, "index.html"), "utf8").match(/src="(learn\/[^"]+)"/g).map(m => m.slice(5, -1).split("?")[0]);
const context = { console, window: { addEventListener() {} }, document: { addEventListener() {} }, location: { search: "" }, localStorage: { getItem() {} }, URLSearchParams };
vm.createContext(context);
const run = file => vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context, { filename: file });
vm.runInContext("var language = 'zh'; const localized = (zh, en) => language === 'en' ? en : zh;", context);
run("content.js");
// The research papers are milestones too, defined in their own files.
run("content-en.js");
run("history/frontier.js");
for (const file of fs.readdirSync(path.join(root, "history")).filter(f => f.startsWith("papers-"))) run("history/" + file);
run("learn-core.js");
let failed = false;
for (const file of files) {
  if (!fs.existsSync(path.join(root, file))) { console.log("missing  " + file); continue; }
  try { run(file); } catch (error) { failed = true; console.log("ERROR    " + file + ": " + error.message); }
}
vm.runInContext("this.__modules = modules; this.__glossary = glossary; this.__chapters = chapters; this.__topics = lessonTopics; this.__noLink = noLinkTags;", context);
for (const module of context.__modules) {
  for (const lang of ["zh", "en"]) {
    vm.runInContext("language = '" + lang + "'", context);
    try {
      // Link lessons exactly as learn-pages.js does before showing the page.
      const content = module.render();
      for (const key of ["idea", "play", "build"]) content[key] = context.linkLessons(content[key], module.id);
      if (content.remember) content.remember = content.remember.map(point => context.linkLessons(point, module.id));
      if (content.check) content.check = content.check.map(q => ({ ...q, why: context.linkLessons(q.why, module.id), hint: q.hint && context.linkLessons(q.hint, module.id) }));
      // Every lesson opens with one connected paragraph that takes about a minute to read.
      const tldr = module.tldr?.[lang === "en" ? 1 : 0] ?? "";
      const size = lang === "en" ? tldr.split(/\s+/).length : tldr.length;
      if (!tldr) { failed = true; console.log("TLDR     " + module.id + " (" + lang + ") is missing"); }
      else if (size > (lang === "en" ? 200 : 400)) { failed = true; console.log("TLDR     " + module.id + " (" + lang + ") is too long: " + size); }
      content.tldr = context.linkLessons(tldr, module.id);
      const html = JSON.stringify(content);
      const used = [...html.matchAll(/data-term=\\"([\w-]+)/g)].map(m => m[1]);
      const missing = [...new Set(used.filter(key => !context.__glossary[key]))];
      if (missing.length) { failed = true; console.log("TERMS    " + module.id + " (" + lang + ") undefined: " + missing.join(", ")); }
      // A page that names a topic with its own lesson must link to that lesson, either
      // directly or through the topic's glossary term (its pop-up links the lesson).
      // Headings, buttons, labels and code are not linkable, so they are not checked.
      const page = html.replace(/\\"/g, '"').replace(/\\n/g, " ");
      let skip = 0;
      const text = page.split(/(<[^>]*>)/).map(piece => {
        if (!piece.startsWith("<")) return skip ? "" : piece;
        const tag = /^<\/?([a-zA-Z0-9]+)/.exec(piece)?.[1]?.toLowerCase();
        if (tag && context.__noLink.test(tag) && !piece.endsWith("/>")) skip = Math.max(0, skip + (piece[1] === "/" ? -1 : 1));
        return " ";
      }).join("");
      const unlinked = Object.entries(context.__topics).filter(([id, re]) => id !== module.id && re[lang].test(text) &&
        !page.includes('href="#learn/' + id + '"') && !page.includes('data-term="' + id + '"')).map(([id]) => id);
      if (unlinked.length) { failed = true; console.log("LINK     " + module.id + " (" + lang + ") names a lesson topic without linking it: " + unlinked.join(", ")); }
      if (/undefined|NaN/.test(html)) { failed = true; console.log("TEXT     " + module.id + " (" + lang + ") contains 'undefined' or 'NaN'"); }
    } catch (error) { failed = true; console.log("RENDER   " + module.id + " (" + lang + "): " + error.message); }
  }
  for (const id of module.milestones ?? []) if (!context.__chapters.find(c => c.id === id)) { failed = true; console.log("MILESTONE " + module.id + ": unknown chapter " + id); }
  console.log("ok       " + module.id + " (" + module.part + " #" + module.order + ")");
}
process.exit(failed ? 1 : 0);
