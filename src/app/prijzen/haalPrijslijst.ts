import "server-only";
import {
  GROEP_VELDEN,
  PRIJSITEM_VELDEN,
  sorteerGroepen,
  type Prijsgroep,
  type Prijsitem,
} from "@/lib/prijzen";
import { maakSupabaseServerClient } from "@/lib/supabase/server";

// Groepen op volgorde van soort, daarna op groepsnummer.
export async function haalGroepen(): Promise<Prijsgroep[]> {
  const supabase = await maakSupabaseServerClient();
  const { data } = await supabase.from("prijsgroepen").select(GROEP_VELDEN);
  return sorteerGroepen((data ?? []) as Prijsgroep[]);
}

export async function haalArtikelen(): Promise<{ artikelen: Prijsitem[]; fout: boolean }> {
  const supabase = await maakSupabaseServerClient();
  const { data, error } = await supabase.from("prijsitems").select(PRIJSITEM_VELDEN).order("code");
  return { artikelen: (data ?? []) as Prijsitem[], fout: Boolean(error) };
}
