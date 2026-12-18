import { ShuffleIcon } from "lucide-react";
import { useId, useMemo, useState, type FormEvent } from "react";
import { countriesByName } from "../lib/countries";
import { suggestName } from "../lib/guest";

const NAME_MIN = 2;
const NAME_MAX = 20;

/** A name and a country, with a shuffle for anyone who'd rather not choose a name. */
export function GuestForm({
  name: startName,
  country: startCountry,
  submitLabel,
  onSubmit,
}: {
  name: string;
  country: string;
  submitLabel: string;
  onSubmit(name: string, country: string): Promise<void> | void;
}) {
  const id = useId();
  const countries = useMemo(countriesByName, []);
  const [name, setName] = useState(startName);
  const [country, setCountry] = useState(startCountry);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const clean = name.replace(/\s+/g, " ").trim();
  const valid = clean.length >= NAME_MIN && clean.length <= NAME_MAX;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(clean, country);
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "That didn't save.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 text-left">
      <label htmlFor={`${id}-name`} className="text-sm font-semibold">
        Name on the leaderboard
      </label>
      <div className="flex gap-2">
        <input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={NAME_MAX}
          autoComplete="nickname"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-xl border-2 border-foreground/80 bg-card px-3 py-2 font-semibold outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={() => setName(suggestName())}
          className="grid size-11 shrink-0 place-items-center rounded-xl border-2 border-foreground/80 bg-card hover:bg-muted"
          aria-label="Pick another name"
          title="Pick another name"
        >
          <ShuffleIcon className="size-4" />
        </button>
      </div>
      <label htmlFor={`${id}-country`} className="text-sm font-semibold">
        Country
      </label>
      <select
        id={`${id}-country`}
        value={country}
        onChange={(e) => setCountry(e.target.value)}
        className="rounded-xl border-2 border-foreground/80 bg-card px-3 py-2 font-semibold outline-none focus:border-primary"
      >
        {countries.map((c) => (
          <option key={c.code} value={c.code}>
            {c.name}
          </option>
        ))}
      </select>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!valid || busy}
        className="mt-1 rounded-full bg-primary px-5 py-3 font-display text-lg font-bold text-primary-foreground disabled:opacity-50"
      >
        {submitLabel}
      </button>
    </form>
  );
}
