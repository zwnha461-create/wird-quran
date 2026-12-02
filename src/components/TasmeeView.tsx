import { useState } from 'react';
import { IconMic } from './Icons';

// قسم «التسميع»: تطبيق Tilawa الأصلي نفسه (من مستودع yazinsai/tilawa، commit 175f8f4)
// مبني من مصدره داخل خط النشر ومضمّن هنا كما هو — نفس المصحف المتحرك وحركات الصفحات
// والمتابعة كلمة كلمة. يُبنى في .github/workflows/deploy.yml ويُنشر تحت /tilawa/.
const TILAWA_URL = 'tilawa/ar/index.html';

export default function TasmeeView() {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="tsm-embed-wrap">
      <div className="tsm-embed-head">
        <span className="tsm-embed-title">
          <IconMic size={18} />
          التسميع — تلاوة
        </span>
        <a className="tsm-embed-open" href={TILAWA_URL} target="_blank" rel="noreferrer">
          فتح بملء الشاشة ↗
        </a>
      </div>
      {!loaded && <p className="tsm-embed-loading">جارٍ تحميل قسم التسميع…</p>}
      <iframe
        className="tsm-embed"
        src={TILAWA_URL}
        title="التسميع — Tilawa"
        allow="microphone"
        onLoad={() => setLoaded(true)}
      />
    </div>
  );
}
