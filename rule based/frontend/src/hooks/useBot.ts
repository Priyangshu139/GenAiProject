import { useState, useEffect, useRef, useCallback } from 'react';
import { useReactFlow } from '@xyflow/react';

export type ChatMessage = {
  id: string;
  type: 'user' | 'bot';
  text: string;
  nodeId?: string;
  timestamp: number;
};

export function useBot() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const [visitedEdges, setVisitedEdges] = useState<string[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const ws = useRef<WebSocket | null>(null);
  const reactFlow = useReactFlow();

  // Load from localStorage on mount
  useEffect(() => {
    const savedMsg = localStorage.getItem('bot_messages');
    const savedNode = localStorage.getItem('bot_active_node');
    const savedEdges = localStorage.getItem('bot_visited_edges');
    
    if (savedMsg) setMessages(JSON.parse(savedMsg));
    if (savedNode) setActiveNode(savedNode);
    if (savedEdges) setVisitedEdges(JSON.parse(savedEdges));
  }, []);

  // Save to localStorage on change
  useEffect(() => {
    localStorage.setItem('bot_messages', JSON.stringify(messages));
    if (activeNode) localStorage.setItem('bot_active_node', activeNode);
    localStorage.setItem('bot_visited_edges', JSON.stringify(visitedEdges));
  }, [messages, activeNode, visitedEdges]);

  useEffect(() => {
    // Only connect in browser
    if (typeof window === 'undefined') return;

    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000/ws/chat';
    ws.current = new WebSocket(wsUrl);

    ws.current.onopen = () => setIsConnected(true);
    ws.current.onclose = () => setIsConnected(false);

    ws.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'bot') {
        const botMsg: ChatMessage = {
          id: Date.now().toString(),
          type: 'bot',
          text: data.message,
          nodeId: data.node_id,
          timestamp: Date.now()
        };
        
        setMessages(prev => {
          // Prevent initial message duplication when reloading from localStorage
          if (prev.length > 0 && data.node_id === 'start' && prev[prev.length-1].type === 'bot' && prev[prev.length-1].nodeId === 'start') {
             return prev;
          }
          return [...prev, botMsg];
        });
        
        // Update active node and trace edges
        if (data.node_id) {
          setActiveNode(prevNode => {
             if (prevNode && prevNode !== data.node_id) {
                // To safely highlight edges, we can add the specific source and target strings
                setVisitedEdges(prevEdges => {
                   const newEdges = [
                     `e-${prevNode}-${data.node_id}`, 
                     `e-any-${data.node_id}`, 
                     `e-start-${data.node_id}`,
                     `${prevNode}-${data.node_id}` // Fallback generic signature
                   ];
                   return [...prevEdges, ...newEdges];
                });
             }
             return data.node_id;
          });
          
          // Focus node in React Flow
          const node = reactFlow.getNode(data.node_id);
          if (node) {
            reactFlow.setCenter(node.position.x + 100, node.position.y + 50, { zoom: 1.2, duration: 800 });
          }
        }
      }
    };

    return () => {
      ws.current?.close();
    };
  }, [reactFlow]);

  const sendMessage = useCallback((text: string) => {
    if (!text.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      type: 'user',
      text,
      timestamp: Date.now()
    };
    
    setMessages(prev => [...prev, userMsg]);
    
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(text);
    }
  }, []);

  const clearSession = useCallback(() => {
      setMessages([]);
      setActiveNode(null);
      setVisitedEdges([]);
      localStorage.removeItem('bot_messages');
      localStorage.removeItem('bot_active_node');
      localStorage.removeItem('bot_visited_edges');
      window.location.reload();
  }, []);

  return {
    messages,
    sendMessage,
    isConnected,
    activeNode,
    visitedEdges,
    clearSession
  };
}
