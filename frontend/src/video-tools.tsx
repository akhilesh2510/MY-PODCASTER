import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Bot, Expand, ExternalLink, Film, GraduationCap, LoaderCircle, Send, Sparkles } from 'lucide-react'
import { api } from './api'
import { richInline } from './rich-inline'

type Turn = { role: 'user' | 'assistant'; content: string }
type Mode = 'chat' | 'quiz' | 'expand'
type Source = 'transcript' | 'brief'

export function VideoPlayer({ videoId, start, seekVersion }: { videoId: string; start: number | null; seekVersion: number }) {
  return <section id="current-video-player" className="player-card" aria-label="YouTube video player">
    <div className="player-frame">
      <iframe key={videoId + '-' + start + '-' + seekVersion} src={'https://www.youtube-nocookie.com/embed/' + videoId + '?rel=0' + (start !== null ? '&start=' + start + '&autoplay=1' : '')}
        title="YouTube video player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>
    </div>
    <div className="player-info">
      <span className="step-icon teal"><Film size={21}/></span>
      <div className="section-eyebrow">CURRENT VIDEO</div>
      <h2>Video player</h2>
      <p>Watch the video in your workspace.</p>
      <a className="video-external" href={'https://www.youtube.com/watch?v=' + videoId} target="_blank" rel="noreferrer">Open in YouTube <ExternalLink size={14}/></a>
    </div>
  </section>
}

function ChatText({ text, videoId, onSeek }: { text: string; videoId: string; onSeek: (seconds: number) => void }) {
  return <div className="chat-text">{text.split('\n').map((raw, i) => {
    const line = raw.trim()
    const heading = line.match(/^#{1,6}\s+(.+)/)
    const bullet = line.match(/^(?:[-*]|\d+\.)\s+(.+)/)
    if (heading) return <h4 key={i}>{richInline(heading[1], videoId, onSeek)}</h4>
    if (bullet) return <div className="chat-bullet" key={i}>• <span>{richInline(bullet[1], videoId, onSeek)}</span></div>
    return line ? <p key={i}>{richInline(line, videoId, onSeek)}</p> : null
  })}</div>
}

export function BriefAssistant({ videoId, configured, brief, transcript, onSettings, onTranscript, onSeek, onExpand }: {
  videoId: string; configured: boolean; brief: string; transcript?: string;
  onSettings: () => void; onTranscript: () => void; onSeek: (seconds: number) => void; onExpand: (text: string) => void
}) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [quizTurns, setQuizTurns] = useState<Turn[]>([])
  const [mode, setMode] = useState<'chat' | 'quiz'>('chat')
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [source, setSource] = useState<Source>('transcript')
  const body = useRef<HTMLDivElement>(null)
  const visibleTurns = mode === 'quiz' ? quizTurns : turns
  useEffect(() => {
    if (body.current && (visibleTurns.length || loading)) body.current.scrollTop = body.current.scrollHeight
  }, [turns, quizTurns, loading, mode, visibleTurns.length])

  async function send(value: string, action: Mode = mode, retry = false) {
    const question = value.trim()
    if (loading || !configured || (!question && action !== 'quiz')) return
    const conversation = action === 'quiz' ? quizTurns : turns
    const previous = retry ? conversation.slice(0, -1) : conversation
    const update = action === 'quiz' ? setQuizTurns : setTurns
    const label = action === 'expand' ? 'Expand this summary' : question
    if (action === 'quiz') setMode('quiz')
    else setMode('chat')
    update(question || action === 'expand' ? [...previous, { role: 'user', content: label }] : previous)
    setInput(''); setLoading(true); setError('')
    try {
      const result = await api<{ answer: string; source: Source }>('/api/videos/' + videoId + '/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: action, question: question || null, history: previous.slice(-8).map(t => ({...t, content: t.content.slice(0, 6000)})),
          transcript: transcript || null, brief: brief.slice(0, 60000), prefer_brief: source === 'brief' && !transcript }),
      }, 300000)
      setSource(result.source)
      if (action === 'expand') {
        onExpand(result.answer)
        update(old => [...old, { role: 'assistant', content: 'I expanded the summary above with more detail.' }])
      } else update(old => [...old, { role: 'assistant', content: result.answer }])
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not complete the request.') }
    finally { setLoading(false) }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    const expand = mode === 'chat' && (
      (/\b(summary|brief)\b/i.test(input) && /\b(longer|expand|detailed|detail|extend)\b/i.test(input)) ||
      /\b(make (?:it|this) (?:a bit )?(?:longer|more detailed)|expand (?:it|this))\b/i.test(input) ||
      /^\s*(?:more detail|longer)(?:\s+please)?[.!?]?\s*$/i.test(input)
    )
    void send(input, expand ? 'expand' : mode)
  }
  function startQuiz() {
    setMode('quiz'); setError('')
    if (!quizTurns.length) void send('', 'quiz')
  }
  return <aside id="summary-assistant" className={'brief-assistant ' + (visibleTurns.length || loading || error ? 'has-conversation' : 'is-new')} aria-label="Summary assistant">
    <header className="inline-assistant-header">
      <span className="chat-avatar"><Bot size={21}/></span>
      <div><span className="assistant-kicker">ASK ABOUT THIS VIDEO</span><strong>Summary assistant</strong></div>
    </header>
    {!configured ? <div className="assistant-setup"><p>Connect a model to ask questions or expand this summary.</p>
      <button className="primary-button" onClick={onSettings}>Connect model</button></div> : <>
      <div className="chat-body" ref={body}>
        {source === 'brief' && <div className="chat-source">Using the saved brief. Captions were unavailable.</div>}
        {!visibleTurns.length && !loading && <div className="assistant-starters">
          <p>Choose a starting point or ask your own question below.</p>
          {mode === 'chat' && <>
            <button onClick={() => void send('Expand this summary with more detail.', 'expand')}><Expand size={17}/> Expand summary <span>→</span></button>
            <button onClick={() => void send('Explain the key takeaways with examples.', 'chat')}><Sparkles size={17}/> Explain key takeaways <span>→</span></button>
            <button onClick={startQuiz}><GraduationCap size={17}/> Quiz me <span>→</span></button>
          </>}
        </div>}
        {visibleTurns.map((turn, i) => <div className={'chat-message ' + turn.role} key={i}>
          <small>{turn.role === 'user' ? 'You' : 'Assistant'}</small><ChatText text={turn.content} videoId={videoId} onSeek={onSeek}/></div>)}
        {loading && <div className="chat-loading"><LoaderCircle size={16} className="animate-spin"/> {loading && visibleTurns.at(-1)?.content === 'Expand this summary' ? 'Expanding summary…' : 'Thinking…'}</div>}
        {error && <div className="chat-error" role="alert">{error}<div className="flex flex-wrap gap-3 mt-2">
          <button className="text-button" onClick={onTranscript}>Paste transcript</button>
        </div></div>}
      </div>
      <form className="chat-compose" onSubmit={submit}>
        {mode === 'chat' && turns.length > 0 && <div className="assistant-actions">
          <button type="button" disabled={loading} onClick={() => void send('Expand this summary with more detail.', 'expand')}><Expand size={15}/> Expand summary</button>
          <button type="button" disabled={loading} onClick={startQuiz}><GraduationCap size={15}/> Quiz me</button>
        </div>}
        {mode === 'quiz' && <button type="button" className="text-button" onClick={() => setMode('chat')}>Back to questions</button>}
        <div className="compose-field">
          <label htmlFor="assistant-question">{mode === 'quiz' ? 'Your answer' : 'Your question'}</label>
          <textarea id="assistant-question" aria-label={mode === 'quiz' ? 'Your answer' : 'Ask about this summary'} value={input}
            onChange={e => setInput(e.target.value)} rows={3} maxLength={2000}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(input, mode) } }}
            placeholder={mode === 'quiz' ? 'Write your answer…' : 'What would you like to know?'} disabled={loading}/>
          <button type="submit" className="ask-submit" disabled={loading || !input.trim()}><Send size={17}/> {mode === 'quiz' ? 'Submit answer' : 'Ask question'}</button>
        </div>
      </form>
    </>}
  </aside>
}
