"use strict";

/*
 * "Write it in Python": the runnable example on every lesson and milestone page.
 *
 * python/<id>.py is the example. tools/build-python.py runs it and writes
 * python/built/<id>.js (code + output), loaded only when a reader opens that page.
 * Pressing Run starts Pyodide (Python compiled for the browser) in a worker, so an
 * endless loop in edited code cannot freeze the page.
 */

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
const PYTHON_VERSION = "2027-01-23"; // change when python/built/ changes, so browsers fetch it again
const pythonCode = {};
let pythonHelpers = null;

function defineCode(id, steps) {
  pythonCode[id] = steps;
}

function definePythonHelpers(sources) {
  pythonHelpers = sources;
}

/* ---------- Loading example files (script tags also work when the page is opened from disk) ---------- */

const pendingScripts = {};

function loadBuilt(name) {
  return pendingScripts[name] ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "python/built/" + name + ".js?v=" + PYTHON_VERSION;
    script.onload = resolve;
    script.onerror = () => {
      delete pendingScripts[name];
      reject(new Error("Could not load " + script.src));
    };
    document.head.append(script);
  });
}

/* ---------- Python in a worker ---------- */

// Runs inside the worker. It is turned into text below, so it must not use anything from this file.
function pythonWorker() {
  let ready;
  self.onmessage = async ({ data }) => {
    try {
      ready ??= (async () => {
        const { loadPyodide } = await import(data.base + "pyodide.mjs");
        const python = await loadPyodide({ indexURL: data.base });
        for (const [name, source] of Object.entries(data.helpers)) python.FS.writeFile(name, source);
        python.runPython("import sys; sys.path.insert(0, '.')\nimport json\nfrom runner import run_steps");
        return python;
      })();
      const python = await ready;
      await python.loadPackagesFromImports(data.steps.join("\n"));
      self.postMessage({ started: true });
      python.globals.set("steps_json", JSON.stringify(data.steps));
      self.postMessage({ results: JSON.parse(python.runPython("json.dumps(run_steps(json.loads(steps_json)))")) });
    } catch (error) {
      ready = undefined;
      self.postMessage({ failed: String(error.message ?? error) });
    }
  };
}

let worker = null;
let cancelRun = null; // ends the current run, if there is one

function stopPython() {
  worker?.terminate();
  worker = null;
  cancelRun?.();
}

// Runs a list of code strings in one fresh namespace. Resolves with the results, or null if stopped.
async function runPython(steps, onStarted) {
  cancelRun?.();
  await loadBuilt("_helpers");
  if (!worker) {
    const source = new Blob(["(" + pythonWorker + ")()"], { type: "text/javascript" });
    worker = new Worker(URL.createObjectURL(source), { type: "module" });
  }
  return new Promise((resolve, reject) => {
    const current = worker;
    const finish = (settle, value) => {
      cancelRun = null;
      current.onmessage = current.onerror = null;
      settle(value);
    };
    cancelRun = () => {
      // Python cannot be interrupted politely, so a replaced run ends its worker.
      current.terminate();
      if (worker === current) worker = null;
      finish(resolve, null);
    };
    current.onmessage = ({ data }) => {
      if (data.started) onStarted();
      else if (data.failed) finish(reject, new Error(data.failed));
      else finish(resolve, data.results);
    };
    current.onerror = event => {
      worker = null;
      finish(reject, new Error(event.message || "worker error"));
    };
    current.postMessage({ base: PYODIDE, helpers: pythonHelpers, steps });
  });
}

/* ---------- Syntax colors ---------- */

const pythonTokens = /(#[^\n]*)|([fFrRbB]{0,2}(?:"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|\b(def|class|return|for|in|while|if|elif|else|and|or|not|is|import|from|as|lambda|break|continue|pass|with|assert|True|False|None|yield)\b|\b(\d[\d_.]*(?:e-?\d+)?)\b/g;

function colorPython(code) {
  let html = "";
  let last = 0;
  for (const m of code.matchAll(pythonTokens)) {
    const kind = m[1] ? "cm" : m[2] ? "st" : m[3] ? "kw" : "nu";
    html += esc(code.slice(last, m.index)) + '<span class="' + kind + '">' + esc(m[0]) + "</span>";
    last = m.index + m[0].length;
  }
  return html + esc(code.slice(last)) + "\n";
}

/* ---------- The page section ---------- */

const hasPython = id => pythonExamples.has(id);
const pythonTitle = () => L("用 Python 写出来", "Write it in Python");

function codeLabMarkup(id) {
  return '<div class="codelab" data-codelab="' + id + '"><p class="lab-intro">' + L(
    "同一个方法，用尽量短的 Python 写一遍。每一步下面都有它的中间结果。代码可以直接修改：改一个数字，按“运行”，看结果怎么变。",
    "The same method as short, plain Python. Every step shows its intermediate result underneath. The code is editable: change a number, press Run, and see what happens.") +
    '</p><div data-codelab-body><p class="py-status">' + L("正在载入代码……", "Loading the code…") + "</p></div></div>";
}

// A link near the top of the page, so readers who learn by coding can start there.
function codeLabJump(id, href) {
  return hasPython(id) ? '<p class="code-jump"><a class="text-link" href="' + href + '">' + L("直接看 Python 代码 ↓", "Jump to the Python code ↓") + "</a></p>" : "";
}

async function mountCodeLab(root) {
  const lab = root.querySelector("[data-codelab]");
  if (!lab) return;
  const id = lab.dataset.codelab;
  const body = lab.querySelector("[data-codelab-body]");
  try {
    await loadBuilt(id);
  } catch {
    body.innerHTML = '<p class="py-status">' + L("代码没有载入成功，请刷新页面重试。", "The code did not load. Refresh the page to try again.") + "</p>";
    return;
  }
  const steps = pythonCode[id].map(step => ({ title: pick(step.title), note: pick(step.note), code: pick(step.code), out: pick(step.out) }));

  body.innerHTML = '<div class="py-bar"><button type="button" class="primary-step" data-py="all">▶ ' + L("全部运行", "Run all") + "</button>" +
    '<button type="button" data-py="stop" hidden>■ ' + L("停止", "Stop") + "</button>" +
    '<button type="button" data-py="reset">⟲ ' + L("恢复原样", "Reset code") + "</button>" +
    '<button type="button" data-py="download">⇩ ' + L("下载 .py", "Download .py") + "</button>" +
    '<span class="py-status" role="status"></span></div>' +
    steps.map((step, i) => '<section class="py-step" data-py-step="' + i + '"><h3><span class="py-num">' + (i + 1) + "</span>" + esc(step.title) + "</h3>" +
      (step.note ? "<p>" + esc(step.note) + "</p>" : "") +
      '<div class="py-code"><div class="py-scroll"><div class="py-edit"><pre aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" aria-label="' +
      esc(L("第 " + (i + 1) + " 步的代码", "Code for step " + (i + 1))) + '"></textarea></div></div>' +
      '<button type="button" class="py-run" data-py="run">▶ ' + L("运行到这一步", "Run to here") + "</button></div>" +
      '<div class="py-out"><p class="py-out-label">' + L("输出", "Output") + '</p><div data-py-out></div></div></section>').join("") +
    '<p class="py-help">' + L(
      '在自己的电脑上运行：下载代码，并把 <a class="text-link" href="python/show.py" download>show.py</a>（画图的小工具）放在同一个文件夹里，然后运行 <code>python ' + id + ".py</code>。需要 Python 3.12 以上；代码里写了 import numpy 时还需要 numpy。",
      'To run it on your own computer, download the code, put <a class="text-link" href="python/show.py" download>show.py</a> (the small drawing helper) in the same folder, and run <code>python ' + id + ".py</code>. It needs Python 3.12 or later, plus numpy where the code imports it.") + "</p>";

  const sections = [...body.querySelectorAll("[data-py-step]")];
  const editors = sections.map(s => s.querySelector("textarea"));
  const status = body.querySelector(".py-bar .py-status");
  const stopButton = body.querySelector('[data-py="stop"]');
  const say = text => { status.textContent = text; };

  const paint = i => { sections[i].querySelector("pre").innerHTML = colorPython(editors[i].value); };
  const showOutput = (i, html, error) => {
    sections[i].querySelector("[data-py-out]").innerHTML = html + (error ? '<p class="py-error">' + esc(error) + "</p>" : "");
    sections[i].classList.remove("is-stale");
  };
  const markStale = from => sections.slice(from).forEach(s => s.classList.add("is-stale"));
  const reset = () => steps.forEach((step, i) => {
    editors[i].value = step.code;
    paint(i);
    showOutput(i, step.out);
  });

  let latest = 0; // a newer run makes an older one's messages irrelevant
  const run = async last => {
    const turn = ++latest;
    const isCurrent = () => turn === latest && lab.isConnected;
    const started = performance.now();
    stopButton.hidden = false;
    say(worker ? L("正在运行……", "Running…") : L("正在启动 Python（第一次要下载约 10 MB）……", "Starting Python (the first time downloads about 10 MB)…"));
    try {
      const results = await runPython(editors.slice(0, last + 1).map(e => e.value), () => { if (isCurrent()) say(L("正在运行……", "Running…")); });
      if (!isCurrent()) return;
      if (!results) return say(L("已停止。", "Stopped."));
      results.forEach((r, i) => showOutput(i, r.html || '<p class="py-empty">' + L("（这一步没有输出）", "(this step shows nothing)") + "</p>", r.error));
      const failed = results.at(-1).error;
      if (failed) markStale(results.length);
      say(failed ? L("第 " + results.length + " 步出错了，见下方的提示。", "Step " + results.length + " stopped with an error, shown under its code.")
        : L("完成", "Done") + " · " + ((performance.now() - started) / 1000).toFixed(1) + " s");
    } catch (error) {
      if (isCurrent()) say(L("Python 没有启动成功（需要联网）：", "Python could not start (it needs an internet connection): ") + error.message);
    } finally {
      if (isCurrent()) stopButton.hidden = true;
    }
  };

  body.addEventListener("click", event => {
    const button = event.target.closest("[data-py]");
    if (!button) return;
    const action = button.dataset.py;
    if (action === "all") run(steps.length - 1);
    if (action === "run") run(Number(button.closest("[data-py-step]").dataset.pyStep));
    if (action === "stop") stopPython();
    if (action === "reset") { stopPython(); reset(); say(""); }
    if (action === "download") {
      const file = new Blob([steps.map((s, i) => "# Step " + (i + 1) + ": " + s.title + "\n" + editors[i].value).join("\n\n") + "\n"], { type: "text/x-python" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = id + ".py";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
  });
  editors.forEach((editor, i) => {
    editor.addEventListener("input", () => {
      paint(i);
      markStale(i);
    });
    // Shift+Enter or Ctrl/Cmd+Enter runs; Enter keeps the indentation. Tab still moves the focus.
    editor.addEventListener("keydown", event => {
      if (event.key !== "Enter" || event.isComposing) return;
      event.preventDefault();
      if (event.shiftKey || event.ctrlKey || event.metaKey) return run(i);
      const line = editor.value.slice(0, editor.selectionStart).split("\n").at(-1);
      const indent = /^ */.exec(line)[0] + (/:\s*(#.*)?$/.test(line) ? "    " : "");
      // execCommand keeps the browser's own undo history.
      document.execCommand("insertText", false, "\n" + indent);
    });
  });
  reset();
  // The page grew after it was opened, so a link straight to this section must scroll again.
  if (location.hash.endsWith("/code")) lab.closest("[id]").scrollIntoView();
}
window.addEventListener("hashchange", stopPython);
