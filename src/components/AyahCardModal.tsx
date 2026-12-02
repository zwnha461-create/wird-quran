import { useEffect, useState } from 'react';
import { BRAND } from '../config/brand';
import { toArabicDigits } from '../lib/store';
import { IconClose, IconCopy, IconDownload, IconShare } from './Icons';

export interface ShareableAyah {
  verseKey: string;
  surahName: string;
  ayahNumber: number;
  text: string;
}

interface Props {
  ayah: ShareableAyah;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type CardStyleId = 'emerald' | 'parchment' | 'obsidian' | 'navy';

const CARD_STYLES: Record<
  CardStyleId,
  { label: string; bg1: string; bg2: string; text: string; accent: string; border: string }
> = {
  emerald: {
    label: 'زمردي ملكي',
    bg1: '#0b3b24',
    bg2: '#155d3b',
    text: '#faf6ec',
    accent: '#e8c76b',
    border: 'rgba(232, 199, 107, 0.45)',
  },
  navy: {
    label: 'كحلي وذهبي',
    bg1: '#0e1f3a',
    bg2: '#1b355c',
    text: '#f8f5ec',
    accent: '#e6c56e',
    border: 'rgba(230, 197, 110, 0.45)',
  },
  parchment: {
    label: 'مخطوطة ورقية',
    bg1: '#fbf5e6',
    bg2: '#efe3c6',
    text: '#2d2418',
    accent: '#9a7420',
    border: 'rgba(154, 116, 32, 0.45)',
  },
  obsidian: {
    label: 'قيام ليلي',
    bg1: '#0d1110',
    bg2: '#1a2520',
    text: '#f1f4f1',
    accent: '#5ad19a',
    border: 'rgba(90, 209, 154, 0.4)',
  },
};

function wrapArabicLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export default function AyahCardModal({ ayah, onClose, onNotify }: Props) {
  const [styleId, setStyleId] = useState<CardStyleId>('emerald');
  const style = CARD_STYLES[styleId];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const downloadPng = () => {
    const canvas = document.createElement('canvas');
    const W = 1080;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, style.bg1);
    grad.addColorStop(1, style.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = style.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(64, 64, W - 128, H - 128);

    ctx.save();
    ctx.translate(W / 2, 130);
    ctx.strokeStyle = style.accent;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7;
    ctx.strokeRect(-14, -14, 28, 28);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-14, -14, 28, 28);
    ctx.restore();

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = ayah.text.length > 260 ? 38 : ayah.text.length > 140 ? 46 : 56;
    ctx.font = `400 ${fontSize}px "Amiri Quran", "Amiri", serif`;
    ctx.fillStyle = style.text;

    const fullText = `${ayah.text} ﴿${toArabicDigits(ayah.ayahNumber)}﴾`;
    const lines = wrapArabicLines(ctx, fullText, W - 210);
    const lineHeight = fontSize * 1.95;
    const totalH = lines.length * lineHeight;
    let y = H / 2 - totalH / 2 + lineHeight / 2 - 16;
    for (const ln of lines) {
      ctx.fillText(ln, W / 2, y);
      y += lineHeight;
    }

    ctx.strokeStyle = style.accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 110, H - 205);
    ctx.lineTo(W / 2 + 110, H - 205);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.font = '600 32px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillStyle = style.accent;
    ctx.fillText(`سورة ${ayah.surahName} • الآية ${toArabicDigits(ayah.ayahNumber)}`, W / 2, H - 150);

    ctx.font = '400 22px "IBM Plex Sans Arabic", sans-serif';
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = style.text;
    ctx.fillText(BRAND.cardWatermark, W / 2, H - 98);
    ctx.globalAlpha = 1;

    const link = document.createElement('a');
    link.download = `ayah-${ayah.verseKey.replace(':', '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify('تم حفظ بطاقة الآية بصيغة PNG عالية الدقة');
  };

  const copyText = async () => {
    const text = `${ayah.text} ﴿${toArabicDigits(ayah.ayahNumber)}﴾\n— سورة ${ayah.surahName}، الآية ${toArabicDigits(
      ayah.ayahNumber
    )}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    onNotify('تم نسخ نص الآية مع مرجعها');
  };

  return (
    <div className="modal-backdrop sheet-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card bottom-sheet share-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />
        <div className="modal-head">
          <div className="modal-title-group">
            <span className="modal-icon">
              <IconShare size={18} />
            </span>
            <div>
              <h3>استوديو بطاقة الآية</h3>
              <span className="hint small">صمّم بطاقة فاخرة جاهزة للمشاركة</span>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <IconClose size={18} />
          </button>
        </div>

        <div className="style-pills">
          {(Object.keys(CARD_STYLES) as CardStyleId[]).map((id) => (
            <button
              key={id}
              type="button"
              className={styleId === id ? 'pill active' : 'pill'}
              onClick={() => setStyleId(id)}
            >
              {CARD_STYLES[id].label}
            </button>
          ))}
        </div>

        <div
          className="ayah-card-preview"
          style={{
            background: `linear-gradient(135deg, ${style.bg1}, ${style.bg2})`,
            color: style.text,
            borderColor: style.border,
          }}
        >
          <div className="ayah-card-inner" style={{ borderColor: style.border }}>
            <p className="ayah-card-verse">
              {ayah.text} <span style={{ color: style.accent }}>﴿{toArabicDigits(ayah.ayahNumber)}﴾</span>
            </p>
            <div className="ayah-card-divider" style={{ background: style.accent }} />
            <div className="ayah-card-ref" style={{ color: style.accent }}>
              سورة {ayah.surahName} • الآية {toArabicDigits(ayah.ayahNumber)}
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={downloadPng}>
            <IconDownload size={16} /> تحميل البطاقة (PNG)
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void copyText()}>
            <IconCopy size={16} /> نسخ النص
          </button>
        </div>
      </div>
    </div>
  );
}
