"""Compile the separate GPL viewer and ship a deterministic Corresponding Source zip."""
import json, re, shutil, subprocess, zipfile
from pathlib import Path
here = Path(__file__).resolve().parent
dest = here.parent/'app/vendor/regional'
source = dest/'source'
if not (source/'node_modules/.bin/vite').exists():
    subprocess.run(['npm','ci','--ignore-scripts','--no-audit','--no-fund'], cwd=source,check=True)
subprocess.run(['npm','run','build'],cwd=source,check=True)
for name in ('index.html','viewer.js','index.css'):
    shutil.copyfile(source/'dist'/name,dest/name)

# Include license text for the production dependency tree, even tree-shaken modules.
packages=json.loads((source/'package-lock.json').read_text())['packages']
notices=['Human Atlas · Regional anatomy\nAdapted 2026-12-19 from Live Anatomy Atlas by Musi.\nGPL-3.0-or-later. No warranty. See source/LICENSE and source/README.md.']
for path,meta in sorted(packages.items()):
    if not path or meta.get('dev'):continue
    mod=source/path
    if not mod.is_dir():continue
    name=path.split('node_modules/')[-1]
    notices.append('\n\n'+name+' '+meta['version']+' · '+meta.get('license','See package license')+'\n')
    found = [p for p in sorted(mod.iterdir()) if p.is_file() and re.match('(?i)(LICEN|COPYING|NOTICE)',p.name)]
    if not found:
        extra={'@react-three/fiber':'fiber','maath':'maath','@mediapipe/tasks-vision':'draco','draco3d':'draco'}
        if name=='stats-gl':
            notice=(source/'LICENSES/fiber.txt').read_text().replace('2020 Paul Henschel','Renaud Rohlinger, stats-gl contributors')
            notices.append(notice)
            continue
        found=[source/'LICENSES'/(extra[name]+'.txt')]
    for license_file in found:
        notices.append(license_file.read_text(errors='replace'))
(dest/'notices.txt').write_text('\n'.join(notices))
with zipfile.ZipFile(dest/'source.zip','w') as archive:
    def add(path,name):
        info=zipfile.ZipInfo(str(name),(2026,12,19,0,0,0))
        info.compress_type=zipfile.ZIP_DEFLATED
        archive.writestr(info,path.read_bytes())
    for item in sorted(source.iterdir()):
        if item.name in ('dist','node_modules') or item.suffix in ('.tsbuildinfo','.log'):continue
        for f in sorted(item.rglob('*')) if item.is_dir() else [item]:
            if f.is_file() and f.name!='.DS_Store':add(f,f.relative_to(source))
    for filename in ('import-regional.py','inspect-regional.py','audit-regional.mjs','build-regional.py'):
        add(here/filename,'reproduction/'+filename)
    add(dest/'notices.txt','notices.txt')

