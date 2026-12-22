# Offline pictograms

The viewer uses selected [Lucide](https://lucide.dev/license) paths from lucide-static 1.94.0 (ISC and MIT) and [Health Icons](https://healthicons.org/) outline paths from healthicons 3.1.0 (CC0). Original licenses accompany the paths. The wrapper sizes them and sets stroke width. These are navigation symbols, never anatomical evidence.

Rebuild from the repository root with Python 3 and npm.

```sh
mkdir -p pipeline/.cache/icons/health
(cd pipeline/.cache/icons && npm pack --ignore-scripts lucide-static@1.94.0 healthicons@3.1.0 && tar xf lucide-static-1.94.0.tgz && tar xf healthicons-3.1.0.tgz -C health)
python3 pipeline/build-icons.py
```
