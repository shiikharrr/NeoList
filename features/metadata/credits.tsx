"use client";
export function MetadataCredits() {
  return (
    <aside className="space-y-2 rounded-2xl border border-border p-4 text-sm text-muted">
      <h2 className="font-semibold text-white">Metadata credits</h2>
      <a href="https://www.themoviedb.org" className="inline-flex min-h-11 items-center gap-3 underline">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_long_2-9665a76b1ae401a510ec1e0ca40ddcb3b0cfe45f1d51b77a308fea0845885648.svg" width={96} height={13} alt="" onError={event => { event.currentTarget.style.display = "none"; }} />
        The Movie Database (TMDB)
      </a>
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </aside>
  );
}
