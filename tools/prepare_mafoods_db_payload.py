"""Convert the reviewed MAFOODS CSV to the app's JSON nutrient record shape."""
import csv, json, re, uuid
from collections import Counter
from pathlib import Path

CSV = Path(r"D:\NutriCare\frontend\mafoods_2019_import.csv")
OUT = Path(r"D:\NutriCare\frontend\.mafoods_import_records.json")
KEYS = [
 "moisture_g","nitrogen_g","energy_kj","energy_kcal","protein_g","carb_g","fat_g",
 "total_carbohydrate_g","fibre_g","available_carbohydrate_g","ash_g","vitamin_a_re_ug",
 "vitamin_b6_mg","pantothenate_mg","biotin_ug","vitamin_d_ug","vitamin_e_mg",
 "saturated_fat_g","monounsaturated_fat_g","polyunsaturated_fat_g","cholesterol_mg",
 "total_sugars_g","added_sugars_g","starch_g","copper_mg","manganese_ug","iodine_ug",
 "selenium_ug","phytate_mg","vitamin_a_ug","vitamin_a_rae_ug","retinol_ug",
 "beta_carotene_ug","alpha_carotene_ug","beta_cryptoxanthin_ug","vitamin_c_mg","thiamin_mg",
 "riboflavin_mg","niacin_mg","folate_ug","vitamin_b12_ug","calcium_mg","iron_mg",
 "zinc_mg","magnesium_mg","potassium_mg","phosphorus_mg","sodium_mg"
]
GROUPS={"MW01":"staples","MW02":"legumes","MW03":"animal","MW04":"vegetables","MW05":"fruits","MW06":"fats","MW07":"baby_foods","MW08":"other"}
EXPECTED={"MW01":70,"MW02":19,"MW03":69,"MW04":36,"MW05":25,"MW06":5,"MW07":84,"MW08":8}
number=re.compile(r"^[+-]?(?:\d+\.?\d*|\.\d+)$")
name_local=re.compile(r"^(.*?)\s*,?\s*\(([^)]+)\)\s*$")

def split_mfct_name(raw: str):
    text=(raw or "").strip()
    match=name_local.match(text)
    if not match:
        return text, text or None, None, (f"MFCT food record: {text}." if text else None)
    english=match.group(1).rstrip(", ").strip() or text
    local=" / ".join(part.strip() for part in match.group(2).split("/") if part.strip())
    description=(
        f"{english}. Local name(s): {local}. Source: Malawian Food Composition Table 2019 (MAFOODS/MFCT)."
        if local else
        f"{english}. Source: Malawian Food Composition Table 2019 (MAFOODS/MFCT)."
    )
    return text, english, local or None, description

records=[]
with CSV.open(encoding="utf-8-sig",newline="") as f:
    for row in csv.DictReader(f):
        nutrients={k:None for k in KEYS}
        qualifiers={}
        for key in KEYS:
            raw=row.get(key,"").strip()
            if not raw: continue
            m=re.fullmatch(r"([\[({])\s*(.*?)\s*([\])}])(\*)?",raw)
            marker=None
            if m:
                rawnum=m.group(2)
                marker=("uncertain" if m.group(1)=="[" and m.group(3)=="]" else
                        "assumed" if m.group(1)=="(" and m.group(3)==")" else
                        "quality_check" if m.group(1)=="{" and m.group(3)=="}" and m.group(4)=="*" else None)
                if not marker: raise ValueError(f"unrecognized qualifier {row['food_code']} {key}: {raw}")
            else: rawnum=raw
            rawnum=rawnum.replace(",","").strip()
            if not number.fullmatch(rawnum): raise ValueError(f"unreadable number {row['food_code']} {key}: {raw}")
            nutrients[key]=float(rawnum)
            if marker: qualifiers[key]={"marker":marker,"raw_value":row[key].strip()}
        if nutrients["available_carbohydrate_g"] is not None:
            nutrients["carb_g"]=nutrients["available_carbohydrate_g"]
            if "available_carbohydrate_g" in qualifiers:
                qualifiers["carb_g"]=qualifiers["available_carbohydrate_g"]
        origins={k:("borrowed" if v=="borrowed" else "malawi_analytical") for k,v in json.loads(row["nutrient_origins"]).items()}
        if "available_carbohydrate_g" in origins: origins["carb_g"]=origins["available_carbohydrate_g"]
        group_code=row["food_group"]
        published_name, english_name, local_names, description = split_mfct_name(row["name"])
        csv_english=(row.get("english_name") or "").strip() or None
        csv_local=(row.get("local_names") or "").strip() or None
        records.append({
            "id":str(uuid.uuid4()),"name":published_name,
            "english_name":csv_english or english_name,"food_code":row["food_code"],
            "local_names":csv_local or local_names,"description":description,
            "food_group":GROUPS[group_code],"preparation_state":"not_stated",
            "provenance":"mafoods_2019","data_quality":"mafoods_published",
            "dataset_edition":"MAFOODS 1st edition, 2019","dataset_version":"July 2019 publication",
            "source":"Malawian Food Composition Table 2019 (MAFOODS)",
            "source_url":"https://mafoods.luanar.ac.mw/composition-table","reference":row["reference"],
            "year":2019,"notes":row["notes"],"verified":False,"revision":1,
            "nutrients":nutrients,"nutrient_qualifiers":qualifiers,"nutrient_origins":origins,
        })
counts=Counter(r["food_code"][:4] for r in records)
assert len(records)==316 and len({r["food_code"] for r in records})==316
assert dict(counts)==EXPECTED, counts
assert all(r["reference"] and r["nutrient_origins"] for r in records)
assert all(r["verified"] is False for r in records)
OUT.write_text(json.dumps(records,ensure_ascii=False),encoding="utf-8")
print(json.dumps({"rows":len(records),"groups":dict(sorted(counts.items())),
 "qualifiers":sum(len(r["nutrient_qualifiers"]) for r in records),
 "borrowedValues":sum(v=="borrowed" for r in records for v in r["nutrient_origins"].values()),
 "measuredCells":sum(v is not None for r in records for v in r["nutrients"].values())},indent=2))
