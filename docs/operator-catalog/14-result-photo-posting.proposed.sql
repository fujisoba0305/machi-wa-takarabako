-- LOCAL ONLY. Requires SQL01-13; apply only after explicit approval and audit.
-- Existing treasure/photo/owner/map/AI data are not backfilled or rewritten.
BEGIN;
SET LOCAL lock_timeout='3s';
ALTER TABLE public.operator_catalog_result_photo_consents ADD COLUMN photo_url text;
ALTER TABLE public.operator_catalog_shop_photo_rights ADD COLUMN photo_url text;
CREATE TABLE public.operator_catalog_post_contexts(
 uid uuid NOT NULL,request_id uuid NOT NULL,catalog_id uuid NOT NULL REFERENCES public.operator_catalog_spots(id) ON DELETE RESTRICT,
 result_consent boolean NOT NULL,purpose_version text,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(uid,request_id),FOREIGN KEY(uid,request_id) REFERENCES public.onsite_post_requests(uid,request_id) ON DELETE RESTRICT,
 CHECK((result_consent AND purpose_version='catalog-result-photo-v1') OR (NOT result_consent AND purpose_version IS NULL))
);
CREATE TABLE public.operator_catalog_photo_withdrawals(operation_id uuid PRIMARY KEY,uid uuid NOT NULL,consent_id uuid NOT NULL REFERENCES public.operator_catalog_result_photo_consents(id) ON DELETE RESTRICT,created_at timestamptz NOT NULL DEFAULT clock_timestamp());
ALTER TABLE public.operator_catalog_post_contexts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_post_contexts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_photo_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_catalog_photo_withdrawals FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.operator_catalog_post_contexts,public.operator_catalog_photo_withdrawals FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.catalog_post_save(p_uid uuid,p_request uuid,p_hash text,p_token text,p_value jsonb,p_fix jsonb,p_mode text,p_catalog uuid,p_consent_version text,p_commit boolean,p_url text,p_result_consent boolean,p_purpose text,p_digests jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.operator_catalog_spots; ctx public.operator_catalog_post_contexts; receipt public.onsite_post_requests; sid uuid; s public.treasure_map_spots; r jsonb; saved bigint; slot text; source text; first_person uuid; anchor bigint; max_photos integer; photo_count integer;
BEGIN
 IF p_uid IS NULL OR p_catalog IS NULL OR p_result_consent IS NULL OR p_commit IS NULL OR p_result_consent AND p_purpose IS DISTINCT FROM 'catalog-result-photo-v1' OR NOT p_result_consent AND p_purpose IS NOT NULL OR public.onsite_post_valid(p_value,p_fix) IS NOT TRUE THEN RAISE EXCEPTION 'POST_INVALID'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('spot-request:'||p_uid::text||':'||p_request::text,0));
 SELECT * INTO receipt FROM public.onsite_post_requests WHERE uid=p_uid AND request_id=p_request FOR UPDATE;
 SELECT * INTO ctx FROM public.operator_catalog_post_contexts WHERE uid=p_uid AND request_id=p_request;
 IF receipt.uid IS NOT NULL AND (receipt.payload_hash<>p_hash OR ctx.uid IS NULL OR ctx.catalog_id<>p_catalog OR ctx.result_consent<>p_result_consent OR ctx.purpose_version IS DISTINCT FROM p_purpose) THEN RAISE EXCEPTION 'POST_CONFLICT'; END IF;
 IF receipt.treasure_id IS NOT NULL THEN RETURN jsonb_build_object('id',receipt.treasure_id); END IF; -- never re-grant / re-publish on retry
 SELECT * INTO c FROM public.operator_catalog_spots WHERE id=p_catalog FOR SHARE;
 IF NOT FOUND OR c.record->>'publication'<>'public' OR public.operator_catalog_publishable(c.record) IS NOT TRUE THEN RAISE EXCEPTION 'POST_INVALID'; END IF;
 IF abs((p_value->>'latitude')::double precision-c.latitude)>0.0000001 OR abs((p_value->>'longitude')::double precision-c.longitude)>0.0000001 THEN RAISE EXCEPTION 'POST_INVALID'; END IF;
 IF p_result_consent THEN
  FOREACH slot IN ARRAY ARRAY['primary','additional'] LOOP
   source=p_value->>(CASE WHEN slot='primary' THEN 'image_url' ELSE 'additional_image_url' END);
   IF source IS NOT NULL AND (p_digests->>slot IS NULL OR (p_digests->>slot)!~'^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'POST_INVALID'; END IF;
  END LOOP;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('catalog-post:'||p_catalog::text,0));
 SELECT spot_id INTO sid FROM public.operator_catalog_photo_links WHERE catalog_id=p_catalog AND revoked_at IS NULL AND valid_until>clock_timestamp();
 IF sid IS NOT NULL THEN
  SELECT * INTO s FROM public.treasure_map_spots WHERE id=sid FOR SHARE;
  IF NOT EXISTS(SELECT 1 FROM public.operator_catalog_photo_links l WHERE l.catalog_id=p_catalog AND l.catalog_facility_source=s.facility_source AND l.catalog_facility_reference=s.facility_reference) OR abs(s.latitude-c.latitude)>0.0000001 OR abs(s.longitude-c.longitude)>0.0000001 THEN RAISE EXCEPTION 'POST_INVALID'; END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM public.operator_catalog_photo_links WHERE catalog_id=p_catalog) THEN RAISE EXCEPTION 'POST_INVALID'; END IF;
  sid=gen_random_uuid();
  -- An exact internal catalog ID, never proximity/name-based legacy association.
  INSERT INTO public.treasure_map_spots(id,name,latitude,longitude,facility_source,facility_reference,verified_at) VALUES(sid,c.name,c.latitude,c.longitude,'verified-facility','operator-catalog:'||c.id::text,clock_timestamp());
  INSERT INTO public.spot_post_origins(spot_id) VALUES(sid);
  INSERT INTO public.operator_catalog_photo_links(catalog_id,spot_id,catalog_facility_source,catalog_facility_reference,evidence_ref,verified_by,verified_at,valid_until) VALUES(c.id,sid,'verified-facility','operator-catalog:'||c.id::text,'server-canonical-catalog-id:'||c.id::text,p_uid,clock_timestamp(),(c.record->'verification'->>'validUntil')::timestamptz);
 END IF;
 PERFORM 1 FROM public.treasure_map_spots WHERE id=sid FOR UPDATE;
 SELECT first_uid,anchor_id INTO first_person,anchor FROM public.spot_post_origins WHERE spot_id=sid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'POST_INVALID'; END IF;
 IF EXISTS(SELECT 1 FROM public.spot_post_contributors WHERE spot_id=sid AND uid=p_uid) OR EXISTS(SELECT 1 FROM public.onsite_post_requests x JOIN public.treasure_map_spot_members m ON m.treasure_id=x.treasure_id WHERE m.spot_id=sid AND x.uid=p_uid) THEN RAISE EXCEPTION 'SPOT_ALREADY_POSTED'; END IF;
 max_photos=CASE WHEN first_person IS NULL AND anchor IS NULL AND NOT EXISTS(SELECT 1 FROM public.treasure_map_spot_members WHERE spot_id=sid) THEN 2 ELSE 1 END;
 photo_count=(CASE WHEN p_value->>'image_url' IS NULL THEN 0 ELSE 1 END)+(CASE WHEN p_value->>'additional_image_url' IS NULL THEN 0 ELSE 1 END);
 IF photo_count NOT BETWEEN 1 AND max_photos THEN RAISE EXCEPTION 'SPOT_PHOTO_LIMIT'; END IF;
 -- The operator store is independently public; another person's private post is not used as an anchor.
 -- Reuse existing proof/GPS/receipt/map/URL RPCs; lock this exact canonical facility for the 2/1 rule.
 IF p_url IS NOT NULL THEN r=public.onsite_post_with_link(p_uid,p_request,p_hash,p_token,p_value,p_fix,p_mode,p_consent_version,p_commit,false,NULL,NULL,p_url);
 ELSIF p_commit THEN
  IF p_consent_version IS NULL THEN r=public.onsite_post_commit(p_uid,p_request,p_hash,p_token,p_value,p_fix,p_mode); ELSE r=public.onsite_post_map_commit(p_uid,p_request,p_hash,p_token,p_value,p_fix,p_mode,p_consent_version); END IF;
 ELSE
  IF p_consent_version IS NULL THEN r=public.onsite_post_prepare(p_uid,p_request,p_hash,p_token,p_value,p_fix,p_mode); ELSE r=public.onsite_post_map_prepare(p_uid,p_request,p_hash,p_token,p_value,p_fix,p_mode,p_consent_version); END IF;
 END IF;
 INSERT INTO public.operator_catalog_post_contexts(uid,request_id,catalog_id,result_consent,purpose_version) VALUES(p_uid,p_request,p_catalog,p_result_consent,p_purpose) ON CONFLICT DO NOTHING;
 saved=(r->>'id')::bigint;
 IF saved IS NOT NULL THEN
  INSERT INTO public.treasure_map_spot_members(treasure_id,spot_id,verified_at) VALUES(saved,sid,clock_timestamp());
  INSERT INTO public.spot_post_contributors(spot_id,uid,treasure_id) VALUES(sid,p_uid,saved);
  IF max_photos=2 THEN UPDATE public.spot_post_origins SET first_uid=p_uid WHERE spot_id=sid AND first_uid IS NULL; END IF;
 END IF;
 IF saved IS NOT NULL AND p_result_consent THEN
  FOREACH slot IN ARRAY ARRAY['primary','additional'] LOOP
   source=p_value->>(CASE WHEN slot='primary' THEN 'image_url' ELSE 'additional_image_url' END);
   IF source IS NOT NULL THEN INSERT INTO public.operator_catalog_result_photo_consents(id,treasure_id,owner_uid,photo_slot,photo_sha256,purpose_version,accepted_at,photo_url) VALUES(gen_random_uuid(),saved,p_uid,slot,p_digests->>slot,p_purpose,clock_timestamp(),source); END IF;
  END LOOP;
 END IF;
 RETURN r;
END $$;

CREATE FUNCTION public.owner_result_photo_consents(p_uid uuid,p_before uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 IF p_uid IS NULL THEN RAISE EXCEPTION 'NOT_OWNED'; END IF;
 SELECT coalesce(jsonb_agg(row ORDER BY id DESC),'[]'::jsonb) INTO result FROM (
 SELECT g.id,jsonb_build_object('id',g.id,'treasureId',g.treasure_id,'name',t.name,'slot',g.photo_slot,'acceptedAt',g.accepted_at,'withdrawnAt',g.withdrawn_at) row
 FROM public.operator_catalog_result_photo_consents g JOIN public.treasures t ON t.id=g.treasure_id
 WHERE g.owner_uid=p_uid AND (p_before IS NULL OR g.id<p_before)
 AND EXISTS(SELECT 1 FROM public.onsite_post_requests r WHERE r.treasure_id=g.treasure_id)
 AND NOT EXISTS(SELECT 1 FROM public.onsite_post_requests r WHERE r.treasure_id=g.treasure_id AND r.uid<>p_uid)
 ORDER BY g.id DESC LIMIT 101) rows;
 RETURN result;
END $$;
CREATE FUNCTION public.owner_result_photo_withdraw(p_uid uuid,p_id uuid,p_operation uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE g public.operator_catalog_result_photo_consents; old public.operator_catalog_photo_withdrawals;
BEGIN
 IF p_uid IS NULL OR p_operation IS NULL THEN RAISE EXCEPTION 'NOT_OWNED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('result-photo-operation:'||p_operation::text,0));
 SELECT * INTO g FROM public.operator_catalog_result_photo_consents WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR g.owner_uid<>p_uid OR NOT EXISTS(SELECT 1 FROM public.onsite_post_requests WHERE treasure_id=g.treasure_id) OR EXISTS(SELECT 1 FROM public.onsite_post_requests WHERE treasure_id=g.treasure_id AND uid<>p_uid) THEN RAISE EXCEPTION 'NOT_OWNED'; END IF;
 SELECT * INTO old FROM public.operator_catalog_photo_withdrawals WHERE operation_id=p_operation;
 IF FOUND AND (old.uid<>p_uid OR old.consent_id<>p_id) THEN RAISE EXCEPTION 'OPERATION_CONFLICT'; END IF;
 IF NOT FOUND THEN
  UPDATE public.operator_catalog_result_photo_consents SET withdrawn_at=coalesce(withdrawn_at,clock_timestamp()) WHERE id=p_id;
  INSERT INTO public.operator_catalog_photo_withdrawals(operation_id,uid,consent_id) VALUES(p_operation,p_uid,p_id);
 END IF;
 RETURN jsonb_build_object('withdrawn',true);
END $$;

CREATE FUNCTION public.catalog_media_snapshot(p_catalog uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.operator_catalog_spots;l public.operator_catalog_photo_links;s public.treasure_map_spots; users jsonb;shops jsonb;
BEGIN
 SELECT * INTO c FROM public.operator_catalog_spots WHERE id=p_catalog;
 IF NOT FOUND OR c.record->>'publication'<>'public' OR public.operator_catalog_publishable(c.record) IS NOT TRUE THEN RETURN NULL; END IF;
 SELECT * INTO l FROM public.operator_catalog_photo_links WHERE catalog_id=p_catalog;
 SELECT * INTO s FROM public.treasure_map_spots WHERE id=l.spot_id;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',g.id,'spotId',m.spot_id,'treasureId',t.id,'ownerUid',g.owner_uid,
 'receiptUids',coalesce((SELECT jsonb_agg(r.uid) FROM public.onsite_post_requests r WHERE r.treasure_id=t.id),'[]'::jsonb),
 'publication',coalesce(p.status,'unchecked'),'mapConsent',EXISTS(SELECT 1 FROM public.treasure_map_post_consents x WHERE x.treasure_id=t.id AND x.uid=g.owner_uid AND x.decision='public'),
 'held',EXISTS(SELECT 1 FROM public.photo_review_holds h WHERE h.treasure_id=t.id AND h.released_at IS NULL),
 'photoKey','sha256:'||g.photo_sha256,'currentPhotoKey',CASE WHEN g.photo_url=CASE WHEN g.photo_slot='primary' THEN t.image_url ELSE t.additional_image_url END THEN 'sha256:'||g.photo_sha256 ELSE 'changed' END,
 'grant',jsonb_build_object('uid',g.owner_uid,'purpose',g.purpose_version,'photoKey','sha256:'||g.photo_sha256,'accepted',true,'revoked',g.withdrawn_at IS NOT NULL),
 'expiresAt',l.valid_until,'imageUrl',g.photo_url) ORDER BY g.id),'[]'::jsonb) INTO users
 FROM public.operator_catalog_result_photo_consents g JOIN public.treasures t ON t.id=g.treasure_id
 JOIN public.treasure_map_spot_members m ON m.treasure_id=t.id AND m.spot_id=l.spot_id
 LEFT JOIN public.treasure_map_publications p ON p.treasure_id=t.id;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'catalogId',catalog_id,'photoKey','sha256:'||photo_sha256,'credit',credit,'imageUrl',photo_url,
 'permission',jsonb_build_object('purpose',permission_purpose,'evidence',evidence_ref,'grantedBy',granted_by,'verified',verified_at<=clock_timestamp(),'revoked',withdrawn_at IS NOT NULL,'expiresAt',valid_until))),'[]'::jsonb) INTO shops FROM public.operator_catalog_shop_photo_rights WHERE catalog_id=p_catalog;
 RETURN jsonb_build_object('catalogId',p_catalog,'publicCatalog',true,'binding',CASE WHEN l.catalog_id IS NULL THEN NULL ELSE jsonb_build_object('catalogId',l.catalog_id,'spotId',l.spot_id,'catalogFacility',jsonb_build_object('provider',l.catalog_facility_source,'reference',l.catalog_facility_reference),'postedFacility',jsonb_build_object('provider',s.facility_source,'reference',s.facility_reference),'verifiedAt',l.verified_at,'expiresAt',l.valid_until,'revoked',l.revoked_at IS NOT NULL) END,'userPhotos',users,'shopPhotos',shops);
END $$;
REVOKE ALL ON FUNCTION public.catalog_post_save(uuid,uuid,text,text,jsonb,jsonb,text,uuid,text,boolean,text,boolean,text,jsonb),public.owner_result_photo_consents(uuid,uuid),public.owner_result_photo_withdraw(uuid,uuid,uuid),public.catalog_media_snapshot(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_post_save(uuid,uuid,text,text,jsonb,jsonb,text,uuid,text,boolean,text,boolean,text,jsonb),public.owner_result_photo_consents(uuid,uuid),public.owner_result_photo_withdraw(uuid,uuid,uuid),public.catalog_media_snapshot(uuid) TO service_role;

CREATE FUNCTION public.catalog_post_options(p_uid uuid,p_catalog uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE c public.operator_catalog_spots;sid uuid;first_person uuid;anchor bigint;already boolean;
BEGIN
 IF p_uid IS NULL THEN RAISE EXCEPTION 'NOT_OWNED'; END IF;
 SELECT * INTO c FROM public.operator_catalog_spots WHERE id=p_catalog;
 IF NOT FOUND OR c.record->>'publication'<>'public' OR public.operator_catalog_publishable(c.record) IS NOT TRUE THEN RAISE EXCEPTION 'POST_INVALID'; END IF;
 SELECT spot_id INTO sid FROM public.operator_catalog_photo_links WHERE catalog_id=p_catalog AND revoked_at IS NULL AND valid_until>clock_timestamp();
 SELECT first_uid,anchor_id INTO first_person,anchor FROM public.spot_post_origins WHERE spot_id=sid;
 already=EXISTS(SELECT 1 FROM public.spot_post_contributors WHERE spot_id=sid AND uid=p_uid) OR EXISTS(SELECT 1 FROM public.onsite_post_requests r JOIN public.treasure_map_spot_members m ON m.treasure_id=r.treasure_id WHERE m.spot_id=sid AND r.uid=p_uid);
 RETURN jsonb_build_object('name',c.name,'latitude',c.latitude,'longitude',c.longitude,'maxPhotos',CASE WHEN sid IS NULL OR first_person IS NULL AND anchor IS NULL THEN 2 ELSE 1 END,'canPost',NOT already AND anchor IS NULL);
END $$;
REVOKE ALL ON FUNCTION public.catalog_post_options(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_post_options(uuid,uuid) TO service_role;

COMMIT;
