import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ShelfOverlay } from './components/ShelfOverlay';
import { isReducedMotion } from './motion/tween';
import { useU } from './motion/useU';
import { Communication } from './screens/Communication';
import { Faculty } from './screens/Faculty';
import { Hero } from './screens/Hero';
import { Login } from './screens/Login';
import { Practice } from './screens/Practice';
import { Progress } from './screens/Progress';
import { Report } from './screens/Report';
import { Room } from './screens/Room';
import { Stage } from './stage/Stage';

export function App() {
  useU();
  const reduceMotion = isReducedMotion();

  return (
    <BrowserRouter>
      {/* Persistent 3D Stage outside Router outlet */}
      <Stage reduceMotion={reduceMotion} />

      <Routes>
        <Route path="/" element={<Hero />} />
        <Route path="/practice" element={<Practice />} />
        <Route path="/communication" element={<Communication />} />
        <Route path="/login" element={<Login />} />
        <Route path="/interview/:sessionId" element={<Room />} />
        <Route path="/report/:reportId" element={<Report />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/faculty" element={<Faculty />} />
        <Route path="*" element={<Hero />} />
      </Routes>

      <ShelfOverlay />

      {/* Non-interactive vignette over everything */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30"
        style={{
          background:
            'radial-gradient(120% 90% at 50% 45%, rgba(255,255,255,.07), transparent 55%, rgba(40,0,30,.16) 100%)',
        }}
      />
    </BrowserRouter>
  );
}

export default App;
