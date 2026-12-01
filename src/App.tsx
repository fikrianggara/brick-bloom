import { useEffect, useState } from 'react';
import { handleKeyDown } from './interaction/shortcuts';
import { Stage, type HoverInfo } from './render/Stage';
import { hasWebGL2 } from './render/webgl';
import { useBloom } from './state/store';
import { ExplodeSlider } from './ui/ExplodeSlider';
import { HoverTooltip } from './ui/HoverTooltip';
import { Toolbar } from './ui/Toolbar';
import { WebGLFallback } from './ui/WebGLFallback';

export default function App() {
  const [webgl2] = useState(hasWebGL2);
  return webgl2 ? <Viewer /> : <WebGLFallback />;
}

function Viewer() {
  const blueprint = useBloom((s) => s.blueprint);
  const mode = useBloom((s) => s.mode);
  const [hover, setHover] = useState<HoverInfo | null>(null);

  useEffect(() => {
    if (!useBloom.getState().blueprint) useBloom.getState().selectFlower('aster');
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (handleKeyDown(e)) e.preventDefault(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <Toolbar name={blueprint?.name ?? null} mode={mode} />
      <main className="stage" onPointerLeave={() => setHover(null)}>
        <Stage onHover={setHover} />
        <ExplodeSlider />
      </main>
      <footer className="hints">
        <span><kbd>E</kbd> explode</span>
        <span><kbd>R</kbd> reset kamera</span>
        <span>Seret untuk memutar · gulir untuk zoom</span>
      </footer>
      <HoverTooltip hover={hover} />
    </div>
  );
}
