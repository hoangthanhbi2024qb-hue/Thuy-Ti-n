import React, { useMemo } from 'react';
import { Heart, Lock, Play, RotateCcw, SlidersHorizontal } from 'lucide-react';

interface FinaleCardProps {
  anniversaryLabel: string;
  finaleTitle: string;
  finaleMessage: string;
  photoSrc: string;
  photoAlt: string;
  isPhotoBroken: boolean;
  onReplayFromStart: () => void;
  onReplay60s: () => void;
  onOpenSettings: () => void;
}

const CornerFiligree: React.FC<{ className: string }> = ({ className }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 48 48"
    fill="none"
    className={`pointer-events-none absolute w-7 h-7 sm:w-9 sm:h-9 text-[#E598B2]/75 ${className}`}
  >
    <path
      d="M4 44 C4 20, 20 4, 44 4"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path
      d="M11 44 C11 25, 25 11, 44 11"
      stroke="currentColor"
      strokeWidth="0.9"
      strokeDasharray="2 3"
      strokeLinecap="round"
    />
    <circle cx="8" cy="8" r="2.2" fill="#F2B89B" opacity="0.85" />
  </svg>
);

export const FinaleCard: React.FC<FinaleCardProps> = ({
  anniversaryLabel,
  finaleTitle,
  finaleMessage,
  photoSrc,
  photoAlt,
  isPhotoBroken,
  onReplayFromStart,
  onReplay60s,
  onOpenSettings,
}) => {
  const messageParagraphs = useMemo(() => {
    const lines = finaleMessage
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    return lines.length > 0
      ? lines
      : [
          'Vợ yêu à, cảm ơn vợ yêu vì mỗi ngày đều dịu dàng và làm thế giới của Bi trở nên ấm áp hơn rất nhiều.',
        ];
  }, [finaleMessage]);

  const lastParagraphDelay = 0.95 + messageParagraphs.length * 0.24;

  return (
    <main className="relative z-10 min-h-dvh w-full flex items-center justify-center p-4 sm:p-8">
      {/* Tấm thiệp lời yêu tông hồng kem ấm áp với đường viền tinh tế */}
      <article className="animate-finale-card relative w-full max-w-2xl rounded-[30px] p-3 sm:p-4 bg-[#FFF8F5]/95 border-2 border-white ring-1 ring-[#F3B9CC]/85 shadow-[0_30px_80px_-18px_rgba(190,45,98,0.34),0_0_56px_rgba(255,212,192,0.72)]">
        <div
          className="relative rounded-[22px] border border-[#F2CAD8]/90 px-5 py-7 sm:px-10 sm:py-10 text-center overflow-hidden"
          style={{
            background:
              'linear-gradient(165deg, #FFFCFA 0%, #FFF5F1 48%, #FFEBF2 100%)',
          }}
        >
          {/* Họa tiết góc đường chỉ vàng hồng thanh mảnh */}
          <CornerFiligree className="top-2.5 left-2.5" />
          <CornerFiligree className="top-2.5 right-2.5 scale-x-[-1]" />
          <CornerFiligree className="bottom-2.5 left-2.5 scale-y-[-1]" />
          <CornerFiligree className="bottom-2.5 right-2.5 scale-[-1]" />

          {/* Đoạn 1: Dòng kỷ niệm & tiêu đề thiệp */}
          <div
            className="animate-card-beat flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-medium text-[#9A3A5C] tracking-wide mb-5"
            style={{ animationDelay: '0.16s' }}
          >
            <span>Tấm thiệp lời yêu</span>
            {anniversaryLabel.trim() && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#B82356]">{anniversaryLabel}</span>
              </>
            )}
          </div>

          {/* Đoạn 2: Khung ảnh kỷ niệm ôm gọn tỷ lệ ảnh gốc */}
          <div
            className="animate-card-beat mb-6 flex justify-center"
            style={{ animationDelay: '0.38s' }}
          >
            <div className="inline-flex items-center justify-center rounded-2xl overflow-hidden bg-[#FFF2F6] border-2 border-white ring-1 ring-[#F4A7C0]/75 shadow-[0_16px_42px_-12px_rgba(214,51,108,0.3),0_0_28px_rgba(255,214,194,0.6)]">
              {photoSrc && !isPhotoBroken ? (
                <img
                  src={photoSrc}
                  alt={photoAlt}
                  referrerPolicy="no-referrer"
                  className="block w-auto h-auto max-w-[74vw] sm:max-w-[360px] max-h-[28dvh] object-contain"
                />
              ) : (
                <div className="w-56 h-36 flex items-center justify-center text-[#D6336C]">
                  <Heart className="w-10 h-10 fill-[#D6336C]/20" />
                </div>
              )}
            </div>
          </div>

          {/* Đoạn 3: Tiêu đề tấm thiệp dành cho vợ yêu */}
          <h2
            className="animate-card-beat font-display text-2xl sm:text-4xl font-semibold text-[#3B1724] leading-tight text-balance max-w-xl mx-auto"
            style={{ animationDelay: '0.62s' }}
          >
            {finaleTitle}
          </h2>

          {/* Đường chỉ phân cách mảnh giữa tiêu đề và từng đoạn lời yêu */}
          <div
            className="animate-card-beat my-4 sm:my-5 flex items-center justify-center gap-3"
            style={{ animationDelay: '0.78s' }}
            aria-hidden="true"
          >
            <span className="h-[1px] w-14 sm:w-20 bg-gradient-to-r from-transparent to-[#E9A9BE]" />
            <Heart className="w-3.5 h-3.5 text-[#D6336C]/80 fill-[#FFCBD9]" />
            <span className="h-[1px] w-14 sm:w-20 bg-gradient-to-l from-transparent to-[#E9A9BE]" />
          </div>

          {/* Đoạn 4: Nội dung thư nhắn xuất hiện nhẹ nhàng từng đoạn */}
          <div className="space-y-3 max-w-lg mx-auto">
            {messageParagraphs.map((paragraph, idx) => (
              <p
                key={`${idx}-${paragraph.slice(0, 12)}`}
                className="animate-card-beat text-sm sm:text-base text-[#5C2438] leading-relaxed"
                style={{ animationDelay: `${0.94 + idx * 0.24}s` }}
              >
                {paragraph}
              </p>
            ))}
          </div>

          {/* Đoạn 5: Chữ ký cố định */}
          <div
            className="animate-card-beat mt-6 font-display italic font-semibold text-lg sm:text-xl text-[#8A1745]"
            style={{ animationDelay: `${lastParagraphDelay}s` }}
          >
            Bi yêuuuuu vợ nhiềuuu, mãi yêuu vợ của biii ♥
          </div>

          {/* Đoạn 6: Hàng nút hành động */}
          <div
            className="animate-card-beat mt-7 flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-3"
            style={{ animationDelay: `${lastParagraphDelay + 0.22}s` }}
          >
            <button
              type="button"
              onClick={onReplayFromStart}
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-[#D6336C] text-white text-sm font-medium hover:bg-[#B82356] transition-colors flex items-center justify-center gap-2 shadow-sm whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Phát lại từ đầu</span>
            </button>

            <button
              type="button"
              onClick={onReplay60s}
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-white border border-[#F3D2DE] text-sm font-medium text-[#8A1745] hover:bg-[#FFEBF2] transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Play className="w-4 h-4 text-[#D6336C]" />
              <span>Phát lại 60 giây</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-white border border-[#F3D2DE] text-sm font-medium text-[#3B1724] hover:bg-[#FFEBF2] transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#D6336C]" />
              <span>Cài đặt &amp; thư nhắn</span>
              <Lock className="w-3.5 h-3.5 text-[#8E596B]" />
            </button>
          </div>
        </div>
      </article>
    </main>
  );
};
