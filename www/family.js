/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World 2.18.0 for phones, Windows and iPhone: music in every screen and at every concert,
 * a sound for every screen and every category, the Work Day and Children screens, and every player,
 * online and offline. The rules match music_world.py and family_work.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 * Music by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License.
 */
"use strict";

const FW_PAGE_ALIAS = { bank: "bank_phone", lifepulse: "journal" };
function fwKey(name) { return FW_PAGE_ALIAS[name] || name; }

// ---------------------------------------------------------------- music (compressed Ogg Vorbis)
const musicAudio = new Audio();
musicAudio.preload = "auto";
const MUSIC_OK = !!(musicAudio.canPlayType && musicAudio.canPlayType('audio/ogg; codecs="vorbis"'));
let musicSlug = null, concertOn = false, musicQueue = [], musicLoop = true, musicDone = null, musicVolNow = 0.18;
let previewTimer = 0, fadeTimer = 0, fwTouched = false, musicFailUntil = 0;
// 2.22.0: songs listed here are uncompressed WAV (the Christmas carols); the rest are Ogg Vorbis.
const MUSIC_EXT = {};
let musicCycle = null;   // a list of songs that plays again and again (carols at the mall)
function musicCanPlay(slug) { return MUSIC_EXT[slug] === "wav" || MUSIC_OK; }
["pointerdown", "keydown", "touchstart"].forEach(ev => document.addEventListener(ev, () => { fwTouched = true; }, { passive: true }));

function musicVol() { return Math.max(0, Math.min(100, Number(data.settings.music_volume ?? 30))) / 100 * 0.6; }
function concertVol() { return Math.max(0.3, Math.min(0.9, musicVol() * 2)); }
function musicStop() {
  clearTimeout(previewTimer); clearInterval(fadeTimer);
  musicAudio.pause();
  musicSlug = null; musicQueue = []; musicDone = null; musicCycle = null;
}
function musicStart(slug) {
  musicSlug = slug;
  musicAudio.src = `sounds/music/${slug}.${MUSIC_EXT[slug] || "ogg"}`;
  musicAudio.loop = musicLoop && !musicQueue.length && !musicCycle;
  musicAudio.volume = 0;
  const p = musicAudio.play();
  // Before the first tap the browser may refuse to play; that is not a failure, so try again after a tap.
  // 2.22.0: AbortError only means another song (or a stop) came first: not a failure either.
  if (p && p.catch) p.catch(e => {
    if (e && e.name === "AbortError") return;
    musicSlug = null;
    if (!e || e.name !== "NotAllowedError") musicFailUntil = Date.now() + 30000;
  });
  let step = 0;
  clearInterval(fadeTimer);
  fadeTimer = setInterval(() => {
    step += 1;
    musicAudio.volume = Math.min(1, musicVolNow * step / 10);
    if (step >= 10) clearInterval(fadeTimer);
  }, 120);
}
function musicPlay(slugs, vol, loop = true, onDone = null, seconds = 0, cycle = false) {
  if (typeof slugs === "string") slugs = [slugs];
  slugs = slugs.filter(musicCanPlay);
  if (!slugs.length || Date.now() < musicFailUntil) return false;
  if (cycle && musicCycle && !musicAudio.paused && musicCycle.length === slugs.length && slugs.every(x => musicCycle.includes(x))) {
    musicVolNow = vol; musicAudio.volume = vol; return true;   // the carols are already playing
  }
  if (loop && !cycle && musicLoop && !musicCycle && musicSlug === slugs[0] && !musicAudio.paused && !seconds) {
    musicVolNow = vol; musicAudio.volume = vol; return true;
  }
  musicStop();
  musicLoop = loop; musicQueue = slugs.slice(1); musicDone = onDone; musicVolNow = vol;
  musicCycle = cycle ? slugs.slice() : null;
  if (seconds) previewTimer = setTimeout(() => { const d = musicDone; musicStop(); if (d) d(); }, seconds * 1000);
  musicStart(slugs[0]);
  return true;
}
musicAudio.addEventListener("error", () => {
  // 2.22.0: a song that was switched away from (aborted, or not the current file) is not a failure.
  const e = musicAudio.error;
  if (!musicSlug || (e && e.code === 1) || !decodeURIComponent(musicAudio.currentSrc || musicAudio.src).includes(`/${musicSlug}.`)) return;
  musicFailUntil = Date.now() + 30000; musicStop();
});
musicAudio.addEventListener("ended", () => {
  if (musicQueue.length) { musicStart(musicQueue.shift()); return; }
  if (musicCycle) { musicQueue = musicCycle.slice(1); musicStart(musicCycle[0]); return; }
  const d = musicDone;
  musicStop();
  if (d) d();
});
function bookPlaying() { return typeof bookAudio !== "undefined" && !bookAudio.paused; }
function updateMusic(name) {
  if (concertOn || !data) return;
  name = name || page;
  if (!data.settings.music || trip || bookPlaying() || name === "welcome") { musicStop(); return; }
  const slug = FW_TAB_MUSIC[fwKey(name)];
  if (slug) musicPlay(slug, musicVol()); else musicStop();
}
setInterval(() => {
  if (!data) return;
  if (trip) {
    if (!musicAudio.paused) { concertOn = false; musicStop(); }
  } else if (fwTouched && !concertOn && musicAudio.paused && data.settings.music) updateMusic(page);
}, 1000);
function toggleMusic() {
  const on = !data.settings.music;
  setSetting("music", on);
  if (typeof buildSettings === "function") buildSettings();
  say(on ? "Music on." : "Music off. Sound effects still play. Press Control M or use Settings to turn music back on.");
}
function trackTitle(slug) { const t = FW_TRACKS[slug]; return t ? `${t[0]} (${t[1]})` : slug; }
function concertSongs(c) { return (FW_GENRE_MUSIC[c.genre] || ["sunshine"]).slice(); }

// ---------------------------------------------------------------- a sound for every screen and every category
function tabArrivalSound(name) {
  const n = FW_TAB_ARRIVAL_SOUNDS[fwKey(name)];
  if (!n || name === "welcome") return false;
  return Sfx.play(n, 0, 0.5) !== false;
}
// The phone screens use "Tap to change" buttons instead of drop-down lists.
const FW_CATEGORY_BUTTONS = {
  size: () => FW_COMBO_SOUNDS.build_size_combo[sizeSel % 3],
  crop: () => FW_COMBO_SOUNDS.crop_combo[Math.min(cropSel, 4)],
  animal: () => (FW_COMBO_SOUNDS.animal_combo[animalSel] || "farm_cow"),
  snack: () => FW_COMBO_SOUNDS.snack_combo[Math.min(snackPick + 1, 6)],
  to: () => "phone_text",
  kind: () => FW_COMBO_SOUNDS.place_combo[Math.min(placeKind, 8)],
  trip: () => FW_COMBO_SOUNDS.boat_trip_combo[marinaTrip < 0 ? 0 : 1],
  paywith: () => "card_tap",
  "fw-child": () => "child_giggle",
  "fw-filter": () => FW_COMBO_SOUNDS.players_filter_combo[fwFilter],
};
syncButtons = (orig => function (box, items) {
  return orig(box, items.map(it => {
    const f = FW_CATEGORY_BUTTONS[it[0]];
    if (!f) return it;
    const fn = it[2];
    return [it[0], it[1], function () {
      const r = fn.apply(this, arguments);
      try { const n = f(); if (n) sfx(n); } catch (e) { /* the chooser is not on this screen */ }
      return r;
    }, it[3]];
  }));
})(syncButtons);

// ---------------------------------------------------------------- concerts play their own style
function concertPreview(c) {
  if (!data.settings.music) return no("Music is off. Turn it on in Settings or with Control M.");
  const songs = concertSongs(c);
  if (!MUSIC_OK) return no("This device cannot play the music files.");
  concertOn = true;
  musicPlay(songs.slice(0, 1), concertVol(), false, () => { concertOn = false; updateMusic(page); }, 15);
  return say(`A 15 second preview of ${c.artist}, ${c.genre}: ${trackTitle(songs[0])}.`);
}
function startConcertMusic(c) {
  if (!snd() || !MUSIC_OK || !data.settings.music) return;
  const songs = concertSongs(c);
  concertOn = true;
  musicStop();
  setTimeout(() => {
    if (!concertOn) return;
    musicPlay(songs, concertVol(), false, () => {
      concertOn = false;
      sfx("applause");
      say(`${c.artist} takes a bow. The crowd cheers for more! The concert is over.`, false);
      setTimeout(() => updateMusic(page), 4000);
    });
  }, 2500);
}
function leaveConcert() {
  if (!concertOn) return no("You are not at a concert right now.");
  concertOn = false;
  musicStop();
  updateMusic(page);
  return say("You leave the concert and head back out.");
}
refreshFun = (orig => function () {
  orig();
  if (!$("fun-extra")) return;
  syncButtons($("fun-extra"), [
    ...CONCERTS.map(c => [`p-${c.id}`, `Hear a preview: ${c.artist}, ${c.genre}`, () => concertPreview(c),
                          `15 seconds of ${trackTitle(concertSongs(c)[0])}`]),
    ["leave", "Leave the concert", leaveConcert, "Stop the concert music and go back to this screen's music"],
  ]);
})(refreshFun);
// Buying a concert ticket starts the concert's own music (the crowd plays first).
const fwConcertIds = new Set(CONCERTS.map(c => "c-" + c.id));
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#fun-list button");
  if (!b || !fwConcertIds.has(b.dataset.key)) return;
  const c = CONCERTS.find(x => "c-" + x.id === b.dataset.key);
  const seen = data.city_life.concerts.length;
  setTimeout(() => { if (data.city_life.concerts.length > seen) startConcertMusic(c); }, 0);
}, true);

// ---------------------------------------------------------------- Work Day
function workday() {
  const w = data.workday = data.workday || {};
  const def = { on_shift: false, start: "", where: "", day: "", shifts_today: 0, minutes_today: 0, total_shifts: 0, log: [] };
  for (const k in def) if (!(k in w)) w[k] = def[k];
  if (w.day !== todayStr()) { w.day = todayStr(); w.shifts_today = 0; w.minutes_today = 0; }
  return w;
}
function clockWords(d) { return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
function lengthWords(m) {
  const h = Math.floor(m / 60), mm = m % 60;
  if (h && mm) return `${plural(h, "hour")} and ${plural(mm, "minute")}`;
  return h ? plural(h, "hour") : plural(mm, "minute");
}
function onsiteToday() { const c = daily().commute; return c.at_work_day === todayStr() && c.place === "work" && c.stage === "inside"; }
function runSteps(steps, then) {
  const next = rest => {
    if (!rest.length) { if (then) then(); return true; }
    if (!commuteStep(rest[0])) return false;
    setTimeout(() => next(rest.slice(1)), window.DRIVE_STEP_MS === undefined ? (["walk_out", "walk_in"].includes(rest[0]) ? 3600 : 2800) : window.DRIVE_STEP_MS);
    return true;
  };
  return next(steps);
}
function workdayDrive(dest) {
  if (trip) return no("You are already driving.");
  if (!notHandcuffed()) return false;
  if (dest === "work" && !data.employment.hired) return no("You do not have a job yet. Get hired on the Jobs screen first.");
  const w = workday();
  if (dest === "home" && w.on_shift && w.where === "work") return no("You are still on shift. Tap End shift before you drive home.");
  const c = daily().commute, park = ["turn_off", "get_out", "walk_in"];
  if (c.place === dest) {
    const steps = { running: park, seated: park.slice(1), at_vehicle: park.slice(2), inside: [] }[c.stage];
    if (!steps.length) return no(`You are already inside at ${placeName(dest)}.`);
    return runSteps(steps, refreshWorkday);
  }
  const order = { inside: ["walk_out", "get_in", "start"], at_vehicle: ["get_in", "start"], seated: ["start"], running: [] }[c.stage];
  destPick = DAILY_DESTINATIONS.findIndex(d => d[0] === dest);
  return runSteps(order, () => {
    if (startCommute(true)) setTimeout(() => runSteps(park, refreshWorkday), 5800);   // the easy drive arrives after 5 seconds
  });
}
function startShift() {
  if (!notHandcuffed()) return false;
  const e = data.employment, w = workday(), c = daily().commute, now = new Date();
  if (!e.hired) return no("You do not have a job yet. Get hired on the Jobs screen first.");
  if (w.on_shift) return no(`You are already on shift since ${clockWords(new Date(w.start))}. Tap End shift when you are done.`);
  const role = findRole(e.role_id);
  const homeRemote = c.place === "home" && c.stage === "inside" && role && typeof remoteOk === "function" && remoteOk(role);
  let msg;
  if (onsiteToday()) {
    w.where = "work";
    msg = `You tap your badge on the time clock at ${e.employer}. Beep! You are clocked in at ${clockWords(now)}. Your shift as ${e.role_title} begins.`;
  } else if (homeRemote) {
    w.where = "home";
    msg = `You sign in to work from home at ${clockWords(now)}. Your shift as ${e.role_title} begins.`;
  } else return no("You are not at work. Tap Drive to work first. It walks you out, drives you there and walks you inside.");
  w.on_shift = true;
  w.start = now.toISOString();
  playSeq([["card_tap", 0], ["shift_bell", 800], ...(role && role.sound ? [[role.sound, 2800]] : [])]);
  return done(msg);
}
function endShift() {
  const w = workday(), now = new Date();
  if (!w.on_shift) return no("You are not on shift. Tap Start shift first.");
  const began = new Date(w.start), mins = Math.max(0, Math.floor((now - began) / 60000));
  w.on_shift = false; w.shifts_today += 1; w.minutes_today += mins; w.total_shifts += 1;
  w.log.unshift(`${todayStr()}: shift from ${clockWords(began)} to ${clockWords(now)} (${lengthWords(mins)})`);
  w.log = w.log.slice(0, 20);
  sfx("shift_bell");
  say(`You clock out at ${clockWords(now)} after ${lengthWords(mins)}. Good work today!`, false);
  return workShift();
}
function refreshWorkday() {
  if (!$("workday-actions") || !data) return;
  const e = data.employment, w = workday();
  setText("workday-info", (e.hired ? `Your job: ${e.role_title} at ${e.employer}. ` : "You do not have a job yet. Get hired on the Jobs screen. ") +
    commuteStatus() + " " + (w.on_shift ? `On shift since ${clockWords(new Date(w.start))}. ` : "Not on shift. ") +
    `Shifts today: ${w.shifts_today}, ${lengthWords(w.minutes_today)} worked.`);
  syncButtons($("workday-actions"), [
    ["wd-work", "Drive to work", () => workdayDrive("work"), "Walk out, drive there, park and walk inside"],
    ["wd-home", "Drive home", () => workdayDrive("home"), "Walk out, drive home, park and walk inside"],
    ["wd-start", "Start shift", startShift, "Clock in at the time clock"],
    ["wd-end", "End shift", endShift, "Clock out and get paid"],
  ]);
  setText("workday-log", w.log.length ? "Recent shifts: " + w.log.slice(0, 5).join("; ") + "." : "No shifts yet. Drive to work, then tap Start shift.");
}

// ---------------------------------------------------------------- Children
let childPick = 0;
function showChildrenTab() { return (data.children || []).length > 0 || !!(data.pregnancy && data.pregnancy.active); }
function childKind(stage) { const s = stage.toLowerCase(); return s === "newborn" ? "baby" : (s === "toddler" || s === "preschooler") ? "toddler" : "school"; }
function careFits(ages, kind) { return ages === "all" || (ages === "toddler" ? kind !== "baby" : ages === "school" ? kind === "school" : true); }
function careForChild(kid, id) {
  const a = FW_CHILD_CARE.find(x => x[0] === id);
  const [, label, , ages, points, seq, msg] = a, stage = childStage(kid);
  if (!careFits(ages, childKind(stage))) {
    return no(`${label} is for ${ages === "toddler" ? "toddlers and older" : "school-age children and teens"}. ${kid.name} is a ${stage.toLowerCase()}.`);
  }
  const d = kid.care_done = kid.care_done || {};
  if (d.day !== todayStr()) { d.day = todayStr(); d.list = []; }
  const first = !d.list.includes(id);
  if (first) { d.list.push(id); kid.care = Math.max(20, Math.min(100, (kid.care || 85) + points)); }
  playSeq(seq);
  data.life.mental = clamp(data.life.mental + 1);
  return done(msg.replace("{name}", kid.name) + (first ? "" : ` You already did this today, but ${kid.name} loves it anyway.`) + ` Care ${kid.care} of 100.`);
}
function childSummary(k) {
  const d = k.care_done || {}, did = d.day === todayStr() ? d.list : [];
  const names = FW_CHILD_CARE.filter(a => did.includes(a[0])).map(a => a[1].toLowerCase());
  return `${k.name}, ${childStage(k).toLowerCase()}, care ${k.care || 85} of 100. ${names.length ? "Today you: " + names.join(", ") + "." : "No care yet today."}`;
}
function refreshChildren() {
  const tab = document.querySelector('#tabs button[data-page="children"]');
  if (tab && data) tab.hidden = !showChildrenTab();
  if (!$("children-actions") || !data) return;
  const kids = data.children || [];
  if (childPick >= kids.length) childPick = 0;
  const kid = kids[childPick];
  setText("children-info", kids.length ? childSummary(kid) : "Your baby is on the way! After the baby is born on the Pregnancy screen, you care for your children here.");
  const items = [];
  if (kids.length > 1) items.push(["fw-child", `Child: ${kid.name}. Tap to change`, () => { childPick = (childPick + 1) % kids.length; refreshChildren(); say(childSummary(kids[childPick])); }]);
  if (kid) for (const a of FW_CHILD_CARE) items.push([`fw-care-${a[0]}`, a[1], () => careForChild(kids[childPick], a[0]), a[2]]);
  if (kids.length) items.push(["fw-all", "Care for all my children", careForChildren, "Feed, bathe, read to and play with every child"]);
  items.push(["fw-town", "Children's checkup and school", () => show("town"), "Opens the Town Plaza screen"]);
  syncButtons($("children-actions"), items);
  setText("children-list", kids.length ? kids.map(childSummary).join(" ") : "No children yet.");
}

// ---------------------------------------------------------------- Friends: every player, online and offline
let fwFilter = 0;
function seenWords(p, online, now) {
  if (online) return "online now";
  if (!p.last_seen) return "offline, not seen yet";
  const mins = Math.max(0, Math.floor((now - p.last_seen) / 60000));
  if (mins < 60) return `offline, last seen ${plural(mins, "minute")} ago`;
  if (mins < 60 * 48) return `offline, last seen ${plural(Math.floor(mins / 60), "hour")} ago`;
  return `offline, last seen ${Math.floor(mins / 1440)} days ago`;
}
function refreshAllPlayers() {
  if (!$("all-players") || !data) return;
  const now = Date.now(), which = FW_PLAYER_FILTERS[fwFilter][0];
  const q = ($("friend-search") ? $("friend-search").value : "").trim().toLowerCase();
  const list = everyoneJoined().filter(p => !q || p.name.toLowerCase().includes(q) || (p.city || "").toLowerCase().includes(q));
  const isOn = p => p.you || !p.joined || (p.last_seen && now - p.last_seen <= ONLINE_MS);
  const row = p => `${p.name}${p.you ? " (you)" : data.spouse === p.name ? " (your spouse)" : data.friends.includes(p.name) ? " (friend)" : ""} - ` +
    `${seenWords(p, isOn(p), now)} - in ${p.city || "Open World"}.`;
  const byName = (a, b) => a.name.localeCompare(b.name);
  const on = list.filter(isOn).sort(byName), off = list.filter(p => !isOn(p)).sort(byName);
  const rows = [...(which !== "offline" ? on : []), ...(which !== "online" ? off : [])].map(row);
  setText("all-players-title", `All players: ${on.length + off.length} (${on.length} online, ${off.length} offline)${q ? `, matching "${q}"` : ""}`);
  syncButtons($("all-players-filter"), [["fw-filter", `Show: ${FW_PLAYER_FILTERS[fwFilter][1]}. Tap to change`, () => {
    fwFilter = (fwFilter + 1) % FW_PLAYER_FILTERS.length; refreshAllPlayers(); say(FW_PLAYER_FILTERS[fwFilter][1] + ".");
  }]]);
  // One button per player, so TalkBack, VoiceOver and desktop screen readers stop on every name.
  syncButtons($("all-players"), (rows.length ? rows : ["No players to show."]).map((t, i) => [`pl-${i}-${t.split(" - ")[0]}`, t, () => say(t)]));
}
if ($("friend-search")) $("friend-search").addEventListener("input", () => refreshAllPlayers());

// ---------------------------------------------------------------- settings, keys, and hooks into the game
// Music sits right under Sound effects in Settings. Both are on to start.
CHECKS.splice(CHECKS.findIndex(c => c[0] === "sounds") + 1, 0, ["music", "Music: on or off (Ctrl+M)", "Music on every screen and at concerts"]);
newSave = (orig => function () {
  const d = orig();
  d.settings.music = true;
  d.settings.music_volume = 30;
  d.workday = { on_shift: false, start: "", where: "", day: "", shifts_today: 0, minutes_today: 0, total_shifts: 0, log: [] };
  return d;
})(newSave);
setSetting = (orig => function (key, value) {
  orig(key, value);
  if (key === "music") { if (value) updateMusic(page); else { concertOn = false; musicStop(); } }
  if (key === "music_volume") musicAudio.volume = concertOn ? concertVol() : musicVol();
})(setSetting);
if ($("set-music-volume")) $("set-music-volume").addEventListener("change", () => setSetting("music_volume", Number($("set-music-volume").value)));
buildSettings = (orig => function () {
  orig();
  if ($("set-music-volume")) $("set-music-volume").value = String(data.settings.music_volume ?? 30);
  if ($("music-note")) $("music-note").hidden = MUSIC_OK;
})(buildSettings);
show = (orig => function (name, announce = true) {
  orig(name, announce);
  if (name === "children" && data && !showChildrenTab()) say("The Children screen opens when you start your family: when a baby is on the way or you have children.", false);
  updateMusic(name);
})(show);
refreshAll = (orig => function () {
  orig();
  if (!data) return;
  refreshWorkday(); refreshChildren(); refreshAllPlayers();
})(refreshAll);
document.addEventListener("keydown", e => {
  if (!data || !e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "w") { e.preventDefault(); show("workday"); }
  else if (k === "k") { e.preventDefault(); if (showChildrenTab()) show("children"); else say("The Children screen opens when you start your family: when a baby is on the way or you have children."); }
  else if (k === "m") { e.preventDefault(); toggleMusic(); }
});

if (typeof module !== "undefined") module.exports = { careFits, childKind, seenWords };
