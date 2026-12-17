/*
 * Open World 2.28.0: Little Kettle Cafe (on the Kitchen screen), the Coffee Shops screen, and the
 * Flea Markets and Antique Stores screen.
 * The rules match cafe_market.py in the Linux game; the lists come from rides_data.js (CM_*).
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

const CM_MENU_BY_ID = Object.fromEntries(CM_CAFE_MENU.map(m => [m.id, m]));
const CM_UPGRADE_BY_ID = Object.fromEntries(CM_CAFE_UPGRADES.map(u => [u.id, u]));
const cm2 = v => Math.round(v * 100) / 100;
const cmPrice = v => "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function cafeState(d) {
  const c = d.cafe = d.cafe || {};
  c.served = c.served || 0; c.earned = c.earned || 0; c.tips = c.tips || 0; c.stars = c.stars || 0;
  c.upgrades = c.upgrades || [];
  if (c.order === undefined) c.order = null;
  return c;
}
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
load = (orig => function () { const d = orig(); cafeState(d); shopsState(d); marketsState(d); return d; })(load);

// ---------------------------------------------------------------- Little Kettle Cafe
const cafeLevel = () => Math.floor(cafeState(data).served / CM_LEVEL_EVERY) + 1;
const cafeMenu = () => { const up = cafeState(data).upgrades; return CM_CAFE_MENU.filter(m => !m.needs || up.includes(m.needs)); };
const tipBonus = () => cafeState(data).upgrades.reduce((a, u) => a + (CM_UPGRADE_BY_ID[u] ? CM_UPGRADE_BY_ID[u].tip : 0), 0);
const orderTotal = o => cm2(o.items.reduce((a, i) => a + CM_MENU_BY_ID[i].price, 0));
function orderWords(o) {
  const n = o.items.map(i => CM_MENU_BY_ID[i].name.toLowerCase());
  const what = n.length === 1 ? n[0] : n.slice(0, -1).join(", ") + " and " + n[n.length - 1];
  return `${o.customer} would like ${what}. That is ${cmPrice(orderTotal(o))}.`;
}
const cafePick = a => a[Math.floor(Math.random() * a.length)];

function cafeNext() {
  if (trip) return no("Stop driving first.");
  const c = cafeState(data);
  if (c.order) return no("A customer is still waiting. " + orderWords(c.order));
  const menu = cafeMenu(), count = cafeLevel() === 1 ? 1 : cafePick([1, 2, 2, 3]);
  c.order = { customer: cafePick(CM_CAFE_CUSTOMERS), items: Array.from({ length: count }, () => cafePick(menu).id) };
  if (snd()) Sfx.scene("room", "mall_cafe", 0.2, true);
  sfx("shop_bell");
  return done("The bell on the door rings. " + orderWords(c.order) + " Press Make the order.");
}

function cafeFinish(misses) {
  const c = cafeState(data), o = c.order;
  if (!o) return "There is no order to serve.";
  const total = orderTotal(o);
  const [stars, base, mood] = misses === 0 ? [3, 20, "is delighted"] : misses <= 2 ? [2, 10, "is happy"]
    : [1, 0, "waited a while, but says thanks"];
  const tip = cm2(total * (base + (base ? tipBonus() : 0)) / 100);
  const supplies = cm2(total * CM_SUPPLY_SHARE), profit = cm2(total - supplies + tip);
  const before = cafeLevel();
  data.money = cm2(data.money + profit);
  c.served += 1; c.earned = cm2(c.earned + profit); c.tips = cm2(c.tips + tip); c.stars += stars; c.order = null;
  let msg = `${o.customer.split(",")[0]} ${mood}. ${stars} ${stars === 1 ? "star" : "stars"}. Sale ${cmPrice(total)}, ` +
            `tip ${cmPrice(tip)}, supplies ${cmPrice(supplies)}. You made ${cmPrice(profit)}.`;
  if (cafeLevel() > before) msg += ` Your cafe reached level ${cafeLevel()}! Customers now order more at a time.`;
  return msg;
}

function cafeMake() {
  if (trip) return no("Stop driving first.");
  const c = cafeState(data);
  if (!c.order) return no("Nobody is waiting. Take the next customer first.");
  const steps = [];
  c.order.items.forEach(id => {
    const m = CM_MENU_BY_ID[id];
    m.steps.forEach(s => steps.push({ key: s.key, prompt: `${m.name}: ${s.prompt}`, sound: s.sound, done: s.done }));
  });
  steps.push({ key: "h", prompt: "Hand the order over the counter.", sound: "register_beep", done: "The order is served." });
  if (snd()) Sfx.scene("room", "mall_cafe", 0.2, true);
  startTask("kitchen", `the order for ${c.order.customer}`, steps, t => cafeFinish(t.misses || 0), "Let's make it.");
  return true;
}

function cafeBuy(u) {
  const c = cafeState(data);
  if (c.upgrades.includes(u.id)) return no(`Your cafe already has the ${u.name.toLowerCase()}.`);
  if (data.money < u.price) return no(`The ${u.name.toLowerCase()} costs ${cmPrice(u.price)}. You have ${cmPrice(data.money)} cash.`);
  data.money = cm2(data.money - u.price);
  c.upgrades.push(u.id);
  sfx("register_beep");
  return done(`You bought the ${u.name.toLowerCase()} for ${cmPrice(u.price)}. ${u.about}`);
}

function refreshCafe() {
  if (!$("cafe-list")) return;
  const c = cafeState(data);
  setText("cafe-info", `${CM_CAFE_NAME}, level ${cafeLevel()}. Served ${c.served} customers, ${c.stars} stars, made ` +
    `${cmPrice(c.earned)} with ${cmPrice(c.tips)} in tips. Tips are ${tipBonus()} percent higher from your upgrades. ` +
    `On the menu: ${cafeMenu().map(m => m.name.toLowerCase()).join(", ")}.` +
    (c.order ? " Waiting: " + orderWords(c.order) : " Nobody is waiting. Take the next customer."));
  syncButtons($("cafe-list"), [
    ["next", "Take the next customer", cafeNext],
    ["make", "Make the order", cafeMake],
    ["hear", "Hear the order", () => say(c.order ? orderWords(c.order) : "Nobody is waiting. Take the next customer.")],
  ]);
  syncButtons($("cafe-upgrades"), CM_CAFE_UPGRADES.map(u => [
    "u-" + u.id, c.upgrades.includes(u.id) ? `${u.name}: you have it` : `Buy ${u.name}, ${cmPrice(u.price)}`,
    () => cafeBuy(u), u.about]));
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
