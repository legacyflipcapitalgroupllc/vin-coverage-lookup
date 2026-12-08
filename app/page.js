"use client";

import { useMemo, useRef, useState } from "react";
import { RECENT_SCANS, SAMPLE_VINS, VEHICLES } from "../lib/mock-data";

function statusOf(contract) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(contract.expirationDate + "T00:00:00");
  const days = Math.round((exp - today) / 86400000);
  if (days < 0) return "expired";
  if (days <= 90) return "expiring_soon";
  return "active";
}

function fmtDate(iso) {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function buildAlert(vehicle, contracts) {
  const live = contracts.filter((c) => c.status !== "expired");
  const tireWheel = live.find(
    (c) => c.product.startsWith("Tire & Wheel") && c.deductible === "$0"
  );
  if (tireWheel) {
    return `Alert: Customer has active Tire & Wheel coverage with $0 deductible (${tireWheel.administrator}, contract ${tireWheel.contractNumber}) — apply to current RO before quoting out-of-pocket.`;
  }
  const expiring = live.find((c) => c.status === "expiring_soon");
  if (expiring) {
    return `Alert: ${expiring.product} expires ${fmtDate(expiring.expirationDate)} (${expiring.administrator}, contract ${expiring.contractNumber}) — use it on this visit or offer renewal before it lapses.`;
  }
  const service = live.find((c) => c.product.includes("Service Contract"));
  if (service) {
    return `Alert: Active service contract on file (${service.administrator}, ${service.deductible} deductible, contract ${service.contractNumber}) — get pre-authorization before quoting customer-pay repairs.`;
  }
  if (live.length > 0) {
    const first = live[0];
    return `Alert: ${live.length} active contract${live.length === 1 ? "" : "s"} on file, starting with ${first.product} (${first.administrator}) — check coverage before quoting out-of-pocket.`;
  }
  return `Alert: No active coverage found on this VIN — all ${contracts.length} contracts on record have expired. Quote customer-pay, and flag for a coverage review / renewal offer before delivery.`;
}

const STATUS_STYLE = {
  active: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  expiring_soon: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  expired: "bg-zinc-500/15 text-zinc-400 ring-zinc-500/30",
};

const STATUS_LABEL = {
  active: "Active",
  expiring_soon: "Expiring soon",
  expired: "Expired",
};

export default function Home() {
  const [vin, setVin] = useState("");
  const [sampleIdx, setSampleIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { vehicle, contracts, ms } | { notFound, query }
  const timer = useRef(null);

  const totalRecovered = useMemo(
    () => RECENT_SCANS.reduce((sum, s) => sum + s.recoveredRevenue, 0),
    []
  );

  function runLookup(raw) {
    const query = raw.replace(/[\s-]/g, "").toUpperCase();
    if (!query) return;
    clearTimeout(timer.current);
    setLoading(true);
    const started = performance.now();
    timer.current = setTimeout(() => {
      const vehicle =
        VEHICLES.find((v) => v.vin === query) ||
        (query.length >= 6
          ? VEHICLES.find((v) => v.vin.endsWith(query))
          : null);
      const ms = Math.max(1, Math.round(performance.now() - started));
      if (!vehicle) {
        setResult({ notFound: true, query, ms });
      } else {
        const order = { active: 0, expiring_soon: 1, expired: 2 };
        const contracts = vehicle.contracts
          .map((c) => ({ ...c, status: statusOf(c) }))
          .sort((a, b) => order[a.status] - order[b.status]);
        setResult({ vehicle, contracts, ms });
      }
      setLoading(false);
    }, 180);
  }

  function loadSample() {
    const next = SAMPLE_VINS[sampleIdx % SAMPLE_VINS.length];
    setSampleIdx((i) => i + 1);
    setVin(next);
    runLookup(next);
  }

  const liveCount = result?.contracts
    ? result.contracts.filter((c) => c.status !== "expired").length
    : 0;
  const hasActive = liveCount > 0;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 sm:px-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 py-5">
        <div>
          <p className="text-xl font-bold tracking-tight text-zinc-50">
            VIN<span className="text-cyan-400">Clearance</span>
          </p>
          <p className="text-xs font-medium tracking-wide text-zinc-400">
            Service Lane Coverage Clearinghouse
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          Live DMS Sync: Active
        </span>
      </header>

      {/* Hero search */}
      <section className="py-10 text-center sm:py-14">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">
          One VIN. Every coverage product. One answer.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-400 sm:text-base">
          Scan or type the VIN at write-up and see every warranty and
          protection contract on the car — administrator, deductible, and
          claims route — before you quote a dollar out of pocket.
        </p>

        <form
          className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            runLookup(vin);
          }}
        >
          <input
            value={vin}
            onChange={(e) => setVin(e.target.value.toUpperCase())}
            placeholder="Enter 17-character VIN"
            maxLength={17}
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3.5 font-mono text-base tracking-widest text-zinc-50 placeholder:tracking-normal placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
          />
          <button
            type="submit"
            className="rounded-xl bg-cyan-500 px-6 py-3.5 text-sm font-bold text-zinc-950 transition hover:bg-cyan-400"
          >
            Instant Lookup
          </button>
          <button
            type="button"
            onClick={loadSample}
            className="rounded-xl border border-zinc-700 bg-zinc-900 px-6 py-3.5 text-sm font-semibold text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800"
          >
            Load Sample VIN
          </button>
        </form>
        <p className="mt-3 text-xs text-zinc-500">
          Sample button cycles 3 test VINs — active, mixed, and expired
          coverage.
        </p>
      </section>

      {/* Result */}
      <section aria-live="polite">
        {loading && (
          <div className="animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
            <div className="h-6 w-2/3 rounded bg-zinc-800" />
            <div className="mt-4 h-10 w-1/2 rounded bg-zinc-800" />
            <div className="mt-6 space-y-3">
              <div className="h-16 rounded-xl bg-zinc-800/70" />
              <div className="h-16 rounded-xl bg-zinc-800/70" />
              <div className="h-16 rounded-xl bg-zinc-800/70" />
            </div>
          </div>
        )}

        {!loading && result?.notFound && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 text-center">
            <p className="text-lg font-bold text-amber-300">
              No coverage record found
            </p>
            <p className="mt-2 font-mono text-sm tracking-widest text-zinc-300">
              {result.query}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
              This VIN has no contracts in the clearinghouse yet. Capture the
              F&amp;I paperwork at sale and the record builds itself — or try
              Load Sample VIN to see a live result.
            </p>
          </div>
        )}

        {!loading && result?.vehicle && (
          <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 p-6">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-zinc-50">
                  {result.vehicle.year} {result.vehicle.make}{" "}
                  {result.vehicle.model}
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  {result.vehicle.trim} · {result.vehicle.color} ·{" "}
                  {result.vehicle.odometer.toLocaleString()} mi · Customer:{" "}
                  {result.vehicle.customerLastName}
                </p>
                <p className="mt-1 font-mono text-xs tracking-widest text-zinc-500">
                  VIN {result.vehicle.vin}
                </p>
              </div>
              <div className="text-right">
                <span
                  className={`inline-block rounded-xl px-4 py-2.5 text-sm font-extrabold tracking-wide ring-1 ${
                    hasActive
                      ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/40"
                      : "bg-amber-500/15 text-amber-300 ring-amber-500/40"
                  }`}
                >
                  {hasActive
                    ? "✓ ACTIVE COVERAGE FOUND"
                    : "⚠ EXPIRED / REVIEW NEEDED"}
                </span>
                <p className="mt-2 text-xs text-zinc-500">
                  {liveCount} of {result.contracts.length} contracts live ·
                  lookup {result.ms} ms
                </p>
              </div>
            </div>

            <div className="border-b border-zinc-800 bg-cyan-500/5 p-6">
              <p className="text-sm font-medium leading-relaxed text-cyan-200">
                {buildAlert(result.vehicle, result.contracts)}
              </p>
            </div>

            <ul className="divide-y divide-zinc-800">
              {result.contracts.map((c) => (
                <li
                  key={c.contractNumber}
                  className={`p-6 ${c.status === "expired" ? "opacity-55" : ""}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-zinc-50">{c.product}</p>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${STATUS_STYLE[c.status]}`}
                    >
                      {STATUS_LABEL[c.status]}
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-zinc-500">
                        Administrator
                      </dt>
                      <dd className="text-zinc-200">{c.administrator}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-zinc-500">
                        Contract #
                      </dt>
                      <dd className="font-mono text-zinc-200">
                        {c.contractNumber}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-zinc-500">
                        Expires
                      </dt>
                      <dd className="text-zinc-200">
                        {fmtDate(c.expirationDate)} · {c.expirationMileage}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-zinc-500">
                        Deductible
                      </dt>
                      <dd className="font-semibold text-zinc-50">
                        {c.deductible}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-zinc-500">
                        Claims phone
                      </dt>
                      <dd className="text-zinc-200">{c.claimsPhone}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-zinc-500">
                        Claims portal
                      </dt>
                      <dd className="text-zinc-200">{c.claimsPortal}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Recent scans */}
      <section className="py-10">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight text-zinc-50">
            Recent Service Lane Scans
          </h2>
          <p className="text-sm text-zinc-400">
            Est. recovered revenue:{" "}
            <span className="font-bold text-emerald-300">
              ${totalRecovered.toLocaleString()}
            </span>
          </p>
        </div>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-zinc-800">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-zinc-900 text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold">VIN</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Vehicle</th>
                <th className="px-4 py-3 font-semibold">Coverage Found</th>
                <th className="px-4 py-3 text-right font-semibold">
                  Est. Recovered
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800 bg-zinc-900/40">
              {RECENT_SCANS.map((s) => (
                <tr
                  key={s.vin + s.timestamp}
                  onClick={() => {
                    setVin(s.vin);
                    runLookup(s.vin);
                  }}
                  className="cursor-pointer transition hover:bg-zinc-800/60"
                  title="Run lookup for this VIN"
                >
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-400">
                    {s.timestamp}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tracking-wider text-cyan-300">
                    {s.vin}
                  </td>
                  <td className="px-4 py-3 text-zinc-200">
                    {s.customerLastName}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-200">
                    {s.vehicle}
                  </td>
                  <td className="px-4 py-3 text-zinc-400">
                    {s.coverageFound}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-semibold ${
                      s.recoveredRevenue > 0
                        ? "text-emerald-300"
                        : "text-zinc-500"
                    }`}
                  >
                    ${s.recoveredRevenue.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-zinc-500">
          Click any scan to re-run its lookup.
        </p>
      </section>

      <footer className="mt-auto border-t border-zinc-800 py-6 text-center text-xs text-zinc-500">
        Demo build with sample data — vehicles, customers, contracts, and
        claims numbers are illustrative. Live administrator and DMS feeds
        connect at pilot.
      </footer>
    </div>
  );
}
