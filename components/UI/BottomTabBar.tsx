import React, { useState } from 'react';
import { ErrorCase } from '../../services/apiService';

interface BottomTabBarProps {
  systemLog: string[];
  pendingCases: ErrorCase[];
  resolvedCases: ErrorCase[];
  onSimulateError: (lineId: number, stationId: number) => void;
  onResetPending: () => void;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  systemLog,
  pendingCases,
  resolvedCases,
  onSimulateError,
  onResetPending,
}) => {
  const [activeTab, setActiveTab] = useState<'log' | 'decisions'>('log');
  const [selectedLine, setSelectedLine] = useState(0);
  const [selectedStation, setSelectedStation] = useState(0);
  const [expandedCase, setExpandedCase] = useState<string | null>(null);

  const getDecisionColor = (decision: string) => {
    switch (decision) {
      case 'PROCEED': return 'text-green-400 bg-green-950/30 border-green-800';
      case 'STOP': return 'text-red-400 bg-red-950/30 border-red-800';
      case 'RETRY': return 'text-blue-400 bg-blue-950/30 border-blue-800';
      case 'SKIP': return 'text-purple-400 bg-purple-950/30 border-purple-800';
      case 'HUMAN_REQUIRED': return 'text-amber-400 bg-amber-950/30 border-amber-800';
      default: return 'text-gray-400 bg-gray-950/30 border-gray-800';
    }
  };

  const getDecisionIcon = (decision: string) => {
    switch (decision) {
      case 'PROCEED': return '✓';
      case 'STOP': return '✕';
      case 'RETRY': return '↻';
      case 'SKIP': return '⇢';
      case 'HUMAN_REQUIRED': return '⚠';
      default: return '?';
    }
  };

  return (
    <div className="h-64 bg-slate-950/95 backdrop-blur-sm border-t border-blue-900/30 shadow-2xl">
      {/* Tab Headers */}
      <div className="flex border-b border-blue-900/30">
        <button
          onClick={() => setActiveTab('log')}
          className={`px-6 py-3 text-sm font-semibold transition-all ${
            activeTab === 'log'
              ? 'text-blue-400 border-b-2 border-blue-500 bg-blue-950/30'
              : 'text-gray-400 hover:text-gray-200'
          }`}
        >
          📊 System Log
        </button>
        <button
          onClick={() => setActiveTab('decisions')}
          className={`px-6 py-3 text-sm font-semibold transition-all ${
            activeTab === 'decisions'
              ? 'text-blue-400 border-b-2 border-blue-500 bg-blue-950/30'
              : 'text-gray-400 hover:text-gray-200'
          }`}
        >
          🧠 Intent Decisions {pendingCases.length > 0 && (
            <span className="ml-2 px-2 py-0.5 text-xs bg-amber-500/20 text-amber-400 rounded-full">
              {pendingCases.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab Content */}
      <div className="h-[calc(100%-49px)] overflow-hidden">
        {activeTab === 'log' ? (
          /* System Log Tab */
          <div className="h-full overflow-y-auto p-4 space-y-1 font-mono text-xs">
            {systemLog.length === 0 ? (
              <div className="text-gray-500 text-center py-8">
                No system logs yet...
              </div>
            ) : (
              systemLog.slice().reverse().map((log, idx) => (
                <div key={idx} className="text-gray-300 hover:bg-slate-900/50 px-2 py-1 rounded">
                  <span className="text-blue-400">[{new Date().toLocaleTimeString()}]</span> {log}
                </div>
              ))
            )}
          </div>
        ) : (
          /* Intent Decisions Tab */
          <div className="h-full overflow-y-auto p-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Left: Error Simulator + Pending */}
              <div className="space-y-4">
                {/* Error Simulator */}
                <div className="bg-slate-900/50 border border-blue-900/30 rounded-lg p-4">
                  <h3 className="text-sm font-semibold text-blue-400 mb-3 flex items-center gap-2">
                    ⚡ Error Simulator
                  </h3>
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-gray-400 block mb-1">Production Line</label>
                        <select
                          value={selectedLine}
                          onChange={(e) => setSelectedLine(Number(e.target.value))}
                          className="w-full px-2 py-1 text-xs bg-slate-950 border border-blue-900/30 rounded text-gray-200"
                        >
                          <option value={0}>Line A</option>
                          <option value={1}>Line B</option>
                          <option value={2}>Line C</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-gray-400 block mb-1">Station</label>
                        <select
                          value={selectedStation}
                          onChange={(e) => setSelectedStation(Number(e.target.value))}
                          className="w-full px-2 py-1 text-xs bg-slate-950 border border-blue-900/30 rounded text-gray-200"
                        >
                          <option value={0}>Frame</option>
                          <option value={1}>Structure</option>
                          <option value={2}>Avionics</option>
                          <option value={3}>Payload</option>
                          <option value={4}>TVAC</option>
                          <option value={5}>QA</option>
                        </select>
                      </div>
                    </div>
                    <button
                      onClick={() => onSimulateError(selectedLine, selectedStation)}
                      className="w-full px-3 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded transition-colors"
                    >
                      🔥 Trigger Defect Detection
                    </button>
                  </div>
                </div>

                {/* Pending Cases */}
                <div className="bg-slate-900/50 border border-blue-900/30 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-amber-400">
                      ⏳ Pending Decisions ({pendingCases.length})
                    </h3>
                    {pendingCases.length > 0 && (
                      <button
                        onClick={onResetPending}
                        className="px-2 py-1 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded transition-colors"
                        title="Clear all pending decisions"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  {pendingCases.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-4">No pending cases</p>
                  ) : (
                    <div className="space-y-2">
                      {pendingCases.map((case_item) => (
                        <div key={case_item.case_id} className="bg-amber-950/20 border border-amber-800/50 rounded p-2">
                          <div className="text-xs text-amber-400 font-semibold">
                            Line {String.fromCharCode(65 + case_item.line_id)} - Station {case_item.station_id + 1}
                          </div>
                          <div className="text-xs text-gray-400 mt-1">{case_item.problem_type}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Resolved Cases */}
              <div className="bg-slate-900/50 border border-blue-900/30 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-green-400 mb-3">
                  ✓ Resolved Cases ({resolvedCases.length})
                </h3>
                {resolvedCases.length === 0 ? (
                  <p className="text-xs text-gray-500 text-center py-4">No resolved cases yet</p>
                ) : (
                  <div className="space-y-2">
                    {resolvedCases.map((case_item) => (
                      <div key={case_item.case_id} className="bg-slate-950/50 border border-blue-900/30 rounded">
                        {/* Case Header */}
                        <div
                          className="p-2 cursor-pointer hover:bg-slate-900/50 transition-colors"
                          onClick={() => setExpandedCase(expandedCase === case_item.case_id ? null : case_item.case_id)}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="text-xs font-semibold text-gray-200">
                                Line {String.fromCharCode(65 + case_item.line_id)} - Station {case_item.station_id + 1}
                              </div>
                              <div className="text-xs text-gray-500 mt-0.5">{case_item.problem_type}</div>
                            </div>
                            <div className={`px-2 py-1 rounded text-xs font-semibold border ${getDecisionColor(case_item.decision)}`}>
                              {getDecisionIcon(case_item.decision)} {case_item.decision}
                            </div>
                          </div>
                        </div>

                        {/* Expanded Details */}
                        {expandedCase === case_item.case_id && (
                          <div className="px-2 pb-2 space-y-2 border-t border-blue-900/30">
                            <div className="pt-2">
                              <div className="text-xs text-gray-400">Confidence</div>
                              <div className="flex items-center gap-2 mt-1">
                                <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full ${
                                      case_item.confidence >= 70 ? 'bg-green-500' : 'bg-amber-500'
                                    }`}
                                    style={{ width: `${case_item.confidence}%` }}
                                  />
                                </div>
                                <span className="text-xs font-semibold text-gray-200">
                                  {case_item.confidence.toFixed(0)}%
                                </span>
                              </div>
                            </div>
                            <div>
                              <div className="text-xs text-gray-400">Model Prediction</div>
                              <div className="text-xs text-gray-200 mt-1">{case_item.model_prediction}</div>
                            </div>
                            <div>
                              <div className="text-xs text-gray-400">AI Reasoning</div>
                              <div className="text-xs text-gray-300 mt-1 italic">{case_item.reasoning}</div>
                            </div>
                            {case_item.latency_ms !== undefined && (
                              <div>
                                <div className="text-xs text-gray-400">Latency</div>
                                <div className="text-xs text-blue-400 font-semibold mt-1">
                                  {case_item.latency_ms.toFixed(0)}ms
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
