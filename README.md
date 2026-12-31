# Image Compression Atlas

An interactive atlas of image compression, from Shannon entropy and JPEG to
integer wavelets, near-lossless codecs, and learned compression. The site is
available in English and Simplified Chinese.

[Open the live site](https://rcwang531.github.io/image-compression-atlas/) ·
[Open the English edition](https://rcwang531.github.io/image-compression-atlas/?lang=en)

The **learning path** opens with an introduction, "Why compress?": a
storage-pressure monitor with headline figures, the published sizes and
daily intake of large archives by sector (climate, remote sensing, physics,
AI, life sciences, web), and a dated, sourced news timeline. It then teaches
the building blocks of a codec in 21 modules, grouped into five parts: foundations (the pipeline, entropy, Huffman,
arithmetic coding, ANS), the lossless toolbox (prediction, context modeling,
LZ77, and references to a similar picture), transforms and error control (DCT, quantization, wavelets,
near-lossless, and a history of the JPEG family from 1974 to JPEG AI that
shows which members are lossless and how), and learned compression (including how entropy, decision
trees and autoencoders are connected, which side should do the work, and decoders that
draw missing detail), and real-world examples (how satellites
compress images before sending them to the ground, how archive thumbnails
are made, and how many pictures of one place become a single median, mean or
representative picture). A closing page, "Test your learning", has a scored quiz across the
lessons, short hand calculations with answer checking, six build-it-yourself
projects on public data, and real competitions, leaderboards and open-source
projects to join (the Hutter Prize, CLIC, libjxl, zstd and others), each
linked to the lessons it needs. Every module page has the same
shape: a one-minute TL;DR, intuition, an interactive toy, how it is built (pseudocode, often with
a step-by-step walkthrough), and a short "what to remember" list with
self-check questions. Technical terms have a dotted underline; hover, focus,
or tap them for a one-sentence definition. The glossary page (`#glossary`,
or `#glossary/<term>` for one entry) lists every term and the modules that
use it.

The **big-picture page** (`#overview`) reads the whole atlas as 14 problems and 20
insights in three fields: coding, compression, and computing on compressed data. Each
insight says why it works, when it holds and when it fails, and links the milestones
that support it; each problem says what is hard, what works now and what stays hard.
It also explains findings that seem to disagree, and lists the standards used.
The rest of the site follows the same structure: the home page opens with the problems,
lessons and milestones name their insights and conditions, and each research direction
names the problems it works on.

The **history map** shows 115 milestones growing outward from the ones that most
later methods build on. A bigger dot nearer the center has more direct
descendants, and a darker dot is older. Milestones fall in three dimensions
(image compression, remote-sensing data, and computing on compressed data) with
their own branches; buttons show one dimension at a time and keep, as hollow
dots, the outside methods it builds on. The groups are in `historyDimensions`
(`history/core.js`) and the layout in `history/map.js`. Hovering a milestone draws what it built on and
what it led to. Each milestone page opens with a one-minute TL;DR, then explains the
problem it solved, its key idea with a diagram, how it works, its trade-offs,
what came next, and which learning modules to read. Original papers and
standards are linked. A method that is both a milestone and a lesson (Huffman,
arithmetic coding, ANS, LZ77, the DCT, JPEG) has one page: its lesson, whose
History section holds the milestone.

The **research page** (`#frontier`) groups 26 influential or recent papers into six
directions: compression for machines; sources coded apart and used together;
error-bounded scientific data; reading only enough to answer; satellite imagery;
and faster, progressive learned codecs. Each paper is a milestone whose page was
written from the full text and then checked against it separately: a worked
example, the architecture and loss (or the exact guarantee), what was measured,
and what the numbers do not show. Each direction also tells how the work developed
and lists related papers with one sentence each.

Every lesson and every milestone outside the research page has a **Write it in Python** section: the method
as a short, plain program in a few steps, with the intermediate result (numbers,
bars, pictures) under each step. Readers can edit the code and run it on the page.
The programs are teaching sketches on tiny data: where a paper trains a deep
network, the example uses a very small stand-in and says so.

Five browser-based labs
cover DCT quantization, PNG prediction filters, integer Haar wavelets, bounded
reconstruction error, and entropy.

## Run locally

Open `index.html` in a browser, or run a static server from the repository root.

```sh
python3 -m http.server 8000
```

## Edit and publish

- `content.js` contains the Chinese chapters and the shared dates, lab IDs, and sources.
- `content-en.js` contains the English chapter and reference copy.
- `i18n.js` contains interface text and the language preference.
- `labs.js` contains the lab interactions and compression calculations.
- `learn-core.js` is the learning-path framework: the glossary, `term()`
  pop-up definitions, pseudocode blocks with line highlighting, the stepper,
  quizzes, and small chart/cell builders.
- `learn/*.js` holds one module per file. Each calls `defineTerms({...})` and
  `registerModule({ id, part, order, track, title, summary, tldr, needs,
  milestones, render, mount })`. `render()` returns `{ idea, play, build, remember, check }`
  as HTML strings; `tldr` is one connected paragraph per language (about a
  minute to read) that opens the page, while `summary` is the line on cards; `mount(root)` wires up the toys. Add a new file's
  `<script>` tag to `index.html` before `learn-pages.js`.
- Script and style tags in `index.html` carry `?v=<date>`; change it when you
  publish so browsers fetch the new files.
- `history/core.js` defines the area tree and the entry schema;
  `history/placement.js` places each milestone on a branch and lists what it
  builds on; `history/entries-*.js` hold the milestone write-ups
  (`defineEntry(id, {...})`); `history/views.js` draws the family tree
  over time and milestone pages. Check entries with
  `node tools/history-test.js`.
- `history/frontier.js` defines the research directions and draws the page.
  `history/papers-<direction>.js` holds a direction's core papers (as milestones),
  its story and its related papers; `history/entries-<direction>.js` holds the
  write-ups. To add a paper, add it to `core` in `frontier.js`, to `milestones` in
  the papers file, and to `history/placement.js`, then write its entry.
- `history/overview.js` holds the problems and insights and draws the big-picture page.
  A new milestone must be added to the `ids` of at least one insight;
  a new lesson goes in `lessonInsights`, and a research direction lists its `problems`.
  `node tools/history-test.js` checks this.
- `python/<id>.py` is the example for the lesson or milestone with that id. `# %%`
  starts a step (title), `# > ` is the sentence above the code, and
  `English ¦ 中文` in a comment or string gives each reader one side.
  `python/show.py` draws the pictures. After changing any of them, run
  `python3 tools/build-python.py` (needs numpy; add ids to build only those): it
  runs every example in both languages, stops on errors, and writes the code with
  its output to `python/built/`. Then change `PYTHON_VERSION` in `code-lab.js`.
- `code-lab.js` shows the examples and runs edited code with
  [Pyodide](https://pyodide.org) in a web worker. Pyodide (about 10 MB) is loaded
  from the jsDelivr CDN only when a reader presses Run.
- `learn-pages.js` renders module pages, the path overview, the glossary, and
  the "building blocks" box on timeline chapters (from each module's
  `milestones`).
- `app.js` routes between the home page, `#learn/<id>`, `#glossary`, and
  `#method/<id>` timeline chapters. When a milestone id is also a module id,
  `#method/<id>` redirects to `#learn/<id>/history` (and `…/lab` to
  `#learn/<id>/try`); use `methodLink(id)` for new links.
- Add `?lang=en` or `?lang=zh` to a URL to open that language.

Check every module renders in both languages, uses only defined terms, and
links only to existing timeline chapters (needs Node.js):

```sh
node tools/smoke-test.js
```

GitHub Pages publishes from the root of `main`. Push a commit to `main`, or
merge a pull request into it, to trigger a new deployment. The repository's
**Actions** tab shows the deployment status.
