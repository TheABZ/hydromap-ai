"""Exercise the deployed Pages site in Chrome. Pass --local for a local mirror."""

import argparse
import os
from pathlib import Path
import shutil
import time
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright

LIVE = "https://theabz.github.io/hydromap-ai/"
LOCAL = "http://127.0.0.1:4173/hydromap-ai/"
MODULES = {
    "validation": 3,
    "observations": 3,
    "resistivity": 2,
    "ambiguity": 6,
    "flow": 2,
}


def report(text, level="notice"):
    """Keep test outcomes readable on the Actions check, including on failures."""
    if os.getenv("GITHUB_ACTIONS"):
        text = str(text).replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
        print(f"::{level}::{text}")
    else:
        print(text)


def wait_for_release(request, base):
    # A push can start this job before the Pages deployment has propagated.
    pending = {
        f.relative_to("docs").as_posix(): f.read_bytes()
        for f in Path("docs").rglob("*")
        if f.is_file() and not f.name.startswith(".")
    }
    for retry in range(18):
        for name in list(pending):
            response = request.get(
                base + name, params={"check": str(time.time_ns())}, timeout=15000
            )
            if response.ok and response.body() == pending[name]:
                del pending[name]
            response.dispose()
        if not pending:
            report("All published files match docs/")
            return
        print("Waiting for Pages", list(pending))
        time.sleep(15)
    raise AssertionError(f"Stale or missing Pages assets: {list(pending)}")


def check_exports(page, mobile, start, stop):
    """Verify the downloaded contents with human-paced clicks, including touch."""
    for index in range(start, stop):
        button = page.locator("[data-save]").nth(index)
        name = button.get_attribute("aria-label")
        kind = button.get_attribute("value")
        print(name)
        try:
            with page.expect_download() as pending:
                if mobile:
                    button.tap()
                else:
                    button.click()
            download = pending.value
            raw = download.path().read_bytes()
            if kind == "png":
                assert raw.startswith(b"\x89PNG\r\n\x1a\n") and len(raw) > 5000
            elif kind == "svg":
                assert ElementTree.fromstring(raw).tag.endswith("}svg")
            else:
                assert b"THEABZBRAND" in raw and len(raw.splitlines()) > 4
            download.delete()
        except Exception as exc:
            raise AssertionError(
                f"{name}: {exc} {page.locator('#toast').text_content()}"
            ) from exc
        # Chrome can drop repeated download requests during rapid bursts.
        time.sleep(0.4)
    return stop - start


def check(browser, base, device, width, height):
    mobile = device == "mobile"
    errors = []

    def error(msg):
        print("Browser error:", msg)
        errors.append(msg)

    def new_page():
        tab = browser.new_page(
            viewport={"width": width, "height": height},
            is_mobile=mobile,
            has_touch=mobile,
        )
        tab.set_default_timeout(12000)
        tab.on("pageerror", lambda e: error(str(e)))
        tab.on(
            "response", lambda r: error((r.status, r.url)) if r.status >= 400 else None
        )
        tab.on("console", lambda msg: error(msg.text) if msg.type == "error" else None)
        return tab

    page = new_page()

    def press(selector):
        el = page.locator(selector)
        if mobile:
            el.tap()
        else:
            el.click()

    def capture(name):
        page.evaluate("scrollTo(0,0)")
        page.screenshot(
            path=f"screenshots/{device}-{name}.png",
            animations="disabled",
            full_page=True,
        )

    try:
        response = page.goto(base)
        print(device, response.status, page.url)
        assert response.ok and page.url.split("#")[0] == base
        expect(page.locator(".stats")).to_contain_text("0.668")
        press("#guide")
        expect(page.locator("details:not([open])")).to_have_count(0)
        page.locator("summary").first.click()
        page.locator('[data-set=fold][value="4"]').press("Enter")
        expect(page.locator('[data-set=fold][value="4"]')).to_be_focused()
        expect(page.locator("details").first).not_to_have_attribute("open", "")
        press("#guide")
        scenarios = {}
        for tab, n in MODULES.items():
            if tab != "validation":
                press(f'a[href="#{tab}"]')
            expect(page.locator("nav [aria-current]")).to_have_attribute(
                "href", "#" + tab
            )
            expect(page.locator("svg.plot")).to_have_count(n)
            if tab == "validation":
                press('[data-compare="spatial_15km_buffer2"]')
                expect(page.locator(".stats")).to_contain_text("−0.422")
                expect(page.locator(".legend")).to_contain_text("Excluded 1")
                page.select_option("[data-key=site]", "8")
                expect(page.locator(".inspect")).to_contain_text("1.255")
            elif tab == "observations":
                expect(page.locator("tbody tr")).to_have_count(37)
                page.fill("[data-key=s]", "0")
                expect(page.locator(".formula").first).to_be_hidden()
                expect(page.locator("[data-key=s] + .field-error")).to_be_visible()
                page.fill("[data-key=s]", "6.7")
                page.fill("[data-key=q]", "2")
                expect(page.locator(".formula").first).to_contain_text("25.79")
                press("[data-set=mode][value=sites]")
                expect(page.locator("tbody tr")).to_have_count(36)
            elif tab == "resistivity":
                page.fill("[data-key=h]", "0")
                expect(page.locator("#invert")).to_be_disabled()
                expect(page.locator("svg.plot").first).to_be_hidden()
                page.fill("[data-key=h]", "10")
                press("#invert")
                expect(page.locator("#solver")).to_contain_text("Converged")
                page.reload()
                expect(page.locator("#solver")).to_contain_text("626.348")
            elif tab == "ambiguity":
                plot = page.locator("svg.plot").first
                action = plot.tap if mobile else plot.click
                action(position={"x": 105, "y": 150})
                assert "i=" in page.url and "j=" in page.url
                expect(page.locator(".reading")).to_have_count(6)
            else:
                expect(page.locator(".stats")).to_contain_text("50.000")
                page.locator("summary").last.click()
                press("[data-set=grid][value=heterogeneous]")
                expect(page.locator(".stats")).to_contain_text("80.796")
                expect(page.locator("details").last).to_have_attribute("open", "")
                page.locator("summary").last.click()
            for theme in ["light", "dark"]:
                expect(page.locator("html")).to_have_attribute("data-theme", theme)
                assert page.evaluate(
                    "document.documentElement.scrollWidth <= innerWidth"
                )
                capture(tab + "-" + theme)
                press("#theme")
            expect(page.locator("[data-save]")).to_have_count(n * 3)
            scenarios[tab] = page.url
        assert not errors, errors
        report(f"{device}: five interactive modules and both themes passed at {base}")
        count = 0
        # Reopen shared scenarios in fresh browser contexts. Keep each download
        # session to at most three charts, including the six-field ambiguity lab.
        for tab, url in scenarios.items():
            total = MODULES[tab] * 3
            for start in range(0, total, 9):
                replay = new_page()
                try:
                    assert replay.goto(url).ok
                    expect(replay.locator("[data-save]")).to_have_count(total)
                    if tab == "resistivity":
                        expect(replay.locator("#solver")).to_contain_text("Converged")
                    expect(replay).to_have_url(url)
                    count += check_exports(replay, mobile, start, min(start + 9, total))
                except Exception as exc:
                    replay.screenshot(
                        path=f"screenshots/{device}-{tab}-export-failure.png"
                    )
                    raise AssertionError(
                        f"{tab} exports after {count} downloads: {exc}"
                    ) from exc
                finally:
                    replay.close()
        assert count == 48 and not errors, errors
        report(
            f"{device} {width}×{height}: HTTP {response.status}, 5 modules, 2 themes, {count} exports, no browser errors"
        )
    except Exception as exc:
        report(
            f"{device} {page.url}: {type(exc).__name__} {str(exc)[:1500]} {errors[:3]}",
            "error",
        )
        print(page.url, page.locator("body").inner_text()[:500])
        capture("failure")
        raise
    finally:
        page.close()


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--local", action="store_true")
    base = LOCAL if args.parse_args().local else LIVE
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=shutil.which("google-chrome") or shutil.which("chromium")
        )
        print("Chrome", browser.version)
        wait_for_release(p.request.new_context(), base)
        failures = []
        for viewport in [("desktop", 1440, 960), ("mobile", 390, 844)]:
            try:
                check(browser, base, *viewport)
            except Exception as exc:
                failures.append(exc)
        if failures:
            raise ExceptionGroup("Live browser checks failed", failures)
        browser.close()
