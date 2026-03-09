import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, RefreshCw } from 'lucide-react';
import { ChatMessage } from '../hooks/useBot';

type ChatProps = {
  messages: ChatMessage[];
  sendMessage: (text: string) => void;
  isConnected: boolean;
  clearSession: () => void;
};

export function Chat({ messages, sendMessage, isConnected, clearSession }: ChatProps) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
    setInput('');
  };

  return (
    <div className="flex flex-col h-full bg-[#0B0F19] text-white rounded-xl shadow-2xl overflow-hidden border border-[#1E2638]">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E2638] bg-[#111726]">
        <div className="flex items-center space-x-3">
          <div className="bg-[#FF9900] p-2 rounded-lg shadow-[0_0_15px_rgba(255,153,0,0.5)]">
            <Bot size={20} className="text-black" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Amazon Support AI</h2>
            <div className="flex items-center space-x-2">
              <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.6)]' : 'bg-red-500'}`}></span>
              <span className="text-xs text-gray-400">{isConnected ? 'Online & Synced' : 'Connecting...'}</span>
            </div>
          </div>
        </div>
        <button 
          onClick={clearSession}
          className="p-2 text-gray-400 hover:text-white hover:bg-[#1E2638] rounded-md transition-colors"
          title="Reset Session"
        >
          <RefreshCw size={18} />
        </button>
      </div>

      {/* Messages Window */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-[#1E2638] scrollbar-track-transparent">
        {messages.map((msg, idx) => (
          <div key={msg.id || idx} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`flex items-end space-x-2 max-w-[80%] ${msg.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
              
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.type === 'user' ? 'bg-[#1E2638]' : 'bg-[#FF9900]/20 text-[#FF9900]'}`}>
                {msg.type === 'user' ? <User size={16} /> : <Bot size={16} />}
              </div>
              
              <div className={`px-4 py-3 rounded-2xl ${
                msg.type === 'user' 
                  ? 'bg-blue-600 text-white rounded-br-sm shadow-[0_5px_20px_rgba(37,99,235,0.2)]' 
                  : 'bg-[#1E2638] text-gray-100 rounded-bl-sm border border-[#2D3748]'
              }`}>
                <p className="text-sm leading-relaxed">{msg.text}</p>
                {msg.nodeId && (
                  <div className="mt-2 text-[10px] uppercase font-bold text-[#FF9900]/70 tracking-wider">
                    Node: {msg.nodeId}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-[#111726] border-t border-[#1E2638]">
        <form onSubmit={handleSubmit} className="flex space-x-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message..."
            disabled={!isConnected}
            className="flex-1 bg-[#0B0F19] text-white border border-[#2D3748] rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#FF9900] focus:border-transparent transition-all placeholder-gray-500 text-sm disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || !isConnected}
            className="bg-[#FF9900] hover:bg-[#E68A00] text-black px-5 py-3 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shadow-[0_0_15px_rgba(255,153,0,0.3)] hover:shadow-[0_0_20px_rgba(255,153,0,0.5)]"
          >
            <Send size={18} className="ml-1" />
          </button>
        </form>
      </div>
    </div>
  );
}
