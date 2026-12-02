import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import type { IntroPhaseState } from './RomanticScene3D';

interface IntroStageProps {
  lines: string[];
  anniversaryLabel?: string;
  isPaused: boolean;
  isMuted: boolean;
  isExiting: boolean;
  introPhaseRef: React.MutableRefObject<IntroPhaseState>;
  onToggleMute: () => void;
  onOpenEditor: () => void;
  onComplete: () => void;
}

interface MidgroundMote {
  id: number;
  xPct: number;
  yPct: number;
  size: number;
  kind: 'gold' | 'petal';
  rot: number;
  delay: number;
}

const MIDGROUND_MOTES: MidgroundMote[] = [
  { id: 1, xPct: 14, yPct: 22, size: 8, kind: 'gold', rot: 12, delay: 0 },
  { id: 2, xPct: 84, yPct: 20, size: 13, kind: 'petal', rot: -28, delay: 0.2 },
  { id: 3, xPct: 20, yPct: 74, size: 12, kind: 'petal', rot: 36, delay: 0.35 },
  { id: 4, xPct: 79, yPct: 72, size: 7, kind: 'gold', rot: 0, delay: 0.1 },
  { id: 5, xPct: 10, yPct: 48, size: 11, kind: 'petal', rot: 54, delay: 0.45 },
  { id: 6, xPct: 90, yPct: 46, size: 8, kind: 'gold', rot: 18, delay: 0.25 },
  { id: 7, xPct: 32, yPct: 16, size: 6, kind: 'gold', rot: 0, delay: 0.4 },
  { id: 8, xPct: 68, yPct: 15, size: 12, kind: 'petal', rot: -42, delay: 0.15 },
  { id: 9, xPct: 30, yPct: 84, size: 7, kind: 'gold', rot: 0, delay: 0.5 },
  { id: 10, xPct: 72, yPct: 83, size: 14, kind: 'petal', rot: 22, delay: 0.3 },
  { id: 11, xPct: 48, yPct: 12, size: 10, kind: 'petal', rot: -15, delay: 0.2 },
  { id: 12, xPct: 54, yPct: 87, size: 6, kind: 'gold', rot: 0, delay: 0.4 },
];

const RIBBON_SPARKLES = [
  { id: 1, x: '22%', y: '28%', sx: '-28px', sy: '-24px', delay: '0s' },
  { id: 2, x: '50%', y: '18%', sx: '0px', sy: '-32px', delay: '0.08s' },
  { id: 3, x: '78%', y: '28%', sx: '28px', sy: '-24px', delay: '0.14s' },
  { id: 4, x: '87%', y: '52%', sx: '32px', sy: '8px', delay: '0.2s' },
  { id: 5, x: '72%', y: '78%', sx: '22px', sy: '24px', delay: '0.26s' },
  { id: 6, x: '50%', y: '88%', sx: '0px', sy: '30px', delay: '0.32s' },
  { id: 7, x: '28%', y: '78%', sx: '-22px', sy: '24px', delay: '0.22s' },
  { id: 8, x: '13%', y: '52%', sx: '-32px', sy: '8px', delay: '0.12s' },
];

const HEART_RIBBON_PATH =
  'M 210 248 C 122 198, 36 142, 36 84 C 36 40, 74 16, 118 16 C 156 16, 190 40, 210 72 C 230 40, 264 16, 302 16 C 346 16, 384 40, 384 84 C 384 142, 298 198, 210 248 Z';

export const IntroStage: React.FC<IntroStageProps> = ({
  lines,
  anniversaryLabel,
  isPaused,
  isMuted,
  isExiting,
  introPhaseRef,
  onToggleMute,
  onOpenEditor,
  onComplete,
}) => {
  const safeLines = useMemo(() => {
    const cleaned = lines.map((l) => l.trim()).filter(Boolean);
    return cleaned.length > 0
      ? cleaned
      : [
          'Giữa thế giới rộng lớn ngoài kia...',
          'Có một người khiến mọi khoảnh khắc của Bi trở nên dịu dàng...',
          '60 giây này, Bi dành trọn vẹn cho vợ yêu ❤️',
        ];
  }, [lines]);

  // Tổng thời lượng Phân cảnh Dạo đầu Điện ảnh (8.5–9.8 giây cho 3 nhịp cảm xúc nối tiếp)
  const totalIntroMs = useMemo(() => {
    if (safeLines.length === 1) return 8000;
    if (safeLines.length === 2) return 8400;
    if (safeLines.length === 3) return 9200;
    return Math.min(10000, Math.max(8800, safeLines.length * 2600));
  }, [safeLines.length]);

  const convergeStartMs = totalIntroMs - 1050;

  const [elapsedIntroMs, setElapsedIntroMs] = useState<number>(0);
  const [manualSkipConverging, setManualSkipConverging] = useState<boolean>(false);

  const elapsedIntroRef = useRef<number>(0);
  const lastFrameRef = useRef<number | null>(null);
  const completedRef = useRef<boolean>(false);
  const skipTimerRef = useRef<number | null>(null);
  const heartPathRef = useRef<SVGPathElement | null>(null);
  const sparkHeadRef = useRef<SVGCircleElement | null>(null);

  // Phân chia mốc thời gian cho từng nhịp cảm xúc (~2.8–3.2s mỗi nhịp)
  const beatWindows = useMemo(() => {
    const count = safeLines.length;
    const activeSpan = totalIntroMs - 450;
    const step = activeSpan / count;
    return safeLines.map((_, idx) => ({
      start: idx === 0 ? 180 : idx * step - 120,
      end: idx === count - 1 ? totalIntroMs : (idx + 1) * step - 160,
    }));
  }, [safeLines, totalIntroMs]);

  const lastBeatIndex = safeLines.length - 1;
  const lastBeatStartMs = beatWindows[lastBeatIndex]?.start ?? 5800;

  // Cập nhật trạng thái camera push-in & hội tụ hạt sáng cho không gian 3D
  useEffect(() => {
    const progress = Math.min(1, Math.max(0, elapsedIntroMs / totalIntroMs));
    const isAutoConverging = elapsedIntroMs >= convergeStartMs;
    introPhaseRef.current.active = !isExiting;
    introPhaseRef.current.progress = progress;
    introPhaseRef.current.converging = isAutoConverging || manualSkipConverging;
  }, [elapsedIntroMs, totalIntroMs, convergeStartMs, manualSkipConverging, isExiting, introPhaseRef]);

  useEffect(() => {
    return () => {
      introPhaseRef.current.active = false;
      introPhaseRef.current.converging = false;
      if (skipTimerRef.current !== null) {
        window.clearTimeout(skipTimerRef.current);
      }
    };
  }, [introPhaseRef]);

  // Đồng hồ chính xác cho chuỗi chuyển động dạo đầu
  useEffect(() => {
    if (isPaused || isExiting || manualSkipConverging || completedRef.current) {
      lastFrameRef.current = null;
      return;
    }

    lastFrameRef.current = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const prev = lastFrameRef.current ?? now;
      const delta = now - prev;
      lastFrameRef.current = now;

      const next = Math.min(totalIntroMs, elapsedIntroRef.current + delta);
      elapsedIntroRef.current = next;
      setElapsedIntroMs(next);

      if (next >= totalIntroMs) {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
        return;
      }

      if (!completedRef.current) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPaused, isExiting, manualSkipConverging, totalIntroMs, onComplete]);

  // Cập nhật vị trí đầu tia sáng chạy dọc đường viền trái tim ở nhịp 3
  useEffect(() => {
    const pathEl = heartPathRef.current;
    const headEl = sparkHeadRef.current;
    if (!pathEl || !headEl) return;

    const sinceLastBeat = elapsedIntroMs - lastBeatStartMs;
    if (sinceLastBeat < 250 || sinceLastBeat > 2050) {
      headEl.style.opacity = '0';
      return;
    }

    const totalLen = pathEl.getTotalLength();
    const rawT = Math.min(1, Math.max(0, (sinceLastBeat - 250) / 1650));
    // Đường cong easing đồng bộ với cubic-bezier(0.37, 0, 0.22, 1)
    const easedT = rawT < 0.5 ? 2.1 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2.2) / 2;
    const pt = pathEl.getPointAtLength(totalLen * Math.min(1, easedT));
    headEl.setAttribute('cx', pt.x.toFixed(1));
    headEl.setAttribute('cy', pt.y.toFixed(1));
    headEl.style.opacity = rawT > 0.94 ? String((1 - rawT) * 16) : '1';
  }, [elapsedIntroMs, lastBeatStartMs]);

  const handleSkipIntro = () => {
    if (completedRef.current || isExiting || manualSkipConverging) return;
    setManualSkipConverging(true);
    skipTimerRef.current = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onComplete();
      }
    }, 520);
  };

  // Xác định nhịp cảm xúc đang hiển thị hiện tại
  const activeBeatIndex = useMemo(() => {
    for (let i = safeLines.length - 1; i >= 0; i--) {
      if (elapsedIntroMs >= beatWindows[i].start) return i;
    }
    return 0;
  }, [elapsedIntroMs, beatWindows, safeLines.length]);

  // Độ mờ của màn nhung hồng trầm ấm ban đầu -> tan dần sang bình minh hồng pastel rực rỡ
  const dawnProgress = Math.min(1, Math.max(0, elapsedIntroMs / Math.max(1, lastBeatStartMs + 250)));
  const velvetOpacity = Math.max(0, 0.92 * Math.pow(1 - dawnProgress, 1.35));
  const isDawnBright = elapsedIntroMs >= lastBeatStartMs - 220;

  const isConverging = manualSkipConverging || elapsedIntroMs >= convergeStartMs;
  const convergeProgress = manualSkipConverging
    ? 1
    : Math.min(1, Math.max(0, (elapsedIntroMs - convergeStartMs) / 1050));

  const showHeartRibbon = elapsedIntroMs >= lastBeatStartMs + 250;
  const showRibbonBurst = elapsedIntroMs >= lastBeatStartMs + 1750;
  const progressRatio = Math.min(1, Math.max(0, elapsedIntroMs / totalIntroMs));

  return (
    <div
      className={`fixed inset-0 z-30 flex flex-col justify-between overflow-hidden transition-opacity duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
      }`}
    >
      {/* LỚP 1: Chuyển sắc từ Hồng Nhung Trầm Ấm -> Bình Minh Hồng Pastel rực rỡ */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-700 ease-out"
        style={{
          opacity: isExiting ? 0 : velvetOpacity,
          background:
            'radial-gradient(circle at 50% 44%, #6D1D42 0%, #48102A 48%, #2B0718 100%)',
        }}
      />

      {/* LỚP 2 (HẬU CẢNH): Dải lụa ánh sáng mềm mại uốn lượn sau sân khấu */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 720"
        preserveAspectRatio="none"
        className={`pointer-events-none absolute inset-0 w-full h-full transition-opacity duration-1000 ${
          isConverging || isExiting ? 'opacity-15' : 'opacity-70'
        }`}
      >
        <defs>
          <linearGradient id="silkRibbonA" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#FFB5D2" stopOpacity="0" />
            <stop offset="35%" stopColor="#FFD2B8" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#FF9EC6" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#FFF0D6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="silkRibbonB" x1="100%" y1="50%" x2="0%" y2="50%">
            <stop offset="0%" stopColor="#FFD9B8" stopOpacity="0" />
            <stop offset="42%" stopColor="#FFAAD0" stopOpacity="0.42" />
            <stop offset="72%" stopColor="#FFE8CA" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#FFB5D2" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="animate-silk-ribbon">
          <path
            d="M -120 430 C 260 270, 580 560, 960 350 C 1180 230, 1360 320, 1560 240"
            fill="none"
            stroke="url(#silkRibbonA)"
            strokeWidth="56"
            strokeLinecap="round"
            style={{ filter: 'blur(18px)' }}
          />
          <path
            d="M -100 310 C 310 470, 660 190, 1020 390 C 1220 490, 1380 390, 1560 450"
            fill="none"
            stroke="url(#silkRibbonB)"
            strokeWidth="42"
            strokeLinecap="round"
            style={{ filter: 'blur(14px)' }}
          />
        </g>
      </svg>

      {/* LỚP 3 (TRUNG CẢNH): Bụi vàng & cánh hoa hồng xoay nhẹ, hội tụ về tâm ở giây cuối */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {MIDGROUND_MOTES.map((mote) => (
          <div
            key={mote.id}
            className="absolute transition-all duration-[900ms] ease-[cubic-bezier(0.4,0,0.2,1)]"
            style={{
              left: isConverging ? '50%' : `${mote.xPct}%`,
              top: isConverging ? '50%' : `${mote.yPct}%`,
              opacity: isConverging ? 0.15 : 0.78,
              transform: isConverging
                ? `translate(-50%, -50%) scale(0.25) rotate(${mote.rot + 140}deg)`
                : `translate(-50%, -50%) scale(1) rotate(${mote.rot}deg)`,
              transitionDelay: `${mote.delay * 0.25}s`,
            }}
          >
            {mote.kind === 'gold' ? (
              <div
                className="rounded-full"
                style={{
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  background:
                    'radial-gradient(circle, #FFF7D6 0%, #FFD68A 55%, rgba(255,214,138,0) 100%)',
                  boxShadow: '0 0 14px rgba(255, 224, 154, 0.85)',
                }}
              />
            ) : (
              <div
                style={{
                  width: `${mote.size}px`,
                  height: `${mote.size * 0.7}px`,
                  borderRadius: '70% 30% 65% 35%',
                  background: 'linear-gradient(135deg, #FFD4E6 0%, #FF8AB9 100%)',
                  opacity: 0.75,
                }}
              />
            )}
          </div>
        ))}
      </div>

      {/* LỚP 4 (TIỀN CẢNH - DEPTH OF FIELD): Đốm sáng bokeh lớn mờ ảo lướt chậm quanh khung hình */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className={`animate-bokeh-fg-a absolute -left-16 -top-12 w-56 h-56 sm:w-80 sm:h-80 rounded-full blur-2xl transition-all duration-[900ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
            isConverging ? 'opacity-0 scale-50' : 'opacity-40'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(255,216,232,0.72) 0%, rgba(255,168,204,0.25) 55%, transparent 75%)',
          }}
        />
        <div
          className={`animate-bokeh-fg-b absolute -right-14 bottom-10 w-60 h-60 sm:w-96 sm:h-96 rounded-full blur-2xl transition-all duration-[900ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
            isConverging ? 'opacity-0 scale-50' : 'opacity-36'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(255,232,196,0.75) 0%, rgba(255,186,214,0.22) 55%, transparent 75%)',
          }}
        />
        <div
          className={`animate-bokeh-fg-a absolute left-[12%] bottom-[12%] w-32 h-32 sm:w-44 sm:h-44 rounded-full blur-xl transition-all duration-[900ms] ease-[cubic-bezier(0.4,0,0.2,1)] ${
            isConverging ? 'opacity-0 scale-50' : 'opacity-28'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(255,245,230,0.65) 0%, rgba(255,190,218,0.18) 60%, transparent 78%)',
          }}
        />
      </div>

      {/* Thanh điều khiển tinh gọn góc trên bên phải */}
      <header className="relative z-20 w-full px-4 sm:px-6 pt-3 sm:pt-4 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full border transition-colors shadow-xs ${
            isDawnBright
              ? 'bg-white/85 border-[#F3CEDC] text-[#5C2438] hover:bg-white'
              : 'bg-white/15 border-white/25 text-[#FFF5F8] hover:bg-white/25'
          }`}
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenEditor}
          className={`min-h-[40px] px-3.5 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-xs ${
            isDawnBright
              ? 'border-[#F0C7D6] bg-white/85 hover:bg-white text-[#3B1724]'
              : 'border-white/25 bg-white/15 hover:bg-white/25 text-[#FFF5F8]'
          }`}
        >
          <SlidersHorizontal
            className={`w-3.5 h-3.5 ${isDawnBright ? 'text-[#D6336C]' : 'text-[#FFD6E6]'}`}
          />
          <span>Chỉnh sửa</span>
          <Lock className={`w-3 h-3 ${isDawnBright ? 'text-[#8E596B]' : 'text-[#FFE2EE]/80'}`} />
        </button>
      </header>

      {/* LỚP 5 (SÂN KHẤU CHỮ ĐIỆN ẢNH & DẢI LỤA TRÁI TIM KIM TUYẾN) */}
      <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-5 sm:px-10 text-center select-none">
        {anniversaryLabel && anniversaryLabel.trim() && (
          <p
            className={`text-xs sm:text-sm font-medium tracking-wider mb-5 transition-colors duration-700 ${
              isDawnBright
                ? 'text-[#8E4962] drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]'
                : 'text-[#FFDCE9]/85'
            }`}
          >
            {anniversaryLabel}
          </p>
        )}

        {/* Sân khấu trung tâm hiển thị lần lượt 3 nhịp cảm xúc với hiệu ứng tan sương & quét sáng */}
        <div className="relative w-full max-w-3xl min-h-[220px] sm:min-h-[260px] flex items-center justify-center">
          {/* Dải lụa ánh sáng hồng kim tuyến vẽ thành đường viền trái tim quanh câu thoại nhịp cuối */}
          {showHeartRibbon && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-all duration-700 ${
                isConverging ? 'scale-110 opacity-0' : 'scale-100 opacity-100'
              }`}
            >
              <div className="relative w-[min(92vw,440px)] h-[min(56vw,290px)]">
                <svg viewBox="0 0 420 264" className="w-full h-full overflow-visible">
                  <defs>
                    <linearGradient id="heartRibbonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FF7EB3" />
                      <stop offset="48%" stopColor="#FFD8A8" />
                      <stop offset="100%" stopColor="#E64980" />
                    </linearGradient>
                  </defs>
                  {/* Vệt sáng mờ dịu bao ngoài trái tim */}
                  <path
                    d={HEART_RIBBON_PATH}
                    fill="none"
                    stroke="rgba(255, 175, 208, 0.52)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-heart-ribbon"
                    style={{ filter: 'blur(5px)' }}
                  />
                  {/* Đường lụa kim tuyến thanh mảnh sắc nét */}
                  <path
                    ref={heartPathRef}
                    d={HEART_RIBBON_PATH}
                    fill="none"
                    stroke="url(#heartRibbonGrad)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-heart-ribbon"
                  />
                  {/* Điểm sáng lướt dọc đường vẽ trái tim */}
                  <circle
                    ref={sparkHeadRef}
                    cx="210"
                    cy="248"
                    r="4.5"
                    fill="#FFF7DF"
                    style={{
                      opacity: 0,
                      filter: 'drop-shadow(0 0 8px rgba(255, 168, 208, 0.95))',
                    }}
                  />
                </svg>

                {/* Bung tỏa kim tuyến nhẹ khi đường viền trái tim vẽ xong */}
                {showRibbonBurst &&
                  RIBBON_SPARKLES.map((sp) => (
                    <span
                      key={sp.id}
                      className="animate-ribbon-sparkle absolute w-2 h-2 rounded-full"
                      style={
                        {
                          left: sp.x,
                          top: sp.y,
                          animationDelay: sp.delay,
                          background:
                            'radial-gradient(circle, #FFFDF2 0%, #FFB0D0 60%, transparent 100%)',
                          boxShadow: '0 0 10px rgba(255, 190, 215, 0.9)',
                          '--sx': sp.sx,
                          '--sy': sp.sy,
                        } as React.CSSProperties
                      }
                    />
                  ))}
              </div>
            </div>
          )}

          {safeLines.map((line, index) => {
            const win = beatWindows[index];
            const isActive = index === activeBeatIndex && !isConverging;
            const isLast = index === lastBeatIndex;
            const hasEntered = elapsedIntroMs >= win.start;
            const hasPassed = elapsedIntroMs > win.end && !isLast;

            return (
              <div
                key={`${index}-${line}`}
                aria-hidden={!isActive}
                className={`absolute inset-x-0 px-3 sm:px-6 flex flex-col items-center justify-center transition-all duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isActive
                    ? 'opacity-100 translate-y-0 scale-100 blur-0'
                    : hasPassed || isConverging
                      ? 'opacity-0 -translate-y-3 scale-[1.015] blur-[6px] pointer-events-none'
                      : hasEntered
                        ? 'opacity-100 translate-y-0 scale-100 blur-0'
                        : 'opacity-0 translate-y-4 scale-[0.97] blur-[8px] pointer-events-none'
                }`}
              >
                <div className="relative inline-block overflow-hidden py-1.5 px-2">
                  <p
                    className={`font-display italic text-balance leading-snug ${
                      isLast
                        ? 'text-2xl sm:text-4xl md:text-[42px] font-semibold text-[#7A143D] drop-shadow-[0_2px_16px_rgba(255,255,255,0.95)] max-w-xl'
                        : 'text-2xl sm:text-4xl md:text-[40px] font-medium text-[#FFF6FA] drop-shadow-[0_2px_18px_rgba(52,10,28,0.45)] max-w-2xl'
                    }`}
                  >
                    {line}
                  </p>

                  {/* Dải ánh sáng quét ngang qua chữ (Light Sweep) mỗi khi nhịp cảm xúc xuất hiện */}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="animate-light-sweep pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-32"
                      style={{
                        background: isLast
                          ? 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.72) 50%, transparent 100%)'
                          : 'linear-gradient(90deg, transparent 0%, rgba(255,235,214,0.48) 50%, transparent 100%)',
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Thanh tiến trình mảnh biểu thị nhịp độ dạo đầu */}
        <div
          className={`mt-8 sm:mt-10 w-40 sm:w-52 h-[2px] rounded-full overflow-hidden transition-opacity duration-500 ${
            isConverging ? 'opacity-0' : 'opacity-100'
          } ${isDawnBright ? 'bg-[#F3CAD8]' : 'bg-white/25'}`}
        >
          <div
            className={`h-full w-full origin-left transition-transform duration-100 ease-linear ${
              isDawnBright ? 'bg-[#D6336C]' : 'bg-[#FFD6E6]'
            }`}
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
      </main>

      {/* Thanh đáy tinh tế với nút nhỏ "Bỏ qua dạo đầu →" ở góc phải */}
      <footer className="relative z-20 w-full px-4 sm:px-6 pb-4 sm:pb-6 flex items-center justify-between gap-4">
        <span
          className={`text-[11px] sm:text-xs transition-colors duration-700 select-none ${
            isDawnBright ? 'text-[#7E4A5C]/90' : 'text-[#FFE2EE]/75'
          }`}
        >
          Chạm lên màn hình để thả trái tim
        </span>

        <button
          type="button"
          onClick={handleSkipIntro}
          className={`min-h-[40px] px-4 py-2 rounded-full border text-xs sm:text-sm font-medium transition-all duration-200 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#D6336C]/35 ${
            isDawnBright
              ? 'bg-white/88 hover:bg-white border-[#F0C7D6] text-[#8A1745] shadow-xs'
              : 'bg-white/15 hover:bg-white/25 border-white/25 text-[#FFF5F8]'
          }`}
        >
          Bỏ qua dạo đầu →
        </button>
      </footer>

      {/* LỚP 6: Cú chuyển cảnh lóe sáng hồng ấm áp (Cinematic Bloom Crossfade) ở giây cuối */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          opacity: isExiting ? 0 : isConverging ? Math.min(0.92, convergeProgress * 0.95) : 0,
          background:
            'radial-gradient(circle at 50% 50%, rgba(255,248,251,0.98) 0%, rgba(255,216,232,0.92) 44%, rgba(255,186,214,0.82) 100%)',
        }}
      />
    </div>
  );
};
