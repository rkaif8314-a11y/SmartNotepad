'use client';

import React, { useMemo } from 'react';
import { FileText, Pin, Star, Clock3, Plus, Search, TrendingUp, Folder, ArrowRight, Sparkles } from 'lucide-react';
import { type Note, type Folder as FolderType, formatRelativeTime } from '@/lib/notesStorage';
import NotesActivityChart from './NotesActivityChart';
import { toast } from 'sonner';

interface Props { notes: Note[]; folders: FolderType[]; onCreateNote: () => void; onSelectNote: (id: string) => void; onOpenSearch: () => void; }

export default function DashboardHome({ notes, folders, onCreateNote, onSelectNote, onOpenSearch }: Props) {
  const pinned = notes.filter(n => n.isPinned); const favorites = notes.filter(n => n.isFavorite);
  const recent = [...notes].sort((a,b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0,6);
  const totalWords = useMemo(() => notes.reduce((sum, n) => sum + n.wordCount, 0), [notes]);
  const activityData = useMemo(() => { const days: {day:string;notes:number}[] = []; const today = new Date(); for (let i=6;i>=0;i--) { const d = new Date(today); d.setHours(0,0,0,0); d.setDate(today.getDate()-i); const date = d.toISOString().slice(0,10); days.push({ day:d.toLocaleDateString('en-US',{weekday:'short'}), notes:notes.filter(n=>n.updatedAt.startsWith(date)).length }); } return days; }, [notes]);
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const cards = [
    {label:'Notes', value:notes.length, icon:FileText, tone:'bg-secondary text-primary'},
    {label:'Pinned', value:pinned.length, icon:Pin, tone:'bg-violet-50 text-violet-600 dark:bg-violet-950/40 dark:text-violet-300'},
    {label:'Favorites', value:favorites.length, icon:Star, tone:'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300'},
    {label:'Words written', value:totalWords.toLocaleString(), icon:TrendingUp, tone:'bg-teal-50 text-teal-600 dark:bg-teal-950/40 dark:text-teal-300'},
  ];

  const handleCardAction = (label: string) => {
    if (label === 'Words written') {
      document.getElementById('writing-activity')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const target = label === 'Pinned'
      ? pinned[0]
      : label === 'Favorites'
        ? favorites[0]
        : recent[0];
    if (target) {
      onSelectNote(target.id);
      return;
    }
    if (label === 'Notes') onCreateNote();
    else toast.info(label === 'Pinned' ? 'No pinned notes yet. Pin a note to find it here.' : 'No favorite notes yet. Star a note to find it here.');
  };

  return <div className="h-full overflow-y-auto scrollbar-thin bg-background"><div className="max-w-[1500px] mx-auto px-5 sm:px-7 lg:px-10 xl:px-14 py-7 lg:py-9">
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 mb-7"><div><p className="text-sm font-medium text-primary mb-1">Your workspace</p><h1 className="text-3xl sm:text-[34px] font-bold tracking-[-.035em]">{greeting}.</h1><p className="mt-1.5 text-sm text-muted-foreground">A calm place to capture ideas, plans, and everything worth remembering.</p></div><div className="flex items-center gap-2"><button onClick={onOpenSearch} className="app-control px-3.5 flex items-center gap-2 text-sm text-muted-foreground"><Search size={15}/> Search web</button><button onClick={onCreateNote} className="app-primary h-10 px-4 flex items-center gap-2 text-sm font-semibold"><Plus size={16}/> New note</button></div></div>

    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 mb-6">{cards.map(card => <button type="button" key={card.label} onClick={() => handleCardAction(card.label)} aria-label={card.label === 'Words written' ? 'Jump to writing activity' : `Open ${card.label.toLowerCase()} notes`} className="app-surface group p-4 sm:p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:translate-y-0"><div className="flex items-center justify-between"><span className="text-xs font-semibold text-muted-foreground">{card.label}</span><span className={`grid h-9 w-9 place-items-center rounded-xl ${card.tone} transition-transform group-hover:scale-105`}><card.icon size={16}/></span></div><div className="mt-4 flex items-end justify-between"><p className="text-2xl sm:text-3xl font-bold tracking-tight font-mono-data">{card.value}</p><ArrowRight size={15} aria-hidden="true" className="mb-1 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100"/></div><span className="sr-only">{card.label === 'Words written' ? 'Scroll to writing activity' : 'Select a related note'}</span></button>)}</div>

    {notes.length === 0 ? <section className="app-surface p-8 sm:p-12 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-secondary text-primary"><Sparkles size={23}/></div><h2 className="mt-5 text-xl font-bold">Make your first note</h2><p className="mt-2 max-w-md mx-auto text-sm leading-6 text-muted-foreground">Start with a thought, a class note, a project idea, or a simple daily plan. SmartNotepad keeps it organized.</p><button onClick={onCreateNote} className="app-primary mt-6 h-10 px-5 inline-flex items-center gap-2 text-sm font-semibold"><Plus size={16}/> Create first note</button></section> : <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
      <section id="writing-activity" className="app-surface xl:col-span-2 p-5 sm:p-6 scroll-mt-6"><div className="flex items-center justify-between mb-5"><div><h2 className="text-sm font-bold">Writing activity</h2><p className="text-xs text-muted-foreground mt-1">Notes updated over the last 7 days</p></div><Clock3 size={17} className="text-muted-foreground"/></div><NotesActivityChart data={activityData}/></section>
      <section className="app-surface p-5 sm:p-6"><div className="flex items-center justify-between mb-4"><div><h2 className="text-sm font-bold">Folders</h2><p className="text-xs text-muted-foreground mt-1">Your organization</p></div><Folder size={16} className="text-muted-foreground"/></div><div className="space-y-1">{folders.length ? folders.map(folder => { const count=notes.filter(n=>n.folderId===folder.id).length; return <div key={folder.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-muted transition-colors"><span className="grid h-8 w-8 place-items-center rounded-lg" style={{backgroundColor:`${folder.color}20`}}><Folder size={14} style={{color:folder.color}}/></span><span className="flex-1 text-sm font-medium truncate">{folder.name}</span><span className="text-xs text-muted-foreground font-mono-data">{count}</span></div>; }) : <p className="py-6 text-center text-xs text-muted-foreground">Create a folder from the sidebar.</p>}</div></section>
      <section className="app-surface xl:col-span-2 p-5 sm:p-6"><div className="flex items-center justify-between mb-4"><div><h2 className="text-sm font-bold">Recently edited</h2><p className="text-xs text-muted-foreground mt-1">Jump back into your latest work</p></div><FileText size={16} className="text-muted-foreground"/></div><div className="space-y-1">{recent.map(note => { const snippet=note.content.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,75); return <button key={note.id} onClick={()=>onSelectNote(note.id)} className="w-full flex items-center gap-3 rounded-xl p-3 text-left hover:bg-muted group transition-colors"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary"><FileText size={15}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold truncate">{note.title}</span><span className="block mt-0.5 text-xs text-muted-foreground truncate">{snippet || 'Empty note'}</span></span><span className="shrink-0 text-[10px] text-muted-foreground">{formatRelativeTime(note.updatedAt)}</span><ArrowRight size={14} className="shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100"/></button>; })}</div></section>
      <div className="space-y-5"><section className="app-surface p-5 sm:p-6"><div className="flex items-center gap-2 mb-4"><Pin size={15} className="text-primary"/><h2 className="text-sm font-bold">Pinned</h2><span className="ml-auto text-xs text-muted-foreground font-mono-data">{pinned.length}</span></div>{pinned.length ? <div className="space-y-1">{pinned.slice(0,4).map(note=><button key={note.id} onClick={()=>onSelectNote(note.id)} className="w-full text-left rounded-lg px-2.5 py-2 text-xs font-medium truncate hover:bg-muted hover:text-primary">{note.title}</button>)}</div> : <p className="text-xs leading-5 text-muted-foreground">Pin important notes and they will stay close at hand.</p>}</section><section className="app-surface p-5 sm:p-6"><div className="flex items-center gap-2 mb-4"><Star size={15} className="text-amber-500 fill-amber-500"/><h2 className="text-sm font-bold">Favorites</h2><span className="ml-auto text-xs text-muted-foreground font-mono-data">{favorites.length}</span></div>{favorites.length ? <div className="space-y-1">{favorites.slice(0,4).map(note=><button key={note.id} onClick={()=>onSelectNote(note.id)} className="w-full text-left rounded-lg px-2.5 py-2 text-xs font-medium truncate hover:bg-muted hover:text-amber-600">{note.title}</button>)}</div> : <p className="text-xs leading-5 text-muted-foreground">Star the notes you want to find again quickly.</p>}</section></div>
    </div>}
  </div></div>;
}
