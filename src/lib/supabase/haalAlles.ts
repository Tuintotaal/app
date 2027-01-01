import "server-only";

const PORTIE = 1000; // Supabase geeft maximaal 1000 rijen per keer

// Haalt alle rijen op, ook als het er meer dan 1000 zijn. Sorteer de vraag altijd op iets unieks (id).
export async function haalAlles<T>(
  vraag: (van: number, tot: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<{ rijen: T[]; fout: boolean }> {
  const rijen: T[] = [];
  for (let van = 0; ; van += PORTIE) {
    const { data, error } = await vraag(van, van + PORTIE - 1);
    if (error) return { rijen: [], fout: true }; // liever geen totaal dan een half totaal
    const deel = (data ?? []) as T[];
    rijen.push(...deel);
    if (deel.length < PORTIE) return { rijen, fout: false };
  }
}
