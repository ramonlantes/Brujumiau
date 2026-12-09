const effects = {
  roll: { seconds: 0.30, frequency: 420, gain: 0.14 },
  water: { seconds: 0.11, frequency: 910, gain: 0.12 }
};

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
      if (!enabled || !effect || context.state !== 'running') return;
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
