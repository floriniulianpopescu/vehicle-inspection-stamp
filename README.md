# Vehicle Inspection Stamp

Windows desktop app (Tauri 2 + Bun + React + TypeScript + Tailwind CSS + shadcn/ui)
that puts transparent PNG stamps on PNG and JPG photos from the Explorer right-click menu.

## How it works

1. In the app, **Add stamp** → pick a transparent PNG. Give it a name and an
   **X / Y** position (top-left corner of the stamp, in photo pixels). Choose a
   sample photo to drag the stamp into place visually, then **Save**.
2. In Windows Explorer, right-click any `.png`, `.jpg` or `.jpeg` photo → **Apply stamp** →
   **Apply &lt;name&gt;**.
3. The stamped photo is saved in the same format (JPGs at quality 95, with the
   camera's rotation (EXIF orientation) applied). What happens to the original
   depends on the **Move originals to Recycle Bin** switch (on by default):
   - **On:** the original goes to the Recycle Bin and the stamped photo takes its
     name (`car.jpg` stays `car.jpg`, now stamped). Restore it from the Recycle
     Bin if needed. Safe order: the stamped copy is fully written first, as
     `car (1).jpg`; only then is the original recycled and the copy renamed. If
     recycling fails, both files are kept and an error is shown.
   - **Off:** the original is kept and the copy is named like Windows does:
     `car (1).jpg`, then `car (2).jpg`, …

> Windows 11: classic menu entries appear under **Show more options**
> (or Shift + right-click / Shift+F10).

The menu is stored per user in
`HKCU\Software\Classes\SystemFileAssociations\<.png|.jpg|.jpeg>\shell\VehicleInspectionStamp`
(no admin rights needed). It's rebuilt every time the app starts or a stamp
changes. Use **Remove from Explorer** in the app before uninstalling to clear it.

## Language

English and Romanian (EN / RO switch in the top bar). The first time, it
follows the Windows display language. The choice also renames the Explorer menu
(**Aplică ștampila → Aplică &lt;nume&gt;**) and applies to error messages shown
from the right-click menu. Texts are in `src/lib/i18n.ts` (window) and in the
`tr!` calls in `src-tauri/src` (menu and errors).

Stamps and settings live in `%APPDATA%\VehicleInspectionStamp\`.

The menu runs `vehicle-inspection-stamp.exe --apply <stamp id> "<photo>"`,
which works without opening a window and shows a message box only on error.

## Development

Requirements: [Bun](https://bun.sh), [Rust](https://rustup.rs), and on Windows
the [Tauri prerequisites](https://tauri.app/start/prerequisites/) (MSVC build
tools + WebView2, preinstalled on Windows 10/11).

```sh
bun install
bun run tauri dev      # run the app
bun run tauri build    # installers in src-tauri/target/release/bundle/{nsis,msi}
```

Build the Windows installer on Windows. The Explorer menu only exists on
Windows; on Linux/macOS the app runs but shows that the menu is unavailable.
# vehicle-inspection-stamp
