/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World 2.20.0 for phones, Windows and iPhone: 160 more stores with 40 products each, departments and
 * colors, the Bright Path blind and low vision shop, the adults-only boutique, the Car Dealership with 40
 * vehicles (each with its own sound), bicycles and the park bike path, the Playground, Day Care, the Nursery
 * and Playroom, the School for the Blind and the Guide Dog School, and twins to quadruplets.
 * The rules match mall_world.py and world_more.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

function mwPrice(base, i, mult) { return Math.max(1, Math.round(base * (0.6 + (i % 10) * 0.13) * mult)); }

// ---------------------------------------------------------------- stores
(function installStores() {
  for (const s of [...MALL_STORES, ...TOWN_SHOPS]) {
    const d = MW_DEPTS[MW_TOP_UP[s.id]];
    if (!d) continue;
    if (!s.colors) s.colors = d[1];
    const have = new Set(s.items.map(i => i.name));
    d[3].forEach((p, i) => { if (s.items.length < 40 && !have.has(p)) s.items.push({ name: p, price: mwPrice(d[2], i, 1), desc: d[0][0].toUpperCase() + d[0].slice(1) + "." }); });
  }
  MALL_STORES.push(...MW_NEW_MALL);
  TOWN_SHOPS.push(...MW_NEW_MAIN);
  Object.assign(HL_STORE_PLACES, MW_STORE_PLACES);
  for (const id of Object.keys(MW_STORE_PLACES)) {
    if (!/^(womens|mens|kidswear|athletic|outerwear|gourmet|farmers|thrift)/.test(id)) HL_STORE_ONLY.push(id);
  }
})();
function colorsFor(s) { return MW_COLORS[s.colors] || []; }
function departmentsOf(stores) { return [...new Set(stores.map(s => s.kind))]; }
const shopDept = {}, shopColor = {};
let adultAsk = null;   // the shop list key waiting for the 18-or-older answer
refreshShops = function (key, stores, boxId) {
  const box = $(boxId);
  if (!box) return;
  const open = stores.find(s => s.id === shopOpen[key]);
  const depts = departmentsOf(stores);
  if (!open && adultAsk === key) {
    syncButtons(box, [
      ["adult-yes", "Yes, I am 18 or older. Open the Velvet Rose Adult Boutique", () => {
        data.adult_ok = true; adultAsk = null; shopOpen[key] = "velvetrose"; shopColor.velvetrose = -1; sfx("shop_door"); save(); refreshAll();
        say("You walk into the Velvet Rose Adult Boutique. 40 items for sale."); }],
      ["adult-no", "No, take me back", () => { adultAsk = null; refreshAll(); say("Okay. The boutique stays closed for you."); }]]);
    const q = box.querySelector("button"); if (q) q.focus();
    return;
  }
  if (!open) {
    const di = shopDept[key];
    if (di === undefined || di < 0) {
      // First choose a department: far fewer buttons for TalkBack and VoiceOver to read.
      syncButtons(box, [payWithItem(), ...depts.map((d, i) => [`d-${i}-${d}`, `${d} (${stores.filter(s => s.kind === d).length} shops)`, () => {
        shopDept[key] = i; sfx("shop_door"); refreshAll(); say(`${d}. Choose a shop.`);
        const first = box.querySelector("button"); if (first) first.focus();
      }])]);
      return;
    }
    const dept = depts[di];
    syncButtons(box, [["alldepts", "Back to all departments", () => { shopDept[key] = -1; sfx("door_close"); refreshAll(); say("All departments."); }],
      payWithItem(), ...stores.filter(s => s.kind === dept).map(s => [`s-${s.id}`, `${s.name} (${s.kind}${s.specialty ? ", " + s.specialty : ""})`, () => {
        if (s.id === "velvetrose" && !data.adult_ok) { adultAsk = key; refreshAll(); return say("The Velvet Rose Adult Boutique is for adults 18 and older. Are you 18 or older?"); }
        shopOpen[key] = s.id; shopColor[s.id] = -1; sfx("shop_door"); refreshAll();
        const n = colorsFor(s).length;
        say(`You walk into ${s.name}. ${s.items.length} items for sale.` + (n ? ` Comes in ${n} colors.` : ""));
        const first = box.querySelector("button"); if (first) first.focus();
      }])]);
    return;
  }
  const owned = data.city_life.owned_items, colors = colorsFor(open), ci = shopColor[open.id] ?? -1;
  const items = [["back", `Leave ${open.name}`, () => { shopOpen[key] = null; sfx("door_close"); refreshAll(); say("Back in the hallway. Choose another shop."); }],
    payWithItem()];
  if (colors.length) items.push(["color", `Color: ${ci < 0 ? "any color (the store's usual)" : colors[ci]}. Tap to change`, () => {
    shopColor[open.id] = ci + 1 >= colors.length ? -1 : ci + 1; sfx(["clothes", "shoes"].includes(open.colors) ? "hangers" : "chime"); refreshAll();
    say(shopColor[open.id] < 0 ? "Any color." : colors[shopColor[open.id]] + ".");
  }]);
  items.push(...open.items.map((it, i) => [`i-${open.id}-${i}`, `Buy ${it.name}${it.category ? " (" + it.category + ")" : ""} (${money(it.price)})`, () => {
    const c = shopColor[open.id] ?? -1;
    return buyShopItem(open, c >= 0 && colors.length ? Object.assign({}, it, { name: `${colors[c]} ${it.name}`, base_name: it.name }) : it);
  }, it.desc + ((owned[`${open.id}:${it.name}`] || 0) ? ` You have bought ${owned[`${open.id}:${it.name}`]}.` : "")]));
  syncButtons(box, items);
};

// ---------------------------------------------------------------- Car Dealership
WM_VEHICLES.forEach((v, i) => {
  if (!TRUCKS.some(t => t.name === v[1])) {
    const c = WM_VEHICLE_RGB[i];
    TRUCKS.push({ name: v[1], cls: 1, price: v[3], top: v[4], accel: v[5], tank: v[6], lpk: v[7],
                  colour: `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`, about: v[8], sound: "veh_" + v[0] });
  }
});
let dealerCat = -1, dealerColor = 0, dealerPick = 0;
function truckIndex(v) { return TRUCKS.findIndex(t => t.name === v[1]); }
function refreshDealership() {
  if (!$("dealer-actions") || !data) return;
  const shown = WM_VEHICLES.filter(v => dealerCat < 0 || v[2] === dealerCat), cols = MW_COLORS.vehicle, owned = data.owned || [];
  if (dealerPick >= shown.length) dealerPick = 0;
  const v = shown[dealerPick], ti = truckIndex(v), vc = data.vehicle_colors || {};
  setText("dealer-info", `Open Road Auto Mall: 40 vehicles, each with its own real engine recording, in 20 colors. Cash ${money(data.money)}.`);
  syncButtons($("dealer-actions"), [
    ["cat", `Kind: ${dealerCat < 0 ? "all 40 vehicles" : WM_DEALER_CATEGORIES[dealerCat]}. Tap to change`, () => {
      dealerCat = dealerCat + 1 >= WM_DEALER_CATEGORIES.length ? -1 : dealerCat + 1; dealerPick = 0; sfx("dealer_door"); refreshAll();
      say(dealerCat < 0 ? "All 40 vehicles." : WM_DEALER_CATEGORIES[dealerCat] + "."); }],
    ["veh", `Vehicle: ${v[1]}, ${money(v[3])}. Tap for the next one`, () => {
      dealerPick = (dealerPick + 1) % shown.length; const n = shown[dealerPick]; sfx("veh_" + n[0]); refreshAll();
      say(`${n[1]}, ${money(n[3])}. ${n[8]} Top speed ${n[4]} km per hour.` + (owned.includes(truckIndex(n)) ? " You own it." : "")); }, v[8]],
    ["prev", "Previous vehicle", () => { dealerPick = (dealerPick - 1 + shown.length) % shown.length; const n = shown[dealerPick]; sfx("veh_" + n[0]); refreshAll(); say(`${n[1]}, ${money(n[3])}. ${n[8]}`); }],
    ["color", `Color: ${cols[dealerColor]}. Tap to change`, () => { dealerColor = (dealerColor + 1) % cols.length; sfx("dealer_lock"); refreshAll(); say(cols[dealerColor] + "."); }],
    ["hear", "Hear it start", () => { Sfx.hush("room"); sfx("veh_" + v[0]); say(`The ${v[1]} starts up.`, false); }],
    ["test", "Test drive", () => { Sfx.hush("room"); playSeq([["dealer_door", 0], ["seat_belt", 1500], ["veh_" + v[0], 2600]]);
      say(`The salesperson hands you the keys. You get in the ${v[1]}, buckle up and take it around the block.`); }],
    ["buy", owned.includes(ti) ? `You own it (${vc[ti] || "factory color"})` : `Buy it in ${cols[dealerColor]}`, () => {
      if (owned.includes(ti)) return no(`You already own the ${v[1]}.`);
      return checkout(v[3], `a ${cols[dealerColor]} ${v[1]}`, () => {
        (data.owned = data.owned || []).push(ti); (data.vehicle_colors = data.vehicle_colors || {})[ti] = cols[dealerColor];
        playSeq([["cash", 0], ["dealer_lock", 1200], ["veh_" + v[0], 2400]]);
        return done(`Congratulations! You bought a ${cols[dealerColor]} ${v[1]}. Tap Drive it now to make it your active vehicle.` + paidNote());
      });
    }],
    ["use", "Drive it now", () => {
      if (!owned.includes(ti)) return no(`You do not own the ${v[1]} yet. Buy it first.`);
      if (trip) return no("Finish your drive first.");
      data.truck = ti; data.fuel = Math.min(data.fuel || 0, TRUCKS[ti].tank) || TRUCKS[ti].tank; sfx("veh_" + v[0]);
      return done(`Your ${vc[ti] || ""} ${v[1]} is now your active vehicle. It is parked outside, ready on the Drive screen.`);
    }],
  ]);
}

// ---------------------------------------------------------------- Playground and Park, bicycles
function bikes() {
  const b = data.bikes = data.bikes || {};
  b.owned = b.owned || []; b.rented_day = b.rented_day || ""; b.rides = b.rides || 0;
  return b;
}
let bikePick = 0, bikeColor = 0;
function refreshPlayground() {
  if (!$("pg-actions") || !data) return;
  const b = bikes(), kids = data.children || [], cols = MW_COLORS.vehicle, bk = WM_BIKES[bikePick];
  const mine = b.owned.map(o => WM_BIKES.find(x => x[0] === o.id)[1]);
  setText("pg-info", `Swings, slides, a merry-go-round, a seesaw, picnic tables and a bike path. Your bikes: ${mine.join(", ") || "none yet"}.` +
    (b.rented_day === todayStr() ? " You rented a bike today." : "") + ` Bike rides: ${b.rides}.`);
  const items = WM_PLAYGROUND.map(p => [`pg-${p[0]}`, p[1], () => {
    playSeq(p[3]);
    kids.forEach(k => { k.care = Math.max(20, Math.min(100, (k.care || 85) + 3)); });
    data.life.mental = clamp(data.life.mental + 2);
    return done(`${p[1]}${kids.length ? " with " + kids.slice(0, 4).map(k => k.name).join(" and ") : ""}: ${p[2]}`);
  }, p[2]]);
  items.unshift(["listen", "Listen to my children", () => {
    if (!kids.length) { sfx("pg_kids"); return say("You sit on a bench and listen to the children playing. You do not have children yet."); }
    const eq = WM_PLAYGROUND.filter(p => !["picnic", "benches", "fountain"].includes(p[0]));
    const seq = [], words = [];
    kids.forEach((k, i) => { const p = pick(eq); seq.push([p[3][0][0], i * 3500], [pick(["child_laugh", "child_giggle", "pg_girl", "pg_boy"]), i * 3500 + 1500]); words.push(`${k.name} is laughing on the ${p[1].toLowerCase()}.`); });
    playSeq(seq);
    return say("You listen for your children. " + words.join(" "));
  }, "Hear where each of your children is playing"]);
  items.push(["picnic-lunch", "Have a picnic lunch ($15)", () => checkout(15, "a picnic lunch", () => {
    playSeq([["silverware", 0], ["eat_meal", 1300], ["pg_kids", 3000]]); data.life.energy = clamp(data.life.energy + 10);
    return done("You spread a picnic at a shady table: sandwiches, fruit and lemonade. The children play nearby." + paidNote()); })]);
  items.push(["rent", `Rent a bike for today ($${WM_BIKE_RENT_PRICE})`, () => {
    if (b.rented_day === todayStr()) return no("You already rented a bike today. Ride the bike path!");
    return checkout(WM_BIKE_RENT_PRICE, "a bike rental", () => { b.rented_day = todayStr(); sfx("bike_bell");
      return done(`You rent a bike at the park kiosk for the day. A helmet comes with it.` + paidNote()); });
  }]);
  items.push(["bikepick", `Bike to buy: ${bk[1]}, ${money(bk[2])}. Tap to change`, () => { bikePick = (bikePick + 1) % WM_BIKES.length; sfx("bike_bell"); refreshAll(); say(`${WM_BIKES[bikePick][1]}, ${money(WM_BIKES[bikePick][2])}. ${WM_BIKES[bikePick][3]}`); }, bk[3]]);
  items.push(["bikecolor", `Bike color: ${cols[bikeColor]}. Tap to change`, () => { bikeColor = (bikeColor + 1) % cols.length; sfx("bike_bell"); refreshAll(); say(cols[bikeColor] + "."); }]);
  items.push(["buybike", "Buy this bike", () => {
    if (b.owned.some(o => o.id === bk[0])) return no(`You already own a ${bk[1]}.`);
    return checkout(bk[2], `a ${cols[bikeColor]} ${bk[1]}`, () => { b.owned.push({ id: bk[0], color: cols[bikeColor] }); playSeq([["cash", 0], ["bike_bell", 900]]);
      return done(`You bought a ${cols[bikeColor]} ${bk[1]}. ${bk[3]}` + paidNote()); });
  }]);
  items.push(["ride", "Ride the bike path", () => {
    if (!b.owned.length && b.rented_day !== todayStr()) return no("You need a bike first. Rent one at the kiosk or buy one.");
    b.rides += 1; data.life.health = clamp(data.life.health + 4); data.life.mental = clamp(data.life.mental + 4);
    playSeq(WM_BIKE_PATH.map((p, i) => [p[2], i * 3800]));
    return done("You ride the park bike path, 3 kilometers around. " + WM_BIKE_PATH.map(p => p[1]).join(" ") + " Health and mood up.");
  }]);
  items.push(["bell", "Ring the bell", () => sfx("bike_bell")]);
  syncButtons($("pg-actions"), items);
}

// ---------------------------------------------------------------- Day Care
function refreshDaycare() {
  if (!$("dc-actions") || !data) return;
  const kids = data.children || [], there = kids.filter(k => k.daycare && k.daycare.there);
  setText("dc-info", `${WM_DAYCARE_NAME}: a safe, happy place for your children while you work. ` +
    (there.length ? `At day care now: ${there.map(k => k.name).join(", ")}.` : "Nobody is at day care right now.") + (kids.length ? "" : " You do not have children yet."));
  syncButtons($("dc-actions"), [
    ["drop", `Drop off my children ($${WM_DAYCARE_DAY} each a day)`, () => {
      const go = kids.filter(k => !(k.daycare && k.daycare.there));
      if (!go.length) return no(kids.length ? "Your children are already at day care." : "No children to drop off.");
      return checkout(WM_DAYCARE_DAY * go.length, "day care", () => {
        go.forEach(k => { k.daycare = { day: todayStr(), there: true }; });
        playSeq([["door_open", 0], ["daycare_room", 600], ["door_close", 4000]]);
        return done(go.map(k => `You hug ${k.name} goodbye at ${WM_DAYCARE_NAME}.`).join(" ") + " The teachers wave hello." + paidNote());
      });
    }],
    ["pick", "Pick up my children", () => {
      if (!there.length) return no("Nobody is at day care right now.");
      const msgs = there.map(k => { k.daycare.there = false; k.care = Math.max(20, Math.min(100, (k.care || 85) + 10));
        const d = [...WM_DAYCARE_ACTIVITIES].sort(() => Math.random() - 0.5).slice(0, 3);
        return `You pick up ${k.name}. Today they had ${d[0]}, ${d[1]} and ${d[2]}. ${k.name} runs into your arms! Care ${k.care} of 100.`; });
      playSeq([["door_open", 0], ["child_laugh", 900]]);
      return done(msgs.join(" "));
    }],
    ["visit", "Visit the classroom", () => { if (snd()) Sfx.scene("room", "daycare_room", 0.3, true); say("You peek into the classroom: songs, blocks, finger paint and a cozy nap corner."); }],
  ]);
}

// ---------------------------------------------------------------- Nursery and Playroom
function rooms() {
  const r = data.rooms = data.rooms || {};
  r.playroom = r.playroom || { built: false, items: [], plays: 0 };
  r.nursery = r.nursery || { color: "", theme: "", items: [], clean: 60, cleaned: [] };
  return r;
}
let nColor = 0, nTheme = 0, nItem = 0, prItem = 0;
function nurseryTour() {
  const n = rooms().nursery, items = WM_NURSERY_ITEMS.filter(x => n.items.includes(x[0])).map(x => x[1].toLowerCase());
  return `The nursery has ${n.color ? n.color.toLowerCase() + " walls" : "plain white walls (pick a paint color)"} and ${n.theme ? "a " + n.theme.toLowerCase() + " theme" : "no theme yet"}. ` +
    (items.length ? `It has: ${items.join(", ")}.` : "It is empty. Add a crib and more.") + ` It is ${n.clean} percent clean.`;
}
function refreshNursery() {
  if (!$("nursery-actions") || !data) return;
  const n = rooms().nursery, it = WM_NURSERY_ITEMS[nItem];
  setText("nursery-info", nurseryTour());
  syncButtons($("nursery-actions"), [
    ["ncolor", `Paint color: ${WM_NURSERY_COLORS[nColor]}. Tap to change`, () => { nColor = (nColor + 1) % WM_NURSERY_COLORS.length; sfx("paint_brush"); refreshAll(); say(WM_NURSERY_COLORS[nColor] + "."); }],
    ["paint", "Paint the walls ($80)", () => checkout(80, "nursery paint", () => { n.color = WM_NURSERY_COLORS[nColor]; n.clean = Math.max(0, n.clean - 5);
      playSeq([["paint_brush", 0], ["paint_brush", 2600]]); return done(`You roll fresh ${n.color.toLowerCase()} paint on every nursery wall, then let it dry with the window open.` + paidNote()); })],
    ["ntheme", `Theme: ${WM_NURSERY_THEMES[nTheme]}. Tap to change`, () => { nTheme = (nTheme + 1) % WM_NURSERY_THEMES.length; sfx("music_box"); refreshAll(); say(WM_NURSERY_THEMES[nTheme] + "."); }],
    ["decorate", "Decorate in this theme ($150)", () => checkout(150, "nursery decorations", () => { n.theme = WM_NURSERY_THEMES[nTheme];
      playSeq([["build_hammer_2", 0], ["page_turn_2", 900], ["music_box", 2200]]); return done(`You decorate the nursery in a ${n.theme.toLowerCase()} theme, with matching bedding and wall art.` + paidNote()); })],
    ["nitem", `Furniture and decor: ${it[1]}, ${money(it[2])}. Tap to change`, () => { nItem = (nItem + 1) % WM_NURSERY_ITEMS.length; sfx(WM_NURSERY_ITEMS[nItem][3]); refreshAll(); say(`${WM_NURSERY_ITEMS[nItem][1]}, ${money(WM_NURSERY_ITEMS[nItem][2])}.`); }],
    ["nadd", "Add it to the nursery", () => {
      if (n.items.includes(it[0])) return no(`The nursery already has the ${it[1].toLowerCase()}.`);
      return checkout(it[2], it[1].toLowerCase(), () => { n.items.push(it[0]); sfx(it[3]); return done(`You set up the ${it[1].toLowerCase()} in the nursery.` + paidNote()); });
    }],
    ...WM_NURSERY_CLEAN.map(c => [`clean-${c[0]}`, c[1], () => {
      if (n.clean_day !== todayStr()) { n.clean_day = todayStr(); n.cleaned = []; }
      if (!n.cleaned.includes(c[0])) { n.cleaned.push(c[0]); n.clean = Math.min(100, n.clean + 8); }
      playSeq(c[3]); return done(`${c[2]} The nursery is ${n.clean} percent clean.`);
    }, c[2]]),
    ["tour", "Tour the nursery", () => say(nurseryTour())],
    ["back", "Back to My Home", () => show("home")],
  ]);
}
function refreshPlayroom() {
  if (!$("playroom-actions") || !data) return;
  const p = rooms().playroom, it = WM_PLAYROOM_ITEMS[prItem], kids = data.children || [];
  const have = WM_PLAYROOM_ITEMS.filter(x => p.items.includes(x[0]));
  setText("playroom-info", p.built ? `Your playroom has: ${have.map(x => x[1].toLowerCase()).join(", ") || "nothing yet"}.` : "No playroom yet. Build one, then fill it with toys and fun.");
  syncButtons($("playroom-actions"), [
    ["build", `Build a playroom (${money(WM_PLAYROOM_BUILD)})`, () => {
      if (p.built) return no("Your home already has a playroom.");
      return checkout(WM_PLAYROOM_BUILD, "building a playroom", () => { p.built = true;
        playSeq([["build_hammer", 0], ["build_saw", 800], ["build_hammer_3", 3200], ["paint_brush", 4200]]);
        return done("Builders turn the spare room into a bright playroom with soft carpet and big windows." + paidNote()); });
    }],
    ["pitem", `Add to the playroom: ${it[1]}, ${money(it[2])}. Tap to change`, () => { prItem = (prItem + 1) % WM_PLAYROOM_ITEMS.length; sfx(WM_PLAYROOM_ITEMS[prItem][3]); refreshAll(); say(`${WM_PLAYROOM_ITEMS[prItem][1]}, ${money(WM_PLAYROOM_ITEMS[prItem][2])}.`); }],
    ["padd", "Add it", () => {
      if (!p.built) return no("Build the playroom first.");
      if (p.items.includes(it[0])) return no(`The playroom already has the ${it[1].toLowerCase()}.`);
      return checkout(it[2], it[1].toLowerCase(), () => { p.items.push(it[0]); sfx(it[3]); return done(`You set up the ${it[1].toLowerCase()} in the playroom.` + paidNote()); });
    }],
    ["play", "Play in the playroom", () => {
      if (!p.built) return no("Build the playroom first.");
      if (!have.length) return no("The playroom is empty. Add a ball pit, a play kitchen or more first.");
      p.plays += 1;
      const picks = [...have].sort(() => Math.random() - 0.5).slice(0, 3);
      kids.forEach(k => { k.care = Math.max(20, Math.min(100, (k.care || 85) + 8)); });
      playSeq([...picks.map((x, i) => [x[3], i * 2200]), ["child_laugh", picks.length * 2200]]);
      return done(`${kids.length ? kids.map(k => k.name).join(", ") : "You"} play in the playroom: ${picks.map(x => x[1].toLowerCase()).join(", then ")}. Everyone is happy!`);
    }],
    ["back", "Back to My Home", () => show("home")],
  ]);
}

// ---------------------------------------------------------------- School for the Blind and the Guide Dog School
function blind() {
  const b = data.blind_school = data.blind_school || {}; b.done = b.done || {}; b.certificates = b.certificates || [];
  const g = data.guide_dog = data.guide_dog || {}; g.lessons = g.lessons || []; g.walks = g.walks || 0;
  return [b, g];
}
let bsCourse = 0, gdPick = 0, bsQuiz = null;
function refreshBlindSchool() {
  if (!$("bs-actions") || !data) return;
  const [b, g] = blind(), c = WM_BLIND_COURSES[bsCourse], n = b.done[c[0]] || 0;
  setText("bs-info", `Certificates: ${b.certificates.join(", ") || "none yet"}. ` + (g.dog ? `Your guide dog: ${g.dog}, ${g.breed}. Training lessons ${g.lessons.length} of ${WM_GUIDE_TRAINING.length}.` +
    (g.graduated ? " Graduated!" : "") : g.applied ? "You applied to the guide dog school. Choose your dog." : "No guide dog yet."));
  const items = [["course", `Class: ${c[1]} (${n} of ${c[3].length} lessons). Tap to change`, () => { bsCourse = (bsCourse + 1) % WM_BLIND_COURSES.length; bsQuiz = null; sfx("brailler_bell"); refreshAll(); say(WM_BLIND_COURSES[bsCourse][1] + "."); }]];
  if (bsQuiz) {
    items.push(...bsQuiz.options.map((o, i) => [`ans-${i}-${o}`, `Answer: ${o}`, () => {
      const lesson = c[3][b.done[c[0]] || 0]; bsQuiz = null;
      if (o !== lesson[2]) { sfx("warning"); return done(`Not quite. The answer is: ${lesson[2]}. ${lesson[0]} Try the lesson again.`, false); }
      b.done[c[0]] = (b.done[c[0]] || 0) + 1; sfx("ding");
      let msg = `Right! ${lesson[0]}`;
      if (b.done[c[0]] >= c[3].length && !b.certificates.includes(c[1])) { b.certificates.push(c[1]); msg += ` You finished ${c[1]} and earned a certificate!`; }
      return done(msg);
    }]));
  } else {
    items.push(["lesson", "Take the next lesson", () => {
      if (n >= c[3].length) return no(`You already finished ${c[1]}. Choose another class.`);
      const lesson = c[3][n];
      bsQuiz = { options: [lesson[2], lesson[3], lesson[4]].sort(() => Math.random() - 0.5) };
      playSeq(c[2]); refreshAll();
      say(`${lesson[0]} Question: ${lesson[1]} Choose an answer below.`);
      const a = $("bs-actions").querySelector('[data-key^="ans-"]'); if (a) a.focus();
    }]);
  }
  const dog = WM_GUIDE_DOGS[gdPick];
  items.push(["apply", "Apply to the guide dog school", () => {
    if (g.applied) return no("You already applied. Choose your dog and start training.");
    g.applied = true; playSeq([["door_open", 0], ["dog_bark_4", 1200]]);
    return done(`You apply to ${WM_GUIDE_DOG_SCHOOL}. An instructor walks with you to learn your pace and your routes. You are accepted!`);
  }]);
  items.push(["dog", `Dog: ${dog[0]}, a ${dog[2]} ${dog[1]}. Tap to change`, () => { gdPick = (gdPick + 1) % WM_GUIDE_DOGS.length; sfx("dog_bark_4"); refreshAll(); const d = WM_GUIDE_DOGS[gdPick]; say(`${d[0]}, a ${d[2]} ${d[1]}: ${d[3]}.`); }, dog[3]]);
  items.push(["match", "Be matched with this dog", () => {
    if (!g.applied) return no("Apply to the Guide Dog School first.");
    if (g.dog) return no(`${g.dog} is already your guide dog.`);
    g.dog = dog[0]; g.breed = `${dog[2]} ${dog[1]}`; playSeq([["dog_bark_4", 0], ["pet_adopt", 1000]]);
    return done(`You are matched with ${dog[0]}, a ${dog[2]} ${dog[1]}: ${dog[3]}.`);
  }]);
  items.push(["train", "Next training lesson", () => {
    if (!g.dog) return no("Get matched with a dog first.");
    const t = WM_GUIDE_TRAINING.find(x => !g.lessons.includes(x[0]));
    if (!t) return no(`You and ${g.dog} already graduated. Go for a walk together!`);
    g.lessons.push(t[0]); if (t[0] === "graduate") g.graduated = true;
    playSeq(t[3]); return done(`${t[1]} with ${g.dog}: ${t[2]}`);
  }]);
  items.push(["walk", "Walk with my guide dog", () => {
    if (!g.graduated) return no("Finish guide dog training first.");
    g.walks += 1; data.life.mental = clamp(data.life.mental + 3);
    playSeq([["footstep", 0], ["footstep_2", 450], ["footstep_3", 900], ["footstep_4", 1350], ["dog_bark_4", 2200]]);
    return done(`You and ${g.dog} walk ${pick(["to the corner store", "around the park and the duck pond", "to the bus stop", "downtown to the bank", "to church"])}. ${g.dog} stops at every curb and guides you around everything.`);
  }]);
  syncButtons($("bs-actions"), items);
}

// ---------------------------------------------------------------- twins, triplets and quadruplets
const BABY_COUNTS = [[1, "One baby"], [2, "Twins"], [3, "Triplets"], [4, "Quadruplets"]];
let babiesPick = 0;
function babiesWord(n) { return { 1: "a baby", 2: "twins", 3: "triplets", 4: "quadruplets" }[n] || "a baby"; }
startPregnancy = (orig => function (mode) {
  const r = orig(mode);
  const p = data.pregnancy;
  if (p && p.active && !p.babies) {
    const n = BABY_COUNTS[babiesPick][0];
    p.babies = n; p.sexes = [p.sex, ...Array.from({ length: n - 1 }, () => pick(["girl", "boy"]))];
    if (n > 1) { save(); say(`The ultrasound shows ${n} heartbeats. You are having ${babiesWord(n)}!`, false); }
  }
  return r;
})(startPregnancy);
haveBaby = (orig => function () {
  const p = data.pregnancy, n = (p && p.babies) || 1, sexes = (p && p.sexes) || [], before = (data.children || []).length;
  const r = orig();
  if (n > 1 && data.children.length > before) {
    const extra = [];
    for (let i = 1; i < n; i++) {
      const sex = sexes[i] || pick(["girl", "boy"]);
      const ideas = BABY_NAME_IDEAS[sex].filter(x => !data.children.some(k => k.name === x));
      const name = (p.names && p.names[i]) || pick(ideas.length ? ideas : BABY_NAME_IDEAS[sex]);
      data.children.push({ name, sex, born: todayStr(), parents: [data.driver, p.partner] });
      extra.push(name);
    }
    save(); refreshAll();
    say(`And there is more: your ${babiesWord(n)}! Welcome ${extra.join(" and ")} too. Change their names on the Children screen any time.`, false);
  }
  return r;
})(haveBaby);
refreshPregnancy = (orig => function () {
  orig();
  if (!$("preg-babies") || !data) return;
  const active = data.pregnancy && data.pregnancy.active;
  syncButtons($("preg-babies"), active ? [] : [["babies", `How many babies: ${BABY_COUNTS[babiesPick][1]}. Tap to change`, () => {
    babiesPick = (babiesPick + 1) % BABY_COUNTS.length; sfx("baby_heartbeat"); refreshAll(); say(BABY_COUNTS[babiesPick][1] + ".");
  }]]);
})(refreshPregnancy);

// ---------------------------------------------------------------- hooks: screens, refresh
refreshHomeNav = (orig => function () {
  orig();
  if (!$("home-nav") || !data) return;
  const extra = [["nursery", "Nursery", () => show("nursery"), "Paint, decorate, furnish and clean the nursery"],
                 ["playroom", "Playroom", () => show("playroom"), "Build a playroom and fill it with toys"]];
  for (const [key, label, fn, desc] of extra) {
    if (!$("home-nav").querySelector(`[data-key="${key}"]`)) {
      const b = document.createElement("button");
      b.className = "big"; b.dataset.key = key; b.textContent = `${label}. ${desc}`;
      b.addEventListener("click", () => { Sfx.unlock(); fn(); });
      $("home-nav").append(b);
    }
  }
})(refreshHomeNav);
Object.assign(FW_TAB_MUSIC, { nursery: FW_TAB_MUSIC.home, playroom: FW_TAB_MUSIC.home });
Object.assign(FW_TAB_ARRIVAL_SOUNDS, { nursery: "music_box", playroom: "toy_squeak" });
refreshAll = (orig => function () {
  orig();
  if (!data) return;
  refreshDealership(); refreshPlayground(); refreshDaycare(); refreshNursery(); refreshPlayroom(); refreshBlindSchool();
})(refreshAll);

if (typeof module !== "undefined") module.exports = { mwPrice, babiesWord };
