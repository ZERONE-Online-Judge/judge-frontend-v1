import pageMessages from './pageMessages.json';
import { installGuideTranslations } from './guideLocale';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App';
import '@/index.css';
import '@/shared/ui/ProgressMotion.css';
import 'katex/dist/katex.min.css';

const labels: Record<string, string[]> = pageMessages;
installGuideTranslations(
  (label, language) => labels[label]?.[['en', 'ja', 'zh-CN'].indexOf(language)],
);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
