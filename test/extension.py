#!/usr/bin/env python3
"""Drives the real extension in a throwaway Chrome or Brave, with a real mouse. Exit code 0 = everything passed.

    python3 test/extension.py

The browser has an empty profile and no network, so nothing reaches IS; the data are made up and put into the extension's storage.
It covers what the test pages cannot: the manifest, the rules of an extension page, two tabs, and what happens during a click.
Set BROWSER to use another Chromium-based browser.
"""
import http.server, json, os, pathlib, select, shutil, ssl, subprocess, sys, tempfile, threading, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
BROWSERS = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
            shutil.which('chromium') or '', shutil.which('google-chrome') or '']
PAGES = ['', 'terminy', 'testy', 'rozvrh', 'predmety', 'znamky', 'soubory', 'eduroam', 'kampus', 'dokumenty', 'konto', 'ALG']
results = []


def check(name, ok, got=None):
    results.append((name, bool(ok), got))


class Browser:
    """Chrome spoken to through a pipe (the DevTools protocol), which is the only way it takes an unpacked extension."""

    def __init__(self, binary, profile, hosts='', more=()):
        self.said = open(pathlib.Path(profile) / 'said.txt', 'w+', errors='replace')
        to_read, self.to = os.pipe()
        self.source, from_write = os.pipe()

        def pipes():  # Chrome reads from descriptor 3 and writes to 4
            a, b = os.dup(to_read), os.dup(from_write)
            a, b = os.dup(a), os.dup(b)
            os.dup2(a, 3)
            os.dup2(b, 4)
        self.run = subprocess.Popen(
            [binary, '--headless=new', '--no-first-run', '--disable-gpu', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
             f'--host-resolver-rules={hosts}MAP * ~NOTFOUND', '--window-size=1280,900', f'--user-data-dir={profile}', *more],
            preexec_fn=pipes, close_fds=False, stdout=subprocess.DEVNULL, stderr=self.said)
        os.close(to_read)
        os.close(from_write)
        self.last, self.rest, self.events = 0, b'', []

    def call(self, method, session=None, **params):
        self.last += 1
        message = {'id': self.last, 'method': method, 'params': params}
        if session:
            message['sessionId'] = session
        os.write(self.to, json.dumps(message).encode() + b'\0')
        until = time.time() + 10
        while True:
            while b'\0' not in self.rest:
                if not select.select([self.source], [], [], max(0, until - time.time()))[0]:
                    raise TimeoutError(f'{method}: prohlížeč neodpověděl do 10 s')
                got = os.read(self.source, 1 << 20)
                if not got:
                    self.said.seek(0)
                    raise ConnectionError('prohlížeč skončil: ' + self.said.read(1500))
                self.rest += got
            line, self.rest = self.rest.split(b'\0', 1)
            answer = json.loads(line)
            if answer.get('id') == self.last:
                if 'error' in answer:
                    raise RuntimeError(f'{method}: {answer["error"]["message"]}')
                return answer['result']
            if 'method' in answer:
                self.events.append(answer)

    def close(self):
        self.run.terminate()
        self.run.wait()
        self.said.close()


class Tab:
    def __init__(self, browser, url, width=1280, height=900, motion=True, before=''):
        self.browser = browser
        self.target = browser.call('Target.createTarget', url='about:blank')['targetId']
        self.session = browser.call('Target.attachToTarget', targetId=self.target, flatten=True)['sessionId']
        for domain in ('Page', 'Runtime', 'Log'):
            self.call(domain + '.enable')
        self.call('Emulation.setDeviceMetricsOverride', width=width, height=height, deviceScaleFactor=1, mobile=False)
        self.call('Emulation.setFocusEmulationEnabled', enabled=True)
        self.call('Emulation.setEmulatedMedia', features=[{'name': 'prefers-reduced-motion', 'value': 'no-preference' if motion else 'reduce'}])
        if before:
            self.call('Page.addScriptToEvaluateOnNewDocument', source=before)
        self.call('Page.navigate', url=url)

    def call(self, method, **params):
        return self.browser.call(method, self.session, **params)

    def js(self, code):
        """The value of an expression; it may use await, and the modules of the extension through `app('render')`."""
        code = "(async () => { const app = name => import('/app/' + name + '.js'); return (" + code + '); })()'
        got = self.call('Runtime.evaluate', expression=code, awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in got:
            raise RuntimeError(got['exceptionDetails'].get('exception', {}).get('description', 'chyba v kódu testu'))
        return got['result'].get('value')

    def wait(self, code, seconds=5):
        until = time.time() + seconds
        while time.time() < until:
            if self.js(f'!!(await ({code}))'):
                return True
            time.sleep(.03)
        return False

    def go(self, page):
        self.js(f'location.hash = {json.dumps(page)}')
        self.still()

    def still(self):
        """The page slides in after a change; places are measured only when it rests."""
        self.wait("!document.querySelector('#view').getAnimations().length")

    def place(self, selector, index=0):
        """The middle of an element, scrolled into sight."""
        return self.js(f"""(() => {{ const e = document.querySelectorAll({json.dumps(selector)})[{index}]; let r = e.getBoundingClientRect();
            if (r.top < 80 || r.bottom > innerHeight - 10) {{ e.scrollIntoView({{ block: 'center' }}); r = e.getBoundingClientRect(); }}
            return [r.x + r.width / 2, r.y + Math.min(r.height / 2, 30)]; }})()""")

    def mouse(self, kind, x, y, down):
        self.call('Input.dispatchMouseEvent', type=kind, x=x, y=y, button='left', buttons=int(down), clickCount=1)

    def click(self, selector, index=0):
        x, y = self.place(selector, index)
        self.mouse('mouseMoved', x, y, False)
        self.mouse('mousePressed', x, y, True)
        self.mouse('mouseReleased', x, y, False)

    def drag(self, start, end):
        self.mouse('mouseMoved', *start, False)
        self.mouse('mousePressed', *start, True)
        for i in range(1, 9):
            self.mouse('mouseMoved', start[0] + (end[0] - start[0]) * i / 8, start[1] + (end[1] - start[1]) * i / 8, True)
        self.mouse('mouseReleased', *end, False)

    def close(self):
        self.browser.call('Target.closeTarget', targetId=self.target)


# made-up data, read a minute ago; dates are counted from today, so the test does not rot
SEED = """(async () => { const day = n => { const d = new Date(Date.now() + n * 864e5); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
  const term = (id, n, o) => ({ id, iso: day(n) + 'T10:00', code: 'EBC-ALG', kind: 'zkouška', where: 'Q01', taken: '3/20', ...o });
  await chrome.storage.local.set({ data: { schema: 2, at: new Date(Date.now() - 6e4).toISOString(), studium: '1', obdobi: '2', program: 'Zkušební program', warnings: [], done: [], outlines: [],
    subjects: [{ code: 'EBC-ALG', name: 'Algoritmizace & <u>', points: 8, tests: [{ n: 'Zápočet', v: 4, m: 8 }] }, { code: 'EBC-PS', name: 'Sítě', points: null, tests: [] }],
    terms: [term('4', 20, { canCancel: true })], open: Array.from({ length: 24 }, (_, i) => term('o' + i, 30 + i, { canRegister: true, code: i % 2 ? 'EBC-PS' : 'EBC-ALG' })),
    week: ['Po', 'Út', 'St', 'Čt', 'Pá'].map(d => ({ d, from: '9:00', to: '10:50', code: 'EBC-ALG', type: 'Přednáška', room: 'Q01', note: '' })), since: day(-30), valid: day(90),
    files: [1, 2, 3].map(i => ({ code: 'EBC-ALG', folder: '1', dok: String(i), name: 'Přednáška & <i>' + i + '</i>', date: day(-i), type: 'pdf' })), quizzes: [{ code: 'EBC-ALG', name: 'Test 1', time: '20 min' }],
    times: { hourly: Date.now(), daily: Date.now() } } }); return true; })()"""
ORDER = "[...document.querySelectorAll('.board .w')].map(e => e.dataset.w).join(' ')"
PDF = ('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n'
       '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R/Size 4>>\n%%EOF')


def first_opening(browser, url):
    tab = Tab(browser, url)
    check('první otevření přivítá', tab.wait("document.querySelector('dialog.hi')?.open"))
    check('bez sítě řekne, že se k IS nepřipojil', tab.wait("(await app('state')).state.offline === 'error'"), tab.js("(await app('state')).state.status"))
    check('verze v manifestu a v kódu je stejná', *tab.js("(async () => { const { VERSION, BUILD } = await app('notices'); return [VERSION === BUILD, [VERSION, BUILD]]; })()"))
    # the bar under the button has the colour of the window, so it must not move: its edges would show
    bar = tab.js("""(() => { const hi = document.querySelector('dialog.hi'), bar = hi.querySelector('.acts'), all = hi.getAnimations({ subtree: true }), seen = [];
        for (let ms = 2600; ms <= 3400; ms += 50) { for (const a of all) { a.pause(); a.currentTime = ms; } const s = getComputedStyle(bar); seen.push(s.transform + ' ' + s.opacity + ' ' + (bar.offsetWidth - hi.clientWidth)); }
        for (const a of all) a.play(); return [...new Set(seen)]; })()""")
    check('při uvítání se hýbe jen tlačítko, ne pruh pod ním', bar == ['none 1 0'], bar)
    tab.js("document.querySelector('dialog.hi [data-no]').click()")
    check('uvítání se zavře a nic po něm nezůstane', tab.wait("!document.querySelector('dialog, .hibye')"), tab.js("document.querySelectorAll('dialog, .hibye').length"))
    tab.js(SEED)
    check('uložená data se ukážou i v už otevřené záložce', tab.wait("!!(await app('state')).state.data"))
    tab.close()


def every_page(browser, url):
    for width in (1280, 390):
        tab = Tab(browser, url, width, motion=False)
        tab.wait("document.querySelector('.board')")
        for page in PAGES:
            tab.go(page)
            head = tab.js("document.querySelector('#view h1, #view .camp')?.textContent")
            broken = tab.js(r"document.body.innerHTML.match(/.{0,40}(\[object|undefined|NaN).{0,20}/)?.[0]")
            check(f'stránka #{page} se vykreslí celá ({width} px)', head and not broken, broken)
            wide = tab.js("document.documentElement.scrollWidth - innerWidth")
            check(f'stránka #{page} nepřetéká do strany ({width} px)', wide <= 0, wide)
        tab.go('soubory')
        check(f'značky v textu z IS zůstanou textem ({width} px)', tab.js("document.querySelector('#view').textContent.includes('Přednáška & <i>1</i>') && !document.querySelector('#view .t i, #view u')"))
        tab.close()


def clicking(browser, url):
    tab = Tab(browser, url)
    tab.wait("document.querySelector('.board')")
    for page in ('terminy', 'rozvrh', ''):
        link = f'#side .nav[href="#{page}"]'
        tab.click(link)
        # the ripple lasts half a second; what matters is how it looks once the menu is drawn again
        opened = tab.wait(f"document.querySelector({json.dumps(link)}).getAttribute('aria-current') === 'page'")
        rip = tab.js(f"(() => {{ const e = document.querySelector({json.dumps(link)}), c = getComputedStyle(e); return [!!e.querySelector('.rip'), c.overflow, c.position]; }})()")
        check(f'efekt stisku v menu zůstane v tlačítku (#{page})', rip == [True, 'hidden', 'relative'], rip)
        check(f'klik v menu otevře stránku (#{page})', opened and tab.js('location.hash.slice(1)') == page)
    check('efekt stisku zmizí', tab.wait("!document.querySelector('.rip')"))
    tab.click('#me')
    for language, title in (('en', 'Overview'), ('cs', 'Přehled')):
        tab.click(f'#menu [data-lang={language}]')
        time.sleep(.1)
        now = tab.js("[document.querySelector('#menu').matches(':popover-open'), document.querySelector('#view h1').textContent, document.querySelector('#menu [data-lang][aria-pressed=true]').dataset.lang]")
        check(f'změna jazyka nechá menu otevřené ({language})', now == [True, title, language], now)
    tab.click('#menu a[href="#eduroam"]')
    check('výběr stránky menu zavře', tab.wait("!document.querySelector('#menu').matches(':popover-open')") and tab.js('location.hash') == '#eduroam')
    tab.go('terminy')
    for to in ('list', 'rows'):
        button = f'[data-layout="terms:{to}"]'
        x, y = tab.place(button)
        tab.click(button)
        time.sleep(.05)
        now = tab.js(f"(() => {{ const r = document.querySelector({json.dumps(button)}).getBoundingClientRect(); return r.y + Math.min(r.height / 2, 30); }})()")
        check(f'přepínač zobrazení po kliknutí neuskočí ({to})', abs(now - y) < 2, [y, now])
    tab.click('#view [data-act="prihlasit"]', 5)
    check('klik na termín se jen zeptá', tab.js("document.querySelectorAll('dialog[open] [data-yes]').length") == 1)
    tab.click('dialog [data-no]')
    check('otázka jde zavřít', tab.wait("!document.querySelector('dialog')"))
    kept = tab.js("""(async () => { const { render } = await app('render'), b = document.querySelectorAll('#view [data-act="prihlasit"]')[9]; scrollTo(0, 400); b.focus({ preventScroll: true }); const y = scrollY;
        for (let i = 0; i < 20; i++) render(); return [y > 0, scrollY === y, document.activeElement === b]; })()""")
    check('překreslení nechá posun i fokus', kept == [True, True, True], kept)
    tab.go('rozvrh')
    week = tab.js("document.querySelector('.weeknav b').textContent")
    tab.click('[data-week="1"]')
    check('šipka v rozvrhu ukáže další týden', tab.js("document.querySelector('.weeknav b').textContent") != week)
    tab.go('')
    tab.click('#edit')
    was = tab.js(ORDER)
    a, b = (tab.js(f"(() => {{ scrollTo(0, 0); const r = document.querySelectorAll('.board .w')[{i}].getBoundingClientRect(); return [r.x + r.width / 2, r.y + 30]; }})()") for i in (0, 1))
    tab.drag(a, [b[0], b[1] + 10])
    moved = tab.js(ORDER)
    check('dlaždice jde přetáhnout myší', moved != was and sorted(moved.split()) == sorted(was.split()), [was, moved])
    check('dlaždice zůstane na místě i po překreslení', tab.js(f"(async () => {{ const {{ render }} = await app('render'); render(); render(); return {ORDER}; }})()") == moved)
    tab.js('window.before = true')
    tab.call('Page.reload')
    tab.wait("!window.before && document.querySelector('.board')")
    check('a i po novém otevření', tab.js(ORDER) == moved, [moved, tab.js(ORDER)])
    tab.js("window.fetch = () => new Promise(() => {})")
    tab.click('#sync')
    check('při obnovování je dole bublina s kolečkem', tab.wait("document.querySelector('.working .ring') && document.querySelector('.working .wt').textContent", 2), tab.js("document.querySelector('.working')?.outerHTML"))
    tab.close()


def two_tabs(browser, url):
    a, b = Tab(browser, url), Tab(browser, url)
    for tab in (a, b):
        tab.wait("(await app('state')).state.data")
    count = "(async () => { const { state } = await app('state'); return [state.terms.length, state.open.length]; })()"
    was = b.js(count)
    a.js("(await app('signup')).settle('prihlasit', 'o3')")
    check('přihlášku z jedné záložky ukáže i druhá', b.wait(f"({count}).then(x => x[0] === {was[0] + 1} && x[1] === {was[1] - 1})"), [was, b.js(count)])
    b.js("(await app('load')).refresh()")
    check('nepovedené načtení data nesmaže', b.js(count) == [was[0] + 1, was[1] - 1], b.js(count))
    b.js("(await app('load')).forget()")
    check('smazání dat v jedné záložce platí i ve druhé', a.wait("(await app('state')).state.data === null"))
    a.close()
    b.close()


def viewer(browser, url):
    fake = 'const real = window.fetch; window.fetch = (u, o) => String(u).startsWith("https://is.") ? Promise.resolve(new Response(' + json.dumps(PDF) + ')) : real(u, o);'
    tab = Tab(browser, url.replace('app.html', 'viewer.html?d=1&f=2&n=x.pdf'), before=fake)
    check('prohlížeč souborů vykreslí PDF', tab.wait("document.querySelector('#pages')?.textContent === '/ 1' && document.querySelectorAll('#doc canvas').length === 1", 8), tab.js("document.body.innerText.slice(0, 200)"))
    tab.close()


class School(http.server.BaseHTTPRequestHandler):
    """ISKaM and the university sign-in as far as the extension meets them, on this computer. `left`: minutes ISKaM has left; `known`: the university still knows the student."""
    left, known, slow, asked = 0, True, 0, []

    def log_message(self, *a):
        pass

    def page(self, text, to=''):
        body = text.encode()
        self.send_response(302 if to else 200)
        if to:
            self.send_header('Location', to)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split('?')[0]
        School.asked.append(path)
        if self.headers['Host'].startswith('idp.'):
            time.sleep(School.slow)
            return self.page('<form method="post" action="https://webiskam.mendelu.cz/Shibboleth.sso/SAML2/POST"></form><script>document.forms[0].submit()</script>' if School.known else '<input type="password">')
        if path == '/Konta' and not School.left:
            return self.page('', '/Home/Index')
        if path == '/Shibboleth.sso/Session':
            return self.page(f'<b>Session Expiration (barring inactivity):</b> {School.left} minute(s)' if School.left else 'A valid session was not found.')
        if path == '/Shibboleth.sso/Login':
            return self.page('', 'https://idp.mendelu.cz/sso')
        self.page('<h1>ISKaM</h1>')

    def do_POST(self):
        School.asked.append(self.path)
        self.rfile.read(int(self.headers['Content-Length'] or 0))
        if self.path == '/Prihlaseni/LogIn':
            return self.page('', 'https://idp.mendelu.cz/sso')
        School.left = 480
        self.page('', '/ObjednavkyStravovani')


def staying_signed_in(binary):
    """The background script against the made-up ISKaM. The permission is given in a copy of the manifest, as nobody can press Allow here."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile, tempfile.TemporaryDirectory() as made:
        copy, pem = pathlib.Path(made) / 'ext', pathlib.Path(made) / 'pem'
        shutil.copytree(ROOT, copy, ignore=shutil.ignore_patterns('.git', 'test'))
        manifest = json.loads((copy / 'manifest.json').read_text())
        manifest['host_permissions'] += manifest.pop('optional_host_permissions')
        (copy / 'manifest.json').write_text(json.dumps(manifest))
        subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=test', '-keyout', pem, '-out', made + '/crt'], check=True, capture_output=True)
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), School)
        server.handle_error = lambda *a: None  # a tab closed in the middle of an answer is nothing to report
        rules = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        rules.load_cert_chain(made + '/crt', pem)
        server.socket = rules.wrap_socket(server.socket, server_side=True, do_handshake_on_connect=False)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        hosts = ''.join(f'MAP {h}.mendelu.cz 127.0.0.1:{server.server_port},' for h in ('webiskam', 'idp'))
        browser = Browser(binary, profile, hosts, ['--ignore-certificate-errors'])
        try:
            tab = Tab(browser, f"chrome-extension://{browser.call('Extensions.loadUnpacked', path=str(copy))['id']}/app.html")
            log = "(await chrome.storage.local.get('iskam')).iskam?.log.map(x => x.what).join() ?? ''"
            look = lambda wait=1500, now='Date.now()': tab.js(f"(async () => {{ const m = await import('/core/iskam.js'); await m.keepSignedIn({{ wait: {wait}, now: {now} }}); return {log}; }})()")
            tabs = lambda: sum(t['type'] == 'page' and 'mendelu' in t['url'] for t in browser.call('Target.getTargets')['targetInfos'])
            check('přihlášení: hlídání na pozadí se samo spustí', tab.wait("chrome.alarms.get('iskam').then(a => a?.periodInMinutes === 10)"))
            School.left = 400
            tab.js("chrome.alarms.create('iskam', { when: Date.now(), periodInMinutes: 10 }).then(() => 1)")
            check('přihlášení: skript na pozadí ho prodlouží přes univerzitu a záložku zavře', tab.wait(f"(async () => {log} === 'renewed')()", 15) and School.left == 480 and not tabs(), [tab.js(log), School.left, tabs()])
            School.asked.clear()
            check('přihlášení: do další chvíle se jen čte konto', look() == 'renewed' and School.asked == ['/Konta'], School.asked)
            School.left = 0
            check('přihlášení: když vyprší, vrátí se samo tlačítkem ISKaM', look() == 'back,renewed' and '/Prihlaseni/LogIn' in School.asked and not tabs(), [tab.js(log), School.asked])
            twenty = 'Date.now() + 20 * 6e4'
            check('přihlášení: po 20 minutách se prodlouží znovu, než univerzita zapomene', look(now=twenty) == 'renewed,back,renewed', tab.js(log))
            School.left, School.known = 400, False
            hour = 'Date.now() + 36e5'
            check('přihlášení: odmítnuté prodloužení se pozná a heslo se nikomu neukáže', look(now=hour) == 'refused,renewed,back,renewed' and not tabs(), [tab.js(log), tabs()])
            lasts = tab.js("(async () => { const s = (await chrome.storage.local.get('iskam')).iskam; return Math.round((s.until - s.log[0].at) / 6e4); })()")
            check('přihlášení: i po odmítnutí ví, dokdy ISKaM vydrží', lasts == 400, lasts)
            School.asked.clear()
            look(now=hour + ' + 6e5')
            look(now=hour + ' + 12e5')
            check('přihlášení: po druhém odmítnutí se záložky neotevírají', School.asked.count('/Shibboleth.sso/Login') == 1, School.asked)
            School.left, School.known, School.slow = 0, True, 4
            was = tab.js(log)
            check('přihlášení: pomalá univerzita neznamená, že chce heslo', look(wait=700) == was and not tabs(), [tab.js(log), tabs()])
            School.slow = 0
            check('přihlášení: a příště se vrátí samo', look().startswith('back,') and not tabs(), tab.js(log))
            School.known = False
            School.left = 0
            check('přihlášení: bez univerzity skončí odhlášením', look().startswith('out,') and not tabs(), tab.js(log))
            School.asked.clear()
            look()
            check('přihlášení: pak už se záložky neotevírají', School.asked == ['/Konta'], School.asked)
            School.known = True
            check('přihlášení: za hodinu to ještě jednou zkusí', look(now=hour).startswith('back,out,') and not tabs(), tab.js(log))
            tab.js("chrome.storage.local.get('iskam').then(({ iskam }) => chrome.storage.local.set({ iskam: { ...iskam, out: true, tries: 3 } }))")
            School.left, School.known = 480, True
            check('přihlášení: nové přihlášení se pozná', look().startswith('in,back,out,'), tab.js(log))
            server.shutdown()
            server.server_close()
            was = tab.js(log)
            check('přihlášení: výpadek sítě nic nezmění', look() == was, tab.js(log))
        finally:
            browser.close()


def main():
    binary = os.environ.get('BROWSER') or next((b for b in BROWSERS if b and os.access(b, os.X_OK)), None)
    if not binary:
        sys.exit('Nenašel jsem Chrome ani Brave. Nastav proměnnou BROWSER.')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        browser = Browser(binary, profile)
        try:
            url = f"chrome-extension://{browser.call('Extensions.loadUnpacked', path=str(ROOT))['id']}/app.html"
            for part in (first_opening, every_page, clicking, two_tabs, viewer):
                try:
                    part(browser, url)
                except Exception as e:
                    check(f'{part.__name__} doběhne', False, f'{type(e).__name__}: {e}')
                    if isinstance(e, (TimeoutError, ConnectionError)):
                        break
        finally:
            browser.close()
    try:
        staying_signed_in(binary)
    except Exception as e:
        check('staying_signed_in doběhne', False, f'{type(e).__name__}: {e}')
    # an error nobody caught, or something an extension page is not allowed to do; a request that has no network is expected
    errors = [e['params']['exceptionDetails'].get('exception', {}).get('description', '') for e in browser.events if e['method'] == 'Runtime.exceptionThrown']
    errors += [e['params']['entry']['text'] for e in browser.events if e['method'] == 'Log.entryAdded' and e['params']['entry']['level'] == 'error' and e['params']['entry']['source'] != 'network']
    check('v konzoli není žádná chyba', not errors, errors[:3])
    failed = [r for r in results if not r[1]]
    print(f'== rozšíření: {len(results) - len(failed)} z {len(results)}')
    for name, _, got in failed:
        print(f'CHYBA {name}  → {json.dumps(got, ensure_ascii=False)[:300]}')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
