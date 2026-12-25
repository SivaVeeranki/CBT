-- =============================================================================
--  CBT_TRAINING_PKG - specification
--
--  Owns the training workflow rules that must hold no matter which client
--  writes to the database:
--    * every content change increments the training version and is audited;
--    * a training may only be published when both procedures have steps;
--    * a learner has at most one completion record per training and mode.
--
--  None of the procedures COMMIT. The caller (the API) owns the transaction so
--  that the EF Core changes and the version bump succeed or fail together.
--
--  Application errors raised (mapped to HTTP responses by the API):
--    -20001  training not found               -> 404
--    -20010  business rule violated           -> 409
-- =============================================================================
CREATE OR REPLACE PACKAGE CBT_TRAINING_PKG AS

    c_err_not_found   CONSTANT PLS_INTEGER := -20001;
    c_err_rule        CONSTANT PLS_INTEGER := -20010;

    c_mode_part_id    CONSTANT VARCHAR2(20) := 'PART_ID';
    c_mode_assembly   CONSTANT VARCHAR2(20) := 'ASSEMBLY';
    c_mode_disassembly CONSTANT VARCHAR2(20) := 'DISASSEMBLY';

    /**
     * Increments VERSION_NO of a training and writes a CONTENT_UPDATED history row.
     *
     * @param p_training_id  training whose content changed
     * @param p_changed_by   login id of the user making the change
     * @param p_summary      short human readable description of the change
     * @param o_version_no   the new version number
     */
    PROCEDURE bump_version (
        p_training_id  IN  CBT_TRAINING.TRAINING_ID%TYPE,
        p_changed_by   IN  VARCHAR2,
        p_summary      IN  VARCHAR2,
        o_version_no   OUT CBT_TRAINING.VERSION_NO%TYPE
    );

    /**
     * Publishes a training. Both the assembly and the disassembly procedure must
     * contain at least one enabled step. Re-publishing an already published
     * training starts a new version.
     */
    PROCEDURE publish_training (
        p_training_id  IN  CBT_TRAINING.TRAINING_ID%TYPE,
        p_changed_by   IN  VARCHAR2,
        o_version_no   OUT CBT_TRAINING.VERSION_NO%TYPE
    );

    /**
     * Records (or refreshes) a learner's completion of one training mode,
     * stamped with the training version that was completed.
     */
    PROCEDURE record_completion (
        p_user_id      IN  CBT_USER.USER_ID%TYPE,
        p_training_id  IN  CBT_TRAINING.TRAINING_ID%TYPE,
        p_mode_code    IN  VARCHAR2
    );

END CBT_TRAINING_PKG;
/
