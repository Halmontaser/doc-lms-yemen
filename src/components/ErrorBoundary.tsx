import React, { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import { captureSentryException } from '../lib/sentry';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary caught error]:', error, errorInfo);

    // 1. Report to Sentry
    captureSentryException(error, {
      componentStack: errorInfo?.componentStack,
    });

    // 2. Report to React Native WebView bridge if running inside Android container
    if (typeof window !== 'undefined' && (window as any).ReactNativeWebView) {
      try {
        (window as any).ReactNativeWebView.postMessage(
          JSON.stringify({
            type: 'WEB_ERROR',
            payload: {
              message: error?.message || String(error),
              name: error?.name,
              stack: error?.stack,
              componentStack: errorInfo?.componentStack,
              url: window.location.href,
            },
          })
        );
      } catch (bridgeErr) {
        console.warn('[ErrorBoundary Bridge Error]:', bridgeErr);
      }
    }
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-900 p-4 text-right" dir="rtl">
          <div className="bg-slate-800 p-8 rounded-3xl shadow-2xl border border-slate-700 max-w-md w-full text-center">
            <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center text-red-400 mx-auto mb-6">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2 font-cairo">حدث خطأ غير متوقع في العرض</h2>
            <p className="text-slate-400 text-sm mb-6 leading-relaxed font-cairo">
              تم تسجيل التقرير التشخيصي للخطأ تلقائياً لمتابعة المعالجة. يمكنك إعادة تحميل الصفحة للمتابعة دون فقدان بياناتك.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3.5 bg-sky-500 hover:bg-sky-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-sky-500/20 font-cairo"
            >
              <RefreshCcw className="w-4 h-4 ml-1" />
              إعادة تحميل المنظومة
            </button>
            {process.env.NODE_ENV === 'development' && (
              <div className="mt-6 text-left p-4 bg-slate-950 rounded-xl overflow-auto max-h-40 border border-slate-800" dir="ltr">
                <p className="text-xs font-mono text-red-400 whitespace-pre-wrap">
                  {this.state.error?.toString()}
                </p>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
