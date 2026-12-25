-- =============================================================================
--  IHI CBT - removes every database object created by install.sql.
--  DEVELOPMENT USE ONLY: all training data is lost.
-- =============================================================================
SET SERVEROUTPUT ON

DECLARE
    PROCEDURE drop_if_exists (p_type VARCHAR2, p_name VARCHAR2) IS
    BEGIN
        EXECUTE IMMEDIATE 'DROP ' || p_type || ' ' || p_name
            || CASE WHEN p_type = 'TABLE' THEN ' CASCADE CONSTRAINTS PURGE' END;
        DBMS_OUTPUT.PUT_LINE('Dropped ' || p_type || ' ' || p_name);
    EXCEPTION
        WHEN OTHERS THEN
            -- ORA-00942 table/view missing, ORA-04043 object missing
            IF SQLCODE NOT IN (-942, -4043) THEN
                RAISE;
            END IF;
    END;
BEGIN
    drop_if_exists('PACKAGE', 'CBT_TRAINING_PKG');
    drop_if_exists('VIEW',    'CBT_TRAINING_SUMMARY_V');
    drop_if_exists('TABLE',   'CBT_TRAINING_HISTORY');
    drop_if_exists('TABLE',   'CBT_TRAINING_COMPLETION');
    drop_if_exists('TABLE',   'CBT_STEP_ATTACHMENT');
    drop_if_exists('TABLE',   'CBT_TRAINING_STEP');
    drop_if_exists('TABLE',   'CBT_TRAINING');
    drop_if_exists('TABLE',   'CBT_ASSET');
    drop_if_exists('TABLE',   'CBT_PART');
    drop_if_exists('TABLE',   'CBT_PART_FAMILY');
    drop_if_exists('TABLE',   'CBT_ENGINE');
    drop_if_exists('TABLE',   'CBT_PASSWORD_RESET');
    drop_if_exists('TABLE',   'CBT_USER');
END;
/
