// Primary owners: Carol Weeks and Joshua Hildebrand
/* Open World 2.21.0: a short, light-hearted greeting each time you walk into a screen (Josh asked
   for it). The words are in greetings_data.js (made from the computer version's tools/greetings.json).
   Each screen has three greetings that take turns. A greeting waits a moment, so TalkBack or VoiceOver
   says the screen's name first, and is skipped when you have already moved on, so moving through the
   screens quickly stays quiet. The same screen does not greet you again for two minutes. A recorded
   voice (sounds/greetings, uncompressed WAV made with ElevenLabs) plays when there is one; otherwise
   the game speaks the words. Settings has a switch to turn greetings off. */
const GREET_DELAY = 1200;
const GREET_AGAIN = 120000;
let greetTimer = 0;
let greetAudio = null;
const greetLast = {};
const greetTurn = {};
OW_GREETINGS.aiwork = OW_GREETINGS.bots;            // 2.42.0: the bots greet you on the AI Work screen

function greetingsOn() { return !!data && data.settings.greetings !== false; }

function greetingDue(name) {
  if (!OW_GREETINGS[name]) return false;
  const seen = greetLast[name];
  return seen === undefined || Date.now() - seen >= GREET_AGAIN;
}

function nextGreeting(name) {
  const lines = OW_GREETINGS[name];
  if (greetTurn[name] === undefined) greetTurn[name] = Math.floor(Math.random() * lines.length);
  const i = greetTurn[name] % lines.length;
  greetTurn[name] = i + 1;
  greetLast[name] = Date.now();
  const rec = (OW_GREETINGS_RECORDED[name] || [])[i];
  return { text: lines[i], clip: rec ? `sounds/greetings/${name}_${i + 1}.wav` : null };
}

function stopGreeting() {
  if (greetAudio) { try { greetAudio.pause(); } catch (e) { /* ignore */ } greetAudio = null; }
}

function greet(name) {
  greetTimer = 0;
  if (page !== name || (trip && !paused) || !greetingsOn() || !greetingDue(name)) return;
  if (talkUntil > Date.now()) { greetTimer = setTimeout(() => greet(name), talkUntil - Date.now() + 200); return; } // the game is still speaking
  const g = nextGreeting(name);
  if (g.clip && snd()) {
    stopGreeting();
    const a = new Audio(g.clip);
    a.volume = 0.9;
    greetAudio = a;
    // If the recording can't play, the words are spoken instead.
    const fallback = () => { if (greetAudio === a) { greetAudio = null; say(g.text, false); } };
    a.addEventListener("error", fallback);
    a.addEventListener("ended", () => { if (greetAudio === a) greetAudio = null; });
    const p = a.play();
    if (p && p.catch) p.catch(fallback);
  } else {
    say(g.text, false);
  }
}

function planGreeting(name, announce) {
  if (greetTimer) { clearTimeout(greetTimer); greetTimer = 0; }
  if (!announce || name === "welcome" || !greetingsOn() || !greetingDue(name)) return;
  greetTimer = setTimeout(() => greet(name), GREET_DELAY);
}

show = (orig => function (name, announce = true) {
  orig(name, announce);
  planGreeting(name, announce);
})(show);

setSetting = (orig => function (key, value) {
  orig(key, value);
  if (key === "greetings" && !value) { stopGreeting(); if (greetTimer) { clearTimeout(greetTimer); greetTimer = 0; } }
})(setSetting);
