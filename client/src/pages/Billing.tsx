import React, { useEffect, useState } from 'react';
import { Receipt, TrendingUp, Image as ImageIcon, Video, Mic2, MessageSquare, CheckCircle2, XCircle } from 'lucide-react';
import { endpoints, type Billing as BillingRec } from '../api';
import { PageHeader, Badge } from '../components/ui';

const capMeta: Record<string, { label: string; icon: any; color: string }> = {
  chat: { label: '大语言模型', icon: MessageSquare, color: 'text-brand' },
  image: { label: '图片生成', icon: ImageIcon, color: 'text-cyan' },
  video: { label: '视频生成', icon: Video, color: 'text-pink' },
  tts: { label: '语音生成', icon: Mic2, color: 'text-emerald-400' },
};

export default function Billing() {
  const [records, setRecords] = useState<BillingRec[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    endpoints.billing.list().then(setRecords).catch(() => {});
    endpoints.billing.summary().then(setSummary).catch(() => {});
  }, []);

  const filtered = filter === 'all' ? records : records.filter((r) => r.capability === filter);

  return <div className="fade-in">
    <PageHeader title="扣费记录" desc="追踪每次模型调用的用量与费用（费用为估算值）" />

    {/* 汇总卡 */}
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div className="card p-4"><div className="text-2xl font-bold text-slate-50">¥{(summary?.total || 0).toFixed(2)}</div><div className="text-xs text-slate-500 mt-1">累计费用</div></div>
      <div className="card p-4"><div className="text-2xl font-bold text-brand">{summary?.count || 0}</div><div className="text-xs text-slate-500 mt-1">调用次数</div></div>
      <div className="card p-4"><div className="text-2xl font-bold text-emerald-400">{summary?.successCount || 0}</div><div className="text-xs text-slate-500 mt-1">成功</div></div>
      <div className="card p-4"><div className="text-2xl font-bold text-red-400">{summary?.failedCount || 0}</div><div className="text-xs text-slate-500 mt-1">失败</div></div>
    </div>

    {/* 按能力统计 */}
    {summary && Object.keys(summary.byCapability || {}).length > 0 && <div className="card p-5 mb-6">
      <h3 className="font-semibold text-slate-100 mb-4 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-brand" /> 按能力统计</h3>
      <div className="space-y-3">
        {Object.entries(summary.byCapability).map(([k, v]: any) => { const meta = capMeta[k]; const I = meta?.icon || Receipt; return <div key={k} className="flex items-center gap-3">
          <I className={`w-4 h-4 ${meta?.color || 'text-slate-400'}`} />
          <div className="w-28 text-sm text-slate-300">{meta?.label || k}</div>
          <div className="flex-1 h-2 bg-line rounded-full overflow-hidden"><div className="h-full bg-brand rounded-full" style={{ width: `${summary.total > 0 ? (v.cost / summary.total) * 100 : 0}%` }} /></div>
          <div className="w-16 text-right text-sm text-slate-300">¥{v.cost.toFixed(4)}</div>
          <div className="w-12 text-right text-xs text-slate-500">{v.count}次</div>
        </div>; })}
      </div>
    </div>}

    {/* 筛选 */}
    <div className="flex flex-wrap gap-2 mb-4">
      {[{ k: 'all', l: '全部' }, ...Object.entries(capMeta).map(([k, v]) => ({ k, l: v.label }))].map((f) => <button key={f.k} onClick={() => setFilter(f.k)} className={`px-3.5 py-1.5 rounded-lg text-sm transition ${filter === f.k ? 'bg-brand text-white' : 'bg-panel2 text-slate-400 hover:text-slate-200 border border-line'}`}>{f.l}</button>)}
    </div>

    {/* 记录表 */}
    <div className="card overflow-hidden">
      {filtered.length === 0 ? <div className="p-12 text-center text-slate-500 text-sm">暂无扣费记录</div> :
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-slate-500 border-b border-line bg-panel2/50">
            <th className="px-4 py-3 font-medium">时间</th><th className="px-4 py-3 font-medium">任务</th>
            <th className="px-4 py-3 font-medium">模型 / 服务商</th><th className="px-4 py-3 font-medium">用量</th>
            <th className="px-4 py-3 font-medium">费用</th><th className="px-4 py-3 font-medium">状态</th>
          </tr></thead>
          <tbody>{filtered.map((r) => { const meta = capMeta[r.capability]; const I = meta?.icon || Receipt; return <tr key={r.id} className="border-b border-line/50 hover:bg-panel2/30">
            <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{new Date(r.timestamp).toLocaleString('zh-CN')}</td>
            <td className="px-4 py-3"><div className="flex items-center gap-2"><I className={`w-3.5 h-3.5 ${meta?.color || 'text-slate-400'}`} /><span className="text-slate-200">{r.task}</span></div></td>
            <td className="px-4 py-3"><div className="text-slate-300">{r.model || '-'}</div><div className="text-xs text-slate-600">{r.provider}</div></td>
            <td className="px-4 py-3 text-slate-400">{r.units} {r.unitLabel}</td>
            <td className="px-4 py-3 text-slate-200 font-medium">¥{r.cost.toFixed(4)}</td>
            <td className="px-4 py-3">{r.status === 'success' ? <Badge color="green"><CheckCircle2 className="w-3 h-3" /> 成功</Badge> : <Badge color="red"><XCircle className="w-3 h-3" /> 失败</Badge>}</td>
          </tr>; })}</tbody>
        </table></div>}
    </div>
    <p className="text-xs text-slate-600 mt-3">说明：费用根据各模型公开价格估算，仅用于本地成本追踪，不代表实际账单。请以模型服务商账单为准。</p>
  </div>;
}
