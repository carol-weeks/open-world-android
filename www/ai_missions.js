// Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// 2.42.0: worker bots that do your daily missions, daily achievements, or the mission you started, with the same rules
// as ai_missions.py in Open World for Linux; and the AI Work screen with its five parts.
"use strict";

// ---- what to do next ----
function aimGoalEvent(g) {
  const i = g.daily.picks.findIndex((idx, k) => !g.daily.done[k] && !AIM_ONLY_YOU.includes(GS_DAILY_POOL[idx][0]));
  return i < 0 ? null : GS_DAILY_POOL[g.daily.picks[i]][0];
}
function aimDoable(g, ev) {
  if (ev === "daily_goal") return aimGoalEvent(g);
  if (ev === "daily_mission") return aimMissionEvent(g);
  return AIM_ONLY_YOU.includes(ev) ? null : ev;
}
function aimPartEvent(g, parts, base) {
  for (const [ev, n] of parts) if (gsToday(g, base, ev) < n) { const what = aimDoable(g, ev); if (what) return what; }
  return null;
}
function aimMissionEvent(g) {
  const dm = g.dmissions;
  for (let i = 0; i < dm.picks.length; i++) if (!dm.done[i]) { const what = aimPartEvent(g, GS_DAILY_MISSION_POOL[dm.picks[i]].parts, dm.base); if (what) return what; }
  return null;
}
function aimAchEvent(g) {
  const da = g.dach;
  for (let i = 0; i < da.picks.length; i++) {
    if (da.done[i]) continue;
    const a = GS_DAILY_ACH_POOL[da.picks[i]];
    const what = a[3] === "variety" ? GS_VARIETY_EVENTS.find(e => !AIM_ONLY_YOU.includes(e) && gsToday(g, da.base, e) <= 0) : aimDoable(g, a[4]);
    if (what) return what;
  }
  return null;
}
function aimNext(d, what, day) {
  const g = gsRollDay(d, day);
  if (what === "mission") return g.mission ? aimPartEvent(g, GS_MISSION_BY_ID[g.mission.id].parts, g.mission.base) : null;
  return (what !== "ach" && aimMissionEvent(g)) || (what !== "missions" && aimAchEvent(g)) || null;
}
function aimAllDone(d, what, day) {
  const g = gsRollDay(d, day);
  if (what === "mission") return !g.mission;
  return (what === "ach" || g.dmissions.done.every(Boolean)) && (what === "missions" || g.dach.done.every(Boolean));
}
function aimWhyNone(d, what, day) {
  if (what === "mission" && !gsEnsure(d).mission) return "You have no mission running. Start one on the Goals, Missions and Story screen first.";
  if (aimAllDone(d, what, day)) return "Everything on that list is done for today. New ones come at midnight.";
  return "A bot can do nothing more on that list today. Only you can make friends and collect your Daily Streak.";
}

// ---- sending a bot, and calling it back ----
function aimToWork(rec, now) { delete rec.job; rec.sent = now; rec.told = false; }
function aimSend(d, id, what, now = botNow(), day) {
  const b = botFind(id), rec = b && botHave(d, id);
  if (!b || botIsCleaner(id) || !AIM_JOB_WORDS[what]) return [false, "Choose a worker bot and what it should do."];
  if (!rec) return [false, `${b.name} does not work for you yet. Hire or buy it first, under Worker Bots.`];
  if (rec.job && rec.job.what === what) return [false, `${b.name} is already doing ${AIM_JOB_WORDS[what]}.`];
  if (!aimNext(d, what, day)) return [false, aimWhyNone(d, what, day)];
  let paid = "";
  if (botShifts(rec, now)) { const [n, pay] = botBankPay(d, id, now); paid = ` It first brings you ${money(pay)} for ${botShiftWords(n)}.`; }
  rec.job = { what, last: now, done: 0 };
  return [true, `${b.name} now does ${AIM_JOB_WORDS[what]}: one thing every ${AIM_STEP / 60} minutes, also while the game is closed. You get the rewards. It earns no shift pay until it is finished.${paid}`];
}
function aimCallBack(d, id, now = botNow()) {
  const b = botFind(id), rec = b && botHave(d, id);
  if (!rec || !rec.job) return [false, b ? `${b.name} is not doing missions.` : "Choose a worker bot first."];
  aimToWork(rec, now);
  return [true, `${b.name} stops doing missions and goes back to its own work for pay.`];
}

// ---- once a minute, and when the game starts ----
function aimUpdate(d, now = botNow(), day, voices = []) {   // [sentences, rewards]; rewards are [message, sound]
  const out = [], rewards = [];
  for (const b of BOT_WORKERS) {
    const rec = botHave(d, b.id), job = rec && rec.job;
    if (!job) continue;
    const end = rec.until ? Math.min(now, rec.until) : now, n = Math.floor(Math.max(0, end - job.last) / AIM_STEP), did = new Map();
    job.last += n * AIM_STEP;
    for (let i = 0; i < Math.min(n, AIM_MOST); i++) {
      const ev = aimNext(d, job.what, day);
      if (!ev) break;
      did.set(ev, (did.get(ev) || 0) + 1);
      job.done += 1;
      rewards.push(...gsRecord(d, ev, 1, day));
    }
    if (did.size) out.push(`${b.name} did this for you: ${[...did].map(([ev, k]) => gsCount(ev, k)).join(", ")}.`);
  }
  for (const b of BOT_WORKERS) {                  // after all of them, because bots can share a list
    const rec = botHave(d, b.id), job = rec && rec.job;
    if (!job || aimNext(d, job.what, day)) continue;
    out.push(aimAllDone(d, job.what, day) ? `${b.name} has finished ${AIM_JOB_WORDS[job.what]}, and goes back to its own work for pay.`
      : `${b.name} has done all it can of ${AIM_JOB_WORDS[job.what]} today, and goes back to its own work for pay. Only you can make friends and collect your Daily Streak.`);
    voices.push([b.id, "work"]);
    aimToWork(rec, now);
  }
  return [out, rewards];
}

// ---- words ----
function aimLine(d, b, now = botNow()) {
  const rec = botHave(d, b.id), job = rec && rec.job;
  if (!rec) return "Not working for you yet. Hire or buy it under Worker Bots.";
  if (!job) return "Free to do missions. Now at its own work for pay.";
  const left = Math.max(1, Math.floor((job.last + AIM_STEP - now + 59) / 60));
  return `Doing ${AIM_JOB_WORDS[job.what]}. ${botThings(job.done)} done. Next one in ${left} minute${left === 1 ? "" : "s"}.`;
}
function aimSummary(d, day) {
  const g = gsRollDay(d, day), n = a => a.filter(Boolean).length;
  return `Send a worker bot to do your daily missions and achievements. It does one thing every ${AIM_STEP / 60} minutes, also while the game is closed, and it counts just as if you did it. ` +
    `Daily missions: ${n(g.dmissions.done)} of ${GS_DAILY_MISSION_COUNT} done. Daily achievements: ${n(g.dach.done)} of ${GS_DAILY_ACH_COUNT} earned. ` +
    `Bots doing missions now: ${BOT_WORKERS.filter(b => (botHave(d, b.id) || {}).job).length}.`;
}

// ---- the AI Work screen: five parts, one shown at a time ----
const AIW_PARTS = [["workers", "Worker Bots", "computer_on_2"], ["cleaners", "Cleaner Bots", "vacuum"], ["helis", "AI Helicopters", "heli_land"],
  ["vehicles", "Vehicle Delivery", "dealer_lock"], ["missions", "Missions and Achievements", "arcade_win"]];
let aiwPart = "workers";
function aiwShow(part) {
  aiwPart = part;
  for (const [k] of AIW_PARTS) {
    $("aiw-" + k).hidden = k !== part;
    const b = $("aiw-tab-" + k);
    if (k === part) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  }
}
function aiwOpen(part) {                          // from the buttons, and from other screens and keys
  const [, title, sound] = AIW_PARTS.find(p => p[0] === part);
  if (page !== "aiwork") show("aiwork");
  aiwShow(part);
  sfx(sound);
  say(`AI Work. ${title}.`);
}
function aimDid(b, res, voice, ...sounds) {
  const out = botSay(res, ...sounds);
  if (res[0] && voice) botSpeak(botVoice(b.id, voice), b.id);
  return out;
}
function refreshAiMissions() {
  if (!$("aim-bots")) return;
  const g = gsRollDay(data);
  setText("aim-info", aimSummary(data));
  const what = $("aim-job").value || "both", name = AIM_JOBS.find(j => j[0] === what)[1].toLowerCase();
  syncButtons($("aim-bots"), BOT_WORKERS.map(b => {
    const rec = botHave(data, b.id);
    if (!rec) return [`hire-${b.id}`, `Hire ${b.name} for ${money(b.hire)} a day`, () => botDoGet(b, false), "Then you can send it to do missions"];
    if (rec.job && rec.job.what === what) return [`back-${b.id}`, `Call ${botShort(b)} back`, () => aimDid(b, aimCallBack(data, b.id), null, "computer_on"), aimLine(data, b)];
    return [`send-${b.id}`, `Send ${botShort(b)} to do: ${name}`, () => aimDid(b, aimSend(data, b.id, $("aim-job").value), "hi", b.sound), aimLine(data, b)];
  }));
  $("aim-missions").replaceChildren(...gsDailyMissionRows(data).map(t => Object.assign(document.createElement("li"), { textContent: t })));
  $("aim-ach").replaceChildren(...gsDailyAchRows(data).map(t => Object.assign(document.createElement("li"), { textContent: t })));
  setText("aim-mission", g.mission ? gsMissionStatus(data) : "No mission running. Start one on the Goals, Missions and Story screen.");
}
function checkAiMissions() {
  const voices = [], [lines, rewards] = aimUpdate(data, botNow(), undefined, voices);
  for (const t of lines) { notify(t); say(t, false); }
  if (voices.length) botSpeak(botVoice(...voices[0]), voices[0][0]);
  goalsTell(rewards);
}
if ($("aim-job")) {
  $("aim-job").replaceChildren(...AIM_JOBS.map(([v, t]) => new Option(t, v)));
  $("aim-job").addEventListener("change", refreshAiMissions);
  for (const [k] of AIW_PARTS) $("aiw-tab-" + k).addEventListener("click", () => aiwOpen(k));
  aiwShow("workers");
}
checkBots = (orig => function () { checkAiMissions(); orig(); })(checkBots);   // before the hired bots leave
refreshAll = (orig => function () { orig(); if (data) refreshAiMissions(); })(refreshAll);
if (typeof DAILY_TAB_SCENES !== "undefined") DAILY_TAB_SCENES.aiwork = ["page_garage", 0.2];
if (typeof FW_TAB_MUSIC !== "undefined") FW_TAB_MUSIC.aiwork = "funky_chunk";
if (typeof FW_TAB_ARRIVAL_SOUNDS !== "undefined") FW_TAB_ARRIVAL_SOUNDS.aiwork = "computer_on_2";
