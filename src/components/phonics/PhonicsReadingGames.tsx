import React, { useMemo, useState, useEffect } from 'react';
import {
  CheckCircle2,
  Gamepad2,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  JOLLY_PHONICS_STEPS,
  RHYMING_WORD_FAMILIES,
} from '../../data/jollyPhonicsData';
import { JollyPhonicsStep } from '../../types';
import {
  playPurePhonemeSound,
  playSoftFeedbackChime,
  speakWholePhonicsWord,
} from '../../services/phonemeAudioEngine';

type PhonicsGameMode = 'sound_detective' | 'word_builder' | 'rhyme_match' | 'sentence_pick';

interface PhonicsReadingGamesProps {
  currentStep: JollyPhonicsStep;
  phonicsRate: number;
  maxUnlockedStep?: number;
}

export const PhonicsReadingGames: React.FC<PhonicsReadingGamesProps> = ({
  currentStep,
  phonicsRate,
  maxUnlockedStep = 12,
}) => {
  const [gameMode, setGameMode] = useState<PhonicsGameMode>('sound_detective');
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);

  // Pool sounds & words up to unlocked steps (preferring current step first)
  const stepPool = useMemo(() => {
    const allowed = JOLLY_PHONICS_STEPS.filter((s) => s.step_number <= Math.max(1, maxUnlockedStep));
    return allowed.length > 0 ? allowed : [currentStep];
  }, [maxUnlockedStep, currentStep]);

  const soundDeck = useMemo(() => {
    const primary = currentStep.sounds.map((s) => ({
      grapheme: s.grapheme.replace(/\s*\([^)]*\)$/, ''),
      rawGrapheme: s.grapheme,
      anchorWord: s.anchor_word || s.example_words[0] || '',
      cue: s.phoneme_cue,
    }));
    const extras = stepPool
      .filter((s) => s.step_number !== currentStep.step_number)
      .flatMap((s) =>
        s.sounds.map((snd) => ({
          grapheme: snd.grapheme.replace(/\s*\([^)]*\)$/, ''),
          rawGrapheme: snd.grapheme,
          anchorWord: snd.anchor_word || snd.example_words[0] || '',
          cue: snd.phoneme_cue,
        }))
      );
    const seen = new Set<string>();
    const combined: typeof primary = [];
    for (const item of [...primary, ...extras]) {
      if (!seen.has(item.grapheme.toLowerCase())) {
        seen.add(item.grapheme.toLowerCase());
        combined.push(item);
      }
    }
    return combined;
  }, [currentStep, stepPool]);

  const blendingDeck = useMemo(() => {
    const primary = currentStep.blending_words;
    const extras = stepPool
      .filter((s) => s.step_number !== currentStep.step_number)
      .flatMap((s) => s.blending_words);
    const seen = new Set<string>();
    const list: typeof primary = [];
    for (const w of [...primary, ...extras]) {
      if (!seen.has(w.word.toLowerCase())) {
        seen.add(w.word.toLowerCase());
        list.push(w);
      }
    }
    return list;
  }, [currentStep, stepPool]);

  // ---------- GAME 1: SOUND DETECTIVE ----------
  const [detectiveRound, setDetectiveRound] = useState<number>(0);
  const [detectivePick, setDetectivePick] = useState<string | null>(null);
  const [detectiveStatus, setDetectiveStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const detectiveTarget = soundDeck[detectiveRound % Math.max(1, soundDeck.length)] || soundDeck[0];

  const detectiveOptions = useMemo(() => {
    if (!detectiveTarget) return [];
    const distractors = soundDeck
      .filter((s) => s.grapheme !== detectiveTarget.grapheme)
      .slice(0, 8);
    // Deterministic pick of 3 distractors per round
    const picked: typeof soundDeck = [detectiveTarget];
    for (let i = 0; i < distractors.length && picked.length < 4; i++) {
      const idx = (detectiveRound * 3 + i * 2) % distractors.length;
      const cand = distractors[idx];
      if (cand && !picked.some((p) => p.grapheme === cand.grapheme)) {
        picked.push(cand);
      }
    }
    // Sort deterministically per round so target moves slots
    return [...picked].sort((a, b) => {
      const ha = (a.grapheme.charCodeAt(0) + detectiveRound * 13) % 29;
      const hb = (b.grapheme.charCodeAt(0) + detectiveRound * 13) % 29;
      return ha - hb;
    });
  }, [detectiveTarget, soundDeck, detectiveRound]);

  const handleDetectivePlaySound = () => {
    if (!detectiveTarget) return;
    playPurePhonemeSound(detectiveTarget.rawGrapheme, {
      rate: phonicsRate,
      includeWordCue: false,
    });
  };

  const handleDetectiveSelect = (opt: (typeof soundDeck)[number]) => {
    if (detectiveStatus === 'correct' || !detectiveTarget) return;
    setDetectivePick(opt.grapheme);
    if (opt.grapheme === detectiveTarget.grapheme) {
      setDetectiveStatus('correct');
      playSoftFeedbackChime(784, 0.18);
      setScore((s) => s + 10);
      setStreak((st) => {
        const next = st + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
    } else {
      setDetectiveStatus('wrong');
      playSoftFeedbackChime(290, 0.16);
      setStreak(0);
      playPurePhonemeSound(opt.rawGrapheme, { rate: phonicsRate, includeWordCue: false });
    }
  };

  const handleNextDetective = () => {
    setDetectiveRound((r) => r + 1);
    setDetectivePick(null);
    setDetectiveStatus('idle');
  };

  // ---------- GAME 2: SOUND TILE WORD BUILDER ----------
  const [builderRound, setBuilderRound] = useState<number>(0);
  const [builderPicked, setBuilderPicked] = useState<number[]>([]);
  const [builderResult, setBuilderResult] = useState<'idle' | 'won' | 'retry'>('idle');

  const builderTarget = blendingDeck[builderRound % Math.max(1, blendingDeck.length)] || blendingDeck[0];

  const builderTiles = useMemo(() => {
    if (!builderTarget) return [];
    const extras = soundDeck
      .map((s) => s.grapheme)
      .filter((g) => !builderTarget.segments.includes(g))
      .slice(0, 2);
    const raw = [...builderTarget.segments, ...extras].map((seg, i) => ({
      seg,
      id: `${seg}-${i}`,
    }));
    let seed = builderRound * 19 + builderTarget.word.length * 7;
    for (let i = raw.length - 1; i > 0; i--) {
      seed = (seed * 31 + 11) % 997;
      const j = seed % (i + 1);
      [raw[i], raw[j]] = [raw[j], raw[i]];
    }
    return raw;
  }, [builderTarget, soundDeck, builderRound]);

  const handlePickTile = (tileIdx: number) => {
    if (!builderTarget || builderResult === 'won' || builderPicked.includes(tileIdx)) return;
    const tile = builderTiles[tileIdx];
    if (!tile) return;

    playPurePhonemeSound(tile.seg, {
      rate: phonicsRate,
      includeWordCue: false,
      wordContext: builderTarget.word,
    });

    const next = [...builderPicked, tileIdx];
    setBuilderPicked(next);
    setBuilderResult('idle');

    if (next.length === builderTarget.segments.length) {
      const assembled = next.map((idx) => builderTiles[idx]?.seg);
      const isMatch = assembled.every((seg, i) => seg === builderTarget.segments[i]);
      if (isMatch) {
        setBuilderResult('won');
        playSoftFeedbackChime(784, 0.2);
        setScore((s) => s + 15);
        setStreak((st) => {
          const n = st + 1;
          setBestStreak((b) => Math.max(b, n));
          return n;
        });
        window.setTimeout(() => speakWholePhonicsWord(builderTarget.word, phonicsRate), 250);
      } else {
        setBuilderResult('retry');
        playSoftFeedbackChime(290, 0.16);
        setStreak(0);
      }
    }
  };

  const handleNextBuilder = () => {
    setBuilderRound((r) => r + 1);
    setBuilderPicked([]);
    setBuilderResult('idle');
  };

  // ---------- GAME 3: RHYME FAMILY MATCHER ----------
  const [rhymeRound, setRhymeRound] = useState<number>(0);
  const [rhymeSelectedWords, setRhymeSelectedWords] = useState<string[]>([]);
  const [rhymeChecked, setRhymeChecked] = useState<boolean>(false);

  const activeRhymeFamily = RHYMING_WORD_FAMILIES[rhymeRound % RHYMING_WORD_FAMILIES.length];
  const rhymePromptWord = activeRhymeFamily.words[0];

  const rhymeChallengeCards = useMemo(() => {
    const targets = activeRhymeFamily.words.slice(1, 4).map((w) => ({
      word: w.word,
      isMatch: true,
    }));
    const otherFamilies = RHYMING_WORD_FAMILIES.filter((f) => f.rime !== activeRhymeFamily.rime);
    const distractors = otherFamilies.slice(0, 3).map((f, idx) => ({
      word: f.words[(rhymeRound + idx) % f.words.length].word,
      isMatch: false,
    }));
    const combined = [...targets, ...distractors];
    return [...combined].sort((a, b) => {
      const ha = (a.word.charCodeAt(0) + rhymeRound * 17) % 31;
      const hb = (b.word.charCodeAt(0) + rhymeRound * 17) % 31;
      return ha - hb;
    });
  }, [activeRhymeFamily, rhymeRound]);

  const handleToggleRhymeCard = (word: string) => {
    if (rhymeChecked) return;
    speakWholePhonicsWord(word, phonicsRate);
    setRhymeSelectedWords((prev) =>
      prev.includes(word) ? prev.filter((w) => w !== word) : [...prev, word]
    );
  };

  const handleCheckRhymes = () => {
    setRhymeChecked(true);
    const expected = new Set(rhymeChallengeCards.filter((c) => c.isMatch).map((c) => c.word));
    const exactMatch =
      expected.size === rhymeSelectedWords.length &&
      rhymeSelectedWords.every((w) => expected.has(w));
    if (exactMatch) {
      playSoftFeedbackChime(784, 0.22);
      setScore((s) => s + 20);
      setStreak((st) => {
        const n = st + 1;
        setBestStreak((b) => Math.max(b, n));
        return n;
      });
    } else {
      playSoftFeedbackChime(320, 0.16);
      setStreak(0);
    }
  };

  const handleNextRhyme = () => {
    setRhymeRound((r) => r + 1);
    setRhymeSelectedWords([]);
    setRhymeChecked(false);
  };

  // ---------- GAME 4: SENTENCE READ & WORD PICK ----------
  const sentenceBank = useMemo(() => {
    const items: Array<{ full: string; blanked: string; missingWord: string; options: string[] }> = [];
    for (const step of stepPool) {
      for (const sent of step.decodable_sentences) {
        const words = sent.replace(/[.!?"']/g, '').split(/\s+/).filter((w) => w.length >= 3);
        const target =
          words.find((w) => step.blending_words.some((bw) => bw.word.toLowerCase() === w.toLowerCase())) ||
          words[Math.min(2, words.length - 1)];
        if (!target) continue;
        const blanked = sent.replace(new RegExp(`\\b${target}\\b`, 'i'), '_____');
        if (blanked === sent) continue;
        const poolWords = step.blending_words
          .map((bw) => bw.word)
          .filter((w) => w.toLowerCase() !== target.toLowerCase())
          .slice(0, 3);
        if (poolWords.length < 2) continue;
        const opts = [target.toLowerCase(), ...poolWords.slice(0, 3)].sort((a, b) => a.localeCompare(b));
        items.push({ full: sent, blanked, missingWord: target.toLowerCase(), options: opts });
      }
    }
    return items;
  }, [stepPool]);

  const [sentRound, setSentRound] = useState<number>(0);
  const [sentPick, setSentPick] = useState<string | null>(null);
  const [sentResult, setSentResult] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const activeSentItem = sentenceBank[sentRound % Math.max(1, sentenceBank.length)];

  const handlePickSentenceWord = (choice: string) => {
    if (!activeSentItem || sentResult === 'correct') return;
    setSentPick(choice);
    speakWholePhonicsWord(choice, phonicsRate);
    if (choice.toLowerCase() === activeSentItem.missingWord) {
      setSentResult('correct');
      playSoftFeedbackChime(784, 0.2);
      setScore((s) => s + 15);
      setStreak((st) => {
        const n = st + 1;
        setBestStreak((b) => Math.max(b, n));
        return n;
      });
    } else {
      setSentResult('wrong');
      playSoftFeedbackChime(300, 0.16);
      setStreak(0);
    }
  };

  useEffect(() => {
    setDetectivePick(null);
    setDetectiveStatus('idle');
    setBuilderPicked([]);
    setBuilderResult('idle');
    setRhymeSelectedWords([]);
    setRhymeChecked(false);
    setSentPick(null);
    setSentResult('idle');
  }, [currentStep.step_number]);

  return (
    <div className="space-y-5">
      {/* Header & Scoreboard */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
            <Gamepad2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Interactive Phonics Reading Games (Step {currentStep.step_number})
            </h3>
            <p className="text-xs text-slate-600">
              Practise hearing letter sounds, blending words, matching rhymes, and completing reading sentences.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs">
            <span className="text-slate-500 font-semibold">Points: </span>
            <span className="font-mono font-extrabold text-teal-700 tabular-nums">{score}</span>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-600" />
            <span className="text-slate-500 font-semibold">Streak: </span>
            <span className="font-mono font-extrabold text-amber-700 tabular-nums">{streak}</span>
            <span className="text-slate-400 text-[11px]">(Best {bestStreak})</span>
          </div>
        </div>
      </div>

      {/* Game Picker */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {(
          [
            { id: 'sound_detective', title: '1. Sound Detective', desc: 'Listen & match letter sound' },
            { id: 'word_builder', title: '2. Word Builder', desc: 'Build words from sounds' },
            { id: 'rhyme_match', title: '3. Rhyme Families', desc: 'Find rhyming buddies' },
            { id: 'sentence_pick', title: '4. Read & Complete', desc: 'Finish reading sentences' },
          ] as { id: PhonicsGameMode; title: string; desc: string }[]
        ).map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setGameMode(g.id)}
            className={`p-3 rounded-xl border text-left transition cursor-pointer ${
              gameMode === g.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="text-xs font-extrabold">{g.title}</div>
            <div className={`text-[11px] mt-0.5 ${gameMode === g.id ? 'text-slate-300' : 'text-slate-500'}`}>
              {g.desc}
            </div>
          </button>
        ))}
      </div>

      {/* GAME 1: SOUND DETECTIVE */}
      {gameMode === 'sound_detective' && detectiveTarget && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                Sound Detective · Round {detectiveRound + 1}
              </div>
              <h4 className="text-base font-extrabold text-slate-900 mt-0.5">
                Tap &ldquo;Play Target Sound&rdquo;, then pick the letter or digraph that makes that sound
              </h4>
            </div>
            <button
              type="button"
              onClick={handleDetectivePlaySound}
              className="px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Volume2 className="w-5 h-5" />
              Play Target Sound
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {detectiveOptions.map((opt) => {
              const isSelected = detectivePick === opt.grapheme;
              const isCorrectCard = detectiveStatus === 'correct' && opt.grapheme === detectiveTarget.grapheme;
              const isWrongCard = isSelected && detectiveStatus === 'wrong';

              return (
                <button
                  key={opt.grapheme}
                  type="button"
                  onClick={() => handleDetectiveSelect(opt)}
                  className={`p-5 rounded-2xl border-2 text-center transition cursor-pointer flex flex-col items-center justify-center gap-1.5 min-h-[120px] ${
                    isCorrectCard
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                      : isWrongCard
                      ? 'bg-rose-50 border-rose-400 text-rose-900'
                      : 'bg-slate-50 hover:bg-teal-50/60 border-slate-200 hover:border-teal-400 text-slate-900'
                  }`}
                >
                  <span className="text-4xl sm:text-5xl font-extrabold">{opt.grapheme}</span>
                  <span className="text-[11px] font-mono text-slate-500">
                    e.g. {opt.anchorWord}
                  </span>
                </button>
              );
            })}
          </div>

          {detectiveStatus === 'correct' && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-emerald-900 text-xs sm:text-sm font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  Well done! &ldquo;{detectiveTarget.grapheme}&rdquo; makes {detectiveTarget.cue} (as in{' '}
                  <strong>{detectiveTarget.anchorWord}</strong>).
                </span>
              </div>
              <button
                type="button"
                onClick={handleNextDetective}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Next Sound &rarr;
              </button>
            </div>
          )}

          {detectiveStatus === 'wrong' && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-amber-900 text-xs font-semibold">
              <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                You tapped &ldquo;{detectivePick}&rdquo;. Tap &ldquo;Play Target Sound&rdquo; again and listen closely for the target letter sound!
              </span>
            </div>
          )}
        </div>
      )}

      {/* GAME 2: WORD BUILDER */}
      {gameMode === 'word_builder' && builderTarget && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                Word Builder · Round {builderRound + 1}
              </div>
              <h4 className="text-base font-extrabold text-slate-900 mt-0.5">
                Listen to the target word, then tap its pure sounds from left to right
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => speakWholePhonicsWord(builderTarget.word, phonicsRate)}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Hear Word
              </button>
              <button
                type="button"
                onClick={() => {
                  setBuilderPicked([]);
                  setBuilderResult('idle');
                }}
                className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-center">
            <div className="text-xs font-semibold text-slate-500">
              Hint: {builderTarget.meaning_cue || `A ${builderTarget.segments.length}-sound word`}
            </div>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {builderTarget.segments.map((seg, slotIdx) => {
                const chosenIdx = builderPicked[slotIdx];
                const chosenTile = chosenIdx !== undefined ? builderTiles[chosenIdx] : null;
                return (
                  <div
                    key={`${seg}-${slotIdx}`}
                    className={`w-16 h-16 rounded-xl border-2 flex items-center justify-center text-2xl font-extrabold ${
                      builderResult === 'won'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                        : builderResult === 'retry'
                        ? 'bg-rose-50 border-rose-400 text-rose-800'
                        : chosenTile
                        ? 'bg-white border-indigo-500 text-slate-900'
                        : 'bg-white border-dashed border-slate-300 text-slate-300'
                    }`}
                  >
                    {chosenTile ? chosenTile.seg : '_'}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {builderTiles.map((tile, idx) => {
              const used = builderPicked.includes(idx);
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={used}
                  onClick={() => handlePickTile(idx)}
                  className={`min-w-[68px] h-14 px-4 rounded-xl border-2 text-xl font-extrabold transition cursor-pointer ${
                    used
                      ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                      : 'bg-white border-slate-300 hover:border-indigo-500 hover:bg-indigo-50 text-slate-900'
                  }`}
                >
                  {tile.seg}
                </button>
              );
            })}
          </div>

          {builderResult === 'won' && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-emerald-900 text-sm font-bold">
                <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  Great reading! You blended <strong>{builderTarget.segments.join(' + ')} = &ldquo;{builderTarget.word}&rdquo;</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={handleNextBuilder}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Next Word &rarr;
              </button>
            </div>
          )}

          {builderResult === 'retry' && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-rose-900 text-xs font-semibold">
              <span className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                Not quite in order — tap Clear and listen to the word again!
              </span>
              <button
                type="button"
                onClick={() => {
                  setBuilderPicked([]);
                  setBuilderResult('idle');
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-bold cursor-pointer"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      )}

      {/* GAME 3: RHYME FAMILY MATCHER */}
      {gameMode === 'rhyme_match' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                Rhyme Families · {activeRhymeFamily.title}
              </div>
              <h4 className="text-base font-extrabold text-slate-900 mt-0.5">
                Select all 3 words that rhyme with{' '}
                <span className="text-purple-700 underline decoration-2">&ldquo;{rhymePromptWord.word}&rdquo;</span>
              </h4>
            </div>
            <button
              type="button"
              onClick={() => speakWholePhonicsWord(rhymePromptWord.word, phonicsRate)}
              className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Play className="w-4 h-4" />
              Hear &ldquo;{rhymePromptWord.word}&rdquo;
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {rhymeChallengeCards.map((card) => {
              const selected = rhymeSelectedWords.includes(card.word);
              let style = 'bg-slate-50 border-slate-200 text-slate-900 hover:border-purple-400';
              if (rhymeChecked) {
                if (card.isMatch && selected) style = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                else if (card.isMatch && !selected) style = 'bg-amber-50 border-amber-400 text-amber-900';
                else if (!card.isMatch && selected) style = 'bg-rose-50 border-rose-400 text-rose-900';
              } else if (selected) {
                style = 'bg-purple-50 border-purple-600 text-purple-950';
              }

              return (
                <button
                  key={card.word}
                  type="button"
                  onClick={() => handleToggleRhymeCard(card.word)}
                  className={`p-4 rounded-xl border-2 text-center transition cursor-pointer ${style}`}
                >
                  <div className="text-2xl font-extrabold">{card.word}</div>
                  <div className="text-[11px] font-semibold text-slate-500 mt-1">
                    {selected ? 'Selected' : 'Tap to hear & select'}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {!rhymeChecked ? (
              <button
                type="button"
                disabled={rhymeSelectedWords.length === 0}
                onClick={handleCheckRhymes}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                Check Rhymes ({rhymeSelectedWords.length} selected)
              </button>
            ) : (
              <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs sm:text-sm font-bold text-slate-800">
                  Rhyming words ending with <strong className="text-purple-700">{activeRhymeFamily.rime}</strong>:{' '}
                  {rhymeChallengeCards.filter((c) => c.isMatch).map((c) => c.word).join(', ')}.
                </div>
                <button
                  type="button"
                  onClick={handleNextRhyme}
                  className="px-4 py-2 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Next Family &rarr;
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GAME 4: READ & COMPLETE SENTENCE */}
      {gameMode === 'sentence_pick' && activeSentItem && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Read &amp; Complete · Round {sentRound + 1}
              </div>
              <h4 className="text-base font-extrabold text-slate-900 mt-0.5">
                Listen to the missing word, read the sentence, and pick the matching word
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => speakWholePhonicsWord(activeSentItem.missingWord, phonicsRate)}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Hear Missing Word
              </button>
              <button
                type="button"
                onClick={() => speakWholePhonicsWord(activeSentItem.full, phonicsRate)}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4 text-emerald-700" />
                Read Full Sentence
              </button>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <p className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-relaxed">
              {sentResult === 'correct' ? activeSentItem.full : activeSentItem.blanked}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {activeSentItem.options.map((choice) => {
              const isPicked = sentPick === choice;
              const isCorrect = sentResult === 'correct' && choice === activeSentItem.missingWord;
              const isWrong = isPicked && sentResult === 'wrong';

              return (
                <button
                  key={choice}
                  type="button"
                  onClick={() => handlePickSentenceWord(choice)}
                  className={`p-4 rounded-xl border-2 text-lg font-extrabold transition cursor-pointer ${
                    isCorrect
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                      : isWrong
                      ? 'bg-rose-50 border-rose-400 text-rose-900'
                      : 'bg-white hover:bg-emerald-50/60 border-slate-200 hover:border-emerald-400 text-slate-900'
                  }`}
                >
                  {choice}
                </button>
              );
            })}
          </div>

          {sentResult === 'correct' && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Awesome! &ldquo;{activeSentItem.full}&rdquo;</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSentRound((r) => r + 1);
                  setSentPick(null);
                  setSentResult('idle');
                }}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Next Sentence &rarr;
              </button>
            </div>
          )}

          {sentResult === 'wrong' && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
              Try again! Tap &ldquo;Hear Missing Word&rdquo; to listen to the word that belongs in the blank.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
