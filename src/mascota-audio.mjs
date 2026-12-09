const effects = {
  roll: { seconds: 0.30, frequency: 420, gain: 0.14 },
  water: { seconds: 0.11, frequency: 910, gain: 0.12 }
};

// A short original melody. Each note glides and changes timbre like a meow.
const tune = [[0, 392], [0.40, 440], [0.82, 523.25], [1.40, 493.88], [1.85, 440], [2.28, 392]];

export function makeSong(context) {
  const length = Math.ceil(2.85 * context.sampleRate);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (const [start, pitch] of tune) {
    const first = Math.round(start * context.sampleRate);
    const count = Math.round(0.35 * context.sampleRate);
    let angle = 0;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      angle += 2 * Math.PI * pitch * (0.89 + 0.23 * Math.sin(Math.PI * t)) / context.sampleRate;
      const envelope = Math.sin(Math.PI * t) ** 2;
      samples[first + i] = 0.09 * envelope * (Math.sin(angle) +
        (0.35 - 0.23 * t) * Math.sin(2 * angle) + 0.11 * Math.sin(3 * angle));
    }
  }
  return buffer;
}

export function roomAudio(AudioContext) {
  let context;
  let output;
  let enabled = false;

  function setAudible(audible) {
    if (output) output.gain.setTargetAtTime(enabled && audible ? 1 : 0, context.currentTime, 0.015);
  }

  return {
    get enabled() { return enabled; },
    async toggle(audible) {
      if (enabled) {
        enabled = false;
        setAudible(false);
        return;
      }
      if (!context) {
        context = new AudioContext();
        output = context.createGain();
        output.gain.value = 0;
        output.connect(context.destination);
      }
      await context.resume();
      enabled = context.state === 'running';
      setAudible(audible());
    },
    setAudible,
    play(cue) {
      const effect = effects[cue];
      if (!enabled || context.state !== 'running') return;
      if (cue === 'song') {
        const source = context.createBufferSource();
        source.buffer = makeSong(context);
        source.connect(output);
        source.onended = () => source.disconnect();
        source.start();
        return;
      }
      if (!effect) return;
      const length = Math.ceil(effect.seconds * context.sampleRate);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        const envelope = Math.min(1, i / (length * 0.13)) * (1 - i / length) ** 2;
        samples[i] = (Math.random() * 2 - 1) * envelope * effect.gain;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = cue === 'water' ? 'bandpass' : 'lowpass';
      filter.frequency.value = effect.frequency;
      source.connect(filter).connect(output);
      source.onended = () => {
        source.disconnect();
        filter.disconnect();
      };
      source.start();
    }
  };
}
