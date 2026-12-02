import { activityStatusTone } from "@/lib/activity-status";
import type { ActivityEntry } from "@/lib/carts-api";
import { BrowserTime } from "../ui/BrowserTime";
import { Status } from "../ui/Status";

export function ActivityTable({ entries }: { entries: ActivityEntry[] }) {
  if (!entries.length) return <p className="muted">Nothing yet.</p>;

  return (
    <div className="table-scroll activity-table">
      <table className="table">
        <thead>
          <tr>
            <th>When</th>
            <th>Agent</th>
            <th>Request</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {entries.slice(0, 50).map((e) => (
            <tr key={e.id}>
              <td className="nowrap"><BrowserTime iso={e.at} /></td>
              <td>
                <code>{e.agent}</code>
              </td>
              <td>
                <code>
                  {e.method} {e.path}
                </code>
              </td>
              <td>
                <Status tone={activityStatusTone(e.status, e.outcome)}>
                  {e.status} {e.outcome}
                </Status>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
