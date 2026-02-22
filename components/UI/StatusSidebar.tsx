import React from 'react';
import { Activity, Zap, Brain, TrendingUp, AlertTriangle } from 'lucide-react';
import { SystemStats, LineStatus } from '../../services/apiService';
import { FactoryState } from '../../types';

interface StatusSidebarProps {
  factory: FactoryState;
  stats: SystemStats | null;
  lineStatuses: LineStatus[];
  isBackendConnected: boolean;
}

const StatusSidebar: React.FC<StatusSidebarProps> = ({
  factory,
  stats,
  lineStatuses,
  isBackendConnected,
}) => {
  const getStationName = (stationId: number): string => {
    const names = ['Frame', 'Structure', 'Avionics', 'Payload', 'TVAC', 'QA'];
    return names[stationId] || 'Unknown';
  };

  const getStationStatus = (lineId: number, stationId: number): 'IDLE' | 'WORKING' | 'DONE' => {
    return factory.lines[lineId].stations[stationId] || 'IDLE';
  };

  return (
    <div className="w-64 bg-gray-900/50 backdrop-blur-sm border-l border-gray-800 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-3 py-3 bg-gray-900 border-b border-gray-800">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-3 h-3 text-blue-400" />
            Production Monitor
          </h2>
          <div className={`w-2 h-2 rounded-full ${isBackendConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}
               title={isBackendConnected ? 'Backend Connected' : 'Backend Offline'} />
        </div>
      </div>

      {/* System Metrics */}
      {stats && (
        <div className="px-3 py-3 bg-gray-950/50 border-b border-gray-800">
          <div className="grid grid-cols-2 gap-2">
            {/* Robots Supervised */}
            <div className="bg-blue-950/30 border border-blue-800/50 rounded-lg p-2">
              <div className="flex items-center gap-1 mb-1">
                <Brain className="w-3 h-3 text-blue-400" />
                <span className="text-[8px] text-gray-400 uppercase tracking-wider">Robots</span>
              </div>
              <div className="text-2xl font-bold text-blue-400">{stats.robots_supervised}</div>
              <div className="text-[7px] text-gray-500 mt-0.5">Supervised</div>
            </div>

            {/* Average Latency */}
            <div className="bg-purple-950/30 border border-purple-800/50 rounded-lg p-2">
              <div className="flex items-center gap-1 mb-1">
                <Zap className="w-3 h-3 text-purple-400" />
                <span className="text-[8px] text-gray-400 uppercase tracking-wider">Latency</span>
              </div>
              <div className="text-2xl font-bold text-purple-400">{stats.average_latency_ms.toFixed(0)}<span className="text-xs">ms</span></div>
              <div className="text-[7px] text-gray-500 mt-0.5">Avg Response</div>
            </div>

            {/* Confidence */}
            <div className="bg-green-950/30 border border-green-800/50 rounded-lg p-2">
              <div className="flex items-center gap-1 mb-1">
                <TrendingUp className="w-3 h-3 text-green-400" />
                <span className="text-[8px] text-gray-400 uppercase tracking-wider">Confidence</span>
              </div>
              <div className="text-2xl font-bold text-green-400">{(stats.average_confidence * 100).toFixed(0)}<span className="text-xs">%</span></div>
              <div className="text-[7px] text-gray-500 mt-0.5">ML Accuracy</div>
            </div>

            {/* Pending Decisions */}
            <div className={`${stats.pending_decisions > 0 ? 'bg-amber-950/30 border-amber-800/50' : 'bg-gray-950/30 border-gray-800/50'} border rounded-lg p-2`}>
              <div className="flex items-center gap-1 mb-1">
                <AlertTriangle className={`w-3 h-3 ${stats.pending_decisions > 0 ? 'text-amber-400' : 'text-gray-500'}`} />
                <span className="text-[8px] text-gray-400 uppercase tracking-wider">Pending</span>
              </div>
              <div className={`text-2xl font-bold ${stats.pending_decisions > 0 ? 'text-amber-400' : 'text-gray-500'}`}>{stats.pending_decisions}</div>
              <div className="text-[7px] text-gray-500 mt-0.5">Decisions</div>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="mt-2 pt-2 border-t border-gray-800 flex justify-between text-[9px]">
            <div>
              <span className="text-gray-500">Cases:</span>
              <span className="ml-1 text-white font-bold">{stats.resolved_cases}/{stats.total_cases}</span>
            </div>
            <div>
              <span className="text-gray-500">Uptime:</span>
              <span className="ml-1 text-white font-bold">{Math.floor(stats.uptime_seconds / 60)}m</span>
            </div>
          </div>
        </div>
      )}

      {/* Production Lines */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-3 py-2 bg-gray-900/50 border-b border-gray-800">
          <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Production Lines</h3>
        </div>

        {/* Line A, B, C */}
        {factory.lines.map((line, lineIdx) => {
          const lineName = ['A', 'B', 'C'][lineIdx];
          const lineStatus = lineStatuses.find(ls => ls.line_id === lineIdx + 1);
          const isActive = line.conveyorPos > 0;
          const progress = line.conveyorPos;

          return (
            <div key={lineIdx} className="border-b border-gray-800 bg-gray-950/30">
              {/* Line Header */}
              <div className="px-3 py-2 bg-gray-900/50 border-b border-gray-800/50">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-green-500 animate-pulse' : 'bg-gray-600'}`} />
                    <span className="text-sm font-bold text-white">Line {lineName}</span>
                  </div>
                  {lineStatus && lineStatus.active_cases > 0 && (
                    <span className="px-1.5 py-0.5 bg-amber-900/50 border border-amber-700 rounded text-[8px] text-amber-300 font-bold">
                      {lineStatus.active_cases} ALERT{lineStatus.active_cases > 1 ? 'S' : ''}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400">Progress</span>
                  <span className="text-sm font-bold text-blue-400">
                    {progress}%
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="mt-2 h-1 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${isActive ? 'bg-blue-500' : 'bg-gray-600'}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              {/* Stations */}
              <div className="px-3 py-2 space-y-1">
                {line.stations.map((status, stationIdx) => {
                  const stationName = getStationName(stationIdx);
                  const isCurrentStation = Math.floor(progress / 20) === stationIdx;

                  return (
                    <div
                      key={stationIdx}
                      className={`flex items-center justify-between p-1.5 rounded transition-colors ${
                        isCurrentStation ? 'bg-blue-950/30 border border-blue-800/50' : 'bg-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] text-gray-500 font-mono w-2">{stationIdx + 1}</span>
                        <span className="text-xs text-gray-300 font-medium">{stationName}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className={`w-1.5 h-1.5 rounded-full ${
                          status === 'WORKING' ? 'bg-blue-400 animate-pulse' :
                          status === 'DONE' ? 'bg-green-500' :
                          'bg-gray-600'
                        }`} />
                        <span className={`text-[8px] font-bold tracking-wider ${
                          status === 'WORKING' ? 'text-blue-400' :
                          status === 'DONE' ? 'text-green-500' :
                          'text-gray-600'
                        }`}>
                          {status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Satellite Stage */}
              <div className="px-3 pb-2">
                <div className="bg-gray-900/50 border border-gray-800 rounded p-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-gray-400 uppercase tracking-wider">Build Stage</span>
                    <span className="text-sm font-bold text-white">{line.satelliteStage}/5</span>
                  </div>
                  <div className="mt-1.5 flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((stage) => (
                      <div
                        key={stage}
                        className={`flex-1 h-1.5 rounded-full ${
                          line.satelliteStage >= stage ? 'bg-blue-500' : 'bg-gray-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer - One-to-Many Supervision Message */}
      <div className="px-3 py-3 bg-gradient-to-t from-blue-950/30 to-transparent border-t border-blue-800/30">
        <div className="text-center">
          <div className="text-[9px] text-blue-400 font-bold uppercase tracking-widest mb-1">
            Intent-Level Supervision
          </div>
          <div className="text-[8px] text-gray-500">
            One supervisor → {stats?.robots_supervised || 12} robots at machine speed
          </div>
        </div>
      </div>
    </div>
  );
};

export default StatusSidebar;
