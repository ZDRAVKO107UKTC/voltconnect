package com.voltconnect.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.Set;
import java.util.stream.Collectors;

public final class UserDtos {
    private UserDtos() {}

    public record UserDto(Long id, String email, String firstName, String lastName, String phone, String locale,
                          Set<RoleName> roles, Long operatorId, String idTag, boolean enabled, boolean demo, Instant createdAt) {}

    public record UpdateProfileRequest(@NotBlank @Size(max = 80) String firstName, @NotBlank @Size(max = 80) String lastName,
                                       @Size(max = 32) @Pattern(regexp = "^[+0-9 ()-]*$") String phone,
                                       @Pattern(regexp = "^(bg|en)$") String locale) {}

    public record AdminUpdateUserRequest(@NotEmpty Set<RoleName> roles, boolean enabled, Long operatorId) {}

    public record OperatorDto(Long id, String name, String companyNumber, String email, String phone) {}

    public static UserDto toDto(User u) {
        return new UserDto(u.getId(), u.getEmail(), u.getFirstName(), u.getLastName(), u.getPhone(), u.getLocale(),
                u.getRoles().stream().map(Role::getName).collect(Collectors.toSet()), u.getOperatorId(), u.getIdTag(),
                u.isEnabled(), u.isDemo(), u.getCreatedAt());
    }

    public static OperatorDto toDto(Operator o) {
        return new OperatorDto(o.getId(), o.getName(), o.getCompanyNumber(), o.getEmail(), o.getPhone());
    }
}
