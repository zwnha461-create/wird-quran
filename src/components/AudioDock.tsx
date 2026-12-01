import { useEffect, useState } from 'react';
import { player, type AudioSnapshot } from '../lib/audio';
import { getReciter } from '../lib/quranMeta';
import { toArabicDigits } from '../lib/store';
import { IconPause, IconPlay, IconStop, IconVolume } from './Icons';

interface Props {
  reciterId: string;
  onStop: () => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5];

export default function AudioDock({ reciterId, onStop }: Props) {
  const [snap, setSnap] = useState<AudioSnapshot>(() => player.snapshot());

  useEffect(() => player.subscribe(setSnap), []);

  if (!snap.key) return null;

  const isWord = snap.key.startsWith('word:');
  const reciter = getReciter(reciterId);

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(snap.rate);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    player.setRate(next);
  };

  return (
    <div className="audio-dock" role="region" aria-label="مشغل التلاوة">
      <div className="audio-dock-info">
        <div className={`audio-wave${snap.paused ? ' paused' : ''}`} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="audio-dock-text">
          <strong>{snap.label || (isWord ? 'نطق كلمة مفردة' : 'تلاوة قرآنية')}</strong>
          <span>
            <IconVolume size={13} /> {isWord ? 'نطق تعليمي (Quran.com)' : reciter.name}
          </span>
        </div>
      </div>

      <div className="audio-dock-controls">
        {!isWord && (
          <button
            type="button"
            className="dock-speed"
            onClick={cycleSpeed}
            title="تغيير سرعة التلاوة"
          >
            {toArabicDigits(String(snap.rate))}×
          </button>
        )}
        <button
          type="button"
          className="dock-btn primary"
          onClick={() => player.togglePause()}
          aria-label={snap.paused ? 'متابعة التلاوة' : 'إيقاف مؤقت'}
        >
          {snap.paused ? <IconPlay size={16} /> : <IconPause size={16} />}
        </button>
        <button type="button" className="dock-btn" onClick={onStop} aria-label="إيقاف التلاوة">
          <IconStop size={16} />
        </button>
      </div>
    </div>
  );
}
