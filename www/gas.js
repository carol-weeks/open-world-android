/*
 * Open World 2.26.0: the Gas Station. Fill up or charge, buy beer, chips, candy, cigarettes and a lighter,
 * and play scratch-off lotto tickets.
 * The rules match gas_station.py in the Linux game; the lists come from rides_data.js.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

function gasState(d) {
  const g = d.gas_station = d.gas_station || {};
  g.tickets = g.tickets || 0; g.won = g.won || 0; g.best = g.best || 0;
  d.inventory.lighters = d.inventory.lighters || 0;
  return g;
}
load = (orig => function () { const d = orig(); gasState(d); return d; })(load);

function gasBuy(it) {
  if (data.money < it.price) return no(`The ${it.name.toLowerCase()} costs $${it.price.toFixed(2)}. You do not have enough cash.`);
  data.money -= it.price;
  gasState(data);
  const inv = data.inventory;
  let msg = `You buy a ${it.name.toLowerCase()} for $${it.price.toFixed(2)}.`;
  if (it.drinks) { inv.drinks = (inv.drinks || 0) + it.drinks; msg += ` You have ${inv.drinks} cold drinks.`; }
  if (it.smokes) { inv.smokes = (inv.smokes || 0) + it.smokes; msg += ` You have ${inv.smokes} cigarettes.`; }
  if (it.lighters) { inv.lighters += it.lighters; msg += ` You have ${inv.lighters} lighters.`; }
  if (it.hunger) {
    const dl = daily(); dl.hunger = Math.min(100, (dl.hunger || 0) + it.hunger);
    if (it.energy && data.life) data.life.energy = Math.min(100, data.life.energy + it.energy);
    msg += " You eat it right there in the car. Yum.";
  }
  sfx("register_beep"); sfx(it.sound, 400);
  if (it.sound === "gas_chips") sfx("gas_crunch", 3200);
  return done(msg);
}

function gasScratch(t) {
  if (data.money < t.price) return no(`A ${t.name} ticket costs $${t.price}. You do not have enough cash.`);
  data.money -= t.price;
  const g = gasState(data);
  g.tickets += 1;
  let roll = Math.random(), prize = 0;
  for (const [amount, chance] of [...t.prizes].reverse()) {      // biggest prize first
    if (roll < chance) { prize = amount; break; }
    roll -= chance;
  }
  let msg;
  if (prize) {
    data.money += prize; g.won += prize; g.best = Math.max(g.best, prize);
    msg = prize >= 1000 ? `You scratch the ${t.name} ticket... BIG WINNER! $${prize.toLocaleString("en-US")}! The whole store cheers.`
                        : `You scratch the ${t.name} ticket... Winner! $${prize.toLocaleString("en-US")}.`;
  } else msg = `You scratch the ${t.name} ticket... Not a winner this time.`;
  sfx("register_beep"); sfx("gas_scratch", 500); sfx("gas_scratch", 1600);
  if (prize) { sfx("lotto_win", 2700); sfx("cash", 3500); if (prize >= 1000) sfx("arena_cheer", 4000); }
  save(); refreshAll();
  say(`You buy a ${t.name} ticket and start scratching.`);
  setTimeout(() => say(msg), window.RF_WAIT_MS === undefined ? 2600 : window.RF_WAIT_MS);
  return prize;
}

function refreshGas() {
  if (!$("gas-store")) return;
  const g = gasState(data), inv = data.inventory;
  const fuel = isElectricNow() ? `Battery ${Math.round(data.fuel)} of ${tankSize()}.`
                               : `Tank ${Math.round(data.fuel)} of ${tankSize()} litres, gas $${FUEL_PRICE.toFixed(2)} a litre.`;
  setText("gas-info", `${fuel} Lotto tickets scratched: ${g.tickets}. Won $${g.won.toLocaleString("en-US")} in all, best win $${g.best.toLocaleString("en-US")}. ` +
    `You have ${inv.drinks || 0} cold drinks, ${inv.smokes || 0} cigarettes and ${inv.lighters || 0} lighters.`);
  syncButtons($("gas-store"), [
    ["fuel", isElectricNow() ? "Charge my battery" : "Fill up the tank", townRefuel],
    ...GS_ITEMS.map(it => ["g-" + it.id, `Buy ${it.name}, $${it.price.toFixed(2)}`, () => gasBuy(it), it.about]),
  ]);
  syncButtons($("gas-lotto"), GS_TICKETS.map(t => ["t-" + t.id, `Buy and scratch a ${t.name} ticket, $${t.price}`, () => gasScratch(t),
    `Top prize $${t.prizes[t.prizes.length - 1][0].toLocaleString("en-US")}`]));
}
refreshAll = (orig => function () { orig(); if (data) refreshGas(); })(refreshAll);
if (typeof DAILY_TAB_SCENES !== "undefined") DAILY_TAB_SCENES.gas = ["page_gas", 0.24];
if (typeof FW_TAB_MUSIC !== "undefined") FW_TAB_MUSIC.gas = "easy_lemon";
if (typeof FW_TAB_ARRIVAL_SOUNDS !== "undefined") FW_TAB_ARRIVAL_SOUNDS.gas = "shop_door";
