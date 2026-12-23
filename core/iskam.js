// Staying signed in to ISKaM. Used by the pages and by the background script, so nothing here needs a document or localStorage.
// Two sign-ins stand behind it: ISKaM's own ends 8 hours after it began, however much it is used; going through the university sign-in again
// gives it 8 new hours without a password, but only while the university sign-in lives: measured 23 December 2026, 50 minutes unused were too many,
// which fits the defaults of Shibboleth (30 minutes unused, and an hour after the password at most). So it is renewed while it can be, and once the
// university refuses, ISKaM still has almost all of its 8 hours.
export const ISKAM = 'https://webiskam.mendelu.cz', ISKAM_PERM = { origins: [ISKAM + '/*'] }, SESSION = 'iskam';
export const every = { check: 10, renew: 19 * 60e3 }; // minutes between two looks (they also keep ISKaM from ending for idleness); a renewal at every second look, never after 30 minutes
const RENEW = ISKAM + '/Shibboleth.sso/Login?target=' + encodeURIComponent(ISKAM + '/Prihlaseni/AuthShibb');

// Signing in happens in a tab in the background: the university's page needs its own script, so a plain request cannot do it. The tab is closed once
// ISKaM shows up. If it does not in time, the university most likely asks for the password: a quiet sign-in gives up, otherwise the tab is brought forward.
// Nothing is typed or read there.
// The answer: true = signed in, false = the university asks for something, null = it had not answered in time, so nothing is known.
export function signInTab(url, { quiet = false, wait = 9000, userWait = 180000 } = {}) {
  const t = globalThis.chrome?.tabs;
  if (!t?.create || !t.onUpdated) return Promise.resolve(false);
  return new Promise(async ok => {
    let tab, done = false, timer, late = 0;
    const end = v => { if (done) return; done = true; clearTimeout(timer); t.onUpdated.removeListener(on); ok(v); };
    const show = async () => {
      if (quiet) {
        const slow = (await t.get?.(tab.id).catch(() => null))?.status === 'loading'; if (done) return;
        if (slow && ++late < 3) { timer = setTimeout(show, wait); return; } // still on its way: a computer just woken up, a weak network
        t.remove(tab.id).catch(() => {}); return end(slow ? null : false);
      }
      t.update(tab.id, { active: true }).catch(() => {});
      timer = setTimeout(() => end(false), userWait);
    };
    const on = (id, info, now) => {
      if (!tab || id !== tab.id || info.status !== 'complete' || !now.url?.startsWith(ISKAM + '/')) return;
      t.remove(id).catch(() => {}); end(true);
    };
    t.onUpdated.addListener(on);
    try { tab = await t.create({ url, active: false }); } catch { return end(false); }
    timer = setTimeout(show, wait);
  });
}

const read = path => fetch(ISKAM + path, { credentials: 'include', redirect: 'manual', signal: AbortSignal.timeout(20000) });
// true, false, or null when ISKaM cannot be asked (no network, an outage): then nothing is concluded
async function signedIn() {
  try { const r = await read('/Konta'); return r.type === 'opaqueredirect' || r.status === 401 || r.status === 403 ? false : r.ok ? true : null; } catch { return null; }
}
// how many minutes the sign-in to ISKaM has left, by its own page about it; only this number is taken
async function minutesLeft() {
  try { return +(/inactivity\):\s*(\d+)/.exec((await (await read('/Shibboleth.sso/Session')).text()).replace(/<[^>]*>/g, ' '))?.[1] ?? 0); } catch { return 0; }
}

const connected = () => chrome.permissions.contains(ISKAM_PERM).catch(() => false);
// One look at the sign-in, from the background script. What is kept: when it was renewed, until when ISKaM lets the student in, and a short list of what happened when.
//   in: the student signed in · renewed: 8 new hours · back: it had ended and came back by itself · refused: the university did not renew it · out: a password is needed
export async function keepSignedIn({ now = Date.now(), wait } = {}) {
  if (!await connected()) return;
  if ((await navigator.locks.query()).held.some(l => l.name === 'betteris-iskam')) return; // the student is just signing in
  const s = { renewed: 0, refused: 0, out: false, log: [], ...(await chrome.storage.local.get(SESSION))[SESSION] };
  const save = async (what, change) => { if (await connected()) await chrome.storage.local.set({ [SESSION]: { ...s, ...change, log: what ? [{ at: now, what }, ...s.log].slice(0, 40) : s.log } }); };
  const until = left => left ? now + left * 60e3 : 0;
  const alive = await signedIn();
  if (alive === null) return;
  if (!alive) {
    if (s.out && (s.tries >= 3 || now < s.next)) return; // without the password the next would end the same; two more, much later, in case it was not about the password
    const came = await signInTab(chrome.runtime.getURL('login.html'), { quiet: true, wait }), back = await signedIn();
    if (back === null || !back && came === null) return; // no answer says nothing: asked again at the next look
    const tries = (s.out ? s.tries || 1 : 0) + 1;
    await save(back ? 'back' : s.out ? '' : 'out', back ? { renewed: now, refused: 0, out: false, tries: 0, until: until(await minutesLeft()) } : { out: true, tries, next: now + tries * 45 * 60e3, until: 0 });
  } else if (s.out) await save('in', { renewed: now, refused: 0, out: false, tries: 0, until: until(await minutesLeft()) });
  else if (s.refused < 2 && now - s.renewed >= every.renew) {
    const before = await minutesLeft();
    const came = await signInTab(RENEW, { quiet: true, wait });
    if (await signedIn() === null || came === null) return;
    const left = await minutesLeft(), ok = came && left > 0 && left >= before;
    await save(ok ? 'renewed' : 'refused', { until: until(left), ...ok ? { renewed: now, refused: 0 } : { refused: s.refused + 1 } });
  } else if (!s.until) await save('', { until: until(await minutesLeft()) });
}
// The clock runs only while ISKaM is connected; what was kept goes with the permission.
export async function watchSession() {
  if (!await connected()) { await chrome.alarms.clear(SESSION); return chrome.storage.local.remove(SESSION); }
  if (!await chrome.alarms.get(SESSION)) await chrome.alarms.create(SESSION, { delayInMinutes: 1, periodInMinutes: every.check });
}
