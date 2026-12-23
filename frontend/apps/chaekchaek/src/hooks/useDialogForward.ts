import { useEffect, useEffectEvent } from 'react';

// 앞으로 가기에서는 시트의 종류와 대상만 복원한다. 입력한 내용은 기록하지 않는다.
export function useDialogForward(name: string, open: (value: string) => void) {
  const restore = useEffectEvent(open);
  useEffect(() => {
    function onPop(event: PopStateEvent) {
      const id = event.state?.dialogKey;
      if (typeof id !== 'string') return;
      if (id === name) restore('');
      else if (id.startsWith(name + ':')) restore(id.slice(name.length + 1));
    }
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [name]);
}
