-- Disposable schema-only snapshot of five relevant FACODI tables, 2026-12-01.

-- Generated from pg_catalog and information_schema; no production rows or user identities.

-- Never deploy to a hosted database. Requires synthetic auth fixture.

create function auth.jwt() returns jsonb language sql stable set search_path='' as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;

revoke all on function auth.jwt() from public;

grant execute on function auth.jwt() to authenticated,anon;

CREATE OR REPLACE FUNCTION facodi.is_facodi_editor()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_temp'
AS $function$
  select coalesce(((auth.jwt() -> 'app_metadata' ->> 'role') = any (array['editor', 'admin'])), false);
$function$;

CREATE OR REPLACE FUNCTION facodi.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'facodi', 'pg_temp'
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

create table facodi."learning_objects" (
  "id" uuid default gen_random_uuid() not null,
  "object_type" text not null,
  "title" text not null,
  "slug" text not null,
  "description" text,
  "objectives" jsonb default '[]'::jsonb not null,
  "keywords" text[] default '{}'::text[] not null,
  "tags" text[] default '{}'::text[] not null,
  "language" text default 'und'::text not null,
  "status" text default 'draft'::text not null,
  "published" boolean default false not null,
  "source_type" text default 'manual'::text not null,
  "source_url" text,
  "source_id" text,
  "metadata" jsonb default '{}'::jsonb not null,
  "created_by" uuid,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  constraint "learning_objects_object_type_check" CHECK ((object_type = ANY (ARRAY['video'::text, 'playlist'::text, 'collection'::text, 'module'::text, 'course'::text, 'curricular_unit'::text, 'document'::text, 'book'::text, 'chapter'::text, 'topic'::text, 'competency'::text, 'learning_outcome'::text, 'odoo_course'::text, 'odoo_slide'::text, 'external_resource'::text]))),
  constraint "learning_objects_pkey" PRIMARY KEY (id),
  constraint "learning_objects_slug_not_blank" CHECK ((length(btrim(slug)) > 0)),
  constraint "learning_objects_source_type_check" CHECK ((source_type = ANY (ARRAY['manual'::text, 'youtube'::text, 'odoo'::text, 'public'::text, 'tube'::text, 'document'::text, 'import'::text, 'generated'::text, 'external'::text]))),
  constraint "learning_objects_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'processing'::text, 'published'::text, 'archived'::text, 'failed'::text]))),
  constraint "learning_objects_title_not_blank" CHECK ((length(btrim(title)) > 0))
);

create table facodi."courses" (
  "id" uuid default gen_random_uuid() not null,
  "learning_object_id" uuid,
  "code" text,
  "external_source" text default 'manual'::text not null,
  "external_id" text,
  "slug" text not null,
  "title" text not null,
  "normalized_title" text,
  "summary" text,
  "description_html" text,
  "degree_type" text,
  "language" text default 'pt'::text,
  "school" text,
  "source_url" text,
  "plan_url" text,
  "status" text default 'draft'::text not null,
  "published" boolean default false not null,
  "metadata" jsonb default '{}'::jsonb not null,
  "synced_at" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  "institution" text,
  "ects_total" numeric(7,2),
  "duration_semesters" smallint,
  constraint "courses_learning_object_id_key" UNIQUE (learning_object_id),
  constraint "courses_pkey" PRIMARY KEY (id),
  constraint "courses_slug_key" UNIQUE (slug),
  constraint "courses_slug_not_blank" CHECK ((length(btrim(slug)) > 0)),
  constraint "courses_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'archived'::text]))),
  constraint "courses_title_not_blank" CHECK ((length(btrim(title)) > 0))
);

create table facodi."curricular_units" (
  "id" uuid default gen_random_uuid() not null,
  "learning_object_id" uuid,
  "course_id" uuid not null,
  "code" text,
  "external_source" text default 'manual'::text not null,
  "external_id" text,
  "slug" text,
  "title" text not null,
  "normalized_title" text,
  "summary" text,
  "description_html" text,
  "year" integer,
  "semester" integer,
  "ects" numeric(5,2),
  "position" integer,
  "language" text default 'pt'::text,
  "source_url" text,
  "plan_url" text,
  "status" text default 'draft'::text not null,
  "published" boolean default false not null,
  "metadata" jsonb default '{}'::jsonb not null,
  "synced_at" timestamp with time zone,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  constraint "curricular_units_ects_check" CHECK (((ects IS NULL) OR (ects >= (0)::numeric))),
  constraint "curricular_units_learning_object_id_key" UNIQUE (learning_object_id),
  constraint "curricular_units_pkey" PRIMARY KEY (id),
  constraint "curricular_units_semester_check" CHECK (((semester IS NULL) OR (semester > 0))),
  constraint "curricular_units_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'archived'::text]))),
  constraint "curricular_units_title_not_blank" CHECK ((length(btrim(title)) > 0)),
  constraint "curricular_units_year_check" CHECK (((year IS NULL) OR (year > 0))),
  constraint "facodi_curricular_units_course_id_id_key" UNIQUE (course_id, id)
);

create table facodi."learning_object_relations" (
  "id" uuid default gen_random_uuid() not null,
  "parent_object_id" uuid not null,
  "child_object_id" uuid not null,
  "relation_type" text not null,
  "position" integer,
  "weight" numeric(8,4),
  "confidence_score" numeric(5,4),
  "created_by_mechanism" text,
  "metadata" jsonb default '{}'::jsonb not null,
  "created_by" uuid,
  "created_at" timestamp with time zone default now() not null,
  "updated_at" timestamp with time zone default now() not null,
  constraint "learning_object_relations_confidence_check" CHECK (((confidence_score IS NULL) OR ((confidence_score >= (0)::numeric) AND (confidence_score <= (1)::numeric)))),
  constraint "learning_object_relations_not_self" CHECK ((parent_object_id <> child_object_id)),
  constraint "learning_object_relations_pkey" PRIMARY KEY (id),
  constraint "learning_object_relations_type_check" CHECK ((relation_type = ANY (ARRAY['contains'::text, 'belongs_to'::text, 'prerequisite_of'::text, 'similar_to'::text, 'generated_from'::text, 'recommended_for'::text, 'correlates_with'::text, 'explains'::text, 'extends'::text, 'summarizes'::text, 'maps_to_odoo'::text]))),
  constraint "learning_object_relations_unique" UNIQUE (parent_object_id, child_object_id, relation_type),
  constraint "learning_object_relations_weight_check" CHECK (((weight IS NULL) OR (weight >= (0)::numeric)))
);

create table facodi."course_editorial_review_decisions" (
  "id" uuid default gen_random_uuid() not null,
  "course_id" uuid not null,
  "issue_key" text not null,
  "target_object_id" uuid not null,
  "issue_kind" text not null,
  "decision" text not null,
  "review_note" text not null,
  "reviewed_by" uuid not null,
  "reviewed_at" timestamp with time zone default now() not null,
  "metadata" jsonb default '{}'::jsonb not null,
  constraint "course_editorial_review_decisions_decision_check" CHECK ((decision = ANY (ARRAY['editorial_verified'::text, 'revision_required'::text, 'not_suitable'::text]))),
  constraint "course_editorial_review_decisions_issue_key_check" CHECK ((((length(issue_key) >= 10) AND (length(issue_key) <= 200)) AND (issue_key ~~ 'ifes-admin26:%'::text))),
  constraint "course_editorial_review_decisions_issue_kind_check" CHECK ((issue_kind = ANY (ARRAY['study_module'::text, 'editorial_playlist'::text, 'external_reading'::text, 'curriculum_discrepancy'::text, 'creator_video'::text, 'study_guide'::text]))),
  constraint "course_editorial_review_decisions_pkey" PRIMARY KEY (id),
  constraint "course_editorial_review_decisions_review_note_check" CHECK (((length(btrim(review_note)) >= 8) AND (length(btrim(review_note)) <= 2000)))
);

alter table facodi."course_editorial_review_decisions" add constraint "course_editorial_review_decisions_course_id_fkey" FOREIGN KEY (course_id) REFERENCES facodi.courses(id) ON DELETE CASCADE;

alter table facodi."course_editorial_review_decisions" add constraint "course_editorial_review_decisions_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE RESTRICT;

alter table facodi."course_editorial_review_decisions" add constraint "course_editorial_review_decisions_target_object_id_fkey" FOREIGN KEY (target_object_id) REFERENCES facodi.learning_objects(id) ON DELETE CASCADE;

alter table facodi."course_editorial_review_decisions" enable row level security;

alter table facodi."courses" add constraint "courses_learning_object_id_fkey" FOREIGN KEY (learning_object_id) REFERENCES facodi.learning_objects(id) ON DELETE SET NULL;

alter table facodi."courses" enable row level security;

CREATE TRIGGER courses_set_updated_at BEFORE UPDATE ON facodi.courses FOR EACH ROW EXECUTE FUNCTION facodi.set_updated_at();

alter table facodi."curricular_units" add constraint "curricular_units_course_id_fkey" FOREIGN KEY (course_id) REFERENCES facodi.courses(id) ON DELETE CASCADE;

alter table facodi."curricular_units" add constraint "curricular_units_learning_object_id_fkey" FOREIGN KEY (learning_object_id) REFERENCES facodi.learning_objects(id) ON DELETE SET NULL;

alter table facodi."curricular_units" enable row level security;

CREATE TRIGGER curricular_units_set_updated_at BEFORE UPDATE ON facodi.curricular_units FOR EACH ROW EXECUTE FUNCTION facodi.set_updated_at();

alter table facodi."learning_object_relations" add constraint "learning_object_relations_child_object_id_fkey" FOREIGN KEY (child_object_id) REFERENCES facodi.learning_objects(id) ON DELETE CASCADE;

alter table facodi."learning_object_relations" add constraint "learning_object_relations_parent_object_id_fkey" FOREIGN KEY (parent_object_id) REFERENCES facodi.learning_objects(id) ON DELETE CASCADE;

alter table facodi."learning_object_relations" enable row level security;

CREATE TRIGGER learning_object_relations_set_updated_at BEFORE UPDATE ON facodi.learning_object_relations FOR EACH ROW EXECUTE FUNCTION facodi.set_updated_at();

alter table facodi."learning_objects" enable row level security;

CREATE TRIGGER learning_objects_set_updated_at BEFORE UPDATE ON facodi.learning_objects FOR EACH ROW EXECUTE FUNCTION facodi.set_updated_at();

CREATE INDEX course_editorial_review_decisions_target_idx ON facodi.course_editorial_review_decisions USING btree (target_object_id, reviewed_at DESC);

CREATE INDEX course_editorial_review_decisions_course_idx ON facodi.course_editorial_review_decisions USING btree (course_id, issue_key, reviewed_at DESC);

CREATE INDEX course_editorial_review_decisions_reviewer_idx ON facodi.course_editorial_review_decisions USING btree (reviewed_by);

CREATE UNIQUE INDEX courses_code_key ON facodi.courses USING btree (code) WHERE (code IS NOT NULL);

CREATE UNIQUE INDEX courses_external_key ON facodi.courses USING btree (external_source, external_id) WHERE (external_id IS NOT NULL);

CREATE INDEX courses_learning_object_id_idx ON facodi.courses USING btree (learning_object_id);

CREATE UNIQUE INDEX curricular_units_course_code_key ON facodi.curricular_units USING btree (course_id, code) WHERE (code IS NOT NULL);

CREATE UNIQUE INDEX curricular_units_external_key ON facodi.curricular_units USING btree (external_source, external_id) WHERE (external_id IS NOT NULL);

CREATE INDEX curricular_units_course_id_idx ON facodi.curricular_units USING btree (course_id, year, semester, "position");

CREATE INDEX curricular_units_learning_object_id_idx ON facodi.curricular_units USING btree (learning_object_id);

CREATE INDEX facodi_curricular_units_object_text_idx ON facodi.curricular_units USING btree (((learning_object_id)::text));

CREATE INDEX learning_object_relations_parent_idx ON facodi.learning_object_relations USING btree (parent_object_id, relation_type, "position");

CREATE INDEX learning_object_relations_child_idx ON facodi.learning_object_relations USING btree (child_object_id, relation_type);

CREATE INDEX learning_object_relations_metadata_gin_idx ON facodi.learning_object_relations USING gin (metadata);

CREATE INDEX facodi_relations_approved_donor_text_idx ON facodi.learning_object_relations USING btree (((parent_object_id)::text), child_object_id) WHERE ((relation_type = 'contains'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text));

CREATE UNIQUE INDEX learning_objects_type_slug_key ON facodi.learning_objects USING btree (object_type, slug);

CREATE UNIQUE INDEX learning_objects_source_key ON facodi.learning_objects USING btree (source_type, source_id) WHERE (source_id IS NOT NULL);

CREATE INDEX learning_objects_type_status_idx ON facodi.learning_objects USING btree (object_type, status, published);

CREATE INDEX learning_objects_language_idx ON facodi.learning_objects USING btree (language);

CREATE INDEX learning_objects_created_by_idx ON facodi.learning_objects USING btree (created_by);

CREATE INDEX learning_objects_metadata_gin_idx ON facodi.learning_objects USING gin (metadata);

CREATE INDEX facodi_public_learning_search_gin ON facodi.learning_objects USING gin (to_tsvector('simple'::regconfig, ((COALESCE(title, ''::text) || ' '::text) || COALESCE(description, ''::text)))) WHERE ((published = true) AND (status = 'active'::text));

CREATE INDEX facodi_learning_objects_slug_idx ON facodi.learning_objects USING btree (slug);

grant INSERT on facodi."course_editorial_review_decisions" to "authenticated";

grant SELECT on facodi."course_editorial_review_decisions" to "authenticated";

grant DELETE on facodi."courses" to "anon";

grant INSERT on facodi."courses" to "anon";

grant SELECT on facodi."courses" to "anon";

grant UPDATE on facodi."courses" to "anon";

grant DELETE on facodi."courses" to "authenticated";

grant INSERT on facodi."courses" to "authenticated";

grant SELECT on facodi."courses" to "authenticated";

grant UPDATE on facodi."courses" to "authenticated";

grant DELETE on facodi."courses" to "service_role";

grant INSERT on facodi."courses" to "service_role";

grant REFERENCES on facodi."courses" to "service_role";

grant SELECT on facodi."courses" to "service_role";

grant TRIGGER on facodi."courses" to "service_role";

grant TRUNCATE on facodi."courses" to "service_role";

grant UPDATE on facodi."courses" to "service_role";

grant DELETE on facodi."curricular_units" to "anon";

grant INSERT on facodi."curricular_units" to "anon";

grant SELECT on facodi."curricular_units" to "anon";

grant UPDATE on facodi."curricular_units" to "anon";

grant DELETE on facodi."curricular_units" to "authenticated";

grant INSERT on facodi."curricular_units" to "authenticated";

grant SELECT on facodi."curricular_units" to "authenticated";

grant UPDATE on facodi."curricular_units" to "authenticated";

grant DELETE on facodi."curricular_units" to "service_role";

grant INSERT on facodi."curricular_units" to "service_role";

grant REFERENCES on facodi."curricular_units" to "service_role";

grant SELECT on facodi."curricular_units" to "service_role";

grant TRIGGER on facodi."curricular_units" to "service_role";

grant TRUNCATE on facodi."curricular_units" to "service_role";

grant UPDATE on facodi."curricular_units" to "service_role";

grant DELETE on facodi."learning_object_relations" to "anon";

grant INSERT on facodi."learning_object_relations" to "anon";

grant SELECT on facodi."learning_object_relations" to "anon";

grant UPDATE on facodi."learning_object_relations" to "anon";

grant DELETE on facodi."learning_object_relations" to "authenticated";

grant INSERT on facodi."learning_object_relations" to "authenticated";

grant SELECT on facodi."learning_object_relations" to "authenticated";

grant UPDATE on facodi."learning_object_relations" to "authenticated";

grant DELETE on facodi."learning_object_relations" to "service_role";

grant INSERT on facodi."learning_object_relations" to "service_role";

grant REFERENCES on facodi."learning_object_relations" to "service_role";

grant SELECT on facodi."learning_object_relations" to "service_role";

grant TRIGGER on facodi."learning_object_relations" to "service_role";

grant TRUNCATE on facodi."learning_object_relations" to "service_role";

grant UPDATE on facodi."learning_object_relations" to "service_role";

grant DELETE on facodi."learning_objects" to "anon";

grant INSERT on facodi."learning_objects" to "anon";

grant SELECT on facodi."learning_objects" to "anon";

grant UPDATE on facodi."learning_objects" to "anon";

grant DELETE on facodi."learning_objects" to "authenticated";

grant INSERT on facodi."learning_objects" to "authenticated";

grant SELECT on facodi."learning_objects" to "authenticated";

grant UPDATE on facodi."learning_objects" to "authenticated";

grant DELETE on facodi."learning_objects" to "service_role";

grant INSERT on facodi."learning_objects" to "service_role";

grant REFERENCES on facodi."learning_objects" to "service_role";

grant SELECT on facodi."learning_objects" to "service_role";

grant TRIGGER on facodi."learning_objects" to "service_role";

grant TRUNCATE on facodi."learning_objects" to "service_role";

grant UPDATE on facodi."learning_objects" to "service_role";

create policy "facodi_editor_insert_course_reviews" on facodi."course_editorial_review_decisions" as PERMISSIVE for INSERT to "authenticated" with check (((reviewed_by = ( SELECT auth.uid() AS uid)) AND ( SELECT facodi.is_facodi_editor() AS is_facodi_editor) AND (course_id = (md5('facodi:ifes:cariacica:administracao:2026:course:record'::text))::uuid) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects target
  WHERE ((target.id = course_editorial_review_decisions.target_object_id) AND (((course_editorial_review_decisions.issue_kind = 'study_module'::text) AND (target.object_type = 'module'::text) AND (course_editorial_review_decisions.issue_key = ('ifes-admin26:module:'::text || target.slug)) AND ((target.metadata ->> 'batch'::text) = ANY (ARRAY['facodi_ifes_adm26_public_practical_learning_20261115'::text, 'facodi_ifes_adm26_interdisciplinary_20261115'::text]))) OR ((course_editorial_review_decisions.issue_kind = 'editorial_playlist'::text) AND (target.object_type = 'playlist'::text) AND (course_editorial_review_decisions.issue_key = ('ifes-admin26:playlist:'::text || target.slug)) AND (((target.metadata ->> 'batch'::text) = 'facodi_ifes_admin26_playlists_20261115'::text) OR ((target.metadata ->> 'curation_batch'::text) = 'facodi_ifes_2026_three_edu_channels_playlist_curation_20261115'::text))) OR ((course_editorial_review_decisions.issue_kind = 'external_reading'::text) AND (target.object_type = 'external_resource'::text) AND (course_editorial_review_decisions.issue_key = ('ifes-admin26:reading:'::text || target.source_id)) AND (((target.metadata ->> 'batch'::text) = ANY (ARRAY['facodi_ifes_admin_2026_brazil_res_v2'::text, 'facodi_ifes_adm26_fiscal_2026_rfb_sources'::text])) OR (target.source_id ~~ 'ifes-admin2026-%'::text))) OR ((course_editorial_review_decisions.issue_kind = 'curriculum_discrepancy'::text) AND (target.id = (md5('facodi:ifes:cariacica:administracao:2026:course'::text))::uuid) AND (target.object_type = 'course'::text) AND (course_editorial_review_decisions.issue_key = ANY (ARRAY['ifes-admin26:source:optional-internship-hours'::text, 'ifes-admin26:source:economia-hours'::text]))) OR ((course_editorial_review_decisions.issue_kind = 'creator_video'::text) AND (target.object_type = 'video'::text) AND target.published AND (course_editorial_review_decisions.issue_key = ('ifes-admin26:video:'::text || (target.metadata ->> 'youtube_video_id'::text))) AND ((target.metadata ->> 'curation_batch'::text) = 'facodi_ifes_2026_three_edu_channels_20261115'::text)) OR ((course_editorial_review_decisions.issue_kind = 'study_guide'::text) AND (target.object_type = 'document'::text) AND target.published AND (course_editorial_review_decisions.issue_key = ('ifes-admin26:guide:'::text || target.slug)) AND ((target.metadata ->> 'curation_batch'::text) = 'facodi_ifes_2026_three_edu_channels_original_study_guides_20261115'::text))))))));

create policy "facodi_editor_read_course_reviews" on facodi."course_editorial_review_decisions" as PERMISSIVE for SELECT to "authenticated" using (( SELECT facodi.is_facodi_editor() AS is_facodi_editor));

create policy "editor_manage_courses" on facodi."courses" as PERMISSIVE for ALL to "authenticated" using (( SELECT facodi.is_facodi_editor() AS is_facodi_editor)) with check (( SELECT facodi.is_facodi_editor() AS is_facodi_editor));

create policy "public_read_published_courses" on facodi."courses" as PERMISSIVE for SELECT to "anon","authenticated" using (((published IS TRUE) AND (status = 'active'::text)));

create policy "editor_manage_curricular_units" on facodi."curricular_units" as PERMISSIVE for ALL to "authenticated" using (( SELECT facodi.is_facodi_editor() AS is_facodi_editor)) with check (( SELECT facodi.is_facodi_editor() AS is_facodi_editor));

create policy "public_read_units_for_published_courses" on facodi."curricular_units" as PERMISSIVE for SELECT to "anon","authenticated" using (((published IS TRUE) AND (status = 'active'::text) AND (EXISTS ( SELECT 1
   FROM facodi.courses c
  WHERE ((c.id = curricular_units.course_id) AND (c.published IS TRUE) AND (c.status = 'active'::text))))));

create policy "editor_manage_learning_object_relations" on facodi."learning_object_relations" as PERMISSIVE for ALL to "authenticated" using (( SELECT facodi.is_facodi_editor() AS is_facodi_editor)) with check (( SELECT facodi.is_facodi_editor() AS is_facodi_editor));

create policy "facodi_public_external_reading_relations" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'contains'::text) AND (created_by_mechanism = 'verified_external_reading_curation'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'external_landing_page'::text) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects p
  WHERE ((p.id = learning_object_relations.parent_object_id) AND p.published AND (p.status = ANY (ARRAY['active'::text, 'published'::text])) AND (p.object_type = 'curricular_unit'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects child
  WHERE ((child.id = learning_object_relations.child_object_id) AND child.published AND (child.status = ANY (ARRAY['active'::text, 'published'::text])) AND (child.object_type = 'external_resource'::text))))));

create policy "facodi_public_read_curated_module_correlations" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'correlates_with'::text) AND (created_by_mechanism = 'editorial_module_graph_20261115'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'module_cross_discipline_curation'::text) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects src
  WHERE ((src.id = learning_object_relations.parent_object_id) AND (src.object_type = 'module'::text) AND (src.status = 'active'::text) AND src.published))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects dst
  WHERE ((dst.id = learning_object_relations.child_object_id) AND (dst.object_type = 'module'::text) AND (dst.status = 'active'::text) AND dst.published)))));

create policy "facodi_public_read_curated_module_prerequisites" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'prerequisite_of'::text) AND (created_by_mechanism = 'editorial_module_graph_20261115'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'module_content_progression'::text) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects source
  WHERE ((source.id = learning_object_relations.parent_object_id) AND (source.object_type = 'module'::text) AND (source.published IS TRUE) AND (source.status = 'active'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects target
  WHERE ((target.id = learning_object_relations.child_object_id) AND (target.object_type = 'module'::text) AND (target.published IS TRUE) AND (target.status = 'active'::text))))));

create policy "facodi_public_read_curricular_reuse_playlists" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'contains'::text) AND ((created_by_mechanism = 'curricular_content_reuse_v1'::text) AND ((metadata ->> 'basis'::text) = ANY (ARRAY['same_institution_code_title'::text, 'reviewed_shared_curricular_topics'::text])) AND (EXISTS ( SELECT 1
   FROM (((((facodi.curricular_units tu
     JOIN facodi.courses tc ON ((tc.id = tu.course_id)))
     JOIN facodi.curricular_units du ON (((du.learning_object_id)::text = (learning_object_relations.metadata ->> 'donor_object_id'::text))))
     JOIN facodi.courses dc ON ((dc.id = du.course_id)))
     JOIN facodi.learning_objects tp ON ((tp.id = tu.learning_object_id)))
     JOIN facodi.learning_objects dp ON ((dp.id = du.learning_object_id)))
  WHERE ((tu.learning_object_id = learning_object_relations.parent_object_id) AND (du.id <> tu.id) AND (tu.code = (learning_object_relations.metadata ->> 'target_unit_code'::text)) AND (du.code = (learning_object_relations.metadata ->> 'donor_unit_code'::text)) AND (dc.slug = (learning_object_relations.metadata ->> 'donor_course'::text)) AND (lower(btrim(tu.title)) = lower(btrim(du.title))) AND (NULLIF(btrim(tc.institution), ''::text) IS NOT NULL) AND (tc.institution = dc.institution) AND (((learning_object_relations.metadata ->> 'basis'::text) = 'reviewed_shared_curricular_topics'::text) OR (tu.code = du.code)) AND tu.published AND du.published AND tc.published AND dc.published AND tp.published AND dp.published AND (tu.status = 'active'::text) AND (du.status = 'active'::text) AND (tc.status = 'active'::text) AND (dc.status = 'active'::text) AND (tp.status = 'active'::text) AND (dp.status = 'active'::text))))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects child
  WHERE ((child.id = learning_object_relations.child_object_id) AND (child.object_type = ANY (ARRAY['playlist'::text, 'module'::text, 'document'::text, 'external_resource'::text])) AND child.published AND (child.status = 'active'::text))))));

create policy "facodi_public_read_editor_approved_playlist_links" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'contains'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'playlist_item_editorial_approval'::text) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects p
  WHERE ((p.id = learning_object_relations.parent_object_id) AND (p.object_type = 'curricular_unit'::text) AND p.published AND (p.status = 'active'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects c
  WHERE ((c.id = learning_object_relations.child_object_id) AND (c.object_type = 'video'::text) AND c.published AND (c.status = 'active'::text))))));

create policy "facodi_public_read_kf_approved_community_links" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'contains'::text) AND (created_by_mechanism = 'knowledge_factory'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'community_course_release'::text) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects p
  WHERE ((p.id = learning_object_relations.parent_object_id) AND p.published AND (p.status = ANY (ARRAY['active'::text, 'published'::text])) AND (p.object_type = ANY (ARRAY['collection'::text, 'module'::text])) AND ((p.metadata ->> 'editorial_batch'::text) = 'facodi-kf-mrp19-20261126'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects c
  WHERE ((c.id = learning_object_relations.child_object_id) AND c.published AND (c.status = ANY (ARRAY['active'::text, 'published'::text])) AND (c.object_type = ANY (ARRAY['module'::text, 'document'::text, 'video'::text])) AND ((c.metadata ->> 'editorial_batch'::text) = 'facodi-kf-mrp19-20261126'::text))))));

create policy "facodi_public_read_kf_curated_original_references" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'contains'::text) AND (created_by_mechanism = 'kf_curation_release_v1'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'kf_curated_original_reference'::text) AND ((metadata ->> 'publication_scope'::text) = 'original_youtube_reference'::text) AND (COALESCE((metadata ->> 'kf_release_receipt_id'::text), ''::text) ~ '^[0-9a-f-]{36}$'::text) AND (EXISTS ( SELECT 1
   FROM ((facodi.learning_objects p
     JOIN facodi.curricular_units u ON ((u.learning_object_id = p.id)))
     JOIN facodi.courses c ON ((c.id = u.course_id)))
  WHERE ((p.id = learning_object_relations.parent_object_id) AND p.published AND (p.status = 'active'::text) AND (p.object_type = 'curricular_unit'::text) AND u.published AND (u.status = 'active'::text) AND c.published AND (c.status = 'active'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects o
  WHERE ((o.id = learning_object_relations.child_object_id) AND o.published AND (o.status = 'active'::text) AND (o.object_type = 'video'::text) AND (o.source_url = ('https://www.youtube.com/watch?v='::text || o.source_id)))))));

create policy "facodi_public_read_kf_quality19_approved_links" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'contains'::text) AND (created_by_mechanism = 'knowledge_factory'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND ((metadata ->> 'review_scope'::text) = 'community_course_release'::text) AND (EXISTS ( SELECT 1
   FROM (facodi.learning_objects p
     JOIN facodi.learning_objects c ON ((c.id = learning_object_relations.child_object_id)))
  WHERE ((p.id = learning_object_relations.parent_object_id) AND p.published AND c.published AND (p.status = ANY (ARRAY['active'::text, 'published'::text])) AND (c.status = ANY (ARRAY['active'::text, 'published'::text])) AND ((p.metadata ->> 'editorial_batch'::text) = 'facodi-kf-quality19-20261127'::text) AND ((c.metadata ->> 'editorial_batch'::text) = 'facodi-kf-quality19-20261127'::text) AND (p.language = c.language) AND (((p.object_type = 'collection'::text) AND (c.object_type = 'module'::text)) OR ((p.object_type = 'module'::text) AND (c.object_type = 'document'::text))))))));

create policy "facodi_public_read_published_educational_links" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'contains'::text) AND ((created_by_mechanism = 'structured_catalog_import'::text) OR (((metadata ->> 'review_status'::text) = 'approved'::text) AND (((metadata ->> 'review_scope'::text) = 'title_and_channel_only'::text) OR (created_by_mechanism = 'existing_public_playlist_mapping'::text)))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects p
  WHERE ((p.id = learning_object_relations.parent_object_id) AND (p.published = true) AND (p.status = ANY (ARRAY['active'::text, 'published'::text]))))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects ch
  WHERE ((ch.id = learning_object_relations.child_object_id) AND (ch.published = true) AND (ch.status = ANY (ARRAY['active'::text, 'published'::text])))))));

create policy "facodi_public_read_reviewed_suggestion_links" on facodi."learning_object_relations" as PERMISSIVE for SELECT to "anon","authenticated" using (((relation_type = 'contains'::text) AND (created_by_mechanism = 'resource_suggestion_review'::text) AND ((metadata ->> 'review_status'::text) = 'approved'::text) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects p
  WHERE ((p.id = learning_object_relations.parent_object_id) AND (p.object_type = 'curricular_unit'::text) AND p.published AND (p.status = ANY (ARRAY['active'::text, 'published'::text]))))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects ch
  WHERE ((ch.id = learning_object_relations.child_object_id) AND ch.published AND (ch.status = ANY (ARRAY['active'::text, 'published'::text])))))));

create policy "editor_manage_learning_objects" on facodi."learning_objects" as PERMISSIVE for ALL to "authenticated" using (( SELECT facodi.is_facodi_editor() AS is_facodi_editor)) with check (( SELECT facodi.is_facodi_editor() AS is_facodi_editor));

create policy "public_read_published_learning_objects" on facodi."learning_objects" as PERMISSIVE for SELECT to "anon","authenticated" using (((published IS TRUE) AND (status = ANY (ARRAY['active'::text, 'published'::text]))));
