# Screenshot script — Dompet Rumah V2 (Playwright, Chromium headless)
# Usage: ~/workspace/tools/pw-venv/bin/python shots.py
# Serves app/ on localhost:8901, captures the same 4 shots as V1
# (viewport-sized, NOT full page: gate caps long side at 1280px).
import http.server, functools, threading, os, sys
from playwright.sync_api import sync_playwright

APP = os.path.expanduser('~/workspace/bounty-best-household-budget-site-20261126-1457/app')
OUT = os.path.expanduser('~/workspace/bounty-best-household-budget-site-20261126-1457/screenshots')
PORT = 8901

Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=APP)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()

SHOTS = [
    ('1-dashboard.png', '#/', 1280, 800),
    ('2-anggaran.png', '#/anggaran', 1280, 800),
    ('3-transaksi-phone.png', '#/transaksi', 390, 844),
    ('4-laporan.png', '#/laporan', 1280, 800),
]

with sync_playwright() as p:
    browser = p.chromium.launch()
    for name, route, w, h in SHOTS:
        page = browser.new_page(viewport={'width': w, 'height': h})
        page.goto(f'http://127.0.0.1:{PORT}/index.html{route}')
        page.wait_for_timeout(700)
        page.screenshot(path=os.path.join(OUT, name))
        print('shot', name, os.path.getsize(os.path.join(OUT, name)), 'bytes')
        page.close()
    browser.close()
srv.shutdown()
print('done')
