"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./adminApi";

const dateLabel = (value) => {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState(null);
  const [csrfToken, setCsrfToken] = useState("");
  const [quotes, setQuotes] = useState([]);
  const [quotePagination, setQuotePagination] = useState({ page: 1, pageSize: 20, totalRecords: 0, totalPages: 0 });
  const [quoteState, setQuoteState] = useState("loading");
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [pageState, setPageState] = useState("loading");
  const [quoteError, setQuoteError] = useState("");
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [serviceForm, setServiceForm] = useState({ title: "", description: "", category: "", features: "" });
  const [serviceBusy, setServiceBusy] = useState(false);
  const [serviceNotice, setServiceNotice] = useState(null);
  const [managedServices, setManagedServices] = useState([]);
  const [managedServicesState, setManagedServicesState] = useState("loading");
  const [managedServicesError, setManagedServicesError] = useState("");
  const [serviceActionId, setServiceActionId] = useState(null);

  const redirectToLogin = useCallback(() => router.replace("/admin/login"), [router]);

  const loadQuotes = useCallback(async (page, isCancelled = () => false) => {
    setQuoteState("loading");
    setQuoteError("");
    try {
      const quoteResult = await apiRequest(`/api/quotes?page=${page}&pageSize=20`);
      if (isCancelled()) return;
      setQuotes(Array.isArray(quoteResult.data?.quotes) ? quoteResult.data.quotes : []);
      setQuotePagination(quoteResult.data?.pagination || { page, pageSize: 20, totalRecords: 0, totalPages: 0 });
      setQuoteState("ready");
    } catch (error) {
      if (isCancelled()) return;
      if (error.status === 401) return redirectToLogin();
      setQuoteError(error.message || "Quotes could not be loaded.");
      setQuoteState("error");
    }
  }, [redirectToLogin]);

  const loadManagedServices = useCallback(async (isCancelled = () => false) => {
    setManagedServicesState("loading");
    setManagedServicesError("");
    try {
      const result = await apiRequest("/api/services/admin");
      if (isCancelled()) return;
      setManagedServices(Array.isArray(result.data) ? result.data : []);
      setManagedServicesState("ready");
    } catch (error) {
      if (isCancelled()) return;
      if (error.status === 401) return redirectToLogin();
      setManagedServicesError(error.message || "Services could not be loaded.");
      setManagedServicesState("error");
    }
  }, [redirectToLogin]);

  useEffect(() => {
    let cancelled = false;
    async function loadDashboard() {
      try {
        const sessionResult = await apiRequest("/api/auth/me");
        if (cancelled) return;
        setAdmin(sessionResult.data.admin);
        setCsrfToken(sessionResult.data.csrfToken);
        setPageState("ready");
        await Promise.all([loadQuotes(1, () => cancelled), loadManagedServices(() => cancelled)]);
      } catch (error) {
        if (cancelled) return;
        if (error.status === 401) return redirectToLogin();
        setPageState("error");
        setQuoteError(error.message || "Dashboard could not be loaded.");
      }
    }
    loadDashboard();
    return () => { cancelled = true; };
  }, [loadManagedServices, loadQuotes, redirectToLogin]);

  async function updateServiceArchiveState(service, shouldArchive) {
    if (shouldArchive) {
      const prompt = service.isArchived === true
        ? `Start the 7-day cleanup period for “${service.title}”? It will be permanently deleted after that period unless restored.`
        : `Archive “${service.title}”? It will no longer appear on the public website.`;
      if (!window.confirm(prompt)) return;
    }
    setServiceActionId(service._id);
    setManagedServicesError("");
    try {
      await apiRequest(`/api/services/${service._id}/${shouldArchive ? "archive" : "restore"}`, {
        method: "PATCH",
        headers: { "x-csrf-token": csrfToken },
      });
      await loadManagedServices();
    } catch (error) {
      if (error.status === 401) return redirectToLogin();
      setManagedServicesError(error.status === 403
        ? "Your session could not verify this request. Refresh the page and try again."
        : error.message || "The service could not be updated.");
    } finally {
      setServiceActionId(null);
    }
  }

  async function handleLogout() {
    setLogoutError("");
    setLogoutBusy(true);
    try {
      await apiRequest("/api/auth/logout", {
        method: "POST",
        headers: { "x-csrf-token": csrfToken },
        body: "{}",
      });
      redirectToLogin();
    } catch (error) {
      if (error.status === 401) return redirectToLogin();
      setLogoutError(error.message || "Logout could not be completed.");
      setLogoutBusy(false);
    }
  }

  async function handleServiceSubmit(event) {
    event.preventDefault();
    setServiceNotice(null);
    setServiceBusy(true);
    const payload = {
      title: serviceForm.title.trim(),
      description: serviceForm.description.trim(),
      category: serviceForm.category.trim(),
      features: serviceForm.features.split("\n").map((feature) => feature.trim()).filter(Boolean),
    };
    try {
      await apiRequest("/api/services", {
        method: "POST",
        headers: { "x-csrf-token": csrfToken },
        body: JSON.stringify(payload),
      });
      setServiceNotice({ type: "success", text: "Service created successfully." });
      setServiceForm({ title: "", description: "", category: "", features: "" });
      await loadManagedServices();
    } catch (error) {
      if (error.status === 401) return redirectToLogin();
      setServiceNotice({ type: "error", text: error.status === 403
        ? "Your session could not verify this request. Refresh the page and try again."
        : error.message || "Service could not be created." });
    } finally {
      setServiceBusy(false);
    }
  }

  if (pageState === "loading") {
    return <main className="flex min-h-screen items-center justify-center bg-[#07111f] px-6 text-slate-300"><p role="status">Checking administrator session…</p></main>;
  }
  if (pageState === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#07111f] px-6 text-slate-100">
        <section className="max-w-lg rounded-2xl border border-white/10 bg-[#0c2031] p-7">
          <h1 className="text-2xl font-bold">Dashboard unavailable</h1>
          <p role="alert" className="mt-3 text-slate-300">{quoteError}</p>
          <button onClick={() => window.location.reload()} className="mt-5 rounded-lg bg-emerald-400 px-4 py-2 font-semibold text-[#06231c]">Try again</button>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#07111f] text-slate-100">
      <header className="border-b border-white/10 bg-[#0a1725]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div>
            <Link href="/" className="text-sm font-bold tracking-wide text-emerald-300">ROOFCORE / ADMIN</Link>
            <h1 className="mt-1 text-2xl font-bold text-white">Dashboard</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-300 sm:block">{admin?.email}</span>
            <button onClick={handleLogout} disabled={logoutBusy} className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold transition hover:border-emerald-300 hover:text-emerald-200 disabled:opacity-60">
              {logoutBusy ? "Signing out…" : "Log out"}
            </button>
          </div>
        </div>
        {logoutError && <p role="alert" className="mx-auto max-w-7xl px-5 pb-4 text-sm text-rose-200 sm:px-8">{logoutError}</p>}
      </header>

      <div className="mx-auto max-w-7xl space-y-8 px-5 py-8 sm:px-8 sm:py-10">
        <section className="rounded-2xl border border-white/10 bg-[#0c2031] p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Signed in as administrator</p>
          <h2 className="mt-2 text-xl font-semibold text-white">{admin?.email}</h2>
          <p className="mt-1 text-sm text-slate-400">Role: {admin?.role}</p>
        </section>

        <section aria-labelledby="quotes-heading">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Customer requests</p>
              <h2 id="quotes-heading" className="mt-2 text-2xl font-bold text-white">Quote inquiries</h2>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-slate-300">{quotePagination.totalRecords} total</span>
          </div>
          {quoteState === "loading" && <p role="status" className="rounded-2xl border border-white/10 bg-[#0c2031] p-6 text-slate-300">Loading quote requests…</p>}
          {quoteState === "error" && <p role="alert" className="mb-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{quoteError}</p>}
          {quoteState === "error" && <button onClick={() => loadQuotes(quotePagination.page)} className="mb-4 rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold hover:border-emerald-300">Try loading quotes again</button>}
          {quoteState === "ready" && quotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center text-slate-400">No quote requests yet.</div>
          ) : quoteState === "ready" && quotes.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0c2031]">
              <div className="hidden grid-cols-[1.1fr_1.3fr_1fr_1.2fr_1.3fr] gap-4 border-b border-white/10 px-5 py-3 text-xs font-bold uppercase tracking-wide text-slate-400 md:grid">
                <span>Customer</span><span>Email</span><span>Phone</span><span>Service</span><span>Submitted</span>
              </div>
              <ul className="divide-y divide-white/10">
                {quotes.map((quote) => (
                  <li key={quote._id}>
                    <button onClick={() => setSelectedQuote(quote)} className="grid w-full gap-2 px-5 py-4 text-left transition hover:bg-white/[0.04] md:grid-cols-[1.1fr_1.3fr_1fr_1.2fr_1.3fr] md:items-center md:gap-4">
                      <span className="font-semibold text-white">{quote.name}</span>
                      <span className="break-all text-sm text-slate-300">{quote.email}</span>
                      <span className="text-sm text-slate-300">{quote.phone || "Not provided"}</span>
                      <span className="text-sm text-emerald-200">{quote.service}</span>
                      <span className="text-sm text-slate-400">{dateLabel(quote.createdAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {quoteState === "ready" && quotePagination.totalPages > 1 && (
            <nav aria-label="Quote pages" className="mt-4 flex items-center justify-between gap-4">
              <button disabled={quotePagination.page <= 1} onClick={() => loadQuotes(quotePagination.page - 1)} className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
              <span className="text-sm text-slate-400">Page {quotePagination.page} of {quotePagination.totalPages}</span>
              <button disabled={quotePagination.page >= quotePagination.totalPages} onClick={() => loadQuotes(quotePagination.page + 1)} className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40">Next</button>
            </nav>
          )}
        </section>

        <section aria-labelledby="service-heading" className="rounded-2xl border border-white/10 bg-[#0c2031] p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Catalog</p>
          <h2 id="service-heading" className="mt-2 text-2xl font-bold text-white">Add a service</h2>
          <p className="mt-2 text-sm text-slate-400">Create a service listing for the public services page.</p>
          <form onSubmit={handleServiceSubmit} className="mt-6 grid gap-5 md:grid-cols-2">
            <label className="block text-sm font-medium text-slate-200">Title
              <input required maxLength={120} value={serviceForm.title} onChange={(event) => setServiceForm({ ...serviceForm, title: event.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-[#071827] px-4 py-3 outline-none focus:border-emerald-300" />
            </label>
            <label className="block text-sm font-medium text-slate-200">Category
              <input required maxLength={80} value={serviceForm.category} onChange={(event) => setServiceForm({ ...serviceForm, category: event.target.value })} className="mt-2 w-full rounded-xl border border-white/10 bg-[#071827] px-4 py-3 outline-none focus:border-emerald-300" />
            </label>
            <label className="block text-sm font-medium text-slate-200 md:col-span-2">Description
              <textarea required maxLength={3000} rows={4} value={serviceForm.description} onChange={(event) => setServiceForm({ ...serviceForm, description: event.target.value })} className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-[#071827] px-4 py-3 outline-none focus:border-emerald-300" />
            </label>
            <label className="block text-sm font-medium text-slate-200 md:col-span-2">Features <span className="font-normal text-slate-500">(one per line, optional)</span>
              <textarea rows={3} value={serviceForm.features} onChange={(event) => setServiceForm({ ...serviceForm, features: event.target.value })} className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-[#071827] px-4 py-3 outline-none focus:border-emerald-300" />
            </label>
            {serviceNotice && <p role={serviceNotice.type === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm md:col-span-2 ${serviceNotice.type === "success" ? "bg-emerald-400/10 text-emerald-200" : "bg-rose-400/10 text-rose-200"}`}>{serviceNotice.text}</p>}
            <div className="md:col-span-2">
              <button disabled={serviceBusy || !csrfToken} className="rounded-xl bg-emerald-400 px-5 py-3 font-bold text-[#06231c] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60">
                {serviceBusy ? "Creating…" : "Create service"}
              </button>
            </div>
          </form>
        </section>

        <section aria-labelledby="manage-services-heading" className="rounded-2xl border border-white/10 bg-[#0c2031] p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Catalog</p>
          <h2 id="manage-services-heading" className="mt-2 text-2xl font-bold text-white">Manage services</h2>
          <p className="mt-2 text-sm text-slate-400">Archive services to hide them from the public website, or restore them later.</p>
          {managedServicesError && <p role="alert" className="mt-5 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{managedServicesError}</p>}
          {managedServicesState === "loading" && <p role="status" className="mt-5 text-sm text-slate-300">Loading services…</p>}
          {managedServicesState === "error" && <button onClick={() => loadManagedServices()} className="mt-4 rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold hover:border-emerald-300">Try loading services again</button>}
          {managedServicesState === "ready" && managedServices.length === 0 && <p className="mt-5 rounded-xl border border-dashed border-white/15 p-5 text-sm text-slate-400">No services have been created yet.</p>}
          {managedServicesState === "ready" && managedServices.length > 0 && (
            <ul className="mt-5 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10">
              {managedServices.map((service) => {
                const archived = service.isArchived === true;
                const hasArchiveDate = Boolean(service.archivedAt && !Number.isNaN(new Date(service.archivedAt).getTime()));
                return (
                  <li key={service._id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-semibold text-white">{service.title}</h3>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${archived ? "bg-amber-300/10 text-amber-200" : "bg-emerald-300/10 text-emerald-200"}`}>
                          {archived ? "Archived" : "Active"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-400">{service.category}</p>
                      {archived && (hasArchiveDate ? (
                        <p className="mt-2 text-sm text-amber-100/80">
                          Archived on {dateLabel(service.archivedAt)}. It becomes eligible for permanent deletion after 7 days; cleanup runs every 24 hours. Restore it before cleanup to keep it.
                        </p>
                      ) : (
                        <p className="mt-2 text-sm text-amber-100/80">
                          No archive date is recorded. Start the 7-day cleanup period by archiving again.
                        </p>
                      ))}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {(!archived || !hasArchiveDate) && (
                        <button
                          type="button"
                          disabled={Boolean(serviceActionId) || !csrfToken}
                          onClick={() => updateServiceArchiveState(service, true)}
                          className="rounded-lg border border-amber-300/30 px-4 py-2 text-sm font-semibold text-amber-200 transition hover:bg-amber-300/10 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {serviceActionId === service._id ? "Updating…" : archived ? "Start 7-day period" : "Archive"}
                        </button>
                      )}
                      {archived && (
                        <button
                          type="button"
                          disabled={Boolean(serviceActionId) || !csrfToken}
                          onClick={() => updateServiceArchiveState(service, false)}
                          className="rounded-lg border border-emerald-300/30 px-4 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-300/10 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {serviceActionId === service._id ? "Updating…" : "Restore"}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {selectedQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedQuote(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="quote-detail-heading" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#0c2031] p-6 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">Quote details</p><h2 id="quote-detail-heading" className="mt-2 text-2xl font-bold text-white">{selectedQuote.name}</h2></div>
              <button onClick={() => setSelectedQuote(null)} aria-label="Close quote details" className="rounded-lg border border-white/15 px-3 py-2 text-slate-300 hover:text-white">Close</button>
            </div>
            <dl className="mt-6 grid gap-5 sm:grid-cols-2">
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Email</dt><dd className="mt-1 break-all text-slate-100">{selectedQuote.email}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Phone</dt><dd className="mt-1 text-slate-100">{selectedQuote.phone || "Not provided"}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Requested service</dt><dd className="mt-1 text-slate-100">{selectedQuote.service}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Submitted</dt><dd className="mt-1 text-slate-100">{dateLabel(selectedQuote.createdAt)}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Project details</dt><dd className="mt-2 whitespace-pre-wrap rounded-xl bg-[#071827] p-4 leading-7 text-slate-200">{selectedQuote.description || "No details provided."}</dd></div>
            </dl>
          </section>
        </div>
      )}
    </main>
  );
}
