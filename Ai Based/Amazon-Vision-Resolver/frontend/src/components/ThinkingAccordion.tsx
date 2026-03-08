"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, CheckCircle2, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AgentStep {
  id: string;
  type: "status" | "tool" | "content";
  message: string;
  completed: boolean;
}

interface ThinkingAccordionProps {
  steps: AgentStep[];
}

export function ThinkingAccordion({ steps }: ThinkingAccordionProps) {
  const [isOpen, setIsOpen] = useState(true);

  if (steps.length === 0) return null;

  const isThinking = steps.some((s) => !s.completed);

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-[rgba(255,255,255,0.08)] bg-[rgba(20,22,28,0.5)] backdrop-blur-md">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between p-3 text-sm font-medium text-gray-300 transition-colors hover:bg-[rgba(255,255,255,0.03)] focus:outline-none"
      >
        <div className="flex items-center gap-2">
          {isThinking ? (
            <RotateCw className="h-4 w-4 animate-spin text-amazon-orange" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          )}
          <span className={cn("transition-colors", isThinking ? "text-amazon-orange" : "text-green-500")}>
            {isThinking ? "Agent is thinking..." : "Thought process complete"}
          </span>
        </div>
        {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>

      {isOpen && (
        <div className="border-t border-[rgba(255,255,255,0.05)] p-3 text-xs text-gray-400">
          <ul className="space-y-3 pl-1">
            {steps.map((step, index) => (
              <li key={step.id} className="relative flex items-start gap-3">
                {/* Vertical connecting line */}
                {index !== steps.length - 1 && (
                  <div className="absolute left-[7px] top-[20px] h-[calc(100%-10px)] w-[1px] bg-[rgba(255,255,255,0.1)]" />
                )}
                
                <div className="relative z-10 mt-0.5 flex h-[14px] w-[14px] items-center justify-center rounded-full bg-[rgba(20,22,28,1)]">
                  {step.completed ? (
                    <div className="h-2 w-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                  ) : (
                    <div className="h-2 w-2 rounded-full bg-amazon-orange shadow-[0_0_8px_rgba(255,153,0,0.6)] animate-pulse" />
                  )}
                </div>
                
                <div className="flex-1">
                  <p className={cn(
                    "font-medium transition-colors", 
                    step.completed ? "text-gray-300" : "text-white"
                  )}>
                    {step.message}
                  </p>
                  {step.type === "tool" && (
                    <span className="mt-1 inline-block rounded bg-[rgba(0,113,133,0.2)] px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-amazon-blue uppercase">
                      Action Executed
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
