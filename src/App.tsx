import { useState, useCallback, useEffect } from 'react';
import { Sparkles, Compass, Monitor, Eye, EyeOff } from './components/Icons';
import { PlatLogoStage, PlatLogoPhase } from './components/PlatLogoStage';
import { LandroidStage } from './components/LandroidStage';
import { Lang, UI, readLang, writeLang, readHints, writeHints } from './data/i18n';

type AppStage = 'HEPTADECAGRAM' | 'PLATLOGO' | 'LANDROID';

export default function App() {
  const [stage, setStage] = useState<AppStage>('HEPTADECAGRAM');
  // Only explicit stage jumps change PlatLogoStage's entry phase. Feeding the
  // stage's own phase change back as initialPhase would reset an in-progress
  // warp hold (e.g. holding Space to skip the star puzzle).
  const [platLogoEntry, setPlatLogoEntry] = useState<PlatLogoPhase>('HEPTADECAGRAM');
  const [dreamMode, setDreamMode] = useState(false);
  const [lang, setLang] = useState<Lang>(readLang);
  const [showHints, setShowHints] = useState<boolean>(readHints);
  const [stageResetKey, setStageResetKey] = useState(0);

  const t = UI[lang];

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  const toggleLang = useCallback(() => {
    setLang((prev) => {
      const next: Lang = prev === 'en' ? 'zh' : 'en';
      writeLang(next);
      return next;
    });
  }, []);

  const toggleHints = useCallback(() => {
    setShowHints((prev) => {
      writeHints(!prev);
      return !prev;
    });
  }, []);

  const jumpToStage = useCallback((nextStage: AppStage, enableDream = false) => {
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
            <span>{t.stars}</span>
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
            {t.planet}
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
            <span>{t.landroid}</span>
          </button>

          <button
            type="button"
            onClick={() => jumpToStage('LANDROID', true)}
            title={t.dreamTitle}
            className="min-h-[36px] px-2.5 py-1.5 rounded-md font-mono text-xs text-[#A7A7CA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0 hidden sm:flex items-center gap-1.5"
          >
            <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.dream}</span>
          </button>

          <div className="w-px h-5 bg-[#3C3C4F]" aria-hidden="true" />

          {/* 底部提示文字为 Web 自加内容，提供开/关（默认开，不改变既有可见状态） */}
          <button
            type="button"
            data-hint-toggle="true"
            onClick={toggleHints}
            title={showHints ? t.hintToggleOn : t.hintToggleOff}
            aria-label={t.hintToggleTitle}
            aria-pressed={showHints}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md font-mono text-xs text-[#A7A7CA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            {showHints ? <Eye className="w-3.5 h-3.5" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
          </button>

          {/* 唯一一处非原版修改：界面标识的中英文切换（默认 en = 原版全英文） */}
          <button
            type="button"
            data-lang-toggle="true"
            onClick={toggleLang}
            title={t.langTitle}
            aria-label={t.langTitle}
            aria-pressed={lang === 'zh'}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md font-mono text-xs text-[#A7A7CA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            {t.langButton}
          </button>
        </header>
      )}

      {/* Stage Rendering */}
      {stage === 'LANDROID' ? (
        <LandroidStage
          key={`landroid-${stageResetKey}`}
          lang={lang}
          dreamMode={dreamMode}
          onExitDream={handleExitDream}
        />
      ) : (
        <PlatLogoStage
          key={`platlogo-${stageResetKey}`}
          lang={lang}
          showHints={showHints}
          initialPhase={platLogoEntry}
          onPhaseChange={handlePlatLogoPhaseChange}
          onLaunchLandroid={handleLaunchLandroid}
        />
      )}
    </main>
  );
}
