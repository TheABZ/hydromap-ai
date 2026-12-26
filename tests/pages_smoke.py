"""Exercise the deployed Pages site in Chrome. Pass --local for a local mirror."""

import argparse
import os
import shutil
import time
from pathlib import Path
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


def check_upgrades(page, mobile, press, capture):
    """Exercise both import routes without sending field measurements to Pages."""

    def verify_csv(title, *terms):
        with page.expect_download() as event:
            press(f'button[aria-label="Download {title} CSV"]')
        download = event.value
        raw = download.path().read_text()
        assert "THEABZBRAND" in raw and all(term in raw for term in terms)
        assert "Ondo" not in raw
        download.delete()

    def themes(name):
        for theme in ("light", "dark"):
            expect(page.locator("html")).to_have_attribute("data-theme", theme)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not page.locator("svg.plot").evaluate_all(
                "plots => plots.some(p => /NaN|Infinity|undefined/.test(p.innerHTML))"
            )
            capture(name + "-" + theme)
            press("#theme")

    def upload(kind, csv, paste=False):
        press(f'[data-upload="{kind}"]')
        if paste:
            page.fill("#csv-text", csv)
        else:
            page.set_input_files(
                "#csv-file",
                {
                    "name": "measurements.csv",
                    "mimeType": "text/csv",
                    "buffer": csv.encode(),
                },
            )
        press("#apply-csv")
        expect(page.locator("dialog")).to_have_count(0)

    press("[data-set=well][value=on]")
    expect(page.locator(".well-summary")).to_contain_text("Drawdown")
    press("[data-set=grid][value=uniform]")
    expect(page.locator("#thiem")).to_contain_text("0.937 m")
    expect(page.locator("#thiem")).to_contain_text("0.946 m")
    press("[data-set=grid][value=heterogeneous]")
    expect(page.locator(".well-summary")).to_contain_text("Drawdown")
    expect(page.locator("#thiem")).to_have_count(0)
    press("[data-set=vectors][value=on]")
    expect(page.locator(".vectors path").first).to_be_visible()
    for k, v in [("wx", "72"), ("wy", "63"), ("rate", "95")]:
        page.locator(f"[data-key={k}]").fill(v)
    expect(page.locator(".well-summary")).to_contain_text("95 m³/day")
    expect(page.locator(".well-summary")).to_contain_text("71.25, 63.75")
    expect(page.locator(".well")).to_have_count(1)
    themes("pumping")
    verify_csv("Hydraulic head", "qx_m2_day", "withdrawal_m3_day", "drawdown_m")
    plot = page.locator(".flow-maps svg.plot").first
    action = plot.tap if mobile else plot.click
    action(position={"x": 130, "y": 85})
    expect(page.locator(".well-summary")).not_to_contain_text("71.25, 63.75")
    page.locator("[data-key=rate]").fill("-65")
    expect(page.locator(".well-summary")).to_contain_text("Rise")
    page.reload()
    expect(page.locator(".well-summary")).to_contain_text("-65")
    press('a[href="#validation"]')
    press("#jump-grid")
    press("#grid-form button")
    expect(page.locator("#grid-results .finding")).to_contain_text("2 of 4")
    themes("grid-ondo")
    page.select_option("[data-key=scenario]", "malawi")
    expect(page.locator(".source")).to_contain_text("100 tests · 95 rounded locations")
    page.select_option("[data-key=scheme]", "buffered")
    expect(page.locator(".stats")).to_contain_text("−0.040")
    page.reload()
    expect(page.locator(".stats")).to_contain_text("−0.040")
    themes("malawi-validation")
    press('a[href="#observations"]')
    expect(page.locator("tbody tr")).to_have_count(100)
    themes("malawi-observations")
    verify_csv(
        "Source records",
        "10.5281/zenodo.15800110",
        "CC BY 4.0",
        "Source row",
        "Stabilised",
    )
    press("[data-set=mode][value=sites]")
    expect(page.locator("tbody tr")).to_have_count(95)
    press('a[href="#validation"]')
    expect(page.locator("#app")).to_have_attribute("data-tab", "validation")
    for scenario in ("alluvial", "ridge"):
        page.select_option("[data-key=scenario]", scenario)
        expect(page.locator(".source")).to_contain_text("60 sites")
        expect(page.locator("[data-key=scenario]")).to_have_value(scenario)
        page.select_option("[data-key=scheme]", "buffered")
        expect(page.locator(".legend")).to_contain_text("Excluded 3")
        expect(page.locator("[data-key=model] option")).to_have_count(2)
    themes("ridge")
    csv = """x,y,discharge,drawdown,elevation,geology,total_depth,screen_length
0,0,2,4,99,"Sand, fine",50,53
0,0,4,6,102,Clay,60,20
100,160,0.1,,20,Clay,40,10
140,260,3,8,25,Rock,50,12
300,240,8,10,56,Rock,80,34
480,10,4,5,23,Sand,90,6
520,800,2,5,22,<img>,90,6
600,500,5,5,10,Sand,77,5"""
    press("[data-upload=boreholes]")
    page.fill("#csv-text", "x,y,discharge\n1,2,-4")
    press("#apply-csv")
    expect(page.locator("#import-status")).to_contain_text("invalid discharge")
    press("dialog [value=cancel]")
    upload("boreholes", csv)
    expect(page.locator(".source")).to_contain_text("7 sites")
    for design in ("random", "block", "buffered"):
        page.select_option("[data-key=scheme]", design)
        expect(page.locator(".stats")).to_contain_text("RMSE")
    page.select_option("[data-key=model]", "mean")
    expect(page.locator("td.selected")).to_have_count(1)
    assert "Sand" not in page.url
    themes("local-validation")
    verify_csv("Borehole sites", "Custom boreholes", "Training mean", "nearest_train_m")
    press("#jump-grid")
    press("#grid-form button")
    expect(page.locator("#grid-results .finding")).to_be_visible()
    themes("grid-check")
    verify_csv("Error by grid position", "offset_x_blocks", "training_n", "idw_rmse_ls")
    page.fill("#grid-form [name=buffer]", "25")
    expect(page.locator("#grid-results .finding")).to_have_count(0)
    press('a[href="#observations"]')
    expect(page.locator("tbody tr")).to_have_count(8)
    expect(page.locator("tbody tr").first).to_contain_text("43.20")
    expect(page.locator("#app")).to_contain_text("Screen length exceeds total depth")
    expect(page.locator("#app img")).to_have_count(0)
    themes("local-observations")
    verify_csv(
        "Source records", "43.2", "Sand, fine", "Screen length exceeds total depth"
    )
    press("[data-set=mode][value=sites]")
    expect(page.locator("tbody tr")).to_have_count(7)
    upload("boreholes", "0,0,5\n200,40,2\n400,50,4", paste=True)
    expect(page.locator("tbody tr")).to_have_count(3)
    press("[data-clear=boreholes]")
    expect(page.locator("tbody tr")).to_have_count(37)
    press('a[href="#resistivity"]')
    measurements = "spacing,rho_a\n1,90\n3,91\n5,94\n10,111\n20,181\n50,310\n120,490"
    upload("sounding", measurements, paste=True)
    press("#invert")
    expect(page.locator("#solver")).to_contain_text("7 distinct spacings")
    press("[data-set=array][value=schlumberger]")
    upload("sounding", measurements)
    press("#invert")
    expect(page.locator("#solver")).to_contain_text("7 distinct spacings")
    themes("sounding")
    verify_csv("Schlumberger response", "Local sounding", "MN/AB", "log_error")
    press("[data-set=earth][value=three]")
    for preset in ("A", "Q", "K", "H"):
        press(f"[data-set=preset][value={preset}]")
        expect(page.locator("#solver")).to_contain_text(preset + " curve")
    page.fill("[data-key=h2]", "14")
    expect(page.locator("svg.plot")).to_have_count(2)
    themes("three-layer")
    verify_csv("Schlumberger response", "(H)", "10, 14")
    page.reload()
    expect(page.locator(".kicker")).to_contain_text("Synthetic")
    expect(page.locator("#solver")).to_contain_text("H curve")
    press("[data-upload=sounding]")
    with page.expect_download() as event:
        press("dialog a[download]")
    example = event.value
    csv = example.path().read_text()
    assert csv == Path("docs/examples/schlumberger-synthetic.csv").read_text()
    example.delete()
    press("dialog [value=cancel]")
    upload("sounding", csv)
    expect(page.locator("#app")).to_contain_text("MN/2 from each row")
    for key, value in [("r1", "150"), ("r2", "500"), ("h", "10")]:
        page.fill(f"[data-key={key}]", value)
    press("#invert")
    expect(page.locator("#solver")).to_contain_text("12.031")
    expect(page.locator("#solver")).to_contain_text("0.777")
    themes("weighted")
    verify_csv(
        "Schlumberger response",
        "sigma_log",
        "geometric_factor_m",
        "standardized_error",
        "MN/2 per reading",
    )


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
            press("#references summary")
            expect(page.locator("#references a").first).to_be_visible()
            assert page.locator("#references a").evaluate_all(
                "links => links.every(link => link.protocol === 'https:')"
            )
            for theme in ["light", "dark"]:
                expect(page.locator("html")).to_have_attribute("data-theme", theme)
                assert page.evaluate(
                    "document.documentElement.scrollWidth <= innerWidth"
                )
                capture(tab + "-" + theme)
                press("#theme")
            press("#references summary")
            expect(page.locator("[data-save]")).to_have_count(n * 3)
            scenarios[tab] = page.url
        assert not errors, errors
        report(f"{device}: five interactive modules and both themes passed at {base}")
        check_upgrades(page, mobile, press, capture)
        # Force a dataset change in the same task as fragment navigation.
        # A fresh load ensures the selected survey must run in a new worker.
        page.goto(base + "?scenario=malawi#observations")
        expect(page.locator("tbody tr")).to_have_count(100)
        page.evaluate(
            """() => {
              document.querySelector('a[href="#validation"]').click();
              const select = document.querySelector('[data-key=scenario]');
              select.value = 'alluvial';
              select.dispatchEvent(new Event('change', {bubbles: true}));
            }"""
        )
        expect(page.locator('#app[data-tab="validation"] .source')).to_contain_text(
            "60 sites"
        )
        expect(page.locator("[data-key=scenario]")).to_have_value("alluvial")
        assert not errors, errors
        report(
            f"{device}: both import routes, synthetic surveys, both arrays, three layers, pumping, injection, grid sensitivity, weighted sounding, Malawi step tests, source guides, Thiem comparison, 8 extra CSV exports and 1 example download passed"
        )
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
            except Exception as exc:  # noqa: BLE001 - report both viewports before raising the group
                failures.append(exc)
        if failures:
            raise ExceptionGroup("Live browser checks failed", failures)
        browser.close()
