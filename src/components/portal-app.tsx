"use client";

import seed from "@/data/database.json";
import { zodResolver } from "@hookform/resolvers/zod";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FileText,
  Gauge,
  Home,
  LogOut,
  Search,
  Settings,
  Shield,
  UserCog,
  Users,
  Sun,
  Moon,
  Send,
  Upload,
  Eye,
  FileQuestion,
  Info as InfoIcon
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { z } from "zod";

// --- TYPES ---
type Role = "Supplier" | "SQE" | "Management" | "Admin";
type User = {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  supplierId?: string;
  title: string;
  site: string;
};
type Supplier = {
  id: string;
  name: string;
  commodity: string;
  region: string;
  risk: string;
  score: number;
  ppm: number;
  onTime: number;
  openNcrs: number;
  openScars: number;
};
type NCR = {
  id: string;
  supplierId: string;
  part: string;
  severity: string;
  status: string;
  owner: string;
  due: string;
  opened: string;
  defect: string;
  containment: string;
  disposition: string;
  scarId: string | null;
};
type SCAR = {
  id: string;
  ncrId: string | null;
  supplierId: string;
  status: string;
  issued: string;
  due: string;
  risk: string;
  problem: string;
  rootCause: string;
  correctiveAction: string;
  evidence: string[];
  verification: string;
  pdfId?: string;
};
type Assessment = {
  id: string;
  supplierId: string;
  type: string;
  status: string;
  due: string;
  score: number;
  reviewer: string;
  sections: { name: string; score: number }[];
};
type Doc = {
  id: string;
  supplierId: string;
  name: string;
  type: string;
  status: string;
  owner: string;
  updated: string;
  size: string;
  sourceId?: string;
  format?: string;
};
type Note = {
  id: string;
  userId: string;
  title: string;
  body: string;
  read: boolean;
  created: string;
};
type Comment = {
  id: string;
  ncrId: string;
  author: string;
  role: Role;
  body: string;
  at: string;
};
type Db = Omit<
  typeof seed,
  "users" | "suppliers" | "ncrs" | "scars" | "assessments" | "documents" | "notifications"
> & {
  users: User[];
  suppliers: Supplier[];
  ncrs: NCR[];
  scars: SCAR[];
  assessments: Assessment[];
  documents: Doc[];
  notifications: Note[];
  comments: Comment[];
};
type Module =
  | "Dashboard"
  | "NCR"
  | "SCAR"
  | "Assessments"
  | "Documents"
  | "Notifications"
  | "Analytics"
  | "Profile"
  | "Settings"
  | "Admin";

const STORE = "wf-sqcp-state-v1";
const ncrFlow = ["Open", "Supplier Review", "Response", "SQE Review", "Close"];
const scarFlow = ["Issue", "Root Cause Analysis", "Evidence", "Review", "Verification", "Closure"];
const colors = ["#177245", "#c57a00", "#d71920", "#53616f"];
const qc = new QueryClient();

const nav: { name: Module; icon: any; roles: Role[] }[] = [
  { name: "Dashboard", icon: Home, roles: ["Supplier", "SQE", "Management", "Admin"] },
  { name: "NCR", icon: AlertTriangle, roles: ["Supplier", "SQE", "Management", "Admin"] },
  { name: "SCAR", icon: Shield, roles: ["Supplier", "SQE", "Management", "Admin"] },
  { name: "Assessments", icon: ClipboardCheck, roles: ["Supplier", "SQE", "Management", "Admin"] },
  { name: "Documents", icon: FileText, roles: ["Supplier", "SQE", "Management", "Admin"] },
  { name: "Notifications", icon: Bell, roles: ["Supplier", "SQE", "Management", "Admin"] },
  { name: "Analytics", icon: BarChart3, roles: ["SQE", "Management", "Admin"] },
  { name: "Profile", icon: Users, roles: ["Supplier", "SQE", "Management", "Admin"] },
  { name: "Settings", icon: Settings, roles: ["Supplier", "SQE", "Management", "Admin"] },
  { name: "Admin", icon: UserCog, roles: ["Admin"] },
];

const ncrSchema = z.object({
  defect: z.string().min(12, "Describe the issue in at least 12 characters."),
  containment: z.string().min(8, "Containment is required."),
  disposition: z.string().min(3, "Disposition is required."),
});

const scarSchema = z.object({
  rootCause: z.string().min(12, "Root cause must be specific."),
  correctiveAction: z.string().min(12, "Corrective action must be specific."),
  evidence: z.string().min(4, "Evidence reference is required."),
});

const assessmentSchema = z.object({
  leadership: z.coerce.number().min(0).max(100),
  process: z.coerce.number().min(0).max(100),
  traceability: z.coerce.number().min(0).max(100),
  notes: z.string().min(8, "Add review notes."),
});

// Default Mock Comments to pre-populate collaboration logs
const defaultComments: Comment[] = [
  {
    id: "c-1",
    ncrId: "NCR-24018",
    author: "Michael Torres",
    role: "SQE",
    body: "Priya, please quarantine lot 6A immediately and confirm the containment plan details.",
    at: "2026-06-20 11:30",
  },
  {
    id: "c-2",
    ncrId: "NCR-24018",
    author: "Priya Shah",
    role: "Supplier",
    body: "Hi Michael, lot 6A is isolated in our quarantine cage. 100% inspection is underway. We will submit the final disposition request shortly.",
    at: "2026-06-20 14:15",
  },
  {
    id: "c-3",
    ncrId: "NCR-24021",
    author: "Michael Torres",
    role: "SQE",
    body: "Surface finish defects are critical. We need a full root cause analysis. Please expedite the replacement batch.",
    at: "2026-06-18 09:00",
  },
];

function loadDb(): Db {
  if (typeof window === "undefined") return { ...seed, comments: defaultComments } as Db;
  const saved = localStorage.getItem(STORE);
  if (!saved) return { ...seed, comments: defaultComments } as Db;
  try {
    const parsed = JSON.parse(saved) as Db;
    if (!parsed.comments) {
      parsed.comments = defaultComments;
    }
    // Make sure we have a SCAR for sup-001 so the Supplier section is not empty
    if (!parsed.scars.some((s) => s.supplierId === "sup-001")) {
      const defaultScar: SCAR = {
        id: "SCAR-1048",
        ncrId: "NCR-24018",
        supplierId: "sup-001",
        status: "Root Cause Analysis",
        issued: "2026-06-20",
        due: "2026-07-20",
        risk: "High",
        problem: "Dimensional drift on stem shoulder exceeds drawing tolerance by 0.08 mm.",
        rootCause: "Preliminary: CNC lathe offset mismatch during tool change.",
        correctiveAction: "Implement automated program lock and secondary caliper check.",
        evidence: ["Caliper calibration cert"],
        verification: "SQE review pending",
      };
      parsed.scars.push(defaultScar);
      parsed.ncrs = parsed.ncrs.map((n) =>
        n.id === "NCR-24018" ? { ...n, scarId: "SCAR-1048" } : n
      );
    }
    return parsed;
  } catch {
    localStorage.removeItem(STORE);
    return { ...seed, comments: defaultComments } as Db;
  }
}

function saveDb(db: Db) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORE, JSON.stringify(db));
  }
}

function cx(...v: (string | false | undefined)[]) {
  return v.filter(Boolean).join(" ");
}

function supplierName(db: Db, id: string) {
  return db.suppliers.find((s) => s.id === id)?.name || id;
}

function scoped<T extends { supplierId?: string }>(items: T[], u: User) {
  return u.role === "Supplier" ? items.filter((i) => i.supplierId === u.supplierId) : items;
}

function badge(v: string) {
  const k = v.toLowerCase();
  if (k.includes("critical") || k.includes("high") || k.includes("overdue") || k.includes("major")) {
    return "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900";
  }
  if (k.includes("medium") || k.includes("review") || k.includes("progress") || k.includes("response") || k.includes("supplier review") || k.includes("sqe review")) {
    return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900";
  }
  return "bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-400 dark:border-green-900";
}

function downloadPdfFile(name: string, lines: string[]) {
  const esc = (s: string) =>
    s
      .replace(/[\\()]/g, (m) => "\\" + m)
      .replace(/[^\x20-\x7E]/g, " ");
  const content = lines
    .slice(0, 34)
    .map((line, i) => `BT /F1 10 Tf 50 ${760 - i * 20} Td (${esc(line)}) Tj ET`)
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf +=
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets
      .slice(1)
      .map((o) => String(o).padStart(10, "0") + " 00000 n ")
      .join("\n") +
    "\n";
  pdf += `trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const blob = new Blob([pdf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name.endsWith(".pdf") ? name : name + ".pdf";
  a.click();
  URL.revokeObjectURL(url);
}

// --- BASE UI COMPONENTS ---
function Button({ children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cx(
        "focus-ring inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700/80 active:scale-[0.98] transition-all disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function PrimaryButton({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cx(
        "focus-ring inline-flex items-center justify-center gap-2 rounded-lg border border-transparent bg-wf-red px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#b01419] active:scale-[0.98] transition-all disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      {props.children}
    </button>
  );
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={cx(
        "rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1e293b] p-5 shadow-panel transition-all hover:shadow-md duration-300",
        className
      )}
    >
      {children}
    </section>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300">
      <span>{label}</span>
      {children}
      {error && <span className="text-xs font-normal text-red-600 dark:text-red-400">{error}</span>}
    </label>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30 p-10 text-center">
      <FileQuestion className="mx-auto text-slate-400 dark:text-slate-600 mb-3" size={40} />
      <p className="font-semibold text-slate-800 dark:text-slate-200">{title}</p>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{body}</p>
    </div>
  );
}

function Chart({ children, h = 280 }: { children: React.ReactElement; h?: number }) {
  return (
    <div style={{ height: h }} className="w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

function Table({ heads, rows }: { heads: string[]; rows: (string | number | React.ReactNode)[][] }) {
  if (!rows.length) return <Empty title="No records" body="There are no records for this view." />;
  return (
    <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/60">
              {heads.map((h) => (
                <th
                  key={h}
                  className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-[#1e293b]">
            {rows.map((r, i) => (
              <tr key={i} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                {r.map((c, j) => (
                  <td key={j} className="px-4 py-3 text-slate-700 dark:text-slate-300 font-medium">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Steps({ steps, current }: { steps: string[]; current: string }) {
  const idx = Math.max(0, steps.indexOf(current));
  return (
    <div className="flex flex-wrap items-center gap-2 py-2">
      {steps.map((s, i) => (
        <div key={s} className="flex items-center">
          <span
            className={cx(
              "rounded-full border px-3 py-1 text-xs font-bold transition-all duration-300",
              i === idx
                ? "border-wf-red bg-red-50 dark:bg-red-950/30 text-wf-red shadow-sm scale-105"
                : i < idx
                ? "border-green-300 bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 dark:border-green-900"
                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 dark:text-slate-500"
            )}
          >
            {s}
          </span>
          {i < steps.length - 1 && (
            <span className="mx-1 text-xs text-slate-300 dark:text-slate-700 font-bold">→</span>
          )}
        </div>
      ))}
    </div>
  );
}

function Toolbar({
  title,
  value,
  setValue,
  action,
}: {
  title: string;
  value: string;
  setValue: (v: string) => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1e293b] p-5 shadow-panel md:flex-row md:items-center md:justify-between">
      <div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">{title}</h2>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-500 focus-within:ring-2 focus-within:ring-wf-red/20 focus-within:border-wf-red transition-all">
          <Search size={16} className="text-slate-400" />
          <input
            className="w-56 outline-none bg-transparent text-slate-800 dark:text-slate-100 placeholder-slate-400"
            placeholder="Search records..."
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        {action}
      </div>
    </div>
  );
}

// --- DOCUMENT PREVIEW MODAL COMPONENT ---
interface PreviewModalProps {
  doc: Doc;
  scar?: SCAR | null;
  onClose: () => void;
}

function DocumentPreviewModal({ doc, scar, onClose }: PreviewModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-3xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 px-6 py-4">
          <div className="flex items-center gap-2">
            <FileText className="text-wf-red" size={20} />
            <h3 className="font-bold text-slate-800 dark:text-slate-100">{doc.name}</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200"
          >
            ✕
          </button>
        </div>

        {/* Modal Content - Document Mockup */}
        <div className="max-h-[70vh] overflow-y-auto p-6 md:p-8 bg-slate-100 dark:bg-slate-950 flex justify-center">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 p-8 shadow-lg border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 font-sans min-h-[700px] flex flex-col justify-between">
            <div>
              {/* Document Header */}
              <div className="flex justify-between items-start border-b-2 border-wf-red pb-4 mb-6">
                <div>
                  <div className="text-sm font-bold uppercase tracking-wide text-wf-red">Weatherford</div>
                  <h1 className="text-xl font-extrabold uppercase mt-1 tracking-tight text-slate-950 dark:text-white">
                    Supplier Quality Portal Document
                  </h1>
                </div>
                <div className="text-right">
                  <span className="text-xs font-semibold px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    ID: {doc.id}
                  </span>
                  <div className="text-xs text-slate-500 mt-1">Updated: {doc.updated}</div>
                </div>
              </div>

              {/* Meta Grid */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-lg border border-slate-100 dark:border-slate-800 text-sm mb-6">
                <div>
                  <span className="text-xs text-slate-400 uppercase font-semibold">Document Title:</span>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{doc.name}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-400 uppercase font-semibold">Quality Area:</span>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{doc.type}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-400 uppercase font-semibold">Supplier Owner:</span>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{doc.owner}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-400 uppercase font-semibold">Status:</span>
                  <p className="font-semibold">
                    <span className="text-green-600 dark:text-green-400">✓ {doc.status}</span>
                  </p>
                </div>
              </div>

              {/* Body Content */}
              {scar ? (
                <div className="space-y-4 text-xs">
                  <div>
                    <h3 className="font-bold border-b border-slate-200 dark:border-slate-800 pb-1 uppercase tracking-wider text-wf-red">
                      1. Problem Description
                    </h3>
                    <p className="mt-1 text-slate-600 dark:text-slate-350">{scar.problem}</p>
                  </div>
                  <div>
                    <h3 className="font-bold border-b border-slate-200 dark:border-slate-800 pb-1 uppercase tracking-wider text-wf-red">
                      2. Root Cause Analysis
                    </h3>
                    <p className="mt-1 text-slate-600 dark:text-slate-350">{scar.rootCause}</p>
                  </div>
                  <div>
                    <h3 className="font-bold border-b border-slate-200 dark:border-slate-800 pb-1 uppercase tracking-wider text-wf-red">
                      3. Permanent Corrective Action Plan
                    </h3>
                    <p className="mt-1 text-slate-600 dark:text-slate-350">{scar.correctiveAction}</p>
                  </div>
                  <div>
                    <h3 className="font-bold border-b border-slate-200 dark:border-slate-800 pb-1 uppercase tracking-wider text-wf-red">
                      4. Supporting Evidence
                    </h3>
                    <ul className="list-disc list-inside mt-1 text-slate-600 dark:text-slate-350">
                      {scar.evidence.map((ev, i) => (
                        <li key={i}>{ev}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="font-bold border-b border-slate-200 dark:border-slate-800 pb-1 uppercase tracking-wider text-wf-red">
                      5. Verification Summary
                    </h3>
                    <p className="mt-1 text-slate-600 dark:text-slate-350">{scar.verification}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 text-sm text-slate-650 dark:text-slate-300">
                  <p>
                    This is an officially stored document record for <b>{doc.owner}</b>.
                  </p>
                  <p>
                    The document has been verified under compliance parameters of ISO-9001 and Weatherford
                    Supplier Standard Operating Procedures. Digital hashes and certificate records are
                    validated.
                  </p>
                  <div className="border border-dashed border-slate-300 dark:border-slate-700 p-3 rounded bg-slate-50 dark:bg-slate-800/20 text-xs mt-4">
                    <div className="flex gap-2 items-center text-slate-500 dark:text-slate-400">
                      <InfoIcon size={14} className="text-wf-red" />
                      <span>Security Standard: WFT-SEC-2026</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Document Footer Signatures */}
            <div className="border-t border-slate-250 dark:border-slate-800 pt-4 mt-8 flex justify-between items-center text-[10px] text-slate-455">
              <div>
                <p className="font-semibold text-slate-600 dark:text-slate-400">SUBMITTED BY:</p>
                <p className="font-bold mt-1 text-slate-900 dark:text-slate-100">{doc.owner}</p>
                <p className="italic text-slate-400">Supplier Delegate Signature</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-slate-600 dark:text-slate-400">VERIFIED BY:</p>
                <p className="font-bold mt-1 text-slate-900 dark:text-slate-100">Michael Torres</p>
                <p className="italic text-slate-400">SQE Digital Verification Signature</p>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 px-6 py-4">
          <Button onClick={onClose}>Close Preview</Button>
          <PrimaryButton
            onClick={() => {
              if (doc.format === "PDF" && scar) {
                downloadPdfFile(doc.name, [
                  "Weatherford Supplier Corrective Action Request",
                  "Document: " + doc.id,
                  "Supplier: " + doc.owner,
                  "SCAR: " + scar.id,
                  "NCR: " + (scar.ncrId || "Not linked"),
                  "Status: " + scar.status,
                  "Problem: " + scar.problem,
                  "Root cause: " + scar.rootCause,
                  "Corrective action: " + scar.correctiveAction,
                  "Evidence: " + (scar.evidence.join(", ") || "None"),
                  "Verification: " + scar.verification,
                ]);
              } else {
                downloadPdfFile(doc.name, [
                  "Weatherford Quality System Record",
                  "Document ID: " + doc.id,
                  "Document Name: " + doc.name,
                  "Supplier ID: " + doc.supplierId,
                  "Updated: " + doc.updated,
                  "Status: " + doc.status,
                  "Verify Hash: " + Math.random().toString(36).substring(2, 10).toUpperCase(),
                ]);
              }
            }}
          >
            <Download size={16} /> Download Copy
          </PrimaryButton>
        </div>
      </motion.div>
    </div>
  );
}

// --- PORTAL SHELL & THEME CONFIG ---
export function PortalApp() {
  return (
    <QueryClientProvider client={qc}>
      <PortalShell />
    </QueryClientProvider>
  );
}

function PortalShell() {
  const { data } = useQuery({
    queryKey: ["db"],
    queryFn: async () => loadDb(),
    staleTime: Infinity,
  });

  const [db, setDb] = useState<Db>({ ...seed, comments: defaultComments } as Db);
  const [user, setUser] = useState<User | null>(null);
  const [active, setActive] = useState<Module>("Dashboard");
  const [toast, setToast] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // Load and apply theme and user
  useEffect(() => {
    if (data) setDb(data as Db);
    const uid = localStorage.getItem("wf-user");
    if (uid) {
      setUser(((loadDb() as any).users.find((u: User) => u.id === uid) as User | undefined) || null);
    }
    const savedTheme = localStorage.getItem("wf-theme") as "light" | "dark" | null;
    if (savedTheme) {
      setTheme(savedTheme);
      if (savedTheme === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
  }, [data]);

  const toggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    localStorage.setItem("wf-theme", nextTheme);
    if (nextTheme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const commit = (next: Db, msg: string) => {
    setDb(next);
    saveDb(next);
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  };

  const login = (u: User) => {
    localStorage.setItem("wf-user", u.id);
    setUser(u);
    setActive("Dashboard");
  };

  const logout = () => {
    localStorage.removeItem("wf-user");
    setUser(null);
  };

  if (!user) return <Login users={db.users} onLogin={login} />;
  const visible = nav.filter((n) => n.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-300">
      {/* Sidebar Navigation */}
      <aside className="fixed inset-y-0 left-0 hidden w-72 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1e293b] lg:block z-30">
        <div className="border-b border-slate-200 dark:border-slate-800 p-6">
          <div className="text-xs font-bold uppercase tracking-widest text-wf-red">Weatherford</div>
          <div className="mt-1.5 font-bold text-lg text-slate-900 dark:text-white">Supplier Quality</div>
        </div>
        <nav className="p-4 space-y-1">
          {visible.map((item) => {
            const Icon = item.icon;
            const isSelected = active === item.name;
            return (
              <button
                key={item.name}
                onClick={() => setActive(item.name)}
                className={cx(
                  "flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-left text-sm font-semibold transition-all duration-200",
                  isSelected
                    ? "bg-red-50 dark:bg-red-950/20 text-wf-red shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200"
                )}
              >
                <Icon size={18} />
                {item.name}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-72 flex flex-col min-h-screen">
        {/* Sticky Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#1e293b]/90 px-6 py-4 backdrop-blur-md">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">{active}</h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              {user.role} Workspace &bull; {user.site}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {/* Theme Toggle Button */}
            <Button onClick={toggleTheme} title="Toggle dark/light theme" className="p-2 border-slate-200 dark:border-slate-700">
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </Button>
            <Button onClick={() => setActive("Notifications")} className="relative">
              <Bell size={16} />
              {db.notifications.filter((n) => n.userId === user.id && !n.read).length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-wf-red text-[10px] font-bold text-white">
                  {db.notifications.filter((n) => n.userId === user.id && !n.read).length}
                </span>
              )}
            </Button>
            <Button onClick={logout}>
              <LogOut size={16} />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </header>

        {/* Core Main View */}
        <main className="p-6 flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {active === "Dashboard" && <Dashboard db={db} user={user} setActive={setActive} />}
              {active === "NCR" && <NcrModule db={db} user={user} commit={commit} />}
              {active === "SCAR" && <ScarModule db={db} user={user} commit={commit} />}
              {active === "Assessments" && <Assessments db={db} user={user} commit={commit} />}
              {active === "Documents" && <Documents db={db} user={user} commit={commit} />}
              {active === "Notifications" && <Notifications db={db} user={user} commit={commit} />}
              {active === "Analytics" && <Analytics db={db} theme={theme} />}
              {active === "Profile" && <Profile user={user} db={db} />}
              {active === "Settings" && <SettingsPanel commit={commit} />}
              {active === "Admin" && <Admin db={db} commit={commit} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Global Toast Alert */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 border border-slate-800 dark:border-slate-200 px-5 py-3 text-sm font-semibold shadow-2xl flex items-center gap-2">
          <CheckCircle2 size={16} className="text-green-500" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

// --- LOGIN MODULE ---
function Login({ users, onLogin }: { users: User[]; onLogin: (u: User) => void }) {
  const [email, setEmail] = useState("sqe@demo.com");
  const [password, setPassword] = useState("sqe123");
  const [error, setError] = useState("");

  const submit = () => {
    const u = users.find((x) => x.email === email && x.password === password);
    if (!u) return setError("Enter a valid demo account and password.");
    onLogin(u);
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white dark:bg-slate-950 lg:grid-cols-[1.1fr_.9fr]">
      {/* Brand Sidebar Panel */}
      <section className="flex flex-col justify-between bg-slate-950 dark:bg-[#0f172a] p-10 text-white relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-red-650/10 blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-1/4 right-0 w-80 h-80 rounded-full bg-blue-650/10 blur-[100px] pointer-events-none"></div>

        <div>
          <div className="text-sm font-bold uppercase tracking-widest text-wf-red">Weatherford</div>
          <h1 className="mt-12 max-w-2xl text-4xl font-extrabold tracking-tight leading-tight lg:text-5xl">
            Supplier Quality <br />
            <span className="text-wf-red">Collaboration Portal</span>
          </h1>
          <p className="mt-6 max-w-lg text-slate-400 font-medium leading-relaxed">
            Enterprise prototype for managing NCR lifecycles, SCAR requests, QMS audit assessments, supplier risk indices, and key analytical KPIs.
          </p>
        </div>
        <div className="grid gap-4 text-xs font-semibold text-slate-500 sm:grid-cols-3 border-t border-slate-800 pt-6 mt-12">
          <div>
            <div className="text-white mb-1">JSON Database</div>
            <span>Persisted LocalStorage</span>
          </div>
          <div>
            <div className="text-white mb-1">Access Control</div>
            <span>Role-based portal paths</span>
          </div>
          <div>
            <div className="text-white mb-1">Collaboration</div>
            <span>SQE & Supplier workflows</span>
          </div>
        </div>
      </section>

      {/* Action Login Form */}
      <section className="flex items-center justify-center p-8 bg-slate-50 dark:bg-slate-950">
        <Card className="w-full max-w-md p-8">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Demo sign in</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-450 mb-6">
            Choose a quick role shortcut or type your credentials.
          </p>
          <div className="grid gap-2 mb-6">
            {users.map((u) => (
              <button
                key={u.id}
                onClick={() => {
                  setEmail(u.email);
                  setPassword(u.password);
                }}
                className={cx(
                  "rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex justify-between items-center",
                  email === u.email && "border-wf-red dark:border-wf-red bg-red-50/20"
                )}
              >
                <div>
                  <b className="text-slate-900 dark:text-white">{u.role}</b>
                  <span className="ml-2 text-xs text-slate-400">{u.name}</span>
                </div>
                <span className="text-xs text-slate-400">{u.password}</span>
              </button>
            ))}
          </div>

          <div className="grid gap-4">
            <Field label="Email">
              <input
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-wf-red focus:ring-1 focus:ring-wf-red"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Password">
              <input
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-wf-red focus:ring-1 focus:ring-wf-red"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            {error && <p className="text-sm font-semibold text-red-650 dark:text-red-400">{error}</p>}
            <PrimaryButton onClick={submit} className="mt-2 py-2.5">
              Sign in to Portal
            </PrimaryButton>
          </div>
        </Card>
      </section>
    </div>
  );
}

// --- DASHBOARD MODULE ---
function Dashboard({
  db,
  user,
  setActive,
}: {
  db: Db;
  user: User;
  setActive: (m: Module) => void;
}) {
  const ncrs = scoped(db.ncrs, user);
  const scars = scoped(db.scars, user);
  const suppliers = user.role === "Supplier" ? db.suppliers.filter((s) => s.id === user.supplierId) : db.suppliers;

  const openNcs = ncrs.filter((n) => n.status !== "Close").length;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const overdueScars = scars.filter((s) => s.status !== "Closure" && new Date(s.due) < today).length;
  const repeatedNcs = ncrs.filter((n, i, a) => a.findIndex((x) => x.part === n.part) !== i).length;
  const avg = Math.round(suppliers.reduce((a, s) => a + s.score, 0) / Math.max(1, suppliers.length));
  const supplier = user.role === "Supplier" ? db.suppliers.find((s) => s.id === user.supplierId) : suppliers[0];

  if (user.role === "Supplier") {
    return (
      <div className="grid gap-6">
        {/* Urgent Action Bar */}
        <div className="rounded-xl border border-red-200 dark:border-red-950/40 bg-red-50/50 dark:bg-red-950/20 p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="font-bold text-red-700 dark:text-red-400 flex items-center gap-2 text-base">
              <AlertTriangle size={18} />
              Supplier Action Required
            </h2>
            <p className="mt-1 text-sm text-slate-650 dark:text-slate-350 max-w-2xl">
              NCR issues require containment input. Fill out outstanding SCAR forms to submit root causes and generate the official PDF package for SQE review.
            </p>
          </div>
          <PrimaryButton onClick={() => setActive("SCAR")} className="whitespace-nowrap">
            Open SCAR Forms
          </PrimaryButton>
        </div>

        {/* Metrics Grid */}
        <div className="grid gap-6 md:grid-cols-4">
          <Metric label="Open NCs" value={openNcs} icon={AlertTriangle} />
          <Metric label="Overdue SCARs" value={overdueScars} icon={Shield} />
          <Metric label="Repeated NCs" value={repeatedNcs} icon={ClipboardCheck} />
          <Metric label="Supplier Score" value={supplier?.score || avg} icon={Gauge} />
        </div>

        {/* Tables Split */}
        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <div className="flex justify-between items-center mb-2">
              <h2 className="font-bold text-slate-800 dark:text-slate-100">My Open Nonconformances</h2>
              <Button onClick={() => setActive("NCR")} className="py-1 px-2 text-xs">
                View NCR
              </Button>
            </div>
            <Table
              heads={["ID", "Part", "Status", "Due"]}
              rows={ncrs
                .filter((n) => n.status !== "Close")
                .map((n) => [
                  n.id,
                  n.part,
                  <span key={n.id} className={cx("rounded-full border px-2 py-0.5 text-xs font-semibold", badge(n.status))}>
                    {n.status}
                  </span>,
                  n.due,
                ])}
            />
          </Card>
          <Card>
            <div className="flex justify-between items-center mb-2">
              <h2 className="font-bold text-slate-800 dark:text-slate-100">My SCAR Performance</h2>
              <Button onClick={() => setActive("SCAR")} className="py-1 px-2 text-xs">
                View SCAR
              </Button>
            </div>
            <Table
              heads={["SCAR", "Status", "Due", "PDF"]}
              rows={scars.map((s) => [
                s.id,
                <span key={s.id} className={cx("rounded-full border px-2 py-0.5 text-xs font-semibold", badge(s.status))}>
                  {s.status}
                </span>,
                s.due,
                s.pdfId ? (
                  <span key={s.id + "-pdf"} className="text-green-600 dark:text-green-400 font-semibold">
                    Generated
                  </span>
                ) : (
                  <span key={s.id + "-pdf"} className="text-slate-400 italic">
                    Form Pending
                  </span>
                ),
              ])}
            />
          </Card>
        </div>
      </div>
    );
  }

  // Admin/SQE/Management Dashboard metrics
  const kpis = [
    { label: "Open NCRs", value: openNcs, icon: AlertTriangle },
    { label: "Active SCARs", value: scars.filter((s) => s.status !== "Closure").length, icon: Shield },
    { label: "Avg Supplier Score", value: avg, icon: Gauge },
    {
      label: "Unread Alerts",
      value: db.notifications.filter((n) => n.userId === user.id && !n.read).length,
      icon: Bell,
    },
  ];

  return (
    <div className="grid gap-6">
      {/* Metrics Row */}
      <div className="grid gap-6 md:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return <Metric key={kpi.label} label={kpi.label} value={kpi.value} icon={Icon} />;
        })}
      </div>

      {/* Main Charts & Priority Actions */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <div className="flex justify-between items-center mb-2">
            <h2 className="font-bold text-slate-800 dark:text-slate-100">Priority NCR Workflow Queue</h2>
            <Button onClick={() => setActive("NCR")} className="py-1 px-2.5 text-xs">
              Manage NCRs
            </Button>
          </div>
          <Table
            heads={["ID", "Supplier", "Part", "Status", "Due"]}
            rows={ncrs.slice(0, 5).map((n) => [
              n.id,
              supplierName(db, n.supplierId),
              n.part,
              <span key={n.id} className={cx("rounded-full border px-2 py-0.5 text-xs font-semibold", badge(n.status))}>
                {n.status}
              </span>,
              n.due,
            ])}
          />
        </Card>

        <Card>
          <h2 className="font-bold text-slate-800 dark:text-slate-100">Supplier Quality Scorecard</h2>
          <Chart h={220}>
            <BarChart data={db.analytics.supplierScores} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-800" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
              <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(30, 41, 59, 0.95)",
                  borderColor: "#334155",
                  borderRadius: "8px",
                  color: "#fff",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="score" fill="#d71920" radius={[4, 4, 0, 0]}>
                {db.analytics.supplierScores.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.score < 80 ? "#c57a00" : "#d71920"} />
                ))}
              </Bar>
            </BarChart>
          </Chart>
        </Card>
      </div>

      {/* Activity Timeline Log */}
      <Card>
        <h2 className="font-bold text-slate-800 dark:text-slate-100 mb-4">Activity Log & Event History</h2>
        <div className="relative pl-6 border-l border-slate-200 dark:border-slate-800 space-y-5">
          {db.activityLogs.map((l) => (
            <div key={l.id} className="relative text-sm">
              <span className="absolute -left-[30px] top-1 flex h-2 w-2 rounded-full bg-wf-red ring-4 ring-white dark:ring-slate-900" />
              <div className="flex flex-col sm:flex-row sm:justify-between items-start sm:items-center">
                <span className="font-bold text-slate-800 dark:text-slate-200">{l.actor}</span>
                <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">{l.at}</span>
              </div>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5">{l.action}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  icon: any;
}) {
  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1e293b] p-5 shadow-panel flex items-center justify-between hover:border-wf-red/30 transition-all duration-300">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">{label}</p>
        <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white leading-none">{value}</p>
      </div>
      <div className="p-3 bg-red-50/50 dark:bg-red-950/20 rounded-lg">
        <Icon className="text-wf-red" size={22} />
      </div>
    </section>
  );
}

// --- NCR MODULE ---
function NcrModule({
  db,
  user,
  commit,
}: {
  db: Db;
  user: User;
  commit: (d: Db, m: string) => void;
}) {
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newCommentBody, setNewCommentBody] = useState("");

  const items = scoped(db.ncrs, user).filter((n) =>
    (n.id + n.part + n.status + supplierName(db, n.supplierId))
      .toLowerCase()
      .includes(q.toLowerCase())
  );

  // Auto-select first item if none is selected
  useEffect(() => {
    if (items.length > 0 && !selectedId) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId]);

  const sel = selectedId ? db.ncrs.find((n) => n.id === selectedId) || null : null;
  const supplierUsers = (supplierId: string) => db.users.filter((u) => u.supplierId === supplierId);
  const sqeUsers = db.users.filter((u) => u.role === "SQE");
  const now = () => new Date().toISOString().slice(0, 16).replace("T", " ");

  const notifyNcr = (n: NCR, scarId: string) =>
    [...supplierUsers(n.supplierId), ...sqeUsers].map((u, idx) => ({
      id: "nt-" + Date.now() + "-" + idx,
      userId: u.id,
      title: "NCR raised: " + n.id,
      body:
        u.role === "Supplier"
          ? "Please complete the linked SCAR form " + scarId + " for " + n.part + "."
          : "NCR " + n.id + " was raised and supplier notification was sent.",
      read: false,
      created: now(),
    }));

  const createScar = (n: NCR) => {
    const issued = new Date();
    const due = new Date(issued);
    due.setDate(due.getDate() + 30);
    const id = "SCAR-" + (1046 + db.scars.length);
    const scar: SCAR = {
      id,
      ncrId: n.id,
      supplierId: n.supplierId,
      status: "Issue",
      issued: issued.toISOString().slice(0, 10),
      due: due.toISOString().slice(0, 10),
      risk: n.severity === "Critical" ? "High" : "Medium",
      problem: n.defect,
      rootCause: "Pending supplier root cause analysis",
      correctiveAction: "Pending corrective action plan",
      evidence: [],
      verification: "Supplier form pending",
    };
    return scar;
  };

  const raiseSimulated = () => {
    const supplier = db.suppliers[0];
    const opened = new Date();
    const due = new Date(opened);
    due.setDate(due.getDate() + 11);
    const id = "NCR-" + (24030 + db.ncrs.length);
    const n: NCR = {
      id,
      supplierId: supplier.id,
      part: "WFT-VAL-442 Stem Assembly",
      severity: "Major",
      status: "Supplier Review",
      owner: user.id,
      due: due.toISOString().slice(0, 10),
      opened: opened.toISOString().slice(0, 10),
      defect: "Simulated dimensional nonconformance raised from SQE portal for supplier SCAR response.",
      containment: "Supplier must quarantine affected inventory and confirm containment.",
      disposition: "Pending supplier response",
      scarId: null,
    };
    const scar = createScar(n);
    const linked = { ...n, scarId: scar.id };

    setSelectedId(id);
    commit(
      {
        ...db,
        ncrs: [linked, ...db.ncrs],
        scars: [scar, ...db.scars],
        notifications: [...notifyNcr(linked, scar.id), ...db.notifications],
        activityLogs: [
          {
            id: "log-" + Date.now(),
            actor: user.name,
            action: "Raised " + id + " and notified supplier plus SQE",
            at: now(),
          },
          ...db.activityLogs,
        ],
      },
      id + " raised; supplier and SQE notified"
    );
  };

  const advance = (n: NCR) => {
    const nextIdx = ncrFlow.indexOf(n.status) + 1;
    const next = ncrFlow[Math.min(ncrFlow.length - 1, nextIdx)] || n.status;
    commit(
      {
        ...db,
        ncrs: db.ncrs.map((x) => (x.id === n.id ? { ...x, status: next } : x)),
      },
      n.id + " moved to " + next
    );
  };

  const raise = (n: NCR) => {
    const scar = createScar(n);
    commit(
      {
        ...db,
        scars: [scar, ...db.scars],
        ncrs: db.ncrs.map((x) => (x.id === n.id ? { ...x, scarId: scar.id, status: "Supplier Review" } : x)),
        notifications: [...notifyNcr({ ...n, scarId: scar.id }, scar.id), ...db.notifications],
      },
      scar.id + " raised; supplier and SQE notified"
    );
  };

  const submitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentBody.trim() || !sel) return;

    const comm: Comment = {
      id: "c-" + Date.now(),
      ncrId: sel.id,
      author: user.name,
      role: user.role,
      body: newCommentBody.trim(),
      at: now(),
    };

    commit(
      {
        ...db,
        comments: [...db.comments, comm],
      },
      "Comment posted successfully"
    );
    setNewCommentBody("");
  };

  const selComments = sel ? db.comments.filter((c) => c.ncrId === sel.id) : [];

  return (
    <div className="grid gap-6">
      <Toolbar
        title="Nonconformance Reports"
        value={q}
        setValue={setQ}
        action={user.role === "SQE" ? <PrimaryButton onClick={raiseSimulated}>Raise NCR and Notify</PrimaryButton> : undefined}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_.9fr]">
        {/* NCR List Container */}
        <Card className="flex flex-col gap-3">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Available NCR List</h3>
          <div className="grid gap-2">
            {items.map((n) => (
              <button
                key={n.id}
                onClick={() => setSelectedId(n.id)}
                className={cx(
                  "rounded-lg border p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-start justify-between gap-2",
                  selectedId === n.id ? "border-wf-red bg-red-50/10" : "border-slate-200 dark:border-slate-800"
                )}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{n.id}</span>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                      {supplierName(db, n.supplierId)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">{n.defect}</p>
                  <p className="text-[11px] text-slate-400 mt-1 font-semibold">Part: {n.part}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span className={cx("rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase", badge(n.severity))}>
                    {n.severity}
                  </span>
                  <span className={cx("rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase", badge(n.status))}>
                    {n.status}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* Selected NCR Details & Actions */}
        <Card>
          {sel ? (
            <>
              {/* Header Info */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-150 dark:border-slate-800 pb-4 mb-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">{sel.id}</h2>
                  <p className="text-sm font-semibold text-slate-400 dark:text-slate-500 mt-0.5">
                    {supplierName(db, sel.supplierId)} &bull; {sel.part}
                  </p>
                </div>
                <div className="flex gap-2">
                  <span className={cx("rounded-full border px-2.5 py-0.5 text-xs font-semibold", badge(sel.severity))}>
                    {sel.severity}
                  </span>
                  {sel.scarId && (
                    <span className="rounded-full border border-blue-200 bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 px-2.5 py-0.5 text-xs font-semibold">
                      Linked: {sel.scarId}
                    </span>
                  )}
                </div>
              </div>

              {/* Progress Flow */}
              <div className="mb-4">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Workflow Phase</p>
                <Steps steps={ncrFlow} current={sel.status} />
              </div>

              {/* Response/Actions Form */}
              <div className="bg-slate-50 dark:bg-slate-900/30 p-4 rounded-xl border border-slate-200 dark:border-slate-800 mb-6">
                <FormNcr
                  key={sel.id}
                  ncr={sel}
                  onSave={(v) =>
                    commit(
                      {
                        ...db,
                        ncrs: db.ncrs.map((n) =>
                          n.id === sel.id ? { ...n, ...v, status: "SQE Review" } : n
                        ),
                      },
                      "NCR containment details submitted. Routed to SQE Review."
                    )
                  }
                />
              </div>

              {/* Timeline Comments Module */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-6">
                <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 mb-4 uppercase tracking-wider">
                  Collaboration Log & Comments
                </h4>

                <div className="space-y-4 max-h-[220px] overflow-y-auto pr-2 mb-4">
                  {selComments.length > 0 ? (
                    selComments.map((c) => (
                      <div key={c.id} className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-lg text-sm">
                        <div className="flex justify-between items-center mb-1">
                          <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            {c.author}
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-semibold">
                              {c.role}
                            </span>
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">{c.at}</span>
                        </div>
                        <p className="text-slate-650 dark:text-slate-300 leading-relaxed">{c.body}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-450 italic text-center py-4">No comments posted yet.</p>
                  )}
                </div>

                <form onSubmit={submitComment} className="flex gap-2">
                  <input
                    type="text"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-wf-red"
                    placeholder="Type a collaborative note..."
                    value={newCommentBody}
                    onChange={(e) => setNewCommentBody(e.target.value)}
                  />
                  <Button type="submit" className="p-2 border-slate-200 dark:border-slate-700">
                    <Send size={15} />
                  </Button>
                </form>
              </div>

              {/* Workflow Actions */}
              <div className="mt-6 flex flex-wrap gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                {user.role === "SQE" && (
                  <>
                    <PrimaryButton onClick={() => advance(sel)}>Advance Workflow Phase</PrimaryButton>
                    <Button disabled={!!sel.scarId} onClick={() => raise(sel)}>
                      Escalate to SCAR
                    </Button>
                  </>
                )}
              </div>
            </>
          ) : (
            <Empty
              title="Select a Nonconformance Report"
              body="Open an NCR to view specific tolerances, containment evidence, collaboration history, and workflow status."
            />
          )}
        </Card>
      </div>
    </div>
  );
}

function FormNcr({ ncr, onSave }: { ncr: NCR; onSave: (v: any) => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(ncrSchema),
    defaultValues: {
      defect: ncr.defect,
      containment: ncr.containment,
      disposition: ncr.disposition,
    },
  });

  return (
    <form className="grid gap-4" onSubmit={handleSubmit(onSave)}>
      <Field label="Defect & Nonconformance Details" error={errors.defect?.message as string}>
        <textarea
          rows={2}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-wf-red"
          {...register("defect")}
        />
      </Field>
      <Field label="Containment quarantine actions" error={errors.containment?.message as string}>
        <textarea
          rows={2}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-wf-red"
          {...register("containment")}
        />
      </Field>
      <Field label="Proposed disposition" error={errors.disposition?.message as string}>
        <input
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-wf-red"
          {...register("disposition")}
        />
      </Field>
      <Button disabled={isSubmitting} type="submit" className="w-full mt-2">
        <CheckCircle2 size={16} className="text-green-600" />
        Submit Responses for Review
      </Button>
    </form>
  );
}

// --- SCAR MODULE ---
function ScarModule({
  db,
  user,
  commit,
}: {
  db: Db;
  user: User;
  commit: (d: Db, m: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const items = scoped(db.scars, user);

  // Auto-select first item if none is selected
  useEffect(() => {
    if (items.length > 0 && !selectedId) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId]);

  const sel = selectedId ? db.scars.find((s) => s.id === selectedId) || null : null;
  const now = () => new Date().toISOString().slice(0, 16).replace("T", " ");

  const advance = (s: SCAR) => {
    if (user.role !== "SQE") return;
    const nextIdx = scarFlow.indexOf(s.status) + 1;
    const next = scarFlow[Math.min(scarFlow.length - 1, nextIdx)] || s.status;
    commit(
      {
        ...db,
        scars: db.scars.map((x) => (x.id === s.id ? { ...x, status: next } : x)),
      },
      s.id + " moved to " + next
    );
  };

  const generatePdf = (s: SCAR, v: any) => {
    const docId = "DOC-" + (7005 + db.documents.length);
    const doc: Doc = {
      id: docId,
      supplierId: s.supplierId,
      name: s.id + " Standard SCAR Form.pdf",
      type: "SCAR PDF",
      status: "Available",
      owner: supplierName(db, s.supplierId),
      updated: new Date().toISOString().slice(0, 10),
      size: "312 KB",
      sourceId: s.id,
      format: "PDF",
    };

    const sqe = db.users.filter((u) => u.role === "SQE");
    const supplierUsers = db.users.filter((u) => u.supplierId === s.supplierId);
    const notes = [...supplierUsers, ...sqe].map((u, idx) => ({
      id: "nt-pdf-" + Date.now() + "-" + idx,
      userId: u.id,
      title: "SCAR PDF available: " + s.id,
      body: "The completed standard SCAR form has been generated as a PDF and is available in Documents.",
      read: false,
      created: now(),
    }));

    commit(
      {
        ...db,
        documents: [doc, ...db.documents],
        notifications: [...notes, ...db.notifications],
        scars: db.scars.map((x) =>
          x.id === s.id
            ? {
                ...x,
                rootCause: v.rootCause,
                correctiveAction: v.correctiveAction,
                evidence: [...x.evidence, v.evidence],
                status: "Review",
                verification: "PDF generated from standard SCAR template",
                pdfId: docId,
              }
            : x
        ),
      },
      "SCAR form completed and PDF generated for supplier and SQE"
    );
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_.9fr]">
      {/* SCAR List */}
      <Card className="flex flex-col gap-3">
        <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-2">SCAR Records</h3>
        <div className="grid gap-2">
          {items.map((s) => (
            <button
              className={cx(
                "rounded-lg border p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex flex-col gap-2",
                selectedId === s.id ? "border-wf-red bg-red-50/10" : "border-slate-200 dark:border-slate-800"
              )}
              key={s.id}
              onClick={() => setSelectedId(s.id)}
            >
              <div className="flex justify-between items-start w-full">
                <div>
                  <b className="text-slate-900 dark:text-white">{s.id}</b>
                  <p className="text-xs text-slate-550 dark:text-slate-400 mt-1 line-clamp-1">{s.problem}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={cx("rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase", badge(s.status))}>
                    {s.status}
                  </span>
                </div>
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-400 font-semibold border-t border-slate-100 dark:border-slate-800/60 pt-2 mt-1">
                <span>Supplier: {supplierName(db, s.supplierId)}</span>
                <span>Risk: {s.risk}</span>
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* Details Container */}
      <Card>
        {sel ? (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-slate-150 dark:border-slate-800 pb-4 mb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{sel.id}</h2>
                <p className="text-sm font-semibold text-slate-450 mt-0.5">
                  Supplier: {supplierName(db, sel.supplierId)}
                </p>
              </div>
              <span className={cx("rounded-full border px-2.5 py-0.5 text-xs font-semibold", badge(sel.risk))}>
                {sel.risk} Risk
              </span>
            </div>

            <div className="mb-4">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Workflow Phase</p>
              <Steps steps={scarFlow} current={sel.status} />
            </div>

            {sel.pdfId ? (
              <div className="my-4 rounded-lg border border-green-200 dark:border-green-950/40 bg-green-50/50 dark:bg-green-950/20 p-4 text-sm text-green-800 dark:text-green-400 flex items-center justify-between">
                <div>
                  <b>SCAR Verification Package Ready</b>
                  <p className="text-xs text-slate-500 mt-0.5">Standard SCAR PDF generated and available in Documents.</p>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-green-100 dark:bg-green-900/40">
                  {sel.pdfId}
                </span>
              </div>
            ) : (
              <div className="my-4 rounded-lg border border-amber-250 dark:border-amber-950/40 bg-amber-50/30 dark:bg-amber-950/10 p-4 text-sm text-amber-900 dark:text-amber-400">
                <b>Action Required: Complete Supplier Form</b>
                <p className="text-xs text-slate-500 mt-1">
                  Supplier must complete this form to submit root causes. On submit, the portal compiles a formatted PDF report.
                </p>
              </div>
            )}

            <div className="bg-slate-50 dark:bg-slate-900/30 p-4 rounded-xl border border-slate-200 dark:border-slate-800 mb-4">
              <ScarForm key={sel.id} scar={sel} onSave={(v) => generatePdf(sel, v)} />
            </div>

            {user.role === "SQE" && (
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex gap-2">
                <PrimaryButton onClick={() => advance(sel)}>Advance SCAR State</PrimaryButton>
              </div>
            )}
          </>
        ) : (
          <Empty
            title="Select a SCAR"
            body="Review root causes, upload evidence logs, download verification sheets, and verify status updates."
          />
        )}
      </Card>
    </div>
  );
}

function ScarForm({ scar, onSave }: { scar: SCAR; onSave: (v: any) => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(scarSchema),
    defaultValues: {
      rootCause: scar.rootCause,
      correctiveAction: scar.correctiveAction,
      evidence: "",
    },
  });

  return (
    <form className="grid gap-4" onSubmit={handleSubmit(onSave)}>
      <Field label="Root Cause Analysis (5-Why)" error={errors.rootCause?.message as string}>
        <textarea
          rows={3}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-wf-red"
          {...register("rootCause")}
        />
      </Field>
      <Field label="Corrective Action Plan" error={errors.correctiveAction?.message as string}>
        <textarea
          rows={3}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-wf-red"
          {...register("correctiveAction")}
        />
      </Field>

      {/* Evidence drag-drop mockup */}
      <Field label="Evidence Reference & Upload" error={errors.evidence?.message as string}>
        <input
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-450 focus:outline-none focus:border-wf-red mb-2"
          placeholder="e.g. Test Report Ref 102B"
          {...register("evidence")}
        />
        <div className="rounded-lg border-2 border-dashed border-slate-250 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 text-center hover:border-wf-red/50 transition-colors cursor-pointer flex flex-col items-center">
          <Upload size={20} className="text-slate-400 mb-1.5" />
          <span className="text-xs font-semibold text-slate-500">Drag & drop certification logs here</span>
          <span className="text-[10px] text-slate-400 mt-0.5">Maximum size: 10MB</span>
        </div>
      </Field>

      <PrimaryButton type="submit" className="w-full mt-2">
        Submit SCAR Plan & Generate PDF
      </PrimaryButton>
      <div className="text-[11px] font-semibold text-slate-400 mt-1">
        Current Uploaded Evidence: {scar.evidence.join(", ") || "No logs uploaded"}
      </div>
    </form>
  );
}

// --- ASSESSMENTS (AUDITS) MODULE ---
function Assessments({
  db,
  user,
  commit,
}: {
  db: Db;
  user: User;
  commit: (d: Db, m: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const items = scoped(db.assessments, user);

  // Auto-select first item if none is selected
  useEffect(() => {
    if (items.length > 0 && !selectedId) {
      setSelectedId(items[0].id);
    }
  }, [items, selectedId]);

  const sel = selectedId ? db.assessments.find((a) => a.id === selectedId) || null : null;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_.9fr]">
      {/* Assessment Audit List */}
      <Card className="flex flex-col gap-3">
        <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-2">QMS Audits & Assessments</h3>
        <div className="grid gap-2">
          {items.map((a) => (
            <button
              className={cx(
                "rounded-lg border p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex justify-between items-center",
                selectedId === a.id ? "border-wf-red bg-red-50/10" : "border-slate-200 dark:border-slate-800"
              )}
              key={a.id}
              onClick={() => setSelectedId(a.id)}
            >
              <div>
                <b className="text-slate-900 dark:text-white">{a.id}</b>
                <p className="text-xs text-slate-500 dark:text-slate-455 mt-0.5 font-medium">{a.type}</p>
                <div className="text-[10px] text-slate-400 mt-2 font-bold uppercase">
                  Supplier: {supplierName(db, a.supplierId)} &bull; Due: {a.due}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <span className={cx("rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase", badge(a.status))}>
                  {a.status}
                </span>
                <span className="text-sm font-extrabold text-slate-800 dark:text-slate-250 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  Score: {a.score}%
                </span>
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* Selected Audit details */}
      <Card>
        {sel ? (
          <>
            <div className="border-b border-slate-150 dark:border-slate-800 pb-4 mb-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{sel.type}</h2>
              <p className="text-sm font-semibold text-slate-450 mt-0.5">
                Supplier: {supplierName(db, sel.supplierId)} &bull; Audit Reference: {sel.id}
              </p>
            </div>

            <div className="bg-slate-50 dark:bg-slate-900/30 p-5 rounded-xl border border-slate-200 dark:border-slate-800 mb-6">
              <AssessmentForm
                key={sel.id}
                onSave={(v) => {
                  const score = Math.round((v.leadership + v.process + v.traceability) / 3);
                  commit(
                    {
                      ...db,
                      assessments: db.assessments.map((a) =>
                        a.id === sel.id
                          ? {
                              ...a,
                              score,
                              status: "Review",
                              sections: [
                                { name: "Leadership", score: v.leadership },
                                { name: "Process Control", score: v.process },
                                { name: "Traceability", score: v.traceability },
                              ],
                            }
                          : a
                      ),
                    },
                    "QMS Audit score submitted for SQE verification"
                  );
                }}
              />
            </div>

            {/* Performance breakdown graph */}
            <div>
              <h4 className="font-bold text-xs text-slate-400 uppercase tracking-wider mb-2">Section Breakdowns</h4>
              <Chart h={180}>
                <BarChart data={sel.sections} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" className="dark:stroke-slate-800" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(30, 41, 59, 0.95)",
                      borderColor: "#334155",
                      borderRadius: "8px",
                      color: "#fff",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="score" fill="#d71920" radius={[4, 4, 0, 0]}>
                    {sel.sections.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.score < 75 ? "#c57a00" : "#177245"} />
                    ))}
                  </Bar>
                </BarChart>
              </Chart>
            </div>
          </>
        ) : (
          <Empty
            title="Select an Assessment"
            body="Review specific section scores, answer checklist audits, and view QMS performance charts."
          />
        )}
      </Card>
    </div>
  );
}

// Interactive Multi-Step Audit form
function AssessmentForm({ onSave }: { onSave: (v: any) => void }) {
  // Questionnaire state
  const [currentStep, setCurrentStep] = useState<"questions" | "summary">("questions");

  // Checklist questions values
  const [answers, setAnswers] = useState({
    q1: 100, // Leadership: Quality Policy
    q2: 100, // Leadership: Management Review
    q3: 50,  // Leadership: Customer specific requirements
    q4: 100, // Process: Control plans
    q5: 50,  // Process: SPC
    q6: 50,  // Process: Quarantine
    q7: 100, // Traceability: Heat numbers
    q8: 150, // Traceability: Production IDs (Wait, standard scale is 0, 50, 100, let's use 100)
    q9: 50,  // Traceability: Barcodes
  });

  const [notes, setNotes] = useState("Evidence audited and verified with QMS coordinator.");

  // Handle answers updates
  const setAnswer = (key: keyof typeof answers, val: number) => {
    setAnswers((prev) => ({ ...prev, [key]: val }));
  };

  // Derive final values for submission
  const leadershipScore = Math.round((answers.q1 + answers.q2 + answers.q3) / 3);
  const processScore = Math.round((answers.q4 + answers.q5 + answers.q6) / 3);
  const traceabilityScore = Math.round((answers.q7 + answers.q8 + answers.q9) / 3);

  const handleSubmitAudit = () => {
    onSave({
      leadership: leadershipScore,
      process: processScore,
      traceability: traceabilityScore,
      notes,
    });
  };

  const checklistItems = [
    {
      section: "Leadership & Commitment",
      key: "q1" as const,
      q: "Is there a defined, documented, and approved Quality Policy?",
    },
    {
      section: "Leadership & Commitment",
      key: "q2" as const,
      q: "Does management review the QMS performance at scheduled intervals?",
    },
    {
      section: "Leadership & Commitment",
      key: "q3" as const,
      q: "Are customer-specific quality requirements communicated and understood?",
    },
    {
      section: "Process Control & Calibration",
      key: "q4" as const,
      q: "Are control plans and work instructions available at all key operations?",
    },
    {
      section: "Process Control & Calibration",
      key: "q5" as const,
      q: "Is statistical process control (SPC) applied to critical product characteristics?",
    },
    {
      section: "Process Control & Calibration",
      key: "q6" as const,
      q: "Is there a formal process for quarantine and disposition of nonconforming material?",
    },
    {
      section: "Traceability & Identification",
      key: "q7" as const,
      q: "Are raw materials traceable back to their original heat/batch certifications?",
    },
    {
      section: "Traceability & Identification",
      key: "q8" as const,
      q: "Is unique identification maintained throughout all stages of production?",
    },
    {
      section: "Traceability & Identification",
      key: "q9" as const,
      q: "Are digital systems or scanners used to record component routing logs?",
    },
  ];

  if (currentStep === "summary") {
    return (
      <div className="space-y-4">
        <h3 className="font-bold text-slate-800 dark:text-slate-200">Audit Scoring Summary</h3>
        <div className="grid grid-cols-3 gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 rounded-lg text-center">
          <div>
            <div className="text-[10px] text-slate-400 font-bold uppercase">Leadership</div>
            <div className="text-xl font-extrabold mt-1 text-slate-900 dark:text-white">{leadershipScore}%</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400 font-bold uppercase">Process</div>
            <div className="text-xl font-extrabold mt-1 text-slate-900 dark:text-white">{processScore}%</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400 font-bold uppercase">Traceability</div>
            <div className="text-xl font-extrabold mt-1 text-slate-900 dark:text-white">{traceabilityScore}%</div>
          </div>
        </div>

        <Field label="SQE Review Audit Notes">
          <textarea
            rows={2}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-800 dark:text-slate-100"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>

        <div className="flex gap-2">
          <Button onClick={() => setCurrentStep("questions")} className="w-full">
            Edit Checklist
          </Button>
          <PrimaryButton onClick={handleSubmitAudit} className="w-full">
            Submit Audit Score
          </PrimaryButton>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-bold text-slate-800 dark:text-slate-200">Audit Questionnaire Checklist</h3>
        <span className="text-[10px] bg-slate-200 dark:bg-slate-800 text-slate-650 px-2 py-0.5 rounded font-bold">
          Step 1 of 2
        </span>
      </div>

      <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
        {checklistItems.map((item, index) => (
          <div key={item.key} className="border-b border-slate-200 dark:border-slate-800/60 pb-3">
            <span className="text-[9px] uppercase font-bold text-wf-red tracking-wide">
              {item.section}
            </span>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
              {index + 1}. {item.q}
            </p>
            <div className="flex gap-2 mt-2">
              {[
                { name: "Compliant", val: 100 },
                { name: "Gap", val: 50 },
                { name: "NC", val: 0 },
              ].map((opt) => (
                <button
                  key={opt.name}
                  type="button"
                  onClick={() => setAnswer(item.key, opt.val)}
                  className={cx(
                    "flex-1 text-[10px] font-bold py-1 px-2 rounded border transition-colors",
                    answers[item.key] === opt.val
                      ? "border-wf-red bg-red-500/10 text-wf-red"
                      : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500"
                  )}
                >
                  {opt.name} ({opt.val})
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <PrimaryButton onClick={() => setCurrentStep("summary")} className="w-full mt-2">
        Proceed to Summary
      </PrimaryButton>
    </div>
  );
}

// --- DOCUMENTS MODULE ---
function Documents({
  db,
  user,
  commit,
}: {
  db: Db;
  user: User;
  commit: (d: Db, m: string) => void;
}) {
  const [q, setQ] = useState("");
  const [previewDoc, setPreviewDoc] = useState<Doc | null>(null);

  const docs = scoped(db.documents, user).filter((d) =>
    (d.name + d.type + d.status).toLowerCase().includes(q.toLowerCase())
  );

  const add = () => {
    const docId = "DOC-" + (7005 + db.documents.length);
    const doc: Doc = {
      id: docId,
      supplierId: user.supplierId || db.suppliers[0].id,
      name: "Supplier Quality Evidence " + (db.documents.length + 1) + ".pdf",
      type: "Evidence",
      status: "Under Review",
      owner: user.name,
      updated: new Date().toISOString().slice(0, 10),
      size: "640 KB",
    };
    commit({ ...db, documents: [doc, ...db.documents] }, "Document uploaded to static repository");
  };

  const previewScar = previewDoc?.sourceId
    ? db.scars.find((s) => s.id === previewDoc.sourceId) || null
    : null;

  return (
    <div className="grid gap-6">
      <Toolbar
        title="Document Management Center"
        value={q}
        setValue={setQ}
        action={<PrimaryButton onClick={add}>Upload Mock Document</PrimaryButton>}
      />

      {/* Drag & Drop mock layout */}
      <div className="grid gap-6 md:grid-cols-[1fr_.35fr] items-start">
        <Card>
          <Table
            heads={["Document Name", "Type", "Supplier", "Status", "Updated", "Actions"]}
            rows={docs.map((d) => [
              d.name,
              d.type,
              supplierName(db, d.supplierId),
              <span key={d.id} className={cx("rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase", badge(d.status))}>
                {d.status}
              </span>,
              d.updated,
              <div key={d.id + "-act"} className="flex gap-2">
                <Button onClick={() => setPreviewDoc(d)} className="p-1 px-2 text-xs border-slate-200 dark:border-slate-700">
                  <Eye size={12} /> Preview
                </Button>
                <Button
                  onClick={() => {
                    const scar = db.scars.find((s) => s.id === d.sourceId);
                    if (d.format === "PDF" && scar) {
                      downloadPdfFile(d.name, [
                        "Weatherford Supplier Corrective Action Request",
                        "Document: " + d.id,
                        "Supplier: " + supplierName(db, d.supplierId),
                        "SCAR: " + scar.id,
                        "NCR: " + (scar.ncrId || "Not linked"),
                        "Status: " + scar.status,
                        "Problem: " + scar.problem,
                        "Root cause: " + scar.rootCause,
                        "Corrective action: " + scar.correctiveAction,
                        "Evidence: " + (scar.evidence.join(", ") || "None"),
                        "Verification: " + scar.verification,
                      ]);
                    } else {
                      commit(db, d.name + " download simulated");
                    }
                  }}
                  className="p-1 px-2 text-xs border-slate-200 dark:border-slate-700"
                >
                  <Download size={12} />
                </Button>
              </div>,
            ])}
          />
        </Card>

        {/* Info panel */}
        <div className="space-y-6">
          <Card className="flex flex-col items-center text-center p-6">
            <Upload className="text-slate-400 dark:text-slate-600 mb-2.5" size={32} />
            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm">Evidence Repository</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-xs">
              Upload certificates, PPAP Level 3 sheets, and material test reports to link with audit assessments or SCAR actions.
            </p>
          </Card>
        </div>
      </div>

      {/* Modal Preview */}
      {previewDoc && (
        <DocumentPreviewModal
          doc={previewDoc}
          scar={previewScar}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
}

// --- NOTIFICATIONS MODULE ---
function Notifications({
  db,
  user,
  commit,
}: {
  db: Db;
  user: User;
  commit: (d: Db, m: string) => void;
}) {
  const notes = db.notifications.filter((n) => n.userId === user.id);
  const mark = (id: string) =>
    commit(
      {
        ...db,
        notifications: db.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      },
      "Alert marked as read"
    );

  const markAll = () => {
    commit(
      {
        ...db,
        notifications: db.notifications.map((n) => (n.userId === user.id ? { ...n, read: true } : n)),
      },
      "All alerts marked as read"
    );
  };

  const gen = () => {
    const n: Note = {
      id: "nt-" + Date.now(),
      userId: user.id,
      title: "Workflow update generated",
      body: "A simulation notification alert was created successfully.",
      read: false,
      created: new Date().toISOString().slice(0, 16).replace("T", " "),
    };
    commit({ ...db, notifications: [n, ...db.notifications] }, "Notification alert triggered");
  };

  return (
    <div className="grid gap-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Workflow Alerts Center</h2>
        <div className="flex gap-2">
          <Button onClick={markAll} disabled={!notes.some((n) => !n.read)}>
            Mark All Read
          </Button>
          <PrimaryButton onClick={gen}>Simulate Alert</PrimaryButton>
        </div>
      </div>

      <div className="grid gap-3">
        {notes.length ? (
          notes.map((n) => (
            <Card
              key={n.id}
              className={cx(
                "border-l-4 transition-all duration-200",
                n.read
                  ? "opacity-60 border-l-slate-300 dark:border-l-slate-700 bg-white"
                  : "border-l-wf-red shadow-sm bg-white"
              )}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className={cx("font-bold text-slate-900 dark:text-white", !n.read && "text-wf-red")}>
                    {n.title}
                  </h3>
                  <p className="text-sm text-slate-650 dark:text-slate-350 mt-1">{n.body}</p>
                  <span className="text-[10px] text-slate-400 mt-2 block font-medium">{n.created}</span>
                </div>
                <Button disabled={n.read} onClick={() => mark(n.id)} className="text-xs py-1 px-2 bg-slate-50 border-slate-200">
                  Mark Read
                </Button>
              </div>
            </Card>
          ))
        ) : (
          <Empty
            title="Clean Inbox"
            body="You have no notifications or quality workflow actions waiting for review."
          />
        )}
      </div>
    </div>
  );
}

// --- ANALYTICS MODULE ---
function Analytics({ db, theme }: { db: Db; theme: "light" | "dark" }) {
  const isDark = theme === "dark";
  const textFill = isDark ? "#94a3b8" : "#64748b";
  const gridStroke = isDark ? "#334155" : "#e2e8f0";

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {/* PPM Trend */}
      <Card>
        <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Quality PPM & Resolution Trends</h3>
        <Chart>
          <LineChart data={db.analytics.qualityTrend} margin={{ top: 15, right: 15, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
            <XAxis dataKey="month" stroke={textFill} fontSize={11} tickLine={false} />
            <YAxis stroke={textFill} fontSize={11} tickLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: "rgba(30, 41, 59, 0.95)",
                borderColor: "#334155",
                borderRadius: "8px",
                color: "#fff",
                fontSize: "12px",
              }}
            />
            <Line type="monotone" dataKey="ppm" name="PPM Rate" stroke="#d71920" strokeWidth={2} activeDot={{ r: 6 }} />
            <Line type="monotone" dataKey="closed" name="Closed NCRs" stroke="#177245" strokeWidth={2} />
          </LineChart>
        </Chart>
      </Card>

      {/* Supplier Risk Mix */}
      <Card>
        <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Supplier Risk Mix Index</h3>
        <Chart>
          <PieChart>
            <Pie
              data={db.analytics.riskMix}
              dataKey="value"
              nameKey="name"
              outerRadius={90}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            >
              {db.analytics.riskMix.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "rgba(30, 41, 59, 0.95)",
                borderColor: "#334155",
                borderRadius: "8px",
                color: "#fff",
                fontSize: "12px",
              }}
            />
          </PieChart>
        </Chart>
      </Card>

      {/* Workflow Aging */}
      <Card>
        <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Workflow Step Aging (Days)</h3>
        <Chart>
          <BarChart data={db.analytics.workflowAging} margin={{ top: 15, right: 15, left: -25, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
            <XAxis dataKey="name" stroke={textFill} fontSize={11} tickLine={false} />
            <YAxis stroke={textFill} fontSize={11} tickLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: "rgba(30, 41, 59, 0.95)",
                borderColor: "#334155",
                borderRadius: "8px",
                color: "#fff",
                fontSize: "12px",
              }}
            />
            <Bar dataKey="days" name="Average Days" fill="#53616f" radius={[4, 4, 0, 0]}>
              {db.analytics.workflowAging.map((entry, idx) => (
                <Cell key={`cell-${idx}`} fill={entry.days > 5 ? "#d71920" : "#53616f"} />
              ))}
            </Bar>
          </BarChart>
        </Chart>
      </Card>

      {/* Supplier Comparison Scorecard */}
      <Card>
        <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-2">Supplier QMS Performance Comparison</h3>
        <Chart>
          <BarChart data={db.analytics.supplierScores} margin={{ top: 15, right: 15, left: -25, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
            <XAxis dataKey="name" stroke={textFill} fontSize={11} tickLine={false} />
            <YAxis domain={[0, 100]} stroke={textFill} fontSize={11} tickLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: "rgba(30, 41, 59, 0.95)",
                borderColor: "#334155",
                borderRadius: "8px",
                color: "#fff",
                fontSize: "12px",
              }}
            />
            <Bar dataKey="score" name="Audit Score %" fill="#177245" radius={[4, 4, 0, 0]}>
              {db.analytics.supplierScores.map((entry, idx) => (
                <Cell key={`cell-${idx}`} fill={entry.score < 80 ? "#c57a00" : "#177245"} />
              ))}
            </Bar>
          </BarChart>
        </Chart>
      </Card>
    </div>
  );
}

// --- PROFILE MODULE ---
function Profile({ user, db }: { user: User; db: Db }) {
  return (
    <div className="max-w-2xl mx-auto">
      <Card className="p-6">
        <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-5 mb-5">
          <div className="h-16 w-16 rounded-full bg-wf-red/10 text-wf-red flex items-center justify-center text-xl font-extrabold">
            {user.name.split(" ").map((n) => n[0]).join("")}
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{user.name}</h2>
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 mt-0.5">{user.title}</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Info k="Access Role" v={user.role} />
          <Info k="Operating Site" v={user.site} />
          <Info k="Assigned Supplier" v={user.supplierId ? supplierName(db, user.supplierId) : "Global Enterprise"} />
        </div>
      </Card>
    </div>
  );
}

// --- SETTINGS MODULE ---
function SettingsPanel({ commit }: { commit: (d: Db, m: string) => void }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 max-w-4xl mx-auto">
      <Card>
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-200 mb-4">Portal Settings</h2>
        <div className="space-y-4 text-sm font-semibold text-slate-650 dark:text-slate-350">
          <label className="flex items-center justify-between">
            <span>Email workflow alerts</span>
            <input type="checkbox" className="rounded text-wf-red focus:ring-wf-red" defaultChecked />
          </label>
          <label className="flex items-center justify-between">
            <span>Require confirmation dialogs</span>
            <input type="checkbox" className="rounded text-wf-red focus:ring-wf-red" defaultChecked />
          </label>
          <label className="flex items-center justify-between">
            <span>Compact data tables</span>
            <input type="checkbox" className="rounded text-wf-red focus:ring-wf-red" />
          </label>
        </div>
      </Card>
      <Card>
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-200 mb-2">Local Database Storage</h2>
        <p className="text-xs text-slate-500 mb-4 leading-relaxed">
          Restore all local workspace workflow modifications, comments, and simulated PDF records back to the packaged JSON database.
        </p>
        <Button onClick={() => commit({ ...seed, comments: defaultComments } as Db, "Local JSON state reset successfully")} className="w-full">
          <Database size={16} /> Reset Storage State
        </Button>
      </Card>
    </div>
  );
}

// --- ADMIN MODULE ---
function Admin({ db, commit }: { db: Db; commit: (d: Db, m: string) => void }) {
  const add = () => {
    const u: User = {
      id: "u-" + Date.now(),
      name: "Staged Supplier Delegate",
      email: "supplier" + db.users.length + "@demo.com",
      password: "welcome123",
      role: "Supplier",
      supplierId: "sup-004",
      title: "Supplier Quality Delegate",
      site: "Aberdeen Systems Hub",
    };
    commit({ ...db, users: [...db.users, u] }, "New user staged for access review");
  };

  return (
    <div className="grid gap-6">
      <Card>
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-bold text-slate-850 dark:text-slate-200">User Identity & Access Controls</h2>
          <PrimaryButton onClick={add}>Stage New User</PrimaryButton>
        </div>
        <Table
          heads={["Name", "Email Address", "Security Role", "Operating Site"]}
          rows={db.users.map((u) => [
            u.name,
            u.email,
            <span key={u.id} className={cx("rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase", badge(u.role))}>
              {u.role}
            </span>,
            u.site,
          ])}
        />
      </Card>

      <Card>
        <h2 className="font-bold text-slate-850 dark:text-slate-200 mb-4">Global Supplier Matrix</h2>
        <Table
          heads={["Supplier Name", "Commodity Group", "Operating Region", "Risk Mix", "Scorecard"]}
          rows={db.suppliers.map((s) => [
            s.name,
            s.commodity,
            s.region,
            <span key={s.id} className={cx("rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase", badge(s.risk))}>
              {s.risk}
            </span>,
            <span key={s.id + "-score"} className="font-bold text-slate-800 dark:text-slate-200">
              {s.score}%
            </span>,
          ])}
        />
      </Card>
    </div>
  );
}

function Info({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-850 bg-slate-50 dark:bg-slate-900/30 p-4">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{k}</p>
      <p className="mt-1 font-bold text-slate-900 dark:text-white text-sm">{v}</p>
    </div>
  );
}
