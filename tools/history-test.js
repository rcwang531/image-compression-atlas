// Usage: node tools/history-test.js
// Loads the history entries without a browser and checks every milestone in both
// languages: placement, parent notes, required fields, glossary terms, and figures.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const scripts = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/src="([^"]+)"/g)
  .map(m => m.slice(5, -1).split("?")[0])
  .filter(f => !["labs.js", "app.js", "learn-pages.js", "history/views.js", "i18n.js", "python/index.js", "code-lab.js"].includes(f));
const context = { console, window: { addEventListener() {} }, document: { addEventListener() {} }, location: { search: "" }, localStorage: { getItem() {} }, URLSearchParams };
vm.createContext(context);
vm.runInContext("var language = 'zh'; const localized = (zh, en) => language === 'en' ? en : zh;", context);
let failed = false;
const bad = message => { failed = true; console.log(message); };
for (const file of scripts) {
  try { vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context, { filename: file }); }
  catch (error) { bad("ERROR    " + file + ": " + error.message); }
}
vm.runInContext("this.__x = { chapters, historyEntries, historyPlacement, historyAreas, historyDimensions, glossary, say, modules, overviewProblems, overviewInsights, overviewTensions, lessonInsights, frontierDirections };", context);
const { chapters, historyEntries, historyPlacement, historyAreas, historyDimensions, glossary, say, modules } = context.__x;
const ids = new Set(chapters.map(c => c.id));
const branches = new Set(historyAreas.flatMap(a => a.branches.map(b => a.key + "." + b.key)));
// The home map: every milestone falls in exactly one group.
const groups = historyDimensions.flatMap(d => d.groups);
for (const id of groups.flatMap(g => g.ids ?? [])) if (!ids.has(id)) bad("MAP      unknown milestone " + id);
for (const c of chapters) {
  const branch = historyPlacement[c.id]?.branch + ".";
  const listed = groups.filter(g => g.ids?.includes(c.id)).length, inArea = groups.filter(g => g.area && branch.startsWith(g.area + ".")).length;
  if (listed > 1 || (!listed && inArea !== 1)) bad("MAP      " + c.id + ": must fall in exactly one group");
}
const required = ["short", "hook", "problem", "idea", "figure", "caption", "how", "tradeoff", "legacy", "modules"];
for (const c of chapters) {
  const place = historyPlacement[c.id];
  if (!place) bad("PLACE    " + c.id + ": not placed");
  else {
    if (!branches.has(place.branch)) bad("PLACE    " + c.id + ": unknown branch " + place.branch);
    for (const p of place.parents) {
      if (!ids.has(p)) bad("PARENT   " + c.id + ": unknown parent " + p);
      else if (chapters.find(x => x.id === p).year > c.year) bad("PARENT   " + c.id + ": parent " + p + " is later");
    }
  }
  const entry = historyEntries[c.id];
  if (!entry) { bad("MISSING  " + c.id); continue; }
  for (const key of required) if (entry[key] === undefined) bad("FIELD    " + c.id + ": no " + key);
  for (const key of Object.keys(entry.parentNotes ?? {})) if (!place?.parents.includes(key)) bad("NOTE     " + c.id + ": note for non-parent " + key);
  for (const p of place?.parents ?? []) if (!entry.parentNotes?.[p]) bad("NOTE     " + c.id + ": no note for parent " + p);
  for (const m of entry.modules ?? []) if (!modules.some(x => x.id === m)) bad("MODULE   " + c.id + ": unknown module " + m);
  for (const lang of ["zh", "en"]) {
    vm.runInContext("language = '" + lang + "'", context);
    let html = "";
    try {
      html = ["short", "hook", "problem", "idea", "caption", "tradeoff", "legacy"].map(k => say(entry[k])).join("\n") +
        (entry.how ?? []).map(s => say(s)).join("\n") + Object.values(entry.parentNotes ?? {}).map(n => say(n)).join("\n") +
        (entry.figure ? entry.figure() : "");
    } catch (error) { bad("RENDER   " + c.id + " (" + lang + "): " + error.message); continue; }
    if (/undefined|NaN/.test(html)) bad("TEXT     " + c.id + " (" + lang + "): contains undefined/NaN");
    // Every milestone page opens with a one-minute paragraph, except those that redirect to a lesson.
    if (!modules.some(m => m.id === c.id)) {
      const tldr = say(entry.tldr);
      const size = lang === "en" ? tldr.split(/\s+/).length : tldr.length;
      if (!tldr) bad("TLDR     " + c.id + " (" + lang + "): missing");
      else if (size > (lang === "en" ? 190 : 400)) bad("TLDR     " + c.id + " (" + lang + "): too long (" + size + ")");
      if (/undefined|NaN|<|\n/.test(tldr)) bad("TLDR     " + c.id + " (" + lang + "): has markup or bad text");
    }
    const missing = [...new Set([...html.matchAll(/data-term="([\w-]+)"/g)].map(m => m[1]).filter(k => !glossary[k]))];
    if (missing.length) bad("TERMS    " + c.id + " (" + lang + "): " + missing.join(", "));
    if (entry.figure && !/^<svg/.test(entry.figure())) bad("FIGURE   " + c.id + ": figure is not an <svg>");
    if (say(entry.short).length > 20) bad("SHORT    " + c.id + " (" + lang + "): short label longer than 20 characters");
    if ((entry.how ?? []).length < 3 || (entry.how ?? []).length > 5) bad("HOW      " + c.id + ": needs 3–5 steps");
  }
}
// The big-picture page: links resolve, and every milestone supports at least one insight.
const { overviewProblems, overviewInsights, overviewTensions, lessonInsights, frontierDirections } = context.__x;
const insightKeys = new Set(overviewInsights.map(i => i.key)), covered = new Set(overviewInsights.flatMap(i => i.ids));
for (const id of covered) if (!ids.has(id)) bad("OVERVIEW unknown milestone " + id);
for (const id of ids) if (!covered.has(id)) bad("OVERVIEW " + id + ": supports no insight");
for (const p of overviewProblems) {
  for (const key of p.insights) if (!insightKeys.has(key)) bad("OVERVIEW " + p.key + ": unknown insight " + key);
  for (const m of JSON.stringify(p).matchAll(/\[\[([\w-]+)/g)) if (!ids.has(m[1])) bad("OVERVIEW " + p.key + ": unknown milestone " + m[1]);
}
// The standards: conditions in both languages, two sides per disagreement, every lesson and direction placed.
const pairs = (owner, item, keys) => { for (const k of keys) if (item[k]?.length !== 2 || item[k].some(t => !t)) bad("OVERVIEW " + owner + ": " + k + " needs two languages"); };
for (const p of overviewProblems) pairs(p.key, p, ["name", "hard", "now", "still"]);
for (const i of overviewInsights) { pairs(i.key, i, ["name", "why", "holds", "fails"]); if (i.ids.length < 3) bad("OVERVIEW " + i.key + ": needs at least 3 milestones"); }
for (const t of overviewTensions) {
  pairs(t.name?.[1], t, ["name", "a", "b", "when"]);
  for (const side of [t.a, t.b]) for (const text of side) if (!/\[\[/.test(text)) bad("OVERVIEW " + t.name[1] + ": a side has no source");
  for (const m of JSON.stringify(t).matchAll(/\[\[([\w-]+)/g)) if (!ids.has(m[1])) bad("OVERVIEW " + t.name[1] + ": unknown milestone " + m[1]);
}
for (const m of modules) if (!["why-compress", "practice"].includes(m.id) && !lessonInsights[m.id]?.length) bad("OVERVIEW lesson " + m.id + ": teaches no insight");
for (const [id, keys] of Object.entries(lessonInsights)) for (const key of keys) if (!modules.some(m => m.id === id) || !insightKeys.has(key)) bad("OVERVIEW lesson " + id + ": unknown lesson or insight " + key);
for (const d of frontierDirections) if (!d.problems?.length || d.problems.some(k => !overviewProblems.some(p => p.key === k))) bad("OVERVIEW direction " + d.key + ": problems missing or unknown");
for (const key of insightKeys) if (!overviewProblems.some(p => p.insights.includes(key))) bad("OVERVIEW " + key + ": answers no problem");
console.log((failed ? "FAILED" : "ok") + " · " + Object.keys(historyEntries).length + "/" + chapters.length + " entries written");
process.exit(failed ? 1 : 0);
