import React from 'react';
import { Cpu, HardDrive, Power, RefreshCw, ShieldCheck, Sparkles, UploadCloud, Wand2 } from 'lucide-react';
import { REALDEPTH_ROUTE_DEFINITIONS } from '../../lib/realDepthConfig';

function RouteBadge({ active = false, available = false, label = '', description = '' }) {
  return (
    <div className={`rounded-[8px] border px-3 py-2 ${active ? 'border-[#55ffd0] bg-[#0e2324]' : 'border-[#1d2427] bg-[#0f1214]'}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold text-[#e4ebea]">{label}</div>
          <div className="text-[10px] text-[#788385] mt-1">{description}</div>
        </div>
        <span className={`text-[9px] uppercase tracking-[0.18em] ${available ? 'text-[#7dff9c]' : 'text-[#a26b6b]'}`}>
          {available ? 'Ready' : 'Offline'}
        </span>
      </div>
    </div>
  );
}

export function RealDepthWorkspace({
  title = 'RealDepth AI',
  subtitle = 'Powered By RealDepth AI · RealDepth Technology',
  models = [],
  routes = {},
  system = null,
  tasks = [],
  lastDirectorResult = null,
  preferredRoute = 'local',
  onRefresh,
  onAnalyze,
  onInstallModel,
  onVerifyModel,
  onUpdateModel,
  onRemoveModel,
  onSetPreferredRoute,
  onRunTask,
  powerMode = false,
}) {
  const visibleTasks = tasks.slice(0, 6);
  const routeCards = [
    { ...REALDEPTH_ROUTE_DEFINITIONS.local, available: true },
    { ...REALDEPTH_ROUTE_DEFINITIONS.powerUp, available: Boolean(routes.powerUp) },
    { ...REALDEPTH_ROUTE_DEFINITIONS.cloud, available: Boolean(routes.cloud) },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar bg-[#090b0c]">
      <div className="max-w-[1540px] mx-auto px-8 py-8 space-y-6">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-[10px] uppercase tracking-[0.28em] text-[#55ffd0] font-semibold">{title}</div>
            <div className="mt-3 text-[30px] leading-none font-semibold text-[#e8edf0]">
              {powerMode ? 'Power Up Router' : 'RealDepth AI Manager'}
            </div>
            <div className="mt-2 text-[12px] text-[#5f6a6d]">{subtitle}</div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onAnalyze} className="h-9 px-3 text-[11px] text-[#d8dddd] flex items-center gap-2">
              <Cpu size={14} />
              Analyze
            </button>
            <button onClick={onRefresh} className="h-9 px-3 text-[11px] text-[#d8dddd] flex items-center gap-2">
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>
        </div>

        <div className="grid grid-cols-[1.15fr_0.85fr] gap-4">
          <div className="rounded-[12px] border border-[#161b1d] bg-[#0d1011] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#171c1e] flex items-center justify-between">
              <div className="text-[11px] uppercase tracking-[0.22em] text-[#4d5659]">Model Download Manager</div>
              <div className="text-[10px] text-[#6d787a]">{models.filter((item) => item.installed).length}/{models.length} installed</div>
            </div>
            <div className="divide-y divide-[#15191b]">
              {models.map((model) => (
                <div key={model.id} className="px-4 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[#dfe5e7] truncate">{model.displayName}</div>
                    <div className="mt-1 text-[10px] text-[#515c5f]">
                      {model.status} · {model.sizeLabel} · {model.sizeOnDisk}
                    </div>
                    {model.error ? (
                      <div className="mt-1 text-[10px] text-[#ef9a9a] truncate">{model.error}</div>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!model.installed ? (
                      <button onClick={() => onInstallModel?.(model.id)} className="h-7 px-3 text-[10px] text-[#0b1211] bg-[#d7dcde]">Download</button>
                    ) : (
                      <>
                        <button onClick={() => onVerifyModel?.(model.id)} className="h-7 px-3 text-[10px] text-[#d8dddd]">Verify</button>
                        <button onClick={() => onUpdateModel?.(model.id)} className="h-7 px-3 text-[10px] text-[#d8dddd]">Update</button>
                        <button onClick={() => onRemoveModel?.(model.id)} className="h-7 px-3 text-[10px] text-[#efb0b0]">Remove</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[12px] border border-[#161b1d] bg-[#0d1011] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#171c1e] text-[11px] uppercase tracking-[0.22em] text-[#4d5659]">AI Router</div>
            <div className="p-4 space-y-3">
              {routeCards.map((route) => (
                <button key={route.id} onClick={() => onSetPreferredRoute?.(route.id)} className="w-full text-left">
                  <RouteBadge
                    active={preferredRoute === route.id}
                    available={route.available}
                    label={route.label}
                    description={route.description}
                  />
                </button>
              ))}
              <div className="rounded-[8px] border border-[#1d2427] bg-[#0f1214] px-3 py-3 text-[10px] text-[#7f8a8c] leading-5">
                Local is always first. Power Up and RealDepth Cloud are only used after explicit approval.
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[0.95fr_1.05fr] gap-4">
          <div className="rounded-[12px] border border-[#161b1d] bg-[#0d1011] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#171c1e] text-[11px] uppercase tracking-[0.22em] text-[#4d5659]">System Analysis</div>
            <div className="p-4 grid grid-cols-2 gap-3 text-[11px]">
              <div className="rounded-[8px] border border-[#1a2022] bg-[#0f1214] p-3">
                <div className="flex items-center gap-2 text-[#8a9494]"><Cpu size={14} /> CPU</div>
                <div className="mt-2 text-[#e4ebea] font-medium">{system?.cpu?.model || 'Not analyzed yet'}</div>
                <div className="mt-1 text-[#697476]">{system?.cpu?.cores || 0} cores</div>
              </div>
              <div className="rounded-[8px] border border-[#1a2022] bg-[#0f1214] p-3">
                <div className="flex items-center gap-2 text-[#8a9494]"><Sparkles size={14} /> GPU</div>
                <div className="mt-2 text-[#e4ebea] font-medium">{system?.gpu?.name || 'Not analyzed yet'}</div>
                <div className="mt-1 text-[#697476]">VRAM {system?.gpu?.vramGB || 0} GB</div>
              </div>
              <div className="rounded-[8px] border border-[#1a2022] bg-[#0f1214] p-3">
                <div className="flex items-center gap-2 text-[#8a9494]"><HardDrive size={14} /> Storage</div>
                <div className="mt-2 text-[#e4ebea] font-medium">Write {system?.storage?.writeMBps || 0} MB/s</div>
                <div className="mt-1 text-[#697476]">Read {system?.storage?.readMBps || 0} MB/s</div>
              </div>
              <div className="rounded-[8px] border border-[#1a2022] bg-[#0f1214] p-3">
                <div className="flex items-center gap-2 text-[#8a9494]"><ShieldCheck size={14} /> Timeline</div>
                <div className="mt-2 text-[#e4ebea] font-medium">{system?.timeline?.clipCount || 0} clips</div>
                <div className="mt-1 text-[#697476]">Complexity {system?.timeline?.complexityScore || 1}</div>
              </div>
              <div className="col-span-2 rounded-[8px] border border-[#1a2022] bg-[#0f1214] p-3">
                <div className="flex items-center gap-2 text-[#8a9494]"><Power size={14} /> Estimated Processing Time</div>
                <div className="mt-3 grid grid-cols-3 gap-3">
                  <div>
                    <div className="text-[#697476] text-[10px]">Local</div>
                    <div className="text-[#e4ebea] font-medium">{system?.estimates?.localMinutes || '—'} min</div>
                  </div>
                  <div>
                    <div className="text-[#697476] text-[10px]">Power Up</div>
                    <div className="text-[#e4ebea] font-medium">{system?.estimates?.powerUpMinutes || '—'} min</div>
                  </div>
                  <div>
                    <div className="text-[#697476] text-[10px]">Cloud</div>
                    <div className="text-[#e4ebea] font-medium">{system?.estimates?.cloudMinutes || '—'} min</div>
                  </div>
                </div>
              </div>
              {(system?.warnings || []).length ? (
                <div className="col-span-2 rounded-[8px] border border-[#3a2f1d] bg-[#16120d] px-3 py-3 text-[10px] text-[#d7c08a] leading-5">
                  {(system.warnings || []).join(' ')}
                </div>
              ) : null}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-[12px] border border-[#161b1d] bg-[#0d1011] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#171c1e] flex items-center justify-between">
                <div className="text-[11px] uppercase tracking-[0.22em] text-[#4d5659]">Quick Tasks</div>
                <div className="text-[10px] text-[#697476]">CutX AI actions</div>
              </div>
              <div className="p-4 grid grid-cols-2 gap-3">
                <button onClick={() => onRunTask?.('sceneDetect')} className="h-10 px-3 text-[11px] text-[#d8dddd] flex items-center justify-center gap-2">
                  <Wand2 size={14} />
                  Scene Detection
                </button>
                <button onClick={() => onRunTask?.('subtitleGenerate')} className="h-10 px-3 text-[11px] text-[#d8dddd] flex items-center justify-center gap-2">
                  <UploadCloud size={14} />
                  Generate Subtitles
                </button>
                <button onClick={() => onRunTask?.('dialogueCleanup')} className="h-10 px-3 text-[11px] text-[#d8dddd]">Dialogue Cleanup</button>
                <button onClick={() => onRunTask?.('voiceIsolation')} className="h-10 px-3 text-[11px] text-[#d8dddd]">Voice Isolation</button>
                <button onClick={() => onRunTask?.('directorSuggest')} className="h-10 px-3 text-[11px] text-[#d8dddd]">Timeline Suggestions</button>
                <button onClick={() => onRunTask?.('autoRoughCut')} className="h-10 px-3 text-[11px] text-[#0b1211] bg-[#d7dcde]">Auto Rough Cut</button>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#161b1d] bg-[#0d1011] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#171c1e] text-[11px] uppercase tracking-[0.22em] text-[#4d5659]">Task Activity</div>
              <div className="p-4 space-y-2">
                {!visibleTasks.length ? (
                  <div className="text-[11px] text-[#697476]">No RealDepth tasks yet.</div>
                ) : visibleTasks.map((task) => (
                  <div key={task.id} className="rounded-[8px] border border-[#1a2022] bg-[#0f1214] px-3 py-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] text-[#e4ebea] truncate">{task.label || task.taskType}</div>
                        <div className="mt-1 text-[10px] text-[#697476] truncate">{task.message || task.route || 'Local'}</div>
                      </div>
                      <div className="text-[10px] text-[#8a9494]">{Math.round(Number(task.progress) || 0)}%</div>
                    </div>
                    <div className="mt-2 h-[4px] rounded-full bg-[#161a1c] overflow-hidden">
                      <div className="h-full rounded-full bg-[linear-gradient(90deg,#7dff9c_0%,#5ed8d0_100%)]" style={{ width: `${Math.max(4, Number(task.progress) || 0)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {lastDirectorResult ? (
              <div className="rounded-[12px] border border-[#161b1d] bg-[#0d1011] overflow-hidden">
                <div className="px-4 py-3 border-b border-[#171c1e] text-[11px] uppercase tracking-[0.22em] text-[#4d5659]">Director Notes</div>
                <div className="p-4 space-y-2 text-[11px] text-[#d7dcde]">
                  <div>{lastDirectorResult.summary || 'No summary available.'}</div>
                  {(lastDirectorResult.notes || []).slice(0, 4).map((note) => (
                    <div key={note} className="text-[#8a9494]">- {note}</div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
