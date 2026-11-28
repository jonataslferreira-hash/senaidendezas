import { estimatePulse } from './music-rhythm.js';
self.onmessage = ({data}) => {
  try {
    const start = estimatePulse(data.start, data.sampleRate, 0);
    const end = estimatePulse(data.end, data.sampleRate, data.endOffset);
    self.postMessage({start, end});
  } catch { self.postMessage(null); }
};
