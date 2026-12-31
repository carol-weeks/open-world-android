// Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// 2.41.0: self-voicing (the game reads everything you move to), the screen reader speech switch, touch reading and
// the robots' own voices. The same as self_voice.py in Open World for Linux. Gestures are in touch.js.
"use strict";

// ---- settings ----
load = (orig => function () {
  const d = orig(), s = d.settings, reader = screenReaderOn();
  if (!("self_voice" in s)) {
    s.self_voice = !reader;
    if (s.reader === false) Object.assign(s, { talkback: false, speech: false, self_voice: false }); // the old switch for playing by sight only
  }
  s.reader = true;
  if (!("bot_voices" in s)) s.bot_voices = true;
  if (!("touch_reading" in s)) s.touch_reading = false;
  return d;
})(load);
for (const [k, label, desc] of [
  ["touch_reading", "Touch reading for blind players: on or off", "When TalkBack or VoiceOver is off: slide a finger to hear what is there, double tap to press it. Tap with three fingers to switch."],
  ["bot_voices", "Robots talk with their own voices", "Worker bots, cleaner bots and the food robots each say something in their own voice."],
  ["speech", "Speak game messages when self-voicing is off", "The game's own voice reads its messages only."],
  ["talkback", "Screen reader speech: on or off", "Game messages go to TalkBack, NVDA, JAWS, Narrator or VoiceOver. Off: it only reads what you move to."],
  ["self_voice", "Self-voicing: on or off", "The game reads everything you move to, and its messages, with its own voice. No screen reader is needed. F7 on a keyboard."],
]) {
  const old = CHECKS.findIndex(c => c[0] === k);
  if (old >= 0) CHECKS.splice(old, 1);
  CHECKS.unshift([k, label, desc]);
}
const svOn = () => !!data && !!data.settings.self_voice;
// TalkBack takes all touches for itself, so touch reading steps aside while it runs.
const svTouch = () => !!data && !!data.settings.touch_reading && !(NATIVE && screenReaderOn());

// ---- what a thing on the screen says ----
const svTidy = t => (t || "").replace(/\s+/g, " ").trim();
function svName(el) {
  const by = el.getAttribute("aria-labelledby");
  if (el.getAttribute("aria-label")) return svTidy(el.getAttribute("aria-label"));
  if (by) return svTidy(by.split(" ").map(i => ($(i) || {}).textContent).join(" "));
  if (el.labels && el.labels.length) {
    const c = el.labels[0].cloneNode(true);
    c.querySelectorAll("input,select,textarea").forEach(x => x.remove());
    return svTidy(c.textContent);
  }
  return svTidy(/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ? el.placeholder || el.title : el.innerText || el.textContent || el.title);
}
function svValue(el) {
  if (el.type === "checkbox") return el.checked ? "on, checked" : "off, not checked";
  if (el.type === "radio") return el.checked ? "chosen" : "not chosen";
  if (el.tagName === "SELECT") return el.selectedIndex < 0 ? "nothing chosen" : `${svTidy(el.options[el.selectedIndex].text)}, ${el.selectedIndex + 1} of ${el.options.length}`;
  if (el.type === "password") return el.value ? `${el.value.length} characters` : "blank";
  if (/^(INPUT|TEXTAREA)$/.test(el.tagName)) return el.value || "blank";
  return "";
}
function svKind(el) {
  const t = el.tagName;
  if (el.getAttribute("role") === "switch") return "switch";
  if (t === "BUTTON" || el.getAttribute("role") === "button") return "button";
  if (t === "A") return "link";
  if (/^H\d$/.test(t)) return "heading";
  if (t === "SELECT") return "list of choices";
  if (t === "SUMMARY") return el.parentElement.open ? "open, press to close" : "closed, press to open";
  if (t === "TEXTAREA") return "text box";
  if (t === "INPUT") return { checkbox: "check box", radio: "choice button", number: "number box", range: "slider", time: "time" }[el.type] || "text box";
  return "";
}
function svDescribe(el) {
  const by = el.getAttribute("aria-describedby");
  return [svName(el), svKind(el), svValue(el), el.getAttribute("aria-current") ? "current" : "",
          el.getAttribute("aria-pressed") === "true" ? "pressed" : "", el.disabled || el.getAttribute("aria-disabled") === "true" ? "not available" : "",
          svTidy(el.getAttribute("aria-description") || (by && $(by) ? $(by).textContent : ""))]
    .filter(Boolean).map(t => t.replace(/[. ]+$/, "")).join(". ") + ".";
}

// ---- speaking what you move to ----
let svMessageAt = 0, svLast = "";
say = (orig => function (text, urgent = true) { svMessageAt = Date.now(); svLast = text; return orig(text, urgent); })(say);
// Waits its turn when the game has just said something; otherwise it interrupts.
function svTell(text) { if (text) talk(text, Date.now() - svMessageAt > 500); }
document.addEventListener("focusin", e => {
  if (svOn() && e.target instanceof HTMLElement && e.target !== svAt && e.target.id !== "main") { svAt = e.target; svTell(svDescribe(e.target)); }
});
document.addEventListener("focusout", e => { if (svAt === e.target) svAt = null; });
document.addEventListener("change", e => {
  if (svOn() && (e.target.tagName === "SELECT" || /^(checkbox|radio|range|time|number)$/.test(e.target.type))) svTell(svValue(e.target));
});
const SV_TEXT = /^(text|search|password|url|email|tel|)$/;
document.addEventListener("input", e => {
  const el = e.target;
  if (!svOn() || !(el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && SV_TEXT.test(el.type)))) return;
  if (el.type === "password") return svTell(e.data ? "star" : "deleted");
  if (e.data === " ") return svTell(el.value.slice(0, el.selectionStart).trim().split(/\s+/).pop() || "space");
  svTell(e.data ? (e.data.length === 1 && e.data !== e.data.toLowerCase() ? `capital ${e.data}` : e.data) : /^delete/.test(e.inputType || "") ? "deleted" : el.value || "blank");
});

// ---- everything on the screen, in reading order ----
const SV_WANT = "button,a[href],input,select,textarea,summary,h1,h2,h3,h4,p,li,td,th,dt,dd,[role=status],[role=button]";
const SV_CONTROL = "button,a[href],input,select,textarea,summary,[role=button]";
function svItems() {
  return [...document.body.querySelectorAll(SV_WANT)].filter(el => {
    if (el.closest("[hidden],[aria-hidden=true]") || !el.getClientRects().length) return false;
    if (el.matches(SV_CONTROL)) return true;
    return !el.parentElement.closest(SV_CONTROL) && !el.querySelector(SV_WANT) && !!svTidy(el.textContent);
  });
}
function svScreenText() {
  const root = $("page-" + page);
  return root ? svTidy(svItems().filter(el => root.contains(el) && !el.matches(SV_CONTROL)).map(el => el.textContent).join(". ").replace(/([.!?:])\. /g, "$1 ")) : "";
}
function svReadScreen() { talk(svScreenText() || "Nothing to read here.", true); }

// ---- touch reading ----
let svAt = null;
function svGo(el) {
  svAt = el;
  el.scrollIntoView({ block: "nearest" });
  document.querySelectorAll(".sv-at").forEach(x => x.classList.remove("sv-at"));
  el.classList.add("sv-at");
  talk(svDescribe(el), true);
}
function svHit(x, y) {
  let el = document.elementFromPoint(x, y);
  if (!el) return null;
  const lab = el.closest("label");
  if (lab && lab.control) return lab.control;
  el = el.closest(SV_CONTROL) || el.closest(SV_WANT);
  return el && svItems().includes(el) ? el : null;
}
function svStep(by) {
  const all = svItems(), i = svAt && svAt.isConnected ? all.indexOf(svAt) : -1;
  if (!all.length) return;
  if (i < 0) return svGo(all.find(el => ($("page-" + page) || document.body).contains(el)) || all[0]);
  if (!all[i + by]) return talk(by > 0 ? "End of the screen." : "Top of the screen.", true);
  svGo(all[i + by]);
}
function svPress() {
  const el = svAt;
  if (!el || !el.isConnected || !el.getClientRects().length) return talk("Nothing is chosen. Touch something first.", true);
  if (el.disabled) return talk("Not available.", true);
  if (el.tagName === "SELECT" || /^(number|range|time)$/.test(el.type)) return talk("Swipe up or down with one finger to change it.", true);
  if (/^(INPUT|TEXTAREA)$/.test(el.tagName) && SV_TEXT.test(el.type === "textarea" ? "" : el.type)) { el.focus(); return talk("Type now.", true); }
  if (el.matches(SV_CONTROL)) return el.click();
  talk(svDescribe(el), true);
}
function svUpDown(by) {
  const el = svAt && svAt.isConnected && !svAt.disabled ? svAt : null;
  if (el && el.tagName === "SELECT") {
    el.selectedIndex = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + by));
    return el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  if (el && /^(number|range|time)$/.test(el.type)) {
    if (by > 0) el.stepUp(); else el.stepDown();
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  const was = window.scrollY;
  window.scrollBy({ top: by * innerHeight * 0.8, behavior: "instant" });
  talk(window.scrollY !== was ? "Scrolled." : "No more this way.", true);
}
function svGesture([name, fingers, x, y]) {
  if (name === "tap" && fingers === 3) return svFlip("touch_reading");
  if (!svTouch()) return;
  if (name === "tap" && fingers === 2) return stopSpeech();
  if (fingers >= 2) {
    const tabs = [...document.querySelectorAll("#tabs button")];
    if ((name !== "left" && name !== "right") || $("tabs").hidden || !tabs.length) return;
    const i = tabs.findIndex(b => b.dataset.page === page), n = tabs.length;
    svAt = null;
    return show(tabs[(i + (name === "left" ? 1 : -1) + n) % n].dataset.page);
  }
  if (name === "tap" || name === "explore") {
    const el = svHit(x, y);
    if (el && (name === "tap" || el !== svAt)) svGo(el);
  } else if (name === "double") svPress();
  else if (name === "left" || name === "right") svStep(name === "right" ? 1 : -1);
  else svUpDown(name === "up" ? 1 : -1);
}
const svHands = new Gestures();
for (const [type, step] of [["touchstart", "down"], ["touchmove", "move"], ["touchend", "up"]]) {
  document.addEventListener(type, e => {
    if (!data) return;
    const mine = svTouch();
    if (mine) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); if (type === "touchend") Sfx.unlock(); }
    const now = performance.now() / 1000;
    for (const t of e.changedTouches) svHands[step](t.identifier, t.clientX, t.clientY, now).forEach(svGesture);
  }, { capture: true, passive: false });
}
document.addEventListener("touchcancel", () => svHands.cancel(), true);
setInterval(() => svHands.tick(performance.now() / 1000).forEach(svGesture), 50);

// ---- the switches ----
function svFlip(key) { setSetting(key, !data.settings[key]); }
setSetting = (orig => function (key, value) {
  orig(key, value);
  if (!["self_voice", "touch_reading", "talkback", "speech"].includes(key)) return;
  if (key === "touch_reading") {
    svHands.cancel();
    if (value) data.settings.self_voice = true;
    say(value ? "Touch reading is on. Slide one finger to hear what is under it, and double tap to press it. Swipe right or left for the next or previous thing, up or down to change a value or scroll. Swipe with two fingers for the next screen, tap with two fingers to stop the voice, and tap with three fingers to turn touch reading off."
      : "Touch reading is off. A tap presses a button right away. Tap with three fingers to turn it on.");
    if (value && NATIVE && screenReaderOn()) say("TalkBack is on, so TalkBack reads what you touch. Touch reading starts when TalkBack is off.", false);
  } else if (key === "self_voice") {
    const text = value ? "Self-voicing is on. The game reads everything you move to. Tap with three fingers for touch reading. On a keyboard, F3 reads the screen, F4 repeats the last message, Control stops the voice, and F7 turns self-voicing off."
      + (screenReaderOn() ? " If you hear things twice, turn off your screen reader or self-voicing." : "")
      : "Self-voicing is off." + (data.settings.speech ? " Game messages are still spoken." : "");
    say(text);
    if (!value && !data.settings.speech) talk(text, true);
  } else if (key === "talkback") {
    if (!value) data.settings.captions = true;
    say(value ? "Screen reader speech is on. Game messages go to TalkBack or your screen reader."
              : "Screen reader speech is off. Messages show on screen as captions.");
  }
  save(); refreshTopbar(); refreshDailySettings();
  CHECKS.forEach(([k], i) => { const cb = $("settings-checks").querySelectorAll("input")[i]; if (cb) cb.checked = !!data.settings[k]; });
})(setSetting);
document.addEventListener("keydown", e => {
  if (!data) return;
  if (e.key === "Control") stopSpeech();
  const f = { F7: () => svFlip("self_voice"), F3: svReadScreen, F4: () => talk(svLast || "No message yet.", true) }[e.key];
  if (f) { e.preventDefault(); f(); }
});
for (const [id, f] of [["read-screen", svReadScreen], ["sv-welcome", () => svFlip("self_voice")], ["touch-welcome", () => svFlip("touch_reading")]])
  if ($(id)) $(id).addEventListener("click", f);

// ---- the robots' voices ----
let svBotTimer = 0;
function botVoice(id, what) { return (BOT_VOICES[id] || {})[what] ? [`bot_${id}_${what}`, BOT_VOICES[id][what]] : null; }
// The line that fits what you just did: get, collect, clean or assign.
function botVoiceFor(d, id, did, ok) {
  const rec = botHave(d, id);
  if (!rec || (!ok && (did === "get" || did === "assign"))) return null;
  return botVoice(id, did === "get" ? (rec.own ? "mine" : "hi") : did === "assign" ? "hi" : ok ? "work" : "wait");
}
function botSpeak(line, id) {
  if (!line || !data.settings.bot_voices) return;
  const b = botFind(id), who = b ? botShort(b) : id === "car" ? "The robot car" : "The drone";
  addCaption(`${who} says: ${line[1]}`);
  clearTimeout(svBotTimer);
  // After the message about it: the time the game's voice, or the screen reader, needs to read it.
  const reader = !data.settings.speech && !data.settings.self_voice && data.settings.talkback && screenReaderOn();
  const wait = Math.max(1200, talkUntil - Date.now(), reader ? Math.min(7000, svLast.length * 60) : 0);
  svBotTimer = setTimeout(() => {
    if (snd()) sfx(line[0]);
    else if (data.settings.speech || data.settings.self_voice) talk(line[1], false);
  }, wait);
}
