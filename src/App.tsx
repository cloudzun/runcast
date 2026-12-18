import { Activity } from 'lucide-react';
import { DEFAULT_CITY } from '@/constants';

/**
 * T-001 最小可构建占位入口。
 * 正式页面布局、数据接入与交互由 T-005 接管完善。
 */
export default function App() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex items-center gap-3">
          <Activity className="h-8 w-8 text-sky-600" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight">RunCast 跑者天气</h1>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          工程基座已就绪，应用界面将由后续任务接入。默认城市：{DEFAULT_CITY.name}
        </p>
      </div>
    </main>
  );
}
