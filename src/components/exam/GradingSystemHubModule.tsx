import React, { useState } from 'react';
import { Award, Sliders } from 'lucide-react';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { LazyModuleBoundary } from '../common/ModuleLoadingFallback';

const GradingPoliciesModule = lazyWithRetry(
  () => import('../admin/GradingPoliciesModule').then((m) => ({ default: m.GradingPoliciesModule })),
  { moduleName: 'Grading Policies' }
);
const ExamManagementModule = lazyWithRetry(
  () => import('./ExamManagementModule').then((m) => ({ default: m.ExamManagementModule })),
  { moduleName: 'Grade Scale Rules' }
);

export const GradingSystemHubModule: React.FC = () => {
  const [tab, setTab] = useState<'policies' | 'scales'>('policies');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-slate-200 px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Grading System, Averages &amp; Scale Rules</h3>
          <p className="text-xs text-slate-500">
            Configure ECZ / Cambridge / GPA / CBC grading scales, CA vs End-of-Term weightings, and per-class calculation rules.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setTab('policies')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
              tab === 'policies' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Grading Policies &amp; Averages</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('scales')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
              tab === 'scales' ? 'bg-white text-slate-900 shadow-2xs font-semibold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Grade Scale Boundaries</span>
          </button>
        </div>
      </div>

      <LazyModuleBoundary name={tab === 'policies' ? 'Grading Policies' : 'Grade Scale Boundaries'}>
        {tab === 'policies' ? (
          <GradingPoliciesModule />
        ) : (
          <ExamManagementModule userRole="admin" initialSubTab="scales" />
        )}
      </LazyModuleBoundary>
    </div>
  );
};
