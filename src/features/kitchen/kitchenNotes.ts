/**
 * Customer note classification for the Kitchen Display.
 * Classification only reads the customer's own words: an allergy is reported only when the
 * note itself says so. The original note text is always shown verbatim alongside the label.
 */
export type NoteKind = "allergy" | "customization" | "urgent" | "general";

export const NOTE_LABEL: Record<NoteKind, string> = {
  allergy: "Allergy warning",
  customization: "Food customization",
  urgent: "Urgent kitchen note",
  general: "General request",
};

const ALLERGY =
  /\b(allerg\w*|peanut\w*|cashew|almond\w*|walnut\w*|hazelnut\w*|pista\w*|gluten|shellfish|prawn\w* allergy)\b/i;
const URGENT = /\b(urgent\w*|asap|immediately|rush|hurry)\b/i;
const CUSTOMIZATION =
  /\b(less|extra|more|no\s|without|only|well\s+done|medium|rare|spicy|spice|sweet|salt\w*|sugar|cheese|butter|cream|oil|garlic|onion|paneer|chicken|egg\w*|milk|curd|yogurt|hot|cold|warm|half|full|quarter|quarter|less\s+spicy|no\s+spice)\b/i;

export function classifyNote(note: string): NoteKind {
  const text = note.trim();
  if (!text) return "general";
  if (ALLERGY.test(text)) return "allergy";
  if (URGENT.test(text)) return "urgent";
  if (CUSTOMIZATION.test(text)) return "customization";
  return "general";
}

export interface NoteStyle {
  chip: string;
  box: string;
}

export const NOTE_STYLE: Record<NoteKind, NoteStyle> = {
  allergy: {
    chip: "bg-[#FCE8E8] text-[#B42318]",
    box: "border-[#B42318]/30 bg-[#FCE8E8] text-[#B42318]",
  },
  customization: {
    chip: "bg-[#F3ECFC] text-[#7042A0]",
    box: "border-[#7042A0]/25 bg-[#F3ECFC] text-[#7042A0]",
  },
  urgent: {
    chip: "bg-[#FFF0D9] text-[#C66A00]",
    box: "border-[#C66A00]/30 bg-[#FFF0D9] text-[#7A4A00]",
  },
  general: {
    chip: "bg-[#E5F1FF] text-[#2563EB]",
    box: "border-[#2563EB]/20 bg-[#E5F1FF] text-[#1D4ED8]",
  },
};

/** "12 min", "1h 05m" — from real backend timestamps only. */
export function durationLabel(fromIso: string, toIso: string): string {
  const ms = new Date(toIso).getTime() - new Date(fromIso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "—";
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${String(m).padStart(2, "0")}m` : `${h}h`;
}

/** Local calendar day (yyyy-mm-dd) of an ISO timestamp, for the kitchen date filter. */
export function localDayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
