import React, { useRef, useState } from 'react';
import { X, Smartphone } from './Icons';
import { soundEngine } from '../audio/soundEngine';

interface AboutPhoneModalProps {
  onClose: () => void;
  onUnlockPlatLogo: () => void;
}

// AOSP Settings uses a three-hit sliding window for the firmware version preference.
const REQUIRED_TAPS = 3;
const TAP_WINDOW_MS = 500;

export const AboutPhoneModal: React.FC<AboutPhoneModalProps> = ({
  onClose,
  onUnlockPlatLogo,
}) => {
  const [tapCount, setTapCount] = useState(0);
  const hitsRef = useRef<number[]>([]);

  const handleVersionTap = () => {
    const now = performance.now();
    const hits = [...hitsRef.current, now].slice(-REQUIRED_TAPS);
    hitsRef.current = hits;
    setTapCount(hits.length);
    soundEngine.playSettingsTap(hits.length);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(12);
    }

    const unlocked = hits.length === REQUIRED_TAPS && now - hits[0] <= TAP_WINDOW_MS;
    if (unlocked) {
      hitsRef.current = [];
      setTapCount(0);
      onUnlockPlatLogo();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-phone-title"
    >
      <div className="w-full max-w-md bg-[#1D1E26] border border-[#3C3C4F] rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#292936]">
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5 text-[#61DD82]" aria-hidden="true" />
            <h2 id="about-phone-title" className="font-display text-base font-semibold text-white">
              About phone · Software information
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#A7A7CA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Close Settings simulator"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="divide-y divide-[#292936]">
          <button
            type="button"
            onClick={handleVersionTap}
            className="w-full text-left px-6 py-4 hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#61DD82]"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-white">Android version</div>
                <div className="text-sm text-[#A7A7CA] mt-0.5 tabular-nums">
                  17 (Cinnamon Bun · API 37)
                </div>
              </div>
              <span className="font-mono text-xs text-[#61DD82] tabular-nums whitespace-nowrap shrink-0">
                {tapCount === 0
                  ? 'Tap repeatedly'
                  : tapCount < REQUIRED_TAPS
                    ? `${REQUIRED_TAPS - tapCount} more`
                    : 'Tap faster'}
              </span>
            </div>
          </button>

          <div className="px-6 py-4">
            <div className="text-sm font-medium text-white">AOSP Easter Egg Source</div>
            <div className="text-xs font-mono text-[#A7A7CA] mt-1 leading-relaxed">
              AOSP frameworks/base · Android 17 / API 37 baseline
              <br />
              core/java/com/android/internal/app/PlatLogoActivity.java
              <br />
              packages/EasterEgg/src/com/android/egg/landroid/
            </div>
          </div>

          <div className="px-6 py-4">
            <div className="text-sm font-medium text-white">Unlock Sequence</div>
            <div className="text-xs text-[#A7A7CA] mt-1 leading-relaxed">
              1. Quickly tap Android version 17 three times to open PlatLogoActivity.
              <br />
              2. Connect all 17 diamond stars in a closed loop (Heptadecagram).
              <br />
              3. Long-press Planet 17 to engage Warp 16x and launch Landroid.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
