package com.voltconnect.auth;

import com.voltconnect.user.UserDtos.UserDto;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
    private AuthDtos() {}

    public static final String PASSWORD_REGEX = "^(?=.*[A-Za-zА-Яа-я])(?=.*\\d).{8,72}$";
    public static final String PASSWORD_MESSAGE = "Паролата трябва да е поне 8 символа и да съдържа буква и цифра";

    public record LoginRequest(@NotBlank @Email @Size(max = 160) String email, @NotBlank @Size(max = 72) String password) {}

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 160) String email,
            @NotBlank @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE) String password,
            @NotBlank @Size(max = 80) String firstName,
            @NotBlank @Size(max = 80) String lastName,
            @Size(max = 32) @Pattern(regexp = "^[+0-9 ()-]*$", message = "Невалиден телефон") String phone,
            @Pattern(regexp = "^(bg|en)?$") String locale) {}

    public record ForgotPasswordRequest(@NotBlank @Email String email) {}

    public record ResetPasswordRequest(@NotBlank @Size(max = 200) String token,
                                       @NotBlank @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE) String newPassword) {}

    public record ChangePasswordRequest(@NotBlank String currentPassword,
                                        @NotBlank @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE) String newPassword) {}

    public record AuthResponse(String accessToken, long expiresIn, UserDto user) {}

    public record MessageResponse(String message) {}

    /** Internal result: response body plus the raw refresh token that goes into the HttpOnly cookie. */
    public record AuthResult(AuthResponse response, String refreshToken) {}
}
