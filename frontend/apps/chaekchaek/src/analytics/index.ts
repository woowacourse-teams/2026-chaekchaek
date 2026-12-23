import { ENV } from '@/configs/env';

import { initializeGA } from './ga';
import { initializeGTM } from './gtm';
import { initializePosthog } from './posthog';

export const initializeAnalytics = () => {
  if (ENV.APP_GA_ID) initializeGA();
  if (ENV.APP_GTM_ID) initializeGTM();
  initializePosthog();
};
