-- LOCAL PROPOSAL ONLY. No production application or legacy treasure updates.
BEGIN;
SET LOCAL lock_timeout='3s';
CREATE TABLE public.treasure_map_owner_operations(
 operation_id uuid PRIMARY KEY, uid uuid NOT NULL,
 treasure_id bigint NOT NULL REFERENCES public.treasures(id) ON DELETE RESTRICT,
 action text NOT NULL CHECK(action IN ('publish','withdraw')),
 expected_revision text NOT NULL, map_consent boolean NOT NULL, ai_consent boolean NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(action='publish' AND map_consent OR action='withdraw' AND NOT map_consent AND NOT ai_consent)
);
ALTER TABLE public.treasure_map_owner_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.treasure_map_owner_operations FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.treasure_map_owner_operations FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.owner_map_publication_status(p_uid uuid,p_treasure_id bigint) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE p public.treasure_map_publications; t public.treasures; held boolean; has_row boolean; owns boolean;
BEGIN
 SELECT count(*)>0 AND bool_and(uid=p_uid) INTO owns FROM public.onsite_post_requests WHERE treasure_id=p_treasure_id;
 IF p_uid IS NULL OR owns IS NOT TRUE THEN RAISE EXCEPTION 'NOT_OWNED'; END IF;
 IF EXISTS(SELECT 1 FROM public.treasure_map_post_consents WHERE treasure_id=p_treasure_id AND uid<>p_uid) THEN RAISE EXCEPTION 'NOT_OWNED'; END IF;
 SELECT * INTO t FROM public.treasures WHERE id=p_treasure_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_OWNED'; END IF;
 SELECT * INTO p FROM public.treasure_map_publications WHERE treasure_id=p_treasure_id; has_row=FOUND;
 held=EXISTS(SELECT 1 FROM public.photo_review_holds WHERE treasure_id=p_treasure_id AND released_at IS NULL)
  OR EXISTS(SELECT 1 FROM public.treasure_map_post_consents WHERE treasure_id=p_treasure_id AND decision='hold')
  OR public.treasure_map_text_hold(jsonb_build_object('name',t.name,'comment',t.comment));
 RETURN jsonb_build_object('status',coalesce(p.status,'unchecked'),'revision',coalesce(p.updated_at::text,'none'),
  'held',held,'canPublish',NOT held AND coalesce(p.status,'unchecked')<>'public',
  'canWithdraw',has_row AND p.status<>'withdrawn',
  'aiConsented',EXISTS(SELECT 1 FROM public.treasure_map_post_consents WHERE treasure_id=p_treasure_id AND consent_version='map-publication-ai-v2'));
END $$;

CREATE FUNCTION public.owner_map_publication_change(p_uid uuid,p_treasure_id bigint,p_operation_id uuid,p_action text,p_expected_revision text,p_map_consent boolean,p_ai_consent boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE old public.treasure_map_owner_operations; p public.treasure_map_publications; t public.treasures; state jsonb; req uuid; stamp timestamptz; version text;
BEGIN
 IF p_uid IS NULL OR p_operation_id IS NULL OR p_action IS NULL OR p_action NOT IN ('publish','withdraw') OR p_expected_revision IS NULL OR length(p_expected_revision) NOT BETWEEN 1 AND 100 OR p_map_consent IS NULL OR p_ai_consent IS NULL OR p_action='publish' AND NOT p_map_consent OR p_action='withdraw' AND (p_map_consent OR p_ai_consent) THEN RAISE EXCEPTION 'INVALID_PUBLICATION_REQUEST'; END IF;
 -- Serialize duplicate operation IDs before any publication locks. Never re-execute an old publish.
 PERFORM pg_advisory_xact_lock(hashtextextended(p_operation_id::text,0));
 SELECT * INTO old FROM public.treasure_map_owner_operations WHERE operation_id=p_operation_id;
 IF FOUND THEN
  IF old.uid<>p_uid OR old.treasure_id<>p_treasure_id OR old.action<>p_action OR old.expected_revision<>p_expected_revision OR old.map_consent<>p_map_consent OR old.ai_consent<>p_ai_consent THEN RAISE EXCEPTION 'OPERATION_CONFLICT'; END IF;
  RETURN public.owner_map_publication_status(p_uid,p_treasure_id);
 END IF;
 -- Lock only: never change the original treasure, receipt, photos, owner, EXP or history.
 SELECT * INTO t FROM public.treasures WHERE id=p_treasure_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'NOT_OWNED'; END IF;
 state=public.owner_map_publication_status(p_uid,p_treasure_id);
 IF state->>'revision'<>p_expected_revision THEN RAISE EXCEPTION 'STALE_PUBLICATION'; END IF;
 SELECT * INTO p FROM public.treasure_map_publications WHERE treasure_id=p_treasure_id FOR UPDATE;
 stamp=greatest(clock_timestamp(),coalesce(p.updated_at,'-infinity'::timestamptz)+interval '1 microsecond');
 IF p_action='publish' THEN
  IF (state->>'held')::boolean THEN RAISE EXCEPTION 'PUBLICATION_HELD'; END IF;
  IF state->>'status'='public' THEN RAISE EXCEPTION 'STALE_PUBLICATION'; END IF;
  SELECT request_id INTO req FROM public.onsite_post_requests WHERE treasure_id=p_treasure_id AND uid=p_uid ORDER BY request_id LIMIT 1;
  -- Separate explicit AI choice: map-only stays v1, never silently upgrades old consent.
  version=CASE WHEN p_ai_consent THEN 'map-publication-ai-v2' ELSE 'map-publication-v1' END;
  INSERT INTO public.treasure_map_post_consents(uid,request_id,consent_version,accepted_at,treasure_id,decision)
   VALUES(p_uid,req,version,stamp,p_treasure_id,'public')
   ON CONFLICT(treasure_id) DO UPDATE SET consent_version=EXCLUDED.consent_version,accepted_at=EXCLUDED.accepted_at,decision='public';
  INSERT INTO public.treasure_map_publications(treasure_id,status,reviewed_at,reviewed_by,updated_at)
   VALUES(p_treasure_id,'public',stamp,p_uid,stamp)
   ON CONFLICT(treasure_id) DO UPDATE SET status='public',reviewed_at=EXCLUDED.reviewed_at,reviewed_by=EXCLUDED.reviewed_by,updated_at=EXCLUDED.updated_at;
 ELSE
  INSERT INTO public.treasure_map_publications(treasure_id,status,updated_at)
   VALUES(p_treasure_id,'withdrawn',stamp)
   ON CONFLICT(treasure_id) DO UPDATE SET status='withdrawn',updated_at=EXCLUDED.updated_at;
 END IF;
 INSERT INTO public.treasure_map_owner_operations(operation_id,uid,treasure_id,action,expected_revision,map_consent,ai_consent)
  VALUES(p_operation_id,p_uid,p_treasure_id,p_action,p_expected_revision,p_map_consent,p_ai_consent);
 RETURN public.owner_map_publication_status(p_uid,p_treasure_id);
END $$;
REVOKE ALL ON FUNCTION public.owner_map_publication_status(uuid,bigint),public.owner_map_publication_change(uuid,bigint,uuid,text,text,boolean,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.owner_map_publication_status(uuid,bigint),public.owner_map_publication_change(uuid,bigint,uuid,text,text,boolean,boolean) TO service_role;
COMMIT;
