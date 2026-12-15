# Baton — Profile Switcher Spec

**Status:** Draft v0.1 · **Author:** Amogh · **Date:** 2026-12-15
**Parent spec:** `baton-spec.md` (this feature builds on its capture, checkpoint, handoff, branch and merge-back parts)
**Planned release:** v1.1, right after the Chrome Web Store launch of v1. The v1 store launch doesn't depend on it (see §10).

---

## 1. Problem

You use Chrome with more than one profile, for example:

| Chrome profile | Signed in to |
|---|---|
| Profile 1 ("Personal") | Claude Pro, ChatGPT |
| Profile 2 ("College") | ChatGPT, Claude |

Your Claude Pro in Profile 1 runs out. You want to continue the conversation in **ChatGPT in Profile 2**, or in any other account you've saved, without manually opening the other profile, copying the chat and pasting it in.

Chrome keeps profiles completely separate. Each profile runs its own copy of the extension with its own storage, and **Chrome has no API that lets an extension talk to another profile or open a tab in one.** This spec adds a small Mac helper program that connects the profiles.

## 2. Decisions from the interview

| Topic | Decision |
|---|---|
| Scope | **Same Mac only.** No internet relay, no other computers. |
| Transport | A **Mac helper** (Chrome "native messaging host"), installed with `npx @baton/helper install`. It opens the other profile's window for you. |
| Accounts | A **manual list** you set up in settings: Chrome profile + site + your label. Nothing is read from the sites to find accounts. |
| Limit picker | When a limit is hit, the picker shows **other providers only** (any profile). Accounts of the **same** provider in other profiles are still available any time from the normal "Continue in…" menu. |
| Limit status | The picker shows each account's limit status ("limit hit, resets ~5:40 PM") and greys it out until then. |
| Merge-back | Works **in both directions** across profiles. |
| Storage | **Plain files, kept** as a local archive in **`~/Desktop/baton/data/`** (see §7 for the iCloud and git notes). |

## 3. User flows

### Flow A — Limit hit, continue in another profile
1. Profile 1, claude.ai: Claude Pro shows its limit banner.
2. The side panel shows **"Limit reached on Claude · Continue in:"** with a list:
   - `Personal · ChatGPT` (this profile)
   - `College · ChatGPT` (Profile 2)
   - `College · Claude`: **not shown here**, because it's the same provider (see §2). It's still available in the normal "Continue in…" menu.
   Each entry shows its status: available, or "limit hit · resets ~5:40 PM" (greyed out).
3. You pick **College · ChatGPT**. The usual preview + redaction review appears (parent spec §4.5, §4.7).
4. You confirm. Profile 1 sends the handoff to the helper, and the helper opens a **Profile 2** Chrome window at chatgpt.com.
5. Profile 2's extension picks up the handoff and puts it into ChatGPT's input box. **You press send.** The new ChatGPT chat is linked as a branch of the Claude conversation in Profile 1.

### Flow B — Merge back across profiles
1. Later, Claude's limit resets. In Profile 1, on the original Claude chat, the side panel shows **"1 open branch · College · ChatGPT (Profile 2) · 12 turns · updated 3 min ago — Merge back"**.
2. You click it. Profile 1 reads the branch's latest checkpoint (written by Profile 2 through the helper), builds the delta note (parent spec §4.6), and puts it into Claude's input box. You press send. Both profiles mark the branch `merged`.

Merging in the other direction works the same way: a chat started in Profile 2 and branched into Profile 1 shows "Merge back" in Profile 2.

### Flow C — Helper not installed
Accounts in other profiles still appear in the picker, labelled **"Needs Baton helper"**, with two buttons: **Install helper** (shows the one-line command) and **Export file instead**. Export saves a `.baton.json`, and you import it from Profile 2's side panel (parent spec, Flow C).

### Flow D — First run in each profile
The first time the side panel opens in a profile, it asks **"Which Chrome profile is this?"** and shows a dropdown of your real Chrome profiles, which the helper reads from Chrome's settings file. An extension can't find out which profile it's in by itself, so this is asked once and saved in that profile's `chrome.storage.local`.

## 4. Accounts list

### 4.1 Data
```ts
interface SavedAccount {
  id: string;                 // uuidv7
  label: string;              // "College", "Personal" — your words
  chromeProfileDir: string;   // "Default", "Profile 1", "Profile 2" — Chrome's internal folder name
  chromeProfileName: string;  // display name at the time you added it, e.g. "College"
  provider: 'chatgpt' | 'claude';
  createdAt: string;
  updatedAt: string;
}
```
- A Chrome profile can only be signed in to one ChatGPT and one Claude account at a time, so the pair (`chromeProfileDir`, `provider`) is unique. Settings rejects duplicates.
- The list is shared by all profiles. It lives in `data/accounts.json` (via the helper), so you set it up once and every profile sees the same list.
- Without the helper, each profile keeps only its own accounts.

### 4.2 Settings UI
**Settings → Accounts:** a table of saved accounts with **Add**, **Edit label** and **Remove**. "Add" has three fields: Chrome profile (dropdown from the helper), Site (ChatGPT / Claude), Label (text). A small note says: "Baton doesn't check which account you're signed in to. Make sure the profile is signed in to that site."

### 4.3 Profile renamed or deleted
- The helper re-reads Chrome's profile list each time Settings opens. If a saved `chromeProfileDir` no longer exists, the account shows **"Profile not found"** with Remove / Reassign buttons.
- If you renamed a profile, the display name updates automatically. The internal folder name doesn't change when you rename a profile.

## 5. The Mac helper (`@baton/helper`)

### 5.1 What it is
A small **Node/TypeScript** program that Chrome starts when the extension calls it (Chrome's "native messaging"). It reuses `@baton/format` to validate everything it reads and writes. It is **not** a background app: Chrome starts it for each request, and it exits when done. That means no daemon, nothing running at login, and nothing to keep alive.

### 5.2 Install
```
npx @baton/helper install
```
What this does:
1. Copies the helper to `~/Library/Application Support/Baton/helper/` and writes a small shell wrapper that calls it with the **absolute path** of your Node. Chrome starts native hosts with a minimal `PATH`, so a bare `node` command wouldn't be found.
2. Writes Chrome's native-messaging manifest `com.baton.helper.json` to `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/`, listing the Baton extension's ID under `allowed_origins`. This folder is shared by all Chrome profiles, so one install covers every profile.
3. Creates the data folder (§7).
4. Prints a check: "Chrome profiles found: Default (Personal), Profile 2 (College)".

Other commands: `npx @baton/helper uninstall`, `npx @baton/helper doctor` (checks the manifest, Node path, extension ID and folder permissions, and explains any problem in plain words).

Why npx: a downloaded Mac app would need Apple notarization (a paid developer account). A Node script installed through npm doesn't, and as a developer you already have Node.

**Extension ID:** the store build has a fixed ID. For development, pin the unpacked extension's ID with a `key` in the manifest so `allowed_origins` matches. Add `--dev` to the install command to register the dev ID too.

### 5.3 Messages (extension ↔ helper)
Chrome's native messaging sends JSON messages, each prefixed with its length. **Messages from the helper to Chrome are limited to 1 MB**, so the helper sends large conversations in chunks (`{ chunk: n, of: total, data }`) and the extension puts them back together.

| Request | From | What the helper does |
|---|---|---|
| `ping` | any | Returns helper version + data folder path |
| `list_profiles` | any | Reads Chrome's `Local State` file → returns `[{ dir, name }]` |
| `get_accounts` / `put_accounts` | any | Reads / writes `data/accounts.json` |
| `put_handoff { id, conversation, handoffMarkdown, targetAccountId }` | source profile | Writes `data/handoffs/<id>/`, then opens the target profile (§5.4) |
| `get_handoff { id }` | target profile | Returns the handoff (chunked), marks it `picked_up` |
| `put_branch_state { branchId, conversation }` | whichever profile holds the branch | Writes `data/branches/<branchId>/latest.baton.json` + a timestamped copy |
| `get_branch_state { branchId }` | parent profile | Returns the latest branch state |
| `put_status { accountId, limited, resetsAt?, seenAt }` | any | Writes `data/status/<accountId>.json` |
| `get_status` | any | Returns all account statuses |
| `mark_merged { branchId }` | parent profile | Updates the branch's `meta.json` |

**Safety rules in the helper:** every `id` must match the UUID format before it's used in a file path, so a request can't write outside `data/`. Every payload is validated with `@baton/format` before writing. Requests are only accepted from the extension IDs in the manifest; Chrome enforces this.

### 5.4 Opening the other profile
The helper runs:
```
open -na "Google Chrome" --args --profile-directory="<chromeProfileDir>" "https://chatgpt.com/#baton-handoff=<id>"
```
If Chrome is already running, it opens a new window in that profile; if not, it starts Chrome in that profile. Verify the exact behaviour in M1 (§10) and fall back to calling the Chrome binary directly if `open -na` misbehaves.

The handoff ID goes in the URL **fragment** (`#…`), which browsers never send to the website's server, so ChatGPT/Claude never see it.

### 5.5 Picking up in the target profile
1. The target site's content script runs at `document_start`, reads `#baton-handoff=<id>`, and removes it from the address bar right away (`history.replaceState`) before the site's own code changes the URL.
2. It checks that this profile matches the handoff's target profile. If it doesn't, it shows "This handoff was meant for College · ChatGPT" and does nothing.
3. The service worker asks the helper for `get_handoff <id>`, imports the conversation into this profile's storage as a **branch** linked to its origin (`originProfileDir`, `originConversationId`, `branchId`), and puts the handoff into the input box (parent spec §4.3, Injection).
4. If the site isn't signed in (a login page shows instead of a chat), the side panel says "Sign in to ChatGPT in this profile, then click Continue". The handoff waits in `data/handoffs/` until then.

## 6. Branches across profiles

Additions to the parent spec's `Branch` (§4.6):

```ts
interface Branch {
  // …existing fields…
  targetAccountId?: string;        // which saved account it went to
  targetProfileDir?: string;       // set when the branch is in another profile
  originProfileDir?: string;       // set in the target profile's copy
  lastSharedAt?: string;           // last time this branch's state was written to data/branches/
}
```

- **Keeping the parent up to date:** the profile that holds the branch calls `put_branch_state` after **every checkpoint update** on that branch (parent spec §4.4: after each assistant reply, debounced 5 s). Only cross-profile branches do this.
- **Merge back:** the parent profile calls `get_branch_state`, computes the delta (parent spec §4.6), injects it, then calls `mark_merged`. The panel shows how old the state is ("updated 3 min ago"). If it's more than 30 minutes old and that profile isn't open, it adds "Open College to refresh?", which opens that profile on the branch chat via the helper.
- **Both directions:** each profile treats branches the same whether they started there or arrived from elsewhere, so a branch made in Profile 2 can be merged back into Profile 2 from Profile 1 in the same way.

## 7. Data folder `~/Desktop/baton/data/`

```
~/Desktop/baton/data/
├─ .gitignore                 # contains "*" so git never picks up chats
├─ README.txt                 # "Baton's local archive. Plain text chats. Safe to delete."
├─ accounts.json
├─ handoffs/<id>/
│  ├─ conversation.baton.json
│  ├─ handoff.md
│  └─ meta.json               # from/to accounts, createdAt, pickedUpAt
├─ branches/<branchId>/
│  ├─ latest.baton.json
│  ├─ meta.json               # status, parent conversation, merged?
│  └─ history/<timestamp>.baton.json
└─ status/<accountId>.json
```

- **Plain and kept**, as you chose. Nothing is deleted automatically. Settings has "Delete handoffs older than N days" (off by default) and "Open folder".
- **Secrets are masked in these files by default.** The files are written with the same redaction as the handoff (parent spec §4.7), because they are plain text on your Desktop. Settings has "Keep secrets in archive" (off). The unmasked record stays only in each profile's own browser storage.
- **Why `data/` with its own `.gitignore`:** you're keeping the project files in `~/Desktop/baton` too. If that folder becomes your git repo, the `*` rule in `data/.gitignore` stops chats from being committed by accident.
- **iCloud note:** if macOS "Desktop & Documents Folders" sync is on, everything on your Desktop, including this archive, is uploaded to iCloud. The helper's `install` and `doctor` commands print a one-time notice about this, and Settings lets you move the folder (default stays `~/Desktop/baton/data/`).

## 8. Limit status

- When a site's adapter detects a limit (parent spec §4.3), the extension calls `put_status { accountId, limited: true, resetsAt? }` for the saved account that matches this profile + site. When a reply goes through normally again, it writes `limited: false`.
- If the profile + site isn't in the saved accounts list, the status is kept only in that profile.
- The picker sorts accounts as **available first, then limited** (by reset time). Limited ones are greyed out but can still be clicked, because the status may be out of date.
- If the site gave no reset time, the picker shows "limit hit 2 h ago".

## 9. Side panel and picker UI

- **Limit banner picker** (§3, Flow A): other providers only, with status chips.
- **"Continue in…" menu**: every saved account, grouped by profile, with "(this profile)" marked. Same-provider accounts appear here.
- **Branches list**: cross-profile branches show the target label + profile, e.g. "College · ChatGPT (Profile 2)", with how fresh their state is.
- **Settings → Accounts** (§4.2), **Settings → Helper**: status (installed / not found / version mismatch), data folder path, "Run doctor" hint.

## 10. Testing

| Layer | How |
|---|---|
| Helper | Vitest: message framing, chunking over 1 MB, UUID/path checks, `Local State` parsing (fixture files), atomic writes (write to a temp file, then rename) |
| Helper integration | Start the helper as a child process and talk to it over stdin/stdout, like Chrome does |
| Two profiles e2e | Playwright launches **two persistent contexts with separate user-data folders** (standing in for two profiles), both with the extension. A test flag makes the helper's "open profile" step navigate the second context instead of running `open`. Covers handoff → pickup → branch state → merge back |
| Manual check | One real run on your Mac with two real profiles before release |

## 11. Milestones (v1.1, about 2 weeks at ~10 h/week)

| Step | Done when |
|---|---|
| **M1 Helper** | `install` / `uninstall` / `doctor`, native messaging with chunking, `list_profiles`, opening a profile verified on your Mac |
| **M2 Accounts + onboarding** | "Which profile is this?", Settings → Accounts, shared `accounts.json` |
| **M3 Cross-profile handoff** | `put_handoff` → open profile → pickup via URL fragment → inject → branch binding |
| **M4 Branch sync + merge back** | `put_branch_state` after checkpoints, merge back in both directions, freshness display |
| **M5 Limit status + polish** | Status chips and sorting, helper-not-installed flow, two-profile e2e test, README section + demo GIF |

## 12. Risks

| Risk | Mitigation |
|---|---|
| `open -na … --profile-directory` behaves differently across Chrome versions | Verify in M1; fall back to calling the Chrome binary directly; `doctor` checks it |
| Node path changes (e.g. after a Node upgrade with nvm) | `doctor` detects it; `install` can be re-run safely |
| Users without Node can't install the helper | Clear "Export file instead" fallback; a Homebrew formula later if needed |
| Plain chat files on the Desktop (and possibly in iCloud) | Secrets masked by default, `.gitignore`, one-time iCloud notice, a setting to move the folder |
| Wrong profile chosen in onboarding | The target profile check (§5.5) catches mismatches; Settings → "This profile is…" to change it |
| Terms of service: moving to another account of the same provider | The limit picker never offers it, and the README doesn't market it; it's a manual choice in "Continue in…" |

## 13. Open questions

1. Should the helper also work for Chromium browsers like Brave or Edge (they have their own NativeMessagingHosts folders)? Proposal: Chrome only for v1.1.
2. Should removing an account also delete its status and branches in `data/`? Proposal: no, keep the archive; just hide it from the picker.
3. When the target profile window opens, should it close the tab in the source profile? Proposal: no.
