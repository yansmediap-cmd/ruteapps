'use client'

import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[UI ErrorBoundary]', error, errorInfo)
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0a0a0b] text-white flex items-center justify-center p-6">
          <div className="max-w-lg rounded-2xl border border-red-900/40 bg-[#0c0c0e] p-6 shadow-2xl">
            <div className="mb-3 inline-flex rounded-full bg-red-500/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-red-300">
              UI Error
            </div>
            <h1 className="text-2xl font-black mb-2">Halaman gagal ditampilkan</h1>
            <p className="text-sm text-zinc-400 mb-5">
              Terjadi error pada tampilan. Silakan refresh halaman. Detail error dicatat di console saat mode development.
            </p>
            {process.env.NODE_ENV !== 'production' && this.state.error?.message && (
              <pre className="mb-5 max-h-40 overflow-auto rounded-xl bg-black/60 p-3 text-xs text-red-200 whitespace-pre-wrap">
                {this.state.error.message}
              </pre>
            )}
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, error: null })}
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700"
            >
              Coba Lagi
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
