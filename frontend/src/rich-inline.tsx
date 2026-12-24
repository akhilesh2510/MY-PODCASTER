import type { ReactNode } from 'react'

export function richInline(text: string, videoId: string, onSeek?: (seconds: number) => void): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).flatMap((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return [<strong key={'bold' + index}>{richInline(part.slice(2, -2), videoId, onSeek)}</strong>]
    }
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) return [part]
    return part.split(/(\b(?:\d{1,2}:)?\d{1,2}:\d{2}\b)/g).map((piece, i) => {
      if (!/^(?:\d{1,2}:)?\d{1,2}:\d{2}$/.test(piece)) return piece
      const parts = piece.split(':').map(Number)
      if (parts.at(-1)! >= 60 || (parts.length === 3 && parts[1] >= 60)) return piece
      const seconds = parts.reduce((total, value) => total * 60 + value, 0)
      const href = 'https://www.youtube.com/watch?v=' + videoId + '&t=' + seconds + 's'
      return <a key={index + '-' + i} className="timestamp" href={href} target="_blank" rel="noreferrer"
        title={'Jump to ' + piece + ' in the video'}
        onClick={event => {
          if (onSeek && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
            event.preventDefault()
            onSeek(seconds)
          }
        }}>{piece}</a>
    })
  })
}
