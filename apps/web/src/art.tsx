import { useQuery } from '@tanstack/react-query'
import { useStore } from './shared/ui'
import { useState, useEffect } from 'react'
import { read } from './api'

export function ShelfArt() {
  return (
    <svg
      className="shelf"
      viewBox="0 0 230 150"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 134h218M25 139h44m21 0h66m18 0h28M57 130H25a6 6 0 01-6-6v-14a5 5 0 015-5h33z" />
      {[30, 48, 63, 86, 102, 116].map((x, i) => {
        const h = [65, 83, 70, 95, 80, 67][i],
          w = [18, 15, 23, 16, 14, 15][i]
        return (
          <g
            key={x}
            transform={
              'translate(' + x + ' ' + (134 - h) + ')' + (i === 5 ? ' rotate(-14 15 67)' : '')
            }
          >
            <rect width={w} height={h} rx="2" fill="var(--pine)" />
            <path
              d={
                'M0 7h' + w + 'M0 11h' + w + 'M0 ' + (h - 9) + 'h' + w + 'M0 ' + (h - 13) + 'h' + w
              }
            />
            {i % 2 ? (
              <path d={'M' + w / 2 + ' 19v' + (h - 41)} />
            ) : (
              <circle cx={w / 2} cy={h / 2} r="3.8" />
            )}
          </g>
        )
      })}
      <path d="M155 95h50l-7 35q-1 4-6 4h-25q-5 0-6-4zM155 101h49M166 104l4 25m1-25 3 25m3-25 1 25m4-25-1 25m7-25-3 25m8-25-4 25M177 95q-2-41 19-69m-16 69q6-25 26-36m-28 32q-5-21-21-33" />
      <path
        fill="currentColor"
        d="M187 46q-9-24 16-34-1 18-16 34m-11 23q-18-12-14-33 16 7 14 33m7 12q3-25 33-28-9 18-33 28m-11 4q-22-3-25-30 16 8 25 30m17-28q0-17 25-21-3 11-25 21m3 35q9-16 27-13-10 14-27 13"
      />
      <path d="M44 19v14m-7-7h14m75 10v11m-5-5h10M73 24v6m-3-3h6" />
    </svg>
  )
}
export function MetricArt({ index: i }: { index: number }) {
  return (
    <svg
      className={'metric-art art' + i}
      viewBox="0 0 75 65"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="38" cy="56" rx="30" ry="4" fill="var(--tint)" stroke="none" />
      {i === 0 ? (
        <g>
          {[0, 1, 2].map((v) => (
            <g key={v} transform={'translate(' + (v === 1 ? 6 : 1) + ' ' + v * -13 + ')'}>
              <path d="M11 40l27-8 23 8v9l-28 8-22-8q-4-4 0-9" fill="var(--tint)" />
              <path d="M33 48l28-8v9l-28 8q-4-5 0-9" fill="white" />
              <path d="M11 40l22 8m3 4 21-6" />
            </g>
          ))}
        </g>
      ) : i === 1 ? (
        <g>
          <path d="M13 21l24-11 25 11v26L37 58 13 47z" fill="var(--tint)" />
          <path d="M13 21l24 11 25-11M37 32v26M26 16l24 11v9l5-2v-9L31 13M19 42l10 5M19 38l6 3" />
          <path d="M37 32l25-11v26L37 58z" fill="currentColor" opacity=".16" />
        </g>
      ) : i === 2 ? (
        <g>
          <path fill="var(--tint)" d="M32 13q5-8 10 0l23 38q2 6-5 6H14q-7 0-4-7z" />
          <path strokeWidth="4.5" d="M37 26v13m0 8v.5" />
        </g>
      ) : (
        <g>
          <path d="M14 30l22-11 24 11v18L37 58 14 48z" fill="var(--tint)" />
          <path d="M14 30l23 10 23-10M37 40v18" />
          <path
            d="M14 30L6 21l21-10 9 8 10-8 22 10-8 9 8 8-22 10-9-8-9 8-22-10z"
            fill="var(--tint)"
          />
          <path d="M14 30l22-11 24 11-23 10z" fill="white" />
          <path d="M36 19v9M31 3l2 5m9-5-2 5" />
        </g>
      )}
      {i !== 3 && <path d="M9 7v8m-4-4h8m51 0v6m-3-3h6" />}
    </svg>
  )
}
const designs: Record<string, [string, string, string, string]> = {
  'Atomic Habits': ['#f6f1df', '#262321', '#cc9128', 'Atomic|Habits'],
  'The Great Gatsby': ['#082445', '#ffdb86', '#e8b355', 'THE GREAT|GATSBY'],
  'The Psychology of Money': ['#f6efdc', '#102e2c', '#367867', 'THE PSYCHOLOGY|of MONEY'],
  Dune: ['#e47a3c', '#301b20', '#6e2920', 'D U N E'],
  'The Alchemist': ['#ffce54', '#732831', '#da461c', 'The|Alchemist'],
  'The Midnight Library': ['#16365b', '#ffffff', '#59adad', 'MIDNIGHT|LIBRARY'],
  Sapiens: ['#f3ecdc', '#b8412b', '#382a22', 'Sapiens'],
  'Deep Work': ['#203950', '#f9db80', '#63878d', 'DEEP|WORK'],
}
function Uploaded({ id }: { id: number }) {
  const { api } = useStore()
  const file = useQuery({
    queryKey: ['cover', id],
    queryFn: () => read(api.GET('/files/{id}', { params: { path: { id } }, parseAs: 'blob' })),
  })
  const [src, set] = useState('')
  useEffect(() => {
    if (!file.data) return
    const url = URL.createObjectURL(file.data)
    set(url)
    return () => URL.revokeObjectURL(url)
  }, [file.data])
  return <img className="cover" src={src || undefined} alt="" />
}
export function Cover({
  book: b,
}: {
  book: { title: string; bookId: number; authorNames: string[]; coverId: number | null }
}) {
  if (b.coverId) return <Uploaded id={b.coverId} />
  const [bg, ink, accent, title] = designs[b.title] || [
    ['#296456', '#854f45', '#505477', '#92404f'][b.bookId % 4],
    '#fff5d9',
    '#f4c782',
    b.title.slice(0, 12),
  ]
  const motif = b.bookId % 5
  return (
    <svg className="cover" viewBox="0 0 72 104" aria-hidden>
      <rect width="72" height="104" fill={bg} />
      <path d="M4 0v104" stroke="#000" strokeOpacity=".13" strokeWidth="3" />
      <g fill={accent}>
        {motif === 1 ? (
          Array.from({ length: 56 }, (_, i) => (
            <circle
              key={i}
              r={1 + (i % 3) * 0.44}
              cx={12 + (i % 8) * 7}
              cy={49 + Math.floor(i / 8) * 6}
            />
          ))
        ) : motif === 2 ? (
          <g stroke={accent} strokeWidth=".9" fill="none">
            {[0, 4, 8, 12].map((x) => (
              <path
                key={x}
                d={'M' + x + ' 0L36 53 ' + (72 - x) + ' 0M' + x + ' 104L36 53 ' + (72 - x) + ' 104'}
              />
            ))}
          </g>
        ) : motif === 3 ? (
          <g>
            {[0, 1, 2, 3, 4].map((i) => (
              <circle
                key={i}
                cx={36 + i * 3}
                cy={69 - i * 2}
                r="15"
                fill="none"
                stroke={accent}
                strokeWidth="2.5"
              />
            ))}
          </g>
        ) : (
          <>
            <circle cx="41" cy="58" r="17" fill="#ffe4a0" />
            <path d="M0 73Q44 58 72 77V104H0Z" />
            <path fill={ink} d="M0 94Q18 75 72 69V104H0Z" />
          </>
        )}
      </g>
      <g
        textAnchor="middle"
        fill={ink}
        fontFamily={motif === 1 ? 'Arial' : 'Georgia'}
        fontWeight="bold"
      >
        {title.split('|').map((v, i) => (
          <text key={i} x="37" y={23 + i * 14} fontSize={Math.min(18, 101 / v.length)}>
            {v}
          </text>
        ))}
        <text x="37" y="97" fill={motif === 0 || motif === 4 ? bg : ink} fontSize="5">
          {b.authorNames[0]?.slice(0, 20)}
        </text>
      </g>
    </svg>
  )
}
