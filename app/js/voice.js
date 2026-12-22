import { el } from './ui.js';
import { asset } from './motion-scene.js';

export async function create(ctx) {
  const { stage, m, signal, videoSample, videoEnd } = ctx;
  const surgical = m.id === 'scope-heart',
    airway = m.id === 'airway';
  // A blob lets a simple offline server (including the paired agent) serve
  // the entire recording without relying on HTTP range support.
  const data = await asset(m.asset, signal);
  if (data.byteLength !== m.bytes) throw Error('Truncated recording.');
  const url = URL.createObjectURL(new Blob([data], { type: 'video/mp4' }));
  const video = el('video', {
    playsinline: true,
    preload: 'auto',
    'aria-label': airway
      ? 'Clinical bronchoscopy · right main bronchus'
      : surgical
        ? 'Surgical video of the left atrial appendage'
        : 'Color high-speed laryngeal endoscopy',
  });
  video.muted = true;
  const box = el('div', { class: 'voice-field' });
  const rect = el('div', { class: 'voice-roi' });
  const { x, y, width, height } = m.roi;
  const crop = m.displayRect || { x: 0, y: 0, width: m.width, height: m.height };
  Object.assign(rect.style, {
    left: ((x - crop.x) / crop.width) * 100 + '%',
    top: ((y - crop.y) / crop.height) * 100 + '%',
    width: (width / crop.width) * 100 + '%',
    height: (height / crop.height) * 100 + '%',
  });
  if (m.displayRect) {
    box.style.overflow = 'hidden';
    Object.assign(video.style, {
      position: 'absolute',
      maxWidth: 'none',
      maxHeight: 'none',
      left: (-100 * crop.x) / crop.width + '%',
      top: (-100 * crop.y) / crop.height + '%',
      width: (100 * m.width) / crop.width + '%',
      height: (100 * m.height) / crop.height + '%',
    });
  }
  box.style.aspectRatio = crop.width + '/' + crop.height;
  box.style.width = 'min(100cqw, ' + (100 * crop.width) / crop.height + 'cqh)';
  box.append(video, rect);
  stage.append(box);
  const panel = el('div', { class: 'voice-data' });
  const figureButtons = new Map();
  if (airway) {
    panel.append(
      el('h3', { text: 'Right main bronchus' }),
      el('p', { text: 'Infant with tracheobronchomalacia · Respiratory support' }),
    );
    for (const o of m.observations) {
      const b = el(
        'button',
        { class: 'motion-figure', onclick: () => ctx.seek(o.frame) },
        el('strong', { text: o.label }),
        el('span', { text: '≈ Fig. ' + o.figure + ' · ' + o.seconds.toFixed(2) + ' s' }),
      );
      panel.append(b);
      figureButtons.set(o.frame, b);
    }
    panel.append(
      el('p', { text: 'Closest visual matches to published Figure 3. These are estimated frame locations.' }),
      el('p', { text: m.measurement }),
    );
  } else if (surgical)
    panel.append(
      el('h3', { text: 'Left atrial appendage' }),
      el('p', { text: m.method }),
      el('p', { text: m.timing }),
      el('p', { text: m.measurement }),
    );
  else
    panel.append(
      el('h3', { text: 'Two time scales' }),
      el('p', {}, el('strong', { text: '4,000 fps' }), ' reported capture'),
      el('p', {}, el('strong', { text: '30 fps' }), ' published replay'),
      el('p', {
        text: 'The clock shows estimated time since the first captured frame. Playback speed multiplies the published replay.',
      }),
    );
  const detail = el('span', {
    class: 'motion-frame-note',
    text: airway
      ? 'Bronchoscopy · Clinical case'
      : surgical
        ? 'Surgery · Heart on bypass'
        : 'Camera film · replayed at 30 frames/s',
  });
  stage.append(detail);
  let desired = 0,
    roi = true,
    callback,
    frame = 0,
    waiting;
  signal.addEventListener(
    'abort',
    () => {
      if (callback) video.cancelVideoFrameCallback?.(callback);
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    },
    { once: true },
  );
  function onFrame(t, record) {
    if (signal.aborted) return;
    if (!video.paused && !video.seeking) {
      frame = Math.max(0, Math.min(m.frameCount - 1, Math.round(record.mediaTime * m.fps) - m.firstFrame));
      for (const b of figureButtons.values()) b.setAttribute('aria-pressed', 'false');
      videoSample(frame);
    }
    callback = video.requestVideoFrameCallback(onFrame);
  }
  if (video.requestVideoFrameCallback) callback = video.requestVideoFrameCallback(onFrame);
  else
    video.ontimeupdate = () => {
      if (!video.paused && !video.seeking) {
        frame = Math.max(0, Math.min(m.frameCount - 1, Math.floor(video.currentTime * m.fps) - m.firstFrame));
        videoSample(frame);
      }
    };
  video.onended = () => {
    videoSample(m.frameCount - 1);
    videoEnd();
  };
  function waitFor(event) {
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        video.removeEventListener(event, done);
        video.removeEventListener('error', error);
        signal.removeEventListener('abort', error);
      };
      function done() {
        cleanup();
        resolve();
      }
      function error() {
        cleanup();
        reject(signal.aborted ? signal.reason : Error('H.264 decoding unavailable.'));
      }
      video.addEventListener(event, done);
      video.addEventListener('error', error);
      signal.addEventListener('abort', error, { once: true });
    });
  }
  const loaded = waitFor('loadedmetadata');
  video.src = url;
  await loaded;
  signal.throwIfAborted();
  if (video.videoWidth !== m.width || video.videoHeight !== m.height)
    throw Error('Unexpected recording dimensions');
  function seek(i) {
    const target = (m.firstFrame + i + 0.5) / m.fps;
    desired = i;
    if (Math.abs(video.currentTime - target) < 0.00001 && !video.seeking && video.readyState >= 2) {
      frame = i;
      return;
    }
    if (!waiting) {
      waiting = waitFor('seeked')
        .then(() => {
          frame = desired;
        })
        .finally(() => (waiting = null));
      // An aborted view may have no outstanding agent request awaiting its seek.
      waiting.catch(() => {});
    }
    video.currentTime = target;
  }
  function update(i, layers) {
    for (const [frame, b] of figureButtons) b.setAttribute('aria-pressed', String(i === frame));
    roi = layers.has('roi');
    rect.hidden = !roi;
    if (video.paused) seek(i);
  }
  seek(0);
  await waiting;
  return {
    panel,
    update,
    frames: null,
    play: async (rate) => {
      video.playbackRate = rate;
      await video.play();
    },
    pause: () => video.pause(),
    setRate: (rate) => (video.playbackRate = rate),
    settled: async () => {
      await waiting;
      signal.throwIfAborted();
    },
    keys: { roi: ['marker', 'Luma sample', '32 × 32 source pixels'] },
    note: 'Uncalibrated brightness · independent video',
    limits: [
      m.method,
      m.timing,
      m.measurement,
      m.disclosure
        ? m.encoding
        : 'The box is fixed to the image. It does not track a tissue point. The source movie starts with six seconds of title material. No patient attributes are inferred.',
    ],
    report: () => ({
      opticalVideo: true,
      videoFrame: m.firstFrame + frame,
      sourceFrame: (m.sourceFirstFrame ?? m.firstFrame) + frame,
      surgery: surgical,
      observation: m.observations?.find((o) => o.frame === frame),
      roi: roi ? m.roi : null,
      videoReady: video.readyState >= 2,
      sourceFps: m.fps,
      captureFps: m.captureFps,
    }),
  };
}
