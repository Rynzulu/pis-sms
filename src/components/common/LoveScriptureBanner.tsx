import React, { useState, useEffect } from 'react';
import { Heart, ChevronRight } from 'lucide-react';
import { LOVE_BIBLE_VERSES, getLoveBibleVerse, getLocalDateKey } from '../../data/dailyBibleVerses';
import { useAuth } from '../../context/AuthContext';

const LOVE_VERSE_STATE_KEY = 'ryn_love_verse_daily_state';

const readTodayVerseOffset = (todayKey: string): number => {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(LOVE_VERSE_STATE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { dateKey?: string; offset?: number };
    if (parsed && parsed.dateKey === todayKey && Number.isFinite(parsed.offset)) {
      return Number(parsed.offset);
    }
    return 0;
  } catch {
    return 0;
  }
};

export const LoveScriptureBanner: React.FC = () => {
  const { isLoggedIn } = useAuth();
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const [verseOffset, setVerseOffset] = useState<number>(() => readTodayVerseOffset(getLocalDateKey()));
  const [expandedMobile, setExpandedMobile] = useState<boolean>(false);

  useEffect(() => {
    const checkDateChange = () => {
      const currentKey = getLocalDateKey();
      setTodayKey((prevKey) => {
        if (prevKey !== currentKey) {
          setVerseOffset(0);
          try {
            localStorage.removeItem(LOVE_VERSE_STATE_KEY);
          } catch {
            // Ignore storage restrictions
          }
          return currentKey;
        }
        return prevKey;
      });
    };

    const intervalId = window.setInterval(checkDateChange, 60_000);
    window.addEventListener('focus', checkDateChange);
    document.addEventListener('visibilitychange', checkDateChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', checkDateChange);
      document.removeEventListener('visibilitychange', checkDateChange);
    };
  }, []);

  const currentDateForKey = (() => {
    const parts = todayKey.split('-').map((n) => parseInt(n, 10));
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    return new Date();
  })();

  const { verse } = getLoveBibleVerse(verseOffset, currentDateForKey);

  const handleNextVerse = () => {
    const activeDateKey = getLocalDateKey();
    if (activeDateKey !== todayKey) {
      setTodayKey(activeDateKey);
      setVerseOffset(0);
      try {
        localStorage.removeItem(LOVE_VERSE_STATE_KEY);
      } catch {
        // Ignore storage restrictions
      }
      return;
    }

    setVerseOffset((prev) => {
      const next = (prev + 1) % LOVE_BIBLE_VERSES.length;
      try {
        localStorage.setItem(
          LOVE_VERSE_STATE_KEY,
          JSON.stringify({ dateKey: activeDateKey, offset: next })
        );
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  if (!isLoggedIn) {
    return null;
  }

  return (
    <aside
      aria-label="Daily Bible Verse on Love"
      className="fixed top-0 inset-x-0 md:top-auto md:bottom-0 z-[75] print:hidden bg-white/10 backdrop-blur-md text-white border-b md:border-b-0 md:border-t border-white/25 shadow-lg"
    >
      <div className="h-[3px] w-full zambia-flag-bar" aria-hidden="true" />
      <div
        className={`max-w-[1600px] mx-auto px-3 sm:px-5 py-1.5 flex items-center justify-between gap-2.5 ${
          expandedMobile ? 'min-h-[45px]' : 'h-[45px] md:h-auto md:min-h-[38px]'
        }`}
      >
        <button
          type="button"
          onClick={() => setExpandedMobile((prev) => !prev)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer md:cursor-default focus:outline-none"
          title="Daily Bible verse about love (tap on mobile to expand)"
        >
          <Heart className="w-3.5 h-3.5 text-[#EF7D00] fill-[#EF7D00] shrink-0" aria-hidden="true" />
          <p
            className={`text-[11px] sm:text-xs leading-[1.25] sm:leading-snug text-slate-100 ${
              expandedMobile ? '' : 'line-clamp-2 md:line-clamp-none md:truncate'
            }`}
          >
            <span className="font-bold text-[#fbbf24] mr-1.5">{verse.reference}:</span>
            <span>&ldquo;{verse.text}&rdquo;</span>
          </p>
        </button>

        <button
          type="button"
          onClick={handleNextVerse}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-[#198A00] text-[10px] font-semibold text-slate-100 border border-white/15 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          title="Next Bible verse about love"
          aria-label="Next Bible verse about love"
        >
          <span className="hidden sm:inline">Love Verse</span>
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>
    </aside>
  );
};
