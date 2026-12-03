import { useState, type FormEvent } from "react";

interface HotelRate {
  hotelId: string;
  name: string;
  price: number;
  supplier: "Supplier A" | "Supplier B";
}

interface SearchForm {
  city: string;
  checkIn: string;
  checkOut: string;
}

const today = new Date().toISOString().slice(0, 10);

function App() {
  const [form, setForm] = useState<SearchForm>({
    city: "",
    checkIn: today,
    checkOut: "",
  });
  const [result, setResult] = useState<HotelRate | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch("/api/search-hotels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "We couldn't complete your search. Please try again.";
        throw new Error(message);
      }
      setResult(data as HotelRate);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn't complete your search. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Staywise home">
          <span className="brand-mark">s</span>
          staywise
        </a>
        <span className="topbar-note">Your next stay, for less.</span>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><span /> SMARTER HOTEL SEARCH</span>
          <h1>Good stays.<br /><em>Better rates.</em></h1>
          <p>Compare trusted hotel partners in one search and find a rate worth travelling for.</p>
          <div className="trust-row">
            <span><b>01</b> One simple search</span>
            <span><b>02</b> Two trusted partners</span>
            <span><b>03</b> Your best available rate</span>
          </div>
        </div>

        <form className="search-card" onSubmit={submitSearch}>
          <div className="card-heading">
            <div>
              <span className="card-kicker">PLAN YOUR STAY</span>
              <h2>Where to next?</h2>
            </div>
            <span className="card-icon" aria-hidden="true">⌖</span>
          </div>

          <label className="field">
            <span>DESTINATION</span>
            <span className="input-wrap">
              <span className="field-icon" aria-hidden="true">⌕</span>
              <input
                autoComplete="address-level2"
                placeholder="City or destination"
                required
                value={form.city}
                onChange={(event) => setForm({ ...form, city: event.target.value })}
              />
            </span>
          </label>

          <div className="date-fields">
            <label className="field">
              <span>CHECK IN</span>
              <input
                type="date"
                min={today}
                required
                value={form.checkIn}
                onChange={(event) => setForm({ ...form, checkIn: event.target.value })}
              />
            </label>
            <label className="field">
              <span>CHECK OUT</span>
              <input
                type="date"
                min={form.checkIn || today}
                required
                value={form.checkOut}
                onChange={(event) => setForm({ ...form, checkOut: event.target.value })}
              />
            </label>
          </div>

          <button type="submit" disabled={loading}>
            {loading ? (
              <><span className="spinner" /> Comparing rates…</>
            ) : (
              <>Find my best rate <span aria-hidden="true">→</span></>
            )}
          </button>
          <p className="secure-note"><span aria-hidden="true">✦</span> We compare rates from two trusted suppliers</p>
        </form>
      </section>

      {error && (
        <section className="result-card error-card" role="alert">
          <span className="result-symbol">!</span>
          <div><h2>Search couldn’t be completed</h2><p>{error}</p></div>
        </section>
      )}

      {result && (
        <section className="result-card" aria-live="polite">
          <span className="result-symbol">✓</span>
          <div className="result-copy">
            <span className="card-kicker">YOUR BEST AVAILABLE RATE</span>
            <h2>{result.name}</h2>
            <p>Best offer found with {result.supplier}</p>
          </div>
          <div className="result-price">
            <span>FROM</span>
            <strong>${result.price.toFixed(2)}</strong>
            <small>per night</small>
          </div>
        </section>
      )}

      <footer>Rates are checked live with our hotel partners. Your perfect stay starts here.</footer>
    </main>
  );
}

export default App;
