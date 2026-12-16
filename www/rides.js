/*
 * Open World 2.24.0: Food Delivery, Uber and Lyft, free cars and a free driver's license.
 * - Order food from delivery restaurants. It comes to your door and fills you up.
 * - Book an Uber or Lyft ride to work, home, the gym and other places.
 * - An optional job: drive for Uber or Lyft, or deliver food for Uber Eats. Every trip drives itself.
 * - Everyone owns a Chevy Camaro, a Cadillac DeVille, a Dodge Viper, a 1967 Chevy Impala and a
 *   Chevy Nova, and has a Driver's License and a CDL. The Driving School screen is gone.
 * The rules match rides_food.py in the Linux game; the lists come from rides_data.js.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

// ---------------------------------------------------------------- free cars (always last in the list)
[...RF_FREE_CARS, RF_CORVETTE_68].forEach(v => {
  if (TRUCKS.some(t => t.name === v[0])) return;
  const hex = "#" + v[7].map(c => Math.round(c * 255).toString(16).padStart(2, "0")).join("");
  TRUCKS.push({ name: v[0], cls: v[1], price: v[2], top: v[3], accel: v[4], tank: v[5], lpk: v[6],
                colour: hex, about: v[8], sound: RF_FREE_CAR_SOUNDS[v[0]] || "car" });
});

// 2.24.1: every free car, the Camaro too, uses its own engine recording.
for (const t of TRUCKS) if (RF_FREE_CAR_SOUNDS[t.name]) t.sound = RF_FREE_CAR_SOUNDS[t.name];

function giveEveryone(d) {
  d.owned = d.owned || [0];
  const added = [];
  for (const name of RF_GIVEN_CARS) {
    const i = TRUCKS.findIndex(t => t.name === name);
    if (i >= 0 && !d.owned.includes(i)) { d.owned.push(i); added.push(name); }
  }
  d.licenses = d.licenses || {};
  d.licenses.drivers = true;
  d.school = d.school || {};
  d.school.cdl = true; d.school.written = true;
  return added;
}
function ensureRides(d) {
  const rf = d.rides_food = d.rides_food || {};
  for (const [k, v] of [["orders", 0], ["rides", 0], ["earned", 0]]) if (!(k in rf)) rf[k] = v;
  rf.gigs = rf.gigs || {};
  rf.stars = rf.stars || [];
  return rf;
}
newSave = (orig => function () { const s = orig(); giveEveryone(s); ensureRides(s); return s; })(newSave);
load = (orig => function () { const d = orig(); giveEveryone(d); ensureRides(d); giveHomeCorvette(d); return d; })(load);

// ---------------------------------------------------------------- 2.24.1: the 1968 Corvette
// 2.25.0: it comes with its 427 V8, and you can convert it to electric and back.
const corvetteIndex = () => TRUCKS.findIndex(t => t.name === RF_CORVETTE_NAME);
const ownsHome = d => ((d.home && d.home.owned) || []).some(x => x !== "apt");   // renting does not count
function corvetteState(d) {
  const c = d.corvette68 = d.corvette68 || {};
  if (!c.job && !c.electric) c.steps = 0;     // an old engine build in progress is simply finished
  c.built = true; c.electric = !!c.electric; c.job = c.job || null; c.steps = c.steps || 0;
  return c;
}
function giveHomeCorvette(d) {
  const cv = corvetteIndex();
  if (cv < 0 || !ownsHome(d)) return false;
  d.owned = d.owned || [0];
  const c = corvetteState(d);
  if (d.owned.includes(cv) || c.sold) return false;
  d.owned.unshift(cv);
  return true;
}
const corvetteElectric = () => !!(data.corvette68 && data.corvette68.electric);
function homeCorvetteGift() {
  if (!giveHomeCorvette(data)) return "";
  sfx("hood_close", 2500);
  return "A navy blue 1968 Chevy Corvette Stingray with a 427 V8 comes with your home! It is first in your Garage. You can convert it to electric there. ";
}
const convertSteps = c => (c.job === "to_ev" ? RF_TO_ELECTRIC_STEPS : RF_TO_V8_STEPS);
function engineStatus() {
  const c = corvetteState(data);
  if (c.job) return `Your 1968 Corvette is being converted ${c.job === "to_ev" ? "to electric" : "back to the V8"}: ` +
    `${c.steps} of ${convertSteps(c).length} steps done. Next: ${convertSteps(c)[c.steps][0]}`;
  return c.electric ? "Your 1968 Corvette is electric. You can put the 427 V8 back in."
                    : "Your 1968 Corvette has its 427 big-block V8. You can convert it to electric.";
}
function corvetteConvertStep() {
  if (trip) return no("Finish your drive before working in the garage.");
  const cv = corvetteIndex();
  if (!data.owned.includes(cv)) return no("Buy a home first. A 1968 Corvette comes with it.");
  const c = corvetteState(data);
  if (!c.job) {
    if (data.truck === cv && !data.stolen_vehicle) return no("Drive a different vehicle while you work on the Corvette. Choose one in the Garage.");
    c.job = c.electric ? "to_v8" : "to_ev"; c.steps = 0;
  }
  const steps = convertSteps(c), n = c.steps, [text, sound] = steps[n];
  c.steps = n + 1;
  sfx(sound);
  if (c.steps >= steps.length) {
    c.electric = c.job === "to_ev"; c.job = null; c.steps = 0;
    sfx("fanfare", 7500);
    return done(`Step ${n + 1} of ${steps.length}: ${text} ` + (c.electric ? "Your 1968 Corvette is electric now: quick, quiet, and cheap to charge."
                                                                         : "Your 1968 Corvette has its 427 V8 again."));
  }
  return done(`Step ${n + 1} of ${steps.length}: ${text} Next: ${steps[c.steps][0]}`);
}
buyHome = (orig => function (hs) {
  const had = data.home.owned.includes(hs.id), r = orig(hs);
  if (!had && data.home.owned.includes(hs.id)) { const g = homeCorvetteGift(); if (g) { save(); refreshAll(); say(g, false); } }
  return r;
})(buyHome);
buyTruck = (orig => function (i) {
  if (i === corvetteIndex() && data.corvette68 && data.corvette68.job) {
    const c = data.corvette68;
    return say(`Your 1968 Corvette is half way through its conversion: ${c.steps} of ${convertSteps(c).length} steps done. Finish it in the Garage first.`);
  }
  return orig(i);
})(buyTruck);
// The electric Corvette sounds and drives like an electric car.
const truckDefPlain = truckDef;
truckDef = function () {
  const t = truckDefPlain();
  if (!data.stolen_vehicle && t.name === RF_CORVETTE_NAME && corvetteElectric())
    return { ...t, top: RF_CORVETTE_EV.top, accel: RF_CORVETTE_EV.accel, lpk: RF_CORVETTE_EV.lpk, sound: RF_CORVETTE_EV_SOUND };
  return t;
};
refreshGarage = (orig => function () {
  orig();
  const cv = corvetteIndex(), has = data.owned.includes(cv), c = has ? corvetteState(data) : {};
  setText("rf-corvette-info", has ? engineStatus() : "Buy a home and a navy blue 1968 Corvette comes with it. You can convert it to electric here.");
  const toEv = (c.job || (c.electric ? "to_v8" : "to_ev")) === "to_ev";
  syncButtons($("rf-corvette"), has ? [["step", toEv ? "Convert the Corvette to electric: next step" : "Put the Corvette's V8 back in: next step", corvetteConvertStep]] : []);
  const dealer = $("dealer"), b = dealer.querySelector(`[data-key="t${cv}"]`);
  if (b && !has) b.remove();
  else if (b) {
    if (c.job) b.textContent = `${RF_CORVETTE_NAME} (conversion under way: finish it above). ${TRUCKS[cv].about}`;
    if (dealer.firstChild !== b) dealer.insertBefore(b, dealer.firstChild);   // the Corvette comes first
  }
})(refreshGarage);

// The Driving School screen is gone.
refreshSchool = function () {};
if (typeof DAILY_TAB_SCENES !== "undefined") DAILY_TAB_SCENES.delivery = ["page_delivery", 0.24];
if (typeof FW_TAB_MUSIC !== "undefined") FW_TAB_MUSIC.delivery = "bossa_antigua";
if (typeof FW_TAB_ARRIVAL_SOUNDS !== "undefined") FW_TAB_ARRIVAL_SOUNDS.delivery = "notification";

// A self-driving job trip is not put back on the job board if the app closes.
save = (orig => function () {
  if (trip && trip.job.gig) { const t = trip; trip = null; try { orig(); } finally { trip = t; } return; }
  return orig();
})(save);

// ---------------------------------------------------------------- food delivery
const rfCents = v => "$" + v.toFixed(2);
function foodTotal(price) {
  const service = Math.round(price * RF_SERVICE_FEE * 100) / 100, tip = Math.round(price * RF_TIP * 100) / 100;
  return { food: price, fee: RF_DELIVERY_FEE, service, tip, total: Math.round((price + RF_DELIVERY_FEE + service + tip) * 100) / 100 };
}
let rfPlace = 0, rfRide = 0, rfDest = 2, rfGig = 0;
function rfOrderFood(itemIdx) {
  const p = RF_FOOD_PLACES[rfPlace], it = p.items[itemIdx];
  if (!it) return no("Choose something from the menu first.");
  const [name, price, hunger] = it, t = foodTotal(price);
  if (data.money < t.total) return no(`You need ${rfCents(t.total)} for ${name.toLowerCase()} with delivery, fees and tip.`);
  data.money -= t.total;
  ensureRides(data).orders += 1;
  sfx("phone_dial"); sfx("notification", 1500);
  done(`Ordered ${name.toLowerCase()} from ${p.name}: food ${rfCents(t.food)}, delivery ${rfCents(t.fee)}, service ${rfCents(t.service)}, ` +
       `tip ${rfCents(t.tip)}. Total ${rfCents(t.total)}. About ${p.minutes} minutes. Your driver is on the way.`);
  setTimeout(() => {
    const dl = daily();
    dl.hunger = Math.min(100, (dl.hunger || 0) + hunger);
    sfx("ding"); sfx("door_open", 900); sfx("eat_meal", 2200);
    done(`Ding dong! Your ${name.toLowerCase()} from ${p.name} is here. You eat it while it is hot.`);
  }, window.RF_WAIT_MS === undefined ? 9000 : window.RF_WAIT_MS);
  return true;
}

// ---------------------------------------------------------------- Uber and Lyft rides
const ridePrice = (r, km) => Math.round(Math.max(RF_MIN_FARE, r.base + r.per_km * km) * 100) / 100;
function bookRide() { return rideTo(RF_RIDE_OPTIONS[rfRide], DAILY_DESTINATIONS[rfDest][0]); }
// 2.26.0: Take a cab to work, from the Home Office screen.
function officeCab() {
  if (!data.employment.hired) return no("You do not have a job yet. Apply for one below.");
  return rideTo(RF_RIDE_OPTIONS.find(r => r.id === "cab"), "work");
}
function rideTo(r, dest) {
  if (trip) return no("You are driving. End the drive first.");
  if (!notHandcuffed()) return false;
  const name = placeName(dest);
  const c = daily().commute, km = DAILY_COMMUTE_KM[dest] || 3;
  if (dest === c.place) return no(`You are already at ${name}.`);
  if (dest === "work" && !data.employment.hired) return no("You do not have a job yet. Get hired on the Jobs screen first.");
  if (c.place === "home" && c.stage === "inside" && !homeDoorOk()) return false;
  const price = ridePrice(r, km);
  if (data.money < price) return no(`A ${r.name} ride to ${name} costs ${rfCents(price)}. You do not have enough money.`);
  data.money -= price;
  ensureRides(data).rides += 1;
  if (r.id === "cab") { sfx("taxi_horn"); sfx("taxi_door", 1200); sfx("seat_belt", 2600); }
  else { sfx("car_door_out"); sfx("seat_belt", 1800); }
  done(`You book a ${r.name} ride to ${name}, ${km.toFixed(1)} km, for ${rfCents(price)}. Your driver pulls up. ` +
       "You get in the back and buckle up. The car drives you there.");
  setTimeout(() => {
    c.place = dest; c.stage = "inside";
    if (dest === "work") c.at_work_day = todayStr();     // the in-person bonus counts, like after driving
    sfx("car_door_in"); sfx("footstep", 900); sfx("footstep_2", 1350); sfx("door_open", 1900);
    done(`You arrive at ${name}, thank your driver, get out and walk inside. Rate them 5 stars!`);
  }, window.RF_WAIT_MS === undefined ? 7000 : window.RF_WAIT_MS);
  return true;
}

// ---------------------------------------------------------------- the optional job
const rfPick = list => list[Math.floor(Math.random() * list.length)];
function makeGig(g) {
  const km = Math.round((2 + Math.random() * 4) * 10) / 10, who = rfPick(RF_RIDERS);
  const fare = Math.round((g.base + g.per_km * km) * 100) / 100;
  const tip = Math.round((rfPick([0, 1, 2, 3, 5]) + fare * rfPick([0, 0.1, 0.15, 0.2])) * 100) / 100;
  let to, cargo;
  if (g.kind === "food") {
    const p = rfPick(RF_FOOD_PLACES);
    to = `${who}'s house`; cargo = `${rfPick(p.items)[0]} from ${p.name} for ${who}`;
  } else { to = rfPick(RF_DROP_OFFS); cargo = `${who}, going to ${to}`; }
  return { gig: g.id, to, km, cargo, cls: 1, pay: fare, tip, rider: who, weight: 0.1, fragile: false, hazard: false,
           deadline: Math.round(km * 1000 / (40 / 3.6) + 120) };
}
function gigIntro(job) {
  const g = RF_GIGS.find(x => x.id === job.gig);
  if (g.kind === "food") return `New Uber Eats order: pick up ${job.cargo}. It is ${job.km.toFixed(1)} km to ${job.to}. Pays ${rfCents(job.pay)}.`;
  return `New ${g.name.slice(10)} ride request: ${job.rider} is going to ${job.to}, ${job.km.toFixed(1)} km. Fare ${rfCents(job.pay)}. ${job.rider} gets in and buckles up.`;
}
const rating = () => { const s = ensureRides(data).stars; return s.length ? s.reduce((a, b) => a + b, 0) / s.length : 5; };
function finishGig(job, fines = 0) {
  const rf = ensureRides(data), g = RF_GIGS.find(x => x.id === job.gig);
  const earned = Math.round((job.pay + (job.tip || 0)) * 100) / 100;
  data.money += earned - fines;
  rf.gigs[job.gig] = (rf.gigs[job.gig] || 0) + 1;
  rf.earned = Math.round((rf.earned + earned) * 100) / 100;
  const stars = fines ? 4 : 5;
  rf.stars = [...rf.stars, stars].slice(-50);
  data.stats.km += job.km; data.stats.fines += fines;
  const what = g.kind === "food" ? `You hand ${job.rider} the food at the door.` : `${job.rider} gets out at ${job.to}.`;
  const tip = job.tip ? ` plus a ${rfCents(job.tip)} tip` : "";
  sfx("air_brake"); sfx("cash", 800);
  return done(`${what} You earned ${rfCents(job.pay)}${tip}, ${rfCents(earned)} in all. ${job.rider} gave you ${stars} stars. ` +
              `Your rating is ${rating().toFixed(2)}.` + (fines ? ` Fines ${money(fines)}.` : ""));
}
function startGig(quick) {
  if (trip) return no("You are already driving.");
  if (!notHandcuffed()) return false;
  if (data.fuel < 2) return no("Your tank is nearly empty. Tap Buy fuel on the Drive screen first.");
  const job = makeGig(RF_GIGS[rfGig]);
  sfx("notification");
  if (quick) {
    data.fuel = Math.max(0, data.fuel - job.km * truckStats().lpk * 0.1);
    if (snd()) Sfx.play("pass_whoosh");
    say(gigIntro(job) + " Quick trip: your car drives itself there.");
    setTimeout(() => finishGig(job), window.RF_WAIT_MS === undefined ? 6000 : window.RF_WAIT_MS);
    return true;
  }
  beginTrip(new Trip(job, truckStats(), data.settings, data.fuel));
  Sfx.hush("room");
  say(gigIntro(job) + " Your car drives itself there. Tap Ahead or Traffic to hear how it is going.");
  return true;
}
finishTrip = (orig => function () {
  if (!trip || !trip.job.gig) return orig();
  const t = trip;
  data.fuel = t.fuel; data.damage = Math.min(100, data.damage + t.damageTruck);
  endTrip();
  show("delivery", false);
  return finishGig(t.job, t.fines);
})(finishTrip);
abandon = (orig => function () {
  if (!trip || !trip.job.gig) return orig();
  const who = trip.job.rider;
  data.fuel = trip.fuel;
  endTrip();
  return done(`You cancel the trip. ${who} gets another driver. No pay this time.`);
})(abandon);

// ---------------------------------------------------------------- the screen
function refreshDelivery() {
  if (!$("rf-food")) return;
  const rf = ensureRides(data), p = RF_FOOD_PLACES[rfPlace], r = RF_RIDE_OPTIONS[rfRide];
  const dest = DAILY_DESTINATIONS[rfDest][0], km = DAILY_COMMUTE_KM[dest] || 3;
  setText("rf-info", `You feel ${hungerWords(daily().hunger)}. You are at ${placeName(daily().commute.place)}. ` +
    "Everyone has a Driver's License, so you can also drive for Uber, Lyft or Uber Eats.");
  syncButtons($("rf-food"), [
    ["place", `Restaurant: ${p.name}, ${p.kind}. Tap to change`, () => { rfPlace = (rfPlace + 1) % RF_FOOD_PLACES.length; sfx("mall_food_court"); refreshAll(); say(RF_FOOD_PLACES[rfPlace].name); }],
    ...p.items.map(([n, price], i) => ["item" + i, `Order ${n}, ${rfCents(price)}. With delivery, fees and tip ${rfCents(foodTotal(price).total)}`, () => rfOrderFood(i)]),
  ]);
  syncButtons($("rf-ride"), [
    ["ride", `Ride: ${r.name}. ${r.about} Tap to change`, () => { rfRide = (rfRide + 1) % RF_RIDE_OPTIONS.length; sfx("car_door_out"); refreshAll(); say(RF_RIDE_OPTIONS[rfRide].name); }],
    ["dest", `Ride to: ${placeName(dest)}. Tap to change`, () => { rfDest = (rfDest + 1) % DAILY_DESTINATIONS.length; sfx(DAILY_DESTINATION_SOUNDS[DAILY_DESTINATIONS[rfDest][0]]); refreshAll(); say(placeName(DAILY_DESTINATIONS[rfDest][0])); }],
    ["book", `Book the ride, ${rfCents(ridePrice(r, km))}`, bookRide],
  ]);
  setText("rf-gig-info", RF_GIGS.map(g => `${g.name}: ${rf.gigs[g.id] || 0} trips`).join(". ") +
    `. Earned ${rfCents(rf.earned)} in all. Rating ${rating().toFixed(2)} stars. Food orders ${rf.orders}, rides taken ${rf.rides}.`);
  syncButtons($("rf-gig"), [
    ["gig", `Work for: ${RF_GIGS[rfGig].name}. Tap to change`, () => { rfGig = (rfGig + 1) % RF_GIGS.length; sfx("phone_text"); refreshAll(); say(RF_GIGS[rfGig].name); }],
    ["take", "Take a trip, hear the whole drive", () => startGig(false)],
    ["quick", "Quick trip, there in a few seconds", () => startGig(true)],
  ]);
}
refreshAll = (orig => function () {
  orig();
  if (!data) return;
  refreshDelivery();
  if ($("office-cab")) syncButtons($("office-cab"), [["cab", "Take a cab to work", officeCab,
    "A taxi picks you up at home and drives you to work, so you can work your shift on site"]]);
})(refreshAll);
