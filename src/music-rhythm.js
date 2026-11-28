// Estimates a pulse grid from audio onsets. A weak/ambiguous pulse is rejected:
// it is better to use an ordinary fade than to pretend we found a beat.
export function estimatePulse(samples, sampleRate, offset = 0) {
  if (!samples || samples.length < sampleRate * 8) return null;
  const hop = Math.max(1, Math.round(sampleRate / 100));
  const envelope = new Float32Array(Math.floor(samples.length / hop));
  for (let i = 0; i < envelope.length; i++) {
    let sum = 0;
    for (let j = 0; j < hop; j++) { const x = samples[i * hop + j]; sum += x * x; }
    envelope[i] = Math.sqrt(sum / hop);
  }
  const onset = new Float32Array(envelope.length);
  let energy = 0;
  for (let i = 1; i < onset.length; i++) { onset[i] = Math.max(0, envelope[i] - envelope[i-1]); energy += onset[i] * onset[i]; }
  if (energy < 1e-6) return null;
  const hz = sampleRate / hop;
  let best = 0, bestScore = 0;
  // Normalized autocorrelation, favoring the musically useful 80–160 BPM range.
  for (let lag = Math.round(hz * 60 / 160); lag <= Math.round(hz * 60 / 80); lag++) {
    let cross = 0, a = 0, b = 0;
    for (let i = lag; i < onset.length; i++) { cross += onset[i] * onset[i-lag]; a += onset[i] ** 2; b += onset[i-lag] ** 2; }
    const score = cross / Math.sqrt(a * b || 1);
    if (score > bestScore) { bestScore = score; best = lag; }
  }
  if (!best || bestScore < .25) return null;
  const bins = new Float32Array(best);
  for (let i = 0; i < onset.length; i++) bins[i % best] += onset[i];
  let peak = 0; for (let i = 1; i < bins.length; i++) if (bins[i] > bins[peak]) peak = i;
  return { bpm: 60 * hz / best, period: best / hz, phase: offset + peak / hz, confidence: bestScore };
}

// The plan is deliberately conservative: never force large speed changes or
// skip an intro, and keep regular crossfade when there is no reliable grid.
export function rhythmPlan(outgoing, incoming) {
  if (!outgoing || !incoming || !(outgoing.bpm > 0) || !(incoming.bpm > 0) || !(outgoing.period > 0) || !Number.isFinite(outgoing.phase) || !Number.isFinite(incoming.phase) || incoming.phase < 0 || incoming.phase > .65) return null;
  let target = incoming.bpm;
  while (target < outgoing.bpm * .75) target *= 2;
  while (target > outgoing.bpm * 1.5) target /= 2;
  const rateFactor = outgoing.bpm / target;
  if (!Number.isFinite(rateFactor) || Math.abs(rateFactor - 1) > .06) return null;
  return { period: outgoing.period, phase: outgoing.phase, incomingBeat: incoming.phase, rateFactor };
}

export function rhythmDelay(plan, position, rate) {
  if (!plan || !Number.isFinite(position) || !(rate > 0)) return 0;
  const lead = plan.incomingBeat / (rate * plan.rateFactor);
  const grid = plan.phase + Math.ceil((position + lead * rate - plan.phase) / plan.period) * plan.period;
  return Math.max(0, Math.min(1, (grid - position) / rate - lead));
}
