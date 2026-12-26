// Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
// 2.40.0: elevators and visitors at your door, the same rules as elevators.py and door_visitors.py in Open World
// for Linux (the buildings and visitors are in elev_visit_data.js).

// ---- elevators ----------------------------------------------------------------------------
function elBuilding(hid) { return EL_BUILDINGS[hid] || null; }
function elStopName(hid, floor) {
  const s = EL_BUILDINGS[hid].stops.find(x => x[0] === floor);
  return s ? s[1] : `floor ${floor}`;
}
function elWhere(d, hid) {
  const f = (d.home.elev_floor || {})[hid];
  return f === undefined ? EL_BUILDINGS[hid].lobby : f;
}
function elSetFloor(d, hid, f) { d.home.elev_floor = d.home.elev_floor || {}; d.home.elev_floor[hid] = f; }
function elRideSeconds(a, b) { return Math.max(EL_MIN_RIDE, Math.abs(a - b) * EL_SECONDS_PER_FLOOR + 1.5); }
function elRide(d, hid, to) {
  const b = EL_BUILDINGS[hid];
  if (!b) return [0, "This home has no elevator."];
  if (!b.stops.some(s => s[0] === to)) return [0, "The elevator doesn't stop there."];
  const here = elWhere(d, hid);
  if (here === to) return [0, `You are already at ${elStopName(hid, to)}.`];
  elSetFloor(d, hid, to);
  const way = to > here ? "up" : "down", about = b.stops.find(s => s[0] === to)[2];
  return [elRideSeconds(here, to), `You press the button and the elevator doors close. You ride ${way} from ${elStopName(hid, here)} to ${elStopName(hid, to)}. Ding! The doors open. ${about}`];
}
function elRideHome(d, hid) {
  const b = EL_BUILDINGS[hid];
  if (!b || b.private || elWhere(d, hid) === b.home) return [0, ""];
  return elRide(d, hid, b.home);
}
function elLeaveBuilding() {
  const hid = data.home.active, b = EL_BUILDINGS[hid];
  if (b && !b.private && !data.home.inside) elSetFloor(data, hid, b.lobby);
}
function elArriveHome(hid) {   // moving in: you are on your own floor
  if (EL_BUILDINGS[hid]) elSetFloor(data, hid, EL_BUILDINGS[hid].home);
}
function playElevator(secs) {
  const ms = Math.round(secs * 1000);
  Sfx.hush("room");
  sfx("elevator_doors");
  sfx(secs < 5 ? "elevator_ride_short" : "elevator_ride", 1500);
  sfx("ding", 1500 + ms);
  sfx("elevator_arrive", 1700 + ms);
  if (data.home.inside) { sfx("door_open", 3200 + ms); sfx("door_close", 4100 + ms); roomSound(4600 + ms); }
}
function rideElevator(floor) {
  const h = data.home, hid = h.active, b = EL_BUILDINGS[hid];
  if (!b) return no("Your home has no elevator.");
  if (trip) return no("Finish your drive first.");
  if (h.inside && !b.private) return no("Step outside your front door first, then take the elevator.");
  const [secs, msg] = elRide(data, hid, floor);
  if (!secs) return no(msg);
  playElevator(secs);
  return done(msg);
}
function elItems() {
  const hid = data.home.active, b = EL_BUILDINGS[hid];
  if (!b || !hasResidence()) return [];
  const here = elWhere(data, hid);
  return b.stops.filter(s => s[0] !== here).map(s => ["elev" + s[0], `Ride the elevator to ${s[1]}`, () => rideElevator(s[0]), `Take the elevator to ${s[1]}`]);
}
function elText() {
  const hid = data.home.active, b = EL_BUILDINGS[hid];
  if (!b) return "Your home has no elevator. Apartments, the loft, the penthouse and the mansion have one.";
  return `Elevator in ${b.name}: you are at ${elStopName(hid, elWhere(data, hid))}. Choose a floor below.`;
}

// ---- visitors at your door -----------------------------------------------------------------
function dvFind(id) { return DV_VISITORS.find(v => v.id === id) || null; }
function dvState(d) {
  d.home.visitors = d.home.visitors || { current: null, arrived: 0, last: 0, answered: false, seen: 0, taken: 0 };
  return d.home.visitors;
}
function dvNow() { return Date.now() / 1000; }
function dvCurrent(d, now) {
  now = now || dvNow();
  const st = dvState(d);
  if (st.current && now - st.arrived > DV_WAIT_SECONDS) st.current = null;
  return st.current ? dvFind(st.current) : null;
}
function dvChoices(d, isHouse, hasPets) {
  return DV_VISITORS.filter(v => (isHouse || !v.house_only) && (hasPets || !v.pets) && !(v.hire && d.employment.hired));
}
function dvMaybeArrive(d, atHome, isHouse, hasPets, now, rnd) {
  now = now || dvNow(); rnd = rnd || Math.random;
  const st = dvState(d);
  if (!atHome || dvCurrent(d, now) || now - (st.last || 0) < DV_GAP_SECONDS) return null;
  if (d.settings.door_visitors === false || rnd() >= DV_CHANCE) return null;
  const pool = dvChoices(d, isHouse, hasPets);
  if (!pool.length) return null;
  const v = pool[Math.floor(rnd() * pool.length)];
  Object.assign(st, { current: v.id, arrived: now, last: now, answered: false, seen: (st.seen || 0) + 1 });
  return v;
}
function dvComeNow(d, id, now) {   // for tests
  now = now || dvNow();
  Object.assign(dvState(d), { current: id, arrived: now, last: now, answered: false });
  return dvFind(id);
}
function dvArrivalWords(v) {
  const how = v.sound === "door_bell" ? "rings the doorbell" : "knocks on your door";
  return `Someone ${how}! It's ${v.who}, offering ${DV_KIND_WORDS[v.kind]}. Answer the door on the Home screen.`;
}
function dvClamp(v) { return Math.max(0, Math.min(100, v)); }
function dvAccept(d, hire, now) {
  const v = dvCurrent(d, now);
  if (!v) return [false, "Nobody is at the door anymore."];
  const st = dvState(d);
  if (v.hire) {
    if (d.employment.hired) { st.current = null; return [false, `${v.who} sees you already have a job. "Good for you! Have a nice day."`]; }
    const [ok, msg] = hire ? hire(d) : [false, "There is no job to offer right now."];
    if (ok) { st.current = null; st.taken = (st.taken || 0) + 1; }
    return [ok, msg];
  }
  const price = v.price || 0;
  if (price && d.money < price) return [false, `That costs $${price}, and you have ${money(d.money)} in cash. ${v.who} says: "Maybe next time!"`];
  if (price) d.money = Math.round((d.money - price) * 100) / 100;
  if (v.pay) d.money = Math.round((d.money + v.pay) * 100) / 100;
  d.life = d.life || {};
  for (const k of ["energy", "mental"]) if (v[k]) d.life[k] = dvClamp((d.life[k] === undefined ? 75 : d.life[k]) + v[k]);
  if (v.hunger) { d.daily = d.daily || {}; d.daily.hunger = dvClamp((d.daily.hunger === undefined ? 70 : d.daily.hunger) + v.hunger); }
  if (v.groceries) d.inventory.groceries = (d.inventory.groceries || 0) + v.groceries;
  if (v.pet_care) for (const p of d.pets || []) p.health = Math.min(100, (p.health || 80) + 10);
  st.current = null;
  st.taken = (st.taken || 0) + 1;
  return [true, v.yes + (price ? ` You paid $${price}.` : (v.pay ? "" : " It was free."))];
}

function atHomeNow() { return !!data.home.inside && !trip && hasResidence(); }
function checkDoorVisitors() {
  const hid = data.home.active, b = EL_BUILDINGS[hid];
  const isHouse = !b || !!b.private;
  const v = dvMaybeArrive(data, atHomeNow(), isHouse, !!(data.pets && data.pets.length));
  if (v) {
    sfx(v.sound);
    notify(dvArrivalWords(v), null);
    if (typeof refreshHome === "function") refreshHome();
  }
}
function doorAnswer() {
  const v = dvCurrent(data);
  if (!v) return no("Nobody is at the door.");
  dvState(data).answered = true;
  sfx("door_open");
  return done(`You open the door. ${v.who} says: "${v.line}"`);
}
function doorHire(d) {
  const roles = EMPLOYMENT_ROLES.filter(r => !r.degree);
  if (!roles.length) return [false, "There is no job to offer right now."];
  const r = roles[Math.floor(Math.random() * roles.length)];
  Object.assign(d.employment, { hired: true, role_id: r.id, role_title: r.title, employer: r.employer, pay: r.pay });
  sfx("job_hired");
  return [true, `Alex says: "I'd like to offer you a job as ${r.title} at ${r.employer}." You're hired, paying ${money(degreePay(d, r.pay))} per shift! You can now work shifts, and a bank will accept your job.`];
}
function doorAccept() {
  if (!dvCurrent(data)) return no("Nobody is at the door anymore.");
  dvState(data).answered = true;
  const [ok, msg] = dvAccept(data, doorHire);
  if (ok) { sfx("cash"); sfx("door_close", 900); }
  return done(msg, ok);
}
function doorDecline() {
  const v = dvCurrent(data);
  if (!v) return no("Nobody is at the door.");
  dvState(data).current = null;
  sfx("door_close");
  return done(`You say no thanks. ${v.who} says: "No problem. Have a nice day!" and leaves.`);
}
function doorText() {
  const v = dvCurrent(data), st = dvState(data);
  if (!v) return "Your door: nobody is there right now. Neighbors and people from town come by now and then while you are home, offering food, jobs and services.";
  if (st.answered) return `At your door: ${v.who}, offering ${v.offer}. Take the offer or say no thanks.`;
  return `Someone is at your door: ${v.who}. Answer the door to hear what they offer.`;
}
function doorItems() {
  if (!dvCurrent(data)) return [];
  return [["door-answer", "Answer the door", doorAnswer, "Open the door and hear what the visitor offers"],
          ["door-yes", "Take the offer", doorAccept, "Say yes to what the visitor at your door offers"],
          ["door-no", "Say no thanks", doorDecline, "Politely send the visitor away"]];
}
