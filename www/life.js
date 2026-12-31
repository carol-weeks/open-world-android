/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World for phones - life outside driving: home, store, work, bank, phone, friends,
 * driving school, police, jail and courthouse. The rules match open_world.py.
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
// Constant looping soundscape of where you are: a room at home, or town natural scape.
function roomSound(delay) {
  const start = JSON.stringify([data.home.inside, data.home.room]);
  setTimeout(() => {
    if (!snd() || trip || start !== JSON.stringify([data.home.inside, data.home.room])) return;
    Sfx.scene("room", data.home.inside ? ROOM_SOUNDS[data.home.room] : PLACE_SOUNDS[data.city] || "outdoors", 0.36, true);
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
function activeHome() { return allHomes().find(h => h.id === data.home.active) || HOMES[0]; }
function hasResidence() { return !!(data.home.apt_rented || data.home.owned.length); }

function refreshHome() {
  const h = data.home, inv = data.inventory, cur = activeHome();
  const furn = STORE_ITEMS.filter(i => i.kind === "furniture" && h.furniture.includes(i.id)).map(i => i.name);
  const mallOwned = MALL_ITEMS.filter(i => (inv.mall_items || []).includes(i.id)).map(i => i.name);
  setText("home-title", hasResidence() ? `Home: ${cur.name}` : "Home: none yet");
  setText("home-info",
    (hasResidence() ? "" : "You have no home yet. Rent the Starter Apartment for $350 a month, or buy it or a house, also with a payment plan. ") +
    (hbAptOwned(data) ? "You own the Starter Apartment, no rent to pay. " : "") +
    `You are ${h.inside ? "inside, in the " + HOME_ROOMS[h.room] : "outside"}. ` +
    `Front door: ${h.locked ? "Locked (Biometric Fingerprint)" : "Unlocked (Fingerprint Verified)"}, ` +
    `Fingerprint ID: ${h.fingerprint_enrolled ? "Enrolled" : "Not enrolled yet"}. ` +
    `Full-Size Kitchen: Coffee Pot (${inv.coffee || 0} coffee left) and Full-Size Fridge (${inv.groceries || 0} groceries, ${inv.drinks} cold drinks). ` +
    `Furniture: ${furn.join(", ") || "none yet, visit the Store"}. ` +
    (usingVape() ? `Vape: ${vapeName()}, ${data.vape_shop.puffs} puffs left.` : `Smokes: ${inv.smokes}.`) +
    (mallOwned.length ? ` Mall gear: ${mallOwned.join(", ")}.` : "") +
    (data.spouse ? ` Married to ${data.spouse}.` : "") + (hbSummary(data) ? " " + hbSummary(data) : ""));
  const items = [];
  if (!h.apt_rented && !hbAptOwned(data)) items.push(["rent", `Rent Starter Apartment (${money(h.rent_due)})`, rentApartment]);
  items.push(
    ["lock", h.locked ? "Scan Fingerprint to Unlock" : "Lock Door (Fingerprint)", toggleLock],
    ["fingerprint", "Check Fingerprint Lock", checkFingerprintLock],
    ["door", h.inside ? "Step outside" : "Enter home", toggleInside],
    ["walk", "Walk to next room", walkRoom],
    ["coffee", `Brew coffee in Coffee Pot (${inv.coffee || 0} left)`, brewCoffee],
    ["fridge", `Open Fridge and eat meal (${inv.groceries || 0} left)`, useFridge],
    ["kitchen", "Check Fridge and Kitchen", checkKitchen],
    ["couch", "Sit on couch", () => useFurniture("couch")],
    ["tv", "Watch TV", () => useFurniture("tv")],
    ["computer", "Use computer", () => useFurniture("computer")],
    ["smoke", usingVape() ? `Have a vape (${data.vape_shop.puffs} puffs left)` : `Have a smoke (${inv.smokes} left)`, doSmoke],
    ["drink", `Have a drink (${inv.drinks} left)`, doDrink]);
  syncButtons($("home-actions"), items);
  setText("door-info", doorText());                 // 2.40.0: visitors at your door
  syncButtons($("door-actions"), doorItems());
  setText("elev-info", elText());                   // 2.40.0: the elevator
  syncButtons($("elev-actions"), elItems());
  const street = [];
  for (const v of STREET_VEHICLES) {
    const open = data.broken_in.includes(v.id);
    street.push([v.id, (open ? "Hotwire and steal: " : "Break into: ") + v.name,
                 () => (data.broken_in.includes(v.id) ? hotwire(v) : breakIn(v)), `Top speed ${v.top}. ${v.desc}`]);
  }
  syncButtons($("street-list"), street);
  setText("routine-info", routineText());
  syncButtons($("routine-actions"), routineItems());
  syncButtons($("houses"), hbHouseItems());   // 2.39.0: rent, buy, or buy with a payment plan (home_buying.js)
}

function rentApartment() {
  if (trip) return no("Finish your drive before moving in.");
  if (!notHandcuffed()) return false;
  const h = data.home, rent = h.rent_due;
  if (hbAptOwned(data)) return no("You own the Starter Apartment, so there is no rent to pay.");
  if (h.apt_rented) return no("Your Starter Apartment lease is already active.");
  if (tooDear("The Starter Apartment", rent)) return false;
  data.money -= rent;
  h.apt_rented = true;
  if (!h.owned.includes("apt")) h.owned.push("apt");
  Object.assign(h, { active: "apt", inside: true, locked: true, fingerprint_enrolled: true, room: 0 });
  elArriveHome("apt");
  sfx("lease_sign");
  roomSound(1200);
  return done(`Signed apartment lease for ${money(rent)} and enrolled your Biometric Fingerprint Smart Lock! You are inside Starter Apartment with the door locked.`);
}

function toggleLock() {
  const h = data.home;
  if (!hasResidence()) {
    sfx("fingerprint_denied");
    return no("Rent the Starter Apartment first to enroll your front door fingerprint lock.");
  }
  h.fingerprint_enrolled = true;
  h.locked = !h.locked;
  sfx(h.locked ? "door_lock" : "door_unlock");
  if (snd()) Sfx.buzz([25, 35, 25]);
  return done(h.locked
    ? "Fingerprint confirmed! Front door smart lock engaged." + (h.inside ? "" : " Ready to head out and drive!")
    : "Fingerprint verified! Smart lock unlocked." + (h.inside ? " You can now step outside." : " You can now go in."));
}

function checkFingerprintLock() {
  const h = data.home;
  if (!hasResidence()) {
    sfx("fingerprint_denied");
    return no("Rent the Starter Apartment or buy a house first to use the front door fingerprint lock.");
  }
  h.fingerprint_enrolled = true;
  sfx("fingerprint_scan");
  if (snd()) Sfx.buzz([25, 35, 25]);
  const owner = (data.driver || "Owner").trim() || "Owner";
  const st = h.locked ? "locked" : "unlocked";
  return done(`Fingerprint verified for ${owner}! Biometric smart lock active on ${activeHome().name} front door (currently ${st}).`);
}

function toggleInside() {
  const h = data.home;
  if (trip) return no("Finish your drive first.");
  if (!hasResidence()) return no("Rent the Starter Apartment first before moving in!");
  if (!notHandcuffed()) return false;
  if (h.locked) {
    sfx("fingerprint_denied");
    if (snd()) Sfx.buzz([90, 40, 90]);
    return no("Access denied! Front door fingerprint lock is engaged. Scan your fingerprint to unlock first.");
  }
  const [rideSecs, rideMsg] = !h.inside ? elRideHome(data, h.active) : [0, ""];   // 2.40.0: up in the elevator first
  h.inside = !h.inside;
  h.room = 0;
  if (rideSecs) playElevator(rideSecs);
  else {
    sfx("door_open"); sfx(h.inside ? "indoor_step" : "footstep", 700); sfx("door_close", 1150);
    sfx(h.inside ? "light_switch" : "keys_jingle", h.inside ? 1700 : 1600);
    Sfx.hush("room"); roomSound(1700);
  }
  const b = elBuilding(h.active);
  if (h.inside) return done((rideMsg ? rideMsg + " " : "") + `You step inside ${activeHome().name} and close the door.`);
  if (b && !b.private) return done(`You step out into the hallway of ${b.name}, on your floor. Lock your fingerprint smart door, then take the elevator down to the lobby below, or just go: the elevator takes you down.`);
  return done("You step outside onto the porch. Lock your fingerprint smart door before leaving to drive!");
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
  else { if (snd()) Sfx.play("computer_on", 0, 0.7); say(`You sit at your Home Computer, check jobs in ${data.city}, and message friends.`); }
  return true;
}

function brewCoffee() {
  const h = data.home, inv = data.inventory;
  if (!h.inside) return no("Go inside your apartment or house first to use the Full-Size Kitchen Coffee Pot.");
  h.room = 3;
  if ((inv.coffee || 0) <= 0) return no("Your Coffee Pot is out of coffee! Buy more ground coffee at the Mall.");
  inv.coffee -= 1;
  inv.buzz = 0;
  const c = combatState();
  c.stamina = Math.min(100, (c.stamina || 100) + 35);
  sfx("coffee_brew"); sfx("coffee_pour", 1200);
  roomSound(2800);
  const kit = (inv.mall_items || []).includes("espresso_kit");
  return done(kit
    ? `You brew a rich gourmet espresso in your Full-Size Kitchen Coffee Pot and pour a hot mug! Combat stamina ${c.stamina}%. ${inv.coffee} coffee left.`
    : `You brew a fresh pot in your Full-Size Kitchen Coffee Pot and pour a hot mug! Combat stamina ${c.stamina}%. ${inv.coffee} coffee left.`);
}

function useFridge() {
  const h = data.home, inv = data.inventory;
  if (!h.inside) return no("Go inside your apartment or house first to open your Full-Size Fridge.");
  h.room = 3;
  if ((inv.groceries || 0) <= 0) {
    sfx("fridge_open"); sfx("fridge_close", 800);
    return no("You open your Full-Size Fridge, and the shelves are empty! Go to the Mall to buy groceries.");
  }
  inv.groceries -= 1;
  inv.buzz = 0;
  const c = combatState();
  c.hp = Math.min(c.max_hp || 100, (c.hp || 100) + 40);
  c.stamina = Math.min(100, (c.stamina || 100) + 25);
  sfx("fridge_open"); sfx("eat_meal", 750); sfx("fridge_close", 1600);
  roomSound(2400);
  return done(`You open your Full-Size Fridge, grab fresh groceries, and enjoy a hearty home-cooked meal! Combat HP ${c.hp}/${c.max_hp}, stamina ${c.stamina}%. ${inv.groceries} grocery meals left.`);
}

function checkKitchen() {
  const h = data.home, inv = data.inventory;
  if (h.inside) h.room = 3;
  sfx("fridge_open"); sfx("fridge_close", 900);
  const espresso = (inv.mall_items || []).includes("espresso_kit") ? " Gourmet Espresso Kit installed." : "";
  say(`${activeHome().name} Full-Size Kitchen: Coffee Pot has ${inv.coffee || 0} coffee left, and Full-Size Fridge holds ${inv.groceries || 0} grocery meals and ${inv.drinks} cold drinks.${espresso}`);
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
  Object.assign(h, { active: hs.id, inside: true, locked: true, fingerprint_enrolled: true, room: 0 });
  elArriveHome(hs.id);
  data.city = hs.city;
  newJobs();
  roomSound(1200);
  return done(msg + `You are now inside ${hs.name} with the fingerprint door locked.`);
}

function parkedOrHome(what) {
  if (trip && !trip.outside && trip.speed >= 1) return no(`Stop before you ${what}.`);
  return true;
}

// 2.27.0: once you buy a vape at the Vape Shop (vape.js), it replaces smoking.
function usingVape() { return typeof vaping === "function" && vaping(); }

function doSmoke() {
  if (usingVape()) return doVape();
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
    sfx("fingerprint_denied");
    return no("You are still inside your home! On the Home screen, scan your fingerprint to unlock, step outside, and lock it before leaving.");
  }
  if (!h.locked) {
    sfx("warning");
    return no("Your front door fingerprint lock is unlocked! Go to the Home screen and lock your door before leaving.");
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

// ---------------------------------------------------------------- mall & groceries
function refreshMall() {
  const inv = data.inventory;
  const area = MALL_AREAS[(data.mall_area || 0) % MALL_AREAS.length];
  const ownedGear = MALL_ITEMS.filter(i => (inv.mall_items || []).includes(i.id)).map(i => i.name);
  setText("mall-title", `Open World Mall (${data.city})`);
  setText("mall-info",
    `Area: ${area}. Fridge groceries: ${inv.groceries || 0} meals. Coffee Pot supply: ${inv.coffee || 0} pots. ` +
    `Gifts: ${inv.gifts || 0}. Mall items owned: ${ownedGear.join(", ") || "none yet"}.`);
  syncButtons($("mall-actions"), [
    ["walk-mall", `Walk to next Mall area (${area})`, walkMallArea],
    ["quick-groceries", "Quick Grocery Run ($55: 12 meals, 6 drinks, 10 coffee)", () => buyMallItem(MALL_ITEMS.find(x => x.id === "fridge_restock"))],
  ]);
  syncButtons($("mall-list"), MALL_ITEMS.map(it => {
    let own = "";
    if (it.kind === "mall_gear" && (inv.mall_items || []).includes(it.id)) own = ", owned";
    else if (it.kind === "grocery") own = `, Fridge has ${inv.groceries || 0}`;
    else if (it.kind === "coffee") own = `, Coffee Pot has ${inv.coffee || 0}`;
    else if (it.kind === "mall_gift") own = `, you have ${inv.gifts || 0}`;
    return [it.id, `${it.name}, ${money(it.price)}${own}`, () => buyMallItem(it), it.desc];
  }));
}

function walkMallArea() {
  data.mall_area = ((data.mall_area || 0) + 1) % MALL_AREAS.length;
  const area = MALL_AREAS[data.mall_area];
  sfx("indoor_step"); sfx("indoor_step", 380);
  setTimeout(() => { if (snd()) Sfx.scene("room", area === "Food Court" ? "mall_food_court" : "page_mall", 0.36, true); }, 650);
  return done(`Walked into the Mall ${area}.`);
}

function buyMallItem(it) {
  if (!notHandcuffed()) return false;
  const inv = data.inventory;
  if (!inv.mall_items) inv.mall_items = [];
  if (it.kind === "mall_gear" && inv.mall_items.includes(it.id)) return no(`You already bought ${it.name} at the Mall.`);
  if (tooDear(it.name, it.price)) return false;
  data.money -= it.price;
  let msg = "";
  if (it.kind === "grocery") {
    inv.groceries = (inv.groceries || 0) + it.qty;
    sfx("grocery_scan");
    msg = `Scanned ${it.name} and stocked your Fridge (${inv.groceries} meals total).`;
  } else if (it.kind === "coffee") {
    inv.coffee = (inv.coffee || 0) + it.qty;
    sfx("grocery_scan");
    msg = `Bought ${it.name} for your Coffee Pot (${inv.coffee} coffee left).`;
  } else if (it.kind === "grocery_bundle") {
    inv.groceries = (inv.groceries || 0) + it.groceries;
    inv.drinks += it.drinks;
    inv.coffee = (inv.coffee || 0) + it.coffee;
    sfx("grocery_scan");
    msg = `Checked out a full weekly grocery run! Fridge now has ${inv.groceries} meals, ${inv.drinks} drinks, and ${inv.coffee} coffee pots.`;
  } else if (it.kind === "mall_meal") {
    inv.buzz = 0;
    const c = combatState();
    c.hp = Math.min(c.max_hp || 100, (c.hp || 100) + 25);
    c.stamina = Math.min(100, (c.stamina || 100) + 25);
    sfx("cash"); sfx("eat_meal", 300);
    msg = `Enjoyed a hot Mall Food Court Meal! Combat HP ${c.hp}/${c.max_hp}, stamina ${c.stamina}%.`;
  } else if (it.kind === "mall_gift") {
    inv.gifts = (inv.gifts || 0) + it.qty;
    sfx("shopping_bag");
    msg = `Picked up a ${it.name} (${inv.gifts} in bag).`;
  } else {
    inv.mall_items.push(it.id);
    sfx("shopping_bag");
    msg = `Bought ${it.name} at the Mall!`;
  }
  return done(`${msg} ${money(data.money)} cash left.`);
}

// ---------------------------------------------------------------- fighting & combat
function combatState() {
  if (!data.combat) {
    data.combat = {
      hp: 100, max_hp: 100, stamina: 100, level: 1, xp: 0,
      wins: 0, losses: 0, ko_count: 0, combo: 0, gear: [],
      champion: false, active: null,
    };
  }
  return data.combat;
}

// 2.25.1: real punch recordings; with Brass Knuckles on, the punch rings with metal.
function fightPunch(delay) { sfx((combatState().gear || []).includes("brass_knuckles") ? "brass_punch" : "punch", delay); }
function combatBonuses() {
  const c = combatState(), gear = c.gear || [];
  const belt = gear.includes("mma_belt") ? 8 : 0;
  return {
    punch: belt + (gear.includes("boxing_gloves") ? 4 : 0) + (gear.includes("brass_knuckles") ? 6 : 0),
    kick: belt + (gear.includes("shin_guards") ? 5 : 0),
    all: belt,
    blockMult: gear.includes("shin_guards") ? 0.15 : 0.25,
  };
}

function applyCombatXp(amount) {
  const c = combatState();
  c.xp += amount;
  let leveled = false;
  while (c.xp >= c.level * 100) {
    c.xp -= c.level * 100;
    c.level += 1;
    c.max_hp += 10;
    c.hp = c.max_hp;
    c.stamina = 100;
    leveled = true;
  }
  return leveled;
}

function refreshCombat() {
  const c = combatState();
  const gearNames = COMBAT_GEAR.filter(g => (c.gear || []).includes(g.id)).map(g => g.name);
  const champ = c.champion ? " [CHAMPION]" : "";
  setText("combat-title", `Combat Arena & Gym (Level ${c.level}${champ})`);
  const act = c.active;
  if (act) {
    const tele = {
      jab: "Quick Punch",
      heavy: "Heavy Haymaker (GOOD TIME TO DODGE OR BLOCK!)",
      guard: "High Guard (THROW HEAVY KICK!)",
    }[act.intent || "jab"] || "Ready";
    setText("combat-info",
      `ACTIVE BOUT Round ${act.round || 1} vs ${act.name} (${act.hp}/${act.max_hp} HP). ` +
      `Your HP ${c.hp}/${c.max_hp}, Stamina ${c.stamina}%, Combo ${c.combo || 0}. ` +
      `Enemy next stance: ${tele}. Record: ${c.wins}W-${c.losses}L (${c.ko_count} KOs).`);
    const actions = [
      ["jab", "Jab / Punch (-10 stamina)", () => combatMove("jab")],
      ["kick", "Heavy Kick (-22 stamina, breaks guard)", () => combatMove("kick")],
      ["block", "Block & Recover (+25 stamina)", () => combatMove("block")],
      ["dodge", "Dodge & Counter (-15 stamina)", () => combatMove("dodge")],
      ["rest", "Forfeit & Heal", restCombat],
    ];
    if ((c.combo || 0) >= 2) {
      actions.splice(2, 0, ["finisher", `Combo Finisher (Combo ${c.combo}, -25 stamina)`, () => combatMove("finisher")]);
    }
    syncButtons($("combat-actions"), actions);
  } else {
    const needXp = c.level * 100;
    setText("combat-info",
      `HP ${c.hp}/${c.max_hp}, Stamina ${c.stamina}%, XP ${c.xp}/${needXp}. ` +
      `Record: ${c.wins} wins, ${c.losses} losses, ${c.ko_count} KOs. ` +
      `Gear: ${gearNames.join(", ") || "none yet"}. Choose an opponent below or Train at Gym.`);
    syncButtons($("combat-actions"), [
      ["train", "Train & Spar at Gym (+20 XP, -15 stamina)", trainGym],
      ["rest", "Rest & Heal to full HP/stamina", restCombat],
    ]);
  }
  syncButtons($("combat-opponents"), FIGHTERS.map(f => {
    const kind = f.legal ? "Sanctioned" : "Street";
    return ["fight-" + f.id, `${f.name} (${kind}, ${f.hp} HP, ${f.atk} ATK, pays ${money(f.reward)}, +${f.xp} XP)`,
            () => startFight(f), f.desc];
  }));
  syncButtons($("combat-gear"), COMBAT_GEAR.map(g => {
    const own = (c.gear || []).includes(g.id) ? ", owned" : "";
    return ["gear-" + g.id, `${g.name}, ${money(g.price)}${own}`, () => buyCombatGear(g), g.desc];
  }));
}

function startFight(fighter) {
  if (!notHandcuffed()) return false;
  const c = combatState();
  if (c.active) return no(`Finish your current fight with ${c.active.name} first!`);
  if (c.hp < 20) return no("Your HP is too low! Tap Rest & Heal or eat from your Kitchen Fridge first.");
  c.combo = 0;
  c.active = {
    id: fighter.id, name: fighter.name,
    hp: fighter.hp, max_hp: fighter.hp,
    atk: fighter.atk, reward: fighter.reward,
    xp: fighter.xp, legal: fighter.legal,
    intent: "jab", round: 1,
  };
  sfx("fight_bell");
  if (snd()) Sfx.buzz([80, 60, 80]);
  return done(
    `Ding ding! Round 1 against ${fighter.name} (${fighter.hp} HP). ` +
    `You have ${c.hp} HP and ${c.stamina}% stamina. Enemy prepares a Quick Punch!`);
}

function combatMove(move) {
  const c = combatState(), act = c.active;
  if (!act) return no("No active bout right now. Choose an opponent to start a fight!");
  const b = combatBonuses(), lvl = c.level || 1, intent = act.intent || "jab";
  const notes = [];

  if (move === "jab") {
    if (c.stamina < 10) return no(`Not enough stamina for Jab! ${energyMeter(c.stamina, "Stamina")} Tap Block & Recover.`);
    c.stamina -= 10;
    let dmg = 12 + 3 * (lvl - 1) + b.punch;
    if (intent === "guard") {
      dmg = Math.max(5, Math.floor(dmg / 2));
      notes.push(`Your jab hits ${act.name}'s guard for ${dmg} damage.`);
    } else {
      notes.push(`Clean jab! Dealt ${dmg} damage.`);
    }
    act.hp -= dmg;
    c.combo = (c.combo || 0) + 1;
    sfx("whoosh"); fightPunch(80);
    if (snd()) Sfx.buzz(40);
  } else if (move === "kick") {
    if (c.stamina < 22) return no(`Not enough stamina for Heavy Kick! ${energyMeter(c.stamina, "Stamina")} Tap Block & Recover.`);
    c.stamina -= 22;
    let dmg = 22 + 4 * (lvl - 1) + b.kick;
    if (intent === "guard") {
      dmg += 8;
      notes.push(`Heavy kick shatters their guard for ${dmg} damage!`);
    } else {
      notes.push(`Heavy kick lands for ${dmg} damage!`);
    }
    act.hp -= dmg;
    c.combo = (c.combo || 0) + 1;
    sfx("whoosh"); sfx("kick", 100);
    if (snd()) Sfx.buzz(75);
  } else if (move === "finisher") {
    if ((c.combo || 0) < 2) return no("Build Combo 2 or higher with Jabs or Kicks before using Combo Finisher!");
    if (c.stamina < 25) return no(`Need 25% stamina for Combo Finisher! ${energyMeter(c.stamina, "Stamina")} Block & Recover first.`);
    c.stamina -= 25;
    c.combo = 0;
    const dmg = 38 + 6 * (lvl - 1) + b.all;
    act.hp -= dmg;
    notes.push(`Devastating Combo Finisher crashes in for ${dmg} damage!`);
    sfx("whoosh"); sfx("heavy_hit", 90); sfx("arena_cheer", 700);   // 2.25.1: the crowd reacts
    if (snd()) Sfx.buzz([120, 40, 120]);
  } else if (move === "block") {
    c.stamina = Math.min(100, c.stamina + 25);
    notes.push(`You raise a tight guard and recover stamina to ${c.stamina}%.`);
    sfx("block");
    if (snd()) Sfx.buzz(30);
  } else if (move === "dodge") {
    if (c.stamina < 15) return no(`Not enough stamina to Dodge! ${energyMeter(c.stamina, "Stamina")} Tap Block & Recover.`);
    c.stamina -= 15;
    if (intent === "heavy" || intent === "jab") {
      const counter = 16 + 3 * (lvl - 1) + b.punch;
      act.hp -= counter;
      c.combo = (c.combo || 0) + 1;
      notes.push(`Slick dodge! You evade completely and counter for ${counter} damage!`);
      sfx("whoosh"); fightPunch(120);
      if (snd()) Sfx.buzz(50);
    } else {
      c.stamina = Math.min(100, c.stamina + 10);
      notes.push("You slip back while the opponent guards, catching your breath.");
      sfx("whoosh");
    }
  } else {
    return false;
  }

  if (act.hp <= 0) {
    data.money += act.reward;
    data.stats.earned += act.reward;
    c.wins += 1;
    c.ko_count += 1;
    const leveled = applyCombatXp(act.xp);
    if (act.id === "world_champ") c.champion = true;
    let lawNote = "";
    if (!act.legal) {
      data.law.wanted = Math.min(2, (data.law.wanted || 0) + 1);
      lawNote = ` Street brawl drew police notice (wanted level ${data.law.wanted}).`;
    }
    const wonName = act.name, wonCash = act.reward;
    c.active = null;
    c.combo = 0;
    sfx("ko_hit", 140); sfx("arena_cheer", 550); sfx("cash", 900); sfx("fight_bell", 1200);
    if (leveled) sfx("fanfare", 1600);
    if (snd()) Sfx.buzz([100, 60, 150]);
    const lvlMsg = leveled ? ` LEVEL UP to Fighter Level ${c.level}!` : "";
    return done(`${notes.join(" ")} KNOCKOUT! You defeated ${wonName} and won ${money(wonCash)} prize cash!${lvlMsg}${lawNote}`);
  }

  if (move === "dodge" && (intent === "heavy" || intent === "jab")) {
    // clean evade
  } else if (intent === "guard") {
    const heal = Math.min(5, act.max_hp - act.hp);
    act.hp += heal;
    notes.push(`${act.name} holds a high guard and recovers ${heal} HP.`);
  } else {
    const raw = intent === "heavy" ? Math.round(act.atk * 1.55) : act.atk;
    const taken = move === "block" ? Math.max(1, Math.round(raw * b.blockMult)) : raw;
    c.hp = Math.max(0, c.hp - taken);
    notes.push(`${act.name} lands a ${intent} strike for ${taken} damage!`);
    if (move !== "block") {
      sfx("hurt", 260);
      if (snd()) Sfx.buzz(80);
    }
  }

  if (c.hp <= 0) {
    c.losses += 1;
    const lostName = act.name;
    c.active = null;
    c.combo = 0;
    c.hp = Math.max(25, Math.floor(c.max_hp / 2));
    c.stamina = 100;
    sfx("ko_hit", 180); sfx("fight_bell", 700);
    return done(`${notes.join(" ")} Knocked down by ${lostName}! The referee stops the bout. Recovered to ${c.hp} HP and 100% stamina.`);
  }

  act.round = (act.round || 1) + 1;
  const cycle = ["jab", "heavy", "guard"];
  const nextIntent = cycle[(act.round + notes.length) % 3];
  act.intent = nextIntent;
  const teleMsg = {
    jab: "Next stance: winding up a Quick Punch.",
    heavy: "Next stance: telegraphing a Heavy Haymaker - Dodge or Block!",
    guard: "Next stance: tight High Guard - break it with Heavy Kick!",
  }[nextIntent];
  return done(
    `${notes.join(" ")} You: ${c.hp}/${c.max_hp} HP, ${c.stamina}% stamina, Combo ${c.combo}. ` +
    `${act.name}: ${act.hp}/${act.max_hp} HP. ${teleMsg}`);
}

function trainGym() {
  const c = combatState();
  if (c.active) return no("Finish your active fight first.");
  if (c.stamina < 15) return no(`Too tired to spar! ${energyMeter(c.stamina, "Stamina")} Brew coffee or Rest & Heal first.`);
  c.stamina -= 15;
  const leveled = applyCombatXp(20);
  sfx("whoosh"); fightPunch(100);
  if (leveled) sfx("fanfare", 350);
  return done(leveled
    ? `Workout paid off! LEVEL UP to Fighter Level ${c.level} (${c.max_hp} max HP)!`
    : `Great gym workout! +20 XP (XP ${c.xp}/${c.level * 100}, stamina ${c.stamina}%).`);
}

function restCombat() {
  const c = combatState();
  if (c.active) {
    const name = c.active.name;
    c.active = null; c.combo = 0; c.losses += 1;
    c.hp = c.max_hp; c.stamina = 100;
    sfx("fight_bell");
    return done(`Threw in the towel against ${name} and rested back to full ${c.hp} HP and 100% stamina.`);
  }
  c.hp = c.max_hp; c.stamina = 100;
  sfx("chime");
  return done(`Rested and stretched! Full ${c.hp}/${c.max_hp} HP and 100% stamina ready.`);
}

function buyCombatGear(item) {
  if (!notHandcuffed()) return false;
  const c = combatState();
  if ((c.gear || []).includes(item.id)) return no(`You already own ${item.name}.`);
  if (tooDear(item.name, item.price)) return false;
  data.money -= item.price;
  if (!c.gear) c.gear = [];
  c.gear.push(item.id);
  if (item.id === "mma_belt") {
    c.max_hp += 25;
    c.hp = Math.min(c.max_hp, c.hp + 25);
  }
  sfx("cash");
  if (item.id === "brass_knuckles") { sfx("brass_on", 500); sfx("brass_punch", 1300); } else sfx("chime", 250);
  return done(`Equipped ${item.name} for ${money(item.price)}! ${money(data.money)} cash left.`);
}

// ---------------------------------------------------------------- plane
function refreshPlane() {
  if (!data.plane) data.plane = { owned: true, name: "SkyRunner Prop Plane", fuel: 100, flights: 0, air_km: 0 };
  const p = data.plane, here = data.city;
  setText("plane-title", `Your own plane: ${p.name}, at the ${here} airfield hangar`);
  setText("plane-info", `Owned immediately: Yes. Current airfield: ${here}. Aviation fuel: ${Math.round(p.fuel)}%. Flights flown: ${p.flights}, Air distance: ${p.air_km.toFixed(1)} km.`);
  syncButtons($("plane-actions"), [
    ["plane-start", "Start plane engine", startPlaneEngine],
    ["plane-refuel", "Refuel plane to 100%", refuelPlane],
  ]);
  const dests = Object.keys(CITIES).filter(c => c !== here).sort((a, b) => cityDistance(here, a) - cityDistance(here, b));
  const items = [];
  for (const d of dests) {
    const km = cityDistance(here, d);
    const fuelNeed = Math.max(4, Math.round(km * 2.2));
    const cargoPay = Math.round(km * 150);
    items.push(["fly-" + d, `Fly to ${d} (${km} km, uses ${fuelNeed}% fuel)`, () => flyPlane(d, false)]);
    // 2.17.0: no more air cargo deliveries.
  }
  syncButtons($("plane-list"), items);
}

function startPlaneEngine() {
  sfx("plane_start");
  say(`You prime the throttle and start your ${data.plane.name} propeller engine at ${data.city} Airfield.`);
  return true;
}

function refuelPlane() {
  const p = data.plane;
  const need = Math.max(0, 100 - p.fuel);
  if (need < 0.5) return no("Your plane already has 100% aviation fuel.");
  const cost = Math.round(need * PLANE_DEF.fuel_price_per_pct * 100) / 100;
  if (tooDear("Aviation fuel", cost)) return false;
  data.money -= cost;
  p.fuel = 100;
  if (snd()) Sfx.glug();
  sfx("cash", 400);
  return done(`Plane refueled to 100% for ${money(cost)}.`);
}

function flyPlane(dest, cargo = false) {
  if (trip) return no("Finish your road delivery before taking off in your plane.");
  if (!notHandcuffed()) return false;
  const here = data.city;
  if (dest === here || !CITIES[dest]) return no(`You are already in ${here}.`);
  const p = data.plane;
  const km = cityDistance(here, dest);
  const fuelNeed = Math.max(4, Math.round(km * 2.2));
  if (p.fuel < fuelNeed) return no(`Not enough aviation fuel for ${dest} (${fuelNeed}% needed). Tap Refuel plane first.`);
  p.fuel = Math.round((p.fuel - fuelNeed) * 10) / 10;
  p.flights = (p.flights || 0) + 1;
  p.air_km = Math.round((p.air_km + km) * 10) / 10;
  data.city = dest;
  if (data.home.inside && activeHome().city !== dest) {
    data.home.inside = false;
    data.home.room = 0;
  }
  let payMsg = "";
  if (cargo) {
    const pay = Math.round(km * 150);
    data.money += pay;
    data.stats.earned += pay;
    payMsg = ` Air Cargo delivered for ${money(pay)}!`;
  }
  newJobs();
  Sfx.hush("room");
  sfx("plane_takeoff");
  sfx("plane_cruise", 1800);
  sfx("plane_land", 3400);
  if (cargo) sfx("cash", 4200);
  setTimeout(() => { if (snd() && !trip) Sfx.scene("room", PLACE_SOUNDS[dest] || "outdoors"); }, 5000);
  return done(`Cleared for takeoff! Flew ${km} km from ${here} to ${dest} in your ${p.name}.${payMsg} Fuel left: ${p.fuel}%.`);
}

// ---------------------------------------------------------------- work
function refreshWork() {
  const e = data.employment;
  setText("work-info", e.hired ? `You work as ${e.role_title} at ${e.employer}. ${money(degreePay(data, e.pay))} per shift, ${e.shifts} shifts worked.`
                               : "You have no regular job. Choose one below to get hired. Earn college degrees on the Classes screen to unlock degree careers.");
  const items = e.hired ? [["shift", `Work a shift (${money(degreePay(data, e.pay))})`, workShift]] : [];
  for (const r of EMPLOYMENT_ROLES) {
    if (e.role_id === r.id) continue;
    const eff = degreePay(data, r.pay), unlocked = hasDegreeForRole(data, r);
    const verb = e.hired ? "Switch to" : "Get hired as";
    if (!r.degree) {
      items.push([r.id, `${verb} ${r.title} (${money(eff)})`, () => getHired(r), `${r.employer}. ${r.desc}`]);
    } else if (unlocked) {
      items.push([r.id, `Degree job: ${verb} ${r.title} (${money(eff)})`, () => getHired(r), `${r.employer}. ${r.desc}`]);
    } else {
      items.push([r.id, `Locked: ${r.title} (${money(eff)})`, () => getHired(r), `Needs ${r.degree}. ${r.employer}. ${r.desc}`]);
    }
  }
  syncButtons($("work-list"), items);
}

function getHired(r) {
  if (!notHandcuffed()) return false;
  if (!hasDegreeForRole(data, r)) {
    const major = majorForDegree(r.degree);
    const mname = major ? major.name : r.degree;
    sfx("warning");
    return no(`You need a ${r.degree} to get hired as a ${r.title}. Go to Classes and study ${mname} at Open World College to earn it.`);
  }
  Object.assign(data.employment, { hired: true, role_id: r.id, role_title: r.title, employer: r.employer, pay: r.pay });
  const eff = degreePay(data, r.pay);
  sfx("job_hired");
  return done(`You're hired as a ${r.title} at ${r.employer}, paying ${money(eff)} per shift! You can now work shifts, and a bank will accept your job.`);
}

function workShift() {
  if (trip) return no("Finish your drive before working a shift.");
  if (!notHandcuffed()) return false;
  const e = data.employment, b = data.bank, pay = degreePay(data, e.pay);
  const role = findRole(e.role_id);
  e.shifts += 1;
  data.stats.earned += pay;
  const task = (role && role.tasks && role.tasks.length) ? role.tasks[(e.shifts - 1) % role.tasks.length] : "";
  const delay = (role && role.sound) ? 500 : 0;
  if (role && role.sound) sfx(role.sound);
  let where;
  if (b.opened && b.direct_deposit) {
    b.checking += pay;
    bankLog(`Payroll from ${e.employer}, plus ${money(pay)}`);
    sfx("bank_atm", delay);
    where = `deposited into your bank. Checking is now ${money(b.checking)}`;
  } else {
    data.money += pay;
    sfx("cash", delay);
    where = `paid in cash. You have ${money(data.money)}`;
  }
  return done(task ? `Completed shift as ${e.role_title}! ${task} Earned ${money(pay)}, ${where}.`
                   : `Completed shift as ${e.role_title}! ${money(pay)} ${where}.`);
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
  if (data.home.apt_rented && !hbAptOwned(data)) items.push(["rent", `Pay rent (${money(data.home.rent_due)})`, payRent]);
  for (const [hid, p] of Object.entries(hbPlans(data))) {
    items.push(["homepay-" + hid, `Make a home payment on ${p.name} (${hbMoney(p.payment)}, ${p.payments_left} left)`, () => homePlanPay(hid)]);
  }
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
  if (hbAptOwned(data)) return no("You own the Starter Apartment, so there is no rent to pay.");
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
  const items = [], fr = data.friend_requests;
  for (const p of DEFAULT_PLAYERS) {
    if (p.name === data.driver) continue;
    const friend = data.friends.includes(p.name);
    const rel = data.spouse === p.name ? "Spouse" : friend ? "Friend" : fr.received.includes(p.name) ? "Sent you a friend request"
              : fr.sent.includes(p.name) ? "Friend request sent" : (p.joined && !(p.last_seen && Date.now() - p.last_seen <= ONLINE_MS) ? "Offline player" : "Online player");
    items.push([p.name + "-chat", `Wave to ${p.name} (${rel})`, () => { sfx("ding"); say(`${p.name} waves from ${p.city} in their ${p.vehicle}: See you on the open road!`); },
                `In ${p.city}, driving a ${p.vehicle}. ${p.status}`]);
    if (fr.received.includes(p.name)) {
      items.push([p.name + "-accept", `Accept ${p.name}'s friend request`, () => acceptFriendRequest(p)]);
      items.push([p.name + "-decline", `Decline ${p.name}'s friend request`, () => declineFriendRequest(p)]);
    } else if (!friend && !fr.sent.includes(p.name)) {
      items.push([p.name + "-add", `Send friend request to ${p.name}`, () => sendFriendRequest(p)]);
    } else if (friend && !data.spouse) {
      items.push([p.name + "-marry", `Marry ${p.name}`, () => marry(p)]);
    }
  }
  syncButtons($("friends-list"), items);
  const joined = everyoneJoined();
  setText("joined-list", `${joined.length} players: ` + joined.map(p => `${p.name}${p.you ? " (you)" : ""}, ` +
    (p.joined ? `joined ${niceDate(p.joined)}` : "one of the first players") + `, from ${p.city}`).join("; ") + ".");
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
  say(`Starting ${it.title}, ${it.km} km. The school truck drives itself. Listen to the road, and tap Ahead or Traffic to hear how it is going.`);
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
  if (!t.outside && t.speed >= 1) return no("Wait until the car stops, at a red light or when you arrive, before you get out.");
  if (t.refuelling > 0) return no("Wait for the fuel to finish.");
  t.outside = !t.outside;
  sfx("cab_open"); if (t.outside) sfx("footstep", 500); sfx("cab_close", 850);
  if (!t.outside) sfx("seat_belt", 1500);
  if (t.outside) { t.walkX = -1; t.walkY = 0; Sfx.engineOff(); }
  refreshAll();
  $(t.outside ? "w-in" : "c-ahead").focus();
  say(t.outside ? "You step outside beside the driver door. Use the walk buttons, or Get back in." 
                : "You climb back in and close the door. The car drives on by itself.");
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
