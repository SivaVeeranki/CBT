-- =============================================================================
--  CBT_TRAINING_PKG - body
-- =============================================================================
CREATE OR REPLACE PACKAGE BODY CBT_TRAINING_PKG AS

    -- Current UTC time; all audit columns are stored in UTC.
    FUNCTION utc_now RETURN TIMESTAMP IS
    BEGIN
        RETURN SYS_EXTRACT_UTC(SYSTIMESTAMP);
    END utc_now;

    -- Writes one history row for a training.
    PROCEDURE write_history (
        p_training_id  IN NUMBER,
        p_version_no   IN NUMBER,
        p_action_code  IN VARCHAR2,
        p_summary      IN VARCHAR2,
        p_changed_by   IN VARCHAR2
    ) IS
    BEGIN
        INSERT INTO CBT_TRAINING_HISTORY (TRAINING_ID, VERSION_NO, ACTION_CODE, SUMMARY, CHANGED_BY, CHANGED_AT)
        VALUES (p_training_id, p_version_no, p_action_code, SUBSTR(p_summary, 1, 500), p_changed_by, utc_now);
    END write_history;

    -- Counts the enabled steps of one mode.
    FUNCTION enabled_step_count (
        p_training_id IN NUMBER,
        p_mode_code   IN VARCHAR2
    ) RETURN PLS_INTEGER IS
        l_count PLS_INTEGER;
    BEGIN
        SELECT COUNT(*)
          INTO l_count
          FROM CBT_TRAINING_STEP
         WHERE TRAINING_ID = p_training_id
           AND MODE_CODE   = p_mode_code
           AND IS_ENABLED  = 1;
        RETURN l_count;
    END enabled_step_count;

    -- ------------------------------------------------------------------------
    PROCEDURE bump_version (
        p_training_id  IN  CBT_TRAINING.TRAINING_ID%TYPE,
        p_changed_by   IN  VARCHAR2,
        p_summary      IN  VARCHAR2,
        o_version_no   OUT CBT_TRAINING.VERSION_NO%TYPE
    ) IS
    BEGIN
        UPDATE CBT_TRAINING
           SET VERSION_NO = VERSION_NO + 1,
               UPDATED_AT = utc_now,
               UPDATED_BY = p_changed_by
         WHERE TRAINING_ID = p_training_id
        RETURNING VERSION_NO INTO o_version_no;

        IF SQL%ROWCOUNT = 0 THEN
            RAISE_APPLICATION_ERROR(c_err_not_found, 'Training ' || p_training_id || ' was not found.');
        END IF;

        write_history(p_training_id, o_version_no, 'CONTENT_UPDATED', p_summary, p_changed_by);
    END bump_version;

    -- ------------------------------------------------------------------------
    PROCEDURE publish_training (
        p_training_id  IN  CBT_TRAINING.TRAINING_ID%TYPE,
        p_changed_by   IN  VARCHAR2,
        o_version_no   OUT CBT_TRAINING.VERSION_NO%TYPE
    ) IS
        l_is_published CBT_TRAINING.IS_PUBLISHED%TYPE;
    BEGIN
        -- Lock the row so two administrators cannot publish the same version twice.
        BEGIN
            SELECT IS_PUBLISHED, VERSION_NO
              INTO l_is_published, o_version_no
              FROM CBT_TRAINING
             WHERE TRAINING_ID = p_training_id
               FOR UPDATE;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(c_err_not_found, 'Training ' || p_training_id || ' was not found.');
        END;

        IF enabled_step_count(p_training_id, c_mode_assembly) = 0
           OR enabled_step_count(p_training_id, c_mode_disassembly) = 0 THEN
            RAISE_APPLICATION_ERROR(c_err_rule, 'Add steps to both procedures before publishing.');
        END IF;

        IF l_is_published = 1 THEN
            o_version_no := o_version_no + 1;
        END IF;

        UPDATE CBT_TRAINING
           SET IS_PUBLISHED = 1,
               PUBLISHED_AT = utc_now,
               VERSION_NO   = o_version_no,
               UPDATED_AT   = utc_now,
               UPDATED_BY   = p_changed_by
         WHERE TRAINING_ID = p_training_id;

        write_history(p_training_id, o_version_no, 'PUBLISHED', 'Training published', p_changed_by);
    END publish_training;

    -- ------------------------------------------------------------------------
    PROCEDURE record_completion (
        p_user_id      IN  CBT_USER.USER_ID%TYPE,
        p_training_id  IN  CBT_TRAINING.TRAINING_ID%TYPE,
        p_mode_code    IN  VARCHAR2
    ) IS
        l_version_no CBT_TRAINING.VERSION_NO%TYPE;
    BEGIN
        IF p_mode_code NOT IN (c_mode_part_id, c_mode_assembly, c_mode_disassembly) THEN
            RAISE_APPLICATION_ERROR(c_err_rule, 'Unknown training mode ' || p_mode_code || '.');
        END IF;

        BEGIN
            SELECT VERSION_NO
              INTO l_version_no
              FROM CBT_TRAINING
             WHERE TRAINING_ID = p_training_id;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                RAISE_APPLICATION_ERROR(c_err_not_found, 'Training ' || p_training_id || ' was not found.');
        END;

        MERGE INTO CBT_TRAINING_COMPLETION c
        USING (SELECT p_user_id AS USER_ID, p_training_id AS TRAINING_ID, p_mode_code AS MODE_CODE FROM DUAL) src
           ON (c.USER_ID = src.USER_ID AND c.TRAINING_ID = src.TRAINING_ID AND c.MODE_CODE = src.MODE_CODE)
         WHEN MATCHED THEN
              UPDATE SET c.TRAINING_VERSION = l_version_no,
                         c.COMPLETED_AT     = utc_now
         WHEN NOT MATCHED THEN
              INSERT (USER_ID, TRAINING_ID, MODE_CODE, TRAINING_VERSION, COMPLETED_AT)
              VALUES (src.USER_ID, src.TRAINING_ID, src.MODE_CODE, l_version_no, utc_now);
    END record_completion;

END CBT_TRAINING_PKG;
/
