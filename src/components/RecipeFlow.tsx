import React, { useState, useEffect } from 'react';
import ReactFlow, { Background, Controls, Handle, Position } from 'reactflow';
import type { Node, Edge, NodeProps } from 'reactflow';
import { useKitchenStore } from '../store/useKitchenStore';
import { Network } from 'lucide-react';
import 'reactflow/dist/style.css';

// Custom Node Component to fit the sci-fi dashboard theme
const KitchenStepNode: React.FC<NodeProps> = ({ data }) => {
  const { label, hardware, duration, state, isCriticalPath, batched } = data;

  const getStateStyles = () => {
    switch (state) {
      case 'completed':
        return 'border-cyber-info/60 bg-cyber-info/10 text-cyber-info shadow-[0_0_10px_rgba(6,182,212,0.15)]';
      case 'running':
        return 'border-cyber-glow bg-cyber-glow/15 text-cyber-glow shadow-[0_0_15px_rgba(16,185,129,0.3)] animate-pulse';
      case 'blocked':
        return 'border-cyber-danger bg-cyber-danger/20 text-cyber-danger shadow-[0_0_15px_rgba(239,68,68,0.4)] border-2 animate-bounce';
      case 'waiting':
        return 'border-cyber-accent bg-cyber-accent/10 text-cyber-accent shadow-[0_0_10px_rgba(139,92,246,0.15)]';
      default:
        return 'border-cyber-border bg-cyber-darkBorder/70 text-cyber-muted';
    }
  };

  const getHardwareLabel = (hw: string) => {
    return hw.replace('prep_station_', '').replace('flat_top_', '').replace('_station', '').toUpperCase();
  };

  return (
    <div className={`p-2.5 rounded-lg border text-[10px] font-mono w-[150px] transition-all relative ${getStateStyles()} ${
      isCriticalPath ? 'ring-1 ring-cyber-accent/40' : ''
    }`}>
      {/* Target input handle */}
      <Handle type="target" position={Position.Left} className="w-1.5 h-1.5 bg-cyber-border" />

      {/* Critical Path Header Ribbon */}
      {isCriticalPath && (
        <div className="absolute -top-1.5 left-2 bg-cyber-accent text-cyber-text text-[6px] px-1 py-0.5 rounded font-black scale-90 border border-cyber-accent/30 tracking-widest uppercase">
          CRIT_PATH
        </div>
      )}

      {/* Node Content */}
      <div className="flex flex-col gap-1 mt-0.5">
        <div className="flex justify-between items-center text-[8px] text-cyber-muted font-bold">
          <span>{getHardwareLabel(hardware)}</span>
          <span>{duration}s</span>
        </div>
        <div className="text-cyber-text font-bold truncate leading-tight uppercase" title={label}>
          {label}
        </div>
        <div className="flex justify-between items-center text-[8px] mt-1">
          <span className="font-semibold">{state.toUpperCase()}</span>
          {batched && (
            <span className="bg-cyber-glow/20 text-cyber-glow px-0.5 rounded text-[7px] font-bold border border-cyber-glow/30">
              SIMD
            </span>
          )}
        </div>
      </div>

      {/* Output source handle */}
      <Handle type="source" position={Position.Right} className="w-1.5 h-1.5 bg-cyber-border" />
    </div>
  );
};

const nodeTypes = {
  kitchenStep: KitchenStepNode,
};

export const RecipeFlow: React.FC = () => {
  const { orders, tasks, selectedOrderId } = useKitchenStore();
  const [selectedItemIdx, setSelectedItemIdx] = useState<number>(0);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId);

  // Reset selected item index if order changes
  useEffect(() => {
    setSelectedItemIdx(0);
  }, [selectedOrderId]);

  if (!selectedOrder) {
    return (
      <div className="glass-panel border-cyber-border/40 p-4 h-full flex flex-col items-center justify-center text-center text-cyber-muted font-mono select-none">
        <Network className="w-8 h-8 text-cyber-border mb-2 animate-pulse" />
        <h3 className="text-sm font-black text-cyber-text uppercase tracking-wider">RECIPE_DAG_ENGINE (GRAPH_DISP)</h3>
        <p className="text-xs max-w-xs mt-1 text-cyber-muted/80">
          SELECT_ACTIVE_BUFFER_INSTRUCTION_FROM_TIMELINE_TO_RENDER_EXECUTION_FLOW_GRAPH
        </p>
      </div>
    );
  }

  const currentItem = selectedOrder.items[selectedItemIdx];
  if (!currentItem) return null;

  // Build DAG nodes and edges for React Flow
  const recipe = currentItem.recipe;

  // Compute horizontal layout ranks
  const ranks: Record<string, number> = {};
  

  
  function computeRank(stepId: string): number {
    if (ranks[stepId] !== undefined) return ranks[stepId];
    
    const node = recipe.nodes.find((n) => n.step_id === stepId);
    if (!node) return 0;

    if (node.depends_on.length === 0) {
      ranks[stepId] = 0;
      return 0;
    }

    const maxDepRank = Math.max(...node.depends_on.map((dep) => computeRank(dep)));
    ranks[stepId] = maxDepRank + 1;
    return ranks[stepId];
  }

  recipe.nodes.forEach((n) => computeRank(n.step_id));

  // Determine vertical positioning spacing
  const rankCounts: Record<number, number> = {};
  const rankIndices: Record<string, number> = {};

  recipe.nodes.forEach((node) => {
    const r = ranks[node.step_id];
    if (rankCounts[r] === undefined) {
      rankCounts[r] = 0;
    }
    rankIndices[node.step_id] = rankCounts[r];
    rankCounts[r]++;
  });

  // Construct React Flow Nodes
  const rfNodes: Node[] = recipe.nodes.map((node) => {
    const taskInstance = tasks.find(
      (t) => t.orderId === selectedOrder.id && t.itemId === currentItem.id && t.stepId === node.step_id
    );

    const state = taskInstance ? taskInstance.state : 'idle';
    const isCriticalPath = taskInstance ? taskInstance.isCriticalPath : false;
    const isBatched = taskInstance && taskInstance.simdBatchedWith && taskInstance.simdBatchedWith.length > 0;

    const rank = ranks[node.step_id];
    const verticalIndex = rankIndices[node.step_id];
    const siblings = rankCounts[rank];

    // Compute layout spacing coordinates
    const x = rank * 210 + 40;
    // Center-align vertically
    const startY = 160 - ((siblings - 1) * 90) / 2;
    const y = startY + verticalIndex * 90;

    return {
      id: node.step_id,
      type: 'kitchenStep',
      position: { x, y },
      data: {
        label: node.instruction,
        hardware: node.hardware_required,
        duration: node.duration_seconds,
        state,
        isCriticalPath,
        batched: isBatched,
      },
    };
  });

  // Construct React Flow Edges
  const rfEdges: Edge[] = [];
  recipe.nodes.forEach((node) => {
    node.depends_on.forEach((depId) => {
      const taskInstance = tasks.find(
        (t) => t.orderId === selectedOrder.id && t.itemId === currentItem.id && t.stepId === node.step_id
      );
      
      const parentInstance = tasks.find(
        (t) => t.orderId === selectedOrder.id && t.itemId === currentItem.id && t.stepId === depId
      );

      const isCompleted = parentInstance && parentInstance.state === 'completed';
      const isRunning = taskInstance && taskInstance.state === 'running';
      
      const isCriticalEdge = (taskInstance?.isCriticalPath) && (parentInstance?.isCriticalPath);

      let edgeClass = '';
      if (isCriticalEdge) edgeClass = 'critical';
      else if (isCompleted) edgeClass = 'completed';
      if (isRunning) edgeClass += ' active';

      rfEdges.push({
        id: `edge-${depId}-${node.step_id}`,
        source: depId,
        target: node.step_id,
        animated: isRunning || (isCompleted && taskInstance?.state === 'waiting'),
        className: edgeClass,
      });
    });
  });

  return (
    <div className="glass-panel border-cyber-border/40 p-4 h-full flex flex-col">
      {/* DAG Tab Selector */}
      <div className="flex items-center justify-between border-b border-cyber-border/50 pb-2 mb-3">
        <div className="flex items-center gap-2">
          <Network className="w-4 h-4 text-cyber-info" />
          <h2 className="text-sm font-black font-mono tracking-wider text-cyber-text">RECIPE_DAG_ENGINE (GRAPH_DISP)</h2>
        </div>

        {/* Tab keys for items within this order */}
        <div className="flex gap-1.5">
          {selectedOrder.items.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => setSelectedItemIdx(idx)}
              className={`px-2 py-0.5 rounded text-[9px] font-mono border transition-all ${
                selectedItemIdx === idx
                  ? 'bg-cyber-info/15 border-cyber-info text-cyber-info font-bold'
                  : 'bg-cyber-bg/50 border-cyber-border text-cyber-muted hover:text-cyber-text'
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>

      {/* React Flow Render area */}
      <div className="flex-grow bg-cyber-darkBorder/20 border border-cyber-border/40 rounded-xl relative overflow-hidden h-[240px] md:h-auto">
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.15 }}
          nodesConnectable={false}
          nodesDraggable={false}
          panOnDrag={true}
          zoomOnScroll={false}
          preventScrolling={true}
        >
          <Background color="#1f2430" gap={16} size={1} />
          <Controls className="bg-cyber-card border border-cyber-border text-cyber-text rounded-md [&_button]:border-cyber-border [&_button]:bg-cyber-card [&_button]:text-cyber-text hover:[&_button]:bg-cyber-bg focus:[&_button]:outline-none" />
        </ReactFlow>

        {/* Floating Legends */}
        <div className="absolute bottom-2 left-2 bg-cyber-card/90 border border-cyber-border/80 px-2 py-1.5 rounded text-[8px] font-mono text-cyber-muted flex flex-col gap-1 pointer-events-none">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-0.5 bg-cyber-accent" />
            <span>CRITICAL PATH DEPENDENCY</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-0.5 bg-cyber-info" />
            <span>COMPLETED DOWNSTREAM CONNECTION</span>
          </div>
        </div>
      </div>
    </div>
  );
};
