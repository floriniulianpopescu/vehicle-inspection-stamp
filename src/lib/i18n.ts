export type Language = "en" | "ro";

export const LANGUAGES: { code: Language; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "ro", label: "RO" },
];

const en = {
  appTitle: "Vehicle Inspection Stamp",
  language: "Language",

  explorerOn: "Explorer menu on",
  explorerOff: "Explorer menu off",
  explorerAdd: "Add to Explorer",
  explorerRemove: "Remove from Explorer",
  explorerWindowsOnly: "Explorer menu is available on Windows only",

  stamps: "Stamps",
  addStamp: "Add stamp",
  noStamps: "No stamps yet. Add a transparent PNG to get started.",
  moveUp: "Move up in the menu",
  moveDown: "Move down in the menu",
  storedIn: (dir: string) => `Stored in ${dir}`,

  introBefore: "Add stamps and set where they go. Then right-click any PNG or JPG photo in Windows Explorer and pick",
  introMenu: "Apply stamp → Apply <name>",
  introAfter: (file: string) => `. A stamped copy such as ${file} is saved next to the original.`,
  introExample: "car (1).jpg",
  introAfterRecycle:
    ". The stamped photo keeps the original's name, and the original goes to the Recycle Bin.",

  recycleLabel: "Move originals to Recycle Bin",
  recycleHelp:
    "On: after stamping, the original photo goes to the Recycle Bin and the stamped photo takes its name. Off: the original is kept and the stamped copy is saved as name (1).",

  settingsTitle: "Stamp settings",
  settingsHelp: (w: number, h: number) =>
    `Position is the top-left corner of the stamp, in photo pixels. Stamp size on the photo: ${w} × ${h} px.`,
  sizeLabel: "Size (%)",
  resizeHandle: "Drag to make the stamp smaller or bigger",
  nameLabel: (name: string) => `Name (shown as "Apply ${name}")`,
  save: "Save",
  applyToPhoto: "Apply to a photo…",
  deleteStamp: "Delete stamp",
  deleteTitle: (name: string) => `Delete "${name}"?`,
  deleteHelp: "It will be removed from the Explorer menu. Photos already stamped are not affected.",
  cancel: "Cancel",
  delete: "Delete",

  previewTitle: "Position preview",
  previewHelp: "Drag the stamp or click on the photo to place it, drag its corner to resize, then save.",
  previewEmpty: "Pick a typical photo to see and set where the stamp lands.",
  changePhoto: "Change photo",
  chooseSample: "Choose sample photo",

  pngFilter: "PNG image",
  photoFilter: "Photos (PNG, JPG)",
  chooseStampDialog: "Choose a transparent stamp PNG",
  chooseSampleDialog: "Choose a sample photo",
  applyDialog: (name: string) => `Apply "${name}" to…`,

  added: (name: string) => `Stamp "${name}" added. Now set its position.`,
  saved: "Saved",
  created: (path: string) => `Created ${path}`,
};

export type Dictionary = typeof en;

const ro: Dictionary = {
  appTitle: "Ștampilă inspecție vehicul",
  language: "Limbă",

  explorerOn: "Meniu Explorer activ",
  explorerOff: "Meniu Explorer inactiv",
  explorerAdd: "Adaugă în Explorer",
  explorerRemove: "Elimină din Explorer",
  explorerWindowsOnly: "Meniul Explorer este disponibil doar pe Windows",

  stamps: "Ștampile",
  addStamp: "Adaugă ștampilă",
  noStamps: "Nicio ștampilă încă. Adăugați un PNG transparent pentru a începe.",
  moveUp: "Mută mai sus în meniu",
  moveDown: "Mută mai jos în meniu",
  storedIn: (dir) => `Salvate în ${dir}`,

  introBefore:
    "Adăugați ștampile și stabiliți unde se aplică. Apoi faceți clic dreapta pe orice fotografie PNG sau JPG în Windows Explorer și alegeți",
  introMenu: "Aplică ștampila → Aplică <nume>",
  introAfter: (file) => `. O copie cu ștampilă, de exemplu ${file}, se salvează lângă original.`,
  introExample: "masina (1).jpg",
  introAfterRecycle:
    ". Fotografia cu ștampilă păstrează numele originalului, iar originalul este mutat în Coșul de reciclare.",

  recycleLabel: "Mută originalele în Coșul de reciclare",
  recycleHelp:
    "Activat: după aplicarea ștampilei, fotografia originală ajunge în Coșul de reciclare, iar fotografia cu ștampilă îi preia numele. Dezactivat: originalul se păstrează, iar copia cu ștampilă se salvează ca nume (1).",

  settingsTitle: "Setări ștampilă",
  settingsHelp: (w, h) =>
    `Poziția este colțul din stânga sus al ștampilei, în pixeli ai fotografiei. Dimensiunea ștampilei pe fotografie: ${w} × ${h} px.`,
  sizeLabel: "Dimensiune (%)",
  resizeHandle: "Trageți pentru a micșora sau mări ștampila",
  nameLabel: (name) => `Nume (afișat ca „Aplică ${name}”)`,
  save: "Salvează",
  applyToPhoto: "Aplică pe o fotografie…",
  deleteStamp: "Șterge ștampila",
  deleteTitle: (name) => `Ștergeți „${name}”?`,
  deleteHelp: "Va fi eliminată din meniul Explorer. Fotografiile deja ștampilate nu sunt afectate.",
  cancel: "Anulează",
  delete: "Șterge",

  previewTitle: "Previzualizare poziție",
  previewHelp: "Trageți ștampila sau faceți clic pe fotografie pentru a o plasa, trageți de colț pentru a o redimensiona, apoi salvați.",
  previewEmpty: "Alegeți o fotografie tipică pentru a vedea și stabili unde se aplică ștampila.",
  changePhoto: "Schimbă fotografia",
  chooseSample: "Alege o fotografie de probă",

  pngFilter: "Imagine PNG",
  photoFilter: "Fotografii (PNG, JPG)",
  chooseStampDialog: "Alegeți un PNG transparent pentru ștampilă",
  chooseSampleDialog: "Alegeți o fotografie de probă",
  applyDialog: (name) => `Aplică „${name}” pe…`,

  added: (name) => `Ștampila „${name}” a fost adăugată. Acum stabiliți poziția.`,
  saved: "Salvat",
  created: (path) => `S-a creat ${path}`,
};

export const dictionaries: Record<Language, Dictionary> = { en, ro };

/** Best guess before the saved setting has loaded. */
export function guessLanguage(): Language {
  return navigator.language.toLowerCase().startsWith("ro") ? "ro" : "en";
}
