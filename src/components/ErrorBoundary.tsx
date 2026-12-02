import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // نمنع الشاشة البيضاء ونمنح المستخدم استردادًا آمنًا
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="app" style={{ paddingTop: 64 }}>
          <div className="card empty-state" style={{ maxWidth: 460, margin: '0 auto' }}>
            <h3>حدث خلل غير متوقع</h3>
            <p className="hint">
              بياناتك وختمتك محفوظة بأمان تام على جهازك. اضغط الزر أدناه لإعادة تحميل الصفحة.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              إعادة التحميل
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
