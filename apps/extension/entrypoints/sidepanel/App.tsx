import { FORMAT_VERSION } from '@baton/format';

// M0: the side panel only shows the "not on a supported site" empty state (baton-spec §6).
export function App() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100">
      <main className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="text-base font-semibold">Open ChatGPT or Claude</h1>
        <p className="max-w-64 text-sm text-neutral-600 dark:text-neutral-400">
          Baton captures the conversation on chatgpt.com or claude.ai so you can continue it in the
          other one.
        </p>
      </main>
      <footer className="border-t border-neutral-200 p-3 text-xs text-neutral-500 dark:border-neutral-700">
        Baton format {FORMAT_VERSION}
      </footer>
    </div>
  );
}
