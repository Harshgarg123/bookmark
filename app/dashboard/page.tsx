"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"
import { useRouter } from "next/navigation"

interface Bookmark {
  id: string
  title: string
  url: string
  user_id: string
  created_at: string
}

export default function Dashboard() {
  const router = useRouter()

  const [user, setUser] = useState<any>(null)
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [title, setTitle] = useState("")
  const [url, setUrl] = useState("")
  const [loading, setLoading] = useState(true)

  // AUTH CHECK
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) router.push("/")
      else setUser(user)
    }
    getUser()
  }, [router])

  // FETCH + REALTIME
  useEffect(() => {
    if (!user) return

    fetchBookmarks()

    const channel = supabase
      .channel("bookmarks-channel")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bookmarks",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setBookmarks((prev) => [payload.new as Bookmark, ...prev])
          }
          if (payload.eventType === "DELETE") {
            setBookmarks((prev) => prev.filter((b) => b.id !== payload.old.id))
          }
          if (payload.eventType === "UPDATE") {
            setBookmarks((prev) =>
              prev.map((b) =>
                b.id === payload.new.id ? (payload.new as Bookmark) : b
              )
            )
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user])

  const fetchBookmarks = async () => {
    const { data } = await supabase
      .from("bookmarks")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })

    setBookmarks(data || [])
    setLoading(false)
  }

  const formatUrl = (input: string) => {
    let formatted = input.trim()
    if (!formatted.startsWith("http://") && !formatted.startsWith("https://")) {
      formatted = "https://" + formatted
    }
    return formatted
  }

  const addBookmark = async () => {
    if (!title.trim() || !url.trim()) return

    const safeUrl = formatUrl(url)

    try {
      new URL(safeUrl)
    } catch {
      alert("Please enter a valid URL")
      return
    }

    await supabase.from("bookmarks").insert({
      title: title.trim(),
      url: safeUrl,
      user_id: user.id,
    })

    setTitle("")
    setUrl("")
  }

  const deleteBookmark = async (id: string) => {
    await supabase
      .from("bookmarks")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id)
  }

  const logout = async () => {
    await supabase.auth.signOut()
    router.push("/")
  }

  // UI
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950">
      {/* Subtle overlay for depth */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(99,102,241,0.08),transparent_40%)]" />

      <div className="relative max-w-5xl mx-auto px-5 py-12 md:py-16">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-12">
          <div className="flex items-center gap-4">
            <div className="text-4xl sm:text-5xl font-black bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              Smart Bookmarks
            </div>
            <div className="text-sm font-medium text-slate-400 tracking-wide uppercase">
              Private • Real-time
            </div>
          </div>

          <button
            onClick={logout}
            className="px-6 py-2.5 bg-white/10 backdrop-blur-md border border-white/10 hover:border-white/20 text-white font-medium rounded-xl transition-all duration-300 hover:bg-white/15 active:scale-97 shadow-lg shadow-black/30"
          >
            Sign Out
          </button>
        </header>

        {/* Add Form */}
        <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6 md:p-8 shadow-2xl shadow-black/40 mb-12">
          <div className="grid md:grid-cols-12 gap-4">
            <input
              type="text"
              placeholder="Bookmark title (e.g. React Documentation)"
              className="md:col-span-5 bg-slate-800/60 border border-slate-600/50 rounded-xl px-5 py-4 text-slate-100 placeholder-slate-400 focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/30 outline-none transition-all duration-200"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              type="text"
              placeholder="https://example.com or example.com"
              className="md:col-span-4 bg-slate-800/60 border border-slate-600/50 rounded-xl px-5 py-4 text-slate-100 placeholder-slate-400 focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/30 outline-none transition-all duration-200"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <button
              onClick={addBookmark}
              className="md:col-span-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold rounded-xl px-6 py-4 transition-all duration-300 shadow-lg shadow-indigo-900/30 hover:shadow-indigo-700/40 active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <span>Add Bookmark</span>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>
        </div>

        {/* Bookmark List */}
        {loading ? (
          <div className="text-center py-20">
            <div className="inline-block w-8 h-8 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
            <p className="mt-4 text-slate-400">Loading your bookmarks...</p>
          </div>
        ) : bookmarks.length === 0 ? (
          <div className="bg-slate-900/40 backdrop-blur-lg border border-slate-700/40 rounded-2xl p-16 text-center">
            <div className="text-6xl mb-6 opacity-70">🔖</div>
            <h3 className="text-2xl font-semibold text-slate-200 mb-3">Your collection is empty</h3>
            <p className="text-slate-400 max-w-md mx-auto">
              Start saving links that matter to you — they'll appear here instantly across all your devices.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {bookmarks.map((b) => {
              let domain = ""
              try {
                domain = new URL(b.url).hostname
              } catch {}

              return (
                <div
                  key={b.id}
                  className="group bg-slate-900/70 backdrop-blur-sm border border-slate-700/50 hover:border-slate-600/80 rounded-2xl p-5 md:p-6 transition-all duration-300 hover:shadow-xl hover:shadow-black/30 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
                >
                  <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                    {domain && (
                      <div className="flex-shrink-0">
                        <img
                          src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
                          alt=""
                          className="w-10 h-10 rounded-lg shadow-md"
                          loading="lazy"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <a
                        href={b.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-lg font-semibold text-indigo-300 group-hover:text-indigo-200 transition-colors truncate"
                      >
                        {b.title}
                      </a>
                      <p className="text-sm text-slate-400 mt-1 truncate font-medium">
                        {domain || b.url}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => deleteBookmark(b.id)}
                    className="px-5 py-2.5 bg-red-950/60 hover:bg-red-900/70 text-red-300 hover:text-red-200 font-medium rounded-xl border border-red-800/40 hover:border-red-700/50 transition-all duration-200 whitespace-nowrap flex items-center gap-2 active:scale-95"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    Delete
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}