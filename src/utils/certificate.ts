import type { AppLanguage } from '../types/trading';

export const OFFICIAL_SITE_DISPLAY = 'apm-trading-lab.ai.studio';
export const OFFICIAL_SITE_URL = 'https://apm-trading-lab.ai.studio';
export const FOUNDER_FULL_NAME = 'Alexandru P. Minea';
export const FOUNDER_TITLE_IT = 'Fondatore · APM Trading Lab';
export const FOUNDER_TITLE_EN = 'Founder · APM Trading Lab';
export const FOUNDER_TITLE_ES = 'Fundador · APM Trading Lab';

const CERT_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface CertificateRenderData {
  studentName: string;
  certificateCode: string;
  issuedDateIso: string;
  completedLessons: number;
  totalLessons: number;
  passedQuizzes: number;
  totalQuizzes: number;
  visualQuizBestPct?: number;
  lang: AppLanguage;
}

/**
 * Deterministic verification code in format `APM-CERT-YYYY-XXXXXX`
 * derived from student identity and issue year.
 */
export function buildCertificateCode(
  studentName: string,
  userUid?: string | null,
  issuedDateIso?: string
): string {
  const year = (issuedDateIso || new Date().toISOString().slice(0, 10)).slice(0, 4);
  const seed = `${(userUid || '').trim().toLowerCase()}|${(studentName || 'studente').trim().toLowerCase()}|${year}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < seed.length; i += 1) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i * 7;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  let combined = ((h1 >>> 0) * 4294967296) + (h2 >>> 0);
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += CERT_ALPHABET[combined % CERT_ALPHABET.length];
    combined = Math.floor(combined / CERT_ALPHABET.length);
  }
  return `APM-CERT-${year}-${suffix}`;
}

export function formatCertificateDate(isoDate: string, lang: AppLanguage): string {
  const parsed = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const locale = lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'it-IT';
  return parsed.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function sanitizeCertificateFilename(studentName: string): string {
  const clean = (studentName || 'Studente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `Certificato-APM-Trading-Lab-${clean || 'Studente'}.png`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawFounderSignatureCanvas(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  baselineY: number
) {
  ctx.save();
  ctx.translate(centerX, baselineY);
  ctx.rotate((-2.4 * Math.PI) / 180);

  const grad = ctx.createLinearGradient(-220, 0, 220, 0);
  grad.addColorStop(0, '#C8A22B');
  grad.addColorStop(0.38, '#F8E49B');
  grad.addColorStop(0.68, '#E6C35A');
  grad.addColorStop(1, '#BD9420');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = grad;
  ctx.font = '400 66px "Great Vibes", "Brush Script MT", Georgia, serif';
  ctx.fillText(FOUNDER_FULL_NAME, 0, 0);

  // Tapered executive fountain-pen underline flourish
  const flourishGrad = ctx.createLinearGradient(-195, 0, 195, 0);
  flourishGrad.addColorStop(0, 'rgba(212, 175, 55, 0)');
  flourishGrad.addColorStop(0.22, 'rgba(245, 215, 127, 0.85)');
  flourishGrad.addColorStop(0.78, 'rgba(212, 175, 55, 0.7)');
  flourishGrad.addColorStop(1, 'rgba(212, 175, 55, 0)');

  ctx.fillStyle = flourishGrad;
  ctx.beginPath();
  ctx.moveTo(-195, 18);
  ctx.quadraticCurveTo(0, 3, 198, 15);
  ctx.quadraticCurveTo(2, 8.5, -195, 18);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawGoldSealCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle metallic glow ring
  const bg = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
  bg.addColorStop(0, 'rgba(212, 175, 55, 0.22)');
  bg.addColorStop(0.7, 'rgba(212, 175, 55, 0.08)');
  bg.addColorStop(1, 'rgba(212, 175, 55, 0.02)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Outer dashed seal teeth ring
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner crisp gold circles
  ctx.strokeStyle = 'rgba(245, 215, 127, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.7, 0, Math.PI * 2);
  ctx.stroke();

  // Center monogram
  ctx.fillStyle = '#F5D77F';
  ctx.font = `700 ${Math.round(radius * 0.34)}px Outfit, "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('APM', 0, -radius * 0.12);

  ctx.fillStyle = '#D4AF37';
  ctx.font = `600 ${Math.round(radius * 0.135)}px "JetBrains Mono", monospace`;
  ctx.fillText('ACADEMY', 0, radius * 0.2);

  ctx.fillStyle = '#9A9FA8';
  ctx.font = `500 ${Math.round(radius * 0.11)}px "JetBrains Mono", monospace`;
  ctx.fillText('VERIFICATO', 0, radius * 0.42);

  ctx.restore();
}

/**
 * Renders and downloads a high-resolution (2000×1414) PNG of the official
 * APM Trading Lab diploma signed by Alexandru P. Minea.
 */
export async function exportCertificateToPng(
  data: CertificateRenderData
): Promise<void> {
  if (typeof document === 'undefined') return;
  const W = 2000;
  const H = 1414;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Ensure calligraphic signature font is loaded before painting canvas
  if (typeof document.fonts?.load === 'function') {
    try {
      await Promise.race([
        document.fonts.load('400 66px "Great Vibes"'),
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ]);
    } catch {
      // fallback serif italic still renders cleanly
    }
  }

  const isEn = data.lang === 'en';
  const isEs = data.lang === 'es';
  const t = (it: string, en: string, es: string) => (isEn ? en : isEs ? es : it);

  // 1. Deep Obsidian Canvas Background
  ctx.fillStyle = '#06070A';
  ctx.fillRect(0, 0, W, H);

  // Warm ambient architectural spotlight at top center
  const topGlow = ctx.createRadialGradient(W / 2, 180, 40, W / 2, 260, 920);
  topGlow.addColorStop(0, 'rgba(212, 175, 55, 0.12)');
  topGlow.addColorStop(0.55, 'rgba(212, 175, 55, 0.03)');
  topGlow.addColorStop(1, 'rgba(6, 7, 10, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H);

  // 2. Architectural Double Frame & Corner Ticks
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(52, 52, W - 104, H - 104);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(74, 74, W - 148, H - 148);

  // Gold Corner L-Brackets
  const corners: Array<[number, number, number, number]> = [
    [52, 52, 1, 1],
    [W - 52, 52, -1, 1],
    [52, H - 52, 1, -1],
    [W - 52, H - 52, -1, -1],
  ];
  ctx.strokeStyle = '#F5D77F';
  ctx.lineWidth = 4;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 48);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 48, cy);
    ctx.stroke();
  }

  // 3. Brand Logo + Official Site Header
  const logoImg =
    (await loadImage('/assets/aistudio/apm-icon-crown.webp')) ??
    (await loadImage('/assets/aistudio/apm-trading-lab-avatar-1080.png'));

  if (logoImg) {
    const logoSize = 104;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(W / 2 - logoSize / 2, 114, logoSize, logoSize, 18);
    ctx.clip();
    ctx.drawImage(logoImg, W / 2 - logoSize / 2, 114, logoSize, logoSize);
    ctx.restore();

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(W / 2 - logoSize / 2, 114, logoSize, logoSize, 18);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8F6F0';
  ctx.font = '700 32px Outfit, "Plus Jakarta Sans", sans-serif';
  ctx.fillText('APM TRADING LAB', W / 2, 266);

  ctx.fillStyle = '#D4AF37';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(OFFICIAL_SITE_DISPLAY.toUpperCase(), W / 2, 300);

  // Subtle gold divider
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 220, 336);
  ctx.lineTo(W / 2 + 220, 336);
  ctx.stroke();

  // 4. Diploma Headline & Recipient Name
  ctx.fillStyle = '#F5D77F';
  ctx.font = '600 26px Outfit, "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    t(
      'CERTIFICATO DI COMPLETAMENTO ACCADEMIA',
      'ACADEMY COMPLETION CERTIFICATE',
      'CERTIFICADO DE FINALIZACIÓN DE ACADEMIA'
    ),
    W / 2,
    402
  );

  ctx.fillStyle = '#9A9FA8';
  ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    t('Si attesta che', 'This is to certify that', 'Se certifica que'),
    W / 2,
    476
  );

  const safeName = (data.studentName || 'Studente APM Trading Lab').trim();
  const nameFontSize = safeName.length > 28 ? 58 : safeName.length > 20 ? 72 : 84;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${nameFontSize}px Outfit, "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(safeName, W / 2, 574);

  // Underline beneath recipient name
  const nameRuleGrad = ctx.createLinearGradient(W / 2 - 360, 0, W / 2 + 360, 0);
  nameRuleGrad.addColorStop(0, 'rgba(212, 175, 55, 0)');
  nameRuleGrad.addColorStop(0.5, 'rgba(212, 175, 55, 0.75)');
  nameRuleGrad.addColorStop(1, 'rgba(212, 175, 55, 0)');
  ctx.strokeStyle = nameRuleGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 360, 610);
  ctx.lineTo(W / 2 + 360, 610);
  ctx.stroke();

  // 5. Achievement Description
  ctx.fillStyle = '#D4D7DE';
  ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    t(
      'ha superato con successo il percorso formativo completo Da Principiante a Esperto',
      'has successfully completed the full Beginner-to-Expert Trading Academy program',
      'ha completado con éxito el programa formativo completo De Principiante a Experto'
    ),
    W / 2,
    678
  );
  ctx.fillStyle = '#9A9FA8';
  ctx.font = '400 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    t(
      'Analisi tecnica multi-mercato, price action, gestione del rischio, piano operativo e disciplina sui mercati.',
      'Multi-market technical analysis, price action, risk management, trading plan, and execution discipline.',
      'Análisis técnico multimercado, acción del precio, gestión del riesgo, plan operativo y disciplina.'
    ),
    W / 2,
    720
  );

  // Metrics summary line
  const summaryParts = [
    `${data.completedLessons}/${data.totalLessons} ${t('Lezioni', 'Lessons', 'Lecciones')}`,
    `${data.passedQuizzes}/${data.totalQuizzes} ${t('Quiz Superati', 'Quizzes Passed', 'Cuestionarios')}`,
  ];
  if (typeof data.visualQuizBestPct === 'number') {
    summaryParts.push(`${t('Quiz Visivo', 'Visual Quiz', 'Quiz Visual')}: ${data.visualQuizBestPct}%`);
  }
  ctx.fillStyle = '#F5D77F';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText(summaryParts.join('  ·  '), W / 2, 788);

  // 6. Bottom 3-Column Authentication Footer
  const footerY = 1040;

  // Left Column: Date, Verification ID, Site
  ctx.textAlign = 'left';
  const leftX = 160;
  ctx.fillStyle = '#9A9FA8';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText(t('DATA DI RILASCIO', 'ISSUE DATE', 'FECHA DE EMISIÓN'), leftX, footerY - 38);
  ctx.fillStyle = '#F8F6F0';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(formatCertificateDate(data.issuedDateIso, data.lang), leftX, footerY - 4);

  ctx.fillStyle = '#9A9FA8';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText(t('ID CERTIFICATO', 'CERTIFICATE ID', 'ID CERTIFICADO'), leftX, footerY + 46);
  ctx.fillStyle = '#F5D77F';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(data.certificateCode, leftX, footerY + 76);

  ctx.fillStyle = '#9A9FA8';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText(`${t('SITO UFFICIALE', 'OFFICIAL SITE', 'SITIO OFICIAL')}: ${OFFICIAL_SITE_DISPLAY}`, leftX, footerY + 118);

  // Center Column: Embossed Gold Seal
  drawGoldSealCanvas(ctx, W / 2, footerY + 34, 102);

  // Right Column: Founder Calligraphic Signature + Printed Name & Title
  const rightCenterX = W - 360;
  drawFounderSignatureCanvas(ctx, rightCenterX, footerY + 2);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rightCenterX - 190, footerY + 34);
  ctx.lineTo(rightCenterX + 190, footerY + 34);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8F6F0';
  ctx.font = '600 24px Outfit, "Plus Jakarta Sans", sans-serif';
  ctx.fillText(FOUNDER_FULL_NAME, rightCenterX, footerY + 72);

  ctx.fillStyle = '#D4AF37';
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    t(FOUNDER_TITLE_IT, FOUNDER_TITLE_EN, FOUNDER_TITLE_ES),
    rightCenterX,
    footerY + 104
  );

  // 7. Quiet Educational Footer Line
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6B7280';
  ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    t(
      `Attestato formativo rilasciato da APM Trading Lab (${OFFICIAL_SITE_URL}) · Scopo esclusivamente didattico, nessuna consulenza finanziaria.`,
      `Educational completion certificate issued by APM Trading Lab (${OFFICIAL_SITE_URL}) · Educational purpose only, not financial advice.`,
      `Certificado formativo emitido por APM Trading Lab (${OFFICIAL_SITE_URL}) · Fines exclusivamente educativos, sin asesoramiento financiero.`
    ),
    W / 2,
    H - 106
  );

  // Trigger Download
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = sanitizeCertificateFilename(safeName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
