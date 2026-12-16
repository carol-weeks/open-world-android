/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World for phones - screens, controls, speech and drawing.
 * Works with TalkBack (Android) and other screen readers, the phone's own voice,
 * on-screen buttons, swipes and hardware keyboards.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

const NATIVE = window.AppNative || null; // set by the Android app
const SAVE_KEY = "open-world-save";
const $ = id => document.getElementById(id);

let data = null;
let trip = null;
let paused = false;
let page = "drive";
let lastFrame = performance.now();
let beepTimer = 0, sideTimer = 0, hudTimer = 0;

// ---------------------------------------------------------------- save
function screenReaderOn() {
  try {
    if (NATIVE) return !!NATIVE.isScreenReaderOn();
    if (window.DesktopNative) return !!window.DesktopNative.isScreenReaderOn(); // Windows: NVDA, JAWS or Narrator
  } catch (e) { /* no bridge */ }
  return false;
}

function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { d = null; }
  const base = newSave();
  if (!d) {
    // With TalkBack on, TalkBack reads messages; the extra voice starts off.
    base.settings.speech = !screenReaderOn();
    return base;
  }
  for (const k in base) if (!(k in d)) d[k] = base[k];
  for (const sec of ["settings", "stats", "school", "home", "employment", "bank", "phone", "inventory", "law", "plane", "combat",
                     "friend_requests", "streak", "pregnancy", "pet_supplies", "routine", "archery", "college"]) {
    for (const k in base[sec]) if (!(k in d[sec])) d[sec][k] = base[sec][k];
  }
  if (d.home.apt_rented || (d.home.owned && d.home.owned.length)) d.home.fingerprint_enrolled = true;
  renameBuiltInPlayers(d);
  return d;
}

// 2.21.2: built-in players that were renamed (old name: new name). Josh asked for Carol to be Amy.
const RENAMED_PLAYERS = { Carol: "Amy" };
function renameBuiltInPlayers(d) {
  const real = new Set((d.joined_players || []).map(p => p.name));
  for (const [oldName, newName] of Object.entries(RENAMED_PLAYERS)) {
    if (real.has(oldName) || d.driver === oldName) continue;
    const swap = list => [...new Set((list || []).map(n => n === oldName ? newName : n))];
    d.friends = swap(d.friends);
    if (d.spouse === oldName) d.spouse = newName;
    if (d.friend_requests) { d.friend_requests.sent = swap(d.friend_requests.sent); d.friend_requests.received = swap(d.friend_requests.received); }
    if (Array.isArray(d.seen_players)) d.seen_players = swap(d.seen_players);
  }
}

function save() {
  let out = data;
  if (trip && !trip.job.school) {
    // If the app is closed in the middle of a drive, the job goes back on the board.
    data.fuel = trip.fuel;
    out = { ...data, jobs: [trip.job, ...data.jobs] };
  }
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(out)); } catch (e) { /* storage full */ }
}

// ---------------------------------------------------------------- truck stats
function truckDef() {
  const v = data.stolen_vehicle;
  if (v) return { name: v.name + ", stolen", cls: 2, price: 0, top: v.top, accel: v.accel, tank: v.tank, lpk: v.lpk, colour: v.colour, about: v.desc, sound: v.sound };
  return TRUCKS[data.truck];
}
function soundKind() { return trip && trip.job.school ? "truck" : truckDef().sound; }
function upgrades(i) {
  const k = String(i === undefined ? data.truck : i);
  if (!data.upgrades[k]) data.upgrades[k] = { engine: 0, tank: 0, eco: 0 };
  return data.upgrades[k];
}
function tankSize() { return truckDef().tank + (data.stolen_vehicle ? 0 : 40 * upgrades().tank); }
function truckStats() {
  const t = truckDef(), u = data.stolen_vehicle ? { engine: 0, tank: 0, eco: 0 } : upgrades();
  return { top: t.top + 5 * u.engine, accel: t.accel * (1 + 0.12 * u.engine),
           lpk: t.lpk * (1 - 0.08 * u.eco), tank: tankSize() };
}

// ---------------------------------------------------------------- speech
let webQueue = [];
function say(text, urgent = true) {
  const st = $("status");
  st.textContent = text;
  const s = data ? data.settings : { speech: true, talkback: true, rate: 1 };
  if (NATIVE) {
    try {
      if (s.talkback && NATIVE.isScreenReaderOn()) NATIVE.announce(text);
      if (s.speech) NATIVE.speak(text, s.rate, !!urgent);
    } catch (e) { /* bridge missing a function */ }
  } else if (s.speech && window.speechSynthesis) {
    if (urgent) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = s.rate;
    speechSynthesis.speak(u);
  }
}

function stopSpeech() {
  if (NATIVE) { try { NATIVE.stop(); } catch (e) { /* ignore */ } }
  else if (window.speechSynthesis) speechSynthesis.cancel();
}

function keepAwake(on) {
  if (NATIVE && NATIVE.keepAwake) { try { NATIVE.keepAwake(on); } catch (e) { /* ignore */ } }
}

const snd = () => data.settings.sounds;

// ---------------------------------------------------------------- pages
const PAGE_SOUNDS = ["jobs", "store", "mall", "combat", "plane", "bank", "friends", "garage", "school", "jail", "court", "map"];
function show(name, announce = true) {
  page = name;
  document.querySelectorAll("main > section").forEach(s => { s.hidden = s.id !== "page-" + name; });
  document.querySelectorAll("#tabs button").forEach(b => {
    if (b.dataset.page === name) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  $("tabs").hidden = name === "welcome";
  if (exam && name !== "exam") exam = null;
  if (trip && name !== "drive" && !paused) {
    paused = true;
    Sfx.engineOff();
    $("i-pause").textContent = "Resume";
    if (announce) say("Driving paused while you look at another screen.");
  }
  if (name === "map") drawMap();
  if (name === "drive") resizeRoad();
  if (snd() && !(typeof tabArrivalSound === "function" && tabArrivalSound(name))) Sfx.click();
  if (snd() && PAGE_SOUNDS.includes(name)) {
    const sn = (name === "mall" && MALL_AREAS[(data.mall_area || 0) % MALL_AREAS.length] === "Food Court") ? "mall_food_court" : "page_" + name;
    Sfx.scene("room", sn, 0.34, true);
  } else if (snd() && !trip && (name === "pets" || name === "build")) {
    Sfx.scene("room", "page_" + name, name === "pets" ? 0.3 : 0.22, true);
  } else if (snd() && !trip && name === "classes") {
    Sfx.scene("room", "page_college", 0.2, true);
  } else if (name === "home" && announce) {
    roomSound(250);
  } else if (snd() && !trip && name !== "welcome") {
    Sfx.scene("room", PLACE_SOUNDS[data.city] || "outdoors", 0.26, true);
  } else {
    Sfx.hush("room");
  }
  const h = document.querySelector("#page-" + name + " h2");
  if (h && announce) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  window.scrollTo(0, 0);
}

function refreshAll() {
  $("money-line").textContent = money(data.money);
  refreshJobs(); refreshGarage(); refreshPlane(); refreshMap(); refreshStats(); updateHud();
  refreshHome(); refreshStore(); refreshMall(); refreshCombat(); refreshWork(); refreshBank(); refreshFriends(); refreshJail(); refreshSchool(); refreshLife(); refreshClasses();
  $("no-job").hidden = !!trip;
  $("controls").hidden = !trip || trip.outside;
  $("more-controls").hidden = !trip || trip.outside;
  $("walk-controls").hidden = !trip || !trip.outside;
  if (trip && trip.outside) {
    const v = roadsideCar();
    setText("w-steal", data.broken_in.includes(v.id) ? `Hotwire the ${v.name}` : `Break into the ${v.name}`);
  }
  $("trip-info").hidden = !trip;
  $("i-pause").textContent = paused ? "Resume" : "Pause";
}

// ---------------------------------------------------------------- jobs
function jobText(j) {
  const flags = [];
  if (j.fragile) flags.push("fragile");
  if (j.hazard) flags.push("hazardous, pays more");
  const f = flags.length ? ", " + flags.join(", ") : "";
  let need = "";
  if (j.cls > truckDef().cls) need = ` Needs a class ${j.cls} truck: ${TRUCKS[j.cls - 1].name}.`;
  return `${j.cargo} to ${j.to}, ${j.km} km, pays ${money(j.pay)}, time limit ${fmtTime(j.deadline)}${f}.${need}`;
}

function newJobs() { data.jobs = makeJobs(data.city, truckDef().cls); }

function refreshJobs() {
  $("jobs-title").textContent = `Job board in ${data.city}`;
  syncButtons($("job-list"), data.jobs.map((j, i) => [`${j.cargo}|${j.to}|${j.pay}`, "Accept: " + jobText(j), () => acceptJob(data.jobs.indexOf(j))]));
}

// Start and end a drive or a driving lesson.
function beginTrip(t) {
  trip = t;
  paused = false;
  keepAwake(true);
  show("drive", false);
  refreshAll();
  $("c-faster").focus();
}
function endTrip() {
  trip = null; paused = false;
  Sfx.engineOff(); keepAwake(false);
}

function acceptJob(i) {
  Sfx.unlock();
  if (trip) return say("You already have a delivery. Finish it or abandon it first.");
  if (!notHandcuffed() || !homeDoorOk()) return;
  const job = data.jobs[i];
  if (job.cls > truckDef().cls) {
    if (snd()) Sfx.error();
    return say(`Your truck is too small for ${job.cargo}. You need the ${TRUCKS[job.cls - 1].name} or bigger. Visit the Garage.`);
  }
  if (data.fuel < 5) return say("Your tank is nearly empty. Tap Buy fuel first.");
  const est = job.km * truckStats().lpk * (0.6 + 0.8 * job.weight) * 0.8;
  data.jobs.splice(i, 1);
  beginTrip(new Trip(job, truckStats(), data.settings, data.fuel));
  Sfx.hush("room");
  if (snd()) Sfx.play("seat_belt");
  if (snd()) Sfx.startEngine(soundKind());
  const extra = [];
  if (trip.rain) extra.push("It is raining, so braking takes longer.");
  if (trip.night) extra.push("It is night time.");
  if (est > data.fuel) extra.push("Warning: you may not have enough fuel. Stop at a fuel station on the way.");
  if (job.fragile) extra.push("This cargo is fragile. Avoid crashes and sudden stops.");
  say(`Job accepted: ${job.cargo} to ${job.to}, ${job.km} km. You are in the right lane. ` +
      `Speed limit 50. Tap Faster to set your speed. ${extra.join(" ")}`);
}

function paidNewJobs() {
  if (trip) return say("Finish your current delivery first.");
  if (data.money < 50) return say("You need $50 for a new job list.");
  data.money -= 50;
  newJobs(); save(); refreshAll();
  say(`New jobs posted. ${data.jobs.length} jobs available. First: ${jobText(data.jobs[0])}`);
}

function townRefuel() {
  if (trip) return say("You are on the road. Tap Fuel stop at a fuel station.");
  const need = tankSize() - data.fuel;
  if (need < 1) return say("Your tank is already full.");
  const litres = Math.min(need, data.money / FUEL_PRICE);
  if (litres < 1) return say("You cannot afford any fuel.");
  const cost = litres * FUEL_PRICE;
  data.money -= cost; data.fuel += litres;
  if (snd()) Sfx.glug();
  save(); refreshAll();
  say(`Bought ${Math.round(litres)} litres for ${money(cost)}. Tank ${Math.round(data.fuel)} of ${tankSize()} litres.`);
}

function abandon() {
  if (!trip) return say("You have no delivery to abandon.");
  if (trip.job.school) {
    const title = trip.job.cargo;
    endTrip(); save(); refreshAll();
    return say(`Ended ${title}. Back at the driving school.`);
  }
  if (!confirm("Give up this delivery? You pay a fee of 20 percent of the job.")) return;
  const fee = Math.floor(trip.job.pay * 0.2);
  data.money -= fee;
  data.fuel = trip.fuel;
  endTrip();
  newJobs(); save(); refreshAll();
  say(`Job abandoned. You paid a ${money(fee)} fee and drove back to ${data.city}.`);
}

// ---------------------------------------------------------------- garage
function refreshGarage() {
  const t = truckDef(), st = truckStats(), u = upgrades();
  $("garage-title").textContent = "Garage";
  $("garage-info").textContent =
    `You have ${money(data.money)}. Your truck: ${t.name}, class ${t.cls}. ${t.about} ` +
    `Top speed ${st.top} km/h, fuel tank ${tankSize()} litres, uses ${st.lpk.toFixed(2)} litres per km. ` +
    `Damage ${Math.round(data.damage)} percent. Upgrades: engine ${u.engine}, tank ${u.tank}, eco ${u.eco} (of ${MAX_UPGRADE} each).`;
  syncButtons($("upgrades"), Object.keys(UPGRADES).map(key => {
    const [title, desc, base] = UPGRADES[key], lvl = u[key];
    return [key, lvl >= MAX_UPGRADE ? `${title}: at top level` : `${title} level ${lvl + 1}: ${money(base * (lvl + 1))}`, () => buyUpgrade(key), desc];
  }));
  syncButtons($("dealer"), TRUCKS.map((tr, i) => {
    let label = `Buy ${tr.name} for ${money(tr.price)}`;
    if (i === data.truck && !data.stolen_vehicle) label = `${tr.name}, driving now`;
    else if (data.owned.includes(i)) label = `Drive the ${tr.name}`;
    return ["t" + i, label, () => buyTruck(i), `Class ${tr.cls}, top speed ${tr.top}, tank ${tr.tank} litres. ${tr.about}`];
  }));
}

function garageBusy() {
  if (trip) { say("Finish the delivery before going to the garage."); return true; }
  return false;
}

function repair() {
  if (garageBusy()) return;
  const d = data.damage;
  if (d < 0.5) return say("Your truck has no damage.");
  const cost = d * REPAIR_PRICE;
  if (cost > data.money) return say(`Repairs cost ${money(cost)}. You do not have enough money.`);
  data.money -= cost; data.damage = 0;
  if (snd()) Sfx.chime();
  save(); refreshAll();
  say(`Truck repaired for ${money(cost)}. Good as new!`);
}

function buyUpgrade(key) {
  if (garageBusy()) return;
  if (data.stolen_vehicle) return say("The garage will not upgrade a stolen vehicle. Drive one of your own first.");
  const u = upgrades();
  const [title, , base] = UPGRADES[key];
  if (u[key] >= MAX_UPGRADE) return say(`${title} is already at the top level.`);
  const cost = base * (u[key] + 1);
  if (cost > data.money) { if (snd()) Sfx.error(); return say(`${title} costs ${money(cost)}. You have ${money(data.money)}.`); }
  data.money -= cost; u[key] += 1;
  if (snd()) Sfx.cash();
  save(); refreshAll();
  say(`Installed ${title} level ${u[key]}. You have ${money(data.money)} left.`);
}

function buyTruck(i) {
  if (garageBusy()) return;
  if (!notHandcuffed()) return;
  const tr = TRUCKS[i];
  if (i === data.truck && !data.stolen_vehicle) return say(`You are already driving the ${tr.name}.`);
  let msg = "";
  if (!data.owned.includes(i)) {
    if (tr.price > data.money) {
      if (snd()) Sfx.error();
      return say(`The ${tr.name} costs ${money(tr.price)}. You have ${money(data.money)}. Keep delivering!`);
    }
    data.money -= tr.price;
    data.owned.push(i);
    if (snd()) Sfx.cash();
    msg = `You bought the ${tr.name}! `;
  }
  data.truck = i;
  data.stolen_vehicle = null;
  data.fuel = msg ? tankSize() : Math.min(data.fuel, tankSize());
  newJobs(); save(); refreshAll();
  say(msg + `You are now driving the ${tr.name}. The job board has new jobs for it.`);
}

// ---------------------------------------------------------------- map, stats
function refreshMap() {
  const ul = $("map-list");
  ul.innerHTML = "";
  const li0 = document.createElement("li");
  li0.textContent = `You are in ${data.city}.`;
  ul.append(li0);
  Object.keys(CITIES).filter(c => c !== data.city)
    .sort((a, b) => cityDistance(data.city, a) - cityDistance(data.city, b))
    .forEach(c => {
      const li = document.createElement("li");
      li.textContent = `${c}: ${cityDistance(data.city, c)} km`;
      ul.append(li);
    });
  if (page === "map") drawMap();
}

function drawMap() {
  const cv = $("map");
  const dpr = window.devicePixelRatio || 1;
  const W = cv.clientWidth || 320, H = cv.clientHeight || 260;
  cv.width = W * dpr; cv.height = H * dpr;
  const cr = cv.getContext("2d");
  cr.setTransform(dpr, 0, 0, dpr, 0, 0);
  const xs = Object.values(CITIES).map(p => p[0]), ys = Object.values(CITIES).map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pt = c => [20 + (CITIES[c][0] - minX) / (maxX - minX) * (W - 120),
                   20 + (maxY - CITIES[c][1]) / (maxY - minY) * (H - 40)];
  const contrast = data.settings.contrast;
  cr.fillStyle = contrast ? "#000" : "#d9ebcc";
  cr.fillRect(0, 0, W, H);
  cr.strokeStyle = "rgba(100,100,100,0.5)"; cr.lineWidth = 1.5;
  for (const c in CITIES) {
    if (c === data.city) continue;
    cr.beginPath(); cr.moveTo(...pt(data.city)); cr.lineTo(...pt(c)); cr.stroke();
  }
  cr.font = "bold 12px sans-serif";
  for (const c in CITIES) {
    const [x, y] = pt(c);
    cr.fillStyle = c === data.city ? "#d11" : (contrast ? "#ff0" : "#1a3380");
    cr.beginPath(); cr.arc(x, y, c === data.city ? 7 : 5, 0, Math.PI * 2); cr.fill();
    cr.fillStyle = contrast ? "#fff" : "#000";
    cr.fillText(c, x + 8, y + 4);
  }
}

function refreshStats() {
  const s = data.stats, p = data.plane || {}, c = data.combat || {};
  const rank = ["Rookie", "Driver", "Road Pro", "Highway Legend", "Trucking Tycoon"][Math.min(4, Math.floor(s.deliveries / 8))];
  const champ = c.champion ? " Open World Champion." : "";
  $("stats-text").textContent =
    `Driver ${data.driver}, rank ${rank}. Money ${money(data.money)}. Deliveries ${s.deliveries}, on time ${s.on_time}. ` +
    `Distance driven ${s.km.toFixed(1)} km. Plane flights ${p.flights || 0} (${(p.air_km || 0).toFixed(1)} km). ` +
    `Combat level ${c.level || 1} (${c.wins || 0} wins, ${c.losses || 0} losses, HP ${c.hp || 100}/${c.max_hp || 100}).${champ} ` +
    `Total earned ${money(s.earned)}. Speeding fines ${money(s.fines)}. ` +
    `Crashes ${s.crashes}. ${infoLaw()} Arrests ${data.law.arrests}. Vehicles owned: ${data.owned.map(i => TRUCKS[i].name).join(", ")}. ` +
    `Archery classes passed ${data.archery.passed}, best end ${data.archery.best}. ` +
    `College credits ${data.college.credits}, degrees: ${data.college.degrees.join(", ") || "none yet"}.`;
}

// ---------------------------------------------------------------- settings
const CHECKS = [
  ["speech", "Built-in voice", "Speak messages with the phone voice. Best for driving."],
  ["talkback", "Send messages to TalkBack", "When TalkBack is on, it reads game messages too."],
  ["sounds", "Sound effects: on or off", "Every sound effect, background sound and traffic beep"],
  ["engine", "Engine sound", ""],
  ["vibrate", "Vibration", "Buzz for crashes, close traffic and warnings"],
  ["autobrake", "Auto brake assist", "The truck slows down for traffic ahead by itself"],
  ["chatty", "Speak road signs and stops", ""],
  ["large", "Large text", ""],
  ["contrast", "High contrast", "Yellow on black"],
  ["greetings", "Greetings when you walk into a screen", "A short, funny welcome a moment after you open a screen"],
  ["everyday", "Everyday neighborhood sounds", "Church bells, kids at the playground, dogs, traffic and more, now and then when you are not driving"],
];

function buildSettings() {
  const box = $("settings-checks");
  box.innerHTML = "";
  for (const [key, label, desc] of CHECKS) {
    const lab = document.createElement("label");
    lab.className = "check";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!data.settings[key];
    if (desc) cb.setAttribute("aria-description", desc);
    cb.addEventListener("change", () => setSetting(key, cb.checked));
    lab.append(cb, document.createTextNode(" " + label));
    box.append(lab);
  }
  $("set-rate").value = String(data.settings.rate);
  if (!$("set-rate").value) $("set-rate").value = "1";
  $("set-traffic").value = String(data.settings.traffic);
}

function setSetting(key, value) {
  data.settings[key] = value;
  applyLook();
  Sfx.setEnabled(data.settings.sounds);
  Sfx.setVibrate(data.settings.vibrate);
  if (key === "engine" && !value) Sfx.engineOff();
  if (key === "sounds" && value && !trip) show(page, false);
  if (key === "speech" && !value) stopSpeech();
  save();
}

function applyLook() {
  document.documentElement.classList.toggle("large", !!data.settings.large);
  document.body.classList.toggle("contrast", !!data.settings.contrast);
}

// ---------------------------------------------------------------- driving controls
function changeSpeed(step) {
  if (!atWheel()) return;
  const top = trip.topSpeed();
  const nv = Math.max(0, Math.min(top, Math.round((trip.target + step) / 5) * 5));
  if (nv === trip.target && step > 0) return say(`Top speed ${top}.`);
  trip.target = nv;
  const lim = trip.limitAt(trip.pos);
  const warn = nv > lim + 2 ? ` Over the limit of ${lim}!` : "";
  say(nv ? `${nv}.${warn}` : "Stopping.");
  if (snd()) Sfx.speedClick(nv);
}

function brake() {
  if (!atWheel()) return;
  trip.target = 0;
  if (snd()) { Sfx.airBrake(); if (trip.speed > 60) Sfx.play("skid", 0, 0.55); }
  if (trip.speed > 60 && trip.job.fragile) {
    trip.damageCargo = Math.min(100, trip.damageCargo + 4);
    say("Hard braking! The fragile cargo shifted.");
  } else say("Braking to a stop.");
}

function laneChange(d) {
  if (!atWheel()) return;
  const [ok, msg] = trip.changeLane(d);
  if (snd()) { if (ok) Sfx.indicator(d); else Sfx.rumble(d); }
  say(msg);
}

function horn() {
  if (!atWheel()) return;
  if (snd()) Sfx.horn(soundKind());
  if (trip.hornCool > 0) return;
  trip.hornCool = 3;
  const [gap, c] = trip.gapAhead();
  if (c && gap < 60) {
    for (const nl of [c.lane - 1, c.lane + 1]) {
      if (nl < 0 || nl >= LANES || nl === trip.lane || trip.laneClosed(nl, c.pos)) continue;
      if (trip.cars.some(o => o !== c && o.lane === nl && Math.abs(o.pos - c.pos) < 25)) continue;
      c.lane = nl;
      if (snd()) Sfx.indicator(nl < trip.lane ? -1 : 1);
      say(`Honk! The ${c.kind} moved over.`, false);
      return;
    }
  }
}

function refuel() {
  if (!atWheel()) return;
  const [ok, msg] = trip.canRefuel();
  if (!ok) { if (snd()) Sfx.error(); return say(msg); }
  const need = trip.stats.tank - trip.fuel;
  const litres = Math.min(need, Math.max(0, data.money) / FUEL_PRICE);
  if (litres < 1) return say(need < 1 ? "Your tank is full." : "You cannot afford fuel.");
  const cost = litres * FUEL_PRICE;
  data.money -= cost;
  trip.fuel += litres; trip.fuelCost += cost;
  trip.refuelling = 4; trip.target = 0; trip.speed = 0;
  if (snd()) { Sfx.airBrake(); Sfx.glug(); }
  say(`Pulling in. Filling ${Math.round(litres)} litres for ${money(cost)}. Please wait.`);
}

function driving() {
  if (!trip) { say("No job yet. Open the job board."); return false; }
  if (paused) { say("Paused. Tap Resume to drive."); return false; }
  return true;
}

function atWheel() {
  if (!driving()) return false;
  if (trip.outside) { say("You are outside the vehicle. Get back in first."); return false; }
  return true;
}

function togglePause() {
  if (!trip) return say("Nothing to pause.");
  if (exam) return;
  paused = !paused;
  if (paused) { Sfx.engineOff(); if (snd()) Sfx.pause(); say("Paused. Tap Resume to carry on."); }
  else { show("drive", false); say("Driving again."); }
  $("i-pause").textContent = paused ? "Resume" : "Pause";
}

// ---------------------------------------------------------------- spoken info
function infoSpeed() {
  return `Speed ${Math.round(trip.speed)}, target ${Math.round(trip.target)}, limit ${trip.limitAt(trip.pos)}, ${trip.zoneLabel(trip.pos)}. You are in the ${SIDE_NAMES[trip.lane]}.`;
}
function infoFuel() {
  const km = trip.fuel / (trip.stats.lpk * (0.6 + 0.8 * trip.weight) * 0.85);
  const st = trip.stations.filter(s => s > trip.pos).map(s => s - trip.pos);
  const extra = st.length ? ` Next fuel station in ${roundDist(st[0])}.` : " No more fuel stations.";
  return `Fuel ${Math.round(trip.fuel)} litres, about ${km.toFixed(1)} km of driving.${extra}`;
}
function infoLeft() { return `${roundDist(Math.max(0, trip.length - trip.pos))} to the depot in ${trip.job.to}.`; }
function infoTraffic() {
  const parts = [`You are in the ${SIDE_NAMES[trip.lane]}.`];
  const [gap, c] = trip.gapAhead();
  parts.push(c && gap < 250 ? `A ${c.kind} ahead in ${Math.round(gap)} metres going ${Math.round(c.speed)}.` : "Your lane is clear ahead.");
  for (const [side, lane] of [["left", trip.lane - 1], ["right", trip.lane + 1]]) {
    if (lane < 0 || lane >= LANES) continue;
    if (trip.laneClosed(lane, trip.pos + 30)) { parts.push(`The ${side} lane is closed.`); continue; }
    const b = trip.beside(lane);
    if (b) { parts.push(`A ${b.kind} is beside you on the ${side}.`); continue; }
    const a = trip.carAhead(lane, trip.pos);
    if (a && a.pos - trip.pos < 120) parts.push(`${side[0].toUpperCase() + side.slice(1)} lane: ${a.kind} ${Math.round(a.pos - trip.pos)} metres ahead.`);
    else parts.push(`${side[0].toUpperCase() + side.slice(1)} lane is clear.`);
  }
  return parts.join(" ");
}
function infoTime() {
  const rem = trip.job.deadline - trip.elapsed;
  return rem >= 0 ? `${fmtTime(rem)} left to deliver on time.` : `You are ${fmtTime(-rem)} late. Pay drops the later you are.`;
}
function infoNext() {
  const nxt = trip.upcoming().filter(u => u[0] > 0).slice(0, 2);
  if (!nxt.length) return "Nothing ahead.";
  return nxt.map(([d, , text]) => `${text} in ${roundDist(d)}.`).join(" Then ");
}
function infoMoney() {
  return `Truck damage ${Math.round(trip.damageTruck + data.damage)} percent, cargo damage ${Math.round(trip.damageCargo)} percent. ` +
         `Fines this trip ${money(trip.fines)}. Job pays ${money(trip.job.pay)}. You have ${money(data.money)}.`;
}
function info(fn) { if (!trip) return say("No job yet."); say(fn()); }

// ---------------------------------------------------------------- game loop
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (trip && !paused) {
    const events = [];
    trip.update(dt, events);
    handleEvents(events);
    if (trip) {
      const s = data.settings;
      Sfx.engine(trip.speed, trip.throttle, s.engine && s.sounds && !trip.outside, soundKind());
      if (s.sounds) { trafficSounds(dt); weatherSounds(dt); zoneSounds(); }
      hudTimer += dt;
      if (hudTimer > 0.25) { hudTimer = 0; updateHud(); }
    }
  }
  lifeTick(dt);
  if (page === "drive") drawRoad();
  requestAnimationFrame(frame);
}

// Constant looping natural scapes (city, farm, highway region, or roadside outdoors) & weather.
let rainTimer = 0, thunderTimer = 15, lastZone = "";
function zoneSounds() {
  const z = trip.zoneLabel(trip.pos);
  lastZone = z;
  if (trip.outside && !trip.rain) {
    Sfx.scene("zone", "outdoors", 0.38, true);
  } else if (!trip.outside) {
    if (z === "town") Sfx.scene("zone", "place_city", 0.22, true);
    else if (z === "village") Sfx.scene("zone", "place_farm", 0.22, true);
    else Sfx.scene("zone", PLACE_SOUNDS[data.city] || "outdoors", 0.18, true);
  } else {
    Sfx.hush("zone");
  }
}
function weatherSounds(dt) {
  if (!trip.rain) { Sfx.hush("weather"); rainTimer = 0; return; }
  Sfx.scene("weather", "rain", trip.outside ? 0.42 : 0.22, true);
  thunderTimer -= dt;
  if (thunderTimer <= 0) { Sfx.play("thunder", Math.random() * 1.4 - 0.7, 0.4); thunderTimer = 30 + Math.random() * 40; }
}

function trafficSounds(dt) {
  if (trip.outside) return;
  beepTimer -= dt; sideTimer -= dt;
  const [gap, c] = trip.gapAhead();
  if (c && gap < 90 && (trip.speed - c.speed > -3 || gap < 30) && beepTimer <= 0) {
    Sfx.beep(gap);
    beepTimer = Math.max(0.09, Math.min(0.9, gap / 90));
  }
  if (sideTimer <= 0) {
    sideTimer = 0.8;
    for (const d of [-1, 1]) {
      const b = trip.beside(trip.lane + d);
      if (b) { Sfx.sideKnock(d, b.kind); break; }
    }
  }
}

function handleEvents(events) {
  const s = data.settings;
  for (const [kind, text, pan] of events) {
    if (kind === "crash") { if (s.sounds) Sfx.crash(); say(text); }
    else if (kind === "gear") { if (s.sounds && s.engine) Sfx.gear(); }
    else if (kind === "lowfuel") { if (s.sounds) Sfx.warning(); say(text); }
    else if (kind === "fine") { 
      if (s.sounds) Sfx.flash();
      say(text);
      if (!trip.job.school && trip.speed > trip.limitAt(trip.pos) + 25 && raiseHeat("excessive speeding", "Reckless Speeding", 300, 20)) return;
    }
    else if (kind === "passed" || kind === "pass_reckless") {
      data.law.passed += 1;
      if (s.sounds) Sfx.play("pass_whoosh", pan);
      say(text, kind === "pass_reckless");
      if (kind === "pass_reckless" && !trip.job.school && raiseHeat("reckless passing", "Reckless Passing", 250, 15)) return;
    }
    else if (kind === "light_warn") { if (s.sounds) Sfx.warning(); say(text); }
    else if (kind === "light_green") { if (s.sounds) Sfx.chime(); say(text, false); }
    else if (kind === "light_fine") {
      if (s.sounds) Sfx.flash();
      say(text);
      if (!trip.job.school && raiseHeat("running a red light", "Red Light Violation", 200, 15)) return;
    }
    else if (kind === "camera_ok") { if (s.chatty) say(text, false); }
    else if (kind === "ahead" || kind === "limit" || kind === "fuelhere") {
      if (s.chatty || kind !== "ahead") { if (s.sounds) Sfx.ding(); say(text, kind !== "ahead"); }
    }
    else if (kind === "missed") say(text);
    else if (kind === "refuelled") { if (s.sounds) Sfx.chime(); say(`Tank full: ${Math.round(trip.fuel)} litres. Back on the road. Tap Faster to set your speed.`); }
    else if (kind === "empty") outOfFuel();
    else if (kind === "arrived") { finishTrip(); return; }
  }
}

function outOfFuel() {
  const litres = Math.min(trip.stats.tank * 0.25, trip.stats.tank - trip.fuel);
  const cost = 300 + litres * FUEL_PRICE;
  data.money -= cost;
  trip.fuel += litres; trip.fuelCost += cost; trip.elapsed += 90; trip.towed = false;
  if (snd()) Sfx.warning();
  say(`Out of fuel! Roadside help brought ${Math.round(litres)} litres for ${money(cost)} and you lost 90 seconds. Set your speed again.`);
}

function finishTrip() {
  const t = trip, job = t.job;
  if (job.school) return finishLesson(t);
  let pay = job.pay;
  const lines = [`Delivered ${job.cargo} to ${job.to}!`];
  const late = t.elapsed - job.deadline;
  let bonus = 0;
  if (late <= 0) {
    bonus = Math.floor(pay * 0.2);
    lines.push(`On time bonus ${money(bonus)}.`);
    data.stats.on_time += 1;
  } else {
    const cut = Math.min(0.5, late / 10 * 0.02);
    lines.push(`${fmtTime(late)} late, pay cut ${Math.round(cut * 100)} percent.`);
    pay = Math.floor(pay * (1 - cut));
  }
  const cargoCut = Math.floor(pay * t.damageCargo / 100);
  if (cargoCut) lines.push(`Cargo damage costs ${money(cargoCut)}.`);
  if (t.fines) lines.push(`Fines ${money(t.fines)}.`);
  const total = pay + bonus - cargoCut - t.fines;
  lines.push(`You earned ${money(total)}.`);
  data.money += total;
  data.city = job.to;
  data.fuel = t.fuel;
  data.damage = Math.min(100, data.damage + t.damageTruck);
  const st = data.stats;
  st.deliveries += 1; st.km += job.km; st.earned += Math.max(0, total); st.fines += t.fines; st.crashes += t.crashes;
  if (data.damage > 40) lines.push(`Your truck is ${Math.round(data.damage)} percent damaged. Visit the Garage.`);
  const nxt = TRUCKS.filter((tr, i) => !data.owned.includes(i));
  if (nxt.length && data.money >= nxt[0].price) lines.push(`You can afford the ${nxt[0].name} at the Garage!`);
  lines.push(`You now have ${money(data.money)}. Open the job board for new jobs.`);
  endTrip();
  sfx("air_brake"); sfx("fanfare", 800); sfx("cash", 1800);
  roomSound(3000);
  newJobs(); save(); refreshAll();
  say(lines.join(" "));
  const b = document.querySelector("#no-job button");
  if (b) b.focus();
}

// ---------------------------------------------------------------- HUD and drawing
function updateHud() {
  const set = (id, t) => { $(id).textContent = t; };
  $("money-line").textContent = money(data.money);
  if (!trip) {
    ["hud-speed", "hud-limit", "hud-left", "hud-time", "hud-damage"].forEach(id => set(id, ""));
    set("hud-fuel", `Fuel ${Math.round(data.fuel)} of ${tankSize()} L`);
    return;
  }
  set("hud-speed", `Speed ${Math.round(trip.speed)} (target ${Math.round(trip.target)})`);
  set("hud-limit", `Limit ${trip.limitAt(trip.pos)}`);
  set("hud-fuel", `Fuel ${Math.round(trip.fuel)} L`);
  set("hud-left", `Depot ${(Math.max(0, trip.length - trip.pos) / 1000).toFixed(2)} km`);
  const rem = trip.job.deadline - trip.elapsed;
  set("hud-time", (rem >= 0 ? "Time " : "Late ") + fmtTime(Math.abs(rem)));
  set("hud-damage", `Cargo damage ${Math.round(trip.damageCargo)}%`);
}

let roadW = 0, roadH = 0;
function resizeRoad() {
  const cv = $("road");
  const dpr = window.devicePixelRatio || 1;
  roadW = cv.clientWidth; roadH = cv.clientHeight;
  cv.width = Math.max(1, roadW * dpr); cv.height = Math.max(1, roadH * dpr);
  cv.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
}

const rainDrops = Array.from({ length: 90 }, () => [Math.random(), Math.random()]);

function roundRect(cr, x, y, w, h, r) {
  cr.beginPath();
  cr.moveTo(x + r, y); cr.arcTo(x + w, y, x + w, y + h, r); cr.arcTo(x + w, y + h, x, y + h, r);
  cr.arcTo(x, y + h, x, y, r); cr.arcTo(x, y, x + w, y, r); cr.closePath();
}

function sign(cr, x, y, lim, r = 16) {
  cr.fillStyle = "#fff"; cr.beginPath(); cr.arc(x, y, r, 0, Math.PI * 2); cr.fill();
  cr.strokeStyle = "#d10d0d"; cr.lineWidth = r / 4; cr.beginPath(); cr.arc(x, y, r - r / 8, 0, Math.PI * 2); cr.stroke();
  cr.fillStyle = "#000"; cr.font = `bold ${Math.round(r * 0.85)}px sans-serif`;
  cr.textAlign = "center"; cr.textBaseline = "middle"; cr.fillText(String(lim), x, y + 1);
  cr.textAlign = "start"; cr.textBaseline = "alphabetic";
}

function text(cr, s, x, y, size, colour) {
  cr.font = `bold ${size}px sans-serif`; cr.fillStyle = colour; cr.fillText(s, x, y);
}

function drawRoad() {
  const cv = $("road");
  if (!cv.clientWidth) return;
  if (cv.clientWidth !== roadW || cv.clientHeight !== roadH) resizeRoad();
  const cr = cv.getContext("2d");
  const w = roadW, h = roadH;
  const t = trip;
  const night = t ? t.night : false;
  const contrast = data.settings.contrast;
  cr.fillStyle = contrast ? "#000" : night ? "#0d260d" : "#5aa64d";
  cr.fillRect(0, 0, w, h);
  if (!t) {
    text(cr, "Pick a job to start driving", 12, h / 2, 18, contrast || night ? "#fff" : "#123");
    return;
  }
  const k = Math.max(2.2, h / 120);
  const laneW = Math.min(80, (w - 110) / LANES);
  const roadWd = laneW * LANES;
  const rx = (w - roadWd) / 2;
  const truckY = h * 0.68;
  const yOf = pos => truckY - (pos - t.pos) * k;
  const topPos = t.pos + truckY / k, bottomPos = t.pos - (h - truckY) / k;

  cr.fillStyle = contrast ? "#333" : "#202024";
  cr.fillRect(rx - 6, 0, roadWd + 12, h);
  cr.strokeStyle = "#fff"; cr.lineWidth = 3;
  cr.beginPath(); cr.moveTo(rx, 0); cr.lineTo(rx, h); cr.moveTo(rx + roadWd, 0); cr.lineTo(rx + roadWd, h); cr.stroke();
  cr.lineWidth = 2.5;
  const off = (t.pos * k) % 36;
  cr.beginPath();
  for (let i = 1; i < LANES; i++) {
    const x = rx + i * laneW;
    for (let y = -36 + off; y < h; y += 36) { cr.moveTo(x, y); cr.lineTo(x, y + 18); }
  }
  cr.stroke();

  for (const [s, e] of t.roadworks) {
    if (e < bottomPos || s > topPos) continue;
    cr.fillStyle = "rgba(230,115,0,0.25)";
    cr.fillRect(rx, yOf(e), laneW, yOf(s) - yOf(e));
    cr.fillStyle = "#ff8000";
    for (let p = Math.max(s, bottomPos - 10); p < Math.min(e, topPos + 10); p += 12) {
      const y = yOf(p), cx = rx + laneW * 0.75;
      cr.beginPath(); cr.moveTo(cx, y - 8); cr.lineTo(cx - 6, y + 5); cr.lineTo(cx + 6, y + 5); cr.closePath(); cr.fill();
    }
  }
  for (const st of t.stations) {
    if (bottomPos - 60 < st && st < topPos + 60) {
      const y = yOf(st);
      cr.fillStyle = "#1a66d9"; cr.fillRect(rx + roadWd + 8, y - 40, 44, 54);
      text(cr, "FUEL", rx + roadWd + 10, y - 8, 12, "#fff");
    }
  }
  for (const cp of t.cameras) {
    if (bottomPos < cp && cp < topPos) {
      const y = yOf(cp);
      cr.fillStyle = "#f2cc1a"; cr.fillRect(rx - 34, y - 14, 22, 18);
      cr.fillStyle = "#000"; cr.beginPath(); cr.arc(rx - 23, y - 5, 5, 0, Math.PI * 2); cr.fill();
    }
  }
  for (const lt of t.lights) {
    if (bottomPos < lt.pos && lt.pos < topPos) {
      const y = yOf(lt.pos);
      cr.fillStyle = "#fff"; cr.fillRect(rx, y, roadWd, 4);
      cr.fillStyle = "#111"; cr.fillRect(rx + roadWd + 8, y - 26, 20, 26);
      cr.fillStyle = { red: "#f22", yellow: "#fd0", green: "#2e4" }[lt.state];
      cr.beginPath(); cr.arc(rx + roadWd + 18, y - 13, 8, 0, Math.PI * 2); cr.fill();
    }
  }
  for (const [s, , lim] of t.zones) if (s > 0 && bottomPos < s && s < topPos) sign(cr, rx - 26, yOf(s), lim);
  for (const [s] of t.roadworks) if (bottomPos < s && s < topPos) sign(cr, rx - 26, yOf(s), 60);
  if (t.length - 200 < topPos) {
    const y = yOf(t.length);
    cr.fillStyle = "rgba(255,255,0,0.3)";
    cr.fillRect(rx, yOf(t.length + 25), roadWd, 175 * k);
    cr.fillStyle = "#8c4d26"; cr.fillRect(rx + roadWd + 8, y - 80, 60, 70);
    text(cr, "DEPOT", rx + roadWd + 10, y - 40, 13, "#fff");
    text(cr, "STOP HERE", rx + 6, y + 24, 14, "#ff0");
  }
  for (const c of t.cars) {
    const y = yOf(c.pos);
    if (y < -60 || y > h + 60) continue;
    const x = rx + c.lane * laneW + laneW * 0.2, cw = laneW * 0.6, cl = c.length * k;
    cr.fillStyle = c.colour; roundRect(cr, x, y, cw, cl, 4); cr.fill();
    cr.fillStyle = "#263347"; cr.fillRect(x + 3, y + cl - 10, cw - 6, 5);
    cr.fillStyle = night ? "#ff1a1a" : "#990d0d";
    cr.fillRect(x + 2, y + cl - 3, 5, 3); cr.fillRect(x + cw - 7, y + cl - 3, 5, 3);
  }
  const tx = rx + t.laneAnim * laneW + laneW * 0.14, tw = laneW * 0.72;
  cr.fillStyle = truckDef().colour; roundRect(cr, tx, truckY, tw, 5 * k, 5); cr.fill();
  cr.fillStyle = "#99d9ff"; cr.fillRect(tx + 4, truckY + 3, tw - 8, 6);
  cr.fillStyle = "#ebebeb"; roundRect(cr, tx - 2, truckY + 5 * k + 3, tw + 4, 11 * k, 3); cr.fill();
  text(cr, t.job.cargo.slice(0, 10), tx + 2, truckY + 5 * k + 18, 10, "#111");
  if (night) {
    cr.fillStyle = "rgba(255,255,180,0.18)";
    cr.beginPath(); cr.moveTo(tx + 4, truckY); cr.lineTo(tx - 16, truckY - 130);
    cr.lineTo(tx + tw + 16, truckY - 130); cr.lineTo(tx + tw - 4, truckY); cr.fill();
  }
  if (t.rain) {
    cr.strokeStyle = "rgba(180,205,255,0.5)"; cr.lineWidth = 1.2;
    const tm = performance.now() / 1000;
    cr.beginPath();
    for (const [a, b] of rainDrops) {
      const x = (a * w + tm * 40) % w, y = (b * h + tm * 600) % h;
      cr.moveTo(x, y); cr.lineTo(x - 3, y + 12);
    }
    cr.stroke();
  }
  // HUD
  const lim = t.limitAt(t.pos);
  cr.fillStyle = "rgba(0,0,0,0.6)"; roundRect(cr, 6, 6, 112, 64, 8); cr.fill();
  text(cr, String(Math.round(t.speed)), 12, 44, 32, t.speed > lim + 2 ? "#ff4d4d" : "#fff");
  text(cr, "km/h", 70, 42, 12, "#fff");
  text(cr, `Target ${Math.round(t.target)}`, 12, 62, 12, "#cde");
  sign(cr, w - 26, 30, lim, 18);
  const frac = t.fuel / Math.max(1, t.stats.tank);
  cr.fillStyle = "rgba(0,0,0,0.6)"; cr.fillRect(w - 26, h - 110, 18, 96);
  cr.fillStyle = frac < 0.2 ? "#e63319" : "#33cc4d"; cr.fillRect(w - 23, h - 17 - 90 * frac, 12, 90 * frac);
  text(cr, "FUEL", w - 34, h - 114, 10, "#fff");
  cr.fillStyle = "rgba(0,0,0,0.6)"; cr.fillRect(6, h - 18, w - 44, 12);
  cr.fillStyle = "#ffcc1a"; cr.fillRect(8, h - 16, (w - 48) * Math.min(1, t.pos / t.length), 8);
  if (t.autobraking) text(cr, "AUTO BRAKE", w / 2 - 44, 22, 15, "#ff6633");
  if (t.refuelling > 0) text(cr, "REFUELLING", w / 2 - 50, h / 2, 18, "#fff");
  if (paused) {
    cr.fillStyle = "rgba(0,0,0,0.55)"; cr.fillRect(0, 0, w, h);
    text(cr, "PAUSED", w / 2 - 44, h / 2, 24, "#fff");
  }
}

// ---------------------------------------------------------------- input
function setupInput() {
  document.querySelectorAll("#tabs button").forEach(b => b.addEventListener("click", () => show(b.dataset.page)));
  document.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => show(b.dataset.goto)));
  const on = (id, fn) => $(id).addEventListener("click", () => { Sfx.unlock(); fn(); });
  on("c-left", () => laneChange(-1));
  on("c-right", () => laneChange(1));
  on("c-faster", () => changeSpeed(5));
  on("c-slower", () => changeSpeed(-5));
  on("c-brake", brake);
  on("c-horn", horn);
  on("c-fuel", refuel);
  on("c-ahead", () => info(infoNext));
  on("c-traffic", () => info(infoTraffic));
  on("i-speed", () => info(infoSpeed));
  on("i-fuel", () => info(infoFuel));
  on("i-left", () => info(infoLeft));
  on("i-time", () => info(infoTime));
  on("i-money", () => info(infoMoney));
  on("i-pause", togglePause);
  on("i-abandon", abandon);
  on("c-fast20", () => changeSpeed(20));
  on("c-slow20", () => changeSpeed(-20));
  on("c-pass", tryPass);
  on("c-out", toggleCab);
  on("i-law", () => say(infoLaw()));
  on("i-dest", () => info(() => `${trip.job.school ? "Lesson: " : ""}${trip.job.cargo} to ${trip.job.to}, ${trip.job.km} km. Pays ${money(trip.job.pay)}.`));
  on("w-forward", () => walkAround(0, -1));
  on("w-back", () => walkAround(0, 1));
  on("w-left", () => walkAround(-1, 0));
  on("w-right", () => walkAround(1, 0));
  on("w-in", toggleCab);
  on("w-steal", () => { if (driving()) { const v = roadsideCar(); if (data.broken_in.includes(v.id)) hotwire(v); else breakIn(v); } });
  on("w-smoke", doSmoke);
  on("w-drink", doDrink);
  on("repair", repair);
  on("read-stats", () => say($("stats-text").textContent));
  $("set-rate").addEventListener("change", e => { setSetting("rate", parseFloat(e.target.value)); say("Voice speed changed."); });
  $("set-traffic").addEventListener("change", e => setSetting("traffic", parseInt(e.target.value, 10)));
  $("reset").addEventListener("click", () => {
    if (!confirm("Erase all progress and start a new game?")) return;
    const settings = data.settings;
    trip = null; paused = false; Sfx.engineOff(); keepAwake(false);
    exam = null;
    data = newSave(); data.settings = settings;
    newJobs(); save(); refreshAll(); buildSettings();
    show("welcome");
  });
  $("start-game").addEventListener("click", () => {
    Sfx.unlock();
    data.driver = $("driver-name").value.trim() || "Driver";
    let gift = grantMoney(data);
    gift += lifeChecks();
    save(); refreshAll();
    show("home", false);
    say(`Hi ${data.driver}! ${gift}This is the Home screen. Rent your apartment here, get hired on the Jobs screen, then open a bank account. Or go to Jobs and start driving. The Help screen explains everything.`);
  });

  // Swipes on the road for sighted players.
  let sx = 0, sy = 0, st = 0;
  const road = $("road").parentElement;
  road.addEventListener("touchstart", e => { const p = e.changedTouches[0]; sx = p.clientX; sy = p.clientY; st = Date.now(); }, { passive: true });
  road.addEventListener("touchend", e => {
    const p = e.changedTouches[0], dx = p.clientX - sx, dy = p.clientY - sy;
    if (Date.now() - st > 800) return;
    Sfx.unlock();
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) laneChange(dx < 0 ? -1 : 1);
    else if (Math.abs(dy) > 40) changeSpeed(dy < 0 ? 10 : -10);
  });

  // Hardware keyboard (for example a Bluetooth keyboard).
  document.addEventListener("keydown", e => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (page !== "drive" || !trip) return;
    const key = e.key;
    if (trip.outside) {
      const w = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key];
      if (w) { e.preventDefault(); return walkAround(...w); }
      if (key.toLowerCase() === "g") return $("w-steal").click();
    }
    // Enter and Space press the focused button, as TalkBack users expect.
    if (key === " " && e.target && e.target.tagName === "BUTTON") return;
    const map = {
      o: toggleCab, x: tryPass, c: () => say(infoLaw()), n: readTexts, k: doSmoke, b: doDrink,
      ArrowUp: () => changeSpeed(5), ArrowDown: () => changeSpeed(-5),
      PageUp: () => changeSpeed(20), PageDown: () => changeSpeed(-20),
      ArrowLeft: () => laneChange(-1), ArrowRight: () => laneChange(1),
      " ": brake, h: horn, r: refuel, p: togglePause, Escape: togglePause,
      "1": () => info(infoSpeed), "2": () => info(infoFuel), "3": () => info(infoLeft),
      "4": () => info(infoTraffic), "5": () => info(infoTime), "6": () => info(infoNext),
      "7": () => info(infoMoney),
    };
    const fn = map[key.length === 1 ? key.toLowerCase() : key];
    if (fn) { e.preventDefault(); Sfx.unlock(); fn(); }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (trip && !paused) { paused = true; $("i-pause").textContent = "Resume"; }
      Sfx.engineOff(); Sfx.hush("room"); stopSpeech(); save();
    } else if (!trip && page !== "welcome" && data) {
      show(page, false);
    }
  });
  window.addEventListener("pagehide", save);
  window.addEventListener("resize", () => { resizeRoad(); if (page === "map") drawMap(); });
}

// Android Back button: pause, then go back to the job board, then let the app close.
window.truckBack = function () {
  if (page === "welcome") return false;
  if (page === "exam") { show("school"); return true; }
  if (trip && page === "drive" && !paused) { togglePause(); return true; }
  if (trip && page !== "drive") { show("drive"); return true; }
  if (!trip && page !== "jobs") { show("jobs"); return true; }
  save();
  return false;
};

// ---------------------------------------------------------------- start
function start() {
  data = load();
  if (!data.jobs.length) newJobs();
  if (NATIVE) $("status").setAttribute("aria-live", "off"); // the app announces messages itself
  applyLook();
  Sfx.setEnabled(data.settings.sounds);
  Sfx.setVibrate(data.settings.vibrate);
  buildSettings();
  setupInput();
  refreshAll();
  if (!data.driver) {
    show("welcome", false);
    say("Welcome to Open World! Type your player name, then tap Start.");
  } else {
    let gift = grantMoney(data);
    gift += lifeChecks();
    save(); refreshAll();
    show("jobs", false);
    say(`Welcome back, ${data.driver}. ${gift}You are in ${data.city} with ${money(data.money)}.`);
  }
  requestAnimationFrame(frame);
}

// Start once every script has loaded, so city.js (2.11.0 and 2.12.0) can add its screens first.
if (typeof module === "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
}
