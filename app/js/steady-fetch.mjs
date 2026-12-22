// One dropped connection used to leave a page empty, so ask twice more before giving up.
// Answers from the server, including 404, are returned as they are.
export async function steadyFetch(url, options) {
  for (const wait of [300, 1200]) {
    try {
      return await fetch(url, options);
    } catch (e) {
      if (options?.signal?.aborted) throw e;
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  return fetch(url, options);
}

// Browsers remember a failed script for the life of the page, so only a reload can ask for it again.
// It happens once in twenty seconds at most. index.html does the same for the first scripts.
export function reloadOnce(error) {
  if (!/import|module script/i.test(error?.message || '')) return false;
  const last = Number(sessionStorage.getItem('atlas.reload'));
  if (Date.now() - last < 20000) return false;
  sessionStorage.setItem('atlas.reload', String(Date.now()));
  location.reload();
  return true;
}
