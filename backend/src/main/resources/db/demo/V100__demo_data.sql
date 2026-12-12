-- =====================================================================================
-- DEMO DATA ONLY (loaded only with the "demo" Spring profile).
-- All stations, people, vehicles and transactions below are fictional.
-- Passwords and station secrets are NOT stored here: DemoBootstrap sets them at startup
-- from the DEMO_USER_PASSWORD / DEMO_STATION_PASSWORD environment variables.
-- =====================================================================================
DO $$
DECLARE
    v_city RECORD;
    v_station_id BIGINT;
    v_n INT := 0;
    v_kind INT;
    v_types TEXT[];
    v_powers NUMERIC[];
    v_station_power NUMERIC;
    v_tariff BIGINT;
    v_operator BIGINT;
    v_manufacturer TEXT;
    v_model TEXT;
    v_user_id BIGINT;
    v_first TEXT; v_last TEXT; v_female BOOLEAN;
    m_first TEXT[] := ARRAY['Георги','Иван','Димитър','Николай','Петър','Христо','Стоян','Александър','Мартин','Борис'];
    f_first TEXT[] := ARRAY['Мария','Елена','Йорданка','Десислава','Виктория','Цветелина','Гергана','Николета','Радостина','Ивана'];
    lasts   TEXT[] := ARRAY['Иванов','Петров','Георгиев','Димитров','Николов','Стоянов','Христов','Тодоров','Илиев','Маринов'];
    makes   TEXT[] := ARRAY['Tesla','Volkswagen','Renault','Nissan','Hyundai','Kia','BMW','Škoda','Dacia','BYD'];
    models  TEXT[] := ARRAY['Model 3','ID.3','Zoe','Leaf','Kona Electric','EV6','i4','Enyaq','Spring','Atto 3'];
    batt    NUMERIC[] := ARRAY[60,58,52,40,64,77,81,77,27,60];
    vconn   TEXT[] := ARRAY['CCS2','CCS2','TYPE_2','CHADEMO','CCS2','CCS2','CCS2','CCS2','CCS2','CCS2'];
    i INT; j INT;
    v_snapshot BIGINT;
    v_conn RECORD;
    v_start TIMESTAMPTZ; v_minutes INT; v_energy NUMERIC; v_cost NUMERIC; v_price NUMERIC;
    v_local_hour INT; v_session_id BIGINT; v_payment_id BIGINT; v_meter BIGINT;
    v_tariff_row RECORD;
    v_customers BIGINT[];
BEGIN
    PERFORM setseed(0.42);

    -- ---------- Operators ----------
    INSERT INTO operators(name, company_number, email, phone) VALUES
      ('VoltConnect Демо Запад', 'BG000000001', 'west@voltconnect.demo', '+359 2 000 0001'),
      ('VoltConnect Демо Център', 'BG000000002', 'center@voltconnect.demo', '+359 32 000 002'),
      ('VoltConnect Демо Изток', 'BG000000003', 'east@voltconnect.demo', '+359 52 000 003');

    -- ---------- Tariffs ----------
    INSERT INTO tariffs(name, price_per_kwh, price_per_minute, start_fee, idle_fee_per_minute, idle_grace_minutes, night_price_per_kwh, night_start, night_end) VALUES
      ('Стандарт AC',        0.3500, 0.0000, 0.00, 0.1000, 15, 0.2800, '22:00', '06:00'),
      ('Бърз DC',            0.4900, 0.0000, 0.50, 0.2000, 10, NULL, NULL, NULL),
      ('Ултра бърз HPC',     0.5900, 0.0000, 1.00, 0.3000, 10, NULL, NULL, NULL),
      ('Нощен икономичен AC',0.3000, 0.0000, 0.00, 0.0500, 30, 0.2200, '23:00', '07:00'),
      ('Време-базиран',      0.2500, 0.0200, 0.00, 0.1000, 15, NULL, NULL, NULL);

    INSERT INTO tariff_snapshots(tariff_id, name, currency, price_per_kwh, price_per_minute, start_fee, idle_fee_per_minute, idle_grace_minutes, night_price_per_kwh, night_start, night_end, created_at)
      SELECT id, name, currency, price_per_kwh, price_per_minute, start_fee, idle_fee_per_minute, idle_grace_minutes, night_price_per_kwh, night_start, night_end, now() - interval '400 days'
      FROM tariffs ORDER BY id;

    INSERT INTO promo_codes(code, discount_percent, valid_from, valid_to, max_uses) VALUES
      ('VOLT10', 10, now() - interval '30 days', now() + interval '365 days', 1000),
      ('DEMO25', 25, now() - interval '30 days', now() + interval '90 days', 100);

    -- ---------- Stations & connectors (5 per city = 50 stations, 3 connectors each = 150) ----------
    FOR v_city IN
        SELECT * FROM (VALUES
          ('София', 42.6977, 23.3219, 1, ARRAY['бул. Витоша 100','бул. Цариградско шосе 115','бул. България 69','бул. Александър Малинов 51','ул. Околовръстен път 214']),
          ('Перник', 42.6052, 23.0378, 1, ARRAY['ул. Кракра 2','бул. Европа 15','ул. Отец Паисий 26','ул. Св. Св. Кирил и Методий 40','ул. Юрий Гагарин 8']),
          ('Благоевград', 42.0209, 23.0943, 1, ARRAY['пл. Македония 1','ул. Тодор Александров 21','бул. Св. Димитър Солунски 18','ул. Иван Михайлов 66','ул. Покровнишко шосе 3']),
          ('Банско', 41.8383, 23.4885, 1, ARRAY['ул. Пирин 96','ул. Цар Симеон 12','пл. Никола Вапцаров 3','ул. Тодор Александров 5','ул. Глазне 20']),
          ('Пловдив', 42.1354, 24.7453, 2, ARRAY['бул. Марица 154','бул. Руски 50','бул. Христо Ботев 82','бул. Цар Борис III Обединител 36','бул. Асен Златаров 1']),
          ('Стара Загора', 42.4258, 25.6345, 2, ARRAY['бул. Цар Симеон Велики 100','бул. Руски 27','ул. Генерал Столетов 66','бул. Патриарх Евтимий 16','ул. Хаджи Димитър 2']),
          ('Велико Търново', 43.0757, 25.6172, 2, ARRAY['бул. България 2','ул. Никола Габровски 59','ул. Магистрална 15','ул. Васил Левски 18','ул. Опълченска 1']),
          ('Варна', 43.2141, 27.9147, 3, ARRAY['бул. Владислав Варненчик 186','бул. Сливница 2','бул. Христо Смирненски 2','бул. Княз Борис I 115','бул. Приморски 31']),
          ('Бургас', 42.5048, 27.4626, 3, ARRAY['бул. Транспортна 1','ул. Александровска 101','бул. Стефан Стамболов 7','бул. Демокрация 52','ул. Иван Вазов 3']),
          ('Русе', 43.8356, 25.9657, 3, ARRAY['бул. Липник 115','ул. Александровска 97','бул. Цар Освободител 22','бул. Скобелев 19','ул. Борисова 46'])
        ) AS c(city, lat, lng, op_idx, streets)
    LOOP
        SELECT id INTO v_operator FROM operators ORDER BY id OFFSET v_city.op_idx - 1 LIMIT 1;
        FOR i IN 1..5 LOOP
            v_n := v_n + 1;
            v_kind := v_n % 5;
            IF v_kind = 0 THEN
                v_types := ARRAY['TYPE_2','TYPE_2','TYPE_2']; v_powers := ARRAY[22,22,22]; v_station_power := 22;
                v_manufacturer := 'Wallbox'; v_model := 'Commander 2'; v_tariff := 1;
            ELSIF v_kind = 1 THEN
                v_types := ARRAY['CCS2','CHADEMO','TYPE_2']; v_powers := ARRAY[60,50,22]; v_station_power := 60;
                v_manufacturer := 'ABB'; v_model := 'Terra 54'; v_tariff := 2;
            ELSIF v_kind = 2 THEN
                v_types := ARRAY['CCS2','CCS2','NACS']; v_powers := ARRAY[150,150,150]; v_station_power := 300;
                v_manufacturer := 'Alpitronic'; v_model := 'Hypercharger HYC300'; v_tariff := 3;
            ELSIF v_kind = 3 THEN
                v_types := ARRAY['TYPE_2','TYPE_2','SCHUKO']; v_powers := ARRAY[11,11,3.7]; v_station_power := 22;
                v_manufacturer := 'Siemens'; v_model := 'VersiCharge'; v_tariff := 4;
            ELSE
                v_types := ARRAY['CCS2','CHADEMO','TYPE_2']; v_powers := ARRAY[50,50,22]; v_station_power := 50;
                v_manufacturer := 'Kempower'; v_model := 'Satellite'; v_tariff := 5;
            END IF;

            INSERT INTO charging_stations(code, name, manufacturer, model, serial_number, ocpp_id, firmware_version, country, city, address,
                    latitude, longitude, max_power_kw, opening_hours, operator_id, tariff_id, description, is_demo, supported_features)
            VALUES ('ST-' || lpad(v_n::text, 3, '0'),
                    'VoltConnect ' || v_city.city || ' ' || i || ' (демо)',
                    v_manufacturer, v_model, 'SN-DEMO-' || lpad(v_n::text, 5, '0'),
                    'VC-DEMO-' || lpad(v_n::text, 3, '0'),
                    CASE WHEN v_n % 3 = 0 THEN '2.4.1' ELSE '3.1.0' END,
                    'BG', v_city.city, v_city.streets[i],
                    round((v_city.lat + ((v_n * 37) % 11 - 5) * 0.0045)::numeric, 6),
                    round((v_city.lng + ((v_n * 53) % 13 - 6) * 0.0055)::numeric, 6),
                    v_station_power,
                    CASE WHEN v_kind = 3 THEN '07:00-23:00' ELSE '24/7' END,
                    v_operator, (SELECT id FROM tariffs ORDER BY id OFFSET v_tariff - 1 LIMIT 1),
                    'Демонстрационна станция. Не съществува физически и се обслужва от OCPP симулатора.',
                    TRUE,
                    CASE WHEN v_n % 7 = 0 THEN 'Core' ELSE 'Core,RemoteTrigger,Reservation' END)
            RETURNING id INTO v_station_id;

            FOR j IN 1..3 LOOP
                INSERT INTO connectors(station_id, connector_number, connector_type_id, max_power_kw, status)
                VALUES (v_station_id, j, (SELECT id FROM connector_types WHERE code = v_types[j]), v_powers[j], 'OFFLINE');
            END LOOP;
        END LOOP;
    END LOOP;

    -- ---------- Users (4 role test accounts + 96 others = 100) ----------
    INSERT INTO users(email, first_name, last_name, phone, id_tag, is_demo) VALUES
      ('admin@voltconnect.demo', 'Админ', 'Демо', '+359 888 000 001', 'TMP1', TRUE),
      ('operator@voltconnect.demo', 'Оператор', 'Демо', '+359 888 000 002', 'TMP2', TRUE),
      ('technician@voltconnect.demo', 'Техник', 'Демо', '+359 888 000 003', 'TMP3', TRUE),
      ('customer@voltconnect.demo', 'Клиент', 'Демо', '+359 888 000 004', 'TMP4', TRUE);
    FOR i IN 5..100 LOOP
        v_female := (i % 2 = 0);
        v_first := CASE WHEN v_female THEN f_first[1 + (i * 7) % 10] ELSE m_first[1 + (i * 3) % 10] END;
        v_last := lasts[1 + (i * 11) % 10] || CASE WHEN v_female THEN 'а' ELSE '' END;
        INSERT INTO users(email, first_name, last_name, phone, id_tag, is_demo)
        VALUES (CASE WHEN i <= 6 THEN 'operator' || i ELSE CASE WHEN i <= 8 THEN 'technician' || i ELSE 'customer' || i END END || '@voltconnect.demo',
                v_first, v_last, '+359 888 ' || lpad((100000 + i * 37)::text, 6, '0'), 'TMP' || i, TRUE);
    END LOOP;
    UPDATE users SET id_tag = 'VCU' || lpad(id::text, 6, '0'), created_at = now() - (random() * 360 || ' days')::interval;

    INSERT INTO user_roles(user_id, role_id) SELECT u.id, r.id FROM users u, roles r WHERE r.name = 'ADMIN' AND u.email = 'admin@voltconnect.demo';
    INSERT INTO user_roles(user_id, role_id) SELECT u.id, r.id FROM users u, roles r WHERE r.name = 'OPERATOR' AND (u.email = 'operator@voltconnect.demo' OR u.email LIKE 'operator_@voltconnect.demo');
    INSERT INTO user_roles(user_id, role_id) SELECT u.id, r.id FROM users u, roles r WHERE r.name = 'TECHNICIAN' AND (u.email = 'technician@voltconnect.demo' OR u.email LIKE 'technician_@voltconnect.demo');
    INSERT INTO user_roles(user_id, role_id) SELECT u.id, r.id FROM users u, roles r WHERE r.name = 'CUSTOMER' AND u.email LIKE 'customer%';
    UPDATE users SET operator_id = (SELECT min(id) FROM operators) WHERE email IN ('operator@voltconnect.demo');
    UPDATE users SET operator_id = (SELECT min(id) + 1 FROM operators) WHERE email = 'operator5@voltconnect.demo';
    UPDATE users SET operator_id = (SELECT min(id) + 2 FROM operators) WHERE email = 'operator6@voltconnect.demo';

    -- ---------- Vehicles (one per customer, every 4th customer has two) ----------
    FOR v_user_id IN SELECT u.id FROM users u WHERE u.email LIKE 'customer%' ORDER BY u.id LOOP
        FOR j IN 1..(CASE WHEN v_user_id % 4 = 0 THEN 2 ELSE 1 END) LOOP
            i := 1 + ((v_user_id * 7 + j * 3) % 10);
            INSERT INTO vehicles(user_id, make, model, license_plate, battery_capacity_kwh, connector_type_id)
            VALUES (v_user_id, makes[i], models[i],
                    (ARRAY['CB','PK','PB','B','A','E','EB','P','BT','CT'])[1 + (v_user_id % 10)] || ' ' || lpad(((v_user_id * 97 + j * 13) % 9000 + 1000)::text, 4, '0') || ' ' || (ARRAY['AB','KX','MT','HP','EC'])[1 + (j + v_user_id) % 5],
                    batt[i], (SELECT id FROM connector_types WHERE code = vconn[i]));
        END LOOP;
    END LOOP;

    -- ---------- 2000 historical charging sessions over the last 12 months ----------
    v_customers := ARRAY(SELECT id FROM users WHERE email LIKE 'customer%' ORDER BY id);
    FOR i IN 1..2000 LOOP
        SELECT c.id AS connector_id, c.station_id, c.max_power_kw, ct.current_type, s.tariff_id
          INTO v_conn
          FROM connectors c JOIN connector_types ct ON ct.id = c.connector_type_id JOIN charging_stations s ON s.id = c.station_id
          ORDER BY c.id OFFSET floor(random() * 150)::int LIMIT 1;
        v_user_id := v_customers[1 + floor(random() * array_length(v_customers, 1))::int];
        v_local_hour := 6 + floor(((random() + random()) / 2) * 17);
        v_start := ((current_date - (1 + floor(364 * power(random(), 1.4)))::int)::timestamp
                    + make_interval(hours => v_local_hour, mins => floor(random() * 60)::int)) AT TIME ZONE 'Europe/Sofia';
        IF v_conn.current_type = 'AC' THEN
            v_minutes := 45 + floor(random() * 200);
            v_energy := round(least(v_conn.max_power_kw * v_minutes / 60.0 * (0.55 + random() * 0.35), 60)::numeric, 3);
        ELSE
            v_minutes := 15 + floor(random() * 40);
            v_energy := round(least(v_conn.max_power_kw * v_minutes / 60.0 * (0.45 + random() * 0.35), 75)::numeric, 3);
        END IF;
        SELECT t.* INTO v_tariff_row FROM tariff_snapshots t WHERE t.tariff_id = v_conn.tariff_id;
        v_price := v_tariff_row.price_per_kwh;
        IF v_tariff_row.night_start IS NOT NULL AND (
             (v_tariff_row.night_start > v_tariff_row.night_end AND (make_time(v_local_hour,0,0) >= v_tariff_row.night_start OR make_time(v_local_hour,0,0) < v_tariff_row.night_end))
          OR (v_tariff_row.night_start < v_tariff_row.night_end AND make_time(v_local_hour,0,0) >= v_tariff_row.night_start AND make_time(v_local_hour,0,0) < v_tariff_row.night_end)) THEN
            v_price := v_tariff_row.night_price_per_kwh;
        END IF;
        v_cost := round(v_tariff_row.start_fee + v_energy * v_price + v_minutes * v_tariff_row.price_per_minute, 2);
        v_meter := 1000000 + i * 50000;

        INSERT INTO charging_sessions(transaction_id, user_id, vehicle_id, station_id, connector_id, id_tag, start_time, end_time,
                meter_start_wh, meter_stop_wh, energy_kwh, tariff_snapshot_id, total_cost, status, stop_reason, start_source, last_charging_at, created_at, updated_at)
        VALUES (nextval('ocpp_transaction_seq'), v_user_id,
                (SELECT id FROM vehicles WHERE user_id = v_user_id ORDER BY id LIMIT 1),
                v_conn.station_id, v_conn.connector_id, 'VCU' || lpad(v_user_id::text, 6, '0'),
                v_start, v_start + make_interval(mins => v_minutes),
                v_meter, v_meter + (v_energy * 1000)::bigint, v_energy, v_tariff_row.id, v_cost, 'COMPLETED',
                (ARRAY['Local','EVDisconnected','Remote'])[1 + floor(random() * 3)::int],
                (ARRAY['APP','RFID','APP'])[1 + floor(random() * 3)::int],
                v_start + make_interval(mins => v_minutes), v_start, v_start + make_interval(mins => v_minutes))
        RETURNING id INTO v_session_id;

        INSERT INTO payments(session_id, user_id, amount, status, provider, provider_ref, created_at, updated_at)
        VALUES (v_session_id, v_user_id, v_cost, 'SUCCEEDED', 'DEMO', 'demo_' || md5(v_session_id::text), v_start + make_interval(mins => v_minutes), v_start + make_interval(mins => v_minutes))
        RETURNING id INTO v_payment_id;

        INSERT INTO invoices(payment_id, invoice_number, net_amount, vat_amount, total_amount, issued_at)
        VALUES (v_payment_id, 'VC-' || to_char(v_start, 'YYYY') || '-' || lpad(nextval('invoice_number_seq')::text, 6, '0'),
                round(v_cost / 1.2, 2), v_cost - round(v_cost / 1.2, 2), v_cost, v_start + make_interval(mins => v_minutes));
    END LOOP;

    -- ---------- 200 reservations: 150 historical, 50 upcoming (non-overlapping) ----------
    FOR i IN 1..150 LOOP
        v_user_id := v_customers[1 + floor(random() * array_length(v_customers, 1))::int];
        v_start := date_trunc('hour', now()) - ((1 + floor(random() * 60)) || ' days')::interval + ((floor(random() * 12)) || ' hours')::interval;
        INSERT INTO reservations(user_id, connector_id, start_time, end_time, status, created_at, cancelled_at, reminder_sent, ocpp_sent)
        VALUES (v_user_id, (SELECT id FROM connectors ORDER BY id OFFSET floor(random() * 150)::int LIMIT 1),
                v_start, v_start + interval '45 minutes',
                (ARRAY['COMPLETED','COMPLETED','COMPLETED','CANCELLED','EXPIRED'])[1 + floor(random() * 5)::int],
                v_start - interval '1 day', NULL, TRUE, TRUE);
    END LOOP;
    UPDATE reservations SET cancelled_at = start_time - interval '2 hours' WHERE status = 'CANCELLED';
    FOR i IN 1..50 LOOP
        v_user_id := v_customers[1 + floor(random() * array_length(v_customers, 1))::int];
        v_start := date_trunc('hour', now()) + ((1 + i % 6) || ' days')::interval + ((8 + i % 10) || ' hours')::interval;
        INSERT INTO reservations(user_id, connector_id, start_time, end_time, status)
        VALUES (v_user_id, (SELECT id FROM connectors ORDER BY id OFFSET (i * 3 - 1) LIMIT 1), v_start, v_start + interval '60 minutes', 'CONFIRMED');
    END LOOP;

    -- ---------- 30 maintenance tickets + logs + fault events ----------
    FOR i IN 1..30 LOOP
        SELECT c.id AS connector_id, c.station_id INTO v_conn FROM connectors c ORDER BY c.id OFFSET floor(random() * 150)::int LIMIT 1;
        v_start := now() - ((floor(random() * 300)) || ' days')::interval;
        INSERT INTO maintenance_tickets(station_id, connector_id, title, description, error_code, priority, status, assigned_to, created_at, updated_at, resolved_at)
        VALUES (v_conn.station_id, v_conn.connector_id,
                (ARRAY['Конекторът не заключва','Грешка в електромера','Прегряване на кабела','Повреден дисплей','Загуба на комуникация','Грешка в заземяването'])[1 + i % 6],
                'Демонстрационен технически сигнал #' || i || '. Описание на установения проблем при проверка на място.',
                (ARRAY['ConnectorLockFailure','PowerMeterFailure','HighTemperature','OtherError','EVCommunicationError','GroundFailure'])[1 + i % 6],
                (ARRAY['LOW','MEDIUM','HIGH','CRITICAL'])[1 + i % 4],
                CASE WHEN i <= 18 THEN 'RESOLVED' WHEN i <= 22 THEN 'IN_PROGRESS' WHEN i <= 26 THEN 'ASSIGNED' ELSE 'OPEN' END,
                CASE WHEN i <= 26 THEN (SELECT id FROM users WHERE email = CASE WHEN i % 2 = 0 THEN 'technician@voltconnect.demo' ELSE 'technician7@voltconnect.demo' END) END,
                v_start, v_start, CASE WHEN i <= 18 THEN v_start + ((1 + i % 4) || ' days')::interval END)
        RETURNING id INTO v_session_id;
        INSERT INTO maintenance_logs(ticket_id, note, status_from, status_to, created_at)
        VALUES (v_session_id, 'Сигналът е регистриран в системата.', NULL, 'OPEN', v_start);
        INSERT INTO station_events(station_id, connector_id, event_type, details, created_at)
        VALUES (v_conn.station_id, v_conn.connector_id, 'FAULT', 'Демонстрационна неизправност', v_start);
    END LOOP;
    FOR i IN 1..60 LOOP
        SELECT c.id AS connector_id, c.station_id INTO v_conn FROM connectors c ORDER BY c.id OFFSET floor(random() * 150)::int LIMIT 1;
        INSERT INTO station_events(station_id, connector_id, event_type, details, created_at)
        VALUES (v_conn.station_id, v_conn.connector_id, 'FAULT', 'Краткотрайна демонстрационна неизправност', now() - ((floor(random() * 360)) || ' days')::interval);
    END LOOP;

    -- ---------- Favourites & notifications for the demo customer ----------
    SELECT id INTO v_user_id FROM users WHERE email = 'customer@voltconnect.demo';
    INSERT INTO favorite_stations(user_id, station_id) SELECT v_user_id, id FROM charging_stations ORDER BY id LIMIT 3;
    INSERT INTO notifications(user_id, type, title, message, created_at) VALUES
      (v_user_id, 'SYSTEM', 'Добре дошли във VoltConnect', 'Това е демонстрационен акаунт. Всички станции и плащания са симулирани.', now() - interval '2 days'),
      (v_user_id, 'PROMO', 'Промоционален код', 'Използвайте кода VOLT10 за 10% отстъпка при следващото зареждане.', now() - interval '1 day');
END $$;
