import { Component, type ReactNode } from 'react';
export class StartupBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main role="alert"><h1>街は宝箱を開けませんでした</h1><p>保存データを削除せず、再読み込みしてお試しください。</p><button onClick={() => window.location.reload()}>再読み込み</button></main>;
  }
}
