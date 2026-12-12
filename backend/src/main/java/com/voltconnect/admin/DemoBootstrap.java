package com.voltconnect.admin;

import com.voltconnect.config.AppProperties;
import com.voltconnect.station.StationRepository;
import com.voltconnect.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Demo profile only: sets the passwords of demo accounts and the OCPP secrets of demo stations from
 * environment variables, so no credential is ever stored in source code or migrations.
 */
@Slf4j
@Component
@Profile("demo")
@RequiredArgsConstructor
public class DemoBootstrap {
    private final UserRepository users;
    private final StationRepository stations;
    private final PasswordEncoder encoder;
    private final AppProperties props;

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void init() {
        String userPassword = props.demo().userPassword();
        if (userPassword != null && !userPassword.isBlank()) {
            var pending = users.findByIsDemoTrueAndPasswordHashIsNull();
            if (!pending.isEmpty()) {
                String hash = encoder.encode(userPassword); // same demo password for all demo accounts
                pending.forEach(u -> u.setPasswordHash(hash));
                log.info("[DEMO] Initialised passwords for {} demo accounts", pending.size());
            }
        } else {
            log.warn("[DEMO] DEMO_USER_PASSWORD is not set - demo accounts cannot log in");
        }
        String stationPassword = props.demo().stationPassword();
        if (stationPassword != null && !stationPassword.isBlank()) {
            PasswordEncoder fast = new BCryptPasswordEncoder(10);
            var demo = stations.findByIsDemoTrue().stream().filter(s -> s.getOcppPasswordHash() == null).toList();
            if (!demo.isEmpty()) {
                String hash = fast.encode(stationPassword);
                demo.forEach(s -> s.setOcppPasswordHash(hash));
                log.info("[DEMO] Initialised OCPP secrets for {} demo stations", demo.size());
            }
        }
    }
}
