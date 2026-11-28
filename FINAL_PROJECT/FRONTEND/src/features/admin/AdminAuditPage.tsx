import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Download, Search, ShieldCheck, User as UserIcon } from 'lucide-react';
import { downloadCsv, formatDateTime } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { PageReveal } from '@/features/components/MotionPrimitives';

export function AdminAuditPage() {
  const auditLog = useAppStore((s) => s.auditLog);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'farmer'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditLog.filter((entry) => {
      if (roleFilter !== 'all' && entry.actorRole !== roleFilter) return false;
      if (!q) return true;
      return (
        entry.actor.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.target.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q)
      );
    });
  }, [auditLog, query, roleFilter]);

  const handleExportCsv = () => {
    downloadCsv(
      'fertileaf-activity-audit.csv',
      ['Timestamp', 'Actor', 'Role', 'Action', 'Target', 'Details'],
      filtered.map((e) => [
        e.timestamp,
        e.actor,
        e.actorRole,
        e.action,
        e.target,
        e.details,
      ]),
    );
  };

  return (
    <PageReveal className="space-y-6">
      <div className="flex items-end justify-between border-b border-line pb-5">
        <div>
          <h1 className="font-display text-4xl text-ink">Activity & Audit Log</h1>
          <p className="text-sm text-muted mt-1">
            Chronological trail of account approvals, specimen diagnostics, feedback, and catalogue updates.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-control border border-line bg-paper px-4 py-2.5 text-sm font-semibold text-ink hover:border-leaf-600"
        >
          <Download className="h-4 w-4" />
          Export CSV ({filtered.length})
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by actor, action, crop, or details..."
            className="w-full rounded-control border border-line bg-paper pl-10 pr-4 py-2 text-sm"
          />
        </div>

        <div className="inline-flex rounded-control border border-line bg-mist p-1 text-xs font-semibold">
          {(['all', 'admin', 'farmer'] as const).map((r) => {
            const active = roleFilter === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`relative rounded-control px-3.5 py-1.5 capitalize transition-colors ${active ? 'text-white' : 'text-muted hover:text-ink'
                  }`}
              >
                {active && (
                  <motion.span
                    layoutId="audit-role-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 shadow-sm"
                  />
                )}
                <span className="relative z-10">{r === 'all' ? 'All Roles' : r}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Table */}
      <div className="harita-surface rounded-card border border-line bg-paper overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-mist/60 text-left text-xs uppercase text-muted">
            <tr>
              <th className="py-3 px-4">Timestamp</th>
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Target</th>
              <th className="py-3 px-4">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((entry) => (
              <tr key={entry.id} className="hover:bg-mist/40">
                <td className="py-3.5 px-4 text-xs text-muted whitespace-nowrap tabular-nums">
                  {formatDateTime(entry.timestamp)}
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${entry.actorRole === 'admin'
                        ? 'bg-leaf-600 text-white'
                        : 'bg-leaf-50 text-leaf-700'
                        }`}
                    >
                      {entry.actorRole === 'admin' ? (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      ) : (
                        <UserIcon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div>
                      <div className="font-semibold text-ink text-xs">{entry.actor}</div>
                      <div className="text-[11px] text-muted capitalize">{entry.actorRole}</div>
                    </div>
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <span
                    className={`rounded-chip border px-2.5 py-0.5 text-xs font-semibold ${/suspend|reject|remove|delete/i.test(entry.action)
                      ? 'border-red-200 bg-danger-50 text-danger'
                      : /approve|saved|updated|export/i.test(entry.action)
                        ? 'border-leaf-200 bg-leaf-50 text-leaf-700'
                        : 'border-line bg-mist text-ink'
                      }`}
                  >
                    {entry.action}
                  </span>
                </td>
                <td className="py-3.5 px-4 font-medium text-ink">{entry.target}</td>
                <td className="py-3.5 px-4 text-xs text-muted">{entry.details}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-10 text-center text-sm text-muted">
                  No audit events match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </PageReveal>
  );
}
