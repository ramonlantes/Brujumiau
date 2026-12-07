const key = 'brujumiau-habitacion-v1';

export function loadRoom(storage, reducedMotion) {
  try {
    const saved = JSON.parse(storage()?.getItem(key));
    return {
      paused: typeof saved?.paused === 'boolean' ? saved.paused : reducedMotion,
      toyX: Number.isFinite(saved?.toyX) ? saved.toyX : null
    };
  } catch {
    return { paused: reducedMotion, toyX: null };
  }
}

export function saveRoom(storage, paused, toyX) {
  try {
    storage()?.setItem(key, JSON.stringify({ paused, toyX }));
  } catch {
    // The room remains usable when private or local-file storage is blocked.
  }
}
