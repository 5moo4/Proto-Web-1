(() => {
  'use strict';

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const rand = (min, max) => min + Math.random() * (max - min);
  const white = () => Math.random() * 2 - 1;

  // A slowly varying noise filter gives wind and thunder body without adding
  // a repeating bass waveform. Pink noise gives rain its softer high end.
  function noiseFilters() {
    let slow = 0, low = 0, mid = 0, p0 = 0, p1 = 0, p2 = 0;
    return {
      next() {
        const n = white();
        slow += .007 * (n - slow);
        low += .045 * (n - low);
        mid += .28 * (n - mid);
        p0 = .99765 * p0 + n * .099046;
        p1 = .963 * p1 + n * .2965164;
        p2 = .57 * p2 + n * 1.0526913;
        return { n, slow, low, mid, pink: (p0 + p1 + p2 + n * .1848) * .16 };
      }
    };
  }

  function normalize(buffer, targetRms, maxPeak) {
    let energy = 0, peak = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < data.length; i++) {
        const value = data[i];
        energy += value * value;
        peak = Math.max(peak, Math.abs(value));
      }
    }
    const rms = Math.sqrt(energy / (buffer.length * buffer.numberOfChannels));
    const scale = Math.min(targetRms / Math.max(rms, .0001), maxPeak / Math.max(peak, .0001), 8);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] *= scale;
    }
    return buffer;
  }

  // Rotate the recording through a crossfade so continuous beds never click
  // when the loop point is reached, including user-provided sound clips.
  function seamlessLoop(context, input) {
    const overlap = Math.min(Math.floor(input.sampleRate * .45), Math.floor(input.length / 4));
    if (overlap < 2) return input;
    const length = input.length - overlap;
    const buffer = context.createBuffer(input.numberOfChannels, length, input.sampleRate);
    for (let channel = 0; channel < input.numberOfChannels; channel++) {
      const source = input.getChannelData(channel);
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < overlap; i++) {
        const weight = .5 - .5 * Math.cos(Math.PI * i / (overlap - 1));
        data[i] = source[length + i] * (1 - weight) + source[i] * weight;
      }
      data.set(source.subarray(overlap, length), overlap);
    }
    return buffer;
  }

  // Field recordings may contain several separate thunder events. Locate
  // their loudest onsets and isolate the individual rolling tails so every
  // visual discharge plays a fresh recording segment at the correct time.
  function thunderClips(context, input) {
    const rate = input.sampleRate;
    const blockSize = Math.max(1, Math.floor(rate * .10));
    const energies = [];
    const track = input.getChannelData(0);
    for (let offset = 0; offset < input.length; offset += blockSize) {
      let energy = 0;
      const end = Math.min(offset + blockSize, input.length);
      for (let i = offset; i < end; i++) energy += track[i] * track[i];
      energies.push(Math.sqrt(energy / (end - offset)));
    }
    const peaks = [];
    const loudness = Math.max(.0001, ...energies);
    const order = energies.map((level, index) => ({ level, index })).sort((a, b) => b.level - a.level);
    for (const peak of order) {
      if (peak.level < loudness * .30) break;
      if (peak.index * .10 >= input.duration - 1) continue;
      if (peaks.some(item => Math.abs(item.index - peak.index) < 85)) continue;
      peaks.push(peak);
      if (input.duration < 12 || peaks.length === 3) break;
    }
    if (!peaks.length) return [normalize(input, .105, .78)];
    return peaks.map(peak => {
      let onset = peak.index;
      const earliest = Math.max(0, onset - 22);
      while (onset > earliest && energies[onset - 1] > peak.level * .19) onset--;
      const start = Math.max(0, Math.floor((onset * .10 - .07) * rate));
      const end = Math.min(input.length, start + Math.floor(rate * 9.6));
      const result = context.createBuffer(input.numberOfChannels, end - start, rate);
      const fadeStart = Math.min(result.length / 6, rate * .045);
      const fadeEnd = Math.min(result.length / 4, rate * .66);
      for (let channel = 0; channel < input.numberOfChannels; channel++) {
        const data = result.getChannelData(channel);
        const source = input.getChannelData(channel);
        for (let i = 0; i < data.length; i++) {
          const fade = Math.min(1, i / fadeStart, (data.length - 1 - i) / fadeEnd);
          data[i] = source[start + i] * fade;
        }
      }
      return normalize(result, .115, .85);
    });
  }

  // Give a mono field recording a quiet, decorrelated side signal while
  // preserving its center. This avoids a dry point-source rain sensation.
  function broadenMonoRain(context, input) {
    if (input.numberOfChannels !== 1) return input;
    const stereo = context.createBuffer(2, input.length, input.sampleRate);
    const source = input.getChannelData(0);
    const left = stereo.getChannelData(0), right = stereo.getChannelData(1);
    const delay = Math.round(input.sampleRate * .017);
    const delay2 = Math.round(input.sampleRate * .029);
    for (let i = 0; i < input.length; i++) {
      const delayed = source[Math.max(0, i - delay)];
      const second = source[Math.max(0, i - delay2)];
      const side = (delayed - second) * .19;
      left[i] = source[i] + side;
      right[i] = source[i] - side;
    }
    return stereo;
  }

  function syntheticRain(context) {
    const rate = context.sampleRate, duration = 8.6;
    const buffer = context.createBuffer(2, Math.floor(rate * duration), rate);
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    const shared = noiseFilters(), sides = [noiseFilters(), noiseFilters()];
    const pulses = [0, 0], drops = [0, 0];
    const decay = Math.exp(-1 / (rate * .009)), dropDecay = Math.exp(-1 / (rate * .014));
    for (let i = 0; i < buffer.length; i++) {
      const common = shared.next();
      const broad = common.pink * .38 + (common.mid - common.low) * .52;
      for (let ch = 0; ch < 2; ch++) {
        const n = sides[ch].next();
        if (Math.random() < 108 / rate) pulses[ch] += rand(.05, .27);
        if (Math.random() < 13 / rate) drops[ch] += rand(.045, .14);
        pulses[ch] *= decay;
        drops[ch] *= dropDecay;
        const streaks = (n.n - n.mid) * pulses[ch] + (n.mid - n.low) * drops[ch];
        const bed = broad + n.pink * .30 + (n.mid - n.low) * .25 + n.n * .045;
        (ch ? right : left)[i] = bed * .58 + streaks;
      }
    }
    return normalize(seamlessLoop(context, buffer), .105, .64);
  }

  function syntheticWind(context) {
    const rate = context.sampleRate, duration = 10.2;
    const buffer = context.createBuffer(2, Math.floor(rate * duration), rate);
    const shared = noiseFilters(), sides = [noiseFilters(), noiseFilters()];
    const tracks = [buffer.getChannelData(0), buffer.getChannelData(1)];
    for (let i = 0; i < buffer.length; i++) {
      const time = i / rate, core = shared.next();
      const gust = .74 + .19 * Math.sin(time * 1.7) + .07 * Math.sin(time * 4.8 + 2);
      const swell = core.slow * 2.3 + core.low * .52 + core.pink * .12;
      for (let ch = 0; ch < 2; ch++) {
        const n = sides[ch].next();
        tracks[ch][i] = (swell + n.low * .31 + (n.mid - n.low) * .07) * gust;
      }
    }
    return normalize(seamlessLoop(context, buffer), .10, .58);
  }

  function syntheticThunder(context) {
    const rate = context.sampleRate, duration = rand(6.1, 8.3);
    const buffer = context.createBuffer(2, Math.floor(rate * duration), rate);
    const shared = noiseFilters(), sides = [noiseFilters(), noiseFilters()];
    const tracks = [buffer.getChannelData(0), buffer.getChannelData(1)];
    const rolls = Array.from({ length: 6 }, (_, i) => ({
      start: i ? i * rand(.48, .67) + rand(.05, .45) : 0,
      level: i ? rand(.24, .61) * Math.exp(-i * .19) : 1,
      decay: i ? rand(.68, 1.35) : .82
    }));
    for (let i = 0; i < buffer.length; i++) {
      const t = i / rate, core = shared.next();
      let envelope = 0;
      for (const roll of rolls) {
        const age = t - roll.start;
        if (age >= 0) envelope += roll.level * (1 - Math.exp(-age / .042)) * Math.exp(-age / roll.decay);
      }
      const crack = Math.exp(-t / .105) * (1 - Math.exp(-t / .005));
      const tail = clamp((duration - t) / .38, 0, 1);
      for (let ch = 0; ch < 2; ch++) {
        const n = sides[ch].next();
        const rumble = (core.slow * 3.7 + core.low * 1.3 + n.low * .52 + core.pink * .38);
        tracks[ch][i] = (rumble * envelope + (core.mid * .95 + n.n * .16) * crack) * tail;
      }
    }
    return normalize(buffer, .11, .84);
  }

  function syntheticSplash(context) {
    const rate = context.sampleRate, duration = rand(.09, .16);
    const buffer = context.createBuffer(1, Math.floor(rate * duration), rate);
    const data = buffer.getChannelData(0), filter = noiseFilters();
    for (let i = 0; i < data.length; i++) {
      const time = i / rate, n = filter.next();
      const attack = (1 - Math.exp(-time / .0015)) * Math.exp(-time / .015);
      const slosh = (1 - Math.exp(-time / .008)) * Math.exp(-time / .029);
      data[i] = ((n.n - n.mid) * attack * .45 + (n.mid - n.low) * slosh) * clamp((duration-time)/.015,0,1);
    }
    return normalize(buffer, .086, .75);
  }

  class OWMOOSAStormAudio {
    constructor({ rainUrl, windUrl, thunderUrl, splashUrl, volume = .75 } = {}) {
      this.urls = { rain: rainUrl, wind: windUrl, thunder: thunderUrl, splash: splashUrl };
      this.volume = clamp(volume, 0, 1);
      this.context = null;
      this.master = null;
      this.wanted = false;
      this.paused = false;
      this.generation = 0;
      this.beds = {};
      this.retiringBeds = new Set();
      this.samples = {};
      this.fallbacks = {};
      this.voices = new Set();
      this.lastUpdate = -Infinity;
      this.nextSplash = 0;
      this.weather = { squall: 1, wind: 0, panRain: 0 };
    }

    get enabled() { return this.wanted; }

    createContext() {
      if (this.context) return;
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('Web Audio is unavailable.');
      this.context = new Audio();
      const context = this.context;
      this.master = context.createGain();
      this.master.gain.value = 0;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -16;
      limiter.knee.value = 18;
      limiter.ratio.value = 8;
      limiter.attack.value = .002;
      limiter.release.value = .23;
      this.master.connect(limiter);
      limiter.connect(context.destination);
      this.fallbacks.rain = syntheticRain(context);
      this.fallbacks.wind = syntheticWind(context);
      this.fallbacks.thunder = [syntheticThunder(context), syntheticThunder(context)];
      this.fallbacks.splash = Array.from({ length: 4 }, () => syntheticSplash(context));
      // Asset loading is optional and begins only after the first sound-on
      // action. Local fallback beds start without waiting for a download.
      for (const [kind, url] of Object.entries(this.urls)) if (url) this.load(kind, url);
    }

    async load(kind, url) {
      try {
        const response = await fetch(url);
        if (!response.ok) return;
        const decoded = await this.context.decodeAudioData(await response.arrayBuffer());
        const looping = kind === 'rain' || kind === 'wind';
        if (!decoded.duration || (looping && decoded.duration < .7)) return;
        if (kind === 'thunder') this.samples[kind] = thunderClips(this.context, decoded);
        else {
          const stereo = kind === 'rain' ? broadenMonoRain(this.context, decoded) : decoded;
          this.samples[kind] = normalize(looping ? seamlessLoop(this.context, stereo) : stereo, kind === 'wind' ? .10 : .105, .78);
        }
        if (looping && this.beds[kind] && this.wanted && !this.paused) this.startBed(kind, true);
      } catch { /* A missing or unsupported sound file keeps the generated fallback. */ }
    }

    async enable() {
      this.createContext();
      this.wanted = true;
      await this.sync();
      return this.enabled;
    }

    disable() {
      this.wanted = false;
      return this.sync();
    }

    setPaused(paused) {
      this.paused = !!paused;
      return this.sync();
    }

    setVolume(volume) {
      this.volume = clamp(volume, 0, 1);
      if (!this.master || !this.wanted || this.paused) return;
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, .12);
    }

    cancelThunder() {
      for (const voice of this.voices) {
        if (voice.kind !== 'thunder') continue;
        try { voice.source.stop(); } catch {}
        this.voices.delete(voice);
      }
    }

    async sync() {
      if (!this.context) return;
      const context = this.context, generation = ++this.generation;
      if (!this.wanted || this.paused) {
        this.master.gain.cancelScheduledValues(context.currentTime);
        this.master.gain.setValueAtTime(0, context.currentTime);
        this.stopAll();
        if (context.state === 'running') await context.suspend().catch(() => {});
        return;
      }
      await context.resume();
      if (generation !== this.generation || !this.wanted || this.paused) return;
      if (!this.beds.rain) this.startBed('rain');
      if (!this.beds.wind) this.startBed('wind');
      this.master.gain.setTargetAtTime(this.volume, context.currentTime, .08);
      this.lastUpdate = -Infinity;
      this.update(this.weather);
    }

    panNode() {
      return this.context.createStereoPanner ? this.context.createStereoPanner() : this.context.createGain();
    }

    startBed(kind, replace = false) {
      const context = this.context;
      const source = context.createBufferSource(), filter = context.createBiquadFilter();
      const gain = context.createGain(), pan = this.panNode();
      const previous = this.beds[kind];
      source.buffer = this.samples[kind] || this.fallbacks[kind];
      source.loop = true;
      filter.type = 'lowpass';
      filter.frequency.value = kind === 'rain' ? 4100 : 670;
      filter.Q.value = .37;
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(pan).connect(this.master);
      source.start(0, rand(0, Math.max(0, source.buffer.duration - .05)));
      this.beds[kind] = { source, filter, gain, pan };
      this.lastUpdate = -Infinity;
      this.update(this.weather);
      if (replace && previous) {
        const now = context.currentTime;
        this.retiringBeds.add(previous);
        previous.gain.gain.setTargetAtTime(0, now, .13);
        try { previous.source.stop(now + .65); } catch {}
      }
      source.onended = () => {
        for (const old of this.retiringBeds) if (old.source === source) this.retiringBeds.delete(old);
        source.disconnect(); filter.disconnect(); gain.disconnect(); pan.disconnect();
      };
    }

    stopAll() {
      const beds = [...Object.values(this.beds), ...this.retiringBeds];
      this.beds = {};
      this.retiringBeds.clear();
      for (const bed of beds) try { bed.source.stop(); } catch {}
      for (const voice of this.voices) try { voice.source.stop(); } catch {}
      this.voices.clear();
      this.nextSplash = 0;
    }

    update({ squall = 1, wind = 0, panRain = 0 } = {}) {
      this.weather = { squall, wind, panRain };
      if (!this.context || !this.wanted || this.paused) return;
      const now = this.context.currentTime;
      if (now - this.lastUpdate < .1) return;
      this.lastUpdate = now;
      const severity = clamp((squall - .50) / 1.16, 0, 1);
      const gust = clamp(Math.abs(wind) / 170, 0, 1);
      const rain = this.beds.rain, windBed = this.beds.wind;
      if (rain) {
        rain.gain.gain.setTargetAtTime(.15 + .39 * severity, now, .40);
        rain.filter.frequency.setTargetAtTime(3200 + 3100 * severity + 800 * gust, now, .45);
        rain.source.playbackRate.setTargetAtTime(.95 + .08 * severity, now, .65);
        rain.pan.pan?.setTargetAtTime(clamp(panRain * .46 + wind / 1000, -.62, .62), now, .55);
      }
      if (windBed) {
        windBed.gain.gain.setTargetAtTime(.045 + .31 * gust * gust + .07 * severity, now, .65);
        windBed.filter.frequency.setTargetAtTime(410 + 1060 * gust, now, .60);
        windBed.source.playbackRate.setTargetAtTime(.86 + .24 * gust, now, .85);
        windBed.pan.pan?.setTargetAtTime(clamp(wind / 230, -.74, .74), now, .55);
      }
    }

    oneShot(kind, buffer, { delay = 0, gainValue, panValue, frequency, rate, attack = .012 }) {
      const context = this.context;
      const source = context.createBufferSource(), filter = context.createBiquadFilter();
      const gain = context.createGain(), pan = this.panNode();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      filter.type = 'lowpass';
      filter.frequency.value = frequency;
      filter.Q.value = .28;
      pan.pan && (pan.pan.value = clamp(panValue, -.9, .9));
      const start = context.currentTime + delay;
      const duration = buffer.duration / rate;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(gainValue, start + Math.min(attack, duration * .2));
      gain.gain.setValueAtTime(gainValue, start + duration * .80);
      gain.gain.linearRampToValueAtTime(0, start + duration);
      source.connect(filter).connect(gain).connect(pan).connect(this.master);
      const voice = { kind, source, filter, gain, pan, start, end: start + duration, level: gainValue };
      this.voices.add(voice);
      source.onended = () => {
        this.voices.delete(voice);
        source.disconnect(); filter.disconnect(); gain.disconnect(); pan.disconnect();
      };
      source.start(start);
      return voice;
    }

    retireThunder(voice, now) {
      if (voice.retiring) return;
      voice.retiring = true;
      if (voice.start > now) {
        try { voice.source.stop(); } catch {}
        this.voices.delete(voice);
        return;
      }
      // Release a playing roll smoothly when a stronger, nearer discharge
      // needs its slot. Scheduled sounds can be cancelled before they start.
      const envelope = voice.gain.gain;
      if (envelope.cancelAndHoldAtTime) envelope.cancelAndHoldAtTime(now);
      else {
        const value = envelope.value;
        envelope.cancelScheduledValues(now);
        envelope.setValueAtTime(value, now);
      }
      const end = Math.min(voice.end, now + .32);
      envelope.linearRampToValueAtTime(0, end);
      try { voice.source.stop(end); } catch {}
      voice.end = end;
    }

    thunder({ cloudOnly = false, x = 0, distance, flashDelay = 0 } = {}) {
      if (!this.context || !this.wanted || this.paused) return;
      const d = clamp(distance ?? (cloudOnly ? rand(.6, .95) : rand(.09, .8)), .02, 1);
      const near = 1 - d;
      const now = this.context.currentTime, delay = .16 + d * 5.25 + clamp(flashDelay, 0, 1.5);
      const arrival = now + delay;
      let primary = [...this.voices].filter(v => v.kind === 'thunder' && !v.secondary && !v.retiring && v.end > now);
      if (primary.length >= 5) {
        // A nearby strike takes precedence over quiet distant thunder. First
        // replace an inaudible reservation; only then consider an older tail.
        const candidates = primary.filter(v => v.distance > d + .16).sort((a,b)=>b.distance-a.distance);
        const replacement = candidates.find(v => v.start > now) ||
          candidates.find(v => now-v.start > 2.2 && now-v.start > (v.end-v.start)*.38);
        if (!replacement) return;
        this.retireThunder(replacement, now);
        for (const voice of this.voices) if (voice.primary === replacement) this.retireThunder(voice, now);
        primary = primary.filter(v => v !== replacement);
      }
      const overlapping = primary.filter(v => v.start < arrival + 1.5 && v.end > arrival);
      const overlapLevel = overlapping.reduce((sum,v)=>sum + v.level*v.level, 0);
      const headroom = 1 / Math.sqrt(1 + overlapLevel * 1.25);
      const variants = this.fallbacks.thunder;
      const recordings = this.samples.thunder || variants;
      const buffer = recordings[Math.floor(Math.random() * recordings.length)];
      const voice = this.oneShot('thunder', buffer, {
        delay,
        gainValue: (.12 + .76 * Math.pow(near, 1.35)) * (cloudOnly ? .73 : 1) * headroom,
        panValue: clamp(x * (.58 + .24 * near), -.82, .82),
        frequency: 270 + 2900 * Math.pow(near, 1.4),
        rate: rand(.88, 1.09) * (.94 + .095 * near),
        attack: .012 + d * .13
      });
      voice.distance = d;
      // A synthesized rolling layer behind a recorded thunder transient adds
      // depth. Limit these supporting rolls separately from the main events.
      const support = [...this.voices].filter(v=>v.secondary && !v.retiring && v.end > now).length;
      if (this.samples.thunder && support < 2 && primary.length < 4) {
        const rumble = this.oneShot('thunder', variants[Math.floor(Math.random() * variants.length)], {
          delay: delay + rand(.15, .4), gainValue: (.09 + .18 * near) * headroom,
          panValue: clamp(x * .52 + rand(-.16, .16), -.82, .82),
          frequency: 190 + near * 480, rate: rand(.86, .98), attack: .12
        });
        rumble.secondary = true;
        rumble.primary = voice;
      }
    }

    splash({ x = 0, depth = .5, impact = .6 } = {}) {
      if (!this.context || !this.wanted || this.paused) return;
      const now = this.context.currentTime, near = clamp(depth, 0, 1);
      if (now < this.nextSplash || [...this.voices].filter(v => v.kind === 'splash').length >= 3) return;
      if (Math.random() > .10 + .43 * near) return;
      this.nextSplash = now + rand(.10, .21);
      const variants = this.fallbacks.splash;
      this.oneShot('splash', this.samples.splash || variants[Math.floor(Math.random() * variants.length)], {
        gainValue: (.025 + .13 * near) * clamp(impact, .22, 1.4),
        panValue: clamp(x * (.55 + .25 * near), -.85, .85),
        frequency: 1400 + 4700 * near, rate: rand(.89, 1.22), attack: .002
      });
    }
  }

  window.OWMOOSAStormAudio = OWMOOSAStormAudio;
})();
