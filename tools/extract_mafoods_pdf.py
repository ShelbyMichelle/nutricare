"""Extract MAFOODS 2019 composition tables into NutriCare's CSV importer format.

The PDF is laid out sideways. This script maps each text span by its printed
row and nutrient-column coordinates; it deliberately does not parse recipes,
appendices, or index occurrences of food codes.
"""
import csv, json, re, sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, r"D:\NutriCare\.tmp_mafoods_pdf_tools")
import pymupdf

PDF = Path(r"C:\Users\miche\Documents\NutriCare\MFCDPUBLISHED.pdf")
OUT = Path(r"D:\NutriCare\frontend\mafoods_2019_import.csv")

# y positions are the centers of the 42 printed nutrient slots, in table order.
P1 = [242,283,322,361,403,443,482,520,561,603,639,678,718,760]
P2 = [244,283,324,364,403,443,483,521,561,599,639,678,718,760]
P3 = [247,286,321,361,403,438,483,520,559,599,642,678,718,758]
KEYS = [
 "moisture_g","energy_kcal","energy_kj","nitrogen_g","protein_g","fat_g",
 "saturated_fat_g","monounsaturated_fat_g","polyunsaturated_fat_g","cholesterol_mg",
 "total_carbohydrate_g","available_carbohydrate_g","total_sugars_g","added_sugars_g",
 "fibre_g","starch_g","ash_g","calcium_mg","iron_mg","magnesium_mg",
 "phosphorus_mg","potassium_mg","sodium_mg","zinc_mg","copper_mg","manganese_ug",
 "iodine_ug","selenium_ug","vitamin_a_rae_ug","vitamin_a_re_ug","thiamin_mg",
 "riboflavin_mg","niacin_mg","vitamin_b6_mg","folate_ug","vitamin_b12_ug",
 "pantothenate_mg","biotin_ug","vitamin_c_mg","vitamin_d_ug","vitamin_e_mg","phytate_mg"
]
GROUPS={"MW01":"staples","MW02":"legumes","MW03":"animal","MW04":"vegetables","MW05":"fruits","MW06":"fats","MW07":"baby_foods","MW08":"other"}
GROUP_COUNTS={"MW01":70,"MW02":19,"MW03":69,"MW04":36,"MW05":25,"MW06":5,"MW07":84,"MW08":8}
META=["food_code","name","english_name","local_names","food_group","preparation_state","edible_portion_percent","data_quality","source","source_url","reference","nutrient_origins","year","notes","image_url"]

def cell_key(x): return round(x, 1)

doc=pymupdf.open(PDF)
records=[]
for page_no,page in enumerate(doc):
    if "Per 100g edible food" not in page.get_text():
        continue
    spans=[]
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines",[]):
            for s in line["spans"]:
                text=s["text"].strip()
                if text:
                    spans.append((s["bbox"],text,s["color"]))
    codes=[]
    for bbox,text,color in spans:
        m=re.fullmatch(r"(MW0[1-8]_\d{4})",text)
        if m and bbox[1]<90:
            codes.append((m.group(1),bbox[0]))
    for code,x in codes:
        groupcode=code[:4]
        # Food name is printed in up to two adjoining vertical text tracks.
        name_parts=[]
        for bbox,text,_ in spans:
            x0,y0,x1,y1=bbox
            if 92<=y0<235 and x-40.5 <= x0 <= x+0.8:
                name_parts.append((x0,y0,text))
        # track at code x precedes the continuation track at x-10.
        name=" ".join(t for _,_,t in sorted(name_parts,key=lambda z:(-z[0],z[1])))
        name=re.sub(r"\s+"," ",name).strip()
        # Reference text is at x-20, near the code row.
        refs=[(y0,t) for (x0,y0,x1,y1),t,_ in spans if abs(x0-(x-20))<0.8 and y0<90]
        ref=next((t for _,t in refs if re.fullmatch(r"(?:R)?\d+",t)),"")
        if not ref:
            ref="Not specified in MAFOODS 2019 table"
        values={}; origins={}
        for panel,offset,ys in [(0,0,P1),(1,13.7,P2),(2,27.3,P3)]:
            target=x-offset
            for (x0,y0,x1,y1),text,color in spans:
                if abs(x0-target)>5.0 or y0<230:
                    continue
                idx=min(range(len(ys)),key=lambda i:abs(y0-ys[i]))
                if abs(y0-ys[idx])<=8:
                    key=KEYS[panel*14+idx]
                    # The PDF text layer occasionally inserts spaces inside a
                    # decimal (for example "10. 7"); the importer should see 10.7.
                    text=re.sub(r"(?<=\d)\s+(?=\d)","",text)
                    text=re.sub(r"(?<=\.)\s+(?=\d)","",text)
                    values[key]=text
                    # Publication's original-analysis type is black; borrowed values are blue.
                    origins[key]="borrowed" if color==32182 else "original"
        row={"food_code":code,"name":name,"english_name":"","local_names":"","food_group":groupcode,
             "preparation_state":"not_stated","edible_portion_percent":"","data_quality":"MAFOODS published",
             "source":"Malawian Food Composition Tables 2019","source_url":"","reference":ref,
             "nutrient_origins":json.dumps(origins,separators=(",",":")),"year":"2019",
             "notes":("Per 100 g edible food; source markers retained in nutrient cells." +
                      (" No item-specific reference is listed in the published table." if ref.startswith("Not specified") else "")),"image_url":""}
        row.update(values)
        records.append(row)

counts=Counter(r["food_code"][:4] for r in records)
codes=[r["food_code"] for r in records]
assert len(records)==316, f"expected 316 composition records, got {len(records)}"
assert len(set(codes))==316, "duplicate food codes"
assert dict(counts)==GROUP_COUNTS, f"unexpected group distribution: {dict(counts)}"
assert all(r["name"] for r in records), "one or more food names could not be extracted"
headers=META+KEYS
with OUT.open("w",newline="",encoding="utf-8-sig") as f:
    w=csv.DictWriter(f,fieldnames=headers,extrasaction="ignore")
    w.writeheader()
    w.writerows(records)
print(f"wrote {OUT} ({len(records)} records)")
print("groups",dict(sorted(counts.items())))
print("value cells",sum(bool(r.get(k)) for r in records for k in KEYS),"of",len(records)*42)
print("missing names",[r['food_code'] for r in records if not r['name']])
print("samples",[(r['food_code'],r['name'],r.get('moisture_g'),r.get('energy_kcal')) for r in records[:3]])
