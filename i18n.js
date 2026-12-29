"use strict";

const languagePreferenceKey = "image-compression-atlas-language";

function initialLanguage() {
  const requested = new URLSearchParams(location.search).get("lang");
  if (requested === "zh" || requested === "en") return requested;
  try {
    if (localStorage.getItem(languagePreferenceKey) === "en") return "en";
  } catch {
    // Browsers may disable storage, including for local files.
  }
  return "zh";
}

let language = initialLanguage();
const localized = (chinese, english) => language === "en" ? english : chinese;

function setLanguagePreference(next) {
  language = next;
  try {
    localStorage.setItem(languagePreferenceKey, next);
  } catch {
    // The switch works even without storage.
  }
  const url = new URL(location.href);
  url.searchParams.set("lang", next);
  if (url.protocol !== "file:") history.replaceState(history.state, "", url);
}

const englishTracks = {
  entropy: "Entropy coding",
  prediction: "Spatial prediction",
  transform: "Transform coding",
  residual: "Residuals and error",
  learned: "Machine learning",
  sensor: "Radar and lidar",
  compute: "Computing on compressed data",
};

function activeTracks() {
  return localized(tracks, englishTracks);
}

function chapterForLanguage(chapter) {
  if (!chapter || language === "zh") return chapter;

  const [name, lead, context, steps] = englishChapters[chapter.id];
  const papers = chapter.papers.map(([title, url]) => [
    englishPaperTitles[title] ?? title.replace(" 等 · ", " et al. · "),
    url,
  ]);
  return { ...chapter, name, lead, context, steps, papers };
}

function labForLanguage(key, lab) {
  if (language === "zh") return lab;

  const [title, note] = englishLabLabels[key];
  return { ...lab, title, note };
}
