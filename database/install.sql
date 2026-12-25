-- =============================================================================
--  IHI CBT - database installation
--  Usage (SQL*Plus / SQLcl, connected as the schema owner, from this folder):
--      SQL> @install.sql
-- =============================================================================
WHENEVER SQLERROR EXIT SQL.SQLCODE ROLLBACK
SET SERVEROUTPUT ON
SET DEFINE OFF

PROMPT ===== Tables =====
@01_schema/01_tables.sql

PROMPT ===== Views =====
@01_schema/02_views.sql

PROMPT ===== PL/SQL packages =====
@02_plsql/cbt_training_pkg.pks
@02_plsql/cbt_training_pkg.pkb

PROMPT ===== Seed data =====
@03_seed/01_master_data.sql
@03_seed/02_fan_module_training.sql

PROMPT ===== Done =====
