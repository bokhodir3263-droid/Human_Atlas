"""Build rapid overviews + native axial slabs. Uses numpy and pydicom 3.0.1."""
import gzip, json, sys, runpy, hashlib
from pathlib import Path
import numpy as np
here = Path(__file__).resolve().parent
raw = runpy.run_path(str(here/'fetch-sections.py'))
sys.path.insert(0,str(raw['cache']/'packages'))
import pydicom
out = here.parent/'data/sections'
out.mkdir(exist_ok=True)
assert (raw['version']['versionNumber'],raw['version']['versionMinorNumber'])==(1,0)
catalog = dict(source='Alan McCarville · University of Iowa / NLM Visible Human Project',
  version='1.0',url='https://doi.org/10.7910/DVN/3JDZCT',license='CC0 1.0',
  orientation='DICOM LPS, x right to left, y anterior to posterior, z inferior to superior',
  size=[512,512], spacing=[1,1,1], slab=12, records={},
  derivation='Native slabs use lossless horizontal delta coding of signed int16 HU, little endian, gzip. Overviews sample every 4th or 2nd DICOM position, averaging blocks of 4 or 2 pixels per side in-plane. HU clamped and encoded with a piecewise scale for display only.')
files = {raw['position'](n):n for n in raw['files']}
assert len(files)==2979

def put(name,array):
    blob=gzip.compress(array.tobytes(),compresslevel=3,mtime=0)
    (out/name).write_bytes(blob)
    return {'file':name,'sha256':hashlib.sha256(blob).hexdigest(),'bytes':len(blob)}

def scan(sex,z):
    name=files[sex,z]
    data=raw['local'](name).read_bytes()
    assert raw['verify'](name,data)
    import io
    d=pydicom.dcmread(io.BytesIO(data))
    assert list(d.PixelSpacing)==[1,1] and list(d.ImageOrientationPatient)==[1,0,0,0,1,0]
    assert list(d.ImagePositionPatient)==[0,0,z] and d.SliceThickness==1
    assert d.RescaleSlope==1 and d.RescaleIntercept==-1024 and d.Modality=='CT'
    assert d.Rows==512 and d.Columns==512
    a=d.pixel_array.astype(np.int32)-1024
    assert a.min()>=-32768 and a.max()<=32767
    return a.astype('<i2')

def overview(sex,count,factor):
    v=[]
    for z in range(0,count,factor):
        im=scan(sex,z).reshape(512//factor,factor,512//factor,factor).mean((1,3))
        v.append(np.interp(im,[-1024,-160,240,2048],[0,54,154,255]).round().astype('u1'))
    return put(f'{sex.lower()}-{factor}mm.gz',np.stack(v))

def axial(sex,count):
    files_out=[]
    for offset in range(0,count,12):
        a=np.stack([scan(sex,z) for z in range(offset,min(count,offset+12))])
        # First pixel in each row is stored verbatim. Cumulate modulo 2^16.
        a[:,:,1:] = np.diff(a,axis=2)
        files_out.append(put(f'{sex.lower()}-{offset:04}.gz',a))
    return files_out

def index(sex,count):
    names=[files[sex,z] for z in range(count)]
    inputs=[dict(name=n,id=raw['files'][n]['id'],md5=raw['files'][n]['checksum']['value']) for n in names]
    (out/(sex.lower()+'-sources.json')).write_text(json.dumps(inputs,indent=1)+'\n')

if __name__=='__main__':
    for sex,count in [('F',1734),('M',1245)]:
        record=dict(count=count, coverage=('Head to feet' if sex=='F' else 'Head to thighs'),
                    inputs=sex.lower()+'-sources.json')
        index(sex,count)
        record['preview']=overview(sex,count,4)
        record['detail']=overview(sex,count,2)
        record['native']=axial(sex,count)
        catalog['records'][sex]=record
        print(sex,count,'verified and packed',flush=True)
    (out.parent/'catalog/sections.json').write_text(json.dumps(catalog,indent=2,ensure_ascii=False)+'\n')

