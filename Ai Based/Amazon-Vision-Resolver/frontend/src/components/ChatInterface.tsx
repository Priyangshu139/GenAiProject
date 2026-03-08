"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { Send, ImagePlus, X, Loader2 } from "lucide-react";
import { ThinkingAccordion, AgentStep } from "./ThinkingAccordion";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  role: "user" | "agent";
  content: string;
  image?: string;
  steps?: AgentStep[];
}

export function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "agent",
      content: "Hello! I am the Tier-2 Amazon Support Agent. How can I help you today? If you have a damaged item, please upload a photo and describe the issue.",
    }
  ]);
  const [input, setInput] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert("Image must be smaller than 5MB");
        return;
      }
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && !selectedImage) return;

    const userMsgId = Date.now().toString();
    const newMessages = [...messages, { 
      id: userMsgId, 
      role: "user" as const, 
      content: input,
      image: imagePreview || undefined
    }];
    
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);
    
    // Setup the empty Agent message that we will stream into
    const agentMsgId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, {
      id: agentMsgId,
      role: "agent",
      content: "",
      steps: []
    }]);

    try {
      const formData = new FormData();
      formData.append("message", input);
      if (selectedImage) {
        formData.append("image", selectedImage);
      }
      
      removeImage(); // Clear input after submission

      const response = await fetch("http://localhost:8000/chat", {
        method: "POST",
        body: formData,
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      
      let currentSteps: AgentStep[] = [];
      let currentContent = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        
        const chunk = decoder.decode(value, { stream: true });
        // The SSE format dictates messages are prefixed with "data: " and end with "\n\n"
        const lines = chunk.split("\n\n");
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const dataStr = line.slice(6);
            if (!dataStr) continue;
            
            try {
              const data = JSON.parse(dataStr);
              
              if (data.type === "status" || data.type === "tool") {
                // If there's an existing status step, mark it complete before adding new one
                currentSteps = currentSteps.map(s => ({ ...s, completed: true }));
                
                const newStep: AgentStep = {
                  id: Date.now().toString() + Math.random().toString(),
                  type: data.type,
                  message: data.message,
                  completed: false
                };
                currentSteps = [...currentSteps, newStep];
                
                setMessages(prev => prev.map(m => 
                  m.id === agentMsgId ? { ...m, steps: currentSteps } : m
                ));
              } 
              else if (data.type === "content") {
                // Once we start getting content, all previous steps are definitely done
                currentSteps = currentSteps.map(s => ({ ...s, completed: true }));
                currentContent += data.message;
                
                setMessages(prev => prev.map(m => 
                  m.id === agentMsgId ? { ...m, content: currentContent, steps: currentSteps } : m
                ));
              }
              else if (data.type === "done" || data.type === "error") {
                 setIsLoading(false);
                 currentSteps = currentSteps.map(s => ({ ...s, completed: true }));
                 setMessages(prev => prev.map(m => 
                  m.id === agentMsgId ? { ...m, steps: currentSteps } : m
                ));
              }
              
            } catch (e) {
              console.error("Error parsing SSE JSON:", e, dataStr);
            }
          }
        }
      }
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => prev.map(m => 
        m.id === agentMsgId ? { ...m, content: "Sorry, I encountered an error connecting to the Amazon Support Backend." } : m
      ));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen max-h-screen w-full flex-col bg-background">
      
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/5 bg-card px-6 shadow-sm z-10">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amazon-orange text-black font-bold text-sm">
            A
          </div>
          <div>
            <h1 className="text-sm font-semibold text-white tracking-tight">Amazon Support Agent <span className="text-xs text-amazon-orange ml-1 border border-amazon-orange rounded px-1">TIER-2</span></h1>
            <p className="text-xs text-gray-400">Powered by Gemini 3.1 & LangGraph</p>
          </div>
        </div>
      </header>

      {/* Chat History area */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 scroll-smooth">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex w-full",
                message.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              <div
                className={cn(
                  "relative max-w-[85%] sm:max-w-[75%]",
                  message.role === "user" ? "ml-auto" : "mr-auto"
                )}
              >
                {/* Agent Thinking Accordion */}
                {message.role === "agent" && message.steps && message.steps.length > 0 && (
                  <ThinkingAccordion steps={message.steps} />
                )}

                {/* Main Message Bubble */}
                <div
                  className={cn(
                    "glass-panel overflow-hidden rounded-2xl px-5 py-4",
                    message.role === "user"
                      ? "rounded-tr-sm bg-[rgba(255,153,0,0.1)] border-amazon-orange/30 text-white"
                      : "rounded-tl-sm"
                  )}
                >
                  {/* User Uploaded Image Preview */}
                  {message.image && (
                    <div className="mb-3 overflow-hidden rounded-lg border border-white/10">
                      <img src={message.image} alt="User Upload" className="max-h-64 object-contain w-full" />
                    </div>
                  )}
                  
                  {/* Markdown Content Block */}
                  {message.content ? (
                    <div className={cn(
                      "prose-custom text-sm",
                      message.role === "user" ? "text-white" : "text-gray-200"
                    )}>
                      {message.role === "user" ? (
                        <p>{message.content}</p>
                      ) : (
                        <ReactMarkdown>{message.content}</ReactMarkdown>
                      )}
                    </div>
                  ) : (
                    message.role === "agent" && (
                      <div className="flex items-center space-x-2 text-sm text-gray-400">
                        <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-amazon-orange [animation-delay:-0.3s]"></div>
                        <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-amazon-orange [animation-delay:-0.15s]"></div>
                        <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-amazon-orange"></div>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} className="h-1" />
        </div>
      </main>

      {/* Input Form area */}
      <footer className="shrink-0 border-t border-white/5 bg-[rgba(15,17,21,0.8)] backdrop-blur-xl p-4 sm:p-6 pb-8">
        <div className="mx-auto max-w-3xl">
          {/* Image Preview Area above input */}
          {imagePreview && (
            <div className="relative mb-3 inline-block">
              <div className="overflow-hidden rounded-lg border border-amazon-orange/50 shadow-lg">
                <img src={imagePreview} alt="Preview" className="h-24 w-auto object-cover" />
              </div>
              <button
                type="button"
                onClick={removeImage}
                className="absolute -right-2 -top-2 rounded-full bg-gray-800 p-1 text-gray-300 shadow-sm ring-1 ring-white/20 transition-colors hover:bg-gray-700 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 rounded-2xl glass-input p-2 pl-4 focus-within:ring-2 focus-within:ring-amazon-orange/50 shadow-lg"
          >
            <input
              type="file"
              accept="image/jpeg, image/png, image/webp"
              className="hidden"
              ref={fileInputRef}
              onChange={handleImageSelect}
            />
            
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mb-1 flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-white/10 hover:text-amazon-orange shrink-0"
              title="Upload image of damaged item"
            >
              <ImagePlus className="h-5 w-5" />
            </button>

            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe the issue with your Amazon order..."
              className="max-h-32 min-h-[44px] w-full resize-none bg-transparent py-3 text-sm text-white placeholder:text-gray-500 focus:outline-none"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
            />

            <button
              type="submit"
              disabled={isLoading || (!input.trim() && !selectedImage)}
              className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-amazon-orange text-black shadow-md transition-all hover:bg-[#ffaa22] disabled:opacity-50 disabled:hover:bg-amazon-orange shrink-0"
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5 ml-0.5" />
              )}
            </button>
          </form>
          <div className="mt-2 text-center text-[10px] text-gray-500">
            For demo purposes, the backend handles image processing via Gemini 3.1 Flash and policy synthesis via Gemini 3.1 Pro.
          </div>
        </div>
      </footer>
    </div>
  );
}
