import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, Filler, Legend, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js'

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend)
ChartJS.defaults.font.family = "'Inter Variable', Inter, system-ui, sans-serif"
ChartJS.defaults.color = '#a3a3a3'
ChartJS.defaults.borderColor = 'rgba(255, 255, 255, 0.08)'
ChartJS.defaults.plugins.tooltip.backgroundColor = '#111111'
ChartJS.defaults.plugins.tooltip.borderColor = '#3a3a3a'
ChartJS.defaults.plugins.tooltip.borderWidth = 1
ChartJS.defaults.plugins.tooltip.padding = 10
export const COLORS = { correct: '#4cc38a', wrong: '#ef6b73', skipped: '#6e6e6e', blue: '#7aa7ff', amber: '#e3b341' }
