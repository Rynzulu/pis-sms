import React, { useEffect, useState } from 'react';

export const CAMPUS_BACKDROP_PHOTOS = [
  { src: '/assets/aistudio/20260313_095521_03d2a542.jpg', alt: 'Pupils smiling outdoors in school sportswear' },
  { src: '/assets/aistudio/20260313_095408_7376c50b.jpg', alt: 'Pupils standing together in smart school attire' },
  { src: '/assets/aistudio/20260313_095317_9b4511dd.jpg', alt: 'Students enjoying campus activities' },
  { src: '/assets/aistudio/20260313_095114_e8c42eef.jpg', alt: 'Learners posing on school grounds' },
  { src: '/assets/aistudio/20260323_104848_59d64ecb.jpg', alt: 'Students gathered at school campus' },
  { src: '/assets/aistudio/20260610_124331_bd1b3318.jpg', alt: 'School learners on campus' },
  { src: '/assets/aistudio/20260610_124334_b89ba583.jpg', alt: 'Learners during school activities' },
  { src: '/assets/aistudio/20260323_104940_216f4f2b.jpg', alt: 'Pupils participating in campus events' },
  { src: '/assets/aistudio/20260323_104936_ef2711e2.jpg', alt: 'Students celebrating together at school' },
  { src: '/assets/aistudio/20260610_113948_a574953f.jpg', alt: 'School community outdoor photo' },
] as const;

// Module-level preload cache so signing in transitions seamlessly without reloading photos
let cachedReadyIndices: number[] = [0];
let preloadStarted = false;
const preloadListeners = new Set<(indices: number[]) => void>();

function ensureBackdropPreload() {
  if (typeof window === 'undefined' || preloadStarted) return;
  preloadStarted = true;
  void (async () => {
    for (let i = 0; i < CAMPUS_BACKDROP_PHOTOS.length; i++) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          const markReady = () => {
            if (!cachedReadyIndices.includes(i)) {
              cachedReadyIndices = [...cachedReadyIndices, i];
              preloadListeners.forEach((fn) => fn(cachedReadyIndices));
            }
            resolve();
          };
          if (typeof img.decode === 'function') {
            img.decode().then(markReady, markReady);
          } else {
            markReady();
          }
        };
        img.onerror = () => resolve();
        img.src = CAMPUS_BACKDROP_PHOTOS[i].src;
      });
    }
  })();
}

export const CampusBackdrop: React.FC = () => {
  const [bgPhotoIndex, setBgPhotoIndex] = useState(0);
  const [prevPhotoIndex, setPrevPhotoIndex] = useState<number | null>(null);
  const [loadedPhotoIndices, setLoadedPhotoIndices] = useState<number[]>(() => cachedReadyIndices);
  const [incomingVisible, setIncomingVisible] = useState(true);

  useEffect(() => {
    const listener = (indices: number[]) => {
      setLoadedPhotoIndices(indices);
    };
    preloadListeners.add(listener);
    ensureBackdropPreload();
    setLoadedPhotoIndices(cachedReadyIndices);
    return () => {
      preloadListeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || loadedPhotoIndices.length <= 1) {
      return;
    }

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      setBgPhotoIndex((current) => {
        const sorted = [...loadedPhotoIndices].sort((a, b) => a - b);
        if (sorted.length <= 1) return current;
        const pos = sorted.indexOf(current);
        const nextIdx = sorted[(pos + 1) % sorted.length];
        if (nextIdx === current) return current;
        setPrevPhotoIndex(current);
        setIncomingVisible(false);
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            setIncomingVisible(true);
          });
        });
        return nextIdx;
      });
    }, 8000);

    return () => window.clearInterval(timer);
  }, [loadedPhotoIndices]);

  const activePhoto = CAMPUS_BACKDROP_PHOTOS[bgPhotoIndex] || CAMPUS_BACKDROP_PHOTOS[0];
  const previousPhoto =
    prevPhotoIndex !== null && prevPhotoIndex !== bgPhotoIndex
      ? CAMPUS_BACKDROP_PHOTOS[prevPhotoIndex]
      : null;

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[#0B1938] print:hidden"
      aria-hidden="true"
    >
      {previousPhoto && (
        <img
          key={`prev-${previousPhoto.src}`}
          src={previousPhoto.src}
          alt={previousPhoto.alt}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-100"
        />
      )}
      <img
        key={`curr-${activePhoto.src}`}
        src={activePhoto.src}
        alt={activePhoto.alt}
        loading="eager"
        decoding="async"
        fetchPriority="high"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ease-in-out ${
          incomingVisible ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div className="absolute inset-0 bg-[#0B1938]/35" />
    </div>
  );
};
