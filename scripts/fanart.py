"""Read-only Fanart.tv v3.2 inventory. Never publish from a network response."""
import csv
import json
import os
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.request


ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.fanart-cache'
OUT = ROOT / 'fanart-results'
FIELDS = 'id jp en year format rank season source external_id evidence note'.split()
ART = 'kind image_id url lang width height copyright copyright_link likes season_number'.split()
CHECKS = 'official edition clear quality_upgrade web github resize credit_free rights_holder proof sha256'.split()


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def safe_image(url):
    return bool(re.fullmatch(r'https://(?:[a-z0-9-]+\.)*fanart\.tv/[\w./%-]+\.(?:jpg|jpeg|png|webp)', url, re.I)
                and '..' not in url and '%' not in url)


def parse(data, route, ident):
    if not isinstance(data, dict) or data.get('status') == 'error':
        raise ValueError()
    field = 'tmdb_id' if route == 'movies' else 'thetvdb_id'
    returned = data.get(field) or data.get('tvdb_id' if route == 'tv' else 'tmdbid')
    if ident.startswith('tt'):
        returned = data.get('imdb_id') or data.get('imdbid') or (ident if returned and data.get('name') else None)
    if not returned or str(returned) != ident:
        raise ValueError()
    images = {}
    for kind in (['movieposter'] if route == 'movies' else ['tvposter', 'seasonposter']):
        for obj in data.get(kind) or []:
            url = str(obj.get('url', '')).replace('http://', 'https://', 1)
            if not safe_image(url):
                continue
            item = {k:str(obj.get(k) or '')[:500] for k in ART}
            item.update(kind=kind, image_id=str(obj.get('id','')), url=url,
                        season_number=str(obj.get('season','')))
            if not item['copyright_link'].startswith('https://') or '?' in item['copyright_link']:
                item['copyright_link']=''
            images[kind, url, item['season_number']] = item
    return dict(provider_id=str(data.get(field) or data.get('tvdb_id') or ''),timestamp=int(time.time()), name=str(data.get('name',''))[:300], images=list(images.values()))


def fetch(route, ident, key):
    source = 'imdb' if ident.startswith('tt') else ('tmdb' if route == 'movies' else 'tvdb')
    url = f'https://webservice.fanart.tv/v3.2/{route}/{ident}?source={source}'
    request = urllib.request.Request(url, headers={'api-key':key,'Accept':'application/json'})
    opener = urllib.request.build_opener(NoRedirect)
    for attempt in range(3):
        time.sleep(1)
        try:
            with opener.open(request, timeout=16) as response:
                raw = response.read(12_000_000)
            if key.encode() in raw:
                return 'unsafe_response', None
            value = parse(json.loads(raw), route, ident)
            if key in json.dumps(value, ensure_ascii=False):
                return 'unsafe_response', None
            return 'api', value
        except urllib.error.HTTPError as e:
            error = 'http_' + str(e.code)
            if e.code not in (429,500,502,503,504):
                break
            if e.code == 429:
                delay = e.headers.get('Retry-After','30')
                if not delay.isdigit() or int(delay)>90:
                    break
                time.sleep(int(delay))
        except (OSError, TimeoutError):
            error = 'network_error'
        except Exception:
            return 'invalid_response_or_id', None
        time.sleep(2**attempt)
    return error, None


def write(path, fields, rows, key=''):
    with path.open('w',encoding='utf-8-sig',newline='') as f:
        w = csv.DictWriter(f,fieldnames=fields,extrasaction='ignore')
        w.writeheader()
        for row in rows:
            values = {}
            for k,v in row.items():
                s = str(v)
                if key and key in s:
                    s = '[redacted]'
                values[k] = "'" + s if s.lstrip().startswith(('=','+','-','@')) else s
            w.writerow(values)


def inventory():
    with (ROOT/'scripts/fanart-map.csv').open(encoding='utf-8-sig') as f:
        mapping = {r['id']:r for r in csv.DictReader(f)}
    rows = []
    for m in json.loads((ROOT/'data/reviews.json').read_text()):
        r = mapping.get(m['id'], {'rank':'new'})
        base = {k:str(m[k]) for k in FIELDS[:5]}
        if any(r.get(k)!=v for k,v in base.items()):
            r = {'rank':r['rank']}
        rows.append({**r, **base})
    return sorted(rows,key=lambda x:'DCUBA'.find(x['rank']))


def run(scope, key):
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(exist_ok=True)
    rows, candidates, memo = [], [], {}
    stop = False
    for r in inventory():
        if scope=='pilot' and r.get('pilot')!='1': continue
        if scope=='priority' and r['rank'] not in ('D','C'): continue
        if scope=='new' and r.get('rank')!='new': continue
        ident = r.get('external_id','')
        route = 'movies' if r['format']=='film' else 'tv'
        row = dict(r, status='needs_mapping', count=0, high_res=0)
        rows.append(row)
        if r.get('installed') and (ROOT/r['installed']).is_file():
            row['status']='replaced'
            continue
        imdb = r.get('source')=='imdb' and re.fullmatch('tt[0-9]{7,10}',ident)
        if not imdb and (not re.fullmatch('[1-9][0-9]{0,10}',ident) or r.get('source')!=('tmdb' if route=='movies' else 'tvdb')):
            continue
        path = CACHE/f'{route}-{ident}.json'
        if path not in memo:
            try:
                cached = json.loads(path.read_text())
                fresh = 0 <= time.time()-cached['timestamp'] < 7*86400
            except (OSError,ValueError,KeyError,TypeError):
                fresh = False
            if fresh and os.getenv('REFRESH')!='true':
                memo[path] = 'cache',cached
            elif stop:
                memo[path] = 'paused',None
            else:
                status, data = fetch(route,ident,key)
                if status in ('http_401','http_403','http_429','unsafe_response'):
                    stop=True
                if data:
                    path.write_text(json.dumps(data,ensure_ascii=False))
                memo[path] = status,data
        status,data = memo[path]
        row['status']=status
        if not data: continue
        row['provider_title']=data['name']
        row['provider_id']=data['provider_id']
        row['fetched_utc']=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(data['timestamp']))
        for img in data['images']:
            if r.get('season'):
                if img['kind']!='seasonposter' or img['season_number']!=r['season']: continue
            elif img['kind']=='seasonposter': continue
            w,h = [int(img[k]) if img[k].isdigit() else 0 for k in ('width','height')]
            high = w>=800 and 0.56*h<=w<=0.78*h
            row['count']+=1
            row['high_res']+=int(high)
            candidates.append({**row,**img,'resolution_ok':int(high),'rights':'未確認','decision':'候補'})
    # Export a blank mapping template only for unmapped reviews (e.g. new posts).
    pending=[r for r in rows if r['status']=='needs_mapping']
    if pending:
        write(OUT/'needs-mapping.csv',FIELDS[:-1]+['pilot','installed','note'],pending,key)
    fields=FIELDS+['provider_title','provider_id','fetched_utc','status']
    write(OUT/'status.csv',fields+['count','high_res','installed','approved_url','approved_holder','approved_sha256'],rows,key)
    write(OUT/'candidates.csv',fields+ART+['resolution_ok','rights','decision']+CHECKS,candidates,key)
    print('Reviews:',len(rows),'Candidates:',len(candidates),'High resolution:',sum(r['high_res'] for r in rows))
    if stop or (any(r['status']!='needs_mapping' for r in rows) and not any(r['status'] in ('api','cache','replaced') for r in rows)):
        raise SystemExit('No successful batch or API paused. Check status.csv.')
    if scope=='pilot' and (len(rows)!=10 or any(not r['count'] and r['status']!='replaced' for r in rows)):
        raise SystemExit('Pilot incomplete. Inspect status.csv before expanding.')


if __name__=='__main__':
    token=os.environ.pop('FANART_API_KEY','').strip()
    if not token or not re.fullmatch('[a-zA-Z0-9_-]{16,128}',token):
        raise SystemExit('Check FANART_API_KEY secret.')
    run(sys.argv[1],token)
