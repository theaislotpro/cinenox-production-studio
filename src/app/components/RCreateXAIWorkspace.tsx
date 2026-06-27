import React, { useMemo, useState } from 'react';
import {
  ArrowUpFromLine,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  Circle,
  Code2,
  Folder,
  Folders,
  Grid2X2,
  HelpCircle,
  Home,
  Image,
  Link,
  Search,
  Settings,
  Sparkles,
  Star,
  Upload,
  Video,
  Wand2,
  Bot,
  Monitor,
  PenSquare,
  Play,
  Cpu,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { id: 'Home', icon: Home },
      { id: 'Library', icon: Folder },
      { id: 'Uploads', icon: ArrowUpFromLine },
    ],
  },
  {
    label: 'Create',
    items: [
      { id: 'Image', icon: Image },
      { id: 'Video', icon: Video },
      { id: 'Upscale', icon: Link },
    ],
  },
  {
    label: 'Learn',
    items: [
      { id: 'Learn', icon: BookOpen },
      { id: 'Models', icon: Bot },
      { id: 'Faq', icon: HelpCircle },
    ],
  },
  {
    label: 'Controls',
    items: [
      { id: 'Premium Plans', icon: Sparkles },
      { id: 'API Access', icon: Code2 },
      { id: 'Settings', icon: Settings },
    ],
  },
];

const FEATURE_TILES = [
  {
    id: 'image',
    title: 'Generate Image',
    detail: 'Create stills, concept art, and campaign visuals',
    icon: Image,
    accent: 'from-[#27391f] to-[#1f2f1a]',
    glow: '#67d43c',
  },
  {
    id: 'video',
    title: 'Generate Video',
    detail: 'Create short clips, motion scenes, and story moments',
    icon: Video,
    accent: 'from-[#17372f] to-[#152d24]',
    glow: '#2ed48a',
  },
  {
    id: 'upscale',
    title: 'Upscale Image',
    detail: 'Sharpen and enlarge existing artwork',
    icon: Link,
    accent: 'from-[#1b3142] to-[#172733]',
    glow: '#44c8ef',
  },
  {
    id: 'models',
    title: 'Generative Models',
    detail: 'Manage models, versions, and future integrations',
    icon: Cpu,
    accent: 'from-[#253154] to-[#1a223d]',
    glow: '#4f8aff',
  },
];

const TUTORIAL_CARDS = [
  {
    title: 'Video Tutorials',
    body: "Learn quickly with our tutorials. Whether you're a beginner or you need a faster workflow, these guides keep the interface simple.",
    action: 'Watch Now',
    icon: Play,
    accent: '#65c93d',
    bg: 'from-[#26282a] to-[#24262a]',
  },
  {
    title: 'Best Practices and Tips',
    body: 'Discover practical guidance for faster creative output, cleaner organization, and smoother production workflows.',
    action: 'Read Now',
    icon: PenSquare,
    accent: '#22b36f',
    bg: 'from-[#25272b] to-[#222428]',
  },
];

function localMediaUrl(path = '') {
  if (!path) return '';
  return window.cinenoxDesktop?.getMediaUrl?.(path) || path;
}

function SectionPanel({ title, children, action = null, className = '' }) {
  return (
    <section className={`rounded-[26px] bg-[#242428] ${className}`}>
      <div className="flex items-center justify-between px-6 pt-6">
        <div className="text-[18px] font-semibold text-[#f1f2f4]">{title}</div>
        {action}
      </div>
      {children}
    </section>
  );
}

function SidebarItem({ label, Icon, active = false }) {
  return (
    <button
      type="button"
      className={`flex h-12 w-full items-center gap-3 rounded-[16px] px-4 text-left transition-colors ${
        active ? 'bg-[#2a2c31] text-[#79d23a]' : 'text-[#d7d8dc] hover:bg-white/[0.03] hover:text-white'
      }`}
    >
      <Icon size={19} strokeWidth={active ? 2.2 : 1.9} />
      <span className="text-[16px] leading-none">{label}</span>
    </button>
  );
}

function FeatureTile({ tile, active = false, onClick }) {
  const Icon = tile.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-[108px] min-w-0 items-center gap-4 rounded-[24px] border border-white/6 bg-gradient-to-br ${tile.accent} px-5 text-left transition-transform hover:-translate-y-0.5 ${
        active ? 'ring-1 ring-white/10' : ''
      }`}
      style={{ boxShadow: active ? `0 0 0 1px ${tile.glow}22, 0 18px 34px rgba(0,0,0,0.22)` : 'none' }}
    >
      <div
        className="flex h-[98px] w-[98px] shrink-0 items-center justify-center rounded-[26px] bg-black/20"
        style={{ color: tile.glow }}
      >
        <Icon size={34} strokeWidth={1.8} />
      </div>
      <div className="min-w-0">
        <div className="text-[17px] font-medium text-[#a6abb2]">{tile.title.split(' ')[0]}</div>
        <div className="text-[22px] font-semibold leading-[1.02] text-[#f2f3f5]">{tile.title.split(' ').slice(1).join(' ')}</div>
        <div className="mt-2 max-w-[185px] text-[12px] leading-5 text-[#a2a6ac]">{tile.detail}</div>
      </div>
    </button>
  );
}

function CreationCard({ thumb, title, subtitle, rank }) {
  return (
    <div className="overflow-hidden rounded-[34px] bg-[#fafafa] text-[#111] shadow-[0_16px_34px_rgba(0,0,0,0.14)]">
      <div className="relative aspect-[4/4.55] bg-[#f5f4f1]">
        {thumb ? (
          <img src={thumb} alt={title} className="h-full w-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(circle_at_30%_24%,rgba(255,193,143,0.48),transparent_32%),radial-gradient(circle_at_70%_16%,rgba(187,164,235,0.32),transparent_26%),linear-gradient(180deg,#f8f5f1_0%,#f2f0ef_100%)]" />
        )}
        <div className="absolute left-4 top-4 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#45413c] backdrop-blur">
          {String(rank).padStart(2, '0')}
        </div>
      </div>
      <div className="px-4 pb-4 pt-3">
        <div className="text-[12px] font-semibold text-[#2b2825]">{title}</div>
        <div className="mt-1 text-[11px] text-[#7c766f]">{subtitle}</div>
      </div>
    </div>
  );
}

export function RCreateXAIWorkspace({ mediaAssets = [] }) {
  const [activeNav, setActiveNav] = useState('Home');
  const [activeFeature, setActiveFeature] = useState('image');
  const [searchText, setSearchText] = useState('');
  const thumbnails = useMemo(() => (
    mediaAssets
      .filter((asset) => ['video', 'image', 'raw'].includes(asset.kind || asset.type))
      .map((asset) => localMediaUrl(asset.thumbnailPath || asset.thumbnail || asset.path))
      .filter(Boolean)
  ), [mediaAssets]);

  const creationCards = useMemo(() => {
    const recent = thumbnails.slice(0, 6);
    const fallbackTitles = ['Portrait Study', 'Soft Animal Render', 'Studio Horse', 'Minimal Concept', 'Nature Frame', 'Wooden Prototype'];
    return fallbackTitles.map((title, index) => ({
      title,
      subtitle: index % 2 === 0 ? 'Trending' : 'Fresh render',
      thumb: recent[index] || '',
      rank: index + 1,
    }));
  }, [thumbnails]);

  const activeFeatureData = FEATURE_TILES.find((tile) => tile.id === activeFeature) || FEATURE_TILES[0];

  return (
    <div className="flex h-full min-h-0 overflow-hidden bg-[#1e1f23] font-['Avenir_Next','Segoe_UI',sans-serif] text-[#eef1f7]">
      <aside className="flex w-[274px] shrink-0 flex-col bg-[#26272b] px-3 py-3">
        <button
          type="button"
          className="mb-6 flex h-12 items-center gap-3 rounded-[18px] px-3 text-left text-[#79d23a] hover:bg-white/[0.03]"
          onClick={() => setActiveNav('Home')}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/18">
            <ChevronLeft size={18} />
          </div>
          <span className="text-[22px] font-semibold tracking-[-0.03em]">AI Content</span>
        </button>

        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5">
            <div className="px-3 text-[14px] font-medium text-[#7e7f84]">{group.label}</div>
            <div className="mt-2 space-y-1">
              {group.items.map(({ id, icon: Icon }) => (
                <SidebarItem key={id} label={id} Icon={Icon} active={activeNav === id} />
              ))}
            </div>
          </div>
        ))}

        <div className="mt-auto rounded-[22px] bg-[#242529] px-4 py-5 text-center">
          <div className="text-[17px] font-medium leading-7 text-[#d6d7db]">Go premium to get all the cool features!</div>
          <button type="button" className="mt-6 text-[20px] font-semibold text-[#67c13a]">
            View Plans
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto px-6 pb-6 pt-4">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-5">
          <div className="text-center text-[22px] font-semibold tracking-[-0.04em] text-[#f1f2f4]">
            Time to Get Creative!
          </div>

          <SectionPanel
            title=""
            className="relative overflow-hidden bg-[#242428] px-6 pb-6 pt-5"
            action={<span />}
          >
            <div className="absolute inset-0 opacity-60">
              <div className="absolute -left-24 top-12 h-64 w-64 rounded-full border border-dashed border-white/8" />
              <div className="absolute right-0 top-6 h-80 w-80 rounded-full border border-dashed border-white/8" />
            </div>
            <div className="relative grid grid-cols-4 gap-4">
              {FEATURE_TILES.map((tile) => (
                <FeatureTile
                  key={tile.id}
                  tile={tile}
                  active={activeFeature === tile.id}
                  onClick={() => setActiveFeature(tile.id)}
                />
              ))}
            </div>
            <div className="relative mt-4 flex items-center justify-between rounded-[24px] bg-black/12 px-5 py-3 text-[12px] text-[#a5abb3]">
              <div className="flex items-center gap-2">
                <Star size={15} className="text-[#7fd83c]" />
                <span>Selected module:</span>
                <span className="text-[#eef1f7]">{activeFeatureData.title}</span>
              </div>
              <div className="text-right text-[#6bc0ff]">Future model hooks ready</div>
            </div>
          </SectionPanel>

          <div className="grid grid-cols-2 gap-5">
            {TUTORIAL_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <SectionPanel key={card.title} title={card.title} className="min-h-[302px] overflow-hidden bg-[#26272b]">
                  <div className="grid h-[220px] grid-cols-[1.2fr_.8fr] gap-4 px-6 pb-6 pt-1">
                    <div className="flex flex-col justify-between">
                      <p className="max-w-[470px] text-[18px] leading-[1.65] text-[#a1a2a6]">{card.body}</p>
                      <button
                        type="button"
                        className="inline-flex h-12 w-[168px] items-center justify-center gap-2 rounded-full text-[18px] font-medium text-[#6dc62c]"
                        style={{ background: `${card.accent}20` }}
                      >
                        <Icon size={18} />
                        {card.action}
                      </button>
                    </div>
                    <div className={`flex items-center justify-center rounded-[28px] bg-gradient-to-br ${card.bg}`}>
                      <Icon size={82} strokeWidth={1.5} style={{ color: card.accent }} />
                    </div>
                  </div>
                </SectionPanel>
              );
            })}
          </div>

          <SectionPanel
            title="Recent Creations"
            className="bg-transparent"
            action={(
              <div className="flex items-center gap-3">
                <div className="relative">
                  <input
                    value={searchText}
                    onChange={(event) => setSearchText(event.target.value)}
                    placeholder="Search"
                    className="h-12 w-[340px] rounded-[18px] bg-[#242428] px-4 pr-11 text-[16px] text-[#eef1f7] outline-none placeholder:text-[#8a8c91]"
                  />
                  <Search size={19} className="absolute right-4 top-1/2 -translate-y-1/2 text-[#7f8085]" />
                </div>
                <button type="button" className="flex h-12 items-center gap-3 rounded-[18px] bg-[#242428] px-4 text-[15px] text-[#d6d7db]">
                  <span className="text-[#8d8f95]">Popularity</span>
                  <span>Trending</span>
                  <ChevronDown size={18} />
                </button>
                <button type="button" className="flex h-12 items-center gap-3 rounded-[18px] bg-[#242428] px-4 text-[15px] text-[#d6d7db]">
                  <span className="text-[#8d8f95]">Theme</span>
                  <span>All</span>
                  <ChevronDown size={18} />
                </button>
              </div>
            )}
          >
            <div className="grid grid-cols-3 gap-4 px-6 pb-6 pt-4">
              {creationCards
                .filter((item) => item.title.toLowerCase().includes(searchText.toLowerCase()))
                .map((card) => (
                  <CreationCard key={card.title} thumb={card.thumb} title={card.title} subtitle={card.subtitle} rank={card.rank} />
                ))}
            </div>
          </SectionPanel>

          <div className="grid grid-cols-[1fr_.9fr] gap-5">
            <SectionPanel
              title="Feature Modules"
              className="bg-[#242428]"
              action={<Folders size={19} className="text-[#7a7e84]" />}
            >
              <div className="grid grid-cols-2 gap-4 px-6 pb-6 pt-4">
                {[
                  ['Image', 'Create and refine stills'],
                  ['Video', 'Generate cinematic motion'],
                  ['Upscale', 'Enhance detail and size'],
                  ['Models', 'Organize model presets'],
                ].map(([name, detail]) => (
                  <button
                    key={name}
                    type="button"
                    className="rounded-[22px] bg-[#2b2c30] px-5 py-4 text-left transition hover:bg-[#303138]"
                    onClick={() => setActiveFeature(String(name).toLowerCase())}
                  >
                    <div className="text-[18px] font-semibold text-[#f0f2f4]">{name}</div>
                    <div className="mt-2 text-[12px] leading-6 text-[#a1a4ab]">{detail}</div>
                  </button>
                ))}
              </div>
            </SectionPanel>

            <SectionPanel
              title="System & Controls"
              className="bg-[#242428]"
              action={<Monitor size={19} className="text-[#7a7e84]" />}
            >
              <div className="px-6 pb-6 pt-4">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    ['CPU', '64%'],
                    ['GPU', '41%'],
                    ['VRAM', '52%'],
                    ['Disk', '29%'],
                  ].map(([name, value]) => (
                    <div key={name} className="rounded-[18px] bg-[#2b2c30] px-4 py-3">
                      <div className="flex items-center justify-between text-[12px] text-[#a9acb1]">
                        <span>{name}</span>
                        <span className="text-[#eef1f7]">{value}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[18px] bg-[#2f3237] text-[16px] text-[#e6e7ea]">
                  <Wand2 size={18} className="text-[#79d23a]" />
                  Start AI Content
                </button>
              </div>
            </SectionPanel>
          </div>
        </div>
      </main>
    </div>
  );
}
