"""Verify every distributed axial pixel against DICOM, independently of the JS reader."""
import json, gzip, runpy
from pathlib import Path
import numpy as np

context = runpy.run_path(str(Path(__file__).with_name('build-sections.py')))
directory = context['out']
manifest = json.loads((directory.parent/'catalog/sections.json').read_text())
for sex,record in manifest['records'].items():
    z=0
    for block in record['native']:
        data = gzip.decompress((directory/block['file']).read_bytes())
        slabs = np.frombuffer(data,dtype='<i2').reshape(-1,512,512)
        for array in slabs:
            # Sum in a wider accumulator and compare after restoring the low 16 bits.
            native = np.cumsum(array,axis=1,dtype=np.int32).astype(np.int16)
            if not np.array_equal(native, context['scan'](sex,z)):
                raise ValueError((sex,z))
            z+=1
    if z!=record['count']:raise ValueError('Missing images')
    print(sex,z,z*512*512,'voxels identical to rescaled source',flush=True)
