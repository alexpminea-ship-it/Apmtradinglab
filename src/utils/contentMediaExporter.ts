import {
  FORMAT_DIMENSIONS,
  type ContentVariant,
  type GeneratedContentPackage,
} from './socialBotSquadEngine';

export interface RenderFrameOptions {
  showSafeGuides?: boolean;
  slideIndex?: number;
  elapsedSec?: number;
}

function drawGoldCrownLogo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const grad = ctx.createLinearGradient(-32, -22, 32, 22);
  grad.addColorStop(0, '#F5D77F');
  grad.addColorStop(0.5, '#D4AF37');
  grad.addColorStop(1, '#B68A1E');

  // Obsidian medallion ring
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#08090C';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = grad;
  ctx.stroke();

  // Geometric Crown path
  ctx.beginPath();
  ctx.moveTo(-20, 12);
  ctx.lineTo(-22, -10);
  ctx.lineTo(-10, 0);
  ctx.lineTo(0, -16);
  ctx.lineTo(10, 0);
  ctx.lineTo(22, -10);
  ctx.lineTo(20, 12);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Base bar
  ctx.fillRect(-20, 14, 40, 4);
  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawInstagramSafeGuides(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  isReelOrStory: boolean
) {
  const padX = Math.round(width * 0.075);
  const topPad = Math.round(height * (isReelOrStory ? 0.14 : 0.105));
  const bottomPad = Math.round(height * (isReelOrStory ? 0.21 : 0.135));

  ctx.save();
  ctx.strokeStyle = 'rgba(245, 215, 127, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(
    padX,
    topPad,
    width - padX * 2,
    height - topPad - bottomPad
  );

  ctx.fillStyle = 'rgba(245, 215, 127, 0.85)';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('IG SAFE AREA MARGIN', padX + 12, topPad - 12);
  ctx.restore();
}

function drawLuxuryBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  // Deep obsidian base #050507
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, width, height);

  // Subtle top radial gold aura
  const aura = ctx.createRadialGradient(
    width * 0.5,
    height * 0.16,
    20,
    width * 0.5,
    height * 0.16,
    width * 0.85
  );
  aura.addColorStop(0, 'rgba(212, 175, 55, 0.18)');
  aura.addColorStop(0.5, 'rgba(182, 138, 30, 0.05)');
  aura.addColorStop(1, 'rgba(5, 5, 7, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);

  // Outer luxury hairline frame
  const inset = Math.round(width * 0.036);
  const frameGrad = ctx.createLinearGradient(0, 0, width, height);
  frameGrad.addColorStop(0, 'rgba(245, 215, 127, 0.65)');
  frameGrad.addColorStop(0.5, 'rgba(212, 175, 55, 0.25)');
  frameGrad.addColorStop(1, 'rgba(182, 138, 30, 0.65)');
  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = 2;
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
}

export function drawContentSlideFrame(
  canvas: HTMLCanvasElement,
  pkg: GeneratedContentPackage,
  variant: ContentVariant,
  options: RenderFrameOptions = {}
) {
  const dims = FORMAT_DIMENSIONS[pkg.contentType];
  if (canvas.width !== dims.width) canvas.width = dims.width;
  if (canvas.height !== dims.height) canvas.height = dims.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { width, height } = dims;
  const isVertical916 = pkg.contentType === 'reel' || pkg.contentType === 'story';

  drawLuxuryBackground(ctx, width, height);

  const safeX = Math.round(width * 0.085);
  const contentW = width - safeX * 2;
  const headerY = isVertical916 ? Math.round(height * 0.175) : Math.round(height * 0.14);

  // Top Brand Crown + APM TRADING LAB
  drawGoldCrownLogo(ctx, safeX + 34, headerY, isVertical916 ? 0.92 : 1);
  ctx.fillStyle = '#F5D77F';
  ctx.font = `700 ${isVertical916 ? 24 : 26}px sans-serif`;
  ctx.fillText('APM TRADING LAB', safeX + 82, headerY + 8);

  // Format / Slide Counter Top Right
  const slideIdx = Math.max(0, options.slideIndex ?? 0);
  const totalSlides = variant.slides?.length ?? 1;
  const topRightLabel =
    pkg.contentType === 'carousel'
      ? `${String(slideIdx + 1).padStart(2, '0')} / ${String(totalSlides).padStart(2, '0')}`
      : pkg.contentType.toUpperCase();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#D4AF37';
  ctx.font = `700 ${isVertical916 ? 22 : 24}px monospace`;
  ctx.fillText(topRightLabel, width - safeX, headerY + 8);
  ctx.textAlign = 'left';

  // Determine Copy Content (Reel Frame vs Carousel Slide vs Post vs Story)
  let kicker = pkg.topicOrSymbol.toUpperCase();
  let headline = variant.hook;
  let bodyText = variant.subtitle;
  let progressPct = 0;

  if (pkg.contentType === 'reel' && variant.reelScript && variant.reelScript.length > 0) {
    const t = Math.max(0, Math.min(11.99, options.elapsedSec ?? 0));
    const activeBeat =
      variant.reelScript.find((b) => t >= b.startSec && t < b.endSec) ??
      variant.reelScript[0];
    const beatIndex = variant.reelScript.indexOf(activeBeat);
    kicker = `FRAME ${beatIndex + 1} · ${activeBeat.secondRange}`;
    headline = activeBeat.visualText;
    bodyText = activeBeat.action;
    progressPct = Math.min(1, t / 12);
  } else if (pkg.contentType === 'carousel' && variant.slides && variant.slides[slideIdx]) {
    const sl = variant.slides[slideIdx];
    kicker = sl.highlight.toUpperCase();
    headline = sl.heading;
    bodyText = sl.body;
  } else if (pkg.contentType === 'story') {
    kicker = 'DAILY DISCIPLINE POLL · 12:30 CET';
    headline = variant.hook;
    bodyText = variant.subtitle;
  }

  // Subtle gold divider rule
  const ruleY = headerY + 56;
  const ruleGrad = ctx.createLinearGradient(safeX, ruleY, width - safeX, ruleY);
  ruleGrad.addColorStop(0, '#D4AF37');
  ruleGrad.addColorStop(1, 'rgba(212, 175, 55, 0.08)');
  ctx.strokeStyle = ruleGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(safeX, ruleY);
  ctx.lineTo(width - safeX, ruleY);
  ctx.stroke();

  // Kicker
  const kickerY = ruleY + 52;
  ctx.fillStyle = '#D4AF37';
  ctx.font = `700 ${isVertical916 ? 20 : 22}px monospace`;
  ctx.fillText(kicker, safeX, kickerY);

  // Main Headline (Large high-contrast off-white #F8F6F0)
  const headlineFontSize =
    pkg.contentType === 'reel'
      ? 52
      : pkg.contentType === 'story'
        ? 56
        : 54;
  ctx.font = `800 ${headlineFontSize}px sans-serif`;
  ctx.fillStyle = '#F8F6F0';
  const headLines = wrapLines(ctx, headline, contentW).slice(0, 5);
  let cursorY = kickerY + 72;
  const lineH = Math.round(headlineFontSize * 1.24);
  for (const line of headLines) {
    ctx.fillText(line, safeX, cursorY);
    cursorY += lineH;
  }

  // Body / Telemetry Box
  const bodyY = cursorY + 26;
  ctx.font = `500 ${isVertical916 ? 26 : 30}px sans-serif`;
  ctx.fillStyle = '#C8C4BA';
  const bodyLines = wrapLines(ctx, bodyText, contentW).slice(0, 5);
  for (const line of bodyLines) {
    ctx.fillText(line, safeX, bodyY + bodyLines.indexOf(line) * 40);
  }

  // Story Interactive Poll Box preview
  if (pkg.contentType === 'story') {
    const pollY = Math.round(height * 0.56);
    const pollH = 210;
    ctx.fillStyle = '#0D1017';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(safeX, pollY, contentW, pollH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F5D77F';
    ctx.font = '700 28px sans-serif';
    ctx.textAlign = 'center';
    const qLines = wrapLines(ctx, variant.pollQuestion, contentW - 64).slice(0, 2);
    qLines.forEach((ql, qi) => {
      ctx.fillText(ql, width / 2, pollY + 56 + qi * 36);
    });

    const btnW = (contentW - 72) / 2;
    variant.pollOptions.forEach((opt, oi) => {
      const bx = safeX + 24 + oi * (btnW + 24);
      const by = pollY + 126;
      ctx.fillStyle = oi === 0 ? '#D4AF37' : '#181C26';
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, 56, 14);
      ctx.fill();
      ctx.fillStyle = oi === 0 ? '#050507' : '#F8F6F0';
      ctx.font = '700 22px sans-serif';
      ctx.fillText(opt.slice(0, 22), bx + btnW / 2, by + 35);
    });
    ctx.textAlign = 'left';
  }

  // Reel Animated Timeline Bar
  if (pkg.contentType === 'reel') {
    const barY = Math.round(height * 0.72);
    ctx.fillStyle = 'rgba(212, 175, 55, 0.2)';
    ctx.fillRect(safeX, barY, contentW, 8);
    const goldBar = ctx.createLinearGradient(safeX, barY, width - safeX, barY);
    goldBar.addColorStop(0, '#F5D77F');
    goldBar.addColorStop(1, '#B68A1E');
    ctx.fillStyle = goldBar;
    ctx.fillRect(safeX, barY, Math.max(24, contentW * progressPct), 8);
  }

  // Footer: CTA Pill Button + Source Provenance + Disclaimer (inside IG Safe Zone)
  const footerBaseY = isVertical916
    ? Math.round(height * 0.78)
    : Math.round(height * 0.84);

  // Gold Gradient CTA Bar
  const ctaGrad = ctx.createLinearGradient(safeX, footerBaseY - 46, width - safeX, footerBaseY);
  ctaGrad.addColorStop(0, '#F5D77F');
  ctaGrad.addColorStop(0.5, '#D4AF37');
  ctaGrad.addColorStop(1, '#B68A1E');

  ctx.fillStyle = ctaGrad;
  ctx.beginPath();
  ctx.roundRect(safeX, footerBaseY - 48, contentW, 58, 12);
  ctx.fill();

  ctx.fillStyle = '#050507';
  ctx.font = `800 ${isVertical916 ? 22 : 24}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(variant.ctaText, width / 2, footerBaseY - 11);
  ctx.textAlign = 'left';

  // Provenance + Disclaimer
  ctx.fillStyle = '#9C9A94';
  ctx.font = `500 ${isVertical916 ? 15 : 17}px sans-serif`;
  const sourceLine = `Source: ${pkg.provenance.sourceLabel.slice(0, 58)} · ${pkg.provenance.dataKind === 'REAL_SITE_DATA' ? 'Live Telemetry' : 'Didactic Data'}`;
  ctx.fillText(sourceLine, safeX, footerBaseY + 34);

  const discLines = wrapLines(ctx, variant.disclaimer, contentW).slice(0, 2);
  ctx.fillStyle = '#7C7A74';
  ctx.font = `400 ${isVertical916 ? 14 : 15}px sans-serif`;
  discLines.forEach((dl, di) => {
    ctx.fillText(dl, safeX, footerBaseY + 58 + di * 20);
  });

  if (options.showSafeGuides) {
    drawInstagramSafeGuides(ctx, width, height, isVertical916);
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportSingleImagePng(
  pkg: GeneratedContentPackage,
  variant: ContentVariant,
  slideIndex = 0
): Promise<string> {
  const canvas = document.createElement('canvas');
  drawContentSlideFrame(canvas, pkg, variant, {
    slideIndex,
    showSafeGuides: false,
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Impossibile esportare PNG dal canvas.'));
    }, 'image/png');
  });

  const safeSlug = pkg.topicOrSymbol.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 28);
  const suffix =
    pkg.contentType === 'carousel'
      ? `_Slide_${String(slideIndex + 1).padStart(2, '0')}`
      : '';
  const filename = `APM_${pkg.contentType}_${safeSlug}${suffix}.png`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function exportAllCarouselSlidesPng(
  pkg: GeneratedContentPackage,
  variant: ContentVariant
): Promise<string[]> {
  const total = variant.slides?.length ?? 1;
  const filenames: string[] = [];
  for (let i = 0; i < total; i++) {
    const name = await exportSingleImagePng(pkg, variant, i);
    filenames.push(name);
    // Small stagger so Chrome/Safari allows multi-file downloads cleanly
    await new Promise((r) => window.setTimeout(r, 180));
  }
  return filenames;
}

export async function exportReelVideoFile(
  pkg: GeneratedContentPackage,
  variant: ContentVariant,
  onProgress?: (pct: number) => void
): Promise<{ filename: string; mimeType: string; width: number; height: number; durationSec: number }> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder non supportato da questo browser.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1280;

  const preferredMime = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ].find((m) => MediaRecorder.isTypeSupported(m));

  if (!preferredMime) {
    throw new Error('Nessun codec video compatibile trovato nel browser.');
  }

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: preferredMime,
    videoBitsPerSecond: 4_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const durationSec = 12;
  const fps = 30;
  const totalFrames = durationSec * fps;

  const finishedPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: preferredMime }));
    };
  });

  recorder.start(250);

  for (let frame = 0; frame <= totalFrames; frame++) {
    const elapsedSec = (frame / totalFrames) * durationSec;
    drawContentSlideFrame(canvas, pkg, variant, {
      elapsedSec,
      showSafeGuides: false,
    });
    if (onProgress && frame % 6 === 0) {
      onProgress(Math.round((frame / totalFrames) * 100));
    }
    await new Promise((r) => window.setTimeout(r, 1000 / fps));
  }

  recorder.stop();
  const videoBlob = await finishedPromise;
  stream.getTracks().forEach((t) => t.stop());

  const ext = preferredMime.includes('mp4') ? 'mp4' : 'webm';
  const safeSlug = pkg.topicOrSymbol.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 28);
  const filename = `APM_Reel_9x16_${safeSlug}.${ext}`;
  triggerBlobDownload(videoBlob, filename);

  return {
    filename,
    mimeType: preferredMime,
    width: 720,
    height: 1280,
    durationSec,
  };
}

export function exportCopyPasteTextKit(
  pkg: GeneratedContentPackage,
  variant: ContentVariant
): string {
  const txt = [
    '====================================================',
    'APM TRADING LAB — CONTENT STUDIO KIT (MANUAL POST)',
    '====================================================',
    `Format: ${pkg.contentType.toUpperCase()} (${FORMAT_DIMENSIONS[pkg.contentType].ratioLabel})`,
    `Scheduled Slot: ${pkg.scheduledSlotCet} (${pkg.scheduledForIso.slice(0, 10)})`,
    `Source Provenance: ${pkg.provenance.sourceLabel}`,
    `Data Kind: ${pkg.provenance.dataKind}`,
    `Retrieved At: ${pkg.provenance.retrievedAtIso}`,
    '',
    '--- 1. HOOK (FRAME 1 / SLIDE 1) ---',
    variant.hook,
    '',
    '--- 2. CAPTION (ENGLISH) ---',
    variant.caption,
    '',
    '--- 3. PINNED COMMENT ---',
    variant.pinnedComment,
    '',
    '--- 4. HASHTAGS ---',
    variant.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' '),
    '',
    '--- 5. STORY POLL ---',
    `Question: ${variant.pollQuestion}`,
    `Options: ${variant.pollOptions[0]} | ${variant.pollOptions[1]}`,
    '',
    '--- 6. REPLY TEMPLATES ---',
    ...variant.commentReplies.map(
      (r, idx) => `${idx + 1}. Comment: "${r.comment}"\n   Reply: "${r.reply}"`
    ),
    '',
    '--- 7. AUDIO NOTE ---',
    variant.audioNote,
    '',
    '--- 8. COMPLIANCE DISCLAIMER ---',
    variant.disclaimer,
    '====================================================',
  ].join('\n');

  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  const safeSlug = pkg.topicOrSymbol.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 28);
  const filename = `APM_CopyKit_${pkg.contentType}_${safeSlug}.txt`;
  triggerBlobDownload(blob, filename);
  return filename;
}
