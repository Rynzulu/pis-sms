import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen,
  Lock,
  Unlock,
  Volume2,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Play,
  RotateCcw,
  Users,
  Search,
  Check,
  GraduationCap,
  Eye,
  MessageSquare,
  Award,
  Layers,
  Mic,
  Timer,
  Puzzle,
  Trophy,
} from 'lucide-react';
import { dbStore } from '../../services/dbStore';
import { apiClient } from '../../services/apiClient';
import {
  doesWordFeaturePracticedSound,
  getSoundPracticeWords,
  getSoundShortSentences,
  JOLLY_PHONICS_STEPS,
  MASTERY_READING_STAGES,
  PHONICS_ALPHABET_AZ,
  PHONICS_CATEGORY_BANKS,
  POSITIONAL_CVC_DRILLS,
  RHYMING_WORD_FAMILIES,
  TOTAL_JOLLY_PHONICS_SOUNDS,
  TOTAL_JOLLY_PHONICS_STEPS,
} from '../../data/jollyPhonicsData';
import {
  clearPhonicsPlaybackError,
  getPhonemeArticulationInfo,
  getPhonicsFemaleVoice,
  getPhonicsPlaybackState,
  PhonicsFemaleVoiceName,
  PhonicsPlaybackState,
  playPurePhonemeSound,
  playPurePhonemeSoundAsync,
  playSoftFeedbackChime,
  preloadPhonicsAudio,
  setPhonicsFemaleVoice,
  speakWholePhonicsWord,
  speakWholePhonicsWordAsync,
  stopAllPhonicsAudio,
  subscribePhonicsPlayback,
} from '../../services/phonemeAudioEngine';
import {
  JollyPhonicsLearnerPlan,
  JollyPhonicsStep,
  MasteryReadingStage,
  SchoolClass,
  SectionDivision,
  Student,
} from '../../types';
import { PhonicsReadingGames } from './PhonicsReadingGames';

interface JollyPhonicsReadingModuleProps {
  userRole: 'teacher' | 'admin' | 'student' | 'parent';
  classId?: number;
  classes?: SchoolClass[];
  student?: Student;
  currentTeacherId?: number;
  currentUserName?: string;
}

type PracticeStage = 'sounds' | 'blending' | 'reading' | 'check' | 'mastery' | 'lab' | 'games';

export const JollyPhonicsReadingModule: React.FC<JollyPhonicsReadingModuleProps> = ({
  userRole,
  classId,
  classes: providedClasses,
  student,
  currentTeacherId,
  currentUserName,
}) => {
  const [storeTick, setStoreTick] = useState(0);
  useEffect(() => {
    return dbStore.subscribe(() => setStoreTick((t) => t + 1));
  }, []);

  const isEducator = userRole === 'teacher' || userRole === 'admin';
  const availableClasses = useMemo(() => {
    const list = providedClasses && providedClasses.length > 0 ? providedClasses : dbStore.getClasses();
    return list;
  }, [providedClasses]);

  const [selectedClassId, setSelectedClassId] = useState<number>(() => {
    if (classId && availableClasses.some((c) => c.class_id === classId)) return classId;
    return availableClasses[0]?.class_id || 0;
  });

  useEffect(() => {
    if (classId && availableClasses.some((c) => c.class_id === classId)) {
      setSelectedClassId(classId);
    } else if (availableClasses.length > 0 && !availableClasses.some((c) => c.class_id === selectedClassId)) {
      setSelectedClassId(availableClasses[0].class_id);
    }
  }, [classId, availableClasses, selectedClassId]);

  // Educator controls state
  const [educatorMode, setEducatorMode] = useState<'manage' | 'preview'>('manage');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [bulkStepCap, setBulkStepCap] = useState<number>(TOTAL_JOLLY_PHONICS_STEPS);
  const [selectedLearnerIds, setSelectedLearnerIds] = useState<number[]>([]);
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [previewStudentId, setPreviewStudentId] = useState<number | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Audio controls (Human female voice selection, Pure phoneme sound ONLY vs sound + anchor word)
  const [femaleVoice, setFemaleVoice] = useState<PhonicsFemaleVoiceName>(() => getPhonicsFemaleVoice());
  const [soundMode, setSoundMode] = useState<'pure' | 'cue'>('pure');
  const [phonicsRate, setPhonicsRate] = useState<number>(1.0);

  // Interactive practice state
  const [activeStepNum, setActiveStepNum] = useState<number>(1);
  const [practiceStage, setPracticeStage] = useState<PracticeStage>('sounds');
  const [selectedSoundIdx, setSelectedSoundIdx] = useState<number>(0);
  const [wordFilterBySound, setWordFilterBySound] = useState<boolean>(true);
  const [sentenceFilterBySound, setSentenceFilterBySound] = useState<boolean>(true);
  const [selectedWordIdx, setSelectedWordIdx] = useState<number>(0);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number | null>(null);
  const [builderPickedIndices, setBuilderPickedIndices] = useState<number[]>([]);
  const [builderStatus, setBuilderStatus] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [checkAnswers, setCheckAnswers] = useState<Record<string, string>>({});
  const [checkSubmitted, setCheckSubmitted] = useState<boolean>(false);

  // Educator sandbox sequential preview state (mirrors learner step-by-step progression)
  const [sequentialPreviewMode, setSequentialPreviewMode] = useState<boolean>(true);
  const [previewCompletedSteps, setPreviewCompletedSteps] = useState<number[]>([]);
  const [previewMasteredStages, setPreviewMasteredStages] = useState<number[]>([]);
  const [previewMasteredSounds, setPreviewMasteredSounds] = useState<string[]>([]);
  const [previewWordBuilderWords, setPreviewWordBuilderWords] = useState<string[]>([]);
  const [previewStepScores, setPreviewStepScores] = useState<Record<number, number>>({});

  // Mastery Reading Stage state
  const [selectedMasteryStageNum, setSelectedMasteryStageNum] = useState<1 | 2 | 3 | 4>(1);
  const [masteryAnswers, setMasteryAnswers] = useState<Record<string, string>>({});
  const [masterySubmitted, setMasterySubmitted] = useState<boolean>(false);
  const [fluencyTimerRunning, setFluencyTimerRunning] = useState<boolean>(false);
  const [fluencyElapsedSec, setFluencyElapsedSec] = useState<number>(0);
  const [fluencyRecordedWpm, setFluencyRecordedWpm] = useState<number | null>(null);

  // Live voice playback status + Sound Lab state + last replay action
  const [playbackState, setPlaybackState] = useState<PhonicsPlaybackState>(() => getPhonicsPlaybackState());
  const [labSection, setLabSection] = useState<'alphabet' | 'categories' | 'cvc' | 'rhyme'>('alphabet');
  const [selectedCategoryBankId, setSelectedCategoryBankId] = useState<string>(PHONICS_CATEGORY_BANKS[0].id);
  const [selectedCvcIndex, setSelectedCvcIndex] = useState<number>(0);
  const [selectedRhymeIndex, setSelectedRhymeIndex] = useState<number>(0);
  const [lastReplayAction, setLastReplayAction] = useState<{ label: string; run: () => void } | null>(null);

  const blendTimersRef = useRef<number[]>([]);
  const blendRunIdRef = useRef<number>(0);

  useEffect(() => {
    return subscribePhonicsPlayback(setPlaybackState);
  }, []);

  useEffect(() => {
    return () => {
      blendRunIdRef.current += 1;
      blendTimersRef.current.forEach((id) => window.clearTimeout(id));
      blendTimersRef.current = [];
      stopAllPhonicsAudio();
    };
  }, []);

  useEffect(() => {
    if (!fluencyTimerRunning) return;
    const id = window.setInterval(() => {
      setFluencyElapsedSec((sec) => sec + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [fluencyTimerRunning]);

  const clearBlendTimers = () => {
    blendRunIdRef.current += 1;
    blendTimersRef.current.forEach((id) => window.clearTimeout(id));
    blendTimersRef.current = [];
    setActiveSegmentIndex(null);
  };

  // Determine active student + plan when in interactive view
  const allStudents = dbStore.getStudents();
  const targetInteractiveStudent: Student | undefined = useMemo(() => {
    if (!isEducator) return student;
    if (previewStudentId) {
      return allStudents.find((s) => Number(s.student_id) === Number(previewStudentId));
    }
    return undefined;
  }, [isEducator, student, previewStudentId, allStudents]);

  const activePlan: JollyPhonicsLearnerPlan | undefined = targetInteractiveStudent
    ? dbStore.getStudentJollyPhonicsPlan(targetInteractiveStudent.student_id)
    : undefined;

  const isEducatorSandbox = isEducator && !previewStudentId;
  const effectiveCompletedSteps = isEducatorSandbox
    ? previewCompletedSteps
    : activePlan?.completed_steps || [];
  const effectiveMasteredStages = isEducatorSandbox
    ? previewMasteredStages
    : activePlan?.mastered_reading_stages || [];
  const effectiveMasteredSounds = isEducatorSandbox
    ? previewMasteredSounds
    : activePlan?.mastered_sounds || [];
  const effectiveWordBuilderWords = isEducatorSandbox
    ? previewWordBuilderWords
    : activePlan?.word_builder_words || [];
  const effectiveStepScores = isEducatorSandbox
    ? previewStepScores
    : activePlan?.step_check_scores || {};

  const effectiveUnlockedCap = isEducatorSandbox
    ? TOTAL_JOLLY_PHONICS_STEPS
    : activePlan?.unlocked
    ? Math.max(1, Math.min(TOTAL_JOLLY_PHONICS_STEPS, activePlan.unlocked_up_to_step || TOTAL_JOLLY_PHONICS_STEPS))
    : 0;

  const isStepAccessible = (stepNumber: number): boolean => {
    if (isEducatorSandbox && !sequentialPreviewMode) return true;
    if (!isEducatorSandbox && (!activePlan || !activePlan.unlocked)) return false;
    if (stepNumber < 1 || stepNumber > effectiveUnlockedCap) return false;
    for (let s = 1; s < stepNumber; s++) {
      if (!effectiveCompletedSteps.includes(s)) return false;
    }
    return true;
  };

  const isMasteryStageAccessible = (stage: MasteryReadingStage): boolean => {
    if (isEducatorSandbox && !sequentialPreviewMode) return true;
    if (!isEducatorSandbox && (!activePlan || !activePlan.unlocked)) return false;
    if (effectiveUnlockedCap < stage.step_range[1]) return false;
    for (let s = 1; s <= stage.step_range[1]; s++) {
      if (!effectiveCompletedSteps.includes(s)) return false;
    }
    if (stage.stage_number >= 2 && !effectiveMasteredStages.includes(stage.stage_number - 1)) {
      return false;
    }
    return true;
  };

  const getHighestAccessibleStep = (): number => {
    if (isEducatorSandbox && !sequentialPreviewMode) return TOTAL_JOLLY_PHONICS_STEPS;
    if (effectiveUnlockedCap < 1) return 1;
    let highest = 1;
    for (let s = 2; s <= effectiveUnlockedCap; s++) {
      if (effectiveCompletedSteps.includes(s - 1)) {
        highest = s;
      } else {
        break;
      }
    }
    return highest;
  };

  const highestAccessibleStep = getHighestAccessibleStep();

  useEffect(() => {
    if (isEducatorSandbox && !sequentialPreviewMode) return;
    setActiveStepNum((prev) => {
      if (isStepAccessible(prev)) return prev;
      const target = activePlan?.current_step || highestAccessibleStep;
      return Math.max(1, Math.min(highestAccessibleStep, target));
    });
  }, [
    targetInteractiveStudent?.student_id,
    activePlan?.unlocked,
    activePlan?.unlocked_up_to_step,
    highestAccessibleStep,
    sequentialPreviewMode,
    isEducatorSandbox,
  ]);

  // Reset stage sub-state when switching step
  useEffect(() => {
    clearBlendTimers();
    setSelectedSoundIdx(0);
    setSelectedWordIdx(0);
    setBuilderPickedIndices([]);
    setBuilderStatus('idle');
    setCheckAnswers({});
    setCheckSubmitted(false);
    const stepMeta = JOLLY_PHONICS_STEPS.find((s) => s.step_number === activeStepNum);
    if (stepMeta) {
      setSelectedMasteryStageNum(stepMeta.mastery_stage);
    }
  }, [activeStepNum]);

  useEffect(() => {
    setBuilderPickedIndices([]);
    setBuilderStatus('idle');
  }, [selectedWordIdx]);

  useEffect(() => {
    setMasteryAnswers({});
    setMasterySubmitted(false);
    setFluencyTimerRunning(false);
    setFluencyElapsedSec(0);
    setFluencyRecordedWpm(null);
  }, [selectedMasteryStageNum]);

  useEffect(() => {
    setSelectedWordIdx(0);
    setBuilderPickedIndices([]);
    setBuilderStatus('idle');
  }, [selectedSoundIdx, wordFilterBySound]);

  const currentStepData: JollyPhonicsStep =
    JOLLY_PHONICS_STEPS.find((s) => s.step_number === activeStepNum) || JOLLY_PHONICS_STEPS[0];

  const activePracticedSound =
    currentStepData.sounds[selectedSoundIdx] || currentStepData.sounds[0];
  const activeDisplayGrapheme = activePracticedSound.grapheme.replace(/\s*\([^)]*\)$/, '');
  const soundSpecificWords = useMemo(
    () => getSoundPracticeWords(currentStepData, activePracticedSound),
    [currentStepData, activePracticedSound]
  );
  const soundSpecificSentences = useMemo(
    () => getSoundShortSentences(currentStepData, activePracticedSound),
    [currentStepData, activePracticedSound]
  );
  const displayedBlendingWords = wordFilterBySound
    ? soundSpecificWords
    : currentStepData.blending_words;
  const displayedSentences = sentenceFilterBySound
    ? soundSpecificSentences
    : currentStepData.decodable_sentences;

  const currentMasteryStage: MasteryReadingStage =
    MASTERY_READING_STAGES.find((m) => m.stage_number === selectedMasteryStageNum) ||
    MASTERY_READING_STAGES[0];

  useEffect(() => {
    if (practiceStage === 'mastery' && !isMasteryStageAccessible(currentMasteryStage)) {
      setPracticeStage('sounds');
    }
  }, [practiceStage, selectedMasteryStageNum, effectiveCompletedSteps, effectiveMasteredStages, sequentialPreviewMode, effectiveUnlockedCap]);

  useEffect(() => {
    const items = [
      ...currentStepData.sounds.map((s) => ({
        kind: (soundMode === 'cue' ? 'cue' : 'phoneme') as 'cue' | 'phoneme',
        grapheme: s.grapheme,
        anchorWord: s.anchor_word || s.example_words[0],
      })),
      ...currentStepData.sounds.flatMap((s) =>
        s.example_words.map((w) => ({
          kind: 'word' as const,
          text: w,
        }))
      ),
      ...soundSpecificWords.slice(0, 6).map((bw) => ({
        kind: 'word' as const,
        text: bw.word,
      })),
      ...currentStepData.blending_words.slice(0, 6).map((bw) => ({
        kind: 'word' as const,
        text: bw.word,
      })),
      ...currentStepData.tricky_words.map((tw) => ({
        kind: 'word' as const,
        text: tw,
      })),
      ...soundSpecificSentences.map((sent) => ({
        kind: 'word' as const,
        text: sent,
      })),
      ...currentStepData.decodable_sentences.map((sent) => ({
        kind: 'word' as const,
        text: sent,
      })),
      ...(practiceStage === 'mastery'
        ? [
            {
              kind: 'word' as const,
              text: currentMasteryStage.passage_paragraphs.join(' '),
            },
          ]
        : []),
      ...(practiceStage === 'lab'
        ? [
            ...PHONICS_ALPHABET_AZ.map((item) => ({
              kind: 'phoneme' as const,
              grapheme: item.grapheme,
              anchorWord: item.exampleWord,
            })),
            ...POSITIONAL_CVC_DRILLS.map((d) => ({
              kind: 'word' as const,
              text: d.word,
            })),
          ]
        : []),
    ];
    preloadPhonicsAudio(items);
  }, [
    currentStepData,
    soundSpecificWords,
    soundSpecificSentences,
    currentMasteryStage,
    practiceStage,
    soundMode,
    femaleVoice,
  ]);

  const showToast = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => {
      setFeedbackBanner((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const syncStaffChanges = () => {
    void apiClient.pushStateToMysql(dbStore.getState());
  };

  const syncLearnerProgress = (updatedPlan?: JollyPhonicsLearnerPlan) => {
    if (!updatedPlan) return;
    if (isEducator) {
      void apiClient.pushStateToMysql(dbStore.getState());
    } else if (userRole === 'student') {
      void apiClient.pushStudentActivity({ jolly_phonics_plans: [updatedPlan] });
    }
  };

  const handleToggleSingleUnlock = (learner: Student, nextUnlocked: boolean, stepCap?: number) => {
    const current = dbStore.getStudentJollyPhonicsPlan(learner.student_id);
    const resolvedCap = stepCap ?? current?.unlocked_up_to_step ?? bulkStepCap;
    dbStore.unlockJollyPhonicsForStudent({
      studentId: learner.student_id,
      classId: learner.class_id || selectedClassId,
      unlocked: nextUnlocked,
      unlockedUpToStep: resolvedCap,
      teacherId: currentTeacherId,
      teacherName: currentUserName,
    });
    syncStaffChanges();
    showToast(
      nextUnlocked
        ? `Unlocked Phonics & Reading Levels (Steps 1–${resolvedCap}) for ${learner.first_name} ${learner.last_name}.`
        : `Locked Phonics & Reading access for ${learner.first_name} ${learner.last_name}.`
    );
  };

  const handleSaveTeacherNote = (learner: Student) => {
    const existing = dbStore.getStudentJollyPhonicsPlan(learner.student_id);
    const draft = noteDrafts[learner.student_id] ?? existing?.teacher_note ?? '';
    dbStore.unlockJollyPhonicsForStudent({
      studentId: learner.student_id,
      classId: learner.class_id || selectedClassId,
      unlocked: existing ? existing.unlocked : false,
      unlockedUpToStep: existing?.unlocked_up_to_step ?? bulkStepCap,
      teacherId: currentTeacherId,
      teacherName: currentUserName,
      teacherNote: draft.trim(),
    });
    syncStaffChanges();
    showToast(`Saved reading note for ${learner.first_name} ${learner.last_name}.`);
  };

  const classLearners = useMemo(() => {
    if (!selectedClassId) return [];
    const plansByStudent = new Map(
      dbStore.getJollyPhonicsPlans({ classId: selectedClassId }).map((p) => [Number(p.student_id), p])
    );
    return allStudents
      .filter((s) => Number(s.class_id) === Number(selectedClassId))
      .filter((s) => {
        const plan = plansByStudent.get(Number(s.student_id));
        const unlocked = Boolean(plan?.unlocked);
        if (statusFilter === 'unlocked' && !unlocked) return false;
        if (statusFilter === 'locked' && unlocked) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const full = `${s.first_name} ${s.last_name} ${s.admission_no}`.toLowerCase();
          if (!full.includes(q)) return false;
        }
        return true;
      });
  }, [allStudents, selectedClassId, statusFilter, searchQuery, storeTick]);

  const classAllStudents = useMemo(
    () => (selectedClassId ? allStudents.filter((s) => Number(s.class_id) === Number(selectedClassId)) : []),
    [allStudents, selectedClassId]
  );

  const classPlans = useMemo(() => {
    if (!selectedClassId) return new Map<number, JollyPhonicsLearnerPlan>();
    return new Map(
      dbStore.getJollyPhonicsPlans({ classId: selectedClassId }).map((p) => [Number(p.student_id), p])
    );
  }, [selectedClassId, storeTick]);

  const unlockedCount = classAllStudents.filter((s) => classPlans.get(Number(s.student_id))?.unlocked).length;
  const masteredStage4Count = classAllStudents.filter(
    (s) => (classPlans.get(Number(s.student_id))?.mastered_reading_stages || []).includes(4)
  ).length;

  const handleBulkToggle = (unlock: boolean, explicitIds?: number[], explicitCap?: number) => {
    const ids = explicitIds ?? selectedLearnerIds;
    if (ids.length === 0 || !selectedClassId) return;
    const cap = explicitCap ?? bulkStepCap;
    const count = dbStore.bulkUnlockJollyPhonicsForClass({
      studentIds: ids,
      classId: selectedClassId,
      unlocked: unlock,
      unlockedUpToStep: cap,
      teacherId: currentTeacherId,
      teacherName: currentUserName,
    });
    syncStaffChanges();
    showToast(
      unlock
        ? `Unlocked Phonics & Mastery Reading (Steps 1–${cap}) for ${count} learner${count === 1 ? '' : 's'}.`
        : `Locked Phonics access for ${count} learner${count === 1 ? '' : 's'}.`
    );
    if (!explicitIds) {
      setSelectedLearnerIds([]);
    }
  };

  // Play pure sound of a single letter/digraph/segment (NEVER reads letter names)
  const triggerSoundButton = (grapheme: string, anchorWord?: string, wordContext?: string) => {
    const fn = () =>
      playPurePhonemeSound(grapheme, {
        rate: phonicsRate,
        anchorWord,
        includeWordCue: soundMode === 'cue',
        wordContext,
      });
    setLastReplayAction({ label: `Sound "${grapheme.replace(/\s*\([^)]*\)$/, '')}"`, run: fn });
    fn();
  };

  const triggerWordSpeech = (text: string) => {
    const fn = () => speakWholePhonicsWord(text, phonicsRate);
    setLastReplayAction({ label: text.length > 24 ? `"${text.slice(0, 22)}..."` : `"${text}"`, run: fn });
    fn();
  };

  const handlePracticeSound = (grapheme: string, anchorWord?: string) => {
    triggerSoundButton(grapheme, anchorWord);
    if (isEducatorSandbox) {
      setPreviewMasteredSounds((prev) => (prev.includes(grapheme) ? prev : [...prev, grapheme]));
    } else if (targetInteractiveStudent && activePlan?.unlocked) {
      dbStore.recordJollyPhonicsStepProgress({
        studentId: targetInteractiveStudent.student_id,
        stepNumber: currentStepData.step_number,
        currentStep: currentStepData.step_number,
        masteredSound: grapheme,
      });
    }
  };

  const handleSweepBlendWord = async (wordObj: { word: string; segments: string[] }) => {
    clearBlendTimers();
    stopAllPhonicsAudio();
    const runId = blendRunIdRef.current;
    setLastReplayAction({
      label: `Blend "${wordObj.word}"`,
      run: () => {
        void handleSweepBlendWord(wordObj);
      },
    });

    for (let idx = 0; idx < wordObj.segments.length; idx++) {
      if (blendRunIdRef.current !== runId) return;
      setActiveSegmentIndex(idx);
      await playPurePhonemeSoundAsync(wordObj.segments[idx], {
        rate: phonicsRate,
        includeWordCue: false,
        wordContext: wordObj.word,
      });
      if (blendRunIdRef.current !== runId) return;
      await new Promise<void>((resolve) => {
        const t = window.setTimeout(resolve, Math.round(110 / phonicsRate));
        blendTimersRef.current.push(t);
      });
    }

    if (blendRunIdRef.current !== runId) return;
    setActiveSegmentIndex(null);
    await new Promise<void>((resolve) => {
      const t = window.setTimeout(resolve, Math.round(130 / phonicsRate));
      blendTimersRef.current.push(t);
    });
    if (blendRunIdRef.current !== runId) return;
    await speakWholePhonicsWordAsync(wordObj.word, phonicsRate);
  };

  // Deterministic shuffled sound tiles for the Phoneme Word Builder challenge
  const selectedWord =
    displayedBlendingWords[selectedWordIdx] || displayedBlendingWords[0] || currentStepData.blending_words[0];

  const wordBuilderTileBank = useMemo(() => {
    const stepExtras = currentStepData.sounds
      .map((s) => s.grapheme.split(' ')[0])
      .filter((g) => !selectedWord.segments.includes(g))
      .slice(0, 2);
    const combined = [...selectedWord.segments, ...stepExtras];
    // Deterministic Fisher-Yates style shuffle based on word letters
    const arr = combined.map((tile, originalIdx) => ({ tile, key: `${tile}-${originalIdx}` }));
    let seed = selectedWord.word.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 17);
    for (let i = arr.length - 1; i > 0; i--) {
      seed = (seed * 31 + 7) % 997;
      const j = seed % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [selectedWord, currentStepData.sounds]);

  const handlePickBuilderTile = (tileIdx: number) => {
    if (builderPickedIndices.includes(tileIdx)) return;
    const pickedTile = wordBuilderTileBank[tileIdx];
    if (!pickedTile) return;
    playPurePhonemeSound(pickedTile.tile, {
      rate: phonicsRate,
      includeWordCue: false,
      wordContext: selectedWord.word,
    });

    const nextIndices = [...builderPickedIndices, tileIdx];
    setBuilderPickedIndices(nextIndices);
    setBuilderStatus('idle');

    if (nextIndices.length === selectedWord.segments.length) {
      const assembled = nextIndices.map((i) => wordBuilderTileBank[i].tile);
      const isMatch = assembled.every((seg, i) => seg === selectedWord.segments[i]);
      if (isMatch) {
        setBuilderStatus('correct');
        playSoftFeedbackChime(784, 0.18);
        const runId = blendRunIdRef.current;
        const wordToSpeak = selectedWord.word;
        const timerId = window.setTimeout(() => {
          if (blendRunIdRef.current === runId) {
            triggerWordSpeech(wordToSpeak);
          }
        }, 200);
        blendTimersRef.current.push(timerId);
        if (isEducatorSandbox) {
          setPreviewWordBuilderWords((prev) =>
            prev.includes(selectedWord.word) ? prev : [...prev, selectedWord.word]
          );
        } else if (targetInteractiveStudent && activePlan?.unlocked) {
          const updated = dbStore.recordJollyPhonicsStepProgress({
            studentId: targetInteractiveStudent.student_id,
            stepNumber: currentStepData.step_number,
            currentStep: currentStepData.step_number,
            wordBuilderWord: selectedWord.word,
          });
          syncLearnerProgress(updated);
        }
      } else {
        setBuilderStatus('retry');
        playSoftFeedbackChime(310, 0.16);
      }
    }
  };

  const checkCorrectCount = currentStepData.quick_checks.reduce((acc, q) => {
    return acc + (checkAnswers[q.question_id] === q.correct_option ? 1 : 0);
  }, 0);

  const handleSubmitQuickCheck = () => {
    setCheckSubmitted(true);
    const passed = checkCorrectCount >= 2;
    if (passed) {
      playSoftFeedbackChime(698.46, 0.2);
    } else {
      playSoftFeedbackChime(330, 0.18);
    }
    if (isEducatorSandbox) {
      setPreviewStepScores((prev) => ({
        ...prev,
        [currentStepData.step_number]: Math.max(prev[currentStepData.step_number] ?? 0, checkCorrectCount),
      }));
      if (passed) {
        setPreviewCompletedSteps((prev) =>
          prev.includes(currentStepData.step_number)
            ? prev
            : [...prev, currentStepData.step_number].sort((a, b) => a - b)
        );
      }
    } else if (targetInteractiveStudent && activePlan?.unlocked) {
      const updated = dbStore.recordJollyPhonicsStepProgress({
        studentId: targetInteractiveStudent.student_id,
        stepNumber: currentStepData.step_number,
        currentStep: currentStepData.step_number,
        completeStep: passed,
        checkScore: checkCorrectCount,
      });
      syncLearnerProgress(updated);
    }
  };

  const handleAdvanceNextStep = () => {
    const nextStep = Math.min(TOTAL_JOLLY_PHONICS_STEPS, currentStepData.step_number + 1);
    const maxCap = Math.max(1, effectiveUnlockedCap || TOTAL_JOLLY_PHONICS_STEPS);
    if (isEducatorSandbox) {
      setPreviewCompletedSteps((prev) =>
        prev.includes(currentStepData.step_number)
          ? prev
          : [...prev, currentStepData.step_number].sort((a, b) => a - b)
      );
    } else if (targetInteractiveStudent && activePlan?.unlocked) {
      const updated = dbStore.recordJollyPhonicsStepProgress({
        studentId: targetInteractiveStudent.student_id,
        stepNumber: currentStepData.step_number,
        currentStep: Math.min(maxCap, nextStep),
        completeStep: true,
        checkScore: checkCorrectCount,
      });
      syncLearnerProgress(updated);
    }
    if (nextStep <= maxCap && nextStep !== currentStepData.step_number) {
      setActiveStepNum(nextStep);
      setPracticeStage('sounds');
    }
  };

  // Mastery Reading Stage comprehension score & completion
  const masteryCorrectCount = currentMasteryStage.comprehension_questions.reduce((acc, q) => {
    return acc + (masteryAnswers[q.question_id] === q.correct_option ? 1 : 0);
  }, 0);

  const totalPassageWords = useMemo(() => {
    return currentMasteryStage.passage_paragraphs
      .join(' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  }, [currentMasteryStage]);

  const handleFinishFluencyTimer = () => {
    setFluencyTimerRunning(false);
    const secs = Math.max(3, fluencyElapsedSec);
    const wpm = Math.round((totalPassageWords / secs) * 60);
    setFluencyRecordedWpm(wpm);
    playSoftFeedbackChime(659.25, 0.16);
  };

  const handleSubmitMasteryStage = () => {
    setMasterySubmitted(true);
    const passed = masteryCorrectCount >= 2;
    if (passed) {
      playSoftFeedbackChime(784, 0.22);
    } else {
      playSoftFeedbackChime(330, 0.18);
    }
    if (isEducatorSandbox) {
      if (passed) {
        setPreviewMasteredStages((prev) =>
          prev.includes(currentMasteryStage.stage_number)
            ? prev
            : [...prev, currentMasteryStage.stage_number].sort((a, b) => a - b)
        );
      }
    } else if (targetInteractiveStudent && activePlan?.unlocked) {
      const updated = dbStore.recordJollyPhonicsStepProgress({
        studentId: targetInteractiveStudent.student_id,
        stepNumber: currentStepData.step_number,
        masteredReadingStage: currentMasteryStage.stage_number,
        stageCheckScore: masteryCorrectCount,
      });
      syncLearnerProgress(updated);
    }
  };

  // --- STUDENT / PARENT LOCKED VIEW ---
  if (!isEducator && (!activePlan || !activePlan.unlocked)) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-12 text-center max-w-2xl mx-auto">
        <div className="w-14 h-14 bg-slate-100 text-slate-700 rounded-xl border border-slate-200 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-7 h-7" />
        </div>
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Step-by-Step Guided Literacy
        </div>
        <h3 className="text-xl font-bold text-slate-900 mt-1">
          Phonics & Mastery Reading Plan Is Currently Locked
        </h3>
        <p className="text-sm text-slate-600 mt-2.5 leading-relaxed max-w-lg mx-auto">
          {userRole === 'parent'
            ? `${student?.first_name || 'Your child'}'s class teacher unlocks the 12-Step Phonics & 4-Stage Mastery Reading Plan individually when assigned for guided reading support.`
            : 'Your class teacher unlocks this step-by-step phonics and mastery reading plan for learners. Please ask your teacher to unlock your reading plan.'}
        </p>

        {activePlan?.teacher_note && (
          <div className="mt-5 p-4 bg-amber-50 border border-amber-200 rounded-lg text-left max-w-md mx-auto">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" />
              Teacher Note
            </div>
            <p className="text-xs text-amber-900 mt-1">{activePlan.teacher_note}</p>
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2 text-left max-w-xl mx-auto">
          {MASTERY_READING_STAGES.map((stage) => (
            <div
              key={stage.stage_number}
              className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500"
            >
              <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                <span>Stage {stage.stage_number}</span>
                <Lock className="w-3 h-3" />
              </div>
              <div className="text-xs font-semibold text-slate-700 mt-1 truncate">
                {stage.badge_title}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- INTERACTIVE READING STAGE (LEARNER, PARENT READ-ALONG, OR EDUCATOR PREVIEW) ---
  const renderInteractiveStage = () => {
    const selectedSound = currentStepData.sounds[selectedSoundIdx] || currentStepData.sounds[0];
    const articulation = getPhonemeArticulationInfo(selectedSound.grapheme);
    const masteredSounds = effectiveMasteredSounds;
    const completedSteps = effectiveCompletedSteps;
    const masteredStages = effectiveMasteredStages;
    const wordBuilderWords = effectiveWordBuilderWords;
    const maxAllowedStep = Math.max(1, effectiveUnlockedCap || TOTAL_JOLLY_PHONICS_STEPS);
    const currentStageUnlocked = isMasteryStageAccessible(currentMasteryStage);

    const allQuickChecksAnswered = currentStepData.quick_checks.every(
      (q) => Boolean(checkAnswers[q.question_id])
    );
    const passedQuickCheck = checkSubmitted && checkCorrectCount >= 2;
    const allMasteryAnswered = currentMasteryStage.comprehension_questions.every(
      (q) => Boolean(masteryAnswers[q.question_id])
    );
    const passedMasteryStage = masterySubmitted && masteryCorrectCount >= 2;

    return (
      <div className="space-y-5">
        {/* Top Context Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-teal-800">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-50 border border-teal-200 tabular-nums">
                  <Unlock className="w-3.5 h-3.5" />
                  Unlocked Steps 1–{maxAllowedStep} of {TOTAL_JOLLY_PHONICS_STEPS}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800">
                  <Trophy className="w-3.5 h-3.5" />
                  Mastery Stage {currentStepData.mastery_stage}
                </span>
                {targetInteractiveStudent && (
                  <span className="text-slate-600 font-medium">
                    Learner: <strong className="text-slate-900">{targetInteractiveStudent.first_name} {targetInteractiveStudent.last_name}</strong>
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-1">
                {practiceStage === 'mastery'
                  ? currentMasteryStage.title
                  : `Step ${currentStepData.step_number}: ${currentStepData.title}`}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {practiceStage === 'mastery' ? currentMasteryStage.summary : currentStepData.objective}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Pure Phoneme Audio Controls */}
            <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setSoundMode('pure')}
                className={`px-2 py-1 rounded font-bold transition ${
                  soundMode === 'pure' ? 'bg-teal-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Play only pure phoneme letter sound (never letter name)"
              >
                Pure Sound
              </button>
              <button
                type="button"
                onClick={() => setSoundMode('cue')}
                className={`px-2 py-1 rounded font-bold transition ${
                  soundMode === 'cue' ? 'bg-teal-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Play pure phoneme sound followed by anchor word cue"
              >
                Sound + Word
              </button>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-1 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setPhonicsFemaleVoice('Kore');
                  setFemaleVoice('Kore');
                }}
                className={`px-2 py-1 rounded font-bold transition ${
                  femaleVoice === 'Kore' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Warm Female Primary Teacher Voice"
              >
                Female · Warm
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhonicsFemaleVoice('Zephyr');
                  setFemaleVoice('Zephyr');
                }}
                className={`px-2 py-1 rounded font-bold transition ${
                  femaleVoice === 'Zephyr' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Bright Female Primary Teacher Voice"
              >
                Female · Bright
              </button>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setPhonicsRate(0.75)}
                className={`px-2.5 py-1 rounded font-bold transition ${
                  phonicsRate < 0.9 ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Beginner slower teacher pacing (0.75× with natural pitch)"
              >
                Slow 0.75×
              </button>
              <button
                type="button"
                onClick={() => setPhonicsRate(1.0)}
                className={`px-2.5 py-1 rounded font-bold transition ${
                  phonicsRate >= 0.9 ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Natural classroom speed"
              >
                Normal
              </button>
            </div>

            {isEducatorSandbox && (
              <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 rounded-lg p-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSequentialPreviewMode(true)}
                  className={`px-2 py-1 rounded font-bold transition ${
                    sequentialPreviewMode ? 'bg-teal-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Preview levels progressing in strict Step 1 -> 12 order"
                >
                  Sequential Order
                </button>
                <button
                  type="button"
                  onClick={() => setSequentialPreviewMode(false)}
                  className={`px-2 py-1 rounded font-bold transition ${
                    !sequentialPreviewMode ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="Inspect any reading level freely"
                >
                  Inspect All
                </button>
                {(previewCompletedSteps.length > 0 || previewMasteredStages.length > 0 || previewMasteredSounds.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewCompletedSteps([]);
                      setPreviewMasteredStages([]);
                      setPreviewMasteredSounds([]);
                      setPreviewWordBuilderWords([]);
                      setPreviewStepScores({});
                      setActiveStepNum(1);
                      setPracticeStage('sounds');
                    }}
                    className="px-2 py-1 rounded font-bold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1"
                    title="Reset preview back to Step 1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>
            )}

            {isEducator && (
              <button
                type="button"
                onClick={() => {
                  setPreviewStudentId(null);
                  setEducatorMode('manage');
                }}
                className="px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg border border-slate-200 inline-flex items-center gap-1.5"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Learner Unlocks
              </button>
            )}
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Mastery Progress
              </div>
              <div className="text-xs font-bold text-slate-900 tabular-nums">
                {completedSteps.length}/{TOTAL_JOLLY_PHONICS_STEPS} steps · {masteredStages.length}/4 stages
              </div>
            </div>
          </div>
        </div>

        {/* Live Speaking Status, Replay Last & Graceful Error Notice */}
        {(playbackState.isPlaying || lastReplayAction || playbackState.errorMessage) && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-4 py-2.5">
            <div className="flex items-center gap-2.5 text-xs font-semibold">
              {playbackState.isPlaying ? (
                <span className="inline-flex items-center gap-2 text-teal-800 bg-teal-50 border border-teal-200 px-3 py-1 rounded-lg">
                  <Volume2 className="w-4 h-4 text-teal-600 animate-pulse" />
                  Teacher Speaking: <strong className="text-teal-950">{playbackState.activeLabel || 'Voice Audio'}</strong>
                </span>
              ) : (
                <span className="text-slate-600">
                  British English Female Phonics Voice Ready ({femaleVoice === 'Kore' ? 'Warm' : 'Bright'} · {phonicsRate < 0.9 ? 'Beginner 0.75×' : 'Natural 1.0×'})
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {playbackState.errorMessage && (
                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1 rounded-lg text-xs font-semibold">
                  <span>{playbackState.errorMessage}</span>
                  <button
                    type="button"
                    onClick={() => clearPhonicsPlaybackError()}
                    className="underline font-bold hover:text-amber-950"
                  >
                    Dismiss
                  </button>
                </div>
              )}
              {lastReplayAction && (
                <button
                  type="button"
                  onClick={() => lastReplayAction.run()}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-teal-700" />
                  Replay {lastReplayAction.label}
                </button>
              )}
              {playbackState.isPlaying && (
                <button
                  type="button"
                  onClick={() => {
                    clearBlendTimers();
                    stopAllPhonicsAudio();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold"
                >
                  Stop Audio
                </button>
              )}
            </div>
          </div>
        )}

        {/* Teacher Personal Coaching Note */}
        {activePlan?.teacher_note && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5">
            <MessageSquare className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                Teacher Coaching Note {activePlan.unlocked_by_name ? `(${activePlan.unlocked_by_name})` : ''}
              </div>
              <p className="text-xs text-amber-950 mt-0.5">{activePlan.teacher_note}</p>
            </div>
          </div>
        )}

        {/* 4 MASTERY READING STAGES LADDER */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-600" />
              4 Mastery Reading Stages (Unlock in Order)
            </div>
            <button
              type="button"
              disabled={!currentStageUnlocked}
              onClick={() => {
                if (!currentStageUnlocked) return;
                setPracticeStage('mastery');
              }}
              title={
                currentStageUnlocked
                  ? `Open Mastery Reading Stage ${selectedMasteryStageNum}`
                  : `Complete Steps 1–${currentMasteryStage.step_range[1]} in order${
                      currentMasteryStage.stage_number > 1
                        ? ` and master Stage ${currentMasteryStage.stage_number - 1}`
                        : ''
                    } to unlock Stage ${selectedMasteryStageNum}`
              }
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition ${
                !currentStageUnlocked
                  ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                  : practiceStage === 'mastery'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              {currentStageUnlocked ? <Award className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {currentStageUnlocked
                ? `Open Mastery Reading Stage ${selectedMasteryStageNum}`
                : `Stage ${selectedMasteryStageNum} Locked · Finish Steps ${currentMasteryStage.step_range[0]}–${currentMasteryStage.step_range[1]}`}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {MASTERY_READING_STAGES.map((stage) => {
              const stageOpen = isMasteryStageAccessible(stage);
              const stageMastered = masteredStages.includes(stage.stage_number);
              const isSelectedStage = selectedMasteryStageNum === stage.stage_number;
              const stageStepsDone = JOLLY_PHONICS_STEPS.filter(
                (s) => s.mastery_stage === stage.stage_number && completedSteps.includes(s.step_number)
              ).length;
              const stageStepsTotal = stage.step_range[1] - stage.step_range[0] + 1;

              return (
                <button
                  key={stage.stage_number}
                  type="button"
                  disabled={!stageOpen}
                  title={
                    stageOpen
                      ? stage.title
                      : `Complete Steps 1–${stage.step_range[1]} in order${
                          stage.stage_number > 1 ? ` and master Stage ${stage.stage_number - 1}` : ''
                        } to unlock Stage ${stage.stage_number}`
                  }
                  onClick={() => {
                    if (!stageOpen) return;
                    setSelectedMasteryStageNum(stage.stage_number);
                    setPracticeStage('mastery');
                    if (activeStepNum < stage.step_range[0] || activeStepNum > stage.step_range[1]) {
                      setActiveStepNum(stage.step_range[0]);
                    }
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isSelectedStage && practiceStage === 'mastery'
                      ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                      : stageOpen
                      ? 'bg-slate-50 hover:bg-indigo-50/60 border-slate-200 text-slate-900'
                      : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                    <span>
                      Stage {stage.stage_number} · Steps {stage.step_range[0]}–{stage.step_range[1]}
                    </span>
                    {stageMastered ? (
                      <Award className={`w-4 h-4 ${isSelectedStage && practiceStage === 'mastery' ? 'text-amber-300' : 'text-emerald-600'}`} />
                    ) : !stageOpen ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className={`w-3.5 h-3.5 ${isSelectedStage && practiceStage === 'mastery' ? 'text-indigo-200' : 'text-teal-600'}`} />
                    )}
                  </div>
                  <div className="text-xs font-bold mt-1 truncate">{stage.badge_title}</div>
                  <div className={`text-[11px] mt-1 tabular-nums ${isSelectedStage && practiceStage === 'mastery' ? 'text-indigo-100' : 'text-slate-500'}`}>
                    {stageStepsDone}/{stageStepsTotal} steps · {stageMastered ? 'Stage Mastered' : `${stage.target_wpm} WPM goal`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Horizontal 12-Step Reading Level Stepper */}
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
            12-Step Phonics Levels (Progresses in order — pass each Step Check to unlock the next level)
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2">
            {JOLLY_PHONICS_STEPS.map((step) => {
              const accessible = isStepAccessible(step.step_number);
              const isCompleted = completedSteps.includes(step.step_number);
              const isActive = activeStepNum === step.step_number && practiceStage !== 'mastery';

              return (
                <button
                  key={step.step_number}
                  type="button"
                  disabled={!accessible}
                  title={
                    accessible
                      ? `Step ${step.step_number}: ${step.title}`
                      : step.step_number > maxAllowedStep
                      ? `Teacher unlock cap is Step ${maxAllowedStep}`
                      : `Complete Step ${step.step_number - 1} Quick Check (2/3) to unlock Step ${step.step_number}`
                  }
                  onClick={() => {
                    if (!accessible) return;
                    setActiveStepNum(step.step_number);
                    if (practiceStage === 'mastery') {
                      setPracticeStage('sounds');
                    }
                  }}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    isActive
                      ? 'bg-teal-600 text-white border-teal-700 shadow-sm'
                      : accessible
                      ? 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                      : 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                    <span>S{step.step_number}</span>
                    {isCompleted ? (
                      <CheckCircle2 className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-emerald-600'}`} />
                    ) : !accessible ? (
                      <Lock className="w-3 h-3" />
                    ) : (
                      <Unlock className={`w-3 h-3 ${isActive ? 'text-teal-100' : 'text-teal-600'}`} />
                    )}
                  </div>
                  <div className={`text-[10px] font-semibold mt-1 truncate ${isActive ? 'text-teal-50' : 'text-slate-600'}`}>
                    {step.step_number >= 11
                      ? `Stage ${step.mastery_stage}`
                      : step.sounds.slice(0, 3).map((s) => s.grapheme.split(' ')[0]).join(' ')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Two-Zone Education Layout (~67% Interactive Stage + ~33% Progress & Checklist Deck) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Primary Interactive Stage (8 cols) */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden">
            {/* Stage Mode Switcher */}
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'sounds', label: '1. Pure Sounds & Mouth Guide' },
                  { id: 'blending', label: '2. Sound Buttons & Word Builder' },
                  { id: 'reading', label: '3. Tricky Words & Sentences' },
                  { id: 'check', label: '4. Step Check' },
                  { id: 'mastery', label: '5. Mastery Stage Reading' },
                  { id: 'lab', label: '6. A–Z & Phonics Sound Lab' },
                  { id: 'games', label: '7. Reading Games' },
                ] as { id: PracticeStage; label: string }[]
              ).map((tab) => {
                const tabDisabled = tab.id === 'mastery' && !currentStageUnlocked;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={tabDisabled}
                    title={
                      tabDisabled
                        ? `Complete Steps ${currentMasteryStage.step_range[0]}–${currentMasteryStage.step_range[1]} in order to unlock Mastery Stage ${currentMasteryStage.stage_number}`
                        : undefined
                    }
                    onClick={() => {
                      if (tabDisabled) return;
                      setPracticeStage(tab.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1 ${
                      tabDisabled
                        ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                        : practiceStage === tab.id
                        ? tab.id === 'mastery'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tabDisabled && <Lock className="w-3 h-3" />}
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="p-5 sm:p-6">
              {/* STAGE 1: PURE PHONEME SOUNDS & ARTICULATION STUDIO */}
              {practiceStage === 'sounds' && (
                <div className="space-y-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Tap Any Card to Hear the Pure Letter Sound (Not the Letter Name)
                      </div>
                      <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                        Human Female Phonics Voice Active
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                      {currentStepData.sounds.map((s, idx) => {
                        const isSelected = idx === selectedSoundIdx;
                        const isPracticed = masteredSounds.includes(s.grapheme);
                        const meta = getPhonemeArticulationInfo(s.grapheme);
                        const displayGrapheme = s.grapheme.replace(/\s*\([^)]*\)$/, '');
                        return (
                          <button
                            key={s.grapheme}
                            type="button"
                            onClick={() => {
                              setSelectedSoundIdx(idx);
                              handlePracticeSound(s.grapheme, s.anchor_word || s.example_words[0]);
                            }}
                            className={`p-3.5 min-h-[108px] rounded-2xl border-2 text-center transition-all flex flex-col items-center justify-center ${
                              isSelected
                                ? 'bg-teal-600 text-white border-teal-700 shadow-sm'
                                : 'bg-white hover:bg-teal-50 text-slate-900 border-slate-200'
                            }`}
                          >
                            <div className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-none py-0.5">
                              {displayGrapheme}
                            </div>
                            <div className={`text-xs font-mono mt-1.5 ${isSelected ? 'text-teal-100' : 'text-slate-500'}`}>
                              {meta.ipa}
                            </div>
                            <div className={`text-xs font-bold mt-1 flex items-center justify-center gap-1 ${isSelected ? 'text-teal-50' : 'text-slate-600'}`}>
                              {isPracticed ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Practiced
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" />
                                  Sound
                                </>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Focused Sound Card + Mouth & Airflow Articulation */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4 sm:gap-5">
                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white border-2 border-teal-200 flex flex-col items-center justify-center shrink-0 shadow-2xs">
                          <span className="text-5xl sm:text-6xl font-extrabold text-teal-700 leading-none">
                            {selectedSound.grapheme.replace(/\s*\([^)]*\)$/, '')}
                          </span>
                          <span className="text-xs sm:text-sm font-mono text-slate-500 mt-1.5">
                            {articulation.ipa}
                          </span>
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                            <span className="text-teal-700">{currentStepData.group_label}</span>
                            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                              {articulation.soundType}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                              {articulation.voicing}
                            </span>
                          </div>
                          <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5">
                            {selectedSound.phoneme_cue}
                          </h3>
                          <p className="text-sm sm:text-base text-slate-700 mt-1 leading-relaxed">{selectedSound.story_cue}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => triggerSoundButton(selectedSound.grapheme)}
                          className={`px-5 py-3 min-h-[48px] rounded-xl text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition ${
                            playbackState.isPlaying && playbackState.activeKey === selectedSound.grapheme.toLowerCase()
                              ? 'bg-teal-700 ring-2 ring-teal-300'
                              : 'bg-teal-600 hover:bg-teal-700'
                          }`}
                        >
                          <Volume2 className="w-5 h-5" />
                          Hear Pure Sound
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerSoundButton(selectedSound.grapheme)}
                          className="px-4 py-3 min-h-[48px] rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-sm font-bold inline-flex items-center justify-center gap-1.5"
                          title="Replay this phoneme sound"
                        >
                          <RotateCcw className="w-4 h-4" />
                          Replay
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            triggerWordSpeech(
                              selectedSound.anchor_word || selectedSound.example_words[0]
                            )
                          }
                          className="px-5 py-3 min-h-[48px] rounded-xl bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2"
                        >
                          <Mic className="w-4 h-4 text-teal-600" />
                          Word: &ldquo;{selectedSound.anchor_word || selectedSound.example_words[0]}&rdquo;
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <div className="text-xs font-bold uppercase tracking-wider text-teal-700">
                          Mouth &amp; Airflow Guide
                        </div>
                        <p className="text-sm sm:text-base text-slate-800 mt-1.5 leading-relaxed">
                          {articulation.mouthCue}
                        </p>
                      </div>
                      <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Jolly Phonics Action
                        </div>
                        <p className="text-sm sm:text-base text-slate-800 mt-1.5 leading-relaxed">
                          {selectedSound.action_guide}
                        </p>
                      </div>
                      <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Letter Formation Tip
                        </div>
                        <p className="text-sm sm:text-base text-slate-800 mt-1.5 leading-relaxed">
                          {selectedSound.formation_tip}
                        </p>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                        Tap Example Words to Hear Them Spoken Clearly
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {selectedSound.example_words.map((exWord) => (
                          <button
                            key={exWord}
                            type="button"
                            onClick={() => speakWholePhonicsWord(exWord, phonicsRate)}
                            className="px-5 py-3 min-h-[52px] rounded-xl bg-white border-2 border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 text-xl sm:text-2xl font-extrabold text-slate-900 inline-flex items-center gap-2.5 transition-colors"
                          >
                            <Volume2 className="w-5 h-5 text-teal-600 shrink-0" />
                            {exWord}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="text-xs sm:text-sm text-slate-600">
                      Next page fills with words containing <strong className="text-teal-800">/{activeDisplayGrapheme}/</strong> for sound-out &amp; blending.
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setWordFilterBySound(true);
                        setSentenceFilterBySound(true);
                        setSelectedWordIdx(0);
                        setPracticeStage('blending');
                      }}
                      className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      Next: Words with /{activeDisplayGrapheme}/
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 2: SOUND BUTTONS, PURE BLENDING & WORD BUILDER */}
              {practiceStage === 'blending' && (
                <div className="space-y-5">
                  {/* Active Practiced Sound Focus Header */}
                  <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            triggerSoundButton(
                              activePracticedSound.grapheme,
                              activePracticedSound.anchor_word || activePracticedSound.example_words[0]
                            )
                          }
                          className="w-12 h-12 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-2xl flex items-center justify-center shrink-0 transition"
                          title={`Hear pure /${activeDisplayGrapheme}/ sound`}
                        >
                          {activeDisplayGrapheme}
                        </button>
                        <div>
                          <div className="text-xs font-bold text-teal-800">
                            Practiced Sound in Focus · {activePracticedSound.phoneme_cue}
                          </div>
                          <h3 className="text-base font-extrabold text-slate-900">
                            {wordFilterBySound
                              ? `Words Featuring /${activeDisplayGrapheme}/ (${displayedBlendingWords.length} words)`
                              : `All Step ${currentStepData.step_number} Blending Words`}
                          </h3>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            triggerSoundButton(
                              activePracticedSound.grapheme,
                              activePracticedSound.anchor_word || activePracticedSound.example_words[0]
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-white hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-teal-700" />
                          Hear /{activeDisplayGrapheme}/
                        </button>
                        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg text-xs">
                          <button
                            type="button"
                            onClick={() => setWordFilterBySound(true)}
                            className={`px-2.5 py-1 rounded-md font-bold transition whitespace-nowrap shrink-0 ${
                              wordFilterBySound
                                ? 'bg-teal-600 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            /{activeDisplayGrapheme}/ Words
                          </button>
                          <button
                            type="button"
                            onClick={() => setWordFilterBySound(false)}
                            className={`px-2.5 py-1 rounded-md font-bold transition whitespace-nowrap shrink-0 ${
                              !wordFilterBySound
                                ? 'bg-slate-900 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            All Step Words
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Quick sound switcher so learner can jump between step sounds cleanly */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-teal-200/70">
                      <span className="text-[11px] font-bold text-teal-900 mr-1">Switch sound:</span>
                      {currentStepData.sounds.map((s, idx) => {
                        const label = s.grapheme.replace(/\s*\([^)]*\)$/, '');
                        const active = idx === selectedSoundIdx;
                        return (
                          <button
                            key={s.grapheme}
                            type="button"
                            onClick={() => {
                              setSelectedSoundIdx(idx);
                              setWordFilterBySound(true);
                              setSentenceFilterBySound(true);
                              handlePracticeSound(s.grapheme, s.anchor_word || s.example_words[0]);
                            }}
                            className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-teal-700 text-white'
                                : 'bg-white text-slate-700 border border-slate-200 hover:border-teal-400'
                            }`}
                          >
                            /{label}/
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                      Choose a Word to Sound Out &amp; Blend
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {displayedBlendingWords.map((bw, idx) => (
                        <button
                          key={bw.word}
                          type="button"
                          onClick={() => {
                            clearBlendTimers();
                            setSelectedWordIdx(idx);
                          }}
                          className={`p-4 rounded-xl border-2 text-left transition-all ${
                            idx === selectedWordIdx
                              ? 'bg-teal-600 text-white border-teal-700'
                              : 'bg-white hover:bg-slate-50 text-slate-900 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-2xl sm:text-3xl font-extrabold tracking-wide leading-tight">{bw.word}</span>
                            {wordBuilderWords.includes(bw.word) && (
                              <CheckCircle2 className={`w-4 h-4 shrink-0 ${idx === selectedWordIdx ? 'text-white' : 'text-emerald-600'}`} />
                            )}
                          </div>
                          <div className={`text-sm sm:text-base font-bold mt-1 ${idx === selectedWordIdx ? 'text-teal-100' : 'text-slate-600'}`}>
                            {bw.segments.map((seg, segI) => {
                              const isTargetSeg =
                                seg.toLowerCase() === activeDisplayGrapheme.toLowerCase() ||
                                (activeDisplayGrapheme === 'c' && seg.toLowerCase() === 'ce');
                              return (
                                <React.Fragment key={segI}>
                                  <span
                                    className={
                                      isTargetSeg
                                        ? idx === selectedWordIdx
                                          ? 'underline decoration-2 underline-offset-4 text-white'
                                          : 'text-teal-700 underline decoration-teal-500 decoration-2 underline-offset-4'
                                        : ''
                                    }
                                  >
                                    {seg}
                                  </span>
                                  {segI < bw.segments.length - 1 ? ' · ' : ''}
                                </React.Fragment>
                              );
                            })}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Phoneme Segment Board */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-7 text-center space-y-5">
                    <div className="text-sm font-semibold text-slate-700">
                      Tap each sound button to hear its <strong>pure phoneme sound</strong> (not its letter name), or press <strong>Sound Out &amp; Blend</strong>.
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-4">
                      {selectedWord.segments.map((seg, idx) => {
                        const isHighlighted = activeSegmentIndex === idx;
                        const isSplitDigraph = seg.includes('_');
                        const isDigraphOrCluster = !isSplitDigraph && seg.length > 1;
                        const posLabel =
                          selectedWord.segments.length >= 2
                            ? idx === 0
                              ? 'Beginning'
                              : idx === selectedWord.segments.length - 1
                              ? 'Ending'
                              : 'Middle'
                            : 'Sound';
                        return (
                          <button
                            key={`${selectedWord.word}-${idx}`}
                            type="button"
                            onClick={() => {
                              setActiveSegmentIndex(idx);
                              triggerSoundButton(seg, undefined, selectedWord.word);
                            }}
                            className={`min-w-[88px] sm:min-w-[108px] px-5 py-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${
                              isHighlighted
                                ? 'bg-teal-600 text-white border-teal-700 scale-105 shadow-md'
                                : 'bg-white text-slate-900 border-slate-300 hover:border-teal-400'
                            }`}
                          >
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider ${
                                isHighlighted ? 'text-teal-100' : 'text-slate-400'
                              }`}
                            >
                              {posLabel}
                            </span>
                            <span className="text-5xl sm:text-6xl font-extrabold tracking-wide leading-none">{seg}</span>
                            {isSplitDigraph ? (
                              <span
                                className={`text-xs font-bold px-2.5 py-0.5 rounded ${
                                  isHighlighted ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-800'
                                }`}
                              >
                                Magic-e
                              </span>
                            ) : isDigraphOrCluster ? (
                              <span
                                className={`h-2 w-12 rounded-full ${
                                  isHighlighted ? 'bg-white' : 'bg-teal-600'
                                }`}
                                title="Sound bar"
                              />
                            ) : (
                              <span
                                className={`w-3.5 h-3.5 rounded-full ${
                                  isHighlighted ? 'bg-white' : 'bg-teal-600'
                                }`}
                                title="Single sound button"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-sm sm:text-base text-slate-700 bg-white border border-slate-200 rounded-xl px-5 py-3 inline-block">
                      Meaning: <strong className="text-slate-900">{selectedWord.meaning_cue}</strong>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleSweepBlendWord(selectedWord)}
                        className="px-5 py-3 min-h-[48px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm sm:text-base font-bold inline-flex items-center gap-2"
                      >
                        <Play className="w-5 h-5" />
                        Sound Out &amp; Blend &ldquo;{selectedWord.word}&rdquo;
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerWordSpeech(selectedWord.word)}
                        className="px-5 py-3 min-h-[48px] rounded-xl bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 text-sm sm:text-base font-extrabold inline-flex items-center gap-2"
                      >
                        <Volume2 className="w-5 h-5 text-teal-600" />
                        Say Whole Word
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSweepBlendWord(selectedWord)}
                        className="px-4 py-3 min-h-[48px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-sm font-bold inline-flex items-center gap-1.5"
                        title="Replay sound-out and full word"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Replay Blend
                      </button>
                    </div>
                  </div>

                  {/* Phoneme Tap-to-Build Challenge (Spelling by Sound) */}
                  <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Puzzle className="w-5 h-5 text-indigo-700" />
                        <div>
                          <div className="text-sm sm:text-base font-extrabold text-indigo-950">
                            Sound-to-Spelling Builder: Build &ldquo;{selectedWord.word}&rdquo;
                          </div>
                          <div className="text-xs sm:text-sm text-indigo-800">
                            Tap the pure phoneme tiles below in the right order to encode the word.
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBuilderPickedIndices([]);
                          setBuilderStatus('idle');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-800 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Clear
                      </button>
                    </div>

                    {/* Target Slots */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      {selectedWord.segments.map((_, slotIdx) => {
                        const pickedTileIdx = builderPickedIndices[slotIdx];
                        const tileObj = pickedTileIdx !== undefined ? wordBuilderTileBank[pickedTileIdx] : null;
                        return (
                          <div
                            key={slotIdx}
                            className={`min-w-[72px] sm:min-w-[84px] h-16 px-4 rounded-xl border-2 flex items-center justify-center text-2xl sm:text-3xl font-extrabold ${
                              builderStatus === 'correct'
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                                : builderStatus === 'retry'
                                ? 'bg-rose-50 border-rose-400 text-rose-900'
                                : tileObj
                                ? 'bg-white border-indigo-500 text-indigo-950'
                                : 'bg-white/70 border-dashed border-indigo-300 text-slate-400'
                            }`}
                          >
                            {tileObj ? tileObj.tile : `${slotIdx + 1}`}
                          </div>
                        );
                      })}
                      {builderStatus === 'correct' && (
                        <span className="text-sm font-bold text-emerald-700 inline-flex items-center gap-1.5 ml-2">
                          <CheckCircle2 className="w-5 h-5" />
                          Great encoding!
                        </span>
                      )}
                      {builderStatus === 'retry' && (
                        <span className="text-sm font-bold text-rose-700 ml-2">
                          Try listening to the sounds again and reorder.
                        </span>
                      )}
                    </div>

                    {/* Shuffled Phoneme Tile Bank */}
                    <div className="flex flex-wrap gap-2.5">
                      {wordBuilderTileBank.map((item, idx) => {
                        const used = builderPickedIndices.includes(idx);
                        return (
                          <button
                            key={item.key}
                            type="button"
                            disabled={used}
                            onClick={() => handlePickBuilderTile(idx)}
                            className={`min-w-[64px] px-5 py-3 rounded-xl border-2 text-2xl sm:text-3xl font-extrabold transition ${
                              used
                                ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                                : 'bg-white border-indigo-300 hover:border-indigo-600 text-slate-900 shadow-2xs'
                            }`}
                          >
                            {item.tile}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setPracticeStage('sounds')}
                      className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Back to Sounds
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSentenceFilterBySound(true);
                        setPracticeStage('reading');
                      }}
                      className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      Next: Short Sentences with /{activeDisplayGrapheme}/
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 3: TRICKY WORDS & DECODABLE SHORT SENTENCES */}
              {practiceStage === 'reading' && (
                <div className="space-y-5">
                  {/* Practiced Sound & Carry-Forward Words Header */}
                  <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            triggerSoundButton(
                              activePracticedSound.grapheme,
                              activePracticedSound.anchor_word || activePracticedSound.example_words[0]
                            )
                          }
                          className="w-12 h-12 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-2xl flex items-center justify-center shrink-0 transition"
                          title={`Hear pure /${activeDisplayGrapheme}/ sound`}
                        >
                          {activeDisplayGrapheme}
                        </button>
                        <div>
                          <div className="text-xs font-bold text-teal-800">
                            Reading Sound in Focus · {activePracticedSound.phoneme_cue}
                          </div>
                          <h3 className="text-base font-extrabold text-slate-900">
                            {sentenceFilterBySound
                              ? `Short Sentences Practicing /${activeDisplayGrapheme}/`
                              : `All Step ${currentStepData.step_number} Reading Sentences`}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg text-xs">
                        <button
                          type="button"
                          onClick={() => setSentenceFilterBySound(true)}
                          className={`px-2.5 py-1 rounded-md font-bold transition whitespace-nowrap shrink-0 ${
                            sentenceFilterBySound
                              ? 'bg-teal-600 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          /{activeDisplayGrapheme}/ Sentences
                        </button>
                        <button
                          type="button"
                          onClick={() => setSentenceFilterBySound(false)}
                          className={`px-2.5 py-1 rounded-md font-bold transition whitespace-nowrap shrink-0 ${
                            !sentenceFilterBySound
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          All Step Sentences
                        </button>
                      </div>
                    </div>

                    {/* Practiced words carried forward into reading */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-teal-200/70">
                      <span className="text-[11px] font-bold text-teal-900 mr-1">
                        /{activeDisplayGrapheme}/ words to spot:
                      </span>
                      {soundSpecificWords.slice(0, 6).map((bw) => (
                        <button
                          key={bw.word}
                          type="button"
                          onClick={() => triggerWordSpeech(bw.word)}
                          className="px-2.5 py-1 rounded-md bg-white hover:bg-teal-100 border border-teal-200 text-xs font-bold text-slate-900 inline-flex items-center gap-1"
                        >
                          <Volume2 className="w-3 h-3 text-teal-700" />
                          {bw.word}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-teal-200/50">
                      <span className="text-[11px] font-bold text-teal-900 mr-1">Switch sound:</span>
                      {currentStepData.sounds.map((s, idx) => {
                        const label = s.grapheme.replace(/\s*\([^)]*\)$/, '');
                        const active = idx === selectedSoundIdx;
                        return (
                          <button
                            key={s.grapheme}
                            type="button"
                            onClick={() => {
                              setSelectedSoundIdx(idx);
                              setWordFilterBySound(true);
                              setSentenceFilterBySound(true);
                              handlePracticeSound(s.grapheme, s.anchor_word || s.example_words[0]);
                            }}
                            className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-teal-700 text-white'
                                : 'bg-white text-slate-700 border border-slate-200 hover:border-teal-400'
                            }`}
                          >
                            /{label}/
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600">
                        Short Decodable Sentences (Highlighted words use /{activeDisplayGrapheme}/ · Tap any word or Read Aloud)
                      </div>
                    </div>
                    {displayedSentences.map((sentence, idx) => {
                      const isSentenceSpeaking =
                        playbackState.isPlaying && playbackState.activeKey === sentence.toLowerCase();
                      return (
                        <div
                          key={`${activePracticedSound.grapheme}-${idx}`}
                          className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition ${
                            isSentenceSpeaking
                              ? 'border-teal-500 bg-teal-50/40'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-sm font-extrabold text-slate-700 flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                              {idx + 1}
                            </span>
                            <div className="flex flex-wrap gap-x-2 gap-y-1.5">
                              {sentence.split(/\s+/).map((tok, wIdx) => {
                                const matchesFocusSound = doesWordFeaturePracticedSound(
                                  tok,
                                  activePracticedSound,
                                  soundSpecificWords
                                );
                                return (
                                  <button
                                    key={wIdx}
                                    type="button"
                                    onClick={() => triggerWordSpeech(tok.replace(/[^a-zA-Z'-]/g, '') || tok)}
                                    className={`text-xl sm:text-2xl font-extrabold px-2 py-0.5 rounded-lg transition-colors leading-snug ${
                                      matchesFocusSound
                                        ? 'bg-teal-50 text-teal-900 underline decoration-teal-500 decoration-2 underline-offset-4 hover:bg-teal-100'
                                        : 'text-slate-900 hover:text-teal-700 hover:bg-teal-50'
                                    }`}
                                    title={
                                      matchesFocusSound
                                        ? `Uses practiced /${activeDisplayGrapheme}/ sound — tap to hear`
                                        : 'Tap word to hear it'
                                    }
                                  >
                                    {tok}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => triggerWordSpeech(sentence)}
                              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-sm font-bold inline-flex items-center gap-2"
                            >
                              <Volume2 className="w-4 h-4" />
                              {isSentenceSpeaking ? 'Speaking...' : 'Read Aloud'}
                            </button>
                            <button
                              type="button"
                              onClick={() => triggerWordSpeech(sentence)}
                              className="px-3 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-sm font-bold inline-flex items-center gap-1"
                              title="Replay sentence"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                    <div className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-800">
                      Tricky Sight Words for Step {currentStepData.step_number}
                    </div>
                    <p className="text-sm text-amber-900 mt-1">
                      These words have tricky parts you remember by sight inside the sentences above. Tap each card to listen.
                    </p>
                    <div className="flex flex-wrap gap-3 mt-3.5">
                      {currentStepData.tricky_words.map((tw) => (
                        <button
                          key={tw}
                          type="button"
                          onClick={() => speakWholePhonicsWord(tw, phonicsRate)}
                          className="px-5 py-3 min-h-[52px] rounded-xl bg-white border-2 border-amber-300 hover:border-amber-500 text-2xl sm:text-3xl font-extrabold text-slate-900 inline-flex items-center gap-2.5"
                        >
                          <Volume2 className="w-5 h-5 text-amber-700 shrink-0" />
                          {tw}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setPracticeStage('blending')}
                      className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Back to Words ({activeDisplayGrapheme})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPracticeStage('check')}
                      className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      Take Step {currentStepData.step_number} Check
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 4: QUICK CHECK */}
              {practiceStage === 'check' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Step {currentStepData.step_number} Quick Check
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Answer at least 2 of 3 questions correctly to complete Step {currentStepData.step_number}.
                      </p>
                    </div>
                    {checkSubmitted && (
                      <div
                        className={`px-3 py-1.5 rounded-lg border text-xs font-bold tabular-nums inline-flex items-center gap-1.5 ${
                          passedQuickCheck
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                      >
                        {passedQuickCheck ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <RotateCcw className="w-4 h-4" />
                        )}
                        Score: {checkCorrectCount}/3
                      </div>
                    )}
                  </div>

                  <div className="space-y-3.5">
                    {currentStepData.quick_checks.map((q, qIdx) => {
                      const picked = checkAnswers[q.question_id];
                      return (
                        <div
                          key={q.question_id}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="text-base sm:text-lg font-bold text-slate-900">
                              <span className="tabular-nums mr-1.5">{qIdx + 1}.</span>
                              {q.prompt}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {q.speak_phoneme && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    playPurePhonemeSound(q.speak_phoneme!, {
                                      rate: phonicsRate,
                                      includeWordCue: false,
                                    })
                                  }
                                  className="px-3.5 py-2 min-h-[42px] rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                                >
                                  <Volume2 className="w-4 h-4" />
                                  Sound Cue
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => speakWholePhonicsWord(q.speak_word, phonicsRate)}
                                className="px-3.5 py-2 min-h-[42px] rounded-lg bg-white border border-slate-200 hover:border-teal-400 text-xs sm:text-sm font-bold text-slate-800 inline-flex items-center gap-1.5"
                              >
                                <Volume2 className="w-4 h-4 text-teal-600" />
                                Word Cue
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {q.options.map((opt) => {
                              const isSelected = picked === opt;
                              const isRight = opt === q.correct_option;
                              let btnClass =
                                'bg-white border-slate-200 text-slate-900 hover:border-teal-400';
                              if (checkSubmitted) {
                                if (isRight) {
                                  btnClass = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                                } else if (isSelected && !isRight) {
                                  btnClass = 'bg-rose-50 border-rose-400 text-rose-900';
                                }
                              } else if (isSelected) {
                                btnClass = 'bg-teal-600 border-teal-700 text-white';
                              }

                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => {
                                    if (checkSubmitted) setCheckSubmitted(false);
                                    setCheckAnswers((prev) => ({
                                      ...prev,
                                      [q.question_id]: opt,
                                    }));
                                  }}
                                  className={`py-3.5 px-4 min-h-[56px] rounded-xl border-2 text-xl sm:text-2xl font-extrabold transition-all ${btnClass}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setPracticeStage('reading')}
                      className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Review Reading
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {!passedQuickCheck ? (
                        <button
                          type="button"
                          disabled={!allQuickChecksAnswered}
                          onClick={handleSubmitQuickCheck}
                          className="px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          Check Answers
                        </button>
                      ) : (
                        <>
                          {currentStepData.step_number === currentMasteryStage.step_range[1] &&
                            currentStageUnlocked && (
                              <button
                                type="button"
                                onClick={() => setPracticeStage('mastery')}
                                className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                              >
                                <Award className="w-4 h-4" />
                                Open Mastery Stage {currentStepData.mastery_stage} Passage
                              </button>
                            )}
                          {currentStepData.step_number < maxAllowedStep && (
                            <button
                              type="button"
                              onClick={handleAdvanceNextStep}
                              className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                            >
                              <Sparkles className="w-4 h-4" />
                              Complete Step {currentStepData.step_number} &amp; Continue to Step {currentStepData.step_number + 1}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STAGE 5: MASTERY READING STAGES (FLUENCY PASSAGE + COMPREHENSION) */}
              {practiceStage === 'mastery' && (
                <div className="space-y-5">
                  {/* Stage Header + Focus Skills */}
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                          Mastery Reading Stage {currentMasteryStage.stage_number} of 4 · Steps {currentMasteryStage.step_range[0]}–{currentMasteryStage.step_range[1]}
                        </div>
                        <h3 className="text-base font-bold text-slate-900">
                          {currentMasteryStage.badge_title}
                        </h3>
                      </div>
                      {masteredStages.includes(currentMasteryStage.stage_number) && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold inline-flex items-center gap-1">
                          <Award className="w-3.5 h-3.5" />
                          Stage Badge Earned
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {currentMasteryStage.focus_skills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-md bg-white border border-indigo-200 text-[11px] font-semibold text-indigo-900"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Key Vocabulary Warm-Up */}
                  <div>
                    <div className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                      Key Story Vocabulary (Tap to Hear Before Reading)
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {currentMasteryStage.key_vocabulary.map((word) => (
                        <button
                          key={word}
                          type="button"
                          onClick={() => speakWholePhonicsWord(word, phonicsRate)}
                          className="px-4 py-2.5 min-h-[48px] rounded-xl bg-white border-2 border-slate-200 hover:border-indigo-400 text-lg sm:text-xl font-extrabold text-slate-900 inline-flex items-center gap-2"
                        >
                          <Volume2 className="w-4 h-4 text-indigo-600 shrink-0" />
                          {word}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Leveled Reading Passage + Fluency Pace Timer */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Leveled Mastery Story ({totalPassageWords} words · Target {currentMasteryStage.target_wpm} WPM)
                        </div>
                        <h4 className="text-lg sm:text-xl font-extrabold text-slate-900">
                          {currentMasteryStage.passage_title}
                        </h4>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            triggerWordSpeech(currentMasteryStage.passage_paragraphs.join(' '))
                          }
                          className="px-4 py-2 min-h-[44px] rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                        >
                          <Volume2 className="w-4 h-4" />
                          Listen to Story
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            triggerWordSpeech(currentMasteryStage.passage_paragraphs.join(' '))
                          }
                          className="px-3.5 py-2 min-h-[44px] rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-4 h-4" />
                          Replay
                        </button>

                        {!fluencyTimerRunning ? (
                          <button
                            type="button"
                            onClick={() => {
                              setFluencyElapsedSec(0);
                              setFluencyRecordedWpm(null);
                              setFluencyTimerRunning(true);
                            }}
                            className="px-4 py-2 min-h-[44px] rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
                          >
                            <Timer className="w-4 h-4" />
                            Start Read-Aloud Timer
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleFinishFluencyTimer}
                            className="px-4 py-2 min-h-[44px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 tabular-nums"
                          >
                            <Check className="w-4 h-4" />
                            Finish ({fluencyElapsedSec}s)
                          </button>
                        )}
                      </div>
                    </div>

                    {fluencyRecordedWpm !== null && (
                      <div className="p-3 rounded-lg bg-white border border-emerald-200 text-xs font-semibold text-emerald-900 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                        <span>
                          Reading Pace: <strong>{fluencyRecordedWpm} words per minute</strong> (Target: {currentMasteryStage.target_wpm} WPM)
                        </span>
                        <span className="text-emerald-700 font-bold">
                          {fluencyRecordedWpm >= currentMasteryStage.target_wpm
                            ? 'Target Fluency Achieved!'
                            : 'Keep practicing aloud to boost reading smoothness!'}
                        </span>
                      </div>
                    )}

                    <div className="space-y-4 bg-white rounded-xl border border-slate-200 p-5">
                      {currentMasteryStage.passage_paragraphs.map((para, pIdx) => (
                        <p key={pIdx} className="text-xl sm:text-2xl leading-loose text-slate-900 font-semibold">
                          {para.split(/\s+/).map((tok, wIdx) => (
                            <React.Fragment key={wIdx}>
                              <button
                                type="button"
                                onClick={() =>
                                  speakWholePhonicsWord(tok.replace(/[^a-zA-Z'-]/g, '') || tok, phonicsRate)
                                }
                                className="hover:bg-teal-50 hover:text-teal-800 rounded-md px-1 py-0.5 transition-colors inline"
                                title="Tap word to hear it"
                              >
                                {tok}
                              </button>{' '}
                            </React.Fragment>
                          ))}
                        </p>
                      ))}
                    </div>
                  </div>

                  {/* Comprehension & Mastery Stage Verification */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          Stage {currentMasteryStage.stage_number} Comprehension Mastery Check
                        </h4>
                        <p className="text-xs text-slate-600">
                          Score at least 2 of 3 to earn the {currentMasteryStage.badge_title} Mastery Badge.
                        </p>
                      </div>
                      {masterySubmitted && (
                        <div
                          className={`px-3 py-1 rounded-lg border text-xs font-bold tabular-nums ${
                            passedMasteryStage
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                        >
                          Score: {masteryCorrectCount}/3
                        </div>
                      )}
                    </div>

                    {currentMasteryStage.comprehension_questions.map((q, qIdx) => {
                      const picked = masteryAnswers[q.question_id];
                      return (
                        <div
                          key={q.question_id}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5"
                        >
                          <div className="text-sm sm:text-base font-bold text-slate-900">
                            {qIdx + 1}. {q.prompt}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {q.options.map((opt) => {
                              const isSelected = picked === opt;
                              const isRight = opt === q.correct_option;
                              let cls = 'bg-white border-slate-200 text-slate-800 hover:border-indigo-400';
                              if (masterySubmitted) {
                                if (isRight) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                                else if (isSelected && !isRight) cls = 'bg-rose-50 border-rose-400 text-rose-900';
                              } else if (isSelected) {
                                cls = 'bg-indigo-600 border-indigo-700 text-white';
                              }
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => {
                                    if (masterySubmitted) setMasterySubmitted(false);
                                    setMasteryAnswers((prev) => ({
                                      ...prev,
                                      [q.question_id]: opt,
                                    }));
                                  }}
                                  className={`py-3 px-4 min-h-[48px] rounded-xl border-2 text-sm sm:text-base font-bold transition ${cls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPracticeStage('sounds')}
                        className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        Back to Step {currentStepData.step_number} Sounds
                      </button>

                      {!passedMasteryStage ? (
                        <button
                          type="button"
                          disabled={!allMasteryAnswered}
                          onClick={handleSubmitMasteryStage}
                          className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Award className="w-4 h-4" />
                          Submit Mastery Stage {currentMasteryStage.stage_number} Check
                        </button>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5">
                            <Trophy className="w-4 h-4 text-emerald-700" />
                            Mastered Stage {currentMasteryStage.stage_number}: {currentMasteryStage.badge_title}!
                          </div>
                          {currentMasteryStage.step_range[1] < maxAllowedStep &&
                            isStepAccessible(currentMasteryStage.step_range[1] + 1) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveStepNum(currentMasteryStage.step_range[1] + 1);
                                  setPracticeStage('sounds');
                                }}
                                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                              >
                                <ChevronRight className="w-4 h-4" />
                                Continue to Step {currentMasteryStage.step_range[1] + 1}
                              </button>
                            )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STAGE 6: A-Z ALPHABET, PHONICS CATEGORIES, POSITIONAL CVC & RHYME LAB */}
              {practiceStage === 'lab' && (() => {
                const activeBank =
                  PHONICS_CATEGORY_BANKS.find((b) => b.id === selectedCategoryBankId) ||
                  PHONICS_CATEGORY_BANKS[0];
                const activeCvc =
                  POSITIONAL_CVC_DRILLS[selectedCvcIndex] || POSITIONAL_CVC_DRILLS[0];
                const activeRhyme =
                  RHYMING_WORD_FAMILIES[selectedRhymeIndex] || RHYMING_WORD_FAMILIES[0];

                return (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                      <div>
                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                          A–Z &amp; Complete British English Phonics Lab
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Practice pure phonetic sounds across A–Z, vowel &amp; consonant categories, CVC beginning/middle/ending sounds, and rhyming word families.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5 bg-slate-100 border border-slate-200 rounded-lg p-1 text-xs">
                        {(
                          [
                            { id: 'alphabet', label: 'A–Z Pure Sounds' },
                            { id: 'categories', label: 'Vowels, Blends & Digraphs' },
                            { id: 'cvc', label: 'CVC & Sound Positions' },
                            { id: 'rhyme', label: 'Rhyming Families' },
                          ] as const
                        ).map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setLabSection(sub.id)}
                            className={`px-3 py-1.5 rounded-md font-bold transition ${
                              labSection === sub.id
                                ? 'bg-teal-600 text-white'
                                : 'text-slate-700 hover:text-slate-900'
                            }`}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {labSection === 'alphabet' && (
                      <div className="space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Alphabet A–Z — Tap Any Letter to Hear Its Pure Phoneme Sound (Or Tap the Example Word)
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                          {PHONICS_ALPHABET_AZ.map((entry) => {
                            const active =
                              playbackState.isPlaying &&
                              playbackState.activeKey === entry.grapheme.toLowerCase();
                            return (
                              <div
                                key={entry.letter}
                                className={`p-3.5 rounded-2xl border-2 transition-all flex flex-col justify-between gap-2.5 ${
                                  active
                                    ? 'bg-teal-50 border-teal-500 shadow-sm'
                                    : 'bg-white border-slate-200 hover:border-teal-300'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="text-2xl font-extrabold text-slate-900 leading-none">
                                      {entry.letter}
                                    </div>
                                    <div className="text-xs font-mono text-teal-700 font-bold mt-1">
                                      {entry.ipa} · {entry.kind === 'short_vowel' ? 'Short Vowel' : 'Consonant'}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => triggerSoundButton(entry.grapheme, entry.exampleWord)}
                                    className="w-10 h-10 rounded-xl bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center shrink-0"
                                    title={`Hear pure ${entry.letter} sound`}
                                  >
                                    <Volume2 className="w-4 h-4" />
                                  </button>
                                </div>
                                <div className="text-[11px] text-slate-600 leading-snug">{entry.teacherNote}</div>
                                <button
                                  type="button"
                                  onClick={() => triggerWordSpeech(entry.exampleWord)}
                                  className="w-full py-1.5 px-2.5 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200 text-xs font-bold text-slate-800 inline-flex items-center justify-between"
                                >
                                  <span>Word: {entry.exampleWord}</span>
                                  <Play className="w-3 h-3 text-teal-700" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {labSection === 'categories' && (
                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          {PHONICS_CATEGORY_BANKS.map((bank) => (
                            <button
                              key={bank.id}
                              type="button"
                              onClick={() => setSelectedCategoryBankId(bank.id)}
                              className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition ${
                                selectedCategoryBankId === bank.id
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {bank.title}
                            </button>
                          ))}
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                          <div>
                            <h4 className="text-sm font-extrabold text-slate-900">{activeBank.title}</h4>
                            <p className="text-xs text-slate-600 mt-0.5">{activeBank.subtitle}</p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {activeBank.items.map((item) => (
                              <div
                                key={`${activeBank.id}-${item.label}`}
                                className="p-3.5 rounded-xl bg-white border border-slate-200 flex flex-col justify-between gap-2.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xl font-extrabold text-teal-700">
                                        {item.label}
                                      </span>
                                      <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                                        {item.ipa}
                                      </span>
                                    </div>
                                    <div className="text-xs text-slate-600 mt-1">{item.hint}</div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => triggerSoundButton(item.grapheme, item.exampleWords[0])}
                                    className="px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                                  >
                                    <Volume2 className="w-3.5 h-3.5" />
                                    Sound
                                  </button>
                                </div>

                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {item.exampleWords.map((w) => (
                                    <button
                                      key={w}
                                      type="button"
                                      onClick={() => triggerWordSpeech(w)}
                                      className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-400 text-xs font-bold text-slate-800 inline-flex items-center gap-1"
                                    >
                                      <Volume2 className="w-3 h-3 text-teal-600" />
                                      {w}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {labSection === 'cvc' && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                          {POSITIONAL_CVC_DRILLS.map((drill, idx) => (
                            <button
                              key={drill.word}
                              type="button"
                              onClick={() => setSelectedCvcIndex(idx)}
                              className={`p-3 rounded-xl border-2 text-center transition ${
                                idx === selectedCvcIndex
                                  ? 'bg-teal-600 text-white border-teal-700'
                                  : 'bg-white text-slate-900 border-slate-200 hover:border-teal-400'
                              }`}
                            >
                              <div className="text-xl font-extrabold">{drill.word}</div>
                              <div className={`text-xs font-mono mt-0.5 ${idx === selectedCvcIndex ? 'text-teal-100' : 'text-slate-500'}`}>
                                {drill.segments.join(' · ')}
                              </div>
                            </button>
                          ))}
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                                Beginning · Middle · Ending Sound Positions &amp; Segmentation
                              </div>
                              <h4 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                                {activeCvc.word}{' '}
                                <span className="text-sm font-normal text-slate-600">— {activeCvc.meaning}</span>
                              </h4>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700">
                              Syllable: {activeCvc.syllables.join(' · ')} ({activeCvc.syllables.length} beat)
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            {(
                              [
                                { role: 'Beginning Sound', grapheme: activeCvc.beginning },
                                { role: 'Middle Vowel', grapheme: activeCvc.middle },
                                { role: 'Ending Sound', grapheme: activeCvc.ending },
                              ] as const
                            ).map((pos) => (
                              <button
                                key={pos.role}
                                type="button"
                                onClick={() => triggerSoundButton(pos.grapheme, undefined, activeCvc.word)}
                                className="p-4 rounded-2xl bg-white border-2 border-slate-200 hover:border-teal-500 flex flex-col items-center gap-1.5 transition"
                              >
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                  {pos.role}
                                </span>
                                <span className="text-4xl font-extrabold text-teal-700">{pos.grapheme}</span>
                                <span className="text-xs font-semibold text-teal-700 inline-flex items-center gap-1">
                                  <Volume2 className="w-3.5 h-3.5" />
                                  Listen
                                </span>
                              </button>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                void handleSweepBlendWord({
                                  word: activeCvc.word,
                                  segments: activeCvc.segments,
                                })
                              }
                              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold inline-flex items-center gap-2"
                            >
                              <Play className="w-4 h-4" />
                              Segment &amp; Blend &ldquo;{activeCvc.word}&rdquo;
                            </button>
                            <button
                              type="button"
                              onClick={() => triggerWordSpeech(activeCvc.word)}
                              className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 text-sm font-bold inline-flex items-center gap-2"
                            >
                              <Volume2 className="w-4 h-4 text-teal-600" />
                              Say &ldquo;{activeCvc.word}&rdquo;
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {labSection === 'rhyme' && (
                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          {RHYMING_WORD_FAMILIES.map((fam, idx) => (
                            <button
                              key={fam.rime}
                              type="button"
                              onClick={() => setSelectedRhymeIndex(idx)}
                              className={`px-3.5 py-2 rounded-lg border text-xs font-bold transition ${
                                idx === selectedRhymeIndex
                                  ? 'bg-indigo-600 text-white border-indigo-700'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {fam.title}
                            </button>
                          ))}
                        </div>

                        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h4 className="text-base font-extrabold text-slate-900">{activeRhyme.title}</h4>
                              <p className="text-xs text-slate-600">
                                Rhyming words end with the same sound pattern ({activeRhyme.rime}). Tap the starting sound, the ending rime, or the full word.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => triggerSoundButton(activeRhyme.vowelFocus)}
                              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              Hear Vowel Sound ({activeRhyme.vowelFocus})
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {activeRhyme.words.map((item) => (
                              <div
                                key={item.word}
                                className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-2xl font-extrabold text-slate-900">
                                    <span className="text-teal-700">{item.onset}</span>
                                    <span>{item.rimeChunk}</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => triggerWordSpeech(item.word)}
                                    className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1"
                                  >
                                    <Volume2 className="w-3.5 h-3.5" />
                                    Say
                                  </button>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => triggerSoundButton(item.onset, item.word, item.word)}
                                    className="flex-1 py-1 rounded bg-slate-100 hover:bg-teal-50 font-bold text-slate-700"
                                  >
                                    /{item.onset}/
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => triggerSoundButton(item.rimeChunk, item.word, item.word)}
                                    className="flex-1 py-1 rounded bg-indigo-50 hover:bg-indigo-100 font-bold text-indigo-800"
                                  >
                                    -{item.rimeChunk}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* STAGE 7: INTERACTIVE PHONICS READING GAMES */}
              {practiceStage === 'games' && (
                <PhonicsReadingGames
                  currentStep={currentStepData}
                  phonicsRate={phonicsRate}
                  maxUnlockedStep={maxAllowedStep}
                />
              )}
            </div>
          </div>

          {/* Secondary Progress & Checklist Deck (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Step {currentStepData.step_number} Pure Sounds Checklist
                </h4>
                <span className="text-xs font-bold text-teal-700 tabular-nums">
                  {currentStepData.sounds.filter((s) => masteredSounds.includes(s.grapheme)).length}/
                  {currentStepData.sounds.length} sounds
                </span>
              </div>

              <div className="space-y-1.5">
                {currentStepData.sounds.map((s) => {
                  const done = masteredSounds.includes(s.grapheme);
                  return (
                    <button
                      key={s.grapheme}
                      type="button"
                      onClick={() => {
                        setPracticeStage('sounds');
                        const idx = currentStepData.sounds.findIndex((item) => item.grapheme === s.grapheme);
                        if (idx >= 0) setSelectedSoundIdx(idx);
                        handlePracticeSound(s.grapheme, s.anchor_word || s.example_words[0]);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-between text-left"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-12 h-10 rounded-lg bg-slate-100 border border-slate-200 text-lg font-extrabold text-slate-900 flex items-center justify-center shrink-0">
                          {s.grapheme.replace(/\s*\([^)]*\)$/, '')}
                        </span>
                        <span className="text-sm font-bold text-slate-800">{s.phoneme_cue}</span>
                      </div>
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                12-Step Phonics &amp; Reading Roadmap
              </h4>
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {JOLLY_PHONICS_STEPS.map((step) => {
                  const accessible = isStepAccessible(step.step_number);
                  const done = completedSteps.includes(step.step_number);
                  const score = effectiveStepScores[step.step_number];
                  return (
                    <button
                      key={step.step_number}
                      type="button"
                      disabled={!accessible}
                      onClick={() => {
                        if (!accessible) return;
                        setActiveStepNum(step.step_number);
                        if (practiceStage === 'mastery') setPracticeStage('sounds');
                      }}
                      className={`w-full text-left p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 transition ${
                        step.step_number === activeStepNum
                          ? 'bg-teal-50 border-teal-300 text-teal-950'
                          : accessible
                          ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                          : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate tabular-nums">
                          Step {step.step_number} · Stage {step.mastery_stage}: {step.group_label}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {step.sounds.map((s) => s.grapheme.split(' ')[0]).join(', ')}
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-1.5 text-[11px] font-bold tabular-nums">
                        {typeof score === 'number' && (
                          <span className="text-slate-600">{score}/3</span>
                        )}
                        {done ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Done
                          </span>
                        ) : accessible ? (
                          <span className="inline-flex items-center gap-1 text-teal-700">
                            <Unlock className="w-3.5 h-3.5" />
                            Open
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Lock className="w-3.5 h-3.5" />
                            Locked
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (!isEducator) {
    return renderInteractiveStage();
  }

  // --- TEACHER / ADMIN VIEW ---
  if (educatorMode === 'preview') {
    return renderInteractiveStage();
  }

  return (
    <div className="space-y-5">
      {/* Header & Mode Switch */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Advanced Phonics &amp; 4-Stage Mastery Reading Plan
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Pure phoneme letter-sound synthesis, sound-button word building, and 12 progressive reading levels grouped into 4 Mastery Reading Stages.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setEducatorMode('manage')}
            className="px-3.5 py-2 rounded-lg text-xs font-bold bg-slate-900 text-white inline-flex items-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5" />
            Learner Unlocks
          </button>
          <button
            type="button"
            onClick={() => {
              setPreviewStudentId(null);
              setEducatorMode('preview');
            }}
            className="px-3.5 py-2 rounded-lg text-xs font-bold bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 inline-flex items-center gap-1.5"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview Phonics &amp; Stages
          </button>
        </div>
      </div>

      {feedbackBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          {feedbackBanner}
        </div>
      )}

      {/* Class Isolation Selector + KPI Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            Active Class (Partitioned by Section)
          </label>
          <select
            value={selectedClassId}
            onChange={(e) => {
              setSelectedClassId(Number(e.target.value));
              setSelectedLearnerIds([]);
            }}
            className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg bg-slate-50 text-slate-900"
          >
            {availableClasses.length === 0 ? (
              <option value={0}>No classes assigned</option>
            ) : (
              (['ECE', 'PRIMARY', 'SECONDARY'] as SectionDivision[]).map((div) => {
                const divClasses = availableClasses.filter((c) => dbStore.getClassDivision(c) === div);
                if (divClasses.length === 0) return null;
                return (
                  <optgroup key={div} label={`${div} Section`}>
                    {divClasses.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} ({c.section})
                      </option>
                    ))}
                  </optgroup>
                );
              })
            )}
          </select>
        </div>

        <div className="lg:col-span-7 grid grid-cols-3 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Class Learners
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {classAllStudents.length}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Unlocked Plans
            </div>
            <div className="text-2xl font-extrabold text-teal-700 mt-1 tabular-nums">
              {unlockedCount}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Mastery Stage 4
            </div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {masteredStage4Count}
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Bulk Action Controls */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search learner name or admission no..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50"
              />
            </div>

            <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unlocked', label: 'Unlocked' },
                  { id: 'locked', label: 'Locked' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                    statusFilter === f.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <span>Max Step Cap (In Order):</span>
              <select
                value={bulkStepCap}
                onChange={(e) => setBulkStepCap(Number(e.target.value))}
                className="px-2 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-slate-50 text-slate-900"
              >
                {JOLLY_PHONICS_STEPS.map((st) => (
                  <option key={st.step_number} value={st.step_number}>
                    Steps 1–{st.step_number} (Stage {st.mastery_stage})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              disabled={classAllStudents.length === 0}
              onClick={() =>
                handleBulkToggle(
                  true,
                  classAllStudents.map((s) => s.student_id),
                  bulkStepCap
                )
              }
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Unlock className="w-3.5 h-3.5" />
              Unlock Whole Class
            </button>

            <button
              type="button"
              disabled={selectedLearnerIds.length === 0}
              onClick={() => handleBulkToggle(true)}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Unlock className="w-3.5 h-3.5" />
              Unlock Selected ({selectedLearnerIds.length})
            </button>
            <button
              type="button"
              disabled={selectedLearnerIds.length === 0}
              onClick={() => handleBulkToggle(false)}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-700 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock Selected
            </button>
          </div>
        </div>

        {/* Learner List Table */}
        {classLearners.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
            <GraduationCap className="w-7 h-7 text-slate-300 mx-auto mb-2" />
            No learners match the current class or filter.
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={
                    classLearners.length > 0 &&
                    classLearners.every((s) => selectedLearnerIds.includes(s.student_id))
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedLearnerIds(classLearners.map((s) => s.student_id));
                    } else {
                      setSelectedLearnerIds([]);
                    }
                  }}
                  className="rounded border-slate-300"
                />
                <span>Select All Shown ({classLearners.length})</span>
              </label>
              <span>Unlock Level · Mastery Stages · Teacher Note</span>
            </div>

            {classLearners.map((learner) => {
              const plan = classPlans.get(Number(learner.student_id));
              const isUnlocked = Boolean(plan?.unlocked);
              const stepCap = plan?.unlocked_up_to_step ?? bulkStepCap;
              const completedCount = plan?.completed_steps?.length || 0;
              const soundsCount = plan?.mastered_sounds?.length || 0;
              const stagesCount = plan?.mastered_reading_stages?.length || 0;
              const currentNote = noteDrafts[learner.student_id] ?? plan?.teacher_note ?? '';
              const checked = selectedLearnerIds.includes(learner.student_id);

              return (
                <div
                  key={learner.student_id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedLearnerIds((prev) => [...prev, learner.student_id]);
                          } else {
                            setSelectedLearnerIds((prev) => prev.filter((id) => id !== learner.student_id));
                          }
                        }}
                        className="mt-1 sm:mt-0 rounded border-slate-300"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {learner.first_name} {learner.last_name}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {learner.admission_no}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold ${
                              isUnlocked
                                ? 'bg-teal-50 border-teal-200 text-teal-800'
                                : 'bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                          >
                            {isUnlocked ? (
                              <>
                                <Unlock className="w-3 h-3" />
                                Unlocked · Steps 1–{stepCap}
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3" />
                                Locked
                              </>
                            )}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-3 tabular-nums">
                          <span>Steps: {completedCount}/{TOTAL_JOLLY_PHONICS_STEPS}</span>
                          <span>Mastery Stages: {stagesCount}/4</span>
                          <span>Sounds: {soundsCount}/{TOTAL_JOLLY_PHONICS_SOUNDS}</span>
                          {plan?.last_practiced_at && (
                            <span>Last practiced: {plan.last_practiced_at}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={stepCap}
                        onChange={(e) => {
                          const newCap = Number(e.target.value);
                          dbStore.unlockJollyPhonicsForStudent({
                            studentId: learner.student_id,
                            classId: learner.class_id || selectedClassId,
                            unlocked: true,
                            unlockedUpToStep: newCap,
                            teacherId: currentTeacherId,
                            teacherName: currentUserName,
                          });
                          syncStaffChanges();
                          showToast(
                            `Unlocked Steps 1–${newCap} for ${learner.first_name} ${learner.last_name}.`
                          );
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-slate-50 text-slate-800"
                      >
                        {JOLLY_PHONICS_STEPS.map((st) => (
                          <option key={st.step_number} value={st.step_number}>
                            Unlock Steps 1–{st.step_number} (Stage {st.mastery_stage})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleToggleSingleUnlock(learner, !isUnlocked, stepCap)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                          isUnlocked
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
                            : 'bg-teal-600 hover:bg-teal-700 text-white'
                        }`}
                      >
                        {isUnlocked ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            Lock Plan
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            Unlock Plan
                          </>
                        )}
                      </button>

                      {isUnlocked && (
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewStudentId(learner.student_id);
                            setEducatorMode('preview');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Progress
                        </button>
                      )}

                      {plan && (completedCount > 0 || soundsCount > 0 || stagesCount > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            dbStore.resetJollyPhonicsProgress(learner.student_id);
                            syncStaffChanges();
                            showToast(`Reset reading progress for ${learner.first_name} ${learner.last_name}.`);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1"
                          title="Reset learner progress to Step 1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Coaching Note Bar */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100">
                    <input
                      type="text"
                      value={currentNote}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [learner.student_id]: e.target.value,
                        }))
                      }
                      placeholder="Optional coaching note for this learner/parent (e.g., Practice Stage 1 pure sounds and CVC blending)..."
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveTeacherNote(learner)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold shrink-0"
                    >
                      Save Note
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mastery Reading Stages Overview Footer */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
          <Trophy className="w-4 h-4 text-amber-600" />
          4 Mastery Reading Stages Overview
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MASTERY_READING_STAGES.map((stage) => (
            <div key={stage.stage_number} className="p-3.5 rounded-lg border border-indigo-200 bg-indigo-50/40">
              <div className="text-[11px] font-bold text-indigo-700 tabular-nums">
                Stage {stage.stage_number} · Steps {stage.step_range[0]}–{stage.step_range[1]}
              </div>
              <div className="text-xs font-bold text-slate-900 mt-0.5">{stage.badge_title}</div>
              <div className="text-[11px] text-slate-600 mt-1 line-clamp-2">{stage.summary}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 pt-2 border-t border-slate-100">
          <Layers className="w-4 h-4 text-teal-600" />
          12-Step Phonics Scope &amp; Sequence
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {JOLLY_PHONICS_STEPS.map((step) => (
            <div key={step.step_number} className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="text-[11px] font-bold text-teal-700 tabular-nums">
                Step {step.step_number} (Stage {step.mastery_stage}) · {step.group_label}
              </div>
              <div className="text-xs font-bold text-slate-900 mt-0.5">
                {step.sounds.map((s) => s.grapheme.split(' ')[0]).join(', ')}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 truncate">
                Tricky: {step.tricky_words.join(', ')}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
