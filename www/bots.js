// Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// 2.41.0: worker bots and cleaner bots, the same rules as bots.py in Open World for Linux
// (the bots and prices are in bots_data.js). homes is a list of [id, name].
"use strict";

const BOTS_ALL = [...BOT_WORKERS, ...BOT_CLEANERS];
const BOTS_TAB = "AI Work screen";
function botNow() { return Date.now() / 1000; }
function botCents(v) { return Math.round(v * 100) / 100; }
function botFind(id) { return BOTS_ALL.find(b => b.id === id) || null; }
function botIsCleaner(id) { return BOT_CLEANERS.some(b => b.id === id); }
function botShort(b) { return b.name.split(" ")[0]; }
function botState(d) {
  const st = d.bots = d.bots || {};
  for (const [k, v] of [["mine", {}], ["clean", {}], ["earned", 0], ["cleanings", 0], ["mood", 0]]) if (!(k in st)) st[k] = v;
  return st;
}
function botHave(d, id) { return botState(d).mine[id] || null; }
function botHomeName(homes, hid) { const h = homes.find(x => x[0] === hid); return h ? h[1] : null; }

// ---- hiring and buying ----
function botGet(d, id, buy, homes, active, now = botNow()) {
  const b = botFind(id);
  let rec = b && botHave(d, id);
  if (!b) return [false, "There is no such bot."];
  if (rec && rec.own) return [false, `${b.name} is already yours.`];
  if (botIsCleaner(id) && !homes.length) return [false, "Rent the apartment or buy a home first, so the cleaner bot has something to clean."];
  const price = buy ? b.price : b.hire;
  if (d.money < price) return [false, `${buy ? "Buying" : "Hiring"} ${b.name} costs ${money(price)}, and you have ${money(d.money)} in cash.`];
  d.money = botCents(d.money - price);
  for (const [hid] of homes) botCleanRec(d, hid, now);
  const again = !!rec;
  if (!rec) {
    rec = { own: false, until: null };
    if (botIsCleaner(id)) Object.assign(rec, { home: botHomeName(homes, active) ? active : homes[0][0], last: now });
    else Object.assign(rec, { sent: now, told: false });
    botState(d).mine[id] = rec;
  }
  let said;
  if (buy) {
    Object.assign(rec, { own: true, until: null });
    said = `You bought ${b.name} for ${money(b.price)}. It is yours to keep.`;
  } else {
    rec.until = (rec.until || now) + BOT_DAY;
    if (again) return [true, `You paid ${money(b.hire)}. ${b.name} stays one more day.`];
    said = `You hired ${b.name} for one day, for ${money(b.hire)}.`;
  }
  if (again) return [true, said];
  return [true, said + (botIsCleaner(id) ? ` ${botShort(b)} looks after ${b.everywhere ? "all of your homes" : botHomeName(homes, rec.home)}.`
    : ` ${botShort(b)} goes to work right away and earns ${money(b.pay)} a shift.`)];
}

// ---- worker bots ----
function botShifts(rec, now) {
  if (rec.job) return 0;                          // 2.42.0: doing missions, not shifts
  const end = rec.until ? Math.min(now, rec.until) : now;
  return Math.max(0, Math.min(BOT_BATTERY, Math.floor((end - rec.sent) / BOT_SHIFT)));
}
function botWaiting(d, id, now = botNow()) { const rec = botHave(d, id); return rec ? botShifts(rec, now) * botFind(id).pay : 0; }
function botShiftWords(n) { return `${n} shift${n === 1 ? "" : "s"}`; }
function botThings(n) { return `${n} thing${n === 1 ? "" : "s"}`; }
function botBankPay(d, id, now) {
  const rec = botHave(d, id), n = botShifts(rec, now), pay = n * botFind(id).pay;
  rec.sent = n >= BOT_BATTERY ? now : rec.sent + n * BOT_SHIFT;   // a shift that has begun still counts
  rec.told = false;
  d.money = botCents(d.money + pay);
  botState(d).earned += pay;
  if (d.stats && "earned" in d.stats) d.stats.earned = botCents(d.stats.earned + pay);
  return [n, pay];
}
function botCollect(d, id, now = botNow()) {
  const b = botFind(id), rec = b && botHave(d, id);
  if (!b || botIsCleaner(id)) return [false, "Only worker bots earn pay."];
  if (!rec) return [false, `${b.name} does not work for you yet. Hire or buy it first.`];
  if (rec.job) return [false, `${b.name} is doing missions for you, so it has no pay to collect. Call it back under Missions and Achievements if you want it to earn pay.`];
  if (!botShifts(rec, now)) {
    const left = Math.max(1, Math.floor((rec.sent + BOT_SHIFT - now + 59) / 60));
    return [false, `${b.name} is still on its first shift. Pay is ready in ${left} minute${left === 1 ? "" : "s"}.`];
  }
  const full = botShifts(rec, now) >= BOT_BATTERY, [n, pay] = botBankPay(d, id, now);
  return [true, `${b.name} worked ${botShiftWords(n)} and brought you ${money(pay)}. ${botShort(b)} ${full ? "gets a fresh battery and goes back to work" : "keeps working"}.`];
}
function botCollectAll(d, now = botNow()) {
  const mine = BOT_WORKERS.filter(b => botHave(d, b.id));
  if (!mine.length) return [false, "You have no worker bots yet. Hire or buy one first."];
  let total = 0, shifts = 0;
  for (const b of mine) if (botShifts(botHave(d, b.id), now)) { const [n, pay] = botBankPay(d, b.id, now); shifts += n; total += pay; }
  if (!shifts && mine.every(b => botHave(d, b.id).job)) return [false, "Your worker bots are doing missions for you, so they have no pay to collect."];
  if (!shifts) return [false, "Your worker bots are still on their first shift. A shift takes 15 minutes."];
  return [true, `Your worker bots did ${botShiftWords(shifts)} and brought you ${money(total)}. They go back to work.`];
}

// ---- cleaner bots and clean homes ----
function botCleanRec(d, hid, now) { const c = botState(d).clean; return c[hid] = c[hid] || { level: 80, at: now, told: false }; }
function botLevel(d, hid, now = botNow()) {
  const c = botCleanRec(d, hid, now);
  return Math.max(0, Math.min(100, c.level - BOT_DIRT * Math.max(0, now - c.at) / 3600));
}
function botLevelWords(v) {
  const how = v >= 90 ? "spotless" : v >= 70 ? "clean" : v >= 45 ? "a bit dusty" : v >= BOT_MESSY ? "messy" : "very messy";
  return `${how}, ${Math.floor(v)} percent clean`;
}
function botSetLevel(d, hid, v, now) {
  const c = botCleanRec(d, hid, now);
  Object.assign(c, { level: Math.max(0, Math.min(100, v)), at: now });
  if (v >= BOT_MESSY) c.told = false;
}
function botCleanersOf(d, hid) { return BOT_CLEANERS.filter(b => botHave(d, b.id) && (b.everywhere || botHave(d, b.id).home === hid)); }
function botAssign(d, id, hid, homes) {
  const b = botFind(id), rec = b && botHave(d, id), name = botHomeName(homes, hid);
  if (!b || !botIsCleaner(id)) return [false, "Only cleaner bots look after a home."];
  if (!rec) return [false, `${b.name} does not work for you yet. Hire or buy it first.`];
  if (b.everywhere) return [false, `${b.name} already looks after all of your homes.`];
  if (!name) return [false, "Choose one of your homes."];
  if (rec.home === hid) return [false, `${b.name} already looks after ${name}.`];
  rec.home = hid;
  return [true, `${b.name} now looks after ${name}.`];
}
function botCleanNow(d, id, homes, active, now = botNow()) {
  const b = botFind(id), rec = b && botHave(d, id);
  if (!b || !botIsCleaner(id)) return [false, "Only cleaner bots can clean a home."];
  if (!rec) return [false, `${b.name} does not work for you yet. Hire or buy it first.`];
  const todo = homes.map(h => h[0]).filter(h => b.everywhere || h === rec.home);
  if (!todo.length) return [false, "You have no home for it to clean."];
  if (todo.every(h => botLevel(d, h, now) >= 99)) return [false, `${todo.length > 1 ? "All of your homes are" : botHomeName(homes, todo[0]) + " is"} already spotless.`];
  for (const h of todo) botSetLevel(d, h, botLevel(d, h, now) + b.power, now);
  const st = botState(d), shown = todo.includes(active) ? active : todo[0];
  st.cleanings += 1;
  let msg = `${b.name} ${b.did}. ${todo.length > 1 ? "All of your homes are clean. " : ""}${botHomeName(homes, shown)} is ${botLevelWords(botLevel(d, shown, now))}.`;
  if (now - st.mood >= 3600) {
    st.mood = now;
    d.life = d.life || {};
    d.life.mental = Math.max(0, Math.min(100, (d.life.mental === undefined ? 75 : d.life.mental) + BOT_MOOD));
    msg += " It feels good to have a clean home.";
  }
  return [true, msg];
}

// ---- once a minute, and when the game starts ----
function botUpdate(d, homes, now = botNow(), voices = []) {   // voices gets [bot, line] for bots that have something to say
  const out = [], st = botState(d), mine = st.mine;
  for (const b of BOT_CLEANERS) {                 // a home that is no longer yours needs no bot
    const rec = mine[b.id];
    if (rec && !botHomeName(homes, rec.home)) rec.home = homes.length ? homes[0][0] : null;
  }
  for (const [hid] of homes) botCleanRec(d, hid, now);
  for (const b of BOT_CLEANERS) {
    const rec = mine[b.id];
    if (!rec) continue;
    const end = rec.until ? Math.min(now, rec.until) : now, rounds = Math.floor(Math.max(0, end - rec.last) / BOT_CLEAN_EVERY);
    if (!rounds) continue;
    rec.last += rounds * BOT_CLEAN_EVERY;
    for (const [hid] of homes) if (b.everywhere || rec.home === hid) {
      // As clean as the last round left it; it has been getting dusty again since then.
      const at = Math.max(rec.last, botCleanRec(d, hid, now).at);
      botSetLevel(d, hid, botLevel(d, hid, at) + b.power * rounds, at);
    }
    st.cleanings += rounds;
  }
  for (const b of BOT_WORKERS) {
    const rec = mine[b.id];
    if (rec && !rec.until && botShifts(rec, now) >= BOT_BATTERY && !rec.told) {
      rec.told = true;
      voices.push([b.id, "wait"]);
      out.push(`${b.name} has an empty battery and ${money(BOT_BATTERY * b.pay)} for you. Collect the pay on the ${BOTS_TAB} to send it out again.`);
    }
  }
  for (const b of BOTS_ALL) {
    const rec = mine[b.id];
    if (!rec || !rec.until || rec.until > now) continue;
    let brought = "";
    if (!botIsCleaner(b.id)) { const [n, pay] = botBankPay(d, b.id, now); if (!rec.job) brought = ` It worked ${botShiftWords(n)} and brought you ${money(pay)}.`; }
    delete mine[b.id];
    voices.push([b.id, "bye"]);
    out.push(`Your day with ${b.name} is over.${brought} Hire it again any time.`);
  }
  for (const [hid, name] of homes) {
    const c = botCleanRec(d, hid, now);
    if (botLevel(d, hid, now) < BOT_MESSY && !c.told) {
      c.told = true;
      out.push(`${name} is very messy. A cleaner bot can clean it: see the ${BOTS_TAB}.`);
    }
  }
  return out;
}

// ---- the words, and the screen ----
function botLine(d, b, homes, now = botNow()) {
  const rec = botHave(d, b.id);
  if (!rec) return `${b.desc}${botIsCleaner(b.id) ? "" : ` Earns ${money(b.pay)} a shift.`}`;
  const m = rec.until ? Math.max(1, Math.floor((rec.until - now) / 60)) : 0;
  const whose = rec.own ? "Yours" : `Hired, ${m >= 120 ? `${Math.floor(m / 60)} hours` : `${m} minutes`} left`;
  if (botIsCleaner(b.id)) return `${whose}. Looks after ${b.everywhere ? "all of your homes" : botHomeName(homes, rec.home) || "no home"}.`;
  if (rec.job) return `${whose}. Doing missions for you, ${botThings(rec.job.done)} done.`;
  const n = botShifts(rec, now);
  return `${whose}. ${n >= BOT_BATTERY ? "Battery empty" : `At work, ${botShiftWords(n)} done`}, ${money(n * b.pay)} ready to collect.`;
}
function botHomeText(d, hid, name, now = botNow()) {
  const who = botCleanersOf(d, hid).map(botShort);
  return `${name} is ${botLevelWords(botLevel(d, hid, now))}. ` + (who.length ? `${who.join(" and ")} look${who.length === 1 ? "s" : ""} after it.` : "No cleaner bot looks after it.");
}
function botHomes() {
  return allHomes().filter(h => data.home.owned.includes(h.id) || (h.id === "apt" && data.home.apt_rented)).map(h => [h.id, h.name]);
}
function botSay([ok, msg], ...sounds) {
  if (!ok) return no(msg);
  sounds.forEach((s, i) => sfx(s, i * 900));
  return done(msg);
}
// Do something with a bot, then the bot says something about it in its own voice (self_voice.js).
function botDid(b, did, res, ...sounds) {
  const out = botSay(res, ...sounds);
  botSpeak(botVoiceFor(data, b.id, did, res[0]), b.id);
  return out;
}
function botDoGet(b, buy) { return botDid(b, "get", botGet(data, b.id, buy, botHomes(), data.home.active), "cash", b.sound); }
function botDoClean(b) { return botDid(b, "clean", botCleanNow(data, b.id, botHomes(), data.home.active), b.sound); }
function botDoCollectAll() {
  const mine = BOT_WORKERS.filter(b => botWaiting(data, b.id)), out = botSay(botCollectAll(data), "cash");
  if (mine.length) { const b = mine[Math.floor(Math.random() * mine.length)]; botSpeak(botVoice(b.id, "work"), b.id); }
  return out;
}
function botButtons(b, homes) {
  const rec = botHave(data, b.id), out = [];
  if (rec && botIsCleaner(b.id)) {
    out.push([`clean-${b.id}`, `Have ${botShort(b)} clean now`, () => botDoClean(b), botLine(data, b, homes)]);
    if (!b.everywhere) for (const [hid, name] of homes) if (hid !== rec.home)
      out.push([`move-${b.id}-${hid}`, `Send ${botShort(b)} to look after ${name}`, () => botDid(b, "assign", botAssign(data, b.id, hid, botHomes()), "computer_on")]);
  } else if (rec) out.push([`collect-${b.id}`, `Collect pay from ${b.name}`, () => botDid(b, "collect", botCollect(data, b.id), "cash"), botLine(data, b, homes)]);
  if (!rec || !rec.own) {
    out.push([`hire-${b.id}`, rec ? `Keep ${botShort(b)} one more day for ${money(b.hire)}` : `Hire ${b.name} for ${money(b.hire)} a day`, () => botDoGet(b, false), rec ? "" : botLine(data, b, homes)]);
    out.push([`buy-${b.id}`, `Buy ${b.name} for ${money(b.price)}`, () => botDoGet(b, true), "Yours to keep"]);
  }
  return out;
}
function refreshBots() {
  if (!$("bots-workers")) return;
  const homes = botHomes(), ready = BOT_WORKERS.reduce((t, b) => t + botWaiting(data, b.id), 0);
  setText("bots-info", `Worker bots earn money for you, also while the game is closed. A shift takes 15 minutes, and after ${BOT_BATTERY} shifts the bot waits until you collect the pay. Pay ready to collect: ${money(ready)}. Earned by your bots so far: ${money(botState(data).earned)}.`);
  syncButtons($("bots-workers"), [["collect-all", "Collect pay from all bots", botDoCollectAll], ...BOT_WORKERS.flatMap(b => botButtons(b, homes))]);
  setText("bots-homes", homes.length ? homes.map(([h, n]) => botHomeText(data, h, n)).join(" ") : "You have no home yet. Rent the apartment or buy a home on the Home screen.");
  syncButtons($("bots-cleaners"), BOT_CLEANERS.flatMap(b => botButtons(b, homes)));
  const name = botHomeName(homes, data.home.active), mine = botCleanersOf(data, data.home.active);
  setText("home-clean-info", name ? botHomeText(data, data.home.active, name) : "Cleaner bots can look after your apartment or house once you have one.");
  syncButtons($("home-clean-actions"), name && mine.length ? [["clean", "Have a cleaner bot clean now", () => botDoClean(mine[mine.length - 1])]] : [["bots", "Cleaner bots, on the AI Work screen", () => aiwOpen("cleaners")]]);
}
function checkBots() {
  const voices = [];
  for (const line of botUpdate(data, botHomes(), botNow(), voices)) notify(line);
  if (voices.length) botSpeak(botVoice(...voices[0]), voices[0][0]);
  refreshBots();
}
refreshAll = (orig => function () { orig(); if (data) refreshBots(); })(refreshAll);
document.addEventListener("keydown", e => {
  if (data && e.ctrlKey && !e.altKey && (e.key === "y" || e.key === "Y")) { e.preventDefault(); aiwOpen("workers"); }
});
