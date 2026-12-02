// ─── محرك الصوت الاحترافي v3 ───────────────────────────────────────────────────
// يدعم ١٨ قارئًا، سرعات دقيقة 0.5×–2×، فاصل صمت للترديد، الإيقاف المؤقت، والتحميل المسبق.

import { WORD_AUDIO_BASE, wordAudioPath } from './api';
import { getReciter } from './quranMeta';

export const PLAYBACK_SPEEDS = [0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 2];

export function wordAudioUrl(chapterId: number, verseNumber: number, position: number): string {
  return WORD_AUDIO_BASE + wordAudioPath(chapterId, verseNumber, position);
}

export function ayahAudioUrl(chapterId: number, verseNumber: number, reciterId = 'ali_jaber'): string {
  const reciter = getReciter(reciterId);
  const s = String(chapterId).padStart(3, '0');
  const a = String(verseNumber).padStart(3, '0');
  return `https://everyayah.com/data/${reciter.everyAyahFolder}/${s}${a}.mp3`;
}

export interface AudioSnapshot {
  key: string | null;
  paused: boolean;
  waitingSilence: boolean;
  label: string;
  rate: number;
}

type EndListener = () => void;
type StateListener = (snap: AudioSnapshot) => void;

class AudioPlayer {
  private audio: HTMLAudioElement | null = null;
  private preloaded: HTMLAudioElement | null = null;
  private silenceTimer: number | null = null;
  private endListener: EndListener | null = null;
  private listeners = new Set<StateListener>();
  currentKey: string | null = null;
  paused = false;
  waitingSilence = false;
  label = '';
  rate = 1;

  subscribe(fn: StateListener): () => void {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  snapshot(): AudioSnapshot {
    return {
      key: this.currentKey,
      paused: this.paused,
      waitingSilence: this.waitingSilence,
      label: this.label,
      rate: this.rate,
    };
  }

  private emit(): void {
    const snap = this.snapshot();
    for (const fn of this.listeners) fn(snap);
  }

  preload(url: string): void {
    try {
      const next = new Audio();
      next.preload = 'auto';
      next.src = url;
      this.preloaded = next;
    } catch {
      this.preloaded = null;
    }
  }

  /** تشغيل مقطع صوتي مع خيار فاصل صمت بالثواني بعد الانتهاء للترديد والحفظ */
  play(url: string, key: string, onEnded?: EndListener, rate = 1, label = '', pauseAfterSec = 0): void {
    this.stop(false);
    const audio = this.preloaded && this.preloaded.src === url ? this.preloaded : new Audio(url);
    this.preloaded = null;
    audio.playbackRate = rate;
    this.audio = audio;
    this.currentKey = key;
    this.paused = false;
    this.waitingSilence = false;
    this.rate = rate;
    this.label = label;
    this.endListener = onEnded ?? null;
    this.emit();

    const finish = () => {
      if (this.audio !== audio) return;
      const cb = this.endListener;
      this.endListener = null;
      if (pauseAfterSec > 0 && cb) {
        this.waitingSilence = true;
        this.emit();
        this.silenceTimer = window.setTimeout(() => {
          this.silenceTimer = null;
          this.waitingSilence = false;
          this.currentKey = null;
          this.emit();
          cb();
        }, pauseAfterSec * 1000);
      } else {
        this.currentKey = null;
        this.paused = false;
        this.waitingSilence = false;
        this.emit();
        cb?.();
      }
    };

    audio.onended = finish;
    audio.onerror = () => {
      if (this.audio === audio) {
        this.currentKey = null;
        this.paused = false;
        this.waitingSilence = false;
        const cb = this.endListener;
        this.endListener = null;
        this.emit();
        cb?.();
      }
    };
    void audio.play().catch(() => {
      if (this.audio === audio) {
        this.paused = true;
        this.emit();
      }
    });
  }

  togglePause(): void {
    if (!this.audio) return;
    if (this.audio.paused) {
      void this.audio.play().catch(() => undefined);
      this.paused = false;
    } else {
      this.audio.pause();
      this.paused = true;
    }
    this.emit();
  }

  setRate(rate: number): void {
    this.rate = rate;
    if (this.audio) this.audio.playbackRate = rate;
    this.emit();
  }

  stop(notify = true): void {
    if (this.silenceTimer !== null) {
      window.clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio.src = '';
      this.audio = null;
    }
    this.currentKey = null;
    this.paused = false;
    this.waitingSilence = false;
    this.label = '';
    this.endListener = null;
    if (notify) this.emit();
  }
}

export const player = new AudioPlayer();
