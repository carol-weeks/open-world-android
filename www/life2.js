/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World 2.8.0 for phones and Windows: notifications, friend requests and everyone who
 * joined, daily streak, pregnancy, build your own home or farm, pets (shelter, groomer, vet,
 * pet store) and everyday life (daily routine and neighborhood sounds).
 * The rules match open_world.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

const DAILY_STREAK_REWARD = 40000;
const PET_CARE_REWARD = 800;
const MAX_NOTIFICATIONS = 200;
const DAY_MS = 86400000;

function localDate(d = new Date()) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function todayStr(today) { return isoDate(today || localDate()); }
function parseIso(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
function daysBetween(a, b) { return Math.round((localDate(b) - localDate(a)) / DAY_MS); }
function niceDate(iso) {
  if (!iso) return "unknown";
  const d = parseIso(iso);
  return `${d.toLocaleString("en-US", { month: "long" })} ${d.getDate()}, ${d.getFullYear()}`;
}
function plural(n, word) { return `${n} ${word}${n === 1 ? "" : "s"}`; }

// ---------------------------------------------------------------- notifications
function addNotification(d, text, now = new Date()) {
  const when = `${isoDate(now)} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  (d.notifications = d.notifications || []).unshift({ text, when, read: false });
  d.notifications.length = Math.min(MAX_NOTIFICATIONS, d.notifications.length);
}
function unreadCount(d) { return (d.notifications || []).filter(n => !n.read).length; }
function notify(text, sound = "notification") {
  addNotification(data, text);
  if (sound) sfx(sound);
  refreshNotifications();
}

function refreshNotifications() {
  const notes = data.notifications || [], unread = unreadCount(data);
  setText("notif-title", `Notifications: ${unread} unread of ${notes.length}`);
  const tab = document.querySelector('#tabs button[data-page="notifications"]');
  if (tab) tab.textContent = unread ? `Notifications (${unread})` : "Notifications";
  syncButtons($("notif-actions"), [
    ["readall", "Read all unread", readAllNotifications],
    ["markall", "Mark all as read", () => { notes.forEach(n => { n.read = true; }); done("All notifications marked as read."); }],
    ["clear", "Clear all", () => { data.notifications = []; done("Notifications cleared."); }],
  ]);
  syncButtons($("notif-list"), notes.length ? notes.map((n, i) => [`n${i}-${n.when}-${n.text.length}`,
    (n.read ? "" : "New: ") + n.text, () => { n.read = true; done(n.text); }, n.when])
    : [["none", "No notifications yet.", () => say("No notifications yet.")]]);
}
function readAllNotifications() {
  const unread = (data.notifications || []).filter(n => !n.read);
  if (!unread.length) return no("You have no unread notifications.");
  unread.forEach(n => { n.read = true; });
  return done(`${plural(unread.length, "unread notification")}. ` + unread.reverse().map(n => n.text).join(" "));
}

// ---------------------------------------------------------------- daily streak
function claimDailyStreak(d, today = localDate()) {
  if (!(d.driver || "").trim()) return null;
  const s = d.streak;
  const last = s.last_day || "";
  if (last === todayStr(today)) return null;
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const kept = last === todayStr(yesterday);
  s.count = kept ? (s.count || 0) + 1 : 1;
  s.best = Math.max(s.best || 0, s.count);
  s.days = (s.days || 0) + 1;
  s.total = (s.total || 0) + DAILY_STREAK_REWARD;
  s.last_day = todayStr(today);
  (s.history = s.history || []).unshift(s.last_day);
  s.history.length = Math.min(60, s.history.length);
  d.money = Math.round((d.money + DAILY_STREAK_REWARD) * 100) / 100;
  return { reward: DAILY_STREAK_REWARD, count: s.count, kept };
}
function checkDailyStreak() {
  const got = claimDailyStreak(data);
  if (!got) return "";
  const msg = got.count > 1
    ? `Daily streak: day ${got.count} in a row! You got ${money(got.reward)} for joining today.`
    : `Daily streak started: day 1! You got ${money(got.reward)} for joining today.`;
  notify(msg, "streak_reward");
  sfx("cash", 700);
  save();
  return msg + " ";
}
function refreshStreak() {
  const s = data.streak, claimed = s.last_day === todayStr();
  setText("streak-title", `Daily Streak: ${plural(s.count || 0, "day")} in a row`);
  setText("streak-info", `Each day you join Open World on your account you get ${money(DAILY_STREAK_REWARD)}. ` +
    `Today's reward: ${claimed ? "collected" : "ready to collect"}. Best streak: ${plural(s.best || 0, "day")}. ` +
    `Days joined: ${s.days || 0}. Total earned from streaks: ${money(s.total || 0)}. ` +
    "Come back tomorrow to keep your streak going. If you miss a day the streak starts over, but you still get the money.");
  syncButtons($("streak-actions"), [["collect", "Collect today's reward", () => {
    const m = checkDailyStreak();
    if (m) return done(m);
    return no(`You already got today's ${money(DAILY_STREAK_REWARD)}. Your streak is ${plural(s.count || 0, "day")}. Come back tomorrow for more!`);
  }]]);
  setText("streak-days", (s.history || []).length ? "Days you joined: " + s.history.map(niceDate).join("; ") + "." : "No days yet.");
}

// ---------------------------------------------------------------- friends: requests and everyone who joined
function everyoneJoined() {
  const me = { name: data.driver, city: data.city, joined: data.joined || todayStr(), you: true };
  const extra = (data.joined_players || []).filter(p => p.name !== data.driver);
  return [...DEFAULT_PLAYERS.filter(p => p.name !== data.driver).map(p => ({ ...p, joined: p.joined || "" })), ...extra, me]
    .sort((a, b) => (a.joined || "0000").localeCompare(b.joined || "0000"));
}
function finishPendingRequests() {
  for (const name of [...data.friend_requests.sent]) acceptSentRequest(name, true);
}
function sendFriendRequest(p) {
  const fr = data.friend_requests;
  if (data.friends.includes(p.name)) return no(`You and ${p.name} are already friends!`);
  if (fr.received.includes(p.name)) return acceptFriendRequest(p);
  if (fr.sent.includes(p.name)) return no(`You already sent ${p.name} a friend request. Waiting for an answer.`);
  fr.sent.push(p.name);
  notify(`You sent a friend request to ${p.name}.`, "friend_request");
  setTimeout(() => acceptSentRequest(p.name), 4000 + Math.random() * 3000);
  return done(`Friend request sent to ${p.name}. You will get a notification when they answer.`);
}
function acceptSentRequest(name, quiet = false) {
  const fr = data.friend_requests;
  const i = fr.sent.indexOf(name);
  if (i < 0) return;
  fr.sent.splice(i, 1);
  if (!data.friends.includes(name)) data.friends.push(name);
  notify(`${name} accepted your friend request! You are now friends.`, quiet ? null : "friend_accept");
  save(); refreshAll();
  if (!quiet) say(`${name} accepted your friend request!`, false);
}
function acceptFriendRequest(p) {
  const fr = data.friend_requests;
  fr.received = fr.received.filter(n => n !== p.name);
  if (!data.friends.includes(p.name)) data.friends.push(p.name);
  sfx("friend_accept");
  addNotification(data, `You accepted ${p.name}'s friend request.`);
  return done(`You and ${p.name} are now Open World friends!`);
}
function declineFriendRequest(p) {
  data.friend_requests.received = data.friend_requests.received.filter(n => n !== p.name);
  return done(`You declined ${p.name}'s friend request.`);
}
// On the phone the other players are characters. Now and then one of them sends you a request.
function maybeIncomingRequest() {
  const fr = data.friend_requests;
  const free = DEFAULT_PLAYERS.filter(p => p.name !== data.driver && !data.friends.includes(p.name) &&
                                         !fr.received.includes(p.name) && !fr.sent.includes(p.name));
  if (!free.length || Math.random() > 0.5) return;
  const p = pick(free);
  fr.received.push(p.name);
  notify(`${p.name} sent you a friend request. Accept it on the Friends screen.`, "friend_request");
}

// ---------------------------------------------------------------- pregnancy
const PREGNANCY_MODES = {
  months: { name: "Traditional 9 months (40 weeks)", days: 280 },
  days: { name: "Quick 9 days: each day is one month, so each trimester is 3 days", days: 9 },
};
const TRIMESTER_WEEKS = [[1, 13], [14, 27], [28, 40]];
const BABY_SIZES = [[4, "a poppy seed"], [5, "a sesame seed"], [6, "a lentil"], [7, "a blueberry"], [8, "a raspberry"],
  [9, "a cherry"], [10, "a strawberry"], [11, "a fig"], [12, "a lime"], [13, "a lemon"], [14, "a peach"], [15, "an apple"],
  [16, "an avocado"], [17, "a pear"], [18, "a bell pepper"], [19, "a mango"], [20, "a banana"], [21, "a carrot"],
  [22, "a papaya"], [23, "a grapefruit"], [24, "an ear of corn"], [25, "a cauliflower"], [26, "a head of lettuce"],
  [27, "a head of cabbage"], [28, "an eggplant"], [29, "a butternut squash"], [30, "a large cucumber"], [31, "a coconut"],
  [32, "a jicama"], [33, "a pineapple"], [34, "a cantaloupe"], [35, "a honeydew melon"], [36, "a head of romaine lettuce"],
  [37, "a bunch of Swiss chard"], [38, "a leek"], [39, "a small watermelon"], [40, "a pumpkin"]];
const TRIMESTER_SYMPTOMS = {
  1: "Common now: tiredness, morning sickness, sore breasts, needing to pee often, mood swings.",
  2: "Common now: more energy, a growing bump, first flutters of movement, back aches, heartburn.",
  3: "Common now: strong kicks, trouble sleeping, swollen feet, practice contractions, nesting.",
};
const CRAVINGS = ["pickles and ice cream", "spicy tacos", "watermelon", "salty potato chips", "chocolate cake",
  "lemons and sour candy", "cheeseburger with fries", "mac and cheese", "fresh oranges", "peanut butter on everything",
  "frozen yogurt", "pizza with extra cheese", "cereal at midnight", "strawberries and whipped cream", "spicy ramen",
  "grilled cheese and tomato soup"];
const CRAVING_PRICE = 14;
const APPOINTMENTS = [
  { id: "first_visit", week: 8, name: "First prenatal visit and blood work", cost: 40, hear: false },
  { id: "nipt", week: 10, name: "NIPT genetic blood screening", cost: 40, hear: false },
  { id: "dating_scan", week: 12, name: "First ultrasound: hear the baby's heartbeat", cost: 40, hear: true },
  { id: "check16", week: 16, name: "Checkup: weight, blood pressure, and heartbeat", cost: 30, hear: true },
  { id: "anatomy", week: 20, name: "Anatomy ultrasound: you can find out boy or girl", cost: 60, hear: true },
  { id: "check24", week: 24, name: "Checkup and measuring the bump", cost: 30, hear: true },
  { id: "glucose", week: 26, name: "Glucose screening test for gestational diabetes", cost: 40, hear: false },
  { id: "tdap", week: 28, name: "Checkup and Tdap whooping cough vaccine", cost: 30, hear: true },
  { id: "growth", week: 32, name: "Growth ultrasound and baby's position", cost: 60, hear: true },
  { id: "check34", week: 34, name: "Checkup and birth plan talk", cost: 30, hear: true },
  { id: "gbs", week: 36, name: "Group B strep test and weekly visits begin", cost: 40, hear: true },
  { id: "check37", week: 37, name: "Weekly checkup: full term soon", cost: 30, hear: true },
  { id: "check38", week: 38, name: "Weekly checkup and cervix check", cost: 30, hear: true },
  { id: "check39", week: 39, name: "Weekly checkup and non-stress test", cost: 30, hear: true },
  { id: "check40", week: 40, name: "Due date checkup", cost: 30, hear: true },
];
const BABY_NAME_IDEAS = {
  girl: ["Olivia", "Emma", "Amelia", "Sophia", "Charlotte", "Mia", "Grace", "Hazel", "Ruby", "Lily", "Eleanor", "Nora",
         "Willow", "Ivy", "Naomi", "Hannah", "Abigail", "Claire"],
  boy: ["Liam", "Noah", "Oliver", "Elijah", "James", "Henry", "Lucas", "Theodore", "Samuel", "Caleb", "Ezra", "Jack",
        "Levi", "Isaac", "Micah", "Gabriel", "Daniel", "Owen"],
};
const NAME_OPINIONS = ["I love that one! Let's keep it on the list.", "It's cute, but let's keep thinking.",
  "That was my grandma's favorite name.", "It sounds perfect with our last name.",
  "Hmm, I knew someone with that name in school. Maybe.", "Say it out loud again... yes, I really like it."];
const NURSERY_ITEMS = [
  { id: "crib", name: "Crib and mattress", price: 250 }, { id: "car_seat", name: "Infant car seat", price: 180 },
  { id: "stroller", name: "Stroller", price: 220 }, { id: "diapers", name: "Diapers and wipes", price: 45 },
  { id: "clothes", name: "Baby clothes and swaddles", price: 60 }, { id: "bottles", name: "Bottles and a breast pump", price: 90 },
  { id: "monitor", name: "Talking baby monitor", price: 75 }, { id: "bag", name: "Packed hospital bag", price: 0 },
];
const PREGNANCY_TIPS = ["Take your prenatal vitamin with folic acid every day.", "Drink plenty of water and rest when you can.",
  "Skip alcohol, smoking, raw fish, and too much caffeine.", "Gentle walks and stretching help with back aches.",
  "Sleeping on your left side helps blood flow to the baby.",
  "Call the doctor right away for bleeding, bad headaches, or if the baby moves less."];

function newPregnancy() {
  return { active: false, mode: "", start: "", partner: "", done_appts: [], notified: [], craving_day: "", craving: "",
           craving_fed: false, cravings_satisfied: 0, kicks: 0, sex: "", sex_known: false, names: [], talks: 0, nursery: [] };
}
function pregnancyProgress(p, today = localDate()) {
  const mode = PREGNANCY_MODES[p.mode] ? p.mode : "months";
  const total = PREGNANCY_MODES[mode].days;
  const elapsed = Math.max(0, daysBetween(parseIso(p.start), today));
  let week, month, tri;
  if (mode === "months") {
    week = Math.min(40, Math.floor(elapsed / 7) + 1);
    month = Math.min(9, Math.floor(elapsed * 9 / total) + 1);
    tri = week <= 13 ? 1 : week <= 27 ? 2 : 3;
  } else {
    tri = Math.min(3, Math.floor(elapsed / 3) + 1);
    const [lo, hi] = TRIMESTER_WEEKS[tri - 1];
    week = elapsed >= total ? 40 : lo + Math.floor((elapsed - 3 * (tri - 1)) * (hi - lo + 1) / 3);
    month = Math.min(9, elapsed + 1);
  }
  const due = new Date(parseIso(p.start).getFullYear(), parseIso(p.start).getMonth(), parseIso(p.start).getDate() + total);
  return { week, month, trimester: tri, elapsed, total, days_left: Math.max(0, total - elapsed), due: isoDate(due),
           ready: elapsed >= total, percent: Math.min(100, Math.round(100 * elapsed / total)) };
}
function babySize(week) {
  let size = null;
  for (const [w, n] of BABY_SIZES) if (week >= w) size = n;
  return size || "too small to compare yet";
}
function todaysCraving(p) {
  const key = todayStr();
  if (p.craving_day !== key) {
    let h = 0;
    for (const c of p.start + key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    p.craving_day = key; p.craving = CRAVINGS[h % CRAVINGS.length]; p.craving_fed = false;
  }
  return p.craving;
}
function appointmentStatus(p, prog) {
  return APPOINTMENTS.map(a => [a, p.done_appts.includes(a.id) ? "done" : prog.week >= a.week ? "due" : "upcoming"]);
}
function pregActive() { if (!data.pregnancy.active) { say("You are not expecting right now."); return false; } return true; }

function startPregnancy(mode) {
  if (!data.spouse) return no("You need to be married first. Marry a friend on the Friends screen.");
  const p = Object.assign(newPregnancy(), { active: true, mode, start: todayStr(), partner: data.spouse, sex: pick(["girl", "boy"]) });
  data.pregnancy = p;
  sfx("baby_heartbeat"); sfx("fanfare", 2300);
  const prog = pregnancyProgress(p);
  notify(`Positive pregnancy test! You and ${data.spouse} are expecting. Due ${niceDate(prog.due)}.`, null);
  checkPregnancyUpdates();
  return done(`The test is positive! You and ${data.spouse} are having a baby. ${PREGNANCY_MODES[mode].name}. ` +
              `The due date is ${niceDate(prog.due)}. Your first doctor appointment is at week 8.`);
}
function checkPregnancyUpdates() {
  const p = data.pregnancy;
  if (!p.active) return;
  const prog = pregnancyProgress(p), note = p.notified;
  if (!note.includes("tri" + prog.trimester)) {
    note.push("tri" + prog.trimester);
    if (prog.trimester > 1) notify(`You are now in trimester ${prog.trimester}! ${TRIMESTER_SYMPTOMS[prog.trimester]}`);
  }
  for (const [a, st] of appointmentStatus(p, prog)) {
    if (st === "due" && !note.includes("appt_" + a.id)) {
      note.push("appt_" + a.id);
      notify(`Doctor appointment due: ${a.name}. Go to the Pregnancy screen.`);
    }
  }
  if (prog.ready && !note.includes("ready")) {
    note.push("ready");
    notify("It's time! The baby is ready to be born. Go to the Pregnancy screen.");
  }
}
function attendAppointment() {
  if (!pregActive()) return false;
  const p = data.pregnancy, prog = pregnancyProgress(p), st = appointmentStatus(p, prog);
  const due = st.filter(([, s]) => s === "due").map(([a]) => a);
  if (!due.length) {
    const nxt = st.find(([, s]) => s === "upcoming");
    return no(nxt ? `No appointment is due right now. Next: ${nxt[0].name} at week ${nxt[0].week}.` : "All your doctor appointments are done.");
  }
  const a = due[0];
  if (tooDear(`The ${a.name} copay`, a.cost)) return false;
  data.money -= a.cost;
  p.done_appts.push(a.id);
  let extra = "";
  if (a.hear) { sfx("baby_heartbeat"); extra += ` You hear the baby's heartbeat, strong and fast at about ${135 + Math.floor(Math.random() * 26)} beats a minute.`; }
  if (a.id === "anatomy") { p.sex_known = true; extra += ` The ultrasound tech smiles: it's a ${p.sex}!`; }
  if (a.id === "glucose") extra += " You drink the sweet orange drink and wait an hour. The results are normal.";
  if (a.id === "nipt") extra += " The blood test comes back low risk.";
  addNotification(data, `Appointment done: ${a.name}.`);
  return done(`The doctor sees you for: ${a.name}. You paid ${money(a.cost)}. Mom and baby look healthy.${extra}`);
}
function satisfyCraving() {
  if (!pregActive()) return false;
  const p = data.pregnancy, c = todaysCraving(p);
  if (p.craving_fed) return no(`You already had your ${c} today. A new craving comes tomorrow.`);
  if (tooDear(c, CRAVING_PRICE)) return false;
  data.money -= CRAVING_PRICE;
  p.craving_fed = true; p.cravings_satisfied++;
  sfx("eat_meal");
  return done(`${p.partner} ran out and got ${c}. It hits the spot! You paid ${money(CRAVING_PRICE)}.`);
}
function feelKick() {
  if (!pregActive()) return false;
  const p = data.pregnancy, week = pregnancyProgress(p).week;
  if (week < 18) return no(`It's week ${week}. Most people feel the first flutters around week 18 to 20.`);
  p.kicks++;
  if (snd()) { Sfx.tone(85, 110, -0.2, 0.35); Sfx.tone(70, 90, 0.2, 0.3, "sine", 260); Sfx.buzz([40, 80, 40]); }
  return done(pick(["A big kick!", "A little flutter.", "The baby rolls over.", "Hiccups! Tap tap tap.", "A kick right under the ribs!"]) +
              ` ${p.partner} puts a hand on the bump and feels it too. Kicks counted: ${p.kicks}.`);
}
function nameIdeas() { const p = data.pregnancy; return p.sex_known ? BABY_NAME_IDEAS[p.sex] : [...BABY_NAME_IDEAS.girl, ...BABY_NAME_IDEAS.boy]; }
function talkBabyNames() {
  if (!pregActive()) return false;
  const p = data.pregnancy;
  const ideas = nameIdeas().filter(n => !p.names.includes(n));
  const name = pick(ideas.length ? ideas : nameIdeas());
  p.talks++;
  if (!p.names.includes(name)) p.names.push(name);
  sfx("couch_sit");
  return done(`You sit on the couch with ${p.partner} and talk about names. ${p.partner} says: 'What about ${name}? ${pick(NAME_OPINIONS)}'` +
              (p.names.length > 1 ? ` Your shortlist so far: ${p.names.join(", ")}.` : ""));
}
function suggestBabyName() {
  if (!pregActive()) return false;
  const p = data.pregnancy, raw = $("baby-name").value.trim();
  if (!raw) { $("baby-name").focus(); return no("Type a name in the baby name box first."); }
  const name = raw.slice(0, 30).replace(/\b\w/g, c => c.toUpperCase());
  if (!p.names.includes(name)) p.names.push(name);
  p.talks++;
  return done(`${p.partner} says: '${name}? ${pick(NAME_OPINIONS)}'`);
}
function buyNursery(it) {
  const p = data.pregnancy;
  if (p.nursery.includes(it.id)) return no(`${it.name} is already ready for the baby.`);
  if (tooDear(it.name, it.price)) return false;
  data.money -= it.price;
  p.nursery.push(it.id);
  sfx("shopping_bag");
  return done(`${it.name} is ready. ${p.nursery.length} of ${NURSERY_ITEMS.length} baby things done.`);
}
function haveBaby() {
  if (!pregActive()) return false;
  const p = data.pregnancy, prog = pregnancyProgress(p);
  if (!prog.ready) return no(`It's not time yet. ${plural(prog.days_left, "day")} until the due date.`);
  const typed = $("baby-name").value.trim();
  const name = (typed || p.names[0] || pick(BABY_NAME_IDEAS[p.sex])).slice(0, 30).replace(/\b\w/g, c => c.toUpperCase());
  data.children.push({ name, sex: p.sex, born: todayStr(), parents: [data.driver, p.partner] });
  data.pregnancy = newPregnancy();
  $("baby-name").value = "";
  sfx("baby_heartbeat"); sfx("fanfare", 2300); sfx("applause", 3600);
  notify(`Welcome to the world, ${name}! Your baby ${p.sex} was born today.`, null);
  return done(`After a long labor at the hospital, baby ${name} is born, healthy and beautiful! Congratulations to you and ${p.partner}!`);
}
function refreshPregnancy() {
  const p = data.pregnancy, kids = data.children || [];
  setText("preg-kids", kids.length ? "Your children: " + kids.map(k => `${k.name}, a baby ${k.sex}, born ${niceDate(k.born)}`).join("; ") + "." : "No children yet.");
  $("preg-active").hidden = !p.active;
  if (!p.active) {
    setText("preg-title", "Pregnancy: not expecting right now");
    setText("preg-info", data.spouse
      ? `You are married to ${data.spouse}. When you both are ready to start a family, choose how long the pregnancy lasts: the traditional 9 months (40 weeks in real days), or quick 9 days where each day is one month and each trimester lasts 3 days.`
      : "You need to be married to start a family. Buy a Marriage License at the Store and marry a friend on the Friends screen.");
    syncButtons($("preg-actions"), data.spouse ? [
      ["months", "Start a family: traditional 9 months", () => startPregnancy("months"), "40 weeks in real days, like real life"],
      ["days", "Start a family: quick 9 days", () => startPregnancy("days"), "Each day is one month, so each trimester lasts 3 days"],
    ] : []);
    return;
  }
  const prog = pregnancyProgress(p), c = todaysCraving(p);
  setText("preg-title", `Pregnancy: week ${prog.week} of 40, month ${prog.month}, trimester ${prog.trimester}`);
  setText("preg-info", `You and ${p.partner} are expecting a baby!${p.sex_known ? ` It's a ${p.sex}!` : ""} Length: ${PREGNANCY_MODES[p.mode].name}. ` +
    `${prog.percent} percent of the way. ` + (prog.ready ? "The baby is ready to be born! Tap Have the baby." : `${plural(prog.days_left, "day")} until the due date`) +
    ` (due ${niceDate(prog.due)}). The baby is about the size of ${babySize(prog.week)}. ${TRIMESTER_SYMPTOMS[prog.trimester]} ` +
    `Today's craving: ${c}${p.craving_fed ? " (satisfied)" : ""}. Cravings satisfied: ${p.cravings_satisfied}. Kicks counted: ${p.kicks}.`);
  syncButtons($("preg-actions"), [
    ["appt", "Go to next doctor appointment", attendAppointment],
    ["crave", `Satisfy today's craving (${money(CRAVING_PRICE)})`, satisfyCraving],
    ["kick", "Feel the baby kick", feelKick],
    ["talk", "Talk about baby names", talkBabyNames],
    ["suggest", "Suggest the name in the box", suggestBabyName],
    ["tip", "Pregnancy tip", () => say("Tip: " + pick(PREGNANCY_TIPS))],
    ["birth", "Have the baby", haveBaby, "Go to the hospital when the due date comes"],
  ]);
  const labels = { done: "Done", due: "DUE NOW", upcoming: "Upcoming" };
  setText("preg-appts", "Doctor appointments: " + appointmentStatus(p, prog).map(([a, st]) =>
    `week ${a.week}, ${a.name}, ${labels[st]}${st !== "done" ? ` (${money(a.cost)} copay)` : ""}`).join("; ") + ".");
  setText("preg-names", p.names.length ? "Baby names you both like: " + p.names.join(", ") + "." : "No baby names yet. Tap Talk about baby names.");
  syncButtons($("preg-nursery"), NURSERY_ITEMS.map(it => [it.id,
    p.nursery.includes(it.id) ? `${it.name}: ready` : `Buy ${it.name} (${it.price ? money(it.price) : "free"})`, () => buyNursery(it)]));
}

// ---------------------------------------------------------------- build your own home or farm
const BUILD_LOTS = [
  { id: "lot_maple", city: "Maple Ridge", name: "Maple Ridge hillside lot", price: 8000 },
  { id: "lot_lake", city: "Lakeshore", name: "Lakeshore waterfront lot", price: 15000 },
  { id: "lot_cedar", city: "Cedar Falls", name: "Cedar Falls wooded lot", price: 10000 },
  { id: "lot_west", city: "Westbrook", name: "Westbrook open acres", price: 12000 },
  { id: "lot_willow", city: "Willow Farm", name: "Willow Farm river acres", price: 14000 },
  { id: "lot_desert", city: "Desert Springs", name: "Desert Springs mesa lot", price: 9000 },
  { id: "lot_snow", city: "Snowpeak", name: "Snowpeak mountain lot", price: 22000 },
  { id: "lot_ocean", city: "Ocean Bay", name: "Ocean Bay beach lot", price: 40000 },
];
const BUILD_SIZES = [{ id: "small", name: "Small", mult: 1, fields: 2 }, { id: "medium", name: "Medium", mult: 2, fields: 4 },
                     { id: "large", name: "Large", mult: 4, fields: 8 }];
const BUILD_STAGES = {
  home: [["Clear the land and pour the foundation", 6000], ["Frame the walls", 8000], ["Put on the roof", 6000],
         ["Run the plumbing and electric", 7000], ["Drywall, floors, and a full-size kitchen", 9000], ["Paint, furnish, and move in", 4000]],
  farm: [["Clear the land and fence the fields", 5000], ["Pour the farmhouse foundation", 6000], ["Raise the red barn", 9000],
         ["Build the chicken coop and animal pens", 4000], ["Dig the well and irrigation", 5000], ["Finish the farmhouse and move in", 8000]],
};
const CROPS = [
  { id: "corn", name: "Corn", seed: 40, sell: 150, minutes: 3 }, { id: "wheat", name: "Wheat", seed: 30, sell: 110, minutes: 2 },
  { id: "tomatoes", name: "Tomatoes", seed: 50, sell: 190, minutes: 4 }, { id: "strawberries", name: "Strawberries", seed: 70, sell: 260, minutes: 5 },
  { id: "pumpkins", name: "Pumpkins", seed: 60, sell: 240, minutes: 6 },
];
const FARM_ANIMALS = [
  { id: "chicken", name: "Chicken", price: 300, product: "eggs", value: 40, sound: "farm_chicken" },
  { id: "goat", name: "Goat", price: 600, product: "goat milk", value: 70, sound: "farm_goat" },
  { id: "cow", name: "Dairy Cow", price: 1500, product: "milk", value: 150, sound: "farm_cow" },
];
const FARM_COLLECT_SECONDS = 300;
function buildStageCost(b, stage) {
  const size = BUILD_SIZES.find(s => s.id === b.size) || BUILD_SIZES[0];
  return BUILD_STAGES[b.kind][stage][1] * size.mult;
}
function buildAsHome(b) {
  return { id: b.id, name: b.name, city: b.city, price: 0, built: true,
           desc: `Your own ${b.size} ${b.kind === "farm" ? "farmhouse" : "home"} that you built in ${b.city}, with a full-size kitchen, Coffee Pot, Fridge, and a fingerprint lock.` };
}
function allHomes(d = data) { return [...HOMES, ...(d.builds || []).filter(b => b.done).map(buildAsHome)]; }
const nowSec = () => Date.now() / 1000;
let buildSel = 0, lotSel = 0, sizeSel = 0, cropSel = 0, animalSel = 0;

function startBuild(kind) {
  if (trip) return no("Finish your drive first.");
  const lot = BUILD_LOTS[lotSel], size = BUILD_SIZES[sizeSel];
  const def = `${data.driver || "My"}'s ${kind === "farm" ? "Farm" : "Home"}`.replace("My's", "My");
  const name = ($("place-name").value.trim() || def).slice(0, 40);
  if (tooDear(lot.name, lot.price)) return false;
  data.money -= lot.price;
  data.builds.push({ id: `built_${data.builds.length + 1}_${Math.floor(nowSec())}`, kind, name, city: lot.city, size: size.id,
                     stage: 0, done: false, fields: kind === "farm" ? Array(size.fields).fill(null) : [],
                     animals: kind === "farm" ? { chicken: 0, goat: 0, cow: 0 } : {}, collected: nowSec() });
  buildSel = data.builds.length - 1;
  $("place-name").value = "";
  sfx("lease_sign");
  if (snd()) setTimeout(() => { if (page === "build") Sfx.scene("room", "page_build", 0.22, true); }, 800);
  addNotification(data, `You bought ${lot.name} to build ${name}.`);
  return done(`You bought the ${lot.name} for ${money(lot.price)}. Now tap Work on next stage to start building ${name}.`);
}
function selBuild() { return data.builds[Math.min(buildSel, data.builds.length - 1)]; }
function workBuildStage() {
  const b = selBuild();
  if (!b) return no("Start a project first.");
  if (b.done) return no(`${b.name} is already finished.`);
  const [stageName] = BUILD_STAGES[b.kind][b.stage], cost = buildStageCost(b, b.stage);
  if (tooDear(stageName, cost)) return false;
  data.money -= cost;
  for (let i = 0; i < 4; i++) sfx("build_hammer", i * 380);
  sfx("build_saw", 1600);
  b.stage++;
  let msg = `Done: ${stageName} at ${b.name} for ${money(cost)}.`;
  if (b.stage >= BUILD_STAGES[b.kind].length) {
    b.done = true; b.collected = nowSec();
    data.home.owned.push(b.id);
    msg += ` ${b.name} is finished! Tap Move in to live there. ` + (typeof homeCorvetteGift === "function" ? homeCorvetteGift() : "");
    notify(`${b.name} in ${b.city} is finished!`, null);
    sfx("fanfare", 4000);
  }
  return done(msg);
}
function farmSel() {
  const b = selBuild();
  if (!b || b.kind !== "farm" || !b.done) { say("Choose a finished farm first."); return null; }
  return b;
}
function plantCrops() {
  const b = farmSel(); if (!b) return false;
  const crop = CROPS[cropSel], empty = b.fields.map((f, i) => (f ? -1 : i)).filter(i => i >= 0);
  if (!empty.length) return no("Every field is already planted. Harvest first.");
  if (tooDear(`Seeds for ${empty.length} fields`, crop.seed * empty.length)) return false;
  data.money -= crop.seed * empty.length;
  for (const i of empty) b.fields[i] = { crop: crop.id, ready_at: nowSec() + crop.minutes * 60 };
  sfx("grass_step"); sfx("grass_step", 400);
  return done(`You planted ${crop.name} in ${plural(empty.length, "field")}. They will be ready in ${crop.minutes} minutes.`);
}
function harvestCrops() {
  const b = farmSel(); if (!b) return false;
  let total = 0, count = 0;
  b.fields.forEach((f, i) => {
    if (f && nowSec() >= f.ready_at) { total += CROPS.find(c => c.id === f.crop).sell; count++; b.fields[i] = null; }
  });
  if (!count) {
    const waiting = b.fields.filter(Boolean);
    if (waiting.length) {
      const mins = Math.max(1, Math.round((Math.min(...waiting.map(f => f.ready_at)) - nowSec()) / 60));
      return no(`Nothing is ripe yet. The first field is ready in about ${plural(mins, "minute")}.`);
    }
    return no("Nothing is planted. Choose a crop and tap Plant crops.");
  }
  data.money = Math.round((data.money + total) * 100) / 100;
  sfx("cash");
  return done(`You harvested ${plural(count, "field")} and sold the crop for ${money(total)}.`);
}
function buyFarmAnimal() {
  const b = farmSel(); if (!b) return false;
  const a = FARM_ANIMALS[animalSel];
  if (tooDear(a.name, a.price)) return false;
  data.money -= a.price;
  b.animals[a.id] = (b.animals[a.id] || 0) + 1;
  sfx(a.sound);
  return done(`You bought a ${a.name} for ${b.name}. It will give you ${a.product}.`);
}
function collectFarmGoods() {
  const b = farmSel(); if (!b) return false;
  const herd = FARM_ANIMALS.filter(a => b.animals[a.id]).map(a => [a, b.animals[a.id]]);
  if (!herd.length) return no("You have no farm animals yet. Buy chickens, goats, or cows first.");
  const wait = FARM_COLLECT_SECONDS - (nowSec() - (b.collected || 0));
  if (wait > 0) return no(`The animals need more time. Come back in about ${plural(Math.max(1, Math.round(wait / 60)), "minute")}.`);
  b.collected = nowSec();
  const total = herd.reduce((t, [a, n]) => t + a.value * n, 0);
  data.money = Math.round((data.money + total) * 100) / 100;
  herd.forEach(([a], i) => sfx(a.sound, i * 1300));
  sfx("cash", herd.length * 1300);
  return done("You collected " + herd.map(([a, n]) => `${a.product} from ${n} ${a.name.toLowerCase()}${n > 1 ? "s" : ""}`).join(", ") +
              ` and sold it all for ${money(total)}.`);
}
function refreshBuild() {
  const builds = data.builds, fin = builds.filter(b => b.done).length;
  setText("build-title", `Build Your Own Home or Farm. ${money(data.money)} cash`);
  setText("build-info", `Buy a lot, then build your own place one stage at a time. Finished homes and farms show up on the Home screen too. ` +
    `You have ${plural(builds.length, "project")}, ${fin} finished. Chosen lot: ${BUILD_LOTS[lotSel].name} (${money(BUILD_LOTS[lotSel].price)}). ` +
    `Size: ${BUILD_SIZES[sizeSel].name}.`);
  syncButtons($("build-lots"), [
    ["lot", `Land lot: ${BUILD_LOTS[lotSel].name}, ${money(BUILD_LOTS[lotSel].price)}. Tap for the next lot`, () => { lotSel = (lotSel + 1) % BUILD_LOTS.length; refreshBuild(); say(`${BUILD_LOTS[lotSel].name}, ${money(BUILD_LOTS[lotSel].price)}.`); }],
    ["size", `Size: ${BUILD_SIZES[sizeSel].name}. Tap to change`, () => { sizeSel = (sizeSel + 1) % BUILD_SIZES.length; refreshBuild(); say(`Size ${BUILD_SIZES[sizeSel].name}.`); }],
    ["home", "Build a home here", () => startBuild("home")],
    ["farm", "Build a farm here", () => startBuild("farm")],
  ]);
  syncButtons($("build-list"), builds.map((b, i) => {
    let status;
    if (b.done) {
      status = "Finished";
      if (b.kind === "farm") {
        const ripe = b.fields.filter(f => f && nowSec() >= f.ready_at).length, planted = b.fields.filter(Boolean).length;
        const animals = FARM_ANIMALS.filter(a => b.animals[a.id]).map(a => `${b.animals[a.id]} ${a.id}`).join(", ") || "no animals";
        status += `. Fields: ${planted} of ${b.fields.length} planted, ${ripe} ready. Animals: ${animals}`;
      }
    } else {
      status = `Stage ${b.stage + 1} of 6 next: ${BUILD_STAGES[b.kind][b.stage][0]} (${money(buildStageCost(b, b.stage))})`;
    }
    const here = data.home.active === b.id ? " (you live here)" : "";
    return [b.id, `${i === buildSel ? "Chosen: " : ""}${b.name}: ${b.size} ${b.kind} in ${b.city}${here}. ${status}.`,
            () => { buildSel = i; refreshBuild(); say(`${b.name} chosen.`); }];
  }));
  const b = selBuild();
  const items = b ? [["work", "Work on next stage", workBuildStage], ["move", "Move in", () => (b.done ? buyHome(buildAsHome(b)) : no("Finish building first."))]] : [];
  if (b && b.kind === "farm" && b.done) {
    const c = CROPS[cropSel], a = FARM_ANIMALS[animalSel];
    items.push(
      ["crop", `Crop: ${c.name}, seeds ${money(c.seed)} a field, sells ${money(c.sell)}, ready in ${c.minutes} min. Tap to change`, () => { cropSel = (cropSel + 1) % CROPS.length; refreshBuild(); say(CROPS[cropSel].name); }],
      ["plant", "Plant crops", plantCrops], ["harvest", "Harvest and sell", harvestCrops],
      ["animal", `Farm animal: ${a.name}, ${money(a.price)}, gives ${a.product}. Tap to change`, () => { animalSel = (animalSel + 1) % FARM_ANIMALS.length; refreshBuild(); say(FARM_ANIMALS[animalSel].name); }],
      ["buyanimal", "Buy farm animal", buyFarmAnimal], ["collect", "Collect eggs and milk", collectFarmGoods]);
  }
  syncButtons($("build-actions"), items);
}

// ---------------------------------------------------------------- pets
const SHELTER_ANIMALS = [
  { name: "Buddy", species: "dog", breed: "Golden Retriever", age: "2 years", fee: 150, about: "Friendly and loves to fetch." },
  { name: "Luna", species: "cat", breed: "Black Shorthair", age: "1 year", fee: 80, about: "Gentle, purrs when you pet her." },
  { name: "Max", species: "dog", breed: "German Shepherd mix", age: "4 years", fee: 120, about: "Loyal and calm, already house trained." },
  { name: "Bella", species: "dog", breed: "Beagle", age: "8 months", fee: 175, about: "A curious puppy who follows her nose." },
  { name: "Oliver", species: "cat", breed: "Orange Tabby", age: "3 years", fee: 70, about: "Lazy, sweet, and always hungry." },
  { name: "Daisy", species: "dog", breed: "Labrador Retriever", age: "6 years", fee: 90, about: "A senior sweetheart who loves naps and belly rubs." },
  { name: "Milo", species: "cat", breed: "Siamese", age: "10 months", fee: 95, about: "Talkative kitten who meows to say hello." },
  { name: "Rocky", species: "dog", breed: "Pit Bull Terrier mix", age: "3 years", fee: 100, about: "Strong, playful, and a big cuddler." },
  { name: "Cleo", species: "cat", breed: "Calico", age: "5 years", fee: 60, about: "Independent but loves a warm lap." },
  { name: "Pepper", species: "rabbit", breed: "Holland Lop", age: "1 year", fee: 50, about: "Soft floppy ears and loves fresh greens." },
  { name: "Coco", species: "dog", breed: "Chihuahua", age: "2 years", fee: 130, about: "Tiny but brave, loves to sit in your lap." },
  { name: "Shadow", species: "cat", breed: "Maine Coon", age: "2 years", fee: 110, about: "A big fluffy gentle giant." },
];
const PET_STORE_ITEMS = [
  { id: "food", name: "Bag of pet food (10 meals)", price: 25, key: "food", qty: 10 },
  { id: "treats", name: "Box of pet treats (10 treats)", price: 12, key: "treats", qty: 10 },
  { id: "toy", name: "Squeaky toy and ball", price: 10, key: "toy", qty: 1 },
  { id: "bed", name: "Soft pet bed", price: 60, key: "bed", qty: 1 },
  { id: "leash", name: "Collar, name tag, and leash", price: 30, key: "leash", qty: 1 },
  { id: "litter", name: "Litter box and litter", price: 35, key: "litter", qty: 1 },
];
const GROOMER_SERVICES = [
  { id: "bath", name: "Bath and blow dry", price: 40, clean: 60, happy: 5 },
  { id: "haircut", name: "Haircut and style", price: 65, clean: 40, happy: 10 },
  { id: "nails", name: "Nail trim", price: 20, clean: 10, happy: 5 },
  { id: "spa", name: "Full spa day: bath, haircut, nails, and teeth", price: 110, clean: 100, happy: 20 },
];
const VET_SERVICES = [
  { id: "checkup", name: "Wellness checkup", price: 75, health: 25 }, { id: "vaccines", name: "Vaccines", price: 120, health: 30 },
  { id: "dental", name: "Dental cleaning", price: 200, health: 20 }, { id: "sick", name: "Treat sickness or injury", price: 150, health: 60 },
  { id: "microchip", name: "Microchip", price: 45, health: 5 },
];
const PET_STAT_DROP_SECONDS = 600;
let petSel = 0;

function newPet(a) {
  return { name: a.name, species: a.species, breed: a.breed, age: a.age, hunger: 70, happy: 70, clean: 70, health: 90,
           adopted: todayStr(), updated: nowSec(), cared: 0 };
}
function decayPet(pet, now = nowSec()) {
  const steps = Math.floor((now - (pet.updated || now)) / PET_STAT_DROP_SECONDS);
  if (steps <= 0) return;
  pet.updated += steps * PET_STAT_DROP_SECONDS;
  for (const k of ["hunger", "happy", "clean"]) pet[k] = Math.max(0, pet[k] - steps);
  if (pet.hunger < 20 || pet.clean < 15) pet.health = Math.max(0, pet.health - steps);
}
function petMood(p) {
  const low = Math.min(p.hunger, p.happy, p.clean, p.health);
  if (p.health < 40) return "sick, needs the vet";
  if (low >= 75) return "very happy";
  if (low >= 45) return "content";
  if (p.hunger < 45) return "hungry";
  if (p.clean < 45) return "dirty, needs a bath";
  return "lonely, wants to play";
}
function petCarePay(d, pet) {
  d.money = Math.round((d.money + PET_CARE_REWARD) * 100) / 100;
  pet.cared = (pet.cared || 0) + 1;
  d.stats.pet_care_earned = (d.stats.pet_care_earned || 0) + PET_CARE_REWARD;
  return PET_CARE_REWARD;
}
const cap100 = v => Math.min(100, v);
function petVoice(pet, delay = 0) { sfx({ dog: "dog_bark", cat: "cat_meow" }[pet.species] || "pet_eat", delay); }
function selPet() {
  const p = data.pets[Math.min(petSel, data.pets.length - 1)];
  if (!p) say("Adopt a pet from the shelter first.");
  return p;
}
function adopt(a) {
  if (tooDear(`Adopting ${a.name}`, a.fee)) return false;
  data.money -= a.fee;
  data.pets.push(newPet(a));
  data.adopted_names.push(a.name);
  petSel = data.pets.length - 1;
  sfx("pet_adopt"); petVoice(a, 1300);
  notify(`You adopted ${a.name} the ${a.breed} from the animal shelter!`, null);
  return done(`You adopted ${a.name} for ${money(a.fee)}! ${a.about} Welcome home, ${a.name}.`);
}
function carePet(action) {
  const pet = selPet(); if (!pet) return false;
  decayPet(pet);
  const sup = data.pet_supplies, n = pet.name;
  let text;
  if (action === "feed") {
    if (sup.food <= 0) return no("You are out of pet food. Buy a bag at the pet store below.");
    sup.food--; pet.hunger = cap100(pet.hunger + 35);
    text = `You pour food in ${n}'s bowl. ${n} eats every bite.`;
    sfx("pet_bowl"); sfx("pet_eat", 900);
  } else if (action === "treat") {
    if (sup.treats <= 0) return no("You are out of treats. Buy a box at the pet store below.");
    sup.treats--; pet.happy = cap100(pet.happy + 15); pet.hunger = cap100(pet.hunger + 5);
    text = `${n} sits nicely and gobbles up the treat.`;
    sfx("pet_eat");
  } else if (action === "play") {
    pet.happy = cap100(pet.happy + (sup.toy ? 30 : 20));
    text = sup.toy ? `You squeak the toy and ${n} goes wild!` : `You play with ${n}. A squeaky toy from the pet store would make it even more fun.`;
    sfx("pet_toy"); petVoice(pet, 1500);
  } else if (action === "walk") {
    pet.happy = cap100(pet.happy + 20); pet.health = cap100(pet.health + 5);
    if (pet.species === "dog") {
      text = `You clip on the leash and take ${n} for a walk around the block.`;
      for (let i = 0; i < 4; i++) sfx("footstep", i * 420, i % 2 ? -0.3 : 0.3);
      petVoice(pet, 1900);
    } else {
      pet.clean = cap100(pet.clean + 10);
      text = `You brush ${n} gently. ${n} leans into the brush.`;
      petVoice(pet);
    }
  } else {
    pet.happy = cap100(pet.happy + 15);
    text = `You cuddle ${n}. ` + (pet.species === "cat" ? "A happy purr." : `${n} snuggles close.`);
    petVoice(pet);
  }
  const paid = petCarePay(data, pet);
  sfx("cash", 2200);
  return done(`${text} You earned ${money(paid)} for caring for ${n}. ${n} is ${petMood(pet)}.`);
}
function groomPet(g) {
  const pet = selPet(); if (!pet) return false;
  if (tooDear(g.name, g.price)) return false;
  data.money -= g.price;
  pet.clean = cap100(pet.clean + g.clean); pet.happy = cap100(pet.happy + g.happy);
  sfx("groom_bath"); sfx("groom_dryer", 3300); petVoice(pet, 7600);
  const paid = petCarePay(data, pet);
  sfx("cash", 8600);
  return done(`The groomer gives ${pet.name} a ${g.name.toLowerCase()} for ${money(g.price)}. ${pet.name} looks great! You earned ${money(paid)} for caring for your pet.`);
}
function vetPet(v) {
  const pet = selPet(); if (!pet) return false;
  if (tooDear(v.name, v.price)) return false;
  data.money -= v.price;
  pet.health = cap100(pet.health + v.health);
  sfx("door_open"); sfx("baby_heartbeat", 700); petVoice(pet, 2900);
  const paid = petCarePay(data, pet);
  sfx("cash", 3800);
  return done(`The vet does ${pet.name}'s ${v.name.toLowerCase()} for ${money(v.price)}. The vet says ${pet.name} is in ${pet.health >= 75 ? "great" : "better"} health. You earned ${money(paid)} for caring for your pet.`);
}
function buyPetSupply(it) {
  const sup = data.pet_supplies;
  if (it.qty === 1 && sup[it.key]) return no(`You already have the ${it.name.toLowerCase()}.`);
  if (tooDear(it.name, it.price)) return false;
  data.money -= it.price;
  sup[it.key] = (sup[it.key] || 0) + it.qty;
  sfx("cash");
  if (it.key === "toy") sfx("pet_toy", 500);
  return done(`Bought ${it.name} for ${money(it.price)} at the pet store.`);
}
function refreshPets() {
  const sup = data.pet_supplies;
  data.pets.forEach(p => decayPet(p));
  setText("pets-info", `Every time you care for a pet you earn ${money(PET_CARE_REWARD)}. You have earned ${money(data.stats.pet_care_earned || 0)} so far. ` +
    `Supplies: ${sup.food} meals of pet food, ${sup.treats} treats` + (sup.toy ? ", a squeaky toy" : "") + (sup.bed ? ", a pet bed" : "") +
    (sup.leash ? ", a leash" : "") + (sup.litter ? ", a litter box" : "") + ".");
  syncButtons($("pets-list"), data.pets.length ? data.pets.map((p, i) => [p.name,
    `${i === petSel ? "Chosen: " : ""}${p.name}, ${p.breed} ${p.species}: ${petMood(p)}`,
    () => { petSel = i; refreshPets(); say(`${p.name} is ${petMood(p)}. Food ${p.hunger}, happy ${p.happy}, clean ${p.clean}, health ${p.health} out of 100.`); petVoice(p); },
    `Food ${p.hunger}, happy ${p.happy}, clean ${p.clean}, health ${p.health}. Cared for ${p.cared} times.`])
    : [["none", "No pets yet. Adopt one from the shelter below.", () => say("Adopt a pet from the shelter below.")]]);
  syncButtons($("pets-care"), data.pets.length ? [
    ["feed", "Feed", () => carePet("feed")], ["play", "Play", () => carePet("play")],
    ["walk", "Walk or brush", () => carePet("walk")], ["treat", "Give a treat", () => carePet("treat")],
    ["cuddle", "Cuddle", () => carePet("cuddle")]] : []);
  const left = SHELTER_ANIMALS.filter(a => !data.adopted_names.includes(a.name));
  syncButtons($("shelter-list"), left.length ? left.map(a => [a.name, `Adopt ${a.name} (${money(a.fee)})`, () => adopt(a),
    `${a.age} old ${a.breed} ${a.species}. ${a.about}`]) : [["none", "Every animal at the shelter has found a home. Thank you!", () => say("Every animal has a home.")]]);
  syncButtons($("groomer-list"), GROOMER_SERVICES.map(g => [g.id, `${g.name} (${money(g.price)})`, () => groomPet(g)]));
  syncButtons($("vet-list"), VET_SERVICES.map(v => [v.id, `${v.name} (${money(v.price)})`, () => vetPet(v)]));
  syncButtons($("petstore-list"), PET_STORE_ITEMS.map(it => [it.id, `${it.name} (${money(it.price)})`, () => buyPetSupply(it)]));
}

// ---------------------------------------------------------------- everyday life
const DAILY_ROUTINE = [
  { id: "wake", name: "Wake up", sounds: [["alarm_clock", 0], ["light_switch", 2600], ["indoor_step", 3300]], text: "Your alarm clock rings. You stretch, turn on the light, and get out of bed." },
  { id: "bathroom", name: "Use the bathroom", sounds: [["toilet_flush", 0], ["sink_faucet", 7000]], text: "You use the bathroom, flush, and wash your hands." },
  { id: "shower", name: "Take a shower", sounds: [["shower", 0]], text: "You take a nice hot shower with the bathroom fan humming. You feel fresh." },
  { id: "teeth", name: "Brush your teeth", sounds: [["sink_faucet", 0]], text: "You brush your teeth for two minutes and rinse." },
  { id: "dressed", name: "Get dressed", sounds: [["get_dressed", 0]], text: "You slide hangers across the closet rod and pick today's outfit." },
  { id: "vitamins", name: "Take your vitamins", sounds: [["vitamins", 0]], text: "You twist open the bottle and take your daily vitamin with a glass of water." },
  { id: "toast", name: "Make toast", sounds: [["toaster", 0], ["toaster_2", 2500]], text: "You push down the toaster. A minute later it pops up golden brown." },
  { id: "microwave", name: "Microwave a meal", sounds: [["microwave", 0], ["ding", 6200]], text: "You heat up leftovers in the microwave until it beeps.", uses: "groceries" },
  { id: "dishes", name: "Wash the dishes", sounds: [["sink_faucet", 0], ["dishes", 1200], ["dishes", 2600], ["dishes", 3800]], text: "You run the water and wash, rinse, and stack the dishes." },
  { id: "mail", name: "Get the mail", sounds: [["door_open", 0], ["footstep", 900], ["mail_open", 2000], ["page_turn", 2700]], text: "You walk to the mailbox and open today's mail: a few bills and a postcard from Uncle Ray." },
  { id: "trash", name: "Take out the trash", sounds: [["door_open", 0], ["trash_bin", 900], ["door_close", 3600]], text: "You roll the trash bin down to the curb for pickup day." },
  { id: "bed", name: "Go to bed", sounds: [["light_switch_2", 0], ["couch_sit", 900]], text: "You turn off the lights and climb into bed. Good night!" },
];
const CITY_TOWNS = Object.keys(PLACE_SOUNDS).filter(t => PLACE_SOUNDS[t] === "place_city");
function everydayLifeSound(now = new Date(), city = "Maple Ridge", rnd = Math.random) {
  const hour = now.getHours(), wd = (now.getDay() + 6) % 7, month = now.getMonth() + 1;
  let choices = [];
  if ((wd === 6 && hour >= 8 && hour < 12) || ((hour === 12 || hour === 18) && now.getMinutes() < 15)) choices.push(...Array(3).fill("life_church_bells"));
  if (hour >= 8 && hour < 19 && (wd >= 5 || hour >= 15 || hour < 9)) choices.push("life_playground", "life_playground");
  if (hour >= 7 && hour < 22) choices.push(...(CITY_TOWNS.includes(city) ? ["dog_bark", "car_horn"] : ["dog_bark"]));
  if (CITY_TOWNS.includes(city) || (hour >= 6 && hour < 21)) choices.push("life_highway");
  if (month >= 5 && month <= 9 && hour >= 10 && hour < 21) choices.push("life_ac_unit");
  if (hour >= 22 || hour < 6) choices = choices.filter(c => c === "dog_bark" || c === "life_highway");
  if (!choices.length || rnd() < 0.15) return null;
  return choices[Math.floor(rnd() * choices.length)];
}
function routineToday() {
  const r = data.routine;
  if (r.day !== todayStr()) { r.day = todayStr(); r.done = []; }
  return r;
}
function doRoutine(step) {
  if (trip) return no("Finish your drive first.");
  if (!hasResidence()) return no("You need a home first. Rent the Starter Apartment on the Home screen.");
  if (!data.home.inside && step.id !== "mail" && step.id !== "trash") return no("Go inside your home first.");
  if (step.uses === "groceries") {
    if ((data.inventory.groceries || 0) <= 0) return no("Your fridge is empty. Buy groceries at the Mall.");
    data.inventory.groceries--;
  }
  for (const [name, delay] of step.sounds) sfx(name, delay);
  const r = routineToday(), first = !r.done.includes(step.id);
  if (first) r.done.push(step.id);
  let extra = "";
  if (first && r.done.length === DAILY_ROUTINE.length) {
    extra = " That's your whole daily routine done today!";
    addNotification(data, "You finished your whole daily routine today. Nice job!");
  }
  return done(step.text + extra);
}
function routineItems() {
  const r = routineToday();
  return DAILY_ROUTINE.map(s => ["r-" + s.id, (r.done.includes(s.id) ? "Done today: " : "") + s.name, () => doRoutine(s)]);
}
function routineText() {
  const r = routineToday(), left = DAILY_ROUTINE.filter(x => !r.done.includes(x.id)).map(x => x.name.toLowerCase());
  return `Daily routine: ${r.done.length} of ${DAILY_ROUTINE.length} done today.` + (left.length ? ` Still to do: ${left.join(", ")}.` : " All done. Great day!");
}
let everydayTimer = 30, lifeTimer = 0;
function everydayTick(dt) {
  if (trip || !snd() || !data.settings.everyday || data.law.in_jail || !data.driver) return;
  everydayTimer -= dt;
  if (everydayTimer > 0) return;
  everydayTimer = 35 + Math.random() * 55;
  const name = everydayLifeSound(new Date(), data.city);
  if (name) Sfx.play(name, Math.random() * 1.4 - 0.7, data.home.inside ? 0.22 : 0.38);
}

// ---------------------------------------------------------------- start-up and once a minute
function lifeChecks() {
  if (!data.driver) return "";
  if (!data.joined) data.joined = todayStr();
  finishPendingRequests();
  const msg = checkDailyStreak();
  for (const line of hbAutopay(data, todayStr())) notify(line);   // 2.39.0: payment plans
  checkDoorVisitors();                                               // 2.40.0
  checkAiGarage();                                                   // 2.41.0: vehicles from Sona AI
  checkBots();                                                       // 2.41.0: worker and cleaner bots
  checkPregnancyUpdates();
  for (const p of data.pets) {
    decayPet(p);
    const key = `sick_${p.name}_${todayStr()}`;
    if (p.health < 40 && !data.pet_alerts.includes(key)) {
      data.pet_alerts = [...data.pet_alerts, key].slice(-50);
      notify(`${p.name} is not feeling well. Take ${p.name} to the vet on the Pets screen.`);
    }
  }
  save();
  return msg;
}
function lifeTick(dt) {
  everydayTick(dt);
  lifeTimer += dt;
  if (lifeTimer < 60 || !data.driver) return;
  lifeTimer = 0;
  if (Math.random() < 0.08) maybeIncomingRequest();
  const msg = lifeChecks();
  if (msg && !trip) say(msg, false);
  if (!trip && ["pets", "pregnancy", "build", "streak", "home"].includes(page)) refreshAll();
}
function refreshLife() {
  refreshNotifications(); refreshStreak(); refreshPregnancy(); refreshBuild(); refreshPets();
}

if (typeof module !== "undefined") {
  module.exports = { claimDailyStreak, pregnancyProgress, appointmentStatus, babySize, everydayLifeSound, petCarePay,
                     decayPet, newPet, newPregnancy, addNotification, unreadCount, buildStageCost, allHomes, SHELTER_ANIMALS,
                     DAILY_ROUTINE, todayStr, localDate };
}
