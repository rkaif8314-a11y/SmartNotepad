'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ExternalLink, Globe, Loader2, Plus, Search, Sparkles, Copy, Check, BookOpen } from 'lucide-react';
import { toast } from 'sonner';

interface SearchResult {
  id: string;
  title: string;
  snippet: string;
  url: string;
  domain: string;
  displayUrl: string;
}
interface Citation { title: string; url: string; }
interface Props {
  onInsertIntoNote: (content: string) => void;
  hasActiveNote: boolean;
}
type SearchState = 'idle' | 'loading' | 'results' | 'error' | 'empty';

function getFaviconUrl(domain: string): string {
  return 'https://www.google.com/s2/favicons?sz=32&domain=' + encodeURIComponent(domain);
}
function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export default function WebSearchPanel({ onInsertIntoNote, hasActiveNote }: Props) {
  const [query, setQuery] = useState('');
  const [searchedQuery, setSearchedQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [state, setState] = useState<SearchState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [insertedIds, setInsertedIds] = useState<Set<string>>(new Set());
  const [answer, setAnswer] = useState('');
  const [citations, setCitations] = useState<Citation[]>([]);
  const [provider, setProvider] = useState('');
  const [researching, setResearching] = useState(false);
  const [researchError, setResearchError] = useState('');
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchControllerRef = useRef<AbortController | null>(null);
  useEffect(() => () => searchControllerRef.current?.abort(), []);

  const handleSearch = async () => {
    const q = query.trim();
    if (!q) { inputRef.current?.focus(); return; }
    searchControllerRef.current?.abort();
    const controller = new AbortController();
    searchControllerRef.current = controller;
    setState('loading');
    setResults([]);
    setAnswer('');
    setCitations([]);
    setResearchError('');
    setErrorMessage('');
    setSearchedQuery(q);
    try {
      const response = await fetch('/api/search?q=' + encodeURIComponent(q), {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18000)]),
      });
      const data = await response.json() as { results?: SearchResult[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'Search failed.');
      if (controller.signal.aborted) return;
      const nextResults = Array.isArray(data.results) ? data.results : [];
      setResults(nextResults);
      setState(nextResults.length ? 'results' : 'empty');
    } catch (error) {
      if (controller.signal.aborted) return;
      setErrorMessage(error instanceof Error && error.name === 'TimeoutError' ? 'Search took too long. Please try again.' : error instanceof Error ? error.message : 'Could not search the web.');
      setState('error');
    } finally {
      if (searchControllerRef.current === controller) searchControllerRef.current = null;
    }
  };

  const handleResearch = async () => {
    const q = query.trim();
    if (!q) { inputRef.current?.focus(); return; }
    const currentResults = searchedQuery === q ? results : [];
    setResearching(true);
    setResearchError('');
    setAnswer('');
    setCitations([]);
    try {
      const response = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          query: q,
          sources: currentResults.map(({ title, url }) => ({ title, url })),
        }),
      });
      const data = await response.json() as { answer?: string; citations?: Citation[]; provider?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'AI research could not be completed.');
      setAnswer(data.answer || '');
      setSearchedQuery(q);
      setCitations(Array.isArray(data.citations) ? data.citations : []);
      setProvider(data.provider || 'AI research');
    } catch (error) {
      setResearchError(error instanceof Error ? error.message : 'AI research failed. Please try again.');
    } finally {
      setResearching(false);
    }
  };

  const handleInsert = (result: SearchResult) => {
    if (!hasActiveNote) { toast.error('Open a note first to insert search results.'); return; }
    const html = '<blockquote><strong><a href="' + escapeHtml(result.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(result.title) + '</a></strong><br/>' + escapeHtml(result.snippet) + '<br/><small>Source: ' + escapeHtml(result.domain) + '</small></blockquote>';
    onInsertIntoNote(html);
    setInsertedIds(prev => new Set(prev).add(result.id));
    toast.success('Search result inserted into note');
  };

  const handleInsertAnswer = () => {
    if (!hasActiveNote) { toast.error('Open a note first to insert research.'); return; }
    const sourceHtml = citations.map((source, index) =>
      '<li><a href="' + escapeHtml(source.url) + '" target="_blank" rel="noopener noreferrer">[' + (index + 1) + '] ' + escapeHtml(source.title) + '</a></li>',
    ).join('');
    const html = '<h2>' + escapeHtml(searchedQuery || query) + '</h2><p>' + escapeHtml(answer).replace(/\n/g, '<br/>') + '</p>' +
      (sourceHtml ? '<h3>Sources</h3><ul>' + sourceHtml + '</ul>' : '');
    onInsertIntoNote(html);
    toast.success('AI research inserted into your note');
  };

  const copyAnswer = async () => {
    try {
      await navigator.clipboard.writeText(answer);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Could not copy the research answer.');
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 border-b border-border px-4 py-3">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={e => { const nextQuery = e.target.value; setQuery(nextQuery); setAnswer(''); setCitations([]); setResearchError(''); if (nextQuery.trim() !== searchedQuery) { searchControllerRef.current?.abort(); setResults([]); setState('idle'); } }}
            onKeyDown={e => { if (e.key === 'Enter') void handleSearch(); }}
            placeholder="Search anything on the web…"
            aria-label="Search the web"
            className="w-full rounded-lg border border-border bg-muted py-2.5 pl-9 pr-11 text-sm text-foreground outline-none transition-all focus:ring-2 focus:ring-ring"
          />
          <button
            onClick={() => void handleSearch()}
            disabled={!query.trim() || state === 'loading'}
            aria-label="Search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md bg-primary p-1.5 text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
          >
            {state === 'loading' ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
          </button>
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
          <Globe size={11} /> Search the live web, then turn sources into an AI research brief.
        </p>
        <button
          onClick={() => void handleResearch()}
          disabled={researching || !(query.trim() || searchedQuery)}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {researching ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {researching ? 'Researching across the web…' : 'Research with AI'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {answer && (
          <section className="m-3 overflow-hidden rounded-xl border border-violet-200 bg-violet-50/70 dark:border-violet-900 dark:bg-violet-950/20">
            <div className="flex items-center justify-between border-b border-violet-200/70 px-3 py-2.5 dark:border-violet-900">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-800 dark:text-violet-200"><Sparkles size={14} /> AI research brief</div>
              <span className="text-[10px] text-violet-700/70 dark:text-violet-300/70">{provider}</span>
            </div>
            <div className="whitespace-pre-wrap px-3 py-3 text-xs leading-6 text-foreground">{answer}</div>
            {citations.length > 0 && (
              <div className="border-t border-violet-200/70 px-3 py-3 dark:border-violet-900">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold"><BookOpen size={12} /> Sources ({citations.length})</p>
                <div className="space-y-1.5">
                  {citations.map((source, index) => (
                    <a key={source.url + index} href={source.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2 text-[11px] text-primary hover:underline">
                      <span className="shrink-0 font-semibold">[{index + 1}]</span><span className="min-w-0 flex-1 break-words">{source.title}</span><ExternalLink size={11} className="mt-0.5 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
            <div className="flex gap-2 border-t border-violet-200/70 px-3 py-2.5 dark:border-violet-900">
              <button onClick={() => void copyAnswer()} className="app-control flex h-8 items-center gap-1.5 px-2.5 text-[11px]">{copied ? <Check size={12} /> : <Copy size={12} />}{copied ? 'Copied' : 'Copy answer'}</button>
              <button onClick={handleInsertAnswer} disabled={!hasActiveNote} className="app-primary flex h-8 items-center gap-1.5 px-2.5 text-[11px] disabled:opacity-40"><Plus size={12} /> Insert into note</button>
            </div>
          </section>
        )}
        {researching && (
          <div className="mx-3 my-3 rounded-xl border border-violet-200 bg-violet-50/60 p-4 text-center dark:border-violet-900 dark:bg-violet-950/20">
            <Sparkles size={20} className="mx-auto mb-2 animate-pulse text-violet-600" />
            <p className="text-xs font-semibold">Building your research brief</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Checking current information and preparing cited findings.</p>
          </div>
        )}
        {researchError && <div role="alert" className="mx-3 my-3 rounded-lg border border-red-200 bg-red-50 p-3 text-[11px] leading-5 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{researchError}</div>}
        {state === 'idle' && !answer && !researching && (
          <div className="grid h-full place-items-center px-6 py-12 text-center">
            <div><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-muted"><Sparkles size={20} className="text-primary" /></div><p className="mb-1 text-sm font-medium">Your research workspace</p><p className="text-xs leading-5 text-muted-foreground">Search for current information or ask AI to investigate a topic and prepare a source-backed brief.</p></div>
          </div>
        )}
        {state === 'loading' && <div className="grid h-full place-items-center px-6 py-12 text-center"><div><Loader2 size={26} className="mx-auto mb-3 animate-spin text-primary" /><p className="text-sm font-medium">Searching live web results…</p><p className="mt-1 text-xs text-muted-foreground">Looking for pages relevant to “{searchedQuery}”</p></div></div>}
        {state === 'empty' && <div className="grid h-full place-items-center px-6 py-12 text-center"><div><AlertCircle size={24} className="mx-auto mb-3 text-muted-foreground" /><p className="text-sm font-medium">No search results found</p><p className="mt-1 text-xs text-muted-foreground">Try broader keywords, or use AI research to investigate the question directly.</p></div></div>}
        {state === 'error' && <div className="grid h-full place-items-center px-6 py-12 text-center"><div><AlertCircle size={24} className="mx-auto mb-3 text-red-500" /><p className="text-sm font-medium">Search failed</p><p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-muted-foreground">{errorMessage || 'The search service is temporarily unavailable.'}</p><button onClick={() => void handleSearch()} className="mt-3 text-xs font-medium text-primary hover:underline">Try again</button></div></div>}
        {state === 'results' && (
          <div className="space-y-2 px-3 py-3">
            <div className="flex items-center justify-between px-1 pb-1"><p className="text-[11px] text-muted-foreground">{results.length} live results for <span className="font-medium text-foreground">“{searchedQuery}”</span></p><button onClick={() => void handleSearch()} className="text-[11px] font-medium text-primary hover:underline">Refresh</button></div>
            {results.map(result => (
              <article key={result.id} className="rounded-lg border border-border p-3 transition-colors hover:bg-muted/40">
                <div className="mb-1 flex items-start gap-2"><a href={result.url} target="_blank" rel="noopener noreferrer" className="flex-1 text-xs font-semibold leading-tight text-primary hover:underline">{result.title}</a><a href={result.url} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground" title="Open result"><ExternalLink size={12} /></a></div>
                <div className="mb-1.5 flex items-center gap-1.5"><img src={getFaviconUrl(result.domain)} alt="" width={14} height={14} className="rounded-sm" /><span className="truncate text-[11px] text-muted-foreground">{result.displayUrl}</span></div>
                {result.snippet && <p className="mb-2 line-clamp-4 text-[11px] leading-relaxed text-muted-foreground">{result.snippet}</p>}
                <button onClick={() => handleInsert(result)} disabled={!hasActiveNote} className={'flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-all ' + (insertedIds.has(result.id) ? 'border-green-200 bg-green-50 text-green-600' : hasActiveNote ? 'border-transparent bg-secondary text-primary hover:bg-primary hover:text-primary-foreground' : 'cursor-not-allowed border-transparent bg-muted text-muted-foreground')} title={hasActiveNote ? 'Insert into current note' : 'Open a note first'}><Plus size={11} />{insertedIds.has(result.id) ? 'Inserted ✓' : 'Insert into Note'}</button>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
