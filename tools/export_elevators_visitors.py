#!/usr/bin/env python3
# Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
# 2.40.0: writes www/elev_visit_data.js from elevators.py and door_visitors.py in Open World for Linux
# (sona-groop/open-world, cloned next to this repo), so both games have the same buildings and visitors.
import json, os, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESKTOP = os.environ.get("OPEN_WORLD_DESKTOP", os.path.join(HERE, "..", "open-world"))
sys.path.insert(0, DESKTOP)
import door_visitors as dv  # noqa: E402
import elevators as el  # noqa: E402
out = ["// Made by tools/export_elevators_visitors.py from Open World for Linux. Do not edit by hand.",
       "const EL_BUILDINGS = " + json.dumps(el.BUILDINGS) + ";",
       f"const EL_SECONDS_PER_FLOOR = {el.SECONDS_PER_FLOOR}, EL_MIN_RIDE = {el.MIN_RIDE};",
       "const DV_VISITORS = " + json.dumps(dv.VISITORS) + ";",
       "const DV_KIND_WORDS = " + json.dumps(dv.KIND_WORDS) + ";",
       f"const DV_WAIT_SECONDS = {dv.WAIT_SECONDS}, DV_GAP_SECONDS = {dv.GAP_SECONDS}, DV_CHANCE = {dv.CHANCE};", ""]
with open(os.path.join(HERE, "www", "elev_visit_data.js"), "w") as f:
    f.write("\n".join(out))
print("wrote www/elev_visit_data.js")
