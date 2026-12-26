from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from threading import Thread
from playwright.sync_api import sync_playwright
from workbooks import report


def run():
    host = partial(SimpleHTTPRequestHandler, directory="web")
    with ThreadingHTTPServer(("127.0.0.1", 0), host) as http, sync_playwright() as p:
        Thread(target=http.serve_forever, daemon=True).start()
        browser = p.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
        page = browser.new_page()
        page.goto(f"http://127.0.0.1:{http.server_port}/ledger.mjs")
        page.evaluate("document.body.replaceChildren(document.createElement('input')); document.querySelector('input').type='file'")
        for modern in (False, True):
            for reserve in (False, True):
                for variant in ("", "formula", "duplicate", "extra", "macro"):
                    page.set_input_files("input", {"name": "fixture.xlsx", "mimeType": "application/octet-stream",
                                                   "buffer": report(modern, reserve, variant)})
                    status = page.evaluate("""async () => {
                      const {readFile}=await import('./import.mjs'), {reconcile}=await import('./ledger.mjs')
                      try{return reconcile(await readFile(document.querySelector('input').files[0])).net}
                      catch(e){return e.message}
                    }""")
                    expected = ("formula" if variant == "formula" else "workbook") if variant else (128560 if reserve else 132870)
                    assert status == expected, (status, expected)
        print("20 workbook checks passed")
        browser.close()
        http.shutdown()


if __name__ == "__main__":
    run()
