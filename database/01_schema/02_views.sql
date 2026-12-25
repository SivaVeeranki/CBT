-- =============================================================================
--  IHI CBT - Read models
--  CBT_TRAINING_SUMMARY_V feeds the training library (cards and list view).
--  It is mapped in EF Core as a keyless entity, so keep the column names in
--  step with TrainingSummaryView.cs.
-- =============================================================================

CREATE OR REPLACE VIEW CBT_TRAINING_SUMMARY_V AS
SELECT t.TRAINING_ID,
       t.ENGINE_ID,
       e.ENGINE_NAME,
       t.TITLE,
       t.DESCRIPTION,
       t.VERSION_NO,
       t.IS_ENABLED,
       t.IS_PUBLISHED,
       t.MODEL_ASSET_ID,
       t.THUMBNAIL_ASSET_ID,
       NVL(t.UPDATED_AT, t.CREATED_AT)                                              AS LAST_CHANGED_AT,
       COUNT(CASE WHEN s.MODE_CODE = 'PART_ID'     AND s.IS_ENABLED = 1 THEN 1 END) AS PART_ID_STEP_COUNT,
       COUNT(CASE WHEN s.MODE_CODE = 'ASSEMBLY'    AND s.IS_ENABLED = 1 THEN 1 END) AS ASSEMBLY_STEP_COUNT,
       COUNT(CASE WHEN s.MODE_CODE = 'DISASSEMBLY' AND s.IS_ENABLED = 1 THEN 1 END) AS DISASSEMBLY_STEP_COUNT
  FROM CBT_TRAINING t
  JOIN CBT_ENGINE e
    ON e.ENGINE_ID = t.ENGINE_ID
  LEFT JOIN CBT_TRAINING_STEP s
    ON s.TRAINING_ID = t.TRAINING_ID
 GROUP BY t.TRAINING_ID, t.ENGINE_ID, e.ENGINE_NAME, t.TITLE, t.DESCRIPTION, t.VERSION_NO,
          t.IS_ENABLED, t.IS_PUBLISHED, t.MODEL_ASSET_ID, t.THUMBNAIL_ASSET_ID,
          NVL(t.UPDATED_AT, t.CREATED_AT);

COMMENT ON TABLE CBT_TRAINING_SUMMARY_V IS 'Training library read model with enabled step counts per mode.';
