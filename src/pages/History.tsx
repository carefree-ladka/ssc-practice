import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Line } from 'react-chartjs-2'
import { COLORS } from '../components/charts'
import '../components/charts'
import { fmtScore, fmtTime } from '../scoring'
import { deleteAttempt, exportAttempts, importAttempts, loadAttempts } from '../storage'
import { exportAll } from '../store'
import { Download, Trash2, Upload } from 'lucide-react'

export default function History() {
  const [list, setList] = useState(loadAttempts())
  const rev = [...list].reverse()
  return (
    <div className="page">
      <div className="row between">
        <h1>Your attempts</h1>
        <div className="row">
          <button className="btn small" disabled={!list.length} onClick={() => {
            const blob = new Blob([exportAll(exportAttempts())], { type: 'application/json' })
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = `ssc-practice-backup-${new Date().toISOString().slice(0, 10)}.json`
            a.click()
          }}><Download size={14} />Export backup</button>
          <label className="btn small"><Upload size={14} />Import backup
            <input type="file" accept="application/json" hidden onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try { const n = await importAttempts(await f.text()); setList(loadAttempts()); window.alert(`Imported ${n} new attempt(s).`) } catch { window.alert('That file is not a valid backup.') }
              e.target.value = ''
            }} />
          </label>
        </div>
      </div>
      <p className="muted small">Your attempts are stored in this browser only (IndexedDB). Export a backup before clearing browser data or switching device.</p>
      {list.length === 0 && <p className="muted">No tests yet. <Link to="/practice">Start a practice test</Link> or <Link to="/mocks">take a mock</Link>.</p>}
      {list.length > 1 && (
        <div className="card">
          <h3>Score trend (% of maximum marks)</h3>
          <div style={{ height: 240 }}>
            <Line
              data={{ labels: rev.map((a) => new Date(a.finishedAt).toLocaleDateString()), datasets: [{ label: 'Score %', data: rev.map((a) => Math.round((a.score / a.maxScore) * 1000) / 10), borderColor: COLORS.blue, backgroundColor: 'rgba(37,99,235,.12)', fill: true, tension: 0.3 }] }}
              options={{ maintainAspectRatio: false, scales: { y: { suggestedMin: 0, suggestedMax: 100, ticks: { callback: (v) => `${v}%` } } }, plugins: { legend: { display: false } } }}
            />
          </div>
        </div>
      )}
      {list.length > 0 && (
        <div className="card tight">
          <table className="tbl">
            <thead><tr><th>Date</th><th>Test</th><th>Score</th><th>%</th><th>C / W / S</th><th>Time</th><th /></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id}>
                  <td>{new Date(a.finishedAt).toLocaleString()}</td>
                  <td><Link to={`/result/${a.id}`}>{a.config.title}</Link></td>
                  <td>{fmtScore(Math.round(a.score * 100) / 100)} / {fmtScore(a.maxScore)}</td>
                  <td><b>{((a.score / a.maxScore) * 100).toFixed(1)}%</b></td>
                  <td><span className="g">{a.correct}</span> / <span className="r">{a.wrong}</span> / {a.skipped}</td>
                  <td>{fmtTime(a.durationSec)}</td>
                  <td><button className="link" onClick={() => { deleteAttempt(a.id); setList(loadAttempts()) }}><Trash2 size={13} /> Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
