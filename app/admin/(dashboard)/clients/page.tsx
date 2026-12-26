"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  Phone,
  Search,
  Users,
} from "lucide-react";
import { formatPrice } from "@/src/config/store";
import type { AdminClientSummary } from "@/app/api/admin/clients/route";

interface ClientsSummary {
  totalClients: number;
  repeatBuyers: number;
  totalSpent: number;
}

function formatDateTime(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: iso, time: "" };
  return {
    date: d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    time: d.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }),
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export default function AdminClientsPage() {
  const [clients, setClients] = useState<AdminClientSummary[]>([]);
  const [summary, setSummary] = useState<ClientsSummary>({
    totalClients: 0,
    repeatBuyers: 0,
    totalSpent: 0,
  });
  const [q, setQ] = useState("");
  const [channel, setChannel] = useState("");
  const [loading, setLoading] = useState(true);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (channel) params.set("channel", channel);

      const res = await fetch(`/api/admin/clients?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setClients(data.clients ?? []);
        if (data.summary) setSummary(data.summary);
      }
    } finally {
      setLoading(false);
    }
  }, [q, channel]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadClients();
    }, 180);
    return () => window.clearTimeout(id);
  }, [loadClients]);

  const handleExportCsv = () => {
    if (clients.length === 0) return;
    const headers = [
      "Customer Name",
      "Phone Number",
      "Orders",
      "Items Bought",
      "Total Purchasing Amount (BDT)",
      "Channels",
      "Last Purchase Date",
    ];
    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...clients.map((c) => {
        const dt = formatDateTime(c.lastPurchaseAt);
        return [
          c.name,
          c.phone ?? "",
          String(c.orderCount),
          String(c.totalItems),
          String(c.totalSpent),
          c.channels.join(" / "),
          `${dt.date} ${dt.time}`.trim(),
        ]
          .map(escapeCsvCell)
          .join(",");
      }),
    ];
    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dreevv-clients-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-[#FFF1F2] px-3 py-0.5 font-mono text-[10px] font-bold tracking-[0.14em] text-[#E11D2E] uppercase">
            Customer Directory
          </span>
          <h2 className="mt-1 font-sans text-xl font-bold text-[#111111]">
            Clients &amp; Purchase History
          </h2>
        </div>

        <button
          type="button"
          disabled={clients.length === 0}
          onClick={handleExportCsv}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#ECEEF2] bg-white px-4 font-sans text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
          <p className="font-mono text-[10px] font-bold tracking-[0.12em] text-[#6B7280] uppercase">
            Total Clients
          </p>
          <p className="mt-1 font-sans text-2xl font-bold text-[#111111] tabular-nums">
            {summary.totalClients}
          </p>
        </div>
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
          <p className="font-mono text-[10px] font-bold tracking-[0.12em] text-[#6B7280] uppercase">
            Repeat Buyers
          </p>
          <p className="mt-1 font-sans text-2xl font-bold text-[#E11D2E] tabular-nums">
            {summary.repeatBuyers}
          </p>
        </div>
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
          <p className="font-mono text-[10px] font-bold tracking-[0.12em] text-[#6B7280] uppercase">
            Total Purchasing Amount
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#111111] tabular-nums">
            {formatPrice(summary.totalSpent)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#ECEEF2] bg-white p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search client name, phone number, or invoice..."
            className="h-10 w-full rounded-full border border-[#ECEEF2] bg-[#F6F7F9] pr-4 pl-9 font-sans text-xs text-[#111111] placeholder:text-[#6B7280] focus:border-[#111111] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={channel}
          onChange={(e) => setChannel(e.target.value)}
          className="h-10 rounded-full border border-[#ECEEF2] bg-[#F6F7F9] px-4 font-sans text-xs font-medium text-[#111111]"
        >
          <option value="">All Channels (POS + Online)</option>
          <option value="POS">POS Counter</option>
          <option value="ONLINE">Online Website</option>
        </select>
      </div>

      {/* Clients Table */}
      <div className="overflow-hidden rounded-2xl border border-[#ECEEF2] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-sans text-xs">
            <thead>
              <tr className="border-b border-[#ECEEF2] bg-[#F6F7F9] font-sans text-[11px] font-semibold text-[#6B7280]">
                <th className="px-4 py-3">Client Name</th>
                <th className="px-4 py-3">Phone Number</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Purchasing Amount</th>
                <th className="px-4 py-3">Purchasing Date</th>
                <th className="px-4 py-3 text-right">History</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-neutral-500">
                    Loading clients...
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center">
                    <Users className="mx-auto h-7 w-7 text-neutral-300" />
                    <p className="mt-2 font-sans text-sm font-semibold text-[#111111]">
                      No clients found
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B7280]">
                      Customers from online checkout and POS sales with a name
                      or phone number will appear here automatically.
                    </p>
                  </td>
                </tr>
              ) : (
                clients.map((c) => {
                  const isExpanded = expandedKey === c.key;
                  const dt = formatDateTime(c.lastPurchaseAt);

                  return (
                    <Fragment key={c.key}>
                      <tr
                        onClick={() =>
                          setExpandedKey(isExpanded ? null : c.key)
                        }
                        className="cursor-pointer border-b border-neutral-100 transition-colors hover:bg-[#FAFAFA]"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-sans text-[13px] font-semibold text-[#111111]">
                              {c.name}
                            </span>
                            {c.orderCount > 1 && (
                              <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 font-mono text-[9px] font-bold text-[#E11D2E] uppercase">
                                Repeat
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {c.phone ? (
                            <a
                              href={`tel:${c.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#111111] hover:text-[#E11D2E]"
                            >
                              <Phone className="h-3 w-3 text-[#6B7280]" />
                              <span>{c.phone}</span>
                            </a>
                          ) : (
                            <span className="font-mono text-neutral-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {c.channels.map((ch) => (
                              <span
                                key={ch}
                                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                  ch === "ONLINE"
                                    ? "bg-blue-50 text-blue-700"
                                    : "bg-[#F6F7F9] text-[#111111]"
                                }`}
                              >
                                {ch}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          <span className="font-bold text-[#111111]">
                            {c.orderCount}
                          </span>
                          <span className="ml-1 text-[10px] text-[#6B7280]">
                            ({c.totalItems} {c.totalItems === 1 ? "pc" : "pcs"})
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[13px] font-bold text-[#111111] tabular-nums">
                          {formatPrice(c.totalSpent)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-sans text-xs font-semibold text-[#111111]">
                            {dt.date}
                          </p>
                          <p className="font-mono text-[10px] text-[#6B7280]">
                            {dt.time}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedKey(isExpanded ? null : c.key);
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-[#ECEEF2] bg-[#F6F7F9] px-2.5 py-1 font-sans text-[11px] font-semibold text-[#111111] hover:border-[#111111] hover:bg-white"
                          >
                            <span>{isExpanded ? "Hide" : "Orders"}</span>
                            {isExpanded ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="border-b border-neutral-200 bg-[#F9FAFB]">
                          <td colSpan={7} className="px-4 py-3">
                            <p className="mb-2 font-mono text-[10px] font-bold tracking-[0.12em] text-[#6B7280] uppercase">
                              Purchase History ({c.orders.length})
                            </p>
                            <div className="space-y-1.5">
                              {c.orders.map((ord) => {
                                const odt = formatDateTime(ord.createdAt);
                                return (
                                  <div
                                    key={ord.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ECEEF2] bg-white px-3.5 py-2 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center gap-2.5">
                                      <span className="font-mono font-bold text-[#111111]">
                                        #{ord.invoiceNo}
                                      </span>
                                      <span className="font-mono text-[10px] text-[#6B7280]">
                                        {odt.date}, {odt.time}
                                      </span>
                                      <span className="rounded-full bg-[#F6F7F9] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#111111] uppercase">
                                        {ord.channel} · {ord.paymentMethod}
                                      </span>
                                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 uppercase">
                                        {ord.status}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-3 font-mono tabular-nums">
                                      <span className="text-[11px] text-[#6B7280]">
                                        {ord.itemCount}{" "}
                                        {ord.itemCount === 1 ? "item" : "items"}
                                      </span>
                                      <span className="font-bold text-[#111111]">
                                        {formatPrice(ord.total)}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
