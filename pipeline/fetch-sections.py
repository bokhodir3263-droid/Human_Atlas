"""Acquire CC0, unmodified DICOMs into the ignored cache. No patient headers go in the site."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from hashlib import md5
import json, re, subprocess, zipfile, time

cache = Path(__file__).resolve().parent/'.cache/whole'
cache.mkdir(exist_ok=True,parents=True)
base = 'https://dataverse.harvard.edu/api/'
meta = cache/'iowa.json'
if not meta.exists():
    subprocess.run(['curl','-fsSL',base+'datasets/:persistentId/?persistentId=doi:10.7910/DVN/3JDZCT','-o',str(meta)],check=True)
version = json.loads(meta.read_text())['data']['latestVersion']
assert version['license']['name']=='CC0 1.0'
files = {r['label']:r['dataFile'] for r in version['files']}
assert len(files)==2979
offsets={'F':{'Head':1500,'Shoulder':1050,'Pelvis':900,'Hip':500,'Knee':150,'Ankle':0},
         'M':{'Head':1000,'Shoulder':540,'Pelvis':400,'Hip':0}}
def position(name):
    sex,region,num = re.fullmatch(r'VH([FM])CT1mm-(\w+) \((\d+)\)\.dcm',name).groups()
    return sex,offsets[sex][region]+int(num)-1
def local(name):
    return cache/(str(files[name]['id'])+'.dcm')
def verify(name,data):
    return md5(data).hexdigest()==files[name]['checksum']['value']
def fetch(names):
    missing=[n for n in names if not local(n).exists() or not verify(n,local(n).read_bytes())]
    if not missing: return
    dest=cache/('part-'+str(files[missing[0]]['id'])+'.zip')
    for attempt in range(3):
        try:
            url=base+'access/datafiles/'+','.join(str(files[n]['id']) for n in missing)
            subprocess.run(['curl','-fsSL','--max-time','240','--connect-timeout','15',url,'-o',str(dest)],check=True)
            with zipfile.ZipFile(dest) as z:
                for n in missing:
                    raw=z.read(n)
                    assert verify(n,raw),n
                    local(n).write_bytes(raw)
            print(len(missing),'verified',len(list(cache.glob('*.dcm'))),flush=True)
            return
        except Exception as e:
            print('retry',str(e)[:70],flush=True)
            time.sleep(3+3*attempt)
    print('Failed batch',names[0],flush=True)

if __name__=='__main__':
    order=sorted(files,key=lambda n: (min((i for i,step in enumerate([4,2,1]) if position(n)[1]%step==0)),position(n)))
    with ThreadPoolExecutor(max_workers=5) as pool:
        list(pool.map(fetch,[order[i:i+32] for i in range(0,len(order),32)]))
    assert all(local(n).exists() and verify(n,local(n).read_bytes()) for n in files)

