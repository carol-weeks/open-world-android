#!/usr/bin/env python3
# Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
# 2.41.0: writes www/bots_data.js from bots.py in Open World for Linux (sona-groop/open-world, cloned next to
# this repo), so both games have the same bots and prices.
import json, os, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESKTOP = os.environ.get("OPEN_WORLD_DESKTOP", os.path.join(HERE, "..", "open-world"))
sys.path.insert(0, DESKTOP)
import bots  # noqa: E402
import ai_missions  # noqa: E402
out = ["// Made by tools/export_bots.py from Open World for Linux. Do not edit by hand.",
       "// Copyright (C) 2026 Carol and Josh (jhdrummer3). GNU AGPL v3 or later.",
       "const BOT_WORKERS = " + json.dumps(bots.WORKERS) + ";",
       "const BOT_VOICES = " + json.dumps(bots.VOICES) + ";",
       "const BOT_COURIERS = " + json.dumps(bots.COURIERS) + ";",
       "const AIM_ONLY_YOU = " + json.dumps(ai_missions.ONLY_YOU) + ";",
       "const AIM_JOBS = " + json.dumps(ai_missions.JOBS) + ";",
       "const AIM_JOB_WORDS = " + json.dumps(ai_missions.JOB_WORDS) + ";",
       "const BOT_CLEANERS = " + json.dumps(bots.CLEANERS) + ";",
       f"const BOT_DAY = {bots.DAY}, BOT_SHIFT = {bots.SHIFT}, BOT_BATTERY = {bots.BATTERY}, BOT_CLEAN_EVERY = {bots.CLEAN_EVERY}, "
       f"AIM_STEP = {ai_missions.STEP}, AIM_MOST = {ai_missions.MOST}, BOT_DIRT = {bots.DIRT_PER_HOUR}, BOT_MESSY = {bots.MESSY}, BOT_MOOD = {bots.GOOD_MOOD};", ""]
with open(os.path.join(HERE, "www", "bots_data.js"), "w") as f:
    f.write("\n".join(out))
print("wrote www/bots_data.js")
