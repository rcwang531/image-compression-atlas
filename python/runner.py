"""Runs the steps of one example and returns what each step printed and drew, as HTML.

Used in two places: in the reader's browser (code-lab.js) and by tools/build-python.py.
"""

import contextlib
import html
import traceback

import show


class _Printed:
    """Collects print() text in the same list as the pictures, so the order is kept."""

    def write(self, text):
        page = show._page
        if page and page[-1].startswith("<pre>"):
            page[-1] = page[-1][:-6] + html.escape(text) + "</pre>"
        elif text.strip("\n"):
            page.append("<pre>" + html.escape(text) + "</pre>")

    def flush(self):
        pass


def run_steps(steps):
    """steps: list of code strings sharing one namespace. Stops at the first error."""
    names = {"__name__": "__main__"}
    results = []
    for i, code in enumerate(steps):
        show._page = []
        error = ""
        try:
            with contextlib.redirect_stdout(_Printed()):
                exec(compile(code, f"step {i + 1}", "exec"), names)
        except BaseException as problem:
            lines = [f for f in traceback.extract_tb(problem.__traceback__) if f.filename.startswith("step ")]
            where = f"{lines[-1].filename}, line {lines[-1].lineno}: " if lines else ""
            if isinstance(problem, SyntaxError):
                where = f"{problem.filename}, line {problem.lineno}: "
            error = f"{where}{type(problem).__name__}: {problem}"
        results.append({"html": "".join(show._page), "error": error})
        show._page = None
        if error:
            break
    return results
