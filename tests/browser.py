"""Test both languages, real file handling and two independent browser sessions."""
import json
import os
from pathlib import Path
import socket
from subprocess import Popen, check_output
from tempfile import TemporaryDirectory
from time import sleep
from urllib.request import urlopen

from playwright.sync_api import sync_playwright
from workbooks import report


def inspect_demo(browser, url, live=False):
    for width, height in [(320, 764), (390, 844), (820, 1024), (1366, 960)]:
        errors, calls = [], []
        page = browser.new_page(viewport={"width": width, "height": height})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: calls.append(r.url))
        page.set_default_timeout(7500)
        page.goto(url, wait_until="networkidle")
        assert page.inner_text("#net") == "1,328.70"
        assert page.locator("#findings .issue").count() == 2
        assert page.is_hidden("#team") == live
        assert page.is_hidden("#load") == live
        assert page.locator("figure img").evaluate("e=>e.naturalWidth===1000")
        started = len(calls)
        for lang in ("ar", "en"):
            if lang == "en":
                page.click("#language")
            assert page.evaluate("document.documentElement.lang") == lang
            assert page.evaluate("document.documentElement.scrollWidth") <= width
            page.select_option("#version", "emirates")
            assert page.inner_text("#net") == "1,334.90" and page.inner_text("#unit") == "AED"
            page.select_option("#version", "legacy")
            assert page.inner_text("#net") == "1,328.70"
            page.select_option("#version", "reserve")
            assert page.inner_text("#net") == "1,285.60"
            page.click("#align")
            assert page.locator(".issue").count() == 1
            page.fill("#limit", "٤٫٠٠")
            assert page.is_disabled("#download")
            page.click("#run")
            assert page.locator(".issue").count() == 0
            page.fill("#bank", "123.456")
            page.click("#run")
            assert page.inner_text("#error") and page.is_disabled("#download")
            page.click("#reset")
            page.click("#entries summary")
            assert page.locator("#body tr").count() == 4
            with page.expect_download() as info:
                page.click("#download")
            contents = info.value.path().read_text()
            assert "ceiling,SAR,3.00" in contents and "bank,bank,SAR,-20.00" in contents
            page.click("#reset")
        assert not errors, errors
        assert all(x.startswith("blob:") or "/assets/" in x for x in calls[started:]), calls[started:]
        page.close()
        print(f"Layout, calculations, export, request checks passed at {width}px")


def review(browser, url, owner, reviewer):
    pages = [browser.new_page(), browser.new_page()]
    workbook = report()
    errors, posted = [], []
    for page, seat in zip(pages, [owner, reviewer]):
        page.set_default_timeout(7500)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: posted.append(r.post_data or "") if r.method == "POST" and not r.url.endswith("/login") else None)
        page.goto(url, wait_until="networkidle")
        page.click("#team")
        page.fill("#key", seat["key"])
        page.click("#enter")
        page.wait_for_selector("#members")
        page.click("#close")
        page.set_input_files("#file", {"name": "private-customer.xlsx", "mimeType": "application/octet-stream",
                                       "buffer": workbook})
        page.wait_for_selector("#version:disabled")
        assert page.input_value("#bank") == ""
        assert page.is_hidden("#align")
        page.fill("#bank", "1308.70")
        page.click("#run")
        assert page.locator(".issue").count() == 1
    a,b = pages
    a.click("#team")
    a.click("#submit")
    a.wait_for_selector("#requests article")
    assert a.locator("#requests button").count() == 1
    b.click("#team")
    b.wait_for_selector("#requests article")
    assert b.is_hidden("#submit")
    b.locator("#requests button").first.click()
    b.wait_for_selector("#requests strong:has-text('تمت المراجعة')")
    assert all(s not in "".join(posted) for s in ["SP-101","1308.70","private-customer","132870"])
    b.click("#exit")
    b.wait_for_selector("#login")
    b.click("#close")
    assert b.is_visible("#align")
    a.click("#refresh")
    a.wait_for_selector("#requests strong:has-text('تمت المراجعة')")
    a.once("dialog",lambda dlg: dlg.accept())
    a.locator("#requests button").click()
    a.wait_for_selector("#requests article", state="detached")
    a.click("#close")
    a.set_input_files("#file", {"name": "bad.csv","mimeType":"text/csv","buffer":b"not a statement"})
    a.wait_for_selector("#error:not(:empty)")
    assert a.is_disabled("#download")
    assert not errors, errors
    for page in pages:
        page.close()
    print("Two-seat import, approval, deletion, rejected file and logout passed")


if __name__ == "__main__":
    with TemporaryDirectory() as d, sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
        if os.getenv("DEMO_URL"):
            inspect_demo(browser, os.environ["DEMO_URL"], True)
        else:
            with socket.socket() as sock:
                sock.bind(("127.0.0.1", 0))
                port = sock.getsockname()[1]
            root=f"http://127.0.0.1:{port}"
            env={**os.environ, 'LOCAL_ONLY':'1','PORT':str(port),'DATA_DIR':d}
            def admin(*args):
                return json.loads(check_output(['node','tools/admin.mjs',*args],env=env))
            owner=admin('create')
            reviewer=admin('issue',owner['tenant'],'reviewer')
            proc=Popen(['node','server.mjs'],env=env)
            try:
                for _ in range(60):
                    try:
                        urlopen(root+'/health',timeout=1)
                        break
                    except OSError:
                        sleep(.1)
                inspect_demo(browser,root)
                review(browser,root,owner,reviewer)
            finally:
                proc.terminate()
                proc.wait()
        browser.close()
