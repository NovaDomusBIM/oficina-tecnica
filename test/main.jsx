import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from '../src/app/App'
import '../src/index.css'
import { useStore } from '../src/store/useStore'
import { useProdStore } from '../src/store/useProdStore'
window.__stores = { useStore, useProdStore }
window.__errores = []
window.addEventListener('error', e => window.__errores.push(String(e.error?.stack || e.message)))
window.addEventListener('unhandledrejection', e => window.__errores.push('rejection: ' + String(e.reason?.stack || e.reason)))
useStore.getState().initAuth()
class Atrapa extends React.Component {
  constructor(p) { super(p); this.state = { err: null } }
  static getDerivedStateFromError(err) { return { err } }
  componentDidCatch(err) { window.__errores.push('render: ' + String(err?.stack || err)) }
  render() { return this.state.err ? <pre id="pantalla-rota">{String(this.state.err?.stack || this.state.err)}</pre> : this.props.children }
}
ReactDOM.createRoot(document.getElementById('root')).render(<Atrapa><BrowserRouter><App /></BrowserRouter></Atrapa>)
