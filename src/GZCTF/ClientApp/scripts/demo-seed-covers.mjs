// 讲义封面即材料索引：消息时序、字节格、模数钟面和并行时间轴。
const palettes = [
  ['#e6ded1', '#344951', '#af6448'],
  ['#d7e1d9', '#304d48', '#966445'],
  ['#e8dfc5', '#595444', '#a06450'],
  ['#d9dce3', '#384953', '#945d57'],
]
const line = (x1, y1, x2, y2, extra = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`
const text = (x, y, label) =>
  `<text x="${x}" y="${y}" font-family="monospace" font-size="13" fill="currentColor" stroke="none">${label}</text>`
const circle = (x, y, r, fill = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
function requests(accent) {
  const rows = [37, 76, 116, 153]
  return (
    line(40, 22, 40, 175) +
    line(244, 22, 244, 175) +
    rows
      .map((y, i) => {
        const [a, b] = i % 2 ? [244, 40] : [40, 244],
          sign = i % 2 ? 1 : -1
        return (
          line(a, y, b, y + 15) +
          line(b, y + 15, b + sign * 9, y + 9) +
          circle(a, y, 3, accent) +
          text(100, y - 3, ['GET', '200 OK', 'GET', '401'][i])
        )
      })
      .join('')
  )
}
function bytes(accent) {
  return ['49', '4E', '4B', '31', '20', '00', '10', '00', '01', '00', '00', '00']
    .map((byte, i) => {
      const x = 34 + (i % 4) * 54,
        y = 35 + Math.floor(i / 4) * 46
      return (
        `<rect x="${x}" y="${y}" width="44" height="32" fill="${i < 4 ? accent : 'none'}" fill-opacity=".18"/>` +
        text(x + 13, y + 21, byte)
      )
    })
    .join('')
}
function residues(accent) {
  const points = Array.from({ length: 7 }, (_, i) => [
    140 + 69 * Math.sin((2 * Math.PI * i) / 7),
    100 - 69 * Math.cos((2 * Math.PI * i) / 7),
  ])
  return (
    circle(140, 100, 69) +
    points
      .map(
        ([x, y], i) =>
          line(x, y, ...points[(i + 3) % 7], `stroke="${accent}" opacity=".7"`) +
          circle(x, y, 4, accent) +
          text(140 + (x - 140) * 1.24 - 4, 100 + (y - 100) * 1.24 + 4, String(i))
      )
      .join('')
  )
}
function timeline(accent) {
  return (
    [42, 88, 137]
      .map((y, i) => line(29, y, 258, y, 'opacity=".45"') + text(30, y - 8, ['UTC+8', 'UTC', 'UTC+8'][i]))
      .join('') +
    line(104, 42, 153, 88) +
    line(153, 88, 211, 137) +
    [
      [104, 42],
      [153, 88],
      [211, 137],
    ]
      .map(([x, y], i) => circle(x, y, 6, accent) + text(x + 10, y + 18, 'A' + (i + 1)))
      .join('')
  )
}
export function courseCover(index) {
  const [paper, ink, accent] = palettes[index]
  const drawing = [requests, bytes, residues, timeline][index](accent)
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 200"><defs><pattern id="g" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="${ink}" stroke-width=".6" opacity=".18"/></pattern></defs><path fill="${paper}" d="M0 0h280v200H0z"/><path fill="url(#g)" d="M0 0h280v200H0z"/><g color="${ink}" stroke="currentColor" fill="none" stroke-width="1.5">${drawing}</g></svg>`,
    { headers: { 'Content-Type': 'image/svg+xml', 'X-Content-Type-Options': 'nosniff' } }
  )
}
