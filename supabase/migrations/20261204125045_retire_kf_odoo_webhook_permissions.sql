-- Retire only the two disabled Odoo webhook operations. Historical data remains intact.
revoke execute on function facodi.kf_receive_editorial_receipt(text, jsonb), facodi.kf_release_bom_revision(text, jsonb) from service_role;
