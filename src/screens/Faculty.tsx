import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { FooterBadge } from '../components/FooterBadge';
import { Nav } from '../components/Nav';
import { stageMotion } from '../stage/motionState';
import { requestStageRender } from '../stage/Stage';

export function Faculty() {
  const navigate = useNavigate();

  useEffect(() => {
    document.body.classList.remove('pre');
    document.body.classList.remove('no-scroll');
    stageMotion.main.visible = false;
    stageMotion.sidekick.visible = false;
    requestStageRender();
  }, []);

  return (
    <main className="relative flex min-h-[100dvh] w-full items-center justify-center px-4 py-24">
      <Nav />
      <div
        className="relative z-10 w-full max-w-[460px] rounded-[28px] p-8 text-center shadow-2xl"
        style={{
          backgroundColor: 'rgba(40, 10, 25, 0.34)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255, 255, 255, 0.24)',
        }}
      >
        <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
          Faculty &amp; Placement Cell
        </span>
        <h1 className="mt-3 text-2xl font-medium text-white">Coming soon</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/80">
          Batch analytics, shared student reports, and review queues will appear here once the backend is connected.
        </p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="spring-btn mt-6 inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-medium text-[#3A1830]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </button>
      </div>
      <FooterBadge />
    </main>
  );
}
