package com.voltconnect.config;

import com.voltconnect.ocpp.OcppHandshakeInterceptor;
import com.voltconnect.ocpp.OcppWebSocketHandler;
import com.voltconnect.realtime.EventsWebSocketHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;

@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketConfigurer {
    private final OcppWebSocketHandler ocppHandler;
    private final OcppHandshakeInterceptor ocppHandshake;
    private final EventsWebSocketHandler eventsHandler;
    private final AppProperties props;

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        // Charge points are not browsers: no Origin restriction, authentication happens in the handshake.
        registry.addHandler(ocppHandler, "/ocpp/*").addInterceptors(ocppHandshake).setAllowedOriginPatterns("*");
        registry.addHandler(eventsHandler, "/ws/events").addInterceptors(eventsHandler)
                .setAllowedOrigins(props.security().corsAllowedOrigins().toArray(String[]::new));
    }

    @Bean
    ServletServerContainerFactoryBean webSocketContainer() {
        ServletServerContainerFactoryBean c = new ServletServerContainerFactoryBean();
        c.setMaxTextMessageBufferSize(64 * 1024);
        c.setMaxSessionIdleTimeout(15 * 60 * 1000L);
        return c;
    }
}
