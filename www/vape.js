/*
 * Open World 2.27.0: the Vape Shop. Buy a vape, pods or e-juice in many flavors.
 * Once you buy a vape it replaces smoking: K and the Smoke buttons take a vape hit instead
 * (doSmoke in life.js asks vaping()).
 * The rules match vape_shop.py in the Linux game; the lists come from rides_data.js.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

const VS_DEVICE_BY_ID = Object.fromEntries(VS_DEVICES.map(v => [v.id, v]));
const VS_REFILL_BY_ID = Object.fromEntries(VS_REFILLS.map(r => [r.id, r]));

function vapeState(d) {
  const v = d.vape_shop = d.vape_shop || {};
  if (v.device === undefined) v.device = null;
  v.puffs = v.puffs || 0;
  v.hits = v.hits || 0;
  if (!VS_FLAVORS.includes(v.flavor)) v.flavor = VS_FLAVORS[0];
  v.use_vape = !!v.use_vape;
  return v;
}
load = (orig => function () { const d = orig(); vapeState(d); return d; })(load);

function vaping() {
  if (!data) return false;
  const v = vapeState(data);
  return !!(v.device && v.use_vape);
}

function vapeName() {
  const v = vapeState(data);
  return v.device ? `${v.flavor.toLowerCase()} ${VS_DEVICE_BY_ID[v.device].name.toLowerCase()}` : "no vape";
}

function vapeBuyDevice(it) {
  if (data.money < it.price) return no(`The ${it.name.toLowerCase()} costs $${it.price.toFixed(2)}. You do not have enough cash.`);
  const v = vapeState(data);
  const old = v.device;
  data.money -= it.price;
  v.device = it.id;
  v.puffs = it.puffs;          // a new vape starts with only what comes in the box
  v.use_vape = true;
  let msg = `You buy a ${it.name.toLowerCase()} in ${v.flavor} for $${it.price.toFixed(2)}. ${it.puffs} puffs.`;
  if (old && old !== it.id) msg += ` It replaces your ${VS_DEVICE_BY_ID[old].name.toLowerCase()}.`;
  msg += " Your vape now replaces smoking: press K, or Have a vape on the Home screen.";
  sfx("register_beep"); sfx("shopping_bag", 400);
  return done(msg);
}

function vapeBuyRefill(r) {
  const v = vapeState(data);
  const need = VS_DEVICE_BY_ID[r.fits].name.toLowerCase();
  if (v.device !== r.fits) return no(`The ${r.name.toLowerCase()} only fit a ${need}. Buy a ${need} first.`);
  if (data.money < r.price) return no(`The ${r.name.toLowerCase()} cost $${r.price.toFixed(2)}. You do not have enough cash.`);
  data.money -= r.price;
  v.puffs += r.puffs;
  sfx("register_beep"); sfx("shopping_bag", 400);
  return done(`You buy ${r.name.toLowerCase()} in ${v.flavor} for $${r.price.toFixed(2)}. ${v.puffs} puffs left.`);
}

function vapeFlavor(f) {
  vapeState(data).flavor = f;
  return done(`Flavor set to ${f}. Your next vape or refill comes in ${f}.`);
}

function vapeToggle() {
  const v = vapeState(data);
  if (!v.device) return no("You do not have a vape yet. Buy one first.");
  v.use_vape = !v.use_vape;
  return done(v.use_vape ? `You put the cigarettes away. K now takes a hit from your ${vapeName()}.`
                         : "You put the vape in your pocket. K lights a cigarette again.");
}

function doVape() {
  if (!parkedOrHome("vape")) return false;
  const v = vapeState(data);
  if (!v.device) return no("You do not have a vape. Buy one at the Vape Shop.");
  const dev = VS_DEVICE_BY_ID[v.device];
  if (v.puffs <= 0) {
    return no(dev.refill ? `Your ${dev.name.toLowerCase()} is empty. Buy ${VS_REFILL_BY_ID[dev.refill].name.toLowerCase()} at the Vape Shop.`
                         : "Your disposable vape is used up. Buy a new one at the Vape Shop.");
  }
  v.puffs -= 1;
  v.hits += 1;
  sfx("vape_hit");
  const cloud = v.device === "box" ? "a huge cloud" : "a sweet cloud";
  return done(`You press the button, take a long pull of ${v.flavor} from your ${dev.name.toLowerCase()} ` +
              `and blow out ${cloud}. ${v.puffs} puffs left.`);
}

function refreshVape() {
  if (!$("vape-shelf")) return;
  const v = vapeState(data);
  const using = v.use_vape ? "It replaces smoking now." : "It is in your pocket; K smokes cigarettes.";
  setText("vape-info", (v.device
    ? `You have a ${vapeName()} with ${v.puffs} puffs left. ${using} Vape hits taken: ${v.hits}.`
    : `You do not have a vape yet. Flavor picked: ${v.flavor}.`) + ` Cash: $${data.money.toFixed(2)}.`);
  syncButtons($("vape-shelf"), [
    ...VS_DEVICES.map(it => ["d-" + it.id, `Buy ${it.name}, $${it.price.toFixed(2)}`, () => vapeBuyDevice(it), it.about]),
    ...VS_REFILLS.map(r => ["r-" + r.id, `Buy ${r.name}, $${r.price.toFixed(2)}`, () => vapeBuyRefill(r), r.about]),
    ["hit", "Take a vape hit", doVape],
    ["toggle", v.use_vape ? "Switch back to cigarettes" : "Use my vape instead of cigarettes", vapeToggle],
  ]);
  syncButtons($("vape-flavors"), VS_FLAVORS.map((f, i) => ["f" + i, f === v.flavor ? `${f}, picked` : f, () => vapeFlavor(f)]));
  if ($("w-smoke")) $("w-smoke").textContent = vaping() ? "Vape" : "Smoke";
}
refreshAll = (orig => function () { orig(); if (data) refreshVape(); })(refreshAll);
if (typeof DAILY_TAB_SCENES !== "undefined") DAILY_TAB_SCENES.vape = ["page_vape", 0.24];
if (typeof FW_TAB_MUSIC !== "undefined") FW_TAB_MUSIC.vape = "lobby_time";
if (typeof FW_TAB_ARRIVAL_SOUNDS !== "undefined") FW_TAB_ARRIVAL_SOUNDS.vape = "shop_bell";
