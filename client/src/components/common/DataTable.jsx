/**
 * Reusable responsive data table with loading, empty state, and column renderers.
 */
export default function DataTable({
  columns,
  data = [],
  loading = false,
  emptyTitle = "No records found",
  emptyMessage = "There are no matching items to display right now.",
  keyExtractor = (row, idx) => row.id || idx,
  variant = "default",
}) {
  const isEmerald = variant === "emerald";

  if (loading) {
    return (
      <div
        className={`border bg-white p-8 text-center ${
          isEmerald
            ? "rounded-3xl border-emerald-950/5 shadow-xs"
            : "rounded-xl border-slate-200"
        }`}
      >
        <div
          className={`mx-auto h-7 w-7 animate-spin rounded-full border-2 border-t-transparent ${
            isEmerald ? "border-[#13352b]" : "border-blue-600"
          }`}
        />
        <p className="mt-3 text-sm font-medium text-slate-500">Loading records...</p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div
        className={`border border-dashed bg-white px-6 py-10 text-center ${
          isEmerald
            ? "rounded-3xl border-emerald-950/15"
            : "rounded-xl border-slate-300"
        }`}
      >
        <p className="text-sm font-semibold text-slate-800">{emptyTitle}</p>
        <p className="mt-1 text-xs text-slate-500">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden border bg-white shadow-xs ${
        isEmerald ? "rounded-3xl border-emerald-950/5" : "rounded-xl border-slate-200"
      }`}
    >
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead
            className={`text-xs font-semibold uppercase tracking-wider ${
              isEmerald
                ? "bg-[#f3f8f5] text-[#13352b]"
                : "bg-slate-50 text-slate-600"
            }`}
          >
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key || col.header}
                  className={`px-4 py-3.5 whitespace-nowrap ${col.headerClassName || ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
            {data.map((row, idx) => (
              <tr
                key={keyExtractor(row, idx)}
                className={`transition ${
                  isEmerald ? "hover:bg-[#f2f8f4]" : "hover:bg-blue-50/40"
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key || col.header}
                    className={`px-4 py-3.5 align-middle ${col.cellClassName || ""}`}
                  >
                    {col.render ? col.render(row) : row[col.accessor]}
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
