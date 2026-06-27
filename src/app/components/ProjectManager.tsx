import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  DatabaseBackup,
  Clock3,
  Database,
  FilePlus2,
  Film,
  Folder,
  FolderOpen,
  Grid3X3,
  Image as ImageIcon,
  Import,
  List,
  MoreVertical,
  Plus,
  Search,
  Settings2,
  Star,
  Upload,
  X,
} from 'lucide-react';

const EMPTY_PROJECT = {
  name: '',
  folderId: '',
  resolution: '1920 x 1080',
  frameRate: '24',
  colorSpace: 'Rec.709',
  audioSampleRate: '48000',
  location: '',
  notes: '',
  thumbnailPath: '',
};

function formatDate(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function ProjectThumbnail({ project, className = '' }) {
  if (project?.thumbnailPath) {
    return (
      <img
        src={window.cinenoxDesktop?.getMediaUrl?.(project.thumbnailPath) || project.thumbnailPath}
        alt=""
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  return (
    <div className={`flex h-full w-full items-center justify-center bg-[#2b2d33] text-[#747a84] ${className}`}>
      <Film size={34} strokeWidth={1.4} />
    </div>
  );
}

export function ProjectManager({ onOpenProjectData, onOpenSettings }) {
  const [folders, setFolders] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState('recent');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('grid');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [newProject, setNewProject] = useState(EMPTY_PROJECT);

  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await window.cinenoxDesktop?.projectManagerList?.();
      if (result?.canceled) throw new Error(result.error || 'Unable to load projects.');
      setFolders(result?.folders || []);
      setProjects(result?.projects || []);
      setNewProject((current) => ({
        ...current,
        location: current.location || result?.defaultLocation || '',
      }));
      setSelectedProjectId((current) => current || result?.projects?.[0]?.id || '');
    } catch (nextError) {
      setError(String(nextError?.message || nextError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const visibleProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((project) => {
      if (selectedFilter === 'favorites' && !project.favorite) return false;
      if (selectedFilter === 'archives' && !project.archived) return false;
      if (selectedFilter === 'recent' && project.archived) return false;
      if (selectedFilter.startsWith('folder:') && project.folderId !== selectedFilter.slice(7)) return false;
      if (!query) return true;
      const folderName = folders.find((folder) => folder.id === project.folderId)?.name || '';
      return `${project.name} ${folderName} ${project.notes}`.toLowerCase().includes(query);
    });
  }, [folders, projects, search, selectedFilter]);

  const selectedProject = projects.find((project) => project.id === selectedProjectId) || visibleProjects[0] || null;

  const openProject = async (project = selectedProject) => {
    if (!project?.id || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await window.cinenoxDesktop?.projectManagerOpenProject?.(project.id);
      if (result?.canceled || !result?.data) throw new Error(result?.error || 'Unable to open project.');
      onOpenProjectData?.(result.data, project);
    } catch (nextError) {
      setError(String(nextError?.message || nextError));
    } finally {
      setBusy(false);
    }
  };

  const createFolder = async () => {
    const name = window.prompt('Folder name');
    if (!name?.trim()) return;
    const result = await window.cinenoxDesktop?.projectManagerCreateFolder?.({ name: name.trim() });
    if (result?.canceled) {
      setError(result.error || 'Unable to create folder.');
      return;
    }
    await refresh();
    setSelectedFilter(`folder:${result.folder.id}`);
  };

  const createProject = async () => {
    if (!newProject.name.trim() || !newProject.location.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const projectId = `project_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const result = await window.cinenoxDesktop?.projectManagerCreateProject?.({
        ...newProject,
        id: projectId,
        data: JSON.stringify({
          version: 3,
          project: {
            id: projectId,
            name: newProject.name.trim(),
            preset: 'Cinema',
            settings: {
              resolution: (() => {
                const [width, height] = newProject.resolution.split('x').map((value) => Number(value.trim()) || 0);
                return { width: width || 1920, height: height || 1080 };
              })(),
              frameRate: Number(newProject.frameRate) || 24,
              colorSpace: newProject.colorSpace,
              audioSampleRate: Number(newProject.audioSampleRate) || 48000,
            },
            notes: newProject.notes,
          },
        }),
      });
      if (result?.canceled || !result?.data) throw new Error(result?.error || 'Unable to create project.');
      setShowCreateProject(false);
      setNewProject((current) => ({ ...EMPTY_PROJECT, location: current.location }));
      onOpenProjectData?.(result.data, result.project);
    } catch (nextError) {
      setError(String(nextError?.message || nextError));
    } finally {
      setBusy(false);
    }
  };

  const importProject = async () => {
    const result = await window.cinenoxDesktop?.projectManagerImportProject?.();
    if (result?.canceled) {
      if (result?.error) setError(result.error);
      return;
    }
    await refresh();
    if (result?.project?.id) setSelectedProjectId(result.project.id);
  };

  const updateSelectedProject = async (updates) => {
    if (!selectedProject?.id) return;
    const result = await window.cinenoxDesktop?.projectManagerUpdateProject?.(selectedProject.id, updates);
    if (result?.canceled) {
      setError(result.error || 'Unable to update project.');
      return;
    }
    setProjects((current) => current.map((project) => project.id === selectedProject.id ? result.project : project));
  };

  const folderCount = (folderId) => projects.filter((project) => project.folderId === folderId && !project.archived).length;

  return (
    <div className="project-manager-shell resolve-surface flex h-screen w-screen flex-col overflow-hidden bg-[#2e2f36] text-[#e4e7ec]">
      <style>{`
        .project-manager-shell button {
          border: 1px solid #4b4d55;
          border-radius: 6px;
          background: #32333a;
          color: #dde1e8;
          box-shadow: none;
          transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease, transform 150ms ease, box-shadow 150ms ease;
        }
        .project-manager-shell button:hover {
          border-color: #676b73;
          background: #383a42;
          color: #ffffff;
        }
        .project-manager-shell button:focus-visible {
          outline: 1px solid rgba(121,226,154,0.7);
          outline-offset: 1px;
        }
        .project-manager-shell input,
        .project-manager-shell select,
        .project-manager-shell textarea {
          user-select: text;
          border: 1px solid #4c4f57;
          background: #23242a;
          color: #e1e4ea;
        }
        .project-manager-shell input::placeholder,
        .project-manager-shell textarea::placeholder { color: #8f949f; }
        .project-manager-shell .resolve-tree-flat,
        .project-manager-shell .resolve-pool-plain,
        .project-manager-shell .resolve-pool-card {
          border: 0 !important;
          background: transparent;
          box-shadow: none;
        }
        .project-manager-shell .resolve-pool-card:hover { background: transparent; }
        .project-manager-shell .custom-scrollbar::-webkit-scrollbar { width: 8px; height: 8px; }
        .project-manager-shell .custom-scrollbar::-webkit-scrollbar-track { background: #1d1e23; }
        .project-manager-shell .custom-scrollbar::-webkit-scrollbar-thumb {
          border: 2px solid #1d1e23;
          border-radius: 4px;
          background: #555861;
        }
      `}</style>
      <div className="resolve-toolbar flex h-[46px] shrink-0 items-center gap-2 px-3">
        <div className="mr-3 flex items-center gap-2 border-r border-[#3b3c43] pr-4">
          <Database size={16} className="text-[#8ee3a6]" />
          <div>
            <div className="text-[12px] font-semibold text-[#f0f2f6]">Project Manager</div>
            <div className="text-[8px] uppercase tracking-[0.14em] text-[#818690]">CiNENOX Production Studio 26</div>
          </div>
        </div>
        <button type="button" onClick={() => setShowCreateProject(true)} className="flex h-7 items-center gap-1.5 px-3 text-[10px] font-semibold">
          <FilePlus2 size={12} /> New Project
        </button>
        <button type="button" onClick={createFolder} className="flex h-7 items-center gap-1.5 px-3 text-[10px] font-semibold">
          <FolderOpen size={12} /> New Folder
        </button>
        <div className="mx-2 flex h-7 min-w-[240px] max-w-[430px] flex-1 items-center rounded-[6px] border border-[#4c4f57] bg-[#23242a] px-3">
          <Search size={12} className="mr-2 text-[#9298a2]" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search projects"
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-[10px] outline-none placeholder:text-[#858b95]"
          />
        </div>
        <button type="button" onClick={importProject} className="flex h-7 items-center gap-1.5 px-3 text-[10px]"><Import size={12} /> Import</button>
        <button type="button" disabled={!selectedProject} onClick={() => window.cinenoxDesktop?.projectManagerExportProject?.(selectedProject.id)} className="flex h-7 items-center gap-1.5 px-3 text-[10px] disabled:opacity-35"><Upload size={12} /> Export</button>
        <button type="button" disabled={!selectedProject} onClick={() => window.cinenoxDesktop?.projectManagerBackupProject?.(selectedProject.id)} className="flex h-7 items-center gap-1.5 px-3 text-[10px] disabled:opacity-35"><DatabaseBackup size={12} /> Backup</button>
        <button type="button" onClick={onOpenSettings} className="flex h-7 w-7 items-center justify-center"><Settings2 size={12} /></button>
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-[236px] shrink-0 flex-col border-r border-[#25262c] bg-[#2b2c31]">
          <div className="border-b border-[#3b3c43] px-3 py-3 text-[10px] font-semibold text-[#d6dae0]">Library</div>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto py-2 text-[10px]">
            {[
              ['recent', 'Recent Projects', Clock3, projects.filter((project) => !project.archived).length],
              ['favorites', 'Favorites', Star, projects.filter((project) => project.favorite && !project.archived).length],
              ['archives', 'Archives', Archive, projects.filter((project) => project.archived).length],
            ].map(([id, label, Icon, count]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedFilter(id)}
                className={`resolve-pool-plain relative flex h-8 w-full items-center gap-2 px-3 text-left ${selectedFilter === id ? 'bg-[#25312a] text-[#effaf2] after:absolute after:left-0 after:top-0 after:h-full after:w-[2px] after:bg-[#79e29a]' : 'text-[#c6cad1] hover:bg-[#303137] hover:text-white'}`}
              >
                <Icon size={12} className={selectedFilter === id ? 'text-[#9ef0b4]' : 'text-[#aeb4bf]'} />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                <span className="text-[#858b94]">{count}</span>
              </button>
            ))}
            <div className="mt-4 border-t border-[#3b3c43] px-3 pb-2 pt-3 font-semibold text-[#d6dae0]">Folders</div>
            {!folders.length ? <div className="px-3 py-2 text-[9px] text-[#777d86]">No folders created</div> : null}
            {folders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                onClick={() => setSelectedFilter(`folder:${folder.id}`)}
                className={`resolve-pool-plain relative flex h-8 w-full items-center gap-2 px-3 text-left ${selectedFilter === `folder:${folder.id}` ? 'bg-[#25312a] text-[#effaf2] after:absolute after:left-0 after:top-0 after:h-full after:w-[2px] after:bg-[#79e29a]' : 'text-[#c6cad1] hover:bg-[#303137] hover:text-white'}`}
              >
                <Folder size={12} className={selectedFilter === `folder:${folder.id}` ? 'text-[#9ef0b4]' : 'text-[#aeb4bf]'} />
                <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                <span className="text-[#858b94]">{folderCount(folder.id)}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={createFolder} className="m-3 flex h-8 items-center justify-center gap-2 text-[10px]"><Plus size={12} /> Add Folder</button>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col bg-[#34353c]">
          <div className="flex h-9 shrink-0 items-center justify-between border-b border-[#292a30] px-4 text-[10px]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#f0f2f6]">Projects</span>
              <span className="rounded-full border border-white/10 bg-[#2a2c33] px-2 py-0.5 text-[9px] text-[#d7dbe2]">{visibleProjects.length}</span>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setViewMode('grid')} className={`resolve-tree-flat flex h-6 w-6 items-center justify-center ${viewMode === 'grid' ? 'text-[#9ef0b4]' : 'text-[#aeb4bf]'}`}><Grid3X3 size={12} /></button>
              <button type="button" onClick={() => setViewMode('list')} className={`resolve-tree-flat flex h-6 w-6 items-center justify-center ${viewMode === 'list' ? 'text-[#9ef0b4]' : 'text-[#aeb4bf]'}`}><List size={12} /></button>
              <button type="button" className="resolve-tree-flat flex h-6 w-6 items-center justify-center text-[#aeb4bf]"><MoreVertical size={12} /></button>
            </div>
          </div>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
            {loading ? <div className="flex h-full items-center justify-center text-[11px] text-[#9298a2]">Loading projects…</div> : null}
            {!loading && !visibleProjects.length ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <FolderOpen size={36} className="text-[#6f747d]" strokeWidth={1.3} />
                <div className="mt-4 text-[13px] font-semibold text-[#d9dde3]">No projects here</div>
                <div className="mt-1 text-[10px] text-[#858b94]">Create or import a CiNENOX project.</div>
                <button type="button" onClick={() => setShowCreateProject(true)} className="mt-4 flex h-8 items-center gap-2 px-4 text-[10px]"><Plus size={12} /> New Project</button>
              </div>
            ) : null}
            {viewMode === 'grid' ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-4">
                {visibleProjects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => setSelectedProjectId(project.id)}
                    onDoubleClick={() => openProject(project)}
                    className={`resolve-pool-card group overflow-hidden rounded-[10px] text-left transition duration-180 hover:-translate-y-1 hover:shadow-[0_16px_30px_rgba(0,0,0,0.28)] ${selectedProject?.id === project.id ? 'ring-1 ring-[#79e29a]/80 shadow-[0_0_24px_rgba(121,226,154,0.12)]' : 'ring-1 ring-white/[0.05]'}`}
                  >
                    <div className="relative aspect-video overflow-hidden bg-[#292b30]">
                      <ProjectThumbnail project={project} className="transition duration-300 group-hover:scale-[1.035]" />
                      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-8">
                        <span className="rounded-full bg-black/55 px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[0.09em] text-[#dbe1e8]">{project.status}</span>
                        {project.favorite ? <Star size={12} fill="currentColor" className="text-[#9ef0b4]" /> : null}
                      </div>
                    </div>
                    <div className="bg-[#2d2f35] p-3">
                      <div className="truncate text-[11px] font-semibold text-[#f0f2f6]">{project.name}</div>
                      <div className="mt-1 truncate text-[9px] text-[#858b94]">{folders.find((folder) => folder.id === project.folderId)?.name || 'Unfiled'}</div>
                      <div className="mt-3 flex items-center justify-between text-[8px] text-[#8f959f]">
                        <span>{formatDate(project.updatedAt)}</span>
                        <span>{project.timelineCount} timeline{project.timelineCount === 1 ? '' : 's'}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-1">
                {visibleProjects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => setSelectedProjectId(project.id)}
                    onDoubleClick={() => openProject(project)}
                    className={`resolve-pool-plain grid h-12 w-full grid-cols-[minmax(0,1fr)_150px_120px_90px] items-center gap-3 px-3 text-left text-[10px] ${selectedProject?.id === project.id ? 'bg-[#25312a] text-[#effaf2]' : 'hover:bg-[#303137]'}`}
                  >
                    <span className="flex min-w-0 items-center gap-3"><Film size={13} className="text-[#aeb4bf]" /><span className="truncate font-semibold">{project.name}</span></span>
                    <span className="truncate text-[#aeb4bf]">{folders.find((folder) => folder.id === project.folderId)?.name || 'Unfiled'}</span>
                    <span className="text-[#9298a2]">{formatDate(project.updatedAt)}</span>
                    <span className="text-right text-[#9298a2]">{project.timelineCount} timeline</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </main>

        <aside className="flex w-[310px] shrink-0 flex-col border-l border-[#25262c] bg-[#2b2c31]">
          <div className="border-b border-[#3b3c43] px-4 py-3 text-[10px] font-semibold text-[#d6dae0]">Project Details</div>
          {selectedProject ? (
            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
              <div className="aspect-video overflow-hidden rounded-[8px] border border-white/[0.06] bg-[#292b30]"><ProjectThumbnail project={selectedProject} /></div>
              <div className="mt-4 flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold text-[#f0f2f6]">{selectedProject.name}</div>
                  <div className="mt-1 truncate text-[9px] text-[#858b94]">{selectedProject.rootPath}</div>
                </div>
                <button type="button" onClick={() => updateSelectedProject({ favorite: !selectedProject.favorite })} className="resolve-tree-flat flex h-7 w-7 items-center justify-center">
                  <Star size={13} fill={selectedProject.favorite ? 'currentColor' : 'none'} className={selectedProject.favorite ? 'text-[#9ef0b4]' : 'text-[#9298a2]'} />
                </button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-[9px]">
                {[
                  ['Resolution', selectedProject.resolution],
                  ['Frame Rate', `${selectedProject.frameRate} fps`],
                  ['Color Space', selectedProject.colorSpace],
                  ['Audio', `${selectedProject.audioSampleRate / 1000} kHz`],
                  ['Created', formatDate(selectedProject.createdAt)],
                  ['Modified', formatDate(selectedProject.updatedAt)],
                  ['Timelines', selectedProject.timelineCount],
                  ['Status', selectedProject.status],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-[7px] border border-white/[0.045] bg-[#303137] p-2.5">
                    <div className="text-[8px] uppercase tracking-[0.08em] text-[#858b94]">{label}</div>
                    <div className="mt-1 truncate font-semibold text-[#dfe3e8]">{value}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <div className="mb-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-[#9298a2]">Notes</div>
                <textarea
                  key={selectedProject.id}
                  defaultValue={selectedProject.notes}
                  onBlur={(event) => updateSelectedProject({ notes: event.target.value })}
                  placeholder="Project notes"
                  className="h-24 w-full resize-none rounded-[7px] px-3 py-2 text-[10px] leading-5 outline-none"
                />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => openProject()} disabled={busy} className="col-span-2 flex h-9 items-center justify-center gap-2 bg-[#25312a] text-[10px] font-semibold text-[#a9efbf] disabled:opacity-45"><FolderOpen size={13} /> {busy ? 'Opening…' : 'Open Project'}</button>
                <button type="button" onClick={() => window.cinenoxDesktop?.projectManagerBackupProject?.(selectedProject.id)} className="flex h-8 items-center justify-center gap-1.5 text-[9px]"><DatabaseBackup size={11} /> Backup</button>
                <button type="button" onClick={() => updateSelectedProject({ archived: !selectedProject.archived })} className="flex h-8 items-center justify-center gap-1.5 text-[9px]"><Archive size={11} /> {selectedProject.archived ? 'Restore' : 'Archive'}</button>
              </div>
            </div>
          ) : <div className="flex flex-1 items-center justify-center text-[10px] text-[#858b94]">Select a project</div>}
        </aside>
      </div>

      {error ? (
        <div className="absolute bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-[8px] border border-[#6a3434] bg-[#351d1d] px-4 py-2 text-[10px] text-[#ffd0d0] shadow-xl">
          <span>{error}</span><button type="button" onClick={() => setError('')} className="resolve-tree-flat"><X size={12} /></button>
        </div>
      ) : null}

      {showCreateProject ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65" onClick={() => !busy && setShowCreateProject(false)}>
          <div className="w-[720px] overflow-hidden rounded-[12px] border border-[#4b4d55] bg-[#2e2f36] shadow-[0_28px_80px_rgba(0,0,0,0.62)]" onClick={(event) => event.stopPropagation()}>
            <div className="flex h-11 items-center justify-between border-b border-[#3b3c43] bg-[#23242a] px-4">
              <div><div className="text-[12px] font-semibold">New Project</div><div className="text-[8px] uppercase tracking-[0.12em] text-[#858b94]">Create CiNENOX project structure</div></div>
              <button type="button" onClick={() => setShowCreateProject(false)} disabled={busy} className="resolve-tree-flat flex h-7 w-7 items-center justify-center"><X size={13} /></button>
            </div>
            <div className="grid grid-cols-[1fr_1fr] gap-x-5 gap-y-3 p-5 text-[10px]">
              <label className="col-span-2"><span className="mb-1 block text-[#aeb4bf]">Project Name</span><input autoFocus value={newProject.name} onChange={(event) => setNewProject((current) => ({ ...current, name: event.target.value }))} className="h-8 w-full rounded-[6px] px-3 outline-none" /></label>
              <label><span className="mb-1 block text-[#aeb4bf]">Folder</span><select value={newProject.folderId} onChange={(event) => setNewProject((current) => ({ ...current, folderId: event.target.value }))} className="h-8 w-full rounded-[6px] px-2"><option value="">Unfiled</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>
              <label><span className="mb-1 block text-[#aeb4bf]">Resolution</span><select value={newProject.resolution} onChange={(event) => setNewProject((current) => ({ ...current, resolution: event.target.value }))} className="h-8 w-full rounded-[6px] px-2"><option>1920 x 1080</option><option>3840 x 2160</option><option>4096 x 2160</option><option>7680 x 4320</option></select></label>
              <label><span className="mb-1 block text-[#aeb4bf]">Frame Rate</span><select value={newProject.frameRate} onChange={(event) => setNewProject((current) => ({ ...current, frameRate: event.target.value }))} className="h-8 w-full rounded-[6px] px-2">{['23.976', '24', '25', '29.97', '30', '50', '59.94', '60'].map((value) => <option key={value}>{value}</option>)}</select></label>
              <label><span className="mb-1 block text-[#aeb4bf]">Color Space</span><select value={newProject.colorSpace} onChange={(event) => setNewProject((current) => ({ ...current, colorSpace: event.target.value }))} className="h-8 w-full rounded-[6px] px-2"><option>Rec.709</option><option>Rec.2020</option><option>DCI-P3</option><option>ACEScct</option></select></label>
              <label><span className="mb-1 block text-[#aeb4bf]">Audio Sample Rate</span><select value={newProject.audioSampleRate} onChange={(event) => setNewProject((current) => ({ ...current, audioSampleRate: event.target.value }))} className="h-8 w-full rounded-[6px] px-2"><option value="48000">48 kHz</option><option value="96000">96 kHz</option></select></label>
              <div><span className="mb-1 block text-[#aeb4bf]">Thumbnail</span><label className="flex h-8 cursor-pointer items-center gap-2 rounded-[6px] border border-[#4c4f57] bg-[#23242a] px-3 text-[#dfe3e8]"><ImageIcon size={12} /><span className="min-w-0 flex-1 truncate">{newProject.thumbnailPath ? newProject.thumbnailPath.split('/').pop() : 'Choose image'}</span><input type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) setNewProject((current) => ({ ...current, thumbnailPath: window.cinenoxDesktop?.getPathForFile?.(file) || file.path || '' })); }} /></label></div>
              <div className="col-span-2"><span className="mb-1 block text-[#aeb4bf]">Location</span><div className="flex gap-2"><input value={newProject.location} onChange={(event) => setNewProject((current) => ({ ...current, location: event.target.value }))} className="h-8 min-w-0 flex-1 rounded-[6px] px-3 outline-none" /><button type="button" onClick={async () => { const result = await window.cinenoxDesktop?.projectManagerPickLocation?.(); if (!result?.canceled) setNewProject((current) => ({ ...current, location: result.path })); }} className="h-8 px-4 text-[9px]">Browse</button></div></div>
              <label className="col-span-2"><span className="mb-1 block text-[#aeb4bf]">Notes</span><textarea value={newProject.notes} onChange={(event) => setNewProject((current) => ({ ...current, notes: event.target.value }))} className="h-20 w-full resize-none rounded-[6px] px-3 py-2 outline-none" /></label>
            </div>
            <div className="flex h-12 items-center justify-end gap-2 border-t border-[#3b3c43] bg-[#292a30] px-5">
              <button type="button" onClick={() => setShowCreateProject(false)} disabled={busy} className="h-8 px-4 text-[10px]">Cancel</button>
              <button type="button" onClick={createProject} disabled={!newProject.name.trim() || !newProject.location.trim() || busy} className="h-8 bg-[#25312a] px-5 text-[10px] font-semibold text-[#a9efbf] disabled:opacity-35">{busy ? 'Creating…' : 'Create Project'}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
