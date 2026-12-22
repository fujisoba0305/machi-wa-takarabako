-- PROPOSAL ONLY. Separate approval required. Existing treasures / receipts / photos / AI are untouched.
BEGIN;
SET LOCAL lock_timeout='3s';
CREATE TABLE public.operator_catalog_spots(
 id uuid PRIMARY KEY, numeric_id bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 namespace text NOT NULL CHECK(length(namespace) BETWEEN 1 AND 80), external_id text,
 entity_key text UNIQUE NOT NULL CHECK(length(entity_key) BETWEEN 1 AND 1000),
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 200),
 latitude double precision CHECK(latitude BETWEEN -90 AND 90),longitude double precision CHECK(longitude BETWEEN -180 AND 180),
 record jsonb NOT NULL CHECK(jsonb_typeof(record)='object'),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0), updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(namespace,external_id)
);
CREATE INDEX operator_catalog_spatial ON public.operator_catalog_spots(latitude,longitude);
CREATE TABLE public.operator_catalog_revisions(
 spot_id uuid NOT NULL REFERENCES public.operator_catalog_spots(id) ON DELETE RESTRICT,
 revision bigint NOT NULL, record jsonb NOT NULL, raw jsonb NOT NULL, action text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(spot_id,revision)
);
ALTER TABLE public.operator_catalog_spots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_spots FORCE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_revisions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.operator_catalog_spots,public.operator_catalog_revisions FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON SEQUENCE public.operator_catalog_spots_numeric_id_seq FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.operator_catalog_publishable(p jsonb) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 RETURN jsonb_typeof(p)='object' AND p->>'businessStatus' IN('open','unknown')
 AND NULLIF(p->>'enrichmentHoldReason','') IS NULL
  AND p->'verification'->>'status'='verified' AND (p->'verification'->>'licenseConfirmed')::boolean IS TRUE
  AND length(p->>'name') BETWEEN 1 AND 200 AND length(p->>'address') BETWEEN 1 AND 500
  AND p->>'mainCategory' IN('カフェ','自然','写真','神社／お寺','グルメ','エンタメ','その他')
  AND (p->'coordinate'->>'latitude')::double precision BETWEEN -90 AND 90
  AND (p->'coordinate'->>'longitude')::double precision BETWEEN -180 AND 180
  AND p->'coordinate'->>'precision' IN('entrance','poi','representative','address_centroid','area_center')
  AND (p->'coordinate'->>'precision' IN('entrance','poi','representative') OR (
   p->'assessment'->>'policy'='address-representative-v2' AND p->'assessment'->>'result'='eligible'
   AND p->'assessment'->'reasons'='[]'::jsonb
   AND p->'assessment'->>'facilityName'=p->>'name' AND p->'assessment'->>'inputAddress'=p->>'address'
   AND length(p->'assessment'->>'providerAddress')>0
   AND p->'assessment'->>'provider'=p->'coordinate'->>'provider'
   AND p->'assessment'->>'sourceUrl'=p->'coordinate'->>'sourceUrl'
   AND p->'assessment'->'latitude'=p->'coordinate'->'latitude'
   AND p->'assessment'->'longitude'=p->'coordinate'->'longitude'))
  AND ((p->>'eventStart' IS NULL)=(p->>'eventEnd' IS NULL))
  AND (NOT (coalesce(p->>'subCategory','') LIKE '%朝市%' OR coalesce(p->>'subCategory','')='イベント' OR p->>'name' ~ '(朝市|夜市|花火大会|フェスティバル|期間限定イベント)$')
       OR (p->>'eventStart' IS NOT NULL AND p->>'eventEnd' IS NOT NULL))
  AND (p->>'eventStart' IS NULL OR p->>'eventStart'<=p->>'eventEnd')
  AND p->'coordinate'->>'sourceUrl' ~ '^https?://[^[:space:]]+$'
  AND length(p->'coordinate'->>'license')>0 AND length(p->'coordinate'->>'attribution')>0
  AND p->'verification'->>'evidenceUrl' ~ '^https?://[^[:space:]]+$'
  AND (p->'verification'->>'reviewedAt')::timestamptz<=clock_timestamp()
  AND (p->'verification'->>'validUntil')::timestamptz>clock_timestamp()
  AND (p->>'eventStart' IS NULL OR (p->>'eventStart')::date<=(clock_timestamp() AT TIME ZONE 'Asia/Tokyo')::date)
  AND (p->>'eventEnd' IS NULL OR (p->>'eventEnd')::date>=(clock_timestamp() AT TIME ZONE 'Asia/Tokyo')::date);
EXCEPTION WHEN OTHERS THEN RETURN false;
END $$;

CREATE FUNCTION public.operator_catalog_save(p_id uuid,p_expected_revision bigint,p_entity_key text,p_record jsonb,p_raw jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old public.operator_catalog_spots; saved public.operator_catalog_spots; value jsonb;
BEGIN
 IF p_id IS NULL OR p_expected_revision IS NULL OR p_entity_key IS NULL OR length(p_entity_key) NOT BETWEEN 1 AND 1000 OR jsonb_typeof(p_record)<>'object' OR p_record->>'name' IS NULL OR p_record->>'address' IS NULL THEN RAISE EXCEPTION 'CATALOG_INVALID'; END IF;
 SELECT * INTO old FROM public.operator_catalog_spots WHERE id=p_id FOR UPDATE;
 IF coalesce(old.revision,0)<>p_expected_revision THEN RAISE EXCEPTION 'CATALOG_STALE'; END IF;
 IF old.id IS NOT NULL AND (old.namespace IS DISTINCT FROM p_record->>'namespace' OR old.external_id IS DISTINCT FROM p_record->>'externalId') THEN RAISE EXCEPTION 'CATALOG_IDENTITY_IMMUTABLE'; END IF;
 -- Import flags are never trusted. New or edited records require a separate trusted policy assessment.
 value=(p_record-'raw'-'uid'-'owner'-'numericId'-'verification'-'publication'-'revision')||jsonb_build_object('id',p_id,'schemaVersion',1,'publication','draft','verification',jsonb_build_object('status','pending','reviewedAt',NULL,'evidenceUrl',NULL,'validUntil',NULL,'licenseConfirmed',false));
 INSERT INTO public.operator_catalog_spots(id,namespace,external_id,entity_key,name,latitude,longitude,record)
 VALUES(p_id,p_record->>'namespace',p_record->>'externalId',p_entity_key,p_record->>'name',(p_record->'coordinate'->>'latitude')::double precision,(p_record->'coordinate'->>'longitude')::double precision,value)
 ON CONFLICT(id) DO UPDATE SET entity_key=EXCLUDED.entity_key,name=EXCLUDED.name,latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,record=EXCLUDED.record,revision=old.revision+1,updated_at=clock_timestamp()
 RETURNING * INTO saved;
 INSERT INTO public.operator_catalog_revisions(spot_id,revision,record,raw,action) VALUES(saved.id,saved.revision,saved.record,coalesce(p_raw,'null'::jsonb),'save');
 RETURN jsonb_build_object('id',saved.id,'revision',saved.revision);
END $$;

CREATE FUNCTION public.operator_catalog_review(p_id uuid,p_expected_revision bigint,p_enable boolean,p_evidence_url text,p_valid_until timestamptz,p_license_confirmed boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old public.operator_catalog_spots; value jsonb;
BEGIN
 SELECT * INTO old FROM public.operator_catalog_spots WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR old.revision<>p_expected_revision THEN RAISE EXCEPTION 'CATALOG_STALE'; END IF;
 IF p_enable IS NULL THEN RAISE EXCEPTION 'CATALOG_INVALID'; END IF;
 value=old.record||jsonb_build_object('publication',CASE WHEN p_enable THEN 'public' ELSE 'disabled' END);
 IF p_enable THEN
  IF p_valid_until IS NULL OR p_valid_until>clock_timestamp()+interval '366 days' THEN RAISE EXCEPTION 'CATALOG_INVALID'; END IF;
  value=value||jsonb_build_object('verification',jsonb_build_object('status','verified','reviewedAt',clock_timestamp(),'evidenceUrl',p_evidence_url,'validUntil',p_valid_until,'licenseConfirmed',p_license_confirmed));
  IF public.operator_catalog_publishable(value) IS NOT TRUE THEN RAISE EXCEPTION 'CATALOG_NOT_VERIFIED'; END IF;
 END IF;
 UPDATE public.operator_catalog_spots SET record=value,revision=revision+1,updated_at=clock_timestamp() WHERE id=p_id;
 INSERT INTO public.operator_catalog_revisions(spot_id,revision,record,raw,action) VALUES(p_id,old.revision+1,value,'null'::jsonb,CASE WHEN p_enable THEN 'review-publish' ELSE 'disable' END);
 RETURN jsonb_build_object('id',p_id,'revision',old.revision+1);
END $$;

CREATE FUNCTION public.operator_catalog_public_candidates(p_latitude double precision,p_longitude double precision,p_radius_meters double precision) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 IF p_latitude IS NULL OR NOT(p_latitude BETWEEN -85 AND 85) OR p_longitude IS NULL OR NOT(p_longitude BETWEEN -180 AND 180) OR p_radius_meters IS NULL OR NOT(p_radius_meters BETWEEN 1 AND 30000) THEN RAISE EXCEPTION 'CATALOG_QUERY_INVALID'; END IF;
 SELECT coalesce(jsonb_agg(t.record||jsonb_build_object('id',t.id,'numericId',t.numeric_id,'revision',t.revision)),'[]'::jsonb) INTO result
 FROM(SELECT * FROM public.operator_catalog_spots s WHERE s.latitude BETWEEN p_latitude-p_radius_meters/110000 AND p_latitude+p_radius_meters/110000
 AND s.longitude BETWEEN p_longitude-p_radius_meters/(110000*cos(radians(p_latitude))) AND p_longitude+p_radius_meters/(110000*cos(radians(p_latitude)))
 AND s.record->>'publication'='public' AND public.operator_catalog_publishable(s.record) IS TRUE
 AND 12742000*asin(sqrt(least(1.0,power(sin(radians(s.latitude-p_latitude)/2),2)+cos(radians(p_latitude))*cos(radians(s.latitude))*power(sin(radians(s.longitude-p_longitude)/2),2))))<=p_radius_meters
 ORDER BY s.id LIMIT 5001)t;
 IF jsonb_array_length(result)>5000 THEN RAISE EXCEPTION 'CATALOG_TOO_MANY'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.operator_catalog_publishable(jsonb),public.operator_catalog_save(uuid,bigint,text,jsonb,jsonb),public.operator_catalog_review(uuid,bigint,boolean,text,timestamptz,boolean),public.operator_catalog_public_candidates(double precision,double precision,double precision) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operator_catalog_publishable(jsonb),public.operator_catalog_save(uuid,bigint,text,jsonb,jsonb),public.operator_catalog_review(uuid,bigint,boolean,text,timestamptz,boolean),public.operator_catalog_public_candidates(double precision,double precision,double precision) TO service_role;
-- Service-only read snapshot for reviewed, new-only import plans. No existing tables are accessed.
CREATE FUNCTION public.operator_catalog_admin_snapshot(p_offset integer DEFAULT 0,p_limit integer DEFAULT 1000) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 IF p_offset IS NULL OR p_offset<0 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'CATALOG_PAGE_INVALID'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'revision',revision,'record',record) ORDER BY numeric_id),'[]'::jsonb) INTO result FROM (SELECT * FROM public.operator_catalog_spots ORDER BY numeric_id OFFSET p_offset LIMIT p_limit)s;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.operator_catalog_admin_snapshot(integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operator_catalog_admin_snapshot(integer,integer) TO service_role;
COMMIT;
