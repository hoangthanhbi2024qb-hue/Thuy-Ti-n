import React, { useMemo } from 'react';

interface MarqueeLaneProps {
  items: string[];
  direction?: 'left' | 'right';
  /** Tốc độ tính theo giây cho một chu kỳ chạy hết dải chữ */
  secondsPerChar?: number;
  isPaused: boolean;
  variant?: 'serif' | 'sans';
}

/**
 * Dải chữ chạy ngang tốc độ đều đặn (linear) bằng GPU compositor.
 * Chữ đậm tương phản cao trên nền hồng pastel và trái tim, giữ độ rõ nét tuyệt đối.
 */
export const MarqueeLane: React.FC<MarqueeLaneProps> = ({
  items,
  direction = 'left',
  secondsPerChar = 0.25,
  isPaused,
  variant = 'serif',
}) => {
  const safeItems = items.length > 0 ? items : ['Vợ yêu luôn là điều dịu dàng nhất'];

  const durationSeconds = useMemo(() => {
    const totalChars = safeItems.reduce((sum, text) => sum + text.length + 6, 0);
    return Math.max(26, Math.round(totalChars * secondsPerChar));
  }, [safeItems, secondsPerChar]);

  const trackClass = direction === 'left' ? 'marquee-track-left' : 'marquee-track-right';

  const renderGroup = (groupKey: string) => (
    <div className="flex items-center shrink-0">
      {safeItems.map((text, idx) => (
        <span key={`${groupKey}-${idx}`} className="inline-flex items-center shrink-0">
          <span
            className={
              variant === 'serif'
                ? 'font-display italic font-semibold text-lg sm:text-2xl md:text-[26px] text-[#3B1724] tracking-normal whitespace-nowrap px-4 sm:px-6 drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]'
                : 'font-sans text-xs sm:text-sm md:text-[15px] font-medium text-[#64273C] tracking-wide whitespace-nowrap px-4 sm:px-6 drop-shadow-[0_1px_1px_rgba(255,255,255,0.65)]'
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
    <div className="w-full overflow-hidden select-none py-1 sm:py-1.5" aria-label="Dòng lời khen ngọt ngào">
      <div
        className={`${trackClass} ${isPaused ? 'marquee-paused' : ''}`}
        style={{ animationDuration: `${durationSeconds}s` }}
      >
        {renderGroup('a')}
        {renderGroup('b')}
      </div>
    </div>
  );
};
