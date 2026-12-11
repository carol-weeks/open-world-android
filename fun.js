/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World 2.14.0 for phones and Windows: the Library (free LibriVox audiobooks), the Marina and
 * Yacht Club, the Arcade, written license tests (driver's license, CDL, boating, ship captain), a liquor
 * store and a spa at the mall, and fully stocked stores. The rules match fun_world.py; the lists are in
 * fun_data.js, made by tools/export_life.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

// ---------------------------------------------------------------- the lists, merged once
for (const s of NEW_MALL_STORES) if (!MALL_STORES.some(x => x.id === s.id)) MALL_STORES.push(s);
for (const s of [...MALL_STORES, ...TOWN_SHOPS]) {
  const names = new Set(s.items.map(i => i.name));
  for (const it of EXTRA_STOCK[s.id] || []) if (!names.has(it.name)) s.items.push(it);
}
for (const r of MARINA_ROLES) if (!EMPLOYMENT_ROLES.some(x => x.id === r.id)) EMPLOYMENT_ROLES.push(r);
if (!JOB_CATEGORIES.some(c => c[0] === "marina")) JOB_CATEGORIES.push(["marina", "Marina and yacht club"]);
if (!INTERVIEW.boating) INTERVIEW.boating = BOATING_INTERVIEW;

const newLibrary = () => ({ bookmarks: {}, finished: [], listened_seconds: 0, last_book: "" });
const newMarina = () => ({ boats: [], club: false, trips: 0, earned: 0 });
const newArcade = () => ({ tokens: 0, tickets: 0, plays: 0, best: {}, prizes: [] });
newSave = (orig => function () {
  const s = orig();
  s.licenses = {}; s.library = newLibrary(); s.marina = newMarina(); s.arcade = newArcade();
  return s;
})(newSave);
load = (orig => function () {
  const d = orig(), b = { licenses: {}, library: newLibrary(), marina: newMarina(), arcade: newArcade() };
  for (const k in b) {
    if (!d[k] || typeof d[k] !== "object") d[k] = b[k];
    for (const x in b[k]) if (!(x in d[k])) d[k][x] = b[k][x];
  }
  return d;
})(load);

// ---------------------------------------------------------------- written license tests
const hasLicense = kind => kind === "cdl" ? !!data.school.cdl : !!(data.licenses || {})[kind];
function licenseQuestions(kind) {
  return shuffle([...LICENSE_TESTS[kind].questions]).slice(0, TEST_QUESTIONS).map(q => {
    const order = shuffle([0, 1, 2, 3]);
    return { q: q[0], options: order.map(i => q[1 + i]), answer: order.indexOf(0) };
  });
}
function takeLicenseTest(kind, reward = 0) {
  const t = LICENSE_TESTS[kind];
  if (hasLicense(kind)) return no(`You already have your ${t.name}.`);
  const back = page;
  return checkout(t.fee, `the ${t.name} test fee`, () => {
    const qs = licenseQuestions(kind);
    askQuiz(`${t.name} written test`, `${t.name} written test. ${qs.length} questions; get ${TEST_PASS} right to pass.`, qs, choices => {
      const right = qs.filter((q, i) => choices[i] === q.answer).length;
      let msg = `${t.name} written test: ${right} of ${qs.length} correct. `;
      if (right >= TEST_PASS) {
        if (kind === "cdl") { data.school.cdl = true; data.school.written = true; } else data.licenses[kind] = true;
        if (reward) { data.money += reward; msg += `You earned a ${money(reward)} bonus. `; }
        msg += `You passed! Your ${t.name} is ready.`;
        sfx("fanfare"); sfx("applause", 1300);
        notify(`You earned your ${t.name}.`, null);
      } else {
        msg += `You need ${TEST_PASS} to pass. Study and try again.`;
        sfx("bank_denied");
      }
      return done(msg);
    }, back);
    return true;
  });
}
refreshSchool = (orig => function () {
  orig();
  const sc = data.school;
  setText("school-info", `Driver's License: ${hasLicense("drivers") ? "yes" : "not yet"}. CDL: ${sc.cdl ? "yes" : "not yet"}. ` +
    "Written tests: 6 multiple-choice questions, get 4 right. No driving needed. The driving lessons are practice.");
  const items = [
    ["lic-drivers", `Driver's License written test${hasLicense("drivers") ? ", passed" : ""}`, () => takeLicenseTest("drivers", 100),
     "6 questions about road rules. Get 4 right to earn your Driver's License."],
    ["lic-cdl", `CDL written test${sc.cdl ? ", passed" : ""}`, () => takeLicenseTest("cdl", 500),
     "6 commercial driving questions. Get 4 right to earn your CDL. No road test needed."],
    ...SCHOOL_LESSONS.filter(it => it.kind !== "written").map(it => {
      const passed = it.id === "cdl" ? sc.cdl : sc.lessons.includes(it.id);
      return [it.id, `${it.title}, ${passed ? "passed" : "bonus " + money(it.reward)}`, () => startLesson(it), it.desc];
    })];
  syncButtons($("school-list"), items);
})(refreshSchool);

// ---------------------------------------------------------------- the Library
const bookAudio = new Audio();
bookAudio.preload = "none";
let libBooks = [...SHELF], libBook = null, libChapters = [], libCh = 0, libSearching = false, libStarted = 0;
const timeText = s => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return h ? `${h} hour${h !== 1 ? "s" : ""} ${m} minute${m !== 1 ? "s" : ""}` : `${m} minute${m !== 1 ? "s" : ""} ${x} second${x !== 1 ? "s" : ""}`;
};
function libChaptersFrom(meta) {
  const files = meta.files || [], item = (meta.metadata || {}).identifier;
  for (const fmt of AUDIO_FORMATS) {
    const picked = files.filter(f => f.format === fmt && (f.name || "").toLowerCase().endsWith(".mp3"));
    if (!picked.length) continue;
    const order = f => { const t = String(f.track || "").split("/")[0]; return /^\d+$/.test(t) ? +t : 9999; };
    picked.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
    return picked.map((f, i) => ({ title: f.title || `Chapter ${i + 1}`, url: `https://archive.org/download/${item}/${encodeURIComponent(f.name)}`,
                                   seconds: String(f.length || "").includes(":") ? String(f.length).split(":").reduce((s, p) => s * 60 + +p, 0) : Math.floor(+f.length || 0) }));
  }
  return [];
}
async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
async function librarySearch() {
  const q = $("lib-search").value.trim();
  if (!q) return no("Type a title or an author in the box first.");
  const words = q.replace(/"/g, " ").split(/\s+/).join(" ");
  const url = "https://archive.org/advancedsearch.php?" + new URLSearchParams([
    ["q", `collection:librivoxaudio AND (title:(${words}) OR creator:(${words}))`], ["fl[]", "identifier"], ["fl[]", "title"],
    ["fl[]", "creator"], ["sort[]", "downloads desc"], ["rows", "25"], ["output", "json"]]);
  say(`Searching the library for ${q}.`);
  libSearching = true;
  try {
    const res = await getJson(url);
    libBooks = (res.response.docs || []).filter(d => d.identifier && d.title).map(d => ({
      id: d.identifier, title: String([].concat(d.title)[0]), author: String([].concat(d.creator || "Unknown author")[0]), genre: "search" }));
    refreshAll();
    say(`Found ${libBooks.length} audiobooks for ${q}.` + (libBooks.length ? ` First: ${libBooks[0].title} by ${libBooks[0].author}.` : ""));
  } catch (e) {
    say("The library could not be reached. Check your internet connection and try again.");
  }
  libSearching = false;
}
async function libraryOpen(book, then) {
  say(`Opening ${book.title} by ${book.author}.`);
  sfx("class_book");
  try {
    const chs = libChaptersFrom(await getJson("https://archive.org/metadata/" + encodeURIComponent(book.id)));
    if (!chs.length) throw new Error("no audio");
    libBook = book; libChapters = chs;
    const bm = data.library.bookmarks[book.id];
    libCh = bm ? Math.min(bm.chapter, chs.length - 1) : 0;
    refreshAll();
    if (then) return then();
    say(`${book.title} has ${chs.length} chapters.` + (bm ? ` Your bookmark is chapter ${libCh + 1}.` : "") + " Tap a chapter to listen.");
    const first = $("lib-chapters").querySelector("button"); if (first) first.focus();
  } catch (e) {
    say("That book could not be opened. Check your internet connection, or choose another book.");
  }
}
function libSavePlace() {
  if (!libBook) return;
  const lib = data.library;
  lib.bookmarks[libBook.id] = { title: libBook.title, author: libBook.author, chapter: libCh, seconds: Math.floor(bookAudio.currentTime || 0) };
  lib.last_book = libBook.id;
  if (!bookAudio.paused && libStarted) { lib.listened_seconds += Math.floor((Date.now() - libStarted) / 1000); libStarted = Date.now(); }
}
function libraryPlay(i, start = 0) {
  libSavePlace();
  libCh = Math.max(0, Math.min(i, libChapters.length - 1));
  const ch = libChapters[libCh];
  Sfx.hush("room");
  bookAudio.src = ch.url;
  const go = () => { if (start) bookAudio.currentTime = start; };
  bookAudio.addEventListener("loadedmetadata", go, { once: true });
  bookAudio.play().catch(() => say("The audiobook could not play. Check your internet connection."));
  libStarted = Date.now();
  libSavePlace(); data.library.bookmarks[libBook.id].seconds = start;
  save(); refreshLibrary();
  say(`Now playing ${libBook.title}, ${ch.title}.` + (start ? ` From ${timeText(start)}.` : ""), false);
}
bookAudio.addEventListener("ended", () => {
  if (libCh + 1 < libChapters.length) return libraryPlay(libCh + 1, 0);
  if (!data.library.finished.includes(libBook.id)) data.library.finished.push(libBook.id);
  data.life.mental = Math.min(100, data.life.mental + 10);
  notify(`You finished listening to ${libBook.title}!`, "applause");
  save();
});
bookAudio.addEventListener("error", () => { if (libBook && bookAudio.src) say("The audiobook stopped. Check your internet connection, then tap Play or pause."); });
setInterval(() => { if (data && libBook && !bookAudio.paused) { libSavePlace(); save(); } }, 15000);
function libraryToggle() {
  if (!libBook || !bookAudio.src) return no("Open a book and tap a chapter first.");
  if (bookAudio.paused) { bookAudio.play(); libStarted = Date.now(); say("Playing.", false); }
  else { bookAudio.pause(); libSavePlace(); save(); say("Paused. Your place is saved."); }
  refreshLibrary();
}
function libraryResume() {
  const lib = data.library, bm = lib.bookmarks[lib.last_book];
  if (!bm) return no("No bookmark yet. Open a book and start listening.");
  const book = SHELF.find(b => b.id === lib.last_book) || { id: lib.last_book, title: bm.title, author: bm.author };
  libraryOpen(book, () => libraryPlay(bm.chapter, bm.seconds));
}
function refreshLibrary() {
  if (!$("lib-books") || !data.library) return;
  const lib = data.library, last = lib.bookmarks[lib.last_book];
  setText("lib-info", "Free audiobooks read by volunteers from LibriVox, kept by the Internet Archive. Choose from the bookshelf or search any " +
    `title or author. The book keeps playing while you play, and every player keeps their own bookmarks. Time listened: ${timeText(lib.listened_seconds)}. ` +
    (last ? `Your bookmark: ${last.title}, chapter ${last.chapter + 1}, at ${timeText(last.seconds)}.` : ""));
  syncButtons($("lib-books"), [["shelf", "Show the bookshelf", () => { libBooks = [...SHELF]; refreshLibrary(); say(`The bookshelf has ${SHELF.length} books.`); }],
    ["search", "Search for the book in the box", librarySearch],
    ...libBooks.map(b => [`b-${b.id}`, `${b.title} by ${b.author}`, () => libraryOpen(b),
      (lib.bookmarks[b.id] ? `Bookmarked at chapter ${lib.bookmarks[b.id].chapter + 1}. ` : "") + (b.genre && b.genre !== "search" ? b.genre : "")])]);
  const playing = libBook && bookAudio.src && !bookAudio.paused;
  setText("lib-now", libBook ? `${playing ? "Playing" : "Paused"}: ${libBook.title}` + (libChapters[libCh] ? `, ${libChapters[libCh].title} (${libCh + 1} of ${libChapters.length}).` : ".")
                             : "Nothing playing. Open a book, then tap a chapter.");
  syncButtons($("lib-controls"), [
    ["toggle", playing ? "Pause" : "Play", libraryToggle], ["resume", "Resume my bookmark", libraryResume],
    ["back", "Back 30 seconds", () => { bookAudio.currentTime = Math.max(0, bookAudio.currentTime - 30); say("Back 30 seconds.", false); }],
    ["fwd", "Forward 30 seconds", () => { bookAudio.currentTime += 30; say("Forward 30 seconds.", false); }],
    ["prev", "Previous chapter", () => libCh > 0 ? libraryPlay(libCh - 1) : say("That is the first chapter.")],
    ["next", "Next chapter", () => libCh + 1 < libChapters.length ? libraryPlay(libCh + 1) : say("That is the last chapter.")],
    ["where", "Where am I", () => libBook ? say(`${libBook.title}, ${libChapters[libCh].title}, chapter ${libCh + 1} of ${libChapters.length}, at ${timeText(bookAudio.currentTime || 0)}.`) : say("Nothing is open.")],
    ["stop", "Stop", () => { libSavePlace(); bookAudio.pause(); save(); refreshLibrary(); say("Stopped. Your place is saved."); }],
  ]);
  syncButtons($("lib-chapters"), libChapters.map((c, i) => [`c-${libBook.id}-${i}`, `${i + 1}. ${c.title}`, () => libraryPlay(i, 0),
    c.seconds ? timeText(c.seconds) : ""]));
}

// ---------------------------------------------------------------- the Marina and Yacht Club
let marinaBoat = null, marinaTrip = -1;
const boatById = id => BOATS.find(b => b.id === id);
function canTakeOut(b) {
  if (b.license && !hasLicense(b.license)) return [false, `You need a ${LICENSE_TESTS[b.license].name} to take out the ${b.name}. Take the written test here.`];
  if ((b.size === "large" || b.size === "ship") && !data.marina.club) return [false, `Large boats and ships dock at the yacht club. Join the yacht club first (${money(YACHT_CLUB_FEE)}).`];
  return [true, ""];
}
function takeOut(b) {
  if (trip) return no("Finish your drive first.");
  const [ok, why] = canTakeOut(b);
  if (!ok) return no(why);
  if (marinaTrip < 0 && !b.work) return no(`The ${b.name} is for fun. Choose a fun trip first.`);
  const go = () => {
    const m = data.marina, life = data.life;
    m.trips += 1;
    Sfx.hush("room");
    if (b.size === "ship") sfx("ship_horn");
    sfx(b.fuel ? "boat_engine" : "splash", 1200); sfx("waves", 4500);
    let msg;
    if (marinaTrip < 0) {
      const pay = Math.round(b.work * (0.85 + Math.random() * 0.4));
      data.money += pay; m.earned += pay; useEnergy(life, 15); sfx("cash", 5200);
      msg = `You took the ${b.name} out to work. ${WORK_TRIPS[b.size]} You earned ${money(pay)}.`;
    } else {
      const t = FUN_TRIPS[marinaTrip];
      life.mental = clamp(life.mental + t.mental); life.energy = clamp(life.energy + t.energy); life.health = clamp(life.health + (t.health || 0));
      msg = `${t.name} on your ${b.name}. ${t.text}`;
    }
    return done(msg + (b.fuel ? paidNote() : ""));
  };
  return b.fuel ? checkout(b.fuel, `fuel for the ${b.name}`, go) : go();
}
function refreshMarina() {
  if (!$("marina-list") || !data.marina) return;
  const m = data.marina;
  const lic = ["boating", "captain"].filter(hasLicense).map(k => LICENSE_TESTS[k].name);
  setText("marina-info", `Licenses: ${lic.join(", ") || "none yet"}. Yacht club: ${m.club ? "member" : "not a member"}. Trips: ${m.trips}. ` +
    `Earned on the water: ${money(m.earned)}. Cash ${money(data.money)}.`);
  const tripName = marinaTrip < 0 ? "Work trip: earn money" : FUN_TRIPS[marinaTrip].name;
  syncButtons($("marina-list"), [payWithItem(),
    ["lic-boating", `Boating License written test${hasLicense("boating") ? ", passed" : ""}`, () => takeLicenseTest("boating"), "6 questions, 4 right. Needed for motorboats"],
    ["lic-captain", `Ship Captain's License written test${hasLicense("captain") ? ", passed" : ""}`, () => takeLicenseTest("captain"), "Needed for yachts and ships"],
    ["club", m.club ? "Yacht club: you are a member" : `Join the yacht club (${money(YACHT_CLUB_FEE)})`, () => m.club ? say("You are already a member.") :
      checkout(YACHT_CLUB_FEE, "yacht club membership", () => { m.club = true; sfx("ship_horn"); sfx("glass_clink", 1500); return done("Welcome to the yacht club!" + paidNote()); })],
    ["trip", `Trip: ${tripName}. Tap to change`, () => { marinaTrip = marinaTrip + 1 >= FUN_TRIPS.length ? -1 : marinaTrip + 1; refreshMarina(); say(marinaTrip < 0 ? "Work trip" : FUN_TRIPS[marinaTrip].name); }],
    ...m.boats.map(id => boatById(id)).filter(Boolean).map(b => [`out-${b.id}`, `Take out your ${b.name}`, () => takeOut(b),
      `Fuel ${money(b.fuel)}` + (b.work ? `, work pays about ${money(b.work)}` : ", for fun only")]),
    ...BOATS.filter(b => !m.boats.includes(b.id)).map(b => [`buy-${b.id}`, `Buy ${b.name} (${money(b.price)})`, () =>
      checkout(b.price, `the ${b.name}`, () => { m.boats.push(b.id); sfx("cash"); sfx("waves", 500); return done(`You bought the ${b.name}! ${canTakeOut(b)[1]}` + paidNote()); }),
      `${b.size}. Needs ${b.license ? LICENSE_TESTS[b.license].name : "no license"}. ${b.about}`]),
  ]);
}

// ---------------------------------------------------------------- the Arcade
let game = null, gameTimers = [];
const later = (ms, fn) => { const t = setTimeout(() => { gameTimers = gameTimers.filter(x => x !== t); fn(); }, ms); gameTimers.push(t); };
const clearGame = () => { gameTimers.forEach(clearTimeout); gameTimers = []; };
const tone3 = (w, ms = 260) => { if (snd()) Sfx.tone([330, 523, 784][w], ms, [-0.7, 0, 0.7][w], 0.4); };
function arcadeShow(t) { setText("arcade-play", t); }
function startGame(g) {
  const a = data.arcade;
  if (a.tokens < g.tokens) return no(`${g.name} needs ${g.tokens} tokens. You have ${a.tokens}. Buy tokens first.`);
  a.tokens -= g.tokens; a.plays += 1;
  clearGame();
  game = { g, round: 0, score: 0, wait: null };
  Sfx.hush("room"); sfx("arcade_coin"); sfx("arcade_start", 400);
  save(); refreshArcade();
  arcadeShow(`${g.name}: get ready!`);
  say(`${g.name}. ${g.how}`);
  const first = { whack: whackNext, simon: simonRound, stop: stopRound, skee: skeePrompt }[g.id];
  later(2500 + g.how.length * 45, first);
  $("arcade-pad").querySelector("button").focus();
  return true;
}
function whackNext() {
  if (game.round >= game.g.rounds) return endGame();
  game.round += 1;
  const side = Math.floor(Math.random() * 3);
  game.wait = side;
  arcadeShow(`Mole ${game.round}: ${["LEFT", "MIDDLE", "RIGHT"][side]}!`);
  if (snd()) Sfx.play("arcade_start", [-0.9, 0, 0.9][side]);
  const r = game.round;
  later(2200, () => { if (game && game.round === r && game.wait !== null) { game.wait = null; sfx("arcade_miss"); arcadeShow("Too slow!"); later(700, whackNext); } });
}
function simonRound() {
  game.round += 1;
  if (game.round === 1) game.seq = [];
  game.seq.push(Math.floor(Math.random() * 3));
  game.pos = 0; game.wait = null;
  arcadeShow(`Round ${game.round}: listen.`);
  game.seq.forEach((t, i) => later(600 * i, () => { tone3(t, 380); arcadeShow(`Listen: ${["LOW", "MIDDLE", "HIGH"][t]}`); }));
  later(600 * game.seq.length + 300, () => { game.wait = "simon"; arcadeShow("Your turn: play it back."); say("Your turn.", false); });
}
function stopRound() {
  if (game.round >= game.g.rounds) return endGame();
  game.round += 1; game.step = 0; game.wait = "stop";
  stopTick();
}
function stopTick() {
  if (!game || game.wait !== "stop") return;
  game.step += 1;
  if (game.step > 12) { game.wait = null; sfx("arcade_miss"); arcadeShow("Missed it! Too late."); return later(900, stopRound); }
  arcadeShow(`Climb ${game.round}: ${game.step}`);
  if (snd()) Sfx.tone(300 + game.step * 70, 120, 0, 0.35);
  later(330, stopTick);
}
const stopScore = n => ({ 10: 50, 9: 25, 8: 15, 7: 8 })[n] || (n > 10 || n < 1 ? 0 : 3);
function skeePrompt() {
  if (game.round >= game.g.rounds) return endGame();
  game.wait = "skee";
  arcadeShow(`Ball ${game.round + 1} of ${game.g.rounds}: soft, medium or hard?`);
}
function arcadeInput(c) {
  if (!game || game.wait === null) return;
  const id = game.g.id;
  if (id === "whack" && c !== "stop") {
    const hit = c === game.wait;
    game.wait = null; if (hit) game.score += 1;
    sfx(hit ? "arcade_hit" : "arcade_miss"); arcadeShow(hit ? "Whack! Got it!" : "Missed!");
    later(700, whackNext);
  } else if (id === "simon" && game.wait === "simon" && c !== "stop") {
    tone3(c, 220);
    if (c !== game.seq[game.pos]) { game.wait = null; sfx("arcade_miss", 300); arcadeShow("Oops, wrong tone!"); return later(900, endGame); }
    game.pos += 1;
    if (game.pos === game.seq.length) {
      game.score += 1; game.wait = null; sfx("arcade_hit", 300);
      if (game.round >= game.g.rounds) return later(900, endGame);
      later(1200, simonRound);
    }
  } else if (id === "stop" && c === "stop" && game.wait === "stop") {
    game.wait = null;
    const pts = stopScore(game.step);
    game.score += pts;
    sfx(pts >= 50 ? "arcade_win" : pts ? "arcade_hit" : "arcade_miss");
    arcadeShow(`Stopped on ${game.step}: ${pts} points!`); say(`${game.step}. ${pts} points.`, false);
    later(1300, stopRound);
  } else if (id === "skee" && game.wait === "skee" && c !== "stop") {
    game.wait = null; game.round += 1;
    const holes = SKEE_HOLES[String(c)], pts = holes[Math.floor(Math.random() * holes.length)];
    game.score += pts;
    sfx("pass_whoosh"); sfx(pts === 50 ? "arcade_win" : "arcade_hit", 700);
    arcadeShow(`Ball ${game.round}: ${pts}!`); say(`${pts}.`, false);
    later(1300, skeePrompt);
  }
}
const ticketsFor = (id, s) => id === "whack" ? s * 3 + (s >= 10 ? 15 : 0) : id === "simon" ? s * 5 + (s >= 8 ? 20 : 0) : id === "stop" ? Math.floor(s / 2) : Math.floor(s / 10);
function endGame() {
  const g = game.g, score = game.score;
  game = null; clearGame();
  const a = data.arcade, tickets = ticketsFor(g.id, score);
  a.tickets += tickets; a.best[g.id] = Math.max(a.best[g.id] || 0, score);
  data.life.mental = clamp(data.life.mental + 4);
  sfx("arcade_win");
  arcadeShow(`Game over! Score ${score}. ${tickets} tickets.`);
  return done(`Game over! ${g.name} score: ${score}. The machine prints ${tickets} tickets. You have ${a.tickets} tickets.`);
}
document.addEventListener("keydown", e => {
  if (!game || page !== "arcade" || e.altKey || e.ctrlKey || (e.target && e.target.tagName === "INPUT")) return;
  const k = { "1": 0, "2": 1, "3": 2, ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, " ": "stop" }[e.key];
  if (k !== undefined) { e.preventDefault(); arcadeInput(k); }
});
function refreshArcade() {
  if (!$("arcade-games") || !data.arcade) return;
  const a = data.arcade;
  setText("arcade-info", `Tokens: ${a.tokens}. Tickets: ${a.tickets}. Games played: ${a.plays}. Prizes: ${a.prizes.slice(-5).join(", ") || "none yet"}. ` +
    "Every game is played by sound, and the screen shows what you hear. Use the four game buttons, or the keys 1, 2, 3 and Space.");
  if (!game && !$("arcade-play").textContent) arcadeShow("Choose a game.");
  syncButtons($("arcade-games"), [payWithItem(),
    ["t10", "Buy 10 tokens ($10)", () => checkout(10, "10 arcade tokens", () => { a.tokens += 10; sfx("arcade_coin"); return done(`You have ${a.tokens} tokens.` + paidNote()); })],
    ["t50", "Buy 50 tokens ($45)", () => checkout(45, "50 arcade tokens", () => { a.tokens += 50; sfx("arcade_coin"); return done(`You have ${a.tokens} tokens.` + paidNote()); })],
    ...ARCADE_GAMES.map(g => [`g-${g.id}`, `Play ${g.name} (${g.tokens} token${g.tokens > 1 ? "s" : ""})`, () => startGame(g),
      g.how + (a.best[g.id] !== undefined ? ` Your best: ${a.best[g.id]}.` : "")])]);
  syncButtons($("arcade-pad"), [["p0", "Left, low or soft (1)", () => arcadeInput(0)], ["p1", "Middle (2)", () => arcadeInput(1)],
    ["p2", "Right, high or hard (3)", () => arcadeInput(2)], ["p3", "Stop (Space)", () => arcadeInput("stop")]]);
  syncButtons($("prize-list"), PRIZES.map((p, i) => [`prize-${i}`, `${p.name} (${p.tickets} tickets)`, () => {
    if (a.tickets < p.tickets) return no(`The ${p.name} costs ${p.tickets} tickets. You have ${a.tickets}.`);
    a.tickets -= p.tickets; a.prizes.push(p.name);
    (data.children || []).forEach(k => { k.care = clamp((k.care || 85) + 5, 20, 100); });
    sfx("arcade_prize");
    return done(`You traded ${p.tickets} tickets for a ${p.name}! ${a.tickets} tickets left.`);
  }]));
}

// ---------------------------------------------------------------- refresh and sounds
show = (orig => function (name, announce = true) {
  orig(name, announce);
  if (!snd() || trip) return;
  if (name === "library") Sfx.hush("room");
  else if (name === "marina") Sfx.scene("room", "marina", 0.3, true);
  else if (name === "arcade") Sfx.scene("room", "arcade", 0.18, true);
})(show);
refreshAll = (orig => function () { orig(); if (data && data.library) { refreshLibrary(); refreshMarina(); refreshArcade(); } })(refreshAll);
$("lib-search").addEventListener("keydown", e => { if (e.key === "Enter") librarySearch(); });

if (typeof module !== "undefined") module.exports = { licenseQuestions, libChaptersFrom, stopScore, ticketsFor };
