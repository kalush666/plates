#!/usr/bin/env python3
"""
Builds the bundled exercise library. Run by hand when refreshing the data (not part of the build).

  python3 scripts/build-exercise-db.py FED_JSON WGER_INFO_JSON WGER_IMAGES_JSON

Inputs (download first):
  FED_JSON          https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json   (Unlicense; data only)
  WGER_INFO_JSON    paged result of https://wger.de/api/v2/exerciseinfo/?language=2&limit=100   (merged into one JSON list)
  WGER_IMAGES_JSON  paged result of https://wger.de/api/v2/exerciseimage/?limit=100              (merged into one JSON list)

Outputs:
  src/data/exerciseDb.json      exercises not already in src/domain/seedExercises.ts
  src/data/exerciseImages.json  exercise id -> { file, author, license } for the licensed thumbnails
  public/ex/<file>.webp         144x96 thumbnails (wger: AI-generated and unlicensed images are skipped)

Photos: free-exercise-db's images are used for almost every exercise (the app owner was told by the maintainers they are free to use;
the repo README itself calls their status unclear, so keep that reply). wger images (CC licences, authors credited) fill the rest.
"""
import json, re, sys, urllib.request, urllib.parse, io, pathlib
from PIL import Image

fed_path, info_path, imgs_path = sys.argv[1:4]
root = pathlib.Path(__file__).resolve().parent.parent

norm = lambda s: re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()
strip_br = lambda s: norm(re.sub(r'\([^)]*\)', ' ', s))

# Canonical key for matching wger names to ours: singular, no filler or muscle words, order-free.
FILLER = {'with', 'the', 'a', 'an', 'using', 'of', 'on', 'to', 'and', 'left', 'right', 'single', 'arm', 'one', 'two', 'in',
          'biceps', 'bicep', 'triceps', 'tricep'}
SYN = {'dumbbells': 'dumbbell', 'barbells': 'barbell', 'benchpress': 'bench press', 'sz': 'barbell', 'ez': 'barbell', 'bb': 'barbell', 'db': 'dumbbell',
       'pressups': 'push up', 'pushups': 'push up', 'pushup': 'push up', 'pullups': 'pull up', 'pullup': 'pull up', 'chinup': 'chin up', 'situps': 'sit up',
       'crunches': 'crunch', 'lunges': 'lunge', 'rows': 'row', 'rowing': 'row', 'raises': 'raise', 'curls': 'curl', 'squats': 'squat', 'presses': 'press',
       'deadlifts': 'deadlift', 'dips': 'dip', 'extensions': 'extension', 'flyes': 'fly', 'flies': 'fly', 'pulldown': 'pull down', 'pulldowns': 'pull down',
       'butterfly': 'pec deck', 'planks': 'plank', 'shrugs': 'shrug', 'swings': 'swing', 'thrusts': 'thrust', 'twists': 'twist', 'kickbacks': 'kickback'}
def canon(name):
    words = []
    for w in norm(re.sub(r'\([^)]*\)', ' ', name)).split():
        words += SYN.get(w, w).split()
    return ' '.join(sorted({w for w in words if w not in FILLER}))
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

# --- existing seed names / ids (same id rule as seedExercises.ts) --------------------------------
seed_src = (root / 'src/domain/seedExercises.ts').read_text()
seed_names = [m.replace("\\'", "'") for m in re.findall(r"^\s+\['((?:[^'\\]|\\.)+)',", seed_src, re.M)]
seed_id = lambda n: 'ex-' + re.sub(r'\W+', '-', n.lower())
seed_by_norm = {}
for n in seed_names:
    seed_by_norm[norm(n)] = seed_id(n); seed_by_norm.setdefault(strip_br(n), seed_id(n))
print('seed exercises:', len(seed_names))

# --- map free-exercise-db into our model ---------------------------------------------------------
MUSCLE = {'abdominals': 'core', 'quadriceps': 'quads', 'lats': 'back', 'middle back': 'back', 'lower back': 'back', 'traps': 'back',
          'adductors': 'glutes', 'abductors': 'glutes', 'neck': 'shoulders'}
OURS = {'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core'}
EQUIP = {'body only': 'bodyweight', 'barbell': 'barbell', 'dumbbell': 'dumbbell', 'cable': 'cable', 'machine': 'machine',
         'kettlebells': 'kettlebell', 'e-z curl bar': 'barbell'}
fed = json.load(open(fed_path))
new, alias_of, fed_img = [], {}, {}
for e in fed:
    muscles = []
    for m in e['primaryMuscles'] + e['secondaryMuscles']:
        m = MUSCLE.get(m, m)
        if m in OURS and m not in muscles: muscles.append(m)
    if not muscles: continue
    key = norm(e['name']), strip_br(e['name'])
    hit = seed_by_norm.get(key[0]) or seed_by_norm.get(key[1])
    if hit:
        alias_of[norm(e['name'])] = hit
        if e.get('images'): fed_img.setdefault(hit, (e['id'], e['images'][0]))
        continue
    equip = EQUIP.get(e.get('equipment') or 'other', 'other')
    if e.get('images'): fed_img['fed-' + slug(e['id'])] = (e['id'], e['images'][0])
    new.append({
        'id': 'fed-' + slug(e['id']), 'name': e['name'], 'muscleGroups': muscles, 'equipment': equip,
        'kind': 'bodyweight' if equip == 'bodyweight' else 'weighted', 'category': e['category'], 'level': e.get('level'),
        'steps': e['instructions'][:8],
    })
ids = {x['id'] for x in new}
assert len(ids) == len(new), 'duplicate ids'
print('new exercises:', len(new), '| matched to seeds:', len(alias_of))

# --- licensed images from wger, matched by name --------------------------------------------------
LICENSES = {1: 'CC BY-SA 3.0', 2: 'CC BY-SA 4.0', 3: 'CC0 1.0', 4: 'CC BY 4.0', 5: 'ODbL 1.0'}
info = json.load(open(info_path)); imgs = json.load(open(imgs_path))
names = {}  # wger exercise id -> english name
for x in info:
    en = [t['name'] for t in x['translations'] if t['language'] == 2]
    if en: names[x['id']] = en[0]
by_key = {}
def add(name, our):
    k = canon(name)
    if k: by_key.setdefault(k, set()).add(our)
for e in new: add(e['name'], e['id'])
for n in seed_names: add(n, seed_id(n))

best = {}  # our id -> wger image record (main image first, then lowest style number)
for im in imgs:
    if im['is_ai_generated'] or im['license'] not in LICENSES: continue
    n = names.get(im['exercise'])
    if not n: continue
    cands = by_key.get(canon(n), set())
    if len(cands) != 1: continue  # no match, or ambiguous: skip rather than guess
    our = next(iter(cands))
    rank = (0 if im['is_main'] else 1, int(im['style']))
    if our not in best or rank < best[our][0]: best[our] = (rank, im)

out_imgs = {}
import shutil, concurrent.futures
shutil.rmtree(root / 'public/ex', ignore_errors=True)
(root / 'public/ex').mkdir(parents=True)
FED_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'
FED_CREDIT = {'author': 'free-exercise-db', 'license': "Used with the maintainers' permission", 'source': 'fed',
              'url': 'https://github.com/yuhonas/free-exercise-db'}

def fetch(url):
    return Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=60).read())).convert('RGB')

def save(our, img, meta):
    img.thumbnail((144, 96))
    file = f'{our}.webp'
    img.save(root / 'public/ex' / file, 'WEBP', quality=72, method=6)
    assert (root / 'public/ex' / file).stat().st_size > 0
    out_imgs[our] = {'file': file, **meta}

def job(our):
    fid, path = fed_img[our]
    try:
        return our, fetch(FED_BASE + urllib.parse.quote(path)), None
    except Exception as ex:
        return our, None, ex

with concurrent.futures.ThreadPoolExecutor(16) as pool:
    for our, img, err in pool.map(job, sorted(fed_img)):
        if img is None: print('skip fed', our, err); continue
        save(our, img, FED_CREDIT)

# wger fills exercises that have no free-exercise-db image
for our, (_, im) in sorted(best.items()):
    if our in out_imgs: continue
    url = (im.get('thumbnails') or {}).get('medium') or im['image']
    try: img = fetch(url)
    except Exception as ex: print('skip wger', our, ex); continue
    save(our, img, {'author': im['license_author'] or 'wger contributors', 'license': LICENSES[im['license']], 'source': 'wger',
                    'url': im['license_object_url'] or im['image']})
print('thumbnails:', len(out_imgs), '| fed:', sum(v['source'] == 'fed' for v in out_imgs.values()), '| wger:', sum(v['source'] == 'wger' for v in out_imgs.values()))

(root / 'src/data/exerciseDb.json').write_text(json.dumps(new, separators=(',', ':'), ensure_ascii=False))
(root / 'src/data/exerciseImages.json').write_text(json.dumps(out_imgs, separators=(',', ':'), ensure_ascii=False, sort_keys=True))
