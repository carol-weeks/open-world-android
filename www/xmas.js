/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World 2.22.0 for phones, Windows and iPhone: Christmas at the mall (November 20 to January 6, or always,
 * or never), with decorations, Santa, the bell ringer, gift wrapping and 11 Christmas carols in the background,
 * and "Walk around the mall" with real mall sounds. The rules match christmas.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 * Carols: music by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 License.
 * The carols are uncompressed WAV files in sounds/music.
 */
"use strict";

for (const slug of XM_CAROL_ORDER) MUSIC_EXT[slug] = "wav";

function xmSetting() { return (data && data.settings && data.settings.christmas) || "auto"; }
function xmInSeason(d = new Date()) {
  const s = xmSetting();
  if (s === "on") return true;
  if (s === "off") return false;
  const m = d.getMonth() + 1, day = d.getDate();
  return (m === 11 && day >= 20) || m === 12 || (m === 1 && day <= 6);
}
function xmDaysUntil(d = new Date()) {
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  let x = new Date(d.getFullYear(), 11, 25);
  if (today > x) x = new Date(d.getFullYear() + 1, 11, 25);
  return Math.round((x - today) / 86400000);
}
function xmGreeting() {
  const n = xmDaysUntil();
  const when = n === 0 ? "It is Christmas Day!" : n === 1 ? "Tomorrow is Christmas!" : n < 40 ? `${n} days until Christmas.` : "Merry Christmas and Happy New Year!";
  return `The Open World Mall is decorated for Christmas. ${when} Christmas carols are playing. Press Look at the decorations to hear about them.`;
}
function xmData() { return data.christmas || (data.christmas = {}); }
function xmCarolTitle(slug) { return (XM_CAROLS[slug] || [slug])[0]; }
let xmCarolStart = -1;

// The mall sounds like Christmas in season (every place that plays the mall background).
Sfx.scene = (orig => function (chan, name, ...rest) {
  if (name === "page_mall" && data && xmInSeason()) name = "page_mall_xmas";
  return orig.call(this, chan, name, ...rest);
})(Sfx.scene);

// Christmas carols on the Mall screen, one after another, a different one first on each visit.
updateMusic = (orig => function (name) {
  name = name || page;
  if (name === "mall" && data && xmInSeason() && !concertOn && data.settings.music && !trip && !bookPlaying()) {
    if (!musicCycle || musicAudio.paused) xmCarolStart = (xmCarolStart + 1) % XM_CAROL_ORDER.length;
    const list = XM_CAROL_ORDER.map((_, i) => XM_CAROL_ORDER[(xmCarolStart + i) % XM_CAROL_ORDER.length]);
    if (musicPlay(list, musicVol(), true, null, 0, true)) return;
  }
  return orig(name);
})(updateMusic);

function xmWalk() {
  const x = xmData(), step = x.walk || 0;
  x.walk = step + 1;
  const items = XM_MALL_WALK.concat(xmInSeason() ? XM_MALL_WALK_XMAS : []);
  const [text, snd] = items[step % items.length];
  sfx(snd); save();
  say(text);
}
function xmDecoration() {
  const x = xmData(), i = x.deco || 0, n = XM_DECORATIONS.length;
  x.deco = i + 1;
  const [where, what, snd] = XM_DECORATIONS[i % n];
  sfx(snd); save();
  say(`${where}: ${what} (${i % n + 1} of ${n})`);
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
  if (musicSlug && XM_CAROLS[musicSlug] && !musicAudio.paused) return say(`Now playing: ${xmCarolTitle(musicSlug)}. Music by Kevin MacLeod.`);
  if (!data.settings.music) return say("Music is off. Turn it on in Settings to hear the carols.");
  say("No carol is playing right now.");
}

refreshMall = (orig => function () {
  orig();
  const on = xmInSeason();
  setText("mall-xmas-head", on ? "Christmas at the mall" : "Around the mall");
  setText("mall-xmas-info", on ? xmGreeting() : "Walk around the mall to hear shoppers, the escalator, the fountain and the stores.");
  const btns = [["xm-walk", "Walk around the mall", xmWalk, "Hear the usual sounds of the mall, one at a time"]];
  if (on) btns.push(
    ["xm-deco", "Look at the decorations", xmDecoration, "Hear about the next Christmas decoration in the mall"],
    ["xm-santa", `Visit Santa ($${XM_SANTA_PHOTO})`, xmSanta, "Tell Santa your wish and get a photo"],
    ["xm-give", "Give to the bell ringer ($5)", () => xmGive(5), "Drop five dollars in the red kettle"],
    ["xm-wrap", `Gift wrap ($${XM_GIFT_WRAP})`, xmWrap, "Have a gift wrapped for a small donation"],
    ["xm-carol", "Which carol is playing?", xmWhichCarol, "Say the name of the Christmas carol that is playing"]);
  syncButtons($("mall-xmas"), btns);
})(refreshMall);

// Settings: Christmas at the mall.
buildSettings = (orig => function () {
  orig();
  const box = $("settings-checks");
  if (!box || $("set-christmas")) return;
  const lab = document.createElement("label");
  lab.setAttribute("for", "set-christmas");
  lab.textContent = "Christmas at the mall";
  const sel = document.createElement("select");
  sel.id = "set-christmas";
  sel.setAttribute("aria-description", "When the mall has Christmas decorations, Santa and Christmas carols");
  for (const [v, text] of XM_SETTING_CHOICES) {
    const o = document.createElement("option");
    o.value = v; o.textContent = text;
    sel.append(o);
  }
  sel.value = xmSetting();
  sel.addEventListener("change", () => {
    setSetting("christmas", sel.value);
    if (page === "mall") { refreshAll(); updateMusic("mall"); }
    say(`Christmas at the mall: ${sel.options[sel.selectedIndex].text}.`);
  });
  box.append(lab, sel);
})(buildSettings);
