INSERT INTO roles(name) VALUES ('CUSTOMER'),('OPERATOR'),('TECHNICIAN'),('ADMIN');

INSERT INTO connector_types(code, name, current_type) VALUES
 ('TYPE_1','Type 1 (J1772)','AC'),
 ('TYPE_2','Type 2 (Mennekes)','AC'),
 ('CCS1','CCS Combo 1','DC'),
 ('CCS2','CCS Combo 2','DC'),
 ('CHADEMO','CHAdeMO','DC'),
 ('NACS','NACS (SAE J3400)','DC'),
 ('SCHUKO','Schuko','AC');

INSERT INTO system_settings(key, value, description) VALUES
 ('platform.name','VoltConnect','Име на платформата'),
 ('support.email','support@voltconnect.example','Имейл за поддръжка (примерен)'),
 ('reservation.no_show_grace_minutes','15','Минути след началото, след които неизползвана резервация изтича'),
 ('maintenance.auto_ticket_enabled','true','Автоматично създаване на технически сигнали при неизправност'),
 ('payments.mode','DEMO','Режим на плащанията: DEMO или STRIPE');
