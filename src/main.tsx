import React from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App.tsx";
import "./styles/index.css";

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[CiNENOX Root Error]", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[radial-gradient(circle_at_top,rgba(58,120,98,0.16),transparent_28%),linear-gradient(180deg,#080d11_0%,#06090d_100%)] px-6 text-[#eef3f8]">
        <div className="w-full max-w-[760px] rounded-[18px] border border-[#2a343e] bg-[#11171d]/96 p-6 shadow-[0_24px_70px_rgba(0,0,0,0.46)]">
          <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#ff9e9e]">
            Workspace Error
          </div>
          <div className="mt-3 text-[28px] font-semibold tracking-[-0.03em] text-white">
            CutX failed to open
          </div>
          <div className="mt-3 text-[13px] leading-6 text-[#b4becb]">
            {String(this.state.error?.message || this.state.error)}
          </div>
          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-[10px] border border-[#35506a] bg-[#16222c] px-4 py-2 text-[12px] font-semibold text-[#eaf1f8] transition hover:bg-[#1b2b37]"
            >
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById("root")!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>,
);
