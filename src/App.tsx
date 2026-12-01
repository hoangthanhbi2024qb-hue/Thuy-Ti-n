import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart,
  ImageOff,
  Lock,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { EditorModal } from './components/EditorModal';
import { MarqueeLane } from './components/MarqueeLane';
import { PasscodeGate } from './components/PasscodeGate';
import { RomanticScene3D } from './components/RomanticScene3D';
import { AppConfig, AppStage } from './types';
import { gentleAmbientPlayer } from './utils/ambientAudio';
import {
  loadAudioBlobFromDb,
  loadConfig,
  saveConfig,
  SHOW_DURATION_SECONDS,
} from './utils/storage';

const TOTAL_DURATION_MS = SHOW_DURATION_SECONDS * 1000;
const CLIMAX_WINDOW_MS = 10_000;

export default function App() {
  const [config, setConfig] = useState<AppConfig>(() => loadConfig());
  const [stage, setStage] = useState<AppStage>('locked');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Bảo vệ trình chỉnh sửa bằng mật khẩu 4 số (2815)
  const [showEditorPinGate, setShowEditorPinGate] = useState<boolean>(false);
  const [showEditorModal, setShowEditorModal] = useState<boolean>(false);

  // Quản lý nguồn âm thanh tải lên từ thiết bị (IndexedDB / Data URL)
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(
    () => config.audio.inlineDataUrl || null
  );
  const [storageWarning, setStorageWarning] = useState<string>('');
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Record<string, boolean>>({});

  // Theo dõi ảnh trước đó để thực hiện hiệu ứng chuyển ảnh mờ dần đan xen (crossfade) kiểu thước phim
  const [outgoingPhotoIndex, setOutgoingPhotoIndex] = useState<number | null>(null);
  const prevPhotoIndexRef = useRef<number>(0);

  // Ref điều khiển độ nghiêng 3D và hào quang phản ứng nhịp nhạc (không gây re-render hay rung chữ)
  const photoTiltRef = useRef<HTMLDivElement | null>(null);
  const audioHaloRef = useRef<HTMLDivElement | null>(null);
  const audioRimRef = useRef<HTMLDivElement | null>(null);
  const beatLevelRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const lastTickRef = useRef<number | null>(null);

  // Khôi phục file nhạc từ IndexedDB nếu đã tải lên ở phiên trước
  useEffect(() => {
    let cancelled = false;
    if (config.audio.hasCustomAudio && !config.audio.inlineDataUrl) {
      void loadAudioBlobFromDb().then((blob) => {
        if (cancelled || !blob) return;
        const url = URL.createObjectURL(blob);
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        objectUrlRef.current = url;
        setCustomAudioUrl(url);
      });
    }
    return () => {
      cancelled = true;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [config.audio.hasCustomAudio, config.audio.inlineDataUrl]);

  // Lưu cấu hình vào localStorage mỗi khi có chỉnh sửa
  const handleSaveConfig = useCallback((next: AppConfig) => {
    setConfig(next);
    setBrokenPhotoIds({});
    const saved = saveConfig(next);
    if (!saved) {
      setStorageWarning(
        'Dung lượng lưu trữ trình duyệt đã gần đầy. Vợ yêu hãy dùng ảnh gọn hơn hoặc dán link ảnh.'
      );
    } else {
      setStorageWarning('');
    }
  }, []);

  // Điều khiển phát / tạm dừng âm thanh đồng bộ với trạng thái sân khấu
  const syncAudioPlayback = useCallback(
    (shouldPlay: boolean, muted: boolean, audioSrc: string | null) => {
      const audioEl = audioRef.current;

      if (!shouldPlay || muted) {
        gentleAmbientPlayer.stop();
        if (audioEl && !audioEl.paused) {
          audioEl.pause();
        }
        return;
      }

      if (audioSrc && audioEl) {
        gentleAmbientPlayer.stop();
        if (audioEl.src !== audioSrc) {
          audioEl.src = audioSrc;
        }
        gentleAmbientPlayer.attachAudioElement(audioEl);
        void audioEl.play().catch(() => {
          // Trình duyệt có thể chặn nếu chưa có thao tác trực tiếp; có thể bấm nút loa để bật lại
        });
      } else {
        if (audioEl && !audioEl.paused) {
          audioEl.pause();
        }
        gentleAmbientPlayer.start();
      }
    },
    []
  );

  // Tự động đồng bộ audio khi stage, pause, mute hoặc nguồn nhạc thay đổi
  useEffect(() => {
    const effectivelyPaused = isPaused || showEditorPinGate || showEditorModal;
    const shouldPlay = stage === 'playing' && !effectivelyPaused;
    syncAudioPlayback(shouldPlay, isMuted, customAudioUrl);
  }, [stage, isPaused, isMuted, customAudioUrl, showEditorPinGate, showEditorModal, syncAudioPlayback]);

  useEffect(() => {
    return () => {
      gentleAmbientPlayer.stop();
    };
  }, []);

  // Bộ đếm thời gian chính xác 60 giây (tự động dừng khi chạm màn hình hoặc mở trình chỉnh sửa)
  useEffect(() => {
    const effectivelyPaused = isPaused || showEditorPinGate || showEditorModal;
    if (stage !== 'playing' || effectivelyPaused) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const prev = lastTickRef.current ?? now;
      const delta = now - prev;
      lastTickRef.current = now;

      setElapsedMs((current) => {
        const next = current + delta;
        if (next >= TOTAL_DURATION_MS) {
          setStage('finished');
          return TOTAL_DURATION_MS;
        }
        return next;
      });

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [stage, isPaused, showEditorPinGate, showEditorModal]);

  // Chuyển động nghiêng 3D nhẹ & Hào quang phản ứng theo nhịp nhạc (Audio-Reactive Glow)
  useEffect(() => {
    if (stage !== 'playing') {
      beatLevelRef.current = 0;
      return;
    }
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let targetRx = 0;
    let targetRy = 0;
    let currRx = 0;
    let currRy = 0;
    let smoothedBeat = 0;
    let rafId = 0;
    const startTime = performance.now();

    const onPointerMove = (e: PointerEvent) => {
      if (prefersReduced) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      targetRy = nx * 3.2;
      targetRx = -ny * 2.4;
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (prefersReduced) return;
      if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
        targetRy = Math.max(-3.2, Math.min(3.2, (e.gamma / 30) * 3.2));
        targetRx = Math.max(-2.4, Math.min(2.4, -((e.beta - 42) / 30) * 2.4));
      }
    };

    const animateFrame = (now: number) => {
      const t = (now - startTime) * 0.001;
      const pausedState = isPaused || showEditorPinGate || showEditorModal;

      if (!prefersReduced) {
        const swayRx = pausedState ? 0 : Math.sin(t * 0.9) * 0.9;
        const swayRy = pausedState ? 0 : Math.cos(t * 0.7) * 1.1;

        const destRx = pausedState ? 0 : targetRx + swayRx;
        const destRy = pausedState ? 0 : targetRy + swayRy;

        currRx += (destRx - currRx) * 0.06;
        currRy += (destRy - currRy) * 0.06;

        if (photoTiltRef.current) {
          photoTiltRef.current.style.transform = `perspective(1200px) rotateX(${currRx.toFixed(2)}deg) rotateY(${currRy.toFixed(2)}deg)`;
        }
      }

      // Đọc năng lượng âm thanh (hoặc nhịp điệu dự phòng) để điều khiển hào quang quanh khung ảnh
      const rawBeat = gentleAmbientPlayer.getBeatLevel(
        now,
        !pausedState,
        isMuted,
        audioRef.current
      );
      smoothedBeat += (rawBeat - smoothedBeat) * 0.14;
      beatLevelRef.current = smoothedBeat;

      if (audioHaloRef.current) {
        const scale = prefersReduced ? 1 : 1 + smoothedBeat * 0.14;
        const opacity = 0.62 + smoothedBeat * 0.38;
        audioHaloRef.current.style.transform = `scale(${scale.toFixed(3)})`;
        audioHaloRef.current.style.opacity = opacity.toFixed(3);
      }

      if (audioRimRef.current) {
        audioRimRef.current.style.opacity = (0.2 + smoothedBeat * 0.75).toFixed(3);
        audioRimRef.current.style.boxShadow = `0 0 ${(22 + smoothedBeat * 34).toFixed(1)}px rgba(255, 184, 206, ${(0.36 + smoothedBeat * 0.46).toFixed(2)}), inset 0 0 ${(8 + smoothedBeat * 10).toFixed(1)}px rgba(255, 232, 198, ${(0.25 + smoothedBeat * 0.42).toFixed(2)})`;
      }

      rafId = window.requestAnimationFrame(animateFrame);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
    rafId = window.requestAnimationFrame(animateFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
    };
  }, [stage, isPaused, isMuted, showEditorPinGate, showEditorModal]);

  // Xử lý mở khóa màn hình chính (2815) -> bắt đầu phát nhạc & đếm 60 giây ngay
  const handleUnlockApp = useCallback(() => {
    prevPhotoIndexRef.current = 0;
    setOutgoingPhotoIndex(null);
    setElapsedMs(0);
    setIsPaused(false);
    setStage('playing');
    syncAudioPlayback(true, isMuted, customAudioUrl);
  }, [customAudioUrl, isMuted, syncAudioPlayback]);

  const handleReplay = useCallback(() => {
    prevPhotoIndexRef.current = 0;
    setOutgoingPhotoIndex(null);
    setElapsedMs(0);
    setIsPaused(false);
    setStage('playing');
    syncAudioPlayback(true, isMuted, customAudioUrl);
  }, [customAudioUrl, isMuted, syncAudioPlayback]);

  // Touch-to-pause trên sân khấu chính
  const handleStageTogglePause = useCallback(() => {
    if (stage !== 'playing' || showEditorPinGate || showEditorModal) return;
    setIsPaused((prev) => !prev);
  }, [stage, showEditorModal, showEditorPinGate]);

  const handleAudioUpdated = useCallback((nextUrl: string | null) => {
    if (objectUrlRef.current && objectUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (nextUrl && nextUrl.startsWith('blob:')) {
      objectUrlRef.current = nextUrl;
    }
    setCustomAudioUrl(nextUrl);
  }, []);

  // Chia danh sách câu khen đều vào 4 làn chữ chạy ngang (2 làn trên, 2 làn dưới khung ảnh)
  const marqueeLanes = useMemo(() => {
    const list =
      config.compliments.length > 0 ? config.compliments : ['Vợ yêu thật sự rất tuyệt vời'];
    const lanes: [string[], string[], string[], string[]] = [[], [], [], []];
    list.forEach((item, index) => {
      lanes[index % 4].push(item);
    });
    return lanes.map((lane) => (lane.length > 0 ? lane : list)) as [
      string[],
      string[],
      string[],
      string[],
    ];
  }, [config.compliments]);

  // Tính ảnh hiện tại dựa trên tiến trình 60 giây
  const activePhotoIndex = useMemo(() => {
    const count = config.photos.length;
    if (count <= 1) return 0;
    const intervalMs = TOTAL_DURATION_MS / count;
    return Math.min(count - 1, Math.floor(elapsedMs / intervalMs));
  }, [config.photos.length, elapsedMs]);

  // Kích hoạt hiệu ứng crossfade đan xen mỗi khi đổi sang ảnh tiếp theo
  useEffect(() => {
    if (stage !== 'playing') {
      prevPhotoIndexRef.current = activePhotoIndex;
      setOutgoingPhotoIndex(null);
      return;
    }

    if (prevPhotoIndexRef.current !== activePhotoIndex) {
      const prevIdx = prevPhotoIndexRef.current;
      prevPhotoIndexRef.current = activePhotoIndex;
      setOutgoingPhotoIndex(prevIdx);
      const timer = window.setTimeout(() => {
        setOutgoingPhotoIndex((curr) => (curr === prevIdx ? null : curr));
      }, 1300);
      return () => window.clearTimeout(timer);
    }
  }, [activePhotoIndex, stage]);

  const effectivelyPaused = isPaused || showEditorPinGate || showEditorModal;
  const remainingSeconds = Math.max(0, Math.ceil((TOTAL_DURATION_MS - elapsedMs) / 1000));
  const formattedCountdown = `00:${String(remainingSeconds).padStart(2, '0')}`;
  const progressRatio = Math.min(1, Math.max(0, elapsedMs / TOTAL_DURATION_MS));

  // Cao trào lãng mạn trong 10 giây cuối cùng (00:10 -> 00:00)
  const isClimax = stage === 'playing' && elapsedMs >= TOTAL_DURATION_MS - CLIMAX_WINDOW_MS;

  // Giảm nhẹ độ nổi bật của chữ chạy xung quanh khi đang tạm dừng hoặc đang ở 10 giây cao trào
  const marqueeDimClass = isClimax
    ? 'opacity-20'
    : isPaused
      ? 'opacity-35'
      : 'opacity-100';

  const currentPhoto = config.photos[activePhotoIndex] ?? config.photos[0];
  const outgoingPhoto = outgoingPhotoIndex !== null ? config.photos[outgoingPhotoIndex] ?? null : null;
  const isCurrentPhotoBroken = currentPhoto ? Boolean(brokenPhotoIds[currentPhoto.id]) : false;
  const isOutgoingPhotoBroken = outgoingPhoto ? Boolean(brokenPhotoIds[outgoingPhoto.id]) : false;
  const kenBurnsClass = activePhotoIndex % 2 === 0 ? 'animate-ken-burns-in' : 'animate-ken-burns-out';

  return (
    <div className="relative min-h-dvh w-full text-[#3B1724] flex flex-col">
      {/* Không gian 3D hồng pastel (ngân hà, bong bóng pha lê hồng, trái tim 3D, chạm bung tim & gợn sóng) */}
      <RomanticScene3D
        isClimax={isClimax}
        isPaused={effectivelyPaused}
        beatLevelRef={beatLevelRef}
      />

      {/* Thẻ audio ẩn phục vụ phát nhạc nền MP3/WAV/M4A */}
      <audio ref={audioRef} loop preload="auto" playsInline />

      {stage === 'locked' && (
        <PasscodeGate
          mode="fullscreen"
          title="60 Giây Dành Riêng Cho Vợ Yêu"
          subtitle="Nhập mật khẩu 4 chữ số để mở khóa những lời khen ngọt ngào và kỷ niệm dành riêng cho vợ yêu."
          onUnlock={handleUnlockApp}
        />
      )}

      {stage === 'playing' && (
        <div className="relative z-10 h-dvh w-full flex flex-col overflow-hidden">
          {/* Thanh điều khiển trên cùng tối giản, không dùng backdrop-blur trên WebGL */}
          <header className="relative z-20 shrink-0 bg-[#FFF5F9]/92 border-b border-[#F3CEDC]/90">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 h-13 sm:h-14 flex items-center justify-between gap-4">
              <div className="min-w-0 flex items-center gap-2.5">
                <Heart className="w-4 h-4 text-[#D6336C] fill-[#D6336C]/25 shrink-0" />
                <span className="font-display text-lg sm:text-xl font-semibold text-[#3B1724] truncate">
                  {config.title}
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <div
                  className={`px-2.5 py-1 font-mono text-xs sm:text-sm font-medium tabular-nums transition-colors duration-500 ${
                    isClimax ? 'text-[#B82356]' : 'text-[#3B1724]'
                  }`}
                  aria-label={`Thời gian còn lại ${remainingSeconds} giây`}
                >
                  {formattedCountdown}
                </div>

                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                  title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#5C2438] hover:text-[#3B1724] hover:bg-[#FFE3EE] transition-colors"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setShowEditorPinGate(true)}
                  className="min-h-[40px] px-3 sm:px-3.5 rounded-full border border-[#F0C7D6] bg-white hover:bg-[#FFF0F5] text-xs font-medium text-[#3B1724] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-xs"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#D6336C]" />
                  <span className="hidden sm:inline">Chỉnh sửa</span>
                  <Lock className="w-3 h-3 text-[#8E596B]" />
                </button>
              </div>
            </div>

            {/* Thanh tiến trình 60 giây mảnh mượt bằng transform scaleX */}
            <div className="h-[2.5px] w-full bg-[#F5D6E2] overflow-hidden">
              <div
                className="h-full w-full bg-[#D6336C] origin-left transition-transform duration-100 ease-linear"
                style={{ transform: `scaleX(${progressRatio})` }}
              />
            </div>
          </header>

          {storageWarning && (
            <div className="px-4 py-1.5 bg-[#FFF0F2]/95 text-center text-xs text-[#B41E3A] border-b border-[#F8C8D0]">
              {storageWarning}
            </div>
          )}

          {/* Sân khấu trình diễn: chạm nền bung tim & gợn sóng 3D, chỉ chạm vào khung ảnh mới tạm dừng/tiếp tục */}
          <main className="relative flex-1 flex flex-col justify-between py-1 sm:py-2.5 overflow-hidden touch-none select-none">
            {/* Dải chữ chạy ngang phía trên khung ảnh */}
            <section
              className={`shrink-0 space-y-0.5 transition-opacity duration-700 ${marqueeDimClass}`}
            >
              <MarqueeLane
                items={marqueeLanes[0]}
                direction="left"
                secondsPerChar={0.27}
                isPaused={effectivelyPaused}
                variant="serif"
              />
              <MarqueeLane
                items={marqueeLanes[1]}
                direction="right"
                secondsPerChar={0.31}
                isPaused={effectivelyPaused}
                variant="sans"
              />
            </section>

            {/* Khu vực trung tâm: Dòng kỷ niệm + Khung ảnh 3D ôm gọn tỷ lệ + 2 dòng chữ cố định hai bên */}
            <section className="flex-1 min-h-0 flex flex-col items-center justify-center px-2 sm:px-5 lg:px-8 py-1 sm:py-2">
              {config.anniversaryLabel.trim() && (
                <div className="mb-1 sm:mb-1.5 text-[11px] sm:text-xs font-medium text-[#7A2044]/90 tracking-wide text-center max-w-[90vw] truncate drop-shadow-[0_1px_1px_rgba(255,255,255,0.8)]">
                  {config.anniversaryLabel}
                </div>
              )}

              <div className="w-full flex items-center justify-center gap-2 sm:gap-3.5 md:gap-5 lg:gap-7 xl:gap-9">
                {/* Dòng chữ cố định bên trái khung ảnh (đứng yên rõ nét) */}
                <div className="shrink-0 flex items-center justify-center [writing-mode:vertical-rl] rotate-180 sm:[writing-mode:horizontal-tb] sm:rotate-0">
                  <div className="animate-love-pulse font-display italic font-semibold text-[14px] sm:text-[15px] md:text-base lg:text-xl xl:text-2xl text-[#8A1745] text-center leading-snug tracking-wide drop-shadow-[0_0_12px_rgba(255,255,255,0.92)] select-none">
                    <span className="block whitespace-nowrap">Bi yêuuuuu vợ nhiềuuu,</span>
                    <span className="block whitespace-nowrap">mãi yêuu vợ của biii</span>
                  </div>
                </div>

                {/* Khung ảnh trung tâm nổi trong không gian 3D + Sợi chỉ ánh sáng + Hào quang theo nhịp nhạc + Phản chiếu mặt nước */}
                <div
                  ref={photoTiltRef}
                  className="relative min-w-0 inline-flex flex-col items-center justify-center will-change-transform"
                >
                  <div className="relative inline-flex items-center justify-center">
                    {/* Sợi chỉ ánh sáng mảnh bên trái nối nhẹ từ chữ cố định vào ôm lấy khung ảnh */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 64 120"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute right-full top-1/2 -translate-y-1/2 -mr-1.5 w-6 sm:w-9 md:w-12 lg:w-14 h-24 sm:h-32 md:h-40 z-0 overflow-visible"
                    >
                      <defs>
                        <linearGradient id="threadLeftGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                          <stop offset="0%" stopColor="#FF9EC6" stopOpacity="0" />
                          <stop offset="45%" stopColor="#FFC9B5" stopOpacity="0.65" />
                          <stop offset="100%" stopColor="#FFE6B8" stopOpacity="0.92" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M 2 60 C 26 60, 36 30, 62 14"
                        fill="none"
                        stroke="url(#threadLeftGrad)"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 2 60 C 26 60, 36 30, 62 14"
                        fill="none"
                        stroke="#FFF4DC"
                        strokeWidth="2"
                        strokeLinecap="round"
                        className="animate-light-thread"
                        style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                      />
                      <path
                        d="M 2 60 C 26 60, 36 90, 62 106"
                        fill="none"
                        stroke="url(#threadLeftGrad)"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 2 60 C 26 60, 36 90, 62 106"
                        fill="none"
                        stroke="#FFF4DC"
                        strokeWidth="2"
                        strokeLinecap="round"
                        className="animate-light-thread"
                        style={{
                          animationPlayState: effectivelyPaused ? 'paused' : 'running',
                          animationDelay: '-1.8s',
                        }}
                      />
                    </svg>

                    {/* Sợi chỉ ánh sáng mảnh bên phải nối nhẹ từ chữ cố định vào ôm lấy khung ảnh */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 64 120"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 -ml-1.5 w-6 sm:w-9 md:w-12 lg:w-14 h-24 sm:h-32 md:h-40 z-0 overflow-visible"
                    >
                      <defs>
                        <linearGradient id="threadRightGrad" x1="100%" y1="50%" x2="0%" y2="50%">
                          <stop offset="0%" stopColor="#FF9EC6" stopOpacity="0" />
                          <stop offset="45%" stopColor="#FFC9B5" stopOpacity="0.65" />
                          <stop offset="100%" stopColor="#FFE6B8" stopOpacity="0.92" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M 62 60 C 38 60, 28 30, 2 14"
                        fill="none"
                        stroke="url(#threadRightGrad)"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 62 60 C 38 60, 28 30, 2 14"
                        fill="none"
                        stroke="#FFF4DC"
                        strokeWidth="2"
                        strokeLinecap="round"
                        className="animate-light-thread"
                        style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                      />
                      <path
                        d="M 62 60 C 38 60, 28 90, 2 106"
                        fill="none"
                        stroke="url(#threadRightGrad)"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 62 60 C 38 60, 28 90, 2 106"
                        fill="none"
                        stroke="#FFF4DC"
                        strokeWidth="2"
                        strokeLinecap="round"
                        className="animate-light-thread"
                        style={{
                          animationPlayState: effectivelyPaused ? 'paused' : 'running',
                          animationDelay: '-1.8s',
                        }}
                      />
                    </svg>

                    {/* Vầng sáng phản ứng theo nhịp nhạc + hào quang ấm áp đa tầng quanh khung ảnh */}
                    <div
                      ref={audioHaloRef}
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-8 sm:-inset-12 rounded-[52px] will-change-transform"
                    >
                      <div
                        className={`w-full h-full relative transition-all duration-1000 ${
                          isClimax ? 'opacity-100 scale-112' : 'opacity-84 scale-100'
                        }`}
                      >
                        <div
                          className="absolute inset-0 rounded-[52px] blur-2xl animate-aura-breathe"
                          style={{
                            animationPlayState: effectivelyPaused ? 'paused' : 'running',
                            background: isClimax
                              ? 'radial-gradient(circle, rgba(255,224,186,0.95) 0%, rgba(255,162,198,0.68) 46%, rgba(255,210,224,0.22) 68%, transparent 82%)'
                              : 'radial-gradient(circle, rgba(255,228,204,0.88) 0%, rgba(255,172,204,0.52) 48%, transparent 78%)',
                          }}
                        />
                        <div
                          className="absolute inset-2 rounded-[48px] blur-xl animate-aura-orbit"
                          style={{
                            animationPlayState: effectivelyPaused ? 'paused' : 'running',
                            background: isClimax
                              ? 'conic-gradient(from 0deg, rgba(255,232,188,0.65), rgba(255,178,210,0.48), rgba(255,220,192,0.62), rgba(255,184,216,0.45), rgba(255,232,188,0.65))'
                              : 'conic-gradient(from 0deg, rgba(255,230,196,0.42), rgba(255,186,214,0.3), rgba(255,226,204,0.4), rgba(255,190,218,0.28), rgba(255,230,196,0.42))',
                          }}
                        />
                      </div>
                    </div>

                    {/* Viền ánh sáng phản ứng trực tiếp theo từng nhịp điệu nhạc nền */}
                    <div
                      ref={audioRimRef}
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1 rounded-[27px] sm:rounded-[31px] border border-[#FFE2C8]/80 z-0"
                    />

                    <div
                      onClick={handleStageTogglePause}
                      role="button"
                      tabIndex={0}
                      aria-label={
                        isPaused
                          ? 'Đang tạm dừng. Chạm vào ảnh để tiếp tục trình diễn'
                          : 'Đang trình diễn. Chạm vào ảnh để tạm dừng'
                      }
                      onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault();
                          handleStageTogglePause();
                        }
                      }}
                      className={`relative z-10 inline-flex items-center justify-center rounded-[24px] sm:rounded-[28px] overflow-hidden bg-white/90 border-[3px] border-white cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#D6336C]/45 transition-all duration-1000 ${
                        isClimax
                          ? 'ring-2 ring-[#FFC6B8]/95 shadow-[0_28px_78px_-12px_rgba(214,51,108,0.48),0_0_64px_rgba(255,204,176,0.92)]'
                          : 'ring-1 ring-[#F4A7C0]/80 shadow-[0_24px_60px_-14px_rgba(190,45,98,0.34),0_0_38px_rgba(255,190,204,0.66)]'
                      }`}
                    >
                      {/* Ảnh cũ mờ dần đan xen có chiều sâu 3D (crossfade out) */}
                      {outgoingPhoto && !isOutgoingPhotoBroken && outgoingPhotoIndex !== activePhotoIndex && (
                        <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none animate-film-out">
                          <img
                            src={outgoingPhoto.src}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className={`max-w-full max-h-full object-contain ${
                              (outgoingPhotoIndex ?? 0) % 2 === 0
                                ? 'animate-ken-burns-in'
                                : 'animate-ken-burns-out'
                            }`}
                            style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                          />
                        </div>
                      )}

                      {/* Ảnh hiện tại (crossfade 3D in + Ken Burns zoom cực chậm kiểu thước phim, ôm chuẩn tỷ lệ ảnh gốc) */}
                      {!currentPhoto || isCurrentPhotoBroken ? (
                        <div className="relative z-10 w-[210px] sm:w-[290px] md:w-[340px] h-[180px] sm:h-[230px] flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br from-[#FFF2F6] to-[#FFE3DC] text-[#6E3B4D]">
                          <ImageOff className="w-8 h-8 mb-2 text-[#D6336C]/65" />
                          <p className="text-sm font-medium text-[#3B1724]">
                            Không thể tải ảnh từ đường dẫn này
                          </p>
                          <p className="text-xs mt-1 text-[#6E3B4D]">
                            Vợ yêu có thể mở mục Chỉnh sửa để chọn ảnh khác.
                          </p>
                        </div>
                      ) : (
                        <div
                          key={currentPhoto.id}
                          className={`relative z-10 inline-flex items-center justify-center ${
                            outgoingPhotoIndex !== null ? 'animate-film-in' : ''
                          }`}
                        >
                          <img
                            src={currentPhoto.src}
                            alt={
                              currentPhoto.caption || `Ảnh kỷ niệm của vợ yêu ${activePhotoIndex + 1}`
                            }
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenPhotoIds((prev) => ({ ...prev, [currentPhoto.id]: true }))
                            }
                            className={`block w-auto h-auto max-w-[64vw] sm:max-w-[290px] md:max-w-[380px] lg:max-w-[480px] xl:max-w-[560px] max-h-[36dvh] sm:max-h-[40dvh] md:max-h-[43dvh] object-contain ${kenBurnsClass}`}
                            style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                          />
                        </div>
                      )}

                      {/* Lớp phủ nhẹ hiển thị ngay trên khung ảnh khi chạm vào ảnh để tạm dừng */}
                      {isPaused && (
                        <div className="absolute inset-0 z-20 bg-[#3B1724]/24 flex items-center justify-center p-3">
                          <div className="px-4 py-2 rounded-2xl bg-white/95 border border-[#F3D5DF] shadow-lg flex items-center justify-center gap-2 text-[#3B1724] max-w-[92%] text-center">
                            <Play className="w-3.5 h-3.5 text-[#D6336C] fill-[#D6336C] shrink-0" />
                            <span className="text-xs sm:text-sm font-medium leading-snug">
                              Đã tạm dừng · Chạm vào ảnh để tiếp tục
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Hiệu ứng mặt nước phản chiếu lung linh gợn sóng ngay dưới đáy khung ảnh */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none relative w-[94%] h-6 sm:h-9 md:h-10 mt-0.5 sm:mt-1 rounded-b-[24px] overflow-hidden select-none"
                    style={{
                      WebkitMaskImage:
                        'linear-gradient(to bottom, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.22) 56%, transparent 100%)',
                      maskImage:
                        'linear-gradient(to bottom, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.22) 56%, transparent 100%)',
                    }}
                  >
                    {currentPhoto && !isCurrentPhotoBroken ? (
                      <img
                        src={currentPhoto.src}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-bottom opacity-45 blur-[1.4px] animate-water-sway"
                        style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                      />
                    ) : (
                      <div
                        className="w-full h-full opacity-55 animate-water-sway"
                        style={{
                          animationPlayState: effectivelyPaused ? 'paused' : 'running',
                          background:
                            'radial-gradient(ellipse at 50% 0%, rgba(255,190,215,0.75) 0%, rgba(255,222,200,0.35) 55%, transparent 85%)',
                        }}
                      />
                    )}

                    {/* Các gợn sóng ánh sáng hồng - vàng trôi lăn tăn trên mặt nước */}
                    <div
                      className="absolute inset-0 animate-water-caustic"
                      style={{
                        animationPlayState: effectivelyPaused ? 'paused' : 'running',
                        background:
                          'repeating-linear-gradient(180deg, rgba(255,255,255,0.45) 0px, rgba(255,255,255,0.45) 1.5px, rgba(255,190,218,0.12) 4px, transparent 8px)',
                      }}
                    />
                    <div className="absolute top-0 inset-x-4 h-[1.5px] bg-gradient-to-r from-transparent via-white/85 to-transparent" />
                  </div>
                </div>

                {/* Dòng chữ cố định bên phải khung ảnh */}
                <div className="shrink-0 flex items-center justify-center [writing-mode:vertical-rl] sm:[writing-mode:horizontal-tb]">
                  <div className="animate-love-pulse font-display italic font-semibold text-[14px] sm:text-[15px] md:text-base lg:text-xl xl:text-2xl text-[#8A1745] text-center leading-snug tracking-wide drop-shadow-[0_0_12px_rgba(255,255,255,0.92)] select-none">
                    <span className="block whitespace-nowrap">Bi yêuuuuu vợ nhiềuuu,</span>
                    <span className="block whitespace-nowrap">mãi yêuu vợ của biii</span>
                  </div>
                </div>
              </div>

              {/* Khu vực chú thích ảnh / Thông điệp cao trào ở 10 giây cuối */}
              <div className="mt-2 sm:mt-2.5 text-center max-w-xl px-3">
                {isClimax ? (
                  <div className="animate-climax-enter px-4 py-2 rounded-2xl bg-white/92 border border-[#F6CBD9] shadow-[0_8px_24px_-8px_rgba(214,51,108,0.22)]">
                    <p className="font-display italic font-semibold text-[15px] sm:text-lg md:text-xl text-[#7A143D] leading-snug">
                      {config.climaxMessage}
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="font-display italic font-semibold text-base sm:text-xl text-[#3B1724] leading-snug line-clamp-1 sm:line-clamp-2 drop-shadow-[0_1px_1px_rgba(255,255,255,0.8)]">
                      {currentPhoto?.caption || 'Những khoảnh khắc dịu dàng bên vợ yêu'}
                    </p>
                    <div className="mt-0.5 text-[11px] sm:text-xs text-[#6E3B4D] flex items-center justify-center gap-2 tabular-nums">
                      <span>
                        Ảnh {activePhotoIndex + 1} / {config.photos.length}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {isPaused ? (
                          <>
                            <Play className="w-3 h-3" />
                            <span>Chạm vào ảnh để tiếp tục</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-3 h-3" />
                            <span>Chạm ảnh tạm dừng · Chạm nền bung tim</span>
                          </>
                        )}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Dải chữ chạy ngang phía dưới khung ảnh */}
            <section
              className={`shrink-0 space-y-0.5 transition-opacity duration-700 ${marqueeDimClass}`}
            >
              <MarqueeLane
                items={marqueeLanes[2]}
                direction="right"
                secondsPerChar={0.28}
                isPaused={effectivelyPaused}
                variant="serif"
              />
              <MarqueeLane
                items={marqueeLanes[3]}
                direction="left"
                secondsPerChar={0.32}
                isPaused={effectivelyPaused}
                variant="sans"
              />
            </section>
          </main>
        </div>
      )}

      {/* Tấm thiệp lãng mạn kèm "Thư nhắn cuối cùng" dành cho vợ yêu khi hoàn tất 60 giây */}
      {stage === 'finished' && (
        <main className="relative z-10 min-h-dvh w-full flex items-center justify-center p-4 sm:p-8">
          <div className="relative w-full max-w-2xl bg-white/95 border-2 border-white ring-1 ring-[#F4A7C0]/75 rounded-[28px] p-3 sm:p-4 shadow-[0_28px_75px_-18px_rgba(190,45,98,0.32),0_0_42px_rgba(255,190,210,0.58)]">
            <div className="rounded-[20px] border border-[#F5CBD9]/85 bg-gradient-to-b from-[#FFFDFD] to-[#FFF6F9] px-5 py-7 sm:px-10 sm:py-10 text-center">
              {config.anniversaryLabel.trim() && (
                <div className="text-xs font-medium text-[#B82356] tracking-wide mb-4">
                  {config.anniversaryLabel}
                </div>
              )}

              <div className="inline-flex items-center justify-center rounded-2xl overflow-hidden bg-[#FFF2F6] border-2 border-white ring-1 ring-[#F4A7C0]/65 shadow-[0_14px_38px_-12px_rgba(214,51,108,0.28)] mb-6">
                {currentPhoto && !isCurrentPhotoBroken ? (
                  <img
                    src={currentPhoto.src}
                    alt={currentPhoto.caption || 'Khoảnh khắc kỷ niệm của vợ yêu'}
                    referrerPolicy="no-referrer"
                    className="block w-auto h-auto max-w-[74vw] sm:max-w-[360px] max-h-[30dvh] object-contain"
                  />
                ) : (
                  <div className="w-56 h-40 flex items-center justify-center text-[#D6336C]">
                    <Heart className="w-10 h-10 fill-[#D6336C]/20" />
                  </div>
                )}
              </div>

              <div className="text-xs font-medium text-[#8E4962] tracking-wide mb-2">
                Thư nhắn cuối cùng dành cho vợ yêu
              </div>

              <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#3B1724] leading-tight text-balance">
                {config.finaleTitle}
              </h2>

              <p className="mt-4 text-sm sm:text-base text-[#5C2438] leading-relaxed max-w-lg mx-auto whitespace-pre-line">
                {config.finaleMessage}
              </p>

              <div className="mt-5 font-display italic text-lg text-[#8A1745]">
                Bi yêuuuuu vợ nhiềuuu, mãi yêuu vợ của biii ♥
              </div>

              <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleReplay}
                  className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-[#D6336C] text-white text-sm font-medium hover:bg-[#B82356] transition-colors flex items-center justify-center gap-2 shadow-sm"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Phát lại từ đầu</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEditorPinGate(true)}
                  className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-white border border-[#F3D2DE] text-sm font-medium text-[#3B1724] hover:bg-[#FFEBF2] transition-colors flex items-center justify-center gap-2"
                >
                  <SlidersHorizontal className="w-4 h-4 text-[#D6336C]" />
                  <span>Chỉnh sửa kỷ niệm &amp; thư nhắn</span>
                  <Lock className="w-3.5 h-3.5 text-[#8E596B]" />
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* Cổng xác thực mật khẩu 2815 trước khi mở trình chỉnh sửa */}
      {showEditorPinGate && (
        <PasscodeGate
          mode="modal"
          title="Xác thực quyền chỉnh sửa"
          subtitle="Vợ yêu nhập mật khẩu 4 chữ số để thêm ảnh kỷ niệm, lời khen, thư nhắn hoặc nhạc nền."
          onUnlock={() => {
            setShowEditorPinGate(false);
            setShowEditorModal(true);
          }}
          onClose={() => setShowEditorPinGate(false)}
        />
      )}

      {/* Trình chỉnh sửa ảnh, lời khen, lời nhắn và nhạc nền */}
      {showEditorModal && (
        <EditorModal
          config={config}
          onSaveConfig={handleSaveConfig}
          onAudioUpdated={handleAudioUpdated}
          onClose={() => setShowEditorModal(false)}
        />
      )}
    </div>
  );
}
