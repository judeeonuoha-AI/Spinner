import type { Role } from "../App.types";

interface HeaderProps {
  displayName: string | null;
  role: Role;
}

const ROLE_LABEL: Record<Role, string> = {
  teacher: "Teacher",
  student: "Student",
  viewer: "Viewer",
};

export function Header({ displayName, role }: HeaderProps) {
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <header className="casino-panel flex items-center justify-between border-b px-6 py-3">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-lg border border-[var(--gold-line)] bg-black/30 px-3 py-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--gold-1)]" />
          <span className="casino-title text-lg font-semibold text-[var(--gold-1)]">Spinner</span>
        </div>
        <span className="rounded-full border border-[var(--gold-line)] bg-black/20 px-3 py-1 text-xs tracking-wide text-amber-100/70">
          STAKED CLASSROOM PICK
        </span>
      </div>

      <div className="flex items-center gap-3">
        {displayName && (
          <div className="flex items-center gap-2 rounded-lg border border-[var(--gold-line)] bg-black/30 px-3 py-1.5 text-sm text-amber-100/80">
            <span className="text-amber-200/50">{ROLE_LABEL[role]}:</span>
            <span className="font-medium text-[var(--gold-1)]">{displayName}</span>
          </div>
        )}
        <button
          type="button"
          className="casino-outline-btn rounded-lg p-2"
          aria-label="Toggle theme"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3v1M12 20v1M4.2 4.2l.7.7M19.1 19.1l.7.7M3 12h1M20 12h1M4.2 19.8l.7-.7M19.1 4.9l.7-.7" strokeLinecap="round" />
            <circle cx="12" cy="12" r="4" />
          </svg>
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="casino-outline-btn rounded-lg p-2"
          aria-label="Toggle fullscreen"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </header>
  );
}
