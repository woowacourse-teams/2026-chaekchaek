import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@/configs/webview';
import { ENV } from '@/configs/env';
import { AppProviders } from '@/providers/AppProvider';
import { enableMocking } from '@/mocks/msw/browser';

import { initializeAnalytics } from '@/analytics';
import { initializeErrorTracking } from '@/monitoring';

import { App } from '@/App';

const container = document.getElementById('root');

if (!container) throw new Error('root 요소를 찾을 수 없습니다.');

// if (__DEV__) {
//   await enableMocking();
// }

if (ENV.APP_ENV === 'production') {
  initializeAnalytics();
}

if (ENV.APP_ENV !== 'local') {
  initializeErrorTracking();
}

const root = createRoot(container);
root.render(
  // <StrictMode>
  <AppProviders>
    <App />
  </AppProviders>,
  // </StrictMode>,
);
