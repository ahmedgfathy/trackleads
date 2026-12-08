/** Instant paint while the subscribe flow streams in. */
export default function SubscribeLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl animate-pulse px-6 py-10">
      <div className="h-7 w-64 rounded-lg bg-slate-200/70" />
      <div className="mt-3 h-4 w-96 max-w-full rounded bg-slate-200/50" />
      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="h-5 w-44 rounded bg-slate-200/70" />
        <div className="mt-5 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-11 w-full rounded-lg bg-slate-200/50" />
          ))}
        </div>
        <div className="mt-6 h-11 w-full rounded-lg bg-slate-200/60" />
      </div>
    </div>
  );
}
