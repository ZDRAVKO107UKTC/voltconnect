package com.voltconnect.auth;

import com.voltconnect.auth.AuthDtos.*;
import com.voltconnect.common.ApiException;
import com.voltconnect.config.AppProperties;
import com.voltconnect.security.CurrentUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {
    static final String REFRESH_COOKIE = "vc_refresh";
    private final AuthService auth;
    private final AppProperties props;

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest req) {
        return withCookie(auth.register(req), HttpStatus.CREATED);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
        return withCookie(auth.login(req), HttpStatus.OK);
    }

    /** Requires the X-Requested-With header as an extra CSRF guard for the cookie-based refresh. */
    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(@CookieValue(name = REFRESH_COOKIE, required = false) String token,
                                                @RequestHeader(name = "X-Requested-With", required = false) String xrw) {
        if (!"XMLHttpRequest".equals(xrw)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CSRF_CHECK_FAILED", "Липсва задължителен заглавен ред");
        }
        return withCookie(auth.refresh(token), HttpStatus.OK);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@CookieValue(name = REFRESH_COOKIE, required = false) String token) {
        auth.logout(token);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO).toString()).build();
    }

    @PostMapping("/forgot-password")
    public MessageResponse forgot(@Valid @RequestBody ForgotPasswordRequest req) {
        auth.forgotPassword(req.email());
        return new MessageResponse("Ако имейлът е регистриран, ще получите инструкции за смяна на паролата.");
    }

    @PostMapping("/reset-password")
    public MessageResponse reset(@Valid @RequestBody ResetPasswordRequest req) {
        auth.resetPassword(req);
        return new MessageResponse("Паролата е сменена успешно.");
    }

    @PostMapping("/change-password")
    public MessageResponse change(@Valid @RequestBody ChangePasswordRequest req) {
        auth.changePassword(CurrentUser.get().id(), req);
        return new MessageResponse("Паролата е сменена успешно.");
    }

    private ResponseEntity<AuthResponse> withCookie(AuthResult result, HttpStatus status) {
        ResponseCookie c = cookie(result.refreshToken(), Duration.ofDays(props.security().refreshTokenTtlDays()));
        return ResponseEntity.status(status).header(HttpHeaders.SET_COOKIE, c.toString()).body(result.response());
    }

    private ResponseCookie cookie(String value, Duration maxAge) {
        return ResponseCookie.from(REFRESH_COOKIE, value).httpOnly(true).secure(props.security().refreshCookieSecure())
                .sameSite("Strict").path("/api/v1/auth").maxAge(maxAge).build();
    }
}
