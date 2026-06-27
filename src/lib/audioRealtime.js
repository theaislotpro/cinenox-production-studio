import { normalizeAudioEffectName } from './audioEffects.js';

const mediaSourceCache = new WeakMap();
const impulseCache = new Map();

function clamp(value, min, max, fallback = min) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, numeric));
}

function dbToGain(db) {
  return 10 ** ((Number(db) || 0) / 20);
}

function gainToDb(gain) {
  const safe = Math.max(0.000001, Number(gain) || 0);
  return 20 * Math.log10(safe);
}

function createStagePassthrough(context) {
  const input = context.createGain();
  const output = context.createGain();
  input.connect(output);
  return { input, output, cleanup: () => {} };
}

function createMediaSource(context, element) {
  if (!mediaSourceCache.has(element)) {
    mediaSourceCache.set(element, context.createMediaElementSource(element));
  }
  return mediaSourceCache.get(element);
}

function createImpulseResponse(context, seconds = 2.6, tone = 9200) {
  const lengthSeconds = clamp(seconds, 0.2, 8, 2.6);
  const cutoff = clamp(tone, 500, 18000, 9200);
  const key = `${context.sampleRate}:${lengthSeconds}:${cutoff}`;
  if (impulseCache.has(key)) return impulseCache.get(key);
  const frameCount = Math.max(1, Math.floor(context.sampleRate * lengthSeconds));
  const impulse = context.createBuffer(2, frameCount, context.sampleRate);
  for (let channel = 0; channel < impulse.numberOfChannels; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let index = 0; index < frameCount; index += 1) {
      const decay = Math.pow(1 - (index / frameCount), 2.4);
      const filtered = Math.sin((index / context.sampleRate) * Math.PI * Math.min(cutoff / 1000, 12));
      data[index] = ((Math.random() * 2) - 1) * decay * (0.4 + (Math.abs(filtered) * 0.6));
    }
  }
  impulseCache.set(key, impulse);
  return impulse;
}

function createAdaptiveGainStage(context, evaluator, intervalMs = 32) {
  const input = context.createGain();
  const analyser = context.createAnalyser();
  const output = context.createGain();
  analyser.fftSize = 1024;
  const data = new Float32Array(analyser.fftSize);
  let currentGain = 1;
  input.connect(analyser);
  analyser.connect(output);
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (let index = 0; index < data.length; index += 1) sum += data[index] * data[index];
    const rms = Math.sqrt(sum / data.length);
    currentGain = evaluator(rms, currentGain);
    output.gain.setTargetAtTime(currentGain, context.currentTime, 0.02);
  }, intervalMs);
  return {
    input,
    output,
    cleanup: () => window.clearInterval(timer),
  };
}

function createEqStage(context, params = {}) {
  const input = context.createGain();
  const highPass = context.createBiquadFilter();
  const lowShelf = context.createBiquadFilter();
  const midPeak = context.createBiquadFilter();
  const highShelf = context.createBiquadFilter();
  const lowPass = context.createBiquadFilter();
  highPass.type = 'highpass';
  highPass.frequency.value = clamp(params.highPass, 20, 240, 40);
  lowShelf.type = 'lowshelf';
  lowShelf.frequency.value = 140;
  lowShelf.gain.value = clamp(params.lowGain, -18, 18, 0);
  midPeak.type = 'peaking';
  midPeak.frequency.value = 1800;
  midPeak.Q.value = 0.9;
  midPeak.gain.value = clamp(params.midGain, -18, 18, 0);
  highShelf.type = 'highshelf';
  highShelf.frequency.value = 6800;
  highShelf.gain.value = clamp(params.highGain, -18, 18, 0);
  lowPass.type = 'lowpass';
  lowPass.frequency.value = clamp(params.lowPass, 4000, 22000, 18000);
  input.connect(highPass);
  highPass.connect(lowShelf);
  lowShelf.connect(midPeak);
  midPeak.connect(highShelf);
  highShelf.connect(lowPass);
  return { input, output: lowPass, cleanup: () => {} };
}

function createCompressorStage(context, params = {}) {
  const input = context.createGain();
  const compressor = context.createDynamicsCompressor();
  const makeup = context.createGain();
  compressor.threshold.value = clamp(params.threshold, -60, 0, -18);
  compressor.knee.value = 12;
  compressor.ratio.value = clamp(params.ratio, 1, 20, 3);
  compressor.attack.value = clamp(params.attack, 0.001, 0.2, 0.01);
  compressor.release.value = clamp(params.release, 0.02, 1.2, 0.18);
  makeup.gain.value = dbToGain(clamp(params.makeupGain, -6, 18, 0));
  input.connect(compressor);
  compressor.connect(makeup);
  return { input, output: makeup, cleanup: () => {} };
}

function createLimiterStage(context, params = {}) {
  return createCompressorStage(context, {
    threshold: clamp(params.ceiling, -6, 0, -1),
    ratio: 20,
    attack: 0.003,
    release: clamp(params.release, 0.01, 0.5, 0.08),
    makeupGain: 0,
  });
}

function createGateStage(context, params = {}) {
  const threshold = clamp(params.threshold, -80, -6, -42);
  const floorGain = dbToGain(clamp(params.floor, -60, 0, -24));
  const attack = clamp(params.attack, 0.001, 0.1, 0.01);
  const release = clamp(params.release, 0.01, 1.5, 0.18);
  return createAdaptiveGainStage(context, (rms, currentGain) => {
    const rmsDb = gainToDb(rms);
    const target = rmsDb >= threshold ? 1 : floorGain;
    const smoothing = target > currentGain ? attack : release;
    return currentGain + ((target - currentGain) * Math.min(1, 0.032 / Math.max(0.001, smoothing)));
  });
}

function createExpanderStage(context, params = {}) {
  const threshold = clamp(params.threshold, -80, -6, -38);
  const ratio = clamp(params.ratio, 1, 8, 1.8);
  const attack = clamp(params.attack, 0.001, 0.15, 0.02);
  const release = clamp(params.release, 0.01, 1.5, 0.24);
  return createAdaptiveGainStage(context, (rms, currentGain) => {
    const rmsDb = gainToDb(rms);
    let target = 1;
    if (rmsDb < threshold) {
      const attenuationDb = Math.abs(threshold - rmsDb) * ((ratio - 1) / ratio);
      target = dbToGain(-attenuationDb);
    }
    const smoothing = target > currentGain ? attack : release;
    return currentGain + ((target - currentGain) * Math.min(1, 0.032 / Math.max(0.001, smoothing)));
  });
}

function createReverbStage(context, params = {}) {
  const input = context.createGain();
  const dry = context.createGain();
  const wet = context.createGain();
  const preDelay = context.createDelay(0.3);
  const convolver = context.createConvolver();
  const tone = context.createBiquadFilter();
  const output = context.createGain();
  const mix = clamp(params.mix, 0, 1, 0.24);
  dry.gain.value = 1 - mix;
  wet.gain.value = mix;
  preDelay.delayTime.value = clamp(params.preDelay, 0, 0.2, 0.02);
  convolver.buffer = createImpulseResponse(context, params.decay, params.tone);
  tone.type = 'lowpass';
  tone.frequency.value = clamp(params.tone, 1200, 18000, 9200);
  input.connect(dry);
  dry.connect(output);
  input.connect(preDelay);
  preDelay.connect(convolver);
  convolver.connect(tone);
  tone.connect(wet);
  wet.connect(output);
  return { input, output, cleanup: () => {} };
}

function createDelayStage(context, params = {}, isEcho = false) {
  const input = context.createGain();
  const dry = context.createGain();
  const wet = context.createGain();
  const delayLeft = context.createDelay(2);
  const delayRight = context.createDelay(2);
  const feedback = context.createGain();
  const filter = context.createBiquadFilter();
  const splitter = context.createChannelSplitter(2);
  const merger = context.createChannelMerger(2);
  const output = context.createGain();
  const time = clamp(params.time, 0.01, 1.4, isEcho ? 0.28 : 0.18);
  const spread = clamp(params.spread, 0, 0.5, 0.18);
  const mix = clamp(params.mix, 0, 1, isEcho ? 0.24 : 0.18);
  dry.gain.value = 1 - mix;
  wet.gain.value = mix;
  delayLeft.delayTime.value = time;
  delayRight.delayTime.value = time + (isEcho ? spread : 0);
  feedback.gain.value = clamp(params.feedback, 0, 0.98, isEcho ? 0.48 : 0.32);
  filter.type = 'lowpass';
  filter.frequency.value = clamp(params.tone, 800, 18000, 6400);

  input.connect(dry);
  dry.connect(output);
  input.connect(splitter);
  splitter.connect(delayLeft, 0);
  splitter.connect(delayRight, 1);
  delayLeft.connect(filter);
  filter.connect(feedback);
  feedback.connect(delayLeft);
  feedback.connect(delayRight);
  delayLeft.connect(merger, 0, 0);
  delayRight.connect(merger, 0, 1);
  merger.connect(wet);
  wet.connect(output);
  return { input, output, cleanup: () => {} };
}

function createPitchShiftStage(context, params = {}) {
  const input = context.createGain();
  const dry = context.createGain();
  const wet = context.createGain();
  const chorus = context.createDelay(0.08);
  const mod = context.createOscillator();
  const modDepth = context.createGain();
  const feedback = context.createGain();
  const output = context.createGain();
  const semitones = clamp(params.semitones, -12, 12, 0);
  const mix = clamp(params.mix, 0, 1, 0.5);
  const rate = 0.2 + (Math.abs(semitones) * 0.18);
  const depth = 0.002 + (Math.abs(semitones) * 0.00045);

  dry.gain.value = 1 - mix;
  wet.gain.value = mix;
  chorus.delayTime.value = 0.012;
  mod.frequency.value = rate;
  modDepth.gain.value = semitones >= 0 ? depth : -depth;
  feedback.gain.value = 0.15 + (Math.abs(semitones) * 0.01);

  input.connect(dry);
  dry.connect(output);
  input.connect(chorus);
  chorus.connect(feedback);
  feedback.connect(chorus);
  chorus.connect(wet);
  wet.connect(output);
  mod.connect(modDepth);
  modDepth.connect(chorus.delayTime);
  mod.start();

  return {
    input,
    output,
    cleanup: () => {
      try { mod.stop(); } catch {}
    },
  };
}

function createNoiseReductionStage(context, params = {}) {
  const input = context.createGain();
  const highPass = context.createBiquadFilter();
  const lowPass = context.createBiquadFilter();
  const gate = createAdaptiveGainStage(context, (rms, currentGain) => {
    const threshold = clamp(params.threshold, -80, -12, -48);
    const reduction = clamp(params.reduction, 0, 1, 0.55);
    const rmsDb = gainToDb(rms);
    const target = rmsDb < threshold ? 1 - reduction : 1;
    return currentGain + ((target - currentGain) * 0.18);
  });
  highPass.type = 'highpass';
  highPass.frequency.value = 70;
  lowPass.type = 'lowpass';
  lowPass.frequency.value = clamp(params.tone, 3000, 18000, 12000);
  input.connect(highPass);
  highPass.connect(lowPass);
  lowPass.connect(gate.input);
  return { input, output: gate.output, cleanup: gate.cleanup };
}

function createVoiceEnhanceStage(context, params = {}) {
  const input = context.createGain();
  const highPass = context.createBiquadFilter();
  const body = context.createBiquadFilter();
  const presence = context.createBiquadFilter();
  const deEss = context.createBiquadFilter();
  const compressor = context.createDynamicsCompressor();
  highPass.type = 'highpass';
  highPass.frequency.value = 85;
  body.type = 'peaking';
  body.frequency.value = 220;
  body.Q.value = 0.8;
  body.gain.value = clamp(params.body, -6, 12, 2);
  presence.type = 'peaking';
  presence.frequency.value = 3200;
  presence.Q.value = 1.1;
  presence.gain.value = clamp(params.presence, -6, 12, 4);
  deEss.type = 'highshelf';
  deEss.frequency.value = 6500;
  deEss.gain.value = -clamp(params.deEss, 0, 1, 0.35) * 8;
  compressor.threshold.value = -20;
  compressor.knee.value = 12;
  compressor.ratio.value = 2.6;
  compressor.attack.value = 0.01;
  compressor.release.value = 0.12;
  input.connect(highPass);
  highPass.connect(body);
  body.connect(presence);
  presence.connect(deEss);
  deEss.connect(compressor);
  return { input, output: compressor, cleanup: () => {} };
}

function createStereoWidthStage(context, params = {}) {
  const input = context.createGain();
  const splitter = context.createChannelSplitter(2);
  const merger = context.createChannelMerger(2);
  const width = clamp(params.width, 0, 2, 1.2);
  const leftToLeft = context.createGain();
  const rightToLeft = context.createGain();
  const leftToRight = context.createGain();
  const rightToRight = context.createGain();
  leftToLeft.gain.value = 0.5 * (1 + width);
  rightToLeft.gain.value = 0.5 * (1 - width);
  leftToRight.gain.value = 0.5 * (1 - width);
  rightToRight.gain.value = 0.5 * (1 + width);
  input.connect(splitter);
  splitter.connect(leftToLeft, 0);
  splitter.connect(leftToRight, 0);
  splitter.connect(rightToLeft, 1);
  splitter.connect(rightToRight, 1);
  leftToLeft.connect(merger, 0, 0);
  rightToLeft.connect(merger, 0, 0);
  leftToRight.connect(merger, 0, 1);
  rightToRight.connect(merger, 0, 1);
  return { input, output: merger, cleanup: () => {} };
}

function createDuckingStage(context, params = {}) {
  const threshold = clamp(params.threshold, -60, 0, -24);
  const amount = clamp(params.amount, 0, 1, 0.4);
  const release = clamp(params.release, 0.01, 1.5, 0.26);
  return createAdaptiveGainStage(context, (rms, currentGain) => {
    const rmsDb = gainToDb(rms);
    const target = rmsDb > threshold ? Math.max(0.1, 1 - amount) : 1;
    return currentGain + ((target - currentGain) * Math.min(1, 0.032 / release));
  });
}

function createNormalizeStage(context, params = {}) {
  const targetDb = clamp(params.target, -24, -6, -14);
  const speed = clamp(params.speed, 0.01, 0.3, 0.08);
  return createAdaptiveGainStage(context, (rms, currentGain) => {
    const currentDb = gainToDb(rms);
    const targetGain = clamp(dbToGain(targetDb - currentDb), 0.35, 4, 1);
    return currentGain + ((targetGain - currentGain) * speed);
  });
}

function buildEffectStage(context, effect = {}) {
  const name = normalizeAudioEffectName(effect.name);
  const params = effect.params || {};
  if (name === 'EQ') return createEqStage(context, params);
  if (name === 'Compressor') return createCompressorStage(context, params);
  if (name === 'Limiter') return createLimiterStage(context, params);
  if (name === 'Gate') return createGateStage(context, params);
  if (name === 'Expander') return createExpanderStage(context, params);
  if (name === 'Reverb') return createReverbStage(context, params);
  if (name === 'Delay') return createDelayStage(context, params, false);
  if (name === 'Echo') return createDelayStage(context, params, true);
  if (name === 'Pitch Shift') return createPitchShiftStage(context, params);
  if (name === 'Noise Reduction') return createNoiseReductionStage(context, params);
  if (name === 'Voice Enhance') return createVoiceEnhanceStage(context, params);
  if (name === 'Stereo Width') return createStereoWidthStage(context, params);
  if (name === 'Audio Ducking') return createDuckingStage(context, params);
  if (name === 'Loudness Normalize') return createNormalizeStage(context, params);
  return createStagePassthrough(context);
}

export function createRealtimeAudioGraph({ context, element, effects = [], outputGain = 1 }) {
  const source = createMediaSource(context, element);
  const finalGain = context.createGain();
  finalGain.gain.value = clamp(outputGain, 0, 2, 1);
  const cleanupFns = [];
  const nodes = [finalGain];
  let currentNode = source;

  (effects || [])
    .filter((effect) => effect && effect.enabled !== false)
    .forEach((effect) => {
      const stage = buildEffectStage(context, effect);
      currentNode.connect(stage.input);
      currentNode = stage.output;
      nodes.push(stage.input, stage.output);
      cleanupFns.push(stage.cleanup || (() => {}));
    });

  currentNode.connect(finalGain);
  finalGain.connect(context.destination);

  return {
    finalGain,
    cleanup() {
      try { source.disconnect(); } catch {}
      nodes.forEach((node) => {
        try { node.disconnect(); } catch {}
      });
      cleanupFns.forEach((fn) => {
        try { fn(); } catch {}
      });
    },
  };
}
