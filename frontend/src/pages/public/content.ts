// Static informational texts for About / Privacy, kept per language.
export interface Section { h: string; p: string[] }

export const ABOUT: Record<'bg' | 'en', Section[]> = {
  bg: [
    { h: 'Какво е VoltConnect', p: ['VoltConnect е дипломен проект на тема „Разработка на приложение за управление на мрежа от зарядни станции за електромобили“. Платформата обединява клиентско приложение, административен панел и централна система (CSMS), която комуникира със зарядните станции по протокола OCPP 1.6J.'] },
    { h: 'Роли', p: ['Клиент – търси станции, резервира конектори, стартира и наблюдава зареждане, вижда история и плащания.', 'Оператор – наблюдава и управлява станциите на своята компания и вижда анализи за тях.', 'Техник – обработва сигнали за неизправност и диагностицира станции.', 'Администратор – управлява цялата система: потребители, тарифи, станции, настройки и симулация.'] },
    { h: 'Технологии', p: ['Frontend: React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod, Recharts, Leaflet/OpenStreetMap.', 'Backend: Java 21, Spring Boot 3, Spring Security (JWT), Spring Data JPA, WebSocket, Flyway, PostgreSQL 16.', 'Инфраструктура: Docker, Docker Compose, Nginx, GitHub Actions.'] },
    { h: 'Демонстрационни данни', p: ['Всички станции, потребители, сесии и плащания в тази среда са генерирани демонстрационни данни. Телеметрията на зареждането идва от OCPP симулатор и е обозначена като симулирана. Не се извършват реални плащания.'] },
  ],
  en: [
    { h: 'What is VoltConnect', p: ['VoltConnect is a diploma project: an application for managing a network of electric-vehicle charging stations. It combines a customer app, an admin panel and a central system (CSMS) that talks to charge points over OCPP 1.6J.'] },
    { h: 'Roles', p: ['Customer – finds stations, reserves connectors, starts and monitors charging, sees history and payments.', 'Operator – monitors and manages the stations of their company and sees analytics for them.', 'Technician – handles fault tickets and diagnoses stations.', 'Administrator – manages the whole system: users, tariffs, stations, settings and simulation.'] },
    { h: 'Technology', p: ['Frontend: React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod, Recharts, Leaflet/OpenStreetMap.', 'Backend: Java 21, Spring Boot 3, Spring Security (JWT), Spring Data JPA, WebSocket, Flyway, PostgreSQL 16.', 'Infrastructure: Docker, Docker Compose, Nginx, GitHub Actions.'] },
    { h: 'Demo data', p: ['All stations, users, sessions and payments in this environment are generated demo data. Charging telemetry comes from an OCPP simulator and is labelled as simulated. No real payments are made.'] },
  ],
};

export const PRIVACY: Record<'bg' | 'en', Section[]> = {
  bg: [
    { h: 'Администратор на данни', p: ['Тази инсталация е демонстрационна среда към дипломен проект. Данните служат единствено за демонстрация на функционалността.'] },
    { h: 'Какви данни обработваме', p: ['Име, фамилия, имейл и телефон (по избор), предоставени при регистрация.', 'Данни за автомобили, които добавяте доброволно.', 'История на резервации, зарядни сесии и демонстрационни плащания.', 'Технически логове за сигурност (одит на действия, IP адрес при вход).'] },
    { h: 'Какво не съхраняваме', p: ['Не съхраняваме данни от банкови карти. Паролите се пазят само като BCrypt хеш. Refresh токените се пазят като SHA-256 хеш.'] },
    { h: 'Бисквитки', p: ['Използваме една необходима бисквитка (HttpOnly) за поддържане на сесията. Езикът и темата се пазят в localStorage на браузъра. Не използваме проследяващи или рекламни бисквитки.'] },
    { h: 'Вашите права', p: ['Имате право на достъп, корекция и изтриване на личните си данни съгласно GDPR. Профилът може да бъде редактиран от страница „Профил“, а за изтриване можете да ни пишете чрез формата за контакт.'] },
  ],
  en: [
    { h: 'Data controller', p: ['This installation is a demo environment of a diploma project. Data is used only to demonstrate functionality.'] },
    { h: 'Data we process', p: ['First and last name, email and optional phone provided at registration.', 'Vehicle data you add voluntarily.', 'History of reservations, charging sessions and demo payments.', 'Technical security logs (action audit, IP address on login).'] },
    { h: 'What we do not store', p: ['We never store card data. Passwords are stored only as BCrypt hashes. Refresh tokens are stored as SHA-256 hashes.'] },
    { h: 'Cookies', p: ['We use one strictly necessary HttpOnly cookie to keep you signed in. Language and theme are kept in the browser localStorage. No tracking or advertising cookies are used.'] },
    { h: 'Your rights', p: ['You have the right to access, correct and erase your personal data under the GDPR. You can edit your profile on the Profile page, and request deletion through the contact form.'] },
  ],
};
