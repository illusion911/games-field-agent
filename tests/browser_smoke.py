"""Optional browser verification. Run with Python and Playwright installed."""

import argparse
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class ProjectSite(SimpleHTTPRequestHandler):
    project_path = "/games-field-agent/"
    update_worker = False
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".webmanifest": "application/manifest+json"}

    def translate_path(self, path):
        if path.startswith(self.project_path):
            path = "/" + path[len(self.project_path):]
        return super().translate_path(path)

    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.update_worker and self.path == self.project_path + "service-worker.js":
            script = Path(self.directory, "service-worker.js").read_text(encoding="utf-8")
            body = re.sub(r"(const cacheName = `\$\{cachePrefix\})[^`]+", r"\g<1>test-update", script).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()


def ready(page):
    expect(page.get_by_role("status").filter(has_text="Ready for offline use")).to_be_visible()
    assert page.evaluate("Boolean(navigator.serviceWorker.controller)")


def board(page):
    grid = page.get_by_role("table")
    expect(grid.get_by_role("row")).to_have_count(5)
    cells = grid.get_by_role("cell")
    expect(cells).to_have_count(25)
    assert all(text == "" for text in cells.all_text_contents())
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    bounds = grid.bounding_box()
    assert abs(bounds["width"] - bounds["height"]) < 1
    assert bounds["y"] + bounds["height"] <= page.viewport_size["height"]
    copy = page.get_by_role("button", name="Copy code").bounding_box()
    assert copy["y"] + copy["height"] <= page.viewport_size["height"]
    return cells.evaluate_all("(cells) => cells.map(cell => cell.getAttribute('aria-label'))")


def verify(browser, url, screenshots):
    small = browser.new_context(viewport={"width": 320, "height": 568}, is_mobile=True,
                                has_touch=True, permissions=["clipboard-read", "clipboard-write"])
    large = browser.new_context(viewport={"width": 430, "height": 932}, is_mobile=True,
                                has_touch=True)
    first, second = small.new_page(), large.new_page()
    errors = []
    for page in [first, second]:
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        ready(page)
        expect(page.get_by_role("button", name="Resume session")).to_have_count(0)
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")

    if screenshots:
        second.screenshot(path=screenshots / "field-agent-home.png", full_page=True)

    for context in [small, large]:
        context.set_offline(True)

    # A new page in each preloaded profile proves offline navigation and generation.
    first.close()
    second.close()
    first, second = small.new_page(), large.new_page()
    for page in [first, second]:
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        ready(page)

    first.get_by_role("button", name="New session").click()
    layout = board(first)
    side = first.locator("#starting-side").inner_text()
    code = first.locator("#active-code").inner_text()
    first.get_by_role("button", name="Copy code").click()
    expect(first.get_by_text("Session code copied.")).to_be_visible()
    assert first.evaluate("navigator.clipboard.readText()") == code

    second.get_by_role("button", name="Enter code").click()
    second.get_by_role("button", name="Back").click()
    expect(second.get_by_role("button", name="New session")).to_be_visible()
    second.get_by_role("button", name="Enter code").click()
    field = second.get_by_label("Session code")
    join = second.get_by_role("button", name="Join session")
    field.fill("2-K7M4PX")
    join.click()
    expect(second.get_by_role("alert").filter(has_text="unsupported")).to_be_visible()
    if screenshots:
        second.screenshot(path=screenshots / "field-agent-enter-code.png", full_page=True)
    field.fill(code.replace("-", " ").lower())
    join.click()
    assert board(second) == layout
    expect(second.locator("#starting-side")).to_have_text(side)

    if screenshots:
        first.screenshot(path=screenshots / "field-agent-grid-small.png", full_page=True)
        second.screenshot(path=screenshots / "field-agent-grid-large.png", full_page=True)

    first.get_by_role("button", name="Home", exact=True).click()
    first.get_by_role("button", name="New session").click()
    dialog = first.get_by_role("dialog")
    expect(dialog).to_be_visible()
    dialog.get_by_role("button", name="Cancel").click()
    first.reload()
    first.get_by_role("button", name="Resume session").click()
    assert board(first) == layout
    expect(first.locator("#active-code")).to_have_text(code)

    first.get_by_role("button", name="Home", exact=True).click()
    first.get_by_role("button", name="New session").click()
    dialog.get_by_role("button", name="Replace session").click()
    expect(first.locator("#active-code")).not_to_have_text(code)
    replacement = first.locator("#active-code").inner_text()
    first.reload()
    first.get_by_role("button", name="Resume session").click()
    expect(first.locator("#active-code")).to_have_text(replacement)

    small.set_offline(False)
    ProjectSite.update_worker = True
    first.evaluate("navigator.serviceWorker.getRegistration().then(reg => reg.update())")
    first.wait_for_function(
        "async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting)"
    )
    expect(first.locator("#active-code")).to_have_text(replacement)
    assert first.evaluate("caches.keys().then(keys => keys.length)") == 2
    first.close()
    first = small.new_page()
    first.goto(url)
    first.wait_for_function("""
        async () => {
            const keys = await caches.keys();
            return keys.length === 1 && keys[0].endsWith(':test-update');
        }
    """)
    small.set_offline(True)
    first.reload()
    ready(first)
    first.get_by_role("button", name="Resume session").click()
    expect(first.locator("#active-code")).to_have_text(replacement)
    assert not errors, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel", help="Installed Chromium channel, such as msedge")
    parser.add_argument("--screenshots", type=Path)
    options = parser.parse_args()
    if options.screenshots:
        options.screenshots.mkdir(parents=True, exist_ok=True)

    root = Path(__file__).resolve().parents[1]
    handler = partial(ProjectSite, directory=root)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            url = f"http://127.0.0.1:{server.server_port}{ProjectSite.project_path}"
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel=options.channel)
                file_page = browser.new_page()
                file_page.goto((root / "index.html").as_uri())
                expect(file_page.get_by_role("link", name="localhost:8000")).to_be_visible()
                expect(file_page.get_by_role("button", name="New session")).to_have_count(0)
                file_page.close()
                verify(browser, url, options.screenshots)
                browser.close()
        finally:
            server.shutdown()

    print("Browser smoke checks passed at 320×568 and 430×932 under a repository subpath.")
