import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles.css';
import { StartupBoundary } from './components/StartupBoundary';
const App = React.lazy(() => import('./App'));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StartupBoundary><React.Suspense fallback={<section><p role="status">街は宝箱を読み込んでいます…</p><button type="button" onClick={() => window.location.reload()}>保存データを消さず再読み込み</button></section>}><App /></React.Suspense></StartupBoundary>
  </React.StrictMode>,
);
