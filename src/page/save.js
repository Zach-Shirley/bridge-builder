const KEY = 'bridge-builder:v1', fresh = () => ({ v: 1, done: {}, plans: {}, tests: {}, sound: 0.6, mute: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, seen: {}, last: null, free: { gap: 24, deep: 12, rise: 0, pier: false, storm: false, sky: 'gold', ride: 'mixed' } });
export const save = (() => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && typeof d === 'object') return { ...fresh(), ...d, free: { ...fresh().free, ...d.free } }; } catch {} return fresh(); })();
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
export const wipe = () => { const k = { sound: save.sound, mute: save.mute, calm: save.calm }; for (const q in save) delete save[q]; Object.assign(save, fresh(), k); store(); };
