import React, { createContext, useContext, ReactNode } from 'react';

type BotStateContextType = {
  activeNode: string | null;
  visitedEdges: string[];
};

const BotStateContext = createContext<BotStateContextType>({
  activeNode: null,
  visitedEdges: [],
});

export const BotStateProvider = ({ 
  children, 
  value 
}: { 
  children: ReactNode; 
  value: BotStateContextType 
}) => {
  return (
    <BotStateContext.Provider value={value}>
      {children}
    </BotStateContext.Provider>
  );
};

export const useBotState = () => useContext(BotStateContext);
