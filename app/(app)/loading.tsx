/** Instant paint while a route inside the app shell streams in. */
export default function AppLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse px-6 py-8">
      <div className="h-7 w-56 rounded-lg bg-slate-200/70" />
      <div className="mt-3 h-4 w-80 max-w-full rounded bg-slate-200/50" />
      <div className="mt-8 flex gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-8 w-24 rounded-full bg-slate-200/60" />
        ))}
      </div>
      <div className="mt-6 h-11 w-full max-w-md rounded-lg bg-slate-200/60" />
      <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-4 border-b border-slate-50 px-4 py-4 last:border-0"
          >
            <div className="h-4 w-40 rounded bg-slate-200/70" />
            <div className="h-4 w-28 rounded bg-slate-200/50" />
            <div className="h-4 w-24 rounded bg-slate-200/50" />
            <div className="ms-auto h-4 w-20 rounded bg-slate-200/40" />
          </div>
        ))}
      </div>
    </div>
  );
}
