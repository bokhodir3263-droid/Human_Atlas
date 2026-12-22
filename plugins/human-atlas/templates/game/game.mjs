// Rules of the puzzle. Positions are metres in the model's own frame.
export function createGame(pieces, { snap = 0.03, now = () => performance.now() } = {}) {
  const state = {
    snap,
    started: null,
    ended: null,
    misses: 0,
    pieces: pieces.map((p) => ({ ...p, placed: false, errorMm: null, tries: 0 })),
  };
  const find = (id) => {
    const p = state.pieces.find((x) => x.id === id);
    if (!p) throw Error('Unknown piece ' + id);
    return p;
  };
  return {
    state,
    left: () => state.pieces.filter((p) => !p.placed),
    // offset is how far the piece is from its own place in the body.
    place(id, offset) {
      const p = find(id);
      if (p.placed) return { fits: true, errorMm: p.errorMm };
      state.started ??= now();
      p.tries++;
      const errorMm = Math.hypot(...offset) * 1000,
        fits = errorMm <= snap * 1000;
      if (fits) {
        p.placed = true;
        p.errorMm = errorMm;
        if (state.pieces.every((x) => x.placed)) state.ended = now();
      } else state.misses++;
      return { fits, errorMm };
    },
    result() {
      const done = state.pieces.filter((p) => p.placed);
      return {
        placed: done.length,
        total: state.pieces.length,
        misses: state.misses,
        meanErrorMm: done.length ? done.reduce((n, p) => n + p.errorMm, 0) / done.length : null,
        seconds: state.started === null ? 0 : ((state.ended ?? now()) - state.started) / 1000,
        finished: state.ended !== null,
      };
    },
  };
}
