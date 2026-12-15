/* Primary owners: Carol Weeks and Joshua Hildebrand */
/* Open World on iPhone and iPad (Safari, or Add to Home Screen): made for VoiceOver.
 * Copyright (C) 2026 Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
 */
"use strict";

const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);   // iPadOS says it is a Mac

// Safari cannot tell the page whether VoiceOver is on. Most players on iPhone use VoiceOver, so the game's
// own voice starts off there (VoiceOver reads every message). Sighted players can turn it on in Settings.
screenReaderOn = (orig => function () { return IS_IOS || orig(); })(screenReaderOn);

// When you pick a screen from the screen list, move VoiceOver (and keyboard) focus to that screen's heading.
show = (orig => function (name, announce = true) {
  const fromTabs = document.activeElement && document.activeElement.closest && document.activeElement.closest("#tabs");
  orig(name, announce);
  if (!fromTabs || !announce) return;
  const h = document.querySelector(`#page-${name} h2`);
  if (h) { h.setAttribute("tabindex", "-1"); setTimeout(() => h.focus(), 60); }
})(show);

if (IS_IOS) document.documentElement.classList.add("ios");
