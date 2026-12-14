// Deep Relay sound: tiny WebAudio beeps and layered pitch-sequence
// cues (select / kill / warn / win / lose told apart by ear). A
// blocked AudioContext stays silent and never throws into gameplay.

let AC = null;
export function beep(f, d = 0.08, type = 'sine', g = 0.05) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), gn = AC.createGain();
    o.type = type; o.frequency.value = f;
    gn.gain.setValueAtTime(g, AC.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d);
    o.connect(gn).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch (e) { /* silent */ }
}
// Layered cues: short pitch sequences so select / kill / warn / win / lose
// are told apart by ear. All reuse beep(); a blocked AudioContext (no user
// gesture yet) simply stays silent and never throws into gameplay.
export function cue(name) {
  const seq = {
    start: [[440, 0], [660, 90], [880, 180]],
    kill: [[880, 0], [1318, 70]],
    diverDown: [[392, 0], [311, 130], [233, 260]],
    warn: [[220, 0], [220, 140]],
    mapclear: [[659, 0], [784, 110], [1046, 220]],
    victory: [[523, 0], [659, 120], [784, 240], [1046, 360], [1318, 520]],
    defeat: [[330, 0], [262, 180], [196, 380]],
  }[name] || [];
  for (const [f, ms] of seq)
    setTimeout(() => beep(f, name === 'victory' || name === 'defeat' ? 0.34 : 0.14,
      name === 'warn' ? 'square' : 'triangle', 0.05), ms);
}
