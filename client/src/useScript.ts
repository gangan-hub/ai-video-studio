import { useEffect, useState } from 'react';
import { endpoints, type Script } from './api';

// 通用：加载剧本列表 + 当前选中剧本（localStorage avs-script）
export function useScript() {
  const [scripts, setScripts] = useState<Script[]>([]);
  const [script, setScriptState] = useState<Script | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    return endpoints.scripts.list()
      .then((list) => {
        setScripts(list);
        const id = localStorage.getItem('avs-script');
        const chosen = (id && list.find((s) => s.id === id)) || list[0] || null;
        setScriptState(chosen);
        return chosen;
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const setScript = (s: Script | null) => {
    setScriptState(s);
    if (s) localStorage.setItem('avs-script', s.id);
  };
  const refresh = async () => {
    const id = script?.id;
    const fresh = await endpoints.scripts.list();
    setScripts(fresh);
    const cur = (id && fresh.find((s) => s.id === id)) || null;
    if (cur) setScriptState(cur);
    return cur;
  };

  return { scripts, script, setScript, loading, load, refresh };
}
