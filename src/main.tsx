import { translateContest } from './contestLocale';
import { installGuideTranslations } from './guideLocale';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/App';
import '@/index.css';
import '@/shared/ui/ProgressMotion.css';
import 'katex/dist/katex.min.css';

installGuideTranslations(translateContest);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
