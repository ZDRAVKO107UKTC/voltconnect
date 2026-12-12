package com.voltconnect.security;

import com.voltconnect.config.AppProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Clock;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Fixed-window rate limiter for credential endpoints (login, register, password reset, refresh),
 * keyed by client IP. Protects against brute force and credential stuffing.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private final int limitPerMinute;
    private final Clock clock;
    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public RateLimitFilter(AppProperties props, Clock clock) {
        this.limitPerMinute = props.security().authRateLimitPerMinute();
        this.clock = clock;
    }

    private record Window(long minute, int count) {}

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        // Only credential-guessing endpoints are limited. Refresh/logout are protected by the rotating
        // refresh token itself and are called on every page load, so they must not consume the budget.
        String uri = req.getRequestURI();
        return !("POST".equals(req.getMethod()) && uri.startsWith("/api/v1/auth/")
                && !uri.equals("/api/v1/auth/refresh") && !uri.equals("/api/v1/auth/logout"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        long minute = clock.millis() / 60_000;
        String key = clientIp(req) + "|" + req.getRequestURI();
        Window w = windows.compute(key, (k, old) -> old == null || old.minute != minute ? new Window(minute, 1) : new Window(minute, old.count + 1));
        if (windows.size() > 50_000) {
            windows.entrySet().removeIf(e -> e.getValue().minute < minute);
        }
        if (w.count > limitPerMinute) {
            res.setStatus(429);
            res.setHeader("Retry-After", "60");
            res.setContentType("application/json;charset=UTF-8");
            res.getWriter().write("{\"status\":429,\"code\":\"RATE_LIMITED\",\"message\":\"Твърде много опити. Опитайте отново след минута.\"}");
            return;
        }
        chain.doFilter(req, res);
    }

    static String clientIp(HttpServletRequest req) {
        return req.getRemoteAddr();
    }
}
