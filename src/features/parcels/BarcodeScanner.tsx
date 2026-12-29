import React, { useEffect, useRef, useState } from 'react';
import { Camera, Flashlight, X } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { TranslationDict } from '../../i18n';
import { triggerHaptic } from '../../services/haptics';

interface BarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

interface BarcodeScannerProps {
  t: TranslationDict;
  reducedMotion: boolean;
  onDetected: (code: string) => void;
  onClose: () => void;
}

export const BarcodeScanner: React.FC<BarcodeScannerProps> = ({
  t,
  reducedMotion,
  onDetected,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<'unsupported' | 'permission' | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);

  useEscapeKey(onClose);

  useEffect(() => {
    let active = true;
    let rafId = 0;

    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;

    async function start() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('unsupported');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }

        const track = stream.getVideoTracks()[0];
        const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
        if (caps?.torch) setHasTorch(true);

        if (!Detector) {
          setError('unsupported');
          return;
        }

        const detector = new Detector({
          formats: ['code_128', 'code_39', 'ean_13', 'qr_code', 'itf', 'data_matrix'],
        });

        const scanLoop = async () => {
          if (!active || !videoRef.current) return;
          if (videoRef.current.readyState >= 2) {
            try {
              const results = await detector.detect(videoRef.current);
              if (results.length > 0 && results[0].rawValue) {
                triggerHaptic('success', !reducedMotion);
                onDetected(results[0].rawValue.trim().toUpperCase());
                return;
              }
            } catch {
              // Ignore single-frame detection errors
            }
          }
          rafId = requestAnimationFrame(() => {
            setTimeout(scanLoop, 180);
          });
        };
        scanLoop();
      } catch {
        if (active) setError('permission');
      }
    }

    start();

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
    };
  }, [onDetected, reducedMotion]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // Torch unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/92 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 animate-card-in"
      role="dialog"
      aria-modal="true"
      aria-label={t.scanner.title}
    >
      <div className="flex items-center justify-between text-white">
        <div className="flex items-center gap-2.5">
          <Camera className="w-5 h-5 text-[var(--accent)]" />
          <h3 className="text-base font-bold">{t.scanner.title}</h3>
        </div>
        <div className="flex items-center gap-2">
          {hasTorch && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-label={t.scanner.torch}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition cursor-pointer ${
                torchOn ? 'bg-[var(--accent)] text-white' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Flashlight className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t.scanner.close}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 text-white hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center my-6 gap-5">
        {error ? (
          <div className="max-w-sm rounded-3xl bg-white/10 border border-white/15 p-6 text-center text-white space-y-3">
            <Camera className="w-10 h-10 mx-auto text-amber-400" />
            <p className="text-sm leading-relaxed text-slate-200">
              {error === 'unsupported' ? t.scanner.unsupported : t.scanner.permissionDenied}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 w-full min-h-[44px] rounded-xl bg-[var(--accent)] text-white text-sm font-bold cursor-pointer"
            >
              {t.scanner.close}
            </button>
          </div>
        ) : (
          <div className="relative w-full max-w-sm aspect-[3/4] rounded-3xl overflow-hidden bg-black border border-white/15 shadow-2xl">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {/* Scan guide frame */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="relative w-64 h-40 rounded-2xl border-2 border-[var(--accent)] shadow-[0_0_0_9999px_rgba(0,0,0,0.48)]">
                <div className="absolute inset-x-3 top-1/2 h-0.5 bg-[var(--accent)] rounded-full animate-scan-beam" />
              </div>
            </div>
          </div>
        )}
        <p className="text-xs sm:text-sm text-slate-300 text-center max-w-xs">{t.scanner.instruction}</p>
      </div>

      <p className="text-center text-xs text-slate-400 pb-safe">{t.scanner.manualHint}</p>
    </div>
  );
};
