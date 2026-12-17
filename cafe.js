/*
 * Open World 2.28.0: home cooking (on the Kitchen screen, 2.28.2), the Coffee Shops screen, and the
 * Flea Markets and Antique Stores screen.
 * The rules match cafe_market.py in the Linux game; the lists come from rides_data.js (CM_*).
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

const cm2 = v => Math.round(v * 100) / 100;
const cmPrice = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cafePick = a => a[Math.floor(Math.random() * a.length)];

function shopsState(d) {
  const s = d.coffee_shops = d.coffee_shops || {};
  s.punch = s.punch || {}; s.visits = s.visits || 0; s.favorite = s.favorite || "";
  return s;
}
function marketsState(d) {
  const m = d.markets = d.markets || {};
  m.sold = m.sold || []; m.deals = m.deals || {}; m.bought = m.bought || 0; m.saved = m.saved || 0;
  return m;
}
load = (orig => function () { const d = orig(); homeCookState(d); shopsState(d); marketsState(d); return d; })(load);

// ---------------------------------------------------------------- Cook for Yourself and Your Family
// 2.28.2: home cooking on the Kitchen screen, not a cafe. Same rules as cafe_market.py.
const HC_DISH_BY_ID = Object.fromEntries(CM_HOME_DISHES.map(m => [m.id, m]));
const HC_ITEM_BY_ID = Object.fromEntries(CM_HOME_KITCHEN_ITEMS.map(u => [u.id, u]));
function homeCookState(d) {
  const h = d.home_cook = d.home_cook || {};
  const old = d.cafe;
  if (old) {
    delete d.cafe;
    if (h.dishes === undefined) h.dishes = old.served || 0;
    if (h.stars === undefined) h.stars = old.stars || 0;
    if (!h.items) h.items = (old.upgrades || []).filter(u => HC_ITEM_BY_ID[u]);
    const refund = (old.upgrades || []).reduce((a, u) => a + (CM_OLD_CAFE_REFUNDS[u] || 0), 0);
    if (refund) d.money = cm2((d.money || 0) + refund);
  }
  h.dishes = h.dishes || 0; h.stars = h.stars || 0; h.items = h.items || []; h.family_meals = h.family_meals || 0;
  if (h.request === undefined) h.request = null;
  return h;
}
const cookLevel = () => Math.floor(homeCookState(data).dishes / CM_LEVEL_EVERY) + 1;
const homeJoy = () => homeCookState(data).items.reduce((a, u) => a + (HC_ITEM_BY_ID[u] ? HC_ITEM_BY_ID[u].joy : 0), 0);
function household() {
  const people = [{ who: "you", name: "You", grown_up: true }];
  if (data.spouse) people.push({ who: "spouse", name: data.spouse, grown_up: true });
  (data.children || []).forEach(k => {
    const years = Math.floor((k.days || 0) / 30);
    if (years >= 1 && k.name) people.push({ who: "child", name: k.name, grown_up: years >= 13 });
  });
  return people;
}
const homeDishes = (grownUp = true) => { const have = homeCookState(data).items;
  return CM_HOME_DISHES.filter(m => (!m.needs || have.includes(m.needs)) && (grownUp || !m.grown_up)); };
const requestCost = r => cm2(r.items.reduce((a, i) => a + HC_DISH_BY_ID[i].cost, 0));
function requestWords(r) {
  const n = r.items.map(i => HC_DISH_BY_ID[i].name.toLowerCase());
  const what = n.length === 1 ? n[0] : n.slice(0, -1).join(", ") + " and " + n[n.length - 1];
  const g = `Groceries: ${cmPrice(requestCost(r))}.`;
  return r.who === "you" ? `You are hungry and feel like making yourself ${what}. ${g}`
    : `${r.name} comes into the kitchen and asks if you could make ${what}. ${g}`;
}
const atHomeInside = () => { const c = daily().commute; return c.place === "home" && c.stage === "inside"; };

function homeCookNext() {
  if (trip) return no("Stop driving first.");
  if (!atHomeInside()) return no("You need to be inside at home to cook. Drive home and walk inside on the Drive screen.");
  const h = homeCookState(data);
  if (h.request) return no("You are already making something. " + requestWords(h.request));
  const person = cafePick(household());
  const menu = homeDishes(person.grown_up), count = cookLevel() === 1 ? 1 : cafePick([1, 1, 2, 2, 3]);
  h.request = { who: person.who, name: person.name, items: Array.from({ length: count }, () => cafePick(menu).id) };
  if (snd()) Sfx.scene("room", "room_kitchen", 0.2, true);
  sfx("fridge_open");
  return done(requestWords(h.request) + " Press Make it.");
}

function homeCookFinish(misses) {
  const h = homeCookState(data), r = h.request;
  if (!r) return "Nobody is waiting for food.";
  const dishes = r.items.map(i => HC_DISH_BY_ID[i]);
  const stars = misses === 0 ? 3 : misses <= 2 ? 2 : 1, extra = homeJoy() + (stars === 3 ? 2 : 0);
  const life = data.life, dl = daily(), before = cookLevel();
  let msg;
  if (r.who === "you") {
    dl.hunger = Math.min(100, dl.hunger + dishes.reduce((a, m) => a + m.hunger, 0));
    life.energy = clamp(life.energy + dishes.reduce((a, m) => a + m.energy, 0));
    life.mental = clamp(life.mental + dishes.reduce((a, m) => a + m.mental, 0) + extra);
    const taste = { 3: "It is delicious.", 2: "It is pretty good.", 1: "It is a little messy, but it fills you up." }[stars];
    msg = `You sit down and eat. ${taste} You feel ${hungerWords(dl.hunger)}.`;
  } else {
    h.family_meals += 1;
    life.mental = clamp(life.mental + 3 + extra);
    msg = `${r.name} ${{ 3: "loves it and gives you a big thank you", 2: "likes it and says thank you", 1: "eats it anyway and smiles at you" }[stars]}.`;
    if (r.who === "child") {
      const kid = (data.children || []).find(k => k.name === r.name);
      if (kid) { kid.care = clamp((kid.care || 85) + 3 + extra, 20, 100); msg += ` Care ${kid.care} of 100.`; }
    }
    msg += " Cooking for your family makes you happy too.";
  }
  h.dishes += dishes.length; h.stars += stars; h.request = null;
  msg = `${stars} ${stars === 1 ? "star" : "stars"}. ` + msg;
  if (cookLevel() > before) msg += ` You are now a level ${cookLevel()} home cook! People ask for more at once.`;
  return msg;
}

function homeCookMake() {
  if (trip) return no("Stop driving first.");
  if (!atHomeInside()) return no("You need to be inside at home to cook. Drive home and walk inside on the Drive screen.");
  const r = homeCookState(data).request;
  if (!r) return no("Nobody is hungry yet. Press Who is hungry first.");
  return checkout(requestCost(r), "Groceries", () => {
    const steps = [];
    r.items.forEach(id => { const m = HC_DISH_BY_ID[id];
      m.steps.forEach(s => steps.push({ key: s.key, prompt: `${m.name}: ${s.prompt}`, sound: s.sound, done: s.done })); });
    steps.push({ key: "h", prompt: r.who === "you" ? "Sit down at the table and enjoy it." : `Bring it to the table for ${r.name}.`,
                 sound: "cook_plate", done: "It is on the table." });
    if (snd()) Sfx.scene("room", "room_kitchen", 0.2, true);
    const who = r.who === "you" ? "yourself" : r.name;
    startTask("kitchen", `cooking for ${who}`, steps, t => homeCookFinish(t.misses || 0) + paidNote(), `Let's cook for ${who}.`);
    return true;
  });
}

function homeCookBuy(u) {
  const h = homeCookState(data);
  if (h.items.includes(u.id)) return no(`Your kitchen already has the ${u.name.toLowerCase()}.`);
  if (data.money < u.price) return no(`The ${u.name.toLowerCase()} costs ${cmPrice(u.price)}. You have ${cmPrice(data.money)} cash.`);
  data.money = cm2(data.money - u.price);
  h.items.push(u.id);
  sfx("register_beep");
  return done(`You bought the ${u.name.toLowerCase()} for ${cmPrice(u.price)}. ${u.about}`);
}

function refreshCafe() {
  if (!$("cafe-list")) return;
  const h = homeCookState(data), people = household();
  const fam = people.length === 1 ? "It is just you at home right now." : "At home: you, " + people.slice(1).map(p => p.name).join(", ") + ".";
  setText("cafe-info", `${fam} Home cook level ${cookLevel()}. You have made ${h.dishes} dishes and earned ${h.stars} stars` +
    (h.family_meals ? `, with ${h.family_meals} meals for your family` : "") + `. You can make: ` +
    homeDishes().map(m => m.name.toLowerCase()).join(", ") + "." +
    (h.request ? " Waiting: " + requestWords(h.request) : " Nobody is hungry yet. Check who is hungry."));
  syncButtons($("cafe-list"), [
    ["next", "Who is hungry?", homeCookNext],
    ["make", "Make it", homeCookMake],
    ["hear", "Hear what they asked for", () => say(h.request ? requestWords(h.request) : "Nobody is hungry yet. Press Who is hungry.")],
  ]);
  syncButtons($("cafe-upgrades"), CM_HOME_KITCHEN_ITEMS.map(u => [
    "u-" + u.id, h.items.includes(u.id) ? `${u.name}: you have it` : `Buy ${u.name}, ${cmPrice(u.price)}`, () => homeCookBuy(u), u.about]));
}

// ---------------------------------------------------------------- Coffee Shops
let coffeeShop = 0;
function coffeePrice(shop, it) {
  return (shopsState(data).punch[shop.id] || 0) >= CM_PUNCH_FREE - 1 ? 0 : it.price;
}
function punchWords(shop) {
  const n = shopsState(data).punch[shop.id] || 0;
  return n >= CM_PUNCH_FREE - 1 ? "Your punch card is full: the next thing here is free."
    : `Punch card: ${n} of ${CM_PUNCH_FREE - 1}. The tenth is free.`;
}
function enjoy(shop, it, paid) {
  const s = shopsState(data), free = paid <= 0;
  s.punch[shop.id] = free ? 0 : (s.punch[shop.id] || 0) + 1;
  s.visits += 1; s.favorite = it.name;
  for (const k of ["energy", "mental"]) if (it[k]) data.life[k] = clamp(data.life[k] + it[k]);
  if (it.hunger) { const dl = daily(); dl.hunger = clamp(dl.hunger + it.hunger); }
  const feel = [];
  if (it.energy) feel.push("more awake");
  if (it.mental) feel.push("happier");
  if (it.hunger) feel.push("less hungry");
  return (free ? `Free with your punch card: ${it.name}.` : `You enjoy the ${it.name}.`) +
    (feel.length ? " You feel " + feel.join(" and ") + "." : "");
}
function coffeeBuy(shop, it) {
  const price = coffeePrice(shop, it);
  const finish = () => {
    const msg = enjoy(shop, it, price);
    sfx(price ? "register_beep" : "shop_bell"); sfx("coffee_pour", 400);
    return done(msg + (price ? paidNote() : ""));
  };
  return price > 0 ? checkout(price, it.name, finish) : finish();
}
function refreshCoffee() {
  if (!$("coffee-menu")) return;
  const shop = CM_COFFEE_SHOPS[coffeeShop];
  setText("coffee-info", `${shop.name}. ${shop.about} ${punchWords(shop)} Cash: ${cmPrice(data.money)}.`);
  syncButtons($("coffee-shops"), CM_COFFEE_SHOPS.map((s, i) => ["s-" + s.id, i === coffeeShop ? `${s.name}, chosen` : s.name,
    () => { coffeeShop = i; sfx("shop_bell"); refreshAll(); say(`${s.name}. ${s.about}`); }]));
  syncButtons($("coffee-menu"), [payWithItem(), ...shop.items.map((it, i) => {
    const p = coffeePrice(shop, it);
    return [`i-${shop.id}-${i}`, `Order ${it.name}, ${p ? cmPrice(p) : "free with your punch card"}`, () => coffeeBuy(shop, it), it.desc];
  })]);
}

// ---------------------------------------------------------------- Flea Markets and Antique Stores
let fleaMarket = 0, fleaVendor = 0;
const itemKey = (m, v, it) => `${m.id}:${v.id}:${it.name}`;
const isSold = (m, v, it) => m.kind === "antique" && marketsState(data).sold.includes(itemKey(m, v, it));
const marketPrice = (m, v, it) => marketsState(data).deals[itemKey(m, v, it)] || it.price;

function fleaHaggle(m, v, it) {
  if (isSold(m, v, it)) return no(`The ${it.name} is already sold.`);
  const st = marketsState(data), key = itemKey(m, v, it);
  if (key in st.deals) return no("You already made an offer on this. " + (st.deals[key] ? `Your deal is ${cmPrice(st.deals[key])}.` : "The seller said no."));
  if (v.haggle <= 0) { st.deals[key] = 0; save(); return no(`The seller at ${v.name} shakes their head. Prices are firm here.`); }
  const price = cm2(it.price * (100 - v.haggle) / 100);
  st.deals[key] = price;
  sfx("cash");
  return done(`You offer less. The seller at ${v.name} thinks it over and agrees: ${cmPrice(price)} instead of ${cmPrice(it.price)}.`);
}
function fleaBuy(m, v, it) {
  if (isSold(m, v, it)) return no(`The ${it.name} is already sold. Antiques are one of a kind.`);
  const price = marketPrice(m, v, it);
  return checkout(price, it.name, () => {
    const st = marketsState(data);
    if (m.kind === "antique") st.sold.push(itemKey(m, v, it));
    st.bought += 1;
    st.saved = cm2(st.saved + Math.max(0, it.price - price));
    const notes = applyItem({ id: `${m.id}_${v.id}` }, it);
    sfx("cash"); sfx("shopping_bag", 400);
    return done(`You bought the ${it.name} for ${cmPrice(price)}.` + (notes ? " " + notes[0].toUpperCase() + notes.slice(1) + "." : "") + paidNote());
  });
}
function refreshFlea() {
  if (!$("flea-items")) return;
  const m = CM_MARKETS[fleaMarket], v = m.vendors[Math.min(fleaVendor, m.vendors.length - 1)], st = marketsState(data);
  const left = m.vendors.reduce((a, x) => a + x.items.filter(it => !isSold(m, x, it)).length, 0);
  setText("flea-info", `${m.name}, a ${m.kind === "flea" ? "flea market" : "antique store"} with ${m.vendors.length} sellers and ` +
    `${left} things for sale. ${m.about}${m.kind === "antique" ? " Every antique is one of a kind." : ""} You can make an offer ` +
    `once on each thing. You have bought ${st.bought} things at markets and saved ${cmPrice(st.saved)} by haggling. ` +
    `Seller: ${v.name}. ${v.about} Cash: ${cmPrice(data.money)}.`);
  syncButtons($("flea-markets"), CM_MARKETS.map((x, i) => ["m-" + x.id,
    `${x.name} (${x.kind === "flea" ? "flea market" : "antique store"})${i === fleaMarket ? ", chosen" : ""}`,
    () => { fleaMarket = i; fleaVendor = 0; if (snd()) Sfx.scene("room", CM_TAB_SCENES.fleamarket[0], 0.24, true); sfx("shop_door"); refreshAll(); say(`${x.name}. ${x.about}`); }]));
  syncButtons($("flea-vendors"), m.vendors.map((x, i) => ["v-" + m.id + x.id, `${x.name}${i === fleaVendor ? ", chosen" : ""}`,
    () => { fleaVendor = i; sfx("shop_bell_2"); refreshAll(); say(`${x.name}. ${x.about} ` + (x.haggle ? `They will come down ${x.haggle} percent if you make an offer.` : "Prices are firm here.")); }]));
  syncButtons($("flea-items"), [payWithItem(), ...v.items.flatMap((it, i) => {
    const k = `${m.id}-${v.id}-${i}`;
    if (isSold(m, v, it)) return [["sold-" + k, `${it.name}: sold`, () => no(`The ${it.name} is already sold. Antiques are one of a kind.`), it.desc]];
    const p = marketPrice(m, v, it);
    return [["buy-" + k, `Buy ${it.name}, ${cmPrice(p)}${p !== it.price ? " (your deal)" : ""}`, () => fleaBuy(m, v, it),
             it.desc + (m.kind === "antique" ? " One of a kind." : "")],
            ["offer-" + k, `Make an offer on ${it.name}`, () => fleaHaggle(m, v, it)]];
  })]);
}

refreshAll = (orig => function () { orig(); if (data) { refreshCafe(); refreshCoffee(); refreshFlea(); } })(refreshAll);
if (typeof DAILY_TAB_SCENES !== "undefined") { DAILY_TAB_SCENES.coffee = CM_TAB_SCENES.coffee; DAILY_TAB_SCENES.fleamarket = CM_TAB_SCENES.fleamarket; }
if (typeof FW_TAB_MUSIC !== "undefined") { FW_TAB_MUSIC.coffee = "cool_vibes"; FW_TAB_MUSIC.fleamarket = "the_entertainer"; }
if (typeof FW_TAB_ARRIVAL_SOUNDS !== "undefined") { FW_TAB_ARRIVAL_SOUNDS.coffee = "coffee_pour"; FW_TAB_ARRIVAL_SOUNDS.fleamarket = "shop_bell_2"; }
