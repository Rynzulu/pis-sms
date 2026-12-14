import React, { useEffect, useState } from 'react';
import { BookOpen, FileText, Layers, Library, Target } from 'lucide-react';
import { SchoolClass, SectionDivision } from '../../types';
import { ModuleShell } from '../common/ModuleShell';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const SyllabusFocusModule = lazyWithRetry(
  () => import('../syllabus/SyllabusFocusModule').then((m) => ({ default: m.SyllabusFocusModule })),
  { moduleName: 'Syllabus Focus' }
);
const ZambiaCurriculumHubModule = lazyWithRetry(
  () => import('../zambia/ZambiaCurriculumHubModule').then((m) => ({ default: m.ZambiaCurriculumHubModule })),
  { moduleName: 'MoE Zambia Curricula' }
);
const SubjectCombinationsModule = lazyWithRetry(
  () => import('../subject/SubjectCombinationsModule').then((m) => ({ default: m.SubjectCombinationsModule })),
  { moduleName: 'Subject Pathways' }
);
const JollyPhonicsReadingModule = lazyWithRetry(
  () => import('../phonics/JollyPhonicsReadingModule').then((m) => ({ default: m.JollyPhonicsReadingModule })),
  { moduleName: 'Jolly Phonics' }
);
const LearningMaterialsModule = lazyWithRetry(
  () => import('../materials/LearningMaterialsModule').then((m) => ({ default: m.LearningMaterialsModule })),
  { moduleName: 'Learning Materials' }
);
const BibleReaderModule = lazyWithRetry(
  () => import('../bible/BibleReaderModule').then((m) => ({ default: m.BibleReaderModule })),
  { moduleName: 'Bible Reader' }
);

export type CurriculumSubTab = 'syllabus' | 'moe_zambia' | 'pathways' | 'phonics' | 'assignments' | 'bible';

interface CurriculumManagementHubModuleProps {
  initialSubTab?: CurriculumSubTab;
  classes: SchoolClass[];
  currentUserName: string;
  assignmentsTypeFilter?: 'all' | 'homework';
  materialsClassId?: number;
  materialsSectionDivision?: 'ALL' | SectionDivision;
}

export const CurriculumManagementHubModule: React.FC<CurriculumManagementHubModuleProps> = ({
  initialSubTab,
  classes,
  currentUserName,
  assignmentsTypeFilter = 'homework',
  materialsClassId = 0,
  materialsSectionDivision = 'ALL',
}) => {
  const [subTab, setSubTab] = useState<CurriculumSubTab>(initialSubTab || 'syllabus');

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  return (
    <ModuleShell
      eyebrow="Academics · Curriculum & Learning"
      title="Curriculum, Syllabus & Assignments"
      description="Manage syllabus focus topics, MoE Zambia CDC/ECZ curricula, subject pathways, Jolly Phonics literacy, Bible reading, and learning materials."
      icon={<Library className="w-5 h-5" />}
      accent="violet"
      activeTab={subTab}
      onTabChange={(id) => setSubTab(id as CurriculumSubTab)}
      tabs={[
        { id: 'syllabus', label: 'Syllabus Focus', icon: <Target className="w-3.5 h-3.5" /> },
        { id: 'moe_zambia', label: 'MoE Zambia Curricula', icon: <Library className="w-3.5 h-3.5" /> },
        { id: 'assignments', label: 'Assignments & Materials', icon: <FileText className="w-3.5 h-3.5" /> },
        { id: 'pathways', label: 'Subject Pathways', icon: <Layers className="w-3.5 h-3.5" /> },
        { id: 'phonics', label: 'Jolly Phonics', icon: <BookOpen className="w-3.5 h-3.5" /> },
        { id: 'bible', label: 'Bible (3 Versions)', icon: <BookOpen className="w-3.5 h-3.5" /> },
      ]}
    >
      <LazyModuleBoundary name="Curriculum Module">
        {subTab === 'syllabus' && <SyllabusFocusModule userRole="admin" />}
        {subTab === 'moe_zambia' && (
          <ZambiaCurriculumHubModule onOpenTopicInSyllabus={() => setSubTab('syllabus')} />
        )}
        {subTab === 'assignments' && (
          <LearningMaterialsModule
            forcedRole="admin"
            initialTypeFilter={assignmentsTypeFilter}
            classId={materialsClassId}
            sectionDivision={materialsSectionDivision}
          />
        )}
        {subTab === 'pathways' && <SubjectCombinationsModule />}
        {subTab === 'phonics' && (
          <JollyPhonicsReadingModule
            userRole="admin"
            classes={classes}
            currentUserName={currentUserName}
          />
        )}
        {subTab === 'bible' && <BibleReaderModule />}
      </LazyModuleBoundary>
    </ModuleShell>
  );
};
