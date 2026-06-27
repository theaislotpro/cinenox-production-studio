import { useState } from 'react';
import {
  Bot,
  ChevronDown,
  CircleDot,
  CloudSun,
  Cpu,
  Eye,
  Film,
  Focus,
  Gauge,
  Image,
  Layers3,
  Palette,
  Play,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  WandSparkles,
  X,
} from 'lucide-react';

const REFERENCE_PATH = '/Users/umstevansathish/Downloads/9128AFE1-6957-4B57-9BED-BBBA4F91DC5D.PNG';
const LEFT_NAV = [
  ['Gallery', Image], ['LUTs', Layers3], ['Looks', Palette], ['AI Tools', Sparkles], ['Light Match', Sun],
  ['Shot Match', Focus], ['Skin Tone AI', CircleDot], ['Sky Replace', CloudSun], ['Denoise AI', SlidersHorizontal],
  ['Super Resolve', WandSparkles], ['Depth Map', Eye], ['Lens & Optics', Focus], ['Film Emulation', Film], ['Settings', Settings],
] as const;
const AI_TOOLS = [
  ['AI Color Match', 'Match colors to reference shot', 'Match', '#073a21', Palette],
  ['AI Shot Enhancement', 'Auto enhance contrast, color & details', 'Enhance', '#12685f', SlidersHorizontal],
  ['AI Skin Tone', 'Natural skin tone correction', 'Adjust', '#9b4b25', CircleDot],
  ['AI Sky Replacement', 'Replace sky with realistic results', 'Replace', '#2064ad', CloudSun],
  ['AI Denoise', 'Remove noise while preserving detail', 'Denoise', '#146978', Sparkles],
  ['AI Super Resolve', 'Increase resolution and sharpness', 'Upscale', '#a16b08', WandSparkles],
] as const;
const NODES = [['01','Base Correct','#d45d32'],['02','AI Balance','#91be38'],['03','Contrast','#5252a3'],['04','Skin Tone','#b74d8b'],['05','Look','#acae48'],['06','Vignette','#338f9b'],['07','Output','#b58e1e']] as const;

function mediaUrl(path: string) {
  return window.cinenoxDesktop?.getMediaUrl?.(path) || path;
}

function SceneCrop({ className = '', offset = 0 }: { className?: string; offset?: number }) {
  return <div className={`bg-cover ${className}`} style={{ backgroundImage: `url(${mediaUrl(REFERENCE_PATH)})`, backgroundSize: '1536px 1024px', backgroundPosition: `${-380 - offset}px -101px` }} />;
}

function PanelTitle({ children }: { children: React.ReactNode }) {
  return <div className="flex h-8 items-center border-b border-[#202732] px-3 text-[9px] font-semibold text-[#dce2eb]">{children}<X size={9} className="ml-auto text-[#7e8898]" /></div>;
}

function ColorWheel({ label, hue }: { label: string; hue: number }) {
  return <div className="flex flex-col items-center"><span className="mb-2 text-[7px] text-[#c2c8d1]">{label}</span><div className="relative h-16 w-16 rounded-full p-[4px]" style={{ background: 'conic-gradient(#e42c5b,#8d3ee7,#225ee8,#16c997,#d5d92e,#e42c5b)' }}><div className="relative h-full w-full rounded-full bg-[radial-gradient(circle,#39404a_0%,#141922_70%)]"><span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full border border-white" style={{ transform: `translate(${Math.cos(hue)*15}px,${Math.sin(hue)*15}px)` }} /></div></div><div className="mt-2 flex gap-2 text-[6px] text-[#9aa4b3]"><span>0.00</span><span>0.00</span></div></div>;
}

function Scope({ type }: { type: 'rgb'|'wave'|'vector'|'hist' }) {
  if (type === 'vector') return <div className="relative mx-auto h-[120px] w-[120px] rounded-full border border-[#46505e] bg-[#0a0e14]"><div className="absolute inset-4 rounded-full border border-[#28313d]" /><div className="absolute left-1/2 top-0 h-full w-px bg-[#25303b]" /><div className="absolute left-0 top-1/2 h-px w-full bg-[#25303b]" /><div className="absolute left-[48%] top-[20%] h-[65%] w-[4px] origin-bottom rotate-[-30deg] bg-gradient-to-t from-[#eefaff] via-[#34a9c8] to-transparent blur-[1px]" /></div>;
  if (type === 'wave') return <svg viewBox="0 0 260 120" className="h-[120px] w-full bg-[#090d13]"><g stroke="#ffffff55" fill="none">{Array.from({length:24},(_,i)=><path key={i} d={`M0 ${72+i%8} C40 ${30+(i*7)%55} 70 ${65+(i*3)%30} 120 ${62+i%12} S205 ${58+(i*5)%25} 260 ${60+i%9}`} />)}</g></svg>;
  if (type === 'hist') return <svg viewBox="0 0 260 120" className="h-[120px] w-full bg-[#090d13]"><path d="M0 115 L20 106 35 53 55 98 78 111 105 93 130 69 148 104 170 42 192 96 214 61 238 108 260 112V120H0Z" fill="#2359c477"/><path d="M0 115 L28 102 42 36 62 95 91 109 118 72 144 104 165 90 190 105 212 59 238 105 260 111" fill="none" stroke="#d53f34"/></svg>;
  return <svg viewBox="0 0 260 120" className="h-[120px] w-full bg-[#090d13]"><path d="M0 91 15 32 34 98 52 25 70 91 90 38 112 103 130 31 151 91 170 52 192 96 211 36 233 102 260 50" fill="none" stroke="#e13e3e"/><path d="M0 62 18 99 39 35 60 91 80 25 101 93 121 45 144 104 165 34 188 91 210 42 232 99 260 48" fill="none" stroke="#27b84b"/><path d="M0 103 18 65 38 95 61 39 84 99 105 60 130 93 155 42 180 101 204 62 230 94 260 37" fill="none" stroke="#3457d5"/></svg>;
}

function CineColorWorkspace() {
  const [activeNav, setActiveNav] = useState('AI Tools');
  const [activeShot, setActiveShot] = useState(5);
  return (
    <div className="cine-color flex h-full min-h-0 flex-col overflow-hidden bg-[#080c12] font-['Avenir_Next','Segoe_UI',sans-serif] text-[#dce2eb]">
      <style>{`
        .cine-color button{box-shadow:none;transform:none;transition:background-color 120ms ease,border-color 120ms ease}
        .cine-color button:hover{box-shadow:none;transform:none}
        .cine-color .cc-flat{border:0;border-radius:0;background:transparent}
        .cine-color .cc-action{border:1px solid #252d39;border-radius:3px;background:#121821;color:#aa83ed}
        .cine-color .cc-primary{border:1px solid #5631ad;border-radius:3px;background:#4930a9;color:#fff}
      `}</style>
      <header className="flex h-12 shrink-0 items-center border-b border-[#202732] bg-[#080c11] px-4">
        <div className="flex w-[410px] items-center gap-3"><div className="flex h-7 w-7 items-center justify-center rounded-full border border-[#8245e1] text-[#9a66f3]"><Palette size={14}/></div><span className="text-[15px] font-semibold">AI CINE COLOR</span><span className="rounded border border-[#44345d] px-1.5 text-[7px] text-[#ad8bdf]">PRO</span><button className="cc-action ml-6 flex h-8 w-[158px] items-center justify-between px-3 text-[8px] text-[#c8cfda]">Project Infinity <ChevronDown size={9}/></button></div>
        <nav className="flex h-full flex-1 justify-center">{['MEDIA','EDIT','AI COLOR','GALLERY','DELIVER'].map((item)=><button key={item} className={`cc-flat relative px-7 text-[10px] ${item==='AI COLOR'?'text-white':'text-[#9ea7b5]'}`}>{item}{item==='AI COLOR'&&<span className="absolute inset-x-3 bottom-0 h-0.5 bg-[#7143d7]"/>}</button>)}</nav>
        <div className="flex w-[360px] items-center justify-end gap-3 text-[8px]"><span className="rounded bg-[#11161e] px-3 py-2">AI Engine <b className="ml-2 text-[#21d36c]">ON</b></span><span className="rounded border border-[#1d5838] px-2 py-1 text-[#28d77b]">GPU</span><span>48%</span><Settings size={13}/><Gauge size={13}/><CircleDot size={13}/><div className="h-7 w-7 rounded-full bg-[#8a6b5c]"/></div>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-[155px] shrink-0 flex-col gap-2 bg-[#090d13] p-1.5">
          <div className="rounded-[4px] border border-[#202732] bg-[#10151d] py-1">{LEFT_NAV.map(([label,Icon])=><button key={label} onClick={()=>setActiveNav(label)} className={`cc-flat flex h-[33px] w-full items-center gap-3 px-3 text-left text-[8px] ${activeNav===label?'bg-[#4933a5]! text-white':'text-[#b3bbc8]'}`}><Icon size={12}/>{label}</button>)}</div>
          <div className="rounded-[4px] border border-[#202732] bg-[#10151d] p-3 text-[7px]"><div className="mb-3 text-[9px] font-semibold">Project Info</div>{[['Resolution','3840 x 2160'],['Frame Rate','24.00 fps'],['Color Space','Rec.709'],['Gamma','2.4'],['Bit Depth','10 bit'],['Duration','00:02:15:08']].map(([a,b])=><div key={a} className="mb-2 flex justify-between text-[#7f8999]"><span>{a}</span><span className="text-[#bdc5d1]">{b}</span></div>)}</div>
        </aside>
        <aside className="w-[215px] shrink-0 bg-[#090d13] p-1.5"><div className="h-full rounded-[4px] border border-[#202732] bg-[#10151d]"><div className="h-9 px-3 pt-3 text-[9px] font-semibold">AI TOOLS</div><div className="space-y-1.5 px-2">{AI_TOOLS.map(([name,detail,action,color,Icon])=><div key={name} className="rounded-[4px] border border-[#202732] bg-[#131923] p-2"><div className="flex gap-2"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] text-white" style={{background:color}}><Icon size={16}/></div><div className="min-w-0"><div className="text-[8px] text-white">{name}</div><div className="mt-1 truncate text-[6px] text-[#7e8898]">{detail}</div></div></div><button className="cc-action mt-2 h-6 w-full text-[7px]">{action}</button></div>)}</div><button className="cc-primary mx-2 mt-3 h-8 w-[calc(100%-16px)] text-[8px]">Create AI Look</button></div></aside>

        <main className="flex min-w-0 flex-1 flex-col gap-1.5 p-1.5">
          <div className="grid h-[44%] min-h-[390px] grid-cols-[minmax(500px,1.65fr)_300px] gap-1.5">
            <section className="overflow-hidden rounded-[4px] border border-[#202732] bg-[#0d1219]"><div className="flex h-9 items-center border-b border-[#202732] px-3 text-[8px]"><span>Fx</span><span className="mx-auto">Timeline 1 <ChevronDown size={8} className="inline"/></span><span>00:01:23:16</span></div><SceneCrop className="h-[calc(100%-68px)] w-full"/><div className="flex h-7 items-center justify-center gap-5 border-t border-[#202732] text-[#8892a1]"><Play size={11}/><Play size={11} className="rotate-180"/><Play size={13} fill="currentColor"/><Play size={11}/><span className="ml-auto mr-4 font-mono text-[11px] text-white">01:00:23:16</span></div></section>
            <section className="relative overflow-hidden rounded-[4px] border border-[#202732] bg-[#0d1219]"><PanelTitle>NODES</PanelTitle><svg className="absolute inset-0 h-full w-full" viewBox="0 0 300 390"><path d="M20 110H280V190H70V275H150V330" stroke="#adb4c0" fill="none" strokeWidth="1"/></svg><div className="relative grid grid-cols-3 gap-x-5 gap-y-10 px-6 pt-12">{NODES.slice(0,6).map(([id,name,color],i)=><div key={id} className="text-center"><div className="relative h-[54px] overflow-hidden rounded-[5px] border-2" style={{borderColor:color}}><SceneCrop className="h-full" offset={i*24}/><span className="absolute bottom-0 left-1/2 -translate-x-1/2 bg-black/80 px-1 text-[7px]">{id}</span></div><div className="mt-1 text-[7px]">{name}</div></div>)}</div><div className="absolute bottom-8 left-1/2 w-[62px] -translate-x-1/2 text-center"><div className="h-[54px] overflow-hidden rounded-[5px] border-2 border-[#9e8b2c]"><SceneCrop className="h-full" offset={100}/></div><div className="mt-1 text-[7px]">Output</div></div></section>
          </div>
          <section className="h-[112px] shrink-0 overflow-hidden rounded-[4px] border border-[#202732] bg-[#0d1219]"><div className="flex h-full gap-1 p-1">{Array.from({length:9},(_,i)=><button key={i} onClick={()=>setActiveShot(i+1)} className={`cc-flat relative min-w-[95px] flex-1 overflow-hidden border ${activeShot===i+1?'border-[#ef4a3b]':'border-[#252d38]'}`}><SceneCrop className="absolute inset-0" offset={i*35}/><span className="absolute left-1 top-1 text-[7px]">0{i+1}</span><span className="absolute bottom-0 left-0 right-0 bg-black/70 px-1 py-1 text-left text-[6px]">DCTL</span></button>)}</div></section>
          <div className="grid h-[205px] shrink-0 grid-cols-[1.25fr_.85fr_.65fr_.65fr_.4fr] gap-1.5">
            <section className="rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>PRIMARIES - COLOR WHEELS</PanelTitle><div className="grid grid-cols-4 gap-1 p-3"><ColorWheel label="Lift" hue={1}/><ColorWheel label="Gamma" hue={2}/><ColorWheel label="Gain" hue={3}/><ColorWheel label="Offset" hue={4}/></div></section>
            <section className="rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>CURVES</PanelTitle><div className="p-2"><svg viewBox="0 0 240 145" className="h-[145px] w-full bg-[#0b1016]"><path d="M0 145 C34 130 48 90 82 105 S130 72 160 57 S205 24 240 5" fill="none" stroke="#e8edf4"/><path d="M0 140 25 118 50 52 72 128 95 71 120 116 145 92 170 120 198 82 220 130 240 97V145H0Z" fill="#30425888"/></svg></div></section>
            <section className="rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>QUALIFIER - HSL</PanelTitle><div className="p-3 text-[7px]"><div>Hue</div><div className="mt-2 h-3 bg-gradient-to-r from-red-500 via-green-500 to-purple-500"/>{['Hue','Saturation','Luminance'].map((v,i)=><div key={v} className="mt-3 flex items-center"><span className="w-14">{v}</span><div className="h-px flex-1 bg-[#354050]"><span className="block h-1.5 w-1.5 rounded-full bg-white" style={{marginLeft:`${50+i*15}%`}}/></div></div>)}</div></section>
            <section className="rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>WINDOW</PanelTitle><div className="p-3"><div className="flex gap-2">{[1,2,3,4].map(i=><span key={i} className="h-6 w-6 border border-[#384352]"/>)}</div><ColorWheel label="" hue={5}/></div></section>
            <section className="rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>TRANSFORM</PanelTitle><div className="space-y-2 p-3 text-[7px]">{['Pan 50.00','Tilt 50.00','Rotate 0.00','Aspect 50.00','Zoom 50.00','Opacity 100.00'].map(v=><div key={v}>{v}</div>)}</div></section>
          </div>
          <div className="grid min-h-[175px] flex-1 grid-cols-[1fr_1.05fr_.72fr_.85fr_.8fr_.6fr] gap-1.5">
            {[['SCOPES','rgb'],['WAVEFORM','wave'],['VECTOR SCOPE','vector'],['HISTOGRAM','hist']].map(([title,type])=><section key={title} className="rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>{title}</PanelTitle><div className="p-2"><Scope type={type as 'rgb'|'wave'|'vector'|'hist'}/></div></section>)}
            <section className="rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>METADATA</PanelTitle><div className="space-y-2 p-3 text-[7px]">{[['Clip Name','A001_C012_010129_001.R3D'],['Camera','RED Komodo 6K'],['Lens','18mm'],['ISO','800'],['Aperture','f/4.0'],['Shutter','1/48'],['White Balance','5600K'],['Date','15 May 2024']].map(([a,b])=><div key={a} className="flex justify-between"><span className="text-[#7f8999]">{a}</span><span>{b}</span></div>)}</div></section>
            <section className="rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>LUTs</PanelTitle><label className="m-2 flex h-6 items-center border border-[#28313d] px-2"><Search size={9}/><input placeholder="Search LUTs" className="min-w-0 flex-1 bg-transparent px-2 text-[7px] outline-none"/></label>{['AI_Cinematic_01','AI_Cinematic_02','AI_Cinematic_03'].map((v,i)=><div key={v} className={`mx-2 px-3 py-1 text-[7px] ${i===0?'bg-[#38277b]':''}`}>{v}</div>)}</section>
          </div>
        </main>

        <aside className="flex w-[270px] shrink-0 flex-col gap-1.5 bg-[#090d13] p-1.5">
          <section className="rounded-[4px] border border-[#202732] bg-[#10151d] p-3"><div className="flex text-[9px] font-semibold">AI ASSISTANT <span className="ml-2 text-[#8d6bd3]">Beta</span><X size={9} className="ml-auto"/></div><div className="mt-3 flex gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#8c8ed1] text-[#22284b]"><Bot size={25}/></div><div className="text-[8px] leading-5">Hello! I am your AI color assistant.<br/>What would you like to do?</div></div><div className="mt-3 space-y-1">{['Match this shot','Enhance colors','Improve skin tones','Create cinematic look','Fix exposure issues','Recommend LUT'].map(v=><button key={v} className="cc-action h-7 w-full px-3 text-left text-[7px] text-[#c5cbd5]">{v}</button>)}</div><button className="cc-primary mt-2 h-7 w-full text-[8px]">Analyze Shot</button></section>
          <section className="rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>SCENE ANALYSIS</PanelTitle><div className="space-y-3 p-3 text-[7px]">{[['Scene Type','Landscape'],['Lighting','Golden Hour'],['Contrast','Medium'],['Color Temperature','Warm'],['Skin Tones','Detected']].map(([a,b])=><div key={a} className="flex justify-between"><span>{a}</span><span>{b}</span></div>)}<button className="cc-action h-7 w-full">View Details</button></div></section>
          <section className="min-h-0 flex-1 rounded-[4px] border border-[#202732] bg-[#10151d]"><PanelTitle>KEYFRAME LIST</PanelTitle><div className="grid grid-cols-[20px_75px_1fr] gap-y-2 p-3 text-[7px]">{NODES.map(([id,name])=><div key={id} className="contents"><span>{id}</span><span>00:00:{id}:10</span><span>{name}</span></div>)}</div></section>
        </aside>
      </div>
      <footer className="flex h-5 shrink-0 items-center border-t border-[#202732] bg-[#0b1016] px-3 text-[7px] text-[#778292]"><Cpu size={9} className="mr-1 text-[#28cc72]"/>GPU Scopes Active <span className="mx-auto text-[#25ca70]">AI Color Engine: ON</span><span>24 fps</span></footer>
    </div>
  );
}

export default CineColorWorkspace;
