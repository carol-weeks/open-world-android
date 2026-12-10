// Primary owners: Carol Weeks and Joshua Hildebrand
// Open World 2.9.0: the Classes screen, with an archery range and a college.
// The rules match open_world.py in the Linux game. The lessons are in classes_data.js.

const pickWith = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const randInt = (lo, hi, rnd) => lo + Math.floor(rnd() * (hi - lo + 1));
function shuffled3(rnd) {
  const a = [0, 1, 2];
  for (let i = 2; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------------------------------------------------------------- archery
function archeryWind(rnd = Math.random) { return pickWith([-1, 0, 0, 1], rnd); }
function windText(drift) {
  if (drift > 0) return "A breeze from the left is pushing arrows to the right. Aim a little left.";
  if (drift < 0) return "A breeze from the right is pushing arrows to the left. Aim a little right.";
  return "The air is calm. Aim at the center.";
}
function archerySkill(a) { return (a.passed || 0) + Math.min(3, Math.floor((a.arrows || 0) / 60)); }
function shotRing(skill, aim, drift, distance, rnd = Math.random) {
  const off = aim + drift;
  const wobble = randInt(0, Math.max(0, 4 + Math.floor(distance / 25) - skill), rnd);
  return [Math.max(0, 10 - 3 * Math.abs(off) - wobble), off];
}
function ringText(ring) {
  if (ring >= 10) return "Bullseye! Inner gold, 10 points";
  if (ring === 0) return "Miss! The arrow landed in the grass behind the target, 0 points";
  const colour = { 9: "gold", 8: "red", 7: "red", 6: "blue", 5: "blue", 4: "black", 3: "black" }[ring] || "white";
  return `${colour} ring, ${ring} point${ring !== 1 ? "s" : ""}`;
}
function archeryClassStatus(a, i) {
  if (i < (a.passed || 0)) return "passed";
  return i === (a.passed || 0) ? "next" : "locked";
}
function archeryDistance(a) {
  const passed = Math.min(a.passed || 0, ARCHERY_CLASSES.length);
  return passed ? ARCHERY_CLASSES[passed - 1].distance : 10;
}
function archeryBegin(d, idx = null, rnd = Math.random) {
  const a = d.archery;
  if (a.end) return [false, "Finish the end you are shooting first, or press Stop this end."];
  let price, dist, name, intro;
  if (idx === null) {
    price = ARCHERY_PRACTICE_FEE; dist = archeryDistance(a); name = "Practice end";
    intro = `Practice end at ${dist} meters. `;
  } else {
    const c = ARCHERY_CLASSES[idx];
    if (archeryClassStatus(a, idx) === "locked") return [false, `Pass ${ARCHERY_CLASSES[idx - 1].name} first.`];
    price = c.price; dist = c.distance; name = c.name;
    intro = `${c.name} with ${c.coach}, ${dist} meters. ${c.coach} says: ${c.tip} Score ${c.pass} or more out of ${ARCHERY_ARROWS * 10} to pass. `;
  }
  if (price > d.money) return [false, `${name} costs ${money(price)}. You have ${money(d.money)}.`];
  d.money = Math.round((d.money - price) * 100) / 100;
  a.end = { cls: idx, distance: dist, scores: [], drift: archeryWind(rnd) };
  return [true, `You paid ${money(price)}. ${intro}Arrow 1 of ${ARCHERY_ARROWS}. ${windText(a.end.drift)} Shoot aiming left, at the center, or aiming right.`];
}
function archeryShoot(d, aim, rnd = Math.random) {
  const a = d.archery, end = a.end;
  if (!end) return { ok: false, msg: "Take a class or start a practice end first." };
  const [ring, off] = shotRing(archerySkill(a), aim, end.drift, end.distance, rnd);
  end.scores.push(ring);
  a.arrows = (a.arrows || 0) + 1;
  if (ring === 10) a.bullseyes = (a.bullseyes || 0) + 1;
  const side = (ring === 0 || ring === 10 || off === 0) ? "." : (off > 0 ? " to the right of center." : " to the left of center.");
  const n = end.scores.length, total = end.scores.reduce((s, v) => s + v, 0);
  const msg = `Arrow ${n}: ${ringText(ring)}${side} Total ${total}.`;
  const res = { ok: true, ring, off, n, total, finished: false, passed_class: false, failed_class: false };
  if (n < ARCHERY_ARROWS) {
    end.drift = archeryWind(rnd);
    res.msg = `${msg} Arrow ${n + 1}. ${windText(end.drift)}`;
    return res;
  }
  res.finished = true;
  a.ends = (a.ends || 0) + 1;
  a.best = Math.max(a.best || 0, total);
  a.end = null;
  if (end.cls === null) {
    res.msg = `${msg} End finished: ${total} out of ${ARCHERY_ARROWS * 10}. Your best end is ${a.best}.`;
    return res;
  }
  const c = ARCHERY_CLASSES[end.cls];
  if (total >= c.pass) {
    const first = end.cls === (a.passed || 0);
    if (first) a.passed = end.cls + 1;
    res.passed_class = first;
    const nxt = end.cls + 1 < ARCHERY_CLASSES.length ? ` Next up: ${ARCHERY_CLASSES[end.cls + 1].name}.` : " You are now a Master Archer!";
    res.msg = `${msg} You scored ${total} and passed ${c.name}! ${c.coach} hands you your certificate.` + (first ? nxt : "");
  } else {
    res.failed_class = true;
    res.msg = `${msg} You scored ${total}, and you need ${c.pass} to pass. ${c.coach} says: good effort, listen to the wind and try again.`;
  }
  return res;
}

// ---------------------------------------------------------------- college
function findMajor(id) { return COLLEGE_MAJORS.find(m => m.id === id) || null; }
function degreePay(d, pay) { return Math.round(pay * (1 + DEGREE_PAY_BONUS * ((d.college && d.college.degrees) || []).length)); }
function findRole(id) { return typeof EMPLOYMENT_ROLES !== "undefined" ? (EMPLOYMENT_ROLES.find(r => r.id === id) || null) : null; }
function degreeJobsFor(degree) { return typeof EMPLOYMENT_ROLES !== "undefined" ? EMPLOYMENT_ROLES.filter(r => r.degree === degree) : []; }
function majorForDegree(degree) { return COLLEGE_MAJORS.find(m => m.degree === degree) || null; }
function hasDegreeForRole(d, role) {
  if (!role || !role.degree) return true;
  return ((d.college && d.college.degrees) || []).includes(role.degree);
}
function listAnswers(answers) { return answers.map((a, i) => `${i + 1}: ${a}.`).join(" "); }
function collegeStatus(d) {
  const c = d.college, m = findMajor(c.major);
  if (!m) return "You are not enrolled yet. Choose a major and press Enroll.";
  if (c.course >= m.courses.length) return `You graduated in ${m.name}. Choose another major to study more.`;
  const course = m.courses[c.course], n = course.lessons.length;
  const where = `Major: ${m.name}. Course ${c.course + 1} of ${m.courses.length}: ${course.name}. `;
  if (!c.paid) return where + `Pay ${money(COLLEGE_TUITION)} tuition to start it.`;
  if (c.exam) return where + `Final exam, question ${c.exam.q + 1} of ${n}.`;
  if (c.lesson < n) return where + `${c.lesson} of ${n} lectures attended.`;
  return where + "All lectures done. Take the final exam.";
}
function collegeEnroll(d, id) {
  const c = d.college, m = findMajor(id);
  if (!m) return [false, "Choose a major first."];
  if (c.degrees.includes(m.degree)) return [false, `You already have a ${m.degree}. Choose a different major.`];
  if (c.paid && c.major && c.major !== id) return [false, "Finish the course you paid for before you change your major."];
  if (c.major === id) return [false, `You are already studying ${m.name}. ${collegeStatus(d)}`];
  Object.assign(c, { major: id, course: 0, lesson: 0, paid: false, exam: null });
  return [true, `Welcome to Open World College! You enrolled in ${m.name}. ${m.professor} is your professor. There are ${m.courses.length} courses. ` +
    `Each costs ${money(COLLEGE_TUITION)} tuition and has 3 lectures and a final exam. Press Pay tuition to start the first course.`];
}
function collegePay(d) {
  const c = d.college, m = findMajor(c.major);
  if (!m) return [false, "Enroll in a major first."];
  if (c.course >= m.courses.length) return [false, "You already graduated in this major. Choose another one."];
  if (c.paid) return [false, `Your tuition is already paid. ${collegeStatus(d)}`];
  if (COLLEGE_TUITION > d.money) return [false, `Tuition costs ${money(COLLEGE_TUITION)}. You have ${money(d.money)}.`];
  d.money = Math.round((d.money - COLLEGE_TUITION) * 100) / 100;
  Object.assign(c, { paid: true, lesson: 0, exam: null });
  return [true, `You paid ${money(COLLEGE_TUITION)} tuition for ${m.courses[c.course].name}. Press Attend lecture for lecture 1 of 3.`];
}
function collegeLecture(d) {
  const c = d.college, m = findMajor(c.major);
  if (!m || c.course >= m.courses.length || !c.paid) return [false, m ? collegeStatus(d) : "Enroll in a major first."];
  const course = m.courses[c.course], n = course.lessons.length;
  if (c.lesson >= n) return [false, "You have been to every lecture. Take the final exam, or press Review notes."];
  const fact = course.lessons[c.lesson][0];
  c.lesson += 1;
  const end = c.lesson === n ? " That was the last lecture. Take the final exam when you are ready." : " Press Attend lecture for the next one.";
  return [true, `Lecture ${c.lesson} of ${n}, ${course.name}. ${m.professor} says: ${fact}${end}`];
}
function collegeNotes(d) {
  const c = d.college, m = findMajor(c.major);
  if (!m || c.course >= m.courses.length || !c.lesson) return "You have no notes yet. Attend a lecture first.";
  return "Your notes: " + m.courses[c.course].lessons.slice(0, c.lesson).map(l => l[0]).join(" ");
}
function examQuestion(d) {
  const c = d.college, ex = c.exam, m = findMajor(c.major);
  if (!ex || !m) return null;
  const lesson = m.courses[c.course].lessons[ex.q];
  return [lesson[1], ex.order[ex.q].map(i => lesson[2 + i])];
}
function collegeStartExam(d, rnd = Math.random) {
  const c = d.college, m = findMajor(c.major);
  if (!m || c.course >= m.courses.length || !c.paid) return [false, m ? collegeStatus(d) : "Enroll in a major first."];
  const course = m.courses[c.course];
  if (c.lesson < course.lessons.length) return [false, `Attend all ${course.lessons.length} lectures first. You have been to ${c.lesson}.`];
  if (c.exam) { const [q, ans] = examQuestion(d); return [false, `Your exam has started. ${q} ${listAnswers(ans)}`]; }
  c.exam = { q: 0, right: 0, order: course.lessons.map(() => shuffled3(rnd)) };
  const [q, ans] = examQuestion(d);
  return [true, `Final exam for ${course.name}. ${course.lessons.length} questions, get ${COLLEGE_PASS} right to pass. Question 1: ${q} ${listAnswers(ans)}`];
}
function collegeAnswer(d, pos) {
  const c = d.college, ex = c.exam;
  if (!ex) return { ok: false, msg: "There is no exam right now. Attend the lectures, then take the final exam." };
  const m = findMajor(c.major), course = m.courses[c.course], lesson = course.lessons[ex.q];
  const correct = ex.order[ex.q][pos] === 0;
  if (correct) ex.right += 1;
  const msg = correct ? "Correct!" : `Not quite. The answer is: ${lesson[2]}.`;
  const res = { ok: true, correct, finished: false, passed: false, graduated: false };
  ex.q += 1;
  const n = course.lessons.length;
  if (ex.q < n) {
    const [q, ans] = examQuestion(d);
    res.msg = `${msg} Question ${ex.q + 1}: ${q} ${listAnswers(ans)}`;
    return res;
  }
  const right = ex.right;
  c.exam = null;
  res.finished = true;
  if (right < COLLEGE_PASS) {
    res.msg = `${msg} You got ${right} of ${n}. You need ${COLLEGE_PASS} to pass. Press Review notes, then take the exam again. There is no extra tuition.`;
    return res;
  }
  const grade = right === n ? "A" : "B";
  c.grades.push(`${course.name}: ${grade}`);
  c.credits += COLLEGE_CREDITS;
  c.course += 1; c.paid = false; c.lesson = 0;
  res.passed = true;
  res.msg = `${msg} You got ${right} of ${n} and passed ${course.name} with an ${grade}! You earned ${COLLEGE_CREDITS} credits, ${c.credits} in total.`;
  if (c.course >= m.courses.length) {
    c.degrees.push(m.degree);
    res.graduated = true;
    const unlocked = degreeJobsFor(m.degree).map(r => r.title).join(", ");
    const jobsNote = unlocked ? ` New jobs unlocked on the Jobs screen: ${unlocked}.` : "";
    res.msg += ` Congratulations, graduate! You earned your ${m.degree}.${jobsNote} Every job shift also pays ${Math.round(DEGREE_PAY_BONUS * 100 * c.degrees.length)} percent more.`;
  } else {
    res.msg += ` Next course: ${m.courses[c.course].name}. Pay tuition to start it.`;
  }
  return res;
}

// ---------------------------------------------------------------- the Classes screen

function classesDone(ok, msg) { if (ok) return done(msg); return no(msg); }
function takeArcheryClass(i) {

  const [ok, msg] = archeryBegin(data, i);
  if (ok) { sfx("cash"); sfx("chime", 500); }
  return classesDone(ok, msg);
}
function archeryPractice() {
  const [ok, msg] = archeryBegin(data, null);
  if (ok) sfx("cash");
  return classesDone(ok, msg);
}
function archeryFire(aim) {
  const res = archeryShoot(data, aim);
  if (!res.ok) return no(res.msg);
  const pan = Math.max(-0.8, Math.min(0.8, res.off * 0.45));
  sfx("archery_draw");
  sfx("pass_whoosh", 1100, pan);
  if (res.ring > 0) sfx("archery_hit", 1500, pan); else sfx("grass_step", 1600, pan);
  if (res.ring === 10) sfx("ding", 2000);
  if (res.passed_class) {
    sfx("applause", 2300); sfx("fanfare", 2500);
    notify(`You passed ${ARCHERY_CLASSES[data.archery.passed - 1].name} at the archery range!`, null);
  }
  return done(res.msg);
}
function archeryListen() {
  const end = data.archery.end;
  if (!end) return no("You are not shooting right now. Take a class or a practice end.");
  say(`Arrow ${end.scores.length + 1} of ${ARCHERY_ARROWS}, total so far ${end.scores.reduce((s, v) => s + v, 0)}. ${windText(end.drift)}`);
  return true;
}
function archeryStop() {
  if (!data.archery.end) return no("You are not shooting an end right now.");
  data.archery.end = null;
  return done("You put your bow away and stopped this end.");
}
function enrollCollege(m) {
  const [ok, msg] = collegeEnroll(data, m.id);
  if (ok) sfx("page_turn");
  return classesDone(ok, msg);
}
function payCollege() {
  const [ok, msg] = collegePay(data);
  if (ok) { sfx("cash"); sfx("class_book", 700); }
  return classesDone(ok, msg);
}
function attendLecture() {
  const [ok, msg] = collegeLecture(data);
  if (ok) { sfx("class_bell"); sfx("class_writing", 3200); }
  return classesDone(ok, msg);
}
function reviewNotes() { sfx("page_turn"); say(collegeNotes(data)); return true; }
function takeExam() {
  const [ok, msg] = collegeStartExam(data);
  if (ok) { sfx("class_book"); sfx("class_writing", 600); }
  const r = classesDone(ok, msg);
  if (ok) { const b = $("exam-answers").querySelector("button"); if (b) b.focus(); }
  return r;
}
function answerExam(pos) {
  const res = collegeAnswer(data, pos);
  if (!res.ok) return no(res.msg);
  sfx(res.correct ? "chime" : "warning");
  if (res.graduated) {
    sfx("fanfare", 700); sfx("applause", 1200);
    const deg = data.college.degrees[data.college.degrees.length - 1];
    const unlocked = degreeJobsFor(deg).map(r => r.title).join(", ");
    const jobsNote = unlocked ? ` Unlocked jobs on the Jobs screen: ${unlocked}.` : "";
    notify(`You graduated from Open World College with a ${deg}!${jobsNote}`, null);
  } else if (res.passed) {
    sfx("class_bell", 700);
    notify(data.college.grades[data.college.grades.length - 1].replace(":", " passed, grade") + ".", null);
  }
  const r = done(res.msg);
  const b = $("exam-answers").querySelector("button");
  if (b && data.college.exam) b.focus();
  return r;
}
function refreshClasses() {
  const a = data.archery, c = data.college, degrees = c.degrees || [];
  setText("classes-info", "Take archery classes with a coach, and college courses that lead to a degree. " +
    `Each degree unlocks specialized career jobs on the Jobs screen and makes every job shift pay ${Math.round(DEGREE_PAY_BONUS * 100)} percent more. ` +
    (degrees.length ? `Your degrees: ${degrees.join(", ")}.` : "No degrees yet."));
  const end = a.end;
  const shot = end ? `Shooting now: arrow ${end.scores.length + 1} of ${ARCHERY_ARROWS} at ${end.distance} meters, total ${end.scores.reduce((s, v) => s + v, 0)}. ${windText(end.drift)}`
    : "Not shooting. Take a class or a practice end.";
  setText("archery-info", `Classes passed: ${a.passed} of ${ARCHERY_CLASSES.length}. Arrows shot ${a.arrows}, bullseyes ${a.bullseyes}, ` +
    `best end ${a.best} out of ${ARCHERY_ARROWS * 10}. ${shot}`);
  const words = { passed: "Passed", next: "Next class", locked: "Locked" };
  syncButtons($("archery-classes"), [
    ...ARCHERY_CLASSES.map((k, i) => [k.id, `${words[archeryClassStatus(a, i)]}: ${k.name} (${money(k.price)})`, () => takeArcheryClass(i),
      `With ${k.coach}, ${k.distance} meters. Pass with ${k.pass} of ${ARCHERY_ARROWS * 10}.`]),
    ["practice", `Practice end (${money(ARCHERY_PRACTICE_FEE)})`, archeryPractice, "Shoot 6 practice arrows."]]);
  syncButtons($("archery-shoot"), end ? [
    ["left", "Shoot aiming left", () => archeryFire(-1)], ["center", "Shoot at center", () => archeryFire(0)],
    ["right", "Shoot aiming right", () => archeryFire(1)], ["wind", "Listen to the wind", archeryListen],
    ["stop", "Stop this end", archeryStop]] : []);
  setText("college-info", `${collegeStatus(data)} Credits ${c.credits}.` + (c.grades.length ? ` Grades: ${c.grades.slice(-3).join("; ")}.` : ""));
  syncButtons($("college-majors"), COLLEGE_MAJORS.map(m => {
    const unlocks = degreeJobsFor(m.degree).map(r => r.title).join(", ");
    const unlockTxt = unlocks ? ` Unlocks jobs: ${unlocks}.` : "";
    return [m.id,
      (degrees.includes(m.degree) ? "Graduated: " : m.id === c.major ? "Your major: " : "Enroll in ") + m.name, () => enrollCollege(m),
      `Leads to a ${m.degree}. ${m.courses.length} courses: ${m.courses.map(k => k.name).join(", ")}.${unlockTxt}`];
  }));
  syncButtons($("college-actions"), c.major ? [
    ["pay", `Pay tuition (${money(COLLEGE_TUITION)})`, payCollege], ["lecture", "Attend lecture", attendLecture],
    ["notes", "Review notes", reviewNotes], ["exam", "Take final exam", takeExam]] : []);
  const qa = examQuestion(data);
  setText("exam-question", qa ? `Final exam, question ${c.exam.q + 1}: ${qa[0]}` : "Final exam: not started.");
  syncButtons($("exam-answers"), qa ? qa[1].map((t, i) => [`q${c.exam.q}-${i}-${t}`, `Answer ${i + 1}: ${t}`, () => answerExam(i)]) : []);
}

if (typeof module !== "undefined") {
  module.exports = { newArchery, newCollege, archeryBegin, archeryShoot, shotRing, ringText, windText, collegeEnroll, collegePay,
                     collegeLecture, collegeNotes, collegeStartExam, collegeAnswer, examQuestion, degreePay, findMajor,
                     findRole, degreeJobsFor, hasDegreeForRole };
}
