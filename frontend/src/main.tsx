import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity, ArrowDownToLine, ArrowRight, BookOpen, Check, ChevronDown, CircleAlert,
  Clapperboard, Clock3, FileText, Layers3, LayoutDashboard, Link2, ListVideo,
  LoaderCircle, Menu, Settings2, Sparkles, X, Copy, PanelLeft, Video, MessageCircle,
} from 'lucide-react'
import { HeroArt } from './hero-art'
import { api } from './api'
import { BriefAssistant, VideoPlayer } from './video-tools'
import { richInline } from './rich-inline'
import './styles.css'

type Config = { configured: boolean; model: string; base_url: string }
type Style = 'balanced' | 'detailed' | 'concise'
type Brief = { id: string; video_id: string; title: string; result: string; originalResult?: string; style: Style; sections?: number; duration?: number; created: number }
type Job = { status: string; progress: number; message: string; video_id: string; result?: string; sections?: number; duration?: number; created: number; error_code?: string }
type View = 'workspace' | 'library' | 'brief'
type Connection = 'loading' | 'online' | 'offline'
const HISTORY_KEY = 'briefly-history-v2'
const sample: Brief = {
  id: 'sample', video_id: '', title: 'A practical guide to better meetings', style: 'balanced', created: 0,
  result: '# A practical guide to better meetings\n\n## Overview\nThis example brief shows how a video can be condensed into an overview, key takeaways, and a chronological breakdown.\n\n## Key takeaways\n- Set a clear purpose before scheduling a meeting.\n- Share context in advance so discussion can focus on decisions.\n- End with owners and next steps.\n\n## Breakdown\n- **Opening:** Define the outcome and invite the people needed to achieve it.\n- **Discussion:** Review the context and make space for different perspectives.\n- **Closing:** Record decisions and assign follow-up work.',
}

function readHistory(): Brief[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return Array.isArray(value) ? value.filter(x => x && typeof x.result === 'string' && typeof x.id === 'string').slice(0, 20) : []
  } catch { return [] }
}
function youtubeId(value: string): string | null {
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) return null
    const host = url.hostname.toLowerCase()
    const parts = url.pathname.split('/').filter(Boolean)
    let id = ''
    if (host === 'youtu.be') id = parts[0] || ''
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || ''
      else if (['shorts', 'live', 'embed'].includes(parts[0])) id = parts[1] || ''
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
  } catch { return null }
}
function Markdown({ text, videoId, onSeek }: { text: string; videoId: string; onSeek: (seconds: number) => void }) {
  const blocks: ReactNode[] = []
  let bullets: string[] = []
  const flush = () => {
    if (bullets.length) {
      blocks.push(<ul key={'list' + blocks.length}>{bullets.map((line, i) => <li key={i}>{richInline(line, videoId, onSeek)}</li>)}</ul>)
      bullets = []
    }
  }
  let firstContent = true
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    if (firstContent && /^#\s+/.test(line)) { firstContent = false; continue }
    firstContent = false
    const bullet = line.match(/^(?:[-*]|\d+\.)\s+(.+)/)
    if (bullet) { bullets.push(bullet[1]); continue }
    flush()
    if (!line) continue
    const heading = line.match(/^#{1,6}\s+(.+)/)
    if (heading) blocks.push(<h3 key={blocks.length}>{richInline(heading[1], videoId, onSeek)}</h3>)
    else blocks.push(<p key={blocks.length}>{richInline(line, videoId, onSeek)}</p>)
  }
  flush()
  return <div className="markdown">{blocks}</div>
}
function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [close])
  return <div className="modal-backdrop" onMouseDown={close}>
    <section role="dialog" aria-modal="true" aria-label={title} className="modal" onMouseDown={e => e.stopPropagation()}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <button className="icon-button" onClick={close} aria-label="Close dialog"><X size={19}/></button>
      </div>
      {children}
    </section>
  </div>
}
function SettingsModal({ config, save, close }: { config: Config | null; save: (c: Config) => void; close: () => void }) {
  const [model, setModel] = useState(config?.model || 'gpt-4o-mini')
  const [key, setKey] = useState('')
  const [base, setBase] = useState(config?.base_url || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const updated = await api<Config>('/api/config', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, api_key: key || null, base_url: base }),
      })
      save(updated); close()
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save settings. Check the backend connection.') }
    finally { setBusy(false) }
  }
  return <Modal title="Model settings" close={close}>
    <p className="modal-description">Connect an OpenAI or compatible model. Your settings are saved locally for future sessions.</p>
    <form onSubmit={submit} className="settings-form">
      <label>Model name<input value={model} onChange={e => setModel(e.target.value)} required placeholder="gpt-4o-mini"/></label>
      <label>API key<input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} required={!config?.configured} placeholder={config?.configured ? 'Leave blank to keep current key' : 'Enter your API key'}/></label>
      <label>Base URL <span className="optional">optional</span><input type="url" value={base} onChange={e => setBase(e.target.value)} placeholder="https://your-provider.com/v1"/></label>
      {error && <div className="error-box"><CircleAlert size={16}/>{error}</div>}
      <button className="primary-button w-full" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" size={17}/> : <Check size={17}/>} Save model settings</button>
    </form>
    <p className="settings-hint">You can also enter your key once in the project’s .env file under OPENAI_API_KEY.</p>
  </Modal>
}
const steps = [
  { icon: Link2, name: 'Add a link', text: 'Paste a YouTube video URL to retrieve its captions.', tone: 'teal' },
  { icon: Layers3, name: 'Analyze in sections', text: 'Long transcripts are processed in manageable chunks.', tone: 'blue' },
  { icon: FileText, name: 'Get your brief', text: 'Read key ideas, takeaways, and a structured overview.', tone: 'peach' },
]
function App() {
  const [view, setView] = useState<View>('workspace')
  const [connection, setConnection] = useState<Connection>('loading')
  const [config, setConfig] = useState<Config | null>(null)
  const [settings, setSettings] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [history, setHistory] = useState<Brief[]>(readHistory)
  const [selected, setSelected] = useState<Brief | null>(null)
  const [url, setUrl] = useState('')
  const [activeVideo, setActiveVideo] = useState<string | null>(null)
  const [playerStart, setPlayerStart] = useState<number | null>(null)
  const [seekVersion, setSeekVersion] = useState(0)
  const [showVideo, setShowVideo] = useState(false)
  const [style, setStyle] = useState<Style>('balanced')
  const [paste, setPaste] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [error, setError] = useState('')
  const [job, setJob] = useState<Job | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  async function connect() {
    try { const c = await api<Config>('/api/config'); setConfig(c); setConnection('online') }
    catch { setConnection('offline'); setConfig(null) }
  }
  useEffect(() => { void connect() }, [])
  useEffect(() => { setPlayerStart(null) }, [activeVideo])
  useEffect(() => {
    if (view !== 'workspace') return
    const timer = setTimeout(() => setActiveVideo(youtubeId(url)), 600)
    return () => clearTimeout(timer)
  }, [url, view])
  function navigate(next: View) {
    setView(next); setMobileNav(false); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function openBrief(brief: Brief) {
    setSelected(brief); setActiveVideo(brief.video_id || null); setShowVideo(false); setPlayerStart(null); navigate('brief')
  }
  function openTranscript() {
    if (activeVideo && youtubeId(url) !== activeVideo) setUrl('https://www.youtube.com/watch?v=' + activeVideo)
    setPaste(true); navigate('workspace')
  }
  function seekVideo(seconds: number) {
    if (!activeVideo) return
    if (view === 'brief') setShowVideo(true)
    if (view === 'library') {
      setUrl('https://www.youtube.com/watch?v=' + activeVideo)
      navigate('workspace')
    }
    setPlayerStart(seconds)
    setSeekVersion(value => value + 1)
    setTimeout(() => document.getElementById('current-video-player')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
  }
  function saveBrief(brief: Brief) {
    setHistory(old => {
      const next = [brief, ...old.filter(x => x.id !== brief.id)].slice(0, 20)
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)) } catch { /* Storage can be unavailable. */ }
      return next
    })
  }
  function updateBrief(result: string, restore = false) {
    if (!selected) return
    const updated = { ...selected, result, originalResult: restore ? undefined : selected.originalResult || selected.result }
    setSelected(updated)
    saveBrief(updated)
  }
  async function generate(e: FormEvent) {
    e.preventDefault(); setError('')
    if (!youtubeId(url.trim())) { setError('Enter a valid YouTube video URL.'); return }
    setActiveVideo(youtubeId(url))
    if (connection !== 'online') { setError('The backend is unavailable. Start the app with npm run dev, then reconnect.'); return }
    if (!config?.configured) { setSettings(true); return }
    setBusy(true)
    setJob({ status: 'queued', progress: 0, message: 'Starting your brief…', video_id: '', created: Date.now() / 1000 })
    try {
      const { id } = await api<{ id: string }>('/api/summaries', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim(), style, transcript: paste ? transcript.trim() || null : null }),
      })
      while (true) {
        const update = await api<Job>('/api/summaries/' + id)
        setJob(update)
        if (update.status === 'error') {
          if (update.error_code && (update.error_code.startsWith('provider_') || ['blocked', 'no_captions', 'video_unavailable', 'caption_service', 'caption_error'].includes(update.error_code))) setPaste(true)
          throw new Error(update.message)
        }
        if (update.status === 'done' && update.result) {
          const title = update.result.match(/^#{1,3}\s+(.+)$/m)?.[1] || 'Video ' + update.video_id
          const brief: Brief = { id, video_id: update.video_id, title, result: update.result, style,
            sections: update.sections, duration: update.duration, created: update.created }
          saveBrief(brief); openBrief(brief); break
        }
        await new Promise(resolve => setTimeout(resolve, 2000))
      }
    } catch (err) {
      setError(err instanceof Error && err.name !== 'TimeoutError' ? err.message : 'The server did not respond. Check the local server and try again.')
    } finally { setBusy(false); setJob(null) }
  }
  async function copyBrief() {
    if (!selected) return
    try { await navigator.clipboard.writeText(selected.result); setCopied(true); setTimeout(() => setCopied(false), 1800) }
    catch { setError('Clipboard access is unavailable. Use Download to save the brief.') }
  }
  function download() {
    if (!selected) return
    const link = document.createElement('a')
    const objectUrl = URL.createObjectURL(new Blob([selected.result], { type: 'text/markdown' }))
    link.href = objectUrl; link.download = 'brief-' + (selected.video_id || 'sample') + '.md'; link.click()
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  }
  const title = view === 'workspace' ? 'Video workspace' : view === 'library' ? 'Brief library' : 'Video brief'
  return <div className="app-shell">
    {mobileNav && <div className="nav-scrim" onClick={() => setMobileNav(false)}/>}
    <aside className={'sidebar ' + (mobileNav ? 'sidebar-open' : '')}>
      <button className="brand" onClick={() => navigate('workspace')} aria-label="Briefly workspace">
        <span className="brand-icon"><Clapperboard size={24} strokeWidth={2.1}/></span>
        <span>Briefly<span className="brand-period">.</span></span>
      </button>
      <div className="nav-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        <button className={view === 'workspace' ? 'nav-active' : ''} onClick={() => navigate('workspace')}><LayoutDashboard size={19}/> Overview</button>
        <button className={view !== 'workspace' ? 'nav-active' : ''} onClick={() => navigate('library')}><BookOpen size={19}/> Brief library <span className="nav-count">{history.length}</span></button>
      </nav>
      <div className="side-divider"/>
      <div className="nav-label">RECENT</div>
      <div className="side-recent">
        {history.length ? history.slice(0, 6).map(item => <button key={item.id} onClick={() => openBrief(item)}><FileText size={16}/><span>{item.title}</span></button>)
          : <p>Your saved briefs will appear here.</p>}
      </div>
      <div className="sidebar-bottom">
        <button className="bottom-settings" onClick={() => { setSettings(true); setMobileNav(false) }}><Settings2 size={19}/> Model settings</button>
        <div className="local-profile"><div className="local-avatar"><PanelLeft size={18}/></div><div><strong>Local workspace</strong><small>Personal space</small></div></div>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <div className="flex min-w-0 items-center gap-3">
          <button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button>
          <button className="compact-brand" onClick={() => navigate('workspace')} aria-label="Briefly workspace"><span><Clapperboard size={17}/></span>Briefly<b>.</b></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{view === 'workspace' ? 'Overview' : view === 'library' ? 'Library' : 'Brief'}</strong></div>
        </div>
        <div className="top-actions">
          <button onClick={() => setSettings(true)} className={'connection-pill ' + (connection === 'online' && config?.configured ? 'connected' : '')}>
            <span className="status-dot"/>{connection === 'loading' ? 'Connecting' : connection === 'offline' ? 'Server offline' : config?.configured ? 'Model configured' : 'Connect model'}
          </button>
          <button className="icon-button" onClick={() => setSettings(true)} aria-label="Model settings"><Settings2 size={19}/></button>
        </div>
      </header>
      <div className="page-content">
        {view === 'workspace' && <>
          <div className="page-heading"><div className="heading-kicker"><span className="kicker-line"/> YOUR WORKSPACE</div>
            <h1>{title}</h1><p>Summarize videos, capture ideas, and keep your briefs organized.</p></div>
          {connection === 'offline' && <div className="error-box mb-4"><CircleAlert size={18}/> Backend is offline. Run npm run dev to start the app. <button className="text-button" onClick={() => void connect()}>Reconnect</button></div>}
          <section className="hero">
            <div className="hero-grid"/>
            <HeroArt/>
            <div className="hero-content">
              <div className="hero-tag"><Sparkles size={14}/> NEW BRIEF</div>
              <h2>Summarize a YouTube video</h2>
              <p>Turn hours of video into a clear, structured brief.</p>
              <form onSubmit={generate}>
                <label className="sr-only" htmlFor="video-url">YouTube URL</label>
                <div className="hero-input-row">
                  <div className="url-field"><Link2 size={19}/><input id="video-url" type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="Paste a YouTube URL" required disabled={busy}/></div>
                  <button className="hero-button" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" size={18}/> : <Sparkles size={17}/>} <span>{busy ? 'Working' : 'Generate'}</span></button>
                </div>
                <div className="hero-options">
                  <label htmlFor="brief-style">Format</label>
                  <div className="hero-select"><select id="brief-style" value={style} onChange={e => setStyle(e.target.value as Style)} disabled={busy}>
                    <option value="balanced">Balanced</option><option value="detailed">Detailed</option><option value="concise">Concise</option>
                  </select><ChevronDown size={14}/></div>
                  <button type="button" className="paste-toggle" onClick={() => setPaste(!paste)} aria-expanded={paste}>{paste ? 'Hide transcript' : 'Paste transcript'}</button>
                </div>
                {paste && <textarea aria-label="Video transcript" className="transcript-field" value={transcript} onChange={e => setTranscript(e.target.value)} placeholder="Paste the full transcript here" rows={4}/>}
              </form>
            </div>
          </section>
          {activeVideo && <VideoPlayer videoId={activeVideo} start={playerStart} seekVersion={seekVersion}/>}
          {error && <div className="error-box mt-4" role="alert"><CircleAlert size={18}/>{error}</div>}
          {job && <div className="progress-card" aria-live="polite"><div className="flex items-center justify-between"><strong className="flex items-center gap-2"><LoaderCircle size={17} className="animate-spin"/> Creating your brief</strong><span>{job.progress}%</span></div>
            <div className="progress-track"><div style={{ width: job.progress + '%' }}/></div><p>{job.message}</p></div>}
          <section className="workflow">
            <div className="section-title"><div><div className="section-eyebrow">THE PROCESS</div><h2>How it works</h2></div></div>
            <div className="step-grid">{steps.map(({ icon: Icon, name, text, tone }, i) => <article className="step-card" key={name}>
              <div className="step-card-top"><span className={'step-icon ' + tone}><Icon size={21} strokeWidth={1.8}/></span><span className="step-number">0{i + 1}</span></div>
              <h3>{name}</h3><p>{text}</p>
            </article>)}</div>
          </section>
          <section className="recent-section">
            <div className="section-title"><div><div className="section-eyebrow">YOUR COLLECTION</div><h2>Recent briefs</h2></div>
              {history.length > 0 && <button className="text-button" onClick={() => navigate('library')}>View library <ArrowRight size={16}/></button>}</div>
            {history.length ? <div className="brief-list">{history.slice(0, 3).map(item => <BriefRow key={item.id} item={item} open={openBrief}/>)}</div>
              : <div className="empty-card"><span className="empty-icon"><ListVideo size={23}/></span><div><h3>No briefs yet</h3><p>Your generated briefs will appear here.</p></div>
                <button className="secondary-button" onClick={() => openBrief(sample)}>Preview example <ArrowRight size={16}/></button></div>}
          </section>
        </>}
        {view === 'library' && <>
          <div className="page-heading"><div className="heading-kicker"><span className="kicker-line"/> YOUR COLLECTION</div><h1>Brief library</h1><p>All your saved video summaries in one place.</p></div>
          {history.length ? <div className="brief-list">{history.map(item => <BriefRow key={item.id} item={item} open={openBrief}/>)}</div>
            : <div className="empty-card"><span className="empty-icon"><BookOpen size={23}/></span><div><h3>Your library is empty</h3><p>Generate a brief to save it here.</p></div>
              <button className="secondary-button" onClick={() => navigate('workspace')}>Create a brief <ArrowRight size={16}/></button></div>}
        </>}
        {view === 'brief' && selected && <section className="brief-page" aria-label="Video brief">
          <button className="back-button" onClick={() => navigate('library')}><ArrowRight size={16} className="rotate-180"/> Brief library</button>
          <header className="brief-page-header">
            <div className="brief-header-top">
              <span className="brief-type"><FileText size={15}/> {selected.id === 'sample' ? 'Example brief' : 'Video brief'}</span>
              <div className="brief-header-actions">
                {selected.video_id && <button className="brief-action" onClick={() => setShowVideo(!showVideo)} aria-expanded={showVideo}>
                  <Video size={17}/> {showVideo ? 'Hide video' : 'Watch video'}</button>}
                <button className="brief-action" onClick={() => void copyBrief()}>{copied ? <Check size={17}/> : <Copy size={17}/>} {copied ? 'Copied' : 'Copy'}</button>
                <button className="brief-action" onClick={download}><ArrowDownToLine size={17}/> Download</button>
              </div>
            </div>
            <h1>{selected.title}</h1>
            <div className="brief-meta">
              <span><FileText size={15}/> {selected.style.charAt(0).toUpperCase() + selected.style.slice(1)} summary</span>
              {selected.sections && <span><Layers3 size={15}/> {selected.sections} source sections</span>}
              {selected.duration && <span><Clock3 size={15}/> {Math.round(selected.duration / 60)} min video</span>}
              {selected.video_id && <a className="assistant-jump" href="#summary-assistant"><MessageCircle size={15}/> Ask a question</a>}
            </div>
          </header>
          <div className="brief-layout">
          <div className="brief-reading">
          {selected.video_id && showVideo && <VideoPlayer videoId={selected.video_id} start={playerStart} seekVersion={seekVersion}/>}
          <article className="result-card" id="brief-content"><div className="result-toolbar"><span className="flex items-center gap-2"><FileText size={19}/> Summary</span></div>
            {selected.originalResult && <button className="text-button restore-brief" onClick={() => updateBrief(selected.originalResult!, true)}>Restore original summary</button>}
            {error && <div className="error-box">{error}</div>}<Markdown text={selected.result} videoId={selected.video_id} onSeek={seekVideo}/>
          </article>
          </div>
          {selected.video_id && <BriefAssistant key={selected.id} videoId={selected.video_id} configured={!!config?.configured}
            brief={selected.result} onSettings={() => setSettings(true)} onTranscript={openTranscript} onSeek={seekVideo}
            onExpand={result => updateBrief(result)}
            transcript={paste && youtubeId(url) === selected.video_id ? transcript : undefined}/>}
          </div>
        </section>}
        <footer className="page-footer"><span>Briefly workspace</span><span className="flex items-center gap-1.5"><Activity size={13}/> Powered by LangChain</span></footer>
      </div>
    </main>
    {settings && <SettingsModal config={config} close={() => setSettings(false)} save={c => { setConfig(c); setConnection('online'); setError('') }}/>}
  </div>
}
function BriefRow({ item, open }: { item: Brief; open: (b: Brief) => void }) {
  return <button className="brief-row" onClick={() => open(item)}><span className="step-icon teal"><FileText size={20}/></span>
    <span className="brief-row-text"><strong>{item.title}</strong><small><Clock3 size={13}/> {new Date(item.created * 1000).toLocaleDateString()} · {item.style}</small></span><ArrowRight size={18}/></button>
}

createRoot(document.getElementById('root')!).render(<App/>)
