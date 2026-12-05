-- LOCAL PROPOSAL ONLY. No automatic association or publication of legacy posts.
BEGIN;
SET LOCAL lock_timeout='3s';
CREATE TABLE public.treasure_map_spots(
 id uuid PRIMARY KEY, name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 200),
 latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90),
 longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180),
 facility_source text NOT NULL CHECK(facility_source IN('osm-node','osm-way','osm-relation','google-place','verified-facility')),
 facility_reference text NOT NULL CHECK(length(btrim(facility_reference)) BETWEEN 1 AND 200),
 verified_at timestamptz NOT NULL, UNIQUE(facility_source,facility_reference)
);
CREATE TABLE public.treasure_map_spot_members(
 treasure_id bigint PRIMARY KEY REFERENCES public.treasures(id) ON DELETE RESTRICT,
 spot_id uuid NOT NULL REFERENCES public.treasure_map_spots(id) ON DELETE RESTRICT,
 verified_at timestamptz NOT NULL
);
CREATE INDEX treasure_map_spot_members_spot_idx ON public.treasure_map_spot_members(spot_id);
ALTER TABLE public.treasure_map_spots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.treasure_map_spots FORCE ROW LEVEL SECURITY;
ALTER TABLE public.treasure_map_spot_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.treasure_map_spot_members FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.treasure_map_spots,public.treasure_map_spot_members FROM PUBLIC,anon,authenticated,service_role;

-- One narrow read-only projection. No UIDs, receipts, verification evidence or management fields.
CREATE FUNCTION public.public_map_spot_posts(p_latitude double precision,p_longitude double precision,p_radius integer,p_id bigint DEFAULT NULL,p_spot_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE result jsonb;
BEGIN
 IF p_latitude IS NULL OR p_longitude IS NULL OR NOT(p_latitude BETWEEN -90 AND 90) OR NOT(p_longitude BETWEEN -180 AND 180) OR p_radius IS NULL OR p_radius NOT IN(1,3,5,10) OR p_id IS NOT NULL AND p_id<=0 OR p_id IS NOT NULL AND p_spot_id IS NOT NULL THEN RAISE EXCEPTION 'INVALID_MAP_QUERY'; END IF;
 SELECT coalesce(jsonb_agg(row ORDER BY id),'[]'::jsonb) INTO result FROM (
 SELECT t.id,jsonb_build_object('treasure_id',t.id,'status','public','treasure',jsonb_build_object(
 'id',t.id,'name',t.name,'comment',t.comment,'category',t.category,'image_url',t.image_url,'additional_image_url',t.additional_image_url,
 'latitude',coalesce(s.latitude,t.latitude),'longitude',coalesce(s.longitude,t.longitude),'created_at',t.created_at,
 'spot',CASE WHEN s.id IS NULL THEN NULL ELSE jsonb_build_object('id',s.id,'name',s.name,'latitude',s.latitude,'longitude',s.longitude) END)) AS row
 FROM public.treasures t JOIN public.treasure_map_publications p ON p.treasure_id=t.id AND p.status='public'
 LEFT JOIN public.treasure_map_spot_members m ON m.treasure_id=t.id LEFT JOIN public.treasure_map_spots s ON s.id=m.spot_id
 WHERE (p_id IS NULL OR t.id=p_id) AND (p_spot_id IS NULL OR s.id=p_spot_id)
 AND coalesce(s.latitude,t.latitude) BETWEEN -90 AND 90 AND coalesce(s.longitude,t.longitude) BETWEEN -180 AND 180
 AND NOT EXISTS(SELECT 1 FROM public.photo_review_holds h WHERE h.treasure_id=t.id AND h.released_at IS NULL)
 AND NOT EXISTS(SELECT 1 FROM public.treasure_map_post_consents c WHERE c.treasure_id=t.id AND c.decision='hold')
 AND 2*6371*asin(sqrt(least(1.0,greatest(0.0,power(sin(radians(coalesce(s.latitude,t.latitude)-p_latitude)/2),2)+cos(radians(p_latitude))*cos(radians(coalesce(s.latitude,t.latitude)))*power(sin(radians(coalesce(s.longitude,t.longitude)-p_longitude)/2),2)))))<=p_radius
 ORDER BY t.id LIMIT 501
 ) visible;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.public_map_spot_posts(double precision,double precision,integer,bigint,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.public_map_spot_posts(double precision,double precision,integer,bigint,uuid) TO service_role;
COMMIT;
