import React, { useState } from 'react';
import { Brain, AlertCircle, CheckCircle, Clock, XCircle, User, ChevronDown, ChevronRight, Zap } from 'lucide-react';
import { ErrorCase } from '../../services/apiService';

interface DecisionPanelProps {
  pendingCases: ErrorCase[];
  resolvedCases: ErrorCase[];
  onSimulateError: (lineId: number, stationId: number) => void;
}

const DecisionPanel: React.FC<DecisionPanelProps> = ({
  pendingCases,
  resolvedCases,
  onSimulateError,
}) => {
  const [expandedCase, setExpandedCase] = useState<string | null>(null);
  const [showSimulator, setShowSimulator] = useState(false);
  const [selectedLine, setSelectedLine] = useState(2); // Default to Line B
  const [selectedStation, setSelectedStation] = useState(3); // Default to Avionics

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
      case 'PROCEED': return <CheckCircle className="w-4 h-4" />;
      case 'STOP': return <XCircle className="w-4 h-4" />;
      case 'RETRY': return <Clock className="w-4 h-4" />;
      case 'HUMAN_REQUIRED': return <User className="w-4 h-4" />;
      default: return <AlertCircle className="w-4 h-4" />;
    }
  };

  const getProblemTypeDisplay = (type: string) => {
    const types: Record<string, string> = {
      'defect_detected': 'Defect Detected',
      'collision_risk': 'Collision Risk',
      'quality_check': 'Quality Check',
      'ambiguous_state': 'Ambiguous State',
    };
    return types[type] || type;
  };

  const getStationName = (stationId: number) => {
    const names = ['Frame Fab', 'Structure', 'Avionics', 'Payload', 'TVAC', 'QA'];
    return names[stationId - 1] || `Station ${stationId}`;
  };

  const getLineName = (lineId: number) => {
    return ['A', 'B', 'C'][lineId - 1] || `Line ${lineId}`;
  };

  return (
    <div className="w-96 bg-gray-900/50 backdrop-blur-sm border-l border-gray-800 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 bg-gray-900 border-b border-gray-800">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Brain className="w-4 h-4 text-purple-400" />
            Intent Decisions
          </h2>
          <button
            onClick={() => setShowSimulator(!showSimulator)}
            className="px-2 py-1 bg-blue-600 hover:bg-blue-500 text-white text-[9px] font-bold uppercase tracking-wider rounded transition-colors"
          >
            Simulate Error
          </button>
        </div>
      </div>

      {/* Error Simulator */}
      {showSimulator && (
        <div className="px-4 py-3 bg-gray-950/50 border-b border-gray-800">
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Demo: Trigger Error</div>

          <div className="space-y-2">
            <div>
              <label className="text-[9px] text-gray-500 mb-1 block">Production Line</label>
              <select
                value={selectedLine}
                onChange={(e) => setSelectedLine(parseInt(e.target.value))}
                className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white"
              >
                <option value={1}>Line A</option>
                <option value={2}>Line B (Recommended)</option>
                <option value={3}>Line C</option>
              </select>
            </div>

            <div>
              <label className="text-[9px] text-gray-500 mb-1 block">Station</label>
              <select
                value={selectedStation}
                onChange={(e) => setSelectedStation(parseInt(e.target.value))}
                className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white"
              >
                <option value={1}>1 - Frame Fabrication</option>
                <option value={2}>2 - Structural Assembly</option>
                <option value={3}>3 - Avionics (Recommended)</option>
                <option value={4}>4 - Payload Installation</option>
                <option value={5}>5 - Thermal Vacuum</option>
                <option value={6}>6 - Quality Assurance</option>
              </select>
            </div>

            <button
              onClick={() => {
                onSimulateError(selectedLine, selectedStation);
                setShowSimulator(false);
              }}
              className="w-full bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wider py-2 rounded transition-colors flex items-center justify-center gap-2"
            >
              <AlertCircle className="w-3 h-3" />
              Trigger Defect Detection
            </button>
          </div>
        </div>
      )}

      {/* Pending Cases */}
      {pendingCases.length > 0 && (
        <div className="border-b border-gray-800 bg-amber-950/10">
          <div className="px-4 py-2 bg-amber-900/20 border-b border-amber-800/30">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-2">
                <AlertCircle className="w-3 h-3 animate-pulse" />
                Pending Decisions
              </h3>
              <span className="px-2 py-0.5 bg-amber-900/50 border border-amber-700 rounded text-[9px] text-amber-300 font-bold">
                {pendingCases.length}
              </span>
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto">
            {pendingCases.map((errorCase) => (
              <div
                key={errorCase.case_id}
                className="px-4 py-3 border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors"
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="text-xs font-bold text-white mb-1">
                      Line {getLineName(errorCase.line_id)} - {getStationName(errorCase.station_id)}
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {getProblemTypeDisplay(errorCase.problem_type)}
                    </div>
                  </div>
                  <div className="px-2 py-1 bg-amber-900/30 border border-amber-800 rounded">
                    <Clock className="w-3 h-3 text-amber-400 animate-pulse" />
                  </div>
                </div>
                <div className="text-[9px] text-gray-500 font-mono">
                  {errorCase.case_id}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Resolved Cases */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-4 py-2 bg-gray-900/50 border-b border-gray-800 sticky top-0">
          <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
            <CheckCircle className="w-3 h-3" />
            Resolved Cases
          </h3>
        </div>

        {resolvedCases.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Brain className="w-8 h-8 text-gray-700 mx-auto mb-2" />
            <div className="text-[10px] text-gray-500">
              No decisions yet
            </div>
            <div className="text-[9px] text-gray-600 mt-1">
              Trigger an error to see intent decisions
            </div>
          </div>
        ) : (
          <div className="space-y-0">
            {resolvedCases.map((errorCase) => {
              const isExpanded = expandedCase === errorCase.case_id;
              const decision = errorCase.decision;

              return (
                <div
                  key={errorCase.case_id}
                  className="border-b border-gray-800/50"
                >
                  {/* Case Header - Clickable */}
                  <div
                    onClick={() => setExpandedCase(isExpanded ? null : errorCase.case_id)}
                    className="px-4 py-3 hover:bg-gray-800/30 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <div className="text-xs font-bold text-white mb-1 flex items-center gap-2">
                          {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                          Line {getLineName(errorCase.line_id)} - {getStationName(errorCase.station_id)}
                        </div>
                        <div className="text-[10px] text-gray-400">
                          {getProblemTypeDisplay(errorCase.problem_type)}
                        </div>
                      </div>

                      {decision && (
                        <div className={`px-2 py-1 border rounded flex items-center gap-1 ${getDecisionColor(decision.decision)}`}>
                          {getDecisionIcon(decision.decision)}
                          <span className="text-[9px] font-bold">{decision.decision}</span>
                        </div>
                      )}
                    </div>

                    {/* Metrics Row */}
                    {decision && (
                      <div className="flex items-center gap-4 mt-2">
                        <div className="flex items-center gap-1">
                          <Zap className="w-3 h-3 text-purple-400" />
                          <span className="text-[9px] text-gray-500">
                            {errorCase.latency_ms?.toFixed(0) || 'N/A'}ms
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Brain className="w-3 h-3 text-blue-400" />
                          <span className="text-[9px] text-gray-500">
                            {(decision.confidence * 100).toFixed(0)}% confident
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && decision && (
                    <div className="px-4 pb-3 bg-gray-950/30 border-t border-gray-800/50">
                      <div className="space-y-2 pt-3">
                        {/* Model Prediction */}
                        <div>
                          <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">Model Prediction</div>
                          <div className="text-[10px] text-white font-mono bg-gray-900/50 px-2 py-1 rounded">
                            {decision.model_prediction}
                          </div>
                        </div>

                        {/* Reasoning */}
                        <div>
                          <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">AI Reasoning</div>
                          <div className="text-[10px] text-gray-300 bg-gray-900/50 px-2 py-1.5 rounded leading-relaxed">
                            {decision.reasoning}
                          </div>
                        </div>

                        {/* Confidence Score */}
                        <div>
                          <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">Confidence Score</div>
                          <div className="bg-gray-900/50 rounded p-2">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[10px] text-gray-400">{(decision.confidence * 100).toFixed(1)}%</span>
                              <span className={`text-[9px] font-bold ${decision.confidence >= 0.7 ? 'text-green-400' : 'text-amber-400'}`}>
                                {decision.confidence >= 0.7 ? 'HIGH' : 'LOW'}
                              </span>
                            </div>
                            <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all ${decision.confidence >= 0.7 ? 'bg-green-500' : 'bg-amber-500'}`}
                                style={{ width: `${decision.confidence * 100}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Timestamp */}
                        <div className="text-[9px] text-gray-600 font-mono pt-2 border-t border-gray-800">
                          {new Date(decision.timestamp).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer - Key Hackathon Point */}
      <div className="px-4 py-3 bg-gradient-to-t from-purple-950/30 to-transparent border-t border-purple-800/30">
        <div className="text-center">
          <div className="text-[10px] text-purple-400 font-bold uppercase tracking-widest mb-1">
            From Brain to Robot
          </div>
          <div className="text-[8px] text-gray-500">
            High-level intent → Machine action at 50-100ms
          </div>
        </div>
      </div>
    </div>
  );
};

export default DecisionPanel;
