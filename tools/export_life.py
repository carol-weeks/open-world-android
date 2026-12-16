#!/usr/bin/env python3
"""Make www/life3_data.js from life_world.py in the Linux game, so every version has the same
majors, jobs, farm animals, schools, hospital and LifePulse lists.

Usage: python3 tools/export_life.py ../open-world
Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later."""
import json
import os
import sys

src = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "..", "open-world"))
sys.path.insert(0, src)
import life_world as lw  # noqa: E402

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www", "life3_data.js")
names = ["NEW_MAJORS", "NEW_ROLES", "NEW_FARM_ANIMALS", "FARM_ANIMAL_ABOUT", "SCHOOLS", "ADULT_CLASSES", "HOSPITAL",
         "MOODS", "FOCUSES", "QUOTES", "MONTHLY_BILL_DAYS", "CREDIT_MIN", "CREDIT_MAX", "ONLINE_WINDOW_SECONDS"]
with open(out, "w", encoding="utf-8") as f:
    f.write("// Primary owners: Carol Weeks and Joshua Hildebrand\n")
    f.write("// Open World 2.11.0 life data, made from life_world.py by tools/export_life.py. Do not edit by hand.\n")
    for n in names:
        f.write(f"const {n} = {json.dumps(getattr(lw, n), ensure_ascii=False)};\n")
print("wrote", out)

# 2.12.0: the city life data (stores, restaurants, travel, jobs, interviews and more) from city_life.py.
import city_life as cl  # noqa: E402

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www", "city_data.js")
rename = {"MAJORS": "CITY_MAJORS", "ROLES": "CITY_ROLES"}
names = ["MAJORS", "ROLES", "JOB_CATEGORIES", "OLD_ROLE_FIELDS", "OLD_ROLE_CATEGORIES", "INTERVIEW", "MALL_STORES",
         "TOWN_SHOPS", "RESTAURANTS", "VENUE_ACTIONS", "TRAVEL", "CONCERTS", "MOVIES", "SNACKS", "RENTALS",
         "WORKPLACE_CITIES", "MALL_CITY", "CINEMA", "FINGERS", "CARD_TRIES", "PLACE_KINDS", "AUTO_REPLIES", "JOURNAL_MENTAL", "LIVESTOCK_MARKET", "STARTER_FARM"]
with open(out, "w", encoding="utf-8") as f:
    f.write("// Primary owners: Carol Weeks and Joshua Hildebrand\n")
    f.write(f"// Open World {cl.VERSION} city life data, made from city_life.py by tools/export_life.py. Do not edit by hand.\n")
    for n in names:
        f.write(f"const {rename.get(n, n)} = {json.dumps(getattr(cl, n), ensure_ascii=False)};\n")
print("wrote", out)

# 2.14.0: library, marina, arcade, license tests, liquor store, spa and more stock, from fun_world.py.
import fun_world as fw  # noqa: E402

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www", "fun_data.js")
names = ["LICENSE_TESTS", "TEST_QUESTIONS", "TEST_PASS", "LIBRARY_NAME", "SHELF", "AUDIO_FORMATS", "MARINA_NAME", "YACHT_CLUB_FEE",
         "BOATS", "FUN_TRIPS", "WORK_TRIPS", "MARINA_ROLES", "BOATING_INTERVIEW", "ARCADE_NAME", "ARCADE_GAMES", "PRIZES",
         "SKEE_HOLES", "NEW_MALL_STORES", "EXTRA_STOCK"]
with open(out, "w", encoding="utf-8") as f:
    f.write("// Primary owners: Carol Weeks and Joshua Hildebrand\n")
    f.write(f"// Open World {fw.VERSION} data, made from fun_world.py by tools/export_life.py. Do not edit by hand.\n")
    for n in names:
        f.write(f"const {n} = {json.dumps(getattr(fw, n), ensure_ascii=False)};\n")
print("wrote", out)

# 2.17.0: Daily Life (commute, mechanic, gym, kitchen, home office, IT jobs, YEAH! Store), from daily_life.py.
import daily_life as dl  # noqa: E402

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www", "daily_data.js")
names = ["VERSION", "REMOVED_ROLE_IDS", "COMMERCIAL_TRUCKS", "REMOVED_LESSONS", "NEW_VEHICLES", "NEW_VEHICLE_SOUNDS",
         "DESTINATIONS", "COMMUTE_KM", "ONSITE_BONUS", "PARTS", "WEAR_PER_KM", "TOOL_SET_PRICE", "MECHANIC_JOBS",
         "BODY_DIY_PER_PERCENT", "BODY_SHOP_PER_PERCENT", "GYM_NAME", "GYM_DAY_PASS", "GYM_MONTH", "GYM_EQUIPMENT",
         "RECIPES", "MEALS", "HUNGER_DROP_SECONDS", "HOME_OFFICE_PRICE", "HOME_OFFICE_ITEMS", "REMOTE_CATEGORIES",
         "REMOTE_ROLE_IDS", "WFH_STEPS", "IT_WFH_STEPS", "APPLY_STEPS", "IT_DEGREE", "IT_MAJOR", "IT_ROLES", "IT_INTERVIEW",
         "NEW_MALL_STORES", "NEW_TOWN_SHOPS", "MORE_STOCK", "STORE_SCENES",
         "TAB_SCENES", "JOB_CATEGORY_SOUNDS", "DESTINATION_SOUNDS", "MEAL_SOUNDS"]


def plain(v):
    if isinstance(v, (set, frozenset)):
        return sorted(v)
    if isinstance(v, tuple):
        return [plain(x) for x in v]
    if isinstance(v, list):
        return [plain(x) for x in v]
    if isinstance(v, dict):
        return {k: plain(x) for k, x in v.items()}
    return v


with open(out, "w", encoding="utf-8") as f:
    f.write("// Primary owners: Carol Weeks and Joshua Hildebrand\n")
    f.write(f"// Open World {dl.VERSION} Daily Life data, made from daily_life.py by tools/export_life.py. Do not edit by hand.\n")
    for n in names:
        f.write(f"const DAILY_{n} = {json.dumps(plain(getattr(dl, n)), ensure_ascii=False)};\n")
print("wrote", out)

# 2.18.0: music, sounds for every screen and category, Work Day and Children
import music_world as mw  # noqa: E402
import family_work as fwk  # noqa: E402

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www", "family_data.js")
with open(out, "w", encoding="utf-8") as f:
    f.write("// Primary owners: Carol Weeks and Joshua Hildebrand\n")
    f.write("// Open World 2.18.0 music, Work Day and Children data, made from music_world.py and family_work.py "
            "by tools/export_life.py. Do not edit by hand.\n")
    for n in ("TRACKS", "TAB_MUSIC", "GENRE_MUSIC", "TAB_ARRIVAL_SOUNDS", "COMBO_SOUNDS", "CREDIT_LINE"):
        f.write(f"const FW_{n} = {json.dumps(plain(getattr(mw, n)), ensure_ascii=False)};\n")
    f.write(f"const FW_CHILD_CARE = {json.dumps(plain(fwk.CHILD_CARE), ensure_ascii=False)};\n")
    f.write(f"const FW_PLAYER_FILTERS = {json.dumps(plain(fwk.PLAYER_FILTERS), ensure_ascii=False)};\n")
print("wrote", out)

# 2.19.0: Closet and Put Things Away
import home_life as hlf  # noqa: E402

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www", "home_data.js")
with open(out, "w", encoding="utf-8") as f:
    f.write("// Primary owners: Carol Weeks and Joshua Hildebrand\n")
    f.write("// Open World 2.19.0 Closet and Put Things Away data, made from home_life.py by tools/export_life.py. Do not edit by hand.\n")
    for n in ("PLACES", "STORE_PLACES", "NAME_PLACES", "STORE_ONLY", "STARTER_OUTFITS", "STARTER_SHOES",
              "OUTFIT_DETAILS", "SHOE_DETAILS", "PLACE_DETAILS"):
        f.write(f"const HL_{n} = {json.dumps(plain(getattr(hlf, n)), ensure_ascii=False)};\n")
print("wrote", out)

# 2.20.0: stores, colors, the Car Dealership, the park, day care, nursery, playroom, School for the Blind
import mall_world as mwd  # noqa: E402
import world_more as wmr  # noqa: E402

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www", "more_data.js")
with open(out, "w", encoding="utf-8") as f:
    f.write("// Primary owners: Carol Weeks and Joshua Hildebrand\n")
    f.write("// Open World 2.20.0 data, made from mall_world.py and world_more.py by tools/export_life.py. Do not edit by hand.\n")
    stores = {"NEW_MALL": mwd.build_mall_stores() + [mwd.build_blind_store(), mwd.build_touch_tone_store(), mwd.build_adult_store()],
              "NEW_MAIN": mwd.build_main_street(), "COLORS": mwd.COLORS, "TOP_UP": mwd.TOP_UP,
              "DEPTS": {d[0]: [d[1], d[2], d[4], mwd._split(d[7])] for d in mwd.DEPARTMENTS},
              "STORE_PLACES": mwd.store_places()}
    for n, v in stores.items():
        f.write(f"const MW_{n} = {json.dumps(plain(v), ensure_ascii=False)};\n")
    for n in ("DEALER_CATEGORIES", "VEHICLES", "BIKES", "BIKE_RENT_PRICE", "BIKE_PATH", "PLAYGROUND", "DAYCARE_NAME",
              "DAYCARE_DAY", "DAYCARE_ACTIVITIES", "PLAYROOM_BUILD", "PLAYROOM_ITEMS", "NURSERY_COLORS", "NURSERY_THEMES",
              "NURSERY_ITEMS", "NURSERY_CLEAN", "BLIND_SCHOOL_NAME", "BLIND_COURSES", "GUIDE_DOG_SCHOOL", "GUIDE_DOGS",
              "GUIDE_TRAINING"):
        f.write(f"const WM_{n} = {json.dumps(plain(getattr(wmr, n)), ensure_ascii=False)};\n")
    f.write("const WM_VEHICLE_RGB = " + json.dumps([wmr.vehicle_rgb(i) for i in range(len(wmr.VEHICLES))]) + ";\n")
print("wrote", out)

# 2.22.0: Christmas at the mall and the mall walk
import christmas as xm  # noqa: E402

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www", "xmas_data.js")
with open(out, "w", encoding="utf-8") as f:
    f.write("// Primary owners: Carol Weeks and Joshua Hildebrand\n")
    f.write("// Open World 2.22.0 data, made from christmas.py by tools/export_life.py. Do not edit by hand.\n")
    for n in ("CAROLS", "CAROL_ORDER", "SETTING_CHOICES", "DECORATIONS", "SANTA_PHOTO", "GIFT_WRAP", "SANTA_LINES",
              "MALL_WALK", "MALL_WALK_XMAS"):
        f.write(f"const XM_{n} = {json.dumps(plain(getattr(xm, n)), ensure_ascii=False)};\n")
    import holidays as hol  # noqa: E402
    for n in ("HOLIDAYS", "ORDER", "SETTING_CHOICES", "MUSIC_WAV"):
        f.write(f"const HOL_{n} = {json.dumps(plain(getattr(hol, n)), ensure_ascii=False)};\n")
print("wrote", out)
