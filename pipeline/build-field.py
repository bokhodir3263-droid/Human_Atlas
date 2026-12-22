"""Normalize public imaging, annotation and ECG records for the static reader."""
import gzip, json, hashlib, struct, zlib, re, runpy
from pathlib import Path
import nibabel as nib
import numpy as np
import numcodecs

pipeline=Path(__file__).resolve().parent
paths=runpy.run_path(str(pipeline/'fetch-field.py'))
cache=paths['root']
out=pipeline.parent/'data'/'field'
out.mkdir(exist_ok=True)
manifest={'inputs':{},'files':{},'volumes':{},'slides':{},'build':'build-field.py, numpy 2.2.6, nibabel 5.3.2, numcodecs 0.15.1'}
def fingerprint(b):
    return {'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
def read(name):
    b=(cache/name).read_bytes()
    manifest['inputs'][name]=dict(fingerprint(b),url=paths['urls'][name],byteRange=paths['ranges'].get(name))
    return b
def put(name,b,sources,operation):
    (out/name).write_bytes(b)
    manifest['files'][name]=dict(fingerprint(b),file='field/'+name,inputs=sources,operation=operation)
def volume(name,arr,inputs,record):
    # Store X fastest. Keep arrays and masks on the same grid.
    assert arr.dtype==np.uint8
    put(name+'.bin',arr.tobytes(order='F'),inputs,record['method'])
    manifest['volumes'][name]=dict(record,size=list(arr.shape),file=name+'.bin',axes=['x','y','z'])
def mask(name,arr,sources):
    b=arr.astype(np.uint8).tobytes(order='F')
    put(name+'.gz',gzip.compress(b,compresslevel=6,mtime=0),sources,'Binary segmentation on matching grid, X fastest, gzip. Zero is background.')
    return name+'.gz'
def window(arr,lo,hi):
    return np.clip(np.rint((arr-lo)*255/(hi-lo)),0,255).astype('u1')

# ZIP64 central directory records in the last 500000 bytes. Check path and CRC before parsing NIfTI.
index=read('ct-end')
block=read('ct-stream')
masks={}
for match in re.finditer(b'PK\x01\x02',index):
    i=match.start()
    entry=struct.unpack_from('<4s6H3I5H2I',index,i)
    name=index[i+46:i+46+entry[10]]
    if not name.startswith(b's0768/') or not name.endswith(b'.nii.gz'):continue
    j=struct.unpack_from('<Q',index,i+50+len(name))[0]-paths['ranges']['ct-stream'][0]
    assert j>=0 and block[j:j+4]==b'PK\x03\x04' and block[j+30:j+30+len(name)]==name
    j+=30+sum(struct.unpack_from('<HH',block,j+26))
    raw=zlib.decompress(block[j:j+entry[8]],-15)
    assert zlib.crc32(raw)==entry[7] and len(raw)==entry[9]
    im=nib.as_closest_canonical(nib.Nifti1Image.from_bytes(gzip.decompress(raw)))
    if name==b's0768/ct.nii.gz':
        grid=im.affine
        array=im.get_fdata(dtype=np.float32)
    else:
        assert np.allclose(grid,im.affine,atol=.001) and im.shape==array.shape
        binary=np.asanyarray(im.dataobj)>0
        if not binary.any():continue
        label=name.decode().split('/')[-1][:-7]
        points=np.argwhere(binary)
        at=points[len(points)//2]
        masks[label]={'file':mask('ct-'+label.replace('_','-').lower(),binary,['ct-end','ct-stream']),'at':at.tolist(),'count':len(points)}
volume('ct',window(array,-1000,1000),['ct-end','ct-stream'],dict(title='Abdominal CT',source='Jakob Wasserthal · TotalSegmentator v2 · s0768',license='CC BY 4.0',url='https://doi.org/10.5281/zenodo.8367088',method='NIfTI reoriented to closest canonical axes. Stored intensities clipped to [−1000, 1000] and rounded to 8 bits. Voxel sizes in file units, header units unspecified. Source masks are segmentations, not original signal.',affine=grid.tolist(),spacing=np.linalg.norm(grid[:3,:3],axis=0).tolist(),units='file units',masks=masks))
print('CT masks',len(masks),list(masks)[:6])

meta=json.loads(read('mr.json'))
assert meta['License']=='PDDL'
mr=nib.as_closest_canonical(nib.Nifti1Image.from_bytes(gzip.decompress(read('brain.nii.gz'))))
# Restrict to central brain field, omit facial surface and discard all header text.
mr=mr.slicer[28:148,48:188,100:200]
volume('mr',window(mr.get_fdata(),0,435),['brain.nii.gz','mr.json'],dict(title='Brain MRI',source='UCLA LA5c · OpenNeuro ds000030 R1.0.5',license='PDDL',url=paths['urls']['mr.json'],method='T1-weighted MRI. Central excerpt [28:148, 48:188, 100:200] in closest canonical order. Stored intensities clipped to [0, 435] and rounded to 8 bits. No segmentation.',affine=mr.affine.tolist(),spacing=list(map(float,mr.header.get_zooms())),units='mm',masks={}))

def zarr(channel):
    raw=channel=='em'
    keys=['zattrs','zarray0'] if raw else [channel+'.json',channel+'-grid']
    attr,grid=[json.loads(read(key)) for key in keys]
    tr=attr['multiscales'][0]['datasets'][0 if raw else 1]['coordinateTransformations']
    assert tr[0]['scale']==[5.24,4.,4.] and grid['order']=='C' and grid['dtype']=='|u1'
    assert [round(a/b,6) for a,b in zip(tr[1]['translation'],tr[0]['scale'])]==([0,0,0] if raw else [598,225,6466])
    parts=[k for k in paths['urls'] if re.match(channel+r'-\d',k)]
    block=np.array(grid['chunks'])
    offsets=np.array([list(map(int,k.split('-')[1:])) for k in parts])
    base=offsets.min(axis=0)
    data=np.zeros((offsets.max(axis=0)-base+1)*block,dtype=np.uint8)
    for key,point in zip(parts,offsets):
        b=numcodecs.get_codec(grid['compressor']).decode(read(key))
        data[tuple(slice(i,i+l) for i,l in zip((point-base)*block,block))]=np.frombuffer(b,dtype=np.uint8).reshape(block)
    start=np.array([598,417,6530] if raw else [0,192,64])-base*block
    assert min(start)>=0
    a=data[tuple(slice(i,i+n) for i,n in zip(start,[64,192,192]))]
    assert a.shape==(64,192,192)
    if not raw: assert 255 not in a
    return a.T,keys+parts
em,inputs=zarr('em')
masks={}
for ch in ['mito','er']:
    arr,keys=zarr(ch)
    f=mask('em-'+ch,arr>0,keys)
    points=np.argwhere(arr>0)
    # Start near the middle of the crop while ensuring the selected voxel is foreground.
    center=(np.array(arr.shape)-1)/2
    at=points[np.argmin(np.square((points-center)*[4,4,5.24]).sum(axis=1))]
    masks[ch]={'file':f,'at':at.tolist(),'count':len(points)}
print('EM masks',masks)
volume('em',em,inputs,dict(title='HeLa ultrastructure',source='Janelia COSEM · jrc_hela-2 · crop1',license='CC BY 4.0',url='https://registry.opendata.aws/janelia-cosem/',method='Human cell line. FIB-SEM s0, ZYX origin [598,417,6530]. Aligned crop1 s1 organelle masks at [0,192,64], verified with Zarr scales and translations. Nonzero instances merged by class. No resampling. This sample is independent of the tissue slides.',units='nm',spacing=[4,4,5.24],masks=masks))

for key,gene,tissue,ab,slug,record in [
 ('kidney','AQP2','Kidney','HPA046834','ENSG00000167580-AQP2/tissue/kidney','4NEF'),
 ('pancreas','INS','Pancreas','HPA004932','ENSG00000254647-INS/tissue/pancreas','3I40'),
 ('hbb','HBB','Bone marrow','HPA043234','ENSG00000244734-HBB/tissue/bone+marrow','4HHB')]:
    file=key+'.jpg'
    b=read(file)
    assert b.startswith(b'\xff\xd8') and b.endswith(b'\xff\xd9')
    put(file,b,[file],'Original Human Protein Atlas JPEG, unchanged.')
    manifest['slides'][key]=dict(title=tissue,marker=gene,antibody=ab,source='Human Protein Atlas · Uhlén et al.',url='https://www.proteinatlas.org/'+slug,image=paths['urls'][file],license='CC BY 4.0',file=file,related=record)
fig=read('islet.jpg')
assert fig.startswith(b'\xff\xd8') and fig.endswith(b'\xff\xd9')
put('islet.jpg',fig,['islet.jpg'],'Unchanged publication figure 1, including authors’ annotations and scale bars.')
manifest['slides']['islet']=dict(title='Islet granules',marker='EM',source='de Boer et al. · Nat Commun 11, 2475 (2020) · Fig. 1',url='https://doi.org/10.1038/s41467-020-16287-5',image=paths['urls']['islet.jpg'],license='CC BY 4.0',file='islet.jpg',related='3I40')
header=read('ecg.hea').decode().splitlines()
assert header[0]=='00001_lr 12 100 1000'
samples=np.frombuffer(read('ecg.dat'),dtype='<i2').reshape(1000,12)
for j,line in enumerate(header[1:]):
    fields=line.split()
    assert fields[2]=='1000.0(0)/mV' and samples[0,j]==int(fields[5]) and int(samples[:,j].sum())%65536==int(fields[6])%65536
put('ecg.bin',samples.tobytes(),['ecg.dat','ecg.hea'],'Unchanged interleaved little-endian signed 16-bit ECG samples, 1000 counts/mV. All lead checksums verified.')
manifest['ecg']=dict(title='12-lead ECG',file='ecg.bin',hz=100,gain=1000,leads=[l.split()[-1] for l in header[1:]],source='Wagner et al. · PhysioNet PTB-XL v1.0.1 · 00001_lr',license='CC BY 4.0',url='https://doi.org/10.13026/x4td-x982')
(out.parent/'catalog'/'field.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=1)+'\n')
