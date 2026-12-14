import React, { useState } from 'react';
import {
  Sparkles,
  BookOpen,
  X,
  CheckCircle2,
  AlertCircle,
  Award,
  Check,
  Lock,
  Target,
  Lightbulb,
} from 'lucide-react';
import {
  generateZambianSyllabusNotes,
  ZAMBIAN_CURRICULUM_PRESETS,
  ZambianPresetTopic,
} from '../../services/aiSyllabusService';
import { SyllabusCatalogItem, SchoolClass } from '../../types';
import { dbStore } from '../../services/dbStore';
import { useAuth } from '../../context/AuthContext';

interface AiSyllabusNotesGeneratorModalProps {
  onClose: () => void;
  classes: SchoolClass[];
  defaultClassId?: number;
  defaultSubject?: string;
  onApplyAsFocusTopic: (item: SyllabusCatalogItem, targetClassId: number) => void;
  onSaveToCatalog: (item: SyllabusCatalogItem) => void;
  onOpenInEditor: (item: SyllabusCatalogItem, targetClassId: number) => void;
}

export const AiSyllabusNotesGeneratorModal: React.FC<AiSyllabusNotesGeneratorModalProps> = ({
  onClose,
  classes,
  defaultClassId,
  defaultSubject,
  onApplyAsFocusTopic,
  onSaveToCatalog,
  onOpenInEditor,
}) => {
  const { currentUser } = useAuth();
  const canUseAi = dbStore.canUseAiFeatures(currentUser);

  // Step: 'configure' | 'generating' | 'preview'
  const [step, setStep] = useState<'configure' | 'generating' | 'preview'>('configure');

  // Configuration fields
  const [selectedSubject, setSelectedSubject] = useState<string>(
    defaultSubject?.toUpperCase() || 'MATHEMATICS'
  );
  const [selectedGrade, setSelectedGrade] = useState<string>('Grade 10');
  const [topicTitle, setTopicTitle] = useState<string>('');
  const [unitName, setUnitName] = useState<string>('');
  const [syllabusCode, setSyllabusCode] = useState<string>('');
  const [additionalInstructions, setAdditionalInstructions] = useState<string>(
    'Include practical Zambian everyday examples, detailed step-by-step worked solutions, and advice for the ECZ Paper 1 & Paper 2 examinations.'
  );
  const [targetClassId, setTargetClassId] = useState<number>(defaultClassId || classes[0]?.class_id || 1);

  // Result state
  const [generatedResult, setGeneratedResult] = useState<SyllabusCatalogItem | null>(null);
  const [generationSource, setGenerationSource] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activePreviewTab, setActivePreviewTab] = useState<'overview' | 'sections' | 'formulas'>('overview');

  // Filter presets for the chosen subject
  const subjectPresets = ZAMBIAN_CURRICULUM_PRESETS.filter(
    (p) => p.subject.toUpperCase() === selectedSubject.toUpperCase()
  );

  const handleSelectPreset = (preset: ZambianPresetTopic) => {
    setTopicTitle(preset.topic_title);
    setUnitName(preset.unit_name);
    setSyllabusCode(preset.syllabus_code);
    if (preset.grade_levels[0]) {
      setSelectedGrade(preset.grade_levels[0]);
    }
  };

  const handleStartGeneration = async () => {
    if (!topicTitle.trim()) {
      setErrorMessage('Please enter or select a syllabus topic title.');
      return;
    }

    setErrorMessage(null);
    setStep('generating');

    try {
      const result = await generateZambianSyllabusNotes({
        subject: selectedSubject,
        grade_level: selectedGrade,
        topic_title: topicTitle,
        unit_name: unitName,
        syllabus_code: syllabusCode,
        additional_instructions: additionalInstructions,
      });

      setGeneratedResult(result.catalog_item);
      setGenerationSource(result.source);
      setStep('preview');
    } catch (err: any) {
      console.error('Generation failure:', err);
      setErrorMessage(err.message || 'Failed to generate syllabus notes. Please try again.');
      setStep('configure');
    }
  };

  const subjectsList = [
    'MATHEMATICS',
    'BIOLOGY',
    'PHYSICS',
    'CHEMISTRY',
    'INTEGRATED SCIENCE',
    'CIVIC EDUCATION',
    'COMPUTER STUDIES',
    'AGRICULTURAL SCIENCE',
    'GEOGRAPHY',
    'HISTORY',
    'ENGLISH LANGUAGE',
    'COMMERCE',
    'PRINCIPLES OF ACCOUNTS',
  ];

  const gradeList = [
    'Grade 8',
    'Grade 9',
    'Grade 10',
    'Grade 11',
    'Grade 12',
    'Form 1',
    'Form 2',
    'Form 3',
    'Form 4',
    'Form 5',
  ];

  if (!canUseAi) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto border border-amber-200">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-slate-900">AI Feature Restricted to Admin</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Only Administrators have access to AI syllabus generation by default. Ask an Admin to authorize AI access for your account in Access Control.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl cursor-pointer transition"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in">
        {/* Header Bar */}
        <div className="p-5 border-b border-slate-200 bg-slate-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300">
              <Sparkles className="w-5 h-5 text-purple-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  AI Zambian Syllabus Notes Generator
                </h3>
                <span className="px-2 py-0.5 bg-purple-500/30 text-purple-200 border border-purple-400/40 rounded-full font-mono text-[10px] font-bold">
                  ECZ / CDC
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Generate official syllabus-aligned study notes and worked examples using Gemini AI
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: CONFIGURE */}
          {step === 'configure' && (
            <div className="space-y-6 text-xs">
              {/* Zambian Curriculum Badge Notice */}
              <div className="p-4 bg-gradient-to-r from-purple-50 via-indigo-50 to-slate-50 border border-purple-200/80 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-purple-950 font-bold text-sm">
                  <BookOpen className="w-4 h-4 text-purple-700" />
                  <span>Examinations Council of Zambia (ECZ) Syllabus Standards</span>
                </div>
                <p className="text-slate-600 text-xs leading-relaxed">
                  Select your subject and grade level to pick from official curriculum units, or enter any custom topic.
                  Gemini AI will synthesize clear learning objectives, structured theory notes, step-by-step worked examples,
                  formulas, and terminology glossaries ready for your learners.
                </p>
              </div>

              {/* Main Inputs Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Subject Selector */}
                <div>
                  <label className="block font-bold text-slate-800 mb-1.5">Subject *</label>
                  <select
                    value={selectedSubject}
                    onChange={(e) => {
                      setSelectedSubject(e.target.value);
                      setTopicTitle('');
                      setUnitName('');
                      setSyllabusCode('');
                    }}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-xs bg-white text-slate-900 font-semibold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                  >
                    {subjectsList.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Grade Level Selector */}
                <div>
                  <label className="block font-bold text-slate-800 mb-1.5">Grade Level / Form *</label>
                  <select
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-xs bg-white text-slate-900 font-semibold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                  >
                    {gradeList.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Target Class Cohort */}
                <div>
                  <label className="block font-bold text-slate-800 mb-1.5">Assign Focus To Class *</label>
                  <select
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-xs bg-white text-slate-900 font-semibold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                  >
                    {classes.map((c) => (
                      <option key={c.class_id} value={c.class_id}>
                        {c.class_name} ({c.section})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Zambian Curriculum Presets for Chosen Subject */}
              {subjectPresets.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-purple-600" />
                      <span>Recommended Zambian ECZ Topics for {selectedSubject}:</span>
                    </span>
                    <span className="text-[11px] text-slate-400">Click any preset to auto-fill</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {subjectPresets.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={`text-left p-3 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
                          topicTitle === preset.topic_title
                            ? 'bg-purple-50/80 border-purple-500 ring-1 ring-purple-400 shadow-2xs'
                            : 'bg-white border-slate-200 hover:border-purple-300 hover:bg-purple-50/30'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-bold">
                              {preset.syllabus_code}
                            </span>
                            <span className="text-[10px] text-purple-700 font-semibold">
                              {preset.grade_levels.join(', ')}
                            </span>
                          </div>
                          <div className="font-bold text-slate-900 text-xs line-clamp-1">
                            {preset.topic_title}
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2">
                            {preset.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Custom Topic Title & Details */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Syllabus Topic Title *
                  </label>
                  <input
                    type="text"
                    value={topicTitle}
                    onChange={(e) => setTopicTitle(e.target.value)}
                    placeholder="e.g. The Mole Concept, Molar Mass & Stoichiometry, or Extraction of Copper in the Copperbelt"
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Curriculum Unit / Sub-Domain Name
                    </label>
                    <input
                      type="text"
                      value={unitName}
                      onChange={(e) => setUnitName(e.target.value)}
                      placeholder="e.g. Unit 3: Quantitative Chemistry"
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Syllabus Code Reference
                    </label>
                    <input
                      type="text"
                      value={syllabusCode}
                      onChange={(e) => setSyllabusCode(e.target.value)}
                      placeholder="e.g. ECZ-CHM-5070-G10"
                      className="w-full p-2.5 border border-slate-300 rounded-xl text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Teacher Focus Instructions &amp; Examination Notes
                  </label>
                  <textarea
                    rows={2}
                    value={additionalInstructions}
                    onChange={(e) => setAdditionalInstructions(e.target.value)}
                    placeholder="e.g. Focus on common errors on ECZ Paper 2, include local Zambian examples..."
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-xs leading-relaxed"
                  />
                </div>

              </div>
            </div>
          )}

          {/* STEP 2: GENERATING (LOADING ANIMATION) */}
          {step === 'generating' && (
            <div className="py-16 text-center space-y-4 max-w-md mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-purple-50 border border-purple-200 text-purple-600 flex items-center justify-center mx-auto animate-bounce shadow-sm">
                <Sparkles className="w-8 h-8 text-purple-600" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-bold text-slate-900">
                  Synthesizing Zambian Syllabus Notes...
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Connecting to the Examinations Council of Zambia (ECZ) curriculum guide and generating structured study notes,
                  worked examples, and formulas with Gemini AI.
                </p>
              </div>
              <div className="w-48 h-1.5 bg-slate-100 rounded-full mx-auto overflow-hidden">
                <div className="h-full bg-purple-600 rounded-full animate-pulse w-3/4"></div>
              </div>
            </div>
          )}

          {/* STEP 3: PREVIEW GENERATED NOTES */}
          {step === 'preview' && generatedResult && (
            <div className="space-y-5 text-xs">
              {/* Success Banner */}
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 text-emerald-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <span className="font-bold block">
                      Zambian Syllabus Notes Successfully Generated!
                    </span>
                    <span className="text-[11px] text-emerald-700">
                      Topic: <strong>{generatedResult.topic_title}</strong> · Code: <strong>{generatedResult.syllabus_code}</strong> · Source: {generationSource.includes('gemini') ? 'Gemini AI (gemini-4-hydrogen)' : 'ECZ Knowledge Base'}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => setStep('configure')}
                  className="px-3 py-1 bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Adjust &amp; Re-generate
                </button>
              </div>

              {/* Sub-Tabs for Preview */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
                <button
                  onClick={() => setActivePreviewTab('overview')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer whitespace-nowrap ${
                    activePreviewTab === 'overview'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Overview &amp; Objectives
                </button>
                <button
                  onClick={() => setActivePreviewTab('sections')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer whitespace-nowrap ${
                    activePreviewTab === 'sections'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Notes Chapters ({generatedResult.sample_notes?.sections?.length || 0})
                </button>
                <button
                  onClick={() => setActivePreviewTab('formulas')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer whitespace-nowrap ${
                    activePreviewTab === 'formulas'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Key Formulas &amp; Definitions
                </button>
              </div>

              {/* Tab 1: Overview & Objectives */}
              {activePreviewTab === 'overview' && (
                <div className="space-y-4 bg-slate-50 border border-slate-200 rounded-xl p-5">
                  <div>
                    <span className="text-[10px] font-mono text-purple-700 font-bold uppercase tracking-wider block mb-1">
                      {generatedResult.unit_name}
                    </span>
                    <h4 className="text-base font-bold text-slate-900">
                      {generatedResult.topic_title}
                    </h4>
                  </div>

                  <div className="space-y-2">
                    <span className="font-bold text-slate-700 block">Syllabus Overview:</span>
                    <p className="text-slate-700 leading-relaxed text-xs whitespace-pre-line bg-white p-3.5 rounded-lg border border-slate-200">
                      {generatedResult.sample_notes?.overview}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="space-y-2 bg-white p-3.5 rounded-lg border border-slate-200">
                      <span className="font-bold text-slate-800 flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Syllabus Learning Objectives</span>
                      </span>
                      <ul className="space-y-1.5">
                        {generatedResult.learning_objectives?.map((obj, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-slate-600 text-xs">
                            <span className="text-emerald-600 font-bold">•</span>
                            <span>{obj}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-2 bg-white p-3.5 rounded-lg border border-slate-200">
                      <span className="font-bold text-slate-800 flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Target Competencies (CDC Zambia)</span>
                      </span>
                      <ul className="space-y-1.5">
                        {generatedResult.key_competencies?.map((comp, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-slate-600 text-xs">
                            <span className="text-indigo-600 font-bold">•</span>
                            <span>{comp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {generatedResult.sample_notes?.study_tips && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 flex items-start gap-2.5">
                      <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">ECZ Examination Tips:</span>
                        <span className="text-xs text-amber-800 leading-relaxed">
                          {generatedResult.sample_notes.study_tips}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Sections */}
              {activePreviewTab === 'sections' && (
                <div className="space-y-4">
                  {generatedResult.sample_notes?.sections?.map((sec, idx) => (
                    <div key={idx} className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                      <h5 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-purple-600" />
                        <span>{sec.title}</span>
                      </h5>

                      <p className="text-slate-700 leading-relaxed text-xs whitespace-pre-line">
                        {sec.content}
                      </p>

                      {sec.key_points && sec.key_points.length > 0 && (
                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
                          <span className="font-bold text-slate-700 text-[11px] block uppercase">Key Points:</span>
                          <ul className="space-y-1">
                            {sec.key_points.map((kp, kIdx) => (
                              <li key={kIdx} className="flex items-start gap-1.5 text-slate-600 text-xs">
                                <Check className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                                <span>{kp}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {sec.examples && sec.examples.length > 0 && (
                        <div className="space-y-2 pt-2">
                          {sec.examples.map((ex, exIdx) => (
                            <div key={exIdx} className="p-3 bg-indigo-50/60 border border-indigo-200/80 rounded-lg space-y-1.5">
                              <span className="font-bold text-indigo-950 block">Worked Example: {ex.problem}</span>
                              <pre className="text-indigo-900 font-sans text-xs whitespace-pre-line leading-relaxed bg-white p-2.5 rounded border border-indigo-100">
                                {ex.solution}
                              </pre>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 3: Formulas & Definitions */}
              {activePreviewTab === 'formulas' && (
                <div className="space-y-4">
                  {generatedResult.sample_notes?.key_formulas && generatedResult.sample_notes.key_formulas.length > 0 && (
                    <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2">
                      <span className="font-bold text-slate-900 block text-xs uppercase tracking-wider">
                        Key Formulas &amp; Equations
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {generatedResult.sample_notes.key_formulas.map((f, i) => (
                          <div key={i} className="px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg font-mono text-xs font-semibold">
                            {f}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {generatedResult.sample_notes?.important_definitions && generatedResult.sample_notes.important_definitions.length > 0 && (
                    <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2">
                      <span className="font-bold text-slate-900 block text-xs uppercase tracking-wider">
                        Important Terms &amp; Definitions
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {generatedResult.sample_notes.important_definitions.map((def, i) => (
                          <div key={i} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                            <span className="font-bold text-slate-900 block">{def.term}</span>
                            <span className="text-slate-600 text-xs mt-0.5 block leading-relaxed">{def.definition}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 flex-wrap">
          <div className="text-xs text-slate-500">
            {step === 'configure' ? (
              <span>Subject: <strong className="text-slate-800">{selectedSubject}</strong> · Grade: <strong className="text-slate-800">{selectedGrade}</strong></span>
            ) : (
              <span>Ready to apply to your class and publish to learners</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer transition"
            >
              Cancel
            </button>

            {step === 'configure' && (
              <button
                type="button"
                onClick={handleStartGeneration}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition"
              >
                <Sparkles className="w-4 h-4" />
                <span>Generate ECZ Notes with AI</span>
              </button>
            )}

            {step === 'preview' && generatedResult && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onSaveToCatalog(generatedResult);
                    onClose();
                  }}
                  className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-semibold cursor-pointer transition"
                >
                  Save to Catalog
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenInEditor(generatedResult, targetClassId);
                    onClose();
                  }}
                  className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-semibold cursor-pointer transition"
                >
                  Fine-tune in Editor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplyAsFocusTopic(generatedResult, targetClassId);
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition"
                >
                  <Target className="w-4 h-4" />
                  <span>Assign &amp; Publish for Learners</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
