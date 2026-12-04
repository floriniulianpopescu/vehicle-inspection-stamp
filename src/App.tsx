import { useCallback, useEffect, useMemo, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  ImageIcon,
  ImagePlus,
  MousePointerClick,
  Plus,
  Save,
  Stamp as StampIcon,
  Trash2,
  Wand2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Toaster } from "@/components/ui/sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { StampPreview } from "@/components/stamp-preview";
import { api, errorMessage, type AppState, type Stamp } from "@/lib/api";
import { cn } from "@/lib/utils";
import { dictionaries, guessLanguage, LANGUAGES, type Language } from "@/lib/i18n";
import { getCurrentWindow } from "@tauri-apps/api/window";

const SAMPLE_KEY = "samplePhotoPath";

type Draft = { name: string; x: string; y: string; scale: string };

const MIN_SCALE = 1;
const MAX_SCALE = 1000;
// The slider covers the common range; the number box goes up to MAX_SCALE.
const SLIDER_MAX = 300;

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ name: "", x: "0", y: "0", scale: "100" });
  const [stampUrls, setStampUrls] = useState<Record<string, string>>({});
  const [samplePath, setSamplePath] = useState<string | null>(() => localStorage.getItem(SAMPLE_KEY));
  const [sampleUrl, setSampleUrl] = useState<string | null>(null);

  const lang: Language = state?.language ?? guessLanguage();
  const t = dictionaries[lang];
  const PNG_FILTER = [{ name: t.pngFilter, extensions: ["png"] }];
  const PHOTO_FILTER = [{ name: t.photoFilter, extensions: ["png", "jpg", "jpeg"] }];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.appTitle;
    getCurrentWindow().setTitle(t.appTitle).catch(() => {});
  }, [lang, t.appTitle]);

  const selected = useMemo(
    () => state?.stamps.find((s) => s.id === selectedId) ?? null,
    [state, selectedId],
  );

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await fn();
    } catch (e) {
      toast.error(errorMessage(e));
      return undefined;
    }
  }, []);

  const applyState = useCallback((s: AppState | undefined) => {
    if (s) setState(s);
  }, []);

  // Initial load (also refreshes the Explorer menu, e.g. after the app moved).
  useEffect(() => {
    run(api.getState).then((s) => {
      applyState(s);
      if (s?.stamps.length) setSelectedId(s.stamps[0].id);
    });
  }, [run, applyState]);

  // Load thumbnails for stamps we have not seen yet.
  useEffect(() => {
    state?.stamps.forEach((s) => {
      if (stampUrls[s.id]) return;
      api
        .stampImage(s.id)
        .then((url) => setStampUrls((m) => ({ ...m, [s.id]: url })))
        .catch(() => {});
    });
  }, [state, stampUrls]);

  // Reset the form when another stamp is selected.
  useEffect(() => {
    if (selected)
      setDraft({ name: selected.name, x: String(selected.x), y: String(selected.y), scale: String(selected.scale) });
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load the sample photo used for previewing positions.
  useEffect(() => {
    if (!samplePath) {
      setSampleUrl(null);
      return;
    }
    api
      .readImage(samplePath)
      .then(setSampleUrl)
      .catch(() => {
        setSampleUrl(null);
        setSamplePath(null);
        localStorage.removeItem(SAMPLE_KEY);
      });
  }, [samplePath]);

  const dirty =
    !!selected &&
    (draft.name.trim() !== selected.name ||
      Number(draft.x) !== selected.x ||
      Number(draft.y) !== selected.y ||
      Number(draft.scale) !== selected.scale);
  const scaleNum = Number(draft.scale);
  const validScale = draft.scale !== "" && scaleNum >= MIN_SCALE && scaleNum <= MAX_SCALE;
  const validDraft =
    Number.isInteger(Number(draft.x)) && Number.isInteger(Number(draft.y)) && draft.x !== "" && draft.y !== "" && validScale;
  const scaledW = selected ? Math.max(1, Math.round((selected.width * (validScale ? scaleNum : 100)) / 100)) : 0;
  const scaledH = selected ? Math.max(1, Math.round((selected.height * (validScale ? scaleNum : 100)) / 100)) : 0;

  async function addStamp() {
    const path = await open({ multiple: false, filters: PNG_FILTER, title: t.chooseStampDialog });
    if (typeof path !== "string") return;
    const s = await run(() => api.addStamp("", path, 0, 0));
    if (!s) return;
    applyState(s);
    const added = s.stamps[s.stamps.length - 1];
    setSelectedId(added.id);
    toast.success(t.added(added.name));
  }

  async function saveStamp() {
    if (!selected || !validDraft) return;
    const s = await run(() => api.updateStamp(selected.id, draft.name, Number(draft.x), Number(draft.y), scaleNum));
    if (s) {
      applyState(s);
      toast.success(t.saved);
    }
  }

  async function deleteStamp(stamp: Stamp) {
    const s = await run(() => api.deleteStamp(stamp.id));
    if (!s) return;
    applyState(s);
    if (selectedId === stamp.id) setSelectedId(s.stamps[0]?.id ?? null);
  }

  async function chooseSample() {
    const path = await open({ multiple: false, filters: PHOTO_FILTER, title: t.chooseSampleDialog });
    if (typeof path !== "string") return;
    localStorage.setItem(SAMPLE_KEY, path);
    setSamplePath(path);
  }

  async function applyToPhoto() {
    if (!selected) return;
    if (dirty) await saveStamp();
    const path = await open({ multiple: false, filters: PHOTO_FILTER, title: t.applyDialog(selected.name), defaultPath: samplePath ?? undefined });
    if (typeof path !== "string") return;
    const out = await run(() => api.applyStamp(selected.id, path));
    if (out) toast.success(t.created(out));
  }

  return (
    <div className="flex h-screen flex-col bg-muted/40 text-foreground">
      <Toaster position="bottom-right" richColors />

      <header className="flex items-center gap-3 border-b bg-background px-5 py-3">
        <StampIcon className="size-5 text-primary" />
        <h1 className="font-semibold">{t.appTitle}</h1>
        <div className="ml-auto flex items-center gap-2">
          <div role="group" aria-label={t.language} className="flex rounded-lg border p-0.5">
            {LANGUAGES.map((l) => (
              <Button
                key={l.code}
                size="xs"
                variant={lang === l.code ? "secondary" : "ghost"}
                aria-pressed={lang === l.code}
                onClick={async () => {
                  if (lang !== l.code) applyState(await run(() => api.setLanguage(l.code)));
                }}
              >
                {l.label}
              </Button>
            ))}
          </div>
          {state && (
            <label
              className="flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1 text-sm"
              title={t.recycleHelp}
            >
              <Switch
                size="sm"
                checked={state.recycleOriginals}
                onCheckedChange={async (on) => applyState(await run(() => api.setRecycleOriginals(on)))}
              />
              {t.recycleLabel}
            </label>
          )}
          {state?.explorerSupported ? (
            <>
              <Badge variant={state.explorerMenu ? "default" : "secondary"}>
                {state.explorerMenu ? t.explorerOn : t.explorerOff}
              </Badge>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => applyState(await run(() => api.setExplorerMenu(!state.explorerMenu)))}
              >
                {state.explorerMenu ? t.explorerRemove : t.explorerAdd}
              </Button>
            </>
          ) : (
            state && <Badge variant="secondary">{t.explorerWindowsOnly}</Badge>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Stamp list */}
        <aside className="flex w-72 shrink-0 flex-col border-r bg-background">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm font-medium">{t.stamps}</span>
            <Button size="sm" onClick={addStamp}>
              <Plus /> {t.addStamp}
            </Button>
          </div>
          <Separator />
          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {state?.stamps.length === 0 && (
              <p className="p-4 text-center text-sm text-muted-foreground">
                {t.noStamps}
              </p>
            )}
            {state?.stamps.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={cn(
                  "group flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-muted",
                  s.id === selectedId && "bg-muted ring-1 ring-border",
                )}
              >
                <div className="checkerboard flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md border">
                  {stampUrls[s.id] && <img src={stampUrls[s.id]} className="max-h-full max-w-full object-contain" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{s.name}</div>
                  <div className="text-xs text-muted-foreground">
                    x {s.x}, y {s.y} · {s.scale}%
                  </div>
                </div>
                <div className="flex flex-col opacity-0 group-hover:opacity-100">
                  <span
                    role="button"
                    title={t.moveUp}
                    className={cn("rounded p-0.5 hover:bg-background", i === 0 && "invisible")}
                    onClick={async (e) => {
                      e.stopPropagation();
                      applyState(await run(() => api.moveStamp(s.id, -1)));
                    }}
                  >
                    <ArrowUp className="size-3.5" />
                  </span>
                  <span
                    role="button"
                    title={t.moveDown}
                    className={cn("rounded p-0.5 hover:bg-background", i === state.stamps.length - 1 && "invisible")}
                    onClick={async (e) => {
                      e.stopPropagation();
                      applyState(await run(() => api.moveStamp(s.id, 1)));
                    }}
                  >
                    <ArrowDown className="size-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
          {state && (
            <p className="border-t p-3 text-[11px] leading-snug break-all text-muted-foreground">
              {t.storedIn(state.dataDir)}
            </p>
          )}
        </aside>

        {/* Editor */}
        <main className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          {!selected ? (
            <div className="m-auto max-w-sm text-center text-muted-foreground">
              <StampIcon className="mx-auto mb-3 size-10 opacity-40" />
              <p className="text-sm">
                {t.introBefore} <b>{t.introMenu}</b>
                {state?.recycleOriginals ? t.introAfterRecycle : t.introAfter(t.introExample)}
              </p>
            </div>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>{t.settingsTitle}</CardTitle>
                  <CardDescription>
                    {t.settingsHelp(scaledW, scaledH)}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    className="flex flex-wrap items-end gap-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveStamp();
                    }}
                  >
                    <div className="grid min-w-48 flex-1 gap-1.5">
                      <Label htmlFor="name">{t.nameLabel(draft.name || "…")}</Label>
                      <Input id="name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                    </div>
                    <div className="grid w-28 gap-1.5">
                      <Label htmlFor="x">X</Label>
                      <Input id="x" type="number" step={1} value={draft.x} onChange={(e) => setDraft({ ...draft, x: e.target.value })} />
                    </div>
                    <div className="grid w-28 gap-1.5">
                      <Label htmlFor="y">Y</Label>
                      <Input id="y" type="number" step={1} value={draft.y} onChange={(e) => setDraft({ ...draft, y: e.target.value })} />
                    </div>
                    <div className="grid w-64 gap-1.5">
                      <Label htmlFor="scale">{t.sizeLabel}</Label>
                      <div className="flex h-8 items-center gap-3">
                        <Slider
                          aria-label={t.sizeLabel}
                          min={MIN_SCALE}
                          max={SLIDER_MAX}
                          step={1}
                          value={[Math.min(SLIDER_MAX, validScale ? scaleNum : 100)]}
                          onValueChange={(v) => setDraft((d) => ({ ...d, scale: String(Array.isArray(v) ? v[0] : v) }))}
                        />
                        <Input
                          id="scale"
                          type="number"
                          min={MIN_SCALE}
                          max={MAX_SCALE}
                          step={1}
                          className="w-20 shrink-0"
                          aria-invalid={!validScale}
                          value={draft.scale}
                          onChange={(e) => setDraft({ ...draft, scale: e.target.value })}
                        />
                      </div>
                    </div>
                    <Button type="submit" disabled={!dirty || !validDraft}>
                      <Save /> {t.save}
                    </Button>
                    <Button type="button" variant="outline" onClick={applyToPhoto} disabled={!validDraft}>
                      <Wand2 /> {t.applyToPhoto}
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger render={<Button type="button" variant="ghost" size="icon" title={t.deleteStamp} />}>
                        <Trash2 className="text-destructive" />
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>{t.deleteTitle(selected.name)}</AlertDialogTitle>
                          <AlertDialogDescription>
                            {t.deleteHelp}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
                          <AlertDialogAction variant="destructive" onClick={() => deleteStamp(selected)}>
                            {t.delete}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </form>
                </CardContent>
              </Card>

              <Card className="min-h-0 flex-1">
                <CardHeader>
                  <CardTitle>{t.previewTitle}</CardTitle>
                  <CardDescription>
                    {sampleUrl ? (
                      <span className="inline-flex items-center gap-1">
                        <MousePointerClick className="size-3.5" /> {t.previewHelp}
                      </span>
                    ) : (
                      t.previewEmpty
                    )}
                  </CardDescription>
                  <CardAction>
                    <Button size="sm" variant="outline" onClick={chooseSample}>
                      <ImagePlus /> {sampleUrl ? t.changePhoto : t.chooseSample}
                    </Button>
                  </CardAction>
                </CardHeader>
                <CardContent className="flex min-h-0 flex-1 items-start justify-center">
                  {sampleUrl && stampUrls[selected.id] ? (
                    <StampPreview
                      photoUrl={sampleUrl}
                      stampUrl={stampUrls[selected.id]}
                      stampWidth={selected.width}
                      stampHeight={selected.height}
                      scale={validScale ? scaleNum : 100}
                      onScale={(scale) => setDraft((d) => ({ ...d, scale: String(scale) }))}
                      resizeLabel={t.resizeHandle}
                      x={Number(draft.x) || 0}
                      y={Number(draft.y) || 0}
                      onMove={(x, y) => setDraft((d) => ({ ...d, x: String(x), y: String(y) }))}
                    />
                  ) : (
                    <button
                      onClick={chooseSample}
                      className="flex h-56 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed text-sm text-muted-foreground hover:bg-muted"
                    >
                      <ImageIcon className="size-8 opacity-50" />
                      {t.chooseSample}
                    </button>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
