import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart,
  ImageOff,
  Lock,
  Pause,
  Play,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { EditorModal } from './components/EditorModal';
import { FinaleCard } from './components/FinaleCard';
import { IntroStage } from './components/IntroStage';
import { MarqueeLane } from './components/MarqueeLane';
import { PasscodeGate } from './components/PasscodeGate';
import {
  IntroPhaseState,
  RomanticScene3D,
  SceneTimelineState,
} from './components/RomanticScene3D';
import { AppConfig, AppStage } from './types';
import { gentleAmbientPlayer } from './utils/ambientAudio';
import {
  loadAllPhotoDataFromDb,
  loadAudioBlobFromDb,
  loadConfig,
  saveConfig,
  SHOW_DURATION_SECONDS,
} from './utils/storage';

const TOTAL_DURATION_MS = SHOW_DURATION_SECONDS * 1000;
const ACT_2_START_MS = 20_000; // Hồi 2: 00:20 -> 00:45 (Ngọt ngào)
const CLIMAX_WINDOW_MS = 15_000; // Hồi 3: 00:45 -> 01:00 (Cao trào & lắng đọng)
const SERENE_START_MS = 55_000; // 00:55 -> 01:00 (Ánh hồng đào ấm áp & khép màn thư thái)

export default function App() {
  const [config, setConfig] = useState<AppConfig>(() => loadConfig());
  const [stage, setStage] = useState<AppStage>('locked');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const elapsedMsRef = useRef<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Quản lý Phân cảnh Dạo đầu Điện ảnh, cú chuyển cảnh và bộ đếm lượt phát lại sạch sẽ
  const [isIntroExiting, setIsIntroExiting] = useState<boolean>(false);
  const [introRunKey, setIntroRunKey] = useState<number>(0);
  const [showRunKey, setShowRunKey] = useState<number>(0);
  const introExitTimerRef = useRef<number | null>(null);
  const introPhaseRef = useRef<IntroPhaseState>({
    active: false,
    progress: 0,
    converging: false,
  });
  const sceneTimelineRef = useRef<SceneTimelineState>({
    elapsedMs: 0,
    stage: 'locked',
    runKey: 0,
  });

  // Bảo vệ trình chỉnh sửa bằng mật khẩu 4 số (2815)
  const [showEditorPinGate, setShowEditorPinGate] = useState<boolean>(false);
  const [showEditorModal, setShowEditorModal] = useState<boolean>(false);

  // Quản lý nguồn âm thanh vĩnh viễn (Link URL cố định / IndexedDB / Data URL cũ)
  const [customAudioUrl, setCustomAudioUrl] = useState<string | null>(() => {
    if (config.audio.sourceType === 'url' && config.audio.url) {
      return config.audio.url;
    }
    return config.audio.inlineDataUrl || null;
  });

  // Quản lý nguồn ảnh vĩnh viễn khôi phục từ IndexedDB dạng Data URL tối ưu (không dùng blob URL tạm)
  const [resolvedPhotoSrcs, setResolvedPhotoSrcs] = useState<Record<string, string>>({});
  const resolvedPhotoSrcsRef = useRef<Record<string, string>>({});
  resolvedPhotoSrcsRef.current = resolvedPhotoSrcs;

  const [storageWarning, setStorageWarning] = useState<string>('');
  const [audioPlaybackFallback, setAudioPlaybackFallback] = useState<boolean>(false);
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Record<string, boolean>>({});

  // Theo dõi ảnh trước đó để thực hiện hiệu ứng chuyển ảnh mờ dần đan xen (crossfade) đồng bộ tạm dừng
  const [outgoingPhotoIndex, setOutgoingPhotoIndex] = useState<number | null>(null);
  const prevPhotoIndexRef = useRef<number>(0);
  const crossfadeRemainingMsRef = useRef<number>(0);

  // Ref điều khiển độ nghiêng 3D và hào quang phản ứng nhịp nhạc (không gây re-render hay rung chữ)
  const photoTiltRef = useRef<HTMLDivElement | null>(null);
  const audioHaloRef = useRef<HTMLDivElement | null>(null);
  const audioRimRef = useRef<HTMLDivElement | null>(null);
  const beatLevelRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedAudioSrcRef = useRef<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const lastTickRef = useRef<number | null>(null);

  // Khôi phục toàn bộ ảnh đã tải lên từ IndexedDB khi mở hoặc tải lại trang (F5)
  useEffect(() => {
    let cancelled = false;
    const activeIds = new Set(config.photos.map((p) => p.id));

    setResolvedPhotoSrcs((prev) => {
      let pruned = false;
      const next: Record<string, string> = {};
      Object.entries(prev).forEach(([id, src]) => {
        if (activeIds.has(id)) {
          next[id] = src;
        } else {
          pruned = true;
        }
      });
      return pruned ? next : prev;
    });

    const missingIds = config.photos
      .filter((p) => p.storageKind === 'indexeddb' && !resolvedPhotoSrcsRef.current[p.id])
      .map((p) => p.id);

    if (missingIds.length > 0) {
      void loadAllPhotoDataFromDb(missingIds).then((loadedMap) => {
        if (cancelled) return;
        const loadedKeys = Object.keys(loadedMap);
        if (loadedKeys.length > 0) {
          setResolvedPhotoSrcs((prev) => ({ ...prev, ...loadedMap }));
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [config.photos]);

  // Khôi phục file nhạc từ IndexedDB hoặc link nhạc vĩnh viễn khi mở / tải lại trang (F5)
  useEffect(() => {
    let cancelled = false;
    setAudioPlaybackFallback(false);

    if (config.audio.sourceType === 'url' && config.audio.url) {
      setCustomAudioUrl(config.audio.url);
      return;
    }

    if (config.audio.hasCustomAudio && config.audio.sourceType === 'upload' && !config.audio.inlineDataUrl) {
      void loadAudioBlobFromDb().then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setCustomAudioUrl(null);
          return;
        }
        const url = URL.createObjectURL(blob);
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        objectUrlRef.current = url;
        setCustomAudioUrl(url);
      });
    } else if (!config.audio.hasCustomAudio) {
      setCustomAudioUrl(null);
    }

    return () => {
      cancelled = true;
    };
  }, [config.audio.hasCustomAudio, config.audio.sourceType, config.audio.url, config.audio.inlineDataUrl]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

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

  // Điều khiển phát / tạm dừng âm thanh đồng bộ với trạng thái sân khấu (có fade-in ở Dạo đầu & êm dịu ở Thiệp cuối)
  const syncAudioPlayback = useCallback(
    (
      shouldPlay: boolean,
      muted: boolean,
      audioSrc: string | null,
      fadeIn = false,
      targetVolume = 1,
      useFallback = false
    ) => {
      const audioEl = audioRef.current;

      if (!shouldPlay || muted) {
        gentleAmbientPlayer.stop();
        gentleAmbientPlayer.cancelAudioElementFade();
        if (audioEl && !audioEl.paused) {
          audioEl.pause();
        }
        return;
      }

      if (audioSrc && audioEl && !useFallback) {
        gentleAmbientPlayer.stop();
        const currentAttrSrc = audioEl.getAttribute('src');
        const isSwitchingSource =
          loadedAudioSrcRef.current !== audioSrc || currentAttrSrc !== audioSrc;

        if (isSwitchingSource) {
          loadedAudioSrcRef.current = audioSrc;
          audioEl.src = audioSrc;
        }

        gentleAmbientPlayer.attachAudioElement(audioEl);
        const shouldFade = fadeIn && (audioEl.paused || isSwitchingSource);
        if (shouldFade) {
          gentleAmbientPlayer.fadeInAudioElement(audioEl, 2400, targetVolume);
        } else if (Math.abs(audioEl.volume - targetVolume) > 0.02) {
          gentleAmbientPlayer.setAudioElementVolume(
            audioEl,
            targetVolume,
            audioEl.paused ? 350 : 1200
          );
        }

        if (audioEl.paused || isSwitchingSource) {
          void audioEl.play().catch(() => {
            // Trình duyệt có thể chặn autoplay nếu chưa có thao tác trực tiếp; có thể bấm nút loa để bật lại
          });
        }
      } else {
        gentleAmbientPlayer.cancelAudioElementFade();
        if (audioEl && !audioEl.paused) {
          audioEl.pause();
        }
        gentleAmbientPlayer.start(fadeIn ? 2.2 : 0.4, 0.16 * targetVolume);
      }
    },
    []
  );

  // Tự động đồng bộ audio khi stage, pause, mute hoặc nguồn nhạc thay đổi (liền mạch từ Dạo đầu -> 60s -> Thiệp cuối)
  useEffect(() => {
    const effectivelyPaused = isPaused || showEditorPinGate || showEditorModal;
    const shouldPlay =
      (stage === 'intro' || stage === 'playing' || stage === 'finished') && !effectivelyPaused;
    const targetVolume = stage === 'finished' ? 0.48 : 1;
    syncAudioPlayback(
      shouldPlay,
      isMuted,
      customAudioUrl,
      false,
      targetVolume,
      audioPlaybackFallback
    );
  }, [
    stage,
    isPaused,
    isMuted,
    customAudioUrl,
    audioPlaybackFallback,
    showEditorPinGate,
    showEditorModal,
    syncAudioPlayback,
  ]);

  useEffect(() => {
    return () => {
      gentleAmbientPlayer.stop();
      gentleAmbientPlayer.cancelAudioElementFade();
      if (introExitTimerRef.current !== null) {
        window.clearTimeout(introExitTimerRef.current);
      }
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

      const next = Math.min(TOTAL_DURATION_MS, elapsedMsRef.current + delta);
      elapsedMsRef.current = next;
      setElapsedMs(next);

      if (next >= TOTAL_DURATION_MS) {
        setStage('finished');
        return;
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [stage, isPaused, showEditorPinGate, showEditorModal]);

  // Chuyển động nghiêng 3D nhẹ & Hào quang phản ứng theo nhịp nhạc (Audio-Reactive Glow)
  useEffect(() => {
    if (stage !== 'intro' && stage !== 'playing') {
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

  // Xử lý mở khóa màn hình chính (2815) -> vào Phân cảnh Dạo đầu Điện ảnh và fade-in nhạc nền
  const handleUnlockApp = useCallback(() => {
    if (introExitTimerRef.current !== null) {
      window.clearTimeout(introExitTimerRef.current);
      introExitTimerRef.current = null;
    }
    prevPhotoIndexRef.current = 0;
    crossfadeRemainingMsRef.current = 0;
    beatLevelRef.current = 0;
    setOutgoingPhotoIndex(null);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setIsPaused(false);
    setIsIntroExiting(false);
    introPhaseRef.current = { active: true, progress: 0, converging: false };
    setAudioPlaybackFallback(false);
    setShowRunKey((k) => k + 1);
    setIntroRunKey((k) => k + 1);
    setStage('intro');
    syncAudioPlayback(true, isMuted, customAudioUrl, true, 1, false);
  }, [customAudioUrl, isMuted, syncAudioPlayback]);

  // Chuyển cảnh lóe sáng hồng ấm áp (bloom crossfade) từ Phần dạo đầu sang màn hình 60 giây chính
  const handleCompleteIntro = useCallback(() => {
    if (introExitTimerRef.current !== null) {
      window.clearTimeout(introExitTimerRef.current);
    }
    prevPhotoIndexRef.current = 0;
    crossfadeRemainingMsRef.current = 0;
    setOutgoingPhotoIndex(null);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setIsPaused(false);
    setIsIntroExiting(true);
    introPhaseRef.current.active = false;
    introPhaseRef.current.converging = false;
    setStage('playing');
    introExitTimerRef.current = window.setTimeout(() => {
      setIsIntroExiting(false);
      introExitTimerRef.current = null;
    }, 880);
  }, []);

  // Phát lại từ đầu: reset sạch sẽ đồng hồ, nhạc nền, chuyển cảnh và toàn bộ hiệu ứng
  const handleReplayIntro = useCallback(() => {
    if (introExitTimerRef.current !== null) {
      window.clearTimeout(introExitTimerRef.current);
      introExitTimerRef.current = null;
    }
    setShowEditorModal(false);
    setShowEditorPinGate(false);
    setAudioPlaybackFallback(false);
    prevPhotoIndexRef.current = 0;
    crossfadeRemainingMsRef.current = 0;
    beatLevelRef.current = 0;
    if (photoTiltRef.current) {
      photoTiltRef.current.style.transform = '';
    }
    if (audioRef.current) {
      try {
        audioRef.current.currentTime = 0;
      } catch {
        // Bỏ qua nếu trình duyệt chưa sẵn sàng seek
      }
    }
    setOutgoingPhotoIndex(null);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setIsPaused(false);
    setIsIntroExiting(false);
    introPhaseRef.current = { active: true, progress: 0, converging: false };
    setShowRunKey((k) => k + 1);
    setIntroRunKey((k) => k + 1);
    setStage('intro');
    syncAudioPlayback(true, isMuted, customAudioUrl, true, 1, false);
  }, [customAudioUrl, isMuted, syncAudioPlayback]);

  const handleReplay = useCallback(() => {
    if (introExitTimerRef.current !== null) {
      window.clearTimeout(introExitTimerRef.current);
      introExitTimerRef.current = null;
    }
    setIsIntroExiting(false);
    setAudioPlaybackFallback(false);
    introPhaseRef.current = { active: false, progress: 1, converging: false };
    prevPhotoIndexRef.current = 0;
    crossfadeRemainingMsRef.current = 0;
    beatLevelRef.current = 0;
    if (photoTiltRef.current) {
      photoTiltRef.current.style.transform = '';
    }
    if (audioRef.current) {
      try {
        audioRef.current.currentTime = 0;
      } catch {
        // Bỏ qua nếu trình duyệt chưa sẵn sàng seek
      }
    }
    setOutgoingPhotoIndex(null);
    elapsedMsRef.current = 0;
    setElapsedMs(0);
    setIsPaused(false);
    setShowRunKey((k) => k + 1);
    setStage('playing');
    syncAudioPlayback(true, isMuted, customAudioUrl, false, 1, false);
  }, [customAudioUrl, isMuted, syncAudioPlayback]);

  // Touch-to-pause trên sân khấu chính
  const handleStageTogglePause = useCallback(() => {
    if (stage !== 'playing' || showEditorPinGate || showEditorModal) return;
    setIsPaused((prev) => !prev);
  }, [stage, showEditorModal, showEditorPinGate]);

  const handlePhotosDataStored = useCallback((entries: Record<string, string>) => {
    setResolvedPhotoSrcs((prev) => ({ ...prev, ...entries }));
    setBrokenPhotoIds({});
  }, []);

  const handleAudioUpdated = useCallback((nextUrl: string | null) => {
    if (objectUrlRef.current && objectUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (nextUrl && nextUrl.startsWith('blob:')) {
      objectUrlRef.current = nextUrl;
    }
    loadedAudioSrcRef.current = null;
    setAudioPlaybackFallback(false);
    setStorageWarning('');
    if (audioRef.current) {
      audioRef.current.pause();
      if (!nextUrl) {
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      } else {
        try {
          audioRef.current.currentTime = 0;
        } catch {
          // Bỏ qua nếu chưa sẵn sàng seek
        }
      }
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

  const effectivelyPaused = isPaused || showEditorPinGate || showEditorModal;

  // Giữ chỉ số crossfade an toàn khi người dùng thêm, xóa hoặc đổi thứ tự ảnh ngay trong lúc trình chiếu
  useEffect(() => {
    if (prevPhotoIndexRef.current >= config.photos.length) {
      prevPhotoIndexRef.current = Math.max(0, config.photos.length - 1);
    }
    if (outgoingPhotoIndex !== null && outgoingPhotoIndex >= config.photos.length) {
      crossfadeRemainingMsRef.current = 0;
      setOutgoingPhotoIndex(null);
    }
  }, [config.photos.length, outgoingPhotoIndex]);

  // Kích hoạt hiệu ứng crossfade đan xen mỗi khi đổi sang ảnh tiếp theo (tạm dừng chính xác theo frame)
  useEffect(() => {
    if (stage !== 'playing') {
      prevPhotoIndexRef.current = activePhotoIndex;
      crossfadeRemainingMsRef.current = 0;
      setOutgoingPhotoIndex(null);
      return;
    }

    if (prevPhotoIndexRef.current !== activePhotoIndex) {
      const prevIdx = Math.min(prevPhotoIndexRef.current, Math.max(0, config.photos.length - 1));
      prevPhotoIndexRef.current = activePhotoIndex;
      if (prevIdx !== activePhotoIndex) {
        crossfadeRemainingMsRef.current = 1300;
        setOutgoingPhotoIndex(prevIdx);
      } else {
        crossfadeRemainingMsRef.current = 0;
        setOutgoingPhotoIndex(null);
      }
    }
  }, [activePhotoIndex, config.photos.length, stage]);

  useEffect(() => {
    if (stage !== 'playing' || outgoingPhotoIndex === null || effectivelyPaused) {
      return;
    }

    let rafId = 0;
    let lastNow = performance.now();

    const stepCrossfade = (now: number) => {
      const delta = now - lastNow;
      lastNow = now;
      crossfadeRemainingMsRef.current = Math.max(0, crossfadeRemainingMsRef.current - delta);
      if (crossfadeRemainingMsRef.current <= 0) {
        setOutgoingPhotoIndex(null);
        return;
      }
      rafId = window.requestAnimationFrame(stepCrossfade);
    };

    rafId = window.requestAnimationFrame(stepCrossfade);
    return () => window.cancelAnimationFrame(rafId);
  }, [stage, outgoingPhotoIndex, effectivelyPaused]);

  const remainingSeconds = Math.max(0, Math.ceil((TOTAL_DURATION_MS - elapsedMs) / 1000));
  const formattedCountdown = `00:${String(remainingSeconds).padStart(2, '0')}`;
  const progressRatio = Math.min(1, Math.max(0, elapsedMs / TOTAL_DURATION_MS));

  // Dựng phim 3 hồi cảm xúc trong 60 giây:
  // - Hồi 1 (00:00 – 00:20): Dịu dàng
  // - Hồi 2 (00:20 – 00:45): Ngọt ngào
  // - Hồi 3 (00:45 – 01:00): Làm dịu chữ chạy (00:45-00:55) -> Ánh hồng đào ấm áp & lắng đọng (00:55-01:00)
  const sceneAct: 1 | 2 | 3 =
    elapsedMs >= TOTAL_DURATION_MS - CLIMAX_WINDOW_MS
      ? 3
      : elapsedMs >= ACT_2_START_MS
        ? 2
        : 1;
  const isActTwoOrHigher = stage === 'playing' && sceneAct >= 2;
  const isClimax = stage === 'playing' && sceneAct === 3;
  const isSereneFinal = stage === 'playing' && elapsedMs >= SERENE_START_MS;

  const endingWarmProgress = isClimax
    ? Math.min(1, Math.max(0, (elapsedMs - (TOTAL_DURATION_MS - CLIMAX_WINDOW_MS)) / 10_000))
    : 0;
  const sereneProgress = isSereneFinal
    ? Math.min(1, Math.max(0, (elapsedMs - SERENE_START_MS) / (TOTAL_DURATION_MS - SERENE_START_MS)))
    : 0;
  const finaleFadePrep = isSereneFinal
    ? Math.min(1, Math.max(0, (elapsedMs - (TOTAL_DURATION_MS - 900)) / 900))
    : 0;

  // Đồng bộ dữ liệu thời gian chuẩn xác cho không gian 3D mà không tạo thêm re-render
  sceneTimelineRef.current.elapsedMs = elapsedMs;
  sceneTimelineRef.current.stage = stage;
  sceneTimelineRef.current.runKey = showRunKey;

  // Làm dịu tốc độ và độ tương phản chữ chạy ở 00:45-00:55 và lắng nhẹ ở 00:55-01:00
  const marqueePlaybackRate = isSereneFinal ? 0.42 : isClimax ? 0.62 : 1;
  const marqueeDimOpacity = isSereneFinal
    ? 0.18
    : isClimax
      ? Number((0.42 - endingWarmProgress * 0.14).toFixed(2))
      : isPaused
        ? 0.35
        : 1;

  const currentPhoto = config.photos[activePhotoIndex] ?? config.photos[0];
  const outgoingPhoto = outgoingPhotoIndex !== null ? config.photos[outgoingPhotoIndex] ?? null : null;
  const currentPhotoSrc = currentPhoto ? resolvedPhotoSrcs[currentPhoto.id] ?? currentPhoto.src : '';
  const outgoingPhotoSrc = outgoingPhoto
    ? resolvedPhotoSrcs[outgoingPhoto.id] ?? outgoingPhoto.src
    : '';
  const isCurrentPhotoBroken = currentPhoto ? Boolean(brokenPhotoIds[currentPhoto.id]) : false;
  const isOutgoingPhotoBroken = outgoingPhoto ? Boolean(brokenPhotoIds[outgoingPhoto.id]) : false;
  const kenBurnsClass = activePhotoIndex % 2 === 0 ? 'animate-ken-burns-in' : 'animate-ken-burns-out';
  const audioElementKey =
    customAudioUrl && !gentleAmbientPlayer.canAnalyzeSrc(customAudioUrl)
      ? 'external-url-audio'
      : 'local-analyzable-audio';

  return (
    <div className="relative min-h-dvh w-full text-[#3B1724] flex flex-col">
      {/* Không gian 3D hồng pastel (ngân hà, bong bóng pha lê hồng, trái tim 3D, chạm bung tim & gợn sóng) */}
      <RomanticScene3D
        sceneAct={stage === 'playing' ? sceneAct : stage === 'finished' ? 3 : 1}
        isClimax={isClimax}
        isPaused={effectivelyPaused}
        beatLevelRef={beatLevelRef}
        introPhaseRef={introPhaseRef}
        timelineRef={sceneTimelineRef}
      />

      {/* Thẻ audio ẩn phục vụ phát nhạc nền (tự tách riêng khi dùng link ngoài để tránh CORS chặn âm thanh) */}
      <audio
        key={audioElementKey}
        ref={audioRef}
        loop
        preload="auto"
        playsInline
        onError={() => {
          if (!customAudioUrl) return;
          gentleAmbientPlayer.cancelAudioElementFade();
          loadedAudioSrcRef.current = null;
          setAudioPlaybackFallback(true);
          setStorageWarning(
            'Không thể phát tệp hoặc đường dẫn nhạc đã chọn. Ứng dụng tự chuyển sang giai điệu piano dịu êm mặc định.'
          );
        }}
      />

      {stage === 'locked' && (
        <PasscodeGate
          mode="fullscreen"
          title="60 Giây Dành Riêng Cho Vợ Yêu"
          subtitle="Nhập mật khẩu 4 chữ số để mở khóa những lời khen ngọt ngào và kỷ niệm dành riêng cho vợ yêu."
          onUnlock={handleUnlockApp}
        />
      )}

      {(stage === 'intro' || isIntroExiting) && (
        <IntroStage
          key={introRunKey}
          lines={config.introLines}
          anniversaryLabel={config.anniversaryLabel}
          isPaused={showEditorPinGate || showEditorModal}
          isMuted={isMuted}
          isExiting={isIntroExiting}
          introPhaseRef={introPhaseRef}
          onToggleMute={() => setIsMuted((m) => !m)}
          onOpenEditor={() => setShowEditorPinGate(true)}
          onComplete={handleCompleteIntro}
        />
      )}

      {stage === 'playing' && (
        <div
          key={showRunKey}
          className="relative z-10 h-dvh w-full flex flex-col overflow-hidden animate-stage-enter"
        >
          {/* Ánh sáng hồng đào ấm áp lan tỏa nhẹ nhàng trong 5 giây cuối (00:55 -> 01:00), dừng chuẩn xác khi tạm dừng */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              opacity: Number((sereneProgress * 0.56).toFixed(3)),
              background:
                'radial-gradient(circle at 50% 48%, rgba(255, 224, 198, 0.72) 0%, rgba(255, 198, 210, 0.48) 44%, rgba(255, 222, 208, 0.28) 76%, rgba(255, 240, 234, 0.14) 100%)',
            }}
          />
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
            {/* Dải chữ chạy ngang phía trên khung ảnh (dịu nhẹ tốc độ & tương phản ở 00:45 -> 01:00) */}
            <section
              className="shrink-0 space-y-0.5 transition-opacity duration-700"
              style={{ opacity: marqueeDimOpacity }}
            >
              <MarqueeLane
                key={`top-1-${showRunKey}`}
                items={marqueeLanes[0]}
                direction="left"
                secondsPerChar={0.27}
                playbackRate={marqueePlaybackRate}
                isPaused={effectivelyPaused}
                variant="serif"
              />
              <MarqueeLane
                key={`top-2-${showRunKey}`}
                items={marqueeLanes[1]}
                direction="right"
                secondsPerChar={0.31}
                playbackRate={marqueePlaybackRate}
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
                {/* Dòng chữ cố định bên trái khung ảnh (đứng yên hoàn toàn, nổi bật hơn từ Hồi 2) */}
                <div className="relative shrink-0 flex items-center justify-center [writing-mode:vertical-rl] rotate-180 sm:[writing-mode:horizontal-tb] sm:rotate-0">
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -inset-3 rounded-full blur-xl transition-opacity duration-1000 ${
                      isActTwoOrHigher ? 'opacity-90' : 'opacity-0'
                    }`}
                    style={{
                      background:
                        'radial-gradient(circle, rgba(255,232,240,0.85) 0%, rgba(255,190,218,0.35) 55%, transparent 80%)',
                    }}
                  />
                  <div
                    className={`relative animate-love-pulse font-display italic font-semibold text-[14px] sm:text-[15px] md:text-base lg:text-xl xl:text-2xl text-center leading-snug tracking-wide select-none transition-colors duration-700 ${
                      isActTwoOrHigher
                        ? 'text-[#730C36] drop-shadow-[0_0_18px_rgba(255,255,255,0.98)]'
                        : 'text-[#8A1745] drop-shadow-[0_0_12px_rgba(255,255,255,0.92)]'
                    }`}
                    style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                  >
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
                      {outgoingPhoto &&
                        outgoingPhotoSrc &&
                        !isOutgoingPhotoBroken &&
                        outgoingPhotoIndex !== activePhotoIndex && (
                          <div
                            className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none animate-film-out"
                            style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                          >
                            <img
                              src={outgoingPhotoSrc}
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
                        <div className="relative z-10 w-[200px] sm:w-[290px] md:w-[340px] h-[170px] sm:h-[230px] flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br from-[#FFF2F6] to-[#FFE3DC] text-[#6E3B4D]">
                          <ImageOff className="w-8 h-8 mb-2 text-[#D6336C]/65" />
                          <p className="text-sm font-medium text-[#3B1724]">
                            Không thể tải ảnh từ đường dẫn này
                          </p>
                          <p className="text-xs mt-1 text-[#6E3B4D]">
                            Vợ yêu có thể mở mục Chỉnh sửa để chọn ảnh khác.
                          </p>
                        </div>
                      ) : !currentPhotoSrc ? (
                        <div className="relative z-10 w-[200px] sm:w-[280px] h-[190px] sm:h-[250px] bg-gradient-to-br from-[#FFF6F9] to-[#FFE8F0]" />
                      ) : (
                        <div
                          key={currentPhoto.id}
                          className={`relative z-10 inline-flex items-center justify-center ${
                            outgoingPhotoIndex !== null ? 'animate-film-in' : ''
                          }`}
                          style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                        >
                          <img
                            src={currentPhotoSrc}
                            alt={
                              currentPhoto.caption || `Ảnh kỷ niệm của vợ yêu ${activePhotoIndex + 1}`
                            }
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenPhotoIds((prev) => ({ ...prev, [currentPhoto.id]: true }))
                            }
                            className={`block w-auto h-auto max-w-[58vw] sm:max-w-[290px] md:max-w-[380px] lg:max-w-[480px] xl:max-w-[560px] max-h-[34dvh] sm:max-h-[40dvh] md:max-h-[43dvh] object-contain ${kenBurnsClass}`}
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
                    {currentPhotoSrc && !isCurrentPhotoBroken ? (
                      <img
                        src={currentPhotoSrc}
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

                {/* Dòng chữ cố định bên phải khung ảnh (đứng yên hoàn toàn, nổi bật hơn từ Hồi 2) */}
                <div className="relative shrink-0 flex items-center justify-center [writing-mode:vertical-rl] sm:[writing-mode:horizontal-tb]">
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -inset-3 rounded-full blur-xl transition-opacity duration-1000 ${
                      isActTwoOrHigher ? 'opacity-90' : 'opacity-0'
                    }`}
                    style={{
                      background:
                        'radial-gradient(circle, rgba(255,232,240,0.85) 0%, rgba(255,190,218,0.35) 55%, transparent 80%)',
                    }}
                  />
                  <div
                    className={`relative animate-love-pulse font-display italic font-semibold text-[14px] sm:text-[15px] md:text-base lg:text-xl xl:text-2xl text-center leading-snug tracking-wide select-none transition-colors duration-700 ${
                      isActTwoOrHigher
                        ? 'text-[#730C36] drop-shadow-[0_0_18px_rgba(255,255,255,0.98)]'
                        : 'text-[#8A1745] drop-shadow-[0_0_12px_rgba(255,255,255,0.92)]'
                    }`}
                    style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                  >
                    <span className="block whitespace-nowrap">Bi yêuuuuu vợ nhiềuuu,</span>
                    <span className="block whitespace-nowrap">mãi yêuu vợ của biii</span>
                  </div>
                </div>
              </div>

              {/* Khu vực chú thích ảnh / Thông điệp cao trào ở Phần sau (00:45 -> 01:00) */}
              <div className="mt-2 sm:mt-2.5 text-center max-w-xl px-3">
                {isClimax ? (
                  <div
                    className="animate-climax-enter px-4 py-2 rounded-2xl bg-[#FFFDFC]/92 border border-[#F6CBD9] shadow-[0_10px_28px_-8px_rgba(214,51,108,0.24),0_0_24px_rgba(255,212,188,0.55)]"
                    style={{ animationPlayState: effectivelyPaused ? 'paused' : 'running' }}
                  >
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

            {/* Dải chữ chạy ngang phía dưới khung ảnh (dịu nhẹ tốc độ & tương phản ở 00:45 -> 01:00) */}
            <section
              className="shrink-0 space-y-0.5 transition-opacity duration-700"
              style={{ opacity: marqueeDimOpacity }}
            >
              <MarqueeLane
                key={`bottom-1-${showRunKey}`}
                items={marqueeLanes[2]}
                direction="right"
                secondsPerChar={0.28}
                playbackRate={marqueePlaybackRate}
                isPaused={effectivelyPaused}
                variant="serif"
              />
              <MarqueeLane
                key={`bottom-2-${showRunKey}`}
                items={marqueeLanes[3]}
                direction="left"
                secondsPerChar={0.32}
                playbackRate={marqueePlaybackRate}
                isPaused={effectivelyPaused}
                variant="sans"
              />
            </section>
          </main>

          {/* Màn ánh sáng hồng kem ấm áp khép lại mượt mà ngay trước khi mở Tấm thiệp lời yêu ở giây 60 */}
          {finaleFadePrep > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-30"
              style={{
                opacity: Number((finaleFadePrep * 0.78).toFixed(3)),
                background:
                  'radial-gradient(circle at 50% 50%, rgba(255, 249, 244, 0.96) 0%, rgba(255, 224, 214, 0.88) 52%, rgba(255, 206, 222, 0.76) 100%)',
              }}
            />
          )}
        </div>
      )}

      {/* Màn kết thúc kiểu "Tấm thiệp lời yêu" dành riêng cho vợ yêu khi chạm mốc 60 giây */}
      {stage === 'finished' && (
        <FinaleCard
          key={`finale-${showRunKey}`}
          anniversaryLabel={config.anniversaryLabel}
          finaleTitle={config.finaleTitle}
          finaleMessage={config.finaleMessage}
          photoSrc={currentPhotoSrc}
          photoAlt={currentPhoto?.caption || 'Khoảnh khắc kỷ niệm của vợ yêu'}
          isPhotoBroken={isCurrentPhotoBroken}
          onReplayFromStart={handleReplayIntro}
          onReplay60s={handleReplay}
          onOpenSettings={() => setShowEditorPinGate(true)}
        />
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
          resolvedPhotoSrcs={resolvedPhotoSrcs}
          resolvedAudioUrl={customAudioUrl}
          onSaveConfig={handleSaveConfig}
          onPhotosDataStored={handlePhotosDataStored}
          onAudioUpdated={handleAudioUpdated}
          onReplayIntro={handleReplayIntro}
          onClose={() => setShowEditorModal(false)}
        />
      )}
    </div>
  );
}
