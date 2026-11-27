-- Run this in the Supabase SQL editor to add contact people, commercial
-- terms (discount, payment terms, price list, credit limit) and special
-- per-product prices to each store. Safe to re-run.

alter table public.stores
  add column if not exists email      text,
  add column if not exists vat_number text,   -- ΑΦΜ
  add column if not exists tax_office text,   -- ΔΟΥ
  -- [{ id, name, role, phone, email, primary }]
  add column if not exists contacts   jsonb not null default '[]'::jsonb,
  -- { discount_pct, price_list, payment_terms, credit_limit, min_order, notes }
  add column if not exists terms      jsonb not null default '{}'::jsonb,
  -- [{ id, product, price, unit, discount_pct, note, updated_at }]
  add column if not exists prices     jsonb not null default '[]'::jsonb;

-- Make the API pick up the new columns immediately.
notify pgrst, 'reload schema';
