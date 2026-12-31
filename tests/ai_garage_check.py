#!/usr/bin/env python3
# Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
# 2.41.0: AI helicopters and vehicles from Sona AI, in a hidden, muted browser. Also plays the same long random story
# with ai_garage.py from Open World for Linux: the words, money and vehicles must be the same.
import functools, http.server, json, os, random, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=os.path.join(ROOT, "www")))
threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []


def check(name, ok, extra=""):
    print(("ok   " if ok else "FAIL ") + name, "" if ok else extra, flush=True)
    if not ok:
        bad.append(name)


with sync_playwright() as p:
    b = p.chromium.launch(args=["--mute-audio", "--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 400, "height": 860})
    pg.add_init_script("try { Object.defineProperty(window, 'speechSynthesis', { value: undefined }); } catch (e) {}")
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{srv.server_port}/index.html")
    js, status = pg.evaluate, lambda: pg.inner_text("#status")
    pg.click("#start-game")
    js("data.settings.greetings = false; window.GS_OFF = true; data.settings.door_visitors = false; data.settings.everyday = false; data.money = 5000000; data.city = 'Maple Ridge'; refreshAll(); window.WAY_SECONDS = AIG_WAYS.map(w => w.seconds); AIG_WAYS.forEach(w => { w.seconds = 0; })")
    pg.keyboard.press("Control+Shift+H")
    check("Ctrl+Shift+H opens the screen", pg.is_visible("#aiw-helis") and not pg.is_visible("#aiw-workers"))
    press = lambda box, k: pg.click(f'#{box} [data-key="{k}"]')
    press("aig-helis", "buy-hopper")
    check("a helicopter is bought", "You bought Hopper" in status(), status())
    pg.select_option("#aig-city", "Ironport")
    check("its button names the city", "Fly to Ironport with Hopper" in pg.inner_text("#aig-helis"))
    press("aig-helis", "fly-hopper")
    check("it flies you there", js("data.city") == "Ironport" and "Hopper flew you" in status(), status())
    pg.select_option("#aig-city", "Maple Ridge")
    press("aig-helis", "cargo-hopper")
    check("cargo pays", "you earned" in status(), status())
    press("aig-helis", "charge-hopper")
    check("it charges", "fully charged" in status(), status())
    pg.click("#aiw-tab-vehicles")
    for way, deal in (("drive", "buy"), ("heli", "try"), ("pickup", "buy")):
        name = pg.input_value("#aig-car")
        pg.select_option("#aig-deal", deal); pg.select_option("#aig-way", way)
        pg.click("#aig-order")
        if way == "pickup":
            pg.wait_for_function("$('status').textContent.includes('is ready')", timeout=5000)
            press("aig-mine", f"pick-{name}")
        pg.wait_for_function("n => aigOwns(data, aigTrucks(), n)", arg=name, timeout=5000)
        check(f"a vehicle comes: {way}, {deal}", True)
        if deal == "try":
            tried = name
    check("a vehicle on trial can not be sold", not js("n => sellables().some(s => s.name === n)", tried))
    press("aig-mine", f"drive-{tried}")
    check("it is driven", js("TRUCKS[data.truck].name") == tried)
    press("aig-mine", f"keep-{tried}")
    check("and bought", "is yours" in status(), status())
    was = js("data.money")
    press("aig-mine", f"back-{tried}")
    check("and returned for the money", js("data.money") > was and js("data.owned.includes(data.truck)") and tried not in pg.inner_text("#aig-mine"), status())
    js("save()")
    check("saved", js("JSON.stringify(load().ai_garage) === JSON.stringify(data.ai_garage)"))
    check("food by helicopter", js("GS_AI_COURIERS.at(-1).id === 'heli' && hvFoodSteps({ item: 'Tacos', place: 'X', courier: 'heli' }, true)[2].includes('helicopter')"))
    check("every line is recorded", js("""Promise.all(Object.entries(BOT_VOICES).flatMap(([b, l]) => Object.keys(l).map(w => `bot_${b}_${w}`)).concat('heli_start', 'heli_fly', 'heli_land')
      .map(n => fetch(`sounds/${n}.wav`).then(r => r.ok))).then(a => a.every(Boolean))"""))

    desktop = os.environ.get("OPEN_WORLD_DESKTOP", os.path.join(ROOT, "..", "open-world"))
    if os.path.exists(os.path.join(desktop, "ai_garage.py")):
        sys.path.insert(0, desktop)
        import ai_garage as g
        js("AIG_WAYS.forEach((w, i) => { w.seconds = WAY_SECONDS[i]; })")
        rng, T = random.Random(41), 1000000
        trucks = ["Starter", "Red Car", "Blue Van", "Green Jeep", "Gold Truck"]
        cars = [["Red Car", 20125], ["Blue Van", 27495], ["Green Jeep", 1800], ["Gold Truck", 69975]]
        cities = ["Ironport", "Westbrook", "Sunvale"]
        ops, now = [], T
        for _ in range(1500):
            now += rng.choice([1, 20, 70, 4000, 90000])
            n, h = rng.choice(cars)[0], rng.choice(g.HELIS)["id"]
            ops.append(rng.choice([["buyh", h], ["sellh", h], ["charge", h], ["fly", h, rng.choice(cities), rng.choice([2.5, 7.5, 12.3, 30.1]), rng.random() < .5],
                                   ["fly", h, rng.choice(cities), 4.5, True], ["order", n, rng.choice(["buy", "try"]), rng.choice(["drive", "heli", "pickup"])],
                                   ["order", n, "try", "drive"], ["pick"], ["back", n], ["keep", n], ["update", rng.random() < .2], ["drive", n], ["rows"]]) + [now])
        start = {"money": 9000000, "city": "Ironport", "owned": [0], "truck": 0, "stats": {"earned": 0}}
        d, out = json.loads(json.dumps(start)), []
        for o in ops:
            k, a, t = o[0], o[1:-1], o[-1]
            r = {"buyh": lambda: g.buy_heli(d, *a), "sellh": lambda: g.sell_heli(d, *a), "charge": lambda: g.charge_heli(d, *a),
                 "fly": lambda: g.fly_heli(d, *a), "order": lambda: g.order(d, cars, trucks, *a, t), "pick": lambda: g.pick_up(d, trucks, t),
                 "back": lambda: g.give_back(d, trucks, *a, t), "keep": lambda: g.keep(d, cars, trucks, *a, t),
                 "update": lambda: g.update(d, trucks, t, *a), "rows": lambda: g.my_rows(d, trucks, t),
                 "drive": lambda: d.update(truck=trucks.index(a[0])) if g.owns(d, trucks, a[0]) else None}[k]()
            out.append([r if r is None else json.loads(json.dumps(r)), d["money"], d["owned"][:], d["truck"], d["city"]])
        got = js("""([d, cars, trucks, ops]) => ops.map(o => { const k = o[0], a = o.slice(1, -1), t = o.at(-1);
          const r = { buyh: () => aigBuyHeli(d, ...a), sellh: () => aigSellHeli(d, ...a), charge: () => aigChargeHeli(d, ...a), fly: () => aigFlyHeli(d, ...a),
            order: () => aigOrder(d, cars, trucks, ...a, t), pick: () => aigPickUp(d, trucks, t), back: () => aigGiveBack(d, trucks, ...a, t),
            keep: () => aigKeep(d, cars, trucks, ...a, t), update: () => aigUpdate(d, trucks, t, ...a), rows: () => aigMyRows(d, trucks, t),
            drive: () => { if (aigOwns(d, trucks, a[0])) d.truck = trucks.indexOf(a[0]); return null; } }[k]();
          return [r, d.money, [...d.owned], d.truck, d.city]; })""", [start, cars, trucks, ops])
        diff = next(((o, w, x) for o, w, x in zip(ops, out, got) if w != x), None)
        check("1500 random steps are the same as on the computer", diff is None, diff)
        check("the story used every kind of ending", *(lambda m: (not m, m))([w for w in ("drove itself back", "drives itself back", "is yours", "canceled", "picked up", "too far", "you earned", "lowers your") if not any(w in json.dumps(x[0]) for x in out)]))
    check("no script errors", not errs, errs)
    b.close()
print("FAILED: " + ", ".join(bad) if bad else "All tests passed.")
sys.exit(bool(bad))
