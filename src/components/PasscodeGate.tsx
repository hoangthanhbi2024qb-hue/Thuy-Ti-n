import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Delete, Heart, Lock, X } from 'lucide-react';
import { REQUIRED_PIN } from '../utils/storage';

interface PasscodeGateProps {
  mode: 'fullscreen' | 'modal';
  title?: string;
  subtitle?: string;
  onUnlock: () => void;
  onClose?: () => void;
}

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['clear', '0', 'backspace'],
] as const;

export const PasscodeGate: React.FC<PasscodeGateProps> = ({
  mode,
  title = 'Mở khóa không gian kỷ niệm',
  subtitle = 'Nhập mật khẩu gồm 4 chữ số để bước vào 60 giây dành riêng cho vợ yêu.',
  onUnlock,
  onClose,
}) => {
  const [pin, setPin] = useState<string>('');
  const pinRef = useRef<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const triggerError = useCallback(() => {
    setErrorMsg('Mật khẩu chưa đúng, vợ yêu vui lòng thử lại nhé.');
    setIsShaking(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setIsShaking(false);
      pinRef.current = '';
      setPin('');
    }, 520);
  }, []);

  const handleDigit = useCallback(
    (digit: string) => {
      if (isShaking || pinRef.current.length >= 4) return;
      setErrorMsg('');

      const next = pinRef.current + digit;
      pinRef.current = next;
      setPin(next);

      if (next.length === 4) {
        if (next === REQUIRED_PIN) {
          // Gọi onUnlock trực tiếp trong event handler để giữ thao tác người dùng mà không gọi trong state updater
          onUnlock();
        } else {
          window.setTimeout(() => triggerError(), 60);
        }
      }
    },
    [isShaking, onUnlock, triggerError]
  );

  const handleBackspace = useCallback(() => {
    if (isShaking || pinRef.current.length === 0) return;
    setErrorMsg('');
    const next = pinRef.current.slice(0, -1);
    pinRef.current = next;
    setPin(next);
  }, [isShaking]);

  const handleClear = useCallback(() => {
    if (isShaking) return;
    setErrorMsg('');
    pinRef.current = '';
    setPin('');
  }, [isShaking]);

  // Hỗ trợ nhập bằng bàn phím vật lý trên máy tính
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape' && mode === 'modal' && onClose) {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleDigit, mode, onClose]);

  const cardContent = (
    <div
      className={`relative w-full max-w-md bg-white/95 border border-[#F5CBD9] rounded-3xl p-6 sm:p-8 shadow-[0_24px_60px_-20px_rgba(190,45,98,0.28),0_0_28px_rgba(255,182,208,0.45)] ${
        isShaking ? 'animate-pin-shake' : ''
      }`}
    >
      {mode === 'modal' && onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại mật khẩu"
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#7E4A5C] hover:text-[#3B1724] hover:bg-[#FFEBF2] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6336C]"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      <div className="flex flex-col items-center text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#FFEAF2] border border-[#F8C4D6] flex items-center justify-center text-[#D6336C] mb-4 shadow-xs">
          {mode === 'fullscreen' ? (
            <Heart className="w-5 h-5 fill-[#D6336C]/20" />
          ) : (
            <Lock className="w-5 h-5" />
          )}
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#3B1724] tracking-tight text-balance">
          {title}
        </h1>
        <p className="mt-2 text-sm text-[#6E3B4D] leading-relaxed max-w-xs">{subtitle}</p>

        {/* 4 ô hiển thị mã PIN */}
        <div
          className="mt-6 flex items-center justify-center gap-3 sm:gap-4"
          role="group"
          aria-label="Ô nhập mã PIN 4 số"
        >
          {[0, 1, 2, 3].map((index) => {
            const char = pin[index];
            const isActive = index === pin.length && !isShaking;
            return (
              <div
                key={index}
                className={`w-13 h-14 sm:w-14 sm:h-15 rounded-2xl border flex items-center justify-center font-mono text-xl font-medium tabular-nums transition-all duration-150 ${
                  errorMsg
                    ? 'border-[#C92A42] bg-[#FFF0F2] text-[#C92A42]'
                    : char
                      ? 'border-[#D6336C] bg-[#FFEAF2] text-[#3B1724]'
                      : isActive
                        ? 'border-[#D6336C]/65 bg-white ring-2 ring-[#D6336C]/15'
                        : 'border-[#F3D5DF] bg-[#FFF7FA] text-[#7E4A5C]'
                }`}
              >
                {char ? '•' : ''}
              </div>
            );
          })}
        </div>

        {/* Thông báo lỗi hoặc gợi ý mật khẩu */}
        <div className="mt-4 min-h-[44px] flex items-center justify-center px-2">
          {errorMsg ? (
            <div
              role="alert"
              className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#B41E3A]"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : (
            <p className="text-xs sm:text-sm text-[#6E3B4D] italic leading-relaxed">
              Gợi ý: Mật khẩu truy cập chính là mật khẩu màn hình khóa của vợ yêu.
            </p>
          )}
        </div>

        {/* Bàn phím số tối ưu thao tác chạm trên điện thoại lẫn click chuột */}
        <div className="mt-4 w-full max-w-[280px] grid grid-cols-3 gap-2.5 sm:gap-3">
          {KEYPAD_ROWS.flat().map((key) => {
            if (key === 'clear') {
              return (
                <button
                  key="clear"
                  type="button"
                  onClick={handleClear}
                  className="min-h-[52px] rounded-2xl text-xs font-medium text-[#7E4A5C] hover:text-[#3B1724] hover:bg-[#FFEBF2] active:scale-[0.97] transition-all focus-visible:outline-2 focus-visible:outline-[#D6336C]"
                >
                  Xóa hết
                </button>
              );
            }
            if (key === 'backspace') {
              return (
                <button
                  key="backspace"
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Xóa một số"
                  className="min-h-[52px] rounded-2xl flex items-center justify-center text-[#7E4A5C] hover:text-[#3B1724] hover:bg-[#FFEBF2] active:scale-[0.97] transition-all focus-visible:outline-2 focus-visible:outline-[#D6336C]"
                >
                  <Delete className="w-5 h-5" />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleDigit(key)}
                className="min-h-[52px] rounded-2xl bg-[#FFF6F9] border border-[#F4D0DC] font-mono text-lg font-medium text-[#3B1724] hover:bg-[#FFE6EF] hover:border-[#EAAEC3] active:scale-[0.96] transition-all focus-visible:outline-2 focus-visible:outline-[#D6336C] tabular-nums"
              >
                {key}
              </button>
            );
          })}
        </div>

        <p className="mt-5 text-[11px] text-[#8E596B]">
          Vợ yêu có thể bấm trực tiếp trên màn hình hoặc gõ phím số từ bàn phím
        </p>
      </div>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3B1724]/45"
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) onClose();
        }}
      >
        {cardContent}
      </div>
    );
  }

  return (
    <main className="relative z-10 min-h-dvh w-full flex flex-col items-center justify-center p-4 sm:p-6">
      {cardContent}
    </main>
  );
};
