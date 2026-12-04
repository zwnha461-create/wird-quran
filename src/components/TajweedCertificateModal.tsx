// ─── شهادة إتمام دورة التجويد — توليد بطاقة عالية الدقة PNG للتحميل ───────────
import { useEffect, useRef, useState } from 'react';
import { BRAND } from '../config/brand';
import { toArabicDigits } from '../lib/store';
import { IconAward, IconCheck, IconClose, IconDownload } from './Icons';

interface Props {
  completedCount: number;
  totalLessons: number;
  avgScore: number;
  learnerName: string;
  onSaveName: (name: string) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export default function TajweedCertificateModal({
  completedCount,
  totalLessons,
  avgScore,
  learnerName,
  onSaveName,
  onClose,
  onNotify,
}: Props) {
  const [nameInput, setNameInput] = useState(learnerName || '');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pct = Math.round((completedCount / Math.max(1, totalLessons)) * 100);
  const isFullGraduate = completedCount >= totalLessons;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1200;
    const H = 840;
    canvas.width = W;
    canvas.height = H;

    // خلفية ورقية دافئة
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#faf8f4');
    bg.addColorStop(1, '#f1ebe0');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // إطار خارجي أخضر سرو + برونز
    ctx.strokeStyle = '#1f4e46';
    ctx.lineWidth = 10;
    ctx.strokeRect(32, 32, W - 64, H - 64);

    ctx.strokeStyle = '#b6894a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(52, 52, W - 104, H - 104);

    // زخرفة علوية بسيطة
    ctx.fillStyle = '#1f4e46';
    ctx.font = '700 24px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.direction = 'rtl';
    ctx.fillText(`أكاديمية التجويد • ${BRAND.name}`, W / 2, 128);

    ctx.fillStyle = '#b6894a';
    ctx.font = '700 46px "Amiri", Georgia, serif';
    ctx.fillText(isFullGraduate ? 'شهادة إتمام وإتقان علم التجويد' : 'شهادة تقدّم في دورة التجويد', W / 2, 206);

    // خط فاصل ذهبي
    ctx.strokeStyle = '#b6894a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 180, 236);
    ctx.lineTo(W / 2 + 180, 236);
    ctx.stroke();

    ctx.fillStyle = '#5c6662';
    ctx.font = '500 24px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText('تشهد المنصة بأن الطالب / الطالبة:', W / 2, 304);

    ctx.fillStyle = '#1b2421';
    ctx.font = '700 48px "Amiri", Georgia, serif';
    ctx.fillText(nameInput.trim() || 'قارئ القرآن الكريم', W / 2, 384);

    ctx.fillStyle = '#384641';
    ctx.font = '500 25px "IBM Plex Sans Arabic", sans-serif';
    const bodyLine = isFullGraduate
      ? 'قد أتمّ بنجاح جميع مستويات دورة التجويد الشاملة (برواية حفص عن عاصم من طريق الشاطبية)'
      : `قد أنجز ${toArabicDigits(completedCount)} من أصل ${toArabicDigits(totalLessons)} درسًا (${toArabicDigits(pct)}٪) في دورة التجويد الشاملة`;
    ctx.fillText(bodyLine, W / 2, 464);

    ctx.fillStyle = '#1f4e46';
    ctx.font = '700 26px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(
      avgScore > 0
        ? `متوسط اختبارات الإتقان: ${toArabicDigits(avgScore)}٪`
        : 'نسأل الله أن يرزقنا تلاوة كتابه حق تلاوته',
      W / 2,
      532
    );

    const dateStr = new Date().toLocaleDateString('ar', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    ctx.fillStyle = '#6f7874';
    ctx.font = '500 20px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(`تاريخ الإصدار: ${dateStr}`, W / 2, 690);
    ctx.fillText('«خَيْرُكُمْ مَنْ تَعَلَّمَ القُرْآنَ وَعَلَّمَهُ»', W / 2, 742);
  }, [completedCount, totalLessons, avgScore, nameInput, isFullGraduate, pct]);

  const downloadPng = () => {
    const trimmed = nameInput.trim();
    if (trimmed) onSaveName(trimmed);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `tajweed-certificate-${Date.now()}.png`;
    a.click();
    onNotify('تم حفظ شهادة التجويد بنجاح');
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card cert-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <div className="row" style={{ marginTop: 0 }}>
            <IconAward size={20} />
            <h3>{isFullGraduate ? 'شهادة الإتقان الكاملة' : 'شهادة التقدّم في التجويد'}</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق">
            <IconClose size={18} />
          </button>
        </div>

        <label className="field-label">
          <span>الاسم الظاهر على الشهادة</span>
          <input
            type="text"
            className="text-input"
            placeholder="اكتب اسمك هنا..."
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            maxLength={50}
          />
        </label>

        <div className="cert-preview-wrap">
          <canvas ref={canvasRef} className="cert-canvas" />
        </div>

        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="hint small">
            <IconCheck size={14} /> {toArabicDigits(completedCount)} / {toArabicDigits(totalLessons)} درس مكتمل
          </span>
          <button type="button" className="btn btn-primary" onClick={downloadPng}>
            <IconDownload size={16} /> تحميل الشهادة (PNG)
          </button>
        </div>
      </div>
    </div>
  );
}
