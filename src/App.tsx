import { useState, useCallback } from 'react';
import { Volume2, VolumeX, Smartphone, Sparkles, Compass, Monitor } from './components/Icons';
import { PlatLogoStage, PlatLogoPhase } from './components/PlatLogoStage';
import { LandroidStage } from './components/LandroidStage';
import { AboutPhoneModal } from './components/AboutPhoneModal';
import { soundEngine } from './audio/soundEngine';

type AppStage = 'HEPTADECAGRAM' | 'PLATLOGO' | 'LANDROID';

export default function App() {
  const [stage, setStage] = useState<AppStage>('HEPTADECAGRAM');
  // Only explicit stage jumps change PlatLogoStage's entry phase. Feeding the
  // stage's own phase change back as initialPhase would reset an in-progress
  // warp hold (e.g. holding Space to skip the star puzzle).
  const [platLogoEntry, setPlatLogoEntry] = useState<PlatLogoPhase>('HEPTADECAGRAM');
  const [dreamMode, setDreamMode] = useState(false);
  const [showAboutPhone, setShowAboutPhone] = useState(false);
  const [muted, setMuted] = useState(false);
  const [stageResetKey, setStageResetKey] = useState(0);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const jumpToStage = useCallback((nextStage: AppStage, enableDream = false) => {
    soundEngine.stopWarp();
    setDreamMode(enableDream);
    setStage(nextStage);
    if (nextStage !== 'LANDROID') {
      setPlatLogoEntry(nextStage);
    }
    setStageResetKey((k) => k + 1);
  }, []);

  const handlePlatLogoPhaseChange = useCallback((phase: PlatLogoPhase) => {
    // Header highlight only: do not re-seed the child stage.
    setStage(phase);
  }, []);

  const handleLaunchLandroid = useCallback(() => {
    setDreamMode(false);
    setStage('LANDROID');
  }, []);

  const handleExitDream = useCallback(() => {
    setDreamMode(false);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#16161D]">
      {/* Top-Right Compact Stage Bar (hidden in DreamUniverse screensaver mode) */}
      {!dreamMode && (
        <header className="fixed top-4 right-4 z-40 flex items-center gap-1.5 bg-[#16161D]/85 backdrop-blur-md border border-[#3C3C4F]/80 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => jumpToStage('HEPTADECAGRAM')}
            className={`min-h-[36px] px-3 py-1.5 rounded-md font-mono text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              stage === 'HEPTADECAGRAM'
                ? 'bg-[#B31F7F] text-white'
                : 'text-[#A7A7CA] hover:text-white hover:bg-white/5'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>17 Stars</span>
          </button>

          <button
            type="button"
            onClick={() => jumpToStage('PLATLOGO')}
            className={`min-h-[36px] px-3 py-1.5 rounded-md font-mono text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              stage === 'PLATLOGO'
                ? 'bg-[#34A853] text-white'
                : 'text-[#A7A7CA] hover:text-white hover:bg-white/5'
            }`}
          >
            Planet 17
          </button>

          <button
            type="button"
            onClick={() => jumpToStage('LANDROID', false)}
            className={`min-h-[36px] px-3 py-1.5 rounded-md font-mono text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              stage === 'LANDROID' && !dreamMode
                ? 'bg-[#4285F4] text-white'
                : 'text-[#A7A7CA] hover:text-white hover:bg-white/5'
            }`}
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Landroid</span>
          </button>

          <button
            type="button"
            onClick={() => jumpToStage('LANDROID', true)}
            title="Launch DreamUniverse ambient screensaver mode"
            className="min-h-[36px] px-2.5 py-1.5 rounded-md font-mono text-xs text-[#A7A7CA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0 hidden sm:flex items-center gap-1.5"
          >
            <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Dream</span>
          </button>

          <div className="w-px h-5 bg-[#3C3C4F]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setShowAboutPhone(true)}
            title="Open Settings > About Phone (Android 17) simulator"
            aria-label="Open Settings About Phone simulator"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-[#A7A7CA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            <Smartphone className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-[#A7A7CA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </header>
      )}

      {/* Stage Rendering */}
      {stage === 'LANDROID' ? (
        <LandroidStage
          key={`landroid-${stageResetKey}`}
          dreamMode={dreamMode}
          onExitDream={handleExitDream}
        />
      ) : (
        <PlatLogoStage
          key={`platlogo-${stageResetKey}`}
          initialPhase={platLogoEntry}
          onPhaseChange={handlePlatLogoPhaseChange}
          onLaunchLandroid={handleLaunchLandroid}
        />
      )}

      {/* About Phone Settings Tap Trigger Modal */}
      {showAboutPhone && (
        <AboutPhoneModal
          onClose={() => setShowAboutPhone(false)}
          onUnlockPlatLogo={() => {
            setShowAboutPhone(false);
            jumpToStage('HEPTADECAGRAM');
          }}
        />
      )}
    </main>
  );
}
