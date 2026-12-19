/**
 * Original Web Audio score and foley. Nothing is loaded over the network.
 * Call unlock() directly from a click/tap/key gesture before playing.
 */
const EPS = .0001;
const STEP = 60 / 104 / 2;
const ROOTS = [40, 36, 43, 38];
const CHORDS = [[52,55,59,66],[48,52,55,59],[55,59,62,69],[50,54,57,64]];
const LINES = [
  [null, 71, null, 74, null, 78, 76, null],
  [null, 67, null, 71, null, 74, null, 71],
  [null, 71, null, 74, null, 81, 78, null],
  [null, 69, null, 76, null, 74, null, null],
];
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

export function createAudio({muted: startMuted = false, music: startMusic = true} = {}) {
  let ctx, master, musicBus, fx, noise, timer;
  let muted = !!startMuted, music = !!startMusic, paused = false, disposed = false;
  let step = 0, next = 0;
  let pending = [];

  function tone(bus, when, duration, from, to, volume, shape = 'sine', attack = .014) {
    const osc = ctx.createOscillator(), amp = ctx.createGain();
    osc.type = shape;
    osc.frequency.value = from;
    osc.frequency.setValueAtTime(from, when);
    if (from !== to) osc.frequency.exponentialRampToValueAtTime(to, when + duration * .88);
    amp.gain.setValueAtTime(EPS, when);
    amp.gain.exponentialRampToValueAtTime(volume, when + Math.min(attack, duration / 3));
    amp.gain.exponentialRampToValueAtTime(EPS, when + duration);
    osc.connect(amp).connect(bus);
    osc.onended = () => { osc.disconnect(); amp.disconnect(); };
    osc.start(when);
    osc.stop(when + duration + .012);
  }

  function air(bus, when, duration, frequency, volume, type = 'bandpass', attack = .006) {
    const src = ctx.createBufferSource(), filt = ctx.createBiquadFilter(), amp = ctx.createGain();
    src.buffer = noise;
    filt.type = type;
    filt.frequency.value = frequency;
    filt.Q.value = .67;
    amp.gain.setValueAtTime(EPS, when);
    amp.gain.exponentialRampToValueAtTime(volume, when + Math.min(attack, duration / 3));
    amp.gain.exponentialRampToValueAtTime(EPS, when + duration);
    src.connect(filt).connect(amp).connect(bus);
    src.onended = () => { src.disconnect(); filt.disconnect(); amp.disconnect(); };
    src.start(when, .42 * Math.random());
    src.stop(when + duration + .012);
  }

  function note(bus, t, midi, duration, volume, shape = 'sine', attack = .014) {
    tone(bus, t, duration, hz(midi), hz(midi), volume, shape, attack);
  }

  function sequence(bus, t, midi, pace, duration, volume, shape = 'sine') {
    midi.forEach((pitch, i) => note(bus, t + i * pace, pitch, duration, volume / (1 + i * .06), shape));
  }

  function schedule(s, t) {
    const bar = Math.floor(s / 8) % 4, beat = s % 8, root = ROOTS[bar];
    if (beat === 0 || beat === 5) {
      note(musicBus, t, root, .43, beat === 0 ? .102 : .077, 'triangle', .025);
      tone(musicBus, t, .17, 94, 37, .067, 'sine', .005);
    }
    if (beat === 4) {
      air(musicBus, t, .15, 840, .035);
      tone(musicBus, t, .11, 236, 134, .034, 'sine', .009);
    }
    if (beat % 2) air(musicBus, t, beat === 7 ? .16 : .088, 4250, beat === 3 ? .013 : .018, 'highpass');
    if (beat === 0) {
      CHORDS[bar].forEach((m, i) => note(musicBus, t + i * .011, m, 2.16, .027, 'sine', .25));
    }
    const ping = LINES[bar][beat];
    if (ping != null) {
      note(musicBus, t, ping, .41, .025, 'triangle', .022);
      note(musicBus, t + .233, ping - 12, .32, .008, 'sine', .017);
    }
  }

  function tick() {
    if (!ctx || ctx.state !== 'running' || muted || paused || !music || globalThis.document?.hidden) {
      next = 0;
      return;
    }
    const now = ctx.currentTime;
    if (next < now) next = now + .035;
    while (next < now + .125) {
      schedule(step++, next);
      next += STEP;
    }
  }

  function gainTo(bus, value) {
    if (!ctx || !bus) return;
    const at = ctx.currentTime;
    bus.gain.cancelScheduledValues(at);
    bus.gain.setTargetAtTime(value, at, .017);
  }

  function refresh() {
    gainTo(master, muted ? 0 : .66);
    gainTo(musicBus, music && !paused ? .37 : 0);
    if (muted || paused || !music) next = 0;
  }

  async function unlock() {
    if (disposed) return false;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return false;
    try {
      if (!ctx) {
        ctx = new Audio();
        master = ctx.createGain();
        musicBus = ctx.createGain();
        fx = ctx.createGain();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -13;
        comp.knee.value = 14;
        comp.ratio.value = 3;
        comp.attack.value = .007;
        comp.release.value = .18;
        master.gain.value = muted ? 0 : .66;
        fx.gain.value = .8;
        musicBus.gain.value = music && !paused ? .37 : 0;
        musicBus.connect(master);
        fx.connect(master);
        master.connect(comp).connect(ctx.destination);
        noise = ctx.createBuffer(1, Math.floor(1.2 * ctx.sampleRate), ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') await ctx.resume();
      if (disposed || !ctx || ctx.state !== 'running') return false;
      if (timer == null) timer = setInterval(tick, 35);
      for (const item of pending.splice(0)) {
        if (performance.now() - item.enqueuedAt < 300) play(item.event);
      }
      tick();
      return true;
    } catch {
      return false; // Audio policies never make the game unplayable.
    }
  }

  function play(event) {
    if (!ctx || muted || disposed) return;
    if (ctx.state !== 'running') {
      if (pending.length < 4) pending.push({event, enqueuedAt: performance.now()});
      return;
    }
    const t = ctx.currentTime + .009;
    const key = String(typeof event === 'string' ? event : event?.type || '')
      .toLowerCase().replace(/[^a-z]/g, '');
    switch (key) {
      case 'jump':
        tone(fx,t,.17,235,515,.1,'triangle');
        air(fx,t,.09,1100,.031);
        break;
      case 'dash':
        air(fx,t,.19,1800,.185,'bandpass',.021);
        tone(fx,t+.007,.16,316,117,.12,'triangle',.006);
        break;
      case 'land': case 'landing':
        air(fx,t,.12,630,.052,'lowpass');
        tone(fx,t,.102,98,50,.066);
        break;
      case 'collect': case 'pickup': case 'shard': case 'battery':
        sequence(fx,t,[76,83,88],.041,.197,.11,'sine');
        break;
      case 'checkpoint': case 'relay':
        sequence(fx,t,[59,66,71,76],.061,.39,.096,'triangle');
        break;
      case 'death': case 'die': case 'hazard':
        air(fx,t,.245,540,.14,'bandpass',.014);
        tone(fx,t,.3,169,44,.16,'triangle',.009);
        break;
      case 'level': case 'levelclear': case 'levelcomplete': case 'exit':
        sequence(fx,t,[67,71,74,79],.085,.44,.087,'triangle');
        break;
      case 'win': case 'victory': case 'complete':
        sequence(fx,t,[64,67,71,76,79,83],.09,.5,.097,'triangle');
        [52,55,59,66].forEach((m,i)=>note(fx,t+.38+i*.02,m,1.05,.044,'sine',.05));
        break;
      case 'levelstart': case 'start': case 'restart': case 'chapter':
        sequence(fx,t,[55,62,67],.043,.21,.075,'triangle');
        break;
      case 'respawn':
        sequence(fx,t,[52,59,64],.035,.18,.054,'sine');
        break;
      case 'click': case 'menu':
        tone(fx,t,.07,435,340,.055,'sine',.006);
        break;
    }
  }

  function dispose() {
    disposed = true;
    pending = [];
    if (timer != null) clearInterval(timer);
    timer = undefined;
    if (ctx) ctx.close().catch(() => {});
    ctx = undefined;
  }

  return {
    unlock, play, dispose,
    setMuted(value) { muted = !!value; refresh(); return muted; },
    setMusic(value) { music = !!value; refresh(); return music; },
    setPaused(value) { paused = !!value; refresh(); return paused; },
    get muted() { return muted; },
    get music() { return music; },
  };
}
