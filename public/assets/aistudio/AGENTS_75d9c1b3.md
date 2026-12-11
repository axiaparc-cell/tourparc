<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- All app pages live under the `_authenticated` layout (client-only, redirects to `/auth`); only `/auth` and `/reset-password` are public — fleet data is private to signed-in team members.
- Access is enforced by database row rules using roles in `user_roles` (`admin` = fleet manager, `driver`), never by hiding UI alone; new sign-ups get `driver`, the first account ever also gets `admin`.
- Inspection rounds belong to their creator (`created_by`); drivers see their own, admins see all — keep this when adding report features.
- Checklist points live in `src/lib/control-points.ts`; round outcome rules live in `src/lib/inspection.ts` with tests next to it.
- Anomaly photos live in the private `inspection-photos` bucket under `<report_id>/<item_id>/…`; storage rules reuse report access (`can_access_report`), and items keep the paths in `photos`. Delete a report's photos before the report row.
- PDF reports are generated in the browser (`src/lib/report-pdf.ts`) and always list every checked point, notes and photos.
- Trailers (`Remorque`, `Semi-remorque`) get their own checklist via `controlPointsFor(vehicle_type)`.
