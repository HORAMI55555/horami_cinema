"""Local staging only. Missing approved originals are downloaded and hash checked. python scripts/fanart_publish.py reviewed.csv originals/ changes.zip
Pillow required. Store both inputs outside the public tree. Original filenames:
<sha256>.jpg or <sha256>.png. Only rows marked 掲載可能 can be staged.
"""
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import sys
import urllib.request
import zipfile

from PIL import Image, ImageOps
from fanart import ROOT, NoRedirect, CHECKS, FIELDS, inventory, safe_image


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def pack(table, originals, target):
    mapping = ROOT/'scripts/fanart-map.csv'
    with mapping.open(encoding='utf-8-sig') as f:
        mapped = {m['id']:m for m in csv.DictReader(f)}
    valid = {r['id']:r for r in inventory()}
    reviews = (ROOT/'data/reviews.json').read_text()
    movies = {m['id']:m for m in json.loads(reviews)}
    blocked = json.loads((ROOT/'data/poster-quality.json').read_text())
    sizes = (ROOT/'poster-sizes.js').read_text()
    start,end = sizes.index('{'),sizes.index('};')+1
    dims = json.loads(sizes[start:end])
    files, done = {}, set()
    with table.open(encoding='utf-8-sig') as f:
        selected = [r for r in csv.DictReader(f) if r['decision']=='掲載可能']
    require(selected,'No approved rows')
    for r in selected:
        mid = r['id']
        require(re.fullmatch('[a-zA-Z0-9_-]+',mid) and mid in mapped and mid not in done,'Invalid or duplicate review')
        require(r['rights']=='確認済み' and all(r[k]=='yes' for k in CHECKS[:-3]),'Missing permission or visual checks')
        require(r['rights_holder'].lstrip()[:1] not in '=+-@' and r['rights_holder'].strip() not in ('','未確認','unknown') and r['proof'].strip(),'Missing evidence')
        require(safe_image(r['url']) and r['image_id'].isdigit(),'Invalid source')
        require(r['external_id'] and all(valid[mid].get(k,'')==r[k] for k in FIELDS),'Stale mapping')
        kind = 'movieposter' if r['format']=='film' else ('seasonposter' if r['season'] else 'tvposter')
        require(r['kind']==kind and (not r['season'] or r['season_number']==r['season']),'Edition mismatch')
        digest=r['sha256']
        require(re.fullmatch('[0-9a-f]{64}',digest),'Missing original SHA256')
        data=next((p.read_bytes() for p in originals.glob(digest+'.*') if p.suffix.lower() in ('.jpg','.jpeg','.png','.webp')),None)
        if not data:
            with urllib.request.build_opener(NoRedirect).open(r['url'],timeout=25) as response:
                data=response.read(24_000_001)
            require(len(data)<=24_000_000,'Oversize image')
        require(data and hashlib.sha256(data).hexdigest()==digest,'Original mismatch')
        with Image.open(io.BytesIO(data)) as im:
            require(im.width*im.height<=32000000 and getattr(im,'n_frames',1)==1,'Unsupported original')
            image=ImageOps.exif_transpose(im).convert('RGB')
        require(image.size==(int(r['width']),int(r['height'])) and image.width>=800 and .56<=image.width/image.height<=.78,'Unexpected dimensions')
        old=movies[mid]['posterUrl'].removeprefix('./')
        require(re.fullmatch(r'posters/[\w.-]+',old) and (ROOT/old).is_file(),'Missing fallback')
        if r['rank']=='A':
            with Image.open(ROOT/old) as before:
                require(image.width>=before.width and image.height>=before.height,'A resolution regression')
        stem='posters/'+mid+'-'+digest[:12]
        full,small=stem+'.webp',stem+'-480.webp'
        for path,width in [(full,image.width),(small,480)]:
            pic=image.copy()
            pic.thumbnail((width,10000),Image.Resampling.LANCZOS)
            buf=io.BytesIO()
            pic.save(buf,'WEBP',quality=91,method=5)
            buf.seek(0)
            with Image.open(buf) as test:
                test.load()
                require(test.size==pic.size,'Encoding error')
            files[path]=buf.getvalue()
        dims[mid]=list(image.size)
        blocked.pop(mid,None)
        mapped[mid]['installed']=full
        mapped[mid].update(rank='A', approved_url=r['url'], approved_holder=r['rights_holder'],
                           approved_sha256=digest)
        marker='"posterUrl": "./'+old+'"'
        at=reviews.index('"id": "'+mid+'"')
        pos=reviews.index(marker,at)
        require(pos<reviews.find('\n  }',at),'Unexpected review layout')
        reviews=reviews[:pos]+marker.replace(old,full)+reviews[pos+len(marker):]
        for lang in ('','-en'):
            path=f'reviews/{mid}{lang}.html'
            html=(ROOT/path).read_text()
            require(html.count('/'+old)>=2,'Review page mismatch')
            html=html.replace('/'+old,'/'+full)
            html=html.replace('/'+full+'" alt=', '/'+full+'" onerror="this.onerror=null;this.src=\'../'+old+'\'" alt=')
            files[path]=html
        done.add(mid)
    files['data/reviews.json']=reviews
    files['poster-sizes.js']=sizes[:start]+json.dumps(dims,indent=2)+sizes[end:]
    files['data/poster-quality.json']=json.dumps(blocked,indent=2)+'\n'
    buf=io.StringIO()
    w=csv.DictWriter(buf,fieldnames=list(dict.fromkeys(k for row in mapped.values() for k in row)))
    w.writeheader()
    w.writerows(mapped.values())
    files['scripts/fanart-map.csv']=buf.getvalue()
    # Keep previous paths for error recovery. No candidate data enters the browser.
    app=(ROOT/'app.js').read_text()
    prefix='const approvedPosters = '
    if prefix not in app:
        marker='src="${esc(safeUrl(m.posterUrl))}"'
        require(app.count(marker)==2,'Unexpected Home markup')
        app=app.replace(marker,marker+' ${posterAttrs(m,true)}',1).replace(marker+' alt=',marker+' ${posterAttrs(m,false)} alt=')
        app=app.replace("'use strict';","""'use strict';
const approvedPosters = {};
function posterAttrs(m,card) {
  const item=approvedPosters[m.id];
  if (!item || item.full!==m.posterUrl) return '';
  const set=card ? `srcset="${item.small} 480w, ${item.full} ${item.width}w" sizes="(max-width: 700px) 50vw, 320px"` : '';
  return `${set} data-fallback="${item.old}"`;
}
document.addEventListener('error',e=>{
  const img=e.target;
  if (!(img instanceof HTMLImageElement) || !img.dataset.fallback) return;
  const fallback=img.dataset.fallback;
  delete img.dataset.fallback;
  img.removeAttribute('srcset');
  img.src=fallback;
},true);""",1)
    pos=app.index(prefix)+len(prefix)
    end=app.index(';',pos)
    approved=json.loads(app[pos:end])
    for mid in done:
        full='./'+mapped[mid]['installed']
        approved[mid]=dict(full=full,small=full[:-5]+'-480.webp',width=dims[mid][0],old=movies[mid]['posterUrl'])
    files['app.js']=app[:pos]+json.dumps(approved,separators=(',',':'))+app[end:]
    stamp=hashlib.sha256(files['app.js'].encode()).hexdigest()[:10]
    for page in ('index.html','index-en.html'):
        files[page]=re.sub(r'(?<=src=")(app|poster-sizes)\.js(?:\?[^"]*)?"',lambda m:m[1]+'.js?v='+stamp+'"',(ROOT/page).read_text())
    with zipfile.ZipFile(target,'x',zipfile.ZIP_DEFLATED) as z:
        for name,content in files.items():
            if not (ROOT/name).exists() or (ROOT/name).read_bytes()!=(content.encode() if isinstance(content,str) else content):
                z.writestr(name,content)
    print('Staged:',len(done))


if __name__=='__main__':
    pack(*map(Path,sys.argv[1:]))
