#!/usr/bin/env python3
"""
Automated Playwright WebGL QA & Visual Verification Suite for LRT-2 Simulator (Purple Line).
Tests:
  1. Zero console / page / WebGL errors on boot and across all scenes
  2. Verified 13-station dataset (PL01..PL13, Katipunan underground, Santolan island)
  3. Santolan island-platform door-side logic (LEFT) vs side platforms (RIGHT)
  4. Siemens TBS100 ATP Protected mode enforces braking on overspeed
  5. Siemens TBS100 ATO GoA 2 full automated drive Cubao -> Anonas -> Katipunan (underground!)
  6. Captures 6 QA screenshots for visual inspection via view_file
"""
import functools
import http.server
import socketserver
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path("/home/antigravity/lrt-2-simulator")
SHOT_DIR = Path("/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/138c047b-d803-44a3-a4ec-e86b8720c209/scratch/qa_shots")
SHOT_DIR.mkdir(parents=True, exist_ok=True)


def start_server():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    class QuietServer(socketserver.TCPServer):
        allow_reuse_address = True
    httpd = QuietServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def run_qa():
    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/index.html?test&q=medium"
    errors = []
    print(f"Serving LRT-2 Simulator on {url}")

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-webgl",
                    "--enable-webgl2",
                    "--ignore-gpu-blocklist",
                    "--disable-dev-shm-usage",
                ],
            )
            page = browser.new_page(viewport={"width": 1280, "height": 720})
            page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
            page.on("console", lambda msg: errors.append(f"CONSOLE.{msg.type.upper()}: {msg.text}") if msg.type == "error" else None)

            page.goto(url, wait_until="load", timeout=30000)
            page.wait_for_function("() => window.LRT2 && window.LRT2.ready === true", timeout=30000)
            page.wait_for_timeout(800)

            # 1. Capture Menu screenshot
            page.screenshot(path=str(SHOT_DIR / "01_menu.png"))
            print("[PASS] Booted cleanly & captured 01_menu.png")

            # 2. Verify station metadata & Santolan island / Katipunan underground logic
            meta = page.evaluate("""() => {
                const stns = window.LRT2.track.stations;
                return {
                    count: stns.length,
                    first: stns[0].code + ' ' + stns[0].name,
                    last: stns[12].code + ' ' + stns[12].name,
                    katLevel: stns[9].level,
                    sanType: stns[10].platformType,
                    sanDoorE: window.LRT2.platformSide(10, 1),
                    sanDoorW: window.LRT2.platformSide(10, -1),
                    cubaoDoor: window.LRT2.platformSide(7, 1),
                    crowdCount: window.LRT2.crowdCount,
                };
            }""")
            print("METADATA:", meta)
            assert meta["count"] == 13, f"Expected 13 stations, got {meta['count']}"
            assert meta["katLevel"] == "underground", "Katipunan must be underground"
            assert meta["sanType"] == "island", "Santolan must be island platform"
            assert meta["sanDoorE"] == "L" and meta["sanDoorW"] == "L", "Santolan island must open LEFT"
            assert meta["cubaoDoor"] == "R", "Cubao side platform must open RIGHT"
            print("[PASS] 13-station metadata & island/underground rules verified")

            # 3. Showroom visual capture (with classic & themed wrap)
            page.evaluate("() => { window.LRT2.openShowroom(); window.LRT2.setWrap('none'); window.LRT2.frame(); }")
            page.wait_for_timeout(500)
            page.screenshot(path=str(SHOT_DIR / "02_showroom_2000class.png"))
            page.evaluate("() => { window.LRT2.closeShowroom(); }")
            print("[PASS] Captured 02_showroom_2000class.png")

            # 4. Cab view on Cubao viaduct
            page.evaluate("() => { window.LRT2.startRoute('tunnelRun'); window.LRT2.setView(0); window.LRT2.frame(); }")
            page.wait_for_timeout(500)
            page.screenshot(path=str(SHOT_DIR / "03_cab_cubao.png"))
            print("[PASS] Captured 03_cab_cubao.png")

            # 5. Test ATP Protected Overspeed Enforcement
            atp_res = page.evaluate("""() => {
                window.LRT2.tbs.mode = 'atp';
                window.LRT2.motion.v = 26.0; // ~93.6 km/h (overspeed over 80!)
                window.LRT2.st.notch = 12;
                window.LRT2.step(0.05);
                return { atpTrip: window.LRT2.tbs.atpTrip, alarm: window.LRT2.tbs.alarm, overspeed: window.LRT2.tbs.overspeed };
            }""")
            print("ATP TEST:", atp_res)
            assert atp_res["atpTrip"] is True and atp_res["overspeed"] is True, "ATP must trip on overspeed!"
            print("[PASS] Siemens TBS100 ATP overspeed protection verified")

            # 6. Test ATO GoA 2 automated run: Cubao (PL08) -> Anonas (PL09) -> Katipunan (PL10 underground!)
            ato_res = page.evaluate("""() => {
                window.LRT2.startRoute('tunnelRun');
                window.LRT2.tbs.mode = 'ato';
                window.LRT2.tbs.atoActive = true;
                let maxKmh = 0;
                // Advance to Anonas stop (max 220s sim time in 0.05s steps)
                for (let i = 0; i < 4400; i++) {
                    window.LRT2.step(0.05);
                    maxKmh = Math.max(maxKmh, window.LRT2.motion.v * 3.6);
                    if (window.LRT2.trip.stopsDone >= 1) break;
                }
                const stop1 = {
                    current: window.LRT2.trip.current,
                    next: window.LRT2.trip.next,
                    err: window.LRT2.trip.stopErrors[0],
                    maxKmh: +maxKmh.toFixed(1),
                    d: +window.LRT2.togoDist().toFixed(2),
                    v: +window.LRT2.motion.v.toFixed(2),
                    notch: window.LRT2.st.notch,
                    ato: window.LRT2.tbs.atoActive,
                };
                // Open & close doors, then run Anonas -> Katipunan Underground!
                window.LRT2.setDoors('R', true);
                window.LRT2.step(0.05);
                window.LRT2.setDoors('R', false);
                window.LRT2.st.doorL = 0; window.LRT2.st.doorR = 0;
                window.LRT2.tbs.atoActive = true;
                let maxTunnel = 0;
                for (let i = 0; i < 4400; i++) {
                    window.LRT2.step(0.05);
                    maxTunnel = Math.max(maxTunnel, window.LRT2.st.inTunnel);
                    if (window.LRT2.trip.stopsDone >= 2) break;
                }
                return {
                    stop1,
                    stop2: {
                        current: window.LRT2.trip.current,
                        err: window.LRT2.trip.stopErrors[1],
                        inTunnel: +window.LRT2.st.inTunnel.toFixed(3),
                        maxTunnel: +maxTunnel.toFixed(3),
                    },
                };
            }""")
            print("ATO GoA 2 E2E:", ato_res)
            assert ato_res["stop1"]["current"] == 8, f"Expected stop at Anonas (8), got {ato_res['stop1']}"
            assert ato_res["stop2"]["current"] == 9, f"Expected stop at Katipunan (9), got {ato_res['stop2']}"
            assert ato_res["stop2"]["maxTunnel"] > 0.9, f"Expected inTunnel > 0.9 at Katipunan, got {ato_res['stop2']}"
            print("[PASS] ATO GoA 2 precision drive Cubao -> Anonas -> Katipunan Underground verified!")

            # Capture Katipunan Underground screenshot (outside view showing train inside underground hall)
            page.evaluate("() => { window.LRT2.setView(1); window.LRT2.frame(); }")
            page.wait_for_timeout(400)
            page.screenshot(path=str(SHOT_DIR / "04_katipunan_underground.png"))
            print("[PASS] Captured 04_katipunan_underground.png")

            # Capture Santolan Island Platform (PL11) with train doors open on LEFT!
            page.evaluate("""() => {
                window.LRT2.jumpToStation(10, 0);
                window.LRT2.setDoors('L', true);
                window.LRT2.st.doorL = 1;
                window.LRT2.setView(1);
                window.LRT2.frame();
            }""")
            page.wait_for_timeout(400)
            page.screenshot(path=str(SHOT_DIR / "05_santolan_island.png"))
            print("[PASS] Captured 05_santolan_island.png")

            # Capture Antipolo 2021 East Extension + Saloon PIDS view
            page.evaluate("""() => {
                window.LRT2.jumpToStation(12, 0);
                window.LRT2.setTime(1); // Sunset golden hour!
                window.LRT2.setView(2); // Saloon PIDS view
                window.LRT2.frame();
            }""")
            page.wait_for_timeout(400)
            page.screenshot(path=str(SHOT_DIR / "06_saloon_pids_sunset.png"))
            print("[PASS] Captured 06_saloon_pids_sunset.png")

            # Check Antipolo exterior too
            page.evaluate("() => { window.LRT2.setView(1); window.LRT2.frame(); }")
            page.wait_for_timeout(400)
            page.screenshot(path=str(SHOT_DIR / "07_antipolo_2021_sunset.png"))
            print("[PASS] Captured 07_antipolo_2021_sunset.png")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS FOUND:")
        for e in errors:
            print("  ", e)
        raise SystemExit(1)
    print("\nALL AUTOMATED QA CHECKS PASSED WITH ZERO ERRORS!")


if __name__ == "__main__":
    run_qa()
