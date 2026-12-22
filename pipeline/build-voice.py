"""Mirror OpenHSV Supplementary Movie 1 and measure a fixed square of decoded luma.

Requires Python 3, curl, ffmpeg and ffprobe. No decoding library or network
access is needed at viewing time beyond normal browser MP4 support.
"""
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NAME = '41598_2021_93149_MOESM2_ESM.mp4'
URL = 'https://pmc-oa-opendata.s3.amazonaws.com/PMC8253769.1/' + NAME
SHA = 'c8e7690a154b9554af43bd42d65e57b95b5aa66f010e3a37be14b7a7fa225629'
MD5 = '6d06967d1f09a39aaf9bb90bd5e6efe3'
FIRST, COUNT, FPS, CAPTURE = 180, 1000, 30, 4000
WIDTH, HEIGHT = 736, 736
ROI = dict(x=252, y=424, width=32, height=32)


def original():
    # A preexisting local copy is acceptable only if its bytes match the pin.
    cache = ROOT / 'pipeline/.cache/voice'
    cache.mkdir(parents=True, exist_ok=True)
    path = cache / NAME
    if not path.exists():
        raw = subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-filesize', '1000000', URL])
    else:
        raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SHA or hashlib.md5(raw).hexdigest() != MD5:
        raise ValueError('OpenHSV supplement checksum mismatch')
    if not path.exists():
        path.write_bytes(raw)
    return path, raw


def probe(path):
    fields = 'stream=codec_name,codec_type,pix_fmt,width,height,time_base,start_pts,r_frame_rate,nb_frames:frame=pts'
    movie = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries', fields, '-of', 'json', path]))
    stream, = movie['streams']
    assert stream['codec_type'] == 'video' and stream['codec_name'] == 'h264'
    assert stream['pix_fmt'] == 'yuv420p' and (stream['width'], stream['height']) == (WIDTH, HEIGHT)
    assert stream['r_frame_rate'] == f'{FPS}/1' and stream['start_pts'] == 0
    assert stream['time_base'] == '1/15360' and int(stream['nb_frames']) == FIRST + COUNT
    assert [f['pts'] for f in movie['frames']] == [i * 512 for i in range(FIRST + COUNT)]


def measure(path):
    # Preserve the native 8-bit Y' codes. A gray conversion can expand video
    # range, so read the Y plane of the decoded 4:2:0 stream directly.
    command = ['ffmpeg', '-v', 'error', '-xerror', '-i', path, '-map', '0:v:0',
               '-pix_fmt', 'yuv420p', '-f', 'rawvideo', 'pipe:1']
    plane = WIDTH * HEIGHT
    size = plane * 3 // 2
    left = ROI['y'] * WIDTH + ROI['x']
    area = ROI['width'] * ROI['height']
    rows = range(left, left + WIDTH * ROI['height'], WIDTH)
    means, adjacent, titles, seen, unique_y = [], [], [], set(), set()
    with subprocess.Popen(command, stdout=subprocess.PIPE) as decoder:
        try:
            for i in range(FIRST + COUNT):
                frame = decoder.stdout.read(size)
                if len(frame) != size:
                    raise ValueError(f'Truncated video at frame {i}')
                y = frame[:plane]
                if i < FIRST:
                    if y.count(16) != plane:
                        titles.append(i)
                    continue
                seen.add(hashlib.sha256(frame).digest())
                unique_y.add(hashlib.sha256(y).digest())
                total = sum(sum(y[row:row + ROI['width']]) for row in rows)
                means.append(total / area)
                # A same-size patch to the right checks for a global exposure
                # change. This local comparison is specific to this clip.
                comparison = sum(sum(y[row + 56:row + 56 + ROI['width']]) for row in rows)
                adjacent.append(comparison / area)
            assert not decoder.stdout.read(1) and decoder.wait() == 0
        finally:
            if decoder.poll() is None:
                decoder.kill()
    assert titles == list(range(16, 165))
    assert len(seen) == len(unique_y) == len(means) == COUNT
    # A regression check on this clip, not an interpretation of the signal.
    for i in range(0, COUNT, 50):
        block = means[i:i + 50]
        assert max(block) - min(block) > 30
    assert max(adjacent) - min(adjacent) < 3
    return means


def build():
    if not __debug__:
        raise RuntimeError('Enable Python assertions for timing and frame verification.')
    registry = json.loads((ROOT / 'research/sources.json').read_text())['sources']
    source, = [r for r in registry if r['id'] == 'openhsv']
    assert source['license_verified'] and source['license'] == 'CC BY 4.0'
    assert source['url'] == 'https://doi.org/10.1038/s41598-021-93149-0'
    path, raw = original()
    probe(path)
    luma = measure(path)
    catalog = dict(
        id='voice', title='Vocal folds', source=source['id'], record=source['url'],
        version=source['version'], license=source['license'],
        credit='Kist, Dürr, Schützenberger & Döllinger · OpenHSV · Supplementary Movie 1 (2021)',
        upstream=URL, upstreamMd5=MD5, asset='voice/' + NAME, bytes=len(raw), sha256=SHA,
        codec='H.264', pixelFormat='yuv420p', audio=False,
        width=WIDTH, height=HEIGHT, fps=FPS, captureFps=CAPTURE,
        totalFrames=FIRST + COUNT, firstFrame=FIRST, lastFrame=FIRST + COUNT - 1,
        frameCount=COUNT, titleFirstFrame=16, titleLastFrame=164,
        startSeconds=FIRST / FPS, endSecondsExclusive=(FIRST + COUNT) / FPS,
        estimatedDurationMs=1000 * COUNT / CAPTURE,
        method='Human vocal folds filmed through an endoscope. The original color movie is unchanged. The atlas skips its six-second introduction. This optical view has no 3D registration.',
        timing='The study reports 4,000 camera frames/s. The supplement plays 1,000 consecutive images at 30 frames/s. Capture times are estimates from the reported camera setting.',
        measurement='Mean luma in a fixed 32 × 32 pixel square. Brightness varies with motion, reflections and compression. This trace does not measure opening area, pitch or vocal health.',
        roi=ROI, luma=luma,
    )
    output = ROOT / 'data' / catalog['asset']
    output.parent.mkdir(exist_ok=True)
    output.write_bytes(raw)
    (ROOT / 'data/catalog/voice.json').write_text(json.dumps(catalog, indent=1, ensure_ascii=False) + '\n')
    print(f'{COUNT} distinct images in frames {FIRST}–{FIRST+COUNT-1}. Mean luma {min(luma):.2f}–{max(luma):.2f}.')


if __name__ == '__main__':
    build()
