-- Shelfwise v1.1. Read-only assertion for either supported schema.
BEGIN READ ONLY;
SET LOCAL search_path TO pg_catalog;
DO $checks$
DECLARE
  n_pk integer;
  n_fk integer;
  n_sequences integer;
  n_tables integer;
  expect_tables integer;
  expect_fk integer;
  bad text;
BEGIN
  IF to_regclass('shelfwise.retail_effects') IS NULL THEN
    expect_tables:=52;
    expect_fk:=122;
  ELSE
    expect_tables:=75;
    expect_fk:=182;
  END IF;
  IF to_regclass('shelfwise.staff_sessions') IS NOT NULL THEN
    expect_tables:=expect_tables+1;
    expect_fk:=expect_fk+1;
  END IF;
  SELECT count(*) INTO n_tables FROM pg_class
    WHERE relnamespace='shelfwise'::regnamespace AND relkind IN ('r','p');
  SELECT count(*) FILTER (WHERE contype='p'), count(*) FILTER (WHERE contype='f')
    INTO n_pk,n_fk FROM pg_constraint WHERE connamespace='shelfwise'::regnamespace;
  IF (n_tables,n_pk,n_fk) IS DISTINCT FROM (expect_tables,expect_tables,expect_fk) THEN
    RAISE EXCEPTION 'Unexpected schema. Found % tables, % primary keys, % foreign keys',n_tables,n_pk,n_fk;
  END IF;
  WITH keys AS (
    SELECT conrelid AS rel, unnest(conkey) AS col
      FROM pg_constraint WHERE connamespace='shelfwise'::regnamespace AND contype IN ('p','f')
    UNION
    SELECT confrelid, unnest(confkey)
      FROM pg_constraint WHERE connamespace='shelfwise'::regnamespace AND contype='f'
  )
  SELECT string_agg(format('%s.%I (%s)',k.rel::regclass,a.attname,a.atttypid::regtype),', ')
    INTO bad FROM keys k JOIN pg_attribute a ON a.attrelid=k.rel AND a.attnum=k.col
    WHERE a.atttypid<>'integer'::regtype;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Non-INTEGER key components: %',bad; END IF;
  SELECT count(*),string_agg(s.relname,', ') FILTER
      (WHERE p.seqtypid<>'integer'::regtype OR p.seqmax<>2147483647 OR p.seqmin<>1)
    INTO n_sequences,bad
    FROM pg_sequence p JOIN pg_class s ON s.oid=p.seqrelid
    WHERE s.relnamespace='shelfwise'::regnamespace;
  IF bad IS NOT NULL OR n_sequences<>expect_tables-2 THEN
    RAISE EXCEPTION 'Check identity sequences (% found). Invalid type or bounds: %',n_sequences,bad;
  END IF;
  RAISE NOTICE 'Verified % INTEGER primary keys, % compatible foreign keys, % INTEGER sequences',n_pk,n_fk,n_sequences;
END $checks$;
COMMIT;
