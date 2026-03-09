"use client";

import { ReactFlowProvider } from '@xyflow/react';
import { Chat } from '@/components/Chat';
import { LogicMap } from '@/components/LogicMap';
import { useBot } from '@/hooks/useBot';
import { BotStateProvider } from '@/context/BotStateContext';

// Inner component: useBot() calls useReactFlow(), so it MUST be
// rendered as a child of ReactFlowProvider — never at the same level.
function InnerApp() {
  const botState = useBot();

  return (
    <BotStateProvider value={botState}>
      <section className="flex-grow w-2/3 h-full relative">
        <div className="absolute top-6 left-6 z-10 bg-[#0B0F19]/80 backdrop-blur-md px-6 py-4 rounded-xl border border-[#1E2638] shadow-2xl">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-[#FF9900] to-yellow-600 bg-clip-text text-transparent">
            Amazon Support Logic Map
          </h1>
          <p className="text-xs text-gray-400 mt-1 uppercase tracking-wider font-semibold">
            Real-time State Visualizer
          </p>
        </div>
        <LogicMap />
      </section>

      <section className="w-1/3 min-w-[320px] max-w-[450px] h-full p-6 bg-[#0B0F19] border-l border-[#1E2638] shadow-[-10px_0_30px_rgba(0,0,0,0.5)] z-20">
        <Chat
          messages={botState.messages}
          sendMessage={botState.sendMessage}
          isConnected={botState.isConnected}
          clearSession={botState.clearSession}
        />
      </section>
    </BotStateProvider>
  );
}

// Outer component: ReactFlowProvider is rendered HERE so it is
// an ancestor of InnerApp, which calls useReactFlow() via useBot().
export default function AppContent() {
  return (
    <main className="flex w-screen h-screen bg-[#050810] font-sans overflow-hidden">
      <ReactFlowProvider>
        <InnerApp />
      </ReactFlowProvider>
    </main>
  );
}
