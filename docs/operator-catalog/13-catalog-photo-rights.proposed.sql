-- LOCAL DESIGN PROPOSAL ONLY. NOT approved for production application.
-- DDL only: writes/owner authorization RPC and live repository must be reviewed separately.
-- No backfill, no existing consent upgrade, no existing treasure/photo updates.
BEGIN;
SET LOCAL lock_timeout='3s';
CREATE TABLE public.operator_catalog_photo_links(
 catalog_id uuid PRIMARY KEY REFERENCES public.operator_catalog_spots(id) ON DELETE RESTRICT,
 spot_id uuid NOT NULL REFERENCES public.treasure_map_spots(id) ON DELETE RESTRICT,
 catalog_facility_source text NOT NULL CHECK(catalog_facility_source IN ('osm-node','osm-way','osm-relation','google-place','verified-facility')),
 catalog_facility_reference text NOT NULL CHECK(length(btrim(catalog_facility_reference)) BETWEEN 1 AND 200),
 evidence_ref text NOT NULL CHECK(length(btrim(evidence_ref)) BETWEEN 1 AND 2000),
 verified_by uuid NOT NULL, verified_at timestamptz NOT NULL,
 valid_until timestamptz NOT NULL CHECK(valid_until>verified_at), revoked_at timestamptz
);
CREATE INDEX operator_catalog_photo_links_spot ON public.operator_catalog_photo_links(spot_id);
CREATE TABLE public.operator_catalog_result_photo_consents(
 id uuid PRIMARY KEY, treasure_id bigint NOT NULL REFERENCES public.treasures(id) ON DELETE RESTRICT,
 owner_uid uuid NOT NULL, photo_slot text NOT NULL CHECK(photo_slot IN ('primary','additional')),
 photo_sha256 text NOT NULL CHECK(photo_sha256 ~ '^[a-f0-9]{64}$'),
 purpose_version text NOT NULL CHECK(purpose_version='catalog-result-photo-v1'),
 accepted_at timestamptz NOT NULL, withdrawn_at timestamptz,
 CHECK(withdrawn_at IS NULL OR withdrawn_at>=accepted_at),
 UNIQUE(treasure_id,owner_uid,photo_slot,photo_sha256,purpose_version)
);
CREATE TABLE public.operator_catalog_shop_photo_rights(
 id uuid PRIMARY KEY, catalog_id uuid NOT NULL REFERENCES public.operator_catalog_spots(id) ON DELETE RESTRICT,
 photo_sha256 text NOT NULL CHECK(photo_sha256 ~ '^[a-f0-9]{64}$'),
 permission_purpose text NOT NULL CHECK(permission_purpose='catalog-result-photo-v1'),
 granted_by text NOT NULL CHECK(length(btrim(granted_by)) BETWEEN 1 AND 200),
 evidence_ref text NOT NULL CHECK(length(btrim(evidence_ref)) BETWEEN 1 AND 2000),
 credit text NOT NULL CHECK(length(credit)<=150), verified_by uuid NOT NULL,
 verified_at timestamptz NOT NULL, valid_until timestamptz NOT NULL CHECK(valid_until>verified_at),
 withdrawn_at timestamptz, UNIQUE(catalog_id,photo_sha256)
);
ALTER TABLE public.operator_catalog_photo_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_photo_links FORCE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_result_photo_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_result_photo_consents FORCE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_shop_photo_rights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_shop_photo_rights FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.operator_catalog_photo_links,public.operator_catalog_result_photo_consents,public.operator_catalog_shop_photo_rights FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
