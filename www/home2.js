/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World 2.19.0 for phones, Windows and iPhone: the Closet and Put Things Away screens inside Home.
 * The rules match home_life.py.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

const HL_PLACE_NAMES = Object.fromEntries(HL_PLACES.map(p => [p[0], p[1]]));
function hlEsc(w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function placeFor(name, store = "") {
  if (!HL_STORE_ONLY.includes(store)) {
    const low = name.toLowerCase();
    for (const [words, place] of HL_NAME_PLACES) {
      if (words.some(w => new RegExp("\\b" + hlEsc(w) + "(e?s)?\\b").test(low))) return place;
    }
  }
  return HL_STORE_PLACES[store] || "hall";
}
function homeLife() {
  const h = data.home_life = data.home_life || {};
  if (!h.bags) h.bags = [];
  if (!h.stored) h.stored = {};
  if (!h.outfit) h.outfit = HL_STARTER_OUTFITS[0][0];
  if (!h.shoes) h.shoes = HL_STARTER_SHOES[0][0];
  h.dressed = h.dressed || 0; h.put_away = h.put_away || 0;
  if (!h.moved_in) {
    // Things bought before 2.19.0 were already put away where they belong.
    h.moved_in = true;
    for (const [key, count] of Object.entries((data.city_life || {}).owned_items || {})) {
      const i = key.indexOf(":"), store = key.slice(0, i), name = key.slice(i + 1), place = placeFor(name, store);
      for (let n = 0; n < Math.max(1, count); n++) (h.stored[place] = h.stored[place] || []).push(name);
    }
  }
  for (const p of HL_PLACES) if (!h.stored[p[0]]) h.stored[p[0]] = [];
  return h;
}
function addToBags(name, store = "") {
  const h = homeLife();
  h.bags.push({ name, store, place: placeFor(name, store) });
  h.bags = h.bags.slice(-200);
}
function placeSounds(id) { const p = HL_PLACES.find(x => x[0] === id); return [p[2], p[3]]; }
function bagsText() {
  const n = homeLife().bags.length;
  return n ? `${plural(n, "thing")} in your shopping bags.` : "Your shopping bags are empty. Everything is put away.";
}

// ---------------------------------------------------------------- closet
function hlOutfits() {
  const h = homeLife(), have = new Set(HL_STARTER_OUTFITS.map(o => o[0]));
  const bought = [...new Set([...h.stored.closet, ...h.stored.dresser])].filter(n => !have.has(n)).map(n => [n, "bought at the mall"]);
  return [...HL_STARTER_OUTFITS, ...bought];
}
function hlShoes() {
  const h = homeLife(), have = new Set(HL_STARTER_SHOES.map(o => o[0]));
  return [...HL_STARTER_SHOES, ...[...new Set(h.stored.shoes)].filter(n => !have.has(n)).map(n => [n, "bought at the mall"])];
}
function outfitDetail(n) { return HL_OUTFIT_DETAILS[n] || ["Something you bought at the mall.", "hangers"]; }
function shoeDetail(n) { return HL_SHOE_DETAILS[n] || ["A pair you bought at the mall.", "footstep"]; }
function wearingText() { const h = homeLife(); return `You are wearing your ${h.outfit.toLowerCase()} with ${h.shoes.toLowerCase()}.`; }
let outfitPick = 0, shoePick = 0, putPlace = 0, lookPlace = 0;
function getDressed() {
  const h = homeLife(), o = hlOutfits()[outfitPick], s = hlShoes()[shoePick];
  if (!o || !s) return no("Choose an outfit and shoes first.");
  h.outfit = o[0]; h.shoes = s[0]; h.dressed += 1;
  playSeq([["hangers", 0], ["get_dressed", 900], ["shopping_bag", 3800]]);
  return done(`You open the closet, take out your ${h.outfit.toLowerCase()} and put it on, then slip on your ${h.shoes.toLowerCase()}. You look great!`);
}
function refreshCloset() {
  if (!$("closet-actions") || !data) return;
  const o = hlOutfits(), s = hlShoes();
  if (outfitPick >= o.length) outfitPick = 0;
  if (shoePick >= s.length) shoePick = 0;
  setText("closet-info", `${wearingText()} ${o.length} outfits and ${s.length} pairs of shoes. Clothes and shoes you buy show up here once they are put away.`);
  syncButtons($("closet-actions"), [
    ["outfit", `Outfit: ${o[outfitPick][0]} (for ${o[outfitPick][1]}). Tap to change`, () => {
      outfitPick = (outfitPick + 1) % o.length; const d = outfitDetail(o[outfitPick][0]); sfx(d[1]); refreshCloset();
      say(`${o[outfitPick][0]}, for ${o[outfitPick][1]}. ${d[0]}`); }, outfitDetail(o[outfitPick][0])[0]],
    ["shoe", `Shoes: ${s[shoePick][0]} (for ${s[shoePick][1]}). Tap to change`, () => {
      shoePick = (shoePick + 1) % s.length; const d = shoeDetail(s[shoePick][0]); sfx(d[1]); refreshCloset();
      say(`${s[shoePick][0]}, for ${s[shoePick][1]}. ${d[0]}`); }, shoeDetail(s[shoePick][0])[0]],
    ["dress", "Get dressed", getDressed, "Put on the outfit and shoes you chose"],
    ["wearing", "What am I wearing?", () => say(wearingText())],
    ["back", "Back to My Home", () => show("home")],
  ]);
}

// ---------------------------------------------------------------- put things away
function putAway(index, place) {
  const h = homeLife();
  if (index < 0 || index >= h.bags.length) return no(h.bags.length ? "Choose an item first." : "Your shopping bags are empty. Everything is put away.");
  const item = h.bags.splice(index, 1)[0], where = place || item.place;
  h.stored[where].push(item.name); h.put_away += 1;
  const [o, c] = placeSounds(where);
  playSeq([["shopping_bag", 0], [o, 500], [c, 1700]]);
  let msg = `You put the ${item.name} in the ${HL_PLACE_NAMES[where].toLowerCase()}.`;
  if (where !== item.place) msg += ` It usually goes in the ${HL_PLACE_NAMES[item.place].toLowerCase()}, but this works too.`;
  return done(msg + " " + bagsText());
}
function putAllAway() {
  const h = homeLife();
  if (!h.bags.length) return no("Your shopping bags are empty. Everything is put away.");
  const counts = {};
  for (const it of h.bags) { h.stored[it.place].push(it.name); h.put_away += 1; counts[it.place] = (counts[it.place] || 0) + 1; }
  h.bags = [];
  const seq = [["shopping_bag", 0]];
  let t = 600;
  for (const p of Object.keys(counts).slice(0, 5)) { const [o, c] = placeSounds(p); seq.push([o, t], [c, t + 1000]); t += 1800; }
  playSeq(seq);
  return done("You unpack every bag and put it all away: " + Object.entries(counts).map(([p, n]) => `${n} in the ${HL_PLACE_NAMES[p].toLowerCase()}`).join("; ") + ".");
}
function lookIn(place) {
  const things = homeLife().stored[place], name = HL_PLACE_NAMES[place].toLowerCase();
  if (!things.length) return `The ${name} is empty.`;
  const counts = {};
  for (const t of things) counts[t] = (counts[t] || 0) + 1;
  return `In the ${name}: ` + Object.entries(counts).map(([t, n]) => (n > 1 ? `${n} ${t}` : t)).join(", ") + ".";
}
function refreshStorage() {
  if (!$("storage-actions") || !data) return;
  const h = homeLife(), pl = HL_PLACES[putPlace], lp = HL_PLACES[lookPlace];
  setText("storage-info", bagsText());
  const items = h.bags.slice(0, 30).map((b, i) => [`bag-${i}-${b.name}`, `Put away: ${b.name}`, () => putAway(i),
    `Goes in the ${HL_PLACE_NAMES[b.place].toLowerCase()}`]);
  items.push(["all", "Put everything away", putAllAway, "Each thing goes where it belongs"]);
  items.push(["place", `Or put the first thing in: ${pl[1]}. Tap to change`, () => {
    putPlace = (putPlace + 1) % HL_PLACES.length; sfx("cupboard"); refreshStorage(); say(HL_PLACES[putPlace][1] + "."); }]);
  items.push(["here", `Put the first thing in the ${pl[1].toLowerCase()}`, () => putAway(0, pl[0])]);
  items.push(["lookplace", `Look in: ${lp[1]}. Tap to change`, () => {
    lookPlace = (lookPlace + 1) % HL_PLACES.length; sfx("drawer_open"); refreshStorage(); say(HL_PLACES[lookPlace][1] + "."); }]);
  items.push(["look", `Look inside the ${lp[1].toLowerCase()}`, () => { playSeq([[lp[2], 0], [lp[3], 1800]]); say((HL_PLACE_DETAILS[lp[0]] || "") + " " + lookIn(lp[0])); }, HL_PLACE_DETAILS[lp[0]]]);
  items.push(["takeout", `Take the first thing out of the ${lp[1].toLowerCase()}`, () => {
    const things = h.stored[lp[0]];
    if (!things.length) return say(lookIn(lp[0]));
    const name = things.shift();
    h.bags.push({ name, store: "", place: placeFor(name) });
    playSeq([["drawer_open", 0], ["shopping_bag", 900]]);
    return done(`You take the ${name} out of the ${lp[1].toLowerCase()}. It is in your bag now.`);
  }]);
  items.push(["back", "Back to My Home", () => show("home")]);
  syncButtons($("storage-actions"), items);
}
function refreshHomeNav() {
  if (!$("home-nav") || !data) return;
  syncButtons($("home-nav"), [
    ["closet", "Closet (Control L)", () => show("closet"), wearingText()],
    ["storage", "Put Things Away (Control P)", () => show("storage"), bagsText()],
  ]);
}

// ---------------------------------------------------------------- purchases go into the shopping bags
applyItem = (orig => function (store, it) {
  homeLife();
  let notes = orig(store, it);
  if (it.furniture) homeLife().stored.living.push(it.name);
  else { addToBags(it.name, store.id); notes = (notes ? notes + ", " : "") + "in your shopping bag (put it away at home)"; }
  return notes;
})(applyItem);
buyMallItem = (orig => function (it) {
  homeLife();
  const before = data.money, r = orig(it);
  if (data.money < before && it.kind !== "mall_meal") addToBags(it.name, ["grocery", "coffee", "grocery_bundle"].includes(it.kind) ? "grocery" : "mall");
  return r;
})(buyMallItem);
buyItem = (orig => function (it) {
  homeLife();
  const before = data.money, r = orig(it);
  if (data.money < before && ["smoke", "drink", "license"].includes(it.kind)) addToBags(it.name, { smoke: "dollar", drink: "grocery", license: "office" }[it.kind]);
  return r;
})(buyItem);

// ---------------------------------------------------------------- music, sounds, keys and refresh
Object.assign(FW_TAB_MUSIC, { closet: FW_TAB_MUSIC.home, storage: FW_TAB_MUSIC.home });
Object.assign(FW_TAB_ARRIVAL_SOUNDS, { closet: "hangers", storage: "shopping_bag" });
show = (orig => function (name, announce = true) {
  orig(name, announce);
  if (announce && name === "closet" && data) say("Closet. " + wearingText(), false);
  if (announce && name === "storage" && data) say("Put Things Away. " + bagsText(), false);
})(show);
refreshAll = (orig => function () {
  orig();
  if (!data) return;
  refreshHomeNav(); refreshCloset(); refreshStorage();
})(refreshAll);
document.addEventListener("keydown", e => {
  if (!data || !e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "l") { e.preventDefault(); show("closet"); }
  else if (k === "p") { e.preventDefault(); show("storage"); }
});

if (typeof module !== "undefined") module.exports = { placeFor };
