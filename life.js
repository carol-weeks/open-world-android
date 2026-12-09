/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World for phones - life outside driving: home, store, work, bank, phone, friends,
 * driving school, police, jail and courthouse. The rules match open_road_trucker.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

// Make or update a set of buttons. Buttons are kept and only their words change, so that
// TalkBack does not lose its place when the screen is refreshed.
// items: [key, label, action, longer description]
function syncButtons(box, items) {
  const old = new Map([...box.children].map(b => [b.dataset.key, b]));
  items.forEach(([key, label, fn, desc], i) => {
    let b = old.get(key);
    old.delete(key);
    if (!b) {
      b = document.createElement("button");
      b.className = "big";
      b.dataset.key = key;
      b.addEventListener("click", () => { Sfx.unlock(); b.action(); });
    }
    b.action = fn;
    const full = desc ? `${label}. ${desc}` : label;
    if (b.textContent !== full) b.textContent = full;
    if (box.children[i] !== b) box.insertBefore(b, box.children[i] || null);
  });
  for (const b of old.values()) b.remove();
}

function setText(id, t) { if ($(id).textContent !== t) $(id).textContent = t; }
function sfx(name, delay = 0, pan = 0) {
  if (!snd()) return;
  if (delay) setTimeout(() => { if (snd()) Sfx.play(name, pan); }, delay);
  else Sfx.play(name, pan);
}
const ROOM_SOUNDS = ["room_hall", "room_living", "room_desk", "room_kitchen"];
// The sound of where you are: a room at home, or outdoors.
function roomSound(delay) {
  const start = JSON.stringify([data.home.inside, data.home.room]);
  setTimeout(() => {
    if (!snd() || trip || start !== JSON.stringify([data.home.inside, data.home.room])) return;
    Sfx.scene("room", data.home.inside ? ROOM_SOUNDS[data.home.room] : PLACE_SOUNDS[data.city] || "outdoors");
  }, delay);
}
function done(msg, ok = true) { save(); refreshAll(); say(msg); return ok; }
function no(msg) { say(msg); return false; }
function tooDear(name, price) {
  if (data.money >= price) return false;
  if (snd()) Sfx.error();
  say(`${name} costs ${money(price)}. You have ${money(data.money)}.`);
  return true;
}

function notHandcuffed() {
  if (!data.law.in_jail && !data.law.handcuffed) return true;
  sfx("handcuffs");
  return no("You are in handcuffs! Settle your charges on the Jail or Courthouse screen first.");
}

// ---------------------------------------------------------------- home
function activeHome() { return HOMES.find(h => h.id === data.home.active) || HOMES[0]; }
function hasResidence() { return !!(data.home.apt_rented || data.home.owned.length); }

function refreshHome() {
  const h = data.home, inv = data.inventory, cur = activeHome();
  const furn = STORE_ITEMS.filter(i => i.kind === "furniture" && h.furniture.includes(i.id)).map(i => i.name);
  setText("home-title", hasResidence() ? `Home: ${cur.name}` : "Home: none yet");
  setText("home-info",
    (hasResidence() ? "" : "You have no home yet. The Starter Apartment costs $350. ") +
    `You are ${h.inside ? "inside, in the " + HOME_ROOMS[h.room] : "outside"}. Front door: ${h.locked ? "locked" : "unlocked"}. ` +
    `Furniture: ${furn.join(", ") || "none yet, visit the Store"}. Smokes: ${inv.smokes}. Drinks: ${inv.drinks}.` +
    (data.spouse ? ` Married to ${data.spouse}.` : ""));
  const items = [];
  if (!h.apt_rented) items.push(["rent", `Rent Starter Apartment (${money(h.rent_due)})`, rentApartment]);
  items.push(
    ["lock", h.locked ? "Unlock door" : "Lock door", toggleLock],
    ["door", h.inside ? "Step outside" : "Enter home", toggleInside],
    ["walk", "Walk to next room", walkRoom],
    ["couch", "Sit on couch", () => useFurniture("couch")],
    ["tv", "Watch TV", () => useFurniture("tv")],
    ["computer", "Use computer", () => useFurniture("computer")],
    ["smoke", `Have a smoke (${inv.smokes} left)`, doSmoke],
    ["drink", `Have a drink (${inv.drinks} left)`, doDrink]);
  syncButtons($("home-actions"), items);
  const street = [];
  for (const v of STREET_VEHICLES) {
    const open = data.broken_in.includes(v.id);
    street.push([v.id, (open ? "Hotwire and steal: " : "Break into: ") + v.name,
                 () => (data.broken_in.includes(v.id) ? hotwire(v) : breakIn(v)), `Top speed ${v.top}. ${v.desc}`]);
  }
  syncButtons($("street-list"), street);
  syncButtons($("houses"), HOMES.map(hs => {
    const owned = h.owned.includes(hs.id), here = owned && hs.id === cur.id;
    let label = `Buy ${hs.name} in ${hs.city} for ${money(hs.price)}`;
    if (hs.id === "apt" && !owned) label = `Rent ${hs.name} in ${hs.city} for ${money(h.rent_due)}`;
    if (here) label = `${hs.name} in ${hs.city}, your current home`;
    else if (owned) label = `Move to ${hs.name} in ${hs.city}`;
    return [hs.id, label, () => (here ? say("You already live there.") : hs.id === "apt" && !owned ? rentApartment() : buyHome(hs)), hs.desc];
  }));
}

function rentApartment() {
  if (trip) return no("Finish your drive before moving in.");
  if (!notHandcuffed()) return false;
  const h = data.home, rent = h.rent_due;
  if (h.apt_rented) return no("Your Starter Apartment lease is already active.");
  if (tooDear("The Starter Apartment", rent)) return false;
  data.money -= rent;
  h.apt_rented = true;
  if (!h.owned.includes("apt")) h.owned.push("apt");
  Object.assign(h, { active: "apt", inside: true, locked: true, room: 0 });
  sfx("lease_sign");
  return done(`Signed apartment lease for ${money(rent)} and got your keys! You are inside Starter Apartment with the door locked.`);
}

function toggleLock() {
  const h = data.home;
  if (!hasResidence()) return no("Rent the Starter Apartment first to get keys for your front door.");
  h.locked = !h.locked;
  sfx(h.locked ? "door_lock" : "door_unlock");
  return done(h.locked ? "Door locked." + (h.inside ? "" : " Ready to head out and drive!")
                       : "Door unlocked." + (h.inside ? " You can now step outside." : " You can now go in."));
}

function toggleInside() {
  const h = data.home;
  if (trip) return no("Finish your drive first.");
  if (!hasResidence()) return no("Rent the Starter Apartment first before moving in!");
  if (!notHandcuffed()) return false;
  if (h.locked) { sfx("door_lock"); return no("The door is locked! Unlock the door first."); }
  h.inside = !h.inside;
  h.room = 0;
  sfx("door_open"); sfx(h.inside ? "indoor_step" : "footstep", 700); sfx("door_close", 1150);
  Sfx.hush("room"); roomSound(1700);
  return done(h.inside ? `You step inside ${activeHome().name} and close the door.`
                       : "You step outside onto the porch. Lock your door before leaving to drive!");
}

function walkRoom() {
  const h = data.home;
  if (!h.inside) return no("Unlock and enter your home first to walk through the rooms.");
  h.room = (h.room + 1) % HOME_ROOMS.length;
  Sfx.hush("room"); roomSound(700);
  // Soft carpet in the living room, wooden floor in the others.
  if (HOME_ROOMS[h.room] === "Living Room") { sfx("carpet_step"); sfx("carpet_step", 380); }
  else { sfx("indoor_step"); sfx("indoor_step", 380); }
  return done(`Walked into the ${HOME_ROOMS[h.room]}.`);
}

function useFurniture(id) {
  if (!data.home.inside) return no("Go inside your apartment or house first.");
  if (!data.home.furniture.includes(id)) {
    return no(`You do not own a ${STORE_ITEMS.find(x => x.id === id).name} yet. Buy one at the Store!`);
  }
  if (id === "couch") {
    data.inventory.buzz = 0;
    sfx("couch_sit");
    return done("You sit down on your Leather Couch and relax. Feeling refreshed!");
  }
  if (id === "tv") { sfx("tv_on"); say("You switch on your 4K Smart TV and watch the Open World news and weather."); }
  else { if (snd()) Sfx.scene("room", "computer_on", 0.7); say(`You sit at your Home Computer, check jobs in ${data.city}, and message friends.`); }
  return true;
}

function buyHome(hs) {
  if (trip) return no("Finish your drive before moving houses.");
  if (!notHandcuffed()) return false;
  const h = data.home;
  let msg = "";
  if (!h.owned.includes(hs.id)) {
    if (tooDear(hs.name, hs.price)) return false;
    data.money -= hs.price;
    h.owned.push(hs.id);
    sfx("cash");
    msg = `Congratulations! You bought ${hs.name} in ${hs.city}! `;
  }
  Object.assign(h, { active: hs.id, inside: true, locked: true, room: 0 });
  data.city = hs.city;
  newJobs();
  roomSound(1200);
  return done(msg + `You are now inside ${hs.name} with the front door locked.`);
}

function parkedOrHome(what) {
  if (trip && !trip.outside && trip.speed >= 1) return no(`Stop before you ${what}.`);
  return true;
}

function doSmoke() {
  if (!parkedOrHome("smoke")) return false;
  const inv = data.inventory;
  if (inv.smokes <= 0) return no("Out of cigarettes. Buy another pack at the Store.");
  inv.smokes -= 1;
  sfx("smoke");
  return done(`You flick your lighter and have a smoke. ${inv.smokes} left.`);
}

function doDrink() {
  if (!parkedOrHome("have a drink")) return false;
  const inv = data.inventory;
  if (inv.drinks <= 0) return no("No drinks left. Buy a six-pack at the Store.");
  inv.drinks -= 1;
  inv.buzz += 1;
  sfx("drink_open"); sfx("drink", 420);
  return done(`You pop open a cold drink and take a sip. ${inv.drinks} left.` +
              (inv.buzz >= 2 ? " Take a rest on your couch before driving!" : ""));
}

// The front door must be shut and locked before driving away.
function homeDoorOk() {
  const h = data.home;
  if (h.inside) {
    sfx("door_lock");
    return no("You are still inside your home! On the Home screen, unlock your door, step outside, and lock it before leaving.");
  }
  if (!h.locked) {
    sfx("warning");
    return no("Your front door is unlocked! Go to the Home screen and lock your door before leaving.");
  }
  return true;
}

// ---------------------------------------------------------------- store
function refreshStore() {
  const h = data.home, inv = data.inventory, ph = data.phone;
  syncButtons($("store-list"), STORE_ITEMS.map(it => {
    let own = "";
    if (it.kind === "furniture" && h.furniture.includes(it.id)) own = ", owned";
    else if (it.kind === "license" && inv.marriage_license) own = ", owned";
    else if (it.kind === "phone" && ph.model === it.id) own = ", your phone now";
    else if (it.kind === "smoke") own = `, you have ${inv.smokes}`;
    else if (it.kind === "drink") own = `, you have ${inv.drinks}`;
    return [it.id, `${it.name}, ${money(it.price)}${own}`, () => buyItem(it), it.desc];
  }));
}

function buyItem(it) {
  if (!notHandcuffed()) return false;
  const h = data.home, inv = data.inventory;
  if (it.kind === "phone") return buyPhone(it);
  if (it.kind === "furniture" && h.furniture.includes(it.id)) return no(`You already own the ${it.name}.`);
  if (it.kind === "license" && inv.marriage_license) return no("You already have your Marriage License!");
  if (tooDear(it.name, it.price)) return false;
  data.money -= it.price;
  if (it.kind === "furniture") h.furniture.push(it.id);
  else if (it.kind === "license") inv.marriage_license = true;
  else if (it.kind === "smoke") inv.smokes += it.qty;
  else if (it.kind === "drink") inv.drinks += it.qty;
  sfx("cash");
  return done(`Bought ${it.name} for ${money(it.price)}. You have ${money(data.money)} cash left.`);
}

function buyPhone(it) {
  const ph = data.phone;
  if (ph.model === it.id) return no(`You already own the ${it.name}, number ${ph.number}.`);
  if (ph.tier > it.tier) return no(`Your ${ph.model_name} is already better than the ${it.name}.`);
  if (tooDear(it.name, it.price)) return false;
  data.money -= it.price;
  Object.assign(ph, { model: it.id, model_name: it.name, tier: it.tier });
  if (!ph.number) ph.number = "555-" + Math.floor(rand(1000, 10000));
  addText(`Carrier: Activated ${it.name} on number ${ph.number}.`);
  sfx("cash"); sfx("phone_text", 350);
  return done(`Bought ${it.name}! Your phone number is ${ph.number}. Use the Bank and Phone screen to call and text.`);
}

// ---------------------------------------------------------------- work
function refreshWork() {
  const e = data.employment;
  setText("work-info", e.hired ? `You work as ${e.role_title} at ${e.employer}. ${money(e.pay)} per shift, ${e.shifts} shifts worked.`
                               : "You have no regular job. Choose one below to get hired.");
  const items = e.hired ? [["shift", `Work a shift (${money(e.pay)})`, workShift]] : [];
  for (const r of EMPLOYMENT_ROLES) {
    if (e.role_id === r.id) continue;
    items.push([r.id, `${e.hired ? "Switch to" : "Get hired as"} ${r.title}`, () => getHired(r), `${r.employer}. ${r.desc}`]);
  }
  syncButtons($("work-list"), items);
}

function getHired(r) {
  if (!notHandcuffed()) return false;
  Object.assign(data.employment, { hired: true, role_id: r.id, role_title: r.title, employer: r.employer, pay: r.pay });
  sfx("job_hired");
  return done(`You're hired as a ${r.title} at ${r.employer}, paying ${money(r.pay)} per shift! You can now work shifts, and a bank will accept your job.`);
}

function workShift() {
  if (trip) return no("Finish your drive before working a shift.");
  if (!notHandcuffed()) return false;
  const e = data.employment, b = data.bank;
  e.shifts += 1;
  data.stats.earned += e.pay;
  let where;
  if (b.opened && b.direct_deposit) {
    b.checking += e.pay;
    bankLog(`Payroll from ${e.employer}, plus ${money(e.pay)}`);
    sfx("bank_atm");
    where = `deposited into your bank. Checking is now ${money(b.checking)}`;
  } else {
    data.money += e.pay;
    sfx("cash");
    where = `paid in cash. You have ${money(data.money)}`;
  }
  return done(`Completed shift as ${e.role_title}! ${money(e.pay)} ${where}.`);
}

// ---------------------------------------------------------------- bank and phone
function bankLog(t) { data.bank.history.unshift(t); data.bank.history.length = Math.min(15, data.bank.history.length); }
function addText(t) { data.phone.messages.unshift(t); data.phone.messages.length = Math.min(15, data.phone.messages.length); }

function refreshBank() {
  const b = data.bank, ph = data.phone;
  setText("bank-info", b.opened
    ? `Account ${b.account_no}. Checking ${money(b.checking)}, savings ${money(b.savings)}, cash ${money(data.money)}. Latest: ${b.history[0] || "nothing yet"}.`
    : `No account yet. You must rent an apartment and get a job first. Home: ${hasResidence() ? "yes" : "not yet"}. Job: ${data.employment.hired ? "yes" : "not yet"}. Cash ${money(data.money)}.`);
  const items = b.opened ? [
    ["dep", "Deposit $100", () => bankMove("deposit", 100)],
    ["depall", "Deposit all cash", () => bankMove("deposit", Math.floor(data.money))],
    ["wd", "Withdraw $100", () => bankMove("withdraw", 100)],
    ["wdall", "Withdraw all checking", () => bankMove("withdraw", Math.floor(b.checking))],
    ["save", "Move $100 from checking to savings", () => bankMove("save", 100)],
    ["unsave", "Move $100 from savings to checking", () => bankMove("unsave", 100)],
  ] : [["open", "Open bank account", openBank]];
  if (data.home.apt_rented) items.push(["rent", `Pay rent (${money(data.home.rent_due)})`, payRent]);
  syncButtons($("bank-actions"), items);
  setText("phone-info", ph.model ? `Your phone: ${ph.model_name}, number ${ph.number}. Latest text: ${ph.messages[0] || "none"}`
                                 : "You have no phone yet. Buy one at the Store.");
  const p = [];
  if (ph.model) {
    p.push(["inbox", "Read my texts", readTexts], ["app", "Mobile banking app", mobileBank], ["hang", "Hang up", hangUp]);
    for (const c of PHONE_CONTACTS) {
      p.push(["call-" + c.id, `Call ${c.name}`, () => callContact(c)], ["text-" + c.id, `Text ${c.name}`, () => textContact(c)]);
    }
  } else p.push(["shop", "Go to the Store", () => show("store")]);
  syncButtons($("phone-actions"), p);
}

function openBank() {
  const b = data.bank, home = hasResidence(), job = data.employment.hired;
  if (!home || !job) {
    sfx("bank_denied");
    const need = [];
    if (!home) need.push("rent an apartment on the Home screen");
    if (!job) need.push("get hired on the Jobs screen");
    return no(`Bank application denied! First you must ${need.join(" and ")}.`);
  }
  b.opened = true;
  b.account_no = "OW-" + Math.floor(rand(100000, 1000000));
  b.checking += 25;
  bankLog("Account opened, $25 welcome bonus");
  sfx("bank_open");
  return done(`Congratulations! Bank account ${b.account_no} is open with a $25 welcome bonus!`);
}

function bankMove(kind, amt) {
  const b = data.bank;
  const have = { deposit: data.money, withdraw: b.checking, save: b.checking, unsave: b.savings }[kind];
  if (amt <= 0 || have < amt) { sfx("bank_denied"); return no(`Not enough. You have ${money(have)} to move.`); }
  if (kind === "deposit") { data.money -= amt; b.checking += amt; }
  else if (kind === "withdraw") { b.checking -= amt; data.money += amt; }
  else if (kind === "save") { b.checking -= amt; b.savings += amt; }
  else { b.savings -= amt; b.checking += amt; }
  const word = { deposit: "Deposited", withdraw: "Withdrew", save: "Moved to savings:", unsave: "Moved to checking:" }[kind];
  bankLog(`${word} ${money(amt)}`);
  sfx("bank_atm");
  return done(`${word} ${money(amt)}. Cash ${money(data.money)}, checking ${money(b.checking)}, savings ${money(b.savings)}.`);
}

function payRent() {
  const rent = data.home.rent_due, b = data.bank;
  let via;
  if (b.opened && b.checking >= rent) { b.checking -= rent; bankLog(`Rent paid, ${money(rent)}`); sfx("bank_atm"); via = `checking, ${money(b.checking)} left`; }
  else if (data.money >= rent) { data.money -= rent; sfx("cash"); via = `cash, ${money(data.money)} left`; }
  else return no(`Rent is ${money(rent)}. You do not have enough in cash or checking.`);
  return done(`Paid ${money(rent)} rent from ${via}. Landlord confirmed!`);
}

function callContact(c) {
  sfx("phone_dial"); sfx("phone_ring", 450);
  say(`Calling ${c.name}. ${c.call}`);
}
function textContact(c) {
  addText(c.sms);
  sfx("phone_text");
  return done(`Sent a text to ${c.name}. Reply: ${c.sms}`);
}
function readTexts() {
  const ph = data.phone;
  if (!ph.model) return no("You have no phone yet. Buy one at the Store.");
  sfx("phone_text");
  say(ph.messages.length ? "Recent texts. " + ph.messages.slice(0, 3).join(" Next: ") : "Your phone inbox is empty.");
}
function mobileBank() {
  const ph = data.phone, b = data.bank;
  if (ph.tier < 2) return no("The Budget Flip Phone has no banking app. Upgrade to a City Smartphone or Flagship Pro.");
  if (!b.opened) { sfx("bank_denied"); return no("Mobile banking: no account yet. Rent an apartment, get a job, then open your account."); }
  sfx("bank_atm");
  say(`Mobile banking: checking ${money(b.checking)}, savings ${money(b.savings)}, account ${b.account_no}.`);
}
function hangUp() { stopSpeech(); sfx("phone_hangup"); say("Call ended."); }

// ---------------------------------------------------------------- friends
function refreshFriends() {
  setText("friends-info", `${data.spouse ? "Married to " + data.spouse : "Single"}. Friends: ${data.friends.join(", ") || "none yet"}. ` +
    `Marriage License: ${data.inventory.marriage_license ? "owned" : "not owned, $75 at the Store or Courthouse"}. These players are characters in the game.`);
  const items = [];
  for (const p of DEFAULT_PLAYERS) {
    const friend = data.friends.includes(p.name);
    items.push([p.name + "-chat", `Wave to ${p.name}`, () => { sfx("ding"); say(`${p.name} waves from ${p.city} in their ${p.vehicle}: See you on the open road!`); },
                `In ${p.city}, driving a ${p.vehicle}. ${p.status}`]);
    if (!friend) items.push([p.name + "-add", `Add ${p.name} as a friend`, () => addFriend(p)]);
    else if (!data.spouse) items.push([p.name + "-marry", `Marry ${p.name}`, () => marry(p)]);
  }
  syncButtons($("friends-list"), items);
}
function addFriend(p) {
  if (data.friends.includes(p.name)) return no(`You and ${p.name} are already friends!`);
  data.friends.push(p.name);
  sfx("chime");
  return done(`You and ${p.name} are now Open World friends!`);
}
function marry(p) {
  if (data.spouse) return no(`You are already married to ${data.spouse}.`);
  if (!data.friends.includes(p.name)) return no(`Become friends with ${p.name} first!`);
  if (!data.inventory.marriage_license) return no("You need a Marriage License first! Buy one for $75 at the Store or Courthouse.");
  data.spouse = p.name;
  sfx("wedding_bells"); sfx("fanfare", 1200); sfx("applause", 2600);
  return done(`Congratulations! You and ${p.name} are now married in Open World!`);
}

// ---------------------------------------------------------------- police, jail, court
function clearCustody() {
  Object.assign(data.law, { in_jail: false, handcuffed: false, jail_seconds: 0, bail: 0, charges: [], wanted: 0 });
}

function arrest(reason, charge, fine, jail) {
  if (trip) {
    if (!trip.job.school) data.fuel = trip.fuel;
    endTrip();
  }
  if (data.stolen_vehicle) { data.stolen_vehicle = null; data.fuel = Math.min(data.fuel, tankSize()); newJobs(); }
  const law = data.law;
  law.charges.push({ charge, fine, jail });
  law.handcuffed = law.in_jail = true;
  law.wanted = Math.min(3, Math.max(1, law.wanted));
  law.jail_seconds += jail;
  law.bail += fine;
  law.arrests += 1;
  // Police do not leave you in your own home or your door standing open.
  data.home.inside = false; data.home.locked = true;
  sfx("siren"); sfx("handcuffs", 450); sfx("jail_door", 950);
  if (snd()) Sfx.buzz([200, 100, 200]);
  save(); refreshAll();
  show("jail", false);
  say(`You are under arrest for ${reason}! Officers put you in handcuffs and locked you in Jail. ` +
      `Sentence ${law.jail_seconds} seconds, bail ${money(law.bail)}.`);
}

// Returns true if this got you arrested.
function raiseHeat(reason, charge, fine, jail) {
  const law = data.law;
  law.wanted = Math.min(3, law.wanted + 1);
  law.tickets += fine;
  sfx("siren");
  if (law.wanted >= 3) { arrest(reason, charge, fine, jail); return true; }
  save(); refreshAll();
  return false;
}

function canReachStreet() {
  if (!notHandcuffed()) return false;
  if (trip && trip.job.school) return no("Not during a driving lesson!");
  if (trip && !trip.outside) return no("Stop and get out of your vehicle first.");
  if (!trip && data.home.inside) return no("Unlock your front door and step outside first.");
  return true;
}

function breakIn(v, roll = Math.random()) {
  if (!canReachStreet()) return false;
  if (data.broken_in.includes(v.id)) return no(`The ${v.name} is already open. Hotwire it.`);
  sfx("car_breakin"); sfx("dog_bark", 1300);
  data.broken_in.push(v.id);
  if (roll < v.alarm_risk) {
    sfx("car_alarm", 250);
    if (raiseHeat(`breaking into a ${v.name}`, `Breaking and Entering (${v.name})`, 350, 20)) return false;
    return done(`Door pried open on the ${v.name}, but the car alarm went off! Wanted level ${data.law.wanted} of 3. Hotwire it quickly!`);
  }
  return done(`Clean break-in! You opened the door of the ${v.name}. Now hotwire it.`);
}

function hotwire(v, roll = Math.random()) {
  if (!canReachStreet()) return false;
  if (!data.broken_in.includes(v.id)) { sfx("door_lock"); return no(`The ${v.name} is locked! Break into it first.`); }
  sfx("hotwire");
  data.broken_in = data.broken_in.filter(x => x !== v.id);
  const law = data.law;
  if (roll < 0.25 + 0.35 * law.wanted) {
    arrest(`hotwiring and stealing a ${v.name}`, `Grand Theft Auto (${v.name})`, 900, 35);
    return false;
  }
  law.stolen += 1;
  law.wanted = Math.min(2, law.wanted + 1);
  data.stolen_vehicle = { ...v };
  data.fuel = v.tank;
  if (snd()) setTimeout(() => Sfx.startEngine(v.sound), 600);
  if (trip) { trip.outside = false; trip.stats = truckStats(); trip.fuel = v.tank; }
  newJobs();
  return done(`The ${v.name} roared to life! You hotwired and stole it. Wanted level ${law.wanted} of 3. Watch out for police!`);
}

function roadsideCar() { return STREET_VEHICLES[Math.floor(trip.pos / 150) % STREET_VEHICLES.length]; }

function infoLaw() {
  const l = data.law;
  return `Wanted level ${l.wanted} of 3. ${l.handcuffed ? "You are in handcuffs" : "No handcuffs"}. ` +
         `Tickets due ${money(l.tickets)}. Vehicles passed ${l.passed}, stolen ${l.stolen}.`;
}

function chargesText() {
  return data.law.charges.map(c => `${c.charge}, fine ${money(c.fine)}, ${c.jail} seconds`).join("; ") || "none";
}

function refreshJail() {
  const l = data.law;
  setText("jail-info", `${l.in_jail ? "You are locked in jail" : "You are free"}. Wanted level ${l.wanted} of 3. ` +
    (l.in_jail ? `Time left ${l.jail_seconds} seconds. Bail ${money(l.bail)}. ` : "") +
    `Charges: ${chargesText()}. Unpaid tickets ${money(l.tickets)}. Arrests so far ${l.arrests}.`);
  syncButtons($("jail-actions"), l.in_jail ? [
    ["time", "How long is left?", () => say(`${l.jail_seconds} seconds left.`)],
    ["serve", "Serve 10 seconds", serveJail],
    ["bail", `Pay bail (${money(l.bail)})`, payBail],
    ["court", "Go to the Courthouse", goCourt],
  ] : []);
  const free = !l.charges.length && !l.handcuffed;
  setText("court-info", `Charges: ${chargesText()}. Unpaid tickets ${money(l.tickets)}. Arrests ${l.arrests}, vehicles stolen ${l.stolen}. ` +
    `Marriage License: ${data.inventory.marriage_license ? "yes" : "no"}. Spouse: ${data.spouse || "none"}.`);
  const c = free ? [] : [
    ["guilty", "Plead guilty (25 percent off the fine)", pleadGuilty],
    ["contest", "Contest the charges at trial", () => contest()],
  ];
  if (l.tickets > 0) c.push(["tickets", `Pay tickets (${money(l.tickets)})`, payTickets]);
  if (!data.inventory.marriage_license) c.push(["license", "Buy Marriage License ($75)", courtLicense]);
  syncButtons($("court-actions"), c);
}

function release(msg) {
  clearCustody();
  sfx("handcuff_unlock", 350); sfx("jail_door", 700);
  return done(msg);
}
function serveJail() {
  const l = data.law;
  if (!l.in_jail) return no("You are not in jail.");
  l.jail_seconds = Math.max(0, l.jail_seconds - 10);
  if (l.jail_seconds <= 0) return release("Time served! The guard unlocked your cell and your handcuffs. You are free.");
  sfx("jail_door");
  return done(`${l.jail_seconds} seconds left.`);
}
function payBail() {
  const bail = data.law.bail;
  if (!data.law.in_jail) return no("You do not owe any bail.");
  if (data.money < bail) return no(`Bail costs ${money(bail)}, and you only have ${money(data.money)}. Serve your time or go to the Courthouse.`);
  data.money -= bail;
  sfx("cash");
  return release(`Paid ${money(bail)} bail! Handcuffs unlocked. You walked out of Jail.`);
}
function goCourt() {
  sfx("handcuffs");
  show("court");
  say("Officers took you to the Courthouse. Plead guilty or contest your charges.");
}
function pleadGuilty() {
  const fine = Math.floor(data.law.charges.reduce((n, c) => n + c.fine, 0) * 0.75);
  const paid = Math.max(0, Math.min(data.money, fine));
  data.money -= paid;
  sfx("gavel");
  return release(`The judge bangs the gavel: guilty plea accepted. You paid ${money(paid)}` +
                 (paid < fine ? `, and the rest of the ${money(fine)} fine was waived.` : ".") + " You are free.");
}
function contest(roll = Math.random()) {
  const l = data.law;
  sfx("gavel");
  if (roll < (l.arrests <= 2 ? 0.5 : 0.35)) {
    sfx("fanfare", 1100);
    release("Not guilty! The judge dismissed all charges. You are free.");
    return true;
  }
  const fine = l.charges.reduce((n, c) => n + c.fine, 0);
  const paid = Math.max(0, Math.min(data.money, fine));
  data.money -= paid;
  release(`Found guilty at trial! Fined ${money(fine)}, and you paid ${money(paid)}. You are free to go.`);
  return false;
}
function payTickets() {
  const due = data.law.tickets;
  if (tooDear("Your tickets", due)) return false;
  data.money -= due;
  data.law.tickets = 0;
  if (!data.law.in_jail) data.law.wanted = 0;
  sfx("gavel"); sfx("cash", 350);
  return done(`Paid ${money(due)} in tickets.${data.law.in_jail ? "" : " Wanted level cleared!"}`);
}
function courtLicense() {
  if (tooDear("A Marriage License", 75)) return false;
  data.money -= 75;
  data.inventory.marriage_license = true;
  sfx("gavel"); sfx("cash", 350);
  return done("The clerk issued your Marriage License for $75! Visit Friends to get married.");
}

// Jail time passes by itself, once a second.
setInterval(() => {
  if (!data || !data.law.in_jail || document.hidden) return;
  const l = data.law;
  l.jail_seconds = Math.max(0, l.jail_seconds - 1);
  if (l.jail_seconds === 0) release("Jail sentence completed! The guard unlocked your cell and handcuffs. You are free.");
  else { refreshJail(); if (l.jail_seconds % 10 === 0) save(); }
}, 1000);

// ---------------------------------------------------------------- driving school
let exam = null;

function refreshSchool() {
  const sc = data.school;
  setText("school-info", `Practice in the school truck. Lessons passed: ${sc.lessons.length} of 3. Written exam: ${sc.written ? "passed" : "not passed"}. ` +
    `CDL road test: ${sc.cdl ? "passed" : "not passed"}.`);
  syncButtons($("school-list"), SCHOOL_LESSONS.map(it => {
    const passed = it.kind === "written" ? sc.written : it.id === "cdl" ? sc.cdl : sc.lessons.includes(it.id);
    return [it.id, `${it.title}, ${passed ? "passed" : "bonus " + money(it.reward)}`,
            () => (it.kind === "written" ? startExam(it) : startLesson(it)), it.desc];
  }));
}

function startLesson(it) {
  if (trip) return no("Finish or end your current drive first.");
  if (!notHandcuffed()) return false;
  const job = { to: "Driving School Yard", km: it.km, cargo: it.title, cls: 1, pay: it.reward, weight: 0.1,
                fragile: false, hazard: false, deadline: 600, school: it };
  // Everyone drives the same school truck.
  const t = TRUCKS[0];
  const stats = { top: t.top, accel: t.accel, lpk: t.lpk, tank: 160 };
  beginTrip(new Trip(job, stats, data.settings, it.id === "l3" ? 95 : 160));
  if (snd()) Sfx.startEngine("truck");
  say(`Starting ${it.title}, ${it.km} km. You are in the right lane of the school yard. Speed limit 50. Tap Faster to start moving.`);
  return true;
}

function finishLesson(t) {
  const sc = data.school, it = t.job.school;
  const lines = [`Finished ${it.title}.`];
  if (t.crashes) lines.push(`You had ${t.crashes} ${t.crashes === 1 ? "crash" : "crashes"}.`);
  if (t.fines) lines.push(`You got ${money(t.fines)} in fines.`);
  endTrip();
  sfx("air_brake");
  if (t.crashes || t.fines) {
    sfx("warning", 800);
    lines.push("Finish with no crashes and no fines to pass. Try again from the School screen.");
    return done(lines.join(" "));
  }
  const already = it.id === "cdl" ? sc.cdl : sc.lessons.includes(it.id);
  if (it.id === "cdl") { sc.cdl = true; lines.push("You passed the CDL Road Test and earned your CDL Certificate!"); }
  else { if (!already) sc.lessons.push(it.id); lines.push("Lesson passed!"); }
  if (!already) { data.money += it.reward; lines.push(`Earned a ${money(it.reward)} bonus.`); }
  sfx("fanfare", 800); sfx("cash", 1800);
  return done(lines.join(" "));
}

function startExam(it) {
  if (trip) return no("Finish your drive first.");
  exam = { it, n: 0, score: 0 };
  askQuestion("");
}
function askQuestion(before) {
  const [q, choices] = CDL_QUESTIONS[exam.n];
  const order = choices.map((c, i) => i).sort(() => Math.random() - 0.5);
  show("exam", false);
  const head = `Question ${exam.n + 1} of ${CDL_QUESTIONS.length}. ${q}`;
  setText("exam-title", head);
  syncButtons($("exam-choices"), [...order.map(i => [`q${exam.n}-${i}`, choices[i], () => answer(i)]),
    ["cancel", "Cancel exam", () => { exam = null; show("school", false); say("Exam cancelled."); }]]);
  $("exam-title").tabIndex = -1;
  $("exam-title").focus();
  say(before + head);
}
function answer(i) {
  const [, , correct, why] = CDL_QUESTIONS[exam.n];
  const right = i === correct;
  if (right) exam.score += 1;
  sfx(right ? "chime" : "warning");
  const before = `${right ? "Correct!" : "Not quite."} ${why} `;
  exam.n += 1;
  if (exam.n < CDL_QUESTIONS.length) return askQuestion(before);
  const { it, score } = exam;
  exam = null;
  let msg = `${before}Exam finished: ${score} of ${CDL_QUESTIONS.length} correct.`;
  if (score >= 5) {
    if (!data.school.written) { data.school.written = true; data.money += it.reward; msg += ` You passed and earned a ${money(it.reward)} bonus!`; }
    else msg += " You passed again!";
    sfx("fanfare"); sfx("cash", 1000); sfx("applause", 1400);
  } else msg += " You need 5 correct to pass. Try again any time.";
  show("school", false);
  return done(msg);
}

// ---------------------------------------------------------------- on foot
function toggleCab() {
  if (!driving()) return;
  const t = trip;
  if (!t.outside && t.speed >= 1) return no("Stop before getting out. Tap Brake.");
  if (t.refuelling > 0) return no("Wait for the fuel to finish.");
  t.outside = !t.outside;
  sfx("cab_open"); if (t.outside) sfx("footstep", 500); sfx("cab_close", 850);
  if (!t.outside) sfx("seat_belt", 1500);
  else if (!t.rain && !t.night) sfx("outdoors", 1500);
  if (t.outside) { t.walkX = -1; t.walkY = 0; Sfx.engineOff(); }
  refreshAll();
  $(t.outside ? "w-in" : "c-faster").focus();
  say(t.outside ? "You step outside beside the driver door. Use the walk buttons, or Get back in." 
                : "You climb back in and close the door. Tap Faster to drive.");
}
function walkAround(dx, dy) {
  if (!driving()) return;
  const [moved, pan, msg] = trip.walk(dx, dy);
  if (moved) {
    // The passenger side is the grass beside the road; everywhere else is tarmac.
    if (trip.walkX > 0) { sfx("grass_step", 0, pan); sfx("grass_step", 420, pan); }
    else { sfx("footstep", 0, pan); sfx("footstep", 380, pan); }
  }
  say(msg);
}
function tryPass() {
  if (!driving()) return;
  const [d, ok, msg] = trip.passAhead();
  if (snd()) { if (ok) Sfx.indicator(d); else Sfx.rumble(-0.5); }
  say(msg);
}
