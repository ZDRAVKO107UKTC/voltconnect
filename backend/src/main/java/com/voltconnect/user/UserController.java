package com.voltconnect.user;

import com.voltconnect.common.PageResponse;
import com.voltconnect.security.CurrentUser;
import com.voltconnect.user.UserDtos.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {
    private final UserService service;

    @GetMapping("/me")
    public UserDto me() {
        return service.me(CurrentUser.get());
    }

    @PutMapping("/me")
    public UserDto updateMe(@Valid @RequestBody UpdateProfileRequest req) {
        return service.updateProfile(CurrentUser.get(), req);
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<UserDto> list(@RequestParam(required = false) String q, @RequestParam(required = false) RoleName role,
                                      @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.search(q, role, page, size);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public UserDto update(@PathVariable Long id, @Valid @RequestBody AdminUpdateUserRequest req) {
        return service.adminUpdate(id, req, CurrentUser.get());
    }

    @GetMapping("/operators")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR')")
    public List<OperatorDto> operators() {
        return service.operators();
    }

    @GetMapping("/technicians")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR','TECHNICIAN')")
    public List<UserDto> technicians() {
        return service.technicians();
    }
}
