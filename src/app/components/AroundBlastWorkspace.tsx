import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bot,
  ChevronDown,
  Circle,
  Cpu,
  FileAudio,
  FolderOpen,
  Gauge,
  Headphones,
  Library,
  Mic2,
  Music2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  WandSparkles,
  X,
} from 'lucide-react';

type AudioTrack = {
  id: number;
  name: string;
  short: string;
  color: string;
  db: string;
  volume: number;
};

const TRACKS: AudioTrack[] = [
  { id: 1, name: 'Vocal Lead', short: 'VL', color: '#6d32b5', db: '-4.2', volume: 78 },
  { id: 2, name: 'Vocal Harm 1', short: 'V1', color: '#6330aa', db: '-6.1', volume: 69 },
  { id: 3, name: 'Vocal Harm 2', short: 'V2', color: '#6330aa', db: '-7.3', volume: 65 },
  { id: 4, name: 'Beat Drum', short: 'BD', color: '#c43a2a', db: '-3.6', volume: 81 },
  { id: 5, name: 'Bass', short: 'BS', color: '#b5840f', db: '-4.8', volume: 75 },
  { id: 6, name: 'Guitar', short: 'GT', color: '#1877b7', db: '-5.0', volume: 72 },
  { id: 7, name: 'Keys', short: 'KY', color: '#158c92', db: '-8.4', volume: 62 },
  { id: 8, name: 'FX Ambience', short: 'FX', color: '#6130a1', db: '-12.3', volume: 54 },
  { id: 9, name: 'Stereo Bus', short: 'SB', color: '#5d337e', db: '0.0', volume: 82 },
];

const MIXER = [...TRACKS, { id: 10, name: 'Master', short: 'M', color: '#74459b', db: '0.0', volume: 76 }];
const SECTION_MARKERS = [
  ['Intro', 0, 10, '#6632a1'], ['Verse', 10, 19, '#36539c'], ['Chorus', 29, 25, '#187c81'],
  ['Drop', 54, 10, '#b84d25'], ['Bridge', 64, 9, '#bc8b19'], ['Chorus 2', 73, 21, '#23848b'], ['Outro', 94, 12, '#68379e'],
] as const;

const FX_ROWS = [
  ['Vocal Lead', ['Insert', 'EQ', 'Compressor', 'Pop Removal', 'Reverb']],
  ['Vocal Harm 1', ['Insert', 'EQ', 'Compressor', 'Chorus', 'Reverb']],
  ['Vocal Harm 2', ['Insert', 'EQ', 'Compressor', 'Reverb']],
  ['Beat Drum', ['Insert', 'Transient', 'EQ', 'Compressor', 'Saturator']],
  ['Bass', ['Insert', 'EQ', 'Compressor', 'Exciter']],
  ['Guitar', ['Insert', 'EQ', 'Compressor', 'Delay']],
  ['Keys', ['Insert', 'EQ', 'Chorus', 'Reverb']],
  ['FX Ambience', ['Insert', 'Reverb', 'Delay']],
  ['Stereo Bus', ['Glue Control', 'EQ', 'Imager']],
  ['Master', ['Limiter', 'Maximizer']],
] as const;

function Waveform({ seed, color }: { seed: number; color: string }) {
  return (
    <div className="absolute inset-x-1 bottom-1 top-1 flex items-center gap-[1px] overflow-hidden opacity-90">
      {Array.from({ length: 150 }, (_, index) => {
        const height = 14 + Math.abs(Math.sin((index + 1) * (seed * 0.31 + 0.57))) * 58 + Math.abs(Math.cos(index * 0.21 + seed)) * 20;
        return <span key={index} className="min-w-px" style={{ height: `${Math.min(88, height)}%`, background: color }} />;
      })}
    </div>
  );
}

function SmallButton({ children, active = false, danger = false }: { children: React.ReactNode; active?: boolean; danger?: boolean }) {
  return <button className={`studio-mini h-5 min-w-5 px-1 text-[7px] ${active ? 'is-active' : ''} ${danger ? 'is-danger' : ''}`}>{children}</button>;
}

function TrackRow({ track, selected, onClick }: { track: AudioTrack; selected: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ background: selected ? '#202633' : '#11151d' }} className="studio-track-row flex h-[32px] w-full items-center border-b border-[#181d26] px-2 text-left">
      <span className="mr-2 flex h-6 w-6 items-center justify-center rounded-[4px] text-[7px] text-white" style={{ background: track.color }}>{track.short}</span>
      <span className="min-w-0 flex-1 truncate text-[9px] text-[#dce1eb]">{track.name}</span>
      <div className="flex gap-0.5"><SmallButton>S</SmallButton><SmallButton>M</SmallButton><SmallButton danger>R</SmallButton></div>
      <div className="ml-2 h-[3px] w-5 bg-[#28313b]"><div className="h-full bg-gradient-to-r from-[#27c76d] to-[#e6b72e]" style={{ width: `${track.volume}%` }} /></div>
      <span className="ml-2 w-7 text-right text-[7px] text-[#c4cad5]">{track.db}</span>
    </button>
  );
}

function BrowserPanel({ selected, onSelect }: { selected: AudioTrack; onSelect: (id: number) => void }) {
  return (
    <aside className="flex w-[255px] shrink-0 flex-col border-r border-[#242a35] bg-[#0d1118]">
      <div className="border-b border-[#222832] p-3"><div className="flex items-center justify-between text-[9px] font-semibold text-[#dce1ea]"><span>PROJECT</span><X size={11} /></div><div className="mt-3 text-[10px] text-[#d8dce5]">Neon Dreams (AI Mix)</div><div className="mt-2 text-[7px] text-[#757f91]">44.1 kHz / 24 bit</div></div>
      <div className="border-b border-[#222832]"><div className="flex h-8 items-center px-3 text-[9px] font-semibold text-[#dce1ea]">TRACKS <RotateCcw size={10} className="ml-auto" /></div>{TRACKS.map((track) => <TrackRow key={track.id} track={track} selected={selected.id === track.id} onClick={() => onSelect(track.id)} />)}<button className="studio-plain flex h-7 w-full items-center justify-center gap-1 border-t border-[#222832] text-[8px] text-[#8e98aa]"><Plus size={9} /> Add Track</button></div>
      <div className="border-b border-[#222832] p-3"><div className="mb-3 text-[9px] font-semibold">SMART BROWSER</div>{[['AI Suggestions', Sparkles], ['Audio Files', FileAudio], ['Loops & Samples', Music2], ['Presets', SlidersHorizontal], ['Plugin Presets', WandSparkles], ['My Library', Library]].map(([label, Icon]) => <button key={label as string} className="studio-plain flex h-7 w-full items-center gap-2 text-[8px] text-[#b2bac8]"><Icon size={11} />{label}</button>)}</div>
      <div className="border-b border-[#222832] p-3"><div className="mb-2 flex text-[9px] font-semibold">TAGS <RotateCcw size={9} className="ml-auto" /></div><div className="flex flex-wrap gap-1">{['Vocal', 'Drum', '808', 'Guitar', 'Piano', 'Cinematic', 'Bright', 'Dark', 'Warm', 'Aggressive'].map((tag) => <span key={tag} className="rounded-[3px] border border-[#322654] bg-[#20183b] px-2 py-1 text-[7px] text-[#b69fe5]">{tag}</span>)}</div></div>
      <div className="min-h-0 flex-1 p-3"><div className="flex text-[9px] font-semibold">METADATA <X size={10} className="ml-auto" /></div><div className="mt-3 truncate text-[8px] text-[#d1d6df]">Neon Dreams_{selected.name}.wav</div><div className="relative mt-3 h-9 overflow-hidden"><Waveform seed={selected.id} color="#7440b3" /></div><div className="mt-3 space-y-2 text-[7px] text-[#7f8999]">{[['Sample Rate', '44.1 kHz'], ['Bit Depth', '24 bit'], ['Length', '00:03:24.18'], ['File Size', '56.7 MB']].map(([a,b]) => <div key={a} className="flex justify-between"><span>{a}</span><span className="text-[#b7becb]">{b}</span></div>)}</div></div>
    </aside>
  );
}

function MixerChannel({ track, effects, playing, tick }: { track: AudioTrack; effects: readonly string[]; playing: boolean; tick: number }) {
  const [volume, setVolume] = useState(track.volume);
  const peak = playing ? Math.max(8, Math.min(94, volume + Math.sin(tick / 3 + track.id) * 16)) : 4;
  return (
    <div className="flex min-w-[88px] flex-1 flex-col border-r border-[#222833] bg-[#0e1219]">
      <div className="h-5 px-2 pt-1 text-[7px] text-white" style={{ background: `${track.color}88` }}>{track.name}</div>
      <div className="h-[83px] space-y-[2px] border-b border-[#222833] p-1">{effects.map((effect) => <div key={effect} className="h-[13px] truncate rounded-[2px] bg-[#151a23] px-1 text-[6px] leading-[13px] text-[#aeb6c4]">{effect}</div>)}</div>
      <div className="border-b border-[#222833] px-2 py-1 text-[6px] text-[#727d8e]">Sends</div>
      <div className="flex items-center justify-around py-2"><div className="h-7 w-7 rounded-full border border-[#303947] bg-[#141923]"><div className="mx-auto h-3 w-px origin-bottom rotate-[-35deg] bg-[#8c5fe2]" /></div><div className="h-7 w-7 rounded-full border border-[#303947] bg-[#141923]"><div className="mx-auto h-3 w-px origin-bottom rotate-[28deg] bg-[#8c5fe2]" /></div></div>
      <div className="flex min-h-0 flex-1 justify-center gap-2 px-2 pb-1">
        <div className="relative w-3 bg-[#090c11]"><div className="absolute bottom-0 left-0 w-[4px] bg-[#18c847]" style={{ height: `${peak}%` }} /><div className="absolute bottom-0 right-0 w-[4px] bg-[#23da4f]" style={{ height: `${Math.max(5, peak - 8)}%` }} /></div>
        <div className="relative w-6"><div className="absolute bottom-0 left-1/2 h-full w-px bg-[#303743]" /><input aria-label={`${track.name} volume`} type="range" min="0" max="100" value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="studio-fader absolute inset-0 z-10 opacity-0" /><div className="pointer-events-none absolute left-1/2 h-3 w-5 -translate-x-1/2 rounded-[2px] border border-[#3c4451] bg-[#aab0ba]" style={{ bottom: `calc(${volume}% - 6px)` }} /></div>
      </div>
      <div className="flex h-6 items-center justify-around border-t border-[#222833]"><SmallButton>S</SmallButton><SmallButton>M</SmallButton><SmallButton danger>R</SmallButton></div>
    </div>
  );
}

function PluginRack() {
  const plugins = [
    ['DE-ESSER', 'Freq', '7.2 kHz'], ['AI VOCAL ENHANCER', 'Amount', '65%'], ['EQ', 'Freq', '2.45 kHz'],
    ['COMPRESSOR', 'Ratio', '3.2:1'], ['REVERB', 'Decay', '2.45 s'], ['STEREO IMAGER', 'Width', '78%'],
  ];
  return (
    <div className="grid h-full grid-cols-6 gap-1 p-1">{plugins.map(([name, label, value], index) => <div key={name} className="relative overflow-hidden rounded-[4px] border border-[#242b36] bg-[#10151d] p-2"><div className="flex text-[7px] text-[#d1d6df]">{name}<X size={8} className="ml-auto" /></div>{index === 2 || index === 3 ? <div className="relative mt-3 h-12 border-b border-l border-[#29313e]"><svg viewBox="0 0 180 55" className="h-full w-full"><path d={index === 2 ? 'M0 48 C15 46 20 12 34 18 S58 34 76 26 S110 30 180 20' : 'M0 50 C30 48 40 20 75 14 S125 10 180 8'} fill="none" stroke="#7660e9" strokeWidth="2" /></svg></div> : <div className="mx-auto mt-4 flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-[#6942ba] text-[9px] text-white">{value}</div>}<div className="mt-2 flex justify-between text-[6px] text-[#7e8999]"><span>{label}</span><span className="text-[#b9a2ef]">{value}</span></div></div>)}</div>
  );
}

function RightPanel() {
  return (
    <aside className="flex w-[300px] shrink-0 flex-col gap-2 border-l border-[#242a35] bg-[#0b0f15] p-2">
      <div className="rounded-[5px] border border-[#202631] bg-[#111620] p-3"><div className="flex items-center text-[9px] font-semibold">AI ASSISTANT <X size={10} className="ml-auto" /></div><div className="mt-3 flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#dbe0f1] to-[#6d72c4] text-[#202450]"><Bot size={28} /></div><div className="text-[8px] leading-4 text-[#c8ced9]">Hello! I am your AI audio assistant.<br />What would you like to do?</div></div><div className="mt-3 grid grid-cols-2 gap-1.5">{['Auto Mix','Master Track','Vocal Enhance','Remove Noise','Stem Separation','Genre Match','Loudness Match','Reverb Suggestion'].map((item) => <button key={item} className="studio-ai-action h-7 text-[7px]">{item}</button>)}</div><button className="studio-more mt-2 h-7 w-full text-[7px]">+ More AI Tools</button></div>
      <div className="rounded-[5px] border border-[#202631] bg-[#111620] p-3"><div className="text-[9px] font-semibold">AI MIX SUGGESTION</div><div className="mt-3 flex text-[8px] text-[#a99acb]">Balanced Mix <Sparkles size={8} className="ml-1" /><button className="studio-preview ml-auto px-3 text-[7px]">Preview</button></div><div className="relative mt-3 h-12 border-b border-[#32284f]"><svg viewBox="0 0 260 55" className="h-full w-full"><path d="M0 48 C24 4 48 18 68 32 S105 21 126 15 S145 42 172 18 S205 6 222 20 S245 15 260 9" fill="#5d2ea933" stroke="#7042c6" strokeWidth="1.5" /></svg></div><div className="mt-3 space-y-2 text-[7px] text-[#b9c0cc]">{['Vocal Clarity Improved','Low End Balanced','Stereo Width Enhanced','Reverb Optimized','Loudness Level Matched'].map((item) => <div key={item} className="flex items-center gap-2"><span className="text-[#28d667]">v</span>{item}</div>)}</div><button className="studio-primary mt-3 h-7 w-full text-[8px]">Apply To Mix</button></div>
      <div className="rounded-[5px] border border-[#202631] bg-[#111620] p-3"><div className="text-[9px] font-semibold">MASTERING</div><div className="mt-3 flex h-7 items-center rounded bg-[#171c25] px-2 text-[7px]">AI Master <span className="ml-auto text-[#a886ea]">Reference Track</span></div><div className="mt-3 text-[7px] text-[#7d8797]">Loudness</div><div className="mt-1 h-2 bg-gradient-to-r from-[#2cc56d] via-[#d0cc2d] to-[#c53d2c]" /><div className="mt-3 flex justify-between text-[7px]"><span className="text-[#7d8797]">Dynamics</span><span>Full <ChevronDown size={8} className="inline" /></span></div><button className="studio-primary mt-3 h-7 w-full text-[8px]">Master Track</button></div>
    </aside>
  );
}

export function AroundBlastWorkspace() {
  const [isPlaying, setIsPlaying] = useState(true);
  const [selectedId, setSelectedId] = useState(1);
  const [playhead, setPlayhead] = useState(31);
  const [tick, setTick] = useState(0);
  const selected = TRACKS.find((track) => track.id === selectedId) || TRACKS[0];

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setInterval(() => { setTick((value) => value + 1); setPlayhead((value) => value > 96 ? 2 : value + 0.12); }, 90);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const timecode = useMemo(() => `00:01:${String(Math.floor(playhead / 2)).padStart(2, '0')}.${String((tick * 37) % 1000).padStart(3, '0')}`, [playhead, tick]);

  return (
    <div className="aroundblast-studio flex h-full min-h-0 flex-col overflow-hidden bg-[#080b10] font-['Avenir_Next','Segoe_UI',sans-serif] text-[#dce1e9]">
      <style>{`
        .studio-fader{writing-mode:vertical-lr;direction:rtl}
        .studio-scroll::-webkit-scrollbar{width:6px;height:6px}
        .studio-scroll::-webkit-scrollbar-thumb{background:#343b48;border-radius:3px}
        .studio-scroll::-webkit-scrollbar-track{background:#10141b}
        .aroundblast-studio button{box-shadow:none;transform:none;transition:background-color 120ms ease,color 120ms ease,border-color 120ms ease}
        .aroundblast-studio button:hover{box-shadow:none;transform:none}
        .aroundblast-studio .studio-nav{border:0;border-radius:0;background:transparent}
        .aroundblast-studio .studio-nav.is-active{background:#141821;color:#fff}
        .aroundblast-studio .studio-chip{border:1px solid #202631;border-radius:3px;background:#12161e;color:#c8ced9}
        .aroundblast-studio .studio-mini{border:1px solid #262c38;border-radius:3px;background:#171b24;color:#9ca6b8}
        .aroundblast-studio .studio-mini.is-active{background:#42306c;color:#b998ff}
        .aroundblast-studio .studio-mini.is-danger{color:#f06a59}
        .aroundblast-studio .studio-track-row,.aroundblast-studio .studio-plain{border-radius:0;box-shadow:none}
        .aroundblast-studio .studio-plain{border:0;background:transparent}
        .aroundblast-studio .studio-ai-action{border:1px solid #22263a;border-radius:3px;background:#19182c;color:#a996dc}
        .aroundblast-studio .studio-more{border:0;border-radius:0;background:transparent;color:#9e83df}
        .aroundblast-studio .studio-preview{height:22px;border:1px solid #302951;border-radius:3px;background:#272044;color:#ad9ae2}
        .aroundblast-studio .studio-primary{border:1px solid #5529a0;border-radius:3px;background:#462087;color:#fff}
        .aroundblast-studio .studio-transport{display:grid;height:24px;width:24px;place-items:center;border:1px solid #202631;border-radius:3px;background:#141922;color:#bdc4d0}
      `}</style>
      <header className="flex h-12 shrink-0 items-center border-b border-[#202631] bg-[#090c11] px-4">
        <div className="flex w-[255px] items-center gap-2"><div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#2a43e0] to-[#b32cbd]"><Headphones size={15} /></div><span className="text-[14px] font-semibold">AI AUDIO STUDIO</span><span className="rounded border border-[#34304c] px-1.5 text-[7px]">PRO</span></div>
        <nav className="flex h-full flex-1 justify-center">{['PRODUCE','MIX','MASTER','RESTORE','VOICE','SOUND DESIGN'].map((item) => <button key={item} className={`studio-nav relative px-6 text-[10px] ${item === 'MIX' ? 'is-active' : 'text-[#a1a8b5]'}`}>{item}{item === 'MIX' && <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#7448d8]" />}</button>)}</nav>
        <div className="flex w-[300px] items-center justify-end gap-2"><button className="studio-chip flex h-7 items-center gap-2 px-2 text-[8px]"><Gauge size={10} />128.00 BPM <ChevronDown size={9} /></button><button className="studio-chip h-7 px-3 text-[8px]">4/4</button><button className="studio-chip h-7 px-3 text-[8px]">C Maj</button><Bell size={13} className="ml-3" /><Settings size={13} /><div className="ml-2 h-7 w-7 rounded-full bg-[#866c63]" /></div>
      </header>

      <div className="flex min-h-0 flex-1">
        <BrowserPanel selected={selected} onSelect={setSelectedId} />
        <main className="flex min-w-0 flex-1 flex-col gap-1.5 overflow-hidden p-1.5">
          <section className="h-[36%] min-h-[275px] overflow-hidden rounded-[5px] border border-[#202631] bg-[#0d1118]">
            <div className="flex h-9 items-center border-b border-[#202631] px-3"><span className="text-[9px] font-semibold">ARRANGEMENT</span><div className="ml-28 flex gap-2 text-[#8791a2]"><SmallButton>↖</SmallButton><SmallButton>✎</SmallButton><SmallButton>⌁</SmallButton><SmallButton>✂</SmallButton></div><span className="ml-auto text-[7px] text-[#7e8797]">Snap</span><button className="studio-chip ml-2 h-6 px-3 text-[7px]">Bar <ChevronDown size={8} className="inline" /></button><div className="ml-6 flex items-center gap-2"><button className="studio-transport" onClick={() => setPlayhead(0)}><Square size={11} /></button><button className="studio-transport" onClick={() => setIsPlaying((value) => !value)}>{isPlaying ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}</button><button className="studio-transport"><Circle size={11} fill="#d33a41" className="text-[#d33a41]" /></button><span className="ml-4 font-mono text-[15px] text-white">{timecode}</span></div></div>
            <div className="grid h-[calc(100%-36px)] grid-cols-[48px_1fr_35px]">
              <div className="border-r border-[#202631] pt-9">{TRACKS.map((track) => <div key={track.id} className="flex h-[27px] items-center justify-center text-[7px]" style={{ color: track.color }}>{track.id}</div>)}</div>
              <div className="studio-scroll relative overflow-auto">
                <div className="relative min-w-[980px]">
                  <div className="sticky top-0 z-10 flex h-9 border-b border-[#242a34] bg-[#11151c]">{Array.from({length:12},(_,i)=><div key={i} className="w-[92px] shrink-0 border-r border-[#202631] px-1 pt-1 text-[7px] text-[#6f7888]">{i * 8 + 1}</div>)}</div>
                  <div className="absolute bottom-0 top-0 z-20 w-px bg-white/80" style={{ left: `${playhead}%` }}><div className="-ml-1 mt-8 h-2 w-2 rotate-45 bg-white" /></div>
                  <div className="absolute left-0 right-0 top-0 z-10 h-5">{SECTION_MARKERS.map(([label,start,width,color])=><div key={label} className="absolute h-5 rounded-t-[2px] px-2 pt-1 text-[7px] text-white" style={{left:`${start}%`,width:`${width}%`,background:color}}>{label}</div>)}</div>
                  {TRACKS.map((track,index)=><div key={track.id} onClick={()=>setSelectedId(track.id)} className="relative h-[27px] border-b border-[#1b2029]" style={{background:index%2?'#10141b':'#0d1117'}}><div className="absolute inset-y-[3px] left-0 right-[2%] overflow-hidden rounded-[2px]" style={{background:`${track.color}8e`}}><Waveform seed={track.id} color={track.color}/></div></div>)}
                </div>
              </div>
              <div className="flex items-end justify-center gap-1 border-l border-[#202631] pb-3"><div className="h-[78%] w-1.5 bg-[#171c24]"><div className="mt-auto w-full bg-[#22d64d]" style={{height:isPlaying?'72%':'3%'}} /></div><div className="h-[78%] w-1.5 bg-[#171c24]"><div className="mt-auto w-full bg-[#52d932]" style={{height:isPlaying?'61%':'2%'}} /></div></div>
            </div>
          </section>

          <section className="h-[43%] min-h-[330px] overflow-hidden rounded-[5px] border border-[#202631] bg-[#0b0f15]"><div className="flex h-8 items-center border-b border-[#202631] px-3 text-[9px] font-semibold">MIXER <RotateCcw size={9} className="ml-auto" /><X size={10} className="ml-4" /></div><div className="studio-scroll flex h-[calc(100%-32px)] overflow-x-auto">{MIXER.map((track,index)=><MixerChannel key={track.id} track={track} effects={FX_ROWS[index]?.[1] || []} playing={isPlaying} tick={tick}/>)}</div></section>
          <section className="min-h-[150px] flex-1 overflow-hidden rounded-[5px] border border-[#202631] bg-[#0b0f15]"><div className="flex h-7 items-center border-b border-[#202631] px-3 text-[8px] font-semibold">PLUGIN RACK <RotateCcw size={9} className="ml-auto" /><X size={10} className="ml-4" /></div><div className="h-[calc(100%-28px)]"><PluginRack /></div></section>
        </main>
        <RightPanel />
      </div>
      <footer className="flex h-6 shrink-0 items-center border-t border-[#202631] bg-[#0d1117] px-3 text-[7px] text-[#8c96a5]"><Cpu size={9} className="mr-1 text-[#27c46d]" />CPU <div className="ml-2 h-1 w-16 bg-[#252c36]"><div className="h-full w-[23%] bg-[#29c870]" /></div><span className="ml-2">23%</span><span className="mx-auto text-[#28ca70]">AI Engine: ON</span><span className="mr-44 text-[#96a0ae]">Latency: 5.3 ms</span></footer>
    </div>
  );
}
