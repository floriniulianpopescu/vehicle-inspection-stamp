import { invoke } from "@tauri-apps/api/core";
import type { Language } from "@/lib/i18n";

export type Stamp = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Percent of the stamp image size: 100 = original. */
  scale: number;
};

export type AppState = {
  stamps: Stamp[];
  explorerMenu: boolean;
  recycleOriginals: boolean;
  explorerSupported: boolean;
  dataDir: string;
  language: Language;
};

export const api = {
  getState: () => invoke<AppState>("get_state"),
  addStamp: (name: string, path: string, x: number, y: number) =>
    invoke<AppState>("add_stamp", { name, path, x, y }),
  updateStamp: (id: string, name: string, x: number, y: number, scale: number) =>
    invoke<AppState>("update_stamp", { id, name, x, y, scale }),
  deleteStamp: (id: string) => invoke<AppState>("delete_stamp", { id }),
  moveStamp: (id: string, delta: number) => invoke<AppState>("move_stamp", { id, delta }),
  setRecycleOriginals: (enabled: boolean) => invoke<AppState>("set_recycle_originals", { enabled }),
  setExplorerMenu: (enabled: boolean) => invoke<AppState>("set_explorer_menu", { enabled }),
  setLanguage: (language: Language) => invoke<AppState>("set_language", { language }),
  applyStamp: (id: string, photo: string) => invoke<string>("apply_stamp", { id, photo }),
  readImage: (path: string) => invoke<string>("read_image", { path }),
  stampImage: (id: string) => invoke<string>("stamp_image", { id }),
};

export function errorMessage(e: unknown): string {
  return typeof e === "string" ? e : e instanceof Error ? e.message : String(e);
}
