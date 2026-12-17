/*
 * Open World 2.29.0: Aqua Sona and Sona Cleaning Services, cleaning jobs on their own screen (Ctrl+U).
 * Aqua Sona cleans pools and hot tubs. Sona Cleaning Services cleans homes and offices.
 * Get hired (a short interview first), then work a cleaning shift one step at a time:
 * the company's work van picks you up, so you do not drive. The jobs are on the Jobs screen too.
 * The rules match cleaning_jobs.py in the Linux game.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

const CJ_TITLE = "Aqua Sona and Sona Cleaning Services";
const CJ_AQUA = "Aqua Sona", CJ_SONA = "Sona Cleaning Services";

function cjRole(id, title, employer, pay, desc, tasks, sound) {
  return { id, title, employer, pay, category: "cleaning", field: "cleaning", sound, tasks, remote: false,
           desc: `${desc} $${pay} per shift. No degree needed. The company van takes you to each job.` };
}
const CJ_ROLES = [
  cjRole("aqua_pool_tech", "Pool Cleaning Technician", CJ_AQUA, 210,
    "Skim, scrub and vacuum backyard pools and balance the water.",
    ["You cleaned four backyard pools and every one sparkled.",
     "You fished a lost toy out of the deep end and balanced the water."], "splash"),
  cjRole("aqua_spa_tech", "Hot Tub and Spa Cleaner", CJ_AQUA, 190,
    "Drain, scrub and refill hot tubs and spas.",
    ["You drained and scrubbed three hot tubs and refilled them.",
     "You changed a spa filter and the water came out crystal clear."], "sink_faucet"),
  cjRole("sona_house_cleaner", "House Cleaner", CJ_SONA, 170,
    "Clean kitchens, bathrooms and living rooms in people's homes.",
    ["You cleaned two homes from top to bottom.",
     "You made a kitchen shine, and the family left you a thank-you note."], "vacuum"),
  cjRole("sona_office_cleaner", "Office Cleaner", CJ_SONA, 180,
    "Empty the trash, vacuum and clean the restrooms in offices after hours.",
    ["You cleaned a whole office floor after everyone went home.",
     "You vacuumed twenty offices and restocked the restrooms."], "vacuum"),
  cjRole("sona_crew_lead", "Cleaning Crew Leader", CJ_SONA, 260,
    "Lead a cleaning crew, check their work and talk with customers.",
    ["You led a crew of four through a big move-out clean.",
     "You checked every room and the customer booked you again."], "pg_broom"),
];
const CJ_INTERVIEW = [
  ["You find a customer's ring on the floor. What do you do?", "Put it somewhere safe and tell the customer", "Keep it", "Throw it away", "Leave it on the floor"],
  ["Why should you never mix bleach and ammonia?", "Together they make a poison gas", "They smell too nice", "They stop working", "It wastes soap"],
  ["A floor is wet after mopping. What do you do?", "Put out a wet floor sign", "Nothing", "Turn off the lights", "Leave quickly"],
  ["How do you clean a room?", "Top to bottom, so dust falls on parts you have not cleaned yet", "Floor first, then the shelves", "Only the middle", "Whatever is easiest"],
  ["Why do pool cleaners test the water?", "So the chlorine is right and the water is safe to swim in", "To see how cold it is", "It is just for fun", "To count the leaves"],
  ["A customer is not happy with a room. What do you say?", "Thank them, ask what was missed and fix it", "Tell them it is fine", "Argue", "Leave"],
];
const cjStep = (key, prompt, sound, done) => ({ key, prompt, sound, done });
const CJ_AQUA_STEPS = [
  cjStep("v", "Climb into the Aqua Sona work van.", "veh_workvan", "The van pulls up at the first pool."),
  cjStep("s", "Skim the leaves off the water.", "splash", "The water is clear of leaves."),
  cjStep("b", "Brush the walls and the tile line.", "pg_broom", "The tile shines."),
  cjStep("u", "Vacuum the bottom of the pool.", "vacuum", "The pool floor is clean."),
  cjStep("t", "Test the water and add chlorine.", "sink_faucet", "The water is safe and balanced."),
  cjStep("d", "Pack up and close the gate.", "door_close", "Done. The van heads back."),
];
const CJ_SONA_STEPS = [
  cjStep("v", "Climb into the Sona Cleaning Services van.", "veh_workvan", "The van parks outside the first job."),
  cjStep("k", "Knock and let yourself in.", "door_open", "The customer says hello."),
  cjStep("t", "Empty the trash cans.", "trash_bin", "The trash is out."),
  cjStep("w", "Wash the dishes and wipe the counters.", "dishes", "The kitchen sparkles."),
  cjStep("b", "Scrub the bathroom sink and tub.", "sink_faucet", "The bathroom is spotless."),
  cjStep("s", "Sweep the hard floors.", "pg_broom", "The floors are swept."),
  cjStep("u", "Vacuum the carpets.", "vacuum", "Done. The place looks brand new."),
];

// The jobs join the Jobs screen in their own category, with their own interview.
for (const r of CJ_ROLES) if (!EMPLOYMENT_ROLES.some(x => x.id === r.id)) EMPLOYMENT_ROLES.push(r);
if (typeof JOB_CATEGORIES !== "undefined" && !JOB_CATEGORIES.some(c => c[0] === "cleaning"))
  JOB_CATEGORIES.push(["cleaning", "Cleaning: Aqua Sona and Sona Cleaning Services"]);
if (typeof INTERVIEW !== "undefined" && !INTERVIEW.cleaning) INTERVIEW.cleaning = CJ_INTERVIEW;
if (typeof DAILY_JOB_CATEGORY_SOUNDS !== "undefined") DAILY_JOB_CATEGORY_SOUNDS.cleaning = "vacuum";

function cleaningJob() {
  const e = data.employment;
  return !!e.hired && CJ_ROLES.some(r => r.id === e.role_id);
}

function cleaningSummary() {
  const e = data.employment;
  if (cleaningJob()) return `You work as a ${e.role_title} at ${e.employer}. Press Work a cleaning shift. ` +
    `The work van picks you up, so you do not need to drive. Shifts worked: ${e.shifts || 0}.`;
  const head = "Aqua Sona cleans pools and hot tubs. Sona Cleaning Services cleans homes and offices. ";
  if (e.hired) return head + `You work as a ${e.role_title} now. Getting a cleaning job here replaces that job.`;
  return head + "Choose a job to get hired. There is a short interview first.";
}

function cleaningHire(r) {
  const e = data.employment;
  if (e.hired && e.role_id === r.id) return no(`You already work as a ${r.title} at ${r.employer}. Press Work a cleaning shift.`);
  return getHired(r);
}

function cleaningShift() {
  if (!notHandcuffed()) return false;
  if (!cleaningJob()) return no("Get hired by Aqua Sona or Sona Cleaning Services first. Choose a job below.");
  const r = findRole(data.employment.role_id);
  startTask("cleaning", `Cleaning shift for ${r.employer}`, r.employer === CJ_AQUA ? CJ_AQUA_STEPS : CJ_SONA_STEPS, () => {
    const before = data.stats.earned, shifts = data.employment.shifts;
    workShift();
    return `Shift ${shifts + 1} done. You earned ${money(data.stats.earned - before)}.`;
  }, `The ${r.employer} van honks outside.`);
  return true;
}

function refreshCleaning() {
  if (!$("cleaning-list")) return;
  setText("cleaning-info", cleaningSummary());
  const e = data.employment;
  syncButtons($("cleaning-list"), [
    ["shift", "Work a cleaning shift", cleaningShift],
    ...CJ_ROLES.map(r => [`hire-${r.id}`,
      `${e.hired && e.role_id === r.id ? "Your job: " : "Get hired: "}${r.title} at ${r.employer}, ${money(degreePay(data, r.pay))} per shift`,
      () => cleaningHire(r), r.desc]),
  ]);
}
refreshAll = (orig => function () { orig(); if (data) refreshCleaning(); })(refreshAll);
if (typeof DAILY_TAB_SCENES !== "undefined") DAILY_TAB_SCENES.cleaning = ["page_office", 0.24];
if (typeof FW_TAB_MUSIC !== "undefined") FW_TAB_MUSIC.cleaning = "wallpaper";
if (typeof FW_TAB_ARRIVAL_SOUNDS !== "undefined") FW_TAB_ARRIVAL_SOUNDS.cleaning = "veh_workvan";
document.addEventListener("keydown", e => {
  if (e.ctrlKey && (e.key === "u" || e.key === "U")) { e.preventDefault(); show("cleaning"); }
});
