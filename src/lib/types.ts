export type StoreStatus = "not_client" | "active" | "in_progress" | "rejected";

export interface Store {
  id: string;
  region: string;
  prefecture: string | null;
  city: string;
  name: string;
  category: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  google_rating: number | null;
  google_review_count: number | null;
  lat: number | null;
  lng: number | null;
  status: StoreStatus;
  notes: string;
  next_contact_date: string | null;
  updated_at: string | null;

  // Added by migration 005. Optional because a database that hasn't run it
  // yet simply won't return these keys — see `supportsCommercialFields`.
  email?: string | null;
  vat_number?: string | null;
  tax_office?: string | null;
  contacts?: StoreContact[] | null;
  terms?: CommercialTerms | null;
  prices?: PriceItem[] | null;
}

export interface StoreContact {
  id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
  /** The main person to ask for — shown on the overview and used for "Κλήση". */
  primary: boolean;
}

export interface CommercialTerms {
  /** General discount on the price list, in percent. */
  discount_pct?: number | null;
  price_list?: string;
  payment_terms?: string;
  credit_limit?: number | null;
  min_order?: number | null;
  notes?: string;
}

export interface PriceItem {
  id: string;
  product: string;
  price: number | null;
  unit: string;
  discount_pct: number | null;
  note: string;
  /** When this price was last set — prices go stale, so it's shown. */
  updated_at: string;
}

/** True once the database has the columns from migration 005. */
export function supportsCommercialFields(store: Store): boolean {
  return "contacts" in store;
}

export interface StoreNote {
  id: string;
  store_id: string;
  note: string;
  created_at: string;
}

export const STATUS_LABELS: Record<StoreStatus, string> = {
  not_client: "Μη πελάτης",
  active: "Ενεργός πελάτης",
  in_progress: "Σε επικοινωνία",
  rejected: "Απορρίφθηκε",
};

export const STATUS_OPTIONS: { value: StoreStatus; label: string }[] = [
  { value: "not_client", label: STATUS_LABELS.not_client },
  { value: "active", label: STATUS_LABELS.active },
  { value: "in_progress", label: STATUS_LABELS.in_progress },
  { value: "rejected", label: STATUS_LABELS.rejected },
];

// Visual language per status. Cards and list rows use a neutral white
// surface with a colored accent (dot / left border / pill) so a long list
// stays readable; the solid fills (`bg`/`text`/`border`) are kept for the
// status picker buttons where a strong swatch is the point.
export const STATUS_STYLES: Record<
  StoreStatus,
  {
    bg: string;
    text: string;
    border: string;
    pin: string;
    dot: string;
    accent: string;
    pill: string;
  }
> = {
  not_client: {
    bg: "bg-white",
    text: "text-neutral-900",
    border: "border-neutral-300",
    pin: "#9ca3af",
    dot: "bg-neutral-400 ring-1 ring-neutral-500",
    accent: "border-l-neutral-300",
    pill: "bg-neutral-100 text-neutral-700",
  },
  active: {
    bg: "bg-red-500",
    text: "text-white",
    border: "border-red-600",
    pin: "#ef4444",
    dot: "bg-red-500",
    accent: "border-l-red-500",
    pill: "bg-red-50 text-red-700",
  },
  in_progress: {
    bg: "bg-yellow-300",
    text: "text-neutral-900",
    border: "border-yellow-400",
    pin: "#eab308",
    dot: "bg-yellow-400",
    accent: "border-l-yellow-400",
    pill: "bg-yellow-50 text-yellow-800",
  },
  rejected: {
    bg: "bg-neutral-900",
    text: "text-white",
    border: "border-black",
    pin: "#171717",
    dot: "bg-neutral-900",
    accent: "border-l-neutral-900",
    pill: "bg-neutral-900 text-white",
  },
};
