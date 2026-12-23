import {ArrowUp} from 'lucide-react';
import {useEffect, useState} from 'react';

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 600);
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
      aria-label="Scroll back to top"
      title="Back to top"
      className="fixed bottom-20 right-4 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#00E5FF]/40 bg-[#0D1422]/90 text-[#00E5FF] shadow-[0_10px_25px_-6px_rgba(0,168,255,0.65)] backdrop-blur-md transition-all hover:scale-105 hover:bg-[#00A8FF] hover:text-[#04101f] cursor-pointer md:bottom-6 md:right-6"
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
