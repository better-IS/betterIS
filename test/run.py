#!/usr/bin/env python3
"""Runs the test pages and the real extension in a headless Chrome or Brave. Exit code 0 = everything passed.

    python3 test/run.py              all three pages and the extension, one after another
    python3 test/run.py app.html     only the named ones; `extension` is the extension (separate runs can go side by side)

Each page posts its results back here when it is done, so a slow page is never cut off half way.
Set BROWSER to use another Chromium-based browser.
"""
import functools, http.server, json, os, pathlib, queue, shutil, subprocess, sys, tempfile, threading

PAGES = ('index.html', 'app.html', 'viewer.html', 'extension')
ROOT = pathlib.Path(__file__).resolve().parent.parent
BROWSERS = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
            shutil.which('chromium') or '', shutil.which('google-chrome') or '']
done = queue.Queue()


LIMIT = int(os.environ.get('LIMIT', 60))  # seconds for one page
asked = []  # what the browser has asked for, to tell a browser that never started from a test that hangs


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        asked.append(self.path.split('?')[0])
        super().do_GET()

    def do_POST(self):
        done.put(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
        self.send_response(204)
        self.end_headers()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass


def one_page(browser, port, page):
    """What the tests on a page say, or None when they do not say anything within a minute."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        said = open(pathlib.Path(profile) / 'said.txt', 'w+', errors='replace')
        run = subprocess.Popen([browser, '--headless=new', '--disable-gpu', '--no-first-run', f'--user-data-dir={profile}',
                                '--window-size=1280,900', f'http://127.0.0.1:{port}/test/{page}?report'],
                               stdout=subprocess.DEVNULL, stderr=said)
        try:
            for _ in range(LIMIT * 2):
                try:
                    return done.get(timeout=.5)
                except queue.Empty:
                    if run.poll() is not None:
                        said.seek(0)
                        print(f'== {page}: prohlížeč skončil (kód {run.returncode}): {said.read(1500)}')
                        sys.exit(1)
        finally:
            run.terminate()
            run.wait()
            said.close()


def main():
    pages = sys.argv[1:] or PAGES
    if set(pages) - set(PAGES):
        sys.exit('Neznámá stránka. Na výběr: ' + ', '.join(PAGES))
    browser = os.environ.get('BROWSER') or next((b for b in BROWSERS if b and os.access(b, os.X_OK)), None)
    if not browser:
        sys.exit('Nenašel jsem Chrome ani Brave. Nastav proměnnou BROWSER.')
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    failed = False
    for page in pages:
        if page == 'extension':
            sys.stdout.flush()
            code = subprocess.run([sys.executable, str(ROOT / 'test' / 'extension.py')], env={**os.environ, 'BROWSER': browser}).returncode
            failed = failed or code != 0
            continue
        # a browser that says nothing for a minute gets one more try, and it is written down; a test that really hangs hangs again
        for attempt in (1, 2):
            asked.clear()
            result = one_page(browser, server.server_port, page)
            if result is not None:
                break
            print(f'== {page}: {attempt}. pokus nedoběhl do minuty, prohlížeč stránku ' + ('otevřel' if f'/test/{page}' in asked else 'ani neotevřel'))
        if result is None:
            failed = True
            continue
        total = result['passed'] + len(result['failed'])
        print(f'== {page}: {result["passed"]} z {total}')
        for name, got in result['failed']:
            print(f'CHYBA {name}  → {json.dumps(got, ensure_ascii=False)[:300]}')
        failed = failed or bool(result['failed'])
    server.shutdown()
    sys.exit(1 if failed else 0)


main()
