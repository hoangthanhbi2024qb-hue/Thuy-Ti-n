import React, { useEffect, useMemo, useRef } from 'react';

interface MarqueeLaneProps {
  items: string[];
  direction?: 'left' | 'right';
  /** Tốc độ tính theo giây cho một chu kỳ chạy hết dải chữ */
  secondsPerChar?: number;
  /** Hệ số tốc độ (1 = bình thường, < 1 = dịu chậm dần mượt mà không giật khung hình) */
  playbackRate?: number;
  isPaused: boolean;
  variant?: 'serif' | 'sans';
}

/**
 * Dải chữ chạy ngang tốc độ đều đặn (linear) bằng GPU compositor ở 60fps.
 * Hỗ trợ giảm tốc độ mượt mà qua Web Animations API (updatePlaybackRate) mà không nhảy vị trí,
 * sử dụng backface-visibility, containment và mask mờ nhẹ hai mép.
 */
export const MarqueeLane: React.FC<MarqueeLaneProps> = ({
  items,
  direction = 'left',
  secondsPerChar = 0.27,
  playbackRate = 1,
  isPaused,
  variant = 'serif',
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const safeItems = useMemo(
    () => (items.length > 0 ? items : ['Vợ yêu luôn là điều dịu dàng nhất']),
    [items]
  );

  const durationSeconds = useMemo(() => {
    const totalChars = safeItems.reduce((sum, text) => sum + text.length + 6, 0);
    return Math.max(26, Math.round(totalChars * secondsPerChar));
  }, [safeItems, secondsPerChar]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof el.getAnimations !== 'function') return;
    const animations = el.getAnimations();
    for (const anim of animations) {
      if (typeof anim.updatePlaybackRate === 'function') {
        anim.updatePlaybackRate(playbackRate);
      }
    }
  }, [playbackRate, isPaused]);

  const trackClass = direction === 'left' ? 'marquee-track-left' : 'marquee-track-right';

  const renderGroup = (groupKey: string) => (
    <div className="flex items-center shrink-0">
      {safeItems.map((text, idx) => (
        <span key={`${groupKey}-${idx}`} className="inline-flex items-center shrink-0">
          <span
            className={
              variant === 'serif'
                ? 'font-display italic font-semibold text-[17px] sm:text-2xl md:text-[26px] text-[#3B1724] tracking-normal whitespace-nowrap px-4 sm:px-6 drop-shadow-[0_1px_1px_rgba(255,255,255,0.72)]'
                : 'font-sans text-xs sm:text-sm md:text-[15px] font-medium text-[#64273C] tracking-wide whitespace-nowrap px-4 sm:px-6 drop-shadow-[0_1px_1px_rgba(255,255,255,0.68)]'
            }
          >
            {text}
          </span>
          <span className="text-[#D6336C]/70 text-sm select-none" aria-hidden="true">
            ♥
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      className="w-full overflow-hidden select-none py-0.5 sm:py-1.5"
      style={{
        contain: 'layout style',
        WebkitMaskImage:
          'linear-gradient(to right, transparent 0%, black 3.5%, black 96.5%, transparent 100%)',
        maskImage:
          'linear-gradient(to right, transparent 0%, black 3.5%, black 96.5%, transparent 100%)',
      }}
      aria-label="Dòng lời khen ngọt ngào"
    >
      <div
        ref={trackRef}
        className={`${trackClass} ${isPaused ? 'marquee-paused' : ''}`}
        style={{
          animationDuration: `${durationSeconds}s`,
          backfaceVisibility: 'hidden',
        }}
      >
        {renderGroup('a')}
        {renderGroup('b')}
      </div>
    </div>
  );
};
