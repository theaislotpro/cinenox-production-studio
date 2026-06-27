import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Film,
  FolderOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';

function frameTimecode(frame = 0, fps = 24) {
  const rate = Math.max(1, Number(fps) || 24);
  const value = Math.max(0, Math.round(Number(frame) || 0));
  const totalSeconds = Math.floor(value / rate);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const frames = value % Math.round(rate);
  return [hours + 1, minutes, seconds, frames].map((part) => String(part).padStart(2, '0')).join(':');
}

function statusLabel(status = 'Waiting') {
  if (status === 'Complete') return 'Completed';
  if (status === 'Canceled') return 'Cancelled';
  return status;
}

function statusColor(status = '') {
  if (status === 'Complete') return '#62c98f';
  if (status === 'Failed') return '#e56d72';
  if (status === 'Canceled') return '#8d929a';
  if (status === 'Paused') return '#e0b15c';
  if (status === 'Rendering') return '#62a8df';
  return '#aeb3bc';
}

const RANGE_OPTIONS = [
  ['current', 'Entire Timeline'],
  ['in-out', 'In To Out'],
  ['selected-clips', 'Selected Clips'],
  ['selected-range', 'Selected Range'],
  ['markers', 'Markers'],
  ['chapters', 'Chapters'],
];

export function FirstCopyWorkspace({
  project,
  jobs = [],
  format,
  codec,
  codecOptions = [],
  formats = [],
  scope,
  outputFolder,
  preview,
  onFormatChange,
  onCodecChange,
  onScopeChange,
  onChooseFolder,
  onAddJob,
  onCancelJob,
  onPauseJob,
  onResumeJob,
  onRemoveJob,
  onDuplicateJob,
  onMoveJob,
  onRevealJob,
  onRenderAll,
}) {
  const [selectedJobId, setSelectedJobId] = useState(null);
  const timeline = project?.timeline || {};
  const fps = Math.max(1, Number(timeline.frameRate || project?.settings?.frameRate) || 24);
  const tracks = Array.isArray(timeline.tracks) ? timeline.tracks : [];
  const timelineFrames = Math.max(1, ...tracks.flatMap((track) => (track.clips || []).map((clip) => clip.startFrame + clip.durationFrames)), 1);
  const inFrame = Number.isFinite(Number(timeline.inFrame)) ? Number(timeline.inFrame) : 0;
  const outFrame = Number.isFinite(Number(timeline.outFrame)) ? Number(timeline.outFrame) : timelineFrames;
  const selectedJob = jobs.find((job) => job.id === selectedJobId) || jobs[0] || null;
  const resolution = project?.settings?.resolution || { width: 3840, height: 2160 };
  const activeCount = jobs.filter((job) => ['Queued', 'Rendering', 'Retrying', 'Paused'].includes(job.status)).length;
  const videoTracks = useMemo(() => tracks.filter((track) => track.type === 'video'), [tracks]);
  const audioTracks = useMemo(() => tracks.filter((track) => track.type === 'audio'), [tracks]);

  return (
    <div className="first-copy cutx-surface flex-1 min-h-0 grid grid-cols-[330px_minmax(0,1fr)_330px] bg-[#25262b] text-[#edf4ff] text-[11px] overflow-hidden">
      <aside className="min-h-0 border-r border-[#3b3d44] bg-[#25262b] flex flex-col">
        <div className="h-10 shrink-0 px-3 flex items-center justify-between border-b border-[#3b3d44] bg-[linear-gradient(180deg,#303138_0%,#26272d_100%)]">
          <div className="font-semibold tracking-[0.02em]">First Copy Settings</div>
          <button className="timeline-flat-control h-6 px-2 text-[#c8ccd4]">•••</button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <div className="p-3 border-b border-[#3b3d44]">
            <div className="grid grid-cols-4 gap-2">
              {['Custom', 'H.264', 'H.265', 'ProRes'].map((preset, index) => (
                <button key={preset} className={`h-14 border border-[#3b3d44] bg-[#303138] transition-colors hover:bg-[#363840] ${index === 0 ? 'text-white border-[#66b9df]' : 'text-[#c8ccd4]'}`}>
                  <div className="text-[14px] font-semibold">{preset}</div>
                  <div className="mt-1 text-[9px] text-[#89a0bc]">{index ? 'Master' : 'Custom Export'}</div>
                </button>
              ))}
            </div>
          </div>

          <section className="p-4 space-y-3 border-b border-[#3b3d44]">
            <label className="grid grid-cols-[82px_1fr] items-center gap-2">
              <span className="text-right text-[#c8ccd4]">File Name</span>
              <input readOnly value={timeline.name || 'Timeline 1'} className="h-7 px-2 bg-[#303138] border border-[#3b3d44] text-[#edf4ff] outline-none" />
            </label>
            <div className="grid grid-cols-[82px_1fr] items-center gap-2">
              <span className="text-right text-[#c8ccd4]">Location</span>
              <button onClick={onChooseFolder} className="timeline-flat-control h-7 px-2 bg-[#303138] border border-[#3b3d44] text-left truncate flex items-center gap-2 text-[#edf4ff]">
                <FolderOpen size={12} /> {outputFolder || 'Browse...'}
              </button>
            </div>
          </section>

          <section className="p-4 space-y-3 border-b border-[#3b3d44]">
            <div className="grid grid-cols-3 h-7 border border-[#3b3d44] bg-[#303138]">
              <button className="bg-[#4aa8d8] text-[#071018] font-semibold">Video</button>
              <button className="text-[#c8ccd4] hover:text-white">Audio</button>
              <button className="text-[#c8ccd4] hover:text-white">File</button>
            </div>
            <label className="flex items-center gap-2"><input type="checkbox" defaultChecked /> Export Video</label>
            <label className="grid grid-cols-[82px_1fr] items-center gap-2">
              <span className="text-right text-[#c8ccd4]">Format</span>
              <select value={format} onChange={(event) => onFormatChange?.(event.target.value)} className="h-7 px-2 bg-[#303138] border border-[#3b3d44] text-[#edf4ff]">
                {formats.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="grid grid-cols-[82px_1fr] items-center gap-2">
              <span className="text-right text-[#c8ccd4]">Codec</span>
              <select value={codec} onChange={(event) => onCodecChange?.(event.target.value)} className="h-7 px-2 bg-[#303138] border border-[#3b3d44] text-[#edf4ff]">
                {codecOptions.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 pl-[90px]"><input type="checkbox" defaultChecked /> Hardware acceleration</label>
          </section>

          <section className="p-4 space-y-3 border-b border-[#3b3d44]">
            <div className="grid grid-cols-[82px_1fr] items-center gap-2">
              <span className="text-right text-[#c8ccd4]">Resolution</span>
              <div className="h-7 px-2 bg-[#303138] border border-[#3b3d44] flex items-center">{resolution.width} × {resolution.height}</div>
            </div>
            <div className="grid grid-cols-[82px_1fr] items-center gap-2">
              <span className="text-right text-[#c8ccd4]">Frame rate</span>
              <div className="h-7 px-2 bg-[#303138] border border-[#3b3d44] flex items-center">{fps} fps</div>
            </div>
            <label className="grid grid-cols-[82px_1fr] items-center gap-2">
              <span className="text-right text-[#c8ccd4]">Render</span>
              <select value={scope} onChange={(event) => onScopeChange?.(event.target.value)} className="h-7 px-2 bg-[#303138] border border-[#3b3d44] text-[#edf4ff]">
                {RANGE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2 text-[10px]">
              <div className="bg-[#303138] border border-[#3b3d44] p-2"><span className="text-[#89a0bc]">IN</span><div className="mt-1 font-mono">{frameTimecode(scope === 'current' ? 0 : inFrame, fps)}</div></div>
              <div className="bg-[#303138] border border-[#3b3d44] p-2"><span className="text-[#89a0bc]">OUT</span><div className="mt-1 font-mono">{frameTimecode(scope === 'current' ? timelineFrames : outFrame, fps)}</div></div>
            </div>
          </section>
        </div>
        <div className="h-14 shrink-0 p-3 border-t border-[#3b3d44] bg-[#292a30]">
          <button onClick={() => onAddJob?.(scope)} className="w-full h-8 bg-[#4aa8d8] text-[#071018] font-semibold flex items-center justify-center gap-2 hover:bg-[#63c7f2]">
            <Plus size={14} /> Add Job
          </button>
        </div>
      </aside>

      <main className="min-w-0 min-h-0 grid grid-rows-[40px_minmax(260px,1fr)_108px_230px] bg-[#25262b]">
        <div className="px-4 flex items-center justify-between border-b border-[#3b3d44] bg-[linear-gradient(180deg,#303138_0%,#26272d_100%)]">
          <div className="font-mono text-[#c8cacf]">IN&nbsp;&nbsp; {frameTimecode(inFrame, fps)} &nbsp;&nbsp;&nbsp; OUT&nbsp;&nbsp; {frameTimecode(outFrame, fps)}</div>
          <div className="font-semibold">{timeline.name || 'Timeline 1'} · {frameTimecode(timeline.playheadFrame || 0, fps)}</div>
        </div>
        <div className="min-h-0 bg-[#25262b] p-3">{preview}</div>
        <div className="border-y border-[#3b3d44] bg-[#303138] p-2 overflow-x-auto custom-scrollbar">
          <div className="flex gap-2 min-w-max">
            {(project?.globalMediaPool?.assets || []).filter((asset) => ['video', 'raw'].includes(asset.kind)).slice(0, 10).map((asset, index) => (
              <div key={asset.id} className="w-32">
                <div className="text-[9px] mb-1"><span className="px-1 bg-[#23242a]">{String(index + 1).padStart(2, '0')}</span> {frameTimecode(0, fps)}</div>
                <div className="h-14 border-2 border-[#4f5158] bg-[#141518] flex items-center justify-center overflow-hidden">
                  {asset.thumbnailPath || asset.thumbnail ? <img src={asset.thumbnailPath || asset.thumbnail} className="w-full h-full object-cover" /> : <Film size={20} className="text-[#787b83]" />}
                </div>
                <div className="mt-1 truncate text-[#b9bbc0]">{asset.name}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="min-h-0 bg-[#2c2d33] border-t border-[#3b3d44] overflow-hidden">
          <div className="h-9 px-3 flex items-center justify-between border-b border-[#3b3d44]">
            <div className="text-[18px] font-mono">{frameTimecode(timeline.playheadFrame || 0, fps)}</div>
            <div className="flex items-center gap-2 text-[#c4c6cb]">Render Range: <strong>{RANGE_OPTIONS.find(([value]) => value === scope)?.[1]}</strong></div>
          </div>
          <div className="h-[calc(100%-36px)] overflow-y-auto custom-scrollbar">
            {[...videoTracks, ...audioTracks].map((track) => (
              <div key={track.id} className="h-10 flex border-b border-[#24252a]">
                <div className="w-32 shrink-0 px-2 flex items-center gap-2 bg-[#2b2c32] border-r border-[#3b3d44]"><strong>{track.id}</strong><span className="truncate">{track.name}</span></div>
                <div className="relative flex-1 bg-[#2c2d33]">
                  {(track.clips || []).map((clip) => (
                    <div key={clip.id} className={`absolute top-1 bottom-1 px-2 flex items-end truncate border ${track.type === 'audio' ? 'bg-[#5a9d78] border-[#72b58e]' : 'bg-[#4b91bd] border-[#6cb1db]'}`} style={{ left: `${(clip.startFrame / timelineFrames) * 100}%`, width: `${Math.max(1, (clip.durationFrames / timelineFrames) * 100)}%` }}>
                      {clip.name}
                    </div>
                  ))}
                  <div className="absolute inset-y-0 w-px bg-[#f06b58]" style={{ left: `${((timeline.playheadFrame || 0) / timelineFrames) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      <aside className="min-h-0 border-l border-[#3b3d44] bg-[#25262b] flex flex-col">
        <div className="h-10 px-3 flex items-center justify-between border-b border-[#3b3d44] bg-[linear-gradient(180deg,#303138_0%,#26272d_100%)]">
          <span className="font-semibold">Render Queue</span><span className="text-[#9fa2a9]">{activeCount} active</span>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2 space-y-2">
          {!jobs.length && <div className="h-32 border border-dashed border-[#3b3d44] bg-[#2c2d33] flex flex-col items-center justify-center text-[#a4b4ca]"><Film size={24} /><span className="mt-2">No delivery jobs</span></div>}
          {jobs.map((job, index) => (
            <button key={job.id} onClick={() => setSelectedJobId(job.id)} className={`w-full text-left border ${selectedJob?.id === job.id ? 'border-[#66b9df]' : 'border-[#3b3d44]'} bg-[#303138] hover:bg-[#363840]`}>
              <div className="h-8 px-2 flex items-center gap-2 border-b border-[#3b3d44]"><span className="text-[#89a0bc]">≡</span><strong className="truncate text-[#edf4ff]">{job.name || `Job ${index + 1}`}</strong><span className="ml-auto" style={{ color: statusColor(job.status) }}>{statusLabel(job.status)}</span></div>
              <div className="p-3 flex gap-3">
                <div className="w-11 h-9 border border-[#3b3d44] bg-[#25262b] flex items-center justify-center text-[#c8ccd4]"><Film size={18} /></div>
                <div className="min-w-0 flex-1"><div className="truncate font-semibold text-[#edf4ff]">{job.timelineName || timeline.name}</div><div className="mt-1 truncate text-[#a8b9ce]">{job.outputPath || job.outputRoot}</div><div className="mt-2 h-1.5 bg-[#25262b] border border-[#3b3d44]"><div className="h-full bg-[#70aada]" style={{ width: `${job.progress || 0}%` }} /></div></div>
              </div>
            </button>
          ))}
        </div>
        <div className="shrink-0 border-t border-[#3b3d44] p-2 space-y-2 bg-[#292a30]">
          <div className="grid grid-cols-6 gap-1">
            <button title="Move up" disabled={!selectedJob} onClick={() => onMoveJob?.(selectedJob, -1)} className="timeline-flat-control h-7 flex items-center justify-center disabled:opacity-30"><ChevronUp size={13} /></button>
            <button title="Move down" disabled={!selectedJob} onClick={() => onMoveJob?.(selectedJob, 1)} className="timeline-flat-control h-7 flex items-center justify-center disabled:opacity-30"><ChevronDown size={13} /></button>
            <button title="Duplicate" disabled={!selectedJob} onClick={() => onDuplicateJob?.(selectedJob)} className="timeline-flat-control h-7 flex items-center justify-center disabled:opacity-30"><Copy size={13} /></button>
            <button title="Pause or resume" disabled={!selectedJob || !['Rendering', 'Paused'].includes(selectedJob.status)} onClick={() => selectedJob?.status === 'Paused' ? onResumeJob?.(selectedJob.id) : onPauseJob?.(selectedJob.id)} className="timeline-flat-control h-7 flex items-center justify-center disabled:opacity-30">{selectedJob?.status === 'Paused' ? <Play size={13} /> : <Pause size={13} />}</button>
            <button title="Reveal" disabled={!selectedJob?.outputPath} onClick={() => onRevealJob?.(selectedJob.outputPath)} className="timeline-flat-control h-7 flex items-center justify-center disabled:opacity-30"><ExternalLink size={13} /></button>
            <button title="Delete" disabled={!selectedJob} onClick={() => onRemoveJob?.(selectedJob.id)} className="timeline-flat-control h-7 flex items-center justify-center disabled:opacity-30"><Trash2 size={13} /></button>
          </div>
          {selectedJob && ['Queued', 'Rendering', 'Retrying', 'Paused'].includes(selectedJob.status) ? <button onClick={() => onCancelJob?.(selectedJob.id)} className="w-full h-8 border border-[#3b3d44] bg-[#303138] hover:bg-[#363840] flex items-center justify-center gap-2"><X size={13} /> Cancel Job</button> : null}
          <button onClick={() => (jobs.length ? onRenderAll?.() : onAddJob?.(scope))} className="w-full h-9 border border-[#66b9df] bg-[#4aa8d8] hover:bg-[#63c7f2] text-[#071018] font-semibold flex items-center justify-center gap-2"><RotateCcw size={13} /> Render All</button>
        </div>
      </aside>
    </div>
  );
}
