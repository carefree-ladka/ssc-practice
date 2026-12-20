import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import Practice from './pages/Practice'
import Mocks from './pages/Mocks'
import TestPage from './pages/TestPage'
import Result from './pages/Result'
import History from './pages/History'
import Revise from './pages/Revise'
import Progress from './pages/Progress'
import Plan from './pages/Plan'
import { dueIds } from './store'
import { BarChart3, BookCheck, CalendarRange, ClipboardList, GraduationCap, History as HistoryIcon, Timer } from 'lucide-react'

function Shell() {
  const loc = useLocation()
  const inTest = loc.pathname === '/test'
  const due = dueIds().length
  return (
    <>
      {!inTest && (
        <nav className="nav">
          <NavLink to="/" className="brand"><span className="logo"><GraduationCap size={18} /></span><span className="bname">SSC<em>Practice</em></span></NavLink>
          <NavLink to="/practice"><ClipboardList size={16} />Topic practice</NavLink>
          <NavLink to="/mocks"><Timer size={16} />Mocks &amp; papers</NavLink>
          <NavLink to="/revise"><BookCheck size={16} />Revise{due > 0 && <span className="navbadge">{due > 99 ? '99+' : due}</span>}</NavLink>
          <NavLink to="/progress"><BarChart3 size={16} />Progress</NavLink>
          <NavLink to="/plan"><CalendarRange size={16} />Study plan</NavLink>
          <NavLink to="/history"><HistoryIcon size={16} />My attempts</NavLink>
        </nav>
      )}
      <div className="route" key={loc.pathname}>
      <Routes location={loc}>
        <Route path="/" element={<Home />} />
        <Route path="/practice" element={<Practice />} />
        <Route path="/mocks" element={<Mocks />} />
        <Route path="/test" element={<TestPage />} />
        <Route path="/result/:id" element={<Result />} />
        <Route path="/history" element={<History />} />
        <Route path="/revise" element={<Revise />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/plan" element={<Plan />} />
      </Routes>
      </div>
    </>
  )
}
export default function App() {
  return <HashRouter><Shell /></HashRouter>
}
