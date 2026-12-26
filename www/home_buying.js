// Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
// 2.39.0: buying homes, the same rules as home_buying.py in Open World for Linux. Buy the Starter Apartment
// instead of renting it, and buy the apartment or any house with a payment plan: a down payment now, then
// monthly payments that come out by themselves when they are due (from checking, else cash).
const HB = { APARTMENT_PRICE: 25000, DOWN_RATE: 0.10, FEE_RATE: 0.06, PAYMENTS: 24, PERIOD_DAYS: 30 };

function hbRound(v) { return Math.round(v * 100) / 100; }
function hbMoney(v) {
  const c = hbRound(v);
  return Number.isInteger(c) ? money(c)
    : (c < 0 ? "-$" : "$") + Math.abs(c).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function hbAddDays(iso, n) {
  const t = new Date(iso + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

function hbTerms(price) {
  price = hbRound(price);
  const down = price > 500 ? hbRound(Math.max(500, price * HB.DOWN_RATE)) : price;
  const rest = hbRound(price - down), owed = hbRound(rest * (1 + HB.FEE_RATE));
  const payment = owed > 0 ? hbRound(owed / HB.PAYMENTS) : 0;
  return { price, down, financed: rest, owed, payment, payments: owed > 0 ? HB.PAYMENTS : 0, total: hbRound(down + owed) };
}
function hbTermsText(price) {
  const t = hbTerms(price);
  return `${hbMoney(t.down)} down, then ${t.payments} monthly payments of ${hbMoney(t.payment)} ` +
    `(total ${hbMoney(t.total)}, a ${Math.round(HB.FEE_RATE * 100)} percent finance charge)`;
}
function hbPlans(d) { d.home.plans = d.home.plans || {}; return d.home.plans; }
function hbHasPlan(d, hid) { return !!hbPlans(d)[hid]; }
function hbAptOwned(d) { return !!d.home.apt_owned; }

function hbOwn(d, hid) {
  const h = d.home;
  h.owned = h.owned || [];
  if (!h.owned.includes(hid)) h.owned.push(hid);
  if (hid === "apt") { h.apt_owned = true; h.apt_rented = true; }   // doors, lock and rooms work as for a lease
}
function hbOpenPlan(d, hid, name, price, today) {
  const t = hbTerms(price);
  hbOwn(d, hid);
  if (t.owed > 0) {
    hbPlans(d)[hid] = { name, price: t.price, owed: t.owed, payment: t.payment, payments_left: t.payments,
                        next_due: hbAddDays(today, HB.PERIOD_DAYS), started: today };
  }
  return t;
}
function hbTake(d, amount) {
  const b = d.bank || {};
  if (b.opened && b.checking >= amount) { b.checking = hbRound(b.checking - amount); return `checking (${hbMoney(b.checking)} left)`; }
  if (d.money >= amount) { d.money = hbRound(d.money - amount); return `cash (${hbMoney(d.money)} left)`; }
  return null;
}
function hbNote(d, text) {
  if (d.bank && Array.isArray(d.bank.history)) { d.bank.history.unshift(text); d.bank.history.length = Math.min(15, d.bank.history.length); }
}

// The next payment on a plan, now (early is fine). Returns [ok, message].
function hbPay(d, hid) {
  const p = hbPlans(d)[hid];
  if (!p) return [false, "You have no payment plan on that home."];
  const amount = p.payments_left > 1 ? Math.min(p.payment, p.owed) : p.owed;
  const via = hbTake(d, amount);
  if (via === null) return [false, `The payment on ${p.name} is ${hbMoney(amount)}, and you don't have that in checking or cash. It is due ${p.next_due}.`];
  p.owed = hbRound(p.owed - amount);
  p.payments_left -= 1;
  hbNote(d, `Home payment, ${p.name} (-${hbMoney(amount)})`);
  if (p.payments_left <= 0 || p.owed <= 0.005) {
    delete hbPlans(d)[hid];
    return [true, `Paid ${hbMoney(amount)} from ${via}. That was the last payment: ${p.name} is paid off and all yours!`];
  }
  p.next_due = hbAddDays(p.next_due, HB.PERIOD_DAYS);
  return [true, `Paid ${hbMoney(amount)} on ${p.name} from ${via}. ${p.payments_left} payments left, ${hbMoney(p.owed)} owed. Next payment due ${p.next_due}.`];
}
function hbPayOff(d, hid) {
  const p = hbPlans(d)[hid];
  if (!p) return [false, "You have no payment plan on that home."];
  const via = hbTake(d, p.owed);
  if (via === null) return [false, `Paying off ${p.name} takes ${hbMoney(p.owed)}, and you don't have that in checking or cash.`];
  hbNote(d, `Home paid off, ${p.name} (-${hbMoney(p.owed)})`);
  delete hbPlans(d)[hid];
  return [true, `Paid ${hbMoney(p.owed)} from ${via}. ${p.name} is paid off and all yours!`];
}
// Payments that are due come out by themselves. Returns sentences to say.
function hbAutopay(d, today) {
  const out = [];
  for (const hid of Object.keys(hbPlans(d))) {
    let p = hbPlans(d)[hid];
    while (p && p.next_due <= today) {
      const [ok, msg] = hbPay(d, hid);
      if (!ok) {
        if (p.warned !== p.next_due) {
          p.warned = p.next_due;
          out.push(`A home payment of ${hbMoney(p.payment)} on ${p.name} is due, and there isn't enough in checking or cash. It comes out by itself as soon as you have it.`);
        }
        break;
      }
      out.push("Automatic home payment. " + msg);
      p = hbPlans(d)[hid];
    }
  }
  return out;
}
function hbSummary(d) {
  const ps = Object.values(hbPlans(d));
  if (!ps.length) return "";
  return "Payment plans: " + ps.map(p => `${p.name}: ${hbMoney(p.owed)} owed, ${p.payments_left} payments left of ${hbMoney(p.payment)} each, next due ${p.next_due}`).join("; ") + ".";
}

// ---- the buttons -------------------------------------------------------------
function hbMoveIn(hid) {
  const hs = allHomes().find(x => x.id === hid);
  Object.assign(data.home, { active: hid, inside: true, locked: true, fingerprint_enrolled: true, room: 0 });
  elArriveHome(hid);
  if (data.city !== hs.city) { data.city = hs.city; newJobs(); }
  roomSound(1200);
  return hs;
}
function buyApartment(withPlan) {
  if (trip) return no("Finish your drive before buying a home.");
  if (!notHandcuffed()) return false;
  if (hbAptOwned(data)) return no("You already own the Starter Apartment.");
  const price = HB.APARTMENT_PRICE, now = withPlan ? hbTerms(price).down : price;
  if (tooDear(withPlan ? "The down payment on the Starter Apartment" : "The Starter Apartment", now)) return false;
  data.money = hbRound(data.money - now);
  if (withPlan) hbOpenPlan(data, "apt", "Starter Apartment", price, todayStr());
  else hbOwn(data, "apt");
  hbMoveIn("apt");
  sfx("lease_sign");
  const p = hbPlans(data).apt;
  return done(withPlan
    ? `The Starter Apartment is yours! You paid ${hbMoney(now)} down. ${p.payments_left} monthly payments of ${hbMoney(p.payment)} come out by themselves, the first on ${p.next_due}. No more rent. You are inside with the fingerprint door locked. ${money(data.money)} cash left.`
    : `You bought the Starter Apartment for ${hbMoney(price)}! No more rent. You are inside with the fingerprint door locked. ${money(data.money)} cash left.`);
}
function buyHomeWithPlan(hs) {
  if (trip) return no("Finish your drive before buying a home.");
  if (!notHandcuffed()) return false;
  if (data.home.owned.includes(hs.id)) return no(`You already own ${hs.name}.`);
  const t = hbTerms(hs.price);
  if (tooDear(`The down payment on ${hs.name}`, t.down)) return false;
  data.money = hbRound(data.money - t.down);
  hbOpenPlan(data, hs.id, hs.name, hs.price, todayStr());
  hbMoveIn(hs.id);
  sfx("cash");
  const p = hbPlans(data)[hs.id];
  return done(`Congratulations! ${hs.name} in ${hs.city} is yours with a payment plan. You paid ${hbMoney(t.down)} down. ` +
    `${p.payments_left} monthly payments of ${hbMoney(p.payment)} come out by themselves, the first on ${p.next_due}. ` +
    `You are now inside ${hs.name} with the fingerprint door locked. ${money(data.money)} cash left.`);
}
function homePlanPay(hid) {
  const ps = hbPlans(data);
  if (!hid) hid = ps[data.home.active] ? data.home.active : Object.keys(ps)[0];
  if (!hid) return no("You have no payment plans. Buy a home with a payment plan on the Home screen.");
  const [ok, msg] = hbPay(data, hid);
  if (ok) sfx("bank_atm");
  return done(msg, ok);
}
function homePlanPayOff(hid) {
  const [ok, msg] = hbPayOff(data, hid);
  if (ok) sfx("cash");
  return done(msg, ok);
}
// The Home screen's list of homes: rent, buy outright, buy with a plan, move, and plan payments.
function hbHouseItems() {
  const h = data.home, cur = activeHome(), items = [], plans = hbPlans(data);
  const planTxt = id => plans[id] ? ` (payment plan: ${hbMoney(plans[id].owed)} owed)` : "";
  for (const hs of allHomes()) {
    if (hs.id === "apt") {
      if (hbAptOwned(data)) {
        const here = cur.id === "apt";
        items.push(["apt", (here ? "Starter Apartment in Maple Ridge, your current home, you own it" : "Move to Starter Apartment in Maple Ridge (you own it)") + planTxt("apt"),
                    () => (here ? say("You already live there.") : buyHome(hs)), hs.desc]);
        continue;
      }
      if (h.apt_rented) {
        const here = cur.id === "apt";
        items.push(["apt", here ? "Starter Apartment in Maple Ridge, rented, your current home" : "Move to Starter Apartment in Maple Ridge (rented)",
                    () => (here ? say("You already live there.") : buyHome(hs)), hs.desc]);
      } else {
        items.push(["apt", `Rent ${hs.name} in ${hs.city} for ${money(h.rent_due)} a month`, rentApartment, hs.desc]);
      }
      items.push(["apt-buy", `Buy Starter Apartment in Maple Ridge for ${hbMoney(HB.APARTMENT_PRICE)}`, () => buyApartment(false),
                  "Buy your apartment outright: no more rent"]);
      items.push(["apt-plan", `Buy Starter Apartment with a payment plan: ${hbTermsText(HB.APARTMENT_PRICE)}`, () => buyApartment(true),
                  "Pay part now and move in, then the rest monthly"]);
      continue;
    }
    const owned = h.owned.includes(hs.id), here = owned && hs.id === cur.id;
    let label = `Buy ${hs.name} in ${hs.city} for ${money(hs.price)}`;
    if (here) label = `${hs.name} in ${hs.city}, your current home` + planTxt(hs.id);
    else if (owned) label = `Move to ${hs.name} in ${hs.city}` + (hs.built ? " (you built it)" : "") + planTxt(hs.id);
    items.push([hs.id, label, () => (here ? say("You already live there.") : buyHome(hs)), hs.desc]);
    if (!owned && hs.price > 0 && !hs.built) {
      items.push([hs.id + "-plan", `Buy ${hs.name} with a payment plan: ${hbTermsText(hs.price)}`, () => buyHomeWithPlan(hs),
                  "Pay part now and move in, then the rest monthly"]);
    }
  }
  for (const [hid, p] of Object.entries(plans)) {
    items.push(["pay-" + hid, `Make a payment on ${p.name}: ${hbMoney(p.payment)}, ${p.payments_left} left, next due ${p.next_due}`,
                () => homePlanPay(hid), "Pay the next monthly payment now from checking or cash"]);
    items.push(["payoff-" + hid, `Pay off ${p.name}: ${hbMoney(p.owed)}`, () => homePlanPayOff(hid), "Pay everything still owed at once"]);
  }
  return items;
}
