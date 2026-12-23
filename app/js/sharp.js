// Keeps the picture as sharp while it moves as it is at rest.
// Only a computer that cannot draw about 20 frames a second gets fewer pixels, in two small steps,
// and only while it moves. If fewer pixels do not make it quicker, the full picture comes back for good.
export function keepSharp(renderer, most = 2, least = 1) {
  const full = () => Math.min(most, devicePixelRatio || 1);
  let share = 1,
    last = 0,
    sum = 0,
    count = 0,
    before = 0,
    useless = false;
  const apply = () => {
    const ratio = Math.max(Math.min(least, full()), full() * share);
    if (Math.abs(ratio - renderer.getPixelRatio()) < 0.01) return false;
    renderer.setPixelRatio(ratio);
    return true;
  };
  apply();
  return {
    full,
    // Call before drawing a frame that is part of a movement.
    frame(now = performance.now()) {
      const gap = now - last;
      last = now;
      // A pause between two movements is not a slow frame.
      if (gap > 400 || useless) return;
      sum += gap;
      if (++count < 12) return;
      const mean = sum / count;
      sum = count = 0;
      if (before && mean > before * 0.88) {
        useless = true;
        share = 1;
      } else if (mean > 50 && share > 0.6) {
        before = mean;
        share *= 0.8;
      } else before = 0;
      apply();
    },
    // Call when the movement ends. Returns whether the picture has to be drawn again.
    rest() {
      last = sum = count = 0;
      if (Math.abs(renderer.getPixelRatio() - full()) < 0.01) return false;
      renderer.setPixelRatio(full());
      return true;
    },
    resume: apply,
  };
}
