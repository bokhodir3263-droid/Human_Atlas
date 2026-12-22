"""Fetch pinned open sources for the local scientific views. No user data is uploaded."""
from pathlib import Path
from itertools import product
from concurrent.futures import ThreadPoolExecutor
import subprocess

root = Path(__file__).parent / '.cache' / 'field'
root.mkdir(parents=True, exist_ok=True)
cosem = 'https://janelia-cosem-datasets.s3.amazonaws.com/jrc_hela-2/jrc_hela-2.zarr/recon-1/'
ct = 'https://zenodo.org/records/8367088/files/Totalsegmentator_dataset_v2.zip'
mr = 'https://openneuro.s3.amazonaws.com/ds000030/ds000030_R1.0.5/uncompressed/'
ecg = 'https://physionet.org/files/ptb-xl/1.0.1/records100/00000/00001_lr.'
images = {'kidney':'46834/147521_A_8_5', 'pancreas':'4932/115849_A_3_3', 'hbb':'43234/116324_B_5_4'}
urls = {k+'.jpg':'https://images.proteinatlas.org/'+v+'.jpg' for k,v in images.items()}
urls['islet.jpg']='https://pmc-oa-opendata.s3.amazonaws.com/PMC7235089.1/41467_2020_16287_Fig1_HTML.jpg'
urls.update({'ct-end':ct,'ct-stream':ct,'mr.json':mr+'dataset_description.json','brain.nii.gz':mr+'sub-10159/anat/sub-10159_T1w.nii.gz',
             'ecg.dat':ecg+'dat','ecg.hea':ecg+'hea'})
ranges = {'ct-end':(23586475073,23586975072),'ct-stream':(23090713139,23103693849)}
for channel in ['em','mito','er']:
    raw = channel=='em'
    folder = cosem+('em/fibsem-uint8/' if raw else 'labels/groundtruth/crop1/'+channel+'/')
    scale = folder+('s0/' if raw else 's1/')
    urls['zattrs' if raw else channel+'.json']=folder+'.zattrs'
    urls['zarray0' if raw else channel+'-grid']=scale+'.zarray'
    chunks = product([4,5],[3,4],[51,52]) if raw else product([0],[3,4,5],[1,2,3])
    for coords in chunks:
        urls[channel+'-'+'-'.join(map(str,coords))]=scale+'/'.join(map(str,coords))

def acquire(name):
    dest=root/name
    if dest.exists():return
    partial=root/(name+'.partial')
    region=[]
    if name in ranges:
        a,b=ranges[name]
        region=['--range',f'{a}-{b}','--max-filesize',str(b-a+1)]
    subprocess.run(['curl','-fsSL','--retry','2','--max-time','180',*region,urls[name],'-o',str(partial)],check=True)
    partial.replace(dest)

if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=5) as pool:
        list(pool.map(acquire,urls))
    print(len(urls),'research inputs ready')
