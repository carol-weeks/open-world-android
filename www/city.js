/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World 2.11.0 and 2.12.0 for phones and Windows.
 * 2.11.0 Life Update: more majors and jobs, the Daily Journal and Life screen (from LifePulse Atlas),
 * the Town Plaza (hospital, schools, adult classes), friend search and who is online, more farm animals.
 * 2.12.0 City Life: mall stores and Main Street shops, a bank card with a fingerprint PIN, any-amount
 * deposits and withdrawals, job interviews (4 questions, 3 right to be hired), jobs at every kind of
 * place, restaurants, bars and clubs, the airport, train and bus, concerts and movies, places to live
 * and work on the map, the journal's 8 questions, and texting players.
 * The rules match life_world.py and city_life.py in the Linux game; the lists come from
 * life3_data.js and city_data.js, made by tools/export_life.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

// ---------------------------------------------------------------- the lists, merged once
for (const m of [...NEW_MAJORS, ...CITY_MAJORS]) if (!COLLEGE_MAJORS.some(x => x.id === m.id)) COLLEGE_MAJORS.push(m);
for (const r of [...NEW_ROLES, ...CITY_ROLES]) if (!EMPLOYMENT_ROLES.some(x => x.id === r.id)) EMPLOYMENT_ROLES.push(r);
for (const a of NEW_FARM_ANIMALS) if (!FARM_ANIMALS.some(x => x.id === a.id)) FARM_ANIMALS.push(a);

const MESSAGES_KEY = "open-world-messages";
const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const cents = v => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- save data
function newLife() {
  return { energy: 100, mental: 75, health: 100, mood: "", focus: "", credit: 650, life_day: 1, last_bill_day: 0,
           bills: 250, joint: 0, spouse_income: 0, classes_taken: [], school: {}, visits: 0 };
}
function newJournal() { return { days: {}, money_seen: null, earned: {}, spent: {} }; }
function newCityLife() {
  return { card: { has: false, number: "", finger: "", fails: 0, locked: false, purchases: 0 },
           pay_with: "cash", rental: "", owned_items: {}, visits: {}, concerts: [], movies: [], trips: [],
           journal_answers: {}, interviews: { passed: 0, failed: 0 }, unread_told: 0 };
}
newSave = (orig => function () {
  const s = orig();
  s.life = newLife(); s.journal = newJournal(); s.city_life = newCityLife();
  return s;
})(newSave);
load = (orig => function () {
  const d = orig(), b = { life: newLife(), journal: newJournal(), city_life: newCityLife() };
  for (const k in b) {
    if (!d[k] || typeof d[k] !== "object") d[k] = b[k];
    for (const x in b[k]) if (!(x in d[k])) d[k][x] = b[k][x];
  }
  for (const x in b.city_life.card) if (!(x in d.city_life.card)) d.city_life.card[x] = b.city_life.card[x];
  return d;
})(load);

// ---------------------------------------------------------------- the journal (2.11.0)
const quoteFor = day => QUOTES[[...day].reduce((s, c) => s + c.charCodeAt(0), 0) % QUOTES.length];
function hhmm(now = new Date()) { return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`; }
function journalAdd(j, text, kind = "event", now = new Date()) {
  const day = isoDate(now);
  const list = j.days[day] = j.days[day] || [];
  text = String(text).split(/\s+/).join(" ").trim();
  if (!text || (list.length && list[list.length - 1].text === text)) return false;
  list.push({ time: hhmm(now), text, kind });
  if (list.length > 300) list.splice(0, list.length - 300);
  for (const old of Object.keys(j.days).sort().slice(0, -60)) delete j.days[old];
  return true;
}
function moneyTotal() { const b = data.bank || {}; return cents(data.money + (b.checking || 0) + (b.savings || 0)); }
function journalMoney(j, total, now = new Date()) {
  const day = isoDate(now);
  if (j.money_seen === null || j.money_seen === undefined) { j.money_seen = total; return 0; }
  const delta = cents(total - j.money_seen);
  j.money_seen = total;
  if (delta > 0) j.earned[day] = cents((j.earned[day] || 0) + delta);
  else if (delta < 0) j.spent[day] = cents((j.spent[day] || 0) - delta);
  return delta;
}
function journalRecord(text, kind = "event", always = false) {
  if (!data || !data.driver || !data.journal) return;
  if (trip && !always) return;
  if (!always && String(text).length < 25) return;
  journalMoney(data.journal, moneyTotal());
  journalAdd(data.journal, text, kind);
}
say = (orig => function (text, urgent = true) { try { journalRecord(text); } catch (e) { /* never block speech */ } return orig(text, urgent); })(say);

// ---------------------------------------------------------------- LifePulse (2.11.0)
// 2.42.0: said with every message that you are tired.
function energyMeter(value, name = "Energy") { return `${name} meter: ${clamp(Math.floor(value))} of 100.`; }
function useEnergy(life, n) { life.energy = clamp(life.energy - n); if (life.energy < 20) life.mental = clamp(life.mental - 2); }
function restLife(kind) {
  const life = data.life;
  let msg;
  if (kind === "nap") { life.energy = clamp(life.energy + 35); msg = "You took a nap and woke up refreshed."; sfx("couch_sit"); }
  else if (kind === "selfcare") {
    life.mental = clamp(life.mental + 15); life.energy = clamp(life.energy + 10); sfx("shower");
    msg = "You took a warm shower, listened to music and called someone you love. You feel calmer.";
  } else {
    life.mental = clamp(life.mental + 8); life.health = clamp(life.health + 5); life.energy = clamp(life.energy - 5);
    sfx("grass_step"); msg = "You went for a walk around the neighborhood and breathed fresh air.";
  }
  return done(msg);
}
const childYears = k => Math.floor((k.days || 0) / 30);
function childStage(k) {
  const y = childYears(k);
  return y < 1 ? "Newborn" : y < 3 ? "Toddler" : y < 5 ? "Preschooler" : y < 13 ? "School-age child" : y < 18 ? "Teen" : "Grown-up";
}
function careForChildren() {
  const kids = data.children || [];
  if (!kids.length) return no("You do not have any children yet.");
  kids.forEach(k => { k.care = clamp((k.care || 85) + 15, 20, 100); });
  useEnergy(data.life, 10); data.life.mental = clamp(data.life.mental + 4);
  return done(`You fed, bathed, read to and played with ${kids.map(k => k.name).join(", ")}. Everyone is happy and cared for.`);
}
function jointToBank() {
  const life = data.life, b = data.bank, amt = cents(life.joint || 0);
  if (amt <= 0) return no("Your joint household account is empty. When you are married, your spouse adds money every night.");
  if (!b.opened) return no("Open a bank account on the Bank and Phone screen first.");
  life.joint = 0; b.checking = cents(b.checking + amt); bankLog(`Joint household transfer, plus ${money(amt)}`);
  return done(`Moved ${money(amt)} from your joint household account into checking.`);
}
function worshipAtChurch() {
  const life = data.life;
  life.worships = (life.worships || 0) + 1;
  life.mental = clamp(life.mental + 8);
  life.energy = clamp(life.energy - 3);
  sfx("life_church_bells");
  journalAdd(data.journal, `Went to church in ${data.city} to worship and pray.`, "life");
  return done(`You worship the Lord at the church in ${data.city}. You take a quiet moment to pray. Mental health ${life.mental} of 100.`);
}
function refreshChurch() {
  if (!$('church-info')) return;
  setText("church-info", `Church in ${data.city}. You have worshipped ${data.life.worships || 0} ${((data.life.worships || 0) === 1) ? "time" : "times"}.`);
  syncButtons($("church-actions"), [["worship", "Go to church and worship the Lord", worshipAtChurch,
    "Listen to the church bells, pray, and take a quiet moment." ]]);
}
function refreshFamily() {
  if (!$('family-info')) return;
  const life = data.life, children = data.children || [];
  const relatives = [data.spouse ? `Spouse: ${data.spouse}` : "No spouse yet"];
  relatives.push(children.length ? `Children: ${children.map(k => `${k.name}, ${childStage(k).toLowerCase()}, care ${k.care || 85} of 100`).join("; ")}` : "No children yet");
  setText("family-info", `${relatives.join(". ")}. Joint household account: ${money(life.joint || 0)}. ` +
    (data.spouse ? "Your spouse contributes to the joint account during the end of day check-in." : "Marriage unlocks a joint household account; meet friends and marry on the Friends screen."));
  const actions = [];
  if (data.spouse) actions.push(["joint-transfer", "Move joint account money to checking", jointToBank]);
  if (children.length) actions.push(["care-children", "Care for my children", careForChildren]);
  if (!actions.length) actions.push(["family-info", "Read about starting a family", () => say("Make friends on the Friends screen. A marriage license is available at the Store or Courthouse. After marriage, start a family on the Pregnancy screen." )]);
  syncButtons($("family-actions"), actions);
}
function endOfDay() {
  askQuiz("End of day check-in", "Two questions to finish your day.", [
    { q: "How did today feel?", options: MOODS }, { q: "What will you focus on tomorrow?", options: FOCUSES }],
  ([m, f]) => {
    const life = data.life, mood = MOODS[m], focus = FOCUSES[f], day = todayStr(), lines = [];
    life.mood = mood; life.focus = focus;
    if (m === 0) life.mental = clamp(life.mental + 10);
    if (m === MOODS.length - 1) life.mental = clamp(life.mental - 5);
    if (focus === "Rest and self-care") life.mental = clamp(life.mental + 12);
    life.energy = 100;
    if (data.spouse) {
      let pay = life.spouse_income || 140;
      if (focus === "Family and parenting") pay = Math.round(pay * 1.05);
      life.joint = cents((life.joint || 0) + pay);
      lines.push(`${data.spouse} texted you goodnight and added ${money(pay)} to your joint household account.`);
    }
    for (const k of data.children || []) {
      k.care = clamp((k.care || 85) - 8, 20, 100); k.days = (k.days || 0) + 1;
      const st = childStage(k);
      if (st !== k.stage) { k.stage = st; lines.push(`${k.name} is now a ${st.toLowerCase()}!`); }
    }
    life.life_day = (life.life_day || 1) + 1;
    if (life.life_day - (life.last_bill_day || 0) >= MONTHLY_BILL_DAYS) {
      life.last_bill_day = life.life_day;
      const bill = life.bills || 250, b = data.bank;
      let paid = false;
      if (b.opened && b.checking >= bill) { b.checking = cents(b.checking - bill); bankLog(`Monthly bills, minus ${money(bill)}`); paid = true; }
      else if (data.money >= bill) { data.money = cents(data.money - bill); paid = true; }
      life.credit = clamp(life.credit + (paid ? 5 : -25), CREDIT_MIN, CREDIT_MAX);
      lines.push(paid ? `Your monthly bills of ${money(bill)} were paid on time. Credit score ${life.credit}.`
                      : `You could not pay your monthly bills. Your credit score dropped to ${life.credit}.`);
    }
    const j = data.journal;
    journalMoney(j, moneyTotal());
    const earned = j.earned[day] || 0, spent = j.spent[day] || 0;
    journalAdd(j, `End of day check-in. Mood: ${mood}. Tomorrow's focus: ${focus}. Earned ${money(earned)}, spent ${money(spent)}.`, "checkin");
    sfx("alarm_clock");
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    return done(`Good night! Today you earned ${money(earned)} and spent ${money(spent)}. You felt ${mood.toLowerCase()}. ` +
                `Tomorrow's focus: ${focus.toLowerCase()}. ${lines.join(" ")} Quote for tomorrow: ${quoteFor(isoDate(tomorrow))}`);
  }, "lifepulse");
}
function writeNote() {
  const t = $("journal-note").value.trim();
  if (!t) return no("Type a note in the box first.");
  journalAdd(data.journal, "My note: " + t, "note");
  $("journal-note").value = "";
  return done("Your note is in today's journal.");
}
function journalQuestions(earned, spent) {
  const e = data.employment || {}, job = e.hired ? e.role_title : "";
  const people = [];
  if (data.spouse) people.push(`My spouse, ${data.spouse}`);
  if ((data.children || []).length) people.push("My children, " + data.children.slice(0, 3).map(k => k.name).join(" and "));
  if ((data.friends || []).length) people.push("My friends, like " + data.friends[0]);
  people.push("My coworkers", "Mostly myself, and that was nice");
  const work = (job ? [`I worked as a ${job} and it went well`, `Work as a ${job} was busy and tiring`] : ["I am still looking for the right job"])
    .concat(["I took the day off", "I drove deliveries on the road"]);
  return [
    { q: "How did your day go overall?", options: ["Great, it was a wonderful day", "Good, mostly happy", "Okay, a normal day", "Hard, it was a tough day"] },
    { q: "How was work today?" + (job ? ` You are a ${job}.` : ""), options: work.slice(0, 4) },
    { q: "What did you learn today?", options: ["Something new at college or in a class", "A new skill at work", "Something about money and saving", "Something about the people around me"] },
    { q: "Who did you spend the most time with today?", options: people.slice(0, 4) },
    { q: "What did you eat today?", options: ["A meal at a restaurant", "Home cooking from my fridge", "Fast food or the food court", "Not much, I skipped meals"] },
    { q: `Today you earned ${money(earned)} and spent ${money(spent)}. How do you feel about your money?`, options: ["I saved more than I spent", "I only bought what I needed", "I treated myself today", "I need to make a budget"] },
    { q: "What was the best part of your day?", options: ["Work or school", "Time with family and friends", "A meal out, shopping, a movie or a concert", "Resting at home or a trip to another town"] },
    { q: "What will you do tomorrow?", options: ["Work hard and earn money", "Study and learn", "Spend time with family and friends", "Rest and recharge"] },
  ];
}
function answerJournalQuestions() {
  const j = data.journal, day = todayStr();
  journalMoney(j, moneyTotal());
  const qs = journalQuestions(j.earned[day] || 0, j.spent[day] || 0);
  askQuiz("Today's 8 questions", "Answer 8 questions about your day. Choose the answer that fits best.", qs, choices => {
    const answers = qs.map((q, i) => ({ q: q.q, a: q.options[choices[i]] }));
    data.city_life.journal_answers[day] = answers;
    for (const old of Object.keys(data.city_life.journal_answers).sort().slice(0, -60)) delete data.city_life.journal_answers[old];
    data.life.mental = clamp(data.life.mental + 3 + (JOURNAL_MENTAL[String(choices[0])] || 0));
    const story = answers.map(a => a.a + ".").join(" ");
    journalAdd(j, "Today's 8 questions answered: " + story, "checkin");
    sfx("class_writing");
    return done("Your answers are saved in today's journal. " + story);
  }, "lifepulse");
}
function refreshLifePulse() {
  if (!$("lp-info")) return;
  const j = data.journal, life = data.life, day = todayStr();
  journalMoney(j, moneyTotal());
  setText("lp-info", `Quote of the day: ${quoteFor(day)} Earned today: ${money(j.earned[day] || 0)}. Spent today: ${money(j.spent[day] || 0)}. ` +
    `Energy ${life.energy} of 100. Health ${life.health}. Mental health ${life.mental}. Credit score ${life.credit}. ` +
    `Monthly bills ${money(life.bills)}, paid every 30 days at the end of a day. ` +
    (data.spouse ? `Married to ${data.spouse}; joint household account ${money(life.joint || 0)}. ` : "Single. ") +
    ((data.children || []).length ? "Children: " + data.children.map(k => `${k.name}, ${childStage(k).toLowerCase()}, care ${k.care || 85}`).join("; ") + "." : "No children yet."));
  const lines = (j.days[day] || []).map(e => `${e.time} ${e.text}`);
  setText("journal-today", lines.length ? lines.slice(-30).join(" | ") : "Nothing written yet. Play, work, shop, or write a note, and it shows up here.");
  const ans = data.city_life.journal_answers[day] || [];
  setText("journal-answers", ans.length ? ans.map((a, i) => `${i + 1}. ${a.q} ${a.a}.`).join(" ") : "Not answered yet today.");
  syncButtons($("lp-actions"), [
    ["q8", "Answer today's 8 questions", answerJournalQuestions, "Multiple choice, about your day, your job and more"],
    ["note", "Save my journal note", writeNote],
    ["sum", "Read today's summary", () => say(`Today you earned ${money(j.earned[day] || 0)} and spent ${money(j.spent[day] || 0)}. ` +
      `Your journal has ${(j.days[day] || []).length} entries today. Energy ${life.energy}, mental health ${life.mental}.`)],
    ["nap", "Take a nap", () => restLife("nap")], ["self", "Self-care time", () => restLife("selfcare")],
    ["walk", "Go for a walk", () => restLife("walk")], ["kids", "Care for my children", careForChildren],
    ["joint", "Move joint account money to the bank", jointToBank], ["eod", "End my day", endOfDay, "Your mood and tomorrow's focus"],
  ]);
}

// ---------------------------------------------------------------- Town Plaza (2.11.0)
function schoolFor(k) { const y = childYears(k); return SCHOOLS.find(s => s.min_age <= y && y < s.max_age) || null; }
function hospitalVisit(s) {
  const kids = data.children || [];
  if (s.children && !kids.length) return no("You do not have any children yet.");
  checkout(s.price, s.name, () => {
    const life = data.life;
    life.health = clamp(life.health + s.health); life.mental = clamp(life.mental + s.mental); life.visits = (life.visits || 0) + 1;
    if (s.id === "er") data.combat.hp = data.combat.max_hp;
    if (s.children) kids.forEach(k => { k.care = clamp((k.care || 85) + 10, 20, 100); });
    sfx(s.id === "er" ? "siren" : "vitamins");
    return done(`${s.name} at ${HOSPITAL.name}. ${s.result}` + paidNote());
  });
}
function enrollChildren() {
  const kids = data.children || [];
  if (!kids.length) return no("You do not have any children to enroll yet.");
  const out = kids.map(k => {
    const s = schoolFor(k);
    if (s) { data.life.school[k.name] = s.id; return `${k.name} is enrolled at ${s.name}`; }
    return `${k.name} is ${childStage(k).toLowerCase()}, so not in school yet`;
  });
  sfx("class_bell");
  return done(out.join(". ") + ".");
}
function adultClass(c) {
  const go = () => {
    const life = data.life;
    life.mental = clamp(life.mental + c.mental);
    if (!life.classes_taken.includes(c.id)) life.classes_taken.push(c.id);
    if (c.id === "budgeting") life.credit = clamp(life.credit + 10, CREDIT_MIN, CREDIT_MAX);
    sfx("class_writing");
    return done(`You took ${c.name} at the adult education center. You learned: ${c.learn}` + paidNote());
  };
  return c.price ? checkout(c.price, c.name, go) : go();
}
function refreshTown() {
  if (!$("town-info")) return;
  const life = data.life, kids = data.children || [];
  setText("town-info", `Health ${life.health} of 100, mental health ${life.mental}. Hospital visits: ${life.visits || 0}. ` +
    "Schools: " + SCHOOLS.map(s => {
      const pupils = kids.filter(k => life.school[k.name] === s.id).map(k => k.name);
      return `${s.name} in ${s.city}, ages ${s.min_age} to ${s.max_age - 1}${pupils.length ? ", your children here: " + pupils.join(", ") : ""}`;
    }).join("; ") + ".");
  syncButtons($("town-actions"), [
    ...HOSPITAL.services.map(s => [`h-${s.id}`, `${s.name} (${money(s.price)})`, () => hospitalVisit(s)]),
    ["enroll", "Enroll my children in school", enrollChildren],
    ["event", "Go to a school event", () => {
      if (!kids.some(k => life.school[k.name])) return no("Enroll your children in school first.");
      life.mental = clamp(life.mental + 6); kids.forEach(k => { k.care = clamp((k.care || 85) + 8, 20, 100); });
      sfx("applause");
      return done(["You watched the school concert and clapped the loudest.", "You met the teacher, who said your child is kind and works hard.",
                   "You helped at the school bake sale and cheered at field day."][Math.floor(Math.random() * 3)]);
    }],
    ...ADULT_CLASSES.map(c => [`c-${c.id}`, `Adult class: ${c.name} (${c.price ? money(c.price) : "free"})`, () => adultClass(c)]),
  ]);
}

// ---------------------------------------------------------------- questions screen (interviews, journal, fingerprint)
let quiz = null;
function askQuiz(title, intro, questions, onDone, back) {
  quiz = { title, intro, questions, onDone, back: back || page, choices: [] };
  quizAsk();
}
function quizAsk() {
  const z = quiz, n = z.choices.length, q = z.questions[n];
  show("quiz", false);
  const head = z.questions.length > 1 ? `${z.title}, question ${n + 1} of ${z.questions.length}: ${q.q}` : `${z.title}: ${q.q}`;
  setText("quiz-title", head);
  syncButtons($("quiz-choices"), [...q.options.map((o, i) => [`z${n}-${i}`, `${String.fromCharCode(65 + i)}. ${o}`, () => quizAnswer(i)]),
    ["cancel", "Cancel", () => { const b = quiz.back; quiz = null; show(b, false); say("Cancelled."); }]]);
  $("quiz-title").tabIndex = -1;
  $("quiz-title").focus();
  say((n === 0 && z.intro ? z.intro + " " : "") + head + " " + q.options.map((o, i) => `${String.fromCharCode(65 + i)}: ${o}.`).join(" "));
}
function quizAnswer(i) {
  const z = quiz;
  z.choices.push(i);
  if (z.choices.length < z.questions.length) return quizAsk();
  quiz = null;
  show(z.back, false);
  return z.onDone(z.choices);
}

// ---------------------------------------------------------------- paying: cash or bank card
function cardPay(amount, finger, what) {
  const b = data.bank, card = data.city_life.card;
  amount = cents(amount);
  if (!card.has) return [false, "You do not have a bank card yet. Get one on the Bank and Phone screen."];
  if (card.locked) return [false, "Your bank card is locked after too many wrong fingerprints. Unlock it on the Bank and Phone screen."];
  if (finger !== card.finger) {
    card.fails = (card.fails || 0) + 1;
    if (card.fails >= CARD_TRIES) { card.locked = true; return [false, "Fingerprint not recognized. Your card is now locked for safety. Unlock it on the Bank and Phone screen."]; }
    const left = CARD_TRIES - card.fails;
    return [false, `Fingerprint not recognized. ${left} ${left === 1 ? "try" : "tries"} left before the card locks.`];
  }
  if ((b.checking || 0) + 1e-9 < amount) return [false, `Card declined. ${what} costs ${money(amount)} and checking has ${money(b.checking || 0)}.`];
  card.fails = 0; card.purchases = (card.purchases || 0) + 1;
  b.checking = cents(b.checking - amount);
  bankLog(`Card purchase, ${what}, minus ${money(amount)}`);
  return [true, `Fingerprint accepted. Paid ${money(amount)} by card.`];
}
let lastPaidByCard = false;
function checkout(price, what, then) {
  price = cents(price);
  const cl = data.city_life;
  if (cl.pay_with === "card" && price > 0) {
    if (!cl.card.has) return no("You do not have a bank card yet. Get one on the Bank and Phone screen, or switch Pay with to cash.");
    if (cl.card.locked) { sfx("fingerprint_denied"); return no("Your bank card is locked. Unlock it on the Bank and Phone screen."); }
    sfx("card_tap");
    askQuiz("Fingerprint PIN", `Pay ${money(price)} for ${what} by bank card. Place your fingerprint PIN finger on the reader.`,
      [{ q: "Which finger do you scan?", options: FINGERS }], ([f]) => {
        const [ok, msg] = cardPay(price, FINGERS[f], what);
        sfx(ok ? "fingerprint_scan" : "fingerprint_denied");
        if (!ok) { save(); refreshAll(); return no(msg); }
        lastPaidByCard = true;
        return then();
      });
    return true;
  }
  if (tooDear(what, price)) return false;
  data.money = cents(data.money - price);
  lastPaidByCard = false;
  return then();
}
function paidNote() {
  const card = lastPaidByCard;
  lastPaidByCard = false;
  return card ? ` Paid by card. Checking ${money(data.bank.checking)}.` : ` ${money(data.money)} cash left.`;
}
function payWithItem() {
  const card = data.city_life.pay_with === "card";
  return ["paywith", `Pay with: ${card ? "bank card" : "cash"}. Tap to switch to ${card ? "cash" : "bank card"}`, () => {
    const cl = data.city_life;
    cl.pay_with = cl.pay_with === "card" ? "cash" : "card";
    if (cl.pay_with === "card" && !cl.card.has) return done("You will pay with your bank card, but you do not have one yet. Get one on the Bank and Phone screen.");
    return done(cl.pay_with === "card" ? "You will pay with your bank card." : "You will pay with cash.");
  }];
}

// ---------------------------------------------------------------- shops
const shopOpen = { mall: null, store: null };
function applyItem(store, it) {
  const life = data.life, cl = data.city_life, notes = [];
  const key = `${store.id}:${it.name}`;
  cl.owned_items[key] = (cl.owned_items[key] || 0) + 1;
  for (const s of ["energy", "health", "mental"]) if (it[s]) life[s] = clamp(life[s] + it[s]);
  if (it.mental) notes.push("You feel happier");
  if (it.health) notes.push("good for your health");
  if (it.energy) notes.push("more energy");
  if (it.furniture) {
    const fid = "cl_" + store.id + "_" + it.name.toLowerCase().replace(/ /g, "_");
    data.home.furniture = data.home.furniture || [];
    if (!data.home.furniture.includes(fid)) data.home.furniture.push(fid);
    notes.push("delivered to your home");
  }
  if (it.care && (data.children || []).length) {
    data.children.forEach(k => { k.care = clamp((k.care || 85) + it.care, 20, 100); });
    notes.push("your children love it");
  }
  if (it.drinks) { data.inventory.drinks = (data.inventory.drinks || 0) + it.drinks; notes.push(`${it.drinks} drinks in your fridge`); }
  if (it.gift) { data.inventory.gifts = (data.inventory.gifts || 0) + 1; notes.push("saved as a gift you can give"); }
  return notes.join(", ");
}
function buyShopItem(store, it) {
  if (!notHandcuffed()) return false;
  return checkout(it.price, `${it.name} at ${store.name}`, () => {
    const eff = applyItem(store, it);
    sfx("cash"); sfx(store.sound || "shopping_bag", 450);
    return done(`You bought ${it.name} at ${store.name} for ${money(it.price)}. ` + (eff ? eff[0].toUpperCase() + eff.slice(1) + "." : "") + paidNote());
  });
}
function refreshShops(key, stores, boxId) {
  const box = $(boxId);
  if (!box) return;
  const open = stores.find(s => s.id === shopOpen[key]);
  if (!open) {
    syncButtons(box, [payWithItem(), ...stores.map(s => [`s-${s.id}`, `${s.name} (${s.kind})`, () => {
      shopOpen[key] = s.id; sfx("shop_bell"); refreshAll(); say(`You walk into ${s.name}. ${s.items.length} items for sale.`);
      const first = box.querySelector("button"); if (first) first.focus();
    }])]);
    return;
  }
  const owned = data.city_life.owned_items;
  syncButtons(box, [["back", `Leave ${open.name}`, () => { shopOpen[key] = null; sfx("door_close"); refreshAll(); say("Back in the hallway. Choose another shop."); }],
    payWithItem(),
    ...open.items.map((it, i) => [`i-${open.id}-${i}`, `Buy ${it.name} (${money(it.price)})`, () => buyShopItem(open, it),
      it.desc + ((owned[`${open.id}:${it.name}`] || 0) ? ` You have bought ${owned[`${open.id}:${it.name}`]}.` : "")])]);
}

// ---------------------------------------------------------------- restaurants, bars and clubs
let venueOpen = null;
function orderFood(v, m) {
  if (!notHandcuffed()) return false;
  return checkout(m[1], `${m[0]} at ${v.name}`, () => {
    const [name, price, about, energy, health, mental, alcohol] = m, life = data.life, cl = data.city_life;
    life.energy = clamp(life.energy + energy); life.health = clamp(life.health + health); life.mental = clamp(life.mental + mental);
    cl.visits[v.id] = (cl.visits[v.id] || 0) + 1;
    let msg = about;
    if (alcohol) {
      data.inventory.buzz = (data.inventory.buzz || 0) + 1;
      msg += " Please do not drive after drinking. Take a taxi, a bus or the train.";
      if (data.inventory.buzz >= 3) msg += " You have had enough for tonight. Have some water.";
    }
    sfx("cash");
    if (alcohol || v.kind !== "restaurant") { sfx("glass_clink", 500); sfx("drink", 1100); } else { sfx("silverware", 500); sfx("eat_meal", 1100); }
    return done(`You ordered ${name} at ${v.name} for ${money(price)}. ${msg}` + paidNote());
  });
}
function refreshRestaurants() {
  if (!$("rest-list")) return;
  const life = data.life;
  setText("rest-info", `${RESTAURANTS.filter(v => v.kind === "restaurant").length} restaurants and ${RESTAURANTS.filter(v => v.kind !== "restaurant").length} bars and clubs. ` +
    `Energy ${life.energy}, health ${life.health}, mental health ${life.mental}. Cash ${money(data.money)}.`);
  const v = RESTAURANTS.find(x => x.id === venueOpen);
  if (!v) {
    syncButtons($("rest-list"), [payWithItem(), ...RESTAURANTS.map(x => [`v-${x.id}`, `${x.name}: ${x.cuisine}`, () => {
      venueOpen = x.id;
      sfx("door_open");
      setTimeout(() => { if (snd() && page === "restaurants") Sfx.scene("room", x.kind === "club" ? "club_music" : x.kind === "bar" ? "bar_crowd" : "restaurant", 0.3, true); }, 500);
      refreshAll();
      say(`${x.name} in ${x.city}, ${x.cuisine}. ${{ restaurant: "A host smiles and seats you", bar: "The bartender waves you over", club: "The bouncer checks your ID and the music thumps" }[x.kind]}. ${x.menu.length} things on the menu.`);
      const first = $("rest-list").querySelector("button"); if (first) first.focus();
    }, `${x.kind === "restaurant" ? "Restaurant" : x.kind === "bar" ? "Bar" : "Dance club"} in ${x.city}`])]);
    return;
  }
  syncButtons($("rest-list"), [["back", `Leave ${v.name}`, () => { venueOpen = null; sfx("door_close"); refreshAll(); say("Choose another place."); }],
    payWithItem(),
    ...v.menu.map((m, i) => [`m-${v.id}-${i}`, `Order ${m[0]} (${money(m[1])})`, () => orderFood(v, m), m[2] + (m[6] ? " Contains alcohol, 21 and over." : "")]),
    ["enjoy", "Enjoy the place", () => {
      data.life.mental = clamp(data.life.mental + 5);
      if (v.kind === "club") { data.life.energy = clamp(data.life.energy - 8); data.life.health = clamp(data.life.health + 2); }
      sfx(v.kind === "club" ? "club_music" : v.kind === "bar" ? "glass_clink" : "restaurant");
      return done(`${VENUE_ACTIONS[v.kind]} ${v.name} is a great place to unwind.`);
    }],
    ["taxi", "Call a taxi home ($20)", () => checkout(20, "a taxi ride home", () => {
      data.inventory.buzz = 0; sfx("car_horn"); sfx("door_close", 700);
      return done("A taxi picked you up and drove you home safely. Good choice!" + paidNote());
    })]]);
}

// ---------------------------------------------------------------- airport, train and bus
let stationOpen = null;
function travelOptions(m, here) {
  if (!m.stations) return Object.keys(CITIES).filter(c => c !== here);
  if (!m.stations.includes(here)) return [];
  return m.stations.filter(c => c !== here);
}
const fare = (m, km) => cents(m.base + m.per_km * km);
const travelMinutes = (m, km) => Math.max(10, Math.round(km / m.kmh * 60 + (m.id === "air" ? 45 : 5)));
function travelTo(m, dest) {
  if (trip) return no("Finish or abandon your delivery first.");
  if (!notHandcuffed()) return false;
  const here = data.city, km = cityDistance(here, dest);
  return checkout(fare(m, km), `a ${m.short} ticket to ${dest}`, () => {
    data.city = dest;
    data.city_life.trips.push({ mode: m.id, from: here, to: dest, day: todayStr() });
    data.city_life.trips = data.city_life.trips.slice(-50);
    data.inventory.buzz = 0;
    newJobs();
    Sfx.hush("room");
    if (m.id === "air") { sfx("airport"); sfx("plane_takeoff", 2600); sfx("plane_land", 6000); } else sfx(m.sounds[0]);
    setTimeout(() => { if (snd() && !trip) Sfx.scene("room", PLACE_SOUNDS[data.city] || "outdoors", 0.26, true); }, 8000);
    const ride = { air: "You checked in, went through security, boarded at the gate, and flew",
                   train: "You waited on the platform, the train pulled in, and you rode",
                   bus: "You paid the driver, found a window seat, and rode" }[m.id];
    return done(`${ride} ${km} km from ${here} to ${dest} in about ${travelMinutes(m, km)} minutes. Welcome to ${dest}! The job board has new jobs here.` + paidNote());
  });
}
function refreshTravel() {
  if (!$("travel-list")) return;
  const here = data.city, m = TRAVEL.find(x => x.id === stationOpen);
  setText("travel-info", `You are in ${here}. Trips taken: ${data.city_life.trips.length}. Cash ${money(data.money)}.` +
    (m ? ` ${m.name}: ${m.about}` : " Choose the airport, the train station or the bus station."));
  if (!m) {
    syncButtons($("travel-list"), TRAVEL.map(x => [`t-${x.id}`, x.name, () => {
      stationOpen = x.id; if (snd()) Sfx.scene("room", x.sounds[0], 0.3, true); refreshAll();
      const n = travelOptions(x, data.city).length;
      say(`${x.name}. ${x.about} ` + (n ? `${n} places to go from ${data.city}.` : `There is no ${x.short} stop in ${data.city}. Take the bus to a city that has one.`));
      const first = $("travel-list").querySelector("button"); if (first) first.focus();
    }, `Stops in ${x.stations ? x.stations.join(", ") : "every town"}`]));
    return;
  }
  const dests = travelOptions(m, here);
  syncButtons($("travel-list"), [["back", `Leave the ${m.short} station`, () => { stationOpen = null; refreshAll(); say("Choose a station."); }],
    payWithItem(),
    ...(dests.length ? dests.map(c => {
      const km = cityDistance(here, c);
      return [`d-${m.id}-${c}`, `${m.short === "plane" ? "Fly" : "Ride"} to ${c} (${money(fare(m, km))})`, () => travelTo(m, c), `${km} km, about ${travelMinutes(m, km)} minutes`];
    }) : [["none", `No ${m.short} stop in ${here}`, () => say(`Take the bus to a city with a ${m.short} stop first.`)]])]);
}

// ---------------------------------------------------------------- concerts and movies
let snackPick = -1;
function refreshFun() {
  if (!$("fun-list")) return;
  const cl = data.city_life;
  setText("fun-info", `Concerts seen: ${cl.concerts.length}. Movies seen: ${cl.movies.length}. Mental health ${data.life.mental}. Cash ${money(data.money)}. ` +
    `Snack with your movie: ${snackPick < 0 ? "none" : SNACKS[snackPick][0]}.`);
  syncButtons($("fun-list"), [payWithItem(),
    ...CONCERTS.map(c => [`c-${c.id}`, `Concert: ${c.artist}, ${c.genre} (${money(c.price)})`, () => {
      if (!notHandcuffed()) return false;
      return checkout(c.price, `a ticket to ${c.artist}`, () => {
        data.life.mental = clamp(data.life.mental + 15); data.life.energy = clamp(data.life.energy - 15);
        cl.concerts.push(c.id); cl.concerts = cl.concerts.slice(-50);
        Sfx.hush("room"); sfx("concert_crowd"); sfx("applause", 6500);
        return done(`You saw ${c.artist} live at ${c.venue}. ${c.about} The crowd cheered for an encore. What a night!` + paidNote());
      });
    }, `At ${c.venue}. ${c.about}`]),
    ["snack", `Movie snack: ${snackPick < 0 ? "none" : SNACKS[snackPick][0]}. Tap to change`, () => {
      snackPick = snackPick + 1 >= SNACKS.length ? -1 : snackPick + 1;
      refreshFun(); say(snackPick < 0 ? "No snack." : `${SNACKS[snackPick][0]}, ${money(SNACKS[snackPick][1])}.`);
    }],
    ...MOVIES.map(m => [`m-${m.id}`, `Movie: ${m.title} (${money(m.price)})`, () => {
      if (!notHandcuffed()) return false;
      const snack = snackPick >= 0 ? SNACKS[snackPick] : null;
      return checkout(m.price + (snack ? snack[1] : 0), `a ticket to ${m.title}` + (snack ? ` and ${snack[0].toLowerCase()}` : ""), () => {
        data.life.mental = clamp(data.life.mental + 10); data.life.energy = clamp(data.life.energy - 5);
        cl.movies.push(m.id); cl.movies = cl.movies.slice(-50);
        Sfx.hush("room"); if (snack) sfx("popcorn"); sfx("cinema", 1500);
        return done(`You watched ${m.title}, a ${m.genre} rated ${m.rating}, ${m.minutes} minutes. ${m.about}` +
                    (snack ? ` You enjoyed ${snack[0].toLowerCase()}.` : "") + " Audio description and captions were available." + paidNote());
      });
    }, `${m.genre}, rated ${m.rating}, ${m.minutes} minutes. ${m.about}`])]);
}

// ---------------------------------------------------------------- jobs: categories and interviews
let jobCat = "all";
const roleField = r => r.field || OLD_ROLE_FIELDS[r.id] || "general";
const roleCategory = r => r.category || OLD_ROLE_CATEGORIES[r.id] || "trades";
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function interviewQuestions(r) {
  let pool = shuffle([...(INTERVIEW[roleField(r)] || [])]).slice(0, 4);
  if (pool.length < 4) pool = pool.concat(shuffle([...INTERVIEW.general]).slice(0, 4 - pool.length));
  return pool.map(q => { const order = shuffle([0, 1, 2, 3]); return { q: q[0], options: order.map(i => q[1 + i]), answer: order.indexOf(0) }; });
}
getHired = (orig => function (r) {
  if (!notHandcuffed()) return false;
  if (!hasDegreeForRole(data, r)) return orig(r);
  const qs = interviewQuestions(r);
  askQuiz(`Job interview for ${r.title}`, `Job interview for ${r.title} at ${r.employer}. Answer 4 questions. Get 3 or more right and you are hired.`, qs, choices => {
    const right = qs.filter((q, i) => choices[i] === q.answer).length, passed = right >= 3;
    data.city_life.interviews[passed ? "passed" : "failed"] += 1;
    const missed = qs.filter((q, i) => choices[i] !== q.answer).slice(0, 2).map(q => `${q.q} The best answer is: ${q.options[q.answer]}.`).join(" ");
    const note = `You answered ${right} of 4 interview questions correctly. ${missed ? missed + " " : ""}`;
    if (!passed) { sfx("bank_denied"); return done(note + `You need 3 to be hired as a ${r.title}. Study up and apply again.`); }
    Object.assign(data.employment, { hired: true, role_id: r.id, role_title: r.title, employer: r.employer, pay: r.pay });
    sfx("job_hired");
    return done(note + `You're hired as a ${r.title} at ${r.employer}, paying ${money(degreePay(data, r.pay))} per shift!`);
  });
  return true;
})(getHired);
refreshWork = (orig => function () {
  orig();
  const box = $("work-cats");
  if (!box) return;
  syncButtons(box, [[`cat`, `Showing jobs at: ${JOB_CATEGORIES.find(c => c[0] === jobCat)[1]}. Tap to change`, () => {
    const i = JOB_CATEGORIES.findIndex(c => c[0] === jobCat);
    jobCat = JOB_CATEGORIES[(i + 1) % JOB_CATEGORIES.length][0];
    refreshAll();
    say(`${JOB_CATEGORIES.find(c => c[0] === jobCat)[1]}: ${EMPLOYMENT_ROLES.filter(r => jobCat === "all" || roleCategory(r) === jobCat).length} jobs.`);
  }]]);
  if (jobCat !== "all") {
    for (const b of [...$("work-list").children]) {
      const r = EMPLOYMENT_ROLES.find(x => x.id === b.dataset.key);
      if (r && roleCategory(r) !== jobCat) b.remove();
    }
  }
})(refreshWork);
workShift = (orig => function () {
  const before = data.employment.shifts;
  const res = orig();
  if (data.employment.shifts > before) {
    useEnergy(data.life, 15);
    if (data.life.energy < 20) say(`You are worn out. ${energyMeter(data.life.energy)} Take a nap on the Daily Journal and Life screen.`, false);
    save();
  }
  return res;
})(workShift);

// ---------------------------------------------------------------- bank: any amount, card, texting
function parseAmount(text) {
  const t = String(text).trim().replace(/[$,\s]/g, "");
  if (!t || !/^\d*\.?\d+$/.test(t)) return null;
  const v = cents(parseFloat(t));
  return v > 0 && v <= 1e9 ? v : null;
}
function bankAny(kind) {
  const b = data.bank;
  if (!b.opened) { sfx("bank_denied"); return no("Open your bank account first. You need a place to live and a job."); }
  const amt = parseAmount($("bank-amount").value);
  if (amt === null) return no("Type an amount of money in the box, like 250 or 1200.50.");
  const from = { deposit: [data, "money"], withdraw: [b, "checking"], save: [b, "checking"], unsave: [b, "savings"] }[kind];
  const to = { deposit: [b, "checking"], withdraw: [data, "money"], save: [b, "savings"], unsave: [b, "checking"] }[kind];
  const names = { money: "cash", checking: "checking", savings: "savings" };
  if (amt > from[0][from[1]] + 1e-9) { sfx("bank_denied"); return no(`You only have ${money(from[0][from[1]])} in ${names[from[1]]}.`); }
  from[0][from[1]] = cents(from[0][from[1]] - amt);
  to[0][to[1]] = cents(to[0][to[1]] + amt);
  const label = { deposit: "Deposit", withdraw: "Withdrawal", save: "Moved to savings", unsave: "Moved from savings" }[kind];
  bankLog(`${label}, ${money(amt)}`);
  $("bank-amount").value = "";
  sfx("bank_atm");
  return done(`${label}: ${money(amt)}. Cash ${money(data.money)}, checking ${money(b.checking)}, savings ${money(b.savings)}.`);
}
function getCard() {
  if (!data.bank.opened) { sfx("bank_denied"); return no("Open your bank account first, then you can get a bank card."); }
  askQuiz("Bank card", "Choose the finger you will scan every time you pay by card. Keep it secret.", [{ q: "Which finger is your fingerprint PIN?", options: FINGERS }], ([f]) => {
    const card = data.city_life.card;
    if (!card.number) card.number = "4" + Array.from({ length: 15 }, () => Math.floor(Math.random() * 10)).join("");
    Object.assign(card, { has: true, finger: FINGERS[f], fails: 0, locked: false });
    data.city_life.pay_with = "card";
    bankLog("Bank card issued with fingerprint PIN");
    sfx("fingerprint_scan"); sfx("fingerprint_scan", 600); sfx("bank_open", 1300);
    return done(`The teller scanned your finger twice to register it. Your bank card ending in ${card.number.slice(-4)} is ready. ` +
                `Your fingerprint PIN is your ${FINGERS[f].toLowerCase()}. Pay with is now set to your bank card.`);
  });
}
function unlockCard() {
  const card = data.city_life.card;
  if (!card.has) return no("You do not have a bank card yet.");
  askQuiz("Unlock card", "The teller checks your fingerprint.", [{ q: "Which finger do you scan?", options: FINGERS }], ([f]) => {
    if (FINGERS[f] !== card.finger) { sfx("fingerprint_denied"); return no("The teller could not match that fingerprint. Try the finger you chose for your PIN."); }
    card.locked = false; card.fails = 0; sfx("fingerprint_scan");
    return done("The bank teller checked your fingerprint and unlocked your card.");
  });
}
function loadMessages() { try { return JSON.parse(localStorage.getItem(MESSAGES_KEY)) || []; } catch (e) { return []; } }
function saveMessages(m) { try { localStorage.setItem(MESSAGES_KEY, JSON.stringify(m.slice(-400))); } catch (e) { /* full */ } }
let textTo = 0;
function textablePlayers() { return everyoneJoined().filter(p => p.name !== data.driver && !p.you).map(p => p.name); }
function sendText() {
  if (!data.phone.model) return no("You need a phone to text. Buy one on this screen or at the Store.");
  const names = textablePlayers(), to = names[textTo % Math.max(1, names.length)];
  const text = $("text-message").value.split(/\s+/).join(" ").trim().slice(0, 300);
  if (!to) return no("There is nobody to text yet.");
  if (!text) return no("Type a message in the box first.");
  const msgs = loadMessages(), now = Date.now();
  msgs.push({ from: data.driver, to, text, time: now, read: false });
  let reply = null;
  if (DEFAULT_PLAYERS.some(p => p.name === to)) {
    reply = AUTO_REPLIES[(msgs.length + to.length) % AUTO_REPLIES.length];
    msgs.push({ from: to, to: data.driver, text: reply, time: now + 1000, read: false });
  }
  saveMessages(msgs);
  $("text-message").value = "";
  data.phone.messages = [...(reply ? [`${to}: ${reply}`] : []), `You to ${to}: ${text}`, ...(data.phone.messages || [])].slice(0, 15);
  sfx("phone_text"); if (reply) sfx("phone_text", 1500);
  return done(`Text sent to ${to}.` + (reply ? ` ${to} texted back: ${reply}` : ` ${to} will see it the next time they play.`));
}
function readPlayerTexts() {
  const msgs = loadMessages(), mine = msgs.filter(m => m.to === data.driver).reverse();
  msgs.forEach(m => { if (m.to === data.driver) m.read = true; });
  saveMessages(msgs);
  data.city_life.unread_told = 0;
  sfx("phone_text");
  if (!mine.length) return done("No texts from other players yet.");
  return done("Texts from players, newest first: " + mine.slice(0, 5).map(m => `From ${m.from}: ${m.text}.`).join(" "));
}
function checkPlayerTexts() {
  if (!data || !data.driver) return;
  const n = loadMessages().filter(m => m.to === data.driver && !m.read).length;
  if (n && n !== data.city_life.unread_told) {
    data.city_life.unread_told = n;
    notify(`You have ${n} new ${n === 1 ? "text" : "texts"} from other players. Read them on the Bank and Phone screen.`, "phone_text");
  }
}
lifeChecks = (orig => function () { const msg = orig(); checkPlayerTexts(); return msg; })(lifeChecks);
function refreshBankExtras() {
  if (!$("bank-extras")) return;
  const b = data.bank, card = data.city_life.card, names = textablePlayers();
  setText("card-info", card.has ? `Bank card ending in ${card.number.slice(-4)}, ${card.locked ? "locked" : "active"}. Pays from checking (${money(b.checking || 0)}). Card purchases: ${card.purchases || 0}.`
                                : "No bank card yet. Open your bank account, then tap Get my bank card.");
  syncButtons($("bank-extras"), [
    ["dep", "Deposit the amount", () => bankAny("deposit")], ["wd", "Withdraw the amount", () => bankAny("withdraw")],
    ["sv", "Move the amount to savings", () => bankAny("save")], ["us", "Move the amount from savings", () => bankAny("unsave")],
    ["card", card.has ? "Change my fingerprint PIN finger" : "Get my bank card", getCard], ["unlock", "Unlock my card", unlockCard],
    payWithItem(),
  ]);
  const unread = loadMessages().filter(m => m.to === data.driver && !m.read).length;
  syncButtons($("text-actions"), [
    ["to", `Text to: ${names.length ? names[textTo % names.length] : "nobody yet"}. Tap to change`, () => {
      textTo = (textTo + 1) % Math.max(1, names.length); refreshBankExtras(); say(names[textTo] || "Nobody");
    }],
    ["send", "Send text to player", sendText], ["read", `Read texts from players${unread ? ` (${unread} new)` : ""}`, readPlayerTexts],
  ]);
}

// ---------------------------------------------------------------- map: places to live and work
let placeKind = 0;
function allPlaces() {
  const out = [], cities = Object.keys(CITIES);
  for (const h of HOMES) out.push({ name: h.name, city: h.city, kind: "live", tab: "home", about: `A home for sale, ${h.price ? money(h.price) : "your starter apartment"}. Buy it on the Home screen.` });
  for (const r of RENTALS) out.push({ name: r.name, city: r.city, kind: "live", rental: r.id, about: `For rent, ${money(r.rent)} a month. ${r.about}` });
  const seen = new Map();
  for (const r of EMPLOYMENT_ROLES) {
    const city = WORKPLACE_CITIES[r.employer] || cities.find(c => r.employer.startsWith(c)) || MALL_CITY;
    const key = r.employer + "|" + city;
    if (!seen.has(key)) seen.set(key, { name: r.employer, city, titles: [] });
    seen.get(key).titles.push(r.title);
  }
  for (const w of seen.values()) out.push({ name: w.name, city: w.city, kind: "work", tab: "jobs", about: "Jobs here: " + w.titles.join(", ") + "." });
  for (const s of MALL_STORES) out.push({ name: s.name, city: MALL_CITY, kind: "shop", tab: "mall", about: `${s.kind} store inside Open World Mall.` });
  for (const s of TOWN_SHOPS) out.push({ name: s.name, city: "Maple Ridge", kind: "shop", tab: "store", about: `${s.kind} shop on Main Street.` });
  for (const v of RESTAURANTS) out.push({ name: v.name, city: v.city, kind: "eat", tab: "restaurants", about: v.cuisine + "." });
  for (const m of TRAVEL) out.push({ name: m.name, city: (m.stations || cities)[0], kind: "travel", tab: "travel", about: m.about });
  out.push({ name: LIVESTOCK_MARKET.name, city: LIVESTOCK_MARKET.city, kind: "shop", tab: "store", about: "Farm animals to start or grow your farm." });
  out.push({ name: CINEMA.name, city: CINEMA.city, kind: "fun", tab: "fun", about: "Movies with audio description and captions." });
  for (const c of CONCERTS) out.push({ name: c.venue, city: cities.find(x => c.venue.startsWith(x)) || "Cedar Falls", kind: "fun", tab: "fun", about: `Concert: ${c.artist}.` });
  return out;
}
function rentPlace(r) {
  if (data.city_life.rental === r.id) return no(`You already live at ${r.name}.`);
  return checkout(r.rent, `the first month's rent at ${r.name}`, () => {
    Object.assign(data.home, { apt_rented: true, rent_due: r.rent, rental_name: r.name, rental_city: r.city, fingerprint_enrolled: true });
    data.city_life.rental = r.id;
    sfx("lease_sign"); sfx("keys_jingle", 900);
    return done(`You signed the lease for ${r.name} in ${r.city}. Rent is ${money(r.rent)} a month. You now live here.` + paidNote());
  });
}
function refreshPlaces() {
  if (!$("places-list")) return;
  const kind = PLACE_KINDS[placeKind][0], here = data.city;
  let ps = allPlaces();
  if (kind === "care") ps = ps.filter(p => p.kind === "work" && /School|Preschool|Hospital|Doctors|Clinic|Dental/.test(p.name));
  else if (kind !== "all") ps = ps.filter(p => p.kind === kind);
  const dist = p => p.city === here ? 0 : cityDistance(here, p.city);
  ps.sort((a, b) => dist(a) - dist(b) || a.name.localeCompare(b.name));
  syncButtons($("places-list"), [[`kind`, `Showing: ${PLACE_KINDS[placeKind][1]}. Tap to change`, () => {
    placeKind = (placeKind + 1) % PLACE_KINDS.length; refreshPlaces(); say(PLACE_KINDS[placeKind][1]);
  }], ...ps.map((p, i) => {
    const where = p.city === here ? `here in ${here}` : `in ${p.city}, ${cityDistance(here, p.city)} km away`;
    if (p.rental) {
      const r = RENTALS.find(x => x.id === p.rental), mine = data.city_life.rental === r.id;
      return [`p-${i}-${p.name}`, mine ? `${p.name}, ${where}. Your home` : `Rent ${p.name}, ${where} (${money(r.rent)} a month)`, () => rentPlace(r), p.about];
    }
    return [`p-${i}-${p.name}`, `${p.name}, ${where}`, () => { if (p.tab) show(p.tab); say(`${p.name} in ${p.city}. ${p.about}`); }, p.about];
  })]);
}

// ---------------------------------------------------------------- friends: search and who is online (2.11.0)
const ONLINE_MS = ONLINE_WINDOW_SECONDS * 1000;
function refreshFriendSearch() {
  if (!$("friend-search")) return;
  const q = $("friend-search").value.trim().toLowerCase();
  const people = everyoneJoined();
  const match = p => !q || p.name.toLowerCase().includes(q) || (p.city || "").toLowerCase().includes(q);
  const online = people.filter(p => match(p) && (p.you || !p.joined || (p.last_seen && Date.now() - p.last_seen <= ONLINE_MS)));
  setText("online-list", `Players online now (${online.length})${q ? `, matching "${q}"` : ""}: ` +
    (online.map(p => `${p.name}${p.you ? " (you)" : ""} in ${p.city}`).join("; ") || "nobody matches your search") + ".");
  if (q) {
    for (const b of [...$("friends-list").children]) {
      const name = (b.dataset.key || "").replace(/-(chat|accept|decline|add|marry)$/, "");
      const p = people.find(x => x.name === name);
      if (p && !match(p)) b.remove();
    }
  }
}

// ---------------------------------------------------------------- Livestock Market (2.13.0)
const finishedFarms = () => (data.builds || []).filter(b => b.kind === "farm" && b.done);
function buyLivestock(a) {
  if (!notHandcuffed()) return false;
  const buy = start => checkout(a.price + (start ? STARTER_FARM.price : 0), `a ${a.name.toLowerCase()}` + (start ? " and a Starter Farm" : ""), () => {
    let farm = finishedFarms()[0], note = "";
    if (!farm) {
      const name = `${(data.driver || "My").split(" ")[0]}'s Starter Farm`.replace("My's", "My");
      farm = { id: `starter_farm_${Math.floor(Date.now() / 1000)}`, kind: "farm", name, city: STARTER_FARM.city, size: "small",
               stage: BUILD_STAGES.farm.length, done: true, starter: true, fields: Array(STARTER_FARM.fields).fill(null),
               animals: Object.fromEntries(FARM_ANIMALS.map(x => [x.id, 0])), collected: Date.now() / 1000 };
      data.builds.push(farm);
      note = `You started ${farm.name} at ${STARTER_FARM.city}: ${STARTER_FARM.about}. `;
      notify(`You started ${farm.name} at ${farm.city}.`, null);
      sfx("fanfare", 2200);
    }
    farm.animals[a.id] = (farm.animals[a.id] || 0) + 1;
    const n = farm.animals[a.id];
    sfx("cash"); sfx(a.sound, 500);
    return done(`You bought a ${a.name.toLowerCase()}. ${note}Your new ${a.name.toLowerCase()} is settling in at ${farm.name}. ` +
                `You have ${n} there. Collect and sell ${a.product} on the Build Home or Farm screen.` + paidNote());
  });
  if (finishedFarms().length) return buy(false);
  askQuiz("Start your farm?", "", [{ q: `You do not have a farm yet. Start a Starter Farm at ${STARTER_FARM.city} for ${money(STARTER_FARM.price)}, ` +
    `with your ${a.name.toLowerCase()}? That is ${money(a.price + STARTER_FARM.price)} in all.`, options: ["Yes, start my farm", "No, not now"] }],
    ([c]) => c === 0 ? buy(true) : no("No farm started. You can build your own farm on the Build Home or Farm screen."), "store");
  return true;
}
function refreshLivestock() {
  if (!$("livestock-list")) return;
  const f = finishedFarms()[0];
  setText("livestock-info", f ? `Animals you buy go to ${f.name} in ${f.city}. Your animals there: ` +
      (FARM_ANIMALS.filter(a => f.animals[a.id]).map(a => `${f.animals[a.id]} ${a.name.toLowerCase()}`).join(", ") || "none yet") + "."
    : `You do not have a farm yet. Your first animal can come with a Starter Farm at ${STARTER_FARM.city} for ${money(STARTER_FARM.price)}: ${STARTER_FARM.about}.`);
  syncButtons($("livestock-list"), [payWithItem(), ...FARM_ANIMALS.flatMap(a => [
    [`buy-${a.id}`, `Buy a ${a.name.toLowerCase()} (${money(a.price)})`, () => buyLivestock(a), `Gives ${a.product} worth ${money(a.value)}. ${a.about || ""}`],
    [`hear-${a.id}`, `Hear the ${a.name.toLowerCase()}`, () => { sfx(a.sound); say(`This is the ${a.name.toLowerCase()}. ${a.about || ""}`); }],
  ])]);
}

// ---------------------------------------------------------------- refresh and sounds
const CITY_PAGE_SCENES = { restaurants: ["restaurant", 0.3], travel: ["airport", 0.26], fun: ["concert_crowd", 0.16] };
show = (orig => function (name, announce = true) {
  orig(name, announce);
  if (snd() && !trip && CITY_PAGE_SCENES[name]) {
    let [s, v] = CITY_PAGE_SCENES[name];
    const venue = RESTAURANTS.find(x => x.id === venueOpen), station = TRAVEL.find(x => x.id === stationOpen);
    if (name === "restaurants" && venue) s = venue.kind === "club" ? "club_music" : venue.kind === "bar" ? "bar_crowd" : "restaurant";
    if (name === "travel" && station) s = station.sounds[0];
    Sfx.scene("room", s, v, true);
  } else if (snd() && !trip && (name === "lifepulse" || name === "town")) {
    Sfx.scene("room", PLACE_SOUNDS[data.city] || "outdoors", 0.22, true);
  }
})(show);
function refreshCity() {
  refreshLifePulse(); refreshFamily(); refreshChurch(); refreshTown(); refreshShops("mall", MALL_STORES, "mall-stores"); refreshShops("store", TOWN_SHOPS, "store-shops");
  refreshRestaurants(); refreshTravel(); refreshFun(); refreshBankExtras(); refreshPlaces(); refreshFriendSearch(); refreshLivestock();
}
refreshAll = (orig => function () { orig(); if (data) refreshCity(); })(refreshAll);
if ($("friend-search")) $("friend-search").addEventListener("input", () => { refreshFriends(); refreshFriendSearch(); });

if (typeof module !== "undefined") {
  module.exports = { parseAmount, cardPay, interviewQuestions, journalQuestions, travelOptions, fare, allPlaces, childStage, quoteFor };
}
