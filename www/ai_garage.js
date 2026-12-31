// Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// 2.41.0: AI helicopters, and vehicles that Sona AI delivers: buy, try, pick up or return. The same rules as
// ai_garage.py in Open World for Linux (helicopters and prices are in ai_garage_data.js).
// cars: [[name, price]] that Sona AI can bring. trucks: the names of all vehicles.
"use strict";

const aigNow = () => Date.now() / 1000;
const aigCents = v => Math.round(v * 100) / 100;
const aigHeli = id => AIG_HELIS.find(h => h.id === id);
const aigShort = h => h.name.split(" ")[0];
const aigMoney = v => "$" + (v = aigCents(v)).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
function aigState(d) {
  const st = d.ai_garage = d.ai_garage || {};
  for (const [k, v] of [["helis", {}], ["orders", {}], ["deals", {}], ["flights", 0], ["air_km", 0], ["returned", 0]]) if (!(k in st)) st[k] = v;
  return st;
}
function aigPay(d, price, what) {
  if (d.money < price) return `${what} costs ${aigMoney(price)}, and you have ${aigMoney(d.money)} in cash.`;
  d.money = aigCents(d.money - price);
  return null;
}
function aigGive(d, v) { d.money = aigCents(d.money + v); }

// ---- AI helicopters ----
function aigBuyHeli(d, id) {
  const h = aigHeli(id), mine = aigState(d).helis;
  if (!h) return [false, "Choose a helicopter first."];
  if (mine[id]) return [false, `${h.name} is already yours.`];
  const problem = aigPay(d, h.price, h.name);
  if (problem) return [false, problem];
  mine[id] = { charge: 100 };
  return [true, `You bought ${h.name} for ${aigMoney(h.price)}. ${aigShort(h)} flies itself: choose a city and get in.`];
}
function aigSellHeli(d, id) {
  const h = aigHeli(id), mine = aigState(d).helis;
  if (!h || !mine[id]) return [false, "You do not own that helicopter."];
  delete mine[id];
  const value = aigCents(h.price * AIG_SELL_SHARE);
  aigGive(d, value);
  return [true, `You sold ${h.name} for ${aigMoney(value)}.`];
}
function aigChargeHeli(d, id) {
  const h = aigHeli(id), rec = aigState(d).helis[id];
  if (!h || !rec) return [false, "You do not own that helicopter."];
  const need = 100 - rec.charge;
  if (need < 1) return [false, `${aigShort(h)} is already fully charged.`];
  const cost = aigCents(need * AIG_CHARGE_PRICE), problem = aigPay(d, cost, `Charging ${aigShort(h)}`);
  if (problem) return [false, problem];
  rec.charge = 100;
  return [true, `${aigShort(h)} is fully charged, for ${aigMoney(cost)}.`];
}
const aigTenth = v => Math.round(v * 10) / 10;
function aigFlyHeli(d, id, dest, km, cargo = false) {
  const h = aigHeli(id), st = aigState(d), rec = st.helis[id], here = d.city;
  if (!h || !rec) return [false, "Buy this helicopter first, then it can fly you."];
  if (dest === here) return [false, `You are already in ${here}.`];
  const need = aigTenth(Math.max(2, km * 100 / h.range));
  if (need > 100) return [false, `${dest} is too far for ${aigShort(h)}. Choose a helicopter with a longer range.`];
  if (rec.charge < need) return [false, `${aigShort(h)} needs ${need} percent battery to reach ${dest}, and has ${rec.charge}. Charge it first.`];
  rec.charge = aigTenth(rec.charge - need);
  st.flights += 1;
  st.air_km = aigTenth(st.air_km + km);
  d.city = dest;
  const minutes = Math.max(1, Math.round(km * 60 / h.speed));
  let msg = `${aigShort(h)} flew you ${km} km from ${here} to ${dest} in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
  if (cargo) {
    const pay = Math.round(km * h.cargo);
    aigGive(d, pay);
    if (d.stats) d.stats.earned = aigCents((d.stats.earned || 0) + pay);
    msg += ` The cargo is delivered, and you earned ${aigMoney(pay)}.`;
  }
  return [true, `${msg} Battery ${rec.charge} percent.`];
}
function aigHeliLine(d, h) {
  const rec = aigState(d).helis[h.id];
  return rec ? `Yours. Battery ${rec.charge} percent, good for ${Math.round(rec.charge * h.range / 100)} km.`
    : `${h.desc} ${h.speed} km per hour, ${h.range} km on a full battery.`;
}

// ---- vehicles delivered by Sona AI ----
const aigOwns = (d, trucks, name) => trucks.includes(name) && (d.owned || []).includes(trucks.indexOf(name));
const aigTryPrice = price => Math.max(50, Math.round(price * AIG_TRY_SHARE));
const aigPrice = (cars, name) => (cars.find(c => c[0] === name) || [])[1];
function aigOrder(d, cars, trucks, name, deal, way, now = aigNow()) {
  const st = aigState(d), price = aigPrice(cars, name), w = AIG_WAYS.find(x => x.id === way);
  if (price === undefined || !w || !["buy", "try"].includes(deal)) return [false, "Choose a vehicle first."];
  if (aigOwns(d, trucks, name)) return [false, `You already have the ${name}.`];
  if (st.orders[name]) return [false, `The ${name} is already ordered.`];
  const cost = deal === "buy" ? price : aigTryPrice(price);
  const problem = aigPay(d, cost + w.fee, `The ${name}${deal === "try" ? " for three days" : ""}${w.fee ? " with helicopter delivery" : ""}`);
  if (problem) return [false, problem];
  st.orders[name] = { deal, paid: cost, fee: w.fee, way, due: now + w.seconds, told: false };
  return [true, (deal === "buy" ? `You bought the ${name} for ${aigMoney(cost)}. ` : `You can try the ${name} for three days, for ${aigMoney(cost)}. `) + {
    drive: "It drives itself to you and is there in about a minute.",
    heli: `A cargo helicopter brings it in a moment, for ${aigMoney(w.fee)}.`,
    pickup: "Sona AI gets it ready. Then press Pick up my vehicle.",
  }[way]];
}
function aigHandOver(d, trucks, name, now) {
  const st = aigState(d), o = st.orders[name], days = o.deal === "try" ? AIG_TRY_DAYS : AIG_RETURN_DAYS;
  delete st.orders[name];
  if (!aigOwns(d, trucks, name)) (d.owned = d.owned || []).push(trucks.indexOf(name));
  st.deals[name] = { deal: o.deal, paid: o.paid, until: now + days * AIG_DAY };
  return o.deal === "try" ? `You can try it for ${days} days, then return it or buy it.` : `You can return it within ${days} days.`;
}
function aigPickUp(d, trucks, now = aigNow()) {
  const st = aigState(d), waiting = Object.keys(st.orders).filter(n => st.orders[n].way === "pickup"), ready = waiting.filter(n => st.orders[n].due <= now);
  if (!waiting.length) return [false, "No vehicle is waiting for you to pick it up."];
  if (!ready.length) return [false, "Your vehicle is not ready yet. Sona AI tells you when it is."];
  const words = ready.map(n => aigHandOver(d, trucks, n, now));
  return [true, `You picked up the ${ready.join(" and the ")}. ${words[0]} Drive it now, or choose it in the Garage.`];
}
function aigTakeBack(d, trucks, name) {
  const i = trucks.indexOf(name), owned = d.owned || [];
  if (d.truck === i) {
    const other = owned.find(x => x !== i);
    if (other === undefined) return false;
    d.truck = other;
  }
  if (owned.includes(i)) owned.splice(owned.indexOf(i), 1);
  for (const k of ["upgrades", "vehicle_colors"]) if (d[k]) delete d[k][String(i)];
  delete aigState(d).deals[name];
  aigState(d).returned += 1;
  return true;
}
function aigGiveBack(d, trucks, name, now = aigNow()) {
  const st = aigState(d), o = st.orders[name], deal = st.deals[name];
  if (o) {
    delete st.orders[name];
    aigGive(d, o.paid + o.fee);
    return [true, `Sona AI canceled the ${name} and gave you back ${aigMoney(o.paid + o.fee)}.`];
  }
  if (!deal || !aigOwns(d, trucks, name)) return [false, "Sona AI only takes back vehicles that it brought you."];
  if (deal.until < now) return [false, `The ${AIG_RETURN_DAYS} days to return the ${name} are over. You can sell it on the Marketplace.`];
  if (!aigTakeBack(d, trucks, name)) return [false, "This is your only vehicle. Get another one first."];
  if (deal.deal === "try") return [true, `The ${name} drives itself back to the dealer. Thank you for trying it.`];
  aigGive(d, deal.paid);
  return [true, `The ${name} drives itself back to the dealer, and you got all ${aigMoney(deal.paid)} back.`];
}
function aigKeep(d, cars, trucks, name, now = aigNow()) {
  const deal = aigState(d).deals[name], price = aigPrice(cars, name);
  if (!deal || deal.deal !== "try" || price === undefined || !aigOwns(d, trucks, name)) return [false, "Choose a vehicle that you are trying."];
  const rest = Math.max(0, price - deal.paid), problem = aigPay(d, rest, `Buying the ${name}`);
  if (problem) return [false, problem];
  Object.assign(deal, { deal: "buy", paid: price, until: now + AIG_RETURN_DAYS * AIG_DAY });
  return [true, `The ${name} is yours. You paid the other ${aigMoney(rest)}. You can return it within ${AIG_RETURN_DAYS} days.`];
}
function aigForgetSold(d, trucks) {
  const deals = aigState(d).deals;
  for (const n of Object.keys(deals)) if (!aigOwns(d, trucks, n)) delete deals[n];
}
// Vehicles arrive, and trials end. Returns [[sentence, what]], where what is arrived, heli, ready or gone.
function aigUpdate(d, trucks, now = aigNow(), busy = false) {
  const st = aigState(d), out = [];
  aigForgetSold(d, trucks);
  for (const [name, o] of Object.entries(st.orders)) {
    if (o.due > now || !trucks.includes(name)) continue;
    if (o.way === "pickup") {
      if (!o.told) { o.told = true; out.push([`The ${name} is ready. Press Pick up my vehicle on the ${AIG_TAB_TITLE} tab.`, "ready"]); }
      continue;
    }
    const words = aigHandOver(d, trucks, name, now);
    out.push(o.way === "heli" ? [`A cargo helicopter lowers your ${name} to the ground. ${words}`, "heli"]
      : [`Your ${name} drove itself to you and is parked outside. ${words}`, "arrived"]);
  }
  for (const [name, deal] of Object.entries(st.deals)) {
    if (deal.until > now) continue;
    if (deal.deal === "buy") delete st.deals[name];          // yours for good
    else if (!busy && aigTakeBack(d, trucks, name)) out.push([`Your three days with the ${name} are over, so it drove itself back to the dealer.`, "gone"]);
  }
  return out;
}
function aigLeft(until, now) {
  const h = Math.max(1, Math.floor((until - now) / 3600));
  return h >= 48 ? `${Math.floor(h / 24)} days` : `${h} hour${h === 1 ? "" : "s"}`;
}
function aigMyRows(d, trucks, now = aigNow()) {
  aigForgetSold(d, trucks);
  const st = aigState(d), rows = [];
  for (const [n, o] of Object.entries(st.orders)) rows.push([n, `${n}. ` + (o.way !== "pickup" ? "On its way." : o.due <= now ? "Ready to pick up." : "Being made ready for you.")]);
  for (const [n, x] of Object.entries(st.deals)) if (aigOwns(d, trucks, n) && x.until > now)
    rows.push([n, `${n}. ` + (x.deal === "try" ? `You are trying it, ${aigLeft(x.until, now)} left. Return it or buy it.` : `Bought. You can return it for ${aigLeft(x.until, now)}.`)]);
  return rows;
}

// ---- the screen ----
const aigCars = () => [...WM_VEHICLES.map(v => [v[1], v[3]]), ...MK_EVS.map(e => [e[1], e[2]])];
const aigTrucks = () => TRUCKS.map(t => t.name);
function aigFill(id, options, first) {               // [[value, words]]; leaves an unchanged list alone
  const el = $(id), key = JSON.stringify(options);
  if (el.dataset.key === key) return;
  const was = el.value;
  el.replaceChildren(...options.map(([v, t]) => new Option(t, v)));
  el.dataset.key = key;
  el.value = options.some(o => o[0] === was) ? was : first !== undefined ? first : (options[0] || [""])[0];
}
function aigDid([ok, msg], sounds = [], voice = null) {
  if (!ok) no(msg);
  else {
    sounds.forEach(([s, t]) => sfx(s, t));
    if (!trip) data.fuel = Math.min(data.fuel || 0, tankSize());
    done(msg);
  }
  if (voice) botSpeak(botVoice(...voice), voice[0]);
  return ok;
}
function aigDoFly(h, cargo) {
  if (trip) return no("Finish your drive before you fly.");
  if (!notHandcuffed()) return false;
  const dest = $("aig-city").value, here = data.city;
  const res = aigFlyHeli(data, h.id, dest, dest === here ? 0 : cityDistance(here, dest), cargo);
  if (res[0]) {
    if (data.home.inside && activeHome().city !== dest) { data.home.inside = false; data.home.room = 0; }
    newJobs();
    Sfx.hush("room");
    setTimeout(() => { if (snd() && !trip && page === "aigarage") Sfx.scene("room", PLACE_SOUNDS[dest] || "outdoors"); }, 11000);
  }
  return aigDid(res, [["heli_start", 0], ["heli_fly", 3000], ["heli_land", 7500], ...(cargo ? [["cash", 9500]] : [])],
    dest !== here ? [h.id, res[0] ? "work" : "wait"] : null);
}
function aigDoOrder() {
  const res = aigOrder(data, aigCars(), aigTrucks(), $("aig-car").value, $("aig-deal").value, $("aig-way").value);
  aigDid(res, [["cash", 0], ["computer_on", 900]]);
  if (res[0]) aigWait();
  return res[0];
}
function aigWait() {
  const due = Object.values(aigState(data).orders).filter(o => !o.told).map(o => o.due);
  if (due.length) setTimeout(checkAiGarage, Math.max(200, (Math.min(...due) - aigNow()) * 1000 + 200));
}
function checkAiGarage() {
  if (!data) return;
  const news = aigUpdate(data, aigTrucks(), aigNow(), !!trip);
  for (const [text, what] of news) {
    ({ arrived: [["veh_ev_bolt", 0], ["dealer_lock", 2500]], heli: [["heli_land", 0], ["dealer_lock", 4000]], ready: [["phone_text", 0]], gone: [["veh_ev_bolt", 0]] })[what].forEach(([s, t]) => sfx(s, t));
    notify(text, null);
    say(text, false);
    const v = { arrived: ["valet", "hi"], heli: ["heli", "work"], ready: ["valet", "ready"], gone: ["valet", "bye"] }[what];
    botSpeak(botVoice(...v), v[0]);
  }
  if (news.length) { save(); refreshAll(); aigWait(); }
}
function aigDoReturn(n) {
  if (trip) return no("Finish your drive first.");
  const had = aigOwns(data, aigTrucks(), n), res = aigGiveBack(data, aigTrucks(), n);
  return aigDid(res, had ? [["veh_ev_bolt", 0], ["cash", 2500]] : [["cash", 0]], res[0] && had ? ["valet", "bye"] : null);
}
function aigDoDrive(n) {
  if (trip) return no("Finish your drive first.");
  const i = aigTrucks().indexOf(n);
  data.truck = i;
  data.fuel = Math.min(data.fuel || 0, TRUCKS[i].tank) || TRUCKS[i].tank;
  return aigDid([true, `The ${n} is now your active vehicle. It is ready on the Drive screen.`], [["keys_jingle", 0]]);
}
function refreshAiGarage() {
  if (!$("aig-helis")) return;
  const st = aigState(data), trucks = aigTrucks();
  setText("aig-info", `AI helicopters fly themselves to any city. Sona AI also brings vehicles to buy or to try, and takes them back. You are in ${data.city}. ` +
    `Cash ${money(data.money)}. Your helicopters: ${Object.keys(st.helis).length}. Flights: ${st.flights}, ${st.air_km} km.`);
  aigFill("aig-city", Object.keys(CITIES).sort().map(c => [c, c]));
  const dest = $("aig-city").value;
  syncButtons($("aig-helis"), AIG_HELIS.flatMap(h => {
    const n = aigShort(h), rec = st.helis[h.id];
    if (!rec) return [[`buy-${h.id}`, `Buy ${h.name} for ${money(h.price)}`, () => { const r = aigBuyHeli(data, h.id); return aigDid(r, [["cash", 0], ["heli_land", 1000]], r[0] ? [h.id, "mine"] : null); }, aigHeliLine(data, h)]];
    return [[`fly-${h.id}`, `Fly to ${dest} with ${n}`, () => aigDoFly(h, false), aigHeliLine(data, h)],
      [`cargo-${h.id}`, `Fly cargo to ${dest} with ${n}`, () => aigDoFly(h, true), "Take a delivery along and get paid"],
      [`charge-${h.id}`, `Charge ${n}`, () => aigDid(aigChargeHeli(data, h.id), [["computer_on", 0], ["cash", 900]])],
      [`sell-${h.id}`, `Sell ${n} for ${money(aigCents(h.price * AIG_SELL_SHARE))}`, () => aigDid(aigSellHeli(data, h.id), [["cash", 0]])]];
  }));
  aigFill("aig-car", aigCars().filter(c => !aigOwns(data, trucks, c[0]) && !st.orders[c[0]]).map(([n, p]) => [n, `${n}, ${money(p)}, or try it for ${money(aigTryPrice(p))}`]));
  aigFill("aig-deal", AIG_DEALS);
  aigFill("aig-way", AIG_WAYS.map(w => [w.id, w.name + (w.fee ? `, ${money(w.fee)}` : "")]));
  const rows = aigMyRows(data, trucks);
  setText("aig-mine-info", rows.length ? rows.map(r => r[1]).join(" ") : "No vehicles from Sona AI right now.");
  syncButtons($("aig-mine"), rows.flatMap(([n]) => {
    const o = st.orders[n], x = st.deals[n], out = [];
    if (o && o.way === "pickup") out.push([`pick-${n}`, `Pick up the ${n}`, () => aigDid(aigPickUp(data, trucks), [["dealer_door", 0], ["keys_jingle", 1500]])]);
    if (o) return [...out, [`back-${n}`, `Cancel the ${n}`, () => aigDoReturn(n)]];
    out.push([`drive-${n}`, `Drive the ${n} now`, () => aigDoDrive(n)], [`back-${n}`, `Return the ${n}`, () => aigDoReturn(n)]);
    if (x.deal === "try") out.push([`keep-${n}`, `Buy the ${n} that you are trying`, () => aigDid(aigKeep(data, aigCars(), trucks, n), [["cash", 0], ["dealer_lock", 1000]])]);
    return out;
  }));
}
if ($("aig-order")) $("aig-order").addEventListener("click", aigDoOrder);
if ($("aig-city")) $("aig-city").addEventListener("change", refreshAiGarage);
refreshAll = (orig => function () { orig(); if (data) refreshAiGarage(); })(refreshAll);
if (typeof DAILY_TAB_SCENES !== "undefined") DAILY_TAB_SCENES.aigarage = ["page_garage", 0.2];
if (typeof FW_TAB_MUSIC !== "undefined") FW_TAB_MUSIC.aigarage = "carefree";
if (typeof FW_TAB_ARRIVAL_SOUNDS !== "undefined") FW_TAB_ARRIVAL_SOUNDS.aigarage = "heli_land";
document.addEventListener("keydown", e => {
  if (data && e.ctrlKey && e.shiftKey && !e.altKey && (e.key === "h" || e.key === "H")) { e.preventDefault(); e.stopImmediatePropagation(); show("aigarage"); }
}, true);
