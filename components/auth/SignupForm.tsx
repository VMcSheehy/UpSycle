"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { requiredTerms, signupPathQuery, type SignupPathId } from "@/lib/terms";

const PATH_COPY: Record<SignupPathId, { eyebrow: string; title: string; subtitle: string }> = {
  ARTIST: {
    eyebrow: "Independent Artist",
    title: "Create your artist account",
    subtitle: "No home address. After you confirm your email, you will apply with your studio and your work.",
  },
  GALLERY: {
    eyebrow: "Gallery",
    title: "Create your gallery account",
    subtitle: "After you confirm your email, you will tell us about the gallery and the artists you represent.",
  },
  DESIGNER: {
    eyebrow: "Interior Designer",
    title: "Create your trade account",
    subtitle: "After you confirm your email, you will verify your firm for UpSycle Trade.",
  },
  COLLECTOR: {
    eyebrow: "Collector",
    title: "Create your account",
    subtitle: "A shipping address can wait until checkout. You will only see buyer costs.",
  },
};

export default function SignupForm({ path }: { path: SignupPathId }) {
  const router = useRouter();
  const copy = PATH_COPY[path];
  const docs = requiredTerms(path);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the terms to continue.");
      return;
    }
    setLoading(true);
    try {
      const address =
        path === "COLLECTOR" && (line1 || city || state || postalCode)
          ? { line1, city, state, postalCode, country: "US" }
          : undefined;
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          firstName,
          lastName,
          path,
          acceptedTerms,
          marketingOptIn,
          address,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      router.push(`/signup/confirm?email=${encodeURIComponent(email)}&path=${signupPathQuery(path)}`);
    } catch {
      setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <div className="eyebrow">{copy.eyebrow}</div>
      <h1 className="auth-title">{copy.title}</h1>
      <p className="auth-subtitle">{copy.subtitle}</p>
      {error && <div className="form-error">{error}</div>}
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="firstName">First name</label>
            <input id="firstName" className="form-input" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="lastName">Last name</label>
            <input id="lastName" className="form-input" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="email">Email</label>
          <input id="email" className="form-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="password">Password</label>
          <input id="password" className="form-input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="confirmPassword">Confirm password</label>
          <input id="confirmPassword" className="form-input" type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        {path === "COLLECTOR" && (
          <>
            <p className="form-hint">Shipping address is optional. Leave it blank and we will ask at checkout.</p>
            <div className="form-group">
              <label className="form-label" htmlFor="line1">Address</label>
              <input id="line1" className="form-input" value={line1} onChange={(e) => setLine1(e.target.value)} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="city">City</label>
                <input id="city" className="form-input" value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="state">State</label>
                <input id="state" className="form-input" value={state} onChange={(e) => setState(e.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="postalCode">Postal code</label>
              <input id="postalCode" className="form-input" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
            </div>
            <p className="form-hint">
              I am an interior designer. <Link href="/signup?path=designer">Apply for a trade account</Link>
            </p>
          </>
        )}
        <label className="mt-2 flex items-start gap-3 text-[0.85rem] font-light leading-relaxed text-[var(--muted2)]">
          <input type="checkbox" className="mt-1 accent-[var(--rg-core)]" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} />
          <span>
            I have read and agree to the{" "}
            {docs.map((doc, index) => (
              <span key={doc.document}>
                {index > 0 ? (index === docs.length - 1 ? ", and the " : ", the ") : ""}
                <Link href={doc.href} className="text-[var(--rg-light)] underline">{doc.label}</Link>
              </span>
            ))}
            .
          </span>
        </label>
        <label className="mt-3 flex items-start gap-3 text-[0.85rem] font-light leading-relaxed text-[var(--muted2)]">
          <input type="checkbox" className="mt-1 accent-[var(--rg-core)]" checked={marketingOptIn} onChange={(e) => setMarketingOptIn(e.target.checked)} />
          <span>Email me occasional notes about new work. This is optional, and it is separate from account mail.</span>
        </label>
        <button type="submit" className="btn-primary" style={{ width: "100%", marginTop: "16px" }} disabled={loading || !acceptedTerms}>
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="auth-switch">
        <Link href="/join">Choose a different path</Link>
      </p>
    </div>
  );
}
