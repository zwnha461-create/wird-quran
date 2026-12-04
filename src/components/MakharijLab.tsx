// ─── مختبر مخارج الحروف التفاعلي — خريطة تشريحية متجهية SVG ───────────────────
import { useState } from 'react';
import { MAKHARIJ_ZONES, type MakhrajZone } from '../data/tajweedTypes';

export default function MakharijLab() {
  const [activeId, setActiveId] = useState<MakhrajZone['id']>('lisan');
  const active = MAKHARIJ_ZONES.find((z) => z.id === activeId) ?? MAKHARIJ_ZONES[0];

  const zoneFill = (id: MakhrajZone['id'], color: string) =>
    activeId === id ? color : 'color-mix(in srgb, var(--text) 12%, transparent)';

  const zoneOpacity = (id: MakhrajZone['id']) => (activeId === id ? 0.92 : 0.45);

  return (
    <div className="makharij-lab">
      <div className="makharij-pills" role="tablist" aria-label="المخارج العامة الخمسة">
        {MAKHARIJ_ZONES.map((z) => (
          <button
            key={z.id}
            type="button"
            role="tab"
            aria-selected={activeId === z.id}
            className={activeId === z.id ? 'pill active' : 'pill'}
            onClick={() => setActiveId(z.id)}
          >
            <span className="makhraj-dot" style={{ background: z.color }} />
            {z.name}
          </button>
        ))}
      </div>

      <div className="makharij-grid">
        {/* رسم تشريحي مبسّط وأنيق لجهاز النطق */}
        <div className="makharij-diagram-card">
          <svg
            viewBox="0 0 320 260"
            className="makharij-svg"
            role="img"
            aria-label="خريطة مخارج الحروف العامة الخمسة"
          >
            {/* الإطار الخارجي للرأس والرقبة */}
            <path
              d="M92 22 C162 12, 232 36, 248 92 C258 124, 244 152, 238 176 L236 244 L144 244 L144 208 C118 206, 98 194, 92 176 C84 158, 72 156, 76 144 C78 136, 84 132, 74 126 C64 118, 66 106, 80 96 C72 80, 74 44, 92 22 Z"
              fill="var(--surface-2)"
              stroke="var(--border)"
              strokeWidth="2"
            />

            {/* ١) الخيشوم (تجويف الأنف) */}
            <path
              d="M84 92 C110 72, 152 68, 178 86 C188 94, 188 108, 174 110 C148 106, 114 108, 86 108 Z"
              fill={zoneFill('khayshum', '#9333ea')}
              fillOpacity={zoneOpacity('khayshum')}
              stroke="#9333ea"
              strokeWidth={activeId === 'khayshum' ? 2.4 : 1.2}
              className="makhraj-hit"
              onClick={() => setActiveId('khayshum')}
            />

            {/* ٢) الجوف (الخلاء داخل الفم والحلق) */}
            <path
              d="M112 120 C142 114, 178 116, 198 134 C208 148, 206 184, 194 214 L176 214 C182 184, 182 156, 174 142 C156 132, 128 132, 110 138 Z"
              fill={zoneFill('jawf', '#2563eb')}
              fillOpacity={zoneOpacity('jawf')}
              stroke="#2563eb"
              strokeWidth={activeId === 'jawf' ? 2.4 : 1.2}
              className="makhraj-hit"
              onClick={() => setActiveId('jawf')}
            />

            {/* ٣) الحلق (الممر الخلفي بين الحنجرة وجذر اللسان) */}
            <path
              d="M196 142 C214 148, 220 176, 214 236 L190 236 C196 196, 196 164, 188 148 Z"
              fill={zoneFill('halq', '#0d9488')}
              fillOpacity={zoneOpacity('halq')}
              stroke="#0d9488"
              strokeWidth={activeId === 'halq' ? 2.4 : 1.2}
              className="makhraj-hit"
              onClick={() => setActiveId('halq')}
            />

            {/* ٤) اللسان */}
            <path
              d="M106 150 C130 138, 168 138, 184 156 C192 168, 188 190, 172 194 C146 196, 116 182, 102 164 C98 158, 100 153, 106 150 Z"
              fill={zoneFill('lisan', '#1f4e46')}
              fillOpacity={zoneOpacity('lisan')}
              stroke="#1f4e46"
              strokeWidth={activeId === 'lisan' ? 2.4 : 1.2}
              className="makhraj-hit"
              onClick={() => setActiveId('lisan')}
            />

            {/* ٥) الشفتان */}
            <ellipse
              cx="84"
              cy="142"
              rx="14"
              ry="17"
              fill={zoneFill('shafatan', '#b6894a')}
              fillOpacity={zoneOpacity('shafatan')}
              stroke="#b6894a"
              strokeWidth={activeId === 'shafatan' ? 2.4 : 1.2}
              className="makhraj-hit"
              onClick={() => setActiveId('shafatan')}
            />

            {/* تسميات واضحة مباشرة على الخريطة */}
            <text x="140" y="60" textAnchor="middle" className="makhraj-svg-label">
              الخيشوم
            </text>
            <text x="38" y="146" textAnchor="middle" className="makhraj-svg-label">
              الشفتان
            </text>
            <text x="146" y="172" textAnchor="middle" className="makhraj-svg-label on-fill">
              اللسان
            </text>
            <text x="268" y="186" textAnchor="middle" className="makhraj-svg-label">
              الحلق
            </text>
            <text x="268" y="122" textAnchor="middle" className="makhraj-svg-label">
              الجوف
            </text>
          </svg>
          <p className="hint small" style={{ textAlign: 'center', margin: '4px 0 0' }}>
            اضغط على أي منطقة في الرسم لاستكشاف مخارجها وحروفها
          </p>
        </div>

        {/* بطاقة تفاصيل المخرج المحدد */}
        <div className="makharij-detail-card">
          <div className="makharij-detail-head">
            <span className="makhraj-badge" style={{ background: active.color }}>
              {active.name}
            </span>
            <span className="hint small">{active.countLabel}</span>
          </div>
          <p className="makharij-summary">{active.summary}</p>
          <div className="makharij-sub-list">
            {active.subMakharij.map((sub) => (
              <div key={sub.title} className="makharij-sub-item">
                <strong>{sub.title}</strong>
                <div className="letter-chips">
                  {sub.letters.map((lt) => (
                    <span key={lt} className="letter-chip" style={{ borderColor: active.color, color: active.color }}>
                      {lt}
                    </span>
                  ))}
                </div>
                <p className="hint small">{sub.tip}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
