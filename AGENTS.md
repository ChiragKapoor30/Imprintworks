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

## Storefront access
- Keep owner tools in a distinct owner page; use authenticated role reads for display and database row-level policies as the authority, so client-side checks never grant access.

## Stamp customization
- Use shared numeric text-size normalization for preview and orders, mapping legacy labels and retaining original line numbers so blank lines do not mislabel order details.
- Render each impression line with Drei's original default typeface and fit measured glyph bounds within its face/row so size changes never wrap or overflow.
- Report fitting from the rendered glyph measurements to the customizer so reduction hints reflect the actual face and row constraints, not character-count estimates.
- Share row geometry and measured fitting between the orthographic impression editor and 3D model; use bounded row-relative nudges to prevent line collisions, and derive auto-fit sizes from measured capacity.
- Keep line formatting normalization and order descriptions in the stamp-text module, and preserve explicit line numbers through add/remove and cart persistence.
