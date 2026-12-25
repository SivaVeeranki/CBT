-- =============================================================================
--  IHI CBT - Seed: "Fan Module" training for the 1100G engine
--  Content is taken from the approved prototype. Items marked "Sample Content"
--  are placeholders that IHI still has to replace with approved text.
--
--  Run 01_master_data.sql first. Re-running this script does nothing if the
--  training already exists.
--
--  The file contains non-ASCII characters (em dash). Run it from a client using
--  UTF-8, e.g. in SQL*Plus / SQLcl:  set NLS_LANG=AMERICAN_AMERICA.AL32UTF8
-- =============================================================================
SET DEFINE OFF

DECLARE
    TYPE t_part IS RECORD (
        name         VARCHAR2(200),
        description  VARCHAR2(4000),
        location     VARCHAR2(2000),
        assembly     VARCHAR2(4000),   -- '|' separated assembly instructions, NULL = sample text
        hardware     VARCHAR2(1000)    -- 'Hardware;Qty;Check|...' rows of the Component Focus table
    );
    TYPE t_parts IS TABLE OF t_part;

    c_nl  CONSTANT VARCHAR2(2) := CHR(10) || CHR(10);

    l_parts        t_parts := t_parts();
    l_engine_id    CBT_ENGINE.ENGINE_ID%TYPE;
    l_family_id    CBT_PART_FAMILY.FAMILY_ID%TYPE;
    l_training_id  CBT_TRAINING.TRAINING_ID%TYPE;
    l_exists       PLS_INTEGER;

    -- Adds one part definition to the list ---------------------------------------
    PROCEDURE add_part (
        p_name VARCHAR2, p_description VARCHAR2, p_location VARCHAR2,
        p_assembly VARCHAR2 DEFAULT NULL, p_hardware VARCHAR2 DEFAULT NULL
    ) IS
    BEGIN
        l_parts.EXTEND;
        l_parts(l_parts.LAST).name        := p_name;
        l_parts(l_parts.LAST).description := p_description;
        l_parts(l_parts.LAST).location    := p_location;
        l_parts(l_parts.LAST).assembly    := p_assembly;
        l_parts(l_parts.LAST).hardware    := p_hardware;
    END add_part;

    -- Escapes text for use inside the HTML procedure documents --------------------
    FUNCTION html (p_text VARCHAR2) RETURN VARCHAR2 IS
    BEGIN
        RETURN REPLACE(REPLACE(REPLACE(p_text, '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
    END html;

    -- Turns 'a|b|c' into "Step 1 / Step 2 / ..." sections ----------------------------
    FUNCTION steps_document (p_steps VARCHAR2) RETURN VARCHAR2 IS
        l_result VARCHAR2(4000);
        l_index  PLS_INTEGER := 1;
        l_item   VARCHAR2(1000);
    BEGIN
        LOOP
            l_item := REGEXP_SUBSTR(p_steps, '[^|]+', 1, l_index);
            EXIT WHEN l_item IS NULL;
            l_result := l_result || '<h3>Step ' || l_index || '</h3><p>' || html(l_item) || '</p>';
            l_index := l_index + 1;
        END LOOP;
        RETURN l_result;
    END steps_document;

    -- Builds the "Component Focus" hardware table ------------------------------------
    FUNCTION hardware_table (p_rows VARCHAR2) RETURN VARCHAR2 IS
        l_result VARCHAR2(2000);
        l_row    VARCHAR2(300);
        l_index  PLS_INTEGER := 1;
    BEGIN
        IF p_rows IS NULL THEN
            RETURN NULL;
        END IF;
        l_result := '<h3>Component Focus</h3><table><thead><tr><th>Hardware</th><th>Qty</th><th>Training Check</th></tr></thead><tbody>';
        LOOP
            l_row := REGEXP_SUBSTR(p_rows, '[^|]+', 1, l_index);
            EXIT WHEN l_row IS NULL;
            l_result := l_result || '<tr><td>' || html(REGEXP_SUBSTR(l_row, '[^;]+', 1, 1))
                                 || '</td><td>' || html(REGEXP_SUBSTR(l_row, '[^;]+', 1, 2))
                                 || '</td><td>' || html(REGEXP_SUBSTR(l_row, '[^;]+', 1, 3)) || '</td></tr>';
            l_index := l_index + 1;
        END LOOP;
        RETURN l_result || '</tbody></table>';
    END hardware_table;

    FUNCTION sample_assembly (p_name VARCHAR2) RETURN VARCHAR2 IS
    BEGIN
        RETURN '<h3>Step 1</h3><p><b>Sample Content — For UI Demonstration Only</b></p>'
            || '<p>Identify the ' || html(p_name) || ' and review its location in the fan module using the model.</p>'
            || '<h3>Step 2</h3><p>Observe the illustrated assembly state and review the interface with adjacent '
            || 'components. Refer to the approved task for the actual installation method.</p>';
    END sample_assembly;

    FUNCTION sample_disassembly (p_name VARCHAR2) RETURN VARCHAR2 IS
    BEGIN
        RETURN '<h3>Step 1</h3><p><b>Sample Content — For UI Demonstration Only</b></p>'
            || '<p>Identify the ' || html(p_name) || ' in the assembled module and review its relationship with adjacent components.</p>'
            || '<h3>Step 2</h3><p>Observe the illustrative disassembly animation. Approved removal instructions and '
            || 'inspection criteria are required before practical use.</p>';
    END sample_disassembly;

    -- Inserts one step row --------------------------------------------------------
    PROCEDURE insert_step (
        p_mode VARCHAR2, p_sequence PLS_INTEGER, p_part t_part, p_procedure CLOB
    ) IS
        l_part_id CBT_PART.PART_ID%TYPE;
    BEGIN
        SELECT MAX(PART_ID) INTO l_part_id
          FROM CBT_PART
         WHERE FAMILY_ID = l_family_id AND UPPER(PART_NAME) = UPPER(p_part.name);

        INSERT INTO CBT_TRAINING_STEP (
            TRAINING_ID, MODE_CODE, SEQUENCE_NO, PART_ID, PART_NAME,
            DESCRIPTION, PART_LOCATION, PROCEDURE_HTML, MODEL_NODE_NAME
        ) VALUES (
            l_training_id, p_mode, p_sequence, l_part_id, p_part.name,
            p_part.description, p_part.location, p_procedure, p_part.name
        );
    END insert_step;
BEGIN
    SELECT ENGINE_ID INTO l_engine_id FROM CBT_ENGINE WHERE UPPER(ENGINE_NAME) = '1100G';
    SELECT FAMILY_ID INTO l_family_id
      FROM CBT_PART_FAMILY WHERE ENGINE_ID = l_engine_id AND UPPER(FAMILY_NAME) = 'FAN MODULE';

    SELECT COUNT(*) INTO l_exists
      FROM CBT_TRAINING WHERE ENGINE_ID = l_engine_id AND UPPER(TITLE) = 'FAN MODULE';
    IF l_exists > 0 THEN
        DBMS_OUTPUT.PUT_LINE('Fan Module training already exists - seed skipped.');
        RETURN;
    END IF;

    -- Part catalogue (assembly order) ------------------------------------------------
    add_part('Inlet Guide Vane',
        'Sample Content: The inlet guide vane guides airflow towards the downstream flow passage.',
        'Sample Location: Annular inlet region.');
    add_part('Fan Shaft',
        'Sample Content: The fan shaft transmits rotational motion through the fan rotor system.',
        'Sample Location: Central axis of the fan module.');
    add_part('BRG 1-1.5 Rollers',
        'Sample Content: The rollers are rolling elements within the bearing group.',
        'Sample Location: Within the BRG 1-1.5 assembly.');
    add_part('BRG 1-1.5 Support',
        'Sample Content: The bearing support provides a structural interface for the bearing group.',
        'Sample Location: Central bearing support region.');
    add_part('Fan Hub',
        'The fan blade dovetail root interfaces with the fan hub assembly slots to transmit centrifugal and aerodynamic loads.',
        'Illustration-Based Location: Fan blade dovetail root interface; inlet cone mounts to the fan hub.');
    add_part('Lock Plate For Fan Shaft',
        'Sample Content: The lock plate is a retention component associated with the fan shaft.',
        'Sample Location: Fan shaft retention interface.');
    add_part('Retaining Ring For Fan Shaft',
        'Sample Content: The retaining ring provides axial retention at the shaft interface.',
        'Sample Location: Fan shaft retention region.');
    add_part('Structural Guide Vane',
        'Sample Content: The structural guide vane forms part of the supporting and airflow-guiding structure.',
        'Sample Location: Annular passage downstream of the fan.');
    add_part('Fan Case',
        'Sample Content: Fan case is the outer enclosure of the fan module, as shown in the supplied illustrations.',
        'Illustration-Based Location: Outer enclosure, as shown in the module isometric and sectional views.');
    add_part('Fan Blade',
        'Fan blades draw large volumes of air into the engine, accelerate the airflow to generate thrust, and direct a portion of the airflow into the core engine for compression.'
        || c_nl || 'Fan blades aerodynamic design enhances engine performance and efficiency, while the reinforced leading edges improve durability and reduce the effects of FOD and bird-strike impacts.'
        || c_nl || 'The fan blade dovetail root interfaces with the fan hub assembly slots to transmit centrifugal and aerodynamic loads.'
        || c_nl || 'Front and rear lock rings retain the blades in their correct axial position, while composite under-root spacers located beneath each blade provide radial preload to reduce fan rotor vibration.',
        'Illustration-Based Location: Fan hub assembly slots; front and rear lock rings retain the blades axially.',
        'Identify fan hub, fan blades, spacer and lockring.|Review mating and seating surfaces.|Install the fan blade with the No. 1 mark into the fan blade slot.|Install the remaining fan blades into the fan blade slot.|Install the spacer between the fan blade and the hub slot.|Install the lockring.|Do a visual inspection of the assembled parts.',
        'Fan blade;20;Identification and mating surface|Spacer;20;Identify and condition|Lockring;1;Identify and condition');
    add_part('Spacer For Fan Blade',
        'Front and rear lock rings retain the blades in their correct axial position, while composite under-root spacers located beneath each blade provide radial preload to reduce fan rotor vibration.',
        'Illustration-Based Location: Beneath each fan blade, between the blade and hub slot.',
        'Install the spacer between the fan blade and the hub slot.',
        'Spacer;20;Identify and condition');
    add_part('Lockring For Fan Blade',
        'Front and rear lock rings retain the blades in their correct axial position, while composite under-root spacers located beneath each blade provide radial preload to reduce fan rotor vibration.',
        'Illustration-Based Location: Fan blade axial retention interface.',
        'Install the lockring.|Do a visual inspection of the assembled parts.',
        'Lockring;1;Identify and condition');
    add_part('Inlet Cone',
        'The inlet cone is located at the front of the fan rotor assembly. Constructed from composite material, it serves as an aerodynamic structure that directs airflow smoothly through the fan hub region while protecting internal hub components.',
        'The inlet cone is located at the front of the fan rotor assembly.',
        'Identify inlet cone, bolts and washers.|Review mating and seating surfaces.|Install the inlet cone to the fan hub with the bolts and washers.|Torque the bolts as per the manual requirement.|Do a visual inspection of the assembled parts.',
        'Inlet Cone;1;Identification and mating surface|Bolts;5;Identify and condition|Washers;5;Identify and condition');
    add_part('Inlet Cone Cover',
        'The inlet cone cover is located at the front of the fan rotor assembly and is manufactured from composite. It creates a smooth transition around the inlet cone, reducing airflow disturbances.',
        'The inlet cone cover is located at the front of the fan rotor assembly and is manufactured from composite.',
        'Identify inlet cone cover, bolts and washers.|Review mating and seating surfaces.|Install the inlet cone cover to the inlet cone with the bolts and washers.|Torque the bolts as per the manual requirement.|Do a visual inspection of the assembled parts.',
        'Inlet Cone Cover;1;Identification and mating surface|Bolts;5;Identify and condition|Washers;5;Identify and condition');

    -- Training header -------------------------------------------------------------
    INSERT INTO CBT_TRAINING (ENGINE_ID, TITLE, DESCRIPTION, VERSION_NO, IS_ENABLED, IS_PUBLISHED, PUBLISHED_AT)
    VALUES (l_engine_id,
            'Fan Module',
            'Identify the major fan module components and use the 3D model to understand their location and function within the engine.',
            1, 1, 1, SYS_EXTRACT_UTC(SYSTIMESTAMP))
    RETURNING TRAINING_ID INTO l_training_id;

    -- Steps for the three modes -----------------------------------------------------
    FOR i IN 1 .. l_parts.COUNT LOOP
        insert_step('PART_ID', i, l_parts(i), NULL);

        insert_step('ASSEMBLY', i, l_parts(i),
            CASE WHEN l_parts(i).assembly IS NULL
                 THEN sample_assembly(l_parts(i).name)
                 ELSE steps_document(l_parts(i).assembly) || hardware_table(l_parts(i).hardware)
            END);

        -- Disassembly runs in reverse: the last part fitted is the first removed.
        insert_step('DISASSEMBLY', l_parts.COUNT - i + 1, l_parts(i), sample_disassembly(l_parts(i).name));
    END LOOP;

    COMMIT;
    DBMS_OUTPUT.PUT_LINE('Fan Module training created with id ' || l_training_id || '.');
END;
/
