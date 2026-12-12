package com.voltconnect.auth;

import com.voltconnect.audit.AuditService;
import com.voltconnect.auth.AuthDtos.*;
import com.voltconnect.common.ApiException;
import com.voltconnect.config.AppProperties;
import com.voltconnect.security.JwtService;
import com.voltconnect.user.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {
    private static final SecureRandom RANDOM = new SecureRandom();
    /** Used to keep login timing similar for unknown e-mails (user enumeration protection). */
    private volatile String dummyHash;

    private final UserRepository users;
    private final RoleRepository roles;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordResetTokenRepository resetTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AuditService audit;
    private final AppProperties props;
    private final Environment env;
    private final Clock clock;

    @Transactional
    public AuthResult register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("EMAIL_TAKEN", "Вече има регистриран потребител с този имейл");
        }
        User u = new User();
        u.setEmail(email);
        u.setPasswordHash(encoder.encode(req.password()));
        u.setFirstName(req.firstName().trim());
        u.setLastName(req.lastName().trim());
        u.setPhone(req.phone());
        u.setLocale(req.locale() == null || req.locale().isBlank() ? "bg" : req.locale());
        u.setIdTag(newIdTag());
        u.getRoles().add(roles.findByName(RoleName.CUSTOMER).orElseThrow());
        users.save(u);
        audit.logAs(u.getId(), u.getEmail(), "USER_REGISTERED", null);
        return issueTokens(u, UUID.randomUUID());
    }

    @Transactional(noRollbackFor = {BadCredentialsException.class, DisabledException.class})
    public AuthResult login(LoginRequest req) {
        User u = users.findByEmailIgnoreCase(req.email().trim()).orElse(null);
        if (u == null || u.getPasswordHash() == null) {
            encoder.matches(req.password(), dummyHash());
            audit.logAs(null, req.email(), "LOGIN_FAILED", "unknown email");
            throw new BadCredentialsException("bad credentials");
        }
        if (!encoder.matches(req.password(), u.getPasswordHash())) {
            audit.logAs(u.getId(), u.getEmail(), "LOGIN_FAILED", "wrong password");
            throw new BadCredentialsException("bad credentials");
        }
        if (!u.isEnabled()) {
            throw new DisabledException("disabled");
        }
        audit.logAs(u.getId(), u.getEmail(), "LOGIN", null);
        return issueTokens(u, UUID.randomUUID());
    }

    /** Refresh-token rotation with reuse detection: replaying an old token revokes the whole family. */
    @Transactional(noRollbackFor = ApiException.class)
    public AuthResult refresh(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw unauthorized();
        }
        RefreshToken token = refreshTokens.findByTokenHash(TokenHasher.sha256(rawToken)).orElseThrow(this::unauthorized);
        Instant now = clock.instant();
        if (token.getRevokedAt() != null) {
            refreshTokens.revokeFamily(token.getFamilyId(), now);
            audit.logAs(token.getUserId(), null, "REFRESH_TOKEN_REUSE", "token family revoked");
            throw unauthorized();
        }
        if (token.getExpiresAt().isBefore(now)) {
            throw unauthorized();
        }
        User u = users.findById(token.getUserId()).orElseThrow(this::unauthorized);
        if (!u.isEnabled()) {
            throw unauthorized();
        }
        token.setRevokedAt(now);
        return issueTokens(u, token.getFamilyId());
    }

    @Transactional
    public void logout(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        refreshTokens.findByTokenHash(TokenHasher.sha256(rawToken))
                .ifPresent(t -> refreshTokens.revokeFamily(t.getFamilyId(), clock.instant()));
    }

    @Transactional
    public void forgotPassword(String email) {
        users.findByEmailIgnoreCase(email.trim()).filter(User::isEnabled).ifPresent(u -> {
            String raw = TokenHasher.newToken();
            PasswordResetToken t = new PasswordResetToken();
            t.setUserId(u.getId());
            t.setTokenHash(TokenHasher.sha256(raw));
            t.setExpiresAt(clock.instant().plus(30, ChronoUnit.MINUTES));
            resetTokens.save(t);
            audit.logAs(u.getId(), u.getEmail(), "PASSWORD_RESET_REQUESTED", null);
            if (env.acceptsProfiles(Profiles.of("demo"))) {
                // No e-mail provider is configured in the demo environment; the link is written to the server log.
                log.info("[DEMO] Password reset link for {}: /reset-password?token={}", u.getEmail(), raw);
            }
        });
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest req) {
        PasswordResetToken t = resetTokens.findByTokenHash(TokenHasher.sha256(req.token()))
                .filter(x -> x.getUsedAt() == null && x.getExpiresAt().isAfter(clock.instant()))
                .orElseThrow(() -> ApiException.badRequest("INVALID_TOKEN", "Линкът за смяна на парола е невалиден или изтекъл"));
        User u = users.findById(t.getUserId()).orElseThrow();
        u.setPasswordHash(encoder.encode(req.newPassword()));
        t.setUsedAt(clock.instant());
        refreshTokens.revokeAllForUser(u.getId(), clock.instant());
        audit.logAs(u.getId(), u.getEmail(), "PASSWORD_RESET", null);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("Потребител"));
        if (!encoder.matches(req.currentPassword(), u.getPasswordHash())) {
            throw ApiException.badRequest("WRONG_PASSWORD", "Текущата парола е грешна");
        }
        u.setPasswordHash(encoder.encode(req.newPassword()));
        refreshTokens.revokeAllForUser(u.getId(), clock.instant());
        audit.logAs(u.getId(), u.getEmail(), "PASSWORD_CHANGED", null);
    }

    private AuthResult issueTokens(User u, UUID family) {
        String raw = TokenHasher.newToken();
        RefreshToken rt = new RefreshToken();
        rt.setUserId(u.getId());
        rt.setTokenHash(TokenHasher.sha256(raw));
        rt.setFamilyId(family);
        rt.setExpiresAt(clock.instant().plus(props.security().refreshTokenTtlDays(), ChronoUnit.DAYS));
        refreshTokens.save(rt);
        return new AuthResult(new AuthResponse(jwt.issue(u), jwt.ttlSeconds(), UserDtos.toDto(u)), raw);
    }

    private ApiException unauthorized() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Сесията е изтекла. Моля, влезте отново.");
    }

    private String dummyHash() {
        if (dummyHash == null) {
            dummyHash = encoder.encode(UUID.randomUUID().toString());
        }
        return dummyHash;
    }

    public static String newIdTag() {
        byte[] b = new byte[5];
        RANDOM.nextBytes(b);
        return "VC" + HexFormat.of().withUpperCase().formatHex(b);
    }
}
