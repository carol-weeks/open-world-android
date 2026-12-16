/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World 2.22.0 for phones, Windows and iPhone: holidays at the mall. Choose the holiday on the Mall screen or
 * in Settings (Automatic by the calendar, New Year's, Valentine's Day, St. Patrick's Day, Easter, Fourth of July,
 * Halloween, Thanksgiving, Christmas, or none). Each has decorations, its own mall sounds, music and an activity.
 * Christmas adds Santa, the bell ringer and gift wrapping. "Walk around the mall" plays real mall sounds.
 * The rules match holidays.py and christmas.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 * Music by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License.
 * The carols and the new holiday songs are uncompressed WAV files in sounds/music.
 */
"use strict";

for (const slug of XM_CAROL_ORDER) MUSIC_EXT[slug] = "wav";
for (const slug of Object.keys(HOL_MUSIC_WAV)) MUSIC_EXT[slug] = "wav";

function holSetting() { return (data && data.settings && data.settings.mall_holiday) || "auto"; }
function holEaster(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = (h + l - 7 * m + 114) % 31 + 1;
  return new Date(y, month - 1, day);
}
function holThanksgiving(y) {
  const first = new Date(y, 10, 1);
  return new Date(y, 10, 1 + ((4 - first.getDay() + 7) % 7) + 21);
}
function holForDate(d = new Date()) {
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  const today = new Date(y, d.getMonth(), day), tg = holThanksgiving(y).getDate(), ea = holEaster(y);
  if ((m === 12 && day >= 31) || (m === 1 && day <= 6)) return "new_year";
  if (m === 2 && day <= 14) return "valentines";
  if (m === 3 && day >= 10 && day <= 17) return "st_patricks";
  if (today >= new Date(y, ea.getMonth(), ea.getDate() - 7) && today <= new Date(y, ea.getMonth(), ea.getDate() + 1)) return "easter";
  if ((m === 6 && day >= 28) || (m === 7 && day <= 5)) return "july4";
  if (m === 10) return "halloween";
  if (m === 11 && day <= tg) return "thanksgiving";
  if (m === 11 || m === 12) return "christmas";
  return null;
}
function holCurrent() {
  const s = holSetting();
  if (HOL_HOLIDAYS[s]) return s;
  if (s === "none") return null;
  return holForDate();
}
function holName(h) { return h && HOL_HOLIDAYS[h] ? HOL_HOLIDAYS[h].name : "No holiday"; }
function xmInSeason() { return holCurrent() === "christmas"; }
function xmDaysUntil(d = new Date()) {
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  let x = new Date(d.getFullYear(), 11, 25);
  if (today > x) x = new Date(d.getFullYear() + 1, 11, 25);
  return Math.round((x - today) / 86400000);
}
function holGreeting(h) {
  if (h === "christmas") {
    const n = xmDaysUntil();
    const when = n === 0 ? "It is Christmas Day!" : n === 1 ? "Tomorrow is Christmas!" : n < 40 ? `${n} days until Christmas.` : "Merry Christmas and Happy New Year!";
    return `The Open World Mall is decorated for Christmas. ${when} Christmas carols are playing. Press Look at the decorations to hear about them.`;
  }
  if (!h) return "Walk around the mall to hear shoppers, the escalator, the fountain and the stores.";
  return HOL_HOLIDAYS[h].greeting + " Press Look at the decorations to hear about them.";
}
function holSongTitle(slug) {
  if (XM_CAROLS[slug]) return XM_CAROLS[slug][0];
  if (HOL_MUSIC_WAV[slug]) return HOL_MUSIC_WAV[slug];
  return FW_TRACKS[slug] ? FW_TRACKS[slug][0] : slug.replace(/_/g, " ");
}
function xmData() { return data.christmas || (data.christmas = {}); }
let holSongStart = -1;

// The mall sounds like the holiday (every place that plays the mall background).
Sfx.scene = (orig => function (chan, name, ...rest) {
  if (name === "page_mall" && data) { const h = holCurrent(); if (h) name = HOL_HOLIDAYS[h].scene; }
  return orig.call(this, chan, name, ...rest);
})(Sfx.scene);

// Holiday music on the Mall screen, one song after another, a different one first on each visit.
updateMusic = (orig => function (name) {
  name = name || page;
  const h = name === "mall" && data ? holCurrent() : null;
  if (h && !concertOn && data.settings.music && !trip && !bookPlaying()) {
    const songs = HOL_HOLIDAYS[h].music;
    const same = musicCycle && songs.length === musicCycle.length && songs.every(x => musicCycle.includes(x));
    if (!same || musicAudio.paused) holSongStart = (holSongStart + 1) % songs.length;
    const list = songs.map((_, i) => songs[(holSongStart + i) % songs.length]);
    if (musicPlay(list, musicVol(), true, null, 0, true)) return;
  }
  return orig(name);
})(updateMusic);

function setMallHoliday(v) {
  setSetting("mall_holiday", v);
  if (page === "mall") { refreshAll(); updateMusic("mall"); if (snd()) Sfx.scene("room", "page_mall", 0.36, true); }
  const h = holCurrent();
  say(h ? `The mall is now decorated for ${holName(h)}.` : "No holiday decorations at the mall.");
}
function holSelect(id) {
  const sel = document.createElement("select");
  sel.id = id;
  sel.setAttribute("aria-description", "Choose which holiday the mall is decorated for, with its music, or Automatic by the calendar");
  for (const [v, text] of HOL_SETTING_CHOICES) {
    const o = document.createElement("option");
    o.value = v; o.textContent = text;
    sel.append(o);
  }
  sel.value = holSetting();
  sel.addEventListener("change", () => setMallHoliday(sel.value));
  return sel;
}

function xmWalk() {
  const x = xmData(), step = x.walk || 0;
  x.walk = step + 1;
  const items = XM_MALL_WALK.concat(xmInSeason() ? XM_MALL_WALK_XMAS : []);
  const [text, s] = items[step % items.length];
  sfx(s); save();
  say(text);
}
function xmDecoration() {
  const h = holCurrent() || "christmas", x = xmData(), key = "deco_" + h, i = x[key] || 0;
  const decos = HOL_HOLIDAYS[h].decorations, n = decos.length;
  x[key] = i + 1;
  const [where, what, s] = decos[i % n];
  sfx(s); save();
  say(`${where}: ${what} (${i % n + 1} of ${n})`);
}
function holActivity() {
  const h = holCurrent(), act = h && HOL_HOLIDAYS[h].activity;
  if (!act) return say("There is no activity for this holiday.");
  const [label, text, s, cost] = act;
  if (cost && data.money < cost) return say(`That costs $${cost}. You don't have enough cash.`);
  if (cost) data.money = Math.round((data.money - cost) * 100) / 100;
  const hd = data.holidays || (data.holidays = {});
  hd[h] = (hd[h] || 0) + 1;
  sfx(s); save(); refreshAll();
  say(text);
}
function xmSanta() {
  if (data.money < XM_SANTA_PHOTO) return say(`A photo with Santa costs $${XM_SANTA_PHOTO}. You don't have enough cash.`);
  data.money = Math.round((data.money - XM_SANTA_PHOTO) * 100) / 100;
  const x = xmData();
  x.santa_visits = (x.santa_visits || 0) + 1;
  data.inventory.santa_photos = (data.inventory.santa_photos || 0) + 1;
  const p = data.inventory.santa_photos;
  sfx("xmas_santa"); save(); refreshAll();
  say(`${XM_SANTA_LINES[Math.floor(Math.random() * XM_SANTA_LINES.length)]} You tell Santa your Christmas wish and an elf takes your photo. ` +
      `$${XM_SANTA_PHOTO} paid. You have ${p} photo${p === 1 ? "" : "s"} with Santa.`);
}
function xmGive(amount) {
  if (data.money < amount) return say("You don't have that much cash.");
  data.money = Math.round((data.money - amount) * 100) / 100;
  const x = xmData();
  x.given = Math.round(((x.given || 0) + amount) * 100) / 100;
  sfx("xmas_bell_ringer"); save(); refreshAll();
  say(`You drop ${money(amount)} in the red kettle. The bell ringer says: Thank you, and Merry Christmas! You have given ${money(x.given)} this season.`);
}
function xmWrap() {
  if (data.money < XM_GIFT_WRAP) return say(`Gift wrapping is a $${XM_GIFT_WRAP} donation. You don't have enough cash.`);
  data.money = Math.round((data.money - XM_GIFT_WRAP) * 100) / 100;
  const x = xmData();
  x.wrapped = (x.wrapped || 0) + 1;
  sfx("xmas_gift_open"); save(); refreshAll();
  say(`A volunteer wraps your gift in shiny red paper with a curly gold ribbon. $${XM_GIFT_WRAP} donated. Gifts wrapped this season: ${x.wrapped}.`);
}
function xmWhichCarol() {
  const h = holCurrent();
  if (h && musicSlug && HOL_HOLIDAYS[h].music.includes(musicSlug) && !musicAudio.paused) return say(`Now playing: ${holSongTitle(musicSlug)}. Music by Kevin MacLeod.`);
  if (!data.settings.music) return say("Music is off. Turn it on in Settings to hear the holiday music.");
  say("No holiday song is playing right now.");
}

refreshMall = (orig => function () {
  orig();
  const h = holCurrent();
  if (!$("mall-holiday")) {
    const lab = document.createElement("label");
    lab.setAttribute("for", "mall-holiday");
    lab.textContent = "Holiday at the mall";
    $("mall-xmas-info").before(lab, holSelect("mall-holiday"));
  }
  if ($("mall-holiday").value !== holSetting()) $("mall-holiday").value = holSetting();
  setText("mall-xmas-head", h ? `${holName(h)} at the mall` : "Around the mall");
  setText("mall-xmas-info", holGreeting(h));
  const btns = [["xm-walk", "Walk around the mall", xmWalk, "Hear the usual sounds of the mall, one at a time"]];
  if (h) btns.push(["xm-deco", "Look at the decorations", xmDecoration, "Hear about the next holiday decoration in the mall"]);
  const act = h && HOL_HOLIDAYS[h].activity;
  if (act) btns.push(["hol-act", act[0], holActivity, `${holName(h)} activity`]);
  if (h === "christmas") btns.push(
    ["xm-santa", `Visit Santa ($${XM_SANTA_PHOTO})`, xmSanta, "Tell Santa your wish and get a photo"],
    ["xm-give", "Give to the bell ringer ($5)", () => xmGive(5), "Drop five dollars in the red kettle"],
    ["xm-wrap", `Gift wrap ($${XM_GIFT_WRAP})`, xmWrap, "Have a gift wrapped for a small donation"]);
  if (h) btns.push(["xm-carol", "Which song is playing?", xmWhichCarol, "Say the name of the holiday song that is playing"]);
  syncButtons($("mall-xmas"), btns);
})(refreshMall);

// Settings: Holiday at the mall.
buildSettings = (orig => function () {
  orig();
  const box = $("settings-checks");
  if (!box || $("set-holiday")) return;
  const lab = document.createElement("label");
  lab.setAttribute("for", "set-holiday");
  lab.textContent = "Holiday at the mall";
  box.append(lab, holSelect("set-holiday"));
})(buildSettings);
