import React from 'react';
import { FolderOpen, ArrowRightLeft, Type, Wand2, Music, Shapes, Sticker, LayoutGrid } from 'lucide-react';

export function Sidebar() {
  const items = [
    { icon: FolderOpen, label: 'Media', active: true },
    { icon: ArrowRightLeft, label: 'Transitions' },
    { icon: Type, label: 'Titles' },
    { icon: Wand2, label: 'Effects' },
    { icon: Music, label: 'Audio' },
    { icon: Shapes, label: 'Elements' },
    { icon: Sticker, label: 'Stickers' },
    { icon: LayoutGrid, label: 'Projects' },
  ];

  return (
    <div className="w-[80px] h-full bg-[#0A1220] border-r border-[#1A2333] flex flex-col items-center py-4 shrink-0 overflow-y-auto custom-scrollbar">
      <div className="flex flex-col gap-2 w-full px-2">
        {items.map((item) => (
          <button
            key={item.label}
            className={`flex flex-col items-center justify-center gap-1.5 w-full aspect-square rounded-xl transition-all duration-200 group ${
              item.active 
                ? 'bg-[#2F6BFF]/10 text-[#2F6BFF]' 
                : 'text-slate-400 hover:bg-[#1A2333] hover:text-slate-200'
            }`}
          >
            <item.icon 
              size={22} 
              className={item.active ? 'text-[#2F6BFF]' : 'text-slate-400 group-hover:text-slate-200'} 
              strokeWidth={item.active ? 2.5 : 2}
            />
            <span className="text-[10px] font-medium tracking-wide">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
