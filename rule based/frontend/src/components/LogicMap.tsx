import React, { useEffect } from 'react';
import { 
  ReactFlow, 
  Background, 
  Controls, 
  NodeProps, 
  Handle, 
  Position,
  EdgeProps,
  BaseEdge,
  getBezierPath,
  Node,
  Edge
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useBotState } from '../context/BotStateContext';

// Custom Node for displaying states with nice glow effects
export const SupportNode = ({ data, id }: NodeProps<Node>) => {
  const { activeNode } = useBotState();
  const isActive = activeNode === id;
  const isEscalate = id === 'escalate';

  return (
    <div className={`px-5 py-4 rounded-xl shadow-xl border-2 transition-all duration-500 w-64 ${
      isActive 
        ? isEscalate 
          ? 'border-red-500 bg-red-950/80 shadow-[0_0_30px_rgba(239,68,68,0.6)] scale-110 z-50' 
          : 'border-[#FF9900] bg-[#1A2234] shadow-[0_0_30px_rgba(255,153,0,0.6)] scale-105 z-50'
        : isEscalate
          ? 'border-red-500/30 bg-[#0B0F19]/80 opacity-70'
          : 'border-[#1E2638] bg-[#0B0F19]/80 opacity-60'
    }`}>
      <Handle type="target" position={Position.Top} className="opacity-0" />
      <div className="flex items-center space-x-3 mb-2">
        <div className={`w-3 h-3 rounded-full ${isActive ? (isEscalate ? 'bg-red-500 animate-pulse' : 'bg-[#FF9900] animate-pulse') : 'bg-gray-600'}`} />
        <h3 className={`font-bold text-sm tracking-wide ${isActive ? 'text-white' : 'text-gray-400'}`}>
          {data?.label as React.ReactNode}
        </h3>
      </div>
      <p className={`text-xs mt-2 ${isActive ? 'text-gray-300' : 'text-gray-500'}`}>
        {data?.message as React.ReactNode}
      </p>
      <Handle type="source" position={Position.Bottom} className="opacity-0" />
    </div>
  );
};

// Custom animated edge to show the path taken
export function HighlightedEdge(props: EdgeProps) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, id } = props;
  const { visitedEdges } = useBotState();
  const [edgePath] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
  
  // Safely check if this edge's explicit ID was visited, 
  // or if its source and target combo exist in the fallback traces
  const isVisited = visitedEdges.some(edgeId => 
      id === edgeId || 
      id.includes(edgeId) || 
      edgeId.includes(`${props.source}-${props.target}`)
  );

  return (
    <>
      <BaseEdge
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: isVisited ? '#FF9900' : '#1E2638',
          strokeWidth: isVisited ? 3 : 2,
          opacity: isVisited ? 1 : 0.3,
          animation: isVisited ? 'dash 1.5s linear infinite' : 'none',
          strokeDasharray: isVisited ? '5,5' : 'none'
        }}
      />
    </>
  );
}

const nodeTypes = { supportNode: SupportNode };
const edgeTypes = { highlightEdge: HighlightedEdge };

export function LogicMap() {
    const [nodes, setNodes] = React.useState<Node[]>([]);
    const [edges, setEdges] = React.useState<Edge[]>([]);

    useEffect(() => {
        // Fetch graph data from backend
        const fetchGraph = async () => {
            try {
                const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000/ws/chat';
                const apiUrl = wsUrl.replace('ws://', 'http://').replace('/ws/chat', '/api/flow_logic');
                const res = await fetch(apiUrl);
                const data = await res.json();
                
                // Map config nodes to React Flow nodes
                const flowNodes = data.nodes.map((n: any) => ({
                    id: n.id,
                    type: 'supportNode',
                    position: n.position,
                    data: n.data,
                }));
                
                // Map config edges to React Flow edges with custom edge type
                const flowEdges = data.edges.map((e: any) => ({
                    id: e.id,
                    source: e.source,
                    target: e.target,
                    type: 'highlightEdge',
                    animated: true
                }));
                
                setNodes(flowNodes);
                setEdges(flowEdges);
            } catch (err) {
                console.error("Failed to load flow logic", err);
            }
        };

        fetchGraph();
    }, []);

    return (
        <div className="w-full h-full relative outline-none bg-[#050810]">
            <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                fitView
                className="bg-[#050810]"
                minZoom={0.2}
                maxZoom={2}
                proOptions={{ hideAttribution: true }}
            >
                <Background color="#1E2638" gap={24} size={2} />
                <Controls className="fill-[#FF9900] border-[#1E2638]" />
            </ReactFlow>
        </div>
    );
}
