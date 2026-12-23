import { useEffectEvent, useLayoutEffect } from 'react';

// 브라우저의 뒤로 가기와 시트의 닫기 버튼이 같은 취소 절차를 거치도록 한다.
export function useDialogBack(id: string | undefined, onClose: () => void, locked: boolean) {
  const requestClose = useEffectEvent(() => {
    if (!locked) onClose();
  });

  useLayoutEffect(() => {
    if (!id) return;
    const returnUrl = location.href;
    const key = history.state?.key;
    const media = window.matchMedia?.('(max-width: 767px)');
    let active = true;
    let armed = history.state?.dialogKey === id;
    const samePage = () => location.href === returnUrl && history.state?.key === key;

    function arm() {
      if (!active || armed || !samePage()) return;
      try {
        history.pushState({ ...history.state, dialogKey: id }, '', returnUrl);
        armed = true;
      } catch {
        // 방문 기록을 변경할 수 없는 환경에서도 닫기 버튼과 Escape를 사용할 수 있다.
      }
    }

    function onPop() {
      if (!armed || !samePage() || history.state?.dialogKey === id) return;
      armed = false;
      requestClose();
      // 닫기가 거절되면 시트가 마운트된 채로 남는다.
      requestAnimationFrame(arm);
    }

    function checkWidth() {
      if (media?.matches) arm();
    }

    queueMicrotask(checkWidth);
    media?.addEventListener?.('change', checkWidth);
    window.addEventListener('popstate', onPop);
    return () => {
      active = false;
      media?.removeEventListener?.('change', checkWidth);
      window.removeEventListener('popstate', onPop);
      if (armed && samePage() && history.state?.dialogKey === id) history.back();
    };
  }, [id]);
}
