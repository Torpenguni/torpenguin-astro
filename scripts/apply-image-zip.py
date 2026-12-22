#!/usr/bin/env python3
"""Put pictures from torpenguin-images.zip into the posts that were waiting for them.

    python3 scripts/apply-image-zip.py path/to/torpenguin-images.zip

The zip holds 000.webp, 001.webp ... and manifest.json, which lists the matching
wp-content/uploads paths in the same order.
"""
import hashlib, json, re, sys, zipfile
from pathlib import Path

z = zipfile.ZipFile(sys.argv[1])
names = json.loads(z.read('manifest.json'))
posts, out = Path('src/content/post'), Path('public/imported')
local = {}
for i, p in enumerate(names):
    data = z.read(f'{i:03d}.webp')
    assert data[:4] == b'RIFF' and data[8:12] == b'WEBP', p
    name = f'img-{hashlib.md5(p.encode()).hexdigest()[:16]}.webp'
    (out / name).write_bytes(data)
    local[p] = f'/imported/{name}'

key = lambda url: url.split('/uploads/', 1)[1]
listing = Path('scripts/pending-images.json')
pending = json.loads(listing.read_text())
covers = inline = 0
for file in list(pending):
    f = posts / file
    s = f.read_text(encoding='utf8')
    cover = pending[file].get('cover')
    if cover and key(cover) in local:
        head, rest = s.split('\n---', 1)
        head = re.sub(r'\nimage:.*', '', head) + f'\nimage: "{local[key(cover)]}"'
        s = head + '\n---' + rest
        covers += 1
        del pending[file]
    def put(m):
        global inline
        src = local.get(key(m[1]))
        if not src:
            return m[0]
        inline += 1
        return f'<img src="{src}" alt="{m[2]}" loading="lazy">'
    s = re.sub(r'<!-- pending-image (\S+) \| (.*?) -->', put, s)
    f.write_text(s, encoding='utf8')
listing.write_text(json.dumps(pending, ensure_ascii=False, indent=1))
print(f'covers {covers}, in-article {inline}, still waiting {len(pending)}')
