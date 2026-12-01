import { useEffect, useState } from 'react';
import { startDirector } from './animation/director';
import { startAutoplay } from './interaction/autoplay';
import { removability } from './interaction/disassemble';
import { handleKeyDown } from './interaction/shortcuts';
import { Stage, type HoverInfo } from './render/Stage';
import { startPersistence } from './persistSync';
import { hasWebGL2 } from './render/webgl';
import { useBloom } from './state/store';
import { CompletionOverlay } from './ui/CompletionOverlay';
import { ExplodeSlider } from './ui/ExplodeSlider';
import { HelpOverlay } from './ui/HelpOverlay';
import { HintBar } from './ui/HintBar';
import { HoverTooltip } from './ui/HoverTooltip';
import { ResumeDialog } from './ui/ResumeDialog';
import { StepPanel } from './ui/StepPanel';
import { Toast } from './ui/Toast';
import { Toolbar } from './ui/Toolbar';
import { Tray } from './ui/Tray';
import { WebGLFallback } from './ui/WebGLFallback';

export default function App() {
  const [webgl2] = useState(hasWebGL2);
  return webgl2 ? <Viewer /> : <WebGLFallback />;
}

function Viewer() {
  const blueprint = useBloom((s) => s.blueprint);
  const mode = useBloom((s) => s.mode);
  const dragging = useBloom((s) => s.drag !== null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  useBloom((s) => s.placed); // removability below depends on it
  const removable = hover && removability(hover.brick.id);
  const cursor = removable === 'removable' ? 'pointer' : removable === 'blocked' ? 'not-allowed' : undefined;

  // Persistence first, so the initial selection already gets its saved-progress offer (FR-02).
  useEffect(() => startPersistence(), []);

  useEffect(() => {
    if (!useBloom.getState().blueprint) useBloom.getState().selectFlower('aster');
  }, []);

  useEffect(() => {
    const stopDirector = startDirector();
    const stopAutoplay = startAutoplay();
    return () => { stopAutoplay(); stopDirector(); };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (handleKeyDown(e)) e.preventDefault(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <Toolbar name={blueprint?.name ?? null} mode={mode} />
      <div className="workspace">
        <StepPanel />
        <main className="stage" style={{ cursor }} onPointerLeave={() => setHover(null)}>
          <Stage onHover={setHover} hoverId={hover?.brick.id ?? null} />
          <ExplodeSlider />
          <CompletionOverlay />
        </main>
      </div>
      <Tray />
      <HintBar />
      <HoverTooltip hover={dragging ? null : hover} />
      <HelpOverlay />
      <ResumeDialog />
      <Toast />
    </div>
  );
}
