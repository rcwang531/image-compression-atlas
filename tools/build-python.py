"""Usage: python3 tools/build-python.py [id ...]     (needs numpy)

Runs every example in python/*.py in both languages and writes python/built/<id>.js,
which holds the code together with its output, so pages show results before anyone
presses Run. Fails if an example raises an error. Example files look like this:

    # %% Step title ¦ 步骤标题
    # > One or two sentences shown above the code. ¦ 代码上方的说明。
    counts = Counter(text)          # comment ¦ 注释
    show.bars(..., title="Counts ¦ 计数")

"English ¦ 中文" works in comments and inside string literals; each reader gets one side.
"""

import json
import re
import sys
import time
from pathlib import Path

root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root / "python"))
from runner import run_steps  # noqa: E402

BAR = " ¦ "


def localize(code, lang):
    """Keep one side of every "English ¦ 中文" string or comment."""
    side = lambda text: text.split(BAR)[lang]
    lines = []
    for line in code.split("\n"):
        line = re.sub(r'"([^"]*) ¦ ([^"]*)"', lambda m: '"' + m[1 + lang] + '"', line)
        if BAR in line:
            before, _, comment = line.partition("# ")
            line = before + "# " + side(comment)
        lines.append(line)
    return "\n".join(lines)


def parse(path):
    steps = []
    for block in re.split(r"^# %% ", path.read_text(encoding="utf8"), flags=re.M)[1:]:
        title, _, rest = block.partition("\n")
        note = ""
        while rest.startswith("# > "):
            line, _, rest = rest.partition("\n")
            note += line[4:]
        steps.append({"title": title.split(BAR), "note": note.split(BAR), "code": rest.strip("\n")})
    return steps


def build(path):
    steps = parse(path)
    problems = []
    for step in steps:
        if len(step["title"]) != 2 or len(step["note"]) != 2:
            problems.append(f"step '{step['title'][0]}' needs a title and note in both languages")
    outputs = []
    start = time.time()
    if not problems:
        for lang in (0, 1):
            results = run_steps([localize(s["code"], lang) for s in steps])
            outputs.append(results)
            if results[-1]["error"]:
                problems.append(results[-1]["error"])
                break
    if problems:
        return problems, 0
    seconds = (time.time() - start) / 2
    data = []
    for i, s in enumerate(steps):
        code = [localize(s["code"], 0), localize(s["code"], 1)]
        if BAR in code[0] + code[1]:
            problems.append(f"step {i + 1}: an untranslated ' ¦ ' is left in the code")
        out = [o[i]["html"] for o in outputs]
        if not out[0]:
            problems.append(f"step {i + 1} shows nothing")
        # Site convention: pairs are [Chinese, English]; identical pairs are stored once.
        pair = lambda p: p[0] if p[0] == p[1] else [p[1], p[0]]
        data.append({"title": pair(s["title"]), "note": pair(s["note"]), "code": pair(code), "out": pair(out)})
    js = f"defineCode({json.dumps(path.stem)}, {json.dumps(data, ensure_ascii=False)});\n"
    (root / "python/built" / (path.stem + ".js")).write_text(js, encoding="utf8")
    return problems, seconds


def main():
    helpers = {"show.py", "runner.py"}
    wanted = sys.argv[1:]
    files = [p for p in sorted((root / "python").glob("*.py")) if p.name not in helpers and (not wanted or p.stem in wanted)]
    failed = False
    for path in files:
        problems, seconds = build(path)
        size = (root / "python/built" / (path.stem + ".js"))
        kb = size.stat().st_size / 1024 if size.exists() else 0
        print(f"{'FAILED' if problems else 'ok':7}{path.stem:22}{seconds:5.1f}s {kb:6.0f} KB")
        for p in problems:
            failed = True
            print("       ", p)
    # The browser needs the two helpers as text (a page opened from disk cannot fetch files).
    sources = {name: (root / "python" / name).read_text(encoding="utf8") for name in sorted(helpers)}
    (root / "python/built/_helpers.js").write_text("definePythonHelpers(" + json.dumps(sources, ensure_ascii=False) + ");\n", encoding="utf8")
    if not wanted:
        ids = [p.stem for p in files]
        (root / "python/index.js").write_text("// Written by tools/build-python.py: which pages have a Python example.\nconst pythonExamples = new Set(" + json.dumps(ids) + ");\n", encoding="utf8")
    sys.exit(failed)


main()
