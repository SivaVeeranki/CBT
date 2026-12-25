-- =============================================================================
--  IHI CBT - Seed: master data (engine model, part family, parts)
--  Source: the approved prototype (prototype/IHI_CBT_Option_03_*.html).
--  Safe to re-run: rows are only inserted when they do not exist yet.
-- =============================================================================
SET DEFINE OFF

DECLARE
    TYPE t_names IS TABLE OF VARCHAR2(200);

    -- Parts in assembly order, exactly as listed in the Fan Module presentation.
    l_parts t_names := t_names(
        'Inlet Guide Vane',
        'Fan Shaft',
        'BRG 1-1.5 Rollers',
        'BRG 1-1.5 Support',
        'Fan Hub',
        'Lock Plate For Fan Shaft',
        'Retaining Ring For Fan Shaft',
        'Structural Guide Vane',
        'Fan Case',
        'Fan Blade',
        'Spacer For Fan Blade',
        'Lockring For Fan Blade',
        'Inlet Cone',
        'Inlet Cone Cover'
    );

    l_engine_id  CBT_ENGINE.ENGINE_ID%TYPE;
    l_family_id  CBT_PART_FAMILY.FAMILY_ID%TYPE;
BEGIN
    -- Engine model --------------------------------------------------------------
    MERGE INTO CBT_ENGINE e
    USING (SELECT '1100G' AS ENGINE_NAME FROM DUAL) src
       ON (UPPER(e.ENGINE_NAME) = UPPER(src.ENGINE_NAME))
     WHEN NOT MATCHED THEN INSERT (ENGINE_NAME) VALUES (src.ENGINE_NAME);

    SELECT ENGINE_ID INTO l_engine_id FROM CBT_ENGINE WHERE UPPER(ENGINE_NAME) = '1100G';

    -- Part family ---------------------------------------------------------------
    MERGE INTO CBT_PART_FAMILY f
    USING (SELECT l_engine_id AS ENGINE_ID, 'Fan Module' AS FAMILY_NAME FROM DUAL) src
       ON (f.ENGINE_ID = src.ENGINE_ID AND UPPER(f.FAMILY_NAME) = UPPER(src.FAMILY_NAME))
     WHEN NOT MATCHED THEN INSERT (ENGINE_ID, FAMILY_NAME) VALUES (src.ENGINE_ID, src.FAMILY_NAME);

    SELECT FAMILY_ID INTO l_family_id
      FROM CBT_PART_FAMILY
     WHERE ENGINE_ID = l_engine_id AND UPPER(FAMILY_NAME) = 'FAN MODULE';

    -- Parts -----------------------------------------------------------------------
    FOR i IN 1 .. l_parts.COUNT LOOP
        MERGE INTO CBT_PART p
        USING (SELECT l_family_id AS FAMILY_ID, l_parts(i) AS PART_NAME FROM DUAL) src
           ON (p.FAMILY_ID = src.FAMILY_ID AND UPPER(p.PART_NAME) = UPPER(src.PART_NAME))
         WHEN NOT MATCHED THEN INSERT (FAMILY_ID, PART_NAME) VALUES (src.FAMILY_ID, src.PART_NAME);
    END LOOP;

    COMMIT;
END;
/
