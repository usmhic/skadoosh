import {
  CUES,
  MOODS,
  moodBeat,
  type Cue,
  type CueName,
  type MoodName,
  type Tone,
} from "./cues";

/** Where the two switches are remembered in the browser. */
const KEY_SOUND = "skaddosh.play.sound";
const KEY_MUSIC = "skaddosh.play.music";
const MASTER = 0.8;
const MUSIC_LEVEL = 0.6;

export interface Settings {
  sound: boolean;
  music: boolean;
}

/**
 * Plays the games' sounds with Web Audio. Browsers (iPhones above all) only allow audio after the
 * person touches the page, so the context is made and resumed on the first tap or key press;
 * anything played before that is silently skipped. Sound effects are on and music is off until
 * the person changes them, and both choices are kept in localStorage.
 */
export class SoundBoard {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private settings: Settings;
  private listeners = new Set<(s: Settings) => void>();
  private mood: MoodName | null = null;
  private beat = 0;
  private nextBeat = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private storage: Storage | null = safeStorage()) {
    this.settings = {
      sound: this.storage?.getItem(KEY_SOUND) !== "off",
      music: this.storage?.getItem(KEY_MUSIC) === "on",
    };
  }

  /** Call once at start-up: the first touch, click or key press switches audio on. */
  listenForUnlock(target: EventTarget = window): () => void {
    const unlock = () => this.unlock();
    const events = ["pointerdown", "touchend", "keydown"];
    for (const type of events)
      target.addEventListener(type, unlock, { passive: true });
    return () => {
      for (const type of events) target.removeEventListener(type, unlock);
    };
  }

  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.settings.sound ? MASTER : 0;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.settings.music ? MUSIC_LEVEL : 0;
      this.musicBus.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    if (this.mood && !this.timer) this.startMusicLoop();
  }

  get state(): Settings {
    return this.settings;
  }

  subscribe(fn: (s: Settings) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  set(next: Partial<Settings>): void {
    this.settings = { ...this.settings, ...next };
    this.storage?.setItem(KEY_SOUND, this.settings.sound ? "on" : "off");
    this.storage?.setItem(KEY_MUSIC, this.settings.music ? "on" : "off");
    const now = this.ctx?.currentTime ?? 0;
    this.master?.gain.setTargetAtTime(
      this.settings.sound ? MASTER : 0,
      now,
      0.03,
    );
    this.musicBus?.gain.setTargetAtTime(
      this.settings.music ? MUSIC_LEVEL : 0,
      now,
      0.2,
    );
    for (const fn of this.listeners) fn(this.settings);
  }

  /** Play a cue now. `pitch` multiplies every tone's pitch, so a combo can climb. */
  play(name: CueName, opts: { pitch?: number; volume?: number } = {}): void {
    if (!this.settings.sound) return;
    this.playCue(CUES[name], opts.pitch ?? 1, opts.volume ?? 1, this.master);
  }

  /** Start a mood's gentle tune, or stop the music with null. */
  music(mood: MoodName | null): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.stopMusicLoop();
    if (mood && this.ctx) this.startMusicLoop();
  }

  private startMusicLoop(): void {
    if (!this.ctx) return;
    this.beat = 0;
    this.nextBeat = this.ctx.currentTime + 0.1;
    // Schedule a little ahead on a slow timer, the usual Web Audio pattern.
    this.timer = setInterval(() => this.scheduleMusic(), 120);
  }

  private stopMusicLoop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private scheduleMusic(): void {
    const { ctx, mood } = this;
    if (!ctx || !mood) return;
    if (!this.settings.music) {
      this.nextBeat = ctx.currentTime + 0.1;
      return;
    }
    const m = MOODS[mood];
    while (this.nextBeat < ctx.currentTime + 0.4) {
      const tones = moodBeat(m, this.beat++, Math.random);
      this.playCue(tones, 1, 1, this.musicBus, this.nextBeat);
      this.nextBeat += 60 / m.bpm;
    }
  }

  private playCue(
    cue: Cue,
    pitch: number,
    volume: number,
    bus: GainNode | null,
    when?: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !bus || ctx.state !== "running") return;
    const start = when ?? ctx.currentTime + 0.005;
    for (const tone of cue)
      this.playTone(ctx, tone, pitch, volume, bus, start + (tone.at ?? 0));
  }

  private playTone(
    ctx: AudioContext,
    tone: Tone,
    pitch: number,
    volume: number,
    bus: GainNode,
    t: number,
  ): void {
    const from = tone.from * pitch;
    const to = (tone.to ?? tone.from) * pitch;
    const end = t + tone.dur;
    const env = ctx.createGain();
    const attack = Math.min(tone.attack ?? 0.008, tone.dur / 2);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(tone.gain * volume, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    let source: AudioScheduledSourceNode;
    let head: AudioNode;
    if (tone.wave === "noise") {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer(ctx);
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = 1.2;
      band.frequency.setValueAtTime(from, t);
      band.frequency.exponentialRampToValueAtTime(Math.max(20, to), end);
      noise.connect(band);
      source = noise;
      head = band;
    } else {
      const osc = ctx.createOscillator();
      osc.type = tone.wave;
      osc.frequency.setValueAtTime(from, t);
      if (to !== from)
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), end);
      source = osc;
      head = osc;
    }
    if (tone.lowpass) {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = tone.lowpass;
      head.connect(lp);
      head = lp;
    }
    head.connect(env);
    env.connect(bus);
    source.start(t);
    source.stop(end + 0.02);
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buffer;
    return buffer;
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}
