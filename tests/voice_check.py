#!/usr/bin/env python3
# Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
# 2.41.0: self-voicing, the speech switches, real touch events and the robots' voices, in a hidden, muted browser.
# The voice is a stand-in that writes down what it is asked to say. First as a web page, then as the Android app.
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=os.path.join(ROOT, "www")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
WEB = """window.SAID = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { SAID.push(u.text); } } });
window.SpeechSynthesisUtterance = function (t) { this.text = t; };"""
APP = """window.SAID = []; window.TOLD = []; window.READER = false;
Object.defineProperty(window, 'speechSynthesis', { value: undefined });
window.AppNative = { speak: t => SAID.push(t), stop() {}, announce: t => TOLD.push(t), isScreenReaderOn: () => READER };"""


def check(name, ok, extra=""):
    print(("ok   " if ok else "FAIL ") + name, "" if ok else extra, flush=True)
    if not ok:
        bad.append(name)


def play(p, label, voice):
    b = p.chromium.launch(args=["--mute-audio", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_context(viewport={"width": 400, "height": 860}, has_touch=True).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script(voice)
    pg.goto(f"http://127.0.0.1:{srv.server_port}/index.html")
    js, cdp = pg.evaluate, pg.context.new_cdp_session(pg)

    def heard(words, ms=80):
        pg.wait_for_timeout(ms)
        said = js("SAID.splice(0)")
        return words.lower() in " | ".join(said).lower() or print("   heard:", said) or False

    def touch(kind, *pts):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})

    def tap(sel=None, times=1, at=None, fingers=1):
        if sel:
            js("s => document.querySelector(s).scrollIntoView({block: 'center'})", sel)
            r = pg.locator(sel).first.bounding_box()
            at = (r["x"] + r["width"] / 2, r["y"] + r["height"] / 2)
        for _ in range(times):
            touch("touchStart", *[(at[0] + 40 * i, at[1]) for i in range(fingers)])
            touch("touchEnd")

    def swipe(dx, dy, fingers=1):
        touch("touchStart", *[(200 + 30 * i, 400) for i in range(fingers)])
        touch("touchMove", *[(200 + 30 * i + dx, 400 + dy) for i in range(fingers)])
        touch("touchEnd")

    c = lambda name, *a: check(f"{label}: {name}", *a)
    c("self-voicing starts on without a screen reader", js("data.settings.self_voice && !data.settings.touch_reading"))
    c("the welcome is spoken", heard("Welcome to Open World"))
    pg.click("#start-game")
    js("data.settings.greetings = false; data.settings.everyday = false; data.settings.door_visitors = false; window.GS_OFF = true; data.money = 90000")
    pg.wait_for_timeout(700)
    js("SAID.length = 0; show('settings')")
    c("a new screen is named", heard("Settings. heading"))
    js("[...document.querySelectorAll('#settings-checks input')].find(x => svName(x) === 'Large text').focus()")
    c("a check box says its name, kind and state", heard("Large text. check box. off, not checked"))
    pg.keyboard.press("Space")
    c("a change is spoken", heard("on, checked"))
    js("$('set-traffic').focus()")
    c("a list of choices", heard("Traffic amount. list of choices. Normal, 2 of 3"))
    pg.keyboard.press("ArrowDown")
    c("its new choice", heard("Heavy, 3 of 3"))
    js("show('friends')"); pg.focus("#friend-search"); heard("")
    pg.keyboard.type("a")
    c("a typed letter", heard("a"))
    pg.keyboard.press("F3")
    c("F3 reads the screen", heard("friend"))
    js("say('Hello there'); SAID.length = 0")
    pg.keyboard.press("F4")
    c("F4 repeats the message", heard("Hello there"))
    pg.keyboard.press("F7")
    c("F7 turns it off and says so", not js("data.settings.self_voice") and heard("Self-voicing is off"))
    shown = js("(() => { setSetting('speech', false); SAID.length = 0; show('gym'); say('Quiet'); return $('status').textContent; })()")
    pg.wait_for_timeout(300)
    c("silent when both are off, but on the screen", js("SAID.length") == 0 and shown == "Quiet", [shown, js("SAID")])
    pg.keyboard.press("F7")
    c("F7 turns it on again", heard("Self-voicing is on"))
    js("show('settings')")
    boxes = js("[...document.querySelectorAll('#settings-checks input')].map(x => [svName(x), x.checked])")
    c("the switches are first in Settings", [x[0].split(":")[0] for x in boxes[:5]] == [
        "Self-voicing", "Screen reader speech", "Speak game messages when self-voicing is off", "Robots talk with their own voices",
        "Touch reading for blind players"], boxes[:5])
    if label == "app":
        js("READER = true; TOLD.length = 0; say('For TalkBack')")
        c("messages go to TalkBack", js("TOLD") == ["For TalkBack"])
        js("setSetting('talkback', false); TOLD.length = 0; say('Not for TalkBack')")
        c("and not when screen reader speech is off", js("TOLD") == [])
        js("setSetting('touch_reading', true)")
        c("touch reading steps aside for TalkBack", js("!svTouch()"))
        js("setSetting('touch_reading', false); setSetting('talkback', true); READER = false")
    else:
        js("setSetting('talkback', false)")
        c("the live region is off when screen reader speech is off", pg.get_attribute("#status", "aria-live") == "off")
        js("setSetting('talkback', true)")
        c("and on again", pg.get_attribute("#status", "aria-live") == "polite")

    # touch: off, a tap presses at once
    js("aiwOpen('workers'); window.PRESSED = 0; document.addEventListener('click', e => { if (e.target.closest('#page-aiwork button')) PRESSED++; }, true)")
    tap('#bots-workers [data-key="collect-all"]')
    pg.wait_for_timeout(100)
    c("without touch reading a tap presses", js("PRESSED") == 1)
    pg.wait_for_timeout(500)
    tap(at=(100, 500), fingers=3)
    c("three fingers turn touch reading on", js("data.settings.touch_reading") and heard("Touch reading is on"))
    js("PRESSED = 0")
    tap('#bots-workers [data-key="hire-dash"]')
    c("one tap reads a button", heard("Hire Dash the Delivery Bot", 600) and js("PRESSED") == 0)
    js("window.PLAYED = []; { const old = Sfx.play; Sfx.play = (n, ...a) => { PLAYED.push(n); return old(n, ...a); }; } 0")
    tap('#bots-workers [data-key="hire-dash"]', times=2)
    pg.wait_for_timeout(150)
    c("a double tap presses once", js("PRESSED") == 1 and js("!!botHave(data, 'dash')"), js("PRESSED"))
    pg.wait_for_function("PLAYED.includes('bot_dash_hi')", timeout=15000)
    c("Dash answers in its own voice", True)
    c("its words are in the captions", "Dash says: " in js("captionLines.join()"))
    c("the recording is there", js("fetch('sounds/bot_dash_hi.wav').then(r => r.ok)"))
    js("SAID.length = 0; svGo($('bots-workers').querySelector('[data-key=\"collect-all\"]'))")
    pg.wait_for_timeout(50)
    first = js("SAID.splice(0)")
    swipe(150, 0); pg.wait_for_timeout(80); second = js("SAID.splice(0)")
    swipe(-150, 0); pg.wait_for_timeout(80)
    c("swipes go to the next thing and back", second and second != first and js("SAID.splice(0)") == first, [first, second])
    was = js("page")
    swipe(-150, 0, 2); pg.wait_for_timeout(80)
    c("two fingers go to the next screen", js("page") != was)
    swipe(150, 0, 2); pg.wait_for_timeout(80)
    c("and back", js("page") == was, js("page"))
    js("show('settings'); svGo($('set-traffic')); SAID.length = 0")
    swipe(0, 150)
    c("swipe down changes a list of choices", js("data.settings.traffic") == 2 and heard("Normal, 2 of 3"))
    js("SAID.length = 0"); r = pg.locator("#page-settings h2").bounding_box()
    js("window.scrollTo(0, 0)")
    touch("touchStart", (60, 700)); pg.wait_for_timeout(420); touch("touchMove", (60, 300)); touch("touchMove", (60, 500)); touch("touchEnd")
    pg.wait_for_timeout(80)
    c("a sliding finger reads", js("SAID.length") > 0)
    tap(at=(100, 500), fingers=3)
    c("three fingers turn it off", not js("data.settings.touch_reading"))
    nameless = js("""(() => { const out = []; for (const s of document.querySelectorAll('main > section')) { if (s.id === 'page-welcome') continue;
      show(s.id.slice(5), false); for (const el of svItems()) if (!svName(el)) out.push(s.id + ' ' + el.outerHTML.slice(0, 90)); } return [...new Set(out)]; })()""")
    c("everything on every screen has a name", not nameless, nameless[:8])
    js("save()")
    c("the switches are saved", js("(s => s.self_voice && s.bot_voices && !s.touch_reading)(load().settings)"))
    js("(() => { const d = JSON.parse(JSON.stringify(data)); d.settings.reader = false; delete d.settings.self_voice; localStorage.setItem(SAVE_KEY, JSON.stringify(d)); })()")
    c("an old sight-only save stays quiet", js("(s => !s.self_voice && !s.speech && !s.talkback)(load().settings)"))
    c("no script errors", not errs, errs)
    b.close()


with sync_playwright() as p:
    for label, voice in (("web", WEB), ("app", APP)):
        if len(sys.argv) < 2 or sys.argv[1] == label:
            play(p, label, voice)
print("FAILED: " + ", ".join(bad) if bad else "All tests passed.")
sys.exit(bool(bad))
