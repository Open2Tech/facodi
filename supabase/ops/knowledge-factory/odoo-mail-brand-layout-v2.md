# Odoo mail layout v2 — manual deployment / access pending

Instance: edu-facodi.odoo.com, company FACODI (id 1).

Observed 29 Nov 2026: 4016 and 4017 active, inherited notification views still use 900/590px original geometry and partial branding. Standalone invitation 2424 and reset 448 still use legacy layout. API connector refused arch_db write for 4016 ("website or page-linked views, without inheritance"); re-read confirmed no mutation. mail.template not exposed. Do not use server-action execution or other privilege bypass.

Files:
- odoo-mail-brand-layout-v2.json: exact before/after for 4016 and 4017.
- odoo-mail-brand-layout-v2-specialized.json: proposed inherited views for 2424 and 448 (no direct edits to base views).

Apply via permitted Odoo admin UI or an authorized connector supporting mail QWeb inheritance. For each existing view, read and compare the current arch_db against the backup before any edit. Stop on drift. For new views, search by key and parent; create only if absent. Maintain extension mode and priority 90. Keep native base views, mail routing, subjects, language, CTA URLs, tokens, sender, unsubscribe and signatures. These are proposed visual changes, not applied production state.

Before deploying: verify XML parsing and XPath matches against current combined parent views including invite, multi-invite, responsible signature, Knowledge, Spreadsheet and Sign extensions. Test PT/EN preview, normal and no-button notification, discussion, course invite, reset password, and other company fallback. Test mobile 320px and desktop widths, Gmail/Outlook rendering; confirm dynamic links and unsubscribe. Do not send actual messages without a controlled test recipient. If inherited view validation fails, leave it unchanged. For existing views restore exact before arch_db if rollback is needed; for new views deactivate them. Separate native mail.template body_html and all standalone templates remain out of scope until inspected with supported access.

No live deployment or mail send in this round.