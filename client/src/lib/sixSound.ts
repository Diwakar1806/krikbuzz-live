export interface SixAudioPlayback {
  /** Immediately stops any scheduled or playing audio (safe to call multiple times). */
  stop: () => void;
  /** Live AudioContext state after creation/resume attempt. */
  isSuspended: () => boolean;
}

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new Ctor();
  }
  return sharedCtx;
}

/** Call inside navigation/replay clicks so browsers allow immediate unmuted playback. */
export async function unlockSixAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === 'running';
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Warm pink-tinted noise gives a far richer bat-crack and crowd roar than harsh white noise
  let prev = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    const white = Math.random() * 2 - 1;
    prev = prev * 0.48 + white * 0.52;
    data[i] = prev * 1.15;
  }
  return buffer;
}

/**
 * Schedules a punchy, broadcast-level "powerful six" effect synchronized to `impactDelayMs`:
 *   1. Pre-impact heavy bat whoosh
 *   2. Multi-layered English-willow sweet-spot THWACK + resonant wood knock + sub-bass boom
 *   3. Post-impact stereo-widened stadium crowd eruption (capped safely via DynamicsCompressor)
 */
export function scheduleSixImpactSound(impactDelayMs: number): SixAudioPlayback {
  const noop: SixAudioPlayback = {
    stop: () => {},
    isSuspended: () => true,
  };

  const ctx = getAudioContext();
  if (!ctx) return noop;

  const master = ctx.createGain();
  master.gain.value = 1.0;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 16;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.002;
  compressor.release.value = 0.14;

  master.connect(compressor).connect(ctx.destination);

  const activeNodes: AudioScheduledSourceNode[] = [];
  let stopped = false;

  const safeStart = (node: AudioScheduledSourceNode, startAt: number, stopAt?: number) => {
    activeNodes.push(node);
    node.start(startAt);
    if (stopAt !== undefined) {
      node.stop(stopAt);
    }
  };

  const now = ctx.currentTime;
  const hitAt = now + Math.max(0.05, impactDelayMs / 1000);

  // 1. Pre-impact heavy willow whoosh accelerating into contact
  const whooshStart = Math.max(now + 0.01, hitAt - 0.3);
  const whooshSrc = ctx.createBufferSource();
  whooshSrc.buffer = createNoiseBuffer(ctx, 0.44);
  const whooshFilter = ctx.createBiquadFilter();
  whooshFilter.type = 'bandpass';
  whooshFilter.Q.setValueAtTime(1.4, whooshStart);
  whooshFilter.frequency.setValueAtTime(240, whooshStart);
  whooshFilter.frequency.exponentialRampToValueAtTime(1480, hitAt - 0.02);
  whooshFilter.frequency.exponentialRampToValueAtTime(520, hitAt + 0.11);
  const whooshGain = ctx.createGain();
  whooshGain.gain.setValueAtTime(0.0001, whooshStart);
  whooshGain.gain.linearRampToValueAtTime(0.42, hitAt - 0.03);
  whooshGain.gain.exponentialRampToValueAtTime(0.0001, hitAt + 0.11);
  whooshSrc.connect(whooshFilter).connect(whooshGain).connect(master);
  safeStart(whooshSrc, whooshStart, hitAt + 0.13);

  // 2a. Explosive sharp wooden crack (broad bright transient + punchy tail)
  const snapSrc = ctx.createBufferSource();
  snapSrc.buffer = createNoiseBuffer(ctx, 0.19);
  const snapFilter = ctx.createBiquadFilter();
  snapFilter.type = 'bandpass';
  snapFilter.Q.setValueAtTime(1.8, hitAt);
  snapFilter.frequency.setValueAtTime(2600, hitAt);
  snapFilter.frequency.exponentialRampToValueAtTime(780, hitAt + 0.13);
  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(0.0001, hitAt);
  snapGain.gain.linearRampToValueAtTime(1.4, hitAt + 0.003);
  snapGain.gain.exponentialRampToValueAtTime(0.0001, hitAt + 0.14);
  snapSrc.connect(snapFilter).connect(snapGain).connect(master);
  safeStart(snapSrc, hitAt, hitAt + 0.16);

  // 2b. Thick hollow English-willow body knock ("THWACK!")
  const knockOsc = ctx.createOscillator();
  knockOsc.type = 'triangle';
  knockOsc.frequency.setValueAtTime(720, hitAt);
  knockOsc.frequency.exponentialRampToValueAtTime(195, hitAt + 0.12);
  const knockGain = ctx.createGain();
  knockGain.gain.setValueAtTime(0.0001, hitAt);
  knockGain.gain.linearRampToValueAtTime(0.92, hitAt + 0.002);
  knockGain.gain.exponentialRampToValueAtTime(0.0001, hitAt + 0.135);
  knockOsc.connect(knockGain).connect(master);
  safeStart(knockOsc, hitAt, hitAt + 0.16);

  // 2c. Crisp sweet-spot wood ping overtone
  const pingOsc = ctx.createOscillator();
  pingOsc.type = 'sine';
  pingOsc.frequency.setValueAtTime(1580, hitAt);
  pingOsc.frequency.exponentialRampToValueAtTime(640, hitAt + 0.075);
  const pingGain = ctx.createGain();
  pingGain.gain.setValueAtTime(0.0001, hitAt);
  pingGain.gain.linearRampToValueAtTime(0.55, hitAt + 0.001);
  pingGain.gain.exponentialRampToValueAtTime(0.0001, hitAt + 0.085);
  pingOsc.connect(pingGain).connect(master);
  safeStart(pingOsc, hitAt, hitAt + 0.1);

  // 2d. Heavy broadcast sub-bass boom on a towering six
  const thumpOsc = ctx.createOscillator();
  thumpOsc.type = 'sine';
  thumpOsc.frequency.setValueAtTime(185, hitAt);
  thumpOsc.frequency.exponentialRampToValueAtTime(42, hitAt + 0.34);
  const thumpGain = ctx.createGain();
  thumpGain.gain.setValueAtTime(0.0001, hitAt);
  thumpGain.gain.linearRampToValueAtTime(1.1, hitAt + 0.005);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, hitAt + 0.36);
  thumpOsc.connect(thumpGain).connect(master);
  safeStart(thumpOsc, hitAt, hitAt + 0.4);

  // 2e. Slight ball-departure air rush soaring away
  const flySrc = ctx.createBufferSource();
  flySrc.buffer = createNoiseBuffer(ctx, 0.55);
  const flyFilter = ctx.createBiquadFilter();
  flyFilter.type = 'bandpass';
  flyFilter.Q.setValueAtTime(2.6, hitAt + 0.03);
  flyFilter.frequency.setValueAtTime(1900, hitAt + 0.03);
  flyFilter.frequency.exponentialRampToValueAtTime(620, hitAt + 0.48);
  const flyGain = ctx.createGain();
  flyGain.gain.setValueAtTime(0.0001, hitAt + 0.03);
  flyGain.gain.linearRampToValueAtTime(0.24, hitAt + 0.09);
  flyGain.gain.exponentialRampToValueAtTime(0.0001, hitAt + 0.5);
  flySrc.connect(flyFilter).connect(flyGain).connect(master);
  safeStart(flySrc, hitAt + 0.03, hitAt + 0.54);

  // 3. Stereo-widened stadium crowd roar swelling right after contact
  const roarStart = hitAt + 0.06;
  const roarEnd = roarStart + 2.75;
  const roarBuffer = createNoiseBuffer(ctx, 2.85);
  const hasStereoPanner = typeof ctx.createStereoPanner === 'function';

  const wireCrowdLayer = (
    pan: number,
    q: number,
    startFreq: number,
    peakFreq: number,
    endFreq: number,
    peakGain: number,
    attackSec: number
  ) => {
    const src = ctx.createBufferSource();
    src.buffer = roarBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, roarStart);
    filter.frequency.setValueAtTime(startFreq, roarStart);
    filter.frequency.linearRampToValueAtTime(peakFreq, roarStart + 0.62);
    filter.frequency.linearRampToValueAtTime(endFreq, roarEnd);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, roarStart);
    gain.gain.linearRampToValueAtTime(peakGain, roarStart + attackSec);
    gain.gain.linearRampToValueAtTime(peakGain * 0.78, roarStart + 1.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, roarEnd);

    if (hasStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      src.connect(filter).connect(gain).connect(panner).connect(master);
    } else {
      src.connect(filter).connect(gain).connect(master);
    }
    safeStart(src, roarStart, roarEnd + 0.05);
  };

  wireCrowdLayer(-0.45, 0.72, 460, 740, 390, 0.52, 0.42);
  wireCrowdLayer(0.45, 0.78, 520, 810, 420, 0.48, 0.48);
  wireCrowdLayer(0, 1.05, 1180, 1780, 960, 0.28, 0.36);

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }

  return {
    isSuspended: () => ctx.state === 'suspended',
    stop: () => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0.0001, t + 0.05);
      for (const node of activeNodes) {
        try {
          node.stop(t + 0.06);
        } catch {
          // Node may already have finished or not started yet
        }
      }
      window.setTimeout(() => {
        try {
          master.disconnect();
          compressor.disconnect();
        } catch {
          // Ignore disconnect errors after context teardown
        }
      }, 90);
    },
  };
}
