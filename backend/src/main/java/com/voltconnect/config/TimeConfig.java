package com.voltconnect.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class TimeConfig {
    /** Injected clock so that time-dependent logic can be tested deterministically. */
    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
