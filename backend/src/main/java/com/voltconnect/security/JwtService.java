package com.voltconnect.security;

import com.voltconnect.config.AppProperties;
import com.voltconnect.user.RoleName;
import com.voltconnect.user.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/** Issues and validates short-lived HMAC-SHA256 access tokens. */
@Service
public class JwtService {
    private static final String ISSUER = "voltconnect";
    private final SecretKey key;
    private final int ttlMinutes;
    private final Clock clock;

    public JwtService(AppProperties props, Clock clock) {
        String secret = props.security().jwtSecret();
        if (secret == null || secret.length() < 32) {
            throw new IllegalStateException("JWT_SECRET must be configured and at least 32 characters long");
        }
        byte[] bytes;
        try {
            bytes = Decoders.BASE64.decode(secret);
        } catch (RuntimeException e) {
            bytes = secret.getBytes(StandardCharsets.UTF_8);
        }
        if (bytes.length < 32) {
            bytes = secret.getBytes(StandardCharsets.UTF_8);
        }
        this.key = Keys.hmacShaKeyFor(bytes);
        this.ttlMinutes = props.security().accessTokenTtlMinutes();
        this.clock = clock;
    }

    public String issue(User user) {
        Instant now = clock.instant();
        return Jwts.builder()
                .issuer(ISSUER)
                .subject(String.valueOf(user.getId()))
                .claim("email", user.getEmail())
                .claim("roles", user.getRoles().stream().map(r -> r.getName().name()).toList())
                .claim("op", user.getOperatorId())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(ttlMinutes, ChronoUnit.MINUTES)))
                .signWith(key)
                .compact();
    }

    public long ttlSeconds() {
        return ttlMinutes * 60L;
    }

    public Optional<UserPrincipal> parse(String token) {
        try {
            Claims c = Jwts.parser().verifyWith(key).requireIssuer(ISSUER).clock(() -> Date.from(clock.instant()))
                    .build().parseSignedClaims(token).getPayload();
            @SuppressWarnings("unchecked")
            List<String> roles = c.get("roles", List.class);
            Set<RoleName> roleSet = roles == null ? Set.of() : roles.stream().map(RoleName::valueOf).collect(Collectors.toSet());
            Number op = c.get("op", Number.class);
            return Optional.of(new UserPrincipal(Long.valueOf(c.getSubject()), c.get("email", String.class), roleSet,
                    op == null ? null : op.longValue()));
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
